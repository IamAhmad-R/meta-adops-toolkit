// Development-only replay of saved public HTML. No storefront code or tracking
// resources run. uBO Lite is installed only in its corresponding test profiles.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { inspectPixels, inspectPixelRuntime } from '../extension/src/brand/pixels.js';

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

export async function replayStorefronts({ root, withBrowser, serveFixture, until }, includeGoogle = false) {
  const evidenceFolder = join(root, 'analysis', 'pixel-release-verification');
  const folder = includeGoogle ? join(root, 'analysis', 'google-ads-verification') : evidenceFolder;
  const baseline = includeGoogle ? join(evidenceFolder, 'github-download-v2.6.0', 'unpacked') : join(evidenceFolder, 'baseline-v2.5.0');
  const { inspectPixels: before } = await import(pathToFileURL(join(baseline, 'src', 'brand', 'pixels.js')).href);
  const blocker = join(evidenceFolder, 'ubol');
  const summaries = [];
  for (const [level, mode] of [[0, 'No blocker'], [1, 'Basic'], [2, 'Optimal'], [3, 'Complete']]) {
    await withBrowser(async (browser) => {
      if (level) {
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
