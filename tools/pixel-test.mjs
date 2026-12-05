import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { inspectPixels, inspectPixelRuntime } from '../extension/src/brand/pixels.js';
import { inspectWebsite } from '../extension/src/brand/website.js';
import { socialProfile, websiteIdentity } from '../extension/src/brand/identity.js';
import { platformUrl, pixelState } from '../extension/src/brand/platforms.js';
import { nativeShopifyApps, nativeShopifyIds, shopifyPixelApp, shopifyPixelMarkup } from './fixtures/shopify-native-pixels.mjs';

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

const configuredGoogle = scanWith(`
  <script>const ads = 'AW-410000001'; gtag('config', ads);
    window.dataLayer.push(["config", "AW-410000002"]);
    gtag('event', 'purchase', { value: { nested: true }, 'send_to': ['AW-410000003/label', ads, 'G-TEST1234'] });
    dataLayer.push(['event', 'conversion', { 'send_to': 'AW-410000004/label' }]);
  </script>
  <script type="text/plain" data-cookieconsent="marketing">gtag('config', 'AW-410000005');</script>`);
assert.deepEqual(ids(configuredGoogle, 'google'), ['AW-410000001', 'AW-410000002', 'AW-410000003', 'AW-410000004', 'AW-410000005']);
assert.deepEqual(evidence(configuredGoogle, 'google'), ['initialization', 'deferred']);
assert.doesNotMatch(JSON.stringify(configuredGoogle), /purchase|\/label/);
const notAds = scanWith(`<p>AW-410000010</p>
  <script src="https://www.googletagmanager.com/gtm.js?id=GTM-TEST123"></script>
  <script src="https://www.googletagmanager.com/gtag/js?id=GT-TEST123"></script>
  <script>gtag('config', 'G-TEST1234'); gtag('set', 'AW-410000010');
    gtag('config', 'AW-410000010' + unknown);
    gtag('event', 'conversion', { customer: { send_to: 'AW-410000012' }, note: "send_to: 'AW-410000013'" });
    const docs = "gtag('config', 'AW-410000014')"; // gtag('config', 'AW-410000015')
    notdataLayer.push(['config', 'AW-410000016']);
  </script>`, ['https://www.google-analytics.com/g/collect?tid=AW-410000017']);
assert.deepEqual(ids(notAds, 'google'), []);
assert.deepEqual(ids(notAds, 'ga4'), ['G-TEST1234']);
assert.deepEqual(ids(notAds, 'gtm'), ['GTM-TEST123']);
assert.deepEqual(ids(notAds, 'googleTag'), ['GT-TEST123']);

const regressionMeta = '583645616123545';
const regressionTikTok = 'D2VT0J3C77UEPCPINF90';
const shopifyRecords = [
  { type: 'APP', apiClientId: 4383523, configuration: JSON.stringify({ pixelCode: regressionTikTok }) },
  { type: 'APP', apiClientId: 2329312, configuration: JSON.stringify({ pixel_id: regressionMeta, pixel_type: 'facebook_pixel' }) },
  { type: 'APP', apiClientId: 123, configuration: JSON.stringify({ pixelCode: 'C1D2E3F4G5H6I7J8K9L0' }) },
  { type: 'APP', apiClientId: 1780363, configuration: JSON.stringify({ config: JSON.stringify({
    google_tag_ids: ['AW-410000001', 'G-TEST1234', 'GT-TEST123', 'AW-410000002', 'AW-410000001', 'GTM-TEST123'],
    unrelated: 'AW-410000006',
  }) }) },
  { type: 'APP', apiClientId: 123, configuration: JSON.stringify({ config: '{"google_tag_ids":["AW-410000007"]}' }) },
  { type: 'CUSTOM', apiClientId: 1780363, configuration: JSON.stringify({ config: '{"google_tag_ids":["AW-410000008"]}' }) },
];
// Redacted shape of the public storefront bootstrap, with no runtime or loaded trackers.
const configMarkup = `<script>(function(){const wpmLoader = function(){};
  window.webPixelsManager.init(config); /* web-pixels-manager */
  const config = {webPixelsConfigList: ${JSON.stringify(shopifyRecords)}};
})();</script>`;
const deferredShopify = scanWith(configMarkup + '<script>const unrelated = 1;</script>'.repeat(150));
assert.deepEqual(ids(deferredShopify, 'meta'), [regressionMeta]);
assert.deepEqual(ids(deferredShopify, 'tiktok'), [regressionTikTok]);
assert.deepEqual(evidence(deferredShopify, 'meta'), ['shopify']);
assert.deepEqual(ids(deferredShopify, 'google'), ['AW-410000001', 'AW-410000002']);
assert.deepEqual(evidence(deferredShopify, 'google'), ['shopify']);
assert.deepEqual(ids(deferredShopify, 'ga4'), ['G-TEST1234']);
assert.deepEqual(ids(deferredShopify, 'googleTag'), ['GT-TEST123']);
assert.deepEqual(ids(deferredShopify, 'gtm'), []);
assert.equal(pixelState(deferredShopify.platforms.tiktok), 'detected');
assert.deepEqual(ids(scanWith('<script>const other = ' + JSON.stringify(shopifyRecords) + ';</script>'), 'tiktok'), []);
assert.deepEqual(ids(scanWith('<script>const other = ' + JSON.stringify(shopifyRecords) + ';</script>'), 'google'), []);
assert.equal(pixelState(scanWith('<script src="https://analytics.tiktok.com/i18n/pixel/events.js"></script>').platforms.tiktok), 'possible');
assert.equal(pixelState(scanWith('<main>No evidence is exposed</main>').platforms.tiktok), 'absent');

