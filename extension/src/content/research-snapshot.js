// Reads rendered Ad Library cards and lets the page load its next batch.
(() => {
  if (!/^\/ads\/library\/?$/.test(location.pathname)) return;
  // textContent concatenates adjacent elements without adding a word boundary.
  const markerPattern = /Library\s*ID\s*:\s*(\d{3,30})(?!\d)/gi;
  const markerPrefix = /\bLibrary\s*ID\s*:/i;
  const splitPrefix = /\bLibrary(?:\s*ID\s*:?)?\s*$/i;
  const inlineMarker = /^\s*Library\s*ID\s*:\s*\d{3,30}\s*$/i;
  const hidden = '[hidden], [aria-hidden="true"], script, style, template, [data-adlib-inline]';
  const semanticCard = 'article, [role="article"], [data-ad-card]';
  const carouselLabel = '[aria-roledescription="carousel" i], [aria-label*="carousel" i]';
  const sponsor = /^Sponsored(?:\s*[·•].*)?$/i;
  const callToAction = /^(?:learn more|shop now|buy now|order now|sign up|get offer|contact us|download|apply now|book now|send message|watch more|see more|see ad details)$/i;
  const lines = (text) => (text || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const visible = (element) => element.getClientRects().length > 0 && !element.closest(hidden);

  function libraryMarker(text, value, root) {
    const parent = text.parentElement;
    if (!parent || !visible(parent)) return null;
    if (markerPrefix.test(value)) {
      const inline = parent.textContent || '';
      const surrounding = inline.length <= 1000 ? inline : value;
      const rendered = surrounding !== value && parent.querySelector(hidden) ? value : surrounding;
      if (rendered.search(markerPattern) !== -1) return { parent, surrounding: rendered };
    }
    if (!splitPrefix.test(value)) return null;
    // A split label is eligible only inside a short, visible marker wrapper.
    // Keep the fallback away from whole cards, multi-card ancestors and hidden IDs.
    for (let node = parent, depth = 0; node && node !== root && depth < 3; node = node.parentElement, depth++) {
      const inline = node.textContent || '';
      if (inline.length > 120 || node.matches(semanticCard) || !visible(node)) break;
      if (inlineMarker.test(inline) && !node.querySelector(hidden)) return { parent: node, surrounding: inline };
    }
    return null;
  }

  function cardFor(marker, id, root, rejectedAncestors, profile) {
    let candidate = null;
    for (let node = marker, depth = 0; node && node !== root && depth < 14; node = node.parentElement, depth += 1) {
      if (!visible(node) || node.matches('header, nav, [role="navigation"]')) break;
      if (rejectedAncestors.has(node)) {
        if (profile) profile.boundaryCacheHits += 1;
        break;
      }
      const text = node.textContent || '';
      if (profile) profile.boundaryTextReads += 1;
      if (text.length > 80000) {
        rejectedAncestors.add(node);
        break;
      }
      let ids = new Set([...text.matchAll(markerPattern)].map((match) => match[1]));
      const flattened = ids.size === 1 && ids.values().next().value;
      if (flattened && flattened !== id && flattened.startsWith(id)) {
        // A numeric date in the next element can look like part of the ID
        // in textContent. Re-read the bounded DOM markers before accepting
        // this ancestor, so a neighboring ad cannot supply its metadata.
        ids = new Set();
        scan(node, (leaf) => {
          const label = libraryMarker(leaf, leaf.nodeValue || '', node);
          if (label) for (const match of label.surrounding.matchAll(markerPattern)) ids.add(match[1]);
        });
      }
      if (ids.size > 1) {
        rejectedAncestors.add(node);
        break;
      }
      if (ids.size === 1 && !ids.has(id)) break;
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

  function destinationIdentity(url) {
    const query = url.search.slice(1).split('&');
    // Keep the spelling and order of every parameter other than Meta's click ID.
    const retained = query.filter((part) => {
      const key = new URLSearchParams(`?${part}`).keys().next().value;
      return key?.toLowerCase() !== 'fbclid';
    });
    if (retained.length === query.length) return url.href;
    const identity = new URL(url.href);
    identity.search = retained.join('&');
    return identity.href;
  }

  function creativeLabels({ anchor, url, labels }) {
    const title = anchor.querySelector('h1,h2,h3,h4,[role="heading"],[data-headline]');
    const cta = labels.find((line) => callToAction.test(line)) || anchor.getAttribute('aria-label');
    const hostname = url.hostname.replace(/^www\./, '');
    const headline = title && visible(title) ? title.innerText.trim().slice(0, 300) : previewCaption(anchor, hostname, labels);
    return { headline, cta: callToAction.test(cta || '') ? cta : null };
  }

  function linkCreative(anchors) {
    const external = anchors.flatMap((anchor) => {
      const url = destinationOf(anchor);
      return url ? [{ anchor, url, labels: lines(anchor.innerText) }] : [];
    });
    const ctas = external.filter(({ anchor, labels }) => labels.some((text) => callToAction.test(text)) ||
      callToAction.test(anchor.getAttribute('aria-label') || ''));
    const candidates = ctas.length ? ctas : external;
    const first = candidates[0];
    if (!first) return {};
    if (candidates.every(({ url }) => url.href === first.url.href)) {
      return { destination: first.url.href, ...creativeLabels(first) };
    }
    const destination = destinationIdentity(first.url);
    if (!candidates.every(({ url }) => destinationIdentity(url) === destination)) return {};
    const metadata = candidates.map(creativeLabels);
    const { headline, cta } = metadata[0];
    return { destination, headline: metadata.every((item) => item.headline === headline) ? headline : null,
      cta: metadata.every((item) => item.cta?.toLowerCase() === cta?.toLowerCase()) ? cta : null };
  }

  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const monthName = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const dayFirst = '\\d{1,2}\\s*' + monthName + '\\s*\\d{4}';
  const monthFirst = monthName + '\\s*\\d{1,2}(?:\\s*,\\s*|\\s+)\\d{4}';
  const dateToken = '(?:' + dayFirst + '|' + monthFirst + '|\\d{4}-\\d{2}-\\d{2})';
  const started = new RegExp('^Started\\s+running\\s+on\\s*(' + dateToken + ')(?!\\d)', 'im');
  const range = new RegExp('^(' + dateToken + ')\\s*[–—-]\\s*(' + dateToken + ')(?!\\d)', 'im');
  const platformLabel = /^(Facebook|Instagram|Messenger|Audience Network|Threads|WhatsApp)$/i;
  const platformList = /(?:^|\n)Platforms(?:[ \t]*:[ \t]*|[ \t]+|\n)([^\n]+)/i;
  function calendar(value) {
    if (!value) return null;
    let iso = value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const bits = value.match(/[a-z]+|\d+/gi);
      if (bits?.length !== 3) return null;
      const [day, month, year] = /^[a-z]/i.test(bits[0]) ? [bits[1], bits[0], bits[2]] : bits;
      const number = months.indexOf(month.slice(0, 3).toLowerCase()) + 1;
      if (!number) return null;
      iso = year + '-' + String(number).padStart(2, '0') + '-' + day.padStart(2, '0');
    }
    const time = Date.parse(iso);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === iso ? iso : null;
  }

  function metadata(node, header, profile) {
    // Keep the date search in the visible card header. Meta uses both English
    // date orders and may split the label and date across nested elements.
    const dateHeader = header.replace(/[\u200b\u200e\u200f\ufeff]/g, '').replace(/^[^\S\n]+/gm, '');
    const dates = dateHeader.match(range);
    const start = calendar(dateHeader.match(started)?.[1] || dates?.[1]);
    const end = calendar(dates?.[2]);
    const platformNames = new Set();
    const addPlatforms = (value) => {
      for (const label of (value || '').split(/[,·•|]/)) {
        const name = label.trim();
        if (platformLabel.test(name)) platformNames.add(name.toLowerCase());
      }
    };
    addPlatforms(header.match(platformList)?.[1]);
    if (/\bPlatforms\b/i.test(header)) {
      const startedAt = profile ? performance.now() : 0;
      const candidates = node.querySelectorAll('[alt],[aria-label],[title],[aria-labelledby]');
      if (profile) {
        profile.platformQueries += 1;
        profile.platformQueryMs += performance.now() - startedAt;
        profile.platformCandidates += candidates.length;
      }
      for (const item of candidates) {
        const described = item.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id))
          .filter((label) => node.contains(label)).map((label) => label.textContent).join(' ');
        const label = item.getAttribute('aria-label') || item.getAttribute('alt') || item.getAttribute('title') || described || '';
        if (!platformLabel.test(label.trim()) || !visible(item)) continue;
        for (let parent = item.parentElement, depth = 0; parent && parent !== node && depth < 4; parent = parent.parentElement, depth++) {
          const value = (parent.textContent || '').trim();
          if (value.length > 180 || /Library ID\s*:|Sponsored/i.test(value)) break;
          if (/\bPlatforms\b/i.test(value)) {
            addPlatforms(label);
            break;
          }
        }
      }
    }
    const group = header.match(/^\s*(\d{1,3}(?:,\d{3})+|\d+)\s+ads use this creative and text[.!]?\s*$/im);
    return { start, end: start && end && end >= start ? end : null, platforms: [...platformNames],
      repetition: group ? Number(group[1].replaceAll(',', '')) : null };
  }

  function readCard(node, id, sourcePageId, aroundMarker, profile, sample) {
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
    const header = (sponsoredAt >= 0 ? text.slice(0, sponsoredAt) : text.slice(0, 8)).join('\n');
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
    const metadataStarted = profile ? performance.now() : 0;
    const cardMetadata = metadata(node, header, profile);
    if (profile) profile.metadataMs += performance.now() - metadataStarted;
    return { id, pageId, advertiser: globalThis.AdsLibrary.cleanBrandName(brand?.innerText || displayedName),
      ...(sample && brand ? { advertiserUrl: brand.dataset.amhHref || brand.href } : {}),
      ...creative, headline: explicitHeadline?.innerText.trim().slice(0, 300) || creative.headline,
      active: status ? /^active$/i.test(status) : null,
      ...cardMetadata,
      primaryText: firstCopy && !callToAction.test(firstCopy) && !/^[\w.-]+\.[a-z]{2,}$/i.test(firstCopy) &&
        firstCopy !== creative.headline ? firstCopy.slice(0, 8000) : null,
      mediaType: carousel ? 'Carousel' : types.size > 1 ? 'Mixed' : [...types][0], assets };
  }

  const maxWait = 30000;
  const resultCountPattern = /^([~≈]|about\s+)?\s*(\d[\d,\s]*)\s+results?$/i;
  const endPattern = /^(?:No more (?:ads|results)(?: to (?:show|display))?|You(?:’|')ve reached the end of (?:the )?(?:ads|results))\.?$/i;
  const errorPattern = /^(?:Something went wrong|Unable to load (?:ads|results)|Too many requests|You(?:’|')re temporarily blocked)\b/i;
  const signals = '[role="status"], [role="alert"], [role="progressbar"], [aria-busy="true"]';
  const resultsRoot = () => document.querySelector('main, [role="main"]') || document.body;

  function scan(scope, visit) {
    if (!scope) return;
    if (scope.nodeType === Node.TEXT_NODE) return visit(scope);
    const walk = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    for (let text = walk.nextNode(); text; text = walk.nextNode()) visit(text);
  }

  function scrollCandidates(marker, root) {
    const viewport = document.scrollingElement;
    const candidates = [];
    for (let node = marker || root; node && node !== viewport; node = node.parentElement) {
      if (node.clientHeight && node.scrollHeight > node.clientHeight + 8 &&
          /^(auto|scroll)$/.test(getComputedStyle(node).overflowY)) candidates.push(node);
    }
    if (viewport) candidates.push(viewport);
    return candidates;
  }

  const scrollMetrics = (node) => ({ top: node.scrollTop, height: node.scrollHeight, viewport: node.clientHeight });
  const atBottom = ({ top, height, viewport }) => top + viewport >= height - 4;

  function reader(expected, limit, diagnostics, sessionId, sample = false) {
    let root = resultsRoot();
    const sourceId = new URL(expected).searchParams.get('view_all_page_id');
    const sourcePageId = /^\d{5,30}$/.test(sourceId || '') ? sourceId : null;
    const cards = new WeakSet();
    const pending = new Map();
    const seen = new Set();
    const dirty = new Set();
    let reportedCount = null;
    let reportedCountApproximate = false;
    let marker;
    let rewind = false;
    let firstRequest = true;
    let closed = false;
    let request = null;
    let port;
    let lastReply;
    let releaseTimer;
    let heartbeatTimer;
    let detachReason;
    let lastLoading;
    const post = (message) => {
      try { port?.postMessage(message); } catch { /* The next connection can replay the completed reply. */ }
    };
    let workTimer;
    let paint;
    let paintTimer;
    let paintStarted;
    let deadlineTimer;
    let startedAt;
    let workMs = 0;
    let scans = 0;
    let reconciliations = 0;
    let steps = 0;
    let attempts = 0;
    let recoveries = 0;
    let progress = 0;
    let paginationAttempted = false;
    let scroller;
    let phase = 'capture';
    let phaseSince = performance.now();
    let diagnosticEvents = 0;
    let mutationCount = 0;
    const heights = new WeakMap();
    const offsets = new WeakMap();
    const scrollerIds = diagnostics ? new WeakMap() : null;
    let nextScrollerId = 0;
    const signalNodes = new Set();
    let signalRootQueries = 0;
    let candidateQueries = 0;
    let frameWaitMs = 0;
    let candidateMarker;
    let cachedCandidates = [];
    let reconciledMutations = -1;
    const batchSizes = [];
    let lastBatchAt;
    let longestBatchMs = 0;
    let shortBatch = false;
    let reentry;
    let reentryAt = 0;
    let stableSince = 0;
    let capturedCard;
    let verifiedSteps = 0;
    const profile = diagnostics ? { cardReads: 0, seenMarkers: 0, pendingMarkers: 0,
      cardLookups: 0, cardLookupMs: 0, cardReadMs: 0, metadataMs: 0,
      boundaryTextReads: 0, boundaryCacheHits: 0,
      platformQueries: 0, platformQueryMs: 0, platformCandidates: 0,
      rootScanMs: 0, observerMs: 0 } : null;
    const adaptiveReasons = diagnostics ? {} : null;

    function trace(event) {
      if (!diagnostics || closed || diagnosticEvents >= 1800) return;
      diagnosticEvents += 1;
      post({ type: 'diagnostic', elapsedMs: Math.round(performance.now() - startedAt),
        ...(event.kind === 'communication' && { at: Date.now() }), ...event });
    }

    function transition(next, reason) {
      if (phase === next) return;
      const now = performance.now();
      if (diagnostics) trace({ kind: 'state', from: phase, to: next, durationMs: Math.round(now - phaseSince), reason,
        visible: document.visibilityState === 'visible', focused: document.hasFocus(), mutations: mutationCount });
      phase = next;
      phaseSince = now;
    }

    function traceVisibility() {
      trace({ kind: 'visibility', state: document.visibilityState, focused: document.hasFocus() });
    }

    function describe(node) {
      if (!scrollerIds.has(node)) scrollerIds.set(node, ++nextScrollerId);
      return { id: scrollerIds.get(node), kind: node === document.scrollingElement ? 'document' : 'nested' };
    }

    function read(scope, countResults, rejectedAncestors) {
      const before = performance.now();
      const visit = (text) => {
        if (!root?.contains(text)) return;
        const value = text.nodeValue || '';
        if (countResults && reportedCount === null && (!marker || text.parentElement?.closest('h1,h2,[role="heading"]'))) {
          const total = /results?/i.test(value) && value.trim().match(resultCountPattern);
          if (total && visible(text.parentElement)) {
            const count = Number(total[2].replace(/[,\s]/g, ''));
            if (Number.isSafeInteger(count)) {
              reportedCount = count;
              reportedCountApproximate = Boolean(total[1]);
            }
          }
        }
        if (pending.size >= limit || !/\bLibrary/i.test(value)) return;
        const label = libraryMarker(text, value, root);
        if (!label) return;
        const { parent, surrounding: aroundMarker } = label;
        for (const match of aroundMarker.matchAll(markerPattern)) {
          const id = match[1];
          const seenMarker = seen.has(id);
          const pendingMarker = !seenMarker && pending.has(id);
          if (seenMarker || pendingMarker || pending.size >= limit) {
            if (profile && seenMarker) profile.seenMarkers += 1;
            if (profile && pendingMarker) profile.pendingMarkers += 1;
            continue;
          }
          const lookupStarted = profile ? performance.now() : 0;
          const card = cardFor(parent, id, root, rejectedAncestors, profile);
          if (profile) {
            profile.cardLookups += 1;
            profile.cardLookupMs += performance.now() - lookupStarted;
          }
          if (card) {
            marker = parent;
            capturedCard = card;
            cards.add(parent);
            const cardStarted = profile ? performance.now() : 0;
            pending.set(id, readCard(card, id, sourcePageId, aroundMarker, profile, sample));
            if (profile) {
              profile.cardReads += 1;
              profile.cardReadMs += performance.now() - cardStarted;
            }
          }
        }
      };
      scan(scope, visit);
      scans += 1;
      const elapsed = performance.now() - before;
      workMs += elapsed;
      if (profile && scope === root) profile.rootScanMs += elapsed;
    }

    function queue(changes) {
      const queuedAt = profile && changes.length ? performance.now() : 0;
      mutationCount += changes.length;
      for (const change of changes) {
        if (change.type === 'attributes') {
          if (change.target !== root && change.target.matches(signals)) signalNodes.add(change.target);
          else signalNodes.delete(change.target);
          if (change.attributeName !== 'hidden' && change.attributeName !== 'aria-hidden') continue;
          if (dirty.size < 400 && !dirty.has(root)) dirty.add(change.target);
          continue;
        }
        for (const added of change.addedNodes) {
          if (added.nodeType === Node.ELEMENT_NODE) {
            if (added.matches(signals)) signalNodes.add(added);
            for (const signal of added.querySelectorAll(signals)) signalNodes.add(signal);
          }
          if (!dirty.has(root) && (added.nodeType === Node.ELEMENT_NODE || /\S/.test(added.nodeValue || ''))) dirty.add(added);
        }
        if (dirty.has(root)) continue;
        if (change.type === 'characterData') dirty.add(change.target);
        // A recycled card can replace only the numeric node beside its label.
        const parent = change.target.nodeType === Node.TEXT_NODE ? change.target.parentElement : change.target;
        if (parent && parent !== root) {
          const card = parent.closest(semanticCard);
          if (card) dirty.add(card);
          else for (let node = parent, depth = 0; node && node !== root && depth < 3; node = node.parentElement, depth += 1) {
            if (!cards.has(node) && !inlineMarker.test(node.textContent || '') &&
                !markerPrefix.test(node.firstChild?.nodeValue || '')) continue;
            dirty.add(node);
            break;
          }
        }
        if (dirty.size >= 400) {
          dirty.clear();
          dirty.add(root);
        }
      }
      if (profile && changes.length) profile.observerMs += performance.now() - queuedAt;
    }

    const observer = new MutationObserver((changes) => {
      queue(changes);
      if (port && request && paintTimer === undefined) schedule();
    });
    function observe() {
      signalNodes.clear();
      for (const signal of root.querySelectorAll(signals)) signalNodes.add(signal);
      signalRootQueries += 1;
      observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true,
        attributeFilter: ['role', 'aria-busy', 'hidden', 'aria-hidden'] });
    }
    function reconcile() {
      reconciliations += 1;
      read(root, true, new WeakSet());
      reconciledMutations = mutationCount;
    }
    function flush() {
      queue(observer.takeRecords());
      if (!dirty.size) return;
      if (dirty.delete(root)) {
        dirty.clear();
        return reconcile();
      }
      const scopes = [...dirty];
      const selected = new Set(scopes);
      dirty.clear();
      // Share structural rejections only within this synchronous scan of the DOM.
      const rejectedAncestors = new WeakSet();
      for (const scope of scopes) {
        let parent = scope.parentElement;
        while (parent && !selected.has(parent)) parent = parent.parentElement;
        if (!parent) read(scope, reportedCount === null, rejectedAncestors);
      }
    }
    function signalsAt(metrics) {
      const bottom = metrics ? atBottom(metrics) : sample;
      let loading = root.matches('[aria-busy="true"]');
      let end = false;
      for (const node of signalNodes) {
        if (!root.contains(node) || !node.matches(signals)) {
          signalNodes.delete(node);
          continue;
        }
        if (!visible(node) || node.closest(semanticCard)) continue;
        if (node.matches('[role="progressbar"],[aria-busy="true"]')) loading = true;
        if (!node.matches('[role="status"],[role="alert"]')) continue;
        const label = (node.getAttribute('aria-label') || node.textContent || '').trim();
        if (label.length >= 200 || /Library ID\s*:/i.test(label)) continue;
        if (node.matches('[role="alert"]') && errorPattern.test(label)) return { state: 'access' };
        if (bottom && label.length < 100 && endPattern.test(label)) end = true;
        if (/^Loading(?: (?:ads|results))?[.…]*$/i.test(label)) loading = true;
      }
      return { bottom, loading, state: end ? 'end' : undefined };
    }
    function completion(metrics, signal) {
      if (document.hidden || signal?.loading || !metrics || !atBottom(metrics)) return;
      const now = performance.now();
      if (shortBatch && reentryAt && now - reentryAt >= 2500 &&
          now - stableSince >= Math.max(12000, longestBatchMs + 1000)) {
        return 'probable-end';
      }
    }

    function finish(state = 'cards') {
      const requestId = request?.id;
      if (!requestId || closed) return;
      clearTimeout(workTimer);
      clearTimeout(deadlineTimer);
      clearInterval(heartbeatTimer);
      cancelScrollWait();
      workTimer = undefined;
      request = null;
      if (closed) return;
      transition(state === 'cards' ? 'capture' : ['end', 'probable-end', 'access', 'changed'].includes(state) ? 'complete' : 'await',
        state === 'cards' ? 'New Library IDs captured' : state);
      const records = [...pending.values()];
      if (records.length) {
        const now = performance.now();
        if (lastBatchAt !== undefined) longestBatchMs = Math.max(longestBatchMs, now - lastBatchAt);
        lastBatchAt = now;
        stableSince = now;
        shortBatch = batchSizes.length === 3 && records.length * 2 < Math.min(...batchSizes);
        batchSizes.push(records.length);
        if (batchSizes.length > 3) batchSizes.shift();
        reentry = undefined;
        reentryAt = 0;
      }
      for (const record of records) seen.add(record.id);
      pending.clear();
      if (profile && records.length) {
        trace({ kind: 'discovered', ids: records.map(({ id }) => id) });
        trace({ kind: 'reader-performance', request: requestId, ...profile, scans, scanMs: workMs,
          reconciliations, signalRootQueries, candidateQueries, frameWaitMs: Math.round(frameWaitMs), verifiedSteps,
          adaptiveReasons });
      }
      if (state === 'idle' || state === 'loading') lastLoading ||= { nativeLoading: false, awaitMs: 0 };
      lastReply = { requestId, records, state, visible: !document.hidden, reportedCount, reportedCountApproximate, paginationAttempted, progress,
        ...lastLoading, timings: { scanMs: workMs, scans, reconciliations, steps, attempts, recoveries,
          signalRootQueries, candidateQueries, verifiedSteps, frameWaitMs: Math.round(frameWaitMs), mutationCount,
          ...(adaptiveReasons && { adaptiveReasons: { ...adaptiveReasons } }),
          elapsedMs: performance.now() - startedAt } };
      lastLoading = undefined;
      post(lastReply);
      if (records.length) paginationAttempted = false;
    }
    function schedule(delay = 30) {
      if (workTimer === undefined) workTimer = setTimeout(() => guarded(tick), delay);
    }
    function measure(node, loading, metrics = scrollMetrics(node)) {
      const previous = heights.get(node);
      if (previous !== undefined && Math.abs(metrics.height - previous) > 4) {
        reentry = undefined;
        reentryAt = 0;
        stableSince = performance.now();
      }
      if (previous !== undefined && metrics.height > previous + 4) {
        progress += 1;
        request.grew = true;
        if (diagnostics) trace({ kind: 'height', scroller: describe(node), before: previous, after: metrics.height, loading });
      }
      heights.set(node, metrics.height);
      return metrics;
    }

    function recordAdaptiveStep(reason, distance) {
      if (adaptiveReasons) adaptiveReasons[reason] = (adaptiveReasons[reason] ?? 0) + 1;
      return distance;
    }

    function capturedStep(node, viewport, step, recovering, loading) {
      // Only cross a larger interval when it lies inside one already-read, full-width,
      // ordinary-flow result. Grid, nested and recycled layouts keep the overlap.
      if (recovering) return recordAdaptiveStep('recovery', step);
      if (loading) return recordAdaptiveStep('loading', step);
      if (node !== document.scrollingElement) return recordAdaptiveStep('nested-scroller', step);
      if (!capturedCard?.matches(semanticCard)) return recordAdaptiveStep('no-semantic-card', step);
      if (capturedCard.parentElement !== root) return recordAdaptiveStep('card-not-direct-child', step);
      if (root.lastElementChild !== capturedCard) return recordAdaptiveStep('card-not-last-child', step);
      const rect = capturedCard.getBoundingClientRect();
      if (rect.top > 0) return recordAdaptiveStep('card-starts-below-top', step);
      if (rect.left > 1 || rect.right < node.clientWidth - 1) return recordAdaptiveStep('card-not-full-width', step);
      const capturedDistance = rect.bottom - viewport;
      if (capturedDistance <= step) return recordAdaptiveStep('insufficient-captured-distance', step);
      if (!['static', 'relative'].includes(getComputedStyle(capturedCard).position) ||
          !['static', 'relative'].includes(getComputedStyle(root).position)) return recordAdaptiveStep('outside-ordinary-flow', step);
      const distance = Math.min(Math.floor(viewport * 1.4), Math.floor(capturedDistance));
      return recordAdaptiveStep(distance > step ? 'eligible' : 'insufficient-captured-distance', distance);
    }

    function move(node, before, delta, reason, loading, anchor) {
      attempts += 1;
      if (anchor) anchor.scrollIntoView({ block: 'end', inline: 'nearest', behavior: 'instant' });
      else node.scrollBy({ top: delta, behavior: 'instant' });
      const after = measure(node, loading);
      const moved = after.top !== before.top;
      if (diagnostics) trace({ kind: 'scroll', scroller: describe(node), before, after, loading, reason, moved });
      if (!moved) return false;
      scroller = node;
      steps += 1;
      if (after.top > Math.max(before.top, offsets.get(node) ?? before.top)) {
        progress += 1;
        offsets.set(node, after.top);
      }
      if (reason === 'Move above the native loading trigger' && atBottom(before)) reentry = node;
      if (after.top > before.top && atBottom(after)) {
        paginationAttempted = true;
        if (reentry === node && !loading && after.height === before.height) {
          reentryAt = performance.now();
          reentry = undefined;
        }
      }
      waitForScroll();
      return true;
    }

    function cancelScrollWait() {
      cancelAnimationFrame(paint);
      clearTimeout(paintTimer);
      paint = undefined;
      paintTimer = undefined;
    }

    function afterScroll() {
      cancelScrollWait();
      if (diagnostics) frameWaitMs += performance.now() - paintStarted;
      guarded(tick);
    }

    function waitForScroll() {
      if (diagnostics) paintStarted = performance.now();
      // Visible tabs get two frames for native rendering. Background tabs can
      // suspend frames indefinitely, so use a one-shot, paced timer there.
      if (!document.hidden) paint = requestAnimationFrame(() => {
        paint = requestAnimationFrame(afterScroll);
      });
      paintTimer = setTimeout(afterScroll, document.hidden ? 250 : 500);
    }

    function onVisibilityChange() {
      traceVisibility();
      if (request && port) heartbeat();
      if (paintTimer !== undefined) {
        cancelScrollWait();
        waitForScroll();
      } else if (request && port) schedule();
    }

    function tick() {
      clearTimeout(workTimer);
      workTimer = undefined;
      if (!request || closed || !port || paintTimer !== undefined) return;
      if (!sameLocation(expected)) return finish('changed');
      const current = resultsRoot();
      if (current !== root) {
        observer.disconnect();
        dirty.clear();
        root = current;
        marker = undefined;
        capturedCard = undefined;
        scroller = undefined;
        cachedCandidates = [];
        reentry = undefined;
        reentryAt = 0;
        observe();
        reconcile();
      }
      flush();
      if (pending.size) return finish();
      if (sample) {
        const signal = signalsAt(null);
        if (signal.state) return finish(signal.state);
        return;
      }

      const markerNode = marker?.isConnected ? marker : undefined;
      if (markerNode !== candidateMarker || !cachedCandidates.length || request.recover || cachedCandidates.some((node) => !node.isConnected)) {
        candidateMarker = markerNode;
        cachedCandidates = scrollCandidates(markerNode, root);
        candidateQueries += 1;
      }
      const candidates = cachedCandidates;
      if (!candidates.includes(scroller)) scroller = candidates[0];
      if (!scroller) {
        transition('recover', 'No scrollable results container');
        return;
      }
      const metrics = scrollMetrics(scroller);
      const { loading, state } = signalsAt(metrics);
      if (state) return finish(state);
      if (loading) { reentryAt = 0; stableSince = performance.now(); }
      const before = measure(scroller, loading, metrics);
      const likelyEnd = completion(before, { loading });
      if (likelyEnd) return finish(likelyEnd);
      if (rewind) {
        rewind = false;
        if (before.top > 0 && move(scroller, before, -before.top, 'Inspect the first result window', loading)) return;
      }
      if (atBottom(before) && !request.recover) {
        transition('await', loading ? 'At bottom with a native loading indicator' : 'At bottom awaiting newly rendered cards');
        return;
      }

      const recovering = request.recover;
      request.recover = false;
      transition(recovering ? 'recover' : 'advance', recovering ? 'Retry the native pagination trigger' : 'Capture the next overlapping window');
      if (recovering) recoveries += 1;
      const alternatives = candidates.filter((candidate) => candidate !== scroller);
      const targets = recovering && atBottom(before) ? [...alternatives, scroller] : [scroller, ...alternatives];
      for (const node of targets) {
        const metrics = node === scroller ? before : measure(node, loading);
        const step = Math.max(1, Math.floor(metrics.viewport * 0.7));
        if (!atBottom(metrics)) {
          const advance = capturedStep(node, metrics.viewport, step, recovering, loading);
          if (move(node, metrics, advance, advance > step ? 'Advance within a captured card' : 'Advance', loading)) {
            if (advance > step) verifiedSteps += 1;
            return;
          }
          transition('recover', 'Scroll did not move the selected container. Checking alternatives.');
        }
        if (!recovering || metrics.top <= 0 || request.grew) continue;
        // An adjacent last card can expose the native trigger without skipping an unread window.
        const card = markerNode?.closest(semanticCard) || markerNode;
        const boundary = node === document.scrollingElement ? window.innerHeight : node.getBoundingClientRect().bottom;
        const gap = card ? card.getBoundingClientRect().bottom - boundary : 0;
        if (node === scroller && gap > 0 && gap <= step &&
            move(node, metrics, gap, 'Bring the last captured card into view', loading, card)) return;
        if (move(node, metrics, -step, 'Move above the native loading trigger', loading)) return;
      }
      cachedCandidates = [];
      transition('await', 'No scroll movement after checking the results containers');
    }
    function guarded(operation) {
      try {
        operation();
      } catch (error) {
        trace({ kind: 'communication', event: 'reader-exception', sessionId,
          exception: error instanceof TypeError ? 'TypeError' : error instanceof DOMException ? 'DOMException' : 'Error',
          message: 'The source reader could not process the current DOM window.' });
        finish('reader-error');
      }
    }

    function close() {
      if (closed) return;
      trace({ kind: 'communication', event: 'reader-terminated', sessionId });
      closed = true;
      observer.disconnect();
      if (profile) {
        window.removeEventListener('focus', traceVisibility);
        window.removeEventListener('blur', traceVisibility);
      }
      cancelScrollWait();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearTimeout(workTimer);
      clearTimeout(deadlineTimer);
      clearTimeout(releaseTimer);
      clearInterval(heartbeatTimer);
      const channel = port;
      port = undefined;
      pending.clear();
      seen.clear();
      dirty.clear();
      request = null;
      lastReply = undefined;
      marker = undefined;
      capturedCard = undefined;
      signalNodes.clear();
      cachedCandidates = [];
      scroller = undefined;
      channel?.disconnect();
    }

    function heartbeat() {
      if (request && port) post({ state: 'heartbeat', requestId: request.id, visible: !document.hidden });
    }

    function next(message) {
      if (closed || !Number.isSafeInteger(message.requestId) || message.requestId < 1) return;
      if (lastReply?.requestId === message.requestId) {
        trace({ kind: 'communication', event: 'batch-replayed', sessionId, request: message.requestId });
        return post(lastReply);
      }
      if (request?.id === message.requestId) {
        heartbeat();
        return tick();
      }
      if (request || message.requestId !== (lastReply?.requestId || 0) + 1) return;
      lastReply = undefined; // The next request acknowledges the previous reply.
      const waitMs = Number.isSafeInteger(message.waitMs) ? Math.max(250, Math.min(maxWait, message.waitMs)) : 2500;
      request = { id: message.requestId, recover: message.retry === true, fallback: message.retry === true, grew: false };
      if (sample && signalsAt(null).state === 'access') return finish('access');
      heartbeatTimer = setInterval(heartbeat, 2000);
      deadlineTimer = setTimeout(() => guarded(() => {
        if (!sameLocation(expected)) return finish('changed');
        flush();
        if (!pending.size && request.fallback && reconciledMutations !== mutationCount) reconcile();
        const metrics = scroller?.isConnected ? scrollMetrics(scroller) : null;
        const signal = sample || metrics ? signalsAt(metrics) : null;
        if (signal?.loading) { reentryAt = 0; stableSince = performance.now(); }
        if (metrics) measure(scroller, signal?.loading, metrics);
        const activeLoading = signal?.loading && request.grew;
        lastLoading = { nativeLoading: Boolean(signal?.loading),
          awaitMs: phase === 'await' ? Math.round(performance.now() - phaseSince) : 0 };
        if (signal?.loading) trace({ kind: 'loading', state: activeLoading ? 'active' : 'unconfirmed',
          reason: activeLoading ? 'Results height grew during this wait' : 'Indicator persisted without height growth' });
        finish(pending.size ? 'cards' : signal?.state || completion(metrics, signal) || (activeLoading ? 'loading' : 'idle'));
      }), waitMs);
      if (firstRequest && pending.size) {
        rewind = true;
        firstRequest = false;
        return finish();
      }
      firstRequest = false;
      tick();
    }

    startedAt = performance.now();
    document.addEventListener('visibilitychange', onVisibilityChange);
    observe();
    try {
      reconcile();
    } catch (error) {
      close();
      throw error;
    }
    return {
      close,
      get closed() { return closed; },
      attach(channel) {
        clearTimeout(releaseTimer);
        port = channel;
        channel.onDisconnect.addListener(() => {
          if (port !== channel || closed) return;
          port = undefined;
          detachReason = 'channel-disconnected';
          cancelScrollWait();
          clearTimeout(workTimer);
          workTimer = undefined;
          releaseTimer = setTimeout(close, 45000);
        });
        channel.onMessage.addListener((message) => {
          if (port !== channel) return;
          if (message?.action === 'stop') close();
          if (message?.action === 'next') guarded(() => next(message));
          if (message?.action === 'probe' && message.requestId === request?.id) heartbeat();
        });
        post({ state: 'ready', requestId: 0, visible: !document.hidden });
        if (profile) {
          window.addEventListener('focus', traceVisibility);
          window.addEventListener('blur', traceVisibility);
          traceVisibility();
        }
        trace({ kind: 'communication', event: detachReason ? 'reader-reattached' : 'reader-initialized',
          sessionId, cause: detachReason });
      },
    };
  }

  function sameLocation(expected) {
    try {
      const url = new URL(expected);
      return url.origin === location.origin && url.pathname === location.pathname && url.search === location.search;
    } catch { return false; }
  }

  let activeReader;
  let activeSession;
  chrome.runtime.onConnect.addListener((port) => {
    const source = port.sender?.url?.split(/[?#]/, 1)[0];
    const sample = source === chrome.runtime.getURL('ui/popup.html') && location.hash.startsWith('#find-brand-ads-');
    if (port.name !== 'research:cards' || port.sender?.id !== chrome.runtime.id ||
        (!sample && source !== chrome.runtime.getURL('ui/analytics.html'))) return;
    let disconnected = false;
    port.onDisconnect.addListener(() => { disconnected = true; });
    function initialize(message) {
      port.onMessage.removeListener(initialize);
      chrome.storage.sync.get({ adLibraryIntelligence: true }).then(({ adLibraryIntelligence }) => {
        if (disconnected) return;
        if (!adLibraryIntelligence || !(sample ? message?.limit === 12 : [100, 500, 1000].includes(message?.limit)) || !sameLocation(message.url)) {
          port.postMessage({ state: 'changed', records: [] });
          return;
        }
        if (typeof message.sessionId !== 'string' || !/^[a-f0-9-]{36}$/i.test(message.sessionId)) return port.disconnect();
        if (activeSession !== message.sessionId || !activeReader || activeReader.closed) {
          if (message.resume) {
            port.postMessage({ state: 'session-lost' });
            return;
          }
          activeReader?.close();
          activeReader = reader(message.url, message.limit, message.diagnostics === true, message.sessionId, sample);
          activeSession = message.sessionId;
        }
        activeReader.attach(port);
      }).catch((error) => {
        if (disconnected) return;
        if (message?.diagnostics === true) port.postMessage({ type: 'diagnostic', kind: 'communication',
          event: 'reader-initialization-error', exception: error instanceof TypeError ? 'TypeError' : 'Error',
          message: 'The source reader could not initialize.' });
        port.postMessage({ state: 'reader-error', requestId: 0 });
      });
    }
    port.onMessage.addListener(initialize);
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.action !== 'sampleAdvertisers' || sender.id !== chrome.runtime.id ||
        sender.url?.split(/[?#]/, 1)[0] !== chrome.runtime.getURL('ui/popup.html') ||
        !location.hash.startsWith('#find-brand-ads-') || !sameLocation(message.url)) return;
    const records = [];
    let remaining = 8_000_000;
    for (const script of [...document.querySelectorAll('script[type="application/json"]')].slice(0, 30)) {
      if (records.length >= 80) break;
      const source = script.textContent;
      if (!source || source.length > remaining || !source.includes('"page_id"')) continue;
      remaining -= source.length;
      records.push(...globalThis.AdsLibrary.advertiserRecords(source, true).slice(0, 80 - records.length));
    }
    respond([...records, ...(globalThis.AdsLibrary.sampleAdvertisers?.() || [])].slice(0, 120));
  });
})();
