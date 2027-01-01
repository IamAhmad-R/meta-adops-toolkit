import { compareResearchShadow } from './research-shadow.mjs';
import { compareResearchCheckpoint } from './research-performance.mjs';
import { analyticsBrowserTests, compareIdle } from './analytics-browser-test.mjs';
import { accountUtilitiesBrowserTests } from './account-utilities-browser-test.mjs';
import { columnManagerBrowserTests } from './column-manager-browser-test.mjs';
import { pixelBrowserTests } from './pixel-browser-test.mjs';
// Real-browser regression tests for the extension. Loads extension/ as an
// unpacked Chromium extension, drives the actual popup and sidebar, mocks every
// Meta Graph response in the service worker. No live Meta request or mutation is made.
//
// Run with: npm run test:browser
// Set CHROME_PATH to a Chromium/Chrome for Testing binary if auto-detection
// picks the wrong one. A fresh temporary profile is used unless
// AMH_KEEP_PROFILE=1 is set.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSION = join(ROOT, 'extension');
const MANIFEST = JSON.parse(readFileSync(join(EXTENSION, 'manifest.json'), 'utf8'));
const WORKER_PATH = MANIFEST.background.service_worker;
const POPUP_PATH = MANIFEST.action.default_popup;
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
const ADLIB_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#086d64"/></svg>';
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
let shardIndex = 0;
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

async function withBrowser(task, extension = EXTENSION, existingProfile) {
  const chrome = findChrome();
  if (!chrome) throw new Error('No Chrome/Chromium found. Set CHROME_PATH and retry.');
  const profile = existingProfile || mkdtempSync(join(tmpdir(), 'amh-browser-test-'));
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    pipe: true,
    enableExtensions: true,
    userDataDir: profile,
    defaultViewport: { width: 1280, height: 900 },
    args: [
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-component-update',
      '--enable-precise-memory-info',
    ],
  });
  try {
    await browser.installExtension(extension);
    await task(browser);
  } finally {
    await browser.close().catch(() => {});
    if (!existingProfile) {
      if (process.env.AMH_KEEP_PROFILE) console.log(`     profile kept: ${profile}`);
      else rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    }
  }
}

async function startExtension(browser, workerPath = WORKER_PATH) {
  const target = await browser.waitForTarget(
    (candidate) => candidate.type() === 'service_worker' && candidate.url().endsWith(workerPath),
    { timeout: 20000 },
  );
  const worker = await target.worker();
  if (!worker) throw new Error('Extension service worker did not start.');
  return { target, worker, id: new URL(target.url()).host };
}

