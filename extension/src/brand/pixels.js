// Serialized by chrome.scripting and run in the isolated world of the authorized
// document. All inputs stay in that document. Only bounded, typed evidence leaves it.
export function inspectPixels(expectedOrigin, resourcesOnly = false) {
  if (location.origin !== expectedOrigin) return { unavailable: true };
  const pixels = Object.fromEntries(['meta', 'tiktok', 'linkedin', 'google', 'snapchat', 'ga4', 'gtm']
    .map((platform) => [platform, { ids: new Set(), evidence: new Set(), events: new Set() }]));
  const formats = {
    meta: /^\d{5,30}$/, linkedin: /^\d{3,20}$/, tiktok: /^[A-Z0-9]{12,32}$/i,
    google: /^AW-\d{5,20}$/i, ga4: /^G-[A-Z0-9]{4,20}$/i, gtm: /^GTM-[A-Z0-9]{4,16}$/i,
    snapchat: /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,
  };
  // Fixed vocabulary prevents arbitrary event names (which can contain personal data) from leaving the page.
  const eventNames = new Set(['pageview', 'page_view', 'viewcontent', 'view_content', 'view_item', 'purchase', 'addtocart', 'add_cart',
    'add_to_cart', 'initiatecheckout', 'begin_checkout', 'start_checkout', 'addpaymentinfo', 'add_payment_info', 'completepayment',
    'completeregistration', 'sign_up', 'signup', 'lead', 'generate_lead', 'submitform', 'search', 'conversion', 'contact', 'subscribe']);
  function add(platform, evidence, id, event) {
    const record = pixels[platform];
    record.evidence.add(evidence);
    if (record.ids.size < 16 && typeof id === 'string' && formats[platform].test(id)) {
      record.ids.add(platform === 'snapchat' ? id.toLowerCase() : id.toUpperCase());
    }
    if (evidence === 'request' && record.events.size < 12 && typeof event === 'string' && eventNames.has(event.toLowerCase())) {
      record.events.add(event.toLowerCase());
    }
  }
  function googleId(id, evidence) {
    if (typeof id !== 'string') return;
    const prefix = id.split('-')[0].toUpperCase();
    const platform = prefix === 'AW' ? 'google' : prefix === 'G' ? 'ga4' : prefix === 'GTM' ? 'gtm' : '';
    if (platform && formats[platform].test(id)) add(platform, evidence, id);
  }
  function resource(value, base, source) {
    if (typeof value !== 'string' || !value || value.length > 8192) return;
    let url;
    try { url = new URL(value, base); } catch { return; }
    if (!['https:', 'http:'].includes(url.protocol) || url.port || url.username || url.password) return;
    const host = url.hostname;
    const path = url.pathname;
    const param = (key) => url.searchParams.get(key);
    const request = source === 'timing' ? 'request' : 'reference';
    const report = (platform, evidence, id, event) => add(platform, source === 'deferred' ? 'deferred' : evidence, id, event);
    if (host === 'connect.facebook.net') {
      if (/^\/[a-z]{2}_[a-z]{2}\/fbevents\.js$/i.test(path) || path === '/fbevents.js') report('meta', 'loader');
      const config = /^\/signals\/config\/(\d{5,30})\/?$/.exec(path);
      if (config) report('meta', 'configuration', config[1]);
    } else if ((host === 'www.facebook.com' || host === 'facebook.com') && /^\/tr\/?$/.test(path)) {
      report('meta', request, param('id'), param('ev'));
    } else if (host === 'analytics.tiktok.com') {
      if (/^\/i18n\/pixel\/(?:events|events\.min|sdk)\.js$/.test(path)) {
        const id = param('sdkid');
        report('tiktok', id && formats.tiktok.test(id) ? 'configuration' : 'loader', id);
      } else if (/^\/(?:api\/v\d+\/pixel|i18n\/pixel)(?:\/track)?\/?$/.test(path)) {
        report('tiktok', request, param('pixel_code') || param('sdkid'), param('event'));
      }
    } else if (host === 'snap.licdn.com' && path === '/li.lms-analytics/insight.min.js') {
      report('linkedin', 'loader');
    } else if (['px.ads.linkedin.com', 'dc.ads.linkedin.com'].includes(host) && /^\/collect\/?$/.test(path)) {
      report('linkedin', request, param('pid'));
    } else if (host === 'www.googletagmanager.com' && ['/gtag/js', '/gtm.js', '/ns.html'].includes(path)) {
      googleId(param('id'), source === 'deferred' ? 'deferred' : 'configuration');
    } else if (/^(?:(?:www|region\d+)\.)?google-analytics\.com$/.test(host) && /^\/(?:g\/)?collect\/?$/.test(path)) {
      googleId(param('tid'), source === 'deferred' ? 'deferred' : request);
    } else if (['www.googleadservices.com', 'googleadservices.com', 'googleads.g.doubleclick.net', 'www.google.com', 'td.doubleclick.net'].includes(host)) {
      const id = /^\/(?:pagead\/(?:conversion|viewthroughconversion|1p-conversion|1p-user-list)|td\/rul)\/(\d{5,20})\/?$/.exec(path)?.[1];
      if (id) report('google', request, 'AW-' + id);
    } else if (host === 'sc-static.net' && /^\/scevent(?:\.min)?\.js$/.test(path)) {
      report('snapchat', 'loader');
    } else if (['tr.snapchat.com', 'tr.snap.com'].includes(host) && /^\/(?:p|v[23])\/?$/.test(path)) {
      report('snapchat', request, param('pixel_id') || param('id'), param('ev') || param('event'));
    }
  }
  // Match known literal initialization calls, skipping comments and quoted examples.
  function inline(text, deferred) {
    const evidence = deferred ? 'deferred' : 'initialization';
    const calls = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|(?<![\w$.])(?:(?:window|self|globalThis)\s*\.\s*)?(?:(fbq|snaptr|gtag|ttq\s*\.\s*load)\s*\(\s*(['"])([\w-]+)\2(?:\s*,\s*(['"])([\w-]+)\4)?|(_linkedin_partner_id)\s*=\s*(['"])(\d{3,20})\7|(_linkedin_data_partner_ids)\s*\.\s*push\s*\(\s*(['"])(\d{3,20})\10)|"(?:\\[\s\S]|[^"\\])*?(?:"|$)|'(?:\\[\s\S]|[^'\\])*?(?:'|$)|`(?:\\[\s\S]|[^`\\])*?(?:`|$)/g;
    for (const match of text.matchAll(calls)) {
      const [, fn, , command, , id, , , partner, , , extraPartner] = match;
      if (partner || extraPartner) add('linkedin', evidence, partner || extraPartner);
      if (fn === 'gtag' && command === 'config') googleId(id, evidence);
      if (fn === 'gtag' && command === 'event' && id === 'conversion') {
        const start = match.index + match[0].length;
        const conversion = /^\s*,\s*\{\s*(?:"send_to"|'send_to'|send_to)\s*:\s*(['"])(AW-\d{5,20})(?:\/[\w-]{1,80})?\1/i
          .exec(text.slice(start, start + 160));
        if (conversion) googleId(conversion[2], evidence);
      }
      if (fn?.startsWith('ttq')) add('tiktok', formats.tiktok.test(command) ? evidence : 'initializer', command);
      if (command === 'init' && fn === 'fbq') add('meta', id && formats.meta.test(id) ? evidence : 'initializer', id);
      if (command === 'init' && fn === 'snaptr') add('snapchat', id && formats.snapchat.test(id) ? evidence : 'initializer', id);
    }
    if (deferred) return;
    // Standard GTM bootstrap installs a specific container through the official loader.
    if (/https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=/.test(text)) {
      for (const match of text.matchAll(/\}\)\(window,\s*document,\s*['"]script['"],\s*['"][\w$]+['"],\s*['"](GTM-[A-Z0-9]{4,16})['"]\s*\)/gi)) {
        add('gtm', 'configuration', match[1]);
      }
    }
  }

  const scopes = [document];
  let inaccessibleFrames = false;
  let incomplete = false;
  let timingBudget = 480;
  let scriptBudget = 100;
  let textBudget = 196608;
  let frameBudget = 20;
  for (const doc of scopes) {
    const base = doc.baseURI;
    const timings = doc.defaultView?.performance.getEntriesByType('resource') || [];
    const limit = Math.min(240, timingBudget);
    if (timings.length > limit) incomplete = true;
    for (let i = timings.length - 1; i >= Math.max(0, timings.length - limit); i -= 1) {
      resource(timings[i].name, base, 'timing');
      timingBudget -= 1;
    }
    if (!resourcesOnly) {
      const scripts = doc.scripts;
      const count = Math.min(scripts.length, scriptBudget);
      if (count < scripts.length) incomplete = true;
      for (let i = scripts.length - 1; i >= scripts.length - count; i -= 1) {
        const script = scripts[i];
        const type = (script.getAttribute('type') || '').trim().toLowerCase();
        const deferred = type === 'text/plain' && script.matches('[data-cookieconsent], [data-cookiecategory], [data-consent]');
        if (!deferred && !['', 'module', 'text/javascript', 'application/javascript'].includes(type)) continue;
        const source = script.getAttribute('src');
        if (source) resource(source, base, deferred ? 'deferred' : 'markup');
        else if (script.firstChild?.nodeType === 3) {
          const length = Math.min(16384, textBudget, script.firstChild.length);
          if (length < script.firstChild.length) incomplete = true;
          if (length) inline(script.firstChild.substringData(0, length), deferred);
          textBudget -= length;
        }
      }
      scriptBudget -= count;
      const images = doc.querySelectorAll('img[src*="/tr"],img[src*="/collect"],img[src*="/pagead/"],img[src*="/pixel"],img[src*="tr.snap"]');
      for (let i = 0; i < Math.min(images.length, 24); i += 1) resource(images[i].getAttribute('src'), base, 'markup');
      const noscripts = doc.getElementsByTagName('noscript');
      for (let i = 0; i < Math.min(noscripts.length, 12); i += 1) {
        const tag = noscripts[i];
        const text = tag.firstChild?.nodeType === 3 ? tag.firstChild.substringData(0, 4096) : '';
        for (const [, , url] of text.matchAll(/<(?:img|iframe)\b[^<>]*?\bsrc\s*=\s*(['"])([^<>]+?)\1/gi)) {
          resource(url.replace(/&(?:amp|#38|#x26);/gi, '&'), base, 'markup');
        }
        for (const image of Array.from(tag.querySelectorAll('img[src], iframe[src]')).slice(0, 4)) {
          resource(image.getAttribute('src'), base, 'markup');
        }
      }
    }
    const frames = doc.querySelectorAll('iframe, frame');
    const count = Math.min(frames.length, frameBudget);
    if (count < frames.length) incomplete = true;
    for (let i = 0; i < count; i += 1) {
      const nested = frames[i].contentDocument;
      if (!nested) inaccessibleFrames = true;
      else if (!scopes.includes(nested)) {
        if (scopes.length < 5) scopes.push(nested);
        else incomplete = true;
      }
    }
    frameBudget -= count;
  }
  return { platforms: Object.fromEntries(Object.entries(pixels).map(([key, { evidence, ids, events }]) => [key,
    { evidence: [...evidence], ids: [...ids], events: [...events] }])), inaccessibleFrames, incomplete };
}
