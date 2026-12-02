// Runs in the page's MAIN world on Ads Library. Wraps fetch/XHR so page data
// from lazily loaded results (after scrolling) can be mapped to page IDs.
(() => {
  if (window.__amhAdsLibraryPageCapture || !/^\/ads\/library\/?$/.test(location.pathname)) return;
  window.__amhAdsLibraryPageCapture = true;
  const seen = new Set();
  let enabled = false;

  function send(pairs) {
    if (!pairs.length) return;
    window.postMessage({ source: 'amh-ads-library-page', pairs }, '*');
  }

  function scan(text) {
    if (!enabled || !/^\/ads\/library\/?$/.test(location.pathname)) return;
    if (seen.size >= 10000) seen.clear();
    if (typeof text !== 'string' || text.length > 8_000_000 || !text.includes('"page_id"')) return;
    const parse = (value) => {
      try { return JSON.parse(value.trim().replace(/^for\s*\(;;\);\s*/, '')); }
      catch { return null; }
    };
    const whole = parse(text);
    const pending = whole ? [whole] : text.split(/\r?\n/).map(parse).filter(Boolean);
    const pairs = [];
    while (pending.length && pairs.length < 200) {
      const entry = pending.pop();
      if (!entry || typeof entry !== 'object') continue;
      for (const child of Object.values(entry)) if (child && typeof child === 'object') pending.push(child);
      const rawId = entry.page_id;
      const id = typeof rawId === 'string' || Number.isSafeInteger(rawId) ? String(rawId) : '';
      if (!/^\d{5,30}$/.test(id)) continue;
      const name = typeof entry.page_name === 'string' && entry.page_name.length <= 100 ? entry.page_name : '';
      const uri = typeof entry.page_profile_uri === 'string' && entry.page_profile_uri.length <= 2048 ? entry.page_profile_uri : '';
      if (!name && !uri) continue;
      const record = { id, name, uri };
      const key = JSON.stringify(record);
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push(record);
    }
    send(pairs);
  }

  const originalFetch = window.fetch;
  const originalSend = XMLHttpRequest.prototype.send;
  function wrappedFetch(...args) {
    return originalFetch.apply(this, args).then((response) => {
      if (enabled && /^\/ads\/library\/?$/.test(location.pathname)) {
        try { response.clone().text().then(scan).catch(() => {}); } catch { /* Ignore unavailable response bodies. */ }
      }
      return response;
    });
  }
  function wrappedSend(...args) {
    if (enabled && /^\/ads\/library\/?$/.test(location.pathname)) this.addEventListener('load', () => {
      try { scan(this.responseText); } catch { /* Ignore non-text response types. */ }
    }, { once: true });
    return originalSend.apply(this, args);
  }
  window.addEventListener('message', (event) => {
    const toggle = event.data;
    if (event.source !== window || event.origin !== location.origin ||
        toggle?.source !== 'amh-ads-library-brand-toggle' || typeof toggle.enabled !== 'boolean' ||
        enabled === toggle.enabled) return;
    enabled = toggle.enabled;
    if (enabled) {
      if (window.fetch === originalFetch && typeof originalFetch === 'function') window.fetch = wrappedFetch;
      if (XMLHttpRequest.prototype.send === originalSend) XMLHttpRequest.prototype.send = wrappedSend;
    } else {
      if (window.fetch === wrappedFetch) window.fetch = originalFetch;
      if (XMLHttpRequest.prototype.send === wrappedSend) XMLHttpRequest.prototype.send = originalSend;
      seen.clear();
    }
  });
})();