async function openOptions(browser, id, section = '') {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${id}/ui/options.html${section ? '#' + section : ''}`, { waitUntil: 'domcontentloaded' });
  return page;
}

async function setCheckbox(page, id, enabled) {
  const section = await page.$eval(`#${id}`, (element) => element.closest('[data-section]')?.dataset.section);
  if (section && await page.$eval(`#${id}`, (element) => !element.getClientRects().length)) {
    await page.click(`.settings-nav a[href="#${section}"]`);
  }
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
      request.respond({ status: 200, contentType: asset.contentType, body: asset.body, headers: asset.headers });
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
    account_id: '200',
    tracking_specs: [],
    creative: {
      id: creativeId,
      object_type: 'SHARE',
      effective_object_story_id: `600_${postId}`,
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
      sourceReads: [],
    };
    globalThis.__amhTest = mock;
    globalThis.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input.url;
      const parsed = new URL(url);
      const method = String(init.method || 'GET').toUpperCase();
      const fields = parsed.searchParams.get('fields') || '';

      if (method === 'GET' && parsed.searchParams.get('ids')) {
        return json(Object.fromEntries(Object.values(data.sourceAds).filter(({ id }) => id !== mock.missingPreview).map((ad) => [ad.id, {
          ...ad, name: mock.previewName && ad.id === '101' ? mock.previewName : ad.name,
          preview_shareable_link: `https://example.invalid/preview/${ad.id}`,
          adset: { name: 'Prospecting' }, campaign: { name: 'Campaign One' },
        }])));
      }
      if (method === 'GET' && /\/\d+$/.test(parsed.pathname) && fields.includes('account_id')) {
        const id = parsed.pathname.split('/').pop();
        mock.sourceReads.push(id);
        if (mock.unavailableSource === id) {
          return Response.json({ error: { code: 100, message: 'Fixture ad unavailable.' } }, { status: 400 });
        }
        const source = data.sourceAds[id] || data.sourceAds['101'];
        return json(mock.carousel && id === '101' ? { ...source, creative: { ...source.creative,
          object_story_spec: { page_id: '1234', link_data: { call_to_action: { type: 'SHOP_NOW' },
            child_attachments: Array.from({ length: 4 }, (_, index) => ({ image_hash: 'image-' + index })) } },
        } } : source);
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
        if (mock.unknownCreative === body.creative.creative_id) throw new TypeError('Fixture response lost');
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

async function run(name, task) {
  if (process.argv.includes('--creative-enhancements') && !name.startsWith('Creative enhancements:')) return;
  if (process.argv.includes('--destination-treemap') && !name.startsWith('Destination treemap:')) return;
  if (process.argv.includes('--research-metadata') && !name.startsWith('Research metadata:')) return;
  if (process.argv.includes('--research-background') && !name.startsWith('Research background:')) return;
  if (process.argv.includes('--downloader') && !name.startsWith('Ads Library downloader:')) return;
  if (process.argv.includes('--downloader-position') && !name.startsWith('Ads Library downloader: card layering')) return;
  if (process.argv.includes('--new-actions') && !/copies a carousel|saves all selected videos|brand navigation|column |budget utility|bare website domain|partial carousel/.test(name)) return;
  if (process.argv.includes('--updater') && !name.startsWith('settings updater:')) return;
  if (process.argv.includes('--shopify-native') && !name.startsWith('Find Brand Ads reports Shopify-native')) return;
  if (process.argv.includes('--shopify-blockers') && name !== 'Native Shopify pixel blocker replay') return;
  if (process.argv.includes('--remediation') && !name.startsWith('real popup: remediation') &&
      !name.startsWith('Find Brand Ads groups multiple Google Ads IDs')) return;
  if (process.argv.includes('--pixel-audit') && name !== 'Matched pixel popup benchmark') return;
  if (process.argv.includes('--pixel-storefronts') && name !== 'Public storefront markup with uBO Lite') return;
  if (process.argv.includes('--google-ads-blockers') && name !== 'Google Ads evidence with uBO Lite') return;
  if (process.argv.includes('--google-ads-benchmark') && name !== 'Three-build Google Ads popup benchmark') return;
  if (process.argv.includes('--ui-audit') && name !== 'Matched extension UI audit') return;
  if (process.argv.some((arg) => ['--unslop-before', '--unslop-preview', '--unslop-benchmark', '--unslop-final'].includes(arg)) &&
      name !== 'Unslop UI evidence') return;
  if (process.argv.includes('--brand-discovery') && !name.startsWith('Find Brand Ads')) return;
  if (process.argv.includes('--research-hotfix') && !name.startsWith('Research hotfix') &&
      name !== 'Top Ads filters, previews, paging, and shared age state') return;
  if (process.env.AMH_HOTFIX_BASELINE && name !== 'Research hotfix detects split Library ID labels across creative formats') return;
  if (process.argv.includes('--research-shadow') && name !== 'Research response shadow experiment') return;
  if (process.argv.some((arg) => ['--research-phase2-benchmark', '--research-growing-benchmark', '--research-boundary-benchmark'].includes(arg)) &&
      name !== 'Phase 2 research benchmark') return;
  // --shard=1/3 runs every third check, so separate processes can split the suite.
  const shard = process.argv.find((arg) => /^--shard=\d+\/\d+$/.test(arg))?.slice(8).split('/').map(Number);
  if (shard && shardIndex++ % shard[1] !== shard[0] - 1) return;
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

if (process.argv.some((arg) => ['--unslop-before', '--unslop-preview', '--unslop-benchmark', '--unslop-final'].includes(arg))) {
  const { captureUnslop } = await import('./unslop-audit.mjs');
  await run('Unslop UI evidence', () => captureUnslop({ root: ROOT, withBrowser, startExtension, serveFixture, delay }));
}
if (process.argv.includes('--ui-audit')) {
  const { compareUI } = await import('./ui-release-audit.mjs');
  await run('Matched extension UI audit', () => compareUI({ root: ROOT, withBrowser, startExtension, serveFixture }));
}
if (process.argv.includes('--pixel-audit')) {
  const { comparePixelPopup } = await import('./pixel-popup-benchmark.mjs');
  await run('Matched pixel popup benchmark', () => comparePixelPopup({ root: ROOT, withBrowser, startExtension, serveFixture, delay }));
}
if (process.argv.includes('--pixel-storefronts')) {
  const { replayStorefronts } = await import('./pixel-storefront-replay.mjs');
  await run('Public storefront markup with uBO Lite', () => replayStorefronts({ root: ROOT, withBrowser, serveFixture, until }));
}
if (process.argv.includes('--google-ads-blockers')) {
  const { replayStorefronts } = await import('./pixel-storefront-replay.mjs');
  await run('Google Ads evidence with uBO Lite', () => replayStorefronts({ root: ROOT, withBrowser, serveFixture, until }, true));
}
if (process.argv.includes('--shopify-blockers')) {
  const { replayNativeShopify } = await import('./pixel-storefront-replay.mjs');
  await run('Native Shopify pixel blocker replay', () => replayNativeShopify({ root: ROOT, withBrowser, serveFixture, until }));
}
if (process.argv.includes('--google-ads-benchmark')) {
  const { comparePixelPopup } = await import('./pixel-popup-benchmark.mjs');
  const output = join(ROOT, 'analysis', 'google-ads-verification', 'benchmark');
  const baseline = join(ROOT, 'analysis', 'pixel-release-verification', 'github-download-v2.6.0', 'unpacked');
  const preview = join(ROOT, 'analysis', 'unslop-preview', 'unpacked-preview');
  await run('Three-build Google Ads popup benchmark', () =>
    comparePixelPopup({ root: ROOT, withBrowser, startExtension, serveFixture, delay }, { output, baseline, baselineVersion: '2.6.0', preview }));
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
    if (process.argv.includes('--popup-screenshots')) {
      const capture = async (name) =>
        (await popup.$('body')).screenshot({ path: join(ROOT, 'docs', 'screenshots', name) });
      await popup.waitForFunction(() => !document.getElementById('adNames').hidden);
      await capture('main.png');
      await popup.click('button[data-feature="carousel"]');
      await popup.waitForSelector('#placementDialog[open]');
      await capture('placement-review.png');
      await popup.click('#placementDialog button[value="cancel"]');
      await popup.click('button[data-feature="previews"]');
      await popup.waitForSelector('#previewTable tbody tr');
      await capture('previews.png');
      await popup.click('#backToMain');
    }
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

await run('Creative enhancements: reviews an active asset-feed ad, prevents replays, and recovers without writing', async () => {
  const profile = mkdtempSync(join(tmpdir(), 'amh-enhancement-restart-'));
  let server;
  let interruptedPlan;
  try {
    await withBrowser(async browser => {
      const { worker, id } = await startExtension(browser);
      await installMock(worker);
      const options = await openOptions(browser, id);
      await setCheckbox(options, 'sidebarMode', false);
      await options.close();
      await worker.evaluate(() => {
        const base = globalThis.fetch;
        const original = { id: '2001', account_id: '200', object_story_id: '9001_1', effective_object_story_id: '9001_1',
          url_tags: 'source=keep', name: 'Original creative', object_story_spec: { page_id: '9001' },
          asset_feed_spec: { bodies: [{ text: 'Keep this placement copy' }] },
          degrees_of_freedom_spec: { creative_features_spec: { text_optimizations: { enroll_status: 'OPT_IN' } } } };
        const fixture = {
          posts: [],
          ad: { id: '101', account_id: '200', adset_id: '800', campaign_id: '900', name: 'Active fixture',
            status: 'ACTIVE', configured_status: 'ACTIVE', effective_status: 'ACTIVE',
            tracking_specs: [{ pixel: ['88'] }], creative: { id: '2001' } },
        };
        globalThis.enhancementFixture = fixture;
        globalThis.fetch = async (input, init) => {
          const url = new URL(input);
          const id = url.pathname.split('/').at(-1);
          if (init.method === 'POST' && ['adcreatives', '101'].includes(id)) {
            if (!url.pathname.startsWith('/v27.0/')) throw new Error('Unexpected enhancement API version');
            const payload = JSON.parse(init.body);
            fixture.posts.push([id, payload]);
            if (id === 'adcreatives') {
              fixture.replacement = { ...payload, id: '2002', account_id: '200', effective_object_story_id: '9001_2',
                object_story_spec: original.object_story_spec };
              return Response.json({ id: '2002' });
            }
            fixture.ad.creative.id = payload.creative.creative_id;
            if (fixture.interrupt) return new Promise(() => {});
            return Response.json({ success: true });
          }
          if (id === '2001') return Response.json(original);
          if (id === '2002') return Response.json(fixture.replacement);
          if (id === '101' && url.searchParams.get('fields') === 'preview_shareable_link') {
            return Response.json({ preview_shareable_link: 'https://www.facebook.com/ads/preview/123' });
          }
          if (id === '101' && url.searchParams.get('fields')?.includes('configured_status')) {
            return Response.json(fixture.ad);
          }
          if (['102', '103'].includes(id) && url.searchParams.get('fields')?.includes('configured_status')) {
            return Response.json({ ...fixture.ad, id, name: 'Unknown delivery fixture', effective_status: null });
          }
          return base(input, init);
        };
      });
      const fixture = await browser.newPage();
      await serveFixture(fixture, SIMPLE_FIXTURE, ADS_URL);
      const popup = await openPopup(browser, worker);
      await waitForSelection(popup, '3 ads selected');
      const unconfirmed = await popup.evaluate(() => chrome.runtime.sendMessage({ action: 'turnOffEnhancements', confirmed: true }));
      assert.match(unconfirmed.error, /fresh, confirmed/);
      await popup.evaluate(() => {
        const send = chrome.runtime.sendMessage.bind(chrome.runtime);
        chrome.runtime.sendMessage = async (message) => {
          const response = await send(message);
          if (message.action === 'reviewEnhancements') {
            globalThis.lastEnhancementPlan = response.result?.planId;
            globalThis.lastEnhancementNonce = message.reviewNonce;
          }
          return response;
        };
      });
      const open = () => popup.click('button[data-feature="enhancements"]');
      await open();
      await popup.waitForFunction(() => !document.querySelector('#confirmEnhancements').disabled);
      const review = await popup.$eval('#enhancementPreview', node => node.textContent);
      assert.match(review, /text_optimizations: OPT_IN → OPT_OUT/);
      assert.match(review, /Configured ACTIVE.*Delivery ACTIVE/);
      assert.match(review, /Social proof will reset.*likes, comments and shares/);
      assert.match(review, /recognized delivery status/);
      assert.match(await popup.$eval('#confirmEnhancements', node => node.textContent), /Apply to 1 reviewed ad$/);
      assert.equal(await popup.$eval('#enhancementPreview a', link => link.rel), 'noopener noreferrer');
      const noConsent = await popup.evaluate(() =>
        chrome.runtime.sendMessage({ action: 'turnOffEnhancements', planId: lastEnhancementPlan, reviewNonce: lastEnhancementNonce, confirmed: false }));
      assert.match(noConsent.error, /fresh, confirmed/);
      assert.deepEqual(await worker.evaluate(() => enhancementFixture.posts), []);
      await popup.click('#enhancementDialog button[value="cancel"]');
      assert.deepEqual(await worker.evaluate(() => enhancementFixture.posts), []);
      await open();
      await popup.waitForFunction(() => !document.querySelector('#confirmEnhancements').disabled);
      await worker.evaluate(() => chrome.storage.sync.set({ pdProductBrowsing: false }));
      const stale = await popup.evaluate(() =>
        chrome.runtime.sendMessage({ action: 'turnOffEnhancements', planId: lastEnhancementPlan, reviewNonce: lastEnhancementNonce, confirmed: true }));
      assert.match(stale.error, /preferences changed/);
      assert.deepEqual(await worker.evaluate(() => enhancementFixture.posts), []);
      await popup.click('#enhancementDialog button[value="cancel"]');
      await open();
      await popup.waitForFunction(() => !document.querySelector('#confirmEnhancements').disabled);
      const wrongNonce = await popup.evaluate(() => chrome.runtime.sendMessage({ action: 'turnOffEnhancements',
        planId: lastEnhancementPlan, reviewNonce: crypto.randomUUID(), confirmed: true }));
      assert.match(wrongNonce.error, /fresh, confirmed/);
      await popup.evaluate(() => {
        const control = document.querySelector('#confirmEnhancements');
        control.click();
        control.click();
      });
      await popup.waitForFunction(() => document.querySelector('#resultBody').textContent.includes('Succeeded and verified'));
      assert.match(await popup.$eval('#resultBody', node => node.textContent), /Original creative 2001.*New creative 2002/);
      const replay = await popup.evaluate(() => chrome.runtime.sendMessage({ action: 'turnOffEnhancements', planId: lastEnhancementPlan, reviewNonce: lastEnhancementNonce, confirmed: true }));
      assert.match(replay.error, /fresh, confirmed/);
      const actual = await worker.evaluate(() => enhancementFixture);
      assert.equal(actual.posts.length, 2);
      assert.deepEqual(actual.posts[1], ['101', { creative: { creative_id: '2002' } }]);
      assert.deepEqual(actual.ad.tracking_specs, [{ pixel: ['88'] }]);
      assert.equal(actual.ad.status, 'ACTIVE');
      assert.deepEqual(actual.posts[0][1].asset_feed_spec, { bodies: [{ text: 'Keep this placement copy' }] });
      assert.equal(Object.hasOwn(actual.posts[0][1], 'object_story_id'), false);
      await popup.click('#resultDialog button[value="close"]');
      await open();
      await popup.waitForFunction(() => document.querySelector('#enhancementPreview').textContent.includes('No supported'));
      await popup.click('#checkEnhancements');
      await popup.waitForSelector('#resultDialog[open]');
      assert.equal(await worker.evaluate(() => enhancementFixture.posts.length), 2);

      // Terminate the worker while a mocked association has happened on the
      // server but the response has not reached the extension.
      await worker.evaluate(() => {
        enhancementFixture.ad.creative.id = '2001';
        enhancementFixture.interrupt = true;
      });
      await popup.click('#resultDialog button[value="close"]');
      await open();
      await popup.waitForFunction(() => !document.querySelector('#confirmEnhancements').disabled);
      interruptedPlan = await popup.evaluate(() => ({ planId: lastEnhancementPlan, reviewNonce: lastEnhancementNonce }));
      await popup.click('#confirmEnhancements');
      await until(() => worker.evaluate(() => enhancementFixture.posts.length === 4), 'attachment in flight');
      server = await worker.evaluate(() => enhancementFixture);
    }, EXTENSION, profile);

    await withBrowser(async browser => {
      const { worker: restarted } = await startExtension(browser);
      await restarted.evaluate(() => chrome.storage.session.set({ fbAccessToken: 'browser-test-token' }));
      const stored = await restarted.evaluate(async () => (await chrome.storage.local.get('enhancementReceipt:101'))['enhancementReceipt:101']);
      assert.equal(stored.stage, 'attaching');
      assert.equal(stored.outcome, 'unknown');
      assert.equal(stored.sourceCreativeId, '2001');
      assert.equal(stored.newCreativeId, '2002');
      await restarted.evaluate(({ ad, replacement }) => {
        globalThis.recoveryRequests = [];
        globalThis.fetch = async (input, init) => {
          const id = new URL(input).pathname.split('/').at(-1);
          recoveryRequests.push(init.method);
          if (init.method !== 'GET') throw Error('Recovery must not submit writes');
          if (id === '101') return Response.json(ad);
          if (id === '2002') return Response.json(replacement);
          return Response.json({});
        };
      }, server);
      const source = await browser.newPage();
      await serveFixture(source, SIMPLE_FIXTURE, ADS_URL);
      const reopened = await openPopup(browser, restarted);
      await waitForSelection(reopened, '3 ads selected');
      const invalidated = await reopened.evaluate(plan => chrome.runtime.sendMessage({ action: 'turnOffEnhancements', ...plan, confirmed: true }), interruptedPlan);
      assert.match(invalidated.error, /fresh, confirmed/);
      await reopened.click('button[data-feature="enhancements"]');
      await reopened.waitForFunction(() => document.getElementById('enhancementPreview').textContent.includes('needs recovery'));
      assert.equal(await reopened.$eval('#confirmEnhancements', el => el.disabled), true);
      await reopened.click('#checkEnhancements');
      await reopened.waitForFunction(() => document.getElementById('resultBody').textContent.includes('Succeeded and verified'));
      assert.ok((await restarted.evaluate(() => recoveryRequests)).every(method => method === 'GET'));

    }, EXTENSION, profile);
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
});

await run('real popup: saves all selected videos to one folder without a dialog per file', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await installMock(worker);
    await worker.evaluate(() => {
      const names = { 101: 'Hook A / UGC', 102: 'Static', 103: 'Hook C', 104: 'Twin', 105: 'Twin' };
      globalThis.videoReport = null;
      globalThis.fetch = async (input) => {
        const url = new URL(input);
        if (url.searchParams.get('ids')) return Response.json(Object.fromEntries(Object.entries(names).map(([adId, name]) =>
          [adId, { id: adId, name, account_id: '200', creative: adId === '102' ? { id: '1' } : { id: '1', video_id: '9' + adId } }])));
        if (url.pathname.endsWith('/insights')) {
          globalThis.videoReport = url.searchParams.get('date_preset');
          return Response.json({ data: [{ ad_id: '101', actions: [{ action_type: 'omni_purchase', value: '7' }] }] });
        }
        return Response.json(url.pathname.endsWith('/9103') ? { id: '9103' } : { source: `https://video.fbcdn.net${url.pathname.slice(-5)}.mp4` });
      };
    });
    const options = await openOptions(browser, id);
    await setCheckbox(options, 'sidebarMode', false);
    await options.close();
    const fixture = await browser.newPage();
    await serveFixture(fixture, SIMPLE_FIXTURE, ADS_URL + '&date=2026-12-01_2026-12-08%2Clast_7d');
    const popup = await openPopup(browser, worker);
    await waitForSelection(popup, '3 ads selected');
    const opened = browser.waitForTarget((target) => target.url().includes('/ui/videos.html#videoJob:'));
    await popup.click('button[data-feature="videos"]');
    await (await (await opened).page()).close();

    // The native picker cannot be driven here; a private browser folder replaces it.
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => {
      window.pickerCalls = 0;
      window.showDirectoryPicker = async () => {
        window.pickerCalls++;
        return (await navigator.storage.getDirectory()).getDirectoryHandle('Ad videos', { create: true });
      };
      const native = window.fetch;
      window.videoFetches = {};
      window.fetch = async (input, init) => {
        if (!String(input).startsWith('https://video.fbcdn.net/')) return native(input, init);
        const count = window.videoFetches[input] = (window.videoFetches[input] || 0) + 1;
        const broken = String(input).endsWith('/9105.mp4') && count === 1;
        const response = new Response(new ReadableStream({ start(controller) {
          controller.enqueue(new TextEncoder().encode(String(input)));
          if (broken) setTimeout(() => controller.error(new Error('Connection lost')), 50); else controller.close();
        } }));
        Object.defineProperty(response, 'url', { value: String(input) });
        return response;
      };
    });
    const open = async (key) => {
      await worker.evaluate((name) => chrome.storage.session.set({ [name]: { adIds: ['101', '102', '103', '104', '105'], period: 'last_7d' } }), key);
      await page.goto(`chrome-extension://${id}/ui/videos.html#${key}`);
      await page.reload();
    };
    const status = (text) => page.waitForFunction((value) => document.getElementById('status').textContent.includes(value), {}, text);
    const files = () => page.evaluate(async () => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('Ad videos');
      const result = {};
      for await (const [name, handle] of directory.entries()) result[name] = await (await handle.getFile()).text();
      return result;
    });
    await open('videoJob:first');
    await status('3 videos ready to save');
    assert.equal(await worker.evaluate(() => globalThis.videoReport), 'last_7d');
    assert.match(await page.$eval('#summary', (node) => node.textContent), /5 ads selected · purchases: last 7 days/);
    await page.click('#save');
    await status('2 saved to “Ad videos”, 2 failed, 1 without a video');
    assert.deepEqual(Object.keys(await files()).sort(), ['0 purchases - Twin.mp4', '7 purchases - Hook A UGC.mp4']);
    await page.click('#save');
    await status('3 saved');
    if (process.env.AMH_VIDEO_SHOT) await page.screenshot({ path: process.env.AMH_VIDEO_SHOT });
    assert.deepEqual(await files(), { '0 purchases - Twin.mp4': 'https://video.fbcdn.net/9104.mp4',
      '0 purchases - Twin (1).mp4': 'https://video.fbcdn.net/9105.mp4', '7 purchases - Hook A UGC.mp4': 'https://video.fbcdn.net/9101.mp4' });
    assert.match(await page.$eval('#rows', (node) => node.textContent), /Hook C.*Meta did not share this video file/);
    // The folder is remembered: the next batch saves without a picker or a click.
    await open('videoJob:second');
    await status('saved to “Ad videos”');
    assert.equal(await page.evaluate(() => window.pickerCalls), 0);
    await page.reload();
    await status('This list has expired');
  });
});

