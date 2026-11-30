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
    if (typeof text !== 'string' || text.length < 20 || !text.includes('page_id')) return;
    const pairs = [];
    const push = (id, key, value) => {
      if (!/^\d{5,}$/.test(id) || !value) return;
      const dedupe = `${key}:${id}:${value}`;
      if (seen.has(dedupe)) return;
      seen.add(dedupe);
      pairs.push({ id, [key]: value });
    };
    for (const match of text.matchAll(
      /"page_id"\s*:\s*"(\d{5,})"[\s\S]{0,2000}?"page_name"\s*:\s*"([^"]{1,100})"/g,
    )) push(match[1], 'name', match[2]);
    for (const match of text.matchAll(
      /"page_name"\s*:\s*"([^"]{1,100})"[\s\S]{0,2000}?"page_id"\s*:\s*"(\d{5,})"/g,
    )) push(match[2], 'name', match[1]);
    for (const match of text.matchAll(
      /"page_id"\s*:\s*"(\d{5,})"[\s\S]{0,2000}?"page_profile_uri"\s*:\s*"([^"]+)"/g,
    )) push(match[1], 'uri', match[2]);
    for (const match of text.matchAll(
      /"page_profile_uri"\s*:\s*"([^"]+)"[\s\S]{0,2000}?"page_id"\s*:\s*"(\d{5,})"/g,
    )) push(match[2], 'uri', match[1]);
    send(pairs.slice(0, 200));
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
