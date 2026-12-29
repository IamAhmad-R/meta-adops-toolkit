import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, sep } from 'node:path';
import { readZip } from '../extension/src/lib/zip.js';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const SOURCE = 'https://www.facebook.com/ads/library/?q=outdoor+lighting&country=US&active_status=all&media_type=all';
const FIXTURE = '<!doctype html><html lang="en"><title>Mock Ad Library</title><body><h1>Ad Library</h1></body></html>';
const FIRST_PREVIEW = 'https://scontent.fbcdn.net/fixture-creative.svg';
const SECOND_PREVIEW = 'https://scontent.fbcdn.net/fixture-creative-2.svg';
const VIDEO_PREVIEW = 'https://scontent.fbcdn.net/fixture-video.mp4';
const image = { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="#a3d6bb"/></svg>' };
const nativeGridCheck = 'Deep Research preserves native-grid metadata and delayed final results';
const RENDERED_ADS = `<!doctype html><html lang="en"><title>Mock Ad Library</title><body><main>
  <h1>~290 results</h1>
  <article><div>Active</div><span>Library ID: <strong>12345678901</strong></span>
  <div>Started running on Nov 1, 2026 Platforms</div>
  <div>Platforms <svg role="img" aria-label="Facebook" width="16" height="16"></svg><img alt="Instagram" width="16" height="16"></div>
  <div>1,024 ads use this creative and text.</div>
  <div><a href="/profile.php?id=7654321">Fixture Wellness</a></div><div>Sponsored</div>
  <div>Magnesium sample offer</div>
  <div aria-roledescription="carousel"><img width="240" height="160" src="${FIRST_PREVIEW}" alt="">
    <img width="240" height="160" src="${SECOND_PREVIEW}" alt=""></div>
  <a href="https://l.facebook.com/l.php?u=https%3A%2F%2Fexample.com%2Fmagnesium%3Futm_source%3Dfacebook%26size%3D60">
    <div>EXAMPLE.COM</div><div>Magnesium Capsules</div><div>Shop now</div></a>
  </article>
  <article><p>Library ID: 12345678902</p>
  <div><a href="/fixture-wellness-two/">Fixture Supplement Shop</a></div><div>Sponsored</div>
  <div><div>example.org</div><div>Magnesium Drink Mix</div><a href="https://example.org/mix">Learn more</a></div>
  </article>
  <article><div hidden>Library ID: 999888777</div><div>Unloaded ad</div></article>
</main><script>
  let count = 2;
  function addResults(target) {
    const fragment = document.createDocumentFragment();
    while (count < target) {
      const card = document.createElement('article');
      card.textContent = 'Library ID: ' + (20000000000 + count);
      card.style.minHeight = '75px';
      fragment.append(card);
      count += 1;
    }
    document.querySelector('main').append(fragment);
  }
  addResults(30);
  let firstBatchPending = false;
  window.addEventListener('scroll', () => {
    if (scrollY + innerHeight < document.documentElement.scrollHeight - 4) return;
    if (count > 30) return addResults(Math.min(count + 30, 290));
    if (firstBatchPending) return;
    firstBatchPending = true;
    setTimeout(() => addResults(60), 5400);
  });
</script></body></html>`;

export async function analyticsBrowserTests({ run, withBrowser, startExtension, serveFixture, until, delay, root }) {
  await run('Find Brand Ads stays in the popup and isolates platform tabs from temporary discovery', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const { startBrandTabTrace } = await import('./brand-tab-trace.mjs');
      await startBrandTabTrace(worker);
      const website = await browser.newPage();
      await serveFixture(website, `<!doctype html><title>Fixture Store</title>
        <meta property="og:site_name" content="Fixture Store"><footer><a href="https://www.instagram.com/fixturewellness/">Instagram</a></footer>`,
      'https://www.facebook.com/fixture-store', { navHost: 'https://www.facebook.com/' });
      const open = async () => {
        await website.bringToFront();
        const previous = new Set(browser.targets());
        const [target] = await Promise.all([
          browser.waitForTarget((candidate) => candidate.url() === 'chrome-extension://' + id + '/ui/popup.html' && !previous.has(candidate)),
          worker.evaluate(() => chrome.action.openPopup()),
        ]);
        const popup = await target.asPage();
        await popup.waitForSelector('#brandDisplay', { visible: true });
        await popup.waitForFunction(() => document.querySelector('#openOptions svg').getBBox().width > 0);
        return popup;
      };
      let popup = await open();
      const sprite = await popup.evaluate(async () => {
        const href = document.querySelector('#openOptions use').getAttribute('href');
        const [file, glyph] = href.split('#');
        const response = await fetch(new URL(file, location.href));
        const content = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
        return { type: response.headers.get('content-type'), glyph: Boolean(content.getElementById(glyph)),
          scriptReferences: [...document.scripts].map((script) => script.src).filter((src) => /\.svg(?:[?#]|$)/i.test(src)) };
      });
      assert.match(sprite.type, /^image\/svg\+xml\b/);
      assert.equal(sprite.glyph, true);
      assert.deepEqual(sprite.scriptReferences, []);
      assert.equal(await popup.$eval('#brandDisplay', (heading) => heading.textContent), 'Fixture Store');
      assert.equal(await popup.$eval('#website', (website) => website.textContent), 'facebook.com');
      assert.equal(await popup.$$eval('#platforms .brand-row', (rows) => rows.length), 6);
      const logos = await popup.$$eval('#platforms .brand-mark img', async (images) => Promise.all(images.map(async (image) => {
        await image.decode();
        const response = await fetch(image.src);
        const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
        return { name: new URL(image.src).pathname.split('/').at(-1), width: image.naturalWidth,
          type: response.headers.get('content-type'), svg: svg.documentElement.localName,
          scripts: svg.querySelectorAll('script, foreignObject').length };
      })));
      assert.deepEqual(logos.map(({ name }) => name).sort(), ['google.svg', 'linkedin.svg', 'meta.svg', 'snapchat.svg', 'tiktok.svg', 'x.svg']);
      assert.ok(logos.every(({width, type, svg, scripts}) => width > 0 && /^image\/svg\+xml\b/.test(type) && svg === 'svg' && scripts === 0));
      assert.equal(await popup.$eval('#platforms .brand-state', (state) => state.dataset.state), 'search');
      assert.match(await popup.$eval('[data-platform="google"] .brand-state', (state) => state.textContent), /Domain search/);
      assert.ok(!(await worker.evaluate(() => chrome.tabs.query({}))).some((tab) => tab.url.includes('/ui/find-brand')));
      await popup.click('#brandOtherTools');
      await popup.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
      await popup.click('#findBrandAds');
      await popup.waitForSelector('#brandDisplay', { visible: true });
      await popup.click('#editBrand');
      await popup.$eval('#brand', (input) => { input.value = 'Corrected Brand'; input.form.requestSubmit(); });
      await popup.waitForFunction(() => document.getElementById('brandDisplay').textContent === 'Corrected Brand');

      const output = resolve(root, 'analysis/find-brand-redesign');
      if (process.argv.includes('--brand-screenshots')) {
        mkdirSync(output, { recursive: true });
        const capture = await browser.newPage();
        await capture.setViewport({ width: 440, height: 550, deviceScaleFactor: 1 });
        await capture.goto(`chrome-extension://${id}/ui/popup.html?navigation=1`);
        const source = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], 'https://www.facebook.com/fixture-store');
        await capture.evaluate(async (source) => (await import('./find-brand.js')).attachFindBrand(source), source);
        await capture.waitForSelector('#brandDisplay', { visible: true });
        for (const theme of ['light', 'dark']) {
          await capture.evaluate((theme) => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
          await capture.waitForFunction((theme) => document.documentElement.dataset.theme === theme, {}, theme);
          await capture.waitForFunction(() => document.querySelector('#openOptions svg').getBBox().width > 0);
          await capture.screenshot({ path: resolve(output, 'after-' + theme + '.png') });
          for (const width of [380, 440]) {
            await capture.setViewport({ width, height: 550 });
            assert.ok(await capture.evaluate(() => document.querySelector('#platforms').scrollWidth <=
              document.querySelector('#platforms').clientWidth));
          }
        }
        await capture.close();
        popup = await open();
      }

      await worker.evaluate(() => {
        const create = chrome.tabs.create.bind(chrome.tabs);
        const get = chrome.tabs.get.bind(chrome.tabs);
        globalThis.brandRequests = [];
        globalThis.brandNativeGet = get;
        globalThis.brandMockUrls = new Map();
        chrome.tabs.create = async (options) => {
          globalThis.brandRequests.push(options);
          // No live requests during the automated suite. Use real tab IDs and lifecycles.
          const tab = await create({ url: 'about:blank', active: false });
          for (let tries = 0; tries < 25 && (await get(tab.id)).status !== 'complete'; tries += 1) {
            await new Promise((resolve) => setTimeout(resolve, 20));
          }
          globalThis.brandMockUrls.set(tab.id, options.url);
          globalThis.noteBrandTab(tab.id, options.url);
          return { ...tab, url: options.url };
        };
        chrome.tabs.get = async (id) => {
          const tab = await get(id);
          const url = globalThis.brandMockUrls.get(id);
          return tab.url === 'about:blank' && url ? { ...tab, url } : tab;
        };
      });
      await popup.waitForSelector('#brandUndetected:not([hidden])');
      await popup.$eval('#brandUndetected', (details) => { details.open = true; });
      await popup.$eval('[aria-label="Open TikTok"]', (button) => { button.click(); button.click(); });
      await popup.waitForFunction(() => document.querySelector('#progress')?.textContent === 'Opened in a background tab.');
      const individual = await worker.evaluate(() => brandRequests.slice());
      assert.equal(individual.length, 1);
      assert.equal(new URL(individual[0].url).hostname, 'library.tiktok.com');
      assert.equal(new URL(individual[0].url).searchParams.get('adv_name'), 'Corrected Brand');
      const individualActions = [
        ['Meta (Facebook & Instagram)', 'www.facebook.com'], ['LinkedIn', 'www.linkedin.com'], ['Google', 'adstransparency.google.com'],
        ['Snapchat', 'adsgallery.snap.com'], ['X (Twitter)', 'ads.x.com'],
      ];
      for (const [name] of individualActions) {
        await popup.$eval('#progress', (status) => { status.textContent = ''; });
        await popup.click(`[aria-label="Open ${name}"]`);
        await popup.waitForFunction(() => document.querySelector('#progress')?.textContent === 'Opened in a background tab.', { polling: 100 });
      }
      const individuallyOpened = await until(() => worker.evaluate(() => brandRequests.length >= 6 && brandRequests.slice(1, 6)), 'five remaining individual launches');
      assert.deepEqual(individuallyOpened.map(({ url }) => new URL(url).hostname).sort(), individualActions.map(([, host]) => host).sort());
      await delay(1050);
      await popup.click('#brandOpenAll');
      await popup.waitForFunction(() => document.querySelector('#progress')?.textContent === 'Opened 6 ad libraries in background tabs.');
      const opened = await worker.evaluate(() => brandRequests.slice(6));
      assert.deepEqual(opened.map(({ url, active }) => [new URL(url).hostname, active]), [
        ['www.facebook.com', false], ['library.tiktok.com', false], ['www.linkedin.com', false], ['adstransparency.google.com', false],
        ['adsgallery.snap.com', false], ['ads.x.com', false],
      ]);
      assert.equal(new URL(opened[4].url).searchParams.get('advertiser'), 'Corrected Brand');
      assert.equal(opened[5].url, 'https://ads.x.com/ads-repository');
      await delay(750);
      await popup.click('[aria-label="TikTok options"]');
      await popup.waitForSelector('#brand-menu-tiktok:popover-open');
      await popup.click('[aria-label="Open TikTok Library for a manual search"]');
      await until(() => worker.evaluate(() => brandRequests.some(({ url }) => url === 'https://library.tiktok.com/ads')), 'TikTok manual search');
      await popup.click('[aria-label="Snapchat options"]');
      await popup.waitForSelector('#brand-menu-snapchat:popover-open');
      await popup.click('[aria-label="Open Snapchat Library for a manual search"]');
      await until(() => worker.evaluate(() => brandRequests.some(({ url }) => url === 'https://adsgallery.snap.com/')), 'Snapchat manual search');
      await popup.evaluate(async () => {
        const port = chrome.runtime.connect({ name: 'find-brand:sample-tab' });
        globalThis.testBrandLease = port;
        await new Promise((resolve) => {
          port.onMessage.addListener(resolve);
          port.postMessage({ action: 'open', input: { query: 'fixture' } });
        });
      });
      const temporary = await worker.evaluate(() => [...brandMockUrls].find(([, url]) => url.includes('#find-brand-ads-'))[0]);
      const platform = await worker.evaluate(() => [...brandMockUrls].find(([, url]) => url.includes('library.tiktok.com'))[0]);
      const snapchat = await worker.evaluate(() => [...brandMockUrls].find(([, url]) => url.includes('adsgallery.snap.com'))[0]);
      const x = await worker.evaluate(() => [...brandMockUrls].find(([, url]) => url === 'https://ads.x.com/ads-repository')[0]);
      await delay(750);
      const previousIds = await worker.evaluate(() => [...brandMockUrls.keys()]);
      await popup.click('[aria-label="Open TikTok"]');
      const extraPlatform = await until(() => worker.evaluate((previousIds) =>
        [...brandMockUrls].find(([id, url]) => !previousIds.includes(id) && url.includes('library.tiktok.com'))?.[0], previousIds),
      'TikTok launch during an open discovery lease');
      await popup.close();
      await until(() => worker.evaluate((tab) => brandNativeGet(tab).then(() => false, () => true), temporary), 'released temporary tab');
      assert.ok(await worker.evaluate((id) => brandNativeGet(id), platform));
      assert.ok(await worker.evaluate((id) => brandNativeGet(id), snapchat));
      assert.ok(await worker.evaluate((id) => brandNativeGet(id), x));
      assert.ok(await worker.evaluate((id) => brandNativeGet(id), extraPlatform));
      popup = await open();
      assert.equal(await popup.$eval('#brandDisplay', (heading) => heading.textContent), 'Corrected Brand');
      const lease = await popup.evaluate(async () => {
        const port = chrome.runtime.connect({ name: 'find-brand:sample-tab' });
        globalThis.testBrandLease = port;
        return new Promise((resolve) => {
          port.onMessage.addListener(resolve);
          port.postMessage({ action: 'open', input: { query: 'another fixture' } });
        });
      });
      await worker.evaluate((id) => chrome.tabs.update(id, { url: chrome.runtime.getURL('ui/options.html?repurposed=1') }), lease.tabId);
      await until(() => worker.evaluate((id) => brandNativeGet(id).then((tab) => tab.url?.includes('repurposed=1')), lease.tabId), 'navigation out of discovery');
      await popup.evaluate(() => testBrandLease.disconnect());
      assert.ok(await worker.evaluate((id) => brandNativeGet(id), lease.tabId));
      const trace = await worker.evaluate(() => brandTabTrace);
      assert.ok(trace.some(({ event, tabId }) => event === 'remove-called' && tabId === temporary));
      assert.ok(!trace.some(({ event, tabId }) => event === 'remove-called' && [platform, extraPlatform, lease.tabId].includes(tabId)));
      if (process.argv.includes('--brand-screenshots')) {
        writeFileSync(resolve(output, 'tab-lifecycle.json'), JSON.stringify(trace, null, 2));
      }
      await popup.close().catch(() => {});
      for (const count of [1, 2]) {
        await worker.evaluate(async (count) => {
          await chrome.storage.local.set({ brandAdvertiserMappings: { 'facebook.com': { brandName: 'Corrected Brand',
            advertisers: Array.from({ length: count }, (_, index) => ({ id: String(7000000 + index), name: 'Fixture Page' })) } } });
        }, count);
        popup = await open();
        assert.equal(await popup.$eval('#platforms .brand-state', (state) => state.dataset.state), count === 1 ? 'confirmed' : 'conflict');
        await popup.close();
      }
    });
  });
  await run('Find Brand Ads opens Meta with the bare website domain', async () => {
    await withBrowser(async (browser) => {
      const { worker } = await startExtension(browser);
      const website = await browser.newPage();
      await serveFixture(website, '<!doctype html><title>Sample Store</title><meta property="og:site_name" content="Sample Store"><h1>Store</h1>',
        'https://www.samplestore.example/collections/wall?ref=1', { navHost: 'https://www.samplestore.example/' });
      await worker.evaluate(() => {
        globalThis.brandRequests = [];
        chrome.tabs.create = async (options) => { globalThis.brandRequests.push(options.url); return { id: 9000 }; };
      });
      await website.bringToFront();
      const [target] = await Promise.all([
        browser.waitForTarget((entry) => entry.url().includes('/ui/popup.html')),
        worker.evaluate(() => chrome.action.openPopup()),
      ]);
      const popup = await target.asPage();
      await popup.waitForSelector('[data-platform="meta"].brand-row');
      const row = await popup.$eval('[data-platform="meta"].brand-row', (node) => node.textContent);
      assert.match(row, /Domain search/);
      assert.match(row, /samplestore\.example/);
      assert.match(await popup.$eval('#brandDisplay', (node) => node.textContent), /^Sample ?store$/i);
      await popup.$eval('[data-platform="meta"] .brand-open', (button) => button.click());
      const [url] = await until(() => worker.evaluate(() => globalThis.brandRequests.length && globalThis.brandRequests), 'Meta launch');
      const params = new URL(url).searchParams;
      assert.equal(params.get('q'), 'samplestore.example');
      assert.equal(params.get('search_type'), 'keyword_unordered');
    });
  });

  await run('Find Brand Ads feature setting defaults on, persists independently, and gates background actions', async () => {
    await withBrowser(async (browser) => {
      const trace = (stage) => { if (process.argv.includes('--brand-discovery')) console.log(`     Feature Management: ${stage}`); };
      const { worker, id } = await startExtension(browser);
      const base = `chrome-extension://${id}/ui/`;
      const settings = await browser.newPage();
      trace('opening settings');
      await settings.goto(base + 'options.html#feature-management');
      await settings.waitForSelector('#findBrandAds', { visible: true });
      assert.deepEqual(await settings.$$eval('#featureSwitches strong', (rows) => rows.map((row) => row.textContent)), [
        'Creative Operations', 'Active Budget Calculator', 'Column Preset Manager', 'Ad Library Intelligence', 'Find Brand Ads', 'Enable pixel detection',
      ]);
      assert.equal(await settings.$eval('#findBrandAds', (input) => input.checked), true);
      assert.equal(await worker.evaluate(async () => (await chrome.storage.sync.get('findBrandAds')).findBrandAds), undefined);
      const original = { 'fixture.example': { brandName: 'Saved before upgrade' } };
      await settings.evaluate((data) => chrome.storage.local.set({ brandAdvertiserMappings: data }), original);
      trace('disabling feature');
      await settings.click('#findBrandAds');
      await settings.waitForFunction(async () => (await chrome.storage.sync.get('findBrandAds')).findBrandAds === false);
      await settings.reload();
      await settings.waitForSelector('#findBrandAds', { visible: true });
      assert.equal(await settings.$eval('#findBrandAds', (input) => input.checked), false);
      assert.equal(await settings.$eval('#findBrandPixels', (input) => input.disabled), true);
      assert.equal(await settings.$eval('#adLibraryIntelligence', (input) => input.checked), true);
      trace('checking hidden mappings');
      await settings.goto(base + 'options.html#brand-mappings');
      await settings.waitForSelector('#general:not([hidden])');
      assert.equal(await settings.$eval('#brandMappingForm', (form) => form.children.length), 0);

      const website = await browser.newPage();
      trace('opening toolbar on a synthetic website');
      await serveFixture(website, '<title>Fixture storefront</title>', 'https://www.facebook.com/fixture-store', { navHost: 'https://www.facebook.com/' });
      await website.bringToFront();
      const [target] = await Promise.all([
        browser.waitForTarget((candidate) => candidate.url() === base + 'popup.html'),
        worker.evaluate(() => chrome.action.openPopup()),
      ]);
      const popup = await target.asPage();
      await popup.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
      assert.equal(await popup.$eval('#findBrandNav', (nav) => nav.hidden), true);
      trace('checking blocked launches');
      const before = await worker.evaluate(async () => (await chrome.tabs.query({})).length);
      const result = await popup.evaluate(async () => {
        const launch = await chrome.runtime.sendMessage({ action: 'findBrandPlatforms', platform: 'all' });
        const port = chrome.runtime.connect({ name: 'find-brand:sample-tab' });
        const discovery = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Disabled discovery port did not return a response')), 4000);
          port.onMessage.addListener((result) => { clearTimeout(timer); resolve(result); });
          port.onDisconnect.addListener(() => { clearTimeout(timer); reject(new Error('Discovery port disconnected before replying')); });
          port.postMessage({ action: 'open', input: { query: 'fixture' } });
        });
        port.disconnect();
        return { launch, discovery, loaded: performance.getEntriesByType('resource').some(({name}) => name.endsWith('/find-brand.js')) };
      });
      assert.match(result.launch.error, /disabled/);
      assert.match(result.discovery.error, /Enable Find Brand Ads/);
      assert.equal(result.loaded, false);
      assert.equal(await worker.evaluate(async () => (await chrome.tabs.query({})).length), before);
      await popup.close();
      trace('re-enabling and checking retained mappings');
      await settings.bringToFront();
      await settings.goto(base + 'options.html#feature-management');
      await settings.waitForSelector('#findBrandAds', { visible: true });
      await settings.click('#findBrandAds');
      await until(() => worker.evaluate(async () => (await chrome.storage.sync.get('findBrandAds')).findBrandAds === true), 'enabled setting persisted');
      await settings.reload();
      await settings.waitForSelector('#findBrandAds', { visible: true });
      assert.equal(await settings.$eval('#findBrandAds', (input) => input.checked), true);
      assert.deepEqual(await settings.evaluate(async () => (await chrome.storage.local.get('brandAdvertiserMappings')).brandAdvertiserMappings), original);
      await settings.goto(base + 'options.html#brand-mappings');
      await settings.waitForSelector('#brandMappingForm select', { visible: true });
      await settings.waitForSelector('#brandMappingForm option[value="fixture.example"]');
      assert.deepEqual(await settings.$$eval('#brandMappingForm select option', (options) => options.map((option) => option.value)), ['', 'fixture.example']);
    });
  });

  await run('Find Brand Ads integration preserves Research panel remount, navigation and disposal', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      const url = 'https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&search_type=page&view_all_page_id=102621872842707';
      await serveFixture(source, FIXTURE, url, { navHost: 'https://www.facebook.com/' });
      const tab = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((candidate) => candidate.url === url), url);
      const popup = await browser.newPage();
      const errors = [];
      popup.on('pageerror', (error) => errors.push(error.message));
      await popup.goto(`chrome-extension://${id}/ui/popup.html?navigation=1`);
      await popup.evaluate(async (tab) => {
        const { showResearchPanel } = await import('./library-panel.js');
        const { libraryContext } = await import('../src/core/context.js');
        const original = chrome.storage.session.get;
        const pending = [];
        chrome.storage.session.get = () => new Promise((resolve) => pending.push(resolve));
        const settings = { adLibraryIntelligence: true, adsLibraryBrandTab: true };
        showResearchPanel(tab, libraryContext(tab.url), settings);
        showResearchPanel(tab, libraryContext(tab.url), settings);
        chrome.storage.session.get = original;
        globalThis.releaseResearchReads = () => pending.forEach((resolve) => resolve({ [`researchProgress:${tab.id}`]: {
          status: 'collecting', source: tab.url, count: 20, limit: 100,
        } }));
      }, tab);
      assert.equal((await popup.$$('[id=libraryResearch]')).length, 1);
      await popup.click('[aria-controls="libraryDownloads"]');
      await popup.waitForSelector('#libraryDownloads', { visible: true });
      await popup.click('[aria-controls="libraryResearch"]');
      await popup.waitForSelector('#libraryResearch', { visible: true });
      await source.goto('https://www.facebook.com/fixture-away');
      await popup.waitForFunction(() => document.querySelector('#libraryResearch .research-source')?.textContent.includes('Return to Meta'));
      await source.close();
      await popup.evaluate(async () => {
        window.dispatchEvent(new Event('pagehide'));
        window.dispatchEvent(new Event('pagehide'));
        releaseResearchReads();
        await Promise.resolve();
      });
      assert.ok(await popup.$eval('#libraryResearch [role=status]:not(.notice)', (status) => status.hidden));
      assert.deepEqual(errors, []);
    });
  });

  await run(nativeGridCheck, async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      for (const delayed of [true, false]) {
        const url = SOURCE.replace('outdoor+lighting', delayed ? 'native-final-batch' : 'native-stall');
        const source = await browser.newPage();
        await serveFixture(source, `<!doctype html><title>Native card structure</title>
          <style>#grid{display:grid;grid-template-columns:repeat(3,1fr)}.tile{height:330px}.tile:nth-child(4n){height:470px}</style>
          <h1>~20 results</h1><div id="grid"></div>
          <div id="loading" role="progressbar" hidden>Loading results</div><div id="end" role="status"></div>
          <script>
          const grid = document.getElementById('grid');
          const loading = document.getElementById('loading');
          const end = document.getElementById('end');
          let requested = false;
          function add(first, count) {
            const fragment = document.createDocumentFragment();
            for (let i = first; i < first + count; i++) {
              const wrapper = document.createElement('div');
              wrapper.className = 'tile';
              wrapper.innerHTML = '<div><div><div><span>Library ID: ' + (6300000000 + i) + '</span>'
                + '<div>Started running on Dec 2, 2026 · Total active time 8 hrs</div>'
                + '<div><span>Platforms</span><div><div role="presentation">&#8203;<svg width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="4"/></svg></div></div></div>'
                + '</div><div><a href="/profile.php?id=7654321">Fixture advertiser</a><strong>Sponsored</strong><div>Creative ' + i + '</div></div></div></div>';
              fragment.append(wrapper);
            }
            grid.append(fragment);
          }
          add(0, 15);
          addEventListener('scroll', () => {
            if (requested || scrollY + innerHeight < document.documentElement.scrollHeight - 4) return;
            requested = true;
            loading.hidden = false;
            if (${delayed}) {
              setTimeout(() => {
                add(15, 3);
                end.textContent = 'No more results to show';
                setTimeout(() => { loading.hidden = true; }, 1000);
              }, 7000);
            } else {
              setTimeout(() => { loading.hidden = true; }, 750);
            }
          });
          </script>`, url, { navHost: 'https://www.facebook.com/' });
        const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, url);
        const dashboard = await browser.newPage();
        const params = new URLSearchParams({ view: 'import', source: url, tab: String(tabId), limit: '1000' });
        await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?${params}`);
        await dashboard.waitForFunction(() => document.getElementById('sourceTab')?.value);
        await dashboard.click('#collectionDiagnostics');
        await dashboard.click('#report button.primary');
        await source.bringToFront();
        const progress = await until(async () => {
          const value = await worker.evaluate(async (sourceId) => {
            const key = 'researchProgress:' + sourceId;
            return (await chrome.storage.session.get(key))[key];
          }, tabId);
          return value && value.status !== 'collecting' && value;
        }, 'native grid terminal state', 55000);
        const records = await dashboard.evaluate(async (id) => {
          const { readSession } = await import('../src/analytics/database.js');
          const { rows } = await readSession(id);
          return rows.map(({ ad }) => [ad.id, ad.start, ad.platforms]);
        }, progress.id);
        assert.deepEqual(records, Array.from({ length: delayed ? 18 : 15 }, (_, i) => [String(6300000000 + i), '2026-12-02', []]));
        assert.equal(progress.status, delayed ? 'exhausted' : 'partial');
        assert.match(progress.reason, delayed ? /explicit end/ : /Source stalled/);
        assert.ok(progress.telemetry.adaptiveReasons['no-semantic-card'] > 0);
        assert.equal(progress.telemetry.verifiedSteps, 0);
        if (delayed) assert.ok(progress.elapsedMs >= 7000);
        console.log(`     native-grid ${delayed ? 'delayed batch' : 'stall'}: ${records.length} IDs in ${Math.round(progress.elapsedMs)} ms`);
        await dashboard.close();
        await source.close();
      }
    });
  });

  await run('Deep Research rechecks a rejected grid after native card replacement', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      await serveFixture(source, `<!doctype html><title>Recycled results</title><main>
        <div id="grid"><div data-headline>Outer headline</div>
          <div><span>Library ID: 6400000000</span><span>Library ID: 6400000000</span>
            <div>2 ads use this creative and text.</div><div data-headline>Grouped creative</div><div>Sponsored</div></div>
          <div><span>Library ID: 6400000001</span><div data-headline>Other creative</div><div>Sponsored</div></div>
        </div></main>`, SOURCE, { navHost: 'https://www.facebook.com/' });
      const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, SOURCE);
      const dashboard = await browser.newPage();
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?view=overview`);
      await source.bringToFront();
      const reader = await dashboard.evaluateHandle(async (tabId, url) => {
        const { connectLibrary } = await import('../src/analytics/live-collection.js');
        const connection = connectLibrary(tabId, url, 100, () => {});
        if ((await connection.ready).state !== 'ready') throw new Error('Reader unavailable');
        return connection;
      }, tabId, SOURCE);
      try {
        const first = await reader.evaluate((connection) => connection.next(1000, false));
        assert.deepEqual(first.records.map(({ id, headline, repetition }) => [id, headline, repetition]), [
          ['6400000000', 'Grouped creative', 2], ['6400000001', 'Other creative', null],
        ]);
        await source.$eval('#grid', (grid) => {
          const newCard = document.createElement('div');
          newCard.textContent = 'Library ID: 6400000002';
          newCard.append(document.createElement('div'));
          newCard.lastElementChild.textContent = 'Sponsored';
          const outerHeadline = grid.firstElementChild;
          grid.replaceChildren(outerHeadline, newCard);
        });
        const second = await reader.evaluate((connection) => connection.next(1000, false));
        assert.deepEqual(second.records.map(({ id, headline }) => [id, headline]), [['6400000002', 'Outer headline']]);
      } finally {
        await reader.evaluate((connection) => connection.close());
        await reader.dispose();
      }
    });
  });

  await run('Deep Research recovers unambiguous carousel metadata across Facebook click IDs', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      const destination = 'https://example.com/products/bzolve-chewables';
      const headline = 'Give Your Body The B12 It Needs';
      const variant = `${destination}?size=two%20packs&variant=1`;
      const carousel = (libraryId, urls, grouped = false, lastHeadline = headline, lastCta = 'Order Now') =>
        `<article><span>Library ID: ${libraryId}</span>
          ${grouped ? '<div>7 ads use this creative and text.</div>' : '<div>This ad has multiple versions</div>'}
          <div>Sponsored</div><div aria-roledescription="carousel">${urls.map((url, index) =>
            `<a href="${url.replaceAll('&', '&amp;')}"><div>EXAMPLE.COM</div>
              <div>${index === urls.length - 1 ? lastHeadline : headline}</div>
              <div>${index === urls.length - 1 ? lastCta : 'Order Now'}</div></a>`).join('')}</div></article>`;
      await serveFixture(source, `<!doctype html><title>Carousel link evidence</title><main>
        ${carousel('1058158197278812', Array.from({ length: 7 }, (_, index) => `${destination}?fbclid=fixture${index}`))}
        ${carousel('6400000010', [variant, variant])}
        ${carousel('6400000011', [`${destination}?variant=1&fbclid=a`, `${destination}?variant=2&fbclid=b`])}
        ${carousel('6400000012', [`${destination}?fbclid=a`, 'https://example.com/products/other?fbclid=b'])}
        ${carousel('6400000013', [`${variant}&fbclid=a`, `${variant}&FBCLID=b`], true)}
        ${carousel('6400000014', [`${destination}?fbclid=a`, `${destination}?fbclid=b`], true, 'Alternate headline', 'Shop Now')}
        ${carousel('6400000015', [`${destination}?fbclid=exact`, `${destination}?fbclid=exact`])}
        ${carousel('6400000016', [`${destination}?utm_content=one&fbclid=a`, `${destination}?utm_content=two&fbclid=b`])}
      </main>`, SOURCE, { navHost: 'https://www.facebook.com/' });
      const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, SOURCE);
      const dashboard = await browser.newPage();
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?view=overview`);
      await source.bringToFront();
      const records = await dashboard.evaluate(async (tabId, url) => {
        const { connectLibrary } = await import('../src/analytics/live-collection.js');
        const connection = connectLibrary(tabId, url, 100);
        try {
          if ((await connection.ready).state !== 'ready') throw new Error('Reader unavailable');
          return (await connection.next(1000, false)).records;
        } finally {
          connection.close();
        }
      }, tabId, SOURCE);
      assert.deepEqual(records.map(({ id, cta, headline, destination, mediaType, repetition }) =>
        [id, cta, headline, destination, mediaType, repetition]), [
        ['1058158197278812', 'Order Now', headline, destination, 'Carousel', null],
        ['6400000010', 'Order Now', headline, variant, 'Carousel', null],
        ['6400000011', undefined, undefined, undefined, 'Carousel', null],
        ['6400000012', undefined, undefined, undefined, 'Carousel', null],
        ['6400000013', 'Order Now', headline, variant, 'Carousel', 7],
        ['6400000014', null, null, destination, 'Carousel', 7],
        ['6400000015', 'Order Now', headline, `${destination}?fbclid=exact`, 'Carousel', null],
        ['6400000016', undefined, undefined, undefined, 'Carousel', null],
      ]);
    });
  });

  await run('research sidebar is isolated and persists an authorized file import', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      await worker.evaluate(() => chrome.storage.session.set({ adsLibraryBuild: chrome.runtime.getManifest().version }));
      const tab = await browser.newPage();
      await serveFixture(tab, RENDERED_ADS, SOURCE, { navHost: 'https://www.facebook.com/',
        assets: { [FIRST_PREVIEW]: image, [SECOND_PREVIEW]: image } });
      const other = await browser.newPage();
      await serveFixture(other, FIXTURE, SOURCE.replace('outdoor+lighting', 'different'), { navHost: 'https://www.facebook.com/' });
      assert.equal(await tab.evaluate(() => document.querySelector('#amh-open-sidebar-host')), null);
      const sourceTabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, SOURCE);
      await until(() => worker.evaluate((id) => chrome.tabs.sendMessage(id, { action: 'toggleSidebar' }), sourceTabId), 'research sidebar');
      const frame = await until(() => tab.frames().find((frame) => frame.url().includes('mode=sidebar')), 'research iframe');
      await frame.waitForSelector('#researchLimit');
      await frame.select('#researchLimit', '500');
      assert.match(await frame.$eval('#libraryResearch h1', (node) => node.textContent), /outdoor lighting/);
      assert.equal(await frame.$('#actions'), null);
      assert.equal(await other.$('#amh-open-sidebar-host'), null);
      assert.equal(await worker.evaluate(async (id) => {
        try { return (await chrome.tabs.sendMessage(id, { action: 'attachProbe' })) ?? null; } catch { return null; }
      }, sourceTabId), null);

      await tab.bringToFront();
      await frame.evaluate(() => {
        const control = [...document.querySelectorAll('button')].find((node) => node.textContent === 'Analyze Ads');
        if (!control || control.disabled) throw new Error('Analyze Ads is unavailable in the research sidebar.');
        [...document.querySelectorAll('#libraryResearch label')].find((label) =>
          label.textContent.includes('Record collection diagnostics')).querySelector('input').click();
        control.click();
      });
      const dashboard = await until(async () => {
        const target = browser.targets().find((target) => target.type() === 'page' && target.url().includes('/ui/analytics.html?'));
        return target?.page();
      }, 'dashboard launched by the research sidebar');
      await dashboard.setRequestInterception(true);
      dashboard.on('request', (request) => {
        const url = request.url();
        if ([FIRST_PREVIEW, SECOND_PREVIEW].includes(url)) request.respond({ status: 200, ...image }).catch(() => {});
        else if (url.startsWith('chrome-extension://')) request.continue().catch(() => {});
        else request.abort().catch(() => {});
      });
      assert.equal(await worker.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0].url), SOURCE,
        'Analyze Ads must keep the source selected');
      await tab.waitForFunction(() => document.querySelector('#amh-research-progress')?.shadowRoot.querySelector('p')?.textContent.includes(' ads saved'));
      const finalResult = await until(() => tab.evaluate(() => {
        const shadow = document.querySelector('#amh-research-progress')?.shadowRoot;
        const action = shadow?.querySelector('button');
        return action?.textContent === 'View results' && !action.hidden ? shadow.querySelector('p').textContent : null;
      }), 'native scroll fixture finishes with source visible', 60000);
      assert.match(finalResult, /290 of 500 ads saved/);
      assert.equal(await tab.evaluate(() => document.hidden), false);
      const expectedRun = await worker.evaluate(async (id) => (await chrome.storage.session.get('researchProgress:' + id))['researchProgress:' + id], sourceTabId);
      await tab.evaluate(() => document.querySelector('#amh-research-progress').shadowRoot.querySelector('button').click());
      await dashboard.waitForFunction(id => new URL(location.href).searchParams.get('session') === id &&
        document.querySelector('#navigation [aria-current=page]')?.textContent === 'Overview', {}, expectedRun.id);
      assert.match(await dashboard.title(), /Meta AdOps Toolkit/);
      assert.equal(await dashboard.$eval('#navigation [aria-current=page]', (node) => node.textContent), 'Overview');
      assert.ok(await dashboard.$eval('.sample-details', (details) => [...details.querySelectorAll('button')]
        .some((button) => button.textContent === 'Export collection diagnostics')));
      const sample = await sampleCounts(dashboard);
      const rendered = await tab.evaluate(() => ({ y: scrollY, height: document.documentElement.scrollHeight,
        viewport: innerHeight, cards: document.querySelectorAll('article').length }));
      assert.equal(sample['Collected ads'], '290', JSON.stringify(rendered));
      assert.equal(sample['Matching ads'], '290');
      assert.equal(sample['Meta-reported matches'], 'About 290');
      const metadata = await dashboard.evaluate(async () => {
        const { listSessions, readSession } = await import('../src/analytics/database.js');
        const [session] = await listSessions();
        const { rows } = await readSession(session.id);
        const { start, platforms, repetition } = rows.find(({ ad }) => ad.id === '12345678901').ad;
        return { start, platforms, repetition };
      });
      assert.deepEqual(metadata, { start: '2026-11-01', platforms: ['facebook', 'instagram'], repetition: 1024 });
      await dashboard.evaluate(() => {
        const select = document.getElementById('ageWindow');
        select.value = 'unknown';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      assert.equal((await sampleCounts(dashboard))['Matching ads'], '289');
      await dashboard.evaluate(() => document.querySelector('#resetAge').click());
      assert.match(await dashboard.$eval('.sample-head', (node) => node.textContent), /Partial collection/);
      assert.match(await dashboard.$eval('.sample-details', (node) => node.textContent), /Source stalled/);
      const carousel = await dashboard.$$eval('.v54-format-legend button', (rows) =>
        rows.find((row) => row.querySelector('span')?.textContent === 'Carousel')?.querySelector('b')?.textContent);
      assert.equal(carousel, '1');
      await dashboard.click('a[href*="view=advertisers"]');
      assert.match(await dashboard.$eval('#report', (node) => node.textContent), /Fixture Wellness/);
      assert.match(await dashboard.$eval('#report', (node) => node.textContent), /Fixture Supplement Shop\s*Name only/);
      await dashboard.click('a[href*="view=headlines"]');
      assert.match(await dashboard.$eval('#report', (node) => node.textContent), /Magnesium Capsules/);
      assert.match(await dashboard.$eval('#report', (node) => node.textContent), /Magnesium Drink Mix/);
      await dashboard.click('a[href*="view=landing"]');
      const destination = 'tr[data-destination-group="https://example.com/magnesium?size=60"]';
      await dashboard.waitForSelector(destination);
      await dashboard.click(destination + ' button[aria-expanded="false"]');
      await dashboard.waitForFunction(() => [...document.querySelectorAll('#report a')].some((link) =>
        link.href === 'https://example.com/magnesium?size=60' && link.rel === 'noopener noreferrer'));
      await dashboard.click(destination + ' button:first-child');
      await dashboard.waitForSelector('.creative');
      assert.match(await dashboard.$eval('.associated-selection', (node) => node.textContent), /magnesium\?size=60/);
      await dashboard.click('a[href*="view=gallery"]');
      assert.equal((await dashboard.$$('.preview-carousel img')).length, 2);
      await dashboard.click('#report button');
      await dashboard.waitForSelector('.ad-thumbnail img');
      await dashboard.click('#report button');
      await dashboard.waitForSelector('.preview-carousel img');
      await dashboard.click('a[href*="view=top-ads"]');
      assert.match(await dashboard.$eval('#report', (node) => node.textContent), /commercial performance are unverified/);
      await dashboard.setViewport({ width: 430, height: 850 });
      await assertFitsViewport(dashboard);
      await dashboard.click('a[href*="view=overview"]');
      assert.equal(await dashboard.$eval('#navigation [aria-current=page]', (node) => node.textContent), 'Overview');
      await dashboard.setViewport({ width: 1280, height: 900 });
      await dashboard.click('#newResearch');
      await dashboard.waitForSelector('#researchFile');
      await dashboard.waitForFunction((source) => document.querySelector('#sourceTab').value === String(source), {}, sourceTabId);
      await dashboard.select('#limit', '100');
      assert.equal(await dashboard.$eval('#report button.primary', (node) => node.textContent), 'Analyze Ads');
      assert.match(await dashboard.$eval('#report [role=status]', (node) => node.textContent), /ads loaded/);
      await dashboard.click('#report details:has(#researchFile) > summary');
      const [chooser] = await Promise.all([
        dashboard.waitForFileChooser({ timeout: 5000 }),
        dashboard.click('#chooseResearchFile'),
      ]);
      await chooser.cancel();
      await dashboard.evaluate((sourceUrl) => {
        const data = new DataTransfer();
        data.items.add(new File([JSON.stringify({ sourceUrl, reportedCount: 54282, data: [
          { id: '100000000000000001', page_id: '123456', page_name: '<img src=x onerror=alert(1)>',
            active: true, start: '2026-01-01', primaryText: 'Fixture ad', mediaType: 'Image' },
          { id: '100000000000000001', page_id: '123456' },
        ] })], 'authorized-ads.json', { type: 'application/json' }));
        const input = document.getElementById('researchFile');
        input.files = data.files;
        input.dispatchEvent(new Event('change'));
      }, SOURCE);
      assert.equal(await dashboard.$eval('#report button.primary', (node) => node.textContent), 'Analyze Ads');
      await dashboard.click('#report button.primary');
      await dashboard.waitForFunction(() => document.querySelector('#report [role=status]')?.textContent.includes('exhausted'));
      assert.match(await dashboard.$eval('#report [role=status]', (node) => node.textContent), /1 of 100 ads/);
      await dashboard.waitForFunction(() => [...document.querySelectorAll('button')].some((node) => node.textContent === 'Open saved report'));
      await dashboard.evaluate(() => [...document.querySelectorAll('button')].find((node) => node.textContent === 'Open saved report').click());
      await dashboard.waitForSelector('.metrics');
      assert.equal((await sampleCounts(dashboard))['Meta-reported matches'], '54,282');
      await dashboard.click('a[href*="view=gallery"]');
      await dashboard.waitForSelector('.creative');
      assert.equal(await dashboard.$('.creative img'), null);
      assert.equal(await dashboard.$eval('.creative h3', (node) => node.textContent), '<img src=x onerror=alert(1)>');
      const unsafe = await dashboard.evaluate(async () => {
        try { return (await chrome.runtime.sendMessage({ action: 'setFeature', key: 'creativeOperations', enabled: false })) ?? null; }
        catch { return null; }
      });
      assert.equal(unsafe, null);
      await worker.evaluate(() => chrome.storage.sync.set({ adLibraryIntelligence: false }));
      await dashboard.waitForFunction(() => document.querySelector('#report h2')?.textContent.includes('disabled'));
      await worker.evaluate(() => chrome.storage.sync.set({ adLibraryIntelligence: true }));
      await dashboard.waitForSelector('.creative');
      assert.match(dashboard.url(), new RegExp('chrome-extension://' + id));
      await dashboard.click('#newResearch');
      await dashboard.waitForFunction((source) => document.querySelector('#sourceTab').value === String(source), {}, sourceTabId);
      await dashboard.select('#limit', '100');
      await dashboard.evaluate(() => {
        const data = new DataTransfer();
        data.setData('text/plain', 'Active\nLibrary ID: 999999\nStarted running on November 1, 2026\nFixture Store\nSponsored\nAn offer from copied text.');
        document.getElementById('pastedAds').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, cancelable: true }));
      });
      await dashboard.waitForFunction(() => document.querySelector('#report [role=status]')?.textContent.includes('exhausted'));
      assert.match(await dashboard.$eval('#report [role=status]', (node) => node.textContent), /1 of 100 ads/);
      assert.match(await dashboard.$eval('#report', (node) => node.textContent), /An offer from copied text/);
      await dashboard.waitForFunction(() => !document.querySelector('#report button.primary').disabled);
      await dashboard.click('#newResearch');
      await dashboard.waitForSelector('#researchFile');
      await dashboard.waitForFunction((source) => document.querySelector('#sourceTab').value === String(source), {}, sourceTabId);
      await dashboard.select('#limit', '100');
      await dashboard.evaluate(() => {
        const data = new DataTransfer();
        const localFile = new File(['[]'], 'held.json', { type: 'application/json' });
        localFile.text = () => new Promise((resolve) => { window.releaseResearchFile = resolve; });
        data.items.add(localFile);
        const input = document.getElementById('researchFile');
        input.files = data.files;
        Object.defineProperty(input, 'files', { value: [localFile] });
        input.dispatchEvent(new Event('change'));
        document.querySelector('#report button.primary').click();
      });
      await dashboard.waitForFunction(() => typeof window.releaseResearchFile === 'function');
      assert.equal(await dashboard.$eval('#report button.primary', (node) => node.disabled), true);
      assert.equal(await dashboard.$eval('.research-status .adops-dots', (node) => node.hidden), false);
      await tab.evaluate(() => history.pushState({}, '', '?q=different-search&country=US'));
      await dashboard.evaluate(() => window.releaseResearchFile(JSON.stringify([{ id: '123456' }])));
      await dashboard.waitForFunction(() => document.querySelector('#report [role=status]')?.textContent.includes('interrupted'));
      assert.match(await dashboard.$eval('#report [role=status]', (node) => node.textContent), /0 of 100 ads/);
      const partial = await dashboard.evaluate(async (url) => {
        const { libraryContext } = await import('../src/core/context.js');
        const { collectFile } = await import('../src/analytics/collector.js');
        const { listSessions } = await import('../src/analytics/database.js');
        const result = await collectFile({
          context: libraryContext(url), limit: 1000, getStatus: async () => null, onProgress: async () => {},
          input: { provenance: 'rendered-card', reportedCount: 880, reportedCountApproximate: true,
            records: Array.from({ length: 58 }, (_, index) => ({ id: String(880000 + index) })),
            loadMore: async () => ({ status: 'partial', reason: 'No new cards loaded after several attempts.' }) },
        });
        const saved = (await listSessions()).find(({ id }) => id === result.id);
        return [saved.status, saved.count, saved.reportedCount];
      }, SOURCE);
      assert.deepEqual(partial, ['partial', 58, 880]);
      assert.equal(await dashboard.$eval('.research-status .adops-dots', (node) => node.hidden), true);
    });
  });

  await run('Deep Research paginates from 58 cards despite persistent loading indicators', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      for (const [mode, limit] of [['spinner', 100], ['busy', 1000], ['live-delay', 1000]]) {
        const url = SOURCE.replace('outdoor+lighting', mode);
        const source = await browser.newPage();
        const loadSignal = mode === 'spinner' ? '<div role="progressbar">Loading results</div>' :
          '<div aria-busy="true">Loading results</div>';
        const fixture = `<!doctype html><title>58-card pagination regression</title><main>
          <h1>~880 results</h1><div id="cards"></div><div id="end" role="status"></div>${loadSignal}
          </main><script>
          let count = 0;
          let batch = 0;
          let waiting = false;
          const realistic = ${mode === 'live-delay'};
          const waits = [4000, 4200, 4000, 12000, 4500, 4200, 4000, 4200];
          function add() {
            const fragment = document.createDocumentFragment();
            const size = realistic ? (batch % 2 === 0 ? 30 : 28) : 58;
            batch += 1;
            for (let index = 0; index < size && count < 880; index++, count++) {
              const card = document.createElement('article');
              card.innerHTML = '<span>Library ID: <b>' + (60000000 + count) + '</b></span>'
                + '<a href="/profile.php?id=500000">Fixture shop</a><p>Sponsored</p><p>Copy ' + count + '</p>';
              fragment.append(card);
            }
            document.querySelector('#cards').append(fragment);
            if (count === 880) document.querySelector('#end').textContent = 'No more results to show';
          }
          add();
          addEventListener('scroll', () => {
            if (waiting || count === 880 || scrollY + innerHeight < document.documentElement.scrollHeight - 4) return;
            waiting = true;
            const wait = realistic ? waits[(batch - 1) % waits.length] : count === 58 && ${mode === 'busy'} ? 5400 : 65;
            setTimeout(() => { add(); waiting = false; }, wait);
          });
          </script>`;
        await serveFixture(source, fixture, url, { navHost: 'https://www.facebook.com/' });
        const sourceId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, url);
        const dashboard = await browser.newPage();
        const params = new URLSearchParams({ view: 'import', tab: String(sourceId), source: url, limit: String(limit) });
        await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?${params}`);
        await dashboard.waitForFunction(() => document.getElementById('sourceTab')?.value);
        await dashboard.evaluate((realistic) => {
          if (realistic) {
            const original = chrome.tabs.connect;
            const started = performance.now();
            let injected = false;
            chrome.tabs.connect = (...args) => {
              const port = original(...args);
              const addListener = port.onMessage.addListener.bind(port.onMessage);
              port.onMessage.addListener = (listener) => addListener((message) => {
                if (!injected && performance.now() - started > 60000 && message.records?.length) {
                  injected = true;
                  port.disconnect(); // Drop a completed batch reply at the actual Chrome port boundary.
                  return;
                }
                listener(message);
              });
              return port;
            };
          }
          document.getElementById('collectionDiagnostics').click();
          document.querySelector('#report button.primary').click();
        }, mode === 'live-delay');
        await source.bringToFront(); // The matched native-loading benchmark is a foreground run.
        if (mode === 'live-delay') {
          // A single DevTools protocol command can time out before this real-time fixture ends.
          const started = Date.now();
          let checkpoint = 60000;
          await until(async () => {
            await delay(950);
            const progress = await worker.evaluate(async (sourceId) => {
              const key = 'researchProgress:' + sourceId;
              return (await chrome.storage.session.get(key))[key];
            }, sourceId);
            const elapsed = Date.now() - started;
            if (elapsed >= checkpoint) {
              console.log(`     slow pagination checkpoint: ${progress?.count ?? 0} ads after ${Math.round(elapsed / 1000)}s`);
              checkpoint += 60000;
            }
            return progress && progress.status !== 'collecting';
          }, 'the slow native pagination fixture to finish', 320000);
        }
        await until(() => dashboard.evaluate(() => [...document.querySelectorAll('#report button')]
          .some((node) => node.textContent === 'Open saved report')), 'native loading fixture finishes with source visible', 55000);
        assert.equal(await source.evaluate(() => document.hidden), false);
        assert.equal(new URL(dashboard.url()).searchParams.get('view'), 'import');
        await dashboard.evaluate(() => [...document.querySelectorAll('#report button')]
          .find((node) => node.textContent === 'Open saved report').click());
        await dashboard.waitForFunction(() => document.querySelector('#navigation [aria-current=page]')?.textContent === 'Overview');
        const actual = await dashboard.evaluate(async () => {
          const { listSessions, readSession } = await import('../src/analytics/database.js');
          const [session] = await listSessions();
          const { rows } = await readSession(session.id);
          return { state: session.status, entries: rows.map(({ ad }) => [ad.id, ad.advertiser, ad.primaryText]) };
        });
        const expected = Math.min(limit, 880);
        assert.deepEqual(actual.entries, Array.from({ length: expected }, (_, i) => [String(60000000 + i), 'Fixture shop', 'Copy ' + i]));
        assert.equal(actual.state, limit === 100 ? 'completed' : 'exhausted');
        assert.ok(await source.evaluate(() => scrollY > 0 && document.querySelectorAll('article').length >= 116));

        const download = await dashboard.evaluate(async () => {
          const original = URL.createObjectURL;
          let exported;
          URL.createObjectURL = (blob) => {
            exported = blob.text().then(JSON.parse);
            return original.call(URL, blob);
          };
          try {
            document.querySelector('.sample-details').open = true;
            [...document.querySelectorAll('.sample-details button')]
              .find((button) => button.textContent === 'Export collection diagnostics').click();
            for (let i = 0; i < 20 && !exported; i++) await new Promise((resolve) => setTimeout(resolve, 30));
            return await exported;
          } finally { URL.createObjectURL = original; }
        });
        assert.match(download.build.sha256, /^[a-f0-9]{64}$/);
        assert.equal(download.saved.length, expected);
        assert.ok(download.outcome.attemptedMoves > 0 && download.outcome.moved > 0);
        assert.ok(download.events.some(({ kind, loading }) => kind === 'scroll' && loading));
        const advancement = download.outcome.adaptiveAdvancement;
        assert.ok(advancement.reasons.loading > 0);
        assert.equal(advancement.attempts, Object.values(advancement.reasons).reduce((sum, count) => sum + count, 0));
        assert.equal(advancement.eligiblePercent, 0);
        assert.equal(advancement.moved, 0);
        const readerProfiles = download.events.filter(({ kind }) => kind === 'reader-performance');
        assert.ok(readerProfiles.length > 1);
        const profile = readerProfiles.at(-1);
        const discovered = download.events.filter(({ kind }) => kind === 'discovered').flatMap(({ ids }) => ids);
        assert.equal(profile.cardReads, new Set(discovered).size);
        assert.ok(profile.cardReads >= expected && profile.cardLookups >= profile.cardReads);
        assert.ok(profile.scanMs >= profile.cardReadMs && profile.cardReadMs >= profile.metadataMs);
        assert.ok(download.events.some(({ kind, state }) => kind === 'visibility' && state === 'visible'));
        const dashboardProfile = download.events.find(({ kind }) => kind === 'dashboard-performance');
        assert.ok(dashboardProfile?.publishMs >= 0 && dashboardProfile.writeMs > 0 && dashboardProfile.analyticsMs >= 0);
        assert.ok(!JSON.stringify(download).includes('facebook.com'));
        if (mode === 'live-delay') {
          assert.ok(download.outcome.elapsedMs > 120000, JSON.stringify(download.outcome));
          assert.ok(download.communication.some(({ event }) => event === 'heartbeat'));
          assert.ok(download.communication.some(({ event, state }) => event === 'reconnect-result' && state === 'ready'));
          assert.ok(download.communication.some(({ event }) => event === 'batch-replayed'));
          assert.equal(new Set(download.saved).size, 880);
          console.log(`     slow native pagination with a dropped reply: 880 ads in ${download.outcome.elapsedMs} ms`);
        }
        await dashboard.close();
        await source.close();
      }
    });
  });

  await run('Deep Research recovers from a trapped scroller and cancels recovery', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      await serveFixture(source, `<!doctype html><title>Nested scroll trap</title><main>
        <h1>~880 results</h1>
        <div id="trap" style="height:100px;overflow-y:auto;scroll-snap-type:y mandatory">
          <article style="scroll-snap-align:start;scroll-snap-stop:always">Library ID: 9000000000</article><div style="height:2000px"></div>
        </div>
        <div id="spacer" style="height:1600px"></div>
        <div id="footer" role="status"></div></main><script>
          addEventListener('scroll', () => {
            if (scrollY + innerHeight < document.documentElement.scrollHeight - 4 ||
              document.querySelectorAll('article').length > 1) return;
            const card = document.createElement('article');
            card.textContent = 'Library ID: 9000000001';
            document.querySelector('#footer').before(card);
          });
        </script>`, SOURCE, { navHost: 'https://www.facebook.com/' });
      const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, SOURCE);
      const dashboard = await browser.newPage();
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?view=overview`);
      await source.bringToFront();
      const recovery = await dashboard.evaluate(async (tabId, url) => {
        const { connectLibrary } = await import('../src/analytics/live-collection.js');
        const events = [];
        const reader = connectLibrary(tabId, url, 100, (event) => {
          events.push(event);
          if (event.reason === 'Move above the native loading trigger' && event.moved) reader.close();
        });
        try {
          assertState(await reader.ready, 'ready');
          const first = await reader.next(1000, false);
          const second = await reader.next(3000, false);
          await reader.next(400, false);
          const result = await reader.next(2000, true);
          return { ids: [...first.records, ...second.records].map(({ id }) => id), result: result.state, events };
        } finally { reader.close(); }
        function assertState(batch, state) {
          if (batch.state !== state) throw new Error('Unexpected reader state ' + batch.state);
        }
      }, tabId, SOURCE);
      assert.deepEqual(recovery.ids, ['9000000000', '9000000001']);
      assert.ok(recovery.events.some(({ kind, scroller, moved }) => kind === 'scroll' && scroller.kind === 'nested' && !moved));
      assert.ok(recovery.events.some(({ kind, scroller, moved }) => kind === 'scroll' && scroller.kind === 'document' && moved));
      assert.equal(recovery.result, 'disconnected');
    });
  });

  await run('Deep Research advances farther only within a captured full-width card', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      await serveFixture(source, `<!doctype html><title>Captured scroll window</title>
        <style>body{margin:0} article{height:4400px}</style>
        <main><h1>~2 results</h1><article>Library ID: 6100000000</article></main>
        <script>
        addEventListener('scroll', () => {
          if (scrollY + innerHeight < document.documentElement.scrollHeight - 4 ||
              document.querySelectorAll('article').length > 1) return;
          const card = document.createElement('article');
          card.textContent = 'Library ID: 6100000001';
          document.querySelector('main').append(card);
        });
        </script>`, SOURCE, { navHost: 'https://www.facebook.com/' });
      const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, SOURCE);
      const dashboard = await browser.newPage();
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?view=overview`);
      await source.bringToFront();
      const result = await dashboard.evaluate(async (tabId, url) => {
        const { connectLibrary } = await import('../src/analytics/live-collection.js');
        const trace = [];
        const reader = connectLibrary(tabId, url, 100, (event) => trace.push(event));
        try {
          if ((await reader.ready).state !== 'ready') throw new Error('Reader unavailable');
          const first = await reader.next(1000, false);
          const second = await reader.next(4000, false);
          return { ids: [...first.records, ...second.records].map(({id})=>id),
            faster: trace.filter(({reason})=>reason === 'Advance within a captured card'),
            reasons: second.timings.adaptiveReasons };
        } finally { reader.close(); }
      }, tabId, SOURCE);
      assert.deepEqual(result.ids, ['6100000000','6100000001']);
      assert.ok(result.faster.length > 0);
      assert.ok(result.faster.every(({before,after})=>after.top-before.top > before.viewport*0.7));
      assert.equal(result.reasons.eligible, result.faster.length);
      assert.ok(result.reasons['card-starts-below-top'] > 0);
    });
  });

  await run('live research reads recycled cards in a nested scroller and verifies the native end', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      await serveFixture(source, `<!doctype html><title>Virtual Ad Library</title><main>
        <h1>~880 results</h1><div id="results" style="height:200px;overflow:auto">
          <div style="height:2000px"><div style="position:sticky;top:0">
            <div id="tiles"></div><div role="status" id="terminal"></div>
          </div></div>
        </div></main><script>
        const results = document.querySelector('#results');
        const tiles = document.querySelector('#tiles');
        const terminal = document.querySelector('#terminal');
        const cards = Array.from({ length: 12 }, () => {
          const card = document.createElement('article');
          card.innerHTML = '<span>Library ID: <b></b></span><a href="/profile.php?id=7654321">Fixture Brand</a>'
            + '<div>Sponsored</div><div class="copy"></div><a href="https://example.com/"><span data-headline>Fixture headline</span></a>';
          tiles.append(card);
          return card;
        });
        function render() {
          const first = 10 * Math.floor(results.scrollTop / 150);
          cards.forEach((card, index) => {
            card.querySelector('b').firstChild?.remove();
            card.querySelector('b').append(String(7000000000 + first + index));
            card.querySelector('.copy').textContent = 'Creative ' + (first + index);
          });
          terminal.textContent = results.scrollTop + results.clientHeight >= results.scrollHeight
            ? 'No more results to show' : '';
        }
        results.addEventListener('scroll', render);
        render();
        </script>`, SOURCE, { navHost: 'https://www.facebook.com/' });
      const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, SOURCE);
      const dashboard = await browser.newPage();
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?view=overview`);
      await source.bringToFront();
      const data = await dashboard.evaluate(async (tabId, url) => {
        const { connectLibrary } = await import('../src/analytics/live-collection.js');
        const reader = connectLibrary(tabId, url, 500);
        const records = [];
        let batch;
        try {
          if ((await reader.ready).state !== 'ready') throw new Error('Virtual reader unavailable');
          for (let i = 0; i < 30; i += 1) {
            batch = await reader.next(2500, false);
            records.push(...(batch.records || []));
            if (batch.state !== 'cards') break;
          }
          return { ids: records.map(({ id }) => id), last: batch,
            metadata: records.map(({ advertiser, headline, primaryText }) => ({ advertiser, headline, primaryText })) };
        } finally {
          reader.close();
        }
      }, tabId, SOURCE);
      assert.deepEqual(data.ids, Array.from({ length: 132 }, (_, i) => String(7000000000 + i)),
        JSON.stringify({ state: data.last.state, count: data.ids.length, timings: data.last.timings }));
      assert.equal(data.last.state, 'end');
      assert.equal(data.last.reportedCount, 880);
      assert.equal(data.last.timings.reconciliations, 1);
      assert.equal(data.last.timings.adaptiveReasons, undefined);
      assert.ok(data.metadata.every(({ advertiser, headline, primaryText }, index) =>
        advertiser === 'Fixture Brand' && headline === 'Fixture headline' && primaryText === 'Creative ' + index));
      console.log('     virtual Ad Library reader', JSON.stringify(data.last.timings));
      const stopped = await dashboard.evaluate(async (tabId, url) => {
        const { connectLibrary } = await import('../src/analytics/live-collection.js');
        const reader = connectLibrary(tabId, url, 1000);
        await reader.ready;
        const waiting = reader.next(2500, false);
        reader.close();
        return (await waiting).state;
      }, tabId, SOURCE);
      assert.equal(stopped, 'disconnected');

      await source.evaluate(() => {
        const heading = document.createElement('h1');
        heading.textContent = '~1,080 results';
        const records = document.createDocumentFragment();
        for (let index = 0; index < 1080; index += 1) {
          const card = document.createElement('article');
          card.textContent = 'Library ID: ' + (8000000000 + index);
          records.append(card);
        }
        document.querySelector('main').replaceChildren(heading, records);
      });
      const parameters = new URLSearchParams({ view: 'import', source: SOURCE, tab: String(tabId), limit: '1000', auto: '1' });
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?${parameters}`);
      await dashboard.waitForSelector('#report .sample-head');
      assert.match(await dashboard.$eval('.sample-head', (node) => node.textContent), /Collected to limit/);
      const saved = await dashboard.evaluate(async () => {
        const { listSessions, readSession } = await import('../src/analytics/database.js');
        const [latest] = await listSessions();
        const { rows } = await readSession(latest.id);
        return { count: latest.count, reportedCount: latest.reportedCount, ids: rows.map(({ ad }) => ad.id) };
      });
      assert.equal(saved.count, 1000);
      assert.equal(saved.reportedCount, 1080);
      assert.deepEqual(saved.ids, Array.from({ length: 1000 }, (_, i) => String(8000000000 + i)));

      await dashboard.waitForFunction(() => [...document.querySelectorAll('#report button')].some(node => node.textContent === 'Open saved report'));
      assert.equal(new URL(dashboard.url()).searchParams.get('view'), 'import');
      await source.evaluate(() => {
        const heading = document.createElement('h1');
        heading.textContent = '~880 results';
        const card = document.createElement('article');
        card.textContent = 'Library ID: 9000000000';
        document.querySelector('main').replaceChildren(heading, card);
      });
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?${parameters}&trial=stop`);
      await until(() => dashboard.evaluate(() => document.querySelector('progress')?.value === 1 &&
        [...document.querySelectorAll('#report button')].some((node) => node.textContent === 'Stop' && !node.hidden)),
      'the first saved card before Stop');
      await source.waitForFunction(() => document.querySelector('#amh-research-progress')?.shadowRoot.querySelector('button')?.textContent === 'Stop collection');
      await source.evaluate(() => document.querySelector('#amh-research-progress').shadowRoot.querySelector('button').click());
      await dashboard.waitForFunction(() => document.querySelector('.sample-head')?.textContent.includes('Stopped'), { timeout: 3000 });
      assert.equal(await dashboard.$eval('#report .sample-counts dd', (node) => node.textContent), '1');

      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?${parameters}&trial=interrupt`);
      await until(() => dashboard.evaluate(() => document.querySelector('progress')?.value === 1 &&
        [...document.querySelectorAll('#report button')].some((node) => node.textContent === 'Stop' && !node.hidden)),
      'the first saved card before the search change');
      await source.evaluate(() => history.pushState(null, '', '?q=changed&country=ALL'));
      await dashboard.waitForFunction(() => document.querySelector('.sample-head')?.textContent.includes('Interrupted'));
      assert.equal(await dashboard.$eval('#report .sample-counts dd', (node) => node.textContent), '1');
    });
  });

  await run('brand navigation retains normal, modified, middle and right-click behaviors', async () => {
    await withBrowser(async (browser) => {
      const { worker } = await startExtension(browser);
      await worker.evaluate(() => {
        globalThis.brandFixtureTabs = [];
        chrome.tabs.create = async (details) => { globalThis.brandFixtureTabs.push(details); };
        return chrome.storage.session.set({ adsLibraryBuild: chrome.runtime.getManifest().version });
      });
      const tab = await browser.newPage();
      const card = `<!doctype html><title>Brand fixture</title>
        <script type="application/json">{"data":[
          {"page_id":"444444","page_name":"Nutrifactor"},
          {"page_name":"Nutrifactor Sri Lanka","page_id":"555555"},
          {"page_id":"699772549882285","page_name":"Nutrifactor Congo","page_profile_uri":"https://www.facebook.com/nutrifactor.congo/"},
          {"page_id":"777777","page_name":"Ambiguous page"},
          {"page_name":"Ambiguous page","page_id":"888888"}
        ]}</script>
        <article><span>Library ID: 700000000001</span><a id="website" href="/fixture-website/">Website brand</a><a id="known" href="/nutrifactor.congo/">Nutrifactor Congo</a>
          <a href="https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.brand.example%2Fsale">Shop now</a></article>
        <article><span>Library ID: 700000000002</span></article>
        <a id="brand" href="/fixture-brand/?page_id=123456">Fixture brand</a>
        <a id="careers" href="/nutrifactor.careers/">Nutrifactor Careers</a>
        <a id="srilanka" href="/nutrifactor.srilanka/">Nutrifactor Sri Lanka</a>
        <a id="congo" href="/nutrifactor.congo/">Nutrifactor Congo</a>
        <a id="fallback" href="/nutrifactor.other/">Nutrifactor Other</a>
        <a id="ambiguous" href="/ambiguous/">Ambiguous page</a>`;
      const lazyResults = new URL('/ads/library/mock-results', SOURCE).href;
      await serveFixture(tab, card, SOURCE, { navHost: 'https://www.facebook.com/', assets: {
        [lazyResults]: { contentType: 'application/json', body: 'for (;;);' + JSON.stringify({ results: [
          { page_id: '919191' }, { page_name: 'Nutrifactor Careers', page_id: '666666' },
        ] }) },
      } });
      await until(async () => tab.evaluate(() => {
        const a = document.getElementById('brand');
        a.dispatchEvent(new PointerEvent('pointerdown', { button: 2, bubbles: true }));
        return new URL(a.href).searchParams.get('view_all_page_id');
      }), 'enabled brand right-click rewrite');
      await tab.evaluate(() => {
        const a = document.getElementById('brand');
        a.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
        a.dispatchEvent(new MouseEvent('click', { button: 0, bubbles: true, cancelable: true }));
        a.dispatchEvent(new MouseEvent('click', { button: 0, ctrlKey: true, bubbles: true, cancelable: true }));
        a.dispatchEvent(new MouseEvent('click', { button: 0, metaKey: true, bubbles: true, cancelable: true }));
        a.dispatchEvent(new PointerEvent('pointerdown', { button: 1, bubbles: true, cancelable: true }));
        a.dispatchEvent(new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));
      });
      const tabs = await until(async () => {
        const tabs = await worker.evaluate(() => globalThis.brandFixtureTabs);
        return tabs.length >= 4 ? tabs : null;
      }, 'brand navigation tabs');
      assert.equal(tabs.length, 4);
      assert.ok(tabs.every((tab) => !tab.active && new URL(tab.url).searchParams.get('view_all_page_id') === '123456'));
      await tab.evaluate(() => document.getElementById('website')
        .dispatchEvent(new MouseEvent('click', { button: 0, bubbles: true, cancelable: true })));
      const website = await until(() => worker.evaluate(() => globalThis.brandFixtureTabs[4]), 'website search tab');
      assert.equal(new URL(website.url).searchParams.get('q'), 'brand.example');
      assert.equal(new URL(website.url).searchParams.has('view_all_page_id'), false);
      await tab.evaluate(() => document.getElementById('known')
        .dispatchEvent(new MouseEvent('click', { button: 0, bubbles: true, cancelable: true })));
      const known = await until(() => worker.evaluate(() => globalThis.brandFixtureTabs[5]), 'verified Page tab');
      assert.equal(new URL(known.url).searchParams.get('view_all_page_id'), '699772549882285');
      assert.equal(new URL(known.url).searchParams.has('q'), false);
      await tab.evaluate((url) => fetch(url).then((response) => response.text()), lazyResults);
      await until(() => tab.evaluate(() => {
        const link = document.getElementById('careers');
        link.dispatchEvent(new PointerEvent('pointerdown', { button: 2, bubbles: true }));
        return new URL(link.href).searchParams.get('view_all_page_id') === '666666';
      }), 'lazy advertiser Page ID');
      const destinations = await tab.evaluate(() => ['careers', 'srilanka', 'congo', 'fallback', 'ambiguous'].map((id) => {
        const link = document.getElementById(id);
        link.dispatchEvent(new PointerEvent('pointerdown', { button: 2, bubbles: true }));
        const url = new URL(link.href);
        return [url.searchParams.get('view_all_page_id'), url.searchParams.get('q')];
      }));
      assert.deepEqual(destinations, [['666666', null], ['555555', null], ['699772549882285', null], [null, 'Nutrifactor Other'], [null, 'Ambiguous page']]);
      await worker.evaluate(() => chrome.storage.sync.set({ adsLibraryBrandTab: false }));
      await tab.waitForFunction(() => {
        const a = document.getElementById('brand');
        a.dispatchEvent(new PointerEvent('pointerdown', { button: 2, bubbles: true }));
        return new URL(a.href).pathname === '/fixture-brand/';
      });
    });
  });
  await run('Destination treemap: exact scope, shared filters, adaptive controls and all 1,000 URLs', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const page = await browser.newPage();
      const base = `chrome-extension://${id}/ui/analytics.html`;
      await page.goto(base + '?view=saved');
      const sessions = await page.evaluate(async (url) => {
        const { libraryContext } = await import('../src/core/context.js');
        const { collectFile } = await import('../src/analytics/collector.js');
        const create = records => collectFile({ context: libraryContext(url), limit: 1000,
          input: { records }, getStatus: async () => null, onProgress() {} });
        const record = (index, destination, mediaType = 'Image') => ({
          id: String(6990000000 + index), pageId: '7654321', destination, mediaType, start: '2026-11-17', active: true,
        });
        const one = await create(Array.from({ length: 1000 }, (_, index) =>
          record(index, `https://store.example/products/vitamin-blend-${index}?variant=40#ingredients`)));
        const two = await create(Array.from({ length: 100 }, (_, index) => record(index,
          index === 99 ? null : index < 4 ? 'https://store.example/products/green-tea?variant=2#size' :
            `https://store.example/collections/selection-${index}`, index === 3 ? 'Video' : 'Image')));
        return [one.id, two.id];
      }, SOURCE);
      const tile = '.destination-tile';
      const checkTiles = async (n) => assert.equal((await page.$$(tile)).length, n);
      const clickLabel = (label) => page.evaluate((label) => {
        [...document.querySelectorAll('button')].find(node => !node.closest('[hidden]') &&
          (node.getAttribute('aria-label') === label || node.textContent === label)).click();
      }, label);
      await page.goto(base + '?view=landing&session=' + sessions[0]);
      await page.waitForFunction(() => document.querySelector('.destination-tile')?.dataset.size);
      await checkTiles(50);
      for (const n of [10, 25, 100]) { await clickLabel('Top ' + n); await checkTiles(n); }
      await clickLabel('All');
      await checkTiles(1000);
      assert.match(await page.$eval('.destination-viz-coverage', el => el.textContent), /Showing 1,000 of 1,000 destinations/);
      assert.ok(await page.$(tile + '[data-size=tiny], ' + tile + '[data-size=small]'));
      await page.focus('.destination-tile-action');
      await page.keyboard.press('End');
      assert.equal(await page.$eval('#destination-map-tooltip strong', node => node.textContent), 'Vitamin Blend 999');
      assert.ok(await page.$eval('#destination-map-tooltip', node => {
        const bounds = node.getBoundingClientRect();
        return node.matches(':popover-open') && bounds.left >= 0 && bounds.top >= 0 &&
          bounds.right <= innerWidth && bounds.bottom <= innerHeight;
      }));
      assert.equal(await page.$eval('select[aria-label="Inspect any destination"]', node => node.options.length), 1000);
      await page.keyboard.press('i');
      assert.equal(await page.$eval('.destination-map-detail', node => node.matches(':popover-open')), true);
      await page.type('input[aria-label="Find a destination to inspect"]', 'Blend 999');
      assert.equal(await page.$eval('select[aria-label="Inspect any destination"]', node => node.options.length), 1);
      assert.ok(await page.$('.destination-map-actions button'));
      await page.keyboard.press('Escape');
      assert.equal(await page.$eval('.destination-map-detail', node => node.matches(':popover-open')), false);
      await page.evaluate(() => {
        window.initialTile = document.querySelector('.destination-tile');
        window.scrollTo(0, document.querySelector('.destination-ranking-chart').offsetTop);
        window.initialScroll = scrollY;
      });
      await clickLabel('Zoom in');
      assert.equal(await page.$eval('.destination-viz-controls output', node => node.value), '150%');
      assert.equal(await page.evaluate(() => window.initialTile === document.querySelector('.destination-tile') &&
        window.initialScroll === scrollY), true);
      await clickLabel('Pan right');
      assert.ok(await page.$eval('.destination-map-scroll', el => el.scrollLeft > 0));
      await clickLabel('Reset zoom');
      assert.equal(await page.$eval('.destination-map-scroll', el => el.scrollLeft), 0);
      await clickLabel('Expand');
      assert.equal(await page.$eval('.destination-viz-dialog', el => el.open), true);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('.destination-viz-dialog').open &&
        document.querySelector('.destination-viz-search input'));
      await page.select('[aria-label="Group by"]', 'hostname');
      await checkTiles(1000);
      for (const theme of ['light', 'dark']) {
        await worker.evaluate(theme => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
        await page.setViewport({ width: theme === 'light' ? 1280 : 700, height: 900 });
        await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, {}, theme);
        await assertFitsViewport(page);
      }
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(base + '?view=landing&media=Image&session=' + sessions[1]);
      await page.waitForSelector('.destination-tile-action');
      const search = '.destination-viz-search input';
      await page.evaluate(selector => {
        const search = document.querySelector(selector);
        search.value = 'green tea';
        search.dispatchEvent(new Event('input'));
      }, search);
      await checkTiles(1);
      assert.match(await page.$eval('.destination-viz-coverage', el => el.textContent), /3 of 99 matching ads \(3%\).*1 with unavailable destinations/);
      await page.focus('.destination-tile-action');
      assert.match(await page.$eval('#destination-map-tooltip', el => el.textContent), /Green Tea.*variant=2#size.*Product page/s);
      const href = await page.$eval('.destination-tile-link', el => [el.href, el.target, el.rel]);
      assert.deepEqual(href, ['https://store.example/products/green-tea?variant=2#size', '_blank', 'noopener noreferrer']);
      const nextTab = browser.waitForTarget(target => target.url() === href[0], { timeout: 10000 });
      await page.click('.destination-tile-link');
      const opened = await (await nextTab).page();
      await opened.close();
      assert.equal(new URL(page.url()).searchParams.get('view'), 'landing');
      assert.equal(await page.$eval('table [data-destination-group]', el => el.dataset.destinationGroup), href[0]);
      // Reset the local destination search to compare the same marks under each Top N.
      await page.evaluate(selector => {
        const input = document.querySelector(selector);
        input.value = '';
        input.dispatchEvent(new Event('input'));
      }, search);
      const shade = () => page.$eval('.destination-tile', node => getComputedStyle(node).backgroundColor);
      const fullShade = await shade();
      assert.deepEqual(await page.$$eval('.destination-type-legend li', nodes => nodes.map(node => node.dataset.pageType)), ['product', 'collection']);
      await clickLabel('Top 10');
      assert.equal(await shade(), fullShade);
      await page.evaluate(selector => {
        const input = document.querySelector(selector);
        input.value = 'green tea';
        input.dispatchEvent(new Event('input'));
      }, search);
      assert.notEqual(await shade(), fullShade);
      assert.deepEqual(await page.$$eval('.destination-type-legend li', nodes => nodes.map(node => node.dataset.pageType)), ['product']);
      await clickLabel('Ranking');
      assert.equal((await page.$$('.destination-viz-ranking .report-rank-row')).length, 1);
      await clickLabel('Treemap');
      await page.focus('.destination-tile-action');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.creative');
      assert.equal((await sampleCounts(page))['Matching ads'], '3');
      assert.equal(new URL(page.url()).searchParams.get('media'), 'Image');
      const ids = await page.$$eval('.creative a[href*="/ads/library/?id="]', links =>
        links.map(link => new URL(link.href).searchParams.get('id')).sort());
      assert.deepEqual(ids, ['6990000000', '6990000001', '6990000002']);
    });
  });

  await run('Research metadata: live-style date orders reach reports and explain a filtered-out undated sample', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      const prefix = 7420000000;
      const headers = [
        '<div><span>Started running on 24 Nov 2026</span></div>',
        '<div>Started <span>running</span> on</div><div><b>1</b><span>December</span><i>2026</i></div>',
        '<div>Started running on <span>Nov 3, 2026</span></div>',
        '<div>24 Sept 2026 – October 1, 2026</div>',
        '<div>Started running on 31 Feb 2026</div>',
        '<div>Started running on 2026-11-01</div>',
        '<div>Ad details</div>',
      ];
      const wanted = 'https://store.example/products/Offer?variant=42#details';
      const outgoing = 'https://l.facebook.com/l.php?u=' + encodeURIComponent(wanted.replace('#', '&utm_source=fixture#'));
      const fixture = `<!doctype html><meta charset="utf-8"><title>Native English launch dates</title><main><h1>7 results</h1>
        ${headers.map((header, index) => `<article><span>Active</span><div>Library ID: ${prefix + index}</div>${header}
          <a href="/profile.php?id=102621872842707">Fixture Company</a><div>Sponsored</div>
          <p>Started running on 12 Jan 2026</p><a href="${outgoing}">Shop now</a></article>`).join('')}</main>`;
      await serveFixture(source, fixture, SOURCE, { navHost: 'https://www.facebook.com/' });
      const tabId = await worker.evaluate(async url => (await chrome.tabs.query({})).find(t => t.url === url).id, SOURCE);
      const dashboard = await browser.newPage();
      const base = `chrome-extension://${id}/ui/analytics.html`;
      await dashboard.goto(base + '?view=saved');
      const result = await dashboard.evaluate(async ({ tabId, url }) => {
        const { connectLibrary } = await import('../src/analytics/live-collection.js');
        const { libraryContext } = await import('../src/core/context.js');
        const { collectFile } = await import('../src/analytics/collector.js');
        const { readSession } = await import('../src/analytics/database.js');
        const reader = connectLibrary(tabId, url, 100);
        try {
          if ((await reader.ready).state !== 'ready') throw new Error('Live reader unavailable');
          const raw = (await reader.next(3000)).records;
          const store = records => collectFile({ context: libraryContext(url), limit: 100,
            input: { records }, getStatus: async () => null, onProgress() {} });
          const full = await store(raw);
          const undated = await store(raw.filter(ad => !ad.start));
          const { rows } = await readSession(full.id);
          return { full: full.id, undated: undated.id, raw: raw.map(ad => [ad.start, ad.end]),
            saved: rows.map(({ ad }) => [ad.start, ad.end, ad.destination]) };
        } finally { reader.close(); }
      }, { tabId, url: SOURCE });
      const expected = [['2026-11-24', null], ['2026-12-01', null], ['2026-11-03', null],
        ['2026-09-24', '2026-10-01'], [null, null], ['2026-11-01', null], [null, null]];
      assert.deepEqual(result.raw, expected);
      assert.deepEqual(result.saved, expected.map(dates => [...dates, wanted]));
      await dashboard.goto(base + '?view=landing&minAge=7&session=' + result.undated);
      await dashboard.waitForFunction(() => document.querySelector('.destination-table-wrap,.landing-intelligence .empty'));
      assert.match(await dashboard.$eval('.landing-intelligence .empty', el => el.textContent), /excludes all 2 otherwise matching ads because their launch dates/);
      assert.equal(new URL(dashboard.url()).searchParams.get('minAge'), '7');
      await dashboard.click('#resetFilters');
      await dashboard.waitForSelector('.destination-link');
      assert.equal(await dashboard.$eval('.destination-link', el => el.href), wanted);
      assert.equal(await dashboard.$eval('[name=minAge]', el => el.value), '');
      assert.equal(await dashboard.$eval('[name=maxAge]', el => el.value), '');
      await dashboard.click('tr[data-destination-group] button:first-child');
      await dashboard.waitForSelector('.creative');
      assert.equal((await sampleCounts(dashboard))['Matching ads'], '2');
      await dashboard.goto(base + '?view=top-ads&session=' + result.full);
      await dashboard.waitForSelector('.library-number');
      assert.equal((await dashboard.$$('.library-number')).length, 5);
      await dashboard.goto(base + '?view=trends&session=' + result.full);
      await dashboard.waitForSelector('.intel-plot');
      assert.ok(await dashboard.$('.intel-calendar'));
    });
  });

  await run('Research background: Landing Pages link exact destinations without linking aggregates', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const page = await browser.newPage();
      const base = `chrome-extension://${id}/ui/analytics.html`;
      await page.goto(base + '?view=saved');
      const session = await page.evaluate(async (url) => {
        const { libraryContext } = await import('../src/core/context.js');
        const { collectFile } = await import('../src/analytics/collector.js');
        const destinations = [
          'https://store.example/Offer?variant=61&utm_source=fixture#size',
          'http://shop.example/catalog?q=two#details',
          'javascript:alert(1)', 'https://name:password@invalid.example/', null,
        ];
        return (await collectFile({ context: libraryContext(url), limit: 100, getStatus: async () => null,
          onProgress() {}, input: { records: destinations.map((destination, index) => ({
            id: String(6666600000 + index), destination, primaryText: 'Fixture',
          })) } })).id;
      }, SOURCE);
      const expected = ['https://store.example/Offer?variant=61#size', 'http://shop.example/catalog?q=two#details'];
      for (const theme of ['light', 'dark']) {
        await worker.evaluate(theme => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
        await page.goto(base + '?view=landing&session=' + session);
        await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, {}, theme);
        await page.waitForSelector('.destination-link');
        assert.deepEqual((await page.$$eval('.destination-link', links => links.map(link => link.href))).sort(), [...expected].sort());
        const link = '.destination-link[href="' + expected[0] + '"]';
        await page.focus(link);
        assert.equal(await page.$eval(link, (node) => node === document.activeElement && node.target === '_blank' &&
          node.relList.contains('noopener') && node.relList.contains('noreferrer')), true);
        const popup = browser.waitForTarget(target => target.url() === expected[0], { timeout: 10000 });
        await page.keyboard.press('Enter');
        const opened = await popup;
        const destination = await opened.page();
        await destination.close();
        assert.equal(await page.$('.destination-unranked .destination-link'), null);
        for (const group of ['hostname', 'type']) {
          await page.select('[aria-label="Group by"]', group);
          assert.equal(await page.$('.destination-link'), null);
        }
      }
    });
  });

  await run('Research background: collection continues and waits safely when rendering requires a visible tab', async () => {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      const url = SOURCE.replace('outdoor+lighting', 'background');
      await serveFixture(source, `<!doctype html><title>Background Ad Library fixture</title>
        <main><h1>100 results</h1><section id="results"></section></main>
        <script>
          const grid = document.querySelector('#results');
          window.fixtureCount = 0;
          const append = (count) => {
            const end = window.fixtureCount + count;
            for (; window.fixtureCount < end; window.fixtureCount++) {
              const card = document.createElement('article');
              card.style.minHeight = '50px';
              card.innerHTML = '<span>Library ID: <b>' + (7400000000 + window.fixtureCount) + '</b></span>'
                + '<a href="/profile.php?id=500000">Fixture shop</a><p>Sponsored</p>';
              grid.append(card);
            }
          };
          append(25);
          let queued = false;
          function nearEnd() {
            if (queued || window.fixtureCount >= 100 ||
                scrollY + innerHeight < document.documentElement.scrollHeight - 4 ||
                (document.hidden && window.fixtureCount >= 50)) return;
            queued = true;
            setTimeout(() => { append(25); queued = false; }, 180);
          }
          addEventListener('scroll', nearEnd);
          document.addEventListener('visibilitychange', nearEnd);
          // Fixture mode: the first hidden batch can be delivered by a task even
          // when Chromium defers scroll events until the source is selected.
          setInterval(nearEnd, 150);
        </script>`, url, { navHost: 'https://www.facebook.com/' });
      const sourceId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find(tab => tab.url === url).id, url);
      const dashboard = await browser.newPage();
      await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?${new URLSearchParams({ view: 'import', tab: sourceId, source: url, limit: 100 })}`);
      const unrelated = await browser.newPage();
      const second = await browser.newPage();
      await dashboard.bringToFront();
      await dashboard.click('#newResearch');
      await dashboard.waitForFunction(id => document.querySelector('#sourceTab')?.value === String(id), {}, sourceId);
      await dashboard.click('#collectionDiagnostics');
      await dashboard.click('#report details:has(#sourceUrl) summary');
      await dashboard.type('#sourceUrl', url);
      const openCount = await worker.evaluate(async () => (await chrome.tabs.query({})).length);
      await dashboard.click('#report button.primary');
      await until(() => worker.evaluate(async (id) => (await chrome.tabs.get(id)).active, sourceId), 'dashboard activates the selected source');
      assert.equal(await worker.evaluate(async () => (await chrome.tabs.query({})).length), openCount,
        'an existing matching source tab is reused');
      await source.waitForFunction(() => document.querySelector('#amh-research-progress')?.shadowRoot.querySelector('p')?.textContent.includes(' ads saved'));
      await unrelated.bringToFront();
      await until(() => source.evaluate(() => document.hidden), 'native source visibility changes');
      const progress = () => worker.evaluate(async (sourceId) => {
        const key = 'researchProgress:' + sourceId;
        return (await chrome.storage.session.get(key))[key];
      }, sourceId);
      await until(async () => (await progress())?.count === 50, 'second batch while subject tab is hidden', 16000)
        .catch(async (error) => {
          error.message += JSON.stringify({ progress: await progress(), source: await source.evaluate(() =>
            ({ count: window.fixtureCount, scrollY, visible: !document.hidden })),
            status: await dashboard.$eval('.research-status', node => node.textContent) });
          throw error;
        });
      await second.bringToFront();
      await unrelated.bringToFront();
      assert.equal(await source.evaluate(() => document.hidden), true);
      await until(() => dashboard.evaluate(() => document.querySelector('.research-status')?.textContent.includes('Return to Ad Library to continue')), 'explicit waiting state when hidden pagination stalls', 35000);
      const waitingRun = await progress();
      assert.equal(waitingRun.count, 50);
      assert.equal((await progress()).status, 'collecting');
      assert.equal(await unrelated.evaluate(() => document.hidden), false, 'collection must not change the selected tab');
      await source.bringToFront();
      await until(async () => (await progress())?.status === 'completed', 'resumes the same reader and saves remaining ads after source activation', 22000);
      assert.equal((await progress()).id, waitingRun.id);
      assert.equal(await source.evaluate(() => document.hidden), false);
      const { rows, status } = await dashboard.evaluate(async () => {
        const database = await import('../src/analytics/database.js');
        const [session] = await database.listSessions();
        return { rows: (await database.readSession(session.id)).rows.map(({ ad }) => ad.id), status: session.status };
      });
      assert.deepEqual(rows, Array.from({ length: 100 }, (_, index) => String(7400000000 + index)));
      assert.equal(status, 'completed');
    });
  });

  await run('Research hotfix detects split Library ID labels across creative formats', async () => {
    const published = process.env.AMH_HOTFIX_BASELINE;
    await withBrowser(async (browser) => {
      const { id, worker } = await startExtension(browser);
      const advertiser = SOURCE.replace('q=outdoor+lighting', 'view_all_page_id=7654321');
      for (const [url, alternateIdentity] of [[SOURCE, false], [advertiser, false], [advertiser, true]]) {
        const ids = Array.from({ length: alternateIdentity ? 29 : 129 }, (_, i) => String(7100000000 + i));
        const cards = ids.map((libraryId, index) => {
          const label = alternateIdentity || index < 9 ? `Library ID: ${libraryId}` : index % 2 ?
            `<span>Library</span><span> ID:</span><b>${libraryId}</b>` :
            `<span>Library ID</span><span>:</span><b>${libraryId}</b>`;
          const creative = index < (alternateIdentity ? 1 : 9) ? '<video width="120" height="90"></video>' :
            index < (alternateIdentity ? 15 : 69) ? `<img width="120" height="90" src="${FIRST_PREVIEW}">` :
            `<div aria-roledescription="carousel"><img width="120" height="90" src="${FIRST_PREVIEW}"></div>`;
          const sponsor = alternateIdentity && index ? '9876543' : '7654321';
          return `<article><div>${label}</div><a href="/profile.php?id=${sponsor}">Fixture Brand</a><div>Sponsored</div>${creative}</article>`;
        }).join('');
        const html = `<!doctype html><title>Ad Library collection fixture</title><main><h1>${ids.length} results</h1>${cards}
          <article><div><span>Library</span><span> ID:</span><b hidden>7999999999</b></div></article>
          <div role="status">No more results to show</div></main>`;
        const downloader = !url.includes('view_all_page_id');
        await worker.evaluate((enabled) => chrome.storage.sync.set({ adLibraryDownloader: enabled }), downloader);
        const source = await browser.newPage();
        await serveFixture(source, html, url, { navHost: 'https://www.facebook.com/', assets: { [FIRST_PREVIEW]: image } });
        const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, url);
        const dashboard = await browser.newPage();
        await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?view=overview`);
        await source.bringToFront();
        const result = await dashboard.evaluate(async ({ tabId, url }) => {
          const { connectLibrary, collectionDiagnostics } = await import('../src/analytics/live-collection.js');
          const { collectFile } = await import('../src/analytics/collector.js');
          const { readSession } = await import('../src/analytics/database.js');
          const { libraryContext } = await import('../src/core/context.js');
          const { normalizeAd } = await import('../src/analytics/normalize.js');
          const diagnostics = collectionDiagnostics(500);
          const reader = connectLibrary(tabId, url, 500, (event) => diagnostics.record(event));
          const found = [];
          const intake = [];
          let end;
          try {
            if ((await reader.ready).state !== 'ready') throw Error('Reader did not initialize');
            for (let attempt = 0; attempt < 50; attempt++) {
              end = await reader.next(2500);
              found.push(...(end.records || []));
              if (end.state === 'end') break;
              if (!['cards', 'loading', 'idle'].includes(end.state)) throw Error(end.state);
            }
          } finally { reader.close(); }
          const session = await collectFile({ input: { records: found, context: url, reportedCount: end.reportedCount, provenance: 'rendered-card' },
            context: libraryContext(url), limit: 500, getStatus: async () => null,
            onBatch: (event) => intake.push(event), onProgress: (session, added) => diagnostics.save(added) });
          const { rows } = await readSession(session.id);
          const media = {};
          for (const { ad } of rows) media[ad.mediaType] = (media[ad.mediaType] || 0) + 1;
          const unscoped = await collectFile({ input: { records: found, context: url },
            context: libraryContext(url), limit: 500, getStatus: async () => null, onProgress() {} });
          const trace = await diagnostics.report();
          return { id: session.id, build: trace.build, ids: found.map((ad) => ad.id),
            accepted: found.filter((ad) => normalizeAd(ad, 'rendered-card')).length,
            saved: rows.map(({ ad }) => ad.id), pageIds: rows.map(({ ad }) => ad.pageId), manualCount: unscoped.count,
            media, intake, discovered: trace.events
              .filter(({ kind }) => kind === 'discovered').flatMap(({ ids }) => ids),
            reported: end.reportedCount, stop: end.state, reason: session.reason, durationMs: end.timings.elapsedMs };
        }, { tabId, url });
        const encountered = published && !alternateIdentity ? ids.slice(0, 9) : ids;
        const expected = published && alternateIdentity ? ids.slice(0, 1) : encountered;
        assert.deepEqual(result.ids, encountered);
        assert.deepEqual(result.saved, expected);
        assert.equal(result.accepted, encountered.length);
        const formats = alternateIdentity ? { Video: 1, Image: 14, Carousel: 14 } : { Video: 9, Image: 60, Carousel: 60 };
        assert.deepEqual(result.media, published ? { Video: alternateIdentity ? 1 : 9 } : formats);
        if (alternateIdentity) {
          assert.equal(result.manualCount, 1);
          assert.deepEqual(result.pageIds, expected.map((id, index) => index ? '9876543' : '7654321'));
        }
        assert.equal(result.reported, ids.length);
        assert.equal(result.stop, 'end');
        if (!published) {
          assert.equal(result.intake.reduce((n, batch) => n + batch.normalized, 0), ids.length);
          assert.deepEqual(result.discovered, ids);
        }
        await dashboard.goto(`chrome-extension://${id}/ui/analytics.html?view=overview&session=${result.id}`);
        await dashboard.waitForSelector('.metrics');
        assert.equal((await sampleCounts(dashboard))['Matching ads'], String(expected.length));
        console.log('     split markers', JSON.stringify({ build: result.build, source: url.includes('view_all_page_id') ? 'advertiser' : 'keyword',
          downloader, alternateIdentity, reported: result.reported, limit: 500, eligibleRendered: ids.length, found: result.ids.length,
          normalized: result.accepted, saved: result.saved.length, displayed: expected.length,
          media: result.media, durationMs: result.durationMs, stop: result.stop, reason: result.reason }));
        await dashboard.close();
        await source.close();
      }
    }, published || undefined);
  });

  await run('Research hotfix preserves Top Ads scroll across lazy media, sorting and background updates', async () => {
    if (process.env.AMH_HOTFIX_BASELINE) return;
    await withBrowser(async (browser) => {
      const { id } = await startExtension(browser);
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 600 });
      await page.setRequestInterception(true);
      let releaseImages;
      let held;
      page.on('request', async (request) => {
        if (request.url().startsWith(FIRST_PREVIEW + '?')) {
          await held;
          await request.respond({ status: 200, ...image }).catch(() => {});
        } else if (request.url().startsWith('chrome-extension://')) {
          await request.continue().catch(() => {});
        } else await request.abort().catch(() => {});
      });
      const base = `chrome-extension://${id}/ui/analytics.html`;
      const rank = '.longevity-table';
      await page.goto(base);
      const sessions = await page.evaluate(async ({ source, preview }) => {
        const { collectFile } = await import('../src/analytics/collector.js');
        const { libraryContext } = await import('../src/core/context.js');
        const sessions = [];
        for (const limit of [100, 500, 1000]) {
          const records = Array.from({ length: limit }, (_, i) => ({
            id: String(7200000000 + i), active: true, start: '2021-01-01',
            headline: 'Fixture ' + i, mediaType: 'Image', assets: [{ type: 'Image', url: preview + '?' + i }],
          }));
          const session = await collectFile({ input: { records }, context: libraryContext(source), limit,
            getStatus: async () => null, onProgress() {} });
          sessions.push(session.id);
        }
        return sessions;
      }, { source: SOURCE, preview: FIRST_PREVIEW });
      for (const [index, session] of sessions.entries()) {
        held = new Promise((resolve) => { releaseImages = resolve; });
        await page.goto(`${base}?view=top-ads&session=${session}`);
        await page.waitForSelector(rank);
        const initial = await page.$eval(rank, (node) => {
          window.testRankingViewport = node;
          // Force horizontal overflow without changing runtime styles.
          node.querySelector('table').style.minWidth = '1500px';
          node.scrollTop = 250;
          node.scrollLeft = 160;
          scrollTo(0, 160);
          return { inside: node.scrollTop, across: node.scrollLeft, page: scrollY };
        });
        assert.ok(initial.inside > 0 && initial.across > 0 && initial.page > 0);
        const position = () => page.$eval(rank, (node) => ({
          inside: node.scrollTop, across: node.scrollLeft, page: scrollY, same: node === window.testRankingViewport,
        }));
        releaseImages();
        await page.waitForFunction(() => [...document.querySelectorAll('.longevity-preview img')]
          .some((node) => node.loading === 'lazy' && node.complete && node.naturalWidth > 0));
        assert.deepEqual(await position(), { ...initial, same: true });
        await page.$eval('[aria-label="Sort ads"]', (node) => {
          node.value = 'recent';
          node.dispatchEvent(new Event('change', { bubbles: true }));
        });
        assert.deepEqual(await position(), { ...initial, same: true });
        await page.evaluate(async (index) => {
          const { createSession } = await import('../src/analytics/database.js');
          await createSession({ id: 'background-' + index, name: 'New session fixture', count: 0, updatedAt: 1, status: 'completed' });
          const channel = new BroadcastChannel('research-change');
          channel.postMessage('updated');
          channel.close();
        }, index);
        await page.waitForFunction((index) => [...document.querySelector('[name=session]').options]
          .some((option) => option.value === 'background-' + index), {}, index);
        assert.deepEqual(await position(), { ...initial, same: true });
        await page.evaluate(async (id) => {
          const { changeSession } = await import('../src/analytics/database.js');
          await changeSession(id, { name: 'Renamed research fixture' });
          const channel = new BroadcastChannel('research-change');
          channel.postMessage('updated');
          channel.close();
        }, session);
        await page.waitForFunction(() => document.getElementById('reportContext').textContent === 'Renamed research fixture');
        assert.deepEqual(await position(), { ...initial, same: true });
        await page.$eval('.longevity-pager button:last-child', (button) => button.click());
        assert.equal((await position()).inside, 0);
        assert.equal((await position()).across, initial.across);
      }
    });
  });

  await run('Top Ads filters, previews, paging, and shared age state', async () => {
    await withBrowser(async (browser) => {
      const { id } = await startExtension(browser);
      const page = await browser.newPage();
      const requestedVideos = [];
      const originals = [
        { bg: '#212a29', ink: '#f2e3be', label: 'Light the garden', shape: 'M110 116h28m-14 0V60m-19 0h38l-8-22h-22z' },
        { bg: '#d6e8dc', ink: '#124f48', label: 'Evenings outside', shape: 'M72 94h96m-76 0V45m56 49V45m-56 14h56m-45 0v16m34-16v16' },
      ];
      const artwork = ({ bg, ink, label, shape }) => ({
        contentType: 'image/svg+xml',
        body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160"><rect width="240" height="160" fill="${bg}"/><path d="${shape}" stroke="${ink}" stroke-width="4" fill="none"/><text x="120" y="138" text-anchor="middle" font-family="sans-serif" font-size="14" fill="${ink}">${label}</text></svg>`,
      });
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        const index = [FIRST_PREVIEW, SECOND_PREVIEW].indexOf(request.url());
        if (index >= 0) request.respond({ status: 200, ...artwork(originals[index]) }).catch(() => {});
        else if (request.url().startsWith('chrome-extension://')) request.continue().catch(() => {});
        else {
          if (request.url() === VIDEO_PREVIEW) requestedVideos.push(request.url());
          request.abort().catch(() => {});
        }
      });
      await page.goto(`chrome-extension://${id}/ui/options.html`);
      const leadUrl = 'https://example.org/products/weatherproof-lanterns/solar-pathway-and-garden-lights?finish=antique-brass&size=medium';
      const sample = await page.evaluate(async ({ source, leadUrl, first, second, video }) => {
        const { libraryContext } = await import('../src/core/context.js');
        const { collectFile } = await import('../src/analytics/collector.js');
        const stamp = Math.floor(Date.now() / 86400000);
        const ages = [0, 6, 7, 13, 14, 20, 21, 29, 30, 59, 60, 89, 90, 180];
        const records = Array.from({ length: 100 }, (_, i) => {
          const type = i === 96 ? 'Video' : i === 97 ? 'Carousel' : 'Image';
          return {
            id: `11223344556677${String(i).padStart(2, '0')}`,
            pageId: String(90001 + i % 3), advertiser: ['Northline Home', 'Ember & Field', 'Studio Sol'][i % 3],
            mediaType: type, active: i === 1 ? false : i === 2 ? null : true,
            start: i === 98 ? '2026-02-30' : new Date((stamp - (i === 99 ? -1 : ages[i] ?? i + 200)) * 86400000).toISOString().slice(0, 10),
            headline: i === 97 ? 'Warm up the garden with weatherproof lanterns for patios and pathways' : 'Outdoor lighting, made simple',
            primaryText: i === 97 ? 'Make the patio part of the evening. '.repeat(7).trim() : 'Light for the hours you spend outside.',
            destination: i === 97 ? leadUrl + '&utm_source=removed' : 'https://example.org/lighting?collection=outdoor',
            assets: type === 'Video' ? [{ type, url: video }] : [
              { type: 'Image', url: i % 2 === 0 ? first : second },
              ...(type === 'Carousel' ? [{ type: 'Image', url: first }] : []),
            ],
          };
        });
        const result = await collectFile({ input: { records, reportedCount: 54282 }, limit: 100,
          context: libraryContext(source), getStatus: async () => null, onProgress() {} });
        return result.id;
      }, { source: SOURCE, leadUrl, first: FIRST_PREVIEW, second: SECOND_PREVIEW, video: VIDEO_PREVIEW });

      const url = `chrome-extension://${id}/ui/analytics.html?view=top-ads&session=${sample}`;
      const screenshot = async (name) => {
        if (process.argv.includes('--top-ads-screenshots')) {
          await page.evaluate(() => scrollTo(0, 0));
          await page.screenshot({ path: join(root, 'docs/screenshots', `top-ads-${name}.png`), fullPage: name !== 'preview' });
        }
      };
      const rank = '.longevity-table tbody tr';
      const ages = () => page.$$eval(`${rank} .longevity-launch strong`, (cells) => cells.map((cell) => parseInt(cell.textContent)));
      const setAge = (name, value) => page.$eval(`[name=${name}]`, (node, value) => {
        node.value = value;
        node.dispatchEvent(new Event('input', { bubbles: true }));
        node.dispatchEvent(new Event('change', { bubbles: true }));
      }, value);
      const agesUI = () => page.evaluate(() => [document.querySelector('[name=minAge]').value,
        document.querySelector('[name=maxAge]').value, document.querySelector('#ageWindow').value]);
      await page.goto(url);
      await page.waitForSelector(rank);
      assert.equal(await page.$eval('#title', (node) => node.textContent), 'Top Ads');
      assert.match(await page.$eval('#report h2', (node) => node.textContent), /Ad Longevity Ranking/);
      assert.doesNotMatch(await page.$eval('#report', (node) => node.textContent), /Exact supplied creative matches|Emerging candidates|Reported repetition/);
      assert.deepEqual(await agesUI(), ['', '', 'all']);
      assert.deepEqual(await page.$$eval('input[name=minAge], input[name=maxAge]', (fields) => fields.map((field) => field.placeholder)), ['', '']);
      await setAge('maxAge', '14');
      assert.deepEqual(await agesUI(), ['', '14', 'custom']);
      await setAge('minAge', '0');
      assert.deepEqual(await agesUI(), ['0', '14', 'custom']);
      assert.equal(await page.$eval('#quickAges button:first-child', (node) => node.getAttribute('aria-pressed')), 'false');
      await page.click('#resetAge');
      assert.deepEqual(await agesUI(), ['', '', 'all']);
      assert.equal(await page.$eval('[name=active]', (node) => node.value), 'true');
      assert.equal(await page.$eval('[aria-label="Sort ads"]', (node) => node.value), 'longest');
      assert.equal((await sampleCounts(page))['Matching ads'], '96');
      assert.equal((await sampleCounts(page))['Collected ads'], '100');
      assert.equal((await ages()).length, 25);
      assert.equal((await ages())[0], 297);
      assert.equal(await page.$eval(`${rank} .destination a`, (node) => node.textContent), leadUrl);
      assert.equal(await page.$eval(`${rank} .destination a`, (node) => node.href), leadUrl);
      assert.equal(await page.$('video'), null);
      const dimensions = await page.$eval('.longevity', (node) => [node.offsetWidth, node.parentElement.offsetWidth]);
      assert.equal(dimensions[0], dimensions[1]);
      await page.waitForFunction(() => document.querySelector('.longevity-preview img')?.complete);
      await screenshot('light');
      await page.click(`${rank} .longevity-preview`);
      await page.waitForSelector('#creativePreview[open] img');
      assert.equal((await page.$$('#creativePreview img')).length, 1);
      assert.equal(await page.$eval('#creativePreview img', (node) => node.src), SECOND_PREVIEW);
      await screenshot('preview');
      await page.click('#creativePreview .preview-navigation button:last-child');
      assert.equal(await page.$eval('#creativePreview img', (node) => node.src), FIRST_PREVIEW);
      assert.match(await page.$eval('#creativePreview .preview-navigation', (node) => node.textContent), /Creative 2 of 2/);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#creativePreview').open && !document.querySelector('#creativePreview img'));
      assert.equal(requestedVideos.length, 0);
      await page.click(`${rank}:nth-child(2) .longevity-preview`);
      assert.equal(await page.$eval('#creativePreview video', (element) => element.preload), 'none');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#creativePreview video'));

      await page.evaluate(() => Object.defineProperty(navigator.clipboard, 'writeText', {
        configurable: true, value: async (text) => { window.copied = text; },
      }));
      await page.click(`${rank} .longevity-actions summary`);
      const values = await page.evaluate(async () => {
        const copied = [];
        for (const node of document.querySelectorAll('.longevity-table tbody tr:first-child .copy-fields button')) {
          node.click();
          await Promise.resolve();
          copied.push(window.copied);
        }
        return copied;
      });
      assert.equal(values[0], 'Warm up the garden with weatherproof lanterns for patios and pathways');
      assert.match(values[1], /Make the patio part/);
      assert.equal(values[2], leadUrl);
      assert.equal(values[3], '1122334455667797');
      const download = await page.evaluate(async () => {
        const createUrl = URL.createObjectURL;
        const click = HTMLAnchorElement.prototype.click;
        let data;
        let name;
        try {
          URL.createObjectURL = (blob) => { data = blob; return createUrl(blob); };
          HTMLAnchorElement.prototype.click = function () {
            if (this.download) name = this.download;
            else click.call(this);
          };
          [...document.querySelectorAll('#report button')].find((node) => node.textContent === 'Export matching CSV').click();
          const csv = await data.text();
          return { name, lines: csv.split('\r\n').length, first: csv.split('\r\n')[1] };
        } finally {
          URL.createObjectURL = createUrl;
          HTMLAnchorElement.prototype.click = click;
        }
      });
      assert.match(download.name, /meta-adops-top-ads-.+\.csv/);
      assert.equal(download.lines, 97);
      assert.match(download.first, /^"1122334455667797"/);

      await page.click('.longevity-pager button:last-child');
      assert.equal(await page.$eval(`${rank} td`, (node) => node.textContent), '26');
      assert.match(await page.$eval('.longevity-pager', (node) => node.textContent), /26–50 of 96.*Page 2 of 4/);
      await page.select('[aria-label="Ads per page"]', '50');
      assert.equal((await ages()).length, 50);
      await page.select('[aria-label="Ads per page"]', '100');
      assert.equal((await ages()).length, 96);
      await page.select('[aria-label="Ads per page"]', '25');
      await page.select('[aria-label="Sort ads"]', 'recent');
      assert.equal((await ages())[0], 0);
      await page.select('[aria-label="Sort ads"]', 'advertiser');
      assert.equal(await page.$eval(`${rank} td:nth-child(3)`, (node) => node.textContent), 'Ember & Field');
      await page.select('[aria-label="Sort ads"]', 'media');
      assert.equal(await page.$eval(`${rank} .longevity-creative .muted`, (node) => node.textContent), 'Carousel');
      await page.select('[aria-label="Sort ads"]', 'longest');

      const before = await page.$$eval('#quickAges button', (buttons) => buttons.map((node) => node.textContent));
      assert.equal(before[0], 'All ages (96)');
      assert.equal(before[1], '7+ days (95)');
      await page.select('#ageWindow', 'emerging');
      assert.deepEqual(await agesUI(), ['7', '13', 'emerging']);
      assert.deepEqual(await ages(), [13]);
      assert.deepEqual(await page.$$eval('#quickAges button', (buttons) => buttons.map((node) => node.textContent)), before);
      assert.match(await page.$eval('#ageWindow option:checked', (option) => option.textContent), /7–13 days\).*1 ad$/);
      await page.select('#theme', 'dark');
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      await screenshot('dark-filtered');
      await page.setViewport({ width: 430, height: 850 });
      await assertFitsViewport(page);
      const mobile = await page.$eval(rank, (row) => {
        const [, preview, brand, , , destination] = [...row.cells].map((cell) => cell.getBoundingClientRect());
        return { preview: preview.right, brandLeft: brand.left, brandWidth: brand.width, destination: destination.width, total: row.clientWidth };
      });
      assert.ok(mobile.brandLeft >= mobile.preview && mobile.brandWidth > 120, JSON.stringify(mobile));
      assert.ok(mobile.destination >= mobile.total - 2, JSON.stringify(mobile));
      await screenshot('narrow');
      await page.setViewport({ width: 1280, height: 900 });
      await page.select('#ageWindow', 'early');
      assert.deepEqual(await ages(), [20, 14]);
      await page.select('#ageWindow', 'sustained');
      assert.deepEqual(await ages(), [29, 21]);
      await setAge('maxAge', '21');
      assert.deepEqual(await ages(), [21]);
      assert.deepEqual(await agesUI(), ['21', '21', 'custom']);
      await setAge('maxAge', '20');
      assert.match(await page.$eval('#ageError', (node) => node.textContent), /at least the minimum/);
      assert.deepEqual(await ages(), [21]);
      await setAge('maxAge', '');
      assert.equal((await ages()).at(-1) >= 21, true);
      await page.click('#quickAges button:last-child');
      assert.deepEqual(await agesUI(), ['180', '', 'custom']);
      await page.select('#ageWindow', 'fresh');
      assert.deepEqual(await ages(), [0]);
      await page.select('[name=active]', 'any');
      assert.deepEqual(await ages(), [6, 0]);
      await page.select('#ageWindow', 'evergreen');
      assert.deepEqual(await agesUI(), ['90', '', 'evergreen']);
      await page.click('#quickAges button:first-child');
      assert.deepEqual(await agesUI(), ['', '', 'all']);
      assert.equal((await sampleCounts(page))['Matching ads'], '98');

      await page.select('#ageWindow', 'sustained');
      for (const view of ['overview', 'gallery', 'advertisers', 'copies', 'headlines', 'landing', 'trends', 'top-ads']) {
        await page.click(`#navigation a[href*="view=${view}"]`);
        assert.deepEqual(await agesUI(), ['21', '29', 'sustained']);
        assert.equal((await sampleCounts(page))['Matching ads'], '2', view);
      }
      await page.reload();
      await page.waitForSelector(rank);
      assert.deepEqual(await agesUI(), ['21', '29', 'sustained']);
      await page.goto(url + '&minAge=90');
      await page.waitForSelector(rank);
      assert.deepEqual(await agesUI(), ['90', '', 'evergreen']);
      await setAge('minAge', '999');
      assert.match(await page.$eval('#report .empty', (node) => node.textContent), /No ads with a valid reported launch date/);
      await screenshot('empty');
    });
  });

  await run('research database migration, persistence, cancellation and large-sample profiling', async () => {
    await withBrowser(async (browser) => {
      const { id } = await startExtension(browser);
      const page = await browser.newPage();

      const cdp = await page.createCDPSession();
      await cdp.send('Performance.enable');
      const snapshot = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics
        .map(({ name, value }) => [name, value]));
      await page.exposeFunction('readResearchTaskDuration', async () => (await snapshot()).TaskDuration);
      await page.goto(`chrome-extension://${id}/ui/options.html`);
      const measurements = await page.evaluate(async (url) => {
        const { libraryContext } = await import('../src/core/context.js');
        const { collectFile } = await import('../src/analytics/collector.js');
        const db = await import('../src/analytics/database.js');
        const { overview } = await import('../src/analytics/reports.js');
        const assert = (condition, message) => { if (!condition) throw new Error(message); };
        await new Promise((resolve, reject) => {
          const request = indexedDB.open('ad-library-research', 1);
          request.onupgradeneeded = () => {
            const old = request.result;
            old.createObjectStore('sessions', { keyPath: 'id' });
            old.createObjectStore('ads', { keyPath: 'id' }).createIndex('byAdvertiser', 'pageId');
            old.createObjectStore('advertisers', { keyPath: 'id' });
            const members = old.createObjectStore('memberships', { keyPath: ['sessionId', 'adId'] });
            members.createIndex('bySession', 'sessionId');
            members.createIndex('byAd', 'adId');
            old.createObjectStore('observations', { keyPath: ['sessionId', 'adId'] }).createIndex('bySession', 'sessionId');
          };
          request.onerror = () => reject(request.error);
          request.onsuccess = () => { request.result.close(); resolve(); };
        });
        const migrated = await db.openDatabase();
        assert(migrated.version === 2, 'schema was not upgraded');
        assert(migrated.transaction('observations').objectStore('observations').indexNames.contains('byAdvertiser'), 'migration index missing');
        const context = libraryContext(url);
        const brands = ['Evergreen Lighting', 'Ember & Field', 'Horizon Fixtures', 'Northline Home', 'Studio Sol'];
        const records = Array.from({ length: 1030 }, (_, index) => ({
          id: String(70000000 + index),
          pageId: String(890000 + index % brands.length),
          advertiser: brands[index % brands.length],
          active: index % 5 === 0 ? null : index % 3 !== 0,
          start: new Date(Date.now() - (index % 330) * 86400000).toISOString().slice(0, 10),
          mediaType: ['Image', 'Image', 'Video', 'Carousel', 'Mixed', 'Image', 'Other or unknown'][index % 7],
          platforms: index % 3 === 0 ? ['Facebook'] : ['Instagram', 'Facebook'],
          cta: ['Shop now', 'Learn more', 'Get offer'][index % 3],
          primaryText: ['Light for the hours you spend outside.', 'Make the patio part of the evening.',
            'Weather-ready lighting for everyday spaces.', 'Warm light, easy installation.', 'See the garden in a new light.'][index % 5],
          headline: ['Outdoor lighting, made simple', 'Lamps for the patio', 'Warm up the garden'][index % 3],
          destination: `https://example.org/outdoor-lighting?collection=${index % 4}`,
          repetition: index % 8 === 0 ? 3 : null,
        }));
        records.splice(3, 0, { ...records[0] });
        const samples = [];
        const measurements = [];
        for (const limit of [100, 500, 1000]) {
          let first;
          let times;
          let peak = performance.memory.usedJSHeapSize;
          const taskStart = await window.readResearchTaskDuration();
          const start = performance.now();
          const session = await collectFile({ input: { records, reportedCount: 54282 }, limit, context,
            getStatus: async () => null,
            onProgress: (_session, rows, timings) => {
              if (!first && rows.length) first = performance.now() - start;
              times = timings;
              peak = Math.max(peak, performance.memory.usedJSHeapSize);
            } });
          const end = performance.now();
          const taskEnd = await window.readResearchTaskDuration();
          const reading = performance.now();
          const data = await db.readSession(session.id);
          const read = performance.now();
          const stats = overview(data.rows);
          const calculated = performance.now();
          assert(stats.count === limit && session.status === 'completed', 'unique limit failed');
          samples.push(session.id);
          measurements.push({ limit, firstBatchMs: first, importMs: end - start, ...times,
            readMs: read - reading, analyticsMs: calculated - read, peakSampledHeapBytes: peak,
            importMainThreadMs: (taskEnd - taskStart) * 1000 });
        }
        const first = await db.readSession(samples[0]);
        const changed = await collectFile({ input: { records: [{ ...records[0], primaryText: 'Updated copy' }] },
          limit: 100, context, getStatus: async () => null, onProgress: () => {} });
        assert((await db.readSession(changed.id)).rows[0].ad.primaryText === 'Updated copy', 'changed copy missing');
        assert((await db.readSession(samples[0])).rows[0].ad.primaryText === first.rows[0].ad.primaryText, 'historical copy was overwritten');
        let checked = 0;
        const stopped = await collectFile({ input: { records }, limit: 500, context,
          getStatus: async () => checked++ < 1 ? null : { status: 'stopped', reason: 'test stop' }, onProgress() {} });
        assert(stopped.status === 'stopped' && stopped.count === 49, 'cancellation failed to retain the first batch');
        const interrupted = await collectFile({ input: { records }, limit: 100, context,
          getStatus: async () => ({ status: 'interrupted', reason: 'source tab closed' }), onProgress() {} });
        assert(interrupted.status === 'interrupted' && interrupted.count === 0, 'interrupted session status missing');
        const orphan = crypto.randomUUID();
        await db.createSession({ ...changed, id: orphan, status: 'collecting', count: 0 });
        assert((await db.listSessions()).find((entry) => entry.id === orphan).status === 'interrupted', 'orphaned run not recovered');

        await db.deleteSession(changed.id);
        assert(!(await db.readSession(changed.id)) && (await db.readSession(samples[1])).rows.length === 500, 'shared-ad deletion corrupts another session');
        const backup = await db.backupResearch();
        await db.clearResearch();
        assert((await db.listSessions()).length === 0, 'clear left research data');
        assert(await db.restoreResearch(backup) === backup.sessions.length, 'failed backup restore');
        assert(await db.restoreResearch(backup) === 0, 'duplicate restore');
        assert((await db.readSession(samples[2])).rows.length === 1000, 'restored dataset missing');
        return { measurements, samples };
      }, SOURCE);

      for (const [index, sessionId] of measurements.samples.entries()) {
        const t = Date.now();
        await page.goto(`chrome-extension://${id}/ui/analytics.html?session=${sessionId}`);
        await page.waitForSelector('.metrics');
        await page.evaluate(() => new Promise(requestAnimationFrame));
        measurements.measurements[index].dashboardReadyMs = Date.now() - t;
      }
      const topAdsMeasurements = [];
      for (const [index, sessionId] of measurements.samples.entries()) {
        const t = Date.now();
        await page.goto(`chrome-extension://${id}/ui/analytics.html?view=top-ads&session=${sessionId}`);
        await page.waitForSelector('#report table');
        await page.evaluate(() => new Promise(requestAnimationFrame));
        const readyMs = Date.now() - t;
        const renderedRows = (await page.$$('#report tbody tr')).length;
        assert.equal(renderedRows, 25);
        const heapBytes = (await snapshot()).JSHeapUsedSize;
        await page.select('#ageWindow', 'fresh');
        assert.match(await page.$eval('.longevity-pager', (node) => node.textContent), /Page 1/);
        topAdsMeasurements.push({ limit: measurements.measurements[index].limit, readyMs, renderedRows, heapBytes });
      }
      console.log('     synthetic Top Ads benchmark ' + JSON.stringify(topAdsMeasurements));
      await page.goto(`chrome-extension://${id}/ui/analytics.html?session=${measurements.samples.at(-1)}`);
      await page.waitForSelector('.metrics');
      const active = await snapshot();
      await delay(1000);
      const idle = await snapshot();
      console.log('     synthetic research benchmark ' + JSON.stringify({ measurements: measurements.measurements,
        dashboardHeapBytes: idle.JSHeapUsedSize,
        idleMainThreadMs: (idle.TaskDuration - active.TaskDuration) * 1000 }));
      // Appearance uses its legacy setting and is available before page content
      // on the next dashboard navigation.
      await page.select('#theme', 'dark');
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      await page.reload();
      await page.waitForSelector('.metrics');
      assert.equal(await page.$eval('html', (node) => getComputedStyle(node).colorScheme), 'dark');
      await page.select('#theme', 'light');
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
      if (process.argv.includes('--screenshots') || process.argv.includes('--top-ads-screenshots')) {
        await page.evaluate(async () => {
          const theme = document.querySelector('#theme');
          theme.value = 'light';
          theme.dispatchEvent(new Event('change'));
          await new Promise(requestAnimationFrame);
        });
        await page.screenshot({ path: join(root, 'docs/screenshots/research-light.png') });
        await page.evaluate(async () => {
          const theme = document.querySelector('#theme');
          theme.value = 'dark';
          theme.dispatchEvent(new Event('change'));
          await new Promise(requestAnimationFrame);
        });
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
        await page.screenshot({ path: join(root, 'docs/screenshots/research-dark.png') });
        await page.setViewport({ width: 560, height: 840 });
        await assertFitsViewport(page);
      }
    });
  });
}