await run('real popup: remediation confirms reduced duplication and protects read-only outputs', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await installMock(worker);
    await worker.evaluate(() => Object.assign(__amhTest, { unavailableSource: '102', unknownCreative: 'creative-103',
      missingPreview: '102', previewName: ' \u200b=Fixture', carousel: true }));
    const options = await openOptions(browser, id);
    await setCheckbox(options, 'sidebarMode', false);
    await setCheckbox(options, 'autoRefresh', false);
    await options.close();
    const fixture = await browser.newPage();
    await serveFixture(fixture, SIMPLE_FIXTURE, ADS_URL);
    const popup = await openPopup(browser, worker);
    await waitForSelection(popup, '3 ads selected');
    const carousel = await popup.evaluate(() => chrome.runtime.sendMessage({ action: 'convertCarousels' }));
    assert.match(carousel.error, /temporarily unavailable/);
    await popup.click('button[data-feature="carousel"]');
    await popup.waitForSelector('#placementDialog[open]');
    await popup.click('#confirmPlacements');
    await popup.waitForFunction(() => document.getElementById('resultBody').textContent.includes('2 image assets'));
    assert.equal(await popup.$eval('#reloadAfterRun', (button) => button.hidden), true);
    await popup.click('#resultDialog button[value="close"]');
    assert.deepEqual(await adPosts(worker), []);

    await popup.click('button[data-feature="previews"]');
    await popup.waitForFunction(() => document.getElementById('tableHint').textContent.includes('1 unavailable'));
    await popup.evaluate(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', { value: async (text) => { globalThis.copiedCsv = text; } });
      const native = URL.createObjectURL;
      URL.createObjectURL = (blob) => {
        globalThis.downloadedCsv = blob.text();
        return native.call(URL, blob);
      };
      HTMLAnchorElement.prototype.click = () => {};
    });
    await popup.click('#copyCsv');
    await popup.click('#downloadCsv');
    const output = await popup.evaluate(async () => [copiedCsv, await downloadedCsv]);
    assert.equal(output[0], output[1]);
    assert.ok(output[0].includes("' \u200b=Fixture"));
    assert.ok(!output[0].includes('Source 102'));
    await popup.click('#backToMain');

    await popup.click('button[data-feature="duplicate"]');
    const all = await until(async () => (await adsetRequests(worker)).at(-1), 'target ad sets');
    await resolveAdset(worker, all.id, page([adset('p1', 'Paused fixture', 'PAUSED')]));
    await popup.waitForSelector('.adset-option input');
    await popup.click('.adset-option input');
    await popup.evaluate(() => {
      chrome.runtime.onMessage.addListener((message, sender) => {
        if (message.action === 'confirmPartialDuplicate') globalThis.fixtureConfirmationSender = sender;
      });
    });
    await popup.click('#confirmDuplicate');
    await popup.waitForFunction(() => document.querySelector('#partialDuplicateDialog[open], #resultDialog[open]') ||
      document.querySelector('#status:not([hidden])'));
    assert.ok(await popup.$('#partialDuplicateDialog[open]'), JSON.stringify(await popup.evaluate(() => ({
      sender: globalThis.fixtureConfirmationSender, url: chrome.runtime.getURL('src/background.js'),
      status: document.getElementById('status').textContent,
    }))));
    assert.match(await popup.$eval('#partialDuplicatePlan', (plan) => plan.textContent), /102.*Fixture ad unavailable/);
    assert.deepEqual(await adPosts(worker), []);
    await popup.click('#partialDuplicateDialog button[value="confirm"]');
    await popup.waitForFunction(() => document.getElementById('resultTitle').textContent === 'Batch partially completed');
    const posts = await adPosts(worker);
    assert.equal(posts.length, 2, 'submit each eligible source once');
    assert.ok(posts.every(({ status }) => status === 'PAUSED'));
    const status = await popup.$eval('#status', (node) => node.textContent);
    assert.match(status, /1 PAUSED ads created, 1 unavailable or failed, 0 skipped, 1 unconfirmed/);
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
    await frame.waitForSelector('#creativeWorkspace', { visible: true });
    assert.equal(await frame.$eval('#selectionTitle', (element) => element.textContent), 'No ads selected');
    assert.equal(await frame.$eval('button[data-feature="duplicate"]', (element) => element.disabled), true);
    assert.equal(await frame.$eval('#accountContext', (element) => element.textContent), 'Account 200');
    // Keyboard activation avoids the cross-origin iframe's compositor race.
    const accountTab = await frame.waitForSelector('#accountTab', { visible: true });
    await accountTab.press('Enter');
    await frame.waitForSelector('#accountWorkspace', { visible: true });
    assert.deepEqual(await frame.$$eval('#accountWorkspace .action:not(:disabled) .action-title', (nodes) =>
      nodes.map((node) => node.textContent)), ['Active Budget Calculator', 'Column Preset Manager']);

    const closeSidebar = await frame.waitForSelector('#closeSidebar', { visible: true });
    await closeSidebar.press('Enter');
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
    assert.equal(iframeBox.title, 'Meta AdOps Toolkit');
  });
});

