import { analyticsBrowserTests, compareIdle } from './analytics-browser-test.mjs';
import { accountUtilitiesBrowserTests } from './account-utilities-browser-test.mjs';
// Real-browser regression tests for the extension. Loads extension/ as an
// unpacked Chromium extension, drives the actual popup and sidebar, mocks every
// Meta Graph response in the service worker, and terminates the worker during a
// native draft run. No live Meta request or mutation is made.
//
// Run with: npm run test:browser
// Set CHROME_PATH to a Chromium/Chrome for Testing binary if auto-detection
// picks the wrong one. A fresh temporary profile is used unless
// AMH_KEEP_PROFILE=1 is set.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSION = join(ROOT, 'extension');
const MANIFEST = JSON.parse(readFileSync(join(EXTENSION, 'manifest.json'), 'utf8'));
const WORKER_PATH = MANIFEST.background.service_worker;
const POPUP_PATH = MANIFEST.action.default_popup;
const DRAFT_FIXTURE = readFileSync(join(ROOT, 'tools/fixtures/draft-worker.html'), 'utf8');
const SIMPLE_FIXTURE = `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Ads Manager fixture</title>
<body><h1>Ads Manager synthetic fixture</h1>
<div role="row" aria-selected="true">
  <a href="/adsmanager/manage/adsets?act=200&selected_campaign_ids=300&selected_adset_ids=100">Source ad set</a>
</div>
</body></html>`;
const ADS_URL = 'https://adsmanager.facebook.com/adsmanager/manage/ads?act=200&selected_ad_ids=101,102,103';
const ADSET_URL = 'https://adsmanager.facebook.com/adsmanager/manage/adsets?act=200&selected_campaign_ids=300&selected_adset_ids=100';
const ADLIB_URL = 'https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL';
const ADLIB_SVG_URL = 'https://www.facebook.com/adlib-fixture.svg';
const ADLIB_FIXTURE = `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Ad Library fixture</title>
<body>
  <a id="card" href="https://www.facebook.com/testbrand/" style="display: block; width: 320px">
    <span>Library ID: 1234567890123</span>
    <img src="${ADLIB_SVG_URL}" width="300" height="300" alt="Ad creative">
  </a>
</body></html>`;
const ADLIB_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#5b4bc4"/></svg>';
const ADLIB_PARTIAL_URL = 'https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL&q=partial-fixture';
const ADLIB_PARTIAL_A = 'https://www.facebook.com/adlib-fixture-a.svg';
const ADLIB_PARTIAL_B = 'https://www.facebook.com/adlib-fixture-b.svg';
const ADLIB_PARTIAL_FIXTURE = `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Ad Library partial fixture</title>
<body>
  <a id="card" href="https://www.facebook.com/testbrand/" style="display: block; width: 320px">
    <span>Library ID: 9876543210123</span>
    <img src="${ADLIB_PARTIAL_A}" width="300" height="300" alt="Ad creative A">
    <img src="${ADLIB_PARTIAL_B}" width="300" height="300" alt="Ad creative B">
  </a>
</body></html>`;
const WAIT_MS = 8000;

let passed = 0;
const failures = [];

function delay(ms) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

async function until(check, label, timeout = WAIT_MS) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const value = await check();
      if (value) return value;
    } catch { /* retry until the bound */ }
    await delay(50);
  }
  throw new Error(`Timed out after ${timeout}ms waiting for ${label}`);
}

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [];
  const local = process.env.LOCALAPPDATA;
  if (local) {
    const cache = join(local, 'ms-playwright');
    if (existsSync(cache)) {
      const builds = readdirSync(cache).filter((name) => name.startsWith('chromium-')).sort().reverse();
      for (const build of builds) {
        candidates.push(join(cache, build, 'chrome-win64', 'chrome.exe'));
        candidates.push(join(cache, build, 'chrome-win', 'chrome.exe'));
      }
    }
    candidates.push(join(local, 'Google/Chrome/Application/chrome.exe'));
  }
  for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)']]) {
    if (!base) continue;
    candidates.push(join(base, 'Google/Chrome/Application/chrome.exe'));
    candidates.push(join(base, 'Microsoft/Edge/Application/msedge.exe'));
  }
  return candidates.find((candidate) => existsSync(candidate)) || null;
}

async function withBrowser(task, extension = EXTENSION) {
  const chrome = findChrome();
  if (!chrome) throw new Error('No Chrome/Chromium found. Set CHROME_PATH and retry.');
  const profile = mkdtempSync(join(tmpdir(), 'amh-browser-test-'));
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    userDataDir: profile,
    defaultViewport: { width: 1280, height: 900 },
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-component-update',
      '--enable-precise-memory-info',
    ],
  });
  try {
    await task(browser);
  } finally {
    await browser.close().catch(() => {});
    if (process.env.AMH_KEEP_PROFILE) console.log(`     profile kept: ${profile}`);
    else rmSync(profile, { recursive: true, force: true });
  }
}

async function startExtension(browser) {
  const target = await browser.waitForTarget(
    (candidate) => candidate.type() === 'service_worker' && candidate.url().endsWith(WORKER_PATH),
    { timeout: 20000 },
  );
  const worker = await target.worker();
  if (!worker) throw new Error('Extension service worker did not start.');
  return { target, worker, id: new URL(target.url()).host };
}

