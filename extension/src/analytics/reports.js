import { sameSearch } from '../core/context.js';
import { DAY, MEDIA, calendarDate, ctaKey, ctaLabel, daysSince, reportFormat, textKey } from './normalize.js';

export const AGE_THRESHOLDS = [7, 14, 30, 60, 90, 180, 365];
export const AGE_WINDOWS = [
  ['fresh', 'Fresh', 0, 6],
  ['emerging', 'Emerging', 7, 13],
  ['early', 'Early', 14, 20],
  ['sustained', 'Sustained', 21, 29],
  ['established', 'Established', 30, 59],
  ['long-term', 'Long-term', 60, 89],
  ['evergreen', 'Evergreen', 90, null],
];
export const QUICK_MINIMUM_AGES = [null, ...AGE_THRESHOLDS.filter((age) => age <= 180)];

export function adAge(start, now = Date.now()) {
  const age = daysSince(calendarDate(start), now);
  return age !== null && age >= 0 ? age : null;
}

export function readAgeRange({ minAge, maxAge }) {
  const days = (value, label) => {
    if (value === undefined || value === null || value === '') return null;
    const parsed = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed)) {
      throw new RangeError(`Enter a non-negative whole number for ${label} ad age.`);
    }
    return parsed;
  };
  const minimum = days(minAge, 'minimum');
  const maximum = days(maxAge, 'maximum');
  if (minimum !== null && maximum !== null && minimum > maximum) {
    throw new RangeError('Maximum ad age must be at least the minimum ad age.');
  }
  return { minimum, maximum };
}

export function matchesAge(age, { minimum, maximum }, requireLaunch = false) {
  if (age === null) return !requireLaunch && minimum === null && maximum === null;
  return (minimum === null || age >= minimum) && (maximum === null || age <= maximum);
}

export function filterBaseRows(rows, filters, now = Date.now()) {
  const from = filters.preset && filters.preset !== 'custom' ? Math.floor(now / DAY) - Number(filters.preset) + 1 : null;
  const query = textKey(filters.text)?.toLowerCase();
  const callToAction = ctaKey(filters.cta);
  return rows.filter(({ ad, observedAt }) => {
    if (filters.advertiser && filters.advertiser !== ad.pageId) return false;
    if (filters.media && filters.media !== reportFormat(ad.mediaType)) return false;
    if (filters.active && filters.active !== 'any' && filters.active !== String(ad.active)) return false;
    if (filters.platform && !ad.platforms.includes(filters.platform)) return false;
    if (callToAction && callToAction !== ctaKey(ad.cta)) return false;
    const date = filters.dateBasis === 'observed' ? new Date(observedAt).toISOString().slice(0, 10) : ad.start;
    if (from !== null && (!date || Date.parse(date) / DAY < from || Date.parse(date) > now)) return false;
    if (filters.preset === 'custom' && ((filters.from && (!date || date < filters.from)) ||
      (filters.to && (!date || date > filters.to)))) return false;
    if (!query) return true;
    return [ad.id, ad.advertiser, ad.destination, ad.cta, ...ad.copies, ...ad.headlines, ...ad.descriptions]
      .some((value) => textKey(value)?.toLowerCase().includes(query));
  });
}

export function filterRows(rows, filters, now = Date.now()) {
  const range = readAgeRange(filters);
  const base = filterBaseRows(rows, filters, now);
  if (filters.unknownLaunch === '1') return base.filter(({ ad }) => adAge(ad.start, now) === null);
  if (range.minimum === null && range.maximum === null) return base;
  return base.filter(({ ad }) => matchesAge(adAge(ad.start, now), range));
}

export function minimumAgeCounts(entries) {
  return QUICK_MINIMUM_AGES.map((minimum) =>
    entries.reduce((count, { age }) => count + Number(matchesAge(age, { minimum, maximum: null }, true)), 0));
}

