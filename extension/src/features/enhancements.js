import { ENHANCEMENTS } from '../enhancements.js';
import { call, createCreative, setAdCreative } from '../lib/api.js';

// The preservation fields require the v27 schema. Never fall back to a
// version that cannot report those fields before submitting a replacement.
const GRAPH_VERSION = 'v27.0';
const writable = [
  'actor_id', 'ad_disclaimer_spec', 'adlabels', 'applink_treatment', 'asset_feed_spec', 'authorization_category',
  'body', 'branded_content', 'branded_content_sponsor_page_id', 'bundle_folder_id', 'call_to_action', 'categorization_criteria',
  'category_media_source', 'contextual_multi_ads', 'creative_sourcing_spec', 'degrees_of_freedom_spec', 'destination_set_id',
  'destination_spec', 'dynamic_ad_voice', 'enable_launch_instant_app', 'existing_post_title', 'facebook_branded_content',
  'format_transformation_spec', 'generative_asset_spec', 'image_crops', 'image_hash', 'image_url', 'instagram_branded_content',
  'instagram_user_id', 'interactive_components_spec', 'link_og_id', 'link_url', 'marketing_message_structured_spec',
  'media_sourcing_spec', 'name', 'object_id', 'object_story_id', 'object_story_spec', 'object_type', 'object_url',
  'omnichannel_link_spec', 'page_welcome_message', 'place_page_set_id', 'platform_customizations', 'playable_asset_id',
  'portrait_customizations', 'product_set_id', 'product_suggestion_settings', 'recommender_settings',
  'regional_regulation_disclaimer_spec', 'source_facebook_post_id', 'source_instagram_media_id', 'source_threads_media_id',
  'template_url', 'template_url_spec', 'thumbnail_url', 'title', 'url_tags', 'use_page_actor_override', 'wamo_whatsapp_identity_spec',
];
const identity = ['effective_object_story_id', 'effective_instagram_media_id'];
const unsupported = ['photo_album_source_object_story_id', 'messenger_sponsored_message', 'collaborative_ads_lsb_image_bank_id', 'enable_direct_install'];
const creativeFields = ['id', 'account_id', ...identity, ...writable, ...unsupported].join(',');
// Start with the Ad fields already used in v2.7.1. Add only delivery,
// membership and freshness data needed for the guarded replacement.
const adFields = [
  'id', 'account_id', 'name', 'status', 'tracking_specs',
  'adset_id', 'campaign_id', 'configured_status', 'effective_status',
];
const adReadFields = [...adFields, 'updated_time', 'creative{id}'].join(',');
const adSnapshotVersion = 2;
export const ENHANCEMENT_RECEIPT_PREFIX = 'enhancementReceipt:';
const receiptKey = (id) => ENHANCEMENT_RECEIPT_PREFIX + id;
export const ENHANCEMENT_HISTORY_PREFIX = 'enhancementHistory:';
const numericId = (id) => typeof id === 'string' && /^\d{1,30}$/.test(id);
const postId = (id) => typeof id === 'string' && /^\d+_\d+$/.test(id);
const owns = (obj, key) => Object.hasOwn(obj, key);
const allowed = new Set([...writable, ...identity, ...unsupported, 'id', 'account_id']);
const select = (object, keys) => Object.fromEntries(keys.filter(key => owns(object, key)).map(key => [key, object[key]]));
const stable = (value) => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
const equal = (a, b) => stable(a) === stable(b);

async function digest(value) {
  const data = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stable(value)));
  return Array.from(new Uint8Array(data), n => n.toString(16).padStart(2, '0')).join('');
}

