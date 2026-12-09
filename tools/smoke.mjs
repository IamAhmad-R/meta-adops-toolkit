// Loads the service worker and exercises its message router using a Chrome
// stub and mocked Graph responses.
import assert from 'node:assert/strict';

function stub() {
  const fn = () => ({ catch: () => undefined });
  return new Proxy(fn, {
    get: (_target, property) => {
      if (property === 'then') return undefined;
      return stub();
    },
    apply: () => ({ catch: () => undefined }),
  });
}

function storageArea(values = {}) {
  return {
    get: async (keys) => {
      if (typeof keys === 'string') return Object.hasOwn(values, keys) ? { [keys]: values[keys] } : {};
      if (Array.isArray(keys)) return Object.fromEntries(keys.filter((key) => Object.hasOwn(values, key))
        .map((key) => [key, values[key]]));
      return { ...keys, ...values };
    },
    set: async (update) => Object.assign(values, update),
    remove: async (keys) => {
      for (const key of [].concat(keys)) delete values[key];
    },
  };
}

const local = { accountColumnPresetsV1: [{ id: 'local-preset' }] };
const sync = { nativeDraftAutomation: true, adLibraryTheme: 'dark' };
const session = { nativeDraftRun: { id: 'old-run' }, draftSourceSnapshot: [], fbAccessToken: 'fixture-session' };
const installListeners = [];
const messageListeners = [];
let currentReportingUrl;
const runtime = {
  id: 'toolkit-fixture',
  getURL: (path) => 'chrome-extension://toolkit-fixture/' + path,
  onInstalled: { addListener: (listener) => installListeners.push(listener) },
  onStartup: { addListener() {} },
  onMessage: { addListener: (listener) => messageListeners.push(listener) },
  onConnect: { addListener() {} },
  sendMessage: async () => undefined,
};

const chromeStub = new Proxy(stub(), {
  get: (_target, property) => {
    if (property === 'runtime') return runtime;
    if (property === 'tabs') return new Proxy(stub(), { get: (target, method) => {
      if (method === 'query') return async () => [];
      if (method === 'get' && currentReportingUrl) return async (id) => ({ id, url: currentReportingUrl });
      return Reflect.get(target, method);
    } });
    if (property === 'contextMenus') return {
      removeAll: (done) => done(), create() {}, update: (_id, _values, done) => done?.(), onClicked: { addListener() {} },
    };
    if (property === 'storage') {
      return {
        local: storageArea(local),
        sync: storageArea(sync),
        session: storageArea(session),
        onChanged: { addListener: () => undefined },
      };
    }
    return stub();
  },
});

globalThis.chrome = chromeStub;

function request(message, page = 'popup') {
  return new Promise((resolve) => {
    const sender = typeof page === 'string' ? { id: runtime.id, url: runtime.getURL(`ui/${page}.html`) } : page;
    if (!messageListeners.some((listener) => listener(message, sender, resolve) === true)) resolve(null);
  });
}

try {
  await import('../extension/src/background.js');
  console.log('ok   background module graph evaluated');
  await Promise.all(installListeners.map((listener) => listener({ reason: 'update' })));
  assert.ok(!Object.hasOwn(sync, 'nativeDraftAutomation'));
  assert.ok(!Object.hasOwn(session, 'nativeDraftRun'));
  assert.ok(!Object.hasOwn(session, 'draftSourceSnapshot'));
  assert.equal(local['amh:migration:retireNativeDrafts:v1'], true);
  assert.equal(sync.adLibraryTheme, 'dark');
  assert.equal(local.accountColumnPresetsV1[0].id, 'local-preset');
  assert.equal(session.fbAccessToken, 'fixture-session');
  assert.equal(await request({ action: 'draftStart', tabId: 1 }), null);
  console.log('ok   legacy draft migration removes only retired state and routes');

  const campaignUrl = 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=300';
  const adsUrl = campaignUrl.replace('/campaigns', '/ads');
  currentReportingUrl = adsUrl;
  const sender = { id: runtime.id, frameId: 0, tab: { id: 42, url: campaignUrl }, url: campaignUrl };
  const recovery = { action: 'columnViewSession', record: { before: adsUrl, after: `${adsUrl}&columns=name`, phase: 'navigating', ready: [] } };
  assert.equal((await request(recovery, sender))?.ok, true);
  currentReportingUrl = adsUrl.replace('act=300', 'act=301');
  assert.equal((await request(recovery, sender))?.ok, false);
  assert.equal(await request(recovery, { ...sender, frameId: 1 }), null);
  currentReportingUrl = undefined;
  console.log('ok   preset recovery accepts same-document navigation and rejects a changed account or subframe');

  let begin;
  let finish;
  const mutationStarted = new Promise((resolve) => { begin = resolve; });
  const allowResponse = new Promise((resolve) => { finish = resolve; });
  const posts = [];
  globalThis.fetch = async (_url, init) => {
    if (init.method === 'POST') {
      posts.push(JSON.parse(init.body));
      begin();
      await allowResponse;
      return Response.json({ id: '321' });
    }
    return Response.json({ id: '101', name: 'Fixture ad', account_id: '200', creative: { id: '201' } });
  };
  const mutation = { action: 'duplicateAds', sourceAdIds: ['101'], adsetIds: ['302'], accountId: '200', operationId: crypto.randomUUID() };
  assert.match((await request({ action: 'convertCarousels', adIds: ['101'], placements: ['default'] })).error, /temporarily unavailable/);
  assert.match((await request({ action: 'turnOffEnhancements', adIds: ['101'] })).error, /fresh, confirmed enhancement review/);
  assert.equal(posts.length, 0);
  const disable = { action: 'setFeature', key: 'creativeOperations', enabled: false };
  const first = request(mutation);
  await Promise.race([mutationStarted, first.then((result) => {
    assert.fail(`The first mocked mutation completed before reaching the POST: ${JSON.stringify(result)}`);
  })]);
  try {
    assert.match((await request(mutation)).error, /another operation/i);
    assert.match((await request({ action: 'turnOffEnhancements', confirmed: true })).error, /another operation/i);
    assert.match((await request(disable, 'options')).error, /another operation/i);
    assert.equal(posts.length, 1);
    assert.equal(posts[0].status, 'PAUSED');
  } finally { finish(); }
  assert.equal((await first).result[0].success, true);
  assert.equal((await request(disable, 'options')).ok, true);
  assert.match((await request(mutation)).error, /operations is disabled/i);
  console.log('ok   concurrent API mutations and feature disable are excluded while a batch runs');
} catch (error) {
  console.error(`FAIL background checks: ${error.message}`);
  process.exitCode = 1;
}