async function openOptions(browser, id) {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${id}/ui/options.html`, { waitUntil: 'domcontentloaded' });
  return page;
}

async function setCheckbox(page, id, enabled) {
  const checked = await page.$eval(`#${id}`, (element) => element.checked);
  if (checked !== enabled) await page.click(`#${id}`);
  // A default-true checkbox (sidebarMode) may not have a stored value yet;
  // write the effective setting so the background applies it.
  await page.evaluate(async (key, wanted) => {
    const current = (await chrome.storage.sync.get(key))[key];
    if (current !== wanted) await chrome.storage.sync.set({ [key]: wanted });
  }, id, enabled);
  await page.waitForFunction(
    async (key, wanted) => (await chrome.storage.sync.get(key))[key] === wanted,
    {},
    id,
    enabled,
  );
}

async function serveFixture(page, html, url, { navHost = 'https://adsmanager.facebook.com/', assets = {} } = {}) {
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const target = request.url();
    if (target.startsWith('chrome-extension://')) {
      request.continue().catch(() => {});
      return;
    }
    if (request.isNavigationRequest() && target.startsWith(navHost)) {
      request.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
      return;
    }
    const asset = assets[target];
    if (asset) {
      request.respond({ status: 200, contentType: asset.contentType, body: asset.body });
      return;
    }
    request.abort().catch(() => {});
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
}

function sourceAd(id, name, creativeId, postId) {
  return {
    id,
    name,
    status: 'ACTIVE',
    account_id: '900001',
    tracking_specs: [],
    creative: {
      id: creativeId,
      object_type: 'SHARE',
      effective_object_story_id: `600_${postId}`,
    },
  };
}

function draftAd(id, creativeId, postId) {
  return {
    id,
    name: 'Repeated name',
    account_id: '200',
    adset_id: '100',
    creative: {
      id: creativeId,
      object_type: 'SHARE',
      effective_object_story_id: `600_${postId}`,
      asset_feed_spec: {
        ad_formats: ['SINGLE_IMAGE'],
        images: [{ hash: `img${id}` }],
        bodies: [{ text: 'Static PDP' }],
        titles: [{ text: 'Magnesium' }],
      },
      object_story_spec: { page_id: '600' },
    },
  };
}

function adset(id, name, status) {
  return {
    id,
    name,
    effective_status: status,
    campaign_id: 'campaign-1',
    campaign: { name: 'Campaign One' },
  };
}

function page(data, after = null) {
  return { data, paging: after ? { cursors: { after } } : { cursors: {} } };
}

async function installMock(worker) {
  await worker.evaluate(() => chrome.storage.session.set({ fbAccessToken: 'browser-test-token' }));
  await worker.evaluate((data) => {
    const json = (body) => new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    const mock = {
      seq: 0,
      adsetRequests: [],
      adsetResolvers: new Map(),
      adPosts: [],
      draftReads: 0,
    };
    globalThis.__amhTest = mock;
    globalThis.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input.url;
      const parsed = new URL(url);
      const method = String(init.method || 'GET').toUpperCase();
      const fields = parsed.searchParams.get('fields') || '';

      if (method === 'GET' && parsed.searchParams.get('ids')) {
        return json(Object.fromEntries(Object.values(data.sourceAds).map((ad) => [ad.id, { id: ad.id, name: ad.name }])));
      }
      if (method === 'GET' && parsed.pathname.endsWith(`/${data.draftAdset.id}`) && fields.includes('is_dynamic_creative')) {
        return json(data.draftAdset);
      }
      if (method === 'GET' && parsed.pathname.endsWith(`/${data.draftAdset.id}/ads`)) {
        mock.draftReads += 1;
        return json({ data: data.draftAds, paging: { cursors: {} } });
      }
      if (method === 'GET' && /\/\d+$/.test(parsed.pathname) && fields.includes('account_id')) {
        const id = parsed.pathname.split('/').pop();
        return json(data.sourceAds[id] || data.sourceAds['101']);
      }
      if (method === 'GET' && /\/act_\d+\/adsets$/.test(parsed.pathname)) {
        const requestId = ++mock.seq;
        const status = parsed.searchParams.get('effective_status') || '';
        const after = parsed.searchParams.get('after') || '';
        mock.adsetRequests.push({ id: requestId, status, after });
        return new Promise((resolveRequest) => {
          mock.adsetResolvers.set(requestId, resolveRequest);
        }).then(json);
      }
      if (method === 'POST' && /\/act_\d+\/ads$/.test(parsed.pathname)) {
        const body = JSON.parse(init.body || '{}');
        mock.adPosts.push(body);
        return json({ id: `new-ad-${mock.adPosts.length}` });
      }
      return json({ error: { message: `Unmocked Graph request: ${method} ${parsed.pathname}` } });
    };
  }, {
    sourceAds: {
      101: sourceAd('101', 'Source 101', 'creative-101', '701'),
      102: sourceAd('102', 'Source 102', 'creative-102', '702'),
      103: sourceAd('103', 'Source 103', 'creative-103', '703'),
    },
    draftAdset: {
      id: '100', name: 'Source ad set', account_id: '200', campaign_id: '300', is_dynamic_creative: false,
    },
    draftAds: [draftAd('401', '501', '701'), draftAd('402', '502', '702')],
  });
}

