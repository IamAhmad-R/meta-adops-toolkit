// Saves the prepared videos into one folder, so Chrome never asks per file.
import { periodLabel } from '../src/features/videos.js';
import { mapLimit } from '../src/lib/pool.js';
import { i as isMetaMediaUrl } from '../vendor/adlibrary/assets/media-url-52q1tXKp.js';

const $ = (id) => document.getElementById(id);
const PARALLEL = 3;
const canPickFolder = typeof window.showDirectoryPicker === 'function';
const access = { mode: 'readwrite' };
let folder = null;
let rows = [];
let saving = false;

function folderStore(mode, operation) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('adops-video-folder', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('folder');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction('folder', mode);
      const request = operation(transaction.objectStore('folder'));
      transaction.oncomplete = () => { open.result.close(); resolve(request.result); };
      transaction.onabort = () => { open.result.close(); reject(transaction.error); };
    };
  });
}

function setStatus(text, tone = '') {
  $('status').textContent = text;
  $('status').dataset.tone = tone;
}

const waiting = () => rows.filter((row) => row.url && !['saved', 'started'].includes(row.outcome));

function render() {
  const failed = waiting().some(({ outcome }) => outcome === 'failed');
  $('save').textContent = failed ? 'Retry failed videos' : !canPickFolder ? 'Download all' :
    folder ? `Save all to “${folder.name}”` : 'Choose folder and save all';
  $('save').disabled = saving || !waiting().length;
  $('change').hidden = !folder;
  $('change').disabled = $('save').disabled;
  $('hint').hidden = Boolean(folder) || !canPickFolder;
}

function show(row) {
  row.cell.textContent = { ready: 'Ready', saving: 'Saving…', saved: 'Saved', started: 'Started in Chrome',
    'no-video': 'No video in this ad' }[row.outcome] || row.error;
  row.cell.dataset.tone = { saved: 'success', failed: 'error' }[row.outcome] || '';
}

// Names are reserved one at a time, so ads that share a name never overwrite each other.
async function freeName(name, taken) {
  const stem = name.replace(/\.mp4$/, '');
  for (let copy = 0; ; copy++) {
    const candidate = copy ? `${stem} (${copy}).mp4` : name;
    if (taken.has(candidate.toLowerCase())) continue;
    try { await folder.getFileHandle(candidate); }
    catch (error) {
      if (error.name !== 'NotFoundError') throw error;
      taken.add(candidate.toLowerCase());
      return candidate;
    }
  }
}

async function saveFile(row) {
  const response = await fetch(row.url, { credentials: 'omit' });
  if (!response.ok || !response.body || !isMetaMediaUrl(response.url)) {
    throw new Error(`Meta did not send this video (${response.status}).`);
  }
  const file = await folder.getFileHandle(row.savedAs, { create: true });
  try {
    // A failed stream discards the partial data; the empty file is removed below.
    await response.body.pipeTo(await file.createWritable());
  } catch (error) {
    await folder.removeEntry(row.savedAs).catch(() => {});
    throw error;
  }
}

async function saveAll() {
  const jobs = waiting();
  if (saving || !jobs.length) return;
  saving = true;
  // Refreshing this tab must not save a second copy of everything.
  void chrome.storage.session.remove(location.hash.slice(1));
  render();
  let done = 0;
  const progress = () => setStatus(`Saving ${done} of ${jobs.length}… Keep this tab open.`);
  progress();
  try {
    if (canPickFolder) {
      const taken = new Set();
      for (const row of jobs) row.savedAs = await freeName(row.filename, taken);
    }
    await mapLimit(jobs, PARALLEL, async (row) => {
      row.outcome = 'saving';
      show(row);
      try {
        if (canPickFolder) {
          await saveFile(row);
          row.outcome = 'saved';
          row.fileCell.textContent = row.savedAs;
        } else {
          await chrome.downloads.download({ url: row.url, filename: `AdsManager/${row.filename}`, conflictAction: 'uniquify', saveAs: false });
          row.outcome = 'started';
        }
      } catch (error) {
        row.outcome = 'failed';
        row.error = error.message;
      }
      done++;
      show(row);
      progress();
    });
    finish();
  } catch (error) {
    setStatus(error.message, 'error');
  } finally {
    saving = false;
    render();
  }
}

function finish() {
  const count = (outcome) => rows.filter((row) => row.outcome === outcome).length;
  const failed = count('failed');
  setStatus([count('saved') && `${count('saved')} saved to “${folder?.name}”`, count('started') && `${count('started')} started in Chrome`,
    failed && `${failed} failed`, count('no-video') && `${count('no-video')} without a video`].filter(Boolean).join(', ') + '.',
  failed ? 'error' : 'success');
}

async function chooseFolder() {
  folder = await window.showDirectoryPicker({ id: 'amh-ad-videos', startIn: 'downloads', ...access });
  await folderStore('readwrite', (store) => store.put(folder, 'current')).catch(() => {});
}

async function start(pick) {
  try {
    // Chrome opens the picker or permission prompt only directly after a click.
    if (canPickFolder) {
      if (pick || !folder) await chooseFolder();
      else if (await folder.requestPermission(access) !== 'granted') {
        setStatus('Chrome needs permission to save in this folder.', 'warning');
        return;
      }
    }
    await saveAll();
  } catch (error) {
    if (error.name !== 'AbortError') setStatus(error.message, 'error');
    render();
  }
}

async function init() {
  $('save').addEventListener('click', () => start(false));
  $('change').addEventListener('click', () => start(true));
  window.addEventListener('beforeunload', (event) => { if (saving) event.preventDefault(); });
  const key = location.hash.slice(1);
  const job = key.startsWith('videoJob:') && (await chrome.storage.session.get(key))[key];
  if (!job) throw new Error('This list has expired. Select the ads and click Download videos again.');
  $('summary').textContent = `${job.adIds.length} ad${job.adIds.length === 1 ? '' : 's'} selected · purchases: ${periodLabel(job.period)}`;
  const response = await chrome.runtime.sendMessage({ action: 'prepareVideos', ...job });
  if (!response?.ok) throw new Error(response?.error || 'The extension did not respond.');
  rows = response.result;
  for (const row of rows) {
    const line = document.createElement('tr');
    row.fileCell = line.insertCell();
    row.cell = line.insertCell();
    row.fileCell.textContent = row.filename || row.name || `Ad ${row.adId}`;
    show(row);
    $('rows').append(line);
  }
  $('results').hidden = false;
  if (!waiting().length) { finish(); return; }
  if (canPickFolder) {
    folder = await folderStore('readonly', (store) => store.get('current')).catch(() => null) || null;
    // Chrome can remember the permission; then nothing needs a click.
    if (folder && await folder.queryPermission(access) === 'granted') { await saveAll(); return; }
  }
  setStatus(`${waiting().length} video${waiting().length === 1 ? '' : 's'} ready to save.`);
  render();
}

init().catch((error) => setStatus(error.message, 'error'));
