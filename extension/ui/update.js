import { isNewer } from '../src/lib/updates.js';
import { fetchUpdatePackage, fetchUpdateRelease } from '../src/lib/update-download.js';
import { installUpdate, recoverUpdate, verifyUpdateFolder } from '../src/lib/install-update.js';
import { updateState, withUpdateLock } from '../src/lib/update-state.js';

const CURRENT = chrome.runtime.getManifest();
const CURRENT_VERSION = CURRENT.version;
const $ = (id) => document.getElementById(id);
const buttons = ['checkUpdates', 'updateNow', 'downloadUpdate', 'openRelease', 'reloadExtension'];
let release = null;
let pending = false;
let busy = false;
let anotherTabBusy = false;
let channel;

function setStatus(text, kind = '') {
  const node = $('updateStatus');
  if (!node) return;
  const running = /…$/.test(text);
  node.textContent = running ? text.slice(0, -1) : text;
  node.className = `status ${kind}`.trim();
  node.classList.toggle('adops-dots', running);
}

function render() {
  $('updateCurrent').textContent = `v${CURRENT_VERSION}`;
  $('updateLatest').textContent = release ? `v${release.version}` : 'Not checked';
  const newer = release && isNewer(release.version, CURRENT_VERSION);
  $('updateNow').hidden = !(pending || newer) || typeof window.showDirectoryPicker !== 'function';
  $('updateNow').textContent = pending ? 'Recover previous update' : `Update to v${release?.version}`;
  $('downloadUpdate').hidden = !newer;
  $('openRelease').hidden = !release;
  $('updateNotes').hidden = !release?.body;
  $('updateNotes').textContent = release?.body || '';
  for (const id of buttons) $(id).disabled = busy || anotherTabBusy || (id === 'reloadExtension' && pending);
}

function progressReporter() {
  let lastStage;
  let lastUpdate = -Infinity;
  let lastText;
  return (stage, detail = {}) => {
    const { received, total, done, rateLimited } = detail;
    const now = performance.now();
    if (stage === lastStage && now - lastUpdate < 100 && received !== total && done !== total) return;
    const messages = {
      checking: 'Checking for updates…',
      resolving: 'Checking release asset…',
      retry: rateLimited ? 'GitHub is rate limiting requests. Waiting to retry…' : 'Connection interrupted. Retrying…',
      downloading: `Downloading update — ${Math.floor(received / total * 100)}%`,
      checksum: 'Verifying package…',
      extracting: 'Extracting files…',
      inspecting: 'Inspecting installed files…',
      backup: 'Saving recovery information…',
      writing: `Writing files — ${done}/${total}`,
      cleanup: 'Removing obsolete managed files…',
      verifying: 'Verifying installation…',
      manifest: 'Verifying installation and saving manifest…',
      recording: 'Recording the verified installation…',
      rollback: 'Restoring previous files…',
    };
    // Write counts and download bytes come directly from closed streams and received bytes.
    if (messages[stage] === lastText) return;
    setStatus(messages[stage]);
    lastStage = stage;
    lastUpdate = now;
    lastText = messages[stage];
  };
}

async function exclusive(task) {
  if (busy || anotherTabBusy) return;
  busy = true;
  render();
  try {
    await withUpdateLock(async () => {
      channel.postMessage('busy');
      const cancellation = new AbortController();
      const cancel = () => {
        cancellation.abort();
        channel.postMessage('idle');
      };
      window.addEventListener('pagehide', cancel, { once: true });
      try {
        await task({ signal: cancellation.signal, progress: progressReporter() });
      } finally {
        window.removeEventListener('pagehide', cancel);
        channel.postMessage('idle');
      }
    }, () => setStatus('An update action is already running in another Settings tab.'));
  } catch (error) {
    setStatus(error.name === 'AbortError' ? 'Update cancelled. No installation changes were made.' : error.message, 'error');
  } finally {
    busy = false;
    render();
  }
}

async function checkForUpdates(hooks) {
  release = await fetchUpdateRelease(hooks);
  setStatus(isNewer(release.version, CURRENT_VERSION)
    ? `v${release.version} is available. Update now or download the ZIP.`
    : `You are up to date on v${CURRENT_VERSION}.`, 'ok');
}