async function adsetRequests(worker) {
  return worker.evaluate(() => globalThis.__amhTest.adsetRequests.map(({ id, status, after }) => ({ id, status, after })));
}

async function resolveAdset(worker, id, body) {
  await worker.evaluate((requestId, payload) => {
    const resolver = globalThis.__amhTest.adsetResolvers.get(requestId);
    if (!resolver) throw new Error(`No pending ad-set request ${requestId}`);
    globalThis.__amhTest.adsetResolvers.delete(requestId);
    resolver(payload);
  }, id, body);
}

async function adPosts(worker) {
  return worker.evaluate(() => globalThis.__amhTest.adPosts);
}

async function mockDownloads(worker) {
  await worker.evaluate(() => {
    globalThis.__amhDownloadCalls = [];
    chrome.downloads.download = (options, callback) => {
      const id = globalThis.__amhDownloadCalls.length + 1;
      globalThis.__amhDownloadCalls.push({ id, fail: false, ...options });
      setTimeout(() => callback(id), 0);
    };
    chrome.downloads.search = (query, callback) => {
      if (query && typeof query.id === 'number') {
        const call = globalThis.__amhDownloadCalls.find((item) => item.id === query.id);
        setTimeout(() => callback(call ? [{
          id: call.id,
          state: 'complete',
          fileSize: 1234,
          filename: `C:\\Downloads\\${call.filename}`,
          mime: 'image/svg+xml',
        }] : []), 0);
        return;
      }
      setTimeout(() => callback([]), 0);
    };
  });
}

async function mockDownloadsPartial(worker) {
  await worker.evaluate(() => {
    globalThis.__amhDownloadCalls = [];
    let sequence = 0;
    chrome.downloads.download = (options, callback) => {
      sequence += 1;
      const id = sequence;
      const fail = options.filename.endsWith('2.jpg');
      globalThis.__amhDownloadCalls.push({ id, fail, ...options });
      setTimeout(() => callback(fail ? undefined : id), 0);
    };
    chrome.downloads.search = (query, callback) => {
      if (query && typeof query.id === 'number') {
        const call = globalThis.__amhDownloadCalls.find((item) => item.id === query.id);
        if (!call) {
          setTimeout(() => callback([]), 0);
          return;
        }
        setTimeout(() => callback([{
          id: call.id,
          state: call.fail ? 'interrupted' : 'complete',
          error: call.fail ? 'SERVER_BAD_CONTENT' : undefined,
          fileSize: call.fail ? 0 : 123,
          filename: `C:\\Downloads\\${call.filename}`,
          mime: 'image/svg+xml',
        }]), 0);
        return;
      }
      setTimeout(() => callback([]), 0);
    };
  });
}

function makeTestZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(0, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(0, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

async function closePopup(browser) {
  for (const target of browser.targets()) {
    if (target.type() !== 'page' || !target.url().endsWith(POPUP_PATH)) continue;
    const page = await target.page();
    if (page) await page.close().catch(() => {});
  }
  await delay(250);
}

async function openPopup(browser, worker) {
  await closePopup(browser);
  const before = new Set(browser.targets());
  let lastError = null;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      // Make sure a normal Ads Manager tab is active; the popup reads it.
      await worker.evaluate(async () => {
        const tabs = await chrome.tabs.query({ url: 'https://adsmanager.facebook.com/*' });
        if (tabs[0]?.id) await chrome.tabs.update(tabs[0].id, { active: true });
      });
      await worker.evaluate(() => chrome.action.openPopup());
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      await delay(250);
    }
  }
  if (lastError) throw lastError;
  const target = await browser.waitForTarget(
    (candidate) => candidate.type() === 'page' && candidate.url().endsWith(POPUP_PATH) && !before.has(candidate),
    { timeout: 10000 },
  );
  const page = await target.asPage();
  await page.waitForFunction(
    (version) => document.getElementById('versionLabel')?.textContent === `v${version}`,
    { timeout: 10000 },
    MANIFEST.version,
  );
  return page;
}

async function waitForSelection(page, text) {
  await page.waitForFunction(
    (wanted) => document.getElementById('selectionTitle')?.textContent === wanted,
    { timeout: 10000 },
    text,
  );
}

async function getFixtureStats(page) {
  return page.evaluate(() => window.__fixtureStats);
}

async function waitForDraftContentScript(worker) {
  const tabs = await worker.evaluate(() => chrome.tabs.query({ url: 'https://adsmanager.facebook.com/*' }));
  const tab = tabs.find((candidate) => candidate.url.includes('adsmanager')) || tabs[0];
  assert.ok(tab?.id, 'Ads Manager fixture tab not found');
  await until(async () => {
    try {
      const probe = await worker.evaluate(async (tabId) => chrome.tabs.sendMessage(
        tabId,
        { action: 'attachProbe' },
        { frameId: 0 },
      ), tab.id);
      return probe?.build;
    } catch {
      return false;
    }
  }, 'native draft content script');
  return tab.id;
}

async function run(name, task) {
  try {
    await task();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`FAIL ${name}\n     ${error.stack || error.message}`);
    process.exitCode = 1;
  }
}

