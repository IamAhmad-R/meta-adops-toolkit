// Serialized by chrome.scripting and run in the isolated world of the authorized
// document. All inputs stay in that document. Only bounded, typed evidence leaves it.
export function inspectPixels(expectedOrigin, previousScripts = false) {
  if (location.origin !== expectedOrigin) return { unavailable: true };
  const scriptCount = document.scripts.length;
  const resourcesOnly = previousScripts === true || previousScripts === scriptCount;
  const pixels = Object.fromEntries(['meta', 'tiktok', 'linkedin', 'google', 'snapchat', 'x', 'ga4', 'gtm', 'googleTag', 'merchantCenter']
    .map((platform) => [platform, { ids: new Set(), evidence: new Set(), events: new Set() }]));
  const formats = {
    meta: /^\d{5,30}$/, linkedin: /^\d{3,20}$/, tiktok: /^[A-Z0-9]{12,32}$/i,
    google: /^AW-\d{5,20}$/i, ga4: /^G-[A-Z0-9]{4,20}$/i, gtm: /^GTM-[A-Z0-9]{4,16}$/i, googleTag: /^GT-[A-Z0-9]{4,20}$/i,
    merchantCenter: /^MC-[A-Z0-9]{4,20}$/i,
    snapchat: /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,
    x: /^[a-z0-9]{5,12}$/i,
  };
  // Fixed vocabulary prevents arbitrary event names (which can contain personal data) from leaving the page.
  const eventNames = new Set(['pageview', 'page_view', 'viewcontent', 'view_content', 'view_item', 'purchase', 'addtocart', 'add_cart',
    'add_to_cart', 'initiatecheckout', 'begin_checkout', 'start_checkout', 'addpaymentinfo', 'add_payment_info', 'completepayment',
    'completeregistration', 'sign_up', 'signup', 'lead', 'generate_lead', 'submitform', 'search', 'conversion', 'contact', 'subscribe']);
  function add(platform, evidence, id, event) {
    const record = pixels[platform];
    record.evidence.add(evidence);
    if (record.ids.size < 16 && typeof id === 'string' && formats[platform].test(id)) {
      record.ids.add(['snapchat', 'x'].includes(platform) ? id.toLowerCase() : id.toUpperCase());
    }
    if (evidence === 'request' && record.events.size < 12 && typeof event === 'string' && eventNames.has(event.toLowerCase())) {
      record.events.add(event.toLowerCase());
    }
  }
  function googleId(id, evidence) {
    if (typeof id !== 'string' || id.length > 24) return false;
    const platform = ['google', 'ga4', 'googleTag'].find((key) => formats[key].test(id));
    if (!platform) return false;
    add(platform, evidence, id);
    return true;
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
    let recognized = false;
    const report = (platform, evidence, id, event) => {
      recognized = true;
      add(platform, source === 'deferred' ? 'deferred' : evidence, id, event);
    };
    if (host === 'connect.facebook.net') {
      if (/^\/[a-z]{2}_[a-z]{2}\/fbevents\.js$/i.test(path) || path === '/fbevents.js') report('meta', 'loader');
      const config = /^\/signals\/config\/(\d{5,30})\/?$/.exec(path);
      if (config) report('meta', 'configuration', config[1]);
    } else if ((host === 'www.facebook.com' || host === 'facebook.com') && /^\/tr\/?$/.test(path)) {
      report('meta', request, param('id'), param('ev'));
    } else if (host === 'analytics.tiktok.com') {
      if (/^\/i18n\/pixel\/(?:events|events\.min|sdk)\.js$/.test(path)) {
        const id = param('sdkid') || param('pixel_code');
        report('tiktok', id && formats.tiktok.test(id) ? 'configuration' : 'loader', id);
      } else if (/^\/(?:api\/v\d+\/pixel|i18n\/pixel)(?:\/(?:track|track\/batch))?\/?$/.test(path)) {
        report('tiktok', request, param('pixel_code') || param('sdkid'), param('event'));
      }
    } else if (host === 'snap.licdn.com' && path === '/li.lms-analytics/insight.min.js') {
      report('linkedin', 'loader');
    } else if (['px.ads.linkedin.com', 'dc.ads.linkedin.com'].includes(host) && /^\/collect\/?$/.test(path)) {
      report('linkedin', request, param('pid'));
    } else if (host === 'www.googletagmanager.com' && path === '/gtag/js') {
      recognized = googleId(param('id'), source === 'deferred' ? 'deferred' : 'configuration');
    } else if (host === 'www.googletagmanager.com' && ['/gtm.js', '/ns.html'].includes(path)) {
      const id = param('id');
      if (id && formats.gtm.test(id)) report('gtm', 'configuration', id);
    } else if (/^(?:(?:www|region\d+)\.)?google-analytics\.com$/.test(host) && /^\/(?:g\/)?collect\/?$/.test(path)) {
      const id = param('tid');
      if (id && formats.ga4.test(id)) report('ga4', request, id);
    } else if (['www.googleadservices.com', 'googleadservices.com', 'googleads.g.doubleclick.net', 'www.google.com', 'td.doubleclick.net'].includes(host)) {
      const id = /^\/(?:pagead\/(?:conversion|viewthroughconversion|1p-conversion|1p-user-list)|td\/rul)\/(\d{5,20})\/?$/.exec(path)?.[1];
      if (id) report('google', request, 'AW-' + id);
    } else if (host === 'sc-static.net' && /^\/scevent(?:\.min)?\.js$/.test(path)) {
      report('snapchat', 'loader');
    } else if (['tr.snapchat.com', 'tr.snap.com'].includes(host) && /^\/(?:p|v[23])\/?$/.test(path)) {
      report('snapchat', request, param('pixel_id') || param('id'), param('ev') || param('event'));
    } else if (host === 'static.ads-twitter.com' && ['/uwt.js', '/oct.js'].includes(path)) {
      report('x', 'loader');
    } else if (['analytics.twitter.com', 't.co'].includes(host) && path === '/i/adsct') {
      // Legacy universal tags send txn_id. A modern event ID names a
      // conversion, and a legacy single-event tag uses a different parameter.
      report('x', request, param('txn_id'), param('event'));
    }
    return recognized;
  }
  function shopifyConfig(text) {
    if (!text.includes('window.webPixelsManager.init(') || !text.includes('web-pixels-manager')) return;
    const start = /(?:\bwebPixelsConfigList\b|["']webPixelsConfigList["'])\s*:\s*\[/.exec(text);
    if (!start) return;
    const offset = start.index + start[0].length - 1;
    let depth = 0;
    let quoted = false;
    for (let i = offset; i < Math.min(text.length, offset + 24576); i += 1) {
      const char = text[i];
      if (quoted && char === '\\') { i += 1; continue; }
      if (char === '"') { quoted = !quoted; continue; }
      if (quoted) continue;
      if (char === '[') depth += 1;
      if (char !== ']' || --depth !== 0) continue;
      let records;
      try { records = JSON.parse(text.slice(offset, i + 1)); }
      catch { incomplete = true; return; }
      if (records.length > 48) incomplete = true;
      for (const record of records.slice(0, 48)) {
        if (record?.type !== 'APP') continue;
        const client = record.apiClientId;
        if (typeof client !== 'number' && typeof client !== 'string') continue;
        const app = String(client);
        if (!['2329312', '4383523', '2556259', '1780363'].includes(app)) continue;
        const config = shopifySettings(record.configuration);
        if (!config) continue;
        if (app === '2329312' && config.pixel_type === 'facebook_pixel') shopifyId('meta', config.pixel_id);
        if (app === '4383523') shopifyId('tiktok', config.pixelCode);
        if (app === '2556259') shopifyId('snapchat', config.pixelId);
        if (app === '1780363') shopifyGoogle(shopifySettings(config.config));
      }
      return;
    }
    incomplete = true;
  }
  function shopifySettings(value) {
    for (let depth = 0; depth < 2 && typeof value === 'string'; depth++) {
      if (value.length > 4096) { incomplete = true; return null; }
      try { value = JSON.parse(value); }
      catch { incomplete = true; return null; }
    }
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  }
  function shopifyId(platform, id) {
    if (typeof id === 'string' && formats[platform].test(id)) add(platform, 'shopify', id);
  }
  function shopifyGoogle(config) {
    if (Array.isArray(config?.google_tag_ids)) {
      for (const id of config.google_tag_ids.slice(0, 32)) {
        googleId(id, 'shopify');
        shopifyId('merchantCenter', id);
      }
    }
    if (!Array.isArray(config?.gtag_events)) return;
    for (const event of config.gtag_events.slice(0, 32)) {
      if (typeof event?.type !== 'string') continue;
      const destinations = Array.isArray(event.action_label) ? event.action_label.slice(0, 16) : [event.action_label];
      for (const value of destinations) {
        if (typeof value !== 'string' || value.length > 104) continue;
        // Conversion labels are never exported, even when stored with a destination.
        const ads = /^(AW-\d{5,20})(?:\/[\w-]{1,80})?$/i.exec(value);
        googleId(ads ? ads[1] : value, 'shopify');
        shopifyId('merchantCenter', value);
      }
    }
  }
  function destinations(text, argument, evidence) {
    const options = /^\s*,\s*\{/.exec(text);
    if (!options) return;
    let depth = 1;
    let key = true;
    const tokens = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\])*(?:"|$)|'(?:\\[\s\S]|[^'\\])*(?:'|$)|\x60(?:\\[\s\S]|[^\x60\\])*(?:\x60|$)|[\w$]+|[^\s]/g;
    for (const { 0: token, index } of text.slice(options[0].length).matchAll(tokens)) {
      if (token.startsWith('//') || token.startsWith('/*')) continue;
      if (depth === 1 && key && /^(?:send_to|"send_to"|'send_to')$/.test(token)) {
        const rest = text.slice(options[0].length + index + token.length);
        const value = /^\s*:\s*(\[[^\[\]]{0,4096}\]|"[^"\r\n]{1,104}"|'[^'\r\n]{1,104}'|[\w$]+)\s*(?=[,}])/.exec(rest)?.[1];
        if (!value) continue;
        const literal = /^(?:"[^"\r\n]{1,104}"|'[^'\r\n]{1,104}'|[\w$]+)$/;
        const entries = value.startsWith('[') ? value.slice(1, -1).split(',').map((entry) => entry.trim()) : [value];
        if (!entries.every((entry) => literal.test(entry))) return;
        for (const entry of entries) {
          const destination = /^(AW-\d{5,20})(?:\/[\w-]{1,80})?$/i.exec(argument(entry));
          if (destination) googleId(destination[1], evidence);
        }
        return;
      }
      if (depth === 1) key = token === ',';
      if (/^[{[(]$/.test(token)) depth += 1;
      if (/^[}\])]$/.test(token) && --depth === 0) return;
    }
  }
  // Match known literal initialization calls, skipping comments and quoted examples.
  function inline(text, deferred) {
    const evidence = deferred ? 'deferred' : 'initialization';
    const constants = new Map();
    const calls = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|(?<![\w$.])(?:const\s+(?<binding>[\w$]+)\s*=\s*(?<quote>['"])(?<value>[\w-]+)\k<quote>|(?:(?:window|self|globalThis)\s*\.\s*)?(?:(?:(?<fn>fbq|snaptr|gtag|twq|ttq\s*\.\s*load)(?:\s*\.\s*queue\s*\.\s*push)?\s*\(\s*\[?|(?<googleQueue>dataLayer)\s*\.\s*push\s*\(\s*\[)\s*(?<arg>['"][\w-]+['"]|[\w$]+)(?:\s*,\s*(?<second>['"][\w-]+['"]|[\w$]+))?|(?<legacy>twttr\s*\.\s*conversion\s*\.\s*trackPid)\s*\(\s*(?<legacyId>['"][a-z0-9]+['"])|_linkedin_partner_id\s*=\s*['"](?<partner>\d{3,20})['"]|_linkedin_data_partner_ids\s*\.\s*push\s*\(\s*['"](?<extraPartner>\d{3,20})['"]))|"(?:\\[\s\S]|[^"\\])*?(?:"|$)|'(?:\\[\s\S]|[^'\\])*?(?:'|$)|\x60(?:\\[\s\S]|[^\x60\\])*?(?:\x60|$)/g;
    const argument = (value) => {
      if (!value) return '';
      if (/^(['"]).*\1$/.test(value)) return value.slice(1, -1);
      return constants.get(value) || (/^\d+$/.test(value) ? value : '');
    };
    for (const match of text.matchAll(calls)) {
      const { binding, value, fn, googleQueue, arg, second, partner, extraPartner, legacyId } = match.groups;
      if (binding && constants.size < 80) constants.set(binding, value);
      if (partner || extraPartner) add('linkedin', evidence, partner || extraPartner);
      if (legacyId && formats.x.test(argument(legacyId))) add('x', evidence, argument(legacyId));
      if (!fn && !googleQueue) continue;
      const command = argument(arg);
      const id = argument(second);
      if (fn === 'gtag' || googleQueue) {
        const start = match.index + match[0].length;
        const tail = text.slice(start, start + 4096);
        if (command === 'config' && /^\s*[,\])]/.test(tail)) googleId(id, evidence);
        if (command === 'event') destinations(tail, argument, evidence);
      }
      if (fn?.startsWith('ttq') && formats.tiktok.test(command)) add('tiktok', evidence, command);
      if (command === 'init' && fn === 'fbq') add('meta', formats.meta.test(id) ? evidence : 'initializer', id);
      if (command === 'init' && fn === 'snaptr') add('snapchat', formats.snapchat.test(id) ? evidence : 'initializer', id);
      if ((command === 'config' || command === 'init') && fn === 'twq') add('x', formats.x.test(id) ? evidence : 'initializer', id);
    }
    if (deferred) return;
    // Standard GTM bootstrap installs a specific container through the official loader.
    if (/https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=/.test(text)) {
      for (const match of text.matchAll(/\}\)\(window,\s*document,\s*['"]script['"],\s*['"][\w$]+['"],\s*['"](GTM-[A-Z0-9]{4,16})['"]\s*\)/gi)) {
        add('gtm', 'configuration', match[1]);
      }
    }
  }

  const trackingHost = /^(?:https?:)?\/\/(?:connect\.facebook\.net|(?:www\.)?facebook\.com|analytics\.tiktok\.com|snap\.licdn\.com|(?:px|dc)\.ads\.linkedin\.com|www\.googletagmanager\.com|(?:(?:www|region\d+)\.)?google-analytics\.com|(?:www\.)?googleadservices\.com|(?:googleads\.g|td)\.doubleclick\.net|www\.google\.com|sc-static\.net|tr\.(?:snapchat|snap)\.com|static\.ads-twitter\.com|analytics\.twitter\.com|t\.co)\//i;
  const signature = /\b(?:fbq|ttq|twq|snaptr|gtag|dataLayer|trackPid|_linkedin_partner_id|_linkedin_data_partner_ids|googletagmanager\.com|wpmLoader|webPixelsConfigList)\b/;
  const scopes = [document];
  let inaccessibleFrames = false;
  let incomplete = false;
  let timingBudget = 2048;
  let requestBudget = 160;
  let scriptBudget = 256;
  let textBudget = 196608;
  let frameBudget = 20;
  for (const doc of scopes) {
    const base = doc.baseURI;
    const timings = doc.defaultView?.performance.getEntriesByType('resource') || [];
    const limit = Math.min(timings.length, timingBudget);
    if (timings.length > limit) incomplete = true;
    for (let i = timings.length - 1; i >= timings.length - limit; i -= 1) {
      if (!trackingHost.test(timings[i].name)) continue;
      if (!requestBudget) { incomplete = true; break; }
      if (resource(timings[i].name, base, 'timing')) requestBudget -= 1;
    }
    timingBudget -= limit;
    if (!resourcesOnly) {
      const scripts = doc.scripts;
      const count = Math.min(scripts.length, scriptBudget);
      const candidates = [];
      if (count < scripts.length) incomplete = true;
      for (let i = 0; i < count; i += 1) {
        const offset = Math.floor(i / 2);
        const script = scripts[i % 2 ? scripts.length - 1 - offset : offset];
        const type = (script.getAttribute('type') || '').trim().toLowerCase();
        const deferred = type === 'text/plain' && script.matches('[data-cookieconsent], [data-cookiecategory], [data-consent]');
        if (!deferred && !['', 'module', 'text/javascript', 'application/javascript'].includes(type)) continue;
        const source = script.getAttribute('src');
        if (source) {
          resource(source, base, deferred ? 'deferred' : 'markup');
          continue;
        }
        const text = script.firstChild;
        if (text?.nodeType !== 3 || !text.length) continue;
        const head = text.substringData(0, Math.min(4096, text.length));
        const shopify = /\b(?:wpmLoader|webPixelsConfigList)\b/.test(head);
        if (shopify || signature.test(head)) candidates.push({ text, shopify, deferred, tail: false });
        else if (text.length > head.length && signature.test(text.substringData(Math.max(0, text.length - 4096), 4096))) {
          candidates.push({ text, shopify: false, deferred, tail: true });
        } else if (text.length > 8192) incomplete = true;
      }
      scriptBudget -= count;
      // Parse the vendor's serialized configuration before spending the
      // remaining lexical scan budget on ordinary initialization snippets.
      candidates.sort((a, b) => Number(b.shopify) - Number(a.shopify));
      for (const { text, shopify, deferred, tail } of candidates) {
        const length = Math.min(text.length, textBudget, 32768);
        if (length < text.length) incomplete = true;
        if (!length) break;
        const snippet = text.substringData(tail ? text.length - length : 0, length);
        if (shopify) shopifyConfig(snippet);
        inline(snippet, deferred);
        textBudget -= length;
      }
      const pixelAttributes = {
        'data-meta-pixel-id': 'meta', 'data-facebook-pixel-id': 'meta', 'data-tiktok-pixel-id': 'tiktok',
        'data-twitter-pixel-id': 'x', 'data-x-pixel-id': 'x',
      };
      const explicit = doc.querySelectorAll(Object.keys(pixelAttributes).map((name) => '[' + name + ']').join(','));
      if (explicit.length > 24) incomplete = true;
      for (let i = 0; i < Math.min(explicit.length, 24); i += 1) {
        for (const [attribute, platform] of Object.entries(pixelAttributes)) {
          const id = explicit[i].getAttribute(attribute);
          if (id && formats[platform].test(id)) add(platform, 'configuration', id);
        }
      }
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
      let nested;
      try { nested = frames[i].contentDocument; } catch { /* Browser isolation. */ }
      if (!nested) inaccessibleFrames = true;
      else if (!scopes.includes(nested)) {
        if (scopes.length < 5) scopes.push(nested);
        else incomplete = true;
      }
    }
    frameBudget -= count;
  }
  return { platforms: Object.fromEntries(Object.entries(pixels).map(([key, { evidence, ids, events }]) => [key,
    { evidence: [...evidence], ids: [...ids], events: [...events] }])), inaccessibleFrames, incomplete, scriptCount };
}

// MAIN world. Inspect only known tags and their own data properties. Never
// call a tag method or inspect any payload field other than the Google destination.
export function inspectPixelRuntime(expectedOrigin) {
  if (location.origin !== expectedOrigin) return { unavailable: true };
  const ids = { meta: new Set(), tiktok: new Set(), x: new Set(), google: new Set(), ga4: new Set(), googleTag: new Set() };
  const formats = { meta: /^\d{5,30}$/, tiktok: /^[A-Z0-9]{12,32}$/i, x: /^[a-z0-9]{5,12}$/i,
    google: /^AW-\d{5,20}$/i, ga4: /^G-[A-Z0-9]{4,20}$/i, googleTag: /^GT-[A-Z0-9]{4,20}$/i };
  const own = (object, key) => {
    if (!object || !['object', 'function'].includes(typeof object)) return undefined;
    try { return Object.getOwnPropertyDescriptor(object, key)?.value; } catch { return undefined; }
  };
  function add(platform, id) {
    if (typeof id === 'number' && Number.isSafeInteger(id)) id = String(id);
    if (typeof id !== 'string' || ids[platform].size >= 16 || !formats[platform].test(id)) return;
    ids[platform].add(platform === 'x' ? id.toLowerCase() : id.toUpperCase());
  }
  function arrayItems(value, maximum, inspect) {
    const length = own(value, 'length');
    if (!Number.isSafeInteger(length) || length < 0) return;
    for (let i = Math.max(0, length - maximum); i < length; i += 1) inspect(own(value, i));
  }
  function commands(queue, platform) {
    arrayItems(queue, 64, (entry) => {
      const command = own(entry, 0);
      const id = own(entry, 1);
      if (platform === 'meta' && command === 'init') add('meta', id);
      if (platform === 'tiktok' && command === 'load') add('tiktok', id);
      if (platform === 'x' && (command === 'config' || command === 'init')) add('x', id);
    });
  }
  function googleCommands(queue) {
    if (!Array.isArray(queue)) return;
    arrayItems(queue, 64, (entry) => {
      const command = own(entry, 0);
      if (command === 'config') {
        const id = own(entry, 1);
        if (typeof id !== 'string' || id.length > 24) return;
        for (const platform of ['google', 'ga4', 'googleTag']) add(platform, id);
      } else if (command === 'event') {
        const sendTo = own(own(entry, 2), 'send_to');
        const destination = (value) => {
          const id = typeof value === 'string' && value.length < 105 && /^(AW-\d{5,20})(?:\/[\w-]{1,80})?$/i.exec(value)?.[1];
          if (id) add('google', id);
        };
        if (Array.isArray(sendTo)) arrayItems(sendTo, 16, destination);
        else destination(sendTo);
      }
    });
  }
  const scopes = [window];
  for (const scope of scopes) {
    try {
      const meta = own(scope, 'fbq') || own(scope, '_fbq');
      const x = own(scope, 'twq');
      commands(own(meta, 'queue'), 'meta');
      for (const key of ['pixels', '_pixels']) {
        arrayItems(own(meta, key), 16, (pixel) => add('meta', own(pixel, 'id') ?? own(pixel, 'pixelId')));
      }
      commands(own(x, 'queue'), 'x');
      googleCommands(own(scope, 'dataLayer'));
      const alias = own(scope, 'TiktokAnalyticsObject');
      const named = typeof alias === 'string' && /^[a-zA-Z_$][\w$]{0,31}$/.test(alias) && alias !== 'ttq';
      const tiktok = [own(scope, 'ttq')];
      if (named) tiktok.push(own(scope, alias));
      for (const tracker of tiktok) {
        commands(tracker, 'tiktok');
        commands(own(tracker, 'queue'), 'tiktok');
        const instances = own(tracker, '_i');
        if (instances && typeof instances === 'object') {
          let inspected = 0;
          for (const id in instances) {
            if (++inspected > 32) break;
            if (own(instances, id) !== undefined) add('tiktok', id);
          }
        }
      }
      const frames = scope.document.querySelectorAll('iframe, frame');
      for (let i = 0; i < Math.min(8, frames.length) && scopes.length < 5; i += 1) {
        const child = frames[i].contentDocument?.defaultView;
        if (child && child.location.origin === expectedOrigin && !scopes.includes(child)) scopes.push(child);
      }
    } catch { /* Frame isolation and page-supplied objects may prevent inspection. */ }
  }
  return Object.fromEntries(Object.entries(ids).map(([platform, values]) => [platform, [...values]]));
}
