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