await run('real popup: Paused wins over a stale All response and creates only PAUSED ads', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await installMock(worker);
    const options = await openOptions(browser, id);
    await setCheckbox(options, 'sidebarMode', false);
    await setCheckbox(options, 'autoRefresh', false);
    await options.close();

    const fixture = await browser.newPage();
    await serveFixture(fixture, SIMPLE_FIXTURE, ADS_URL);
    await fixture.bringToFront();

    const popup = await openPopup(browser, worker);
    await waitForSelection(popup, '3 ads selected');
    await popup.click('button[data-feature="duplicate"]');
    await popup.waitForFunction(() => document.getElementById('duplicateDialog')?.open, { timeout: 5000 });

    const all = await until(async () => (await adsetRequests(worker)).find((request) => request.status === ''), 'All statuses request');
    await popup.select('#statusFilter', 'PAUSED');
    const paused = await until(
      async () => (await adsetRequests(worker)).find((request) => request.status.includes('PAUSED')),
      'Paused request after the filter change',
    );

    assert.equal(await popup.$eval('#confirmDuplicate', (element) => element.disabled), true,
      'Create PAUSED ads must be disabled while the Paused page loads');
    assert.equal(await popup.$eval('#dupSummary', (element) => element.textContent),
      'Select at least one ad set to create PAUSED ads.', 'old selection must be cleared');

    await resolveAdset(worker, paused.id, page([adset('p1', 'Paused One', 'PAUSED')]));
    await popup.waitForFunction(() => document.getElementById('adsetList').textContent.includes('Paused One'), { timeout: 5000 });
    await resolveAdset(worker, all.id, page([
      adset('a1', 'Active One', 'ACTIVE'),
      adset('a2', 'Active Two', 'ACTIVE'),
    ], 'stale-cursor'));
    await delay(300);

    const listText = await popup.$eval('#adsetList', (element) => element.textContent);
    assert.ok(!listText.includes('Active One'), 'stale active row rendered');
    assert.ok(!listText.includes('Active Two'), 'stale active row rendered');
    assert.equal(await popup.$eval('#loadedCount', (element) => element.textContent), '1 loaded');
    assert.equal(await popup.$eval('#dupSummary', (element) => element.textContent),
      'Select at least one ad set to create PAUSED ads.');

    await popup.click('.adset-option input[type="checkbox"]');
    assert.equal(await popup.$eval('#dupSummary', (element) => element.textContent),
      'Create 3 PAUSED ads in 1 ad set.');
    assert.equal(await popup.$eval('#confirmDuplicate', (element) => element.disabled), false);
    await popup.click('#confirmDuplicate');

    const posts = await until(async () => {
      const rows = await adPosts(worker);
      return rows.length === 3 ? rows : null;
    }, 'three mocked ad creations');
    assert.deepEqual(posts.map((post) => post.adset_id), ['p1', 'p1', 'p1']);
    assert.deepEqual(posts.map((post) => post.status), ['PAUSED', 'PAUSED', 'PAUSED']);
    assert.deepEqual(posts.map((post) => post.creative.creative_id).sort(),
      ['creative-101', 'creative-102', 'creative-103']);
    await popup.waitForFunction(
      () => document.getElementById('status')?.textContent.includes('3 PAUSED ads created'),
      { timeout: 5000 },
    );
  });
});

await run('real popup: changing status clears an existing selection before the refresh finishes', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await installMock(worker);
    const options = await openOptions(browser, id);
    await setCheckbox(options, 'sidebarMode', false);
    await setCheckbox(options, 'autoRefresh', false);
    await options.close();

    const fixture = await browser.newPage();
    await serveFixture(fixture, SIMPLE_FIXTURE, ADS_URL);
    await fixture.bringToFront();
    const popup = await openPopup(browser, worker);
    await waitForSelection(popup, '3 ads selected');

    await popup.click('button[data-feature="duplicate"]');
    await popup.waitForFunction(() => document.getElementById('duplicateDialog')?.open, { timeout: 5000 });
    const all = await until(async () => (await adsetRequests(worker)).find((request) => request.status === ''), 'All statuses request');
    await resolveAdset(worker, all.id, page([adset('a1', 'Active One', 'ACTIVE')]));
    await popup.waitForFunction(() => document.getElementById('adsetList').textContent.includes('Active One'), { timeout: 5000 });
    await popup.click('.adset-option input[type="checkbox"]');
    assert.equal(await popup.$eval('#confirmDuplicate', (element) => element.disabled), false);

    await popup.select('#statusFilter', 'PAUSED');
    const paused = await until(
      async () => (await adsetRequests(worker)).find((request) => request.status.includes('PAUSED')),
      'Paused refresh request',
    );
    assert.equal(await popup.$eval('#confirmDuplicate', (element) => element.disabled), true,
      'old selection must not be submittable while Paused loads');
    assert.equal(await popup.$eval('#dupSummary', (element) => element.textContent),
      'Select at least one ad set to create PAUSED ads.');

    await resolveAdset(worker, paused.id, page([adset('p2', 'Paused Two', 'PAUSED')]));
    await popup.waitForFunction(() => document.getElementById('adsetList').textContent.includes('Paused Two'), { timeout: 5000 });
    assert.ok(!(await popup.$eval('#adsetList', (element) => element.textContent)).includes('Active One'));
    assert.equal(await adsetRequests(worker).then((rows) => rows.filter((row) => row.status.includes('PAUSED')).length), 1);
  });
});