async function assertFitsViewport(page) {
  const dimensions = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    const width = document.documentElement.clientWidth;
    const scrollWidth = document.documentElement.scrollWidth;
    return { width, scrollWidth, overflow: scrollWidth > width ? Array.from(document.body.querySelectorAll('*')).filter((node) =>
      node.getBoundingClientRect().right > width && !node.closest('.table-wrap, nav')).slice(0, 12).map((node) =>
      `${node.localName}${node.id ? '#' + node.id : ''}${typeof node.className === 'string' && node.className ? '.' + node.className.replaceAll(' ', '.') : ''}`) : [] };
  });
  assert.ok(dimensions.scrollWidth <= dimensions.width, JSON.stringify(dimensions));
}

function sampleCounts(page) {
  return page.$$eval('#sample .sample-counts > div', (pairs) => Object.fromEntries(pairs.map((pair) =>
    [pair.querySelector('dt').textContent, pair.querySelector('dd').textContent])));
}

export async function compareIdle({ withBrowser, startExtension, serveFixture, delay, root }) {
  const baseline = mkdtempSync(join(tmpdir(), 'amh-research-baseline-'));
  const archive = execFileSync('git', ['archive', '--format=zip', 'HEAD', 'extension'], { cwd: root });
  const files = await readZip(archive);
  const manifest = JSON.parse(new TextDecoder().decode(files.get('extension/manifest.json')));
  assert.equal(manifest.version, '1.8.2', 'Run the baseline comparison from the original v1.8.2 checkout.');
  try {
    for (const [path, bytes] of files) {
      const target = resolve(baseline, path);
      assert.ok(target.startsWith(resolve(baseline) + sep));
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, bytes);
    }
    async function measure(extension) {
      let sample;
      await withBrowser(async (browser) => {
        const { worker } = await startExtension(browser);
        await worker.evaluate(() => chrome.storage.session.set({ adsLibraryBuild: chrome.runtime.getManifest().version }));
        const page = await browser.newPage();
        await serveFixture(page, FIXTURE, SOURCE, { navHost: 'https://www.facebook.com/' });
        const cdp = await page.createCDPSession();
        await cdp.send('Performance.enable');
        const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics
          .map(({ name, value }) => [name, value]));
        await delay(750);
        const start = await metrics();
        let peak = start.JSHeapUsedSize;
        for (let i = 0; i < 3; i += 1) {
          await delay(1000);
          peak = Math.max(peak, (await metrics()).JSHeapUsedSize);
        }
        const end = await metrics();
        sample = { peakSampledHeapBytes: peak, mainThreadMs: 1000 * (end.TaskDuration - start.TaskDuration) };
      }, extension);
      return sample;
    }
    const before = await measure(join(baseline, 'extension'));
    const after = await measure();
    console.log('     synthetic fixture idle comparison ' + JSON.stringify({ before, after }));
  } finally {
    const path = resolve(baseline);
    if (path.startsWith(resolve(tmpdir()) + sep + 'amh-research-baseline-')) rmSync(path, { recursive: true, force: true });
  }
}