async function downloadZip(hooks) {
  if (!release || !isNewer(release.version, CURRENT_VERSION)) return;
  const { buffer } = await fetchUpdatePackage(release, CURRENT.key, hooks);
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/zip' }));
  try {
    await chrome.downloads.download({ url, filename: release.asset.name, saveAs: true });
    setStatus('ZIP download started. Unzip it over the extension folder, then click Reload extension.', 'ok');
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

async function updateNow(hooks) {
  if (typeof window.showDirectoryPicker !== 'function') return;
  setStatus('Select this extension’s folder (the one containing manifest.json)…');
  // Open the picker in the immediately granted lock callback while the user
  // gesture is still active. Do not await disk or network work before opening it.
  const directory = await window.showDirectoryPicker({ id: 'amh-extension-folder', mode: 'readwrite' });
  const previous = await updateState.load();
  pending = Boolean(previous.pending);
  if (pending) {
    if (!window.confirm('Restore the previous version in the selected folder?')) {
      setStatus('Recovery cancelled. No files were changed.');
      return;
    }
    hooks.progress('rollback');
    await recoverUpdate(directory, updateState, previous);
    pending = false;
    setStatus('Previous installation restored and verified. Check for updates to try again.', 'ok');
    return;
  }
  if (!release || !isNewer(release.version, CURRENT_VERSION)) return;
  await verifyUpdateFolder(directory, CURRENT);
  const { entries } = await fetchUpdatePackage(release, CURRENT.key, hooks);
  if (!window.confirm(
    `Replace this extension’s files with v${release.version}?\n\n` +
    'The extension will reload automatically after verification. Existing open tabs may need a refresh.',
  )) {
    setStatus('Update cancelled. No files were changed.');
    return;
  }
  hooks.signal.throwIfAborted();
  try {
    await installUpdate(directory, entries, {
      current: CURRENT, version: release.version, state: updateState, previous, progress: hooks.progress,
    });
  } catch (error) {
    // If the recovery store is inaccessible, err on the side of withholding reload.
    pending = await updateState.load().then((record) => Boolean(record.pending), () => true);
    throw error;
  }
  setStatus(`Update v${release.version} installed and verified. Reloading the extension…`, 'ok');
  // Keep the cross-tab lock until the scheduled reload has been invoked.
  await new Promise((resolve) => setTimeout(() => {
    chrome.runtime.reload();
    resolve();
  }, 900));
}

async function reloadExtension() {
  pending = Boolean((await updateState.load()).pending);
  if (pending) {
    setStatus('Recover the previous update before reloading.', 'error');
    return;
  }
  chrome.runtime.reload();
}

export function initUpdatePanel() {
  if (!$('updateCurrent')) return;
  channel = new BroadcastChannel('adops-extension-updater');
  channel.onmessage = async ({ data }) => {
    if (data === 'busy') {
      anotherTabBusy = true;
    } else if (data === 'idle') {
      anotherTabBusy = false;
      await refreshRecovery();
    }
    render();
  };
  // An interrupted tab can close before releasing its busy indicator.
  window.addEventListener('focus', async () => {
    if (busy) return;
    anotherTabBusy = (await navigator.locks.query()).held.some(({ name }) => name === 'adops-extension-updater');
    await refreshRecovery();
    render();
  });
  $('checkUpdates').addEventListener('click', () => exclusive(checkForUpdates));
  $('updateNow').addEventListener('click', () => exclusive(updateNow));
  $('downloadUpdate').addEventListener('click', () => exclusive(downloadZip));
  $('openRelease').addEventListener('click', () => {
    if (release) chrome.tabs.create({ url: release.htmlUrl });
  });
  $('reloadExtension').addEventListener('click', () => exclusive(reloadExtension));
  render();
  void refreshRecovery().then(render);
}

async function refreshRecovery() {
  try {
    const wasPending = pending;
    pending = Boolean((await updateState.load()).pending);
    if (pending && !wasPending && !busy) {
      setStatus('A previous update was interrupted. Recover the installation before reloading.', 'error');
    }
  } catch {
    pending = true;
    if (!busy) setStatus('The update recovery store is unavailable.', 'error');
  }
}
