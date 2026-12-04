import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { inspectPixels } from '../extension/src/brand/pixels.js';
import { inspectWebsite } from '../extension/src/brand/website.js';
import { socialProfile, websiteIdentity } from '../extension/src/brand/identity.js';
import { platformUrl } from '../extension/src/brand/platforms.js';

const source = 'https://store.example/';
const snapId = 'ec6da5b8-5bd8-4300-95b5-3bc828ada61e';
const domain = new URL(source).origin;
const dom = (contents, url = source) => new JSDOM(`<!doctype html>${contents}`, { url, runScripts: 'outside-only' });
const evaluate = (page, fn) => page.window.eval(`(${fn.toString()})`);
const ids = (scan, platform) => Array.from(scan.platforms[platform].ids);
const evidence = (scan, platform) => Array.from(scan.platforms[platform].evidence);
const scanWith = (html, resources = []) => {
  const page = dom(html);
  page.window.performance.getEntriesByType = () => resources.map((name) => ({ name }));
  for (const tag of ['fbq', 'ttq', 'snaptr', 'gtag', 'dataLayer']) Object.defineProperty(page.window, tag, {
    get() { assert.fail('The scan must not read or call page-world tracking objects'); },
  });
  const scan = evaluate(page, inspectPixels)(domain);
  page.window.close();
  return scan;
};

const scan = scanWith(`
  <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
  <script>window.fbq('init', '123456789012345'); fbq('init','123456789012345'); fbq('init', '987654321012345');
    ttq.load('C1D2E3F4G5H6I7J8K9L0'); window._linkedin_partner_id = '4422288';
    window._linkedin_data_partner_ids.push('5567788'); gtag('config','AW-183111222'); gtag('config', 'G-AX6U3W43QH');
    snaptr('init','${snapId}', {user_email:'private@example.com'});</script>
  <script src="https://www.googletagmanager.com/gtm.js?id=GTM-A1B2C3"></script>
  <noscript><img src="https://www.facebook.com/tr?id=111111111111111&amp;ev=PageView"/></noscript>`, [
  'https://www.facebook.com/tr/?id=123456789012345&ev=PageView&ud[em]=hashedemail&ph=15555555555',
  'https://www.facebook.com/tr/?id=123456789012345&ev=private123456789',
  'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=C1D2E3F4G5H6I7J8K9L0',
  'https://px.ads.linkedin.com/collect/?pid=4422288',
  'https://www.googleadservices.com/pagead/conversion/183111222/?label=ignored',
  `https://tr.snapchat.com/p?id=${snapId}&ev=PAGE_VIEW`,
]);
assert.deepEqual(ids(scan, 'meta').sort(), ['111111111111111', '123456789012345', '987654321012345']);
assert.deepEqual(ids(scan, 'tiktok'), ['C1D2E3F4G5H6I7J8K9L0']);
assert.deepEqual(ids(scan, 'linkedin').sort(), ['4422288', '5567788']);
assert.deepEqual(ids(scan, 'google'), ['AW-183111222']);
assert.deepEqual(ids(scan, 'snapchat'), [snapId]);
assert.deepEqual(ids(scan, 'ga4'), ['G-AX6U3W43QH']);
assert.deepEqual(ids(scan, 'gtm'), ['GTM-A1B2C3']);
assert.deepEqual(Array.from(scan.platforms.meta.events), ['pageview']);
assert.ok(evidence(scan, 'meta').includes('request'));
assert.ok(evidence(scan, 'snapchat').includes('request'));
assert.doesNotMatch(JSON.stringify(scan), /https:|hashedemail|private123456789|private@example|15555555555|user_email/);

