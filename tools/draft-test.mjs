import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
await import('../extension/src/content/draft-core.js');
await import('../extension/src/content/ads-manager-ui.js');
const { selection, captureSource, mapDrafts, DraftRunner } = globalThis.AMHDraft;
const { waitFor, guardedClick, unique } = globalThis.AMHDraftUI;
let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`ok   ${name}`); }
  catch (error) { console.error(`FAIL ${name}\n${error.stack}`); process.exitCode = 1; }
}
const context = { adsetId: '100', accountId: '200' };
const adset = { id: '100', account_id: '200', campaign_id: '300', is_dynamic_creative: false };
const originals = [
  { id: '401', adset_id: '100', account_id: '200', name: 'Repeated name',
    creative: { id: '501', object_type: 'SHARE', effective_object_story_id: '600_701', object_story_spec: { page_id: '600' } } },
  { id: '402', adset_id: '100', account_id: '200', name: 'Repeated name',
    creative: { id: '502', object_type: 'SHARE', effective_object_story_id: '600_702', object_story_spec: { page_id: '600' } } },
];
const source = () => captureSource(context, structuredClone(adset), structuredClone(originals));
const draft = () => ({ adsetId: '101', accountId: '200', campaignId: '300', unpublished: true, ads: [
  { id: '412', adsetId: '101', storyId: '600_702', pageId: '600', unpublished: true },
  { id: '411', adsetId: '101', storyId: '600_701', pageId: '600', unpublished: true },
] });
const safeFailure = (text) => Object.assign(new Error(text), { draftSafe: true });
function adapter(overrides = {}) {
  const calls = [];
  const ui = {
    calls,
    preflight: async () => calls.push('preflight'),
    duplicate: async (_source, before) => { await before(); calls.push('duplicate'); return draft(); },
    openAd: async (_s, _d, row) => calls.push(`open:${row.draftAdId}`),
    attachPost: async (row) => calls.push(`attach:${row.postId}`),
    verifyPost: async () => true,
    waitSaved: async () => true,
    verifyStructure: async () => calls.push('verified-structure'),
    ...overrides,
  };
  return ui;
}

