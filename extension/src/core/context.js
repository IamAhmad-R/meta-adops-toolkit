export const LIBRARY_URL = 'https://www.facebook.com/ads/library/';
export const MANAGER_URL = 'https://adsmanager.facebook.com/adsmanager/manage/ads';

const libraryHosts = new Set(['facebook.com', 'www.facebook.com', 'web.facebook.com',
  'm.facebook.com', 'business.facebook.com']);
const managerHosts = new Set([...libraryHosts, 'adsmanager.facebook.com']);
const allowedFilters = ['active_status', 'ad_type', 'is_targeted_country', 'media_type',
  'publisher_platforms', 'publisher_platforms[0]', 'search_type', 'sort_data[direction]', 'sort_data[mode]',
  'start_date[min]', 'start_date[max]', 'language', 'languages', 'impression_condition'];

export function siteContext(value) {
  let url;
  try { url = new URL(value); } catch { return 'other'; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return 'other';
  if (libraryHosts.has(url.hostname) && /^\/ads\/library\/?$/.test(url.pathname)) return 'library';
  if (managerHosts.has(url.hostname) && /^\/adsmanager(?:\/|$)/.test(url.pathname)) return 'manager';
  return 'other';
}

export function managerAccount(value) {
  if (siteContext(value) !== 'manager') return null;
  const url = new URL(value);
  const ids = url.searchParams.getAll('act');
  if (ids.length !== 1 || !/^\d{1,30}$/.test(ids[0])) return null;
  const [accountId] = ids;
  const level = url.pathname.match(/\/(campaigns|adsets|ads)(?:\/|$)/)?.[1] || null;
  return { accountId, level };
}

export function libraryContext(value) {
  if (siteContext(value) !== 'library') return null;
  const url = new URL(value);
  const params = url.searchParams;
  const pageId = params.get('view_all_page_id');
  const keyword = params.get('q')?.trim().slice(0, 300) || null;
  const country = params.get('country')?.toUpperCase();
  const filters = Object.fromEntries(allowedFilters.flatMap((key) => {
    const values = params.getAll(key).slice(0, 12).map((item) => item.slice(0, 100));
    return values.length ? [[key, values.join(', ')]] : [];
  }));
  const verifiedPage = /^\d{5,30}$/.test(pageId || '') ? pageId : null;
  const context = { type: verifiedPage ? 'advertiser' : keyword ? 'keyword' : 'browse',
    pageId: verifiedPage, keyword, country: /^(?:[A-Z]{2}|ALL)$/.test(country || '') ? country : null, filters };
  const source = new URL(LIBRARY_URL);
  if (verifiedPage) source.searchParams.set('view_all_page_id', verifiedPage);
  if (keyword) source.searchParams.set('q', keyword);
  if (context.country) source.searchParams.set('country', context.country);
  for (const key of Object.keys(filters)) {
    for (const item of params.getAll(key).slice(0, 12)) source.searchParams.append(key, item.slice(0, 100));
  }
  return { ...context, url: source.href };
}

export function searchLabel(context) {
  if (context?.type === 'advertiser') return `Advertiser page ${context.pageId}`;
  if (context?.type === 'keyword') return context.keyword;
  return 'Ad Library browse';
}

export function sameSearch(a, b) {
  return Boolean(a && b && JSON.stringify([a.type, a.pageId, a.keyword, a.country, a.filters]) ===
    JSON.stringify([b.type, b.pageId, b.keyword, b.country, b.filters]));
}
