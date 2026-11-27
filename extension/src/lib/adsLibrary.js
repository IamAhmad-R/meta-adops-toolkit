// Shared by the Ads Library content script, the background worker and tests.
// Loaded as a classic script before the content script; also imported by the
// service worker.
(() => {
  function explicitPageId(href) {
    try {
      const url = new URL(href, 'https://www.facebook.com');
      if (!/(^|\.)facebook\.com$/.test(url.hostname)) return null;
      if (url.hostname === 'l.facebook.com' || url.hostname === 'lm.facebook.com') {
        const target = url.searchParams.get('u');
        return target ? explicitPageId(target) : null;
      }
      const direct = url.searchParams.get('view_all_page_id') || url.searchParams.get('page_id');
      return direct && /^\d{5,}$/.test(direct) ? direct : null;
    } catch {
      return null;
    }
  }

  function pageIdFromUrl(href) {
    try {
      const url = new URL(href, 'https://www.facebook.com');
      if (!/(^|\.)facebook\.com$/.test(url.hostname)) return null;
      if (url.hostname === 'l.facebook.com' || url.hostname === 'lm.facebook.com') {
        const target = url.searchParams.get('u');
        return target ? pageIdFromUrl(target) : null;
      }
      const direct = url.searchParams.get('view_all_page_id') ||
        url.searchParams.get('page_id') || url.searchParams.get('id');
      if (direct && /^\d{5,}$/.test(direct)) return direct;
      const profile = url.pathname === '/profile.php' && url.searchParams.get('id');
      if (profile && /^\d+$/.test(profile)) return profile;
      const segments = url.pathname.split('/').filter(Boolean);
      const last = segments[segments.length - 1] || '';
      const trailing = last.match(/(?:^|-)(\d{5,})$/);
      if (trailing) return trailing[1];
      const pages = url.pathname.match(/^\/pages\/[^/]+\/(\d+)/);
      if (pages) return pages[1];
    } catch {
      return null;
    }
    return null;
  }

  function candidateId(value) {
    return /^\d{5,}$/.test(String(value || '')) ? String(value) : null;
  }

  function cleanBrandName(value) {
    const name = String(value || '').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 60) return null;
    // A brand name can contain a dot (e.g. Alibaba.com Global); CTA links are
    // filtered separately by their external destination, not by this text.
    if (/https?:|^www\.|shop now|order now|learn more|visit /i.test(name)) return null;
    return name;
  }

  function brandLibraryUrl({ linkUrl, candidateIds = [], pageUrl, brandName } = {}) {
    const id = explicitPageId(linkUrl) || candidateIds.map(candidateId).find(Boolean);
    const name = cleanBrandName(brandName);
    if (!id && !name) return null;
    let country = 'ALL';
    try {
      country = new URL(pageUrl || '', 'https://www.facebook.com').searchParams.get('country') || 'ALL';
    } catch { /* default */ }
    const url = new URL('https://www.facebook.com/ads/library/');
    url.searchParams.set('active_status', 'all');
    url.searchParams.set('ad_type', 'all');
    url.searchParams.set('country', country);
    url.searchParams.set('media_type', 'all');
    if (id) {
      url.searchParams.set('view_all_page_id', id);
      url.searchParams.set('search_type', 'page');
    } else {
      // Many brand links expose only a slug; an exact-name search is the closest
      // available brand view. Never fall back to the Page itself.
      url.searchParams.set('q', name);
      url.searchParams.set('search_type', 'keyword_unordered');
    }
    return url.toString();
  }

  function isPageLink(href, base) {
    try {
      const url = new URL(href, base || 'https://www.facebook.com');
      if (url.hostname === 'l.facebook.com' || url.hostname === 'lm.facebook.com') {
        const target = url.searchParams.get('u');
        return target ? isPageLink(target) : false;
      }
      if (!/(^|\.)facebook\.com$/.test(url.hostname)) return false;
      if (url.pathname.startsWith('/ads/library')) return false;
      if (/^\/(help|policies|privacy|terms|login|business|ads|settings|messages|notifications)\b/i.test(url.pathname)) return false;
      if (/\/(posts|photos|videos|reels|stories|permalink)\b/i.test(url.pathname)) return false;
      if (url.pathname === '/profile.php') return Boolean(url.searchParams.get('id'));
      return /^\/[A-Za-z0-9._-]+\/?$/.test(url.pathname) ||
        /^\/pages\/[^/]+\/?/.test(url.pathname);
    } catch {
      return false;
    }
  }

  function isBrandLink(href, base) {
    try {
      const url = new URL(href, base || 'https://www.facebook.com');
      if (url.hostname === 'l.facebook.com' || url.hostname === 'lm.facebook.com') {
        const target = url.searchParams.get('u');
        return target ? isBrandLink(target) : false;
      }
      if (/(^|\.)instagram\.com$/.test(url.hostname)) {
        const path = url.pathname.replace(/\/+$/, '');
        return /^\/[A-Za-z0-9._]+$/.test(path) || /^\/_u\/[A-Za-z0-9._]+$/.test(path);
      }
      return isPageLink(href, base);
    } catch {
      return false;
    }
  }

  globalThis.AdsLibrary = { pageIdFromUrl, explicitPageId, brandLibraryUrl, isPageLink, isBrandLink, cleanBrandName };
})();
