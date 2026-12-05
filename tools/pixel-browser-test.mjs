import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { nativeShopifyIds, shopifyPixelMarkup } from './fixtures/shopify-native-pixels.mjs';

export const pixelFixtureUrl = 'https://www.facebook.com/fixture-pixels';
export const pixelFixture = `<!doctype html><meta charset="utf-8"><title>Product page</title>
<meta property="og:site_name" content="Fixture Store for Long Advertiser Names">
<script>
  window.tagCalls = 0;
  window.fbq = window.gtag = window.snaptr = () => { window.tagCalls++; };
  window.ttq = { load() { window.tagCalls++; } };
  fbq('init','111222333444555'); fbq('init','222333444555666');
  gtag('config','AW-123456789'); gtag('config','G-AB1234567');
  ttq.load('C1D2E3F4G5H6I7J8K9L0');
  window.twq = { queue: [['config', 'abc12'], ['event', 'tw-abc12-z9y87']] };
</script>
<script src="https://sc-static.net/scevent.min.js"></script>
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-A1B2C3"></iframe></noscript>
<footer><a href="https://www.snapchat.com/add/fixturestore">Snapchat</a>
<a href="https://twitter.com/fixturestore">X</a></footer>`;

export async function pixelBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root }) {
  await run('Find Brand Ads reports Shopify-native pixels and clears them on website navigation', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      const url = pixelFixtureUrl + '-shopify';
      const next = 'https://graph.facebook.com/fixture-shopify-empty';
      const loader = 'https://sc-static.net/scevent.min.js';
      let blocked = 0;
      await source.setRequestInterception(true);
      source.on('request', (request) => {
        if (request.isNavigationRequest() && request.url() === url) {
          return request.respond({ status: 200, contentType: 'text/html',
            body: shopifyPixelMarkup() + `<script src="${loader}"></script>` });
        }
        if (request.isNavigationRequest() && request.url() === next) {
          return request.respond({ status: 200, contentType: 'text/html', body: '<title>No pixels</title>' });
        }
        if (request.url() === loader) blocked++;
        return request.abort('blockedbyclient').catch(() => {});
      });
      await source.goto(url, { waitUntil: 'domcontentloaded' });
      assert.equal(blocked, 1);
      const tab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], url);
      const badge = () => worker.evaluate((tabId) => chrome.action.getBadgeText({ tabId }), tab.id);
      const popup = await browser.newPage();
      await popup.goto(`chrome-extension://${id}/ui/popup.html?navigation=1`);
      await popup.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
      await popup.evaluate(async (tab) => (await import('./find-brand.js')).attachFindBrand(tab), tab);
      await popup.waitForFunction(
        () => document.querySelector('#trackingSummary')?.textContent === '4 of 6 ad platforms detected',
        { polling: 'mutation' },
      );
      await until(async () => await badge() === '4', 'four native Shopify advertising platforms');
      assert.equal(await popup.$eval('#trackingDetails', (details) => details.open), false);
      assert.deepEqual((await popup.$$eval('#brandDetectedRows .brand-row', (rows) =>
        rows.map((row) => row.dataset.platform))).sort(), ['google', 'meta', 'snapchat', 'tiktok']);
      await popup.click('#trackingDetails summary');
      await popup.waitForFunction((expected) => Object.entries(expected).every(([platform, id]) =>
        document.querySelector(`#trackingEvidence [data-platform="${platform}"]`)?.textContent.includes(id)), {}, nativeShopifyIds);
      const details = await popup.$eval('#trackingEvidence [data-platform="snapchat"]', (row) => row.textContent);
      assert.match(details, /Shopify Web Pixels configuration/);
      assert.doesNotMatch(details, /Activity observed|Resource timing/);
      assert.ok(await popup.$('#trackingEvidence [data-platform="merchantCenter"] button[aria-label^="Copy Google Merchant Center ID"]'));
      await source.goto(next, { waitUntil: 'domcontentloaded' });
      await until(async () => await badge() === '', 'Shopify badge clears on navigation');
    });
  });

  await run('Find Brand Ads groups multiple Google Ads IDs once and excludes Google analytics tags from the badge', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const output = join(root, 'analysis', 'google-ads-verification', 'screenshots');
      const capture = process.argv.includes('--pixel-screenshots');
      if (capture) mkdirSync(output, { recursive: true });
      for (const withAds of [true, false]) {
        const url = pixelFixtureUrl + (withAds ? '-google-ads' : '-google-analytics');
        const source = await browser.newPage();
        // Computed values keep the Google Ads evidence exclusive to the MAIN-world queue.
        await serveFixture(source, `<!doctype html><title>Northwind Store</title><script>
          const command = ['con', 'fig'].join('');
          const tag = (number) => 'AW-' + number;
          window.dataLayer = [[command, 'G-TEST1234'], [command, 'GT-TEST123']];
          ${withAds ? "dataLayer.push([command, tag(410000001)], [command, tag(410000002)]);" : ''}
        </script><script src="https://www.googletagmanager.com/gtm.js?id=GTM-TEST123"></script>`, url,
        { navHost: 'https://www.facebook.com/' });
        const tab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], url);
        const popup = await browser.newPage();
        await popup.goto(`chrome-extension://${id}/ui/popup.html?navigation=1`);
        await popup.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
        await popup.evaluate(async (tab) => (await import('./find-brand.js')).attachFindBrand(tab), tab);
        const count = withAds ? 1 : 0;
        await popup.waitForFunction((count) => document.querySelector('#trackingSummary')?.textContent === count + ' of 6 ad platforms detected', {}, count);
        const badge = () => worker.evaluate((id) => chrome.action.getBadgeText({ tabId: id }), tab.id);
        await until(async () => await badge() === (count ? '1' : ''), 'Google-only native badge');
        assert.deepEqual(await popup.$$eval('#brandDetectedRows .brand-row', (rows) => rows.map((row) => row.dataset.platform)),
          withAds ? ['google'] : []);
        assert.equal(await popup.$eval('#brandUndetected', (panel) => panel.open), false);
        if (capture && withAds) {
          for (const theme of ['light', 'dark']) {
            await popup.evaluate((theme) => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
            await popup.waitForFunction((theme) => document.documentElement.dataset.theme === theme, {}, theme);
            for (const width of [380, 440]) {
              await popup.setViewport({ width, height: 550, deviceScaleFactor: 1 });
              await popup.screenshot({ path: join(output, `google-ads-${theme}-${width}.png`) });
            }
          }
        }
        await popup.click('#trackingDetails summary');
        await popup.waitForFunction(() => ['ga4', 'gtm', 'googleTag'].every((platform) =>
          document.querySelector(`#trackingEvidence [data-platform="${platform}"]`)));
        const details = await popup.$eval('#trackingEvidence', (panel) => panel.textContent);
        for (const value of ['Google Analytics 4', 'Google Tag Manager', 'Google tag']) assert.ok(details.includes(value), value);
        if (withAds) {
          assert.match(details, /Page initialization data/);
          assert.match(details, /AW-410000001/);
          assert.match(details, /AW-410000002/);
        } else assert.doesNotMatch(details, /Google Ads tag|AW-/);
      }
    });
  });
  await run('Find Brand Ads renders local pixel evidence, preferences and accessible overflow', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      const eventUrl = 'https://www.facebook.com/tr/?id=111222333444555&ev=PageView&private=do-not-retain';
      await serveFixture(source, pixelFixture, pixelFixtureUrl, { navHost: 'https://www.facebook.com/', assets: {
        'https://sc-static.net/scevent.min.js': { contentType: 'text/javascript', body: '' },
        [eventUrl]: { contentType: 'text/plain', body: '' },
      } });
      const base = `chrome-extension://${id}/ui/`;
      const testTab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], pixelFixtureUrl);
      const popup = await browser.newPage();
      const scanned = () => popup.$$eval('.brand-pixel-state', (items) => items.map((item) => item.dataset.detection));
      const badge = (tabId = testTab.id) => worker.evaluate((tabId) => chrome.action.getBadgeText({ tabId }), tabId);
      await popup.goto(base + 'popup.html?navigation=1');
      await popup.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
      await worker.evaluate(() => {
        const original = chrome.scripting.executeScript.bind(chrome.scripting);
        globalThis.instrumentedScans = [];
        chrome.scripting.executeScript = (options) => {
          instrumentedScans.push({ name: options.func.name, document: Boolean(options.target.documentIds?.length),
            world: options.world, args: options.args });
          if (options.func.name === 'inspectPixels') {
            if (globalThis.blockPixelScan) return Promise.reject(new Error('Fixture document unavailable'));
            if (!globalThis.initialPixelGate) return new Promise((resolve, reject) => {
              globalThis.initialPixelGate = () => original(options).then(resolve, reject);
            });
          }
          return original(options);
        };
      });
      await popup.evaluate(async (tab) => (await import('./find-brand.js')).attachFindBrand(tab), testTab);
      await popup.waitForFunction(() => document.querySelector('#brandPixelStatus')?.textContent === 'Detecting pixels');
      assert.equal(await popup.$$eval('.brand-open', (buttons) => buttons.length), 6);
      assert.equal(await popup.$eval('#trackingDetails', (detail) => detail.open), false);
      await popup.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      assert.equal(await popup.$eval('#brandPixelStatus', (status) => getComputedStyle(status, '::after').animationName), 'none');
      await until(() => worker.evaluate(() => Boolean(globalThis.initialPixelGate)), 'worker pixel probe');
      await worker.evaluate(() => { globalThis.initialPixelGate(); });
      await popup.waitForFunction(() => document.getElementById('trackingSummary')?.textContent === '4 of 6 ad platforms detected');
      assert.deepEqual(await scanned(), ['detected', 'detected', 'detected', 'detected', 'possible', 'absent']);
      assert.equal(await popup.$eval('#brandUndetected', (details) => details.open), false);
      assert.deepEqual(await popup.$$eval('#brandDetectedRows .brand-row', (rows) => rows.map((node) => node.dataset.platform)),
        ['meta', 'tiktok', 'google', 'x']);
      await until(async () => await badge() === '4', 'badge counts unique advertising platforms');
      assert.equal(await popup.$eval('[data-platform="x"] .brand-row-detail', (node) => node.textContent), '@fixturestore');
      assert.equal(await popup.$eval('.brand-state', (state) => state.dataset.state), 'search');
      await popup.evaluate(() => Object.defineProperty(navigator.clipboard, 'writeText', {
        configurable: true, value: async (value) => { globalThis.brandCopiedPixel = value; },
      }));
      const launcherCopy = '[aria-label="Copy Meta Pixel ID 111222333444555 from launcher"]';
      await popup.click(launcherCopy);
      await popup.waitForFunction(() => document.getElementById('brandCopyStatus').textContent === 'Pixel ID copied');
      assert.equal(await popup.evaluate(() => brandCopiedPixel), '111222333444555');
      assert.equal(await popup.$eval(launcherCopy, (button) => button.dataset.copyState), 'done');
      await popup.click('#trackingDetails summary');
      const copy = '[aria-label="Copy Meta Pixel ID 111222333444555"]';
      await popup.waitForSelector(copy);
      await popup.focus(copy);
      await source.evaluate((url) => { void fetch(url, { mode: 'no-cors' }); }, eventUrl);
      await popup.waitForFunction(() => document.querySelector('.brand-pixel-state')?.dataset.detection === 'observed');
      assert.equal(await popup.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Copy Meta Pixel ID 111222333444555');
      await popup.click('#trackingDetails summary');
      await popup.$eval('.content', (main) => { main.scrollTop = 0; });
      const scans = await worker.evaluate(() => instrumentedScans);
      assert.deepEqual(scans.map((scan) => scan.name), ['inspectPixels', 'inspectPixelRuntime', 'inspectPixels', 'inspectPixelRuntime']);
      assert.ok(scans.every(({ document }) => document));
      assert.deepEqual(scans.map(({ world }) => world), ['ISOLATED', 'MAIN', 'ISOLATED', 'MAIN']);
      assert.equal(scans[0].args[1], false);
      assert.equal(typeof scans[2].args[1], 'number');
      assert.equal(await source.evaluate(() => tagCalls), 5);

      const output = join(root, 'analysis', 'pixel-release-verification');
      const capture = process.argv.includes('--pixel-screenshots');
      if (capture) mkdirSync(output, { recursive: true });
      for (const theme of ['light', 'dark']) {
        await popup.evaluate((theme) => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
        await popup.waitForFunction((theme) => document.documentElement.dataset.theme === theme, {}, theme);
        for (const width of [380, 440]) {
          await popup.setViewport({ width, height: 550, deviceScaleFactor: 1 });
          const geometry = await popup.$$eval('.brand-open', (buttons) => buttons.filter((button) => button.offsetWidth)
            .map((button) => Math.round(button.getBoundingClientRect().left)));
          assert.equal(new Set(geometry).size, 1);
          assert.ok(await popup.$eval('#platforms', (rows) => rows.scrollWidth <= rows.clientWidth));
          assert.ok(await popup.$$eval('.brand-row', (rows) => rows.every((row) =>
            row.querySelector('.brand-row-copy').getBoundingClientRect().right <= row.querySelector('.brand-open').getBoundingClientRect().left)));
          const glyphs = await popup.$$eval('#brandDetectedRows .brand-pixel-glyph', (items) => items.map((item) => ({
            size: item.offsetWidth, radius: getComputedStyle(item).borderRadius, fill: getComputedStyle(item).backgroundColor,
            color: getComputedStyle(item).color,
          })));
          assert.equal(glyphs.length, 4);
          assert.ok(glyphs.every(({ size, radius, fill, color }) =>
            size === 16 && radius === '50%' && fill === 'rgb(24, 114, 69)' && color === 'rgb(255, 255, 255)'));
          if (capture) await popup.screenshot({ path: join(output, `detected-${theme}-${width}.png`) });
        }
      }
      await popup.click('#trackingDetails summary');
      await popup.waitForSelector('.tracking-id');
      const visible = await popup.$eval('#trackingEvidence', (evidence) => evidence.textContent);
      for (const value of ['111222333444555', '222333444555666', 'AW-123456789', 'G-AB1234567', 'GTM-A1B2C3', 'pageview', 'abc12']) assert.ok(visible.includes(value), value);
      assert.doesNotMatch(visible, /tw-abc12-z9y87/);
      assert.doesNotMatch(visible, /https:|private=|do-not-retain/);
      if (capture) {
        await popup.$eval('#trackingDetails summary', (summary) => summary.scrollIntoView({ block: 'start' }));
        await popup.screenshot({ path: join(output, 'after-tracking-details.png') });
        await popup.$eval('#trackingRescan', (button) => button.scrollIntoView({ block: 'end' }));
        await popup.screenshot({ path: join(output, 'after-tracking-details-more.png') });
      }
      await popup.click('#trackingRescan');
      await popup.waitForFunction(() => document.querySelector('#trackingSummary').textContent === '4 of 6 ad platforms detected');
      await until(() => worker.evaluate(() => instrumentedScans.length === 8), 'manual scan and bounded follow-up');
      assert.equal(await source.evaluate(() => tagCalls), 5);
      await popup.click('#trackingDetails summary');
      const more = '[aria-label="TikTok options"]';
      await popup.focus(more);
      await popup.keyboard.press('Enter');
      await popup.waitForSelector('#brand-menu-tiktok:popover-open');
      assert.equal(await popup.$eval(more, (button) => button.getAttribute('aria-expanded')), 'true');
      await popup.waitForFunction(() => document.activeElement.textContent === 'Open manual search');
      assert.equal(await popup.evaluate(() => document.activeElement.textContent), 'Open manual search');
      await popup.keyboard.press('Tab');
      assert.equal(await popup.evaluate(() => document.activeElement.textContent), 'Copy search term');
      if (capture) await popup.screenshot({ path: join(output, 'after-tiktok-overflow.png') });
      await popup.keyboard.press('Escape');
      await popup.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'TikTok options');
      await popup.click('#brandUndetected summary');
      assert.equal(await popup.$eval('#brandUndetected', (details) => details.open), true);
      if (capture) await popup.screenshot({ path: join(output, 'not-detected-expanded.png') });
      const other = await browser.newPage();
      await serveFixture(other, '<main>No tracking tags</main>', pixelFixtureUrl + '-empty', { navHost: 'https://www.facebook.com/' });
      const secondTab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], pixelFixtureUrl + '-empty');
      assert.equal(await badge(secondTab.id), '');
      assert.equal(await badge(), '4');

      const settings = await browser.newPage();
      await settings.goto(base + 'options.html#feature-management');
      await settings.waitForSelector('#findBrandPixels:not(:disabled)', { visible: true });
      assert.equal(await settings.$eval('#findBrandPixels', (input) => input.checked), true);
      await settings.click('#findBrandPixels');
      await until(() => worker.evaluate(async () => (await chrome.storage.sync.get('findBrandPixels')).findBrandPixels === false), 'pixel setting saved');
      await popup.waitForFunction(() => document.querySelector('#trackingDetails').hidden && [...document.querySelectorAll('.brand-pixel-state')].every((item) => item.hidden));
      assert.equal(await popup.$$eval('.brand-open', (buttons) => buttons.length), 6);
      await until(async () => await badge() === '', 'badge cleared when tracking disabled');
      assert.equal(await worker.evaluate(() => instrumentedScans.length), 8);
      await settings.reload();
      await settings.bringToFront();
      await settings.waitForSelector('#findBrandPixels:not(:disabled)', { visible: true });
      assert.equal(await settings.$eval('#findBrandPixels', (input) => input.checked), false);
      await worker.evaluate(() => { globalThis.blockPixelScan = true; });
      await settings.click('#findBrandPixels');
      await until(() => worker.evaluate(async () => (await chrome.storage.sync.get('findBrandPixels')).findBrandPixels === true), 'pixel setting re-enabled');
      await popup.waitForFunction(() => document.querySelector('#trackingSummary').textContent === 'Unable to inspect', { polling: 100 });
      assert.deepEqual(await scanned(), Array(6).fill('unavailable'));
    });
  });
  await run('Find Brand Ads badge follows the authorized document after popup dismissal', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      const url = pixelFixtureUrl + '-badge';
      await serveFixture(source, `<main>Delayed runtime pixel</main><script>
        window.finishPixel = () => {
          window.fbq = {queue: [['init', String(765432100 + 1)], ['init', String(765432100 + 2)]]};
          window.twq = {queue: [['config', 'abc12']]};
        };
      </script>`, url, { navHost: 'https://www.facebook.com/' });
      const tab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], url);
      const badge = () => worker.evaluate((tabId) => chrome.action.getBadgeText({ tabId }), tab.id);
      const openProbe = async () => {
        const popup = await browser.newPage();
        await popup.goto(`chrome-extension://${id}/ui/popup.html?navigation=1`);
        await popup.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
        await popup.evaluate(async (tab) => (await import('./find-brand.js')).attachFindBrand(tab), tab);
        return popup;
      };
      const popup = await openProbe();
      await popup.waitForFunction(() => document.getElementById('trackingSummary')?.textContent === '0 of 6 ad platforms detected');
      assert.equal(await badge(), '');
      await popup.close();
      await source.evaluate(() => window.finishPixel());
      await until(async () => await badge() === '2', 'two unique platforms shown after dismissal');
      const color = await worker.evaluate((tabId) => chrome.action.getBadgeBackgroundColor({ tabId }), tab.id);
      assert.deepEqual(color, [8, 109, 100, 255]);
      await worker.evaluate(() => chrome.action.setBadgeText({ text: '1' }));
      assert.equal(await badge(), '2');
      await source.reload();
      await until(async () => await badge() === '1', 'new document restores the existing global badge');
      await worker.evaluate(() => chrome.action.setBadgeText({ text: '' }));
      assert.equal(await badge(), '');
      await source.evaluate(() => window.finishPixel());
      const newPopup = await openProbe();
      await until(async () => await badge() === '2', 'explicit open with a new authorized document');
      await newPopup.close();
      const reloadPage = await browser.newPage();
      await reloadPage.goto('chrome://extensions/');
      const developerMode = 'pierce/#devMode';
      await reloadPage.waitForSelector(developerMode, { visible: true });
      if (!await reloadPage.$eval(developerMode, (toggle) => toggle.checked)) await reloadPage.click(developerMode);
      const reloadButton = 'pierce/#dev-reload-button';
      await reloadPage.waitForSelector(reloadButton, { visible: true });
      await reloadPage.click(reloadButton);
      const restarted = await browser.newPage();
      await until(async () => {
        await restarted.goto(`chrome-extension://${id}/ui/popup.html?navigation=1`, { timeout: 4000 });
        return await restarted.evaluate((tabId) => chrome.action.getBadgeText({ tabId }), tab.id) === '';
      }, 'native tab badge clears after extension reload', 12000);
    });
  });
}
