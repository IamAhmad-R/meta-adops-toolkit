import { inspectPixels, inspectPixelRuntime } from './pixels.js';
import { platforms, pixelState, detectedPixel } from './platforms.js';
import { FEATURE_DEFAULTS } from '../core/features.js';

function merge(first, second) {
  if (!first || first.unavailable) return second;
  if (!second || second.unavailable) return first;
  const combined = Object.fromEntries(Object.entries(second.platforms).map(([key, record]) => [key,
    Object.fromEntries(Object.entries(record).map(([field, values]) => [field,
      [...new Set([...first.platforms[key][field], ...values])].slice(0, field === 'events' ? 12 : 16)]))]));
  return { ...second, platforms: combined, inaccessibleFrames: first.inaccessibleFrames || second.inaccessibleFrames,
    incomplete: first.incomplete || second.incomplete, runtimeIncomplete: first.runtimeIncomplete || second.runtimeIncomplete };
}

function withRuntime(result, runtime) {
  const formats = { meta: /^\d{5,30}$/, tiktok: /^[A-Z0-9]{12,32}$/, x: /^[a-z0-9]{5,12}$/,
    google: /^AW-\d{5,20}$/, ga4: /^G-[A-Z0-9]{4,20}$/, googleTag: /^GT-[A-Z0-9]{4,20}$/ };
  if (result.unavailable) return result;
  if (!runtime || runtime.unavailable) return { ...result, runtimeIncomplete: true };
  for (const [key, format] of Object.entries(formats)) {
    const ids = Array.isArray(runtime[key]) ? runtime[key].slice(0, 16)
      .filter((id) => typeof id === 'string' && format.test(id)) : [];
    if (!ids.length) continue;
    const record = result.platforms[key];
    record.ids = [...new Set([...record.ids, ...ids])].slice(0, 16);
    record.evidence.push('runtime');
  }
  return result;
}

export function registerPixelScans() {
  if (!chrome.action?.setBadgeText) return;
  const scans = new Map();
  const unavailable = { unavailable: true };
  const flags = { findBrandAds: FEATURE_DEFAULTS.findBrandAds, findBrandPixels: FEATURE_DEFAULTS.findBrandPixels };
  const discardFailure = () => {};
  const clearBadge = (tabId) => chrome.action.setBadgeText({ tabId, text: null }).catch(discardFailure);
  const clear = (tabId) => {
    scans.delete(tabId);
    void clearBadge(tabId);
  };
  chrome.tabs.onUpdated.addListener((tabId, change) => {
    if (change.status === 'loading' || change.url) clear(tabId);
  });
  chrome.tabs.onRemoved.addListener((tabId) => scans.delete(tabId));
  chrome.tabs.onReplaced.addListener((added, removed) => {
    scans.delete(removed);
    clear(added);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !Object.keys(flags).some((key) => changes[key]?.newValue === false)) return;
    scans.clear();
    void chrome.tabs.query({}).then((tabs) => {
      for (const { id } of tabs) if (!scans.has(id)) void clearBadge(id);
    }).catch(discardFailure);
  });

  async function sample(entry, previous) {
    const { tabId, origin, documentId } = entry;
    if (scans.get(tabId) !== entry) return unavailable;
    const target = { tabId, documentIds: [documentId] };
    async function inspect(func, world, args) {
      try {
        const [inspection] = await chrome.scripting.executeScript({ target, func, world, args });
        return inspection?.documentId === documentId ? inspection.result : undefined;
      } catch { return undefined; }
    }
    const [isolated, runtime] = await Promise.all([
      inspect(inspectPixels, 'ISOLATED', [origin, previous?.scriptCount ?? false]),
      inspect(inspectPixelRuntime, 'MAIN', [origin]),
    ]);
    if (scans.get(tabId) !== entry) return unavailable;
    const result = merge(previous, withRuntime(isolated || unavailable, runtime));
    const count = Object.keys(platforms).filter((key) => detectedPixel(pixelState(result.platforms?.[key]))).length;
    if (count) {
      // Match the download badge palette so falling back to the global badge
      // after navigation preserves its appearance.
      void chrome.action.setBadgeBackgroundColor({ tabId, color: '#086d64' }).catch(discardFailure);
      void chrome.action.setBadgeText({ tabId, text: String(count) }).catch(discardFailure);
    } else void clearBadge(tabId);
    return result;
  }

  async function run(message) {
    const { tabId, documentId, origin, force, settled } = message;
    if (!Number.isSafeInteger(tabId) || tabId < 0 || typeof documentId !== 'string' ||
        !/^[a-z\d-]{10,64}$/i.test(documentId) || typeof origin !== 'string' || origin.length > 255) return unavailable;
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || origin !== url.origin) return unavailable;
    const existing = scans.get(tabId);
    if (!force && existing?.documentId === documentId && existing.origin === origin &&
        (settled || Date.now() - existing.started < 30000)) return settled ? existing.complete : existing.first;
    if (settled) return unavailable;
    const entry = { tabId, documentId, origin, started: Date.now() };
    scans.set(tabId, entry);
    void clearBadge(tabId);
    entry.first = (async () => {
      const [tab, enabled] = await Promise.all([chrome.tabs.get(tabId), chrome.storage.sync.get(flags)]);
      if (new URL(tab.url).origin !== origin || !enabled.findBrandAds || !enabled.findBrandPixels) return unavailable;
      return sample(entry);
    })().catch(() => unavailable);
    entry.complete = entry.first.then(async (first) => {
      if (first.unavailable) {
        if (scans.get(tabId) === entry) scans.delete(tabId);
        return first;
      }
      await new Promise((resolve) => setTimeout(resolve, 1800));
      return sample(entry, first);
    });
    return entry.first;
  }
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.action !== 'findBrandPixelScan' || sender.id !== chrome.runtime.id ||
        sender.url?.split(/[?#]/, 1)[0] !== chrome.runtime.getURL('ui/popup.html')) return;
    run(message).then(respond, () => respond(unavailable));
    return true;
  });
}
