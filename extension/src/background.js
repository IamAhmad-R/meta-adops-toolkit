import { setToken, tokenFromUrl, hasToken, fetchPreviews, fetchAdNames, fetchAd, listAdsets } from './lib/api.js';
import { turnOffEnhancements as removeEnhancements } from './features/enhancements.js';
import { convertCarousels as convertCarouselBatch, duplicateAds as duplicateAdBatch } from './features/duplicate.js';
import { getSyncSettings } from './config.js';
import { draftHandlers, withApiMutation } from './features/draft-session.js';
import './lib/adsLibrary.js';
import '../vendor/adlibrary/background.js';

// ---------------------------------------------------------------------------
// Token capture
//
// Ads Manager authenticates its own Graph calls with a token in the request
// URL. Observing the outgoing request is enough to reuse that session; the
// token is never written to disk (session storage only) and is dropped when
// the browser session ends.
// ---------------------------------------------------------------------------

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!details.url.includes('access_token=')) return;
    const token = tokenFromUrl(details.url);
    if (token) setToken(token);
  },
  { urls: ['https://*.facebook.com/*', 'https://graph.facebook.com/*'] },
);

// ---------------------------------------------------------------------------
// Popup vs sidebar
// ---------------------------------------------------------------------------

async function applyActionMode() {
  const { sidebarMode } = await getSyncSettings();
  await chrome.action.setPopup({ popup: sidebarMode ? '' : 'ui/popup.html' });
}

chrome.runtime.onInstalled.addListener(applyActionMode);
chrome.runtime.onStartup.addListener(applyActionMode);
applyActionMode();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.sidebarMode) applyActionMode();
});

// ---------------------------------------------------------------------------
// Ads Library brand links
// ---------------------------------------------------------------------------

const BRAND_MENU_ID = 'amh-open-brand-library';

// Open the brand library in the background so the user keeps their place in
// the results list instead of being switched to the new tab.
function openBrandTab(url) {
  return chrome.tabs.create({ url, active: false });
}

async function setupBrandMenu() {
  const { adsLibraryBrandTab } = await getSyncSettings();
  await new Promise((resolve) => chrome.contextMenus.removeAll(resolve));
  chrome.contextMenus.create({
    id: BRAND_MENU_ID,
    title: 'Open brand Ads Library in new tab',
    contexts: ['link'],
    documentUrlPatterns: ['https://*.facebook.com/ads/library*'],
  });
  chrome.contextMenus.update(BRAND_MENU_ID, {
    visible: adsLibraryBrandTab !== false,
  }, () => void chrome.runtime.lastError);
}

chrome.runtime.onInstalled.addListener(setupBrandMenu);
chrome.runtime.onStartup.addListener(setupBrandMenu);

// An already-open Ads Library tab keeps its old content script after an
// extension update. Reload those tabs once per build so the current selectors
// run; the build marker lives in session storage to avoid reloading on every
// service-worker wake.
const ADS_LIBRARY_BUILD = '1.8.0';

async function ensureAdsLibraryTabsFresh() {
  try {
    const { adsLibraryBuild } = await chrome.storage.session.get('adsLibraryBuild');
    if (adsLibraryBuild === ADS_LIBRARY_BUILD) return;
    const tabs = await chrome.tabs.query({ url: ['https://*.facebook.com/ads/library*'] });
    await Promise.all(tabs.map((tab) => (tab.id
      ? chrome.tabs.reload(tab.id).catch(() => {})
      : null)));
    await chrome.storage.session.set({ adsLibraryBuild: ADS_LIBRARY_BUILD });
  } catch { /* tabs unavailable */ }
}
ensureAdsLibraryTabsFresh();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.adsLibraryBrandTab) {
    chrome.contextMenus.update(BRAND_MENU_ID, {
      visible: changes.adsLibraryBrandTab.newValue !== false,
    }, () => void chrome.runtime.lastError);
  }
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== BRAND_MENU_ID) return;
  const { adsLibraryContext } = await chrome.storage.session.get('adsLibraryContext');
  const context = adsLibraryContext && Date.now() - adsLibraryContext.at < 120000 &&
    adsLibraryContext.linkUrl === info.linkUrl ? adsLibraryContext : null;
  const url = context
    ? globalThis.AdsLibrary.brandLibraryUrl(context)
    : globalThis.AdsLibrary.brandLibraryUrl({
      linkUrl: info.linkUrl,
      pageUrl: info.pageUrl || tab?.url,
    });
  await openBrandTab(url || info.linkUrl);
});

