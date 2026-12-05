import { UPDATE_API, validateRelease, validatePackageManifest, verifyReleaseBytes } from './updates.js';
import { readZip } from './zip.js';

const RETRY_DELAYS = [500, 1500];
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const MAX_RATE_WAIT = 15000;

function retryAfter(headers, now) {
  const value = headers.get('Retry-After');
  if (value !== null && /^\d+$/.test(value.trim())) return Number(value) * 1000;
  const date = value && Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

class RequestFailure extends Error {
  constructor(message, delay = null) {
    super(message);
    this.delay = delay;
  }
}

async function readNetwork(read, signal) {
  try {
    return await read();
  } catch (error) {
    if (signal.aborted && signal.reason?.name !== 'TimeoutError') throw signal.reason;
    if (error instanceof TypeError || signal.aborted) {
      throw new RequestFailure(signal.aborted ? 'GitHub did not answer in time.' : 'The connection to GitHub was interrupted.', 0);
    }
    throw error;
  }
}

async function request(url, options, timeout, consume, hooks) {
  const {
    fetcher = fetch,
    wait = (ms, signal) => new Promise((resolve, reject) => {
      function cancelled() {
        clearTimeout(timer);
        reject(signal.reason);
      }
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', cancelled);
        resolve();
      }, ms);
      signal?.addEventListener('abort', cancelled, { once: true });
    }),
    now = Date.now,
    progress = () => {},
    signal: cancellation,
  } = hooks;
  for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
    cancellation?.throwIfAborted();
    const deadline = AbortSignal.timeout(timeout);
    const signal = cancellation ? AbortSignal.any([cancellation, deadline]) : deadline;
    try {
      const response = await readNetwork(() => fetcher(url, {
        credentials: 'omit', ...options, cache: attempt ? 'no-store' : options.cache, signal,
      }), signal);
      if (!response.ok) {
        const after = retryAfter(response.headers, now());
        const limited = response.status === 429 || (response.status === 403 &&
          (after !== null || response.headers.get('X-RateLimit-Remaining') === '0'));
        let delay = after;
        if (limited && delay === null) {
          const reset = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
          delay = reset > now() ? reset - now() : Infinity;
        }
        void response.body?.cancel().catch(() => {});
        if (response.status === 404 && url === UPDATE_API) {
          throw new RequestFailure('No GitHub release has been published yet.');
        }
        const message = limited ? 'GitHub rate limit reached. Try again later.' : `GitHub returned HTTP ${response.status}.`;
        const transient = limited || TRANSIENT_STATUS.has(response.status);
        throw new RequestFailure(message, transient ? (delay ?? 0) : null);
      }
      return await consume(response, signal);
    } catch (error) {
      cancellation?.throwIfAborted();
      if (!(error instanceof RequestFailure) || error.delay === null || error.delay > MAX_RATE_WAIT ||
          attempt === RETRY_DELAYS.length) throw error;
      const delay = Math.max(error.delay, RETRY_DELAYS[attempt]);
      progress('retry', { rateLimited: error.message.startsWith('GitHub rate limit'), attempt: attempt + 1, delay });
      await wait(delay, cancellation);
    }
  }
}

export async function fetchUpdateRelease(hooks = {}) {
  hooks.progress?.('checking');
  const metadata = await request(UPDATE_API, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
    redirect: 'error',
  }, 15000, (response, signal) => readNetwork(() => response.json(), signal), hooks);
  hooks.progress?.('resolving');
  return validateRelease(metadata);
}

async function readAsset(response, signal, size, progress) {
  if (!response.body) throw new Error('GitHub returned an empty update ZIP.');
  const bytes = new Uint8Array(size);
  const reader = response.body.getReader();
  let received = 0;
  progress?.('downloading', { received, total: size });
  try {
    for (;;) {
      const { done, value } = await readNetwork(() => reader.read(), signal);
      if (done) break;
      if (received + value.byteLength > size) throw new Error('The update ZIP exceeds its declared size.');
      bytes.set(value, received);
      received += value.byteLength;
      progress?.('downloading', { received, total: size });
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  return bytes.subarray(0, received);
}

function rootEntries(entries) {
  if (entries.has('manifest.json')) return entries;
  const manifests = [...entries.keys()].filter((path) => path.endsWith('/manifest.json'));
  if (manifests.length !== 1) throw new Error('The update ZIP does not contain one root manifest.json.');
  const prefix = manifests[0].slice(0, -'manifest.json'.length);
  if ([...entries.keys()].some((path) => !path.startsWith(prefix))) {
    throw new Error('The update ZIP has files outside the extension folder.');
  }
  return new Map([...entries].map(([path, bytes]) => [path.slice(prefix.length), bytes]));
}

export async function fetchUpdatePackage(release, key, hooks = {}) {
  hooks.progress?.('downloading', { received: 0, total: release.asset.size });
  // Use the stable URL on every attempt. Retries bypass cached redirects so
  // GitHub can issue a fresh CDN URL without penalizing normal warm downloads.
  const buffer = await request(release.asset.url, { cache: 'default' }, 60000,
    (response, signal) => readAsset(response, signal, release.asset.size, hooks.progress), hooks);
  hooks.progress?.('checksum');
  await verifyReleaseBytes(buffer, release.asset);
  hooks.progress?.('extracting');
  const entries = rootEntries(await readZip(buffer));
  const rawManifest = entries.get('manifest.json');
  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(rawManifest));
  } catch {
    throw new Error('The update ZIP manifest is not valid JSON.');
  }
  validatePackageManifest(manifest, release.version, key);
  return { buffer, entries };
}
