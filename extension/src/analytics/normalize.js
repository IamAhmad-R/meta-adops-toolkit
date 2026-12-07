export const LIMITS = Object.freeze({ 100: 'Quick Research', 500: 'Standard Research', 1000: 'Deep Research' });
export const MEDIA = ['Image', 'Video', 'Carousel', 'Mixed', 'Other or unknown'];
export const reportFormat = (value) => MEDIA.includes(value) ? value : MEDIA.at(-1);
export const DAY = 86400000;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export function validLimit(value) {
  return Number.isInteger(value) && Object.hasOwn(LIMITS, value);
}

const id = (value) => typeof value === 'string' && /^\d{1,30}$/.test(value) ? value : null;
const clean = (value, size = 12000) => typeof value === 'string' && value.trim() ? value.trim().slice(0, size) : null;
export const textKey = (value) => value?.normalize('NFC').replace(/[\u00ad\u200b\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim() || '';

export const ctaKey = (value) => typeof value === 'string' ? textKey(value).toLowerCase() : '';
const ctaLabels = new Map(['Learn more', 'Shop now', 'Buy now', 'Order now', 'Sign up', 'Get offer',
  'Contact us', 'Download', 'Apply now', 'Book now', 'Send message', 'Watch more', 'See more', 'See ad details']
  .map((label) => [ctaKey(label), label]));
export const ctaLabel = (value) => ctaLabels.get(ctaKey(value)) ?? clean(value, 80);

export function calendarDate(value) {
  const input = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:$|[T ])/u.test(value) ? value.slice(0, 10) : null;
  if (!input) return null;
  const timestamp = Date.parse(input);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === input ? input : null;
}

export function daysSince(date, now = Date.now()) {
  return date ? Math.floor(now / DAY) - Date.parse(date) / DAY : null;
}

export function destination(value) {
  if (typeof value !== 'string' || value.length > 4096) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|msclkid|access_token|authorization|api_key|client_secret)$/i.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}

function preview(value) {
  if (typeof value !== 'string' || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      /(?:^|\.)(?:fbcdn\.net|fbsbx\.com|cdninstagram\.com)$/.test(url.hostname) &&
      ![...url.searchParams.keys()].some((key) => /token|authorization|secret/i.test(key))) return url.href;
  } catch { /* Unknown preview */ }
  return null;
}

function variant(value) {
  const media = ['Image', 'Video'].find((kind) => kind.toLowerCase() === clean(value?.type, 30)?.toLowerCase());
  const url = media ? preview(value.url) : null;
  if (!url) return null;
  return { type: media, url, poster: preview(value.poster) };
}

const strings = (input) => Array.isArray(input) ? input.slice(0, 20).map((item) => clean(item, 60)) : [];
const texts = (items, primary) => [...new Set([
  primary, ...(Array.isArray(items) ? items.slice(0, 24).map((item) => clean(item)) : []),
].filter(Boolean))];

export function normalizeAd(raw, provenance = 'user-file') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const libraryId = id(raw.id ?? raw.ad_archive_id);
  if (!libraryId) return null;
  const assets = Array.isArray(raw.assets) ? raw.assets.slice(0, 24).map(variant).filter(Boolean) : [];
  const media = MEDIA.find((kind) => kind.toLowerCase() === clean(raw.mediaType, 30)?.toLowerCase());
  const active = raw.active === true || raw.active === false ? raw.active : null;
  const copies = texts(raw.ad_creative_bodies ?? raw.copies, clean(raw.primaryText));
  const headlines = texts(raw.ad_creative_link_titles ?? raw.headlines, clean(raw.headline));
  const descriptions = texts(raw.ad_creative_link_descriptions ?? raw.descriptions, clean(raw.description));
  return { id: libraryId, pageId: id(raw.pageId ?? raw.page_id), advertiser: clean(raw.advertiser ?? raw.page_name, 300),
    primaryText: copies[0] || null, headline: headlines[0] || null, description: descriptions[0] || null,
    copies, headlines, descriptions, cta: ctaLabel(raw.cta), mediaType: media || MEDIA[4], assets,
    destination: destination(raw.destination), start: calendarDate(raw.start ?? raw.ad_delivery_start_time),
    end: calendarDate(raw.end ?? raw.ad_delivery_stop_time), active,
    platforms: [...new Set(strings(raw.platforms ?? raw.publisher_platforms).filter(Boolean)
      .map((platform) => platform.replace(/_/g, ' ').toLowerCase()))],
    repetition: Number.isSafeInteger(raw.repetition) && raw.repetition >= 1 ? raw.repetition : null,
    provenance };
}

export function parseAdFile(input) {
  const doc = JSON.parse(input);
  const records = Array.isArray(doc) ? doc : doc?.data;
  if (!Array.isArray(records)) throw new Error('Choose a JSON array or an Ad Library API export with a data array.');
  const reportedCount = Number.isSafeInteger(doc?.reportedCount) && doc.reportedCount >= 0 ? doc.reportedCount : null;
  return { records, context: typeof doc?.sourceUrl === 'string' && doc.sourceUrl.length <= 8192 ? doc.sourceUrl : null, reportedCount };
}
