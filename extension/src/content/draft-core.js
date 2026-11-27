// Shared by the isolated content-script world and read-only source loader.
// No Graph mutations, DOM selectors, or credentials belong in this module.
(() => {
  const id = (value) => typeof value === 'string' && /^\d+$/.test(value);
  function requireThat(condition, message) {
    if (!condition) throw Object.assign(new Error(message), { draftSafe: true });
  }

  function selection(url) {
    const parsed = new URL(url);
    requireThat(/(^|\.)facebook\.com$/.test(parsed.hostname) && parsed.pathname.includes('adsmanager'),
      'Open Ads Manager first.');
    const ids = (parsed.searchParams.get('selected_adset_ids') || '').split(',');
    const accountId = parsed.searchParams.get('act');
    requireThat(ids.length === 1 && id(ids[0]) && id(accountId),
      'Select exactly one ad set in Ads Manager (a numeric selection, not a selection hash).');
    requireThat(!parsed.searchParams.get('selected_ad_ids'),
      'Switch to the Ad sets table and clear the ad selection first.');
    return { adsetId: ids[0], accountId };
  }

  // Ads Manager rewrites its URL asynchronously, so a missing selection is not
  // proof that the source changed. A *different* numeric selection still is.
  function selectionIfPresent(url) {
    try { return selection(url); } catch { return null; }
  }

  const populated = (value) => {
    if (value == null || value === false) return false;
    if (typeof value === 'string') return value.length > 0;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'object') return Object.keys(value).length > 0;
    return true;
  };

  // "Use existing post" replaces the creative with the post, so optional source
  // specs (enhancements, crops, sourcing, extra media or text variants) are not
  // carried by design. A multi-media feed is allowed but reported; only formats
  // whose post cannot represent the ad (carousel/collection/catalog) stop.
  function assetFeedInfo(spec) {
    if (!spec || typeof spec !== 'object') return { problem: null, media: 0 };
    const count = (key) => (Array.isArray(spec[key]) ? spec[key].length : 0);
    const media = count('images') + count('videos');
    const formats = Array.isArray(spec.ad_formats) ? spec.ad_formats : [];
    if (formats.some((format) => ['CAROUSEL', 'COLLECTION', 'MULTI_IMAGE', 'MULTI_VIDEO', 'CATALOG'].includes(format))) {
      return { problem: 'a multi-asset asset-feed format', media };
    }
    return { problem: null, media };
  }

  function captureSource(context, adset, ads) {
    requireThat(adset.id === context.adsetId && adset.account_id === context.accountId &&
      id(adset.campaign_id), 'The source ad set or account changed.');
    requireThat(adset.is_dynamic_creative === false,
      'Dynamic creative (or unknown dynamic-creative state) cannot be preserved as a single existing-post ad.');
    requireThat(Array.isArray(ads) && ads.length > 0, 'The source ad set has no readable ads.');
    const seen = new Set();
    const rows = ads.map((ad) => {
      requireThat(id(ad.id) && !seen.has(ad.id), 'Source ad IDs must be unique strings.');
      seen.add(ad.id);
      requireThat(ad.account_id === context.accountId && ad.adset_id === context.adsetId,
        `Ad ${ad.id}: source membership changed.`);
      const creative = ad.creative;
      requireThat(creative && id(creative.id), `Ad ${ad.id}: missing creative ID.`);
      requireThat(['SHARE', 'PHOTO', 'VIDEO', 'STATUS', 'LINK', 'DOMAIN'].includes(creative.object_type),
        `Ad ${ad.id}: missing or unsupported static-post creative type.`);
      const story = creative.effective_object_story_id;
      requireThat(typeof story === 'string' && /^\d+_\d+$/.test(story),
        `Ad ${ad.id}: missing a usable effective Facebook post ID.`);
      const [pageId, postId] = story.split('_');
      const declaredPage = creative.object_story_spec?.page_id;
      requireThat(!declaredPage || declaredPage === pageId, `Ad ${ad.id}: Page identity does not match its post.`);
      const unsupported = [
        ['product_set_id', 'catalog/product-set creative'],
        ['template_url', 'catalog template'],
        ['template_url_spec', 'catalog template'],
        ['destination_set_id', 'catalog destinations'],
      ].find(([key]) => populated(creative[key]));
      requireThat(!unsupported, `Ad ${ad.id}: ${unsupported?.[1]} cannot be preserved by this mode.`);
      const feed = assetFeedInfo(creative.asset_feed_spec);
      requireThat(!feed.problem, `Ad ${ad.id}: ${feed.problem} cannot be preserved as one existing-post ad.`);
      requireThat(!creative.object_story_spec?.link_data?.child_attachments,
        `Ad ${ad.id}: carousel creatives are not supported in draft mode v1.`);
      requireThat(!populated(creative.object_story_spec?.template_data),
        `Ad ${ad.id}: catalog template creatives are unsupported.`);
      const note = feed.media > 1
        ? `Source has ${feed.media} media assets; the draft uses only the original post.`
        : '';
      return { sourceAdId: ad.id, name: String(ad.name || ''), creativeId: creative.id,
        pageId, postId, storyId: story, note, attached: false, saved: false, draftAdId: null };
    });
    // The UI adapter matches by post + Page, never by name/order. An ambiguous
    // fingerprint cannot be safely mapped without native source-ID evidence.
    requireThat(new Set(rows.map((row) => row.storyId)).size === rows.length,
      'Multiple source ads share the same Facebook post. Draft-to-source mapping would be ambiguous; nothing duplicated.');
    return { ...context, campaignId: adset.campaign_id, name: String(adset.name || ''), rows };
  }

  function mapDrafts(source, draft) {
    requireThat(id(draft.adsetId) && draft.adsetId !== source.adsetId &&
      draft.campaignId === source.campaignId && draft.accountId === source.accountId &&
      draft.unpublished === true, 'The new unpublished ad set could not be identified.');
    requireThat(draft.ads.length === source.rows.length, 'The duplicated child-ad count does not match the source.');
    const seen = new Set();
    return source.rows.map((row) => {
      const matches = draft.ads.filter((ad) => ad.storyId === row.storyId && ad.pageId === row.pageId);
      requireThat(matches.length === 1, `Ad ${row.sourceAdId}: no unique draft matched its Page and original post.`);
      const match = matches[0];
      requireThat(id(match.id) && !source.rows.some((original) => original.sourceAdId === match.id) &&
        !seen.has(match.id) && match.unpublished === true && match.adsetId === draft.adsetId,
      `Ad ${row.sourceAdId}: child identity or unpublished state is uncertain.`);
      seen.add(match.id);
      return { ...row, draftAdId: match.id };
    });
  }

  function safeError(error) {
    // Do not echo arbitrary page text, Graph errors, URLs, or credentials.
    return error?.draftSafe === true ? error.message : 'Source read or UI operation failed. Inspect Ads Manager; session details were omitted.';
  }

  class DraftRunner {
    constructor(ui, readSource, report) {
      this.ui = ui;
      this.readSource = readSource;
      this.report = report;
      this.running = false;
      this.stopped = false;
      this.attempted = false;
    }
    stop() { this.stopped = true; }
    guard() {
      if (this.stopped) {
        const error = new Error('Stopped by you. Any created drafts were left for inspection.');
        error.draftSafe = true;
        throw error;
      }
    }
    async run() {
      requireThat(!this.running && !this.attempted, 'A draft run is already active or needs inspection.');
      this.running = true;
      this.stopped = false;
      const result = { mode: 'draft', status: 'running', phase: 'Reading source ads', rows: [],
        duplicationAttempted: false, structureVerified: false };
      const update = async (phase) => {
        result.phase = phase;
        await this.report(structuredClone(result));
      };
      try {
        await update('Reading source ads');
        this.guard();
        const source = await this.readSource();
        result.rows = source.rows;
        result.sourceAdsetId = source.adsetId;
        result.accountId = source.accountId;
        this.guard();
        await this.ui.preflight(source, () => this.guard());
        await update('Duplicating ad set');
        this.guard();
        // Persist the irreversible boundary BEFORE clicking. No retry if the
        // click's result, message channel or document subsequently disappears.
        const beforeDuplicate = async () => {
          this.guard();
          this.attempted = true;
          result.duplicationAttempted = true;
          await update('Duplicating ad set — outcome pending');
          this.guard();
        };
        const draft = await this.ui.duplicate(source, beforeDuplicate);
        try { result.rows = mapDrafts(source, draft); }
        catch (error) { error.draftSafe = true; throw error; }
        result.draftAdsetId = draft.adsetId;
        result.structureVerified = true;
        for (const [index, row] of result.rows.entries()) {
          this.guard();
          await update(`Attaching original post: ad ${index + 1} of ${result.rows.length}`);
          await this.ui.openAd(source, draft, row);
          this.guard();
          await this.ui.attachPost(row);
          row.attached = await this.ui.verifyPost(row);
          requireThat(row.attached, 'Post attachment was not verified.');
          await update('Waiting for draft save');
          this.guard();
          row.saved = await this.ui.waitSaved(row);
          requireThat(row.saved, 'Draft saving was not verified.');
          await update(`Saved ad ${index + 1} of ${result.rows.length}`);
        }
        this.guard();
        await this.ui.verifyStructure(source, draft, result.rows);
        result.status = 'completed';
        await update('Completed — saved unpublished drafts; review in Ads Manager');
      } catch (error) {
        if (error.sourceRows) result.rows = error.sourceRows;
        const partial = this.ui.partial?.();
        if (partial) {
          result.draftAdsetId = partial.adsetId;
          result.discoveredDraftAds = partial.ads;
        }
        result.status = this.stopped ? 'stopped' : result.duplicationAttempted ? 'needs-inspection' : 'stopped';
        result.error = safeError(error);
        await update(this.stopped ? 'Stopped' : result.duplicationAttempted ? 'Needs inspection' : 'Stopped before duplication');
      } finally {
        this.ui.dispose?.();
        this.running = false;
      }
      return result;
    }
  }

  // Ads Manager appends "copy" markers to duplicated names. Names are only
  // used here because the copied ads have no Graph-readable identity; a
  // duplicate source name or an unmatched copy stops the attach run.
  function normalizeAdName(value) {
    return String(value ?? '')
      .replace(/^copy of\s+/i, '')
      .replace(/\s*[-–—]?\s*(copy|duplicate)(\s*\d+)?\s*$/i, '')
      .replace(/\s*\(\s*(copy|duplicate)(\s*\d+)?\s*\)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function mapAttachments(snapshot, ads) {
    requireThat(snapshot?.rows?.length, 'No captured source posts. Capture the source ad set first.');
    const byName = new Map();
    for (const row of snapshot.rows) {
      const key = normalizeAdName(row.name);
      requireThat(key, `Source ad ${row.sourceAdId} has no name to match.`);
      requireThat(!byName.has(key), `Source ads share the name “${row.name}”. Rename them uniquely and capture again.`);
      byName.set(key, row);
    }
    const used = new Set();
    const mapped = ads.map((ad) => {
      const key = normalizeAdName(ad.name);
      const row = byName.get(key);
      requireThat(row, `Copied ad “${ad.name}” (${ad.id}) has no matching source ad.`);
      requireThat(!used.has(row.sourceAdId), `Two copied ads match source ad ${row.sourceAdId}.`);
      used.add(row.sourceAdId);
      return { ...row, storyId: row.storyId || `${row.pageId}_${row.postId}`,
        draftAdId: ad.id, draftAdsetId: ad.adsetId, attached: false, saved: false };
    });
    requireThat(mapped.length === snapshot.rows.length,
      `Selected ${mapped.length} copied ads but the source has ${snapshot.rows.length}. Select every copied ad.`);
    return mapped;
  }

  class AttachRunner {
    constructor(ui, snapshot, report) {
      this.ui = ui;
      this.snapshot = snapshot;
      this.report = report;
      this.running = false;
      this.stopped = false;
      this.done = false;
    }
    stop() { this.stopped = true; }
    guard() {
      if (this.stopped) {
        const error = new Error('Stopped by you. Any completed edits were left for inspection.');
        error.draftSafe = true;
        throw error;
      }
    }
    async run() {
      requireThat(!this.running && !this.done, 'An attach run is already active or finished.');
      this.running = true;
      this.stopped = false;
      const result = { mode: 'draft', kind: 'attach', status: 'running', phase: 'Matching selected ads',
        rows: [], duplicationAttempted: false, sourceAdsetId: this.snapshot?.adsetId };
      const update = async (phase) => {
        result.phase = phase;
        await this.report(structuredClone(result));
      };
      try {
        await update('Matching selected ads');
        this.guard();
        requireThat(this.snapshot?.rows?.length,
          'No captured source posts. Select the source ad set and click Capture source posts first.');
        const selection = await this.ui.attachSelection(this.snapshot);
        result.rows = selection.rows;
        result.draftAdsetId = selection.adsetId;
        for (const [index, row] of result.rows.entries()) {
          this.guard();
          await update(`Attaching original post: ad ${index + 1} of ${result.rows.length}`);
          await this.ui.openSelectedAd(row);
          this.guard();
          await this.ui.attachPost(row);
          row.attached = this.ui.waitAttached
            ? await this.ui.waitAttached(row)
            : await this.ui.verifyPost(row);
          requireThat(row.attached, 'Post attachment was not verified.');
          await update('Waiting for draft save');
          this.guard();
          row.saved = await this.ui.waitSaved(row);
          requireThat(row.saved, 'Draft saving was not verified.');
          await update(`Saved ad ${index + 1} of ${result.rows.length}`);
        }
        result.status = 'completed';
        await update('Completed — original posts attached to saved drafts');
      } catch (error) {
        result.status = this.stopped ? 'stopped'
          : result.rows.some((row) => row.attached || row.saved) ? 'needs-inspection' : 'stopped';
        result.error = safeError(error);
        await update(this.stopped ? 'Stopped' : result.status === 'needs-inspection' ? 'Needs inspection' : 'Stopped');
      } finally {
        this.ui.dispose?.();
        this.done = true;
        this.running = false;
      }
      return result;
    }
  }

  globalThis.AMHDraft = { selection, selectionIfPresent, captureSource, mapDrafts, normalizeAdName,
    mapAttachments, DraftRunner, AttachRunner, requireThat, safeError };
})();
