// Deterministic tests for the real popup module. Loads extension/ui/popup.html
// into jsdom, imports the actual popup.js, mocks chrome messaging, and drives
// the duplication dialog through its own controls.
//
// The loader must be generation-safe: a status change always starts a fresh
// request, clears the old selection, and ignores stale responses/load-more
// pages. Every wait here is bounded so a skipped refresh fails instead of
// hanging.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const POPUP_HTML = readFileSync(join(ROOT, 'extension/ui/popup.html'), 'utf8');
const MANIFEST = JSON.parse(readFileSync(join(ROOT, 'extension/manifest.json'), 'utf8'));
const POPUP_JS = pathToFileURL(join(ROOT, 'extension/ui/popup.js')).href;
const TAB_URL =
  'https://adsmanager.facebook.com/adsmanager/manage/ads?act=900001&selected_ad_ids=101,102,103';
const WAIT_MS = 2000;

let passed = 0;
const failures = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function equal(actual, expected, message) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${message}: expected ${b}, got ${a}`);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function until(check, label, timeout = WAIT_MS) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = check();
    if (value) return value;
    await delay(10);
  }
  throw new Error(`Timed out after ${timeout}ms waiting for ${label}`);
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function adset(id, name, status, campaign = 'Campaign One') {
  return {
    id,
    name,
    effective_status: status,
    campaign_id: 'campaign-1',
    campaign: { name: campaign },
  };
}

function page(data, after = null) {
  return { data, paging: after ? { cursors: { after } } : { cursors: {} } };
}

async function createPopup({ draftStatus = null } = {}) {
  const dom = new JSDOM(POPUP_HTML, {
    url: 'https://extension.invalid/ui/popup.html',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  const { document } = window;

  const dialogProto = window.HTMLDialogElement?.prototype || window.HTMLElement.prototype;
  if (typeof dialogProto.showModal !== 'function') {
    dialogProto.showModal = function showModal() {
      this.setAttribute('open', '');
    };
    dialogProto.close = function close(value) {
      this.removeAttribute('open');
      this.returnValue = value ?? '';
      this.dispatchEvent(new window.Event('close'));
    };
  }

  const adsetCalls = [];
  const duplicateCalls = [];
  const storageGet = [];

  const chrome = {
    runtime: {
      getManifest: () => ({ version: MANIFEST.version }),
      sendMessage: (message) => {
        if (message.action === 'adsets') {
          const call = deferred();
          adsetCalls.push({
            ...message,
            statuses: [...message.statuses],
            resolve: call.resolve,
            reject: call.reject,
          });
          return Promise.resolve({ ok: true, result: call.promise });
        }
        if (message.action === 'duplicateAds') {
          duplicateCalls.push(message);
          const results = message.sourceAdIds.flatMap((sourceAdId) => message.adsetIds.map((adsetId) => ({
            success: true,
            sourceAdId,
            adsetId,
            newAdId: `new-${sourceAdId}-${adsetId}`,
          })));
          return Promise.resolve({ ok: true, result: results });
        }
        if (message.action === 'ping') return Promise.resolve({ ok: true, result: { hasToken: true } });
        if (message.action === 'adNames') return Promise.resolve({ ok: true, result: {} });
        if (message.action === 'accountId') return Promise.resolve({ ok: true, result: '900001' });
        if (message.action === 'draftStatus') return Promise.resolve({ ok: true, result: draftStatus });
        if (message.action === 'snapshotInfo') return Promise.resolve({ ok: true, result: null });
        return Promise.resolve({ ok: true, result: null });
      },
      onMessage: { addListener() {} },
      openOptionsPage() {},
    },
    tabs: {
      query: async () => [{ id: 7, url: TAB_URL, title: 'Ads Manager' }],
      reload: async () => {},
    },
    storage: {
      sync: {
        get: async (defaults) => {
          storageGet.push(defaults);
          return defaults;
        },
        set: async () => {},
      },
      onChanged: { addListener() {} },
    },
  };

  const saved = new Map();
  const globals = {
    window,
    document,
    location: window.location,
    navigator: window.navigator,
    Node: window.Node,
    Event: window.Event,
    MouseEvent: window.MouseEvent,
    HTMLDialogElement: window.HTMLDialogElement,
    chrome,
    setInterval: () => 0,
    clearInterval: () => {},
  };
  for (const [key, value] of Object.entries(globals)) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }

  await import(`${POPUP_JS}?popup-test=${Date.now()}-${Math.random()}`);
  await until(
    () => document.getElementById('versionLabel')?.textContent === `v${MANIFEST.version}`,
    'popup init',
  );
  await until(
    () => document.getElementById('selectionTitle')?.textContent === '3 ads selected',
    'three-ad selection',
  );

  const $ = (id) => document.getElementById(id);
  return {
    dom,
    window,
    document,
    $,
    adsetCalls,
    duplicateCalls,
    storageGet,
    cleanup() {
      window.close();
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    },
  };
}

function findAdsetRow(popup, name) {
  return [...popup.document.querySelectorAll('.adset-option')]
    .find((row) => row.textContent.includes(name));
}

function selectRow(popup, name) {
  const row = findAdsetRow(popup, name);
  assert(row, `row not found: ${name}`);
  row.querySelector('input[type="checkbox"]').click();
}

function changeStatus(popup, value) {
  const select = popup.$('statusFilter');
  select.value = value;
  select.dispatchEvent(new popup.window.Event('change', { bubbles: true }));
}

async function openDuplicateDialog(popup, label = 'All statuses request') {
  popup.document.querySelector('button[data-feature="duplicate"]').click();
  return until(
    () => popup.adsetCalls.find((call) => call.statuses.length === 0),
    label,
  );
}

async function run(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`FAIL ${name}\n     ${error.message}`);
    process.exitCode = 1;
  }
}

await run('a stale All-statuses response cannot repopulate a Paused list', async () => {
  const popup = await createPopup();
  try {
    const all = await openDuplicateDialog(popup);
    changeStatus(popup, 'PAUSED');
    const paused = await until(
      () => popup.adsetCalls.find((call) => call.statuses[0] === 'PAUSED'),
      'Paused request after the filter change',
    );

    assert(popup.$('confirmDuplicate').disabled, 'Duplicate must be disabled while Paused loads');
    assert(popup.$('dupSummary').textContent === 'Select at least one ad set to create PAUSED ads.',
      'old selection must be cleared immediately');

    // Return the new filter first, then release the original response.
    paused.resolve(page([adset('p1', 'Paused One', 'PAUSED')]));
    await until(() => popup.$('adsetList').textContent.includes('Paused One'), 'Paused rows');
    all.resolve(page([
      adset('a1', 'Active One', 'ACTIVE'),
      adset('a2', 'Active Two', 'ACTIVE'),
    ], 'stale-cursor'));
    await delay(60);

    assert(!popup.$('adsetList').textContent.includes('Active One'), 'stale All row rendered');
    assert(!popup.$('adsetList').textContent.includes('Active Two'), 'stale All row rendered');
    assert(popup.$('loadedCount').textContent === '1 loaded',
      `expected 1 loaded, got ${popup.$('loadedCount').textContent}`);
    assert(popup.$('dupSummary').textContent === 'Select at least one ad set to create PAUSED ads.',
      'selection count must stay zero after the stale response');
    assert(popup.$('confirmDuplicate').disabled, 'Duplicate must stay disabled');

    selectRow(popup, 'Paused One');
    assert(popup.$('dupSummary').textContent === 'Create 3 PAUSED ads in 1 ad set.',
      `unexpected summary: ${popup.$('dupSummary').textContent}`);
    assert(!popup.$('confirmDuplicate').disabled, 'Duplicate must enable for a current row');
    popup.$('confirmDuplicate').click();
    await until(() => popup.duplicateCalls.length === 1, 'duplicate message');
    equal(popup.duplicateCalls[0].sourceAdIds, ['101', '102', '103'], 'source ad ids');
    equal(popup.duplicateCalls[0].adsetIds, ['p1'], 'target ad set ids');
  } finally {
    popup.cleanup();
  }
});

await run('an old selection cannot submit while the new filter page is loading', async () => {
  const popup = await createPopup();
  try {
    const all = await openDuplicateDialog(popup);
    all.resolve(page([adset('a1', 'Active One', 'ACTIVE')]));
    await until(() => popup.$('adsetList').textContent.includes('Active One'), 'Active rows');
    selectRow(popup, 'Active One');
    assert(!popup.$('confirmDuplicate').disabled, 'Duplicate must be enabled for the old row');

    changeStatus(popup, 'PAUSED');
    const paused = await until(
      () => popup.adsetCalls.find((call) => call.statuses[0] === 'PAUSED'),
      'Paused request while replacing the selection',
    );
    assert(popup.$('confirmDuplicate').disabled, 'Duplicate must disable during the refresh');
    assert(popup.$('dupSummary').textContent === 'Select at least one ad set to create PAUSED ads.',
      'old selection must be cleared before the new rows arrive');

    const before = popup.duplicateCalls.length;
    // Bypass the disabled attribute to prove the handler itself refuses too.
    popup.$('confirmDuplicate').dispatchEvent(new popup.window.Event('click', { bubbles: true }));
    await delay(40);
    assert(popup.duplicateCalls.length === before, 'stale selection reached duplicateAds');

    paused.resolve(page([adset('p2', 'Paused Two', 'PAUSED')]));
    await until(() => popup.$('adsetList').textContent.includes('Paused Two'), 'Paused rows');
    assert(!popup.$('adsetList').textContent.includes('Active One'), 'old Active row remained');
    assert(popup.$('loadedCount').textContent === '1 loaded', 'loaded count after refresh');
    assert(popup.$('dupSummary').textContent === 'Select at least one ad set to create PAUSED ads.',
      'selection count must remain zero');

    selectRow(popup, 'Paused Two');
    popup.$('confirmDuplicate').click();
    await until(() => popup.duplicateCalls.length === 1, 'duplicate message');
    equal(popup.duplicateCalls[0].adsetIds, ['p2'], 'target ad set ids');
  } finally {
    popup.cleanup();
  }
});

await run('rapid Active/Paused switches keep only the latest generation', async () => {
  const popup = await createPopup();
  try {
    const all = await openDuplicateDialog(popup);
    changeStatus(popup, 'ACTIVE');
    const active1 = await until(
      () => popup.adsetCalls.find((call) => call.statuses[0] === 'ACTIVE'),
      'first Active request',
    );
    changeStatus(popup, 'PAUSED');
    const paused = await until(
      () => popup.adsetCalls.find((call) => call.statuses[0] === 'PAUSED'),
      'Paused request',
    );
    changeStatus(popup, 'ACTIVE');
    const active2 = await until(
      () => popup.adsetCalls.filter((call) => call.statuses[0] === 'ACTIVE').length === 2
        && popup.adsetCalls.filter((call) => call.statuses[0] === 'ACTIVE')[1],
      'second Active request',
    );

    equal(
      popup.adsetCalls.map((call) => call.statuses.join(',')),
      ['', 'ACTIVE', 'PAUSED', 'ACTIVE'],
      'request sequence',
    );

    active2.resolve(page([adset('a3', 'Active Latest', 'ACTIVE')]));
    await until(() => popup.$('adsetList').textContent.includes('Active Latest'), 'latest Active rows');
    paused.resolve(page([adset('p3', 'Paused Stale', 'PAUSED')], 'paused-cursor'));
    all.resolve(page([adset('a0', 'All Stale', 'ACTIVE')], 'all-cursor'));
    active1.resolve(page([adset('a1', 'Active Stale', 'ACTIVE')], 'active-cursor'));
    await delay(60);

    const text = popup.$('adsetList').textContent;
    assert(text.includes('Active Latest'), 'latest rows missing');
    assert(!text.includes('Paused Stale'), 'stale Paused rows rendered');
    assert(!text.includes('All Stale'), 'stale All rows rendered');
    assert(!text.includes('Active Stale'), 'stale Active rows rendered');
    assert(popup.$('loadedCount').textContent === '1 loaded', 'loaded count after rapid switches');
    assert(popup.$('dupSummary').textContent === 'Select at least one ad set to create PAUSED ads.',
      'selection must reset on every switch');

    selectRow(popup, 'Active Latest');
    popup.$('confirmDuplicate').click();
    await until(() => popup.duplicateCalls.length === 1, 'duplicate message');
    equal(popup.duplicateCalls[0].adsetIds, ['a3'], 'target ad set ids');
  } finally {
    popup.cleanup();
  }
});

await run('a filter change during Load more discards the stale page', async () => {
  const popup = await createPopup();
  try {
    const all = await openDuplicateDialog(popup);
    all.resolve(page([adset('a1', 'Active One', 'ACTIVE')], 'cursor-1'));
    await until(() => popup.$('adsetList').textContent.includes('Active One'), 'first All page');
    assert(!popup.$('loadMoreAdsets').hidden, 'Load more must be visible for a cursor');

    popup.$('loadMoreAdsets').click();
    const more = await until(
      () => popup.adsetCalls.find((call) => call.after === 'cursor-1' && call.statuses.length === 0),
      'Load more request',
    );
    changeStatus(popup, 'PAUSED');
    const paused = await until(
      () => popup.adsetCalls.find((call) => call.statuses[0] === 'PAUSED'),
      'Paused request during Load more',
    );

    paused.resolve(page([adset('p1', 'Paused One', 'PAUSED')]));
    await until(() => popup.$('adsetList').textContent.includes('Paused One'), 'Paused rows');
    more.resolve(page([adset('a2', 'Active Two', 'ACTIVE')], 'cursor-2'));
    await delay(60);

    const text = popup.$('adsetList').textContent;
    assert(text.includes('Paused One'), 'Paused row missing');
    assert(!text.includes('Active One'), 'old Active row remained');
    assert(!text.includes('Active Two'), 'stale Load more page appended');
    assert(popup.$('loadedCount').textContent === '1 loaded', 'stale page changed loaded count');
    assert(popup.$('loadMoreAdsets').hidden, 'stale cursor kept Load more visible');
    assert(popup.$('dupSummary').textContent === 'Select at least one ad set to create PAUSED ads.',
      'selection must stay empty after a mid-pagination filter change');

    selectRow(popup, 'Paused One');
    popup.$('confirmDuplicate').click();
    await until(() => popup.duplicateCalls.length === 1, 'duplicate message');
    equal(popup.duplicateCalls[0].adsetIds, ['p1'], 'target ad set ids');
  } finally {
    popup.cleanup();
  }
});

await run('normal Load more, search and pagination still work', async () => {
  const popup = await createPopup();
  try {
    const all = await openDuplicateDialog(popup);
    all.resolve(page([adset('a1', 'Active One', 'ACTIVE')], 'cursor-1'));
    await until(() => popup.$('adsetList').textContent.includes('Active One'), 'first All page');

    popup.$('loadMoreAdsets').click();
    const more = await until(
      () => popup.adsetCalls.find((call) => call.after === 'cursor-1'),
      'Load more request',
    );
    more.resolve(page([adset('a2', 'Active Two', 'ACTIVE')]));
    await until(() => popup.$('loadedCount').textContent === '2 loaded', 'second page');
    const text = popup.$('adsetList').textContent;
    assert(text.includes('Active One') && text.includes('Active Two'), 'both pages must render');
    assert(popup.$('loadMoreAdsets').hidden, 'Load more must hide after the last page');

    const search = popup.$('adsetSearch');
    search.value = 'Two';
    search.dispatchEvent(new popup.window.Event('input', { bubbles: true }));
    assert(!popup.$('adsetList').textContent.includes('Active One'), 'search did not filter page one');
    assert(popup.$('adsetList').textContent.includes('Active Two'), 'search removed the match');
    search.value = '';
    search.dispatchEvent(new popup.window.Event('input', { bubbles: true }));
    assert(popup.$('adsetList').textContent.includes('Active One'), 'clearing search did not restore page one');

    popup.$('selectAllAdsets').click();
    assert(popup.$('dupSummary').textContent === 'Create 6 PAUSED ads in 2 ad sets.',
      `unexpected 3x2 summary: ${popup.$('dupSummary').textContent}`);
    popup.$('confirmDuplicate').click();
    await until(() => popup.duplicateCalls.length === 1, 'duplicate message');
    equal(popup.duplicateCalls[0].adsetIds, ['a1', 'a2'], 'target ad set ids');
  } finally {
    popup.cleanup();
  }
});

await run('partial draft rows are split into verified and needs-attention groups', async () => {
  const popup = await createPopup({
    draftStatus: {
      runId: 'run-partial',
      stopRequested: false,
      result: {
        mode: 'draft',
        status: 'needs-inspection',
        phase: 'Needs inspection',
        duplicationAttempted: true,
        draftAdsetId: '101',
        error: 'The saved draft structure could not be verified.',
        rows: [
          { name: 'Ad A', sourceAdId: '401', postId: '701', pageId: '600', draftAdId: '411', attached: true, saved: true },
          { name: 'Ad B', sourceAdId: '402', postId: '702', pageId: '600', draftAdId: '412', attached: false, saved: false, error: 'save not verified' },
        ],
      },
    },
  });
  try {
    await until(() => popup.$('resultTitle').textContent === 'Needs inspection', 'draft result dialog');
    const text = popup.$('resultBody').textContent;
    assert(text.includes('Verified unpublished drafts'), 'verified group missing');
    assert(text.includes('Needs attention'), 'needs-attention group missing');
    assert(text.includes('Ad A') && text.includes('Ad B'), 'row names missing');
    assert(text.includes('save not verified'), 'failed row reason missing');
    assert(popup.$('reviewDraft').hidden === false, 'review action must be visible');
    assert(popup.$('dismissDraft').hidden === false, 'dismiss action must be visible');
  } finally {
    popup.cleanup();
  }
});

console.log(`\n${passed} popup checks passed`);
if (failures.length) {
  console.log(`${failures.length} failed`);
  process.exitCode = 1;
}
