// Version comparison and release-ZIP parsing for the settings updater.
import * as strict from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readZip } from '../extension/src/lib/zip.js';
import { createHash } from 'node:crypto';
import { compareVersions, isNewer, validateRelease, verifyReleaseBytes, validatePackageManifest } from '../extension/src/lib/updates.js';
import { fetchUpdateRelease, fetchUpdatePackage } from '../extension/src/lib/update-download.js';
import { installUpdate, recoverUpdate, verifyUpdateFolder } from '../extension/src/lib/install-update.js';

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.log(`FAIL ${name}\n     ${error.message}`);
    process.exitCode = 1;
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function equal(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
}

const CRC_TABLE = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  }
  return value >>> 0;
});
function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = CRC_TABLE[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function makeZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data);
    const method = entry.method ?? 8;
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, compressed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + compressed.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, directory, end]);
}

await test('compares semver versions and ignores a leading v', () => {
  equal(compareVersions('1.8.1', '1.8.0'), 1, 'patch');
  equal(compareVersions('v1.10.0', '1.9.9'), 1, 'minor');
  equal(compareVersions('1.8.0', 'v1.8.0'), 0, 'equal');
  equal(compareVersions('1.7.9', '1.8.0'), -1, 'older');
  assert(isNewer('v2.0.0', '1.99.99'));
  assert(!isNewer('1.8.0', '1.8.0'));
});

await test('reads stored and deflated ZIP entries', async () => {
  const zip = makeZip([
    { name: 'manifest.json', data: Buffer.from('{"name":"Meta AdOps Toolkit","version":"2.0.0"}'), method: 8 },
    { name: 'src/a.js', data: Buffer.from('export const a = 1;\n'), method: 8 },
    { name: 'src\\b.js', data: Buffer.from('export const b = 2;\n'), method: 8 },
    { name: 'assets/icon.bin', data: Buffer.from([0, 1, 2, 3, 4]), method: 0 },
  ]);
  const entries = await readZip(zip);
  equal(entries.size, 4, 'entry count');
  equal(new TextDecoder().decode(entries.get('manifest.json')), '{"name":"Meta AdOps Toolkit","version":"2.0.0"}', 'manifest');
  equal(new TextDecoder().decode(entries.get('src/a.js')), 'export const a = 1;\n', 'source');
  equal(new TextDecoder().decode(entries.get('src/b.js')), 'export const b = 2;\n', 'backslash source');
  assert(entries.get('assets/icon.bin') instanceof Uint8Array, 'binary entry');
  assert(entries.get('assets/icon.bin').length === 5, 'binary length');
});

await test('rejects unsafe ZIP paths', async () => {
  const zip = makeZip([
    { name: 'manifest.json', data: Buffer.from('{}'), method: 0 },
    { name: '../outside.txt', data: Buffer.from('no'), method: 0 },
  ]);
  try {
    await readZip(zip);
    throw new Error('unsafe path was accepted');
  } catch (error) {
    assert(/unsafe/i.test(error.message), error.message);
  }
});

function fixtureRelease(bytes = Buffer.from('release contents')) {
  return {
    tag_name: 'v2.0.0',
    name: 'v2.0.0',
    html_url: 'https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v2.0.0',
    body: 'Release notes',
    published_at: '2026-11-30T00:00:00Z',
    assets: [{
      name: 'meta-adops-toolkit-2.0.0.zip',
      browser_download_url: 'https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v2.0.0/meta-adops-toolkit-2.0.0.zip',
      size: bytes.length,
      digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
    }],
  };
}

await test('normalizes a release from the renamed repository', () => {
  const release = validateRelease(fixtureRelease());
  equal(release.version, '2.0.0', 'version');
  equal(release.asset.name, 'meta-adops-toolkit-2.0.0.zip', 'asset');
  equal(release.body, 'Release notes', 'notes');
  assert(release.htmlUrl.startsWith('https://github.com/IamAhmad-R/'), 'release URL');
});

await test('verifies release bytes and rejects same-size changed content', async () => {
  const bytes = Buffer.from('release contents');
  const { asset } = validateRelease(fixtureRelease(bytes));
  await verifyReleaseBytes(bytes, asset);
  const changed = Buffer.from(bytes);
  changed[0] ^= 1;
  const error = await verifyReleaseBytes(changed, asset).then(() => null, (error) => error);
  assert(/checksum/.test(error?.message), 'different bytes were accepted');
});

