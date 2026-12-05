// Development-only replay of saved public HTML. No storefront code or tracking
// resources run. uBO Lite is installed only in its corresponding test profiles.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { inspectPixels, inspectPixelRuntime } from '../extension/src/brand/pixels.js';
import { nativeShopifyIds, shopifyPixelMarkup } from './fixtures/shopify-native-pixels.mjs';

const storefronts = [
  ['nutrifactor', 'https://nutrifactor.com.pk/', '583645616123545', 'D2VT0J3C77UEPCPINF90'],
  ['aceblend', 'https://aceblend.com/', '694903691572289'],
  ['brumano', 'https://shopbrumano.com/', '545412193628003'],
];

const googleStorefronts = [
  ['nutrifactor', 'https://nutrifactor.com.pk/', 'AW-18553660855', '583645616123545', 'D2VT0J3C77UEPCPINF90'],
  ['aceblend', 'https://aceblend.com/', 'AW-775753552', '694903691572289'],
  ['brumano', 'https://shopbrumano.com/', 'AW-874487163', '545412193628003'],
  ['colourpop', 'https://colourpop.com/', 'AW-727142071'],
  ['brooklinen', 'https://www.brooklinen.com/', 'AW-973522331'],
  ['allbirds', 'https://www.allbirds.com/', ''],
];

const blockerModes = [[0, 'No blocker'], [1, 'Basic'], [2, 'Optimal'], [3, 'Complete']];

async function selectBlockerMode(browser, blocker, until, level, mode) {
  if (!level) return;
  const id = await browser.installExtension(blocker);
  const settings = await browser.newPage();
  await settings.goto(`chrome-extension://${id}/dashboard.html`);
  const selector = `.filteringModeCard:has(input[name="filteringMode"][value="${level}"])`;
  await settings.waitForSelector(selector, { visible: true });
  const currentMode = () => settings.evaluate(() => chrome.runtime.sendMessage({ what: 'getDefaultFilteringMode' }));
  if (await currentMode() !== level) await settings.click(selector);
  await until(async () => await currentMode() === level, 'uBO Lite confirmed mode ' + mode);
  await settings.close();
}

export async function replayStorefronts({ root, withBrowser, serveFixture, until }, includeGoogle = false) {
  const evidenceFolder = join(root, 'analysis', 'pixel-release-verification');
  const folder = includeGoogle ? join(root, 'analysis', 'google-ads-verification') : evidenceFolder;
  const baseline = includeGoogle ? join(evidenceFolder, 'github-download-v2.6.0', 'unpacked') : join(evidenceFolder, 'baseline-v2.5.0');
  const { inspectPixels: before } = await import(pathToFileURL(join(baseline, 'src', 'brand', 'pixels.js')).href);
  const blocker = join(evidenceFolder, 'ubol');
  const summaries = [];
  for (const [level, mode] of blockerModes) {
    await withBrowser(async (browser) => {
      await selectBlockerMode(browser, blocker, until, level, mode);
      for (const [name, url, first, second, third] of includeGoogle ? googleStorefronts : storefronts) {
        const [googleId, metaId, tiktokId] = includeGoogle ? [first, second, third] : ['', first, second];
        const origin = new URL(url).origin;
        const downloaded = readFileSync(join(folder, name + '.html'), 'utf8');
        const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'">';
        const html = downloaded.replace(/<head\b[^>]*>/i, (head) => head + csp);
        assert.notEqual(downloaded, html, 'A replay must insert the no-network CSP before rendering');
        const source = await browser.newPage();
        await serveFixture(source, html, url, { navHost: url });
        const [prior, current] = await Promise.all([source.evaluate(before, origin), source.evaluate(inspectPixels, origin)]);
        const meta = current.platforms.meta;
        const tiktok = current.platforms.tiktok;
        if (metaId) assert.ok(meta.ids.includes(metaId) && meta.evidence.includes('shopify'), name + ' Meta configuration');
        if (tiktokId) assert.ok(tiktok.ids.includes(tiktokId) && tiktok.evidence.includes('shopify'), name + ' TikTok configuration');
        const record = { mode, name, beforeMeta: prior.platforms.meta.ids, beforeTikTok: prior.platforms.tiktok.ids,
          meta: meta.ids, tiktok: tiktok.ids, metaEvidence: meta.evidence, tiktokEvidence: tiktok.evidence };
        if (includeGoogle) {
          const { google, ga4, gtm, googleTag } = current.platforms;
          if (googleId) assert.ok(google.ids.includes(googleId) && google.evidence.includes('shopify'), name + ' Google Ads configuration');
          else assert.deepEqual(google.ids, []);
          Object.assign(record, { beforeGoogle: prior.platforms.google.ids, google: google.ids,
            googleEvidence: google.evidence, ga4: ga4.ids, gtm: gtm.ids, googleTag: googleTag.ids });
        }
        summaries.push(record);
        console.log('     ' + JSON.stringify(record));
        await source.close();
      }
      if (includeGoogle) {
        const record = await blockedLoaderFixture({ browser, serveFixture, until, mode, level });
        summaries.push(record);
        console.log('     ' + JSON.stringify(record));
      }
    });
  }
  writeFileSync(join(folder, 'storefront-replay.json'), JSON.stringify(summaries, null, 2));
}

