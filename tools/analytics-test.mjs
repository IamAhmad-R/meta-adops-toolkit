import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { collectionClock, connectLibrary } from '../extension/src/analytics/live-collection.js';
import { libraryContext, sameSearch, siteContext } from '../extension/src/core/context.js';
import { researchCsv } from '../extension/src/analytics/exports.js';
import { DAY, LIMITS, normalizeAd, parseAdFile, textKey, validLimit } from '../extension/src/analytics/normalize.js';
import { parsePastedAds } from '../extension/src/analytics/pasted-ads.js';
import { AGE_WINDOWS, adAge, adGroups, advertisers, compareObservations, filterBaseRows, filterRows,
  matchesAge, minimumAgeCounts, overview, readAgeRange, sortLongevity, trends } from '../extension/src/analytics/reports.js';

const now = Date.parse('2026-11-30');
const url = 'https://www.facebook.com/ads/library/?q=Brand&country=US&active_status=all';
const context = libraryContext(url);
const raw = (id, fields = {}) => ({ id, page_id: '900000000000000002', page_name: 'Example',
  primaryText: 'Pré  sale', headline: 'A headline', active: true, start: '2026-05-20', mediaType: 'Image',
  assets: [{ type: 'image', url: 'https://scontent.fbcdn.net/test.jpg' }],
  platforms: ['Instagram', 'Facebook'], cta: 'Shop now',
  destination: 'https://example.org/p?variant=1&utm_source=instagram&fbclid=123#size', ...fields });
const rows = [
  raw('900000000000000003'),
  raw('900000000000000004', { start: '2026-11-28', primaryText: 'Pre\u0301 sale' }),
  raw('900000000000000005', { page_id: '900000000000000014', start: '2026-11-26',
    primaryText: 'Other', mediaType: 'Video', repetition: 3 }),
  { id: '900000000000000006', active: 'true', start: '2026-02-29', headline: '<script>no</script>' },
].map((ad) => ({ ad: normalizeAd(ad), observedAt: now }));