await run('Ads Library downloader: card control, settings and mocked download', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await mockDownloads(worker);

    const options = await openOptions(browser, id, 'adlibrary-downloads');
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

await run('Ads Library downloader: card layering, recycled IDs, and image/video/carousel jobs', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await mockDownloads(worker);
    const options = await openOptions(browser, id, 'adlibrary-downloads');
    await options.waitForFunction(() => document.getElementById('adlibCarouselOutput')?.value === 'stitched');
    await options.select('#adlibCarouselOutput', 'individual');
    await options.waitForFunction(async () => (await chrome.storage.local.get('adlib.settings.v1'))['adlib.settings.v1']
      ?.defaults?.carouselOutput === 'individual');
    await options.close();
    const page = await browser.newPage();
    const video = 'https://www.facebook.com/adlib-fixture.mp4';
    const cards = [
      ['1234567890001', `<img src="${ADLIB_SVG_URL}">`],
      ['1234567890002', `<video preload="none" src="${video}" width="300" height="300"></video>`],
      ['1234567890003', `<img src="${ADLIB_PARTIAL_A}"><img src="${ADLIB_PARTIAL_B}">`],
    ];
    const html = `<!doctype html><meta charset="utf-8"><title>Ad Library layering fixture</title>
      <style>
        body { margin: 0; min-height: 3000px }
        header { position: sticky; top: 0; z-index: 2; background: Canvas }
        header input { box-sizing: border-box; width: 100%; height: 80px }
        main { margin-top: 500px }
        article { width: 380px; min-height: 350px; outline: 1px solid CanvasText }
        img { width: 300px; height: 300px }
        .contents { display: contents }
      </style>
      <header><input aria-label="Search by keyword or advertiser"></header>
      <main>${cards.map(([id, media], index) => `<article id="card-${index}">
        <div class="contents"><span>Library ID: <b>${id}</b></span>${media}</div>
      </article>`).join('')}</main>`;
    await serveFixture(page, html, ADLIB_URL, {
      navHost: 'https://www.facebook.com/',
      assets: Object.fromEntries([ADLIB_SVG_URL, ADLIB_PARTIAL_A, ADLIB_PARTIAL_B]
        .map(url => [url, { contentType: 'image/svg+xml', body: ADLIB_SVG }])),
    });
    const control = '[data-adlib-inline="download"]';
    await page.waitForFunction(sel => document.querySelectorAll(sel).length === 3, {}, control);
    for (const theme of ['light', 'dark']) {
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
      await page.evaluate(() => window.scrollTo(0, 575));
      await page.waitForFunction(() => window.scrollY === 575);
      const hit = await page.evaluate(sel => {
        const card = document.querySelector('#card-0');
        const host = card.querySelector(sel);
        const box = host.getBoundingClientRect();
        const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return { onCard: host.parentElement === card && host.offsetParent === card, hit: top?.tagName };
      }, control);
      assert.deepEqual(hit, { onCard: true, hit: 'INPUT' }, `${theme}: native sticky search has priority`);
      await page.evaluate(() => window.scrollTo(0, 670));
      await page.waitForFunction(sel => document.querySelector(`#card-0 ${sel}`).getBoundingClientRect().bottom < 0, {}, control);
    }

    await page.evaluate(sel => {
      const card = document.querySelector('#card-0');
      const old = card.querySelector(sel);
      window.oldDownloadHost = old;
      card.querySelector('b').firstChild.data = '1234567890004';
      old.shadowRoot.querySelector('button').click();
    }, control);
    await page.waitForFunction(sel => {
      const next = document.querySelector(`#card-0 ${sel}`);
      return next && next !== window.oldDownloadHost && !window.oldDownloadHost.isConnected;
    }, {}, control);
    assert.deepEqual(await worker.evaluate(() => globalThis.__amhDownloadCalls), [], 'stale control must never queue the previous ID');
    await page.evaluate(sel => {
      const card = document.querySelector('#card-0');
      window.oldDownloadHost = card.querySelector(sel);
      window.oldDownloadHost.remove();
    }, control);
    await page.waitForFunction(sel => {
      const next = document.querySelector(`#card-0 ${sel}`);
      return next && next !== window.oldDownloadHost && next.offsetParent === next.parentElement;
    }, {}, control);

    for (const [index, id, assets] of [[0, '1234567890004', 1], [1, '1234567890002', 1], [2, '1234567890003', 2]]) {
      await page.evaluate((sel, row) => {
        document.querySelector(`#card-${row} ${sel}`).shadowRoot.querySelector('button').click();
      }, control, index);
      const job = await until(() => worker.evaluate(async adId => {
        const jobs = (await chrome.storage.local.get('adlib.jobs.v1'))['adlib.jobs.v1'] || [];
        return jobs.find(row => row.adId === adId && row.status === 'completed');
      }, id), `completed download for current card ${id}`);
      assert.equal(job.downloads.filter(download => download.state === 'complete').length, assets);
    }
    const calls = await worker.evaluate(() => globalThis.__amhDownloadCalls);
    assert.deepEqual(calls.map(call => call.url), [ADLIB_SVG_URL, video, ADLIB_PARTIAL_A, ADLIB_PARTIAL_B]);
    await page.evaluate(() => { document.querySelector('#card-0').style.display = 'none'; });
    await page.waitForFunction(sel => {
      const card = document.querySelector('#card-0');
      return !card.querySelector(sel) && !card.style.position && !card.style.isolation;
    }, {}, control);
  });
});

