// Settings-page update checker and unpacked-extension updater.
//
// Chrome does not let an unpacked extension replace its own files silently.
// "Update now" downloads the release ZIP and asks the user to pick the
// extension folder with the File System Access API, verifies the folder and
// ZIP manifest, overwrites the files, and reloads the extension. If the picker
// is unavailable, the same ZIP can be downloaded for a manual replacement.
import { isNewer, validateRelease, validatePackageManifest, verifyReleaseBytes, UPDATE_API } from '../src/lib/updates.js';
import { readZip } from '../src/lib/zip.js';

const CURRENT = chrome.runtime.getManifest();
const CURRENT_VERSION = CURRENT.version;

let release = null;
let busy = false;
let reloading = false;

const $ = (id) => document.getElementById(id);

function setStatus(text, kind = '') {
  const node = $('updateStatus');
  if (!node) return;
  const running = /…$/.test(text);
  node.textContent = running ? text.slice(0, -1) : text;
  node.className = `status ${kind}`.trim();
  node.classList.toggle('adops-dots', running);
}

function setBusy(value) {
  busy = value;
  for (const id of ['checkUpdates', 'updateNow', 'downloadUpdate', 'openRelease', 'reloadExtension']) {
    const button = $(id);
    if (button) button.disabled = value;
  }
}

function render() {
  if (!$('updateCurrent')) return;
  $('updateCurrent').textContent = `v${CURRENT_VERSION}`;
  $('updateLatest').textContent = release ? `v${release.version}` : 'Not checked';
  const newer = release ? isNewer(release.version, CURRENT_VERSION) : false;
  $('updateNow').hidden = !newer;
  $('downloadUpdate').hidden = !newer;
  $('openRelease').hidden = !release;
  if (newer) $('updateNow').textContent = `Update to v${release.version}`;
  const notes = $('updateNotes');
  notes.hidden = !release?.body;
  notes.textContent = release?.body || '';
  if (typeof window.showDirectoryPicker !== 'function') {
    $('updateNow').hidden = true;
    $('downloadUpdate').hidden = !newer;
  }
}

async function fetchWithTimeout(url, options = {}, timeout = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkForUpdates() {
  if (busy) return;
  setBusy(true);
  setStatus('Checking GitHub releases…');
  try {
    const response = await fetchWithTimeout(UPDATE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      redirect: 'error',
    });
    if (response.status === 404) {
      release = null;
      render();
      setStatus('No GitHub release has been published yet.', 'error');
      return;
    }
    if (response.status === 403) {
      setStatus('GitHub rate limit reached. Try again later or open the release page.', 'error');
      return;
    }
    if (!response.ok) {
      throw new Error(`GitHub returned HTTP ${response.status}.`);
    }
    release = validateRelease(await response.json());
    render();
    if (isNewer(release.version, CURRENT_VERSION)) {
      setStatus(`v${release.version} is available. Update now or download the ZIP.`, 'ok');
    } else {
      setStatus(`You are up to date on v${CURRENT_VERSION}.`, 'ok');
    }
  } catch (error) {
    const message = error?.name === 'AbortError'
      ? 'GitHub did not answer in time. Try again.'
      : String(error?.message || error);
    setStatus(message, 'error');
  } finally {
    setBusy(false);
  }
}

function normalizeEntries(entries) {
  if (entries.has('manifest.json')) return entries;
  const manifests = [...entries.keys()].filter((path) => path.endsWith('/manifest.json'));
  if (manifests.length !== 1) {
    throw new Error('The update ZIP does not contain one root manifest.json.');
  }
  const prefix = manifests[0].slice(0, -'manifest.json'.length);
  const normalized = new Map();
  for (const [path, bytes] of entries) {
    if (!path.startsWith(prefix)) continue;
    const relative = path.slice(prefix.length);
    if (relative) normalized.set(relative, bytes);
  }
  return normalized;
}

async function verifySelectedFolder(directory) {
  let manifest;
  try {
    const handle = await directory.getFileHandle('manifest.json');
    manifest = JSON.parse(await (await handle.getFile()).text());
  } catch {
    throw new Error('That folder has no manifest.json. Select the extension folder itself.');
  }
  try {
    validatePackageManifest(manifest, CURRENT_VERSION, CURRENT.key);
  } catch {
    throw new Error('That folder belongs to a different extension. Select this extension’s folder.');
  }
}

