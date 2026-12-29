import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { inspectWebsite } from '../extension/src/brand/website.js';
import { websiteIdentity, quickMetaIdentity, rankAdvertisers, discoveryTerms, destinationHost } from '../extension/src/brand/identity.js';
import { dateRange, domainMatches, platformUrl } from '../extension/src/brand/platforms.js';
import { cleanMapping } from '../extension/src/brand/store.js';
import { discover } from '../extension/src/brand/discovery.js';
import { discoveryPort, ownsDiscoveryLocation, registerBrandTabs } from '../extension/src/brand/tabs.js';
import { panelLifetime } from '../extension/ui/panel-lifetime.js';
import { scriptReferences, scriptResourceProblem } from './extension-assets.mjs';

// Synthetic advertiser identities. These numbers do not represent verified live Pages.
const html = new JSDOM(`<!doctype html><title>Localized title</title>
  <link rel="canonical" href="https://www.nutrifactor.example/">
  <meta property="og:site_name" content="Nutrifactor">
  <script type="application/ld+json">{"@graph":[{"@type":"Organization","legalName":"Nutrition Labs",
    "alternateName":"NF Wellness","sameAs":["https://www.instagram.com/nutrifactor","https://www.facebook.com/nutrifactor"]},
    {"@type":"Product","name":"Bzolve Chewables"}]}</script>
  <footer><a href="https://www.facebook.com/profile.php?id=7000001">Careers</a>
  <a href="https://www.facebook.com/nutrifactor">Facebook</a>
  <a href="https://www.facebook.com/sharer/sharer.php?u=secret">Share</a>
  <a href="https://www.instagram.com/nutrifactor">Instagram</a>
  <a href="https://www.tiktok.com/@nutrifactor">TikTok</a>
  <a href="https://www.linkedin.com/company/nutrifactor/">LinkedIn</a>
  <a href="https://www.youtube.com/@nutrifactor">YouTube</a></footer>`, { url: 'https://shop.nutrifactor.example/product?private=1', runScripts: 'outside-only' });
const inspect = html.window.eval('(' + inspectWebsite.toString() + ')');
const identity = websiteIdentity(inspect());
assert.equal(identity.website, 'shop.nutrifactor.example');
assert.equal(identity.canonical, 'nutrifactor.example');
assert.equal(identity.brandName, 'Nutrifactor');
assert.equal(identity.profiles.length, 6);
assert.ok(identity.names.includes('Nutrition Labs'));
assert.deepEqual(identity.products, ['Bzolve Chewables']);
assert.ok(discoveryTerms(identity, { names: ['Supplement Shop'] }, 'Corrected Name').includes('Bzolve Chewables'));
assert.ok(discoveryTerms(websiteIdentity({ origin: 'https://shop.example.com', title: 'Brand' }), {}, 'Brand').includes('Brand'));
assert.ok(discoveryTerms(websiteIdentity({ origin: 'https://shop.example.com', profiles: [{ url: 'https://instagram.com/onlyhandle' }] }), {}, 'Brand').includes('onlyhandle'));

const records = [
  { id: '7000000', name: 'Nutrifactor Wellness Page', uri: 'https://facebook.com/nutrifactor', instagram: 'nutrifactor' },
  { id: '7000001', name: 'Nutrifactor Careers' },
  { id: '7000002', name: 'Nutrifactor Sri Lanka' },
  { id: '7000003', name: 'Nutrifactor Congo' },
  { id: '7000004', name: "Men's Health Journal" },
  { id: '7000005', name: 'Nutrifactor' },
  { id: '7000006', name: 'Nutrifactor' },
];
const ads = [
  { id: '8000000', advertiser: "Men's Health Journal", pageId: '7000004',
    destination: 'https://l.facebook.com/l.php?u=' + encodeURIComponent('https://www.nutrifactor.example/bzolve?utm_source=meta') },
  { id: '8000001', pageId: '7000001', destination: 'https://nutrifactor-fake.com/bzolve' },
  { id: '8000002', pageId: '7000002' },
  { id: '8000003', advertiser: 'Nutrifactor', destination: 'https://nutrifactor.example/bzolve' },
];
const mapping = cleanMapping({ domains: ['nutrifactor.example'], advertisers: [{ id: '7000003', name: 'Nutrifactor Congo' }] });
const rank = (input = {}) => rankAdvertisers({ identity, brand: 'Nutrifactor', mapping,
  groups: [{ source: 'Synthetic Meta results', identities: records, ads }], ...input });