export function buildEnhancementChange(source, settings) {
  if (Object.keys(source).some(key => !allowed.has(key)) || unsupported.some(key => source[key])) {
    throw new Error('This creative has configuration the tool cannot safely reproduce.');
  }

  const expected = structuredClone(select(source, [...writable, ...identity]));
  const changes = [];
  const setOptOut = (config, property, label) => {
    if (config?.[property] !== 'OPT_IN') return;
    config[property] = 'OPT_OUT';
    changes.push({ label, before: 'OPT_IN', after: 'OPT_OUT' });
  };
  const features = expected.degrees_of_freedom_spec?.creative_features_spec;
  const managed = new Set();
  for (const { key, when } of ENHANCEMENTS) {
    if (when === 'never' || (when === 'has_product_set' && !source.product_set_id) ||
        (key === 'product_browsing' && !settings.pdProductBrowsing)) continue;
    managed.add(key);
    setOptOut(features?.[key], 'enroll_status', key);
  }
  const unchanged = Object.entries(features || {}).filter(([key, config]) =>
    config?.enroll_status === 'OPT_IN' && !managed.has(key)).map(([key]) => key);
  const destination = expected.destination_spec;
  const website = destination?.website?.optimization;
  const browsing = destination?.native_commerce_experience?.product_browsing;
  if (settings.pdOptimizeWebsiteDestination) setOptOut(website, 'status', 'Optimise website destination');
  else if (website?.status === 'OPT_IN') unchanged.push('Optimise website destination');
  if (settings.pdProductBrowsing) setOptOut(browsing, 'enroll_status', 'Native-commerce product browsing');
  else if (browsing?.enroll_status === 'OPT_IN') unchanged.push('Native-commerce product browsing');
  if (expected.asset_feed_spec?.call_ads_configuration) unchanged.push('Browser add-ons');
  if (!changes.length) return { changes, unchanged };

  const payload = select(expected, writable);
  // v2.7.1 used the full authored story for asset feeds, instead of
  // sending an existing post reference alongside the feed.
  const existingPost = settings.preserveSocialProof && !source.asset_feed_spec &&
    (source.object_story_id || source.effective_object_story_id);
  if (postId(existingPost)) {
    payload.object_story_id = existingPost;
    delete payload.object_story_spec;
    expected.object_story_id = existingPost;
    return { changes, unchanged, payload, expected, newPost: false };
  }

  if (!numericId(source.object_story_spec?.page_id)) {
    throw new Error('Meta did not return a complete story configuration for creating a new post.');
  }
  delete payload.object_story_id;
  delete expected.object_story_id;
  delete expected.effective_object_story_id;
  return { changes, unchanged, payload, expected, newPost: true };
}

const editableStatuses = new Set(['ACTIVE', 'PAUSED']);
const deliveryStatuses = new Set(['ACTIVE', 'PAUSED', 'ADSET_PAUSED', 'CAMPAIGN_PAUSED',
  'PENDING_REVIEW', 'PREAPPROVED', 'IN_PROCESS', 'WITH_ISSUES', 'DISAPPROVED', 'PENDING_BILLING_INFO']);

function eligibleDelivery(ad) {
  return editableStatuses.has(ad.status) && editableStatuses.has(ad.configured_status) &&
    deliveryStatuses.has(ad.effective_status);
}

async function readAd(adId, accountId) {
  const ad = await call(`${adId}?fields=${adReadFields}`, { version: GRAPH_VERSION });
  if (ad.id !== adId || ad.account_id !== accountId || !numericId(ad.adset_id) ||
      !numericId(ad.campaign_id) || !numericId(ad.creative?.id)) {
    throw new Error('Could not verify the ad, account, campaign, ad set and current creative.');
  }
  return select(ad, [...adFields, 'updated_time', 'creative']);
}

async function readPreviewLink(adId) {
  try {
    const { preview_shareable_link: preview } = await call(`${adId}?fields=preview_shareable_link`, { version: GRAPH_VERSION, retry: false });
    if (typeof preview !== 'string' || preview.length >= 4096) return;
    const url = new URL(preview);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
        /(?:^|\.)facebook\.com$/.test(url.hostname)) return url.href;
  } catch { /* An unavailable preview link does not affect eligibility. */ }
}

async function readCreative(id, accountId) {
  const creative = await call(`${id}?fields=${creativeFields}`, { version: GRAPH_VERSION });
  if (creative.id !== id || creative.account_id !== accountId || Object.keys(creative).some(key => !allowed.has(key)) ||
      unsupported.some(key => creative[key])) {
    throw new Error('Could not verify the creative identity or configuration.');
  }
  return creative;
}

function comparableCreative(creative, newPost) {
  return select(creative, newPost ? writable.filter(key => key !== 'object_story_id') : [...writable, ...identity]);
}

function reusesOriginalPost(creative, originalPostIds) {
  return originalPostIds.some(id => id === creative.object_story_id || id === creative.effective_object_story_id);
}

async function inspectAd(adId, accountId) {
  const ad = await readAd(adId, accountId);
  const creative = await readCreative(ad.creative.id, accountId);
  return { ad, creative };
}

async function receiptFor(id) {
  const key = receiptKey(id);
  return (await chrome.storage.local.get(key))[key];
}

function saveReceipt(receipt, prior) {
  const values = { [receiptKey(receipt.adId)]: receipt };
  if (prior?.attemptId) values[ENHANCEMENT_HISTORY_PREFIX + prior.attemptId] = prior;
  return chrome.storage.local.set(values);
}

function isUnresolved(receipt) {
  return receipt && !['succeeded', 'failed'].includes(receipt.outcome);
}

