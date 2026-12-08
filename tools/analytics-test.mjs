import { destinationShade, destinationShadeScale } from '../extension/src/analytics/destination-shades.js';
import { squarify } from '../extension/src/analytics/treemap.js';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { collectionClock, connectLibrary } from '../extension/src/analytics/live-collection.js';
import { libraryContext, sameSearch, siteContext } from '../extension/src/core/context.js';
import { destinationAges, destinationEntries, destinationGroups, filterDestinations, sortDestinations } from '../extension/src/analytics/destinations.js';
import { researchCsv } from '../extension/src/analytics/exports.js';
import { DAY, LIMITS, MEDIA, normalizeAd, parseAdFile, textKey, validLimit } from '../extension/src/analytics/normalize.js';
import { parsePastedAds } from '../extension/src/analytics/pasted-ads.js';
import { AGE_WINDOWS, adAge, adGroups, advertisers, compareObservations, filterBaseRows, filterRows,
  formatAgeGroups, launchActivity, launchWindowRows, matchesAge, minimumAgeCounts, overview, readAgeRange, sortLongevity, trends } from '../extension/src/analytics/reports.js';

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
  ['background rendering waits keep the six-minute ceiling and resume the normal idle budget', () => {
    const clock = collectionClock(0);
    assert.equal(clock.next(30000).cause, 'idle');
    assert.ok(clock.next(30000, true).waitMs);
    assert.match(clock.next(360000, true).reason, /Safety deadline/);
    clock.activity(32000);
    assert.ok(clock.next(33000).waitMs);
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
    assert.deepEqual(trends(rows, now).weekly.buckets.at(-1),
      { start: Date.parse('2026-11-23'), end: Date.parse('2026-11-29'), count: 2 });
    const older = { session: { context }, rows: rows.slice(0, 2) };
    const later = { session: { context }, rows: [{ ...rows[0], ad: { ...rows[0].ad, active: false }, observedAt: now + DAY }, rows[2]] };
    assert.deepEqual(compareObservations(later, older), { newlyObserved: [rows[2].ad.id],
      notObserved: [rows[1].ad.id], reportedStatusChanges: [rows[0].ad.id] });
  }],
  ['preserves chronological launch gaps and reconciles missing and outside dates', () => {
    const sample = ['2026-10-31', '2026-11-20', '2026-11-25', '2026-11-29', '2026-11-29', null,
      '2026-11-31', '2026-12-20'].map((start) => ({ ad: { start } }));
    const reference = Date.parse('2026-12-03');
    const daily = launchActivity(sample, reference, { days: 1, periods: 10 });
    assert.deepEqual(daily.buckets.map(({ count }) => count), [1, 0, 0, 0, 0, 1, 0, 0, 0, 2]);
    assert.deepEqual({ displayed: daily.displayed, outside: daily.outside, missing: daily.missing },
      { displayed: 4, outside: 1, missing: 3 });
    assert.equal(daily.buckets[0].start, Date.parse('2026-11-20'));
    assert.equal(daily.buckets.at(-1).end, Date.parse('2026-11-29'));
    const overview = launchActivity(sample, reference, { days: 5, periods: 4 });
    assert.deepEqual(overview.buckets.map(({ count }) => count), [0, 0, 1, 3]);
    assert.deepEqual(launchActivity(sample.slice(5), reference, { days: 1, periods: 10 }),
      { buckets: [], displayed: 0, outside: 0, missing: 3 });
    const legacy = [{ ...rows[0], ad: { ...rows[0].ad, mediaType: undefined } }];
    assert.equal(filterRows(legacy, { media: 'Other or unknown' }, now).length, 1);
  }],
  ['orders Trends longevity bands by duration and puts unknown dates last', () => {
    const sample = [null, null, '2026-08-01', '2026-11-30', '2026-11-16', '2026-10-20',
      '2026-10-20', '2026-10-20'].map((start) => ({ ad: { start } }));
    assert.deepEqual(trends(sample, Date.parse('2026-12-03')).age, [
      ['0–6 days', 1], ['7–29 days', 1], ['30–89 days', 3], ['90+ days', 1], ['Unknown', 2],
    ]);
  }],
  ['destination groups preserve normalized URL distinctions and reconcile filters and ages at 100, 500 and 1,000 ads', () => {
    const values = [
      'https://shop.example/products/Tea?variant=1&utm_source=a',
      'https://shop.example/products/Tea?fbclid=b&variant=1',
      'https://shop.example/products/Tea?variant=2',
      'https://shop.example/products/tea?variant=1',
      'https://shop.example/',
      'https://shop.example/?offer=summer',
      'https://store.shop.example/collections/tea',
      'https://shop.example/lp/matcha',
      'https://shop.example/blogs/journal/matcha',
      'https://www.etsy.com/listing/1234',
      'https://shop.example/q/' + 'p'.repeat(400),
      'https://shop.example/path?access_token=test&size=large',
      'https://user:pass@shop.example/products/Secret',
      'javascript:alert(0)', null,
    ];
    for (const size of [100, 500, 1000]) {
      const input = Array.from({ length: size }, (_, index) => {
        const age = [0, 6, 7, 13, 14, 20, 21, 29, 30, 59, 60, 89, 90, 105, null][(index + Math.floor(index / 15)) % 15];
        return { ad: normalizeAd(raw(String(9_000_000 + index), {
          destination: values[index % values.length], active: [true, false, null][index % 3],
          start: age === null ? null : new Date(now - age * DAY).toISOString().slice(0, 10),
          page_id: index % 5 ? String(1110 + index % 8) : null,
        })), observedAt: now };
      });
      for (const reportFilter of [{}, { media: 'Image', active: 'true', minAge: 7, maxAge: 105 }]) {
        const matches = filterRows(input, reportFilter, now);
        const entries = destinationEntries(matches.map((row) => ({ row, age: adAge(row.ad.start, now) })));
        for (const filters of [{}, { query: 'tea', availability: 'available' }, { type: 'homepage' }, { availability: 'missing' }]) {
          const selected = filterDestinations(entries, filters);
          for (const mode of ['url', 'hostname', 'type']) {
            const groups = destinationGroups(selected, mode);
            assert.equal(groups.flatMap(({ entries }) => entries).length, selected.length);
            for (const group of groups) {
              const active = group.entries.filter(({ row }) => row.ad.active === true);
              assert.equal(group.active, active.length);
              assert.equal(group.active30, active.filter(({ age }) => age !== null && age >= 30).length);
              assert.equal(group.active90, active.filter(({ age }) => age !== null && age >= 90).length);
              assert.equal(group.pages.size, new Set(group.entries.map(({ row }) => row.ad.pageId).filter(Boolean)).size);
              const age = destinationAges(group.entries, true);
              assert.equal(age.total, group.active);
              assert.equal(age.counts.reduce((sum, n) => sum + n, 0) + age.missing, age.total);
            }
            const sorted = sortDestinations(groups, 'active90');
            assert.ok(sorted.every((group, i) => !i || sorted[i - 1].active90 >= group.active90));
          }
        }
        if (reportFilter.minAge) continue;
        assert.notEqual(entries[0].row.ad.pageId, entries[1].row.ad.pageId);
        assert.equal(entries[0].value, entries[1].value);
        assert.notEqual(entries[0].value, entries[2].value);
        assert.notEqual(entries[0].value, entries[3].value);
        assert.deepEqual(entries.slice(4, 11).map(({ type }) => type),
          ['homepage', 'unknown', 'collection', 'landing', 'article', 'marketplace', 'unknown']);
        assert.equal(entries[11].value, 'https://shop.example/path?size=large');
        assert.ok(entries.slice(12, 15).every(({ type, value }) => type === 'missing' && value === null));
        const grouped = destinationGroups(entries, 'hostname');
        assert.equal(grouped.find(({ key }) => key === 'shop.example').urls.size, 9);
        assert.equal(grouped.find(({ key }) => key === 'store.shop.example').urls.size, 1);
      }
    }
  }],
  ['chart intersections, launch rows and age cohorts reconcile for 0 to 1,000 matches', () => {
    const ages = [0, 6, 7, 13, 14, 20, 21, 29, 30, 59, 60, 89, 90, 500, null, -3];
    for (const size of [0, 1, 100, 500, 1000]) {
      const matching = Array.from({ length: size }, (_, index) => {
        const age = ages[index % ages.length];
        const format = MEDIA[index % MEDIA.length];
        return { ad: normalizeAd(raw(String(8_000_000 + index), {
          start: age === null ? null : new Date(now - age * DAY).toISOString().slice(0, 10),
          mediaType: format, active: index % 5 === 0 ? null : index % 3 === 0,
          page_id: index % 7 ? '900000000000000002' : null,
        })) };
      });
      for (const filters of [{}, { active: 'true', minAge: '7', maxAge: '90' }]) {
        const filtered = filterRows(matching, filters, now);
        const entries = filtered.map((row) => ({ row, age: adAge(row.ad.start, now) }));
        const groups = formatAgeGroups(entries);
        const dated = entries.filter(({ age }) => age !== null);
        const unavailable = groups.reduce((sum, group) => sum + group.missing.length, 0);
        assert.equal(dated.length + unavailable, filtered.length);
        for (const group of groups) {
          assert.equal(group.bands.flat().length, group.recent.length + group.older.length);
          assert.equal(group.bands.flat().length + group.missing.length,
            filtered.filter(({ ad }) => ad.mediaType === group.format).length);
        }
        for (const [i, [, , min, max]] of AGE_WINDOWS.entries()) {
          assert.equal(groups.reduce((sum, group) => sum + group.bands[i].length, 0),
            dated.filter(({ age }) => age >= min && (max === null || age <= max)).length);
        }
        const cumulative = [7, 14, 21, 30, 60, 90].map((minimum) => dated.filter(({ age }) => age >= minimum).length);
        assert.ok(cumulative.slice(1).every((count, i) => count <= cumulative[i]));
        for (const [days, periods] of [[5, 4], [7, 10], [1, 30], [1, 90], [1, 180]]) {
          const activity = launchActivity(filtered, now, { days, periods, monday: days === 7 });
          const windows = launchWindowRows(entries, activity.buckets);
          assert.deepEqual(windows.map((group) => group.length), activity.buckets.map(({ count }) => count));
          assert.equal(activity.displayed + activity.outside + activity.missing, filtered.length);
          assert.ok(activity.buckets.slice(1).every(({ start }, i) => start - activity.buckets[i].start === DAY * days));
          assert.ok(windows.every((group, i) => group.every(({ ad }) => {
            const start = Date.parse(ad.start);
            return start >= activity.buckets[i].start && start <= activity.buckets[i].end;
          })));
        }
      }
    }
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
      } else {
        mock.timers.tick(7500);
        assert.equal(ports.length, 1);
        assert.equal(ports[0].last.action, 'probe');
        mock.timers.tick(3500);
      }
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

tests.push(['a late heartbeat or reply can recover on the original port', async () => {
  const original = globalThis.chrome;
  const posts = [];
  const events = [];
  let receive;
  let disconnects = 0;
  globalThis.chrome = { runtime: {}, tabs: { connect: () => ({
    onMessage: { addListener(listener) { receive = listener; } },
    onDisconnect: { addListener() {} },
    postMessage(message) {
      posts.push(message);
      if (message.action === 'initialize') receive({ state: 'ready', requestId: 0, visible: false });
    },
    disconnect() { disconnects += 1; },
  }) } };
  mock.timers.enable({ apis: ['setTimeout'] });
  let reader;
  try {
    reader = connectLibrary(1, url, 500, (event) => events.push(event));
    assert.equal((await reader.ready).state, 'ready');
    const batch = reader.next(3000, false);
    mock.timers.tick(8400);
    assert.deepEqual(posts.at(-1), { action: 'probe', requestId: 1 });
    receive({ state: 'heartbeat', requestId: 1, visible: false });
    mock.timers.tick(500);
    receive({ state: 'cards', requestId: 1, visible: true, records: [{ id: '123' }] });
    assert.deepEqual((await batch).records, [{ id: '123' }]);
    assert.equal(disconnects, 0);
    assert.ok(!events.some(({ event }) => event === 'reconnect-start'));
  } finally {
    reader?.close();
    mock.timers.reset();
    globalThis.chrome = original;
  }
}]);

tests.push(['a frozen inactive source waits for activation after an unsuccessful reconnect', async () => {
  const original = globalThis.chrome;
  const ports = [];
  let active = false;
  const activated = new Set();
  const updated = new Set();
  const event = (listeners) => ({
    addListener(listener) { listeners.add(listener); },
    removeListener(listener) { listeners.delete(listener); },
  });
  globalThis.chrome = { runtime: {}, tabs: {
    onActivated: event(activated),
    onUpdated: event(updated),
    async get() { return { active, frozen: !active }; },
    connect() {
      const number = ports.length + 1;
      const port = {
        sent: [],
        onMessage: { addListener(listener) { port.receive = listener; } },
        onDisconnect: { addListener() {} },
        postMessage(message) {
          port.sent.push(message);
          if (number === 2) return;
          if (message.action === 'initialize') port.receive({ state: 'ready', requestId: 0, visible: active });
          if (number === 3 && message.action === 'next') {
            port.receive({ state: 'cards', requestId: message.requestId, records: [{ id: '123' }] });
          }
        },
        disconnect() {},
      };
      ports.push(port);
      return port;
    },
  } };
  const drain = async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); };
  mock.timers.enable({ apis: ['setTimeout'] });
  let reader;
  try {
    reader = connectLibrary(1, url, 1000);
    assert.equal((await reader.ready).state, 'ready');
    const result = reader.next(3000, false);
    mock.timers.tick(11000);
    await drain();
    mock.timers.tick(250);
    await drain();
    assert.equal(ports.length, 2);
    mock.timers.tick(5000);
    await drain();
    assert.equal(activated.size, 1);
    mock.timers.tick(20000);
    await drain();
    assert.equal(ports.length, 2);
    active = true;
    for (const listener of activated) listener({ tabId: 1 });
    await drain();
    mock.timers.tick(500);
    assert.deepEqual((await result).records, [{ id: '123' }]);
    assert.equal(activated.size + updated.size, 0);
    assert.equal(ports[2].sent[0].resume, true);
    assert.equal(ports[2].sent[1].requestId, ports[0].sent[1].requestId);
  } finally {
    reader?.close();
    mock.timers.reset();
    globalThis.chrome = original;
  }
}]);