const rows = rank();
const row = (id) => rows.find((candidate) => candidate.id === id);
assert.equal(rows.length, 7);
assert.equal(rows[0].confidence, 'User confirmed');
assert.equal(row('7000000').confidence, 'Strong match');
assert.equal(row('7000001').matches.length, 0);
assert.equal(row('7000002').knownDestinations, 0);
assert.equal(row('7000004').confidence, 'Strong match');
assert.deepEqual(row('7000004').matches, [['8000000', 'nutrifactor.example']]);
assert.equal(row('7000005').seenAds, 0);
assert.equal(row('7000006').seenAds, 0);
assert.ok(!rank({ mapping: { rejected: ['7000001'] } }).some(({ id }) => id === '7000001'));
const conflicting = rank({ groups: [{ identities: [...records, { id: '7000009', name: 'Another Page', uri: 'https://facebook.com/nutrifactor' }] }] });
assert.equal(conflicting.find(({ id }) => id === '7000000').confidence, 'Conflicting evidence');
assert.equal(quickMetaIdentity(cleanMapping(null), rows).state, 'search');
assert.equal(quickMetaIdentity(mapping, []).state, 'confirmed');
assert.equal(quickMetaIdentity(mapping, conflicting).state, 'conflict');
const exact = { id: '7000000', evidence: [{ message: 'Exact Facebook alias match' }, { message: 'Sampled ads link to this website' }] };
assert.equal(quickMetaIdentity(cleanMapping(null), [exact]).state, 'profile');
assert.equal(quickMetaIdentity(mapping, [exact]).state, 'conflict');
assert.equal(destinationHost('javascript:alert(1)'), '');
assert.equal(domainMatches('shop.nutrifactor.example', 'nutrifactor.example'), true);
assert.equal(domainMatches('nutrifactor.example.fake.com', 'nutrifactor.example'), false);

const provider = (name) => new URL(platformUrl(name, {
  query: 'Legal & Co', website: 'www.example.com', pageId: '7000000', country: 'PK',
  range: { from: '2026-04-01', to: '2026-04-07' },
}));
assert.equal(provider('meta').searchParams.has('publisher_platforms[0]'), false);
assert.equal(provider('meta').searchParams.get('q'), 'example.com');
assert.equal(provider('meta').searchParams.has('view_all_page_id'), false);
const metaFor = (website, pageId) => new URL(platformUrl('meta', { query: 'Sample Store', website, pageId })).searchParams;
assert.equal(metaFor('https://www.samplestore.com.pk/').get('q'), 'samplestore.com.pk');
assert.equal(metaFor('etsy.com', '7000000').get('view_all_page_id'), '7000000');
assert.equal(metaFor('etsy.com').get('q'), 'Sample Store');
assert.equal(provider('meta').searchParams.get('country'), 'PK');
assert.equal(provider('meta').searchParams.get('start_date[max]'), '2026-04-07');
assert.equal(provider('tiktok').searchParams.get('adv_name'), 'Legal & Co');
assert.equal(platformUrl('tiktok', { query: 'Nike', base: true }), 'https://library.tiktok.com/ads');
assert.equal(platformUrl('tiktok', {}), 'https://library.tiktok.com/ads');
assert.equal(provider('linkedin').searchParams.get('accountOwner'), 'Legal & Co');
assert.equal(provider('google').searchParams.get('domain'), 'example.com');
assert.equal(provider('google').searchParams.has('start_date[min]'), false);
assert.throws(() => dateRange('custom', '2026-02-30', '2026-04-07'), /valid date range/);
assert.deepEqual(dateRange('7', '', '', new Date('2026-04-07T00:00:00Z')), { from: '2026-04-01', to: '2026-04-07' });

const setup = (signal, progress = () => {}) => ({ identity, brand: 'Nutrifactor', mapping, filters: {}, signal, progress });
const controller = new AbortController();
let calls = 0;
const limited = await discover(setup(controller.signal), async () => {
  calls += 1;
  return calls === 1 ? { state: 'cards', ads, identities: records } : { state: 'access' };
}, async () => []);
assert.equal(calls, 2);
assert.equal(limited.complete, false);
assert.match(limited.message, /restricted access/);
assert.ok(limited.results.some(({ id }) => id === '7000004'));
const cancellation = new AbortController();
const cancelled = await discover(setup(cancellation.signal, () => cancellation.abort()), async () => {
  assert.fail('Cancelled discovery should not open a native search');
}, async () => ads);
assert.match(cancelled.message, /cancelled/);
assert.ok(cancelled.results.some(({ id }) => id === '7000004'));
const owned = 'https://www.facebook.com/ads/library/?country=US&q=fixture#find-brand-ads-123';
assert.equal(ownsDiscoveryLocation({ url: owned }, owned), true);
assert.equal(ownsDiscoveryLocation({ url: owned, active: true }, owned), false);
assert.equal(ownsDiscoveryLocation({ url: owned, pendingUrl: 'https://library.tiktok.com/ads' }, owned), false);
assert.equal(ownsDiscoveryLocation({ url: owned.replace('123', '456') }, owned), false);

