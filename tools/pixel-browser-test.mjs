import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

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
</script>
<script src="https://sc-static.net/scevent.min.js"></script>
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-A1B2C3"></iframe></noscript>
<footer><a href="https://www.snapchat.com/add/fixturestore">Snapchat</a></footer>`;

export async function pixelBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root }) {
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
      await popup.goto(base + 'popup.html?navigation=1');
      await popup.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
      await popup.evaluate(async (tab) => {
        const original = chrome.scripting.executeScript.bind(chrome.scripting);
        globalThis.instrumentedScans = [];
        chrome.scripting.executeScript = (options) => {
          instrumentedScans.push({ name: options.func.name, document: Boolean(options.target.documentIds?.length), args: options.args });
          if (options.func.name === 'inspectPixels') {
            if (globalThis.blockPixelScan) return Promise.reject(new Error('Fixture document unavailable'));
            if (!globalThis.initialPixelGate) return new Promise((resolve, reject) => {
              globalThis.initialPixelGate = () => original(options).then(resolve, reject);
            });
          }
          return original(options);
        };
        (await import('./find-brand.js')).attachFindBrand(tab);
      }, testTab);
      await popup.waitForFunction(() => document.querySelector('.brand-pixel-state')?.dataset.detection === 'loading');
      assert.equal(await popup.$$eval('.brand-open', (buttons) => buttons.length), 5);
      assert.equal(await popup.$eval('#trackingDetails', (detail) => detail.open), false);
      await popup.evaluate(() => { globalThis.initialPixelGate(); });
      await popup.waitForFunction(() => document.getElementById('trackingSummary')?.textContent === '3 of 5 ad platforms detected');
      assert.deepEqual(await scanned(), ['detected', 'detected', 'absent', 'detected', 'possible']);
      assert.equal(await popup.$eval('.brand-state', (state) => state.dataset.state), 'search');
      await popup.click('#trackingDetails summary');
      const copy = '[aria-label="Copy Meta Pixel ID 111222333444555"]';
      await popup.waitForSelector(copy);
      await popup.focus(copy);
      await source.evaluate((url) => { void fetch(url, { mode: 'no-cors' }); }, eventUrl);
      await popup.waitForFunction(() => document.querySelector('.brand-pixel-state')?.dataset.detection === 'observed');
      assert.equal(await popup.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Copy Meta Pixel ID 111222333444555');
      await popup.click('#trackingDetails summary');
      await popup.$eval('.content', (main) => { main.scrollTop = 0; });
      const scans = await popup.evaluate(() => instrumentedScans);
      assert.deepEqual(scans.map((scan) => scan.name), ['inspectWebsite', 'inspectPixels', 'inspectPixels']);
      assert.ok(scans.slice(1).every(({ document }) => document));
      assert.equal(scans.at(-1).args[1], true);
      assert.equal(await source.evaluate(() => tagCalls), 5);

      const output = join(root, 'analysis', 'snap-pixel-verification');
      const capture = process.argv.includes('--pixel-screenshots');
      if (capture) mkdirSync(output, { recursive: true });
      for (const theme of ['light', 'dark']) {
        await popup.evaluate((theme) => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
        await popup.waitForFunction((theme) => document.documentElement.dataset.theme === theme, {}, theme);
        for (const width of [380, 440]) {
          await popup.setViewport({ width, height: 550, deviceScaleFactor: 1 });
          const geometry = await popup.$$eval('.brand-open', (buttons) => buttons.map((button) => Math.round(button.getBoundingClientRect().left)));
          assert.equal(new Set(geometry).size, 1);
          assert.ok(await popup.$eval('#platforms', (rows) => rows.scrollWidth <= rows.clientWidth));
          assert.ok(await popup.$$eval('.brand-row', (rows) => rows.every((row) =>
            row.querySelector('.brand-row-detail span').getBoundingClientRect().right <= row.querySelector('.brand-row-states').getBoundingClientRect().left)));
          const statuses = await popup.$$eval('.brand-pixel-state', (items) => items.map((item) => {
            const tone = item.dataset.tone;
            return getComputedStyle(item).color === getComputedStyle(item).getPropertyValue('--' + (tone || 'muted')).trim().replace(
              /^#([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i, (_, r, g, b) => `rgb(${[r, g, b].map((x) => parseInt(x, 16)).join(', ')})`);
          }));
          assert.ok(statuses.every(Boolean));
          if (capture) await popup.screenshot({ path: join(output, `after-${theme}-${width}.png`) });
        }
      }
      await popup.click('#trackingDetails summary');
      await popup.waitForSelector('.tracking-id');
      const visible = await popup.$eval('#trackingEvidence', (evidence) => evidence.textContent);
      for (const value of ['111222333444555', '222333444555666', 'AW-123456789', 'G-AB1234567', 'GTM-A1B2C3', 'pageview']) assert.ok(visible.includes(value), value);
      assert.doesNotMatch(visible, /https:|private=|do-not-retain/);
      if (capture) {
        await popup.$eval('#trackingDetails summary', (summary) => summary.scrollIntoView({ block: 'start' }));
        await popup.screenshot({ path: join(output, 'after-tracking-details.png') });
        await popup.$eval('#trackingRescan', (button) => button.scrollIntoView({ block: 'end' }));
        await popup.screenshot({ path: join(output, 'after-tracking-details-more.png') });
      }
      await popup.click('#trackingRescan');
      await popup.waitForFunction(() => instrumentedScans.length === 4 && document.querySelector('#trackingSummary').textContent === '3 of 5 ad platforms detected');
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

      const settings = await browser.newPage();
      await settings.goto(base + 'options.html#feature-management');
      await settings.waitForSelector('#findBrandPixels:not(:disabled)', { visible: true });
      assert.equal(await settings.$eval('#findBrandPixels', (input) => input.checked), true);
      await settings.click('#findBrandPixels');
      await until(() => worker.evaluate(async () => (await chrome.storage.sync.get('findBrandPixels')).findBrandPixels === false), 'pixel setting saved');
      await popup.waitForFunction(() => document.querySelector('#trackingDetails').hidden && [...document.querySelectorAll('.brand-pixel-state')].every((item) => item.hidden));
      assert.equal(await popup.$$eval('.brand-open', (buttons) => buttons.length), 5);
      assert.equal(await popup.evaluate(() => instrumentedScans.length), 4);
      await settings.reload();
      await settings.bringToFront();
      await settings.waitForSelector('#findBrandPixels:not(:disabled)', { visible: true });
      assert.equal(await settings.$eval('#findBrandPixels', (input) => input.checked), false);
      await popup.evaluate(() => { globalThis.blockPixelScan = true; });
      await settings.click('#findBrandPixels');
      await until(() => worker.evaluate(async () => (await chrome.storage.sync.get('findBrandPixels')).findBrandPixels === true), 'pixel setting re-enabled');
      await popup.waitForFunction(() => document.querySelector('#trackingSummary').textContent === 'Unable to inspect', { polling: 100 });
      assert.deepEqual(await scanned(), Array(5).fill('unavailable'));
    });
  });
}