const nativeShopify = scanWith(shopifyPixelMarkup());
for (const [platform, expected] of Object.entries(nativeShopifyIds)) {
  assert.deepEqual(ids(nativeShopify, platform), [expected]);
  assert.deepEqual(evidence(nativeShopify, platform), ['shopify']);
  assert.equal(nativeShopify.platforms[platform].events.length, 0);
}
assert.doesNotMatch(JSON.stringify(nativeShopify), /fixture-not-exported|action_label|apiClientId/);

const nestedShopify = scanWith(shopifyPixelMarkup([
  { ...shopifyPixelApp(2556259, { pixelId: nativeShopifyIds.snapchat }), configuration: '{malformed' },
  shopifyPixelApp(9999, { pixelId: snapId }),
  { ...shopifyPixelApp(2556259, { pixelId: snapId }, 'LAX'), type: 'CUSTOM' },
  shopifyPixelApp(9999, { pixel_type: 'facebook_pixel', pixel_id: '12345678901234' }),
  { ...shopifyPixelApp('2556259', { pixelId: nativeShopifyIds.snapchat.toUpperCase() }, 'LAX'),
    configuration: JSON.stringify(JSON.stringify({ pixelId: nativeShopifyIds.snapchat.toUpperCase() })) },
  shopifyPixelApp(2556259, { pixelId: snapId }),
  { ...shopifyPixelApp(1780363, {}), configuration: {
    config: JSON.stringify(JSON.stringify({ google_tag_ids: ['MC-TESTTAG01'], gtag_events: [
      { type: 'purchase', action_label: 'AW-410000030/local-label' },
      { type: 'purchase', action_label: ['MC-TESTTAG02', 'not-MC-FAKE1'] },
      { type: 'purchase', unrelated: 'MC-FAKE2' },
    ] })),
  } },
], { quoted: true }) + `<script>snaptr('init', '${snapId}');</script>`);
assert.deepEqual(ids(nestedShopify, 'snapchat'), [nativeShopifyIds.snapchat, snapId]);
assert.deepEqual(evidence(nestedShopify, 'snapchat'), ['shopify', 'initialization']);
assert.deepEqual(ids(nestedShopify, 'meta'), []);
assert.deepEqual(ids(nestedShopify, 'google'), ['AW-410000030']);
assert.deepEqual(ids(nestedShopify, 'merchantCenter'), ['MC-TESTTAG01', 'MC-TESTTAG02']);
assert.equal(nestedShopify.incomplete, true);
const ordinary = scanWith(shopifyPixelMarkup([nativeShopifyApps[3]]).replace('"type":"APP"', '"type":APP') +
  `<script>const unrelated = '${nativeShopifyIds.snapchat}'; gtag('config','MC-TESTTAG01'); fbq('init','123456789');</script>`);
assert.deepEqual(ids(ordinary, 'snapchat'), []);
assert.deepEqual(ids(ordinary, 'merchantCenter'), []);
assert.deepEqual(ids(ordinary, 'meta'), ['123456789']);
assert.equal(ordinary.incomplete, true);

