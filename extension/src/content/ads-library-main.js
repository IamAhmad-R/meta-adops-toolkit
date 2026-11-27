// Runs in the page's MAIN world on Ads Library. Wraps fetch/XHR so page data
// from lazily loaded results (after scrolling) can be mapped to page IDs.
(() => {
  if (window.__amhAdsLibraryPageCapture) return;
  window.__amhAdsLibraryPageCapture = true;
  const seen = new Set();

  function send(pairs) {
    if (!pairs.length) return;
    window.postMessage({ source: 'amh-ads-library-page', pairs }, '*');
  }

  function scan(text) {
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
  if (typeof originalFetch === 'function') {
    window.fetch = function (...args) {
      return originalFetch.apply(this, args).then((response) => {
        try {
          response.clone().text().then(scan).catch(() => {});
        } catch { /* ignore */ }
        return response;
      });
    };
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__amhUrl = String(url);
    return originalOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      try { scan(this.responseText); } catch { /* ignore */ }
    });
    return originalSend.apply(this, args);
  };
})();