async function downloadVerifiedPackage() {
  setStatus(`Downloading v${release.version}…`);
  const response = await fetch(release.asset.url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok || !response.body) throw new Error(`GitHub returned HTTP ${response.status} for the ZIP.`);
  const buffer = new Uint8Array(release.asset.size);
  const reader = response.body.getReader();
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.byteLength > buffer.byteLength) throw new Error('The update ZIP exceeds its declared size.');
      buffer.set(value, received);
      received += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  await verifyReleaseBytes(buffer.subarray(0, received), release.asset);
  const entries = normalizeEntries(await readZip(buffer));
  const manifestBytes = entries.get('manifest.json');
  if (!manifestBytes) throw new Error('The update ZIP has no manifest.json.');
  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(manifestBytes));
  } catch {
    throw new Error('The update ZIP manifest is not valid JSON.');
  }
  validatePackageManifest(manifest, release.version, CURRENT.key);
  return { buffer, entries };
}

async function writeEntries(directory, entries) {
  const paths = [...entries.keys()].sort((left, right) => {
    if (left === 'manifest.json') return 1;
    if (right === 'manifest.json') return -1;
    return left.localeCompare(right);
  });
  for (const path of paths) {
    const segments = path.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
      throw new Error(`The ZIP contains an unsafe path: ${path}`);
    }
    let parent = directory;
    for (const segment of segments.slice(0, -1)) {
      parent = await parent.getDirectoryHandle(segment, { create: true });
    }
    const file = await parent.getFileHandle(segments[segments.length - 1], { create: true });
    const writable = await file.createWritable();
    try {
      await writable.write(entries.get(path));
    } finally {
      await writable.close();
    }
  }
}

async function downloadZip() {
  if (busy || !release?.asset || !isNewer(release.version, CURRENT_VERSION)) return;
  setBusy(true);
  let url;
  try {
    const { buffer } = await downloadVerifiedPackage();
    url = URL.createObjectURL(new Blob([buffer], { type: 'application/zip' }));
    await chrome.downloads.download({
      url,
      filename: release.asset.name,
      saveAs: true,
    });
    setStatus(
      `ZIP download started. Unzip it over the extension folder, then click Reload extension.`,
      'ok',
    );
  } catch (error) {
    setStatus(String(error?.message || error), 'error');
  } finally {
    if (url) setTimeout(() => URL.revokeObjectURL(url), 30000);
    setBusy(false);
  }
}

async function updateNow() {
  if (busy || !release?.asset || !isNewer(release.version, CURRENT_VERSION)) return;
  if (typeof window.showDirectoryPicker !== 'function') {
    await downloadZip();
    return;
  }

  setBusy(true);
  setStatus('Select this extension’s folder (the one containing manifest.json)…');
  let directory;
  let writingStarted = false;
  try {
    directory = await window.showDirectoryPicker({
      id: 'amh-extension-folder',
      mode: 'readwrite',
    });
  } catch (error) {
    setBusy(false);
    setStatus(`Update cancelled: ${String(error?.message || error)}`);
    return;
  }

  try {
    await verifySelectedFolder(directory);
    const { entries } = await downloadVerifiedPackage();
    if (!window.confirm(
      `Replace this extension’s files with v${release.version}?\n\n` +
      'The extension will reload automatically. Existing open tabs may need a refresh.',
    )) {
      setStatus('Update cancelled. No files were changed.');
      return;
    }
    setStatus(`Writing v${release.version} files…`);
    writingStarted = true;
    await writeEntries(directory, entries);
    reloading = true;
    setStatus(`Updated to v${release.version}. Reloading the extension…`, 'ok');
    setTimeout(() => chrome.runtime.reload(), 900);
  } catch (error) {
    setStatus(
      `${String(error?.message || error)} ` +
      (writingStarted
        ? 'Some files may already have been written; re-run the update or replace the folder manually.'
        : 'You can still download the ZIP and replace the folder manually.'),
      'error',
    );
  } finally {
    if (!reloading) setBusy(false);
  }
}

export function initUpdatePanel() {
  if (!$('updateCurrent')) return;
  $('updateCurrent').textContent = `v${CURRENT_VERSION}`;
  $('checkUpdates').addEventListener('click', checkForUpdates);
  $('updateNow').addEventListener('click', updateNow);
  $('downloadUpdate').addEventListener('click', downloadZip);
  $('openRelease').addEventListener('click', () => {
    if (release) chrome.tabs.create({ url: release.htmlUrl });
  });
  $('reloadExtension').addEventListener('click', () => chrome.runtime.reload());
  render();
}