export async function reviewEnhancements(adIds, accountId, settings) {
  const rows = [];
  const entries = [];
  for (const adId of new Set(adIds)) {
    const row = { adId };
    rows.push(row);
    try {
      const ad = await readAd(adId, accountId);
      Object.assign(row, { name: ad.name, configuredStatus: ad.configured_status, effectiveStatus: ad.effective_status,
        sourceCreativeId: ad.creative.id });
      const receipt = await receiptFor(adId);
      if (isUnresolved(receipt)) {
        row.error = 'A previous attempt needs recovery. Use Check saved attempts.';
        continue;
      }
      if (!eligibleDelivery(ad)) {
        row.error = 'Meta must report the ad as active or paused and return a recognized delivery status before it can be changed.';
        continue;
      }
      const creative = await readCreative(ad.creative.id, accountId);
      const change = buildEnhancementChange(creative, settings);
      Object.assign(row, { changes: change.changes, unchanged: change.unchanged, newPost: change.newPost });
      if (!change.changes.length) {
        row.error = 'No supported, explicitly enabled enhancements were found.';
        continue;
      }
      const preview = await readPreviewLink(adId);
      if (preview) row.preview = preview;
      row.eligible = true;
      entries.push({ ad, creative, change });
    } catch (error) {
      row.error = error.message;
    }
  }
  return { rows, entries };
}

async function recheck(entry, accountId) {
  const { ad, creative } = await inspectAd(entry.ad.id, accountId);
  if (!eligibleDelivery(ad) || !equal(entry.ad, ad) || !equal(entry.creative, creative)) {
    throw new Error('Delivery status, ad settings or creative changed after review. Review again before editing.');
  }
}

async function recheckBeforeSubmission(entry, accountId, check) {
  const ad = await readAd(entry.ad.id, accountId);
  if (!eligibleDelivery(ad) || !equal(entry.ad, ad)) {
    throw new Error('Delivery status, ad settings or creative changed before submission. Review again before editing.');
  }
  await check();
}

async function verifyAssociation(receipt, outcome) {
  try {
    const ad = await readAd(receipt.adId, receipt.accountId);
    if (ad.creative.id !== receipt.newCreativeId) return {
      outcome: outcome === 'unknown' || ad.creative.id !== receipt.sourceCreativeId ? 'unknown' : 'partial',
      observedCreativeId: ad.creative.id,
      note: 'Meta currently shows a different creative on the ad. Review it before making another change.',
    };
    if (receipt.adSnapshotVersion !== adSnapshotVersion) return {
      outcome: 'partial', observedCreativeId: ad.creative.id,
      note: 'The saved replacement is attached. Its earlier ad settings snapshot cannot be verified with the current API fields. Review both creative IDs in Ads Manager before taking further action.',
    };
    const creative = await readCreative(receipt.newCreativeId, receipt.accountId);
    if ((receipt.newPost && reusesOriginalPost(creative, receipt.sourcePostIds || [receipt.sourcePostId].filter(Boolean))) ||
        !eligibleDelivery(ad) || receipt.adDigest !== await digest(select(ad, adFields)) ||
        receipt.creativeDigest !== await digest(comparableCreative(creative, receipt.newPost))) {
      return { outcome: 'partial', observedCreativeId: ad.creative.id,
        note: 'The new creative is attached, but delivery status, the opt-outs or other settings did not match the reviewed state.' };
    }
    return { outcome: 'succeeded', observedCreativeId: ad.creative.id, verified: true,
      note: 'Meta readback confirmed the replacement, opt-outs and reviewed ad settings.' };
  } catch {
    return { outcome: outcome === 'failed' ? 'partial' : 'unknown',
      note: 'Meta readback was unavailable. Use Check saved attempts or inspect the ad in Ads Manager.' };
  }
}

async function prepareReceipt(entry, accountId) {
  return {
    attemptId: crypto.randomUUID(), at: new Date().toISOString(), adId: entry.ad.id, name: entry.ad.name, accountId,
    sourceCreativeId: entry.creative.id, sourcePostId: entry.creative.effective_object_story_id || entry.creative.object_story_id || null,
    sourcePostIds: [entry.creative.object_story_id, entry.creative.effective_object_story_id].filter(postId),
    newCreativeId: null, newPost: entry.change.newPost, changes: entry.change.changes,
    adSnapshotVersion, adDigest: await digest(select(entry.ad, adFields)), creativeDigest: await digest(entry.change.expected),
    verified: false, attachment: 'not-attempted', stage: 'creating', outcome: 'unknown',
  };
}

