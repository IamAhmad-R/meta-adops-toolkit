// Exercises the Graph client against a fake fetch: version fallback, retry
// policy, friendly session errors and preview chunking.
import { rejects } from 'node:assert/strict';

const local = {};
const session = {};

globalThis.chrome = {
  storage: {
    local: {
      get: async (key) => ({ [key]: local[key] }),
      set: async (values) => Object.assign(local, structuredClone(values)),
      remove: async (key) => delete local[key],
    },
    session: {
      get: async (key) => ({ [key]: session[key] }),
      set: async (values) => Object.assign(session, values),
      remove: async (key) => delete session[key],
    },
    sync: { get: async (defaults) => defaults },
  },
};

// Backoff sleeps do not slow the test down.
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn) => {
  fn();
  return 0;
};

let requests = [];
let respond = () => ({ status: 200, body: { ok: true } });

globalThis.fetch = async (input, init) => {
  const url = String(input);
  requests.push({ url, method: init?.method, body: init?.body, redirect: init?.redirect });
  const { status, body } = respond(url, init);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: String(status),
    json: async () => body,
  };
};

const { setToken, call, fetchPreviews, createCreative, fetchCreativeState, createDuplicateAd, setAdCreative } = await import('../extension/src/lib/api.js');
const { filterTrackingSpecs, duplicateAds, convertCarousels } = await import('../extension/src/features/duplicate.js');
const { reviewEnhancements, applyEnhancements, checkEnhancementReceipts } = await import('../extension/src/features/enhancements.js');

let passed = 0;
function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed += 1;
      console.log(`ok   ${name}`);
    })
    .catch((error) => {
      console.log(`FAIL ${name}\n     ${error.message}`);
      process.exitCode = 1;
    });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

await test("caches the first version Meta accepts", async () => {
  requests = [];
  delete local.graphApiVersion;
  respond = (url) => {
    if (url.includes('/v25.0/')) {
      return { status: 400, body: { error: { message: 'You are calling a deprecated version of the Ads API.', code: 2635 } } };
    }
    return { status: 200, body: { id: 'creative_9' } };
  };
  await setToken('token-a');
  const result = await call('1');
  assert(result.id === 'creative_9', 'expected the v24 response');
  assert(local.graphApiVersion === 'v24.0', `cached version was ${local.graphApiVersion}`);
  assert(requests[0].url.includes('/v25.0/'), 'first call should try v25');
  assert(requests[1].url.includes('/v24.0/'), 'second call should try v24');
  assert(requests.every(({ method }) => method === 'GET'), 'only a read should fall back');
});

await test('unsupported fields and retry:false reads do not fall back', async () => {
  requests = [];
  respond = () => ({ status: 400, body: { error: { message: 'The requested field is not supported in this version.', code: 100 } } });
  await rejects(call('1'), /requested field/);
  assert(requests.length === 1, 'field rejection must not be classified as version rejection');
  requests = [];
  respond = () => ({ status: 400, body: { error: { message: 'Deprecated Ads API.', code: 2635 } } });
  await rejects(call('1', { retry: false }), /Deprecated/);
  assert(requests.length === 1, 'read opted out of retries must not fall back');
});

await test('writes are single-submission for explicit version rejection and ambiguous outcomes', async () => {
  const cases = [
    ['version rejected', () => ({ status: 400, body: { error: { code: 2635, message: 'Deprecated Ads API.' } } }), 'failed'],
    ['transport ended', () => { throw new TypeError('Fixture connection closed'); }, 'unknown'],
    ['server timeout', () => ({ status: 504, body: { error: { code: 100, message: 'Temporary timeout.' } } }), 'unknown'],
    ['no acknowledgement', () => ({ status: 200, body: {} }), 'unknown'],
    ['invalid response body', () => ({ status: 200, body: null }), 'unknown'],
  ];
  for (const [label, response, outcome] of cases) {
    requests = [];
    respond = response;
    await rejects(createCreative('123', { name: 'Fixture creative' }), (error) => error.outcome === outcome, label);
    assert(requests.length === 1 && requests[0].redirect === 'error', label + ' must submit once and reject redirects');
  }
  requests = [];
  respond = () => ({ status: 500, body: { error: { is_transient: true } } });
  await rejects(setAdCreative('123', '456'), (error) => error.outcome === 'unknown');
  assert(requests.length === 1, 'attach must not replay either');
});

