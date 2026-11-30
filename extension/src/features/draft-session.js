import { readDraftSource } from './draft-source.js';

const KEY = 'nativeDraftRun';
const SNAPSHOT_KEY = 'draftSourceSnapshot';
let queue = Promise.resolve();
let apiBusy = false;
let reserving = false;
const exclusive = (task) => {
  const next = queue.then(task);
  queue = next.catch(() => {});
  return next;
};
const read = async () => (await chrome.storage.session.get(KEY))[KEY] || null;
const write = (run) => chrome.storage.session.set({ [KEY]: run });
const safe = (message) => Object.assign(new Error(message), { draftSafe: true });

async function localRunning(tabId, runId = null, frameId = 0) {
  try {
    const local = await chrome.tabs.sendMessage(tabId, { action: 'draftLocalStatus' }, { frameId });
    return local?.running === true && (!runId || local.runId === runId);
  } catch {
    return false;
  }
}

function hasEdits(run) {
  if (run.result?.kind === 'attach') {
    return (run.result.rows || []).some((row) => row.attached || row.saved);
  }
  return run.result?.duplicationAttempted === true;
}

const snapshot = async () => (await chrome.storage.session.get(SNAPSHOT_KEY))[SNAPSHOT_KEY] || null;

const DRAFT_BUILD = '2026-11-30-1';

async function probeFrame(tabId, frameId = 0) {
  try {
    const probe = await chrome.tabs.sendMessage(tabId, { action: 'attachProbe' }, { frameId });
    return { responded: Boolean(probe), ok: probe?.ok === true, text: probe?.text === true,
      build: probe?.build || null };
  } catch {
    return { responded: false, ok: false, text: false, build: null };
  }
}

// Tabs opened before an extension reload keep the old content script. Reload
// once when the build marker is missing/old so the current selectors are live.
async function ensureDraftScripts(tabId) {
  const probe = await probeFrame(tabId, 0);
  if (probe.responded && probe.build === DRAFT_BUILD) return true;
  if (!chrome.tabs?.reload) return false;
  try { await chrome.tabs.reload(tabId); } catch { return false; }
  for (let i = 0; i < 30; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const next = await probeFrame(tabId, 0);
    if (next.responded && next.build === DRAFT_BUILD) return true;
  }
  return false;
}

async function owner(runId, sender) {
  const run = await read();
  if (!run || run.runId !== runId || sender.tab?.id !== run.tabId || sender.frameId == null) {
    throw safe('This draft run does not own the tab.');
  }
  if (run.frameId == null) {
    run.frameId = sender.frameId;
    await write(run);
  }
  if (run.frameId !== sender.frameId) throw safe('This draft run does not own the frame.');
  return run;
}

export async function withApiMutation(task) {
  if (apiBusy || reserving) throw new Error('Another operation is running.');
  apiBusy = true;
  try {
    if (await read()) throw new Error('Review and dismiss the native draft run before running other changes.');
    return await task();
  } finally { apiBusy = false; }
}

export async function setMutationFeature(key, enabled) {
  if (enabled) return chrome.storage.sync.set({ [key]: enabled });
  if (apiBusy || reserving) throw safe('Wait for the current operation to finish before switching this feature off.');
  reserving = true;
  try {
    return await exclusive(async () => {
      if (await read()) throw safe('Stop, review and dismiss the native draft run before switching this feature off.');
      await chrome.storage.sync.set({ [key]: false });
    });
  } finally {
    reserving = false;
  }
}

