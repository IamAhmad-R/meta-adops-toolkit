import { sameSearch } from '../core/context.js';
import { DAY, MEDIA, daysSince, textKey } from './normalize.js';

export const AGE_THRESHOLDS = [7, 14, 30, 60, 90, 180, 365];

export function filterRows(rows, filters, now = Date.now()) {
  const from = filters.preset && filters.preset !== 'custom' ? Math.floor(now / DAY) - Number(filters.preset) + 1 : null;
  const query = textKey(filters.text)?.toLowerCase();
  return rows.filter(({ ad, observedAt }) => {
    if (filters.advertiser && filters.advertiser !== ad.pageId) return false;
    if (filters.media && filters.media !== ad.mediaType) return false;
    if (filters.active && filters.active !== String(ad.active)) return false;
    if (filters.platform && !ad.platforms.includes(filters.platform)) return false;
    if (filters.cta && filters.cta !== ad.cta) return false;
    if (filters.minAge && (!ad.start || daysSince(ad.start, now) < Number(filters.minAge))) return false;
    const date = filters.dateBasis === 'observed' ? new Date(observedAt).toISOString().slice(0, 10) : ad.start;
    if (from !== null && (!date || Date.parse(date) / DAY < from || Date.parse(date) > now)) return false;
    if (filters.preset === 'custom' && ((filters.from && (!date || date < filters.from)) ||
      (filters.to && (!date || date > filters.to)))) return false;
    if (!query) return true;
    return [ad.id, ad.advertiser, ad.destination, ad.cta, ...ad.copies, ...ad.headlines, ...ad.descriptions]
      .some((value) => textKey(value)?.toLowerCase().includes(query));
  });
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
  return { count: rows.length, advertisers: advertisers.size, active: active.length,
    oldest: dates[0], newest: dates.at(-1),
    long: active.filter(({ ad }) => ad.start && daysSince(ad.start, now) >= 90).length,
    recent: rows.filter(({ ad }) => ad.start && daysSince(ad.start, now) >= 0 && daysSince(ad.start, now) < 7).length };
}

export function overview(rows, now = Date.now()) {
  return { ...groupStats(rows, now), copies: adGroups(rows, 'copies').length,
    headlines: adGroups(rows, 'headlines').length, destinations: adGroups(rows, 'destination').length,
    media: countBy(rows, (ad) => [ad.mediaType]), platforms: countBy(rows, (ad) => ad.platforms.length ? ad.platforms : ['Unknown']),
    ctas: countBy(rows, (ad) => [ad.cta || 'Unknown']) };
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
      ...groupStats(matches), media: countBy(matches, (ad) => [ad.mediaType]) };
  }).sort((a, b) => b.count - a.count);
}

function creativeKey(ad) {
  if (!ad.pageId || !ad.assets.length || ad.mediaType === MEDIA[4] || ad.copies.length > 1 ||
    ad.headlines.length > 1 || ad.descriptions.length > 1) return null;
  return JSON.stringify([ad.pageId, ad.primaryText, ad.headline, ad.description, ad.cta, ad.destination, ad.mediaType,
    ad.assets.map(({ type, url }) => [type, url])]);
}

export function rankings(rows, minimum = 7, now = Date.now()) {
  const longest = rows.filter(({ ad }) => ad.active === true && ad.start && daysSince(ad.start, now) >= minimum)
    .sort((a, b) => a.ad.start.localeCompare(b.ad.start));
  const groups = new Map();
  for (const row of rows) {
    const key = creativeKey(row.ad);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const exact = [...groups.values()].filter((matches) => matches.length > 1).sort((a, b) => b.length - a.length);
  const reported = rows.filter(({ ad }) => ad.repetition > 1).sort((a, b) => b.ad.repetition - a.ad.repetition);
  const repeated = new Set([...reported, ...exact.flat()]);
  const emerging = [...repeated].filter(({ ad }) => {
    const age = daysSince(ad.start, now);
    return age !== null && age >= 0 && age < 14;
  }).sort((a, b) => b.ad.start.localeCompare(a.ad.start));
  return { longest, exact, reported, emerging };
}

export function trends(rows, now = Date.now()) {
  const dated = rows.filter(({ ad }) => ad.start && daysSince(ad.start, now) >= 0);
  const buckets = (key) => countBy(dated, (ad) => [key(ad.start)]).sort(([a], [b]) => b.localeCompare(a));
  return { daily: buckets((date) => date), weekly: buckets((date) => {
    const time = Date.parse(date);
    return new Date(time - ((new Date(time).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
  }), age: countBy(rows, (ad) => {
    const age = daysSince(ad.start, now);
    return [age === null || age < 0 ? 'Unknown' : age < 7 ? '0–6 days' : age < 30 ? '7–29 days' :
      age < 90 ? '30–89 days' : '90+ days'];
  }), recentMedia: countBy(dated.filter(({ ad }) => daysSince(ad.start, now) >= 0 &&
    daysSince(ad.start, now) < 7), (ad) => [ad.mediaType]),
  olderMedia: countBy(dated.filter(({ ad }) => daysSince(ad.start, now) >= 7), (ad) => [ad.mediaType]) };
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