await test("expired session error clears the token and reads friendly", async () => {
  await setToken('token-b');
  respond = () => ({ status: 400, body: { error: { message: 'Error validating access token', code: 190 } } });
  let message = '';
  try {
    await call('me');
  } catch (error) {
    message = error.message;
  }
  assert(/session expired/i.test(message), `unexpected message: ${message}`);
  assert(session.fbAccessToken === undefined, 'token should be removed from session storage');
});

await test("retryable errors are retried, then succeed", async () => {
  await setToken('token-c');
  requests = [];
  let attempt = 0;
  respond = () => {
    attempt += 1;
    if (attempt < 3) {
      return {
        status: 500,
        body: { error: { message: 'Ads buying service not available', error_subcode: 3008001, is_transient: true } },
      };
    }
    return { status: 200, body: { data: ['ok'] } };
  };
  const result = await call('act_1/adsets');
  assert(result.data[0] === 'ok', 'expected success after retries');
  assert(requests.length === 3, `expected 3 attempts, saw ${requests.length}`);
});

await test("creative creation is never retried", async () => {
  await setToken('token-d');
  requests = [];
  respond = () => ({ status: 500, body: { error: { message: 'temporary', is_transient: true } } });
  let failed = false;
  try {
    await createCreative('123', { title: 'x' });
  } catch {
    failed = true;
  }
  assert(failed, 'createCreative should throw');
  assert(requests.length === 1, `expected 1 request, saw ${requests.length}`);
});

await test("previews are requested in chunks of 50", async () => {
  await setToken('token-e');
  requests = [];
  delete local.graphApiVersion;
  respond = (url) => {
    const ids = new URL(url).searchParams.get('ids').split(',');
    return {
      status: 200,
      body: Object.fromEntries(ids.map((id) => [id, { name: `Ad ${id}`, __meta: 'ignored' }])),
    };
  };
  const ids = Array.from({ length: 120 }, (_, index) => String(1000 + index));
  const { rows, failures } = await fetchPreviews(ids);
  assert(rows.length === 120, `expected 120 rows, saw ${rows.length}`);
  assert(requests.length === 3, `expected 3 chunk calls, saw ${requests.length}`);
  assert(rows[0].__meta === undefined, 'internal __ fields should be stripped');
  assert(failures.length === 0, 'every requested ad is returned');
});

await test("preview responses drop the __fb_trace_id__ envelope keys", async () => {
  await setToken('token-g');
  respond = () => ({
    status: 200,
    body: {
      '111222333444': { name: 'UGC bundle PDP test', __meta: 'x' },
      '555666777888': { name: 'Second ad' },
      __fb_trace_id__: 'abc123',
      __www_request_id__: 'def456',
    },
  });
  const { rows } = await fetchPreviews(['111222333444', '555666777888']);
  assert(rows.length === 2, `expected 2 rows, saw ${rows.length}`);
  assert(rows.every((row) => /^\d+$/.test(row.adId)), 'only numeric ad ids should survive');
  assert(rows[0].__meta === undefined, 'inner __ fields should still be stripped');
});

await test('preview chunks preserve requested order across an ordinary read rejection', async () => {
  requests = [];
  const ids = Array.from({ length: 120 }, (_, index) => String(1000 + index));
  respond = (url) => {
    const chunk = new URL(url).searchParams.get('ids').split(',');
    if (chunk[0] === '1050') return { status: 400, body: { error: { code: 100, message: 'Preview data unavailable.' } } };
    const returned = Object.fromEntries(chunk.toReversed().map((id) => [id, { name: 'Fixture ' + id }]));
    return { status: 200, body: returned };
  };
  const { rows, failures } = await fetchPreviews(ids);
  assert(JSON.stringify(rows.map(({ adId }) => adId)) === JSON.stringify([...ids.slice(0, 50), ...ids.slice(100)]),
    'successful rows must follow submitted order');
  assert(failures.length === 1 && failures[0].adIds.length === 50, 'the rejected chunk is reported');
  assert(requests.length === 3, 'the rejected chunk should not be resubmitted');
});

