// Reads rendered Ad Library cards and lets the page load its next batch.
(() => {
  if (!/^\/ads\/library\/?$/.test(location.pathname)) return;
  // textContent concatenates adjacent elements without adding a word boundary.
  const markerPattern = /Library ID\s*:\s*(\d{3,30})(?!\d)/gi;
  const hidden = '[hidden], [aria-hidden="true"], script, style, template, [data-adlib-inline]';
  const semanticCard = 'article, [role="article"], [data-ad-card]';
  const carouselLabel = '[aria-roledescription="carousel" i], [aria-label*="carousel" i]';
  const sponsor = /^Sponsored(?:\s*[·•].*)?$/i;
  const callToAction = /^(?:learn more|shop now|buy now|order now|sign up|get offer|contact us|download|apply now|book now|send message|watch more|see more|see ad details)$/i;
  const lines = (text) => (text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const visible = (element) => element.getClientRects().length > 0 && !element.closest(hidden);

  function cardFor(marker, id, root) {
    let candidate = null;
    for (let node = marker, depth = 0; node && node !== root && depth < 14; node = node.parentElement, depth += 1) {
      if (!visible(node) || node.matches('header, nav, [role="navigation"]')) break;
      const text = node.textContent || '';
      if (text.length > 80000) break;
      const ids = new Set([...text.matchAll(markerPattern)].map((match) => match[1]));
      if (ids.size > 1 || (ids.size === 1 && !ids.has(id))) break;
      if (!ids.has(id)) continue;
      if (node.matches(semanticCard)) return node;
      if (node.querySelector('a[href], video') || /Sponsored/i.test(text)) candidate = node;
    }
    return candidate || (visible(marker) ? marker : null);
  }

  function destinationOf(anchor) {
    try {
      let url = new URL(anchor.href);
      if (['l.facebook.com', 'lm.facebook.com', 'l.instagram.com'].includes(url.hostname)) {
        url = new URL(url.searchParams.get('u'));
      }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > 4096 ||
          /(?:^|\.)(?:facebook\.com|instagram\.com|fbcdn\.net|fbsbx\.com)$/.test(url.hostname)) return null;
      return url;
    } catch { return null; }
  }

  function previewCaption(anchor, hostname, labels) {
    function usable(line) {
      return Boolean(line && line.length <= 300 && !callToAction.test(line) &&
        !/^[\w.-]+\.[a-z]{2,}(?:\/\S*)?$/i.test(line) &&
        !/^https?:\/\/|\bLibrary ID\s*:/i.test(line));
    }
    const inLink = labels.find(usable);
    if (inLink) return inLink;
    // Some card layouts render the display domain and title next to the CTA.
    for (let node = anchor.parentElement, depth = 0; node && depth < 3; node = node.parentElement, depth += 1) {
      const text = node.innerText || '';
      if (text.length > 2000 || node.matches(semanticCard)) break;
      const nearby = lines(text);
      const domain = nearby.findIndex((line) => line.toLowerCase().replace(/^www\./, '') === hostname);
      if (domain >= 0 && usable(nearby[domain + 1])) return nearby[domain + 1];
    }
    return null;
  }

  function linkCreative(anchors) {
    const external = anchors.flatMap((anchor) => {
      const url = destinationOf(anchor);
      return url ? [{ anchor, url, labels: lines(anchor.innerText) }] : [];
    });
    const ctas = external.filter(({ anchor, labels }) => labels.some((text) => callToAction.test(text)) ||
      callToAction.test(anchor.getAttribute('aria-label') || ''));
    const candidates = ctas.length ? ctas : external;
    if (!candidates.length || new Set(candidates.map(({ url }) => url.href)).size !== 1) return {};
    const { anchor, url, labels } = candidates[0];
    const title = anchor.querySelector('h1,h2,h3,h4,[role="heading"],[data-headline]');
    const cta = labels.find((line) => callToAction.test(line)) || anchor.getAttribute('aria-label');
    const hostname = url.hostname.replace(/^www\./, '');
    const caption = previewCaption(anchor, hostname, labels);
    return { destination: url.href, headline: title && visible(title) ? title.innerText.trim().slice(0, 300) : caption || null,
      cta: callToAction.test(cta || '') ? cta : null };
  }

  function dateFrom(text) {
    const value = text?.match(/^Started running on\s+([A-Za-z]+\s+\d{1,2},\s*\d{4}|\d{4}-\d{2}-\d{2})$/i)?.[1];
    const time = value ? Date.parse(value + (value.includes(',') ? ' UTC' : '')) : NaN;
    return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : null;
  }

  function readCard(node, id, sourcePageId, aroundMarker) {
    const text = lines(node.innerText);
    const sponsoredAt = text.findIndex((line) => sponsor.test(line));
    const displayedName = sponsoredAt > 0 ? text[sponsoredAt - 1].slice(0, 300) : '';
    const anchors = [...node.querySelectorAll('a[href]')].filter(visible);
    const profiles = anchors.filter((anchor) => globalThis.AdsLibrary.isBrandLink(anchor.href, location.href) &&
      globalThis.AdsLibrary.cleanBrandName(anchor.innerText));
    const brand = profiles.find((anchor) => anchor.innerText.trim() === displayedName) ||
      (profiles.length === 1 ? profiles[0] : null);
    const pageIds = new Set(anchors.flatMap((anchor) => {
      const id = globalThis.AdsLibrary.explicitPageId(anchor.href);
      return id ? [id] : [];
    }));
    const pageId = (brand && globalThis.AdsLibrary.pageIdFromUrl(brand.href)) ||
      (pageIds.size === 1 ? [...pageIds][0] : null) || sourcePageId;
    const creative = linkCreative(anchors);
    const explicitHeadline = [...node.querySelectorAll('[data-headline]')].find(visible);
    const status = text.find((line) => /^(?:Active|Inactive|Not active)$/i.test(line)) ||
      aroundMarker.match(/(?:^|\n)(Active|Inactive|Not active)\s*\n\s*Library ID/i)?.[1];
    const repetition = text.find((line) => /^\d+ ads use this creative and text$/i.test(line));
    const firstCopy = sponsoredAt >= 0 ? text[sponsoredAt + 1] : null;
    const mediaNodes = [...node.querySelectorAll('video, img')].filter((media) => visible(media) &&
      (media.tagName === 'VIDEO' || (media.clientWidth >= 110 && media.clientHeight >= 80)));
    const carousel = node.matches(carouselLabel) || [...node.querySelectorAll(carouselLabel)].some(visible) ||
      mediaNodes.some((media, index) => {
        for (let rail = media.parentElement; rail && rail !== node; rail = rail.parentElement) {
          if (rail.clientWidth > 0 && rail.scrollWidth > rail.clientWidth + 8 &&
              /^(?:auto|scroll)$/.test(getComputedStyle(rail).overflowX) &&
              mediaNodes.slice(index + 1).some((next) => rail.contains(next) && next.src !== media.src)) return true;
        }
        return false;
      });
    const isPreviewUrl = (url) => typeof url === 'string' && url.length <= 2048 && /^https:\/\//i.test(url);
    const assets = mediaNodes.slice(0, 8).flatMap((media) => {
      const type = media.tagName === 'VIDEO' ? 'Video' : 'Image';
      const url = media.currentSrc || media.src;
      const poster = isPreviewUrl(media.poster) ? media.poster : null;
      if (isPreviewUrl(url)) return [{ type, url, poster }];
      return poster ? [{ type: 'Image', url: poster }] : [];
    });
    const types = new Set(mediaNodes.map((media) => media.tagName === 'VIDEO' ? 'Video' : 'Image'));
    return { id, pageId, advertiser: globalThis.AdsLibrary.cleanBrandName(brand?.innerText || displayedName),
      ...creative, headline: explicitHeadline?.innerText.trim().slice(0, 300) || creative.headline,
      active: status ? /^active$/i.test(status) : null,
      start: dateFrom(text.find((line) => /^Started running on/i.test(line))),
      repetition: repetition ? Number.parseInt(repetition, 10) : null,
      primaryText: firstCopy && !callToAction.test(firstCopy) && !/^[\w.-]+\.[a-z]{2,}$/i.test(firstCopy) &&
        firstCopy !== creative.headline ? firstCopy.slice(0, 8000) : null,
      mediaType: carousel ? 'Carousel' : types.size > 1 ? 'Mixed' : [...types][0], assets };
  }

  function snapshot(limit, known) {
    const root = document.querySelector('main, [role="main"]') || document.body;
    const records = new Map();
    const sourceId = new URL(location.href).searchParams.get('view_all_page_id');
    const sourcePageId = /^\d{5,30}$/.test(sourceId || '') ? sourceId : null;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let lastCard;
    let lastMarker;
    let reportedCount = null;
    let reportedCountApproximate = false;
    for (let text = walk.nextNode(); text && records.size < limit; text = walk.nextNode()) {
      if (reportedCount === null && !lastCard && !lastMarker && /results/i.test(text.nodeValue || '') &&
          text.parentElement && visible(text.parentElement)) {
        const total = (text.nodeValue || '').trim().match(/^([~≈]|about\s+)?\s*(\d[\d,\s]*)\s+results?$/i);
        const count = total && Number(total[2].replace(/[,\s]/g, ''));
        if (Number.isSafeInteger(count)) {
          reportedCount = count;
          reportedCountApproximate = Boolean(total[1]);
        }
      }
      if (!/Library ID\s*:/i.test(text.nodeValue || '')) continue;
      const parent = text.parentElement;
      if (!parent || !visible(parent)) continue;
      const inline = parent.textContent || '';
      const aroundMarker = inline.length <= 1000 ? inline : text.nodeValue;
      for (const match of aroundMarker.matchAll(markerPattern)) {
        const id = match[1];
        if (records.has(id)) continue;
        if (known.has(id)) {
          lastMarker = { parent, id };
          continue;
        }
        const card = cardFor(parent, id, root);
        if (card) {
          lastCard = card;
          records.set(id, readCard(card, id, sourcePageId, aroundMarker));
        }
        if (records.size >= limit) break;
      }
    }
    if (!lastCard && lastMarker) lastCard = cardFor(lastMarker.parent, lastMarker.id, root) || lastMarker.parent;
    return { response: { records: [...records.values()], reportedCount, reportedCountApproximate }, root, lastCard };
  }

  function nextBatch(limit, known, expected) {
    const current = snapshot(limit, known);
    if (current.response.records.length) return current.response;
    if (!current.lastCard) return current.response;
    return new Promise((resolve) => {
      let settled;
      const observer = new MutationObserver(() => {
        clearTimeout(settled);
        settled = setTimeout(() => {
          if (!sameLocation(expected)) finish({ error: 'The source search changed during analysis.' });
          else {
            const next = snapshot(limit, known).response;
            if (next.records.length) finish(next);
          }
        }, 160);
      });
      const deadline = setTimeout(() => finish(sameLocation(expected) ? snapshot(limit, known).response :
        { error: 'The source search changed during analysis.' }), 2500);
      function finish(result) {
        observer.disconnect();
        clearTimeout(deadline);
        clearTimeout(settled);
        resolve(result);
      }
      observer.observe(current.root, { childList: true, subtree: true, characterData: true });
      current.lastCard.scrollIntoView({ behavior: 'instant', block: 'end', inline: 'nearest' });
      for (let panel = current.lastCard.parentElement; panel; panel = panel.parentElement) {
        if (panel.clientHeight && panel.scrollHeight > panel.clientHeight + 8 &&
            /^(auto|scroll)$/.test(getComputedStyle(panel).overflowY)) {
          panel.scrollBy({ top: panel.clientHeight, behavior: 'instant' });
          return;
        }
      }
      window.scrollBy({ top: window.innerHeight, behavior: 'instant' });
    });
  }

  function sameLocation(expected) {
    try {
      const url = new URL(expected);
      return url.origin === location.origin && url.pathname === location.pathname && url.search === location.search;
    } catch { return false; }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (!['research:snapshot', 'research:more'].includes(message?.action) || sender.id !== chrome.runtime.id ||
        sender.url?.split(/[?#]/, 1)[0] !== chrome.runtime.getURL('ui/analytics.html')) return false;
    if (![100, 500, 1000].includes(message.limit) || !sameLocation(message.url)) {
      respond({ error: 'The Ad Library search changed. Select the current search and retry.' });
      return false;
    }
    const seen = message.seen || [];
    if (!Array.isArray(seen) || seen.length > 1000 || seen.some((id) => typeof id !== 'string' || !/^\d{3,30}$/.test(id))) return false;
    const known = new Set(seen);
    chrome.storage.sync.get({ adLibraryIntelligence: true }).then(async ({ adLibraryIntelligence }) => {
      if (!adLibraryIntelligence || !sameLocation(message.url)) {
        respond({ error: 'The selected Ad Library search is unavailable.' });
        return;
      }
      respond(message.action === 'research:more' ? await nextBatch(message.limit, known, message.url) :
        snapshot(message.limit, known).response);
    }).catch(() => respond({ error: 'Could not read the rendered Ad Library cards.' }));
    return true;
  });
})();