chrome.action.onClicked.addListener(async (tab) => {
  const { sidebarMode } = await getSyncSettings();
  if (!sidebarMode || !tab.id) return;
  if (!tab.url?.includes('facebook.com')) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'toggleSidebar' });
  } catch {
    // Page is not an Ads Manager tab or the content script is not there yet.
  }
});

// ---------------------------------------------------------------------------
// Progress reporting
// ---------------------------------------------------------------------------

function progress(message, current, total) {
  chrome.runtime.sendMessage({ action: 'progress', message, current, total }).catch(() => {});
}

async function askSkip(adId, reason) {
  try {
    const answer = await chrome.runtime.sendMessage({ action: 'askSkip', adId, reason });
    return answer?.skip !== false;
  } catch {
    return true; // popup closed: skip the ad instead of stalling the batch
  }
}

// ---------------------------------------------------------------------------
// Message router
// ---------------------------------------------------------------------------

const handlers = {
  ...draftHandlers,
  async ping() {
    return { ok: true, hasToken: await hasToken() };
  },

  async openBrandLibrary({ url }) {
    const settings = await getSyncSettings();
    if (!settings.adsLibraryBrandTab) return false;
    let parsed;
    try { parsed = new URL(url); } catch { return false; }
    if (parsed.origin !== 'https://www.facebook.com') return false;
    if (!parsed.pathname.startsWith('/ads/library')) return false;
    const id = parsed.searchParams.get('view_all_page_id');
    const query = parsed.searchParams.get('q');
    if (!/^\d{5,}$/.test(id || '') && !(query && query.trim().length <= 80)) return false;
    await openBrandTab(parsed.toString());
    return true;
  },

  async brandContext({ linkUrl, candidateIds, pageUrl, brandName }, sender) {
    if (!linkUrl) return false;
    await chrome.storage.session.set({
      adsLibraryContext: {
        linkUrl,
        candidateIds: Array.isArray(candidateIds) ? candidateIds.slice(0, 20) : [],
        pageUrl,
        brandName: typeof brandName === 'string' ? brandName.slice(0, 80) : null,
        tabId: sender.tab?.id,
        at: Date.now(),
      },
    });
    return true;
  },

  async adNames({ adIds }) {
    return fetchAdNames(adIds);
  },

  async previews({ adIds }) {
    return fetchPreviews(adIds);
  },

  async accountId({ adIds }) {
    if (!adIds?.length) throw new Error('No ad selected.');
    const ad = await fetchAd(adIds[0]);
    return ad.account_id;
  },

  async adsets({ accountId, after, statuses }) {
    return listAdsets(accountId, { after, statuses });
  },

  async turnOffEnhancements({ adIds }) {
    return withApiMutation(() => removeEnhancements(adIds, (current, total) =>
      progress(`Removing creative enhancements — ad ${current} of ${total}`, current, total),
    ));
  },

  async convertCarousels({ adIds, placements }) {
    return withApiMutation(() => convertCarouselBatch(
      adIds,
      placements,
      (current, total) => progress(`Converting carousel ${current} of ${total}`, current, total),
      askSkip,
    ));
  },

  async duplicateAds({ sourceAdIds, adsetIds }) {
    return withApiMutation(() => duplicateAdBatch(sourceAdIds, adsetIds, (done, total) =>
      progress(`Duplicating ad ${done} of ${total}`, done, total),
    ));
  },
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  const handler = handlers[message?.action];
  if (!handler) return false;

  handler(message, sender)
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: error.message,
      ...(message.action === 'draftRead' && error.sourceRows ? { sourceRows: error.sourceRows } : {}) }));
  return true;
});
