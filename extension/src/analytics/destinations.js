import { destination } from './normalize.js';
import { AGE_WINDOWS, matchesAge } from './reports.js';

export const DESTINATION_TYPES = [
  ['product', 'Product page'], ['collection', 'Collection or category'],
  ['landing', 'Dedicated landing page'], ['homepage', 'Homepage'],
  ['article', 'Article or advertorial'], ['marketplace', 'Marketplace'],
  ['unknown', 'Other or unknown'], ['missing', 'Missing destination'],
];

const names = new Map(DESTINATION_TYPES);

export function inferDestinationType(url) {
  if (!url) return 'missing';
  const path = url.pathname;
  if (/^(?:www\.)?(?:etsy\.com|ebay\.com|amazon\.com)$/u.test(url.hostname) &&
      /^\/(?:listing|itm|dp|gp\/product)\/[^/]+/u.test(path)) return 'marketplace';
  if (path === '/' && !url.search && !url.hash) return 'homepage';
  if (/^\/(?:collections\/[^/]+\/)?products\/[^/]+\/?$/u.test(path)) return 'product';
  if (/^\/(?:collections|category|categories)\/[^/]+\/?$/u.test(path)) return 'collection';
  if (/^\/(?:lp|landing|landing-pages)\/[^/]+\/?$/u.test(path)) return 'landing';
  if (/^\/(?:articles\/[^/]+|blogs\/[^/]+\/[^/]+|advertorial\/[^/]+)\/?$/u.test(path)) return 'article';
  return 'unknown';
}

function pageName(url) {
  const slug = url.pathname.split('/').filter(Boolean).at(-1);
  if (!slug) return url.search || url.hash ? url.hostname : 'Home';
  let label = slug;
  try { label = decodeURIComponent(slug); } catch { /* Keep malformed escapes readable. */ }
  return label.replace(/\.(?:html?|php)$/i, '').replace(/[-_]+/g, ' ').trim()
    .replace(/(^|\s)\p{Ll}/gu, (letter) => letter.toUpperCase()) || url.hostname;
}

export function destinationEntries(entries) {
  const identities = new Map();
  return entries.map((entry) => {
    const value = destination(entry.row.ad.destination);
    if (identities.has(value)) return { ...entry, ...identities.get(value) };
    const url = value ? new URL(value) : null;
    const path = url ? url.pathname + url.search + url.hash : '';
    const identity = { value, hostname: url?.hostname, path, type: inferDestinationType(url), name: url ? pageName(url) : '' };
    identities.set(value, identity);
    return { ...entry, ...identity };
  });
}

export function filterDestinations(entries, { query = '', type = '', availability = '' }) {
  const term = query.trim().toLowerCase();
  return entries.filter((entry) =>
    (!type || entry.type === type) &&
    (!availability || Boolean(entry.value) === (availability === 'available')) &&
    (!term || entry.value?.toLowerCase().includes(term) || entry.name?.toLowerCase().includes(term)));
}

export function destinationGroups(entries, mode = 'url') {
  const groups = new Map();
  for (const entry of entries) {
    const { hostname, path, name, type, value, age, row } = entry;
    const key = (mode === 'hostname' ? hostname : mode === 'type' ? type : value) ?? '';
    if (!groups.has(key)) groups.set(key, {
      key, mode, label: mode === 'type' ? names.get(type) : (mode === 'hostname' ? hostname : value) || names.get('missing'),
      hostname, path, name, entries: [], urls: new Set(), types: new Set(), pages: new Set(),
      active: 0, active30: 0, active90: 0, oldest: null, newest: null,
    });
    const group = groups.get(key);
    group.entries.push(entry);
    if (value) group.urls.add(value);
    group.types.add(type);
    if (row.ad.pageId) group.pages.add(row.ad.pageId);
    if (row.ad.active === true) {
      group.active++;
      if (age !== null && age >= 30) group.active30++;
      if (age !== null && age >= 90) group.active90++;
    }
    if (age !== null) {
      const date = row.ad.start;
      if (!group.oldest || date < group.oldest) group.oldest = date;
      if (!group.newest || date > group.newest) group.newest = date;
    }
  }
  return [...groups.values()];
}

export function sortDestinations(groups, order) {
  const byName = (a, b) => (a.mode === 'url' ? (a.hostname || '') + (a.path || '') : a.label)
    .localeCompare(b.mode === 'url' ? (b.hostname || '') + (b.path || '') : b.label) || a.key.localeCompare(b.key);
  const byCount = (a, b) => b.entries.length - a.entries.length;
  const primary = {
    ads: byCount, active: (a, b) => b.active - a.active, active30: (a, b) => b.active30 - a.active30,
    active90: (a, b) => b.active90 - a.active90, pages: (a, b) => b.pages.size - a.pages.size,
    newest: (a, b) => (b.newest || '').localeCompare(a.newest || ''),
    oldest: (a, b) => (a.oldest || '9999').localeCompare(b.oldest || '9999'), name: byName,
  };
  return [...groups].sort((a, b) => (primary[order] || byCount)(a, b) || byName(a, b));
}

export function destinationAges(entries, activeOnly) {
  const matching = activeOnly ? entries.filter(({ row }) => row.ad.active === true) : entries;
  const counts = AGE_WINDOWS.map(([, , minimum, maximum]) =>
    matching.reduce((sum, { age }) => sum + Number(matchesAge(age, { minimum, maximum }, true)), 0));
  return { counts, total: matching.length, missing: matching.length - counts.reduce((sum, count) => sum + count, 0) };
}

export function destinationTypeLabel(group) {
  return group.types.size === 1 ? names.get(group.types.values().next().value) : 'Multiple inferred types';
}