await run('Ads Library downloader: loads and selects every ad, then saves all files to one folder by rank', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await mockDownloads(worker);
    const page = await browser.newPage();
    const video = 'https://www.facebook.com/adlib-fixture.mp4';
    const card = (index, media) => `<article id="card-${index}"><span>Library ID: <b>123456789000${index}</b></span>
      <a href="https://www.facebook.com/brand">Brand</a>${media}</article>`;
    const late = [card(4, `<img src="${ADLIB_PARTIAL_A}"><img src="${ADLIB_PARTIAL_B}">`), card(5, `<span>14 Jan 2026 - 1 May 2026</span><p>This ad has multiple versions</p>
      <video preload="none" src="${video}?late"></video>`).replace(/<\/span>\s*<a[^]*?<\/a>/, '</span>')];
    const versions = { ad_archive_id: '1234567890005', page_name: 'Brand: One', snapshot: { display_format: 'DCO', cards: [
      { video_hd_url: `${video}?late`, video_sd_url: `${video}?late` },
      { video_hd_url: 'https://www.facebook.com/adlib-second.mp4', video_sd_url: 'https://www.facebook.com/adlib-second-sd.mp4' }] } };
    const html = `<!doctype html><meta charset="utf-8"><title>Bulk fixture</title>
      <style>article { width: 380px; min-height: 600px } img, video { width: 300px; height: 300px }</style>
      <script type="application/json">${JSON.stringify(versions)}</script>
      <h1>Brand: One</h1><div role="heading">~6 results</div>
      <main>${[card(1, `<img src="${ADLIB_SVG_URL}">`), card(2, `<video preload="none" src="${video}"></video>`),
        card(3, '<img width="300" height="300">')].join('')}</main>
      <script>const late = ${JSON.stringify(late)};
        addEventListener('scroll', () => { const root = document.scrollingElement;
          if (late.length && root.scrollTop + root.clientHeight >= root.scrollHeight - 50) {
            const next = late.shift(); setTimeout(() => document.querySelector('main').insertAdjacentHTML('beforeend', next), 200); } });</script>`;
    await serveFixture(page, html, ADLIB_URL, { navHost: 'https://www.facebook.com/',
      assets: Object.fromEntries([ADLIB_SVG_URL, ADLIB_PARTIAL_A, ADLIB_PARTIAL_B]
        .map((url) => [url, { contentType: 'image/svg+xml', body: ADLIB_SVG }])) });
    await page.waitForFunction(() => document.querySelectorAll('[data-adlib-inline="download"]').length === 3);
    await page.evaluate(() => {
      window.bulk = (selector) => document.querySelector('[data-adlib-inline="settings"]').shadowRoot.querySelector(selector);
      window.pick = (row) => document.querySelector(`#card-${row} [data-adlib-inline="download"]`)?.shadowRoot.querySelector('.pick input');
      window.cardClicks = 0;
      document.querySelector('#card-2').addEventListener('click', () => { window.cardClicks += 1; });
    });
    const text = (selector) => page.evaluate((item) => window.bulk(item).textContent, selector);
    const waitText = (selector, wanted) => page.waitForFunction((item, value) => window.bulk(item).textContent === value,
      { timeout: 25000 }, selector, wanted);
    const clickOn = async (expression) => (await page.evaluateHandle(expression)).asElement().click();

    await waitText('[data-count]', '0 of 3 ads selected · 0 of 1 videos');
    assert.equal(await page.evaluate(() => window.bulk('[data-bulk-download]').disabled), true);
    await clickOn('window.pick(2)');
    assert.equal(await text('[data-count]'), '1 of 3 ads selected · 1 of 1 videos');
    assert.equal(await text('[data-bulk-download]'), 'Download 1');
    assert.equal(await page.evaluate(() => window.cardClicks), 0, 'the checkbox must not activate the card');
    await clickOn('window.pick(1)');
    await clickOn('window.bulk("[data-clear]")');
    assert.equal(await text('[data-count]'), '0 of 3 ads selected · 0 of 1 videos');
    assert.deepEqual(await page.evaluate(() => [window.pick(1).checked, window.pick(2).checked, window.bulk('[data-clear]').hidden]), [false, false, true]);

    await page.evaluate(() => window.scrollTo(0, 0));
    await clickOn('window.bulk("[data-select-all]")');
    await page.waitForFunction(() => /^Loading ads… \d of ~6$/.test(window.bulk('[data-status]').textContent) && !window.bulk('.ring').hidden);
    await waitText('[data-status]', 'All 5 loaded');
    assert.equal(await text('[data-count]'), '5 of 5 ads selected · 3 of 3 videos');
    assert.match(await page.evaluate(() => window.bulk('[data-status]').title), /~6 results, which is a rounded estimate/);
    assert.equal(await page.evaluate(() => window.scrollY), 0, 'loading returns to the starting position');
    await clickOn('window.pick(1)');
    // Meta can remove a card after it was selected. Its snapshot keeps the file and rank.
    await page.evaluate(() => document.querySelector('#card-5').remove());
    await until(async () => !(await page.$('#card-5')), 'card removal');

    // Fast is the default and plans the smaller rendition.
    assert.deepEqual(await page.evaluate(() => [...window.bulk('[data-quality]').options].map((item) => [item.textContent, item.selected])),
      [['Fast (SD)', true], ['HD', false]]);
    const fast = browser.waitForTarget((target) => target.url().includes('/ui/videos.html#adLibraryJob:'));
    await page.evaluate(() => { window.bulk('[data-bulk-download]').click(); });
    const fastPage = await (await fast).page();
    const fastJob = await worker.evaluate(async (item) => (await chrome.storage.session.get(item))[item], new URL(fastPage.url()).hash.slice(1));
    assert.equal(fastJob.rows.find((row) => row.filename === '5 Brand One (version 2).mp4').url, 'https://www.facebook.com/adlib-second-sd.mp4');
    await fastPage.close();
    await page.bringToFront();
    await waitText('[data-status]', 'Saving in the new tab');
    await page.evaluate(() => { window.bulk('[data-quality]').value = 'hd'; });

    const opened = browser.waitForTarget((target) => target.url().includes('/ui/videos.html#adLibraryJob:'));
    await clickOn('window.bulk("[data-bulk-download]")');
    const first = await (await opened).page();
    const key = new URL(first.url()).hash.slice(1);
    await first.waitForFunction(() => document.getElementById('status').textContent === '4 files ready to save.');
    assert.equal(await first.$eval('#summary', (item) => item.textContent), '4 ads selected · folder: Brand One');
    const hdJob = await worker.evaluate(async (item) => (await chrome.storage.session.get(item))[item], key);
    assert.equal(hdJob.rows.find((row) => row.filename === '5 Brand One (version 2).mp4').url, 'https://www.facebook.com/adlib-second.mp4');
    await first.close();
    const save = await browser.newPage();
    await save.evaluateOnNewDocument((svg) => {
      window.pickerCalls = 0;
      window.showDirectoryPicker = async () => {
        window.pickerCalls += 1;
        return (await navigator.storage.getDirectory()).getDirectoryHandle('Ads', { create: true });
      };
      const native = window.fetch;
      window.fetch = async (url, options) => String(url).startsWith('data:') ? native(url, options)
        : Object.defineProperty(new Response(svg), 'url', { value: String(url) });
    }, ADLIB_SVG);
    await worker.evaluate((svg) => {
      const native = chrome.runtime.sendMessage.bind(chrome.runtime);
      chrome.runtime.sendMessage = async (message) => message?.target === 'adlib-offscreen'
        ? { ok: true, dataUrl: `data:image/webp;base64,${btoa(svg)}` } : native(message);
    }, ADLIB_SVG);
    await save.goto(`chrome-extension://${id}/ui/videos.html#${key}`);
    await save.waitForFunction(() => !document.getElementById('save').disabled);
    await save.click('#save');
    await save.waitForFunction(() => document.getElementById('status').textContent === '4 saved to “Ads/Brand One”, 1 failed.');
    const files = await save.evaluate(async () => {
      const root = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Ads')).getDirectoryHandle('Brand One');
      const names = [];
      for await (const [name, handle] of root.entries()) if ((await handle.getFile()).size) names.push(name);
      return { names: names.sort(), pickerCalls: window.pickerCalls, rows: document.getElementById('rows').textContent };
    });
    assert.deepEqual(files.names, ['2 Brand One.mp4', '4 Brand One.webp', '5 Brand One (version 2).mp4', '5 Brand One.mp4']);
    assert.equal(files.pickerCalls, 1);
    assert.match(files.rows, /3 Brand One.*had not loaded/);
    assert.deepEqual(await worker.evaluate(() => globalThis.__amhDownloadCalls), [], 'bulk saving must not use per-file Chrome downloads');

    // A recycled card takes the selection state of its new Library ID.
    await page.bringToFront();
    await page.evaluate(() => { document.querySelector('#card-3 b').firstChild.data = '1234567890009'; });
    await page.waitForFunction(() => window.pick(3)?.getAttribute('aria-label').includes('1234567890009'));
    assert.equal(await page.evaluate(() => window.pick(3).checked), false);

    // Opening one ad keeps the selection. A new search clears it, including unseen ads.
    const navigate = (query) => page.evaluate((value) => { history.pushState(null, '', value); document.body.append(' '); }, query);
    assert.match(await text('[data-count]'), /^4 of /);
    await navigate('?active_status=all&ad_type=all&country=ALL&id=1234567890002');
    await delay(2000);
    assert.match(await text('[data-count]'), /^4 of /);
    await navigate('?active_status=all&ad_type=all&country=ALL&q=another');
    await waitText('[data-count]', '0 of 4 ads selected · 0 of 1 videos');
    assert.equal(await page.evaluate(() => window.pick(2).checked), false);
  });
});

