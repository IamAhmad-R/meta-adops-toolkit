import { applyEnhancements, checkEnhancementReceipts, reviewEnhancements } from './features/enhancements.js';
import { PLACEMENTS } from './features/carousel.js';
import { libraryContext, managerAccount, sameSearch, siteContext } from './core/context.js';
import { fetchBudgetSummary } from './features/budget-summary.js';
import { reportingContext, sameReportingContext } from './features/column-engine.js';
import { cleanPreset, editLibrary, saveDiscovery } from './features/preset-library.js';
import { FEATURE_DEFAULTS } from './core/features.js';
import { setToken, tokenFromUrl, hasToken, fetchPreviews, fetchAdNames, fetchAd, listAdsets } from './lib/api.js';
import { previewCarousels, duplicateAds as duplicateAdBatch } from './features/duplicate.js';
import { isPurchasePeriod, prepareAdVideos } from './features/videos.js';
import { getSyncSettings } from './config.js';
import { popupUrl, registerBrandTabs } from './brand/tabs.js';
import { registerPixelScans } from './brand/pixel-scan.js';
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
    if (!settings.creativeOperations && !settings.activeBudgetCalculator) return;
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

const updateActionForTab = (tab, sidebarMode) => chrome.action.setPopup({
  tabId: tab.id, popup: sidebarMode && siteContext(tab.url) !== 'other' ? '' : popupUrl,
});
async function applyActionMode() {
  const { sidebarMode } = await getSyncSettings();
  await chrome.action.setPopup({ popup: popupUrl });
  await Promise.allSettled((await chrome.tabs.query({})).map((tab) => updateActionForTab(tab, sidebarMode)));
}

chrome.runtime.onInstalled.addListener(applyActionMode);
chrome.runtime.onStartup.addListener(applyActionMode);
applyActionMode();
registerBrandTabs();
registerPixelScans();
chrome.tabs.onUpdated.addListener(async (_id, change, tab) => {
  if (!change.url) return;
  const { sidebarMode } = await getSyncSettings();
  await updateActionForTab(tab, sidebarMode).catch(() => {});
});
const DRAFT_RETIREMENT = 'amh:migration:retireNativeDrafts:v1';
async function retireDraftState() {
  if ((await chrome.storage.local.get(DRAFT_RETIREMENT))[DRAFT_RETIREMENT]) return;
  // Retire only extension-owned workflow state. Ads Manager itself is untouched.
  await Promise.all([
    chrome.storage.sync.remove('nativeDraftAutomation'),
    chrome.storage.session.remove(['nativeDraftRun', 'draftSourceSnapshot']),
  ]);
  await chrome.storage.local.set({ [DRAFT_RETIREMENT]: true });
}
const retireDraftStateSafely = () => retireDraftState().catch(() => {});
chrome.runtime.onInstalled.addListener(retireDraftStateSafely);
retireDraftStateSafely();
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
const ADS_LIBRARY_BUILD = '2.10.2';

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
    `researchProgress:${tabId}`, `researchStop:${tabId}`, `columnView:${tabId}`]).catch(() => {});
});

chrome.action.onClicked.addListener(async (tab) => {
  const { sidebarMode } = await getSyncSettings();
  if (!sidebarMode || !tab.id) return;
  if (siteContext(tab.url) === 'other') return;
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'toggleSidebar' });
  } catch {
    // Page is not an Ads Manager tab or the content script is not there yet.
  }
});

// ---------------------------------------------------------------------------
// Progress reporting
// ---------------------------------------------------------------------------

function progress(operationId, current, total) {
  chrome.runtime.sendMessage({ action: 'progress', operationId, current, total }).catch(() => {});
}

async function confirmPartialDuplicate(operationId, plan) {
  try {
    const answer = await chrome.runtime.sendMessage({ action: 'confirmPartialDuplicate', operationId, plan });
    return answer?.confirmed === true;
  } catch {
    return false;
  }
}

// Mutating batches and disabling Creative Operations share the same lock.
let mutationBusy = false;
async function withMutationLock(task) {
  if (mutationBusy) throw new Error('Another operation is running.');
  mutationBusy = true;
  try { return await task(); }
  finally { mutationBusy = false; }
}

