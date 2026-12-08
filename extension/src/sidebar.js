// Injects the helper as an overlay sidebar on Ads Manager. Everything lives in
// a shadow root so Facebook's stylesheet cannot reach it and vice versa.

const HOST_ID = 'amh-open-sidebar-host';

function getHost() {
  return document.getElementById(HOST_ID);
}

function createHost() {
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'all: initial; position: fixed; top: 0; right: 0; z-index: 2147483647;';

  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .panel {
      width: min(480px, 100vi);
      height: 100vh;
      color-scheme: light dark;
      border-inline-start: 1px solid color-mix(in srgb, CanvasText 23%, Canvas);
      box-shadow: -12px 0 32px color-mix(in srgb, CanvasText 15%, transparent);
      background: Canvas;
      overflow: clip;
    }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
  `;

  const panel = document.createElement('div');
  panel.className = 'panel';

  const frame = document.createElement('iframe');
  frame.src = chrome.runtime.getURL('ui/popup.html?mode=sidebar');
  frame.title = 'Meta AdOps Toolkit';

  panel.append(frame);
  shadow.append(style, panel);
  return host;
}

function persistSidebar(visible) {
  chrome.runtime.sendMessage({ action: 'sidebarState', visible }).catch(() => {});
}

function showSidebar(persist = true) {
  let host = getHost();
  if (!host) {
    host = createHost();
    (document.body || document.documentElement).appendChild(host);
  }
  host.style.display = 'block';
  if (persist) persistSidebar(true);
}

function hideSidebar(persist = true) {
  const host = getHost();
  if (host) host.style.display = 'none';
  if (persist) persistSidebar(false);
}

function toggleSidebar() {
  const host = getHost();
  if (!host || host.style.display === 'none') showSidebar();
  else hideSidebar();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (message?.action === 'toggleSidebar') {
    toggleSidebar();
    sendResponse({ ok: true });
    return true;
  }
  if (message?.action === 'closeSidebar') {
    hideSidebar();
    sendResponse({ ok: true });
    return true;
  }
  return false;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  if (changes.sidebarMode && changes.sidebarMode.newValue === false) hideSidebar();
  if (changes.sidebarVisible?.newValue === true) {
    // Migrate an older client signal to this tab without retaining shared visibility.
    showSidebar();
    chrome.storage.sync.remove('sidebarVisible').catch(() => {});
  }
});

async function restore() {
  const [{ sidebarMode, sidebarVisible }, response] = await Promise.all([
    chrome.storage.sync.get({ sidebarMode: true, sidebarVisible: false }),
    chrome.runtime.sendMessage({ action: 'sidebarState' }).catch(() => null),
  ]);
  if (!sidebarMode) return;
  if (sidebarVisible) {
    showSidebar();
    chrome.storage.sync.remove('sidebarVisible').catch(() => {});
  } else if (response?.result) showSidebar(false);
}

restore();


if (/^\/ads\/library\/?$/.test(location.pathname)) {
  let progressHost;
  let progressRun;
  let progressVersion = 0;
  let ticker;
  const command = (name, id) => chrome.runtime.sendMessage({ action: 'researchSourceCommand', command: name, id });

  function renderRun(run) {
    progressRun = run;
    const source = run?.boundUrl && new URL(run.boundUrl);
    if (!source || source.origin !== location.origin || source.pathname !== location.pathname ||
        source.search !== location.search) {
      progressHost?.remove();
      progressHost = undefined;
      clearInterval(ticker);
      ticker = undefined;
      return;
    }
    if (!progressHost) {
      progressHost = document.createElement('div');
      progressHost.id = 'amh-research-progress';
      progressHost.style.cssText = 'all: initial; position: fixed; inset: auto auto 16px 16px; z-index: 1000;';
      const shadow = progressHost.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `
        section { box-sizing: border-box; max-width: min(350px, calc(100vw - 32px));
          color-scheme: light dark; color: CanvasText; background: Canvas;
          border: 1px solid GrayText; border-radius: 10px; padding: 10px 12px;
          font: 13px/1.35 system-ui; overflow-wrap: anywhere; }
        header { font-weight: 700; margin: 0 0 4px; }
        p { margin: 4px 0; } button { margin: 5px 5px 0 0; cursor: pointer; }
      `;
      const card = document.createElement('section');
      card.setAttribute('aria-label', 'Ad Library research');
      const title = document.createElement('header');
      title.textContent = 'Ad Library research';
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      const elapsed = document.createElement('time');
      const action = document.createElement('button');
      action.type = 'button';
      action.onclick = async () => {
        const current = progressRun;
        action.disabled = true;
        try {
          const result = await command(current.status === 'collecting' ? 'stop' : 'results', current.id);
          if (!result?.result) status.textContent = result?.error || 'This research run is no longer available here.';
        } catch {
          status.textContent = 'Could not reach the research workspace.';
        } finally { action.disabled = false; }
      };
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.textContent = 'Dismiss';
      dismiss.onclick = () => renderRun(null);
      const actions = document.createElement('div');
      actions.append(action, dismiss);
      card.append(title, status, elapsed, actions);
      shadow.append(style, card);
      document.documentElement.append(progressHost);
    }
    const shadow = progressHost.shadowRoot;
    const active = run.status === 'collecting';
    const label = { collecting: 'Collecting', completed: 'Completed', exhausted: 'Meta reported end of results',
      partial: 'Partial collection', stopped: 'Stopped', error: 'Collection failed',
      interrupted: 'Interrupted', 'access limited': 'Access limited' }[run.status] || run.status;
    const status = shadow.querySelector('p');
    const text = [run.stage || label, `${run.count.toLocaleString()} of ${run.limit.toLocaleString()} ads saved`, run.reason]
      .filter(Boolean).join(' · ');
    if (status.textContent !== text) status.textContent = text;
    const [action, dismiss] = shadow.querySelectorAll('button');
    action.hidden = !active && run.saved === false;
    action.textContent = active ? 'Stop collection' : 'View results';
    dismiss.hidden = active;
    const elapsed = shadow.querySelector('time');
    const tick = () => {
      const seconds = Math.floor((active && run.startedAt ? Date.now() - run.startedAt : (run.elapsedMs || 0)) / 1000);
      elapsed.textContent = `${Math.floor(seconds / 60)}m ${seconds % 60}s elapsed`;
    };
    tick();
    clearInterval(ticker);
    ticker = active ? setInterval(tick, 1000) : undefined;
  }

  chrome.runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== chrome.runtime.id || sender.url?.split('?')[0] !== chrome.runtime.getURL('ui/analytics.html') ||
        message?.action !== 'researchRunStatus') return;
    progressVersion += 1;
    renderRun(message.run);
  });
  const initialVersion = progressVersion;
  command('read').then((reply) => {
    if (initialVersion === progressVersion && reply?.result) renderRun(reply.result);
  }).catch(() => {});
}