tests.push(['squarified destinations conserve rank-weighted area at every supported size', () => {
  for (const n of [1, 10, 25, 50, 100, 250, 500, 1000]) {
    const weights = Array.from({ length: n }, (_, i) => 13 - i % 13).sort((a, b) => b - a);
    for (const [width, height] of [[920, 410], [320, 620]]) {
      const tiles = squarify(weights, width, height);
      assert.equal(tiles.length, n);
      assert.deepEqual(tiles, squarify(weights, width, height));
      const area = width * height;
      const total = weights.reduce((sum, value) => sum + value, 0);
      for (let i = 0; i < n; i++) {
        const t = tiles[i];
        assert.ok(t.width > 0 && t.height > 0 && t.x >= 0 && t.y >= 0);
        assert.ok(t.x + t.width <= width + 1e-6 && t.y + t.height <= height + 1e-6);
        assert.ok(Math.abs(t.width * t.height / area - weights[i] / total) < 1e-10);
        for (const other of tiles.slice(0, i)) {
          const w = Math.min(t.x + t.width, other.x + other.width) - Math.max(t.x, other.x);
          const h = Math.min(t.y + t.height, other.y + other.height) - Math.max(t.y, other.y);
          assert.ok(Math.min(w, h) < 1e-6, 'tiles do not overlap');
        }
      }
    }
  }
  assert.deepEqual(squarify([], 100, 100), []);
  assert.deepEqual(squarify([1], 0, 100), []);
}]);