await test('requires the exact repository, version, asset path and checksum', () => {
  const bad = [
    (data) => { data.html_url = data.html_url.replace('meta-adops-toolkit', 'meta-ads-manager-clone-helper'); },
    (data) => { data.assets[0].browser_download_url += '?other=1'; },
    (data) => { data.assets[0].browser_download_url = data.assets[0].browser_download_url.replace('/v2.0.0/', '/v2.0.1/'); },
    (data) => { delete data.assets[0].digest; },
    (data) => { data.assets.push(data.assets[0]); },
  ];
  for (const alter of bad) {
    const data = fixtureRelease();
    alter(data);
    assert(rejects(() => validateRelease(data)), 'malformed release was accepted');
  }
});

function rejects(run) {
  try { run(); } catch { return true; }
  return false;
}
await test('manifest validation enforces the one product name and preserves key identity', () => {
  const manifest = { name: 'Meta AdOps Toolkit', manifest_version: 3, version: '2.0.0' };
  validatePackageManifest(manifest, '2.0.0', undefined);
  assert(rejects(() => validatePackageManifest({ ...manifest, name: 'Meta Ads Manager Clone Helper' }, '2.0.0', undefined)));
  assert(rejects(() => validatePackageManifest({ ...manifest, key: 'different' }, '2.0.0', undefined)));
  assert(rejects(() => validatePackageManifest(manifest, '2.0.1', undefined)));
});

await test('rejects release URLs from another repository', () => {
  let failed = false;
  try {
    validateRelease({
      tag_name: 'v1.9.0',
      html_url: 'https://github.com/other/repo/releases/tag/v1.9.0',
      assets: [{
        name: 'x.zip',
        browser_download_url: 'https://github.com/other/repo/releases/download/v1.9.0/x.zip',
        size: 10,
      }],
    });
  } catch {
    failed = true;
  }
  assert(failed, 'other repository release was accepted');
});

const encoder = new TextEncoder();
const encode = (text) => encoder.encode(text);
const current = { name: 'Meta AdOps Toolkit', manifest_version: 3, version: '1.0.0' };
const manifest = (version) => encode(JSON.stringify({ ...current, version }));
const packageZip = makeZip([
  { name: 'manifest.json', data: manifest('2.0.0') },
  { name: 'nested/new.txt', data: 'new' },
]);
const packageRelease = validateRelease(fixtureRelease(packageZip));

await test('retries an interrupted transfer from the stable URL and resets measured progress', async () => {
  const requests = [];
  const waits = [];
  const stages = [];
  const actual = await fetchUpdatePackage(packageRelease, undefined, {
    fetcher: async (url, { cache }) => {
      requests.push({ url, cache });
      if (requests.length === 1) throw new TypeError('Failed to fetch');
      if (requests.length === 2) return new Response(new ReadableStream({
        start(controller) { controller.error(new TypeError('Connection reset')); },
      }));
      return new Response(packageZip);
    },
    wait: async (ms) => waits.push(ms),
    progress: (stage, details) => stages.push([stage, details]),
  });
  strict.deepEqual(requests, ['default', 'no-store', 'no-store'].map((cache) => ({ url: packageRelease.asset.url, cache })));
  strict.deepEqual(waits, [500, 1500]);
  equal(actual.entries.size, 2, 'verified files');
  assert(stages.some(([stage, details]) => stage === 'downloading' && details.received === packageZip.length));
  strict.deepEqual(stages.slice(-2).map(([stage]) => stage), ['checksum', 'extracting']);
});

await test('bounds exhausted retries and does not repeat forbidden responses', async () => {
  for (const [status, expected] of [[503, 3], [404, 1], [403, 1]]) {
    let attempts = 0;
    await strict.rejects(fetchUpdatePackage(packageRelease, undefined, {
      fetcher: async () => { attempts++; return new Response(null, { status }); },
      wait: async () => {},
    }), new RegExp('HTTP ' + status));
    equal(attempts, expected, 'attempts');
  }
});