await run('embedded sidebar loads the real helper on a fixture', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    const options = await openOptions(browser, id);
    await setCheckbox(options, 'sidebarMode', true);
    await options.close();

    const fixture = await browser.newPage();
    await serveFixture(fixture, SIMPLE_FIXTURE, ADSET_URL);
    await fixture.bringToFront();
    await worker.evaluate(() => chrome.storage.sync.set({ sidebarVisible: true }));

    const host = await fixture.waitForSelector('#amh-open-sidebar-host', { timeout: 10000 });
    assert.ok(host, 'sidebar host was not injected');
    const frame = await until(
      () => fixture.frames().find((candidate) => candidate.url().includes(`${POPUP_PATH}?mode=sidebar`)),
      'sidebar iframe',
    );
    await frame.waitForFunction(
      (version) => document.getElementById('versionLabel')?.textContent === `v${version}`,
      { timeout: 10000 },
      MANIFEST.version,
    );
    assert.equal(await frame.$eval('#selectionTitle', (element) => element.textContent), '1 ad set selected');
    assert.equal(await frame.$eval('button[data-feature="draft"]', (element) => element.disabled), false);
    assert.equal(await frame.$eval('button[data-feature="duplicate"]', (element) => element.disabled), true);

    await fixture.evaluate(() => {
      const sidebar = document.getElementById('amh-open-sidebar-host');
      sidebar.shadowRoot.querySelector('.close').click();
    });
    await fixture.waitForFunction(
      () => document.getElementById('amh-open-sidebar-host')?.style.display === 'none',
      { timeout: 5000 },
    );
    await worker.evaluate(() => chrome.storage.sync.set({ sidebarVisible: true }));
    await fixture.waitForFunction(
      () => document.getElementById('amh-open-sidebar-host')?.style.display === 'block',
      { timeout: 5000 },
    );
    const iframeBox = await fixture.evaluate(() => {
      const frameElement = document.getElementById('amh-open-sidebar-host').shadowRoot.querySelector('iframe');
      const rect = frameElement.getBoundingClientRect();
      return { width: rect.width, height: rect.height, title: frameElement.title };
    });
    assert.ok(iframeBox.width > 0 && iframeBox.height > 0, 'sidebar iframe has no size');
    assert.equal(iframeBox.title, 'Ads Manager Helper');
  });
});

await run('native draft: worker restart restores needs-inspection without a second Duplicate', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await installMock(worker);
    const options = await openOptions(browser, id);
    await setCheckbox(options, 'sidebarMode', false);
    await setCheckbox(options, 'autoRefresh', false);
    await options.close();

    const fixture = await browser.newPage();
    await serveFixture(fixture, DRAFT_FIXTURE, ADSET_URL);
    await fixture.bringToFront();
    await waitForDraftContentScript(worker);

    let popup = await openPopup(browser, worker);
    await waitForSelection(popup, '1 ad set selected');
    assert.equal(await popup.$eval('button[data-feature="draft"]', (element) => element.disabled), false);
    await popup.click('button[data-feature="draft"]');

    await until(async () => (await getFixtureStats(fixture))?.duplicateClicks === 1, 'the one accepted Duplicate click');
    const beforeRestart = await getFixtureStats(fixture);
    assert.equal(beforeRestart.duplicateClicks, 1);
    assert.equal(beforeRestart.publishClicks, 0);
    assert.ok(beforeRestart.postSubmissions <= 1, 'interruption should not submit more than the first post');

    const oldTarget = browser.targets().find(
      (candidate) => candidate.type() === 'service_worker' && candidate.url().endsWith(WORKER_PATH),
    );
    assert.ok(oldTarget, 'service worker target missing before restart');
    await worker.close();

    await until(async () => {
      try {
        const response = await popup.evaluate(() => chrome.runtime.sendMessage({ action: 'ping' }));
        return response?.ok === true;
      } catch {
        return false;
      }
    }, 'service worker wake-up through normal messaging', 10000);

    const newTarget = await browser.waitForTarget(
      (candidate) => candidate.type() === 'service_worker' && candidate.url().endsWith(WORKER_PATH) && candidate !== oldTarget,
      { timeout: 10000 },
    );
    const newWorker = await newTarget.worker();
    assert.ok(newWorker, 'restarted service worker missing');

    const run = await until(async () => {
      const status = await popup.evaluate(() => chrome.runtime.sendMessage({ action: 'draftStatus' }));
      const value = status?.result;
      return value && value.result?.status !== 'running' ? value : null;
    }, 'draft status after restart', 15000);

    assert.ok(['needs-inspection', 'completed'].includes(run.result.status),
      `unexpected status ${run.result.status}`);
    assert.equal(run.result.duplicationAttempted, true);
    assert.equal(run.result.rows.length, 2);

    const stored = await newWorker.evaluate(() => chrome.storage.session.get('nativeDraftRun'));
    assert.ok(stored.nativeDraftRun, 'nativeDraftRun missing from chrome.storage.session');
    assert.equal(stored.nativeDraftRun.result.duplicationAttempted, true);
    assert.ok(['needs-inspection', 'completed'].includes(stored.nativeDraftRun.result.status));
    assert.equal((await getFixtureStats(fixture)).duplicateClicks, 1,
      'a restarted worker must not click Duplicate again');

    // Reopen the helper by reloading the still-open popup document. This reruns
    // its init/refreshDraft path against the restarted worker.
    await popup.reload({ waitUntil: 'domcontentloaded' });
    await popup.waitForFunction(
      (version) => document.getElementById('versionLabel')?.textContent === `v${version}`,
      { timeout: 10000 },
      MANIFEST.version,
    );
    await popup.waitForFunction(() => document.getElementById('reviewDraft')?.hidden === false, { timeout: 10000 });
    assert.equal(await getFixtureStats(fixture).then((stats) => stats.duplicateClicks), 1);
    await popup.click('#reviewDraft');
    await popup.waitForFunction(
      () => document.getElementById('resultTitle')?.textContent === 'Needs inspection',
      { timeout: 5000 },
    );
    const resultText = await popup.$eval('#resultBody', (element) => element.innerText);
    const unverified = run.result.rows.filter((row) => !row.attached || !row.saved);
    if (unverified.length) {
      assert.ok(resultText.includes('Needs attention'), 'partial rows are not grouped for attention');
      for (const row of unverified) {
        assert.ok(resultText.includes(row.name || 'Ad'), 'failed row is missing from the report');
      }
    } else {
      assert.ok(resultText.includes('Verified unpublished drafts'), 'verified rows are not identified');
    }
    assert.ok(resultText.includes('Draft ad set: 101') || resultText.includes('Duplication was attempted'),
      'the restored run does not identify the created draft or uncertain duplicate');
  });
});