function withApiMutation(task) {
  return withMutationLock(async () => {
    if (!(await getSyncSettings()).creativeOperations) throw new Error('Creative Operations is disabled.');
    return task();
  });
}

const enhancementPlans = new Map();
const ENHANCEMENT_REVIEW_MS = 5 * 60 * 1000;

async function enhancementSource(tabId, sender, expectedUrl) {
  if (!Number.isSafeInteger(tabId) || tabId < 1 || (sender.tab && sender.tab.id !== tabId)) {
    throw new Error('Open the Ads Manager tab to review enhancements.');
  }
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  const account = managerAccount(tab?.url);
  if (!account || (expectedUrl && expectedUrl !== tab.url)) {
    throw new Error('The Ads Manager tab or selection changed. Open a new review.');
  }
  return { url: tab.url, accountId: account.accountId };
}

// ---------------------------------------------------------------------------
// Message router
// ---------------------------------------------------------------------------

const handlers = {
  async calculateActiveBudgets({ tabId, accountId, requestId, selection }) {
    const deadline = Date.now() + 120000;
    const check = async () => {
      if (Date.now() >= deadline) throw new Error('Budget calculation timed out. Refresh the calculation to retry.');
      if (!(await getSyncSettings()).activeBudgetCalculator) throw new Error('Active Budget Calculator is disabled.');
      const tab = await chrome.tabs.get(tabId).catch(() => null);
      if (managerAccount(tab?.url)?.accountId !== accountId) throw new Error('The source Ads Manager account changed or closed.');
    };
    return fetchBudgetSummary(accountId, { check, selection, progress(stage) {
      if (typeof requestId === 'string' && /^[a-f0-9-]{36}$/i.test(requestId)) {
        chrome.runtime.sendMessage({ action: 'accountToolProgress', requestId, stage }).catch(() => {});
      }
    } });
  },
  async uiTab(_message, sender) {
    return { id: sender.tab.id, url: sender.tab.url, windowId: sender.tab.windowId };
  },
  async sidebarState({ visible }, sender) {
    const key = sidebarKey('sidebar', sender.tab.id);
    if (typeof visible === 'boolean') await chrome.storage.session.set({ [key]: visible });
    return (await chrome.storage.session.get(key))[key] ?? false;
  },
  async researchSourceCommand({ command, id }, sender) {
    const tabId = sender.tab.id;
    const key = `researchProgress:${tabId}`;
    const [tab, bag] = await Promise.all([chrome.tabs.get(tabId), chrome.storage.session.get(key)]);
    const run = bag[key];
    if (!sameSearch(libraryContext(tab.url), libraryContext(run?.source))) return null;
    if (command === 'read') {
      if (run.status === 'collecting' && run.owner && !(await chrome.tabs.get(run.owner).catch(() => null))) {
        return { ...run, status: 'interrupted', reason: 'The research workspace closed. Saved ads are available.' };
      }
      return run;
    }
    if (typeof id !== 'string' || !/^[\da-f-]{36}$/.test(id) || run.id !== id) return false;
    if (command === 'stop' && run.status === 'collecting') {
      await chrome.storage.session.set({ [`researchStop:${tabId}`]: id });
      return true;
    }
    if (command === 'results' && run.status !== 'collecting' && run.saved !== false) {
      const url = new URL(chrome.runtime.getURL('ui/analytics.html'));
      url.search = new URLSearchParams({ view: 'overview', session: id, tab: tabId, source: run.source, limit: run.limit });
      const owner = run.owner ? await chrome.tabs.get(run.owner).catch(() => null) : null;
      const dashboard = owner?.url && new URL(owner.url);
      if (owner?.windowId === tab.windowId && dashboard?.origin === url.origin && dashboard.pathname === url.pathname &&
          (dashboard.searchParams.get('session') === id ||
            (dashboard.searchParams.get('view') === 'import' && dashboard.searchParams.get('tab') === String(tabId)))) {
        const opened = await chrome.runtime.sendMessage({ action: 'showResearchResults', owner: owner.id, id }).catch(() => null);
        if (opened) {
          await chrome.tabs.update(owner.id, { active: true });
          return true;
        }
      }
      await chrome.tabs.create({ url: url.href, windowId: tab.windowId });
      return true;
    }
    return false;
  },
  async openColumnSettings(_message, sender) {
    await activeReportingTab(sender);
    const url = new URL(chrome.runtime.getURL('ui/options.html'));
    url.searchParams.set('tab', String(sender.tab.id));
    url.hash = 'column-presets';
    await chrome.tabs.create({ url: url.href });
    return true;
  },
  async columnViewSession({ record }, sender) {
    const { url, context } = await activeReportingTab(sender);
    const key = `columnView:${sender.tab.id}`;
    if (record === null) await chrome.storage.session.remove(key);
    else if (record !== undefined) {
      if (!record || !sameReportingContext(context, reportingContext(record.before)) ||
          !sameReportingContext(context, reportingContext(record.after)) ||
          new URL(record.before).origin !== new URL(url).origin || new URL(record.after).origin !== new URL(url).origin ||
          !['navigating', 'verified', 'review'].includes(record.phase) || !Array.isArray(record.ready)) {
        throw new Error('The Ads Manager account or reporting level changed. Open the preset again from the current reporting table.');
      }
      await chrome.storage.session.set({ [key]: record });
    }
    return (await chrome.storage.session.get(key))[key] || null;
  },
  async saveColumnDraft({ preset }, sender) {
    if (!(await getSyncSettings()).columnPresetManager) throw new Error('Column Preset Manager is disabled.');
    const { context } = await activeReportingTab(sender);
    const library = await editLibrary((store) => {
      store.presets.push(cleanPreset({ ...preset, id: crypto.randomUUID(), origin: 'custom', levels: [context.level] }, store.categories));
    });
    return library.presets.at(-1);
  },
  async saveColumnDiscovery({ metrics }, sender) {
    if (!(await getSyncSettings()).columnPresetManager) throw new Error('Column Preset Manager is disabled.');
    const { context: { accountId, level } } = await activeReportingTab(sender);
    if (!Array.isArray(metrics) || metrics.some((row) => row?.accountId !== accountId || row.level !== level || typeof row.label !== 'string')) {
      throw new Error('The discovered metrics do not belong to this account or reporting level.');
    }
    return saveDiscovery(accountId, level, { metrics, partial: true });
  },
  async setFeature({ key, enabled }) {
    if (!Object.hasOwn(FEATURE_DEFAULTS, key) || typeof enabled !== 'boolean') throw new Error('Invalid feature setting.');
    if (key === 'creativeOperations' && !enabled) {
      await withMutationLock(() => chrome.storage.sync.set({ [key]: false }));
      return true;
    }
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

  async brandContext({ linkUrl, candidateIds, brandName, domain }, sender) {
    if (typeof linkUrl !== 'string' || linkUrl.length > 4096 || !(await getSyncSettings()).adsLibraryBrandTab) return false;
    const key = sidebarKey('brandContext', sender.tab.id);
    await chrome.storage.session.set({
      [key]: {
        linkUrl,
        candidateIds: Array.isArray(candidateIds) ? candidateIds.slice(0, 20).filter((id) => typeof id === 'string' && /^\d{5,30}$/.test(id)) : [],
        pageUrl: sender.url,
        brandName: typeof brandName === 'string' ? brandName.slice(0, 80) : null,
        domain: globalThis.AdsLibrary.landingDomain(domain),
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

  async prepareVideos({ adIds, period }) {
    return prepareAdVideos(adIds, period);
  },

  async accountId({ adIds }) {
    for (const id of adIds) {
      try {
        const ad = await fetchAd(id);
        if (ad?.id === id && /^\d{1,30}$/.test(ad.account_id)) return ad.account_id;
      } catch { /* Prefer the next readable selected ad. */ }
    }
    throw new Error('Could not identify an ad account from the selected ads.');
  },

  async adsets({ accountId, after, statuses }) {
    return listAdsets(accountId, { after, statuses });
  },

  async reviewEnhancements({ adIds, tabId, reviewNonce }, sender) {
    if (typeof reviewNonce !== 'string' || !/^[0-9a-f-]{36}$/.test(reviewNonce)) throw new Error('Open a new enhancement review.');
    const source = await enhancementSource(tabId, sender);
    const now = Date.now();
    for (const [key, plan] of enhancementPlans) if (plan.expires < now) enhancementPlans.delete(key);
    const planId = crypto.randomUUID();
    enhancementPlans.set(tabId, { planId, expires: now + ENHANCEMENT_REVIEW_MS });
    try {
      const settings = await getSyncSettings();
      const review = await reviewEnhancements(adIds, source.accountId, settings);
      if (enhancementPlans.get(tabId)?.planId !== planId || !review.entries.length) return { rows: review.rows };
      enhancementPlans.set(tabId, { ...source, planId, tabId, reviewNonce, documentId: sender.documentId,
        expires: now + ENHANCEMENT_REVIEW_MS, entries: review.entries, settings });
      return { rows: review.rows, planId };
    } finally {
      const pending = enhancementPlans.get(tabId);
      if (pending?.planId === planId && !pending.entries) enhancementPlans.delete(tabId);
    }
  },

  async turnOffEnhancements({ planId, confirmed, reviewNonce }, sender) {
    return withApiMutation(async () => {
      const plan = [...enhancementPlans.values()].find(item => item.planId === planId && item.entries);
      if (confirmed !== true || !plan || plan.reviewNonce !== reviewNonce || plan.documentId !== sender.documentId || plan.expires < Date.now()) {
        throw new Error('A fresh, confirmed enhancement review is required.');
      }
      enhancementPlans.delete(plan.tabId);
      const check = async () => {
        const current = await getSyncSettings();
        if (!current.creativeOperations) throw new Error('Creative Operations is disabled.');
        if (['preserveSocialProof', 'pdOptimizeWebsiteDestination', 'pdProductBrowsing']
          .some(key => current[key] !== plan.settings[key])) throw new Error('Enhancement preferences changed. Open a new review.');
        await enhancementSource(plan.tabId, sender, plan.url);
      };
      await check();
      return applyEnhancements(plan.entries, plan.accountId, check);
    });
  },

  async checkEnhancementReceipts({ adIds, tabId }, sender) {
    return withMutationLock(async () => {
      const source = await enhancementSource(tabId, sender);
      return checkEnhancementReceipts(adIds, source.accountId);
    });
  },

  async convertCarousels() {
    throw new Error('Creative replacement is temporarily unavailable. Use Review carousel placements to check the selected ads.');
  },

  async previewCarousels({ adIds, placements }) {
    return previewCarousels(adIds, placements);
  },

  async duplicateAds({ sourceAdIds, adsetIds, accountId, operationId }) {
    return withApiMutation(() => duplicateAdBatch(sourceAdIds, adsetIds, (done, total) =>
      progress(operationId, done, total), { accountId, confirmPartial: (plan) => confirmPartialDuplicate(operationId, plan) },
    ));
  },
};

const creativeActions = new Set(['previews', 'prepareVideos', 'accountId', 'adsets', 'reviewEnhancements', 'turnOffEnhancements', 'checkEnhancementReceipts', 'convertCarousels', 'previewCarousels', 'duplicateAds']);
const libraryActions = new Set(['openBrandLibrary', 'brandContext', 'researchSourceCommand']);

function isExtensionPage(sender, page) {
  return typeof sender.url === 'string' &&
    sender.url.split('?')[0].split('#')[0] === chrome.runtime.getURL(`ui/${page}.html`);
}

async function activeReportingTab(sender) {
  // MessageSender.url can describe the document originally loaded, while Meta switches reporting routes in that document.
  const tab = await chrome.tabs.get(sender.tab.id).catch(() => null);
  const context = reportingContext(tab?.url);
  if (!context || new URL(tab.url).origin !== new URL(sender.url).origin) {
    throw new Error('The active tab is no longer on an Ads Manager reporting table.');
  }
  return { url: tab.url, context };
}

function authorize(action, sender) {
  if (action === 'calculateActiveBudgets') return isExtensionPage(sender, 'account-tools');
  if (['columnViewSession', 'openColumnSettings', 'saveColumnDraft', 'saveColumnDiscovery'].includes(action)) {
    return sender.frameId === 0 && Boolean(sender.tab?.id && siteContext(sender.url) === 'manager');
  }
  if (action === 'researchSourceCommand' && sender.tab?.id && isExtensionPage(sender, 'popup')) return true;
  if (libraryActions.has(action)) return sender.frameId === 0 && Boolean(libraryContext(sender.url));
  if (action === 'sidebarState') return sender.frameId === 0 && Boolean(sender.tab?.id) && siteContext(sender.url) !== 'other';
  if (action === 'uiTab') return Boolean(sender.tab && isExtensionPage(sender, 'popup'));
  if (action === 'setFeature') return isExtensionPage(sender, 'options');
  if (action === 'prepareVideos') return isExtensionPage(sender, 'videos');
  return isExtensionPage(sender, 'popup');
}

const ids = (values) => Array.isArray(values) && values.length > 0 && values.length <= 5000 &&
  values.every((value) => typeof value === 'string' && /^[a-zA-Z0-9_]{1,80}$/.test(value));

function validate(message) {
  const { action } = message;
  if (['reviewEnhancements', 'checkEnhancementReceipts', 'prepareVideos'].includes(action) &&
      (!ids(message.adIds) || !message.adIds.every(id => /^\d{1,30}$/.test(id)))) {
    throw new Error('Select valid numeric ad IDs.');
  }
  if (action === 'prepareVideos' && !isPurchasePeriod(message.period)) throw new Error('Select a valid purchase period.');
  if (action === 'calculateActiveBudgets' && (!Number.isSafeInteger(message.tabId) || message.tabId < 1 ||
      typeof message.accountId !== 'string' || !/^\d{1,30}$/.test(message.accountId))) {
    throw new Error('Select a valid Ads Manager account.');
  }
  if (action === 'calculateActiveBudgets' && message.selection && (!['campaign', 'adset'].includes(message.selection.kind) ||
      !ids(message.selection.ids) || !message.selection.ids.every((id) => /^\d{1,30}$/.test(id)))) {
    throw new Error('Select valid campaigns or ad sets.');
  }
  if (['adNames', 'previews', 'accountId', 'previewCarousels'].includes(action) &&
      !ids(message.adIds)) throw new Error('Invalid ad selection.');
  if (action === 'duplicateAds' && (!ids(message.sourceAdIds) || !ids(message.adsetIds) ||
      typeof message.accountId !== 'string' || !/^\d{1,30}$/.test(message.accountId) ||
      typeof message.operationId !== 'string' || !/^[a-f\d-]{36}$/i.test(message.operationId))) {
    throw new Error('Invalid ad or ad set selection.');
  }
  if (action === 'previewCarousels' && (!Array.isArray(message.placements) || !message.placements.length ||
      !message.placements.every((id) => PLACEMENTS.some((placement) => placement.id === id)))) {
    throw new Error('Invalid carousel placements.');
  }
  if (action === 'adsets' && (typeof message.accountId !== 'string' || !/^\d{1,30}$/.test(message.accountId) ||
      (message.after !== null && message.after !== undefined && (typeof message.after !== 'string' || message.after.length > 4096)) ||
      (message.statuses !== null && message.statuses !== undefined && (!Array.isArray(message.statuses) ||
        message.statuses.some((item) => !['ACTIVE', 'PAUSED'].includes(item)))))) {
    throw new Error('Invalid ad set filters.');
  }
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
    if (creativeActions.has(action) || action === 'adNames' || action === 'ping') {
      const settings = await getSyncSettings();
      if (!settings.creativeOperations) throw new Error('Creative Operations is disabled.');
    }
    return handlers[action](message, sender);
  })
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: error.message }));
  return true;
});
