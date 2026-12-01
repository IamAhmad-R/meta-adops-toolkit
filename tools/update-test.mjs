// Version comparison and release-ZIP parsing for the settings updater.
import { deflateRawSync } from 'node:zlib';
import { readZip } from '../extension/src/lib/zip.js';
import { createHash } from 'node:crypto';
import { compareVersions, isNewer, validateRelease, verifyReleaseBytes, validatePackageManifest } from '../extension/src/lib/updates.js';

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

console.log(`\n${passed} update checks passed`);
