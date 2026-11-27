// Runs only in the existing top-frame isolated content-script world.
(() => {
  if (globalThis.__amhDraftControllerLoaded) return;
  globalThis.__amhDraftControllerLoaded = true;
  globalThis.__amhDraftBuild = '2026-11-15-3';
  let runner = null;
  let runId = null;
  const send = async (action, payload) => {
    const response = await chrome.runtime.sendMessage({ action, ...payload });
    if (!response?.ok) {
      const error = new Error(response?.error || 'The extension connection was interrupted.');
      error.draftSafe = true;
      error.sourceRows = response?.sourceRows;
      throw error;
    }
    return response.result;
  };
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (message?.action === 'draftLocalStatus') {
      respond({ runId, running: runner?.running === true });
      return false;
    }
    if (message?.action === 'draftStop' && message.runId === runId) {
      runner?.stop();
      respond({ ok: true });
      return false;
    }
    if (message?.action === 'attachProbe') {
      const ui = new globalThis.AMHDraftUI.AdsManagerUI();
      const text = (document.body?.innerText || '').toLowerCase();
      respond({
        ok: ui.hasAttachEditor(),
        text: text.includes('create ad and message') || text.includes('use existing post'),
        build: globalThis.__amhDraftBuild,
      });
      return false;
    }
    if (message?.action === 'attachBegin') {
      const ui = new globalThis.AMHDraftUI.AdsManagerUI();
      // Only the frame that actually shows the editor answers; other frames
      // stay silent so the background receives the editor's response.
      if (!ui.hasAttachEditor()) return false;
      if (runner?.running) {
        respond({ ok: false, error: 'A run is already active in this tab.' });
        return false;
      }
      runId = message.runId;
      const currentRunId = runId;
      runner = new globalThis.AMHDraft.AttachRunner(
        ui,
        message.snapshot,
        (result) => send('draftCheckpoint', { runId: currentRunId, result }),
      );
      runner.run().catch(() => { runner.stop(); });
      respond({ ok: true });
      return false;
    }
    if (message?.action !== 'draftBegin') return false;
    if (runner?.running) {
      respond({ ok: false, error: 'A draft run is already active in this tab.' });
      return false;
    }
    let context;
    try {
      context = globalThis.AMHDraft.selection(location.href);
    } catch (error) {
      respond({ ok: false, error: error.draftSafe ? error.message : 'The Ads Manager selection could not be read.' });
      return false;
    }
    runId = message.runId;
    const currentRunId = runId;
    runner = new globalThis.AMHDraft.DraftRunner(
      new globalThis.AMHDraftUI.AdsManagerUI(),
      () => send('draftRead', { runId: currentRunId, context }),
      (result) => send('draftCheckpoint', { runId: currentRunId, result }),
    );
    // Start before replying so status cannot mistake an acknowledged start for
    // an interrupted run. The background owns the cross-tab/session lease.
    runner.run().catch(() => { runner.stop(); });
    respond({ ok: true, context });
    return false;
  });
})();