export async function replayNativeShopify({ root, withBrowser, serveFixture, until }) {
  const folder = join(root, 'analysis', 'shopify-native-pixels');
  const prior = join(root, 'analysis', 'release-v2.6.2', 'published', 'unpacked', 'src', 'brand', 'pixels.js');
  const { inspectPixels: before } = await import(pathToFileURL(prior).href);
  const blocker = join(root, 'analysis', 'pixel-release-verification', 'ubol');
  const origin = 'https://www.nutrifactor.com.pk';
  const capture = readFileSync(join(folder, 'nutrifactor.html'), 'utf8');
  const html = capture.replace(/<head\b[^>]*>/i, (head) => head +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'">');
  assert.notEqual(html, capture, 'CSP must suppress all storefront resources and script execution');
  const results = [];
  const inspections = { before, after: inspectPixels };
  for (const [level, mode] of blockerModes) {
    await withBrowser(async (browser) => {
      await selectBlockerMode(browser, blocker, until, level, mode);
      const source = await browser.newPage();
      await serveFixture(source, html, origin + '/', { navHost: origin + '/' });
      const ids = (scan) => Object.fromEntries(Object.keys(nativeShopifyIds).map((key) =>
        [key, scan.platforms[key]?.ids || []]));
      const baseline = await source.evaluate(before, origin);
      const current = await source.evaluate(inspectPixels, origin);
      assert.ok(!baseline.platforms.snapchat.ids.includes(nativeShopifyIds.snapchat));
      for (const [key, id] of Object.entries(nativeShopifyIds)) {
        assert.ok(current.platforms[key].ids.includes(id), key);
        assert.ok(current.platforms[key].evidence.includes('shopify'), key);
        assert.ok(!current.platforms[key].evidence.includes('request'), key);
      }
      const cdp = await source.createCDPSession();
      const stats = { before: [], after: [] };
      for (let sample = 0; sample < 20; sample++) {
        for (const key of sample % 2 === 0 ? ['before', 'after'] : ['after', 'before']) {
          const heap = await cdp.send('Runtime.getHeapUsage');
          const start = performance.now();
          await source.evaluate(inspections[key], origin);
          const wallMs = performance.now() - start;
          const jsHeapDelta = (await cdp.send('Runtime.getHeapUsage')).usedSize - heap.usedSize;
          stats[key].push({ wallMs, jsHeapDelta });
        }
      }
      await source.close();

      const fixture = await browser.newPage();
      const url = 'https://snap-pixel-fixture.example/';
      const loader = 'https://sc-static.net/scevent.min.js';
      const session = await fixture.createCDPSession();
      await session.send('Network.enable');
      let request;
      let loaderOutcome;
      session.on('Network.requestWillBeSent', ({ requestId, request: item }) => {
        if (item.url === loader) request = requestId;
      });
      session.on('Network.loadingFinished', ({ requestId }) => {
        if (requestId === request) loaderOutcome = 'inert response';
      });
      session.on('Network.loadingFailed', ({ requestId, errorText }) => {
        if (requestId === request) loaderOutcome = errorText;
      });
      await serveFixture(fixture, shopifyPixelMarkup() + `<script src="${loader}"></script>`, url, { navHost: url,
        assets: { [loader]: { contentType: 'application/javascript', body: '// Inert local fixture' } },
      });
      await until(() => loaderOutcome, 'Snapchat loader outcome');
      assert.equal(loaderOutcome, level ? 'net::ERR_BLOCKED_BY_CLIENT' : 'inert response', mode);
      const configured = await fixture.evaluate(inspectPixels, new URL(url).origin);
      assert.deepEqual(configured.platforms.snapchat.ids, [nativeShopifyIds.snapchat]);
      assert.ok(!configured.platforms.snapchat.evidence.includes('request'));
      await fixture.close();
      const result = { mode, loaderOutcome, prior: ids(baseline), current: ids(current), stats };
      results.push(result);
      console.log('     ' + JSON.stringify({ mode, loaderOutcome, prior: result.prior, current: result.current }));
    });
  }
  writeFileSync(join(folder, 'chromium-replay.json'), JSON.stringify(results, null, 2));
}