await test('honors Retry-After dates and seconds and stops at long or undefined rate limits', async () => {
  const now = Date.UTC(2026, 11, 5);
  for (const [headers, expected] of [
    [{ 'Retry-After': '3' }, 3000],
    [{ 'Retry-After': new Date(now + 4000).toUTCString() }, 4000],
    [{ 'Retry-After': '120' }, null],
    [{ 'X-RateLimit-Remaining': '0' }, null],
    [{ 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset': (now + 2500) / 1000 }, 2500],
  ]) {
    const times = [];
    let tries = 0;
    const lookup = fetchUpdateRelease({
      now: () => now,
      fetcher: async () => ++tries === 1
        ? new Response(null, { status: 403, headers })
        : Response.json(fixtureRelease(packageZip)),
      wait: async (ms) => times.push(ms),
    });
    if (expected === null) await strict.rejects(lookup, /rate limit/);
    else equal((await lookup).version, '2.0.0', 'retried version');
    strict.deepEqual(times, expected === null ? [] : [expected]);
  }
});

await test('applies the timeout to reading the body and respects user cancellation', async () => {
  const controller = new AbortController();
  let tries = 0;
  let requestSignal;
  await strict.rejects(fetchUpdateRelease({
    signal: controller.signal,
    fetcher: async (_url, { signal }) => {
      tries++;
      requestSignal = signal;
      return new Response(new ReadableStream({
        start(stream) {
          signal.addEventListener('abort', () => stream.error(signal.reason), { once: true });
          queueMicrotask(() => controller.abort());
        },
      }));
    },
    wait: async () => { throw new Error('cancelled request retried'); },
  }), { name: 'AbortError' });
  equal(tries, 1, 'cancelled attempt');
  assert(requestSignal.aborted);
});

await test('rejects corrupted ZIPs, checksum mismatches and truncated packages without retry', async () => {
  for (const [bytes, release, message] of [
    [Buffer.alloc(packageZip.length), packageRelease, /checksum/],
    [packageZip.subarray(0, 15), packageRelease, /size/],
    [Buffer.from('invalid archive'), validateRelease(fixtureRelease(Buffer.from('invalid archive'))), /ZIP is not usable/],
  ]) {
    let attempts = 0;
    await strict.rejects(fetchUpdatePackage(release, undefined, {
      fetcher: async () => { attempts++; return new Response(bytes); },
      wait: async () => { throw new Error('invalid package retried'); },
    }), message);
    equal(attempts, 1, 'corrupt attempts');
  }
});

await test('rejects case-folded, duplicate and file/directory aliases before installation', async () => {
  for (const pair of [
    ['src/file.js', 'src\\file.js'], ['Src/a.js', 'src/b.js'], ['a', 'a/b'],
    ['src/file.js', 'src/file.js.'], ['src/file.js', 'src/CON.js'],
    ['src/a.js', 'src/a.js:alternate'],
  ]) {
    await strict.rejects(readZip(makeZip(pair.map((name) => ({ name, data: 'x' })))), /path/);
  }
});

function fakeInstallation(initial = []) {
  const files = new Map(initial);
  const dirs = new Set(['', ...[...files.keys()].flatMap((path) => {
    const parts = path.split('/').slice(0, -1);
    return parts.map((_, index) => parts.slice(0, index + 1).join('/'));
  })]);
  const events = [];
  const notFound = () => new DOMException('File is missing', 'NotFoundError');
  const switches = {};
  const fileKey = (dir, name) => dir ? `${dir}/${name}` : name;
  function directory(parent) {
    return {
      isSameEntry: async (other) => parent === '' && other === root,
      async getDirectoryHandle(name, { create } = {}) {
        const path = fileKey(parent, name);
        if (create) dirs.add(path);
        if (!dirs.has(path)) throw notFound();
        return directory(path);
      },
      async getFileHandle(name, { create } = {}) {
        const path = fileKey(parent, name);
        switches.onOpen?.(path, create);
        if (create && !files.has(path)) files.set(path, encode(''));
        if (!files.has(path)) throw notFound();
        return {
          getFile: async () => new Blob([files.get(path)]),
          async createWritable() {
            let staged;
            return {
              async write(bytes) {
                events.push(['write', path]);
                await switches.onWrite?.(path);
                staged = bytes.slice();
              },
              async close() {
                events.push(['close', path]);
                files.set(path, staged);
                switches.onClose?.(path);
              },
              async abort() { events.push(['abort', path]); },
            };
          },
        };
      },
      async removeEntry(name) {
        const path = fileKey(parent, name);
        const removed = files.delete(path) || dirs.delete(path);
        if (!removed) throw notFound();
      },
    };
  }
  const root = directory('');
  const state = { record: {}, async save(value) { this.record = value; } };
  const install = (entries, version = '2.0.0', previous = state.record, base = current) =>
    installUpdate(root, entries, { current: base, version, state, previous });
  return { root, files, dirs, events, state, switches, install };
}

await test('validates identity and version of the selected extension folder', async () => {
  const fixture = fakeInstallation([['manifest.json', manifest('2.0.0')]]);
  await strict.rejects(verifyUpdateFolder(fixture.root, current), /does not match/);
  await strict.rejects(verifyUpdateFolder(fakeInstallation().root, current), /Could not read/);
  await verifyUpdateFolder(fixture.root, { ...current, version: '2.0.0' });
  await strict.rejects(fixture.install(new Map([['manifest.json', manifest('2.0.0')]])), /manifest changed/);
});

await test('skips identical bytes, updates modified files, and safely removes only proven obsolete files', async () => {
  const fixture = fakeInstallation([
    ['manifest.json', manifest('1.0.0')], ['same', encode('same')], ['modify', encode('old')],
    ['unmanaged', encode('outside the package')],
  ]);
  const first = new Map([
    ['manifest.json', manifest('2.0.0')], ['same', encode('same')], ['modify', encode('new')],
    ['nested/child/new', encode('new')], ['nested/obsolete', encode('obsolete')], ['edited', encode('bundle')],
  ]);
  strict.deepEqual(await fixture.install(first), { written: 5, skipped: 1, removed: 0 });
  strict.deepEqual(fixture.events.at(-1), ['close', 'manifest.json']);
  fixture.files.set('edited', encode('local edit'));
  const second = new Map([...first].filter(([path]) => !['nested/obsolete', 'edited'].includes(path)));
  second.set('manifest.json', manifest('3.0.0'));
  strict.deepEqual(await fixture.install(second, '3.0.0', fixture.state.record, { ...current, version: '2.0.0' }),
    { written: 1, skipped: 3, removed: 1 });
  equal(fixture.files.get('edited')[0], 'l'.charCodeAt(0), 'local modification');
  assert(fixture.files.has('unmanaged'));
  assert(!fixture.files.has('nested/obsolete'));
  for (const [path, expected] of second) strict.deepEqual(fixture.files.get(path), expected);
});

await test('waits for in-flight writes, aborts a failed stream without closing it and rolls back', async () => {
  const fixture = fakeInstallation([['manifest.json', manifest('1.0.0')], ['a', encode('old')]]);
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  fixture.switches.onWrite = async (path) => {
    if (path === 'a' && !fixture.events.some(([operation, name]) => operation === 'abort' && name === 'b')) await gate;
    if (path === 'b') {
      release();
      throw new DOMException('write was interrupted', 'AbortError');
    }
  };
  const entries = new Map([
    ['a', encode('new')], ['b', encode('new')], ['deeper/new.txt', encode('third')],
    ['manifest.json', manifest('2.0.0')],
  ]);
  await strict.rejects(fixture.install(entries), /Previous files were restored/);
  strict.deepEqual([...fixture.files], [['manifest.json', manifest('1.0.0')], ['a', encode('old')]]);
  assert(fixture.events.some(([op, name]) => op === 'abort' && name === 'b'));
  assert(!fixture.events.some(([op, name]) => op === 'close' && name === 'b'));
  assert(!fixture.events.some(([, name]) => name === 'manifest.json'), 'manifest was written after a failed data write');
  assert(!fixture.state.record.pending, 'verified rollback should clear recovery');
});

await test('retains pending recovery after permission loss and recovers only the original folder', async () => {
  const fixture = fakeInstallation([['manifest.json', manifest('1.0.0')], ['file', encode('old')]]);
  let blocked = false;
  fixture.switches.onClose = (path) => { if (path === 'file') blocked = true; };
  fixture.switches.onOpen = () => {
    if (blocked) throw new DOMException('permission lost', 'NotAllowedError');
  };
  const entries = new Map([['manifest.json', manifest('2.0.0')], ['file', encode('new')]]);
  await strict.rejects(fixture.install(entries), /Recovery is required/);
  assert(fixture.state.record.pending, 'durable rollback required');
  strict.deepEqual(fixture.files.get('manifest.json'), manifest('1.0.0'));
  await strict.rejects(recoverUpdate(fakeInstallation().root, fixture.state, fixture.state.record), /same extension folder/);
  await strict.rejects(fixture.install(entries), /Recover the previous/);
  fixture.switches.onClose = null;
  fixture.switches.onOpen = null;
  await recoverUpdate(fixture.root, fixture.state, fixture.state.record);
  strict.deepEqual(fixture.files.get('file'), encode('old'));
  assert(!fixture.state.record.pending);
});

console.log(`\n${passed} update checks passed (including network and installation)`);