await run('Ads Library downloader: copies a carousel to the clipboard as one PNG', async () => {
  await withBrowser(async (browser) => {
    const { worker } = await startExtension(browser);
    await worker.evaluate(() => chrome.offscreen.createDocument({ url: 'vendor/adlibrary/offscreen.html',
      reasons: [chrome.offscreen.Reason.BLOBS], justification: 'Serve synthetic carousel cards.' }));
    const target = await browser.waitForTarget((item) => item.url().endsWith('vendor/adlibrary/offscreen.html'));
    const offscreen = await target.asPage();
    await offscreen.evaluate((svg) => {
      window.failCards = false;
      window.fetch = async (url) => Object.defineProperty(new Response(window.failCards ? '' : svg,
        { status: window.failCards ? 403 : 200, headers: { 'content-type': 'image/svg+xml' } }), 'url', { value: url });
    }, ADLIB_SVG);
    const page = await browser.newPage();
    const html = `<!doctype html><meta charset="utf-8"><title>Copy fixture</title>
      <style>article { width: 380px; min-height: 350px } img { width: 180px; height: 180px }</style>
      <article id="carousel"><span>Library ID: 1234567890003</span><img src="${ADLIB_PARTIAL_A}"><img src="${ADLIB_PARTIAL_B}"></article>
      <article id="single"><span>Library ID: 1234567890001</span><img src="${ADLIB_SVG_URL}"></article>`;
    await serveFixture(page, html, ADLIB_URL, { navHost: 'https://www.facebook.com/',
      assets: Object.fromEntries([ADLIB_SVG_URL, ADLIB_PARTIAL_A, ADLIB_PARTIAL_B]
        .map((url) => [url, { contentType: 'image/svg+xml', body: ADLIB_SVG }])) });
    await browser.defaultBrowserContext().overridePermissions('https://www.facebook.com', ['clipboard-read']);
    await page.bringToFront();
    const copy = (card) => page.evaluateHandle((id) => document.querySelector(`#${id} [data-adlib-inline="download"]`)
      ?.shadowRoot.querySelector('[data-copy]'), card);
    await until(async () => (await copy('carousel')).evaluate((button) => button && !button.hidden), 'carousel copy control');
    assert.equal(await (await copy('single')).evaluate((button) => button.hidden), true, 'single creatives have no copy control');
    const click = async (state) => {
      const button = await copy('carousel');
      await button.asElement().click();
      return until(() => button.evaluate((item, wanted) => item.dataset.state === wanted && item.title, state), `copy state ${state}`, 15000);
    };
    await click('done');
    const image = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const bitmap = await createImageBitmap(await item.getType('image/png'));
      return { types: item.types, width: bitmap.width, height: bitmap.height };
    });
    assert.deepEqual(image, { types: ['image/png'], width: 600, height: 300 });
    await offscreen.evaluate(() => { window.failCards = true; });
    assert.match(await click('error'), /HTTP 403/);
  });
});

