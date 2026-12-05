import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Opt-in, synthetic comparison against an unpacked copy of the prior preview.
export async function compareUI({ root, withBrowser, startExtension, serveFixture }, options = {}) {
  const output = options.output || join(root, 'analysis', 'ui-release-verification');
  const builds = options.builds || [['before', join(output, 'before-extension')], ['after', join(root, 'extension')]];
  mkdirSync(output, { recursive: true });
  const brandUrl = 'https://www.facebook.com/fixture-store';
  const libraryUrl = 'https://www.facebook.com/ads/library/?country=ALL&ad_type=all&active_status=active&q=Fixture';
  const managerUrl = 'https://adsmanager.facebook.com/adsmanager/manage/ads?act=200';
  const results = {};
  for (const [label, extension] of builds) {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const base = `chrome-extension://${id}/ui/`;
      const brand = await browser.newPage();
      await serveFixture(brand, '<title>Fixture Store</title><meta property="og:site_name" content="Fixture Store"><footer><a href="https://www.instagram.com/fixturestore/">Instagram</a></footer>', brandUrl, { navHost: 'https://www.facebook.com/' });
      await worker.evaluate(() => chrome.storage.sync.set({ sidebarMode: false }));
      const toolbar = async (source) => {
        await source.bringToFront();
        const existing = new Set(browser.targets());
        const [target] = await Promise.all([
          browser.waitForTarget((target) => target.url() === base + 'popup.html' && !existing.has(target)),
          worker.evaluate(() => chrome.action.openPopup()),
        ]);
        return target.asPage();
      };
      const timings = [];
      for (let iteration = 0; iteration < (options.measurePopup === false ? 0 : 11); iteration += 1) {
        const started = performance.now();
        const popup = await toolbar(brand);
        await popup.waitForSelector('#brandDisplay', { visible: true });
        const readyMs = performance.now() - started;
        const documentMs = await popup.evaluate(() => performance.now());
        const cdp = await popup.createCDPSession();
        const { usedSize, totalSize } = await cdp.send('Runtime.getHeapUsage');
        await cdp.detach();
        if (iteration) timings.push({ readyMs, documentMs, usedSize, totalSize });
        await popup.close();
      }
      results[label] = timings;
      const page = await browser.newPage();
      await serveFixture(page, '<title>Fixture workspace</title>', libraryUrl, { navHost: 'https://www.facebook.com/' });
      await page.goto(base + 'options.html');
      const session = await page.evaluate(async (source) => {
        const { libraryContext } = await import('../src/core/context.js');
        const { collectFile } = await import('../src/analytics/collector.js');
        const records = Array.from({ length: 6 }, (_, index) => ({ id: String(77001 + index),
          pageId: '7000000', advertiser: 'Fixture Store', mediaType: 'Image', start: `2026-08-0${1 + index}`,
          active: true, headline: 'Outdoor lighting, made simple', primaryText: 'Light for the hours you spend outside.',
          destination: 'https://fixture.example/lighting?collection=outdoor' }));
        const result = await collectFile({ input: { records, reportedCount: 6 }, limit: 100,
          context: libraryContext(source), getStatus: async () => null, onProgress() {} });
        return result.id;
      }, libraryUrl);
      const capture = async (name, width = 1100, height = 790) => {
        await page.setViewport({ width, height, deviceScaleFactor: 1 });
        await page.screenshot({ path: join(output, `${label}-${theme}-${name}.png`) });
      };
      const source = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], brandUrl);
      let theme;
      for (theme of ['light', 'dark']) {
        await worker.evaluate((theme) => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
        const open = async (path) => {
          await page.goto(base + path, { waitUntil: 'load' });
          await page.waitForFunction((theme) => document.documentElement.dataset.theme === theme &&
            !document.documentElement.hasAttribute('data-theme-pending'), {}, theme);
        };
        await page.setViewport({ width: 440, height: 550 });
        await open('popup.html?navigation=1');
        await page.evaluate(async (source) => (await import('./find-brand.js')).attachFindBrand(source), source);
        await page.waitForSelector('#brandDisplay', { visible: true });
        await page.$$eval('#platforms img', (images) => Promise.all(images.map((image) => image.decode())));
        const contrast = await page.evaluate(() => {
          const theme = getComputedStyle(document.documentElement);
          const luminance = (token) => {
            const value = theme.getPropertyValue(token).trim().replace(/^#/, '');
            const hex = value.length === 3 ? [...value].map((digit) => digit + digit).join('') : value;
            const srgb = hex.match(/../g).map((channel) => parseInt(channel, 16) / 255);
            return srgb.map((channel) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
              .reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
          };
          const bounds = [['--text', '--surface', 4.5], ['--muted', '--surface', 4.5], ['--accent', '--surface', 4.5],
            ['--success', '--surface', 4.5], ['--warning', '--surface', 4.5], ['--on-accent', '--accent', 4.5],
            ['--field', '--surface', 3], ['--focus', '--surface', 3], ['--accent', '--accent-soft', 4.5]];
          return bounds.map(([fg, bg, threshold]) => {
            const tones = [luminance(fg), luminance(bg)].sort((a, b) => a - b);
            return { fg, bg, threshold, ratio: (tones[1] + .05) / (tones[0] + .05) };
          });
        });
        assert.ok(contrast.every(({ ratio, threshold }) => ratio >= threshold), JSON.stringify(contrast));
        writeFileSync(join(output, `${label}-${theme}-contrast.json`), JSON.stringify(contrast, null, 2));
        for (const width of [380, 440]) {
          await page.setViewport({ width, height: 550 });
          assert.ok(await page.$eval('#platforms', (element) => element.scrollWidth <= element.clientWidth));
          if (label === 'after') {
            const columns = await page.$$eval('.brand-open', (buttons) => buttons.map((button) => button.getBoundingClientRect().left));
            assert.equal(new Set(columns).size, 1);
            await page.focus('.brand-open');
            assert.ok(await page.$eval('.brand-open', (button) => getComputedStyle(button).outlineStyle !== 'none'));
            await page.$eval('.brand-open', (button) => button.blur());
            assert.ok(await page.$eval('#discover', (button) => !button.hidden), 'Deep Discovery remains available');
          }
          await capture(`find-brand-${width}`, width, 550);
        }
        await open('popup.html?navigation=1');
        await page.evaluate(async (url) => {
          const { libraryContext } = await import('../src/core/context.js');
          const { showResearchPanel } = await import('./library-panel.js');
          showResearchPanel({ url }, libraryContext(url), await chrome.storage.sync.get({ adLibraryIntelligence: true }));
        }, libraryUrl);
        await page.waitForSelector('#libraryResearch', { visible: true });
        await capture('research-panel', 440, 550);
        await page.click('[aria-controls="libraryDownloads"]');
        await capture('creative-downloads', 440, 550);
        await open('popup.html?navigation=1');
        await page.evaluate(async (url) => {
          const markup = await (await fetch('popup.html')).text();
          const contents = new DOMParser().parseFromString(markup, 'text/html').querySelector('main');
          document.querySelector('main').replaceChildren(...contents.children);
          const { addAccountActions } = await import('./account-launcher.js');
          const { featureSettings } = await import('../src/core/features.js');
          const { connectSegments } = await import('./research-panel.js');
          const $ = (id) => document.getElementById(id);
          addAccountActions({ url }, await featureSettings());
          connectSegments([[$('creativeTab'), $('creativeWorkspace')], [$('accountTab'), $('accountWorkspace')]]);
          $('workspaceContext').textContent = 'Ads Manager';
          $('workspaceBar').hidden = false;
        }, managerUrl);
        await capture('ads-manager', 440, 550);
        await page.click('#accountTab');
        await capture('account-utilities', 440, 550);
        await page.setViewport({ width: 1100, height: 790 });
        for (const [name, path, selector] of [
          ['settings', 'options.html', '#general:not([hidden])'],
          ['feature-management', 'options.html#feature-management', '#featureSwitches input'],
          ['advertiser-mappings', 'options.html#brand-mappings', '#brandMappingForm select'],
          ['column-presets', 'options.html#column-presets', '.cp-table-wrap tbody tr'],
          ['active-budget', 'account-tools.html?view=budget', '.account-title'],
          ['analytics', `analytics.html?view=overview&session=${session}`, '.metrics'],
          ['top-ads', `analytics.html?view=top-ads&session=${session}`, '.longevity-table'],
          ['saved-research', 'analytics.html?view=saved', '.sample-list article'],
        ]) {
          await open(path);
          await page.waitForSelector(selector, { visible: true });
          if (label === 'after' && name === 'column-presets') {
            const control = await page.$eval('input[aria-label="Search presets"]', (input) => ({
              height: input.getBoundingClientRect().height,
              categoryHeight: document.querySelector('select[aria-label="Preset category"]').getBoundingClientRect().height,
              placeholder: getComputedStyle(input, '::placeholder').color,
              secondaryText: getComputedStyle(document.querySelector('#column-settings .sub')).color,
            }));
            assert.equal(control.height, control.categoryHeight);
            assert.equal(control.placeholder, control.secondaryText);
          }
          await capture(name);
        }
        if (label === 'after') {
          await open('options.html#feature-management');
          await page.waitForSelector('#findBrandAds', { visible: true });
          await page.click('#findBrandAds');
          await page.waitForFunction(async () => (await chrome.storage.sync.get('findBrandAds')).findBrandAds === false);
          await capture('feature-management-disabled');
          await page.click('#findBrandAds');
          await page.waitForFunction(async () => (await chrome.storage.sync.get('findBrandAds')).findBrandAds === true);
        }
      }
    }, extension);
  }
  writeFileSync(join(output, 'popup-metrics.json'), JSON.stringify(results, null, 2));
}