await test("creative read-back reports OPT_IN and missing keys", async () => {
  await setToken('token-f');
  respond = () => ({
    status: 200,
    body: {
      id: 'creative_1',
      degrees_of_freedom_spec: {
        creative_features_spec: {
          product_extensions: { enroll_status: 'OPT_IN' },
          inline_comment: { enroll_status: 'OPT_OUT' },
          standard_enhancements: { enroll_status: 'OPT_IN' },
        },
      },
      destination_spec: {
        website: { optimization: { status: 'OPT_IN' } },
        native_commerce_experience: { product_browsing: { enroll_status: 'OPT_IN' } },
      },
      creative_sourcing_spec: { associated_product_set_id: 'ps_1' },
    },
  });
  const state = await fetchCreativeState('creative_1', [
    'product_extensions',
    'inline_comment',
    'text_optimizations',
  ]);
  assert(state.notOff.includes('product_extensions'), 'OPT_IN key should be reported');
  assert(!state.notOff.includes('inline_comment'), 'OPT_OUT key should not be reported');
  assert(state.notOff.includes('text_optimizations'), 'missing key should be reported');
  assert(state.destinationOn.includes('destination:optimize_website_destination'), 'website destination should be reported');
  assert(state.destinationOn.includes('destination:product_browsing'), 'product browsing destination should be reported');
  assert(state.destinationOn.includes('sourcing:associated_product_set_id'), 're-attached product set should be reported');
  assert(state.specPresent > 0, 'spec presence should be counted');
});

await test('ACTIVE source creates a PAUSED duplicate without modifying source or target status', async () => {
  requests = [];
  const source = Object.freeze({
    id: '111', name: 'Active source', status: 'ACTIVE',
    creative: Object.freeze({ id: '222' }),
    tracking_specs: [
      { 'action.type': ['offsite_conversion', 'link_click'], pixel: ['333'] },
      { 'action.type': ['post_engagement'] },
      { 'action.type': ['offline_conversion'], dataset: ['444'] },
    ],
  });
  const original = JSON.stringify(source);
  respond = () => ({ status: 200, body: { id: '555' } });
  await createDuplicateAd({ targetAdsetId: '666', accountId: '777', sourceAd: source,
    trackingSpecs: filterTrackingSpecs(source.tracking_specs) });
  assert(requests.length === 1 && requests[0].method === 'POST', 'one ad creation request only');
  assert(new URL(requests[0].url).pathname.endsWith('/act_777/ads'), 'must create an ad, not edit source/ad set');
  const body = JSON.parse(requests[0].body);
  assert(body.status === 'PAUSED', 'ACTIVE source must produce PAUSED duplicate');
  assert(body.creative.creative_id === '222', 'source creative must be reused');
  assert(body.adset_id === '666', 'target membership must be preserved');
  assert(body.tracking_specs.length === 2 && body.tracking_specs[0]['action.type'].join() === 'offsite_conversion' &&
    body.tracking_specs[1]['action.type'].join() === 'offline_conversion', 'conversion filtering must remain intact');
  assert(JSON.stringify(source) === original, 'source object must not change');
});

const creative = () => ({
  id: '2001', account_id: '777', object_story_spec: { page_id: '9911', link_data: {
    link: 'https://example.invalid/', call_to_action: { type: 'SHOP_NOW' },
    child_attachments: Array.from({ length: 4 }, (_, index) => ({ image_hash: 'image-' + index })),
  } },
});
const ok = (body) => ({ status: 200, body });
const reject = (message) => ({ status: 400, body: { error: { code: 100, message } } });

await test('partial duplication needs confirmation and preserves failure and unknown outcomes', async () => {
  requests = [];
  respond = (url, init) => {
    if (init.method === 'POST') throw new TypeError('Fixture lost connection');
    const id = new URL(url).pathname.split('/').at(-1);
    return id === '111' ? reject('Source unavailable.') : ok({ id, account_id: '777', creative: { id: '222' } });
  };
  let rows = await duplicateAds(['111', '112'], ['333'], undefined, { accountId: '777' });
  assert(rows[0].stage === 'preflight' && rows[1].outcome === 'skipped', 'unconfirmed reduced plan must stay read-only');
  assert(requests.every(({ method }) => method === 'GET'), 'do not write before confirmation');
  requests = [];
  const steps = [];
  rows = await duplicateAds(['111', '112'], ['333'], (done, total) => steps.push([done, total]), {
    accountId: '777',
    confirmPartial: async ({ eligible, unavailable, targets }) =>
      eligible.join() === '112' && unavailable[0].sourceAdId === '111' && targets.join() === '333',
  });
  assert(rows[0].outcome === 'failed' && rows[1].outcome === 'unknown', 'keep explicit and uncertain failures separate');
  assert(requests.filter(({ method }) => method === 'POST').length === 1, 'do not retry the uncertain write');
  assert(JSON.stringify(steps) === '[[1,2],[2,2]]', 'completed item count includes the unavailable source');
});

