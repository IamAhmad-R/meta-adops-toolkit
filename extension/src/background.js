import { PLACEMENTS } from './features/carousel.js';
import { libraryContext, managerAccount, siteContext } from './core/context.js';
import { fetchBudgetSummary } from './features/budget-summary.js';
import { FEATURE_DEFAULTS } from './core/features.js';
import { setToken, tokenFromUrl, hasToken, fetchPreviews, fetchAdNames, fetchAd, listAdsets } from './lib/api.js';
import { turnOffEnhancements as removeEnhancements } from './features/enhancements.js';
import { convertCarousels as convertCarouselBatch, duplicateAds as duplicateAdBatch } from './features/duplicate.js';
import { getSyncSettings } from './config.js';
import { draftHandlers, withApiMutation, setMutationFeature } from './features/draft-session.js';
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
  async (details) => {
    if (!details.url.includes('access_token=')) return;
    const settings = await getSyncSettings();
    if (!settings.creativeOperations && !settings.nativeDraftAutomation && !settings.activeBudgetCalculator) return;
    if (details.tabId >= 0) {
      const tab = await chrome.tabs.get(details.tabId).catch(() => null);
      if (siteContext(tab?.url) !== 'manager') return;
    } else if (details.initiator !== 'https://adsmanager.facebook.com') return;
    const token = tokenFromUrl(details.url);
    if (token) await setToken(token);
  },
  { urls: ['https://*.facebook.com/*'] },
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
const ADS_LIBRARY_BUILD = '1.9.2';