export function ageWindowCounts(entries) {
  return AGE_WINDOWS.map(([, , minimum, maximum]) =>
    entries.reduce((count, { age }) => count + Number(matchesAge(age, { minimum, maximum })), 0));
}

export function sortLongevity(entries, sort = 'longest') {
  const name = ({ row: { ad } }) => ad.advertiser || '';
  const compare = {
    recent: (a, b) => a.age - b.age,
    advertiser: (a, b) => name(a).localeCompare(name(b), undefined, { sensitivity: 'base' }),
    media: (a, b) => reportFormat(a.row.ad.mediaType).localeCompare(reportFormat(b.row.ad.mediaType)),
  };
  const primary = Object.hasOwn(compare, sort) ? compare[sort] : () => 0;
  return [...entries].sort((a, b) => (primary(a, b) || b.age - a.age) ||
    a.row.ad.id.localeCompare(b.row.ad.id));
}

export function countBy(rows, values) {
  const groups = new Map();
  for (const { ad } of rows) {
    for (const value of new Set(values(ad))) {
      groups.set(value, (groups.get(value) || 0) + 1);
    }
  }
  return [...groups].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function adGroups(rows, field) {
  const groups = new Map();
  for (const row of rows) {
    const value = row.ad[field];
    for (const raw of Array.isArray(value) ? value : [value]) {
      const key = textKey(raw);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, { key, label: raw, rows: new Set() });
      groups.get(key).rows.add(row);
    }
  }
  return [...groups.values()].map((group) => ({ ...group, ...groupStats([...group.rows]), rows: [...group.rows] }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function groupStats(rows, now = Date.now()) {
  const dates = rows.flatMap(({ ad }) => ad.start ? [ad.start] : []).sort();
  const advertisers = new Set(rows.flatMap(({ ad }) => ad.pageId ? [ad.pageId] : []));
  const active = rows.filter(({ ad }) => ad.active === true);
  let long = 0;
  let recent = 0;
  for (const { ad } of rows) {
    const age = adAge(ad.start, now);
    if (age !== null && age < 7) recent++;
    if (age >= 90 && ad.active === true) long++;
  }
  return { count: rows.length, advertisers: advertisers.size, active: active.length,
    oldest: dates[0], newest: dates.at(-1), long, recent };
}

export function ctaOptions(rows) {
  const labels = new Map();
  for (const { ad } of rows) {
    const key = ctaKey(ad.cta);
    if (key && !labels.has(key)) labels.set(key, ctaLabel(ad.cta));
  }
  return labels;
}

export function overview(rows, now = Date.now()) {
  const labels = ctaOptions(rows);
  return { ...groupStats(rows, now), copies: adGroups(rows, 'copies').length,
    headlines: adGroups(rows, 'headlines').length, destinations: adGroups(rows, 'destination').length,
    media: countBy(rows, (ad) => [reportFormat(ad.mediaType)]), platforms: countBy(rows, (ad) => ad.platforms.length ? ad.platforms : ['Unknown']),
    ctas: countBy(rows, (ad) => [ctaKey(ad.cta)]).map(([key, count]) => [labels.get(key) || 'Unknown', count]) };
}

export function advertisers(rows, includeNameOnly = false) {
  const groups = new Map();
  for (const row of rows) {
    const name = includeNameOnly ? textKey(row.ad.advertiser) : '';
    const key = row.ad.pageId ? `id:${row.ad.pageId}` : name ? `name:${name}` : null;
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.values()].map((matches) => {
    const id = matches[0].ad.pageId;
    return { id, label: matches.find(({ ad }) => ad.advertiser)?.ad.advertiser || id, rows: matches,
      ...groupStats(matches), media: countBy(matches, (ad) => [reportFormat(ad.mediaType)]) };
  }).sort((a, b) => b.count - a.count);
}

export function launchActivity(rows, now, { days, periods, monday = false }) {
  const byDay = new Map();
  const today = Math.floor(now / DAY);
  let latest = -Infinity;
  let dated = 0;
  for (const { ad } of rows) {
    const age = adAge(ad.start, now);
    if (age === null) continue;
    const day = today - age;
    latest = Math.max(latest, day);
    byDay.set(day, (byDay.get(day) || 0) + 1);
    dated++;
  }
  const missing = rows.length - dated;
  if (!dated) return { buckets: [], displayed: 0, outside: 0, missing };
  const finalStart = monday ? latest - (new Date(latest * DAY).getUTCDay() + 6) % 7 : latest - days + 1;
  const first = finalStart - (periods - 1) * days;
  let displayed = 0;
  const buckets = Array.from({ length: periods }, (_, index) => {
    const start = first + index * days;
    let count = 0;
    for (let offset = 0; offset < days; offset++) count += byDay.get(start + offset) || 0;
    displayed += count;
    return { start: start * DAY, end: (start + days - 1) * DAY, count };
  });
  return { buckets, displayed, outside: dated - displayed, missing };
}

// Attach the exact matching rows to a displayed UTC window. The same cells
// drive the counts, format subdivisions and chart-to-gallery drill-downs.
export function launchWindowRows(entries, buckets) {
  if (!buckets.length) return [];
  const first = buckets[0].start;
  const width = buckets[0].end - first + DAY;
  const groups = buckets.map(() => []);
  for (const { row, age } of entries) {
    if (age === null) continue;
    const index = Math.floor((Date.parse(row.ad.start) - first) / width);
    groups[index]?.push(row);
  }
  return groups;
}

export function formatAgeGroups(entries) {
  const groups = new Map(MEDIA.map((format) => [format, {
    format, bands: AGE_WINDOWS.map(() => []), recent: [], older: [], missing: [],
  }]));
  for (const { row, age } of entries) {
    const group = groups.get(reportFormat(row.ad.mediaType));
    if (age === null) {
      group.missing.push(row);
      continue;
    }
    const index = AGE_WINDOWS.findIndex(([, , min, max]) => age >= min && (max === null || age <= max));
    group.bands[index].push(row);
    (age < 7 ? group.recent : group.older).push(row);
  }
  return [...groups.values()];
}

export function trends(rows, now = Date.now()) {
  const ages = new Map(rows.map(({ ad }) => [ad, adAge(ad.start, now)]));
  const dated = rows.filter(({ ad }) => ages.get(ad) !== null);
  const durationOrder = ['0–6 days', '7–29 days', '30–89 days', '90+ days', 'Unknown'];
  const durationCounts = new Map(countBy(rows, (ad) => {
    const age = ages.get(ad);
    return [durationOrder[age === null ? 4 : age < 7 ? 0 : age < 30 ? 1 : age < 90 ? 2 : 3]];
  }));
  return { daily: launchActivity(rows, now, { days: 1, periods: 10 }),
    weekly: launchActivity(rows, now, { days: 7, periods: 10, monday: true }),
    age: durationOrder.filter((label) => durationCounts.has(label)).map((label) => [label, durationCounts.get(label)]),
    recentMedia: countBy(dated.filter(({ ad }) => ages.get(ad) < 7), (ad) => [reportFormat(ad.mediaType)]),
    olderMedia: countBy(dated.filter(({ ad }) => ages.get(ad) >= 7), (ad) => [reportFormat(ad.mediaType)]) };
}

export function compareObservations(newer, older) {
  if (!sameSearch(newer.session.context, older.session.context)) return null;
  const before = new Map(older.rows.map(({ ad }) => [ad.id, ad]));
  const after = new Map(newer.rows.map(({ ad }) => [ad.id, ad]));
  return { newlyObserved: [...after.keys()].filter((id) => !before.has(id)),
    notObserved: [...before.keys()].filter((id) => !after.has(id)),
    reportedStatusChanges: [...after.values()].filter((ad) => ad.active !== null && before.has(ad.id) &&
      before.get(ad.id).active !== null && before.get(ad.id).active !== ad.active).map((ad) => ad.id) };
}
