export async function startBrandTabTrace(worker) {
  await worker.evaluate(() => {
    const records = [];
    const locations = new Map();
    const ownership = (url) => {
      if (!url) return 'unknown';
      if (url.includes('#find-brand-ads-')) return 'temporary-discovery';
      if (url.includes('/ui/analytics.html')) return 'analytics';
      if (/^https:\/\/(?:library\.tiktok\.com|adstransparency\.google\.com|www\.linkedin\.com)\//.test(url)) return 'platform';
      return 'other';
    };
    function record(event, tabId, details = {}) {
      const known = locations.get(tabId);
      records.push({ at: Date.now(), event, tabId, originalUrl: known?.original, finalUrl: known?.current,
        ownership: known?.owner || 'unknown', ...details });
    }
    chrome.tabs.onCreated.addListener((tab) => {
      const url = tab.pendingUrl || tab.url;
      locations.set(tab.id, { original: url, current: url, owner: ownership(url) });
      record('created', tab.id, { active: tab.active });
    });
    chrome.tabs.onUpdated.addListener((id, change) => {
      if (!change.url && !change.status) return;
      const known = locations.get(id);
      if (known && change.url) known.current = change.url;
      record('updated', id, { status: change.status });
    });
    chrome.tabs.onActivated.addListener(({ tabId }) => record('activated', tabId));
    chrome.tabs.onReplaced.addListener((replacement, tabId) => record('replaced', tabId, { replacement }));
    chrome.tabs.onRemoved.addListener((id, info) => {
      record('removed', id, { windowClosing: info.isWindowClosing });
      locations.delete(id);
    });
    const remove = chrome.tabs.remove;
    chrome.tabs.remove = (...args) => {
      for (const id of [args[0]].flat()) record('remove-called', id,
        { cleanupReason: locations.get(id)?.owner === 'temporary-discovery' ? 'discovery lease ended' : 'unclassified API call' });
      return remove.apply(chrome.tabs, args);
    };
    globalThis.brandTabTrace = records;
    globalThis.noteBrandTab = (tabId, url) => {
      locations.set(tabId, { original: url, current: url, owner: ownership(url) });
      record('requested', tabId);
    };
  });
}
