// Injected in the top frame only after a toolbar click. Return bounded public identity fields.
export function inspectWebsite() {
  const clean = (value) => typeof value === 'string' ? value.trim().slice(0, 500) : '';
  const names = [], brands = [], aliases = [], products = [], profiles = [];
  const add = (items, value, max = 24) => {
    const values = Array.isArray(value) ? value.slice(0, max) : [value];
    for (const item of values) if (items.length < max && clean(item) && !items.includes(clean(item))) items.push(clean(item));
  };
  const meta = (name) => document.querySelector('meta[property="' + name + '"]')?.content;
  for (const script of Array.from(document.querySelectorAll('script[type="application/ld+json"]')).slice(0, 30)) {
    const source = script.textContent;
    if (!source || source.length > 150000) continue;
    let queue;
    try { queue = [JSON.parse(source)]; } catch { continue; }
    for (let n = 0; queue.length && n < 500; n += 1) {
      const item = queue.pop();
      if (Array.isArray(item)) queue.push(...item.slice(0, 50));
      else if (item && typeof item === 'object') {
        const type = [item['@type']].flat().map((value) => String(value).split('/').at(-1));
        if (type.some((value) => /(?:Organization|Corporation|Business|Store|Brand)$/.test(value))) {
          const group = type.includes('Brand') ? brands : names;
          add(group, item.name);
          add(aliases, item.alternateName);
          add(aliases, item.legalName);
          for (const value of [item.sameAs].flat().slice(0, 20)) {
            if (clean(value) && profiles.length < 48) profiles.push({ url: clean(value), source: 'structured' });
          }
        }
        if (type.includes('Product')) add(products, item.name, 5);
        queue.push(...['@graph', 'publisher', 'brand', 'mainEntity', 'organization', 'seller'].map((key) => item[key]).filter(Boolean));
      }
    }
  }
  const socialHosts = /^(?:[a-z0-9-]+\.)*(?:facebook\.com|instagram\.com|tiktok\.com|linkedin\.com|youtube\.com|snapchat\.com|x\.com|twitter\.com)$/i;
  const links = document.querySelectorAll('header a[href], footer a[href], a[href*="facebook." i], a[href*="instagram." i], a[href*="tiktok." i], a[href*="linkedin." i], a[href*="youtube." i], a[href*="snapchat." i], a[href*="//x.com/" i], a[href*=".x.com/" i], a[href*="twitter.com/" i]');
  for (let index = 0; index < Math.min(links.length, 800) && profiles.length < 90; index += 1) {
    const link = links[index];
    try {
      const url = new URL(link.href);
      if (socialHosts.test(url.hostname)) profiles.push({ url: clean(url.href), source: 'link' });
    } catch { /* Unusable hyperlink. */ }
  }
  const logo = document.querySelector('header img[alt][class*="logo" i], header img[alt][src*="logo" i], img[alt][itemprop="logo"]');
  const applicationName = document.querySelector('meta[name="application-name" i]')?.content ||
    document.querySelector('meta[name="apple-mobile-web-app-title" i]')?.content;
  return { origin: location.origin, canonical: clean(document.querySelector('link[rel="canonical"]')?.href),
    title: clean(document.title), siteName: clean(meta('og:site_name')), ogTitle: clean(meta('og:title')),
    applicationName: clean(applicationName), logo: clean(logo?.alt), names, brands, aliases, products, profiles };
}