const chromeEvent = () => ({ listeners: new Set(),
  addListener(listener) { this.listeners.add(listener); },
  removeListener(listener) { this.listeners.delete(listener); },
  emit(...args) { for (const listener of [...this.listeners]) listener(...args); },
});
const watched = Object.fromEntries(['onActivated', 'onRemoved', 'onReplaced', 'onUpdated'].map((key) => [key, chromeEvent()]));
const workerEvents = { onMessage: chromeEvent(), onConnect: chromeEvent() };
let gates = { findBrandAds: false, adLibraryIntelligence: true };
let temporaryTab;
const removedTabs = [];
globalThis.chrome = {
  runtime: { id: 'fixture', getURL: (path) => `chrome-extension://fixture/${path}`, ...workerEvents },
  storage: { sync: { get: async (defaults) => ({ ...defaults, ...gates }) } },
  tabs: { ...watched, create: async (options) => (temporaryTab = { id: 9, ...options }), get: async () => temporaryTab,
    remove: async (id) => { removedTabs.push(id); } },
};
registerBrandTabs();
const sender = { id: 'fixture', url: 'chrome-extension://fixture/ui/popup.html' };
const listenerCounts = () => Object.values(watched).map(({ listeners }) => listeners.size);
const lease = () => {
  let reply;
  const response = new Promise((resolve) => { reply = resolve; });
  const port = { sender, name: discoveryPort, onDisconnect: chromeEvent(), onMessage: chromeEvent(), postMessage: reply };
  workerEvents.onConnect.emit(port);
  port.onMessage.emit({ action: 'open', input: { query: 'fixture' } });
  return { port, response };
};
try {
  assert.deepEqual(listenerCounts(), [0, 0, 0, 0]);
  assert.match((await lease().response).error, /Enable Find Brand Ads/);
  assert.match((await new Promise((respond) => workerEvents.onMessage.emit({ action: 'findBrandPlatforms' }, sender, respond))).error, /disabled/);
  assert.equal(temporaryTab, undefined);
  assert.deepEqual(listenerCounts(), [0, 0, 0, 0]);
  gates = { findBrandAds: true, adLibraryIntelligence: false };
  assert.match((await lease().response).error, /Ad Library Intelligence/);
  gates = {};
  const { port, response } = lease();
  assert.equal((await response).tabId, 9);
  assert.deepEqual(listenerCounts(), [1, 1, 1, 1]);
  port.onDisconnect.emit();
  await new Promise(setImmediate);
  assert.deepEqual(removedTabs, [9]);
  assert.deepEqual(listenerCounts(), [0, 0, 0, 0]);
} finally {
  delete globalThis.chrome;
}

const popupWindow = new EventTarget();
const shutdown = () => { throw new Error('Extension context invalidated.'); };
assert.throws(shutdown, /context invalidated/);
const unexpected = [];
const lifetime = panelLifetime(popupWindow, (error) => unexpected.push(error.message));
let cleanups = 0;
lifetime.listen({ addListener() {}, removeListener: shutdown }, () => {});
lifetime.listen({ addListener() {}, removeListener() { cleanups += 1; } }, () => {});
lifetime.listen({ addListener() {}, removeListener() { throw new Error('unexpected failure'); } }, () => {});
popupWindow.dispatchEvent(new Event('pagehide'));
lifetime.dispose();
assert.equal(lifetime.disposed, true);
assert.equal(cleanups, 1);
assert.deepEqual(unexpected, ['unexpected failure']);
const packaged = new Set(['icons/popup-symbols.svg', 'ui/popup.js', 'src/background.js']);
assert.deepEqual(scriptReferences('ui/popup.html', '<svg><use href="../icons/popup-symbols.svg#settings"></use></svg>'), []);
assert.deepEqual(scriptReferences('ui/popup.html', '<script src="./popup.js"></script>'), ['./popup.js']);
assert.equal(scriptResourceProblem('ui/popup.html', './popup.js', packaged), null);
assert.match(scriptResourceProblem('manifest.json', 'icons/popup-symbols.svg', packaged), /must be JavaScript/);
assert.match(scriptResourceProblem('src/background.js', './missing.js', packaged), /missing script/);
for (const script of [
  'import"../icons/popup-symbols.svg";', 'import("../icons/popup-symbols.svg");',
  'export{x}from"../icons/popup-symbols.svg";', 'importScripts("../icons/popup-symbols.svg");',
]) {
  const [reference] = scriptReferences('src/background.js', script);
  assert.match(scriptResourceProblem('src/background.js', reference, packaged), /must be JavaScript/);
}
console.log('ok   brand website, identity, launch adapters, rate limit and cancellation fixtures');

if (process.argv.includes('--benchmark')) {
  const bulk = Array.from({ length: 1_200 }, (_, index) => ({ id: String(8100000 + index),
    pageId: String(7000000 + index % 150), advertiser: 'Fixture Advertiser ' + index % 150,
    destination: index % 3 ? 'https://nutrifactor-fake.example/product' : 'https://shop.nutrifactor.example/product' }));
  for (const [label, measure] of [
    ['website extraction and identity', () => websiteIdentity(inspect())],
    ['ranking 1,200 saved observations', () => rank({ groups: [{ ads: bulk }] })],
  ]) {
    for (let index = 0; index < 10; index += 1) measure();
    const timings = Array.from({ length: 100 }, () => {
      const started = performance.now();
      measure();
      return performance.now() - started;
    }).sort((a, b) => a - b);
    console.log(label + ' · median ' + timings[50].toFixed(2) + ' ms · p95 ' + timings[94].toFixed(2) + ' ms');
  }
}