async function ensureAdsLibraryTabsFresh() {
  try {
    const { adsLibraryBuild } = await chrome.storage.session.get('adsLibraryBuild');
    if (adsLibraryBuild === ADS_LIBRARY_BUILD) return;
    const tabs = await chrome.tabs.query({ url: ['https://*.facebook.com/ads/library*'] });
    await Promise.all(tabs.map((tab) => (tab.id && libraryContext(tab.url)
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
  if (!tab?.id || !libraryContext(info.pageUrl || tab.url) || !(await getSyncSettings()).adsLibraryBrandTab) return;
  const key = sidebarKey('brandContext', tab.id);
  const adsLibraryContext = (await chrome.storage.session.get(key))[key];
  const context = adsLibraryContext && Date.now() - adsLibraryContext.at < 120000 &&
    adsLibraryContext.linkUrl === info.linkUrl ? adsLibraryContext : null;
  const url = context
    ? globalThis.AdsLibrary.brandLibraryUrl(context)
    : globalThis.AdsLibrary.brandLibraryUrl({
      linkUrl: info.linkUrl,
      pageUrl: info.pageUrl || tab?.url,
    });
  if (url) await openBrandTab(url);
});

const sidebarKey = (name, tabId) => `amh:${name}:${tabId}`;
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove([sidebarKey('sidebar', tabId), sidebarKey('brandContext', tabId),
    `researchProgress:${tabId}`, `researchStop:${tabId}`]).catch(() => {});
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
  async calculateActiveBudgets({ tabId, accountId, requestId }) {
    const deadline = Date.now() + 120000;
    const check = async () => {
      if (Date.now() >= deadline) throw new Error('Budget calculation timed out. Refresh the calculation to retry.');
      if (!(await getSyncSettings()).activeBudgetCalculator) throw new Error('Active Budget Calculator is disabled.');
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      if (managerAccount(tab?.url)?.accountId !== accountId) throw new Error('The source Ads Manager account changed or closed.');
    };
    return fetchBudgetSummary(accountId, { check, progress(stage) {
      if (typeof requestId === 'string' && /^[a-f0-9-]{36}$/i.test(requestId)) {
        chrome.runtime.sendMessage({ action: 'accountToolProgress', requestId, stage }).catch(() => {});
      }
    } });
  },
  ...draftHandlers,
  async uiTab(_message, sender) {
    return { id: sender.tab.id, url: sender.tab.url };
  },
  async sidebarState({ visible }, sender) {
    const key = sidebarKey('sidebar', sender.tab.id);
    if (typeof visible === 'boolean') await chrome.storage.session.set({ [key]: visible });
    return (await chrome.storage.session.get(key))[key] ?? false;
  },
  async setFeature({ key, enabled }) {
    if (!Object.hasOwn(FEATURE_DEFAULTS, key) || typeof enabled !== 'boolean') throw new Error('Invalid feature setting.');
    if (key === 'creativeOperations' || key === 'nativeDraftAutomation') return setMutationFeature(key, enabled);
    await chrome.storage.sync.set({ [key]: enabled });
    return true;
  },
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

  async brandContext({ linkUrl, candidateIds, brandName }, sender) {
    if (typeof linkUrl !== 'string' || linkUrl.length > 4096 || !(await getSyncSettings()).adsLibraryBrandTab) return false;
    const key = sidebarKey('brandContext', sender.tab.id);
    await chrome.storage.session.set({
      [key]: {
        linkUrl,
        candidateIds: Array.isArray(candidateIds) ? candidateIds.slice(0, 20).filter((id) => typeof id === 'string' && /^\d{5,30}$/.test(id)) : [],
        pageUrl: sender.url,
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

const creativeActions = new Set(['previews', 'accountId', 'adsets', 'turnOffEnhancements', 'convertCarousels', 'duplicateAds']);
const draftRecovery = new Set(['draftStatus', 'draftStop', 'draftDismiss', 'draftRead', 'draftCheckpoint']);
const libraryActions = new Set(['openBrandLibrary', 'brandContext']);
const contentDraft = new Set(['draftRead', 'draftCheckpoint']);

function isExtensionPage(sender, page) {
  return typeof sender.url === 'string' &&
    sender.url.split('?')[0].split('#')[0] === chrome.runtime.getURL(`ui/${page}.html`);
}

function authorize(action, sender) {
  if (action === 'calculateActiveBudgets') return isExtensionPage(sender, 'account-tools');
  if (libraryActions.has(action)) return sender.frameId === 0 && Boolean(libraryContext(sender.url));
  if (action === 'sidebarState') return sender.frameId === 0 && Boolean(sender.tab?.id) && siteContext(sender.url) !== 'other';
  if (action === 'uiTab') return Boolean(sender.tab && isExtensionPage(sender, 'popup'));
  if (action === 'setFeature') return isExtensionPage(sender, 'options');
  if (contentDraft.has(action)) return siteContext(sender.tab?.url) === 'manager';
  return isExtensionPage(sender, 'popup');
}

const ids = (values) => Array.isArray(values) && values.length > 0 && values.length <= 5000 &&
  values.every((value) => typeof value === 'string' && /^[a-zA-Z0-9_]{1,80}$/.test(value));

function validate(message) {
  const { action } = message;
  if (action === 'calculateActiveBudgets' && (!Number.isSafeInteger(message.tabId) || message.tabId < 1 ||
      typeof message.accountId !== 'string' || !/^\d{1,30}$/.test(message.accountId))) {
    throw new Error('Select a valid Ads Manager account.');
  }
  if (['adNames', 'previews', 'accountId', 'turnOffEnhancements', 'convertCarousels'].includes(action) &&
      !ids(message.adIds)) throw new Error('Invalid ad selection.');
  if (action === 'duplicateAds' && (!ids(message.sourceAdIds) || !ids(message.adsetIds))) {
    throw new Error('Invalid ad or ad set selection.');
  }
  if (action === 'convertCarousels' && (!Array.isArray(message.placements) || !message.placements.length ||
      !message.placements.every((id) => PLACEMENTS.some((placement) => placement.id === id)))) {
    throw new Error('Invalid carousel placements.');
  }
  if (action === 'adsets' && (typeof message.accountId !== 'string' || !/^\d{1,30}$/.test(message.accountId) ||
      (message.after !== null && message.after !== undefined && (typeof message.after !== 'string' || message.after.length > 4096)) ||
      (message.statuses !== null && message.statuses !== undefined && (!Array.isArray(message.statuses) ||
        message.statuses.some((item) => !['ACTIVE', 'PAUSED'].includes(item)))))) {
    throw new Error('Invalid ad set filters.');
  }
  if (['draftStart', 'attachStart', 'captureSource'].includes(action) &&
      (!Number.isInteger(message.tabId) || message.tabId < 1)) throw new Error('Invalid Ads Manager tab.');
  if (['draftRead', 'draftCheckpoint', 'draftStop', 'draftDismiss'].includes(action) &&
      (typeof message.runId !== 'string' || !/^[a-f\d-]{36}$/i.test(message.runId))) throw new Error('Invalid draft run ID.');
  if (action === 'sidebarState' && message.visible !== undefined && typeof message.visible !== 'boolean') {
    throw new Error('Invalid sidebar state.');
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  const action = message?.action;
  if (typeof action !== 'string' || !Object.hasOwn(handlers, action) || !authorize(action, sender)) return false;

  Promise.resolve().then(async () => {
    validate(message);
    if (creativeActions.has(action) || Object.hasOwn(draftHandlers, action) || action === 'adNames' || action === 'ping') {
      const settings = await getSyncSettings();
      if (creativeActions.has(action) && !settings.creativeOperations) throw new Error('Creative Operations is disabled.');
      if (Object.hasOwn(draftHandlers, action) && !draftRecovery.has(action) && !settings.nativeDraftAutomation) {
        throw new Error('Native Draft Automation is disabled.');
      }
      if (['adNames', 'ping'].includes(action) && !settings.creativeOperations && !settings.nativeDraftAutomation) {
        throw new Error('Ads Manager tools are disabled.');
      }
    }
    return handlers[action](message, sender);
  })
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: error.message,
      ...(action === 'draftRead' && error.sourceRows ? { sourceRows: error.sourceRows } : {}) }));
  return true;
});