const publicReceipt = ({ adSnapshotVersion, adDigest, creativeDigest, sourcePostIds, ...receipt }) => receipt;

async function applyEntry(entry, accountId, check) {
  const adId = entry.ad.id;
  let receipt;
  try {
    await check();
    const prior = await receiptFor(adId);
    if (isUnresolved(prior)) throw new Error('A previous attempt needs recovery.');
    await recheck(entry, accountId);
    await check();
    receipt = await prepareReceipt(entry, accountId);
    await saveReceipt(receipt, prior); // If durable storage is unavailable, do not send a write.
  } catch (error) {
    return { adId, sourceCreativeId: entry.creative.id, outcome: 'failed', note: error.message };
  }

  try {
    return await applyRecordedEntry(entry, receipt, check);
  } catch {
    // The last durable phase still blocks resubmission. Report IDs received in
    // this worker even if the subsequent local write failed.
    return { ...publicReceipt(receipt), outcome: 'unknown', verified: false,
      note: 'The latest receipt could not be stored. Copy these IDs and use Check saved attempts before another change.' };
  }
}

async function applyRecordedEntry(entry, receipt, check) {
  const { adId, accountId } = receipt;
  try {
    await recheckBeforeSubmission(entry, accountId, check);
    const id = await createCreative(accountId, entry.change.payload, GRAPH_VERSION);
    if (!numericId(id)) throw Object.assign(new Error('Meta returned an unusable creative ID.'), { outcome: 'unknown' });
    receipt.newCreativeId = id;
  } catch (error) {
    Object.assign(receipt, { outcome: error.outcome || 'failed', stage: 'finished', note: error.message });
    await saveReceipt(receipt);
    return publicReceipt(receipt);
  }
  if (receipt.newCreativeId === receipt.sourceCreativeId) {
    Object.assign(receipt, { outcome: 'failed', stage: 'finished',
      note: 'Meta returned the original creative. No association was submitted.' });
    await saveReceipt(receipt);
    return publicReceipt(receipt);
  }

  Object.assign(receipt, { outcome: 'partial', stage: 'created' });
  await saveReceipt(receipt);
  try {
    const replacement = await readCreative(receipt.newCreativeId, accountId);
    if ((receipt.newPost && reusesOriginalPost(replacement, receipt.sourcePostIds)) ||
        !equal(comparableCreative(replacement, receipt.newPost), entry.change.expected)) {
      throw new Error('The new creative did not match the reviewed settings. The ad was left on its original creative.');
    }
    await recheck(entry, accountId);
    await check();
  } catch (error) {
    receipt.note = error.message;
    await saveReceipt(receipt);
    return publicReceipt(receipt);
  }

  Object.assign(receipt, { stage: 'attaching', outcome: 'unknown', attachment: 'unknown' });
  await saveReceipt(receipt);
  try {
    await recheckBeforeSubmission(entry, accountId, check);
  } catch (error) {
    Object.assign(receipt, { stage: 'finished', outcome: 'partial', attachment: 'not-attempted', note: error.message });
    await saveReceipt(receipt);
    return publicReceipt(receipt);
  }
  try {
    await setAdCreative(adId, receipt.newCreativeId, GRAPH_VERSION);
    receipt.attachment = 'accepted';
  } catch (error) {
    receipt.attachment = error.outcome || 'failed';
    receipt.note = error.message;
  }
  const verification = await verifyAssociation(receipt, receipt.attachment);
  Object.assign(receipt, verification, { stage: 'finished' });
  await saveReceipt(receipt);
  return publicReceipt(receipt);
}

export async function applyEnhancements(entries, accountId, check) {
  const results = [];
  for (const entry of entries) results.push(await applyEntry(entry, accountId, check));
  return results;
}

export async function checkEnhancementReceipts(adIds, accountId) {
  const results = [];
  for (const adId of new Set(adIds)) {
    const receipt = await receiptFor(adId);
    if (!receipt || receipt.accountId !== accountId) continue;
    if (receipt.newCreativeId && isUnresolved(receipt)) {
      const checked = await verifyAssociation(receipt, receipt.outcome);
      Object.assign(receipt, checked);
      await saveReceipt(receipt);
    } else if (!receipt.newCreativeId && isUnresolved(receipt)) {
      try {
        receipt.observedCreativeId = (await readAd(adId, accountId)).creative.id;
      } catch { /* The last saved receipt remains available. */ }
      receipt.note = 'Creation was not confirmed. Check the ad and account creative library in Ads Manager. This tool will not submit it again.';
    }
    results.push(publicReceipt(receipt));
  }
  return results;
}
