// Development-only replay of saved public HTML. No storefront code or tracking
// resources run. uBO Lite is installed only in its corresponding test profiles.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { inspectPixels } from '../extension/src/brand/pixels.js';

const storefronts = [
  ['nutrifactor', 'https://nutrifactor.com.pk/', '583645616123545', 'D2VT0J3C77UEPCPINF90'],
  ['aceblend', 'https://aceblend.com/', '694903691572289'],
  ['brumano', 'https://shopbrumano.com/', '545412193628003'],
];

export async function replayStorefronts({ root, withBrowser, serveFixture, until }) {
  const folder = join(root, 'analysis', 'pixel-release-verification');
  const baselineModule = join(folder, 'baseline-v2.5.0', 'src', 'brand', 'pixels.js');
  const { inspectPixels: before } = await import(pathToFileURL(baselineModule).href);
  const blocker = join(folder, 'ubol');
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
      for (const [name, url, metaId, tiktokId] of storefronts) {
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
        assert.ok(meta.ids.includes(metaId) && meta.evidence.includes('shopify'), name + ' Meta configuration');
        if (tiktokId) assert.ok(tiktok.ids.includes(tiktokId) && tiktok.evidence.includes('shopify'), name + ' TikTok configuration');
        const record = { mode, name, beforeMeta: prior.platforms.meta.ids, beforeTikTok: prior.platforms.tiktok.ids,
          meta: meta.ids, tiktok: tiktok.ids, metaEvidence: meta.evidence, tiktokEvidence: tiktok.evidence };
        summaries.push(record);
        console.log('     ' + JSON.stringify(record));
        await source.close();
      }
    });
  }
  writeFileSync(join(folder, 'storefront-replay.json'), JSON.stringify(summaries, null, 2));
}