const sparse = scanWith(`<script src="https://sc-static.net/scevent.min.js"></script>
  <script src="https://www.googletagmanager.com/gtag/js?id=G-H93M7D6H1"></script>
  <script src="https://www.googletagmanager.com/gtm.js?id=GTM-0A1B2C"></script>
  <script type="text/plain" data-cookieconsent="marketing">fbq('init', '123456789');</script>
  <script>const demo = "window.fbq('init','999999999');"; // gtag('config','AW-123456')
    // snaptr('init', '${snapId}')
    function test() { ttq.load(custom); }</script>
  <script type="application/json">{"note":"ttq.load('C1D2E3F4G5H6I7J8K9L0')"}</script>
  <img src="https://facebook.com.invalid/tr/?id=888888888">
  <script src="https://connect.facebook.net.invalid/en_US/fbevents.js"></script>`, [
  'https://analytics.tiktok.com.attacker.example/api/v2/pixel',
  'https://www.facebook.com/other/?id=777777777',
  'https://www.google.com/search?q=AW-123456',
  'https://www.googleadservices.com.evil/pagead/conversion/183111222/',
]);
assert.deepEqual(evidence(sparse, 'meta'), ['deferred']);
assert.deepEqual(ids(sparse, 'meta'), ['123456789']);
assert.deepEqual(evidence(sparse, 'google'), []);
assert.deepEqual(evidence(sparse, 'snapchat'), ['loader']);
assert.deepEqual(evidence(sparse, 'tiktok'), []);
assert.ok(evidence(sparse, 'gtm').includes('configuration'));
assert.deepEqual(evidence(scanWith('<p>No tags</p>'), 'meta'), []);
assert.deepEqual(evidence(scanWith("<script>fbq('init', id);</script>"), 'meta'), ['initializer']);
assert.deepEqual(evidence(scanWith('<script type="text/plain" data-cookieconsent="marketing" src="https://www.googletagmanager.com/gtag/js?id=AW-123456789"></script>'), 'google'), ['deferred']);
assert.deepEqual(ids(scanWith("<script>gtag('event', 'conversion', {'send_to': 'AW-123456789/private-label'});</script>"), 'google'), ['AW-123456789']);

const framed = dom('<iframe></iframe><iframe id="blocked" sandbox></iframe>');
framed.window.performance.getEntriesByType = () => [];
const inner = framed.window.document.querySelector('iframe').contentDocument;
inner.defaultView.performance.getEntriesByType = () => [{ name: 'https://analytics.tiktok.com/api/v2/pixel?pixel_code=C1D2E3F4G5H6I7J8K9L0' }];
Object.defineProperty(framed.window.document.getElementById('blocked'), 'contentDocument', { value: null });
const scanFrames = evaluate(framed, inspectPixels);
assert.equal(scanFrames(domain).inaccessibleFrames, true);
assert.deepEqual(evidence(scanFrames(domain, true), 'tiktok'), ['request']);
assert.equal(scanFrames('https://unrelated.example/').unavailable, true);
framed.window.close();

function brandName(html, url) {
  const page = dom(html, url);
  const identity = websiteIdentity(evaluate(page, inspectWebsite)());
  page.window.close();
  return identity.brandName;
}
assert.equal(brandName('<title>Explain Ad Library Extension</title>', 'https://chatgpt.com/c/conversation'), 'ChatGPT');
assert.equal(brandName('<title>Order Classic Frame</title><meta property="og:site_name" content="Frame Shop">' +
  '<script type="application/ld+json">{"@type":"Product","name":"Classic Frame","brand":{"@type":"Brand","name":"Frame Manufacturer"}}</script>',
  'https://frame-shop.example/products/frame'), 'Frame Shop');
assert.equal(brandName('<title>Election filing explained</title><script type="application/ld+json">' +
  '{"@type":"NewsArticle","publisher":{"@type":"Organization","name":"City Press"}}</script>', 'https://citypress.example/news/article'), 'City Press');
assert.equal(brandName('<title>Welcome | Made Simple</title><meta name="application-name" content="Made Simple">', 'https://made-simple.example/'), 'Made Simple');
assert.equal(brandName('<title>Unrelated Article</title><a href="https://www.snapchat.com/add/wrongprofile">Snapchat</a>', 'https://studio.example/'), 'Studio');
assert.equal(socialProfile('https://www.snapchat.com/add/digital-shop?share=remove').handle, 'digital-shop');
assert.equal(socialProfile('https://www.snapchat.com/@digital-shop').url, 'https://www.snapchat.com/add/digital-shop');
assert.equal(socialProfile('https://www.snapchat.com.invalid/add/fakebrand'), null);
assert.equal(platformUrl('snapchat', { query: 'Brand & Co', country: 'FR', range: { from: '2026-01-01' } }), 'https://adsgallery.snap.com/?advertiser=Brand+%26+Co');
assert.equal(platformUrl('snapchat', { query: 'Ignored', base: true }), 'https://adsgallery.snap.com/');
console.log('ok   advertising tags, benign false positives, privacy, frame limits, brand priority and Snapchat adapters');