await test('carousel keeps the new creative ID if an association is rejected', async () => {
  requests = [];
  respond = (url, init) => {
    if (init.method === 'GET') return ok({ id: '123', creative: creative() });
    if (url.endsWith('/adcreatives')) return ok({ id: '5001' });
    return reject('Creative association rejected.');
  };
  const [row] = await convertCarousels(['123'], ['default']);
  assert(row.outcome === 'partial' && row.attachment === 'failed', 'must distinguish creation from association');
  assert(row.sourceCreativeId === '2001' && row.newCreativeId === '5001', 'keep both creative IDs');
  assert(requests.length === 3, 'there must be no recovery write');
});

function enhancementFixture() {
  requests = [];
  for (const key of Object.keys(local)) if (key.startsWith('enhancement')) delete local[key];
  const fixture = {
    ad: { id: '123', account_id: '777', adset_id: '800', campaign_id: '900', name: 'Fixture', configured_status: 'PAUSED',
      status: 'PAUSED', effective_status: 'PAUSED', tracking_specs: [{ pixel: ['44'] }], bid_amount: 55, creative: { id: '2001' } },
    source: { id: '2001', account_id: '777', object_story_id: '9001_88', effective_object_story_id: '9001_88',
      url_tags: 'source=keep', object_story_spec: { page_id: '9001', link_data: { link: 'https://example.invalid' } },
      creative_sourcing_spec: { manual: 'keep' }, contextual_multi_ads: { enroll_status: 'OPT_IN' },
      degrees_of_freedom_spec: { creative_features_spec: { text_optimizations: { enroll_status: 'OPT_IN' } } } },
  };
  respond = (url, init) => {
    const request = new URL(url);
    const id = request.pathname.split('/').at(-1);
    if (init.method === 'POST') {
      const payload = JSON.parse(init.body);
      if (id === 'adcreatives') {
        assert(local['enhancementReceipt:123'].stage === 'creating', 'journal must precede creation');
        if (fixture.failCreate) throw new TypeError('lost response');
        if (fixture.rejectCreate) return reject('Create rejected.');
        fixture.replacement = { ...structuredClone(payload), id: '5001', account_id: '777',
          effective_object_story_id: fixture.reuseOldPost ? '9001_88' : payload.object_story_id || '9001_99',
          object_story_spec: structuredClone(fixture.source.object_story_spec) };
        if (fixture.changeReplacement) fixture.replacement.url_tags = 'missing';
        if (fixture.activateAfterCreation) fixture.ad.effective_status = 'ACTIVE';
        return ok({ id: '5001' });
      }
      assert(local['enhancementReceipt:123'].newCreativeId === '5001' &&
        local['enhancementReceipt:123'].stage === 'attaching', 'known creative ID and attachment phase must be durable');
      assert(JSON.stringify(payload) === '{"creative":{"creative_id":"5001"}}', 'only the association can be written');
      if (fixture.rejectAttachment) return reject('Association rejected.');
      if (!fixture.leaveOriginal) fixture.ad.creative.id = '5001';
      if (fixture.drift) fixture.ad.tracking_specs[0].pixel = ['99'];
      if (fixture.failAttachment) throw new TypeError('lost response');
      return ok({ success: true });
    }
    if (id === '123') {
      const fields = request.searchParams.get('fields').split(',');
      const unknownField = fields.find(field => ![
        'id', 'account_id', 'name', 'status', 'tracking_specs', 'adset_id', 'campaign_id',
        'configured_status', 'effective_status', 'updated_time', 'creative{id}', 'preview_shareable_link',
      ].includes(field));
      if (unknownField) return reject(`(#100) Tried accessing nonexisting field (${unknownField})`);
      if (fields.length === 1 && fields[0] === 'preview_shareable_link') {
        if (fixture.failPreview) return reject('(#100) Tried accessing nonexisting field (preview_shareable_link)');
        return ok({ preview_shareable_link: 'https://www.facebook.com/ads/preview/123' });
      }
      const phase = local['enhancementReceipt:123']?.stage;
      if (fixture.pauseLostAt && fixture.pauseLostAt === phase) fixture.ad.effective_status = 'ACTIVE';
      if (fixture.failRead && fixture.ad.creative.id === '5001') return reject('Readback unavailable.');
      return ok(Object.fromEntries(fields.map(field => field === 'creative{id}' ? 'creative' : field)
        .filter(field => Object.hasOwn(fixture.ad, field)).map(field => [field, structuredClone(fixture.ad[field])])));
    }
    if (id === '2001') return ok(structuredClone(fixture.source));
    if (id === '5001') return ok(structuredClone(fixture.replacement));
    throw Error('Unexpected fixture endpoint');
  };
  const review = () => reviewEnhancements(['123', '123'], '777', { preserveSocialProof: true });
  const apply = async plan => (await applyEnhancements(plan.entries, '777', async () => {}))[0];
  const posts = () => requests.filter(({ method }) => method === 'POST');
  return { fixture, review, apply, posts };
}