await test('selection requires one numeric source ad set and account, preserving string IDs', () => {
  assert.deepEqual(selection('https://adsmanager.facebook.com/adsmanager/manage/adsets?act=200&selected_adset_ids=100'), context);
  for (const query of ['act=200&selected_adset_ids=100,101', 'act=200&selected_adset_ids=abc',
    'selected_adset_ids=100', 'act=200&selected_adset_ids=100&selected_ad_ids=401']) {
    assert.throws(() => selection(`https://adsmanager.facebook.com/adsmanager/manage/adsets?${query}`));
  }
});
await test('a URL rewritten without a selection is tolerated; a different ad set is a real change', () => {
  const { selectionIfPresent } = globalThis.AMHDraft;
  assert.equal(selectionIfPresent('https://adsmanager.facebook.com/adsmanager/manage/adsets?act=200'), null);
  assert.deepEqual(selectionIfPresent('https://adsmanager.facebook.com/adsmanager/manage/adsets?act=200&selected_adset_ids=100'), context);
  assert.deepEqual(selectionIfPresent('https://adsmanager.facebook.com/adsmanager/manage/adsets?act=200&selected_adset_ids=101'),
    { adsetId: '101', accountId: '200' });
});
await test('repeated names map by Page/post identity, independent of order', () => {
  const mapped = mapDrafts(source(), draft());
  assert.equal(mapped[0].sourceAdId, '401');
  assert.equal(mapped[0].postId, '701');
  assert.equal(mapped[0].draftAdId, '411');
  assert.equal(mapped[1].draftAdId, '412');
});
await test('missing posts, mismatched Pages, unsafe IDs and unsupported formats stop preflight', () => {
  const variants = [
    (ads) => delete ads[0].creative.effective_object_story_id,
    (ads) => ads[0].creative.object_story_spec.page_id = '999',
    (ads) => ads[0].id = 401,
    (ads) => delete ads[0].creative.object_type,
    (ads) => ads[0].creative.product_set_id = '999',
    (ads) => ads[0].creative.object_story_spec.link_data = { child_attachments: [{}] },
    (ads) => ads[0].creative.object_story_spec.template_data = { product_id: '999' },
    (ads) => ads[1].creative.effective_object_story_id = '600_701',
  ];
  for (const mutate of variants) {
    const ads = structuredClone(originals); mutate(ads);
    assert.throws(() => captureSource(context, adset, ads));
  }
  assert.throws(() => captureSource(context, { ...adset, is_dynamic_creative: true }, originals));
});
await test('multi-media feeds continue with a note; carousel/collection formats stop', () => {
  const feed = (extra = {}) => ({
    ad_formats: ['SINGLE_IMAGE'], images: [{ hash: 'a' }], bodies: [{ text: 'b' }],
    titles: [{ text: 't' }], link_urls: [{ website_url: 'https://example.test' }],
    call_to_action_types: ['SHOP_NOW'], ...extra,
  });
  const accepted = [
    feed(),
    feed({ images: [] }),
    feed({ bodies: [{ text: 'a' }, { text: 'b' }], titles: [{ text: 'a' }, { text: 'b' }] }),
  ];
  for (const assetFeedSpec of accepted) {
    const ok = structuredClone(originals);
    ok[0].creative.asset_feed_spec = assetFeedSpec;
    assert.equal(captureSource(context, adset, ok).rows[0].postId, '701');
  }
  const sourced = structuredClone(originals);
  sourced[0].creative.creative_sourcing_spec = { associated_product_set_id: '999' };
  assert.equal(captureSource(context, adset, sourced).rows[0].postId, '701');
  const multi = structuredClone(originals);
  multi[0].creative.asset_feed_spec = feed({ images: [{ hash: 'a' }, { hash: 'b' }] });
  const captured = captureSource(context, adset, multi);
  assert.match(captured.rows[0].note, /2 media assets/);
  for (const assetFeedSpec of [feed({ ad_formats: ['CAROUSEL'] })]) {
    const bad = structuredClone(originals);
    bad[0].creative.asset_feed_spec = assetFeedSpec;
    assert.throws(() => captureSource(context, adset, bad));
  }
});
await test('mapping refuses original ads, wrong campaign, Page, count or published state', () => {
  for (const mutate of [
    (d) => d.ads[0].id = '401', (d) => d.campaignId = '999',
    (d) => d.ads[0].pageId = '999', (d) => d.ads.pop(),
    (d) => d.unpublished = false, (d) => d.ads[0].unpublished = false,
  ]) {
    const d = draft(); mutate(d);
    assert.throws(() => mapDrafts(source(), d));
  }
});
await test('selector waits are bounded and stop-aware', async () => {
  await assert.rejects(waitFor(() => null, { timeout: 0, label: 'fixture selector' }), /Timed out.*fixture selector/);
  await assert.rejects(waitFor(() => null, { guard: () => { throw safeFailure('Stopped'); } }), /Stopped/);
  assert.equal(await waitFor(() => 'ready'), 'ready');
});
function element(label) {
  return { isConnected: true, getClientRects: () => [1], closest: () => null,
    getAttribute: (key) => key === 'aria-label' ? label : null, click: () => { throw new Error('must not click'); } };
}
await test('unexpected ambiguous UI and publishing/activation controls are rejected', () => {
  assert.throws(() => unique({ querySelectorAll: () => [element('Duplicate'), element('Duplicate')] },
    'button', /^Duplicate$/), /more than one/);
  for (const label of ['Publish', 'Review and publish', 'Publish all', 'Activate', 'Delete', 'Discard']) {
    assert.throws(() => guardedClick(element(label), /.*/, () => {}), /Refused/);
  }
  assert.throws(() => guardedClick(element('Surprise'), /^Duplicate$/, () => {}), /Refused/);
});
await test('runner verifies every post and saved state before completion', async () => {
  const ui = adapter(); const reports = [];
  const runner = new DraftRunner(ui, async () => source(), async (r) => reports.push(r));
  const result = await runner.run();
  assert.equal(result.status, 'completed');
  assert(result.rows.every((r) => r.attached && r.saved));
  assert.equal(ui.calls.at(-1), 'verified-structure');
  assert.equal(ui.calls.filter((call) => call === 'duplicate').length, 1);
  assert(reports.some((r) => r.duplicationAttempted && !r.structureVerified));
});
await test('unsupported source never reaches the native Duplicate control', async () => {
  const ui = adapter();
  const result = await new DraftRunner(ui, async () => { throw safeFailure('Ad 401: catalog unsupported.'); }, async () => {}).run();
  assert.equal(result.status, 'stopped');
  assert.deepEqual(ui.calls, []);
});
await test('uncertain duplication is a partial run and cannot be retried on the runner', async () => {
  let clicks = 0;
  const ui = adapter({
    duplicate: async (_s, before) => {
      await before(); clicks++; throw safeFailure('Timed out identifying new drafts.');
    },
    partial: () => ({ adsetId: '101', ads: [] }),
  });
  const runner = new DraftRunner(ui, async () => source(), async () => {});
  const result = await runner.run();
  assert.equal(result.status, 'needs-inspection');
  assert.equal(result.duplicationAttempted, true);
  assert.equal(result.draftAdsetId, '101', 'known partial identity must survive failure');
  await assert.rejects(runner.run(), /already active or needs inspection/);
  assert.equal(clicks, 1);
});
await test('Stop between interactions preserves partial verification and prevents later edits', async () => {
  let runner;
  const ui = adapter({ waitSaved: async () => { runner.stop(); return true; } });
  runner = new DraftRunner(ui, async () => source(), async () => {});
  const result = await runner.run();
  assert.equal(result.status, 'stopped');
  assert(result.rows[0].attached && result.rows[0].saved);
  assert(!result.rows[1].attached);
  assert(!ui.calls.includes('open:412'));
});
await test('Stop before source reading finishes prevents duplication and overlapping runs fail', async () => {
  let resolveRead;
  const ui = adapter();
  const runner = new DraftRunner(ui, () => new Promise((resolve) => { resolveRead = resolve; }), async () => {});
  const pending = runner.run();
  await new Promise((resolve) => setImmediate(resolve));
  await assert.rejects(runner.run(), /already active/);
  runner.stop(); resolveRead(source());
  const result = await pending;
  assert.equal(result.status, 'stopped');
  assert.deepEqual(ui.calls, []);
});
await test('draft failure never invokes API creation or leaks unknown error text', async () => {
  const ui = adapter({ preflight: async () => { throw new Error('access_token=secret'); } });
  const result = await new DraftRunner(ui, async () => source(), async () => {}).run();
  assert(!result.error.includes('secret'));
  for (const file of ['draft-core.js', 'ads-manager-ui.js', 'draft-controller.js']) {
    const text = readFileSync(new URL(`../extension/src/content/${file}`, import.meta.url), 'utf8');
    assert(!/\bfetch\s*\(|XMLHttpRequest|createDuplicateAd|createCreative|method:\s*['"]POST/.test(text),
      `${file} must not contain an API creation fallback`);
  }
});

const { normalizeAdName, mapAttachments, AttachRunner } = globalThis.AMHDraft;
const snapshot = { adsetId: '100', accountId: '200', campaignId: '300', rows: [
  { sourceAdId: '401', name: '8d - magnesium', postId: '701', pageId: '600' },
  { sourceAdId: '402', name: '8c - magnesium', postId: '702', pageId: '600' },
] };
await test('attachment mapping uses unique names and strips copy suffixes', () => {
  assert.equal(normalizeAdName('8D - magnesium - Copy'), '8d - magnesium');
  assert.equal(normalizeAdName('copy of 8d - magnesium'), '8d - magnesium');
  const mapped = mapAttachments(snapshot, [
    { id: '411', adsetId: '101', name: '8c - magnesium - Copy' },
    { id: '412', adsetId: '101', name: '8D - magnesium' },
  ]);
  assert.equal(mapped[0].sourceAdId, '402');
  assert.equal(mapped[0].draftAdId, '411');
  assert.equal(mapped[1].sourceAdId, '401');
});
await test('attachment mapping stops on repeated names, missing or extra copies', () => {
  const repeated = { ...snapshot, rows: [snapshot.rows[0], { ...snapshot.rows[1], name: '8d - magnesium' }] };
  assert.throws(() => mapAttachments(repeated, []), /share the name/);
  assert.throws(() => mapAttachments(snapshot, [{ id: '411', adsetId: '101', name: 'other' }]), /no matching source/);
  assert.throws(() => mapAttachments(snapshot, [{ id: '411', adsetId: '101', name: '8d - magnesium' }]), /Select every copied ad/);
});
await test('AttachRunner verifies each post and saved draft without duplicating', async () => {
  const calls = [];
  const mapped = mapAttachments(snapshot, [
    { id: '411', adsetId: '101', name: '8d - magnesium' },
    { id: '412', adsetId: '101', name: '8c - magnesium' },
  ]);
  const ui = {
    attachSelection: async () => ({ adsetId: '101', rows: mapped }),
    openSelectedAd: async (row) => calls.push(`open:${row.draftAdId}`),
    attachPost: async (row) => calls.push(`attach:${row.postId}`),
    verifyPost: async () => true,
    waitSaved: async () => true,
    dispose() {},
  };
  const result = await new AttachRunner(ui, snapshot, async () => {}).run();
  assert.equal(result.status, 'completed');
  assert.equal(result.kind, 'attach');
  assert.deepEqual(calls, ['open:411', 'attach:701', 'open:412', 'attach:702']);
  assert(result.rows.every((row) => row.attached && row.saved));
});
await test('AttachRunner Stop leaves later ads untouched', async () => {
  let runner;
  const calls = [];
  const mapped = mapAttachments(snapshot, [
    { id: '411', adsetId: '101', name: '8d - magnesium' },
    { id: '412', adsetId: '101', name: '8c - magnesium' },
  ]);
  const ui = {
    attachSelection: async () => ({ adsetId: '101', rows: mapped }),
    openSelectedAd: async (row) => calls.push(row.draftAdId),
    attachPost: async () => {},
    verifyPost: async () => true,
    waitSaved: async () => { runner.stop(); return true; },
    dispose() {},
  };
  runner = new AttachRunner(ui, snapshot, async () => {});
  const result = await runner.run();
  assert.equal(result.status, 'stopped');
  assert.equal(calls.length, 1);
  assert(result.rows[0].saved && !result.rows[1].attached);
});

// A simulated browser restart retains the session lease. No content script or
// popup may start a second run until the prior outcome has been inspected.
const session = {};
globalThis.chrome = {
  storage: { session: {
    get: async (key) => ({ [key]: structuredClone(session[key]) }),
    set: async (bag) => Object.assign(session, structuredClone(bag)),
    remove: async (key) => delete session[key],
  } },
  tabs: {
    get: async () => ({ url: 'https://adsmanager.facebook.com/adsmanager/manage/adsets?act=200&selected_adset_ids=100' }),
    sendMessage: async (_tab, message) => {
      if (message.action === 'draftBegin') return { ok: true, context: { adsetId: '100', accountId: '200' } };
      if (message.action === 'draftLocalStatus') return null;
      return { ok: true };
    },
  },
};
const { draftHandlers, withApiMutation } = await import('../extension/src/features/draft-session.js');
await test('session lease blocks cross-tab overlap and API mutations until review', async () => {
  const [a, b] = await Promise.allSettled([
    draftHandlers.draftStart({ tabId: 1 }), draftHandlers.draftStart({ tabId: 2 }),
  ]);
  assert.equal(a.status, 'fulfilled'); assert.equal(b.status, 'rejected');
  let mutated = false;
  await assert.rejects(withApiMutation(() => { mutated = true; }), /Review and dismiss/);
  assert(!mutated);
  const interrupted = await draftHandlers.draftStatus();
  assert.equal(interrupted.result.status, 'needs-inspection');
  await draftHandlers.draftDismiss({ runId: interrupted.runId });
  assert.equal(await draftHandlers.draftStatus(), null);
});
await test('a pre-duplication stop can be replaced; an attempted run stays locked', async () => {
  const first = await draftHandlers.draftStart({ tabId: 1 });
  session.nativeDraftRun.result = { mode: 'draft', status: 'stopped',
    phase: 'Stopped before duplication', rows: [], duplicationAttempted: false };
  const second = await draftHandlers.draftStart({ tabId: 1 });
  assert.notEqual(second.runId, first.runId);
  session.nativeDraftRun.result = { mode: 'draft', status: 'needs-inspection',
    phase: 'Needs inspection', rows: [], duplicationAttempted: true };
  await assert.rejects(draftHandlers.draftStart({ tabId: 1 }), /already exists/);
  await draftHandlers.draftDismiss({ runId: session.nativeDraftRun.runId });
});
await test('checkpoints from another tab are refused', async () => {
  const run = await draftHandlers.draftStart({ tabId: 1 });
  await assert.rejects(draftHandlers.draftCheckpoint({ runId: run.runId, result: {} },
    { tab: { id: 2 }, frameId: 0 }), /does not own/);
  await draftHandlers.draftStop({ runId: run.runId });
  assert.equal(session.nativeDraftRun.stopRequested, true);
});
console.log(`\n${passed} draft checks passed`);