async function blockedLoaderFixture({ browser, serveFixture, until, mode, level }) {
  const source = await browser.newPage();
  const origin = 'https://google-pixel-fixture.example';
  const asset = 'https://www.googleadservices.com/pagead/conversion_async.js';
  const cdp = await source.createCDPSession();
  await cdp.send('Network.enable');
  const requests = new Set();
  let loader;
  cdp.on('Network.requestWillBeSent', ({ request, requestId }) => {
    if (request.url === asset) requests.add(requestId);
  });
  cdp.on('Network.loadingFailed', ({ requestId, errorText }) => {
    if (requests.has(requestId)) loader = errorText;
  });
  cdp.on('Network.loadingFinished', ({ requestId }) => {
    if (requests.has(requestId)) loader = 'inert fixture script';
  });
  await serveFixture(source, `<!doctype html><script src="${asset}"></script><script>
    const kind = ['con', 'fig'].join('');
    const conversion = (value) => 'AW-' + value;
    window.dataLayer = [];
    function queue() { dataLayer.push(arguments); }
    queue(kind, conversion(410000001));
    dataLayer.push([kind, conversion(410000002)]);
  </script><script data-cookieconsent="marketing" type="text/plain">gtag('config', 'AW-410000003');</script>`,
  origin + '/', { navHost: origin + '/', assets: { [asset]: { contentType: 'application/javascript', body: '// Inert local fixture' } } });
  const runtime = await source.evaluate(inspectPixelRuntime, origin);
  const markup = await source.evaluate(inspectPixels, origin);
  assert.deepEqual(runtime.google, ['AW-410000001', 'AW-410000002']);
  assert.deepEqual(markup.platforms.google.ids, ['AW-410000003']);
  assert.deepEqual(markup.platforms.google.evidence, ['deferred']);
  await until(() => loader, 'observed status of the synthetic loader');
  if (level === 0) assert.equal(loader, 'inert fixture script', 'No blocker control');
  else assert.equal(loader, 'net::ERR_BLOCKED_BY_CLIENT', 'The browser must confirm the blocker canceled the loader');
  await source.close();
  return { mode, name: 'synthetic loader and local queues', loader, runtime: runtime.google, deferred: markup.platforms.google.ids };
}