await test('enhancement preview is read-only; confirmed paused replacement changes only the creative association', async () => {
  const { fixture, review, apply, posts } = enhancementFixture();
  const plan = await review();
  assert(plan.rows.length === 1 && plan.rows[0].eligible && posts().length === 0, 'preview should deduplicate without writing');
  const row = await apply(plan);
  assert(row.outcome === 'succeeded' && row.verified && row.sourceCreativeId === '2001' && row.newCreativeId === '5001', 'verify both IDs');
  assert(fixture.ad.bid_amount === 55 && fixture.ad.tracking_specs[0].pixel[0] === '44' && fixture.ad.status === 'PAUSED', 'unrelated ad settings remain');
  assert(posts().length === 2, 'one create and one association');
  assert(requests.every(({ url }) => new URL(url).pathname.startsWith('/v27.0/')), 'replacement reads and writes use the reviewed schema');
  assert((await apply(plan)).outcome === 'failed' && posts().length === 2, 'a stale repeated plan cannot write');
});

await test('enhancement review uses the compatible Ad fields and survives an unavailable optional preview link', async () => {
  const { fixture, review, apply, posts } = enhancementFixture();
  fixture.failPreview = true;
  const plan = await review();
  assert(plan.rows[0].eligible && plan.rows[0].effectiveStatus === 'PAUSED', 'the core review must show delivery status');
  assert(!plan.rows[0].preview && posts().length === 0, 'optional preview failures must stay read-only');
  assert((await apply(plan)).outcome === 'succeeded', 'preflight and readback must use the same compatible Ad fields');
});

await test('older incomplete enhancement receipts keep their IDs and write block when reconciled', async () => {
  const { fixture, review, apply, posts } = enhancementFixture();
  fixture.failRead = true;
  assert((await apply(await review())).outcome === 'unknown', 'fixture must leave an unresolved attachment');
  delete local['enhancementReceipt:123'].adSnapshotVersion;
  fixture.failRead = false;
  const [result] = await checkEnhancementReceipts(['123'], '777');
  assert(result.outcome === 'partial' && !result.verified && result.sourceCreativeId === '2001' &&
    result.observedCreativeId === '5001', 'an older snapshot cannot verify unrelated settings');
  assert(!(await review()).rows[0].eligible && posts().length === 2, 'legacy recovery must never resubmit a mutation');
});

await test('enhancement verification does not fall back to a schema that omits required fields', async () => {
  const { review, posts } = enhancementFixture();
  respond = () => ({ status: 400, body: { error: { code: 2635, message: 'Deprecated Ads API.' } } });
  assert(!(await review()).rows[0].eligible && posts().length === 0 && requests.length === 1,
    'a version rejection must leave the operation read-only');
});

await test('stale ad settings and delivery changes before attachment require a new review', async () => {
  const { fixture, review, apply, posts } = enhancementFixture();
  const plan = await review();
  fixture.ad.tracking_specs[0].pixel = ['99'];
  assert((await apply(plan)).outcome === 'failed' && posts().length === 0, 'a changed ad needs another preview');
  const refreshed = await review();
  fixture.activateAfterCreation = true;
  const result = await apply(refreshed);
  assert(result.outcome === 'partial' && result.newCreativeId === '5001' && posts().length === 1, 'delivery must be checked again before attachment');
});

