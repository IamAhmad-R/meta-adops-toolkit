import { discoveryAds } from '../analytics/database.js';
import { connectLibrary } from '../analytics/live-collection.js';
import { domain, domainMatches } from './platforms.js';
import { discoveryTerms, destinationHost, rankAdvertisers } from './identity.js';
import { discoveryPort } from './tabs.js';

export const discoveryCacheKey = 'brandDiscoveryCache';
const waitFor = (ms, signal) => new Promise((resolve, reject) => {
  signal.throwIfAborted();
  const abort = () => { clearTimeout(timer); reject(signal.reason); };
  const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
  signal.addEventListener('abort', abort, { once: true });
});

async function nativeSample(args, signal) {
  signal.throwIfAborted();
  const lease = chrome.runtime.connect({ name: discoveryPort });
  let reader;
  let rejectOpening;
  const abort = () => { rejectOpening?.(signal.reason); reader?.close(); lease.disconnect(); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    const { tabId, url } = await new Promise((resolve, reject) => {
      rejectOpening = reject;
      lease.onMessage.addListener((result) => result.error ? reject(new Error(result.error)) : resolve(result));
      lease.onDisconnect.addListener(() => reject(new Error(chrome.runtime.lastError?.message || 'The sample tab was released.')));
      lease.postMessage({ action: 'open', input: args });
    });
    rejectOpening = undefined;
    const deadline = Date.now() + 9000;
    let current;
    do {
      await waitFor(300, signal);
      current = await chrome.tabs.get(tabId);
    } while (current.status !== 'complete' && Date.now() < deadline);
    if (current.status !== 'complete') return { state: 'unavailable' };
    if (current.url !== url) {
      const actual = new URL(current.url);
      if (actual.pathname !== '/ads/library/' || actual.origin !== new URL(url).origin) return { state: 'access' };
      // Meta can reorder URL parameters. Confirm the requested search and the private tab marker.
      const intended = new URL(url);
      for (const key of ['q', 'view_all_page_id', 'country']) {
        if (actual.searchParams.get(key) !== intended.searchParams.get(key)) return { state: 'unavailable' };
      }
      if (actual.hash !== intended.hash) return { state: 'unavailable' };
    }
    signal.throwIfAborted();
    reader = connectLibrary(tabId, current.url, 12);
    const ready = await reader.ready;
    signal.throwIfAborted();
    if (ready.state !== 'ready') return { state: 'unavailable' };
    const sample = await reader.next(2800, false);
    signal.throwIfAborted();
    if (sample.state === 'access') return { state: 'access' };
    const identities = await chrome.tabs.sendMessage(tabId, { action: 'sampleAdvertisers', url: current.url }, { frameId: 0 })
      .catch(() => []);
    return { state: ['cards', 'idle', 'loading', 'end'].includes(sample.state) ? sample.state : 'unavailable',
      identities: Array.isArray(identities) ? identities : [], ads: sample.records || [] };
  } finally {
    signal.removeEventListener('abort', abort);
    reader?.close();
    lease.disconnect();
  }
}

export async function discover({ identity, mapping, brand, filters, signal, progress }, sample = nativeSample, readSaved = discoveryAds) {
  const groups = [];
  const rank = () => rankAdvertisers({ identity, mapping, brand, groups });
  const bases = [identity.website, ...(mapping.domains || [])].map(domain).filter(Boolean);
  const saved = await readSaved().catch(() => []);
  groups.push({ source: 'Saved research', ads: saved.filter((ad) =>
    bases.some((base) => domainMatches(destinationHost(ad.destination), base)) ||
    mapping.advertisers?.some(({ id }) => id === ad.pageId) ||
    [brand, ...identity.names, ...(mapping.names || [])].some((name) => name.toLowerCase() === ad.advertiser?.toLowerCase())) });
  progress(rank(), 'Checked saved research');
  let count = 0;
  let unavailable = 0;
  let reason = '';
  const collect = async (args, source) => {
    signal.throwIfAborted();
    if (count) await waitFor(600, signal);
    count += 1;
    progress(rank(), source);
    let result;
    try { result = await sample({ ...filters, ...args }, signal); }
    catch {
      signal.throwIfAborted();
      result = { state: 'unavailable' };
    }
    if (result.state === 'access') {
      reason = 'Meta restricted access. Discovery stopped and kept the available results.';
      return false;
    }
    if (result.state === 'unavailable') unavailable += 1;
    else {
      unavailable = 0;
      groups.push({ source, ads: result.ads, identities: result.identities });
    }
    if (unavailable >= 2) reason = 'Meta results were unavailable twice. Discovery stopped and kept the available results.';
    progress(rank(), reason || source);
    return !reason;
  };
  try {
    for (const query of discoveryTerms(identity, mapping, brand)) {
      if (!await collect({ query }, 'Meta search · ' + query)) break;
    }
    if (!reason) {
      const sampleCandidates = rank().filter(({ confidence, confirmed, seenAds, evidence }) =>
        confidence !== 'Conflicting evidence' && (!seenAds || confirmed || evidence.length > 0)).slice(0, 4);
      for (const { id, name } of sampleCandidates) {
        if (!await collect({ pageId: id }, 'Meta Page sample · ' + name)) break;
      }
    }
  } catch (error) {
    if (!signal.aborted) throw error;
    reason = 'Discovery cancelled. Available results are shown.';
  }
  return { results: rank(), message: reason || 'Discovery complete. The available samples are shown.', complete: !reason };
}
