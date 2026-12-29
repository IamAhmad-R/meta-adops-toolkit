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

  // Keep Page identity fields together within the actual JSON advertiser record.
  function advertiserRecords(text, identities = false) {
    if (typeof text !== 'string' || text.length > 8_000_000 || !text.includes('"page_id"')) return [];
    let pending;
    try { pending = [JSON.parse(text)]; }
    catch { return []; }
    const records = [];
    while (pending.length) {
      const entry = pending.pop();
      if (!entry || typeof entry !== 'object') continue;
      const rawId = entry.page_id;
      const id = typeof rawId === 'string' || Number.isSafeInteger(rawId) ? String(rawId) : '';
      const name = typeof entry.page_name === 'string' && entry.page_name.length <= 100 ? entry.page_name : '';
      const uri = typeof entry.page_profile_uri === 'string' && entry.page_profile_uri.length <= 2048 ? entry.page_profile_uri : '';
      if (/^\d{5,30}$/.test(id) && (name || uri)) {
        const record = { id, name, uri };
        if (identities) {
          if (typeof entry.instagram_username === 'string') record.instagram = entry.instagram_username.slice(0, 100);
          if (typeof entry.page_website === 'string') record.website = entry.page_website.slice(0, 2048);
          if (typeof entry.page_profile_picture_url === 'string') record.picture = entry.page_profile_picture_url.slice(0, 2048);
        }
        records.push(record);
      }
      for (const value of Object.values(entry)) if (value && typeof value === 'object') pending.push(value);
    }
    return records;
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

  // Hosts shared by many advertisers do not identify a brand.
  const sharedHosts = ['facebook.com', 'fb.com', 'fb.me', 'fb.watch', 'instagram.com', 'fbcdn.net', 'fbsbx.com', 'messenger.com',
    'm.me', 'meta.com', 'threads.net', 'threads.com', 'whatsapp.com', 'wa.me', 't.me', 'telegram.me', 'google.com', 'goo.gl',
    'forms.gle', 'youtube.com', 'youtu.be', 'tiktok.com', 'x.com', 'twitter.com', 'linkedin.com', 'apple.com', 'amazon.com',
    'amzn.to', 'etsy.com', 'ebay.com', 'bit.ly', 'tinyurl.com', 'linktr.ee', 'beacons.ai', 'typeform.com', 'calendly.com',
    'onelink.me', 'app.link'];

  function landingDomain(value) {
    if (typeof value !== 'string' || !value || value.length > 4096) return null;
    try {
      const url = new URL(value.includes('://') ? value : `https://${value}`);
      if (['l.facebook.com', 'lm.facebook.com', 'l.instagram.com'].includes(url.hostname)) {
        const target = url.searchParams.get('u');
        return target?.includes('://') ? landingDomain(target) : null;
      }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
      const host = url.hostname.toLowerCase().replace(/^(?:www|m)\.(?=[^.]+\.)/, '').replace(/\.$/, '');
      if (host.length > 80 || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(host)) return null;
      return sharedHosts.some((shared) => host === shared || host.endsWith(`.${shared}`)) ? null : host;
    } catch {
      return null;
    }
  }

  // Finds the website advertised by the one ad card that contains this link.
  function cardDomain(link) {
    for (let node = link?.parentElement, depth = 0; node && depth < 20; node = node.parentElement, depth += 1) {
      const text = node.textContent || '';
      if (text.length > 80000) return null;
      const ids = new Set([...text.matchAll(/Library\s*ID\s*:\s*(\d{3,30})/gi)].map((match) => match[1]));
      if (ids.size > 1) return null;
      if (!ids.size) continue;
      const counts = new Map();
      for (const anchor of node.querySelectorAll('a[href]')) {
        const host = landingDomain(anchor.href);
        if (host) counts.set(host, (counts.get(host) || 0) + 1);
      }
      if (counts.size) return [...counts].reduce((best, entry) => entry[1] > best[1] ? entry : best)[0];
    }
    return null;
  }

  function brandLibraryUrl({ linkUrl, candidateIds = [], pageUrl, brandName, domain } = {}) {
    const candidates = new Set(candidateIds.map(candidateId).filter(Boolean));
    const id = explicitPageId(linkUrl) || (candidates.size === 1 ? [...candidates][0] : null);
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
    const website = landingDomain(domain);
    if (id) {
      url.searchParams.set('view_all_page_id', id);
      url.searchParams.set('search_type', 'page');
    } else if (website) {
      // Without a verified Page, the advertised website identifies the brand better than its name.
      url.searchParams.set('q', website);
      url.searchParams.set('search_type', 'keyword_unordered');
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

  globalThis.AdsLibrary = { pageIdFromUrl, explicitPageId, brandLibraryUrl, isPageLink, isBrandLink, cleanBrandName, advertiserRecords,
    landingDomain, cardDomain };
})();