await test('active and paused ads with known delivery qualify and the last Graph call before each write rechecks it', async () => {
  for (const effective of ['ACTIVE', 'ADSET_PAUSED', 'CAMPAIGN_PAUSED']) {
    const { fixture, review, apply, posts } = enhancementFixture();
    Object.assign(fixture.ad, { configured_status: 'ACTIVE', status: 'ACTIVE', effective_status: effective });
    const plan = await review();
    assert(plan.rows[0].eligible && posts().length === 0, 'a known active ad can be reviewed: ' + effective);
    assert((await apply(plan)).outcome === 'succeeded' && fixture.ad.effective_status === effective,
      'the association leaves reviewed delivery unchanged');
  }
  for (const field of ['configured_status', 'status', 'effective_status']) {
    for (const status of ['ARCHIVED', 'FUTURE_STATUS', null, undefined]) {
      const { fixture, review, posts } = enhancementFixture();
      fixture.ad[field] = status;
      assert(!(await review()).rows[0].eligible && !posts().length, `ineligible ${field}: ${status}`);
    }
  }
  for (const [phase, writes] of [['creating', 0], ['attaching', 1]]) {
    const { fixture, review, apply, posts } = enhancementFixture();
    const plan = await review();
    fixture.pauseLostAt = phase;
    const row = await apply(plan);
    assert(posts().length === writes && row.outcome === (writes ? 'partial' : 'failed'), phase + ' must stop before submission');
  }
  const changed = enhancementFixture();
  const plan = await changed.review();
  const [blocked] = await applyEnhancements(plan.entries, '777', async () => {
    if (requests.at(-1)?.method === 'GET' && local['enhancementReceipt:123']?.stage === 'attaching') {
      throw new Error('Enhancement preferences changed.');
    }
  });
  assert(blocked.outcome === 'partial' && changed.posts().length === 1,
    'a local preference change discovered after the final ad read must withhold attachment');
  const { review, apply } = enhancementFixture();
  await apply(await review());
  requests.forEach(({ url, method }, index) => {
    if (method !== 'POST') return;
    const previous = requests[index - 1];
    assert(previous.method === 'GET' && new URL(previous.url).pathname.endsWith('/123'),
      'final Graph request before POST must be a delivery read');
    assert(!Object.hasOwn(JSON.parse(requests[index].body), 'status'), 'no status mutation');
  });
});

await test('complete authored media, text, carousel, CTA, placements and tracking survive the replacement', async () => {
  const { fixture, review, apply, posts } = enhancementFixture();
  const cta = { type: 'SHOP_NOW', value: { link: 'https://example.invalid/?src=cta' } };
  Object.assign(fixture.source, {
    body: 'Primary text', title: 'Headline', url_tags: 'utm_source=meta&variant=2',
    object_story_spec: { page_id: '9001', link_data: {
      message: 'Primary text', name: 'Headline', description: 'Description', link: 'https://example.invalid/?variant=2#checkout',
      call_to_action: cta, child_attachments: [{ name: 'First card', image_hash: 'aaa', link: 'https://example.invalid/1' },
        { name: 'Second card', video_id: '1111', link: 'https://example.invalid/2', call_to_action: cta }],
    } },
    platform_customizations: { instagram: { image_hash: 'bbb' } },
    portrait_customizations: { image_hash: 'ccc' },
  });
  const expected = structuredClone(fixture.source);
  expected.id = '5001';
  expected.degrees_of_freedom_spec.creative_features_spec.text_optimizations.enroll_status = 'OPT_OUT';
  assert((await apply(await review())).outcome === 'succeeded', 'authored carousel must verify before and after attachment');
  assert(JSON.stringify(fixture.replacement.object_story_spec) === JSON.stringify(expected.object_story_spec), 'exact story content');
  for (const key of Object.keys(expected)) {
    assert(JSON.stringify(fixture.replacement[key]) === JSON.stringify(expected[key]), 'replacement must preserve ' + key);
  }
  assert(posts().length === 2, 'changing enhancements on an eligible carousel is not carousel conversion');

});

await test('an asset feed uses a reviewed new post while retaining the complete authored configuration', async () => {
  const { fixture, review, apply, posts } = enhancementFixture();
  fixture.source.asset_feed_spec = {
    bodies: [{ text: 'Keep primary text' }],
    titles: [{ text: 'Keep headline' }],
    images: [{ hash: 'asset-hash' }],
    link_urls: [{ website_url: 'https://example.invalid/p?variant=2' }],
    asset_customization_rules: [{ customization_spec: { publisher_platforms: ['instagram'] } }],
  };
  const plan = await review();
  assert(plan.rows[0].eligible && plan.rows[0].newPost && !posts().length, 'review must identify social-proof reset');
  const result = await apply(plan);
  assert(result.outcome === 'succeeded', 'the new creative must verify before and after attachment');
  const payload = JSON.parse(posts()[0].body);
  assert(!Object.hasOwn(payload, 'object_story_id'), 'never send a reused post ID alongside an asset feed');
  assert(JSON.stringify(payload.asset_feed_spec) === JSON.stringify(fixture.source.asset_feed_spec), 'preserve full asset feed');
  assert(JSON.stringify(payload.object_story_spec) === JSON.stringify(fixture.source.object_story_spec), 'preserve full story');
  assert(payload.url_tags === fixture.source.url_tags, 'preserve URL tags');
});