await run('Ads Library downloader: partial carousel shows a warning, not a failure', async () => {
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await mockDownloadsPartial(worker);

    const options = await openOptions(browser, id, 'adlibrary-downloads');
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
    const api = 'https://api.github.com/repos/IamAhmad-R/meta-adops-toolkit/releases/latest';
    const release = {
      tag_name: 'v9.9.9',
      name: 'v9.9.9',
      html_url: 'https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v9.9.9',
      body: 'Test release notes for the updater.',
      published_at: '2026-11-30T00:00:00Z',
      assets: [{
        name: 'meta-adops-toolkit-9.9.9.zip',
        browser_download_url: 'https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v9.9.9/meta-adops-toolkit-9.9.9.zip',
        size: 1234,
        digest: 'sha256:' + 'a'.repeat(64),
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
    await options.goto(`chrome-extension://${id}/ui/options.html#updates`, { waitUntil: 'domcontentloaded' });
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

await run('settings updater: recovers a failed fetch, excludes concurrent actions, and verifies before reload', async () => {
  await withBrowser(async (browser) => {
    const { id } = await startExtension(browser);
    const api = 'https://api.github.com/repos/IamAhmad-R/meta-adops-toolkit/releases/latest';
    const assetUrl = 'https://github.com/IamAhmad-R/meta-adops-toolkit/releases/download/v9.9.9/meta-adops-toolkit-9.9.9.zip';
    const zip = makeTestZip([
      {
        name: 'manifest.json',
        data: JSON.stringify({
          manifest_version: 3,
          name: 'Meta AdOps Toolkit',
          version: '9.9.9',
        }),
      },
      { name: 'src/update-marker.js', data: 'export const updated = true;\n' },
      { name: 'update-marker.txt', data: 'update fixture\n' },
    ]);
    const release = {
      tag_name: 'v9.9.9',
      name: 'v9.9.9',
      html_url: 'https://github.com/IamAhmad-R/meta-adops-toolkit/releases/tag/v9.9.9',
      body: 'Release notes for the direct updater test.',
      published_at: '2026-11-30T00:00:00Z',
      assets: [{
        name: 'meta-adops-toolkit-9.9.9.zip',
        browser_download_url: assetUrl,
        size: zip.length,
        digest: 'sha256:' + createHash('sha256').update(zip).digest('hex'),
      }],
    };

    const options = await browser.newPage();
    let attempts = 0;
    await options.setRequestInterception(true);
    options.on('request', (request) => {
      if (request.url() === api) {
        request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(release) });
        return;
      }
      if (request.url() === assetUrl) {
        attempts++;
        if (attempts === 1) {
          request.abort('connectionreset');
          return;
        }
        request.respond({ status: 200, contentType: 'application/zip', body: zip });
        return;
      }
      request.continue().catch(() => {});
    });
    await options.goto(`chrome-extension://${id}/ui/options.html#updates`, { waitUntil: 'domcontentloaded' });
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
      window.__amhCancelUpdatePicker = true;
      window.showDirectoryPicker = async () => {
        if (window.__amhCancelUpdatePicker) {
          window.__amhCancelUpdatePicker = false;
          throw new DOMException('Fixture cancelled the picker', 'AbortError');
        }
        window.__amhUpdatePickerActivation = navigator.userActivation.isActive;
        const { withUpdateLock } = await import('/src/lib/update-state.js');
        window.__amhCompetingUpdateExcluded = await withUpdateLock(() => false, () => true);
        return directory;
      };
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
    await options.waitForFunction(() => document.getElementById('updateStatus')?.textContent.includes('cancelled'));
    assert.equal(attempts, 0);
    await options.click('#updateNow');
    await options.waitForFunction(() => document.getElementById('updateStatus')?.textContent.includes('Retrying'));
    assert.equal(await options.$eval('#downloadUpdate', (element) => element.disabled), true);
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
        activation: window.__amhUpdatePickerActivation,
        concurrentExcluded: window.__amhCompetingUpdateExcluded,
      };
    });
    assert.equal(written.marker, 'update fixture\n');
    assert.equal(written.source, 'export const updated = true;\n');
    assert.equal(written.version, '9.9.9');
    assert.equal(written.scheduled, true);
    assert.equal(written.activation, true);
    assert.equal(written.concurrentExcluded, true);
    assert.equal(attempts, 2);
  });
});