const tests = [
  ['a progressing live collector passes two minutes and retains an overall deadline', () => {
    const clock = collectionClock(0);
    for (let now = 4000; now <= 356000; now += 4000) {
      assert.ok(clock.next(now).waitMs);
      clock.progressed(now, 4000);
    }
    assert.match(clock.next(360000).reason, /Safety deadline/);
  }],
  ['a stalled live collector stops before the overall deadline', () => {
    const clock = collectionClock(0);
    clock.progressed(10000, 10000);
    assert.ok(clock.next(22000).waitMs);
    assert.equal(clock.next(40000).status, 'partial');
    assert.match(clock.next(40000).reason, /Source stalled/);
  }],
  ['parses copied ad text and keeps status, launch date and copy with the right Library ID', () => {
    const input = parsePastedAds([
      'Ad Library', 'Active', 'Library ID: 900000000000000001', 'Started running on Nov 1, 2026',
      '4 ads use this creative and text', 'Sample Shop', 'Sponsored • Paid for by Sample Shop',
      'The first copy', 'Inactive', '', 'Library ID: 900000000000000002', 'Started running on Feb 30, 2026',
      'Library ID: 900000000000000003',
    ].join('\r\n'));
    assert.equal(input.provenance, 'pasted-text');
    assert.equal(input.reportedCount, null);
    assert.equal(input.records[0].id, '900000000000000001');
    assert.equal(input.records[0].active, true);
    assert.equal(input.records[0].repetition, 4);
    assert.equal(input.records[0].start, '2026-11-01');
    assert.equal(input.records[0].advertiser, 'Sample Shop');
    assert.equal(input.records[0].primaryText, 'The first copy');
    assert.equal(input.records[1].active, false);
    assert.equal(input.records[1].start, null);
    assert.equal(input.records[2].active, null);
    assert.throws(() => parsePastedAds('Search results'), /Library IDs/);
  }],
  ['validates hosts and paths and classifies only explicit advertiser page IDs', () => {
    assert.equal(siteContext('https://facebook.com.evil.test/adsmanager/manage'), 'other');
    assert.equal(siteContext('https://www.facebook.com/ads/library-fake'), 'other');
    assert.equal(siteContext('https://adsmanager.facebook.com/adsmanager/manage'), 'manager');
    assert.equal(context.type, 'keyword');
    assert.equal(libraryContext(url + '&view_all_page_id=900000000000000002').type, 'advertiser');
    assert.ok(sameSearch(context, libraryContext(url + '&unknown_secret=example')));
    assert.ok(!sameSearch(context, libraryContext(url.replace('Brand', 'Different'))));
  }],
  ['enforces exact limits and keeps reported counts distinct from imported rows', () => {
    assert.deepEqual(Object.keys(LIMITS).map(Number), [100, 500, 1000]);
    assert.ok(validLimit(500));
    assert.ok(!validLimit(5000));
    assert.ok(!validLimit('500'));
    assert.equal(parseAdFile(JSON.stringify({ data: [raw('1')], reportedCount: 52409 })).reportedCount, 52409);
    assert.throws(() => parseAdFile('{"records":[]}'));
  }],
  ['preserves string IDs, source variants and unknown fields', () => {
    assert.equal(rows[0].ad.id, '900000000000000003');
    assert.equal(normalizeAd({ id: 900000000000000003 }), null);
    assert.equal(normalizeAd({ id: '1', ad_creative_bodies: ['first', 'second'] }).copies.length, 2);
    assert.equal(rows[3].ad.active, null);
    assert.equal(rows[3].ad.start, null);
    assert.equal(rows[3].ad.mediaType, 'Other or unknown');
    assert.equal(rows[3].ad.headline, '<script>no</script>');
  }],
  ['removes tracking and accepts only safe preview and destination URLs', () => {
    assert.equal(rows[0].ad.destination, 'https://example.org/p?variant=1#size');
    const ad = normalizeAd(raw('2', { destination: 'javascript:alert(1)',
      assets: [{ type: 'image', url: 'https://fbcdn.net.evil.test/picture' }] }));
    assert.equal(ad.destination, null);
    assert.deepEqual(ad.assets, []);
  }],
  ['normalizes copy conservatively and divides group counts by unique ads', () => {
    assert.equal(textKey('Pré\u200b\n sale'), 'Pré sale');
    assert.notEqual(textKey('Pré Sale'), textKey('Pré sale'));
    assert.equal(adGroups(rows, 'copies')[0].count, 2);
    const stats = overview(rows, now);
    assert.equal(stats.count, 4);
    assert.equal(stats.active, 3);
    assert.equal(stats.advertisers, 2);
    assert.equal(stats.long, 1);
    assert.equal(stats.recent, 2);
    assert.equal(stats.headlines, 2);
    assert.equal(stats.media.reduce((sum, [, count]) => sum + count, 0), 4);
    assert.equal(advertisers(rows)[0].count, 2);
  }],
  ['distinguishes launch dates, observation dates and unknown statuses', () => {
    assert.equal(filterRows(rows, { preset: '7', dateBasis: 'launched' }, now).length, 2);
    assert.equal(filterRows(rows, { preset: '7', dateBasis: 'observed' }, now).length, 4);
    assert.equal(filterRows(rows, { active: 'null' }, now).length, 1);
    assert.equal(filterRows(rows, { preset: 'custom', from: '2026-11-27', to: '2026-11-30' }, now).length, 1);
    assert.equal(filterRows(rows, { platform: 'instagram', minAge: 90 }, now).length, 1);
  }],
  ['keeps reported repetition in exports and compares absence as not observed', () => {
    assert.equal(rows[2].ad.repetition, 3);
    assert.match(researchCsv({ session: { context }, rows: [rows[2]] }), /"Reported repetition".*\r\n.*"3"/);
    assert.deepEqual(trends(rows, now).weekly[0], ['2026-11-23', 2]);
    const older = { session: { context }, rows: rows.slice(0, 2) };
    const later = { session: { context }, rows: [{ ...rows[0], ad: { ...rows[0].ad, active: false }, observedAt: now + DAY }, rows[2]] };
    assert.deepEqual(compareObservations(later, older), { newlyObserved: [rows[2].ad.id],
      notObserved: [rows[1].ad.id], reportedStatusChanges: [rows[0].ad.id] });
  }],
  ['matches inclusive age windows and retains unknown ages only in unconstrained reports', () => {
    const valid = [0, 6, 7, 13, 14, 20, 21, 29, 30, 59, 60, 89, 90, 180];
    const dates = [...valid.map((age) => new Date(now - age * DAY).toISOString().slice(0, 10)),
      null, 'invalid', '2026-02-30', '2026-12-01'];
    const fixtures = dates.map((start, index) => ({
      ad: { ...rows[0].ad, start, id: String(index) }, observedAt: now,
    }));
    for (const [index, [, , minAge, maxAge]] of AGE_WINDOWS.entries()) {
      const filtered = filterRows(fixtures, { minAge, maxAge, dateBasis: 'observed' }, now);
      assert.deepEqual(filtered.map(({ ad }) => adAge(ad.start, now)), valid.slice(index * 2, index * 2 + 2));
    }
    assert.deepEqual(filterRows(fixtures, { minAge: 21, maxAge: 21 }, now).map(({ ad }) => ad.id), ['6']);
    assert.equal(filterRows(fixtures, { minAge: '90' }, now).length, 2);
    assert.equal(filterRows(fixtures, { maxAge: '0' }, now).length, 1);
    assert.equal(filterRows(fixtures, {}, now).length, fixtures.length);
    assert.equal(matchesAge(null, readAgeRange({}), true), false);
    for (const start of dates.slice(-4)) assert.equal(adAge(start, now), null);
  }],
  ['invalid age input is rejected without rounding or replacing a boundary', () => {
    for (const invalid of ['-7', '1.2', 'Infinity', '2e2', ' ', '9007199254740992']) {
      assert.throws(() => readAgeRange({ maxAge: invalid }), /non-negative whole number/);
    }
    assert.throws(() => filterRows(rows, { minAge: 14, maxAge: 13 }, now), /Maximum ad age/);
    assert.deepEqual(readAgeRange({ minAge: '0', maxAge: '' }), { minimum: 0, maximum: null });
  }],
  ['quick counts use the full non-age-filtered dataset and sorting is deterministic', () => {
    const seed = [
      [8, 'Zeta', 'Image', 6, true], [7, 'Beta', 'Video', 14, false], [6, 'Alpha', 'Carousel', 7, true],
      [3, 'Alpha', 'Carousel', 7, true], [4, 'Beta', 'Image', 30, true],
    ].map(([id, advertiser, mediaType, age, active]) => ({
      ad: { ...rows[0].ad, id: String(id), advertiser, mediaType, active, start: new Date(now - age * DAY).toISOString().slice(0, 10) },
      observedAt: now,
    }));
    const candidates = filterBaseRows(seed, { active: 'true', minAge: 7, maxAge: 13 }, now)
      .map((row) => ({ row, age: adAge(row.ad.start, now) }));
    assert.deepEqual(minimumAgeCounts(candidates), [4, 3, 1, 1, 0, 0, 0]);
    const ids = (sort) => sortLongevity(candidates, sort).map(({ row }) => row.ad.id);
    assert.deepEqual(ids('longest'), ['4', '3', '6', '8']);
    assert.deepEqual(ids('recent'), ['8', '3', '6', '4']);
    assert.deepEqual(ids('advertiser'), ['3', '6', '4', '8']);
    assert.deepEqual(ids('media'), ['3', '6', '4', '8']);
  }],
  ['escapes CSV formulas and preserves source provenance', () => {
    const ad = normalizeAd(raw('1', { primaryText: ' =HYPERLINK("https://example.com")' }));
    const csv = researchCsv({ session: { context }, rows: [{ ...rows[0], ad }] });
    assert.match(csv, /"'=HYPERLINK\(""/);
    assert.match(csv, /user-file/);
  }],
];
tests.push(['merges CTA case variants from old observations and filters unknown launch dates', () => {
  const old = [{ ad: { ...rows[0].ad, cta: 'Order Now' }, observedAt: now },
    { ad: { ...rows[1].ad, cta: 'Order now', start: null }, observedAt: now }];
  assert.deepEqual(overview(old, now).ctas, [['Order now', 2]]);
  assert.equal(filterBaseRows(old, { cta: 'ORDER NOW' }, now).length, 2);
  assert.deepEqual(filterRows(old, { unknownLaunch: '1' }, now), [old[1]]);
  assert.equal(normalizeAd({ id: '123', cta: 'Order Now' }).cta, 'Order now');
  assert.equal(normalizeAd({ id: '123', cta: 10 }).cta, null);
}]);

tests.push(['separates a missing reply from a dead reader and retries the original request', async () => {
  for (const heartbeats of [false, true]) {
    const ports = [];
    const events = [];
    const original = globalThis.chrome;
    globalThis.chrome = { runtime: {}, tabs: { connect() {
      const port = {
        onMessage: { addListener(listener) { port.receive = listener; } },
        onDisconnect: { addListener(listener) { port.disconnected = listener; } },
        postMessage(message) {
          port.last = message;
          if (message.action === 'initialize') port.receive({ state: 'ready' });
          if (message.action === 'next' && ports.length > 1) {
            port.receive({ state: 'cards', requestId: message.requestId, records: [{ id: '123' }] });
          }
        },
        disconnect() { port.disconnected(); },
      };
      ports.push(port);
      return port;
    } } };
    mock.timers.enable({ apis: ['setTimeout'] });
    let reader;
    const drain = async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); };
    try {
      reader = connectLibrary(1, url, 1000, (event) => events.push(event));
      assert.equal((await reader.ready).state, 'ready');
      const result = reader.next(3000, false);
      if (heartbeats) {
        mock.timers.tick(4000);
        ports[0].receive({ state: 'heartbeat', requestId: 1 });
        mock.timers.tick(4000);
        ports[0].receive({ state: 'heartbeat', requestId: 1 });
        mock.timers.tick(3000);
      } else mock.timers.tick(7500);
      await drain();
      assert.ok(events.some(({ event, cause }) => event === 'timeout' &&
        cause === (heartbeats ? 'response-timeout' : 'heartbeat-timeout')));
      mock.timers.tick(250);
      await drain();
      assert.equal(ports[1].last.requestId, ports[0].last.requestId);
      assert.deepEqual((await result).records, [{ id: '123' }]);
    } finally {
      reader?.close();
      mock.timers.reset();
      globalThis.chrome = original;
    }
  }
}]);

for (const [name, run] of tests) {
  await run();
  console.log(`ok   ${name}`);
}
console.log(`\n${tests.length} research checks passed`);