await test('incomplete asset-feed snapshots and unexpected reuse fail safely', async () => {
  const incomplete = enhancementFixture();
  incomplete.fixture.source.asset_feed_spec = { bodies: [{ text: 'Keep this.' }] };
  delete incomplete.fixture.source.object_story_spec;
  assert(!(await incomplete.review()).rows[0].eligible && !incomplete.posts().length, 'require a complete story before planning');
  const unexpected = enhancementFixture();
  unexpected.fixture.source.asset_feed_spec = { bodies: [{ text: 'Keep this.' }] };
  unexpected.fixture.reuseOldPost = true;
  const result = await unexpected.apply(await unexpected.review());
  assert(result.outcome === 'partial' && unexpected.posts().length === 1, 'never attach a creative that unexpectedly reused the old post');
});

await test('definite rejection, changed replacement and post-write drift remain distinct', async () => {
  for (const [flag, expected, count] of [['rejectCreate', 'failed', 1], ['changeReplacement', 'partial', 1],
    ['rejectAttachment', 'partial', 2], ['drift', 'partial', 2], ['failRead', 'unknown', 2]]) {
    const { fixture, review, apply, posts } = enhancementFixture();
    fixture[flag] = true;
    const row = await apply(await review());
    assert(row.outcome === expected && posts().length === count && !row.verified, flag + ' must preserve evidence without another submission');
    if (count === 2) assert(row.newCreativeId === '5001', flag + ' retains new creative ID');
  }
});

await test('unknown creation and attachment block repeat writes and recover by readback only', async () => {
  const first = enhancementFixture();
  first.fixture.failCreate = true;
  const result = await first.apply(await first.review());
  assert(result.outcome === 'unknown' && !result.newCreativeId, 'unknown creation must remain unknown');
  assert(!(await first.review()).rows[0].eligible, 'durable receipt must block new plans');
  await checkEnhancementReceipts(['123'], '777');
  assert(first.posts().length === 1, 'recovery of missing ID cannot submit again');
  const next = enhancementFixture();
  next.fixture.failAttachment = true;
  next.fixture.leaveOriginal = true;
  const row = await next.apply(await next.review());
  assert(row.outcome === 'unknown' && row.newCreativeId === '5001', 'lost attachment must preserve both IDs');
  next.fixture.ad.creative.id = '5001'; // Meta settles later.
  const [verified] = await checkEnhancementReceipts(['123'], '777');
  assert(verified.outcome === 'succeeded' && next.posts().length === 2, 'exact read-only reconciliation may verify a delayed mutation');
});

await test('unavailable durable storage prevents the first enhancement write', async () => {
  const { review, apply, posts } = enhancementFixture();
  const plan = await review();
  const save = chrome.storage.local.set;
  chrome.storage.local.set = async (payload) => {
    if (Object.hasOwn(payload, 'enhancementReceipt:123')) throw Error('Storage unavailable');
    return save(payload);
  };
  try {
    assert((await apply(plan)).outcome === 'failed' && posts().length === 0, 'no POST without a receipt');
  } finally {
    chrome.storage.local.set = save;
  }
});

await test('a lost local receipt update preserves returned IDs and leaves a durable replay block', async () => {
  const { review, apply, posts } = enhancementFixture();
  const plan = await review();
  const save = chrome.storage.local.set;
  chrome.storage.local.set = async (payload) => {
    if (payload['enhancementReceipt:123']?.stage === 'created') throw Error('Disk unavailable');
    return save(payload);
  };
  try {
    const row = await apply(plan);
    assert(row.outcome === 'unknown' && row.newCreativeId === '5001', 'keep the ID received from Meta in the result');
    assert(local['enhancementReceipt:123'].stage === 'creating' && posts().length === 1, 'do not attach without a durable new ID');
    assert(!(await review()).rows[0].eligible, 'the prior durable phase blocks resubmission');
  } finally {
    chrome.storage.local.set = save;
  }
});

