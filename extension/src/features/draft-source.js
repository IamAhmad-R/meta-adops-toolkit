import '../content/draft-core.js';
import { call } from '../lib/api.js';
import { CREATIVE_FIELDS } from '../config.js';

// This is the only Graph capability exposed to draft mode: GET source data.
// Rebuild pagination URLs ourselves; never follow paging.next with its token.
export async function readDraftSource(context, check = () => {}) {
  if (!/^\d+$/.test(context.adsetId) || !/^\d+$/.test(context.accountId)) {
    throw new Error('Invalid source selection.');
  }
  await check();
  const adset = await call(`${context.adsetId}?fields=id,name,account_id,campaign_id,is_dynamic_creative`);
  const ads = [];
  const cursors = new Set();
  let after = null;
  do {
    await check();
    const endpoint = `${context.adsetId}/ads?fields=id,name,account_id,adset_id,creative{${CREATIVE_FIELDS},object_type}&limit=100` +
      (after ? `&after=${encodeURIComponent(after)}` : '');
    const page = await call(endpoint);
    if (!Array.isArray(page?.data)) throw new Error('Source ads could not be read.');
    ads.push(...page.data);
    if (!page.paging?.next) break;
    after = page.paging?.cursors?.after;
    if (typeof after !== 'string' || !after || cursors.has(after)) throw new Error('Source pagination is incomplete.');
    cursors.add(after);
  } while (after);
  await check();
  try { return globalThis.AMHDraft.captureSource(context, adset, ads); }
  catch (error) {
    error.draftSafe = true;
    error.sourceRows = ads.map((ad) => {
      const story = typeof ad.creative?.effective_object_story_id === 'string' &&
        /^\d+_\d+$/.test(ad.creative.effective_object_story_id) ? ad.creative.effective_object_story_id : '';
      let reason = '';
      try { globalThis.AMHDraft.captureSource(context, adset, [ad]); }
      catch (invalid) { reason = invalid.message; }
      return { sourceAdId: typeof ad.id === 'string' && /^\d+$/.test(ad.id) ? ad.id : '(invalid ID)',
        name: String(ad.name || ''), postId: story.split('_')[1] || '', pageId: story.split('_')[0] || '',
        attached: false, saved: false, draftAdId: null, error: reason };
    });
    throw error;
  }
}