export const draftHandlers = {
  async captureSource({ tabId }) {
    if (apiBusy || reserving) throw new Error('Another operation is running.');
    if (await read()) throw new Error('Finish or dismiss the current run first.');
    const tab = await chrome.tabs.get(tabId);
    const context = globalThis.AMHDraft.selection(tab.url);
    const source = await readDraftSource(context);
    await chrome.storage.session.set({ [SNAPSHOT_KEY]: { ...source, capturedAt: Date.now() } });
    return { adsetId: source.adsetId, name: source.name, count: source.rows.length };
  },

  async snapshotInfo() {
    const source = await snapshot();
    return source ? { adsetId: source.adsetId, name: source.name,
      count: source.rows.length, capturedAt: source.capturedAt,
      rows: source.rows.map(({ sourceAdId, name, postId, pageId }) => ({ sourceAdId, name, postId, pageId })) } : null;
  },

  async attachStart({ tabId, sourceAdId = null }) {
    if (apiBusy || reserving) throw new Error('Another operation is running.');
    reserving = true;
    try {
      return await exclusive(async () => {
        const existing = await read();
        if (existing && (existing.result?.status === 'running' || hasEdits(existing))) {
          throw new Error('A run already exists. Open its results and inspect it first.');
        }
        if (existing && await localRunning(existing.tabId, existing.runId, existing.frameId ?? 0)) {
          throw new Error('The previous run is still active in its tab. Wait for it to stop.');
        }
        const tab = await chrome.tabs.get(tabId);
        await ensureDraftScripts(tabId);
        const source = await snapshot();
        if (!source?.rows?.length) throw new Error('No captured source posts. Select the source ad set and click Capture source posts first.');
        let payload = { ...source, pageUrl: tab.url };
        if (sourceAdId) {
          const row = source.rows.find((candidate) => candidate.sourceAdId === sourceAdId);
          if (!row) throw new Error('That source ad is not in the capture. Capture the source ad set again.');
          payload = { ...source, pageUrl: tab.url, current: true, rows: [row] };
        }
        const run = { runId: crypto.randomUUID(), tabId, frameId: null, stopRequested: false,
          result: { mode: 'draft', kind: 'attach', status: 'running', phase: 'Matching selected ads',
            rows: [], duplicationAttempted: false, sourceAdsetId: source.adsetId } };

        // Find the frame that actually contains the Setup control. The editor
        // renders asynchronously, so keep probing for a bounded time.
        let frameId = null;
        let frames = [];
        let probes = [];
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline) {
          try {
            frames = await chrome.webNavigation.getAllFrames({ tabId });
          } catch { frames = []; }
          if (!frames.length) break;
          probes = await Promise.all(frames.map(async (frame) => {
            if (frame.frameId == null) return { frameId: frame.frameId, responded: false, ok: false, text: false };
            try {
              const probe = await chrome.tabs.sendMessage(tabId, { action: 'attachProbe' }, { frameId: frame.frameId });
              return { frameId: frame.frameId, responded: Boolean(probe), ok: probe?.ok === true, text: probe?.text === true };
            } catch {
              return { frameId: frame.frameId, responded: false, ok: false, text: false };
            }
          }));
          const trueFrames = frames.filter((frame, index) => probes[index].ok);
          const chosen = trueFrames.find((frame) => /adsmanager/i.test(frame.url || '')) || trueFrames[0];
          frameId = chosen?.frameId ?? null;
          if (frameId != null) break;
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
        if (frames.length && frameId == null) {
          const anyResponded = probes.some((probe) => probe.responded);
          if (!anyResponded) {
            throw new Error(`The helper is not loaded in that tab (${frames.length} frames). ` +
              'Reload the editor tab, then retry.');
          }
          // Setup is lazy-rendered; start in the top frame and let the editor
          // scroll/wait for it instead of failing before the run begins.
          frameId = frames.find((frame) => frame.frameId === 0)?.frameId ?? frames[0].frameId;
        }

        run.frameId = frameId;
        await write(run);
        let response;
        try {
          response = frameId == null
            ? await chrome.tabs.sendMessage(tabId, { action: 'attachBegin', runId: run.runId, snapshot: payload })
            : await chrome.tabs.sendMessage(tabId, { action: 'attachBegin', runId: run.runId, snapshot: payload }, { frameId });
        } catch { response = null; }
        if (!response?.ok) {
          run.result.status = 'stopped';
          run.result.phase = 'Stopped before editing';
          run.result.error = typeof response?.error === 'string' && response.error
            ? response.error
            : 'The Ads Manager content script did not answer. Reload the tab and the extension, then retry.';
          await write(run);
          return run;
        }
        return run;
      });
    } finally { reserving = false; }
  },
  async draftStart({ tabId }) {
    if (apiBusy || reserving) throw new Error('Another operation is running.');
    reserving = true;
    try {
      return await exclusive(async () => {
        const existing = await read();
        // A run that never reached the Duplicate click created nothing, so it
        // can be replaced. Anything that attempted duplication stays locked
        // until it is reviewed.
        if (existing && (existing.result?.status === 'running' || hasEdits(existing))) {
          throw new Error('A draft run already exists. Open its results and inspect it first.');
        }
        if (existing && await localRunning(existing.tabId, existing.runId, existing.frameId ?? 0)) {
          throw new Error('The previous draft run is still active in its tab. Wait for it to stop.');
        }
        await ensureDraftScripts(tabId);
        const run = { runId: crypto.randomUUID(), tabId, frameId: 0, stopRequested: false,
          result: { mode: 'draft', status: 'running', phase: 'Reading source ads', rows: [], duplicationAttempted: false } };
        await write(run);
        let response;
        try {
          response = await chrome.tabs.sendMessage(tabId, { action: 'draftBegin', runId: run.runId }, { frameId: 0 });
        } catch { response = null; }
        if (!response?.ok) {
          run.result.status = 'stopped';
          run.result.phase = 'Stopped before duplication';
          run.result.error = typeof response?.error === 'string' && response.error
            ? response.error
            : 'The Ads Manager content script did not answer. Reload the tab and the extension, then retry.';
          await write(run);
          return run;
        }
        if (response.context) {
          run.sourceAdsetId = response.context.adsetId;
          run.accountId = response.context.accountId;
          await write(run);
        }
        return run;
      });
    } finally { reserving = false; }
  },

  async draftRead({ runId, context }, sender) {
    const check = async () => {
      const run = await owner(runId, sender);
      if (run.stopRequested) throw safe('Stopped before the next source read.');
      if (!context || !/^\d+$/.test(context.adsetId || '') || !/^\d+$/.test(context.accountId || '')) {
        throw safe('The source context is invalid.');
      }
      let tab;
      try { tab = await chrome.tabs.get(run.tabId); } catch { throw safe('The Ads Manager tab was closed.'); }
      // Ads Manager rewrites its URL asynchronously. Read the source with the
      // pinned IDs; only a *different* numeric selection is a real change.
      const current = globalThis.AMHDraft.selectionIfPresent(tab.url);
      if (current && (current.adsetId !== context.adsetId || current.accountId !== context.accountId)) {
        throw safe(`The Ads Manager selection changed (ad set ${context.adsetId} → ${current.adsetId}). Source reads stopped before duplication.`);
      }
    };
    try { return await readDraftSource(context, check); }
    catch (error) {
      const sanitized = safe(globalThis.AMHDraft.safeError(error));
      sanitized.sourceRows = error.sourceRows;
      throw sanitized;
    }
  },

  async draftCheckpoint({ runId, result }, sender) {
    return exclusive(async () => {
      const run = await owner(runId, sender);
      run.result = result;
      await write(run);
      return true;
    });
  },

  async draftStatus() {
    const run = await read();
    if (!run || run.result.status !== 'running') return run;
    // The editor frame reports its ID on the first checkpoint. Do not mark a
    // just-started frame run as interrupted before that.
    if (run.frameId == null) return run;
    // A navigation or extension reload interrupts the run.
    if (await localRunning(run.tabId, run.runId, run.frameId)) return run;
    return exclusive(async () => {
      const latest = await read();
      if (latest?.runId !== run.runId || latest.result.status !== 'running') return latest;
      latest.result.status = 'needs-inspection';
      latest.result.phase = 'Needs inspection';
      latest.result.error = 'The tab or content script was interrupted. Saved progress is shown; inspect Ads Manager before another run.';
      await write(latest);
      return latest;
    });
  },

  async draftStop({ runId }) {
    const run = await exclusive(async () => {
      const current = await read();
      if (!current || current.runId !== runId) throw safe('No matching draft run.');
      current.stopRequested = true;
      await write(current);
      return current;
    });
    try { await chrome.tabs.sendMessage(run.tabId, { action: 'draftStop', runId }, { frameId: run.frameId ?? 0 }); }
    catch { /* Status will retain the interrupted run for inspection. */ }
    return true;
  },

  async draftDismiss({ runId }) {
    return exclusive(async () => {
      const run = await read();
      if (!run || run.runId !== runId) return true;
      if (run.result.status === 'running') throw safe('Stop the run and wait for its results first.');
      // Check the content owner too; never release a lease from a stale status.
      if (await localRunning(run.tabId, run.runId, run.frameId ?? 0)) throw safe('The content script is still running.');
      await chrome.storage.session.remove(KEY);
      return true;
    });
  },
};