globalThis.setTimeout = realSetTimeout;
await test('video downloads use ad names and never report an unknown purchase count as zero', async () => {
  const { prepareAdVideos, videoFilename, creativeVideoIds, purchaseCount, periodFromUrl } = await import('../extension/src/features/videos.js');
  assert(videoFilename('UGC: hook/1?.', 1) === '1 purchase - UGC hook 1.mp4', videoFilename('UGC: hook/1?.', 1));
  assert(videoFilename(' .. ', 0, 1) === '0 purchases - Unnamed ad (video 2).mp4', 'empty name');
  assert(videoFilename('x'.repeat(300), null).length < 170, 'long name');
  assert(purchaseCount([{ action_type: 'purchase', value: '3' }, { action_type: 'omni_purchase', value: '5' }]) === 5, 'Ads Manager metric first');
  assert(creativeVideoIds({ video_id: '9', object_story_spec: { video_data: { video_id: '8' } } }).join() === '8', 'one copy of a video');
  assert(creativeVideoIds({ asset_feed_spec: { videos: [{ video_id: '1' }, { video_id: '1' }, { video_id: '2' }] } }).join() === '1,2', 'asset feed');
  const base = 'https://adsmanager.facebook.com/adsmanager/manage/ads?act=1&date=';
  assert(periodFromUrl(base + '2026-12-01_2026-12-08%2Clast_7d') === 'last_7d', 'named preset');
  assert(periodFromUrl(base + '2023-11-29_2026-12-30%2Cmaximum&insights_date=2023-11-29_2026-12-30%2Cmaximum') === 'maximum', 'lifetime');
  assert(periodFromUrl(base + '2026-12-01_2026-12-08') === '2026-12-01_2026-12-07', 'custom end day is exclusive');
  assert(periodFromUrl(base + '2026-12-08_2026-12-01') === null && periodFromUrl(base) === null, 'unusable dates');

  await setToken('token-video');
  requests = [];
  const ad = (id, account, creative) => ({ id, name: 'Ad ' + id, account_id: account, creative });
  const ads = { 11: ad('11', '1', { video_id: '91' }), 12: ad('12', '1', { video_id: '92' }), 13: ad('13', '2', { video_id: '93' }),
    14: ad('14', '1', {}), 16: ad('16', '1', { video_id: '96' }), 17: ad('17', '1', { video_id: '97' }) };
  respond = (url) => {
    const { pathname, searchParams } = new URL(url);
    if (searchParams.has('ids')) return { status: 200, body: ads };
    if (pathname.endsWith('/act_1/insights')) return { status: 200, body: { data: [{ ad_id: '11', actions: [{ action_type: 'omni_purchase', value: '12' }] }] } };
    if (pathname.endsWith('/insights')) return { status: 400, body: { error: { code: 100, message: 'No report' } } };
    if (pathname.endsWith('/96')) return { status: 200, body: { id: '96' } };
    return { status: 200, body: { source: pathname.endsWith('/97') ? 'https://evil.example/v.mp4' : 'https://video.fbcdn.net' + pathname + '.mp4' } };
  };
  const rows = await prepareAdVideos(['11', '12', '13', '14', '15', '16', '17'], 'last_7d');
  const byAd = Object.fromEntries(rows.map((row) => [row.adId, row]));
  assert(rows.length === 7 && rows.filter(({ url }) => url).length === 3, 'every ad is reported and only valid files are ready');
  assert(rows[0].filename === '12 purchases - Ad 11.mp4', rows[0].filename);
  assert(byAd[12].filename === '0 purchases - Ad 12.mp4', byAd[12].filename);
  assert(byAd[13].filename === 'purchases unavailable - Ad 13.mp4', byAd[13].filename);
  assert(['11', '12', '13', '14', '15', '16', '17'].map((id) => byAd[id].outcome).join() ===
    'ready,ready,ready,no-video,failed,failed,failed', JSON.stringify(rows));
  const report = new URL(requests.find(({ url }) => url.includes('act_1/insights')).url).searchParams;
  assert(report.get('date_preset') === 'last_7d', 'selected period');
  await prepareAdVideos(['11'], '2026-12-01_2026-12-07');
  const custom = new URL(requests.filter(({ url }) => url.includes('act_1/insights')).at(-1).url).searchParams;
  assert(custom.get('time_range') === '{"since":"2026-12-01","until":"2026-12-07"}' && !custom.has('date_preset'), 'custom range');
  assert(JSON.parse(report.get('filtering'))[0].value.join() === '11,12,16,17', 'only video ads from this account');
  assert(requests.every(({ method }) => method === 'GET'), 'read only');
});

console.log(`\n${passed} API checks passed`);
