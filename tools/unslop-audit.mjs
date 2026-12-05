import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareUI } from './ui-release-audit.mjs';
import { comparePixelPopup } from './pixel-popup-benchmark.mjs';

const meta = "fbq('init','583645616123545');";
const tiktok = "ttq.load('D2VT0J3C77UEPCPINF90');";
const sites = {
  nutri: meta + tiktok,
  one: meta,
  six: meta + tiktok + "window._linkedin_partner_id='4422288';gtag('config','AW-183111222');" +
    "snaptr('init','ec6da5b8-5bd8-4300-95b5-3bc828ada61e');twq('config','abc12');",
  details: meta + "fbq('init','543210987654321');" + tiktok + "gtag('config','G-AX6U3W43QH');",
  incomplete: meta,
  empty: '', loading: '', unavailable: '', noId: '', disabled: '',
};

const measurements = async (popup) => popup.evaluate(() => {
  const main = document.querySelector('main');
  const rect = (selector) => {
    const node = document.querySelector(selector);
    const box = node?.getBoundingClientRect();
    return box ? { top: Math.round(box.top), bottom: Math.round(box.bottom), height: Math.round(box.height) } : null;
  };
  const buttons = [...document.querySelectorAll('.brand-open')].filter((button) => button.offsetWidth);
  return {
    width: main.clientWidth, scrollWidth: main.scrollWidth, contentHeight: main.scrollHeight,
    identity: rect('.brand-card'), detected: rect('#brandDetected'), undetected: rect('#brandUndetected'),
    details: rect('#trackingDetails'), discovery: rect('.brand-deep'),
    visibleOpenColumns: [...new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().left)))],
  };
});

