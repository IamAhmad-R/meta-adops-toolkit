// Meta Ads Library: brand-name links normally open the brand's Page. When this
// feature is on, new-tab intents (middle click, Ctrl/Cmd click and the native
// right-click "Open link in new tab") open the brand's Ads Library instead.
(() => {
  if (globalThis.__amhAdsLibraryLoaded || !/^\/ads\/library\/?$/.test(location.pathname)) return;
  globalThis.__amhAdsLibraryLoaded = true;
  const { isBrandLink, brandLibraryUrl, explicitPageId, cleanBrandName } = globalThis.AdsLibrary;

  let enabled = false;
  let rewritten = [];
  let middleOpenedAt = 0;
  let pageMaps = null;
  let pageMapAt = 0;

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
      return slug || null;
    } catch {
      return null;
    }
  }

  const learnedName = new Map();
  const learnedSlug = new Map();

  function mergeCaptured(pairs) {
    for (const pair of pairs || []) {
      if (typeof pair?.id !== 'string' || !/^\d{5,30}$/.test(pair.id)) continue;
      if (typeof pair.name === 'string' && pair.name.length <= 100 && learnedName.size < 10000) {
        const key = normalizeName(pair.name);
        if (key && !learnedName.has(key)) learnedName.set(key, pair.id);
      }
      if (typeof pair.uri === 'string' && pair.uri.length <= 2048 && learnedSlug.size < 10000) {
        try {
          const url = new URL(String(pair.uri).replace(/\\\//g, '/'));
          if (!/(^|\.)facebook\.com$/.test(url.hostname)) continue;
          const slug = url.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
          if (!slug) continue;
          if (!learnedSlug.has(slug)) learnedSlug.set(slug, new Set());
          learnedSlug.get(slug).add(pair.id);
        } catch { /* skip */ }
      }
    }
  }

  function onCaptured(event) {
    if (event.source !== window || event.origin !== location.origin || event.data?.source !== 'amh-ads-library-page' ||
        !Array.isArray(event.data.pairs)) return;
    mergeCaptured(event.data.pairs.slice(0, 200));
  }

  function readPageMaps() {
    const html = document.documentElement.innerHTML;
    const byName = new Map();
    const bySlug = new Map();
    const addName = (id, name) => {
      const key = normalizeName(name);
      if (key && /^\d{5,}$/.test(id) && !byName.has(key)) byName.set(key, id);
    };
    const addSlug = (id, uri) => {
      if (!/^\d{5,}$/.test(id)) return;
      try {
        const url = new URL(String(uri || '').replace(/\\\//g, '/'));
        if (!/(^|\.)facebook\.com$/.test(url.hostname)) return;
        const slug = url.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
        if (!slug) return;
        if (!bySlug.has(slug)) bySlug.set(slug, new Set());
        bySlug.get(slug).add(id);
      } catch { /* skip */ }
    };
    for (const match of html.matchAll(
      /"page_id"\s*:\s*"(\d{5,})"[\s\S]{0,2000}?"page_name"\s*:\s*"([^"]{1,100})"/g,
    )) addName(match[1], match[2]);
    for (const match of html.matchAll(
      /"page_name"\s*:\s*"([^"]{1,100})"[\s\S]{0,2000}?"page_id"\s*:\s*"(\d{5,})"/g,
    )) addName(match[2], match[1]);
    for (const match of html.matchAll(
      /"page_id"\s*:\s*"(\d{5,})"[\s\S]{0,2000}?"page_profile_uri"\s*:\s*"([^"]+)"/g,
    )) addSlug(match[1], match[2]);
    for (const match of html.matchAll(
      /"page_profile_uri"\s*:\s*"([^"]+)"[\s\S]{0,2000}?"page_id"\s*:\s*"(\d{5,})"/g,
    )) addSlug(match[2], match[1]);
    return { byName, bySlug };
  }

  function brandPageId(name, link) {
    resetMapsOnNavigation();
    if (!pageMaps || Date.now() - pageMapAt > 15000) {
      pageMaps = readPageMaps();
      pageMapAt = Date.now();
    }
    const lookup = () => {
      const slug = link ? profileSlug(link.href) : null;
      if (slug && learnedSlug.has(slug)) {
        const ids = [...learnedSlug.get(slug)];
        if (ids.length === 1) return ids[0];
        const named = learnedName.get(normalizeName(name));
        if (named && ids.includes(named)) return named;
      }
      const learned = learnedName.get(normalizeName(name));
      if (learned) return learned;
      if (slug && pageMaps.bySlug.has(slug)) {
        const ids = [...pageMaps.bySlug.get(slug)];
        if (ids.length === 1) return ids[0];
        const named = pageMaps.byName.get(normalizeName(name));
        if (named && ids.includes(named)) return named;
      }
      const key = normalizeName(name);
      if (!key) return null;
      let id = pageMaps.byName.get(key);
      if (!id) {
        const near = [...pageMaps.byName.entries()].filter(([candidate]) =>
          candidate.startsWith(key) || key.startsWith(candidate));
        if (near.length === 1) id = near[0][1];
      }
      return id || null;
    };
    let id = lookup();
    if (!id) {
      // Results can lazy-load after the map was built; re-read once on a miss.
      pageMaps = readPageMaps();
      pageMapAt = Date.now();
      id = lookup();
    }
    return id || null;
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

  function cardIds(link) {
    const ids = new Set();
    let el = link;
    for (let i = 0; el && i < 9; i += 1, el = el.parentElement) {
      for (const anchor of el.querySelectorAll('a[href*="view_all_page_id"], a[href*="page_id="]')) {
        const id = explicitPageId(anchor.href);
        if (id) ids.add(id);
      }
      const html = el.outerHTML || '';
      if (html.length > 400000) break;
      for (const match of html.matchAll(/(?:view_all_page_id|page_id|pageid)["'=:%3D]+(\d{5,})/gi)) {
        ids.add(match[1]);
      }
      if (ids.size) break;
    }
    return [...ids];
  }

  function brandNameOf(link) {
    return cleanBrandName(link.getAttribute('aria-label') || link.innerText || '');
  }

  function targetFor(link) {
    if (!enabled || !/^\/ads\/library\/?$/.test(location.pathname) || !link || !isBrandLink(link.href, location.href)) return null;
    const name = brandNameOf(link);
    return brandLibraryUrl({
      linkUrl: link.href,
      candidateIds: [brandPageId(name, link), ...cardIds(link)].filter(Boolean),
      pageUrl: location.href,
      brandName: name,
    });
  }

  async function resolveTarget(link) {
    const first = targetFor(link);
    if (!first) return null;
    try {
      if (new URL(first).searchParams.get('view_all_page_id')) return first;
    } catch { /* fall through */ }
    // The brand's page_id may be in data that renders a moment after the card.
    await new Promise((resolve) => setTimeout(resolve, 500));
    pageMaps = null;
    pageMapAt = 0;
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
      candidateIds: [brandPageId(brandNameOf(link), link), ...cardIds(link)].filter(Boolean),
      pageUrl: location.href,
      brandName: brandNameOf(link),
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
    pageMaps = null;
    pageMapAt = 0;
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
      pageMaps = null;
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
