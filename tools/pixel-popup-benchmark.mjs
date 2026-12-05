import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pixelFixture, pixelFixtureUrl } from './pixel-browser-test.mjs';

export async function comparePixelPopup({ root, withBrowser, startExtension, serveFixture, delay }, options = {}) {
  const output = options.output || join(root, 'analysis', 'pixel-release-verification');
  mkdirSync(output, { recursive: true });
  const baseline = options.baseline || process.env.AMH_PIXEL_BASELINE || join(output, 'baseline-v2.5.0');
  assert.equal(JSON.parse(readFileSync(join(baseline, 'manifest.json'), 'utf8')).version, options.baselineVersion || '2.5.0');
  const builds = options.preview ? { before: baseline, preview: options.preview, after: join(root, 'extension') }
    : { before: baseline, after: join(root, 'extension') };
  const labels = Object.keys(builds);
  const results = Object.fromEntries([...labels, 'idle'].map((label) => [label, []]));
  // Reverse the build order in the second round to limit sequential browser warmup bias.
  for (const label of [...labels, ...labels.toReversed()]) {
    await withBrowser(async (browser) => {
      const { worker, id } = await startExtension(browser);
      const source = await browser.newPage();
      await serveFixture(source, pixelFixture, pixelFixtureUrl, { navHost: 'https://www.facebook.com/',
        assets: { 'https://sc-static.net/scevent.min.js': { contentType: 'text/javascript', body: '' } } });
      const base = `chrome-extension://${id}/ui/`;
      const tab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0], pixelFixtureUrl);
      for (let sample = 0; sample < 7; sample += 1) {
        await source.reload({ waitUntil: 'load' });
        await source.bringToFront();
        const existing = new Set(browser.targets());
        const started = performance.now();
        const [target] = await Promise.all([
          browser.waitForTarget((target) => target.url() === base + 'popup.html' && !existing.has(target)),
          worker.evaluate(() => chrome.action.openPopup()),
        ]);
        const popup = await target.asPage();
        await popup.waitForSelector('#brandDisplay', { visible: true });
        const readyMs = performance.now() - started;
        const cdp = await popup.createCDPSession();
        const heap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
        await popup.waitForFunction(() => /^\d of [56] ad platforms detected$/.test(document.getElementById('trackingSummary')?.textContent));
        const pixelMs = performance.now() - started;
        const pixelsHeap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
        await cdp.detach();
        await popup.close();
        if (sample) results[label].push({ readyMs, heap, pixelMs, pixelsHeap });
      }
      const capture = await browser.newPage();
      await capture.setViewport({ width: 440, height: 550, deviceScaleFactor: 1 });
      await capture.goto(base + 'popup.html?navigation=1');
      await capture.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Choose a workspace');
      await capture.evaluate(async (tab) => {
        globalThis.injections = [];
        const native = chrome.scripting.executeScript.bind(chrome.scripting);
        chrome.scripting.executeScript = async (options) => {
          const t = performance.now();
          try { return await native(options); }
          finally { injections.push({ name: options.func.name, elapsedMs: performance.now() - t,
            resourcesOnly: options.args?.[1] === true }); }
        };
        (await import('./find-brand.js')).attachFindBrand(tab);
      }, tab);
      await capture.waitForSelector('#brandDisplay', { visible: true });
      await capture.waitForFunction(() => /^\d of [56] ad platforms detected$/.test(document.getElementById('trackingSummary')?.textContent));
      if (label === 'after' || options.baselineVersion === '2.6.0') {
        await capture.waitForFunction(() => !document.getElementById('trackingRescan')?.hasAttribute('aria-disabled'));
      }
      const injections = await capture.evaluate(() => injections);
      for (const theme of ['light', 'dark']) {
        await capture.evaluate((theme) => chrome.storage.local.set({ adLibraryTheme: theme }), theme);
        await capture.waitForFunction((theme) => document.documentElement.dataset.theme === theme, {}, theme);
        await capture.$$eval('.brand-mark img', (images) => Promise.all(images.map((image) => image.decode())));
        for (const width of [380, 440]) {
          await capture.setViewport({ width, height: 550 });
          await capture.screenshot({ path: join(output, `matched-${label}-${theme}-${width}.png`) });
        }
      }
      await capture.close();
      await worker.evaluate(() => {
        globalThis.idleCalls = [];
        for (const [owner, name] of [[chrome.tabs, 'create'], [chrome.scripting, 'executeScript'], [chrome.storage.local, 'set'],
          [chrome.storage.session, 'set'], [self, 'fetch']]) {
          const native = owner[name].bind(owner);
          owner[name] = (...args) => { idleCalls.push(name); return native(...args); };
        }
      });
      await delay(3000);
      const calls = await worker.evaluate(() => idleCalls);
      results.idle.push({ build: label, idleMs: 3000, calls, injections });
      assert.deepEqual(calls, [], 'No instrumented worker operations should run after popup close');
    }, builds[label]);
  }
  writeFileSync(join(output, 'pixel-popup-benchmark.json'), JSON.stringify(results, null, 2));
}