tests.push(['destination shade scales share intensity and retain readable text at every color step', () => {
  const groups = [24, 12, 3, 24, 12, 3, 1].map(count => ({ entries: Array(count) }));
  const scale = destinationShadeScale(groups);
  assert.deepEqual([scale.minimum, scale.maximum, scale.intensity(12)], [1, 24, 11 / 23]);
  assert.equal(destinationShadeScale(groups.slice(0, 4)).intensity(12), 9 / 21);
  assert.equal(destinationShadeScale(groups.slice(0, 1)).intensity(24), 0.5);
  const luminance = (values) => values.reduce((sum, n, i) => {
    const value = n / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  }, 0);
  for (const type of ['product', 'collection', 'homepage', 'landing', 'article', 'marketplace', 'unknown']) {
    let previous = 1;
    for (let step = 0; step <= 1000; step += 1) {
      const { background, color } = destinationShade(type, step / 1000);
      const light = luminance(background.match(/\d+/g).map(Number));
      assert.ok(light <= previous);
      assert.ok((color === '#fff' ? 1.05 / (light + 0.05) : (light + 0.05) / 0.05) >= 4.5);
      previous = light;
    }
  }
}]);

for (const [name, run] of tests) {
  await run();
  console.log(`ok   ${name}`);
}
console.log(`\n${tests.length} research checks passed`);