await run('Ads Library downloader: card control, settings and mocked download', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await mockDownloads(worker);

    const options = await openOptions(browser, id);
    await options.waitForFunction(
      () => document.getElementById('adlibVideoQuality')?.value === 'hd',
      { timeout: 10000 },
    );
    assert.equal(await options.$eval('#adlibCarouselOutput', (element) => element.value), 'stitched');
    assert.equal(await options.$eval('#adLibraryDownloader', (element) => element.checked), true);
    await options.select('#adlibCarouselOutput', 'individual');
    await options.waitForFunction(
      async () => (await chrome.storage.local.get('adlib.settings.v1'))['adlib.settings.v1']
        ?.defaults?.carouselOutput === 'individual',
      { timeout: 10000 },
    );
    await options.select('#adlibCarouselOutput', 'stitched');
    await options.waitForFunction(
      async () => (await chrome.storage.local.get('adlib.settings.v1'))['adlib.settings.v1']
        ?.defaults?.carouselOutput === 'stitched',
      { timeout: 10000 },
    );

    // The gate defaults on. Turning it off must keep the card controls away
    // until the page is reloaded with the setting back on.
    await options.click('#adLibraryDownloader');
    await options.waitForFunction(
      async () => (await chrome.storage.sync.get('adLibraryDownloader')).adLibraryDownloader === false,
      { timeout: 10000 },
    );
    await options.close();

    const offscreenPing = await worker.evaluate(async () => {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
      });
      if (!contexts.length) {
        await chrome.offscreen.createDocument({
          url: 'vendor/adlibrary/offscreen.html',
          reasons: [chrome.offscreen.Reason.BLOBS],
          justification: 'Verify the vendored carousel stitcher loads in the browser test.',
        });
      }
      const pong = await chrome.runtime.sendMessage({ target: 'adlib-offscreen', op: 'ping' });
      await chrome.offscreen.closeDocument();
      return pong;
    });
    assert.equal(offscreenPing?.ok, true, 'vendored offscreen document did not answer');

    const page = await browser.newPage();
    await serveFixture(page, ADLIB_FIXTURE, ADLIB_URL, {
      navHost: 'https://www.facebook.com/',
      assets: {
        [ADLIB_SVG_URL]: { contentType: 'image/svg+xml', body: ADLIB_SVG },
      },
    });
    await delay(2500);
    assert.equal(await page.$('[data-adlib-inline="download"]'), null,
      'download control appeared while the gate was off');

    await worker.evaluate(() => chrome.storage.sync.set({ adLibraryDownloader: true }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-adlib-inline="download"]', { timeout: 10000 });
    assert.ok(await page.$('[data-adlib-inline="settings"]'), 'floating download settings control missing');
    const pagesBefore = (await browser.pages()).length;
    await page.evaluate(() => {
      document.querySelector('[data-adlib-inline="download"]').shadowRoot.querySelector('button').click();
    });

    const job = await until(async () => {
      const bag = await worker.evaluate(() => chrome.storage.local.get('adlib.jobs.v1'));
      return (bag['adlib.jobs.v1'] || []).find(
        (candidate) => candidate.adId === '1234567890123' && candidate.downloads?.length,
      ) || null;
    }, 'Ads Library download job');

    const calls = await until(async () => {
      const rows = await worker.evaluate(() => globalThis.__amhDownloadCalls);
      return rows.length ? rows : null;
    }, 'mocked download start');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, ADLIB_SVG_URL);
    assert.equal(calls[0].filename, 'AdLibrary/ad-1234567890123/1.jpg');
    assert.equal(calls[0].conflictAction, 'uniquify');
    assert.equal(calls[0].saveAs, false);

    const completed = await until(async () => {
      const bag = await worker.evaluate(() => chrome.storage.local.get('adlib.jobs.v1'));
      const row = (bag['adlib.jobs.v1'] || []).find((candidate) => candidate.id === job.id);
      return row?.status === 'completed' ? row : null;
    }, 'mocked download completion');
    assert.equal(completed.assets.length, 1);
    assert.equal((await browser.pages()).length, pagesBefore,
      'clicking Download must not open a brand link tab');
    await page.waitForFunction(() => {
      const button = document.querySelector('[data-adlib-inline="download"]')
        ?.shadowRoot?.querySelector('button');
      return button?.dataset.state === 'done';
    }, { timeout: 10000 });
  });
});