const variables = scanWith(`<script>
  const first = '${regressionMeta}'; const second = '${regressionTikTok}';
  window.fbq('init', first); fbq.queue.push(['init', first]); ttq.load(second);
  twq('config','abc12'); twq.queue.push(['init','bc123']); twq('event','tw-abc12-10001');
  twttr.conversion.trackPid('cd234');
</script>`);
assert.deepEqual(ids(variables, 'meta'), [regressionMeta]);
assert.deepEqual(ids(variables, 'tiktok'), [regressionTikTok]);
assert.deepEqual(ids(variables, 'x'), ['abc12', 'bc123', 'cd234']);
const long = scanWith(`<script>/* ${'a'.repeat(20000)} */\nfbq('init','${regressionMeta}');</script>`);
assert.deepEqual(ids(long, 'meta'), [regressionMeta]);
const oldTiming = scanWith('', ['https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + regressionTikTok,
  ...Array.from({ length: 350 }, (_, i) => 'https://example.com/item/' + i)]);
assert.deepEqual(ids(oldTiming, 'tiktok'), [regressionTikTok]);
const xTiming = scanWith('<a href="https://twitter.com/intent/tweet">Share</a>', [
  'https://analytics.twitter.com/i/adsct?txn_id=abc12&event_id=tw-abc12-12345',
  'https://analytics.twitter.com/i/adsct?event_id=tw-abc12-12345',
  'https://analytics.twitter.com/other?txn_id=xyz98', 'https://analytics.twitter.com.invalid/i/adsct?txn_id=xyz98',
  'https://static.ads-twitter.com/oct.js',
]);
assert.deepEqual(ids(xTiming, 'x'), ['abc12']);
assert.deepEqual(evidence(xTiming, 'x').sort(), ['loader', 'request']);
assert.deepEqual(evidence(scanWith('<script src="https://platform.twitter.com/widgets.js"></script>'), 'x'), []);

const runtime = dom('<main>Runtime evidence</main>');
runtime.window.fbq = { queue: [['init', regressionMeta, { private: 'never-read' }]] };
runtime.window.TiktokAnalyticsObject = 'recognizedAlias';
runtime.window.recognizedAlias = { _i: { [regressionTikTok]: [] } };
runtime.window.twq = { queue: [['config', 'abc12'], ['init', 'abc12'], ['event', 'tw-abc12-12345']] };
Object.defineProperty(runtime.window.fbq.queue[0], '2', { get() { assert.fail('Runtime inspection read an event payload'); } });
Object.defineProperty(runtime.window, 'ttq', { get() { assert.fail('Runtime inspection invoked a tagged getter'); } });
let customerReads = 0;
const options = { send_to: ['AW-410000002/label', 'AW-410000003', 'GT-TEST123', ' AW-410000004', 'AW-410000005/label/extra'] };
Object.defineProperty(options, 'customer', { get() { customerReads += 1; } });
const accessor = Object.defineProperty({}, 'send_to', { get() { customerReads += 1; } });
runtime.window.dataLayer = [runtime.window.eval("(function () { return arguments; })('config', 'AW-410000001')"),
  ['config', 'G-TEST1234'], ['config', 'GT-TEST123'], ['event', 'purchase', options], ['event', 'conversion', accessor],
  ['config', 'GTM-TEST123'], ['set', 'AW-410000007'], { send_to: 'AW-410000008' }];
Object.defineProperty(runtime.window.dataLayer[0], '2', { get() { customerReads += 1; } });
Object.defineProperty(runtime.window, 'gtag', { get() { customerReads += 1; } });
const runtimeResult = evaluate(runtime, inspectPixelRuntime)(domain);
assert.deepEqual(JSON.parse(JSON.stringify(runtimeResult)), { meta: [regressionMeta], tiktok: [regressionTikTok], x: ['abc12'],
  google: ['AW-410000001', 'AW-410000002', 'AW-410000003'], ga4: ['G-TEST1234'], googleTag: ['GT-TEST123'] });
assert.equal(customerReads, 0);
delete runtime.window.dataLayer;
Object.defineProperty(runtime.window, 'dataLayer', { get() { customerReads += 1; } });
assert.deepEqual(Array.from(evaluate(runtime, inspectPixelRuntime)(domain).google), []);
assert.equal(customerReads, 0);
runtime.window.close();
assert.deepEqual(socialProfile('https://twitter.com/northwind?ref=fixture'), {
  platform: 'X', handle: 'northwind', url: 'https://x.com/northwind',
});
for (const path of ['/home', '/intent/tweet', '/search', '/hashtag/Foo', '/somebody/status/123', '/login']) {
  assert.equal(socialProfile('https://x.com' + path), null);
}
assert.equal(platformUrl('x', { query: '@northwind', country: 'DE' }), 'https://ads.x.com/ads-repository');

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
