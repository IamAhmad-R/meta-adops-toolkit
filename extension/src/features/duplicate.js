import { fetchAd, fetchCreative, createCreative, setAdCreative, createDuplicateAd } from '../lib/api.js';
import { getSyncSettings } from '../config.js';
import { mapLimit } from '../lib/pool.js';
import { convertCarousel, isConvertibleCarousel, cardCountError } from './carousel.js';

export async function convertCarousels(adIds, selectedPlacementIds, onProgress, onSkipPrompt) {
  const results = [];

  for (let index = 0; index < adIds.length; index += 1) {
    const adId = adIds[index];
    onProgress?.(index + 1, adIds.length, adId);
    let sourceCreativeId = null;
    let newCreativeId = null;
    try {
      const { creative } = await fetchCreative(adId);
      sourceCreativeId = creative.id || null;

      if (!isConvertibleCarousel(creative)) {
        const skip = await onSkipPrompt?.(adId, cardCountError(creative));
        if (skip) {
          results.push({ adId, success: false, skipped: true, error: 'Not a carousel ad — skipped.' });
          continue;
        }
        throw new Error('Conversion cancelled.');
      }

      const payload = convertCarousel(creative, selectedPlacementIds);
      newCreativeId = await createCreative(creative.account_id, payload);
      await setAdCreative(adId, newCreativeId);
      results.push({ adId, success: true, outcome: 'applied', sourceCreativeId, newCreativeId, attachment: 'applied' });
    } catch (error) {
      if (error.message === 'Conversion cancelled.') throw error;
      results.push({ adId, success: false, error: error.message,
        outcome: newCreativeId ? 'partial' : (error.outcome || 'failed'), sourceCreativeId, newCreativeId,
        attachment: newCreativeId ? (error.outcome || 'failed') : 'not-attempted' });
    }
  }

  return results;
}

const ALLOWED_TRACKING_TYPES = ['offsite_conversion', 'offline_conversion'];

export function filterTrackingSpecs(specs) {
  if (!Array.isArray(specs)) return [];
  return specs
    .map((spec) => {
      const allowed = (spec['action.type'] || []).filter((type) => ALLOWED_TRACKING_TYPES.includes(type));
      if (!allowed.length) return null;
      return { ...spec, 'action.type': allowed };
    })
    .filter(Boolean);
}

export async function previewCarousels(adIds, placementIds) {
  const rows = [];
  for (const adId of adIds) {
    try {
      const { creative } = await fetchCreative(adId);
      const { asset_feed_spec: feed } = convertCarousel(creative, placementIds);
      rows.push({ adId, success: true, placements: feed.carousels.length,
        media: feed.videos ? 'video' : 'image', assets: (feed.videos ?? feed.images).length });
    } catch (error) {
      rows.push({ adId, success: false, error: error.message });
    }
  }
  return rows;
}

export async function duplicateAds(sourceAdIds, targetAdsetIds, onProgress, { accountId, confirmPartial } = {}) {
  const settings = await getSyncSettings();
  const sources = [];

  for (const sourceAdId of new Set(sourceAdIds)) {
    try {
      const source = await fetchAd(sourceAdId);
      if (source?.id !== sourceAdId || !source.account_id || !source.creative?.id ||
          (accountId && source.account_id !== accountId)) {
        throw new Error('The source ad or its creative is unavailable for the selected account.');
      }
      sources.push({ sourceAdId, source });
    } catch (error) {
      sources.push({ sourceAdId, success: false, outcome: 'failed', stage: 'preflight', error: error.message });
    }
  }

  const targets = [...new Set(targetAdsetIds)];
  const eligible = sources.filter(({ source }) => source).map(({ sourceAdId }) => sourceAdId);
  const unavailable = sources.filter(({ source }) => !source);
  if (!eligible.length) return unavailable;
  if (unavailable.length && !await confirmPartial?.({ eligible, unavailable, targets })) {
    return sources.map(({ source, ...row }) => source ? { ...row, success: false, outcome: 'skipped',
      error: 'Skipped because the reduced plan was not confirmed.' } : row);
  }

  const pairs = sources.flatMap((entry) => entry.source ? targets.map((adsetId) => ({ ...entry, adsetId })) : [entry]);
  let done = 0;
  return mapLimit(pairs, settings.concurrency, async ({ source, ...entry }) => {
    let row = entry;
    if (!source) {
      onProgress?.(++done, pairs.length);
      return row;
    }
    try {
      const newAdId = await createDuplicateAd({
        targetAdsetId: entry.adsetId,
        accountId: source.account_id,
        sourceAd: source,
        trackingSpecs: filterTrackingSpecs(source.tracking_specs),
      });
      row = { ...entry, success: true, outcome: 'applied', newAdId };
    } catch (error) {
      row = {
        ...entry,
        success: false,
        error: error.message,
        outcome: error.outcome || 'failed',
      };
    }

    onProgress?.(++done, pairs.length);
    return row;
  });
}