await run('Ads Library downloader: partial carousel shows a warning, not a failure', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await mockDownloadsPartial(worker);

    const options = await openOptions(browser, id);
    await options.waitForFunction(
      () => document.getElementById('adlibCarouselOutput')?.value === 'stitched',
      { timeout: 10000 },
    );
    await options.select('#adlibCarouselOutput', 'both');
    await options.waitForFunction(
      async () => (await chrome.storage.local.get('adlib.settings.v1'))['adlib.settings.v1']
        ?.defaults?.carouselOutput === 'both',
      { timeout: 10000 },
    );
    await options.close();

    const page = await browser.newPage();
    await serveFixture(page, ADLIB_PARTIAL_FIXTURE, ADLIB_PARTIAL_URL, {
      navHost: 'https://www.facebook.com/',
      assets: {
        [ADLIB_PARTIAL_A]: { contentType: 'image/svg+xml', body: ADLIB_SVG },
        [ADLIB_PARTIAL_B]: { contentType: 'image/svg+xml', body: ADLIB_SVG },
      },
    });
    await page.waitForSelector('[data-adlib-inline="download"]', { timeout: 10000 });
    await page.evaluate(() => {
      document.querySelector('[data-adlib-inline="download"]').shadowRoot.querySelector('button').click();
    });

    const button = await until(async () => {
      const value = await page.evaluate(() => {
        const control = document.querySelector('[data-adlib-inline="download"]')
          ?.shadowRoot?.querySelector('button');
        return control?.dataset.state === 'partial'
          ? { state: control.dataset.state, label: control.getAttribute('aria-label'), title: control.title }
          : null;
      });
      return value;
    }, 'partial download state', 20000);
    assert.equal(button.state, 'partial');
    assert.equal(button.label, 'Ad saved partially');
    assert.ok(/fail|partial/i.test(button.title), `unexpected button title: ${button.title}`);

    const jobs = await worker.evaluate(() => chrome.storage.local.get('adlib.jobs.v1'));
    const job = (jobs['adlib.jobs.v1'] || []).find((candidate) => candidate.adId === '9876543210123');
    assert.equal(job.status, 'completed-with-errors');
    assert.ok(job.downloads.some((row) => row.state === 'complete'), 'no successful card');
    assert.ok(job.downloads.some((row) => row.state === 'failed'), 'no failed card');
    assert.ok(job.stitches.some((row) => row.state === 'failed'), 'no failed stitch');
  });
});

await run('settings updater: checks the latest GitHub release and offers the update', async () => {
  await withBrowser(async (browser) => {
    const { id } = await startExtension(browser);
    const api = 'https://api.github.com/repos/IamAhmad-R/meta-ads-manager-clone-helper/releases/latest';
    const release = {
      tag_name: 'v9.9.9',
      name: 'v9.9.9',
      html_url: 'https://github.com/IamAhmad-R/meta-ads-manager-clone-helper/releases/tag/v9.9.9',
      body: 'Test release notes for the updater.',
      published_at: '2026-11-30T00:00:00Z',
      assets: [{
        name: 'meta-ads-manager-clone-helper-9.9.9.zip',
        browser_download_url: 'https://github.com/IamAhmad-R/meta-ads-manager-clone-helper/releases/download/v9.9.9/meta-ads-manager-clone-helper-9.9.9.zip',
        size: 1234,
      }],
    };

    const options = await browser.newPage();
    await options.setRequestInterception(true);
    options.on('request', (request) => {
      if (request.url() === api) {
        request.respond({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(release),
        });
        return;
      }
      request.continue().catch(() => {});
    });
    await options.goto(`chrome-extension://${id}/ui/options.html`, { waitUntil: 'domcontentloaded' });
    await options.waitForFunction(
      (version) => document.getElementById('updateCurrent')?.textContent === `v${version}`,
      { timeout: 10000 },
      MANIFEST.version,
    );
    assert.equal(await options.$eval('#updateLatest', (element) => element.textContent), 'Not checked');
    assert.equal(await options.evaluate(() => typeof window.showDirectoryPicker), 'function');
    await options.click('#checkUpdates');
    await options.waitForFunction(
      () => document.getElementById('updateLatest')?.textContent === 'v9.9.9',
      { timeout: 10000 },
    );
    assert.equal(await options.$eval('#updateNow', (element) => element.hidden), false);
    assert.equal(await options.$eval('#downloadUpdate', (element) => element.hidden), false);
    assert.ok((await options.$eval('#updateNotes', (element) => element.textContent))
      .includes('Test release notes'));
    assert.ok((await options.$eval('#updateStatus', (element) => element.textContent))
      .includes('v9.9.9 is available'));
  });
});