await run('settings updater: recovers a persisted interrupted update from the same folder', async () => {
  await withBrowser(async (browser) => {
    const { id } = await startExtension(browser);
    const page = await browser.newPage();
    await page.goto(`chrome-extension://${id}/ui/options.html#updates`, { waitUntil: 'domcontentloaded' });
    const hash = createHash('sha256').update('new contents').digest('hex');
    await page.evaluate(async (digest) => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('recovery-test', { create: true });
      const file = await directory.getFileHandle('changed.txt', { create: true });
      const writable = await file.createWritable();
      await writable.write('new contents');
      await writable.close();
      const { updateState } = await import('/src/lib/update-state.js');
      await updateState.save({ pending: {
        directory,
        rows: [{ path: 'changed.txt', before: new TextEncoder().encode('old contents'), after: digest }],
        createdDirectories: [],
      } });
    }, hash);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.getElementById('updateNow')?.textContent === 'Recover previous update');
    assert.equal(await page.$eval('#reloadExtension', (element) => element.disabled), true);
    await page.evaluate(async () => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('recovery-test');
      window.showDirectoryPicker = async () => directory;
      window.confirm = () => true;
    });
    await page.click('#updateNow');
    await page.waitForFunction(() => document.getElementById('updateStatus')?.textContent.includes('restored and verified'));
    const result = await page.evaluate(async () => {
      const { updateState } = await import('/src/lib/update-state.js');
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('recovery-test');
      const file = await (await directory.getFileHandle('changed.txt')).getFile();
      return { contents: await file.text(), pending: Boolean((await updateState.load()).pending) };
    });
    assert.deepEqual(result, { contents: 'old contents', pending: false });
    assert.equal(await page.$eval('#reloadExtension', (element) => element.disabled), false);
  });
});

await run('in-place rebrand preserves Chrome identity, local research, presets, and preferences', async () => {
  const testRoot = resolve(tmpdir());
  const staging = mkdtempSync(join(testRoot, 'adops-rebrand-'));
  const installation = join(staging, 'extension');
  const profile = join(staging, 'profile');
  const legacyWorker = 'src/migration-fixture-worker.js';
  let originalId;
  try {
    cpSync(EXTENSION, installation, { recursive: true });
    writeFileSync(join(installation, 'manifest.json'), JSON.stringify({
      ...MANIFEST, name: 'Meta Ads Manager Clone Helper', version: '1.10.1',
      background: { ...MANIFEST.background, service_worker: legacyWorker },
    }));
    writeFileSync(join(installation, legacyWorker), 'chrome.runtime.onInstalled.addListener(() => {});');
    await withBrowser(async (browser) => {
      const { id, worker } = await startExtension(browser, legacyWorker);
      originalId = id;
      await worker.evaluate(async () => {
        await chrome.storage.local.set({
          adLibraryTheme: 'dark',
          accountColumnPresetsV1: [{ id: 'fixture', name: 'Weekly layout', level: 'ads', metrics: [{ name: 'Spend' }] }],
          'adlib.settings.v1': { defaults: { videoQuality: 'sd' } },
        });
        await chrome.storage.sync.set({ nativeDraftAutomation: true, sidebarMode: false });
      });
      const legacy = await openOptions(browser, id);
      assert.equal(await legacy.evaluate(() => chrome.runtime.getManifest().name), 'Meta Ads Manager Clone Helper');
      await legacy.evaluate(async () => {
        const { createSession } = await import(chrome.runtime.getURL('src/analytics/database.js'));
        await createSession({ id: 'migration-test', name: 'Saved search fixture', count: 0, status: 'completed', updatedAt: 1 });
      });
    }, installation, profile);
    cpSync(EXTENSION, installation, { recursive: true, force: true });
    await withBrowser(async (browser) => {
      const { id } = await startExtension(browser);
      assert.equal(id, originalId);
      const upgraded = await browser.newPage();
      await upgraded.goto(`chrome-extension://${id}/ui/options.html#appearance`);
      assert.equal(await upgraded.evaluate(() => chrome.runtime.getManifest().name), MANIFEST.name);
      await upgraded.waitForFunction(() => {
        const picker = document.getElementById('appTheme');
        return picker?.value === 'dark' && document.documentElement.dataset.theme === 'dark';
      });
      await upgraded.waitForFunction(async () => !Object.hasOwn(await chrome.storage.sync.get('nativeDraftAutomation'), 'nativeDraftAutomation'));
      const data = await upgraded.evaluate(async () => {
        const { readLibrary } = await import(chrome.runtime.getURL('src/features/preset-library.js'));
        const { openDatabase } = await import(chrome.runtime.getURL('src/analytics/database.js'));
        const db = await openDatabase();
        const name = await new Promise((resolve, reject) => {
          const request = db.transaction('sessions').objectStore('sessions').get('migration-test');
          request.onsuccess = () => resolve(request.result?.name);
          request.onerror = () => reject(request.error);
        });
        const settings = await chrome.storage.local.get('adlib.settings.v1');
        const library = await readLibrary({ persist: true });
        return { id: chrome.runtime.id, name, preset: library.presets.find((preset) => preset.id === 'legacy-fixture').name,
          sidebar: (await chrome.storage.sync.get('sidebarMode')).sidebarMode,
          quality: settings['adlib.settings.v1'].defaults.videoQuality };
      });
      assert.deepEqual(data, { id, name: 'Saved search fixture', preset: 'Weekly layout', sidebar: false, quality: 'sd' });
      if (process.argv.includes('--screenshots')) {
        await upgraded.click('.settings-nav a[href="#ads-manager"]');
        await upgraded.waitForSelector('#ads-manager', { visible: true });
        await upgraded.screenshot({ path: join(ROOT, 'docs/screenshots/settings.png') });
      }
    }, installation, profile);
  } finally {
    assert.equal(dirname(staging), testRoot);
    assert.ok(staging.startsWith(join(testRoot, 'adops-rebrand-')));
    rmSync(staging, { recursive: true, force: true });
  }
});

await analyticsBrowserTests({ run, withBrowser, startExtension, serveFixture, until, delay, root: ROOT });
await pixelBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root: ROOT });
await accountUtilitiesBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root: ROOT });
await columnManagerBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root: ROOT });
if (process.argv.some((arg) => ['--research-phase2-benchmark', '--research-growing-benchmark', '--research-boundary-benchmark'].includes(arg))) {
  await run('Phase 2 research benchmark', () =>
    compareResearchCheckpoint({ withBrowser, startExtension, serveFixture, until, delay, root: ROOT },
      { growing: process.argv.includes('--research-growing-benchmark'), boundaries: process.argv.includes('--research-boundary-benchmark') }));
}
if (process.argv.includes('--research-shadow')) {
  await run('Research response shadow experiment', () =>
    compareResearchShadow({ withBrowser, startExtension, serveFixture, until, root: ROOT }));
}
if (process.argv.includes('--compare-idle')) {
  await run('research idle resource comparison against v1.8.2', () =>
    compareIdle({ withBrowser, startExtension, serveFixture, delay, root: ROOT }));
}

console.log(`\n${passed} browser checks passed`);
if (failures.length) console.log(`${failures.length} failed`);
