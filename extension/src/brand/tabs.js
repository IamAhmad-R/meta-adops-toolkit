import { metaUrl, platformUrl, platforms } from './platforms.js';
import { FEATURE_DEFAULTS } from '../core/features.js';

export const discoveryPort = 'find-brand:sample-tab';
export const popupUrl = 'ui/popup.html';
const marker = '#find-brand-ads-';

export function ownsDiscoveryLocation(tab, requested) {
  if (!tab || tab.active) return false;
  const location = tab.pendingUrl || tab.url;
  try {
    const current = new URL(location);
    const expected = new URL(requested);
    current.searchParams.sort();
    expected.searchParams.sort();
    return expected.origin === 'https://www.facebook.com' && expected.pathname === '/ads/library/' &&
      expected.hash.startsWith(marker) && current.href === expected.href;
  } catch { return false; }
}

export function registerBrandTabs() {
  const owners = new Map();
  const fromPopup = (sender) => sender?.id === chrome.runtime.id &&
    sender.url?.split(/[?#]/, 1)[0] === chrome.runtime.getURL(popupUrl);
  const readFlags = () => chrome.storage.sync.get({
    findBrandAds: FEATURE_DEFAULTS.findBrandAds,
    adLibraryIntelligence: FEATURE_DEFAULTS.adLibraryIntelligence,
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.action !== 'findBrandPlatforms' || !fromPopup(sender)) return;
    const selected = message.platform === 'all' ? Object.keys(platforms) : [message.platform];
    (async () => {
      if ((await readFlags()).findBrandAds === false) throw new Error('Find Brand Ads is disabled in Settings.');
      const urls = selected.map((platform) => platformUrl(platform, message.input || {}));
      let opened = 0;
      for (const url of urls) {
        await chrome.tabs.create({ url, active: false });
        opened += 1;
      }
      return opened;
    })().then((opened) => respond({ opened }), (error) => respond({ error: error.message }));
    return true;
  });

  function forget(tabId) {
    if (!owners.delete(tabId) || owners.size) return;
    for (const [event, listener] of watchEvents) chrome.tabs[event].removeListener(listener);
  }
  const watchEvents = [
    ['onActivated', ({ tabId }) => forget(tabId)],
    ['onRemoved', forget],
    ['onReplaced', (_added, removed) => forget(removed)],
    ['onUpdated', (tabId, change, tab) => {
      const owner = owners.get(tabId);
      if (owner && change.url && !ownsDiscoveryLocation({ ...tab, pendingUrl: change.url }, owner.url)) forget(tabId);
    }],
  ];

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== discoveryPort || !fromPopup(port.sender)) return;
    let requested = false;
    let disposed = false;
    let tabId;
    const owner = { url: '' };
    async function cleanup() {
      if (tabId === undefined || owners.get(tabId) !== owner) return;
      let tab;
      try { tab = await chrome.tabs.get(tabId); }
      catch { forget(tabId); return; }
      if (owners.get(tabId) !== owner) return;
      forget(tabId);
      if (ownsDiscoveryLocation(tab, owner.url)) {
        try { await chrome.tabs.remove(tabId); }
        catch (error) { if (!/No tab with id|Invalid tab ID/i.test(error.message)) console.error('Find Brand Ads temporary tab cleanup', error); }
      }
    }
    port.onDisconnect.addListener(() => {
      disposed = true;
      void cleanup();
    });
    port.onMessage.addListener((message) => {
      if (message?.action !== 'open' || requested || disposed) return;
      requested = true;
      owner.url = metaUrl(message.input || {}) + marker + crypto.randomUUID();
      (async () => {
        const { findBrandAds, adLibraryIntelligence } = await readFlags();
        if (disposed) return;
        if (findBrandAds === false || adLibraryIntelligence === false) {
          throw new Error('Enable Find Brand Ads and Ad Library Intelligence in Settings to sample Meta ads.');
        }
        const tab = await chrome.tabs.create({ url: owner.url, active: false });
        tabId = tab.id;
        if (!owners.size) {
          for (const [event, listener] of watchEvents) chrome.tabs[event].addListener(listener);
        }
        owners.set(tabId, owner);
        if (disposed) return cleanup();
        port.postMessage({ tabId, url: owner.url });
      })().catch((error) => { if (!disposed) port.postMessage({ error: error.message }); });
    });
  });
}
