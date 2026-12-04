// Replay public observations locally. This never attaches to Chrome or requests a URL.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { JSDOM } from 'jsdom';
import { inspectWebsite } from '../extension/src/brand/website.js';
import { websiteIdentity, quickMetaIdentity, rankAdvertisers, destinationHost } from '../extension/src/brand/identity.js';
import { domainMatches, platformUrl, platforms } from '../extension/src/brand/platforms.js';
import { cleanMapping } from '../extension/src/brand/store.js';
import { discover } from '../extension/src/brand/discovery.js';
import { attachFindBrand } from '../extension/ui/find-brand.js';

const input = process.argv[2];
if (!input) throw new Error('Usage: node tools/brand-live-replay.mjs <public-observations.json>');
const { site, advertiser, ad } = JSON.parse(readFileSync(input, 'utf8'));
const url = new URL(site.url);
assert.ok(['http:', 'https:'].includes(url.protocol) && !url.username && !url.password);

const observed = new JSDOM('<!doctype html><header></header>', { url: url.origin, runScripts: 'outside-only' });
const documentSource = observed.window.document;
documentSource.title = site.title;
function append(tag, properties, container = documentSource.head) {
  const node = documentSource.createElement(tag);
  Object.assign(node, properties);
  container.append(node);
}
append('link', { rel: 'canonical', href: site.canonical });
for (const [property, content] of [['og:site_name', site.siteName], ['og:title', site.ogTitle]]) {
  const meta = documentSource.createElement('meta');
  meta.setAttribute('property', property);
  meta.content = content;
  documentSource.head.append(meta);
}
append('script', { type: 'application/ld+json', textContent: JSON.stringify(site.organizations) });
for (const href of site.profiles) append('a', { href }, documentSource.querySelector('header'));
const raw = observed.window.eval(`(${inspectWebsite.toString()})`)();
const identity = websiteIdentity(raw, site.url);
assert.equal(identity.brandName, advertiser.name);
assert.ok(identity.profiles.some((profile) => profile.platform === 'Facebook'));
assert.ok(identity.profiles.some((profile) => profile.platform === 'Instagram'));

const mapping = cleanMapping(null);
const group = { source: 'Recorded native Meta results', identities: [advertiser], ads: [ad] };
const counts = [];
const searches = [];
const replay = await discover({ identity, mapping, brand: identity.brandName, filters: {}, signal: new AbortController().signal,
  progress(rows) { counts.push(rows.length); } }, async (request) => {
  searches.push(request.pageId || request.query);
  return request.query === identity.brandName || request.pageId === advertiser.id ? { state: 'cards', ...group } : { state: 'idle' };
}, async () => []);
const resolved = quickMetaIdentity(mapping, replay.results);
assert.equal(resolved.state, 'profile');
assert.equal(resolved.advertiser.id, advertiser.id);
assert.ok(resolved.advertiser.matches.some(([id]) => id === ad.id));
assert.ok(domainMatches(destinationHost(ad.destination), identity.website));
assert.equal(domainMatches(`${identity.website}.example`, identity.website), false);

const withoutFacebook = { ...identity, profiles: identity.profiles.filter((profile) => profile.platform !== 'Facebook') };
const wrongFacebook = { ...withoutFacebook, profiles: [...withoutFacebook.profiles,
  { platform: 'Facebook', handle: '898989', id: '898989', url: 'https://www.facebook.com/898989' }] };
for (const variant of [withoutFacebook, wrongFacebook]) {
  const rows = rankAdvertisers({ identity: variant, brand: identity.brandName, mapping, groups: [group] });
  assert.equal(rows[0].id, advertiser.id);
  assert.equal(quickMetaIdentity(mapping, rows).state, 'search', 'Destination evidence alone stays in discovery results');
}

const popup = new JSDOM(readFileSync(new URL('../extension/ui/popup.html', import.meta.url), 'utf8'), { url: 'https://popup-replay.invalid/' });
const launches = [];
const originalDocument = globalThis.document;
const originalWindow = globalThis.window;
const originalChrome = globalThis.chrome;
try {
  globalThis.document = popup.window.document;
  globalThis.window = popup.window;
  globalThis.chrome = {
    scripting: { executeScript: async ({ target, func }) => {
      assert.equal(target.tabId, 1);
      assert.equal(func, inspectWebsite);
      return [{ result: raw }];
    } },
    storage: { local: { get: async () => ({}) } },
    runtime: { sendMessage: async ({ action, platform, input }) => {
      assert.equal(action, 'findBrandPlatforms');
      const keys = platform === 'all' ? Object.keys(platforms) : [platform];
      launches.push(...keys.map((key) => [key, platformUrl(key, input)]));
      return { opened: keys.length };
    } },
  };
  attachFindBrand({ id: 1, url: site.url });
  const byId = (id) => popup.window.document.getElementById(id);
  for (let i = 0; !byId('brandDisplay') && i < 40; i += 1) await delay(10);
  assert.equal(byId('brandDisplay')?.textContent, identity.brandName);
  assert.equal(byId('website')?.textContent, identity.website);
  const states = [...popup.window.document.querySelectorAll('#platforms .brand-state')].map((node) => node.textContent);
  assert.equal(states.length, 4);
  assert.ok(states.every((state) => !state.includes('Confirmed')));
  const shortcuts = [...popup.window.document.querySelectorAll('#platforms button[aria-label]')]
    .filter((button) => button.textContent !== 'Manual');
  assert.equal(shortcuts.length, 4);
  for (const shortcut of shortcuts) shortcut.click();
  await delay(0);
  assert.deepEqual(launches.map(([key]) => key), ['meta', 'tiktok', 'linkedin', 'google']);
  const individual = launches.splice(0);
  await delay(750);
  byId('brandOpenAll').click();
  await delay(0);
  assert.deepEqual(launches.map(([key]) => key), ['meta', 'tiktok', 'linkedin', 'google']);
  assert.equal(new URL(launches[1][1]).searchParams.get('adv_name'), identity.brandName);
  assert.equal(new URL(launches[3][1]).searchParams.get('domain'), identity.website);
  assert.deepEqual(individual, launches);
  console.log(JSON.stringify({ identity, popup: { states, individual, openAll: launches }, discovery: { complete: replay.complete, searches,
    statusUpdates: counts.length, result: resolved.advertiser }, replayedMissingAndWrongFacebook: true }, null, 2));
} finally {
  popup.window.close();
  observed.window.close();
  globalThis.document = originalDocument;
  globalThis.window = originalWindow;
  globalThis.chrome = originalChrome;
}
