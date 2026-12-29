import '../lib/adsLibrary.js';
import { LIBRARY_URL } from '../core/context.js';

export const platforms = {
  meta: { label: 'Meta (Facebook & Instagram)', filters: 'Searches the website domain with your country and ad start dates' },
  tiktok: { label: 'TikTok', filters: 'Use country and dates in TikTok' },
  linkedin: { label: 'LinkedIn', filters: 'Use country and dates in LinkedIn' },
  google: { label: 'Google', filters: 'Uses the website domain. Set country and dates in Google' },
  snapchat: { label: 'Snapchat', filters: 'Snap Ads Gallery covers the EU and other supported jurisdictions' },
  x: { label: 'X (Twitter)', filters: 'Search by handle or advertiser in X Ads Repository' },
};

export function pixelState(record) {
  const evidence = record?.evidence || [];
  if (evidence.includes('request')) return 'observed';
  if (record?.ids.length && evidence.some((value) =>
    ['initialization', 'configuration', 'shopify', 'runtime', 'reference', 'deferred'].includes(value))) return 'detected';
  return evidence.length ? 'possible' : 'absent';
}

export const detectedPixel = (state) => state === 'observed' || state === 'detected';

export function domain(value) {
  if (typeof value !== 'string' || value.length > 4096) return '';
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(host) ? host : '';
  } catch { return ''; }
}

export function domainMatches(host, base) {
  return Boolean(base && (host === base || host.endsWith('.' + base)));
}

export function term(value) {
  return typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 100) : '';
}

const date = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

export function dateRange(mode, from, to, now = new Date()) {
  if (mode === 'all') return {};
  const today = now.toISOString().slice(0, 10);
  if (mode === 'custom') {
    if (!date(from) || !date(to) || from > to || to > today) throw new Error('Choose a valid date range ending no later than today.');
    return { from, to };
  }
  const days = Number(mode);
  if (![7, 14, 30, 90, 180].includes(days)) throw new Error('Choose a supported date range.');
  return { from: new Date(Date.parse(today) - (days - 1) * 86400000).toISOString().slice(0, 10), to: today };
}

export function metaUrl({ query, pageId, country = 'ALL', range = {} }) {
  const url = new URL(LIBRARY_URL);
  const params = url.searchParams;
  params.set('active_status', 'all');
  params.set('ad_type', 'all');
  params.set('country', /^(ALL|[A-Z]{2})$/.test(country) ? country : 'ALL');
  params.set('media_type', 'all');
  if (date(range.from) && date(range.to) && range.from <= range.to) {
    params.set('start_date[min]', range.from);
    params.set('start_date[max]', range.to);
  }
  if (/^\d{5,30}$/.test(pageId || '')) {
    params.set('view_all_page_id', pageId);
    params.set('search_type', 'page');
  } else if (term(query)) {
    params.set('q', term(query));
    params.set('search_type', 'keyword_unordered');
  }
  return url.href;
}

// The bare website domain, or '' when the host is shared by many brands.
export const metaDomain = (website) => globalThis.AdsLibrary.landingDomain(website) || '';

// Ads name their website more reliably than their brand, so the domain comes first.
function metaWebsiteUrl({ website, ...input }) {
  const query = metaDomain(website);
  return metaUrl(query ? { ...input, query, pageId: '' } : input);
}

function snapchatUrl({ query, base = false }) {
  const url = new URL('https://adsgallery.snap.com/');
  if (!base && term(query)) url.searchParams.set('advertiser', term(query));
  return url.href;
}

const adapters = {
  meta: metaWebsiteUrl,
  tiktok: ({ query, base = false }) => {
    const url = new URL('https://library.tiktok.com/ads');
    if (base || !term(query)) return url.href;
    url.searchParams.set('region', 'all');
    url.searchParams.set('adv_name', term(query));
    url.searchParams.set('query_type', '1');
    return url.href;
  },
  linkedin: ({ query }) => {
    const url = new URL('https://www.linkedin.com/ad-library/search');
    url.searchParams.set('accountOwner', term(query));
    return url.href;
  },
  google: ({ website }) => {
    const url = new URL('https://adstransparency.google.com/');
    if (domain(website)) url.searchParams.set('domain', domain(website));
    return url.href;
  },
  snapchat: snapchatUrl,
  x: () => 'https://ads.x.com/ads-repository',
};

export function platformUrl(platform, input) {
  if (!Object.hasOwn(adapters, platform)) throw new Error('Unknown ad library.');
  return adapters[platform](input);
}
