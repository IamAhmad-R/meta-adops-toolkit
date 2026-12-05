// Exercises the Graph client against a fake fetch: version fallback, retry
// policy, friendly session errors and preview chunking.
import { rejects } from 'node:assert/strict';

const local = {};
const session = {};

globalThis.chrome = {
  storage: {
    local: {
      get: async (key) => ({ [key]: local[key] }),
      set: async (values) => Object.assign(local, values),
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
const { turnOffEnhancements } = await import('../extension/src/features/enhancements.js');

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

await test('enhancement readback failure never looks verified', async () => {
  requests = [];
  respond = (url, init) => {
    const id = new URL(url).pathname.split('/').at(-1);
    if (init.method === 'GET') return id === '123' ? ok({ id, name: 'Fixture', creative: creative() }) : reject('Readback unavailable.');
    return id === 'adcreatives' ? ok({ id: '5001' }) : ok({ success: true });
  };
  const [row] = await turnOffEnhancements(['123']);
  assert(row.outcome === 'applied' && !row.verified && row.notOff === null, 'a read failure cannot prove opt-outs');
  assert(requests.length === 4, 'no recovery request');
});

await test('an ambiguous existing-post create does not fall back to a fresh-story create', async () => {
  requests = [];
  respond = (_url, init) => {
    if (init.method === 'POST') throw new TypeError('Fixture lost connection');
    return ok({ id: '123', name: 'Fixture', creative: { ...creative(), effective_object_story_id: '9911_10' } });
  };
  const [row] = await turnOffEnhancements(['123']);
  assert(row.outcome === 'unknown' && row.attachment === 'not-attempted', 'record uncertain creation');
  assert(requests.filter(({ method }) => method === 'POST').length === 1, 'do not create another creative');
});

globalThis.setTimeout = realSetTimeout;
console.log(`\n${passed} API checks passed`);
