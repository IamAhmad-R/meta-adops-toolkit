// Meta Ads Library: brand-name links normally open the brand's Page. When this
// feature is on, clicks and new-tab intents (middle click, Ctrl/Cmd click and the
// native right-click "Open link in new tab") search Ads Library for the website
// the ad links to, then fall back to the brand's Page ID or name.
(() => {
  if (globalThis.__amhAdsLibraryLoaded || !/^\/ads\/library\/?$/.test(location.pathname)) return;
  globalThis.__amhAdsLibraryLoaded = true;
  const { isBrandLink, brandLibraryUrl, explicitPageId, cleanBrandName, advertiserRecords, cardDomain } = globalThis.AdsLibrary;

  let enabled = false;
  let rewritten = [];
  let middleOpenedAt = 0;
  let scannedScripts = new WeakSet();

  function normalizeName(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function decodeTarget(href) {
    try {
      const url = new URL(href, location.href);
      if (url.hostname === 'l.facebook.com' || url.hostname === 'lm.facebook.com') {
        return url.searchParams.get('u') || href;
      }
      return url.href;
    } catch {
      return href;
    }
  }

  function profileSlug(href) {
    try {
      const url = new URL(decodeTarget(href));
      if (!/(^|\.)facebook\.com$/.test(url.hostname)) return null;
      const slug = url.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
      if (slug === 'profile.php') {
        const id = url.searchParams.get('id');
        return /^\d{5,30}$/.test(id || '') ? slug + '?id=' + id : null;
      }
      return slug || null;
    } catch {
      return null;
    }
  }

  const learnedName = new Map();
  const learnedSlug = new Map();
  const discoveryRecords = location.hash.startsWith('#find-brand-ads-') ? new Map() : null;
  if (discoveryRecords) globalThis.AdsLibrary.sampleAdvertisers = () => [...discoveryRecords.values()];

  function addIdentity(map, key, id) {
    if (!key) return;
    if (!map.has(key)) {
      if (map.size >= 10000) return;
      map.set(key, id);
    } else if (map.get(key) !== id) {
      // Conflicting evidence stays ambiguous until the source search changes.
      map.set(key, null);
    }
  }

  function mergeCaptured(pairs) {
    for (const { id, name, uri } of pairs) {
      if (typeof id !== 'string' || !/^\d{5,30}$/.test(id)) continue;
      if (typeof name === 'string' && name.length <= 100) addIdentity(learnedName, normalizeName(name), id);
      if (typeof uri === 'string' && uri.length <= 2048) addIdentity(learnedSlug, profileSlug(uri), id);
      if (discoveryRecords && discoveryRecords.size < 80) {
        const record = { id, name: typeof name === 'string' ? name.slice(0, 100) : '',
          uri: typeof uri === 'string' ? uri.slice(0, 2048) : '' };
        if (record.name || record.uri) discoveryRecords.set(JSON.stringify(record), record);
      }
    }
  }

  function onCaptured(event) {
    if (event.source !== window || event.origin !== location.origin || event.data?.source !== 'amh-ads-library-page' ||
        !Array.isArray(event.data.pairs)) return;
    resetMapsOnNavigation();
    mergeCaptured(event.data.pairs.slice(0, 200).filter((pair) => pair && typeof pair === 'object'));
  }

  function brandPageId(name, href) {
    resetMapsOnNavigation();
    for (const script of document.querySelectorAll('script[type="application/json"]')) {
      if (scannedScripts.has(script) || !script.textContent) continue;
      scannedScripts.add(script);
      mergeCaptured(advertiserRecords(script.textContent));
    }
    const slug = profileSlug(href);
    const nameId = learnedName.get(normalizeName(name));
    if (!learnedSlug.has(slug)) return nameId;
    const slugId = learnedSlug.get(slug);
    return nameId && nameId !== slugId ? null : slugId;
  }

  function restoreLinks() {
    for (const link of rewritten) {
      const original = link.dataset.amhHref;
      if (original) {
        link.setAttribute('href', original);
        delete link.dataset.amhHref;
      }
    }
    rewritten = [];
  }

  function brandNameOf(link) {
    return cleanBrandName(link.innerText) || cleanBrandName(link.getAttribute('aria-label'));
  }

  function targetFor(link) {
    if (!enabled || !/^\/ads\/library\/?$/.test(location.pathname) || !link || !isBrandLink(link.dataset.amhHref || link.href, location.href)) return null;
    const name = brandNameOf(link);
    const href = link.dataset.amhHref || link.href;
    const id = explicitPageId(href) || brandPageId(name, href);
    return brandLibraryUrl({
      linkUrl: href,
      candidateIds: id ? [id] : [],
      pageUrl: location.href,
      brandName: name,
      domain: cardDomain(link),
    });
  }

  async function resolveTarget(link) {
    const first = targetFor(link);
    if (!first || cardDomain(link)) return first;
    try {
      if (new URL(first).searchParams.get('view_all_page_id')) return first;
    } catch { /* fall through */ }
    // The brand's page_id may be in data that renders a moment after the card.
    await new Promise((resolve) => setTimeout(resolve, 500));
    return targetFor(link) || first;
  }

  async function openBrand(link) {
    const url = await resolveTarget(link);
    if (!url) return false;
    chrome.runtime.sendMessage({ action: 'openBrandLibrary', url }).catch(() => {
      try { window.open(url, '_blank', 'noopener'); } catch { /* ignore */ }
    });
    return true;
  }

  function brandLinkFrom(event) {
    const target = event.target;
    const el = target?.nodeType === 1 ? target : target?.parentElement;
    // The vendored Ads Library downloader mounts its controls inside ad cards.
    // Never treat those controls as a brand link, even if the card is wrapped
    // in an anchor.
    if (el?.closest?.('[data-adlib-inline]')) return null;
    return el?.closest?.('a[href]') || null;
  }

  function rewriteForContext(link) {
    if (!link || link.dataset.amhHref) return;
    const url = targetFor(link);
    if (!url) return;
    const original = link.getAttribute('href');
    if (!original) return;
    link.dataset.amhHref = original;
    link.setAttribute('href', url);
    rewritten.push(link);
  }

  function onPointerDown(event) {
    // A later page click must use the original link, not a context-menu rewrite.
    restoreLinks();
    const link = brandLinkFrom(event);
    if (!link) return;
    if (event.button === 2) {
      // Rewrite before the native context menu is built, so its "Open link in
      // new tab" also lands in the brand library.
      rewriteForContext(link);
      return;
    }
    if (event.button !== 1) return;
    if (!targetFor(link)) return;
    middleOpenedAt = Date.now();
    event.preventDefault();
    event.stopPropagation();
    openBrand(link);
  }

  function onAuxClick(event) {
    if (event.button !== 1) return;
    if (Date.now() - middleOpenedAt < 1000) {
      event.preventDefault();
      return;
    }
    const link = brandLinkFrom(event);
    if (!link || !targetFor(link)) return;
    event.preventDefault();
    event.stopPropagation();
    openBrand(link);
  }

  function onClick(event) {
    if (event.button !== 0 || event.altKey || event.shiftKey) return;
    const link = brandLinkFrom(event);
    if (!link || !targetFor(link)) return;
    event.preventDefault();
    event.stopPropagation();
    openBrand(link);
  }

  function onContextMenu(event) {
    const link = brandLinkFrom(event);
    if (!link) return;
    const url = targetFor(link);
    if (!url) return;
    chrome.runtime.sendMessage({
      action: 'brandContext',
      linkUrl: link.href,
      candidateIds: [explicitPageId(url)].filter(Boolean),
      pageUrl: location.href,
      brandName: brandNameOf(link),
      domain: cardDomain(link),
    }).catch(() => {});
    // The native context menu reads this href, so "Open link in new tab"
    // lands in the brand library. pointerdown restores it for normal clicks.
    const original = link.getAttribute('href');
    if (!original || link.dataset.amhHref) return;
    link.dataset.amhHref = original;
    link.setAttribute('href', url);
    rewritten.push(link);
    setTimeout(restoreLinks, 60000);
  }

  let lastHref = location.href;
  function resetMapsOnNavigation() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    learnedName.clear();
    learnedSlug.clear();
    scannedScripts = new WeakSet();
  }
  const events = [['pointerdown', onPointerDown], ['auxclick', onAuxClick],
    ['click', onClick], ['contextmenu', onContextMenu]];
  function apply(value) {
    if (enabled === value) return;
    enabled = value;
    if (enabled) {
      window.addEventListener('message', onCaptured);
      for (const [type, handler] of events) document.addEventListener(type, handler, true);
    } else {
      restoreLinks();
      learnedName.clear();
      learnedSlug.clear();
      scannedScripts = new WeakSet();
      window.removeEventListener('message', onCaptured);
      for (const [type, handler] of events) document.removeEventListener(type, handler, true);
    }
    window.postMessage({ source: 'amh-ads-library-brand-toggle', enabled }, location.origin);
  }
  chrome.storage.sync.get({ adsLibraryBrandTab: true }, (values) => apply(values.adsLibraryBrandTab !== false));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.adsLibraryBrandTab) apply(changes.adsLibraryBrandTab.newValue !== false);
  });
})();