await run('settings updater: writes the release ZIP into the selected folder', async () => {
  await withBrowser(async (browser) => {
    const { id } = await startExtension(browser);
    const api = 'https://api.github.com/repos/IamAhmad-R/meta-ads-manager-clone-helper/releases/latest';
    const assetUrl = 'https://github.com/IamAhmad-R/meta-ads-manager-clone-helper/releases/download/v9.9.9/meta-ads-manager-clone-helper-9.9.9.zip';
    const zip = makeTestZip([
      {
        name: 'manifest.json',
        data: JSON.stringify({
          manifest_version: 3,
          name: 'Meta Ads Manager Clone Helper',
          version: '9.9.9',
        }),
      },
      { name: 'src/update-marker.js', data: 'export const updated = true;\n' },
      { name: 'update-marker.txt', data: 'update fixture\n' },
    ]);
    const release = {
      tag_name: 'v9.9.9',
      name: 'v9.9.9',
      html_url: 'https://github.com/IamAhmad-R/meta-ads-manager-clone-helper/releases/tag/v9.9.9',
      body: 'Release notes for the direct updater test.',
      published_at: '2026-11-30T00:00:00Z',
      assets: [{
        name: 'meta-ads-manager-clone-helper-9.9.9.zip',
        browser_download_url: assetUrl,
        size: zip.length,
      }],
    };

    const options = await browser.newPage();
    await options.setRequestInterception(true);
    options.on('request', (request) => {
      if (request.url() === api) {
        request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(release) });
        return;
      }
      if (request.url() === assetUrl) {
        request.respond({ status: 200, contentType: 'application/zip', body: zip });
        return;
      }
      request.continue().catch(() => {});
    });
    await options.goto(`chrome-extension://${id}/ui/options.html`, { waitUntil: 'domcontentloaded' });
    await options.waitForFunction(() => document.getElementById('updateCurrent')?.textContent?.startsWith('v'));

    const pickerType = await options.evaluate(() => typeof window.showDirectoryPicker);
    if (pickerType !== 'function') {
      // The fallback remains the supported path on browsers without the picker.
      await options.click('#checkUpdates');
      await options.waitForFunction(() => document.getElementById('updateLatest')?.textContent === 'v9.9.9');
      assert.equal(await options.$eval('#updateNow', (element) => element.hidden), true);
      return;
    }

    await options.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const directory = await root.getDirectoryHandle('amh-update-test', { create: true });
      const manifest = await directory.getFileHandle('manifest.json', { create: true });
      const writable = await manifest.createWritable();
      await writable.write(JSON.stringify({
        manifest_version: 3,
        name: chrome.runtime.getManifest().name,
        version: chrome.runtime.getManifest().version,
      }));
      await writable.close();
      window.__amhUpdateDirectory = directory;
      window.showDirectoryPicker = async () => directory;
      window.confirm = () => true;
      const originalSetTimeout = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...args) => {
        if (ms === 900) {
          window.__amhUpdateReloadScheduled = true;
          return 0;
        }
        return originalSetTimeout(fn, ms, ...args);
      };
    });

    await options.click('#checkUpdates');
    await options.waitForFunction(
      () => document.getElementById('updateLatest')?.textContent === 'v9.9.9',
      { timeout: 10000 },
    );
    assert.equal(await options.$eval('#updateNow', (element) => element.hidden), false);
    await options.click('#updateNow');
    await options.waitForFunction(
      () => window.__amhUpdateReloadScheduled === true,
      { timeout: 15000 },
    );
    const written = await options.evaluate(async () => {
      const directory = window.__amhUpdateDirectory;
      const marker = await directory.getFileHandle('update-marker.txt');
      const sourceDirectory = await directory.getDirectoryHandle('src').catch(() => null);
      const source = sourceDirectory
        ? await sourceDirectory.getFileHandle('update-marker.js').catch(() => null)
        : null;
      const manifest = await directory.getFileHandle('manifest.json');
      return {
        marker: await (await marker.getFile()).text(),
        source: source ? await (await source.getFile()).text() : null,
        version: JSON.parse(await (await manifest.getFile()).text()).version,
        scheduled: window.__amhUpdateReloadScheduled,
      };
    });
    assert.equal(written.marker, 'update fixture\n');
    assert.equal(written.source, 'export const updated = true;\n');
    assert.equal(written.version, '9.9.9');
    assert.equal(written.scheduled, true);
  });
});

await analyticsBrowserTests({ run, withBrowser, startExtension, serveFixture, until, delay, root: ROOT });
await accountUtilitiesBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root: ROOT });
if (process.argv.includes('--compare-idle')) {
  await run('research idle resource comparison against v1.8.2', () =>
    compareIdle({ withBrowser, startExtension, serveFixture, delay, root: ROOT }));
}

console.log(`\n${passed} browser checks passed`);
if (failures.length) console.log(`${failures.length} failed`);