export async function captureUnslop(context) {
  const { root, withBrowser, startExtension, serveFixture } = context;
  const output = join(root, 'analysis', 'unslop-preview');
  const baseline = join(root, 'analysis', 'pixel-release-verification', 'github-download-v2.6.0', 'unpacked');
  if (process.argv.includes('--unslop-benchmark')) {
    return comparePixelPopup(context, { output: join(output, 'perf'), baseline, baselineVersion: '2.6.0' });
  }
  const label = process.argv.includes('--unslop-before') ? 'before' : process.argv.includes('--unslop-final') ? 'final' : 'preview';
  const extension = label === 'before' ? baseline : join(root, 'extension');
  const folder = label === 'final' ? join(root, 'analysis', 'google-ads-verification', 'final-ui') : join(output, label);
  mkdirSync(folder, { recursive: true });
  await compareUI(context, { output: folder, builds: [[label, extension]], measurePopup: false });
  const geometry = {};
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    const base = `chrome-extension://${id}/ui/`;
    for (const theme of ['light', 'dark']) {
      await worker.evaluate((value) => chrome.storage.local.set({ adLibraryTheme: value }), theme);
      for (const [scene, code] of Object.entries(sites)) {
        await worker.evaluate((value) => chrome.storage.sync.set({ findBrandPixels: value }), scene !== 'disabled');
        const url = 'https://www.facebook.com/fixture-unslop-' + scene;
        const source = await browser.newPage();
        const name = ['six', 'details'].includes(scene) ?
          'Nutrifactor Professional Wellness and Nutrition Research' : 'Nutrifactor';
        const preamble = 'window.fbq=window.gtag=window.snaptr=window.twq=function(){};window.ttq={load(){}};';
        const markup = `<!doctype html><title>${name}</title><meta property="og:site_name" content="${name}">
          <link rel="icon" href="/fixture-unslop-favicon.svg">
          <script>${preamble}${code}</script>
          ${scene === 'details' ? '<script src="https://sc-static.net/scevent.min.js"></script><noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-A1B2C3"></iframe></noscript>' : ''}
          ${scene === 'incomplete' ? '<iframe sandbox src="https://fixtures.example/unavailable"></iframe>' : ''}
          <footer><a href="https://x.com/nutrifactor">Profile</a></footer>`;
        await serveFixture(source, markup, url, { navHost: 'https://www.facebook.com/', assets: {
          'https://sc-static.net/scevent.min.js': { body: '', contentType: 'text/javascript' },
          'https://www.facebook.com/fixture-unslop-favicon.svg': { contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#22664b"/><path fill="white" d="M4 12V4h2l4 5V4h2v8h-2L6 7v5z"/></svg>' },
        } });
        const tab = await worker.evaluate(async (address) => (await chrome.tabs.query({ url: address }))[0], url);
        const popup = await browser.newPage();
        await popup.setViewport({ width: 440, height: 550, deviceScaleFactor: 1 });
        await popup.goto(base + 'popup.html?navigation=1');
        await popup.waitForFunction((appearance) => document.documentElement.dataset.theme === appearance, {}, theme);
        await popup.evaluate(async ({ tab, scene }) => {
          const send = chrome.runtime.sendMessage.bind(chrome.runtime);
          chrome.runtime.sendMessage = (message, ...rest) => {
            if (message.action !== 'findBrandPixelScan') return send(message, ...rest);
            if (scene === 'loading') return new Promise(() => {});
            if (scene === 'unavailable') return Promise.resolve({ unavailable: true });
            if (scene === 'noId') {
              const platforms = Object.fromEntries(['meta', 'tiktok', 'linkedin', 'google', 'snapchat', 'x', 'ga4', 'gtm']
                .map((key) => [key, { ids: [], evidence: [], events: [] }]));
              platforms.meta.evidence.push('request');
              platforms.meta.events.push('pageview');
              return Promise.resolve({ platforms });
            }
            return send(message, ...rest);
          };
          (await import('./find-brand.js')).attachFindBrand(tab, scene !== 'disabled');
        }, { tab, scene });
        if (scene === 'loading') await popup.waitForFunction(() => /Detecting/.test(document.querySelector('#brandPixelStatus')?.textContent));
        else if (scene === 'disabled') await popup.waitForSelector('#brandDisplay', { visible: true });
        else await popup.waitForFunction(() => /platforms detected|Unable to inspect/.test(document.querySelector('#trackingSummary')?.textContent));
        await popup.$$eval('#platforms img', (images) => Promise.all(images.map((image) => image.decode())));
        const capture = async (name, width = 440) => {
          await popup.setViewport({ width, height: 550, deviceScaleFactor: 1 });
          const layout = await measurements(popup);
          assert.ok(layout.scrollWidth <= layout.width, name + ' horizontal overflow');
          assert.ok(layout.visibleOpenColumns.length <= 1, name + ' launch alignment');
          geometry[`${theme}-${name}-${width}`] = layout;
          await popup.screenshot({ path: join(folder, `${theme}-${name}-${width}.png`) });
        };
        await capture(scene);
        if (['nutri', 'six'].includes(scene)) await capture(scene, 380);
        if (scene === 'nutri') {
          assert.deepEqual(await popup.$$eval('#brandDetectedRows code', (nodes) => nodes.map((node) => node.textContent)),
            ['583645616123545', 'D2VT0J3C77UEPCPINF90']);
          assert.equal(await popup.$eval('#brandUndetected', (details) => details.open), false);
          await popup.click('#brandUndetected summary');
          await capture('not-detected-expanded');
          await popup.click('#brandUndetected summary');
          await popup.click('#brandFilters summary');
          await popup.$eval('#country', (field) => field.scrollIntoView({ block: 'center' }));
          await capture('meta-filters');
        }
        if (scene === 'details' || scene === 'incomplete') {
          await popup.click('#trackingDetails summary');
          await popup.$eval('#trackingEvidence', (section) => section.scrollIntoView({ block: 'start' }));
          await capture(scene === 'details' ? 'tracking-details' : 'inspection-note');
        }
        if (scene === 'six') {
          const menu = '[aria-label="TikTok options"]';
          await popup.focus(menu);
          await popup.keyboard.press('Enter');
          await popup.waitForSelector('#brand-menu-tiktok:popover-open');
          await capture('overflow');
          await popup.keyboard.press('Escape');
          await popup.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'TikTok options');
        }
        if (scene === 'details') {
          await worker.evaluate(async () => chrome.storage.local.set({ brandAdvertiserMappings: {
            'facebook.com': { advertisers: [{ id: '7452100', name: 'Nutrifactor Official Store', relationship: 'associated' },
              { id: '7452101', name: 'Nutrifactor Wellness', relationship: 'promoter' }] },
          } }));
          await popup.click('#brandOtherTools');
          await popup.click('#findBrandAds');
          await popup.waitForSelector('#results article');
          await popup.click('#results article details summary');
          await popup.$eval('#results', (section) => section.scrollIntoView({ block: 'start' }));
          await capture('discovery-evidence');
          await worker.evaluate(() => chrome.storage.local.remove('brandAdvertiserMappings'));
        }
        await popup.close();
        await source.close();
      }
    }
  }, extension);
  writeFileSync(join(folder, 'geometry.json'), JSON.stringify(geometry, null, 2));
}
