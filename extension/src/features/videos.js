// Lists the videos of selected ads as "<n> purchases - <ad name>.mp4". GET only.
// The count comes first so sorting a folder by name also sorts by purchases.
import { call } from '../lib/api.js';
import { mapLimit } from '../lib/pool.js';
import { CREATIVE_FIELDS } from '../config.js';
import { i as isMetaMediaUrl } from '../../vendor/adlibrary/assets/media-url-52q1tXKp.js';

const PRESETS = Object.freeze({
  maximum: 'lifetime',
  today: 'today',
  yesterday: 'yesterday',
  last_7d: 'last 7 days',
  last_14d: 'last 14 days',
  last_30d: 'last 30 days',
  last_90d: 'last 90 days',
  this_month: 'this month',
  last_month: 'last month',
});

const CHUNK = 50;
const PARALLEL = 3;
const numericId = (value) => /^\d{1,30}$/.test(String(value ?? ''));

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

// A period is a preset name or an inclusive "since_until" pair of days.
export function isPurchasePeriod(value) {
  if (typeof value !== 'string') return false;
  if (Object.hasOwn(PRESETS, value)) return true;
  const days = value.split('_');
  return days.length === 2 && days.every(isDay) && days[0] <= days[1];
}

export function periodLabel(period) {
  return PRESETS[period] || [...new Set(period.split('_'))].join(' to ');
}

// Reads the window selected in Ads Manager, such as date=2026-12-01_2026-12-08,last_7d.
// The URL's end day is exclusive: a lifetime window viewed today ends tomorrow.
export function periodFromUrl(value) {
  let params;
  try { params = new URL(value).searchParams; } catch { return null; }
  const parts = (params.get('date') || params.get('insights_date') || '').split(',');
  const preset = parts.find((part) => Object.hasOwn(PRESETS, part));
  if (preset) return preset;
  const [since, end] = parts[0].split('_');
  if (!isDay(since || '') || !isDay(end || '')) return null;
  const period = `${since}_${new Date(Date.parse(end) - 86400000).toISOString().slice(0, 10)}`;
  return isPurchasePeriod(period) ? period : null;
}

// The first source that lists videos describes the ad; later ones repeat it.
export function creativeVideoIds(creative) {
  const story = creative?.object_story_spec;
  const sources = [
    creative?.asset_feed_spec?.videos?.map((video) => video?.video_id),
    [...(story?.link_data?.child_attachments || []), ...(story?.template_data?.child_attachments || [])]
      .map((card) => card?.video_id),
    [story?.video_data?.video_id],
    [creative?.video_id],
  ];
  for (const source of sources) {
    const ids = [...new Set((source || []).filter(numericId).map(String))];
    if (ids.length) return ids;
  }
  return [];
}

export function purchaseCount(actions) {
  for (const type of ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase']) {
    const action = Array.isArray(actions) ? actions.find((item) => item?.action_type === type) : null;
    const count = Number(action?.value);
    if (action && Number.isFinite(count) && count >= 0) return count;
  }
  return 0;
}

export function videoFilename(name, purchases, index = 0) {
  // File systems reject path separators, control and most invisible format characters.
  const clean = [...String(name || '').replace(/[<>:"/\\|?*~\p{Cc}\p{Cs}]|(?![\u200c\u200d])\p{Cf}/gu, ' ')
    .replace(/\s+/g, ' ')].slice(0, 120).join('').replace(/^[\s.]+|[\s.]+$/g, '') || 'Unnamed ad';
  const count = purchases === null ? 'purchases unavailable' : `${purchases} purchase${purchases === 1 ? '' : 's'}`;
  return `${count} - ${clean}${index ? ` (video ${index + 1})` : ''}.mp4`;
}

function chunks(items) {
  return Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, index) => items.slice(index * CHUNK, (index + 1) * CHUNK));
}

async function readAds(adIds) {
  const ads = new Map();
  const errors = new Map();
  const fields = `id,name,account_id,creative{video_id,${CREATIVE_FIELDS}}`;
  await mapLimit(chunks(adIds), PARALLEL, async (chunk) => {
    try {
      const data = await call(`?ids=${chunk.join(',')}&fields=${fields}`);
      for (const id of chunk) {
        if (data[id]?.id === id) ads.set(id, data[id]);
        else errors.set(id, 'Meta did not return this ad.');
      }
    } catch (error) {
      for (const id of chunk) errors.set(id, error.message);
    }
  });
  return { ads, errors };
}

// An ad missing from a successful report had no results in the period. A failed
// report leaves its ads out, so an unknown count is never shown as zero.
async function readPurchases(ads, period) {
  const accounts = new Map();
  for (const ad of ads) {
    if (!numericId(ad.account_id)) continue;
    accounts.set(ad.account_id, [...(accounts.get(ad.account_id) || []), ad.id]);
  }
  const requests = [...accounts].flatMap(([account, ids]) => chunks(ids).map((chunk) => ({ account, chunk })));
  const purchases = new Map();
  const [since, until] = period.split('_');
  const range = Object.hasOwn(PRESETS, period) ? { date_preset: period } : { time_range: JSON.stringify({ since, until }) };
  await mapLimit(requests, PARALLEL, async ({ account, chunk }) => {
    const params = new URLSearchParams({ level: 'ad', fields: 'ad_id,actions', ...range,
      use_unified_attribution_setting: 'true', limit: '100',
      filtering: JSON.stringify([{ field: 'ad.id', operator: 'IN', value: chunk }]) });
    try {
      const { data } = await call(`act_${account}/insights?${params}`);
      if (!Array.isArray(data)) return;
      const rows = new Map(data.map((row) => [row.ad_id, row]));
      for (const id of chunk) purchases.set(id, purchaseCount(rows.get(id)?.actions));
    } catch { /* The filename states that purchases are unavailable. */ }
  });
  return purchases;
}

async function videoSource(videoId) {
  const video = await call(`${videoId}?fields=source`);
  if (!video.source) throw new Error('Meta did not share this video file. You may need access to the Page that owns it.');
  if (!isMetaMediaUrl(video.source)) throw new Error('Meta returned an unexpected video address.');
  return video.source;
}

// Lists one row per video. The Save videos page writes the rows marked ready.
export async function prepareAdVideos(adIds, period) {
  const { ads, errors } = await readAds(adIds);
  const jobs = [];
  const rows = [];
  for (const adId of adIds) {
    const ad = ads.get(adId);
    const name = ad?.name || '';
    if (!ad) { rows.push({ adId, name, outcome: 'failed', error: errors.get(adId) }); continue; }
    const videos = creativeVideoIds(ad.creative);
    if (!videos.length) rows.push({ adId, name, outcome: 'no-video' });
    videos.forEach((videoId, index) => jobs.push({ ad, videoId, index }));
  }
  const purchases = await readPurchases(new Set(jobs.map(({ ad }) => ad)), period);
  const files = await mapLimit(jobs, PARALLEL, async ({ ad, videoId, index }) => {
    const count = purchases.get(ad.id) ?? null;
    const row = { adId: ad.id, name: ad.name || '', videoId, purchases: count, filename: videoFilename(ad.name, count, index) };
    try { return { ...row, outcome: 'ready', url: await videoSource(videoId) }; }
    catch (error) { return { ...row, outcome: 'failed', error: error.message }; }
  });
  // Most purchases first; unknown counts last.
  files.sort((a, b) => (b.purchases ?? -1) - (a.purchases ?? -1));
  return [...files, ...rows];
}
