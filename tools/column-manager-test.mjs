import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_PRESETS, NATIVE_METRICS } from '../extension/src/features/column-catalog.js';
import { columnBase, draftColumns, parseColumnList, reportingContext, reportingUrl, resolveColumns, verifyColumns } from '../extension/src/features/column-engine.js';
import { LIBRARY_KEY, defaults, editLibrary, exportLibrary, importLibrary, migrateLegacy, readLibrary, restoreDefaults, saveDiscovery } from '../extension/src/features/preset-library.js';

const url = 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?business_id=12&act=300&sort=spend&filter_set=1&filter_set=2&date=today&attribution_windows=default&selected_campaign_ids=40&$columns=old#report';
const context = reportingContext(url);

test('retains nested wrappers, distinct variants, and repeated reporting parameters', () => {
  const columns = ['name', 'forObjectType(forAttributionWindowType(actions:omni_purchase, 7d_click), AD)',
    'forObjectType(forAttributionWindowType(actions:omni_purchase, 1d_view), AD)'];
  assert.equal(columnBase(columns[1]), 'actions:omni_purchase');
  const output = new URL(reportingUrl(url, columns));
  assert.deepEqual(parseColumnList(output.searchParams.get('columns')), columns);
  assert.deepEqual([...output.searchParams.keys()].slice(0, 2), ['act', 'columns']);
  assert.deepEqual(output.searchParams.getAll('filter_set'), ['1', '2']);
  for (const key of ['date', 'sort', 'business_id', 'attribution_windows', 'selected_campaign_ids']) {
    assert.equal(output.searchParams.get(key), new URL(url).searchParams.get(key));
  }
  assert.equal(output.hash, '#report');
  assert.ok(!output.searchParams.has('$columns'));
  assert.equal(reportingContext(url.replace('adsmanager.facebook.com', 'example.com')), null);
  assert.throws(() => parseColumnList('name,forObjectType(x, AD'));
  assert.throws(() => parseColumnList('name,,spend'));
  assert.throws(() => parseColumnList('unknown(x, y)'));
});

test('retains the exact default metric order and deduplicates catalog rows', () => {
  assert.deepEqual(DEFAULT_PRESETS.map(({ columns }) => columns.length), [38, 53, 10, 10, 10, 8, 8, 5, 5, 16, 8, 17, 2, 27, 67]);
  assert.deepEqual(DEFAULT_PRESETS.find(({ name }) => name === 'Just spend').columns, ['name', 'spend']);
  assert.equal(new Set(NATIVE_METRICS.map(([id]) => id)).size, NATIVE_METRICS.length);
  assert.ok(NATIVE_METRICS.every(([id]) => !id.startsWith('_custom:')));
  assert.doesNotThrow(() => defaults());
});

test('requires exact account and level evidence for custom metrics and distinguishes picker-only standard columns', () => {
  const preset = { columns: ['spend', 'custom_derived_metrics:77', 'actions:offsite_conversion.fb_pixel_custom.Signup',
    { label: 'New metric' }] };
  const discovered = [{ id: 'custom_derived_metrics:77', label: 'Hook Rate', accountId: '200', level: 'campaigns' },
    { id: 'actions:offsite_conversion.fb_pixel_custom.Signup', label: 'Signup', accountId: '300', level: 'campaigns' },
    { id: '', label: 'New metric', accountId: '300', level: 'campaigns' }];
  const result = resolveColumns(preset, context, discovered);
  assert.deepEqual(result.ready.map(({ id }) => id), ['name', 'spend', 'actions:offsite_conversion.fb_pixel_custom.Signup']);
  assert.match(result.skipped[0].reason, /account-specific/i);
  assert.match(result.skipped[1].reason, /picker without/);
  assert.throws(() => resolveColumns({ ...preset, levels: ['ads'] }, context), /reporting level/);
});

test('requires read-back of the exact order and exposed conversion configuration', () => {
  const ready = resolveColumns({ columns: ['name', { id: 'actions:omni_purchase', configuration: 'source configuration' }, 'spend'] }, context).ready;
  const rows = [{ label: 'Off / On' }, { label: 'Campaign' }, { label: 'Purchases', configuration: 'source configuration' }, { label: 'Amount spent' }];
  assert.equal(verifyColumns(ready, rows).verified, true);
  assert.equal(verifyColumns(ready, [rows[0], rows[1], rows[3], rows[2]]).verified, false);
  const unconfigured = rows.map((row) => ({ ...row, configuration: '' }));
  const result = verifyColumns(ready, unconfigured.filter(({ label }) => label !== 'Purchases'), unconfigured);
  assert.equal(result.verified, false);
  assert.deepEqual(result.missing, ['Purchases']);
  assert.deepEqual(result.configurationUnverified, ['Purchases']);
  assert.deepEqual(verifyColumns(ready, unconfigured.filter(({ label }) => label !== 'Purchases')).configurationUnverified, []);
});

test('recovers live Campaigns identifiers for legacy labels without guessing custom metrics', () => {
  const columns = [
    { label: 'Actions' }, { label: 'Ad set name' }, { label: 'Last significant edit' },
    { label: 'Bid strategy' }, { label: 'Campaign ID' }, { label: 'Creative diversity' },
    { label: 'Cost per 1,000 Meta Accounts reached' },
    { label: 'Hook Rate', type: 'custom' },
  ];
  const discovered = columns.map(({ label }) => ({ label, id: '', accountId: context.accountId, level: context.level }));
  const plan = resolveColumns({ columns }, context, discovered);
  assert.deepEqual(plan.ready.map(({ id }) => id), ['name', 'recommendations_guidance', 'campaign_name', 'bid', 'campaign_group_id',
    'creative_diversity_label', 'cpp']);
  assert.deepEqual(plan.skipped.map(({ label }) => label), ['Last significant edit', 'Hook Rate']);
  assert.match(plan.skipped[1].reason, /visible in the destination picker/i);
  const rendered = ['Campaign', 'Actions', 'Ad set name', 'Bid strategy', 'Campaign ID', 'Creative diversity',
    'Cost per 1,000 Meta Accounts reached'].map((label) => ({ label }));
  assert.equal(verifyColumns(plan.ready, rendered).verified, true);
  assert.equal(verifyColumns(plan.ready, rendered.filter(({ label }) => label !== 'Actions')).verified, false);
  assert.equal(verifyColumns([plan.ready[0], ...plan.ready.slice(2)], rendered).verified, true);
});

test('offers native selection only for a unique enabled destination custom metric', () => {
  const columns = [{ label: 'Hook Rate' }, { label: 'Hold Rate', type: 'custom' }, { label: 'Ad set name' }];
  const discovered = [
    { label: 'Hook Rate', source: 'custom' },
    { label: 'Hold Rate', source: 'custom', disabled: true },
    { label: 'Ad set name', source: 'account' },
  ].map((row) => ({ ...row, id: '', accountId: context.accountId, level: context.level }));
  const plan = resolveColumns({ columns }, context, discovered);
  assert.deepEqual(plan.skipped.filter(({ nativeSelection }) => nativeSelection).map(({ label }) => label), ['Hook Rate']);
  assert.equal(resolveColumns({ columns }, context, [...discovered, discovered[0]]).skipped.some(({ nativeSelection }) => nativeSelection), false);
});

test('verifies the four live video labels while retaining unresolved capture rows', () => {
  const ready = resolveColumns({ columns: ['name', 'cost_per_action_type:video_view', 'cost_per_thruplay:video_view',
    'video_thruplay_watched_actions:video_view', 'video_avg_time_watched_actions:video_view'] }, context).ready;
  const rows = ['Campaign', 'Cost per 3-second video play', 'Cost per 15-second ThruPlay', '15-second ThruPlays',
    'Video average play time'].map((label) => ({ label }));
  assert.equal(verifyColumns(ready, rows).verified, true);
  assert.deepEqual(draftColumns([...rows, { label: 'Unidentified metric' }], 'campaigns', url).map(({ id }) => id),
    [...ready.map(({ id }) => id), '']);
});

test('keeps the fixed reporting identity when Meta disables its picker checkbox', () => {
  for (const [level, identity] of [['campaigns', 'Campaign'], ['adsets', 'Ad set'], ['ads', 'Ad']]) {
    const destination = { accountId: '300', level };
    const metrics = [{ id: '', label: identity, disabled: true, ...destination },
      { id: 'spend', label: 'Amount spent', disabled: true, ...destination }];
    const plan = resolveColumns({ columns: [{ label: identity }, { id: 'name', label: 'Campaign name' }, 'spend', 'impressions'] }, destination, metrics);
    assert.deepEqual(plan.ready.map(({ id, label }) => [id, label]), [['name', identity], ['impressions', 'Impressions']]);
    assert.deepEqual(plan.skipped.map(({ label }) => label), ['Amount spent']);
  }
});

test('migrates ordered legacy entries and retains incompatible data for manual review', () => {
  const legacy = [{ id: 'own', name: 'My reports', level: 'campaigns', metrics: [{ name: 'Campaign', mandatory: true },
    { name: 'Impressions' }, { name: 'Unmapped metric' }] }, { id: 'bad', name: 'Broken', metrics: [] }];
  const result = migrateLegacy(legacy);
  assert.deepEqual(result.presets.at(-1).columns.map(({ id }) => id), ['name', 'impressions', '']);
  assert.match(result.migration.join(' '), /My reports.*Broken/);
  assert.deepEqual(importLibrary(exportLibrary(result)).presets, result.presets);
});

test('versions imports, rejects malformed schemas, and restores missing defaults without overwriting edits', () => {
  const state = defaults();
  state.presets[0].name = 'Edited default';
  state.presets.pop();
  restoreDefaults(state);
  assert.equal(state.presets[0].name, 'Edited default');
  assert.equal(state.presets.length, 15);
  assert.throws(() => importLibrary({ ...exportLibrary(state), version: 100 }));
  assert.throws(() => importLibrary({ ...exportLibrary(state), presets: [{ ...state.presets[0], columns: ['name', 'name'] }] }), /duplicate/i);
  assert.throws(() => importLibrary({ ...exportLibrary(state), presets: [{ ...state.presets[0], category: 'missing' }] }), /category/);
});

test('serializes storage changes, declines stale edits, and merges partial catalog discovery', async () => {
  const cache = { accountColumnPresetsV1: [{ id: 'mine', name: 'My view', metrics: [{ name: 'Impressions' }] }] };
  const jobs = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const priorChrome = globalThis.chrome;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request(key, work) {
    const job = (jobs.get(key) || Promise.resolve()).then(work, work);
    jobs.set(key, job);
    return job;
  } } } });
  globalThis.chrome = { storage: { local: {
    get(keys) { return structuredClone(Object.fromEntries([].concat(keys).filter((key) => Object.hasOwn(cache, key)).map((key) => [key, cache[key]]))); },
    set(values) { Object.assign(cache, structuredClone(values)); },
  } } };
  try {
    await Promise.all([readLibrary({ persist: true }), readLibrary({ persist: true })]);
    assert.deepEqual(cache.adopsColumnLegacyBackupV1, cache.accountColumnPresetsV1);
    assert.equal(cache[LIBRARY_KEY].presets.length, 16);
    cache[LIBRARY_KEY].presets.push({ id: 'default-15', origin: 'default' }, { id: 'saved-copy', origin: 'custom' });
    const current = await readLibrary();
    assert.ok(!current.presets.some(({ id }) => id === 'default-15'));
    assert.ok(current.presets.some(({ id }) => id === 'saved-copy'));
    await Promise.all([editLibrary((state) => { state.presets[0].enabled = false; }),
      editLibrary((state) => { state.presets[1].name = 'Changed'; })]);
    assert.equal(cache[LIBRARY_KEY].presets[0].enabled, false);
    assert.equal(cache[LIBRARY_KEY].presets[1].name, 'Changed');
    await assert.rejects(editLibrary(() => {}, 0), /another tab/);
    await saveDiscovery('300', 'campaigns', { partial: true, metrics: [{ id: 'one', label: 'One' }] });
    const latest = await saveDiscovery('300', 'campaigns', { partial: true, metrics: [{ id: 'two', label: 'Two' }] });
    assert.deepEqual(latest.metrics.map(({ id, previous }) => [id, previous]), [['one', true], ['two', undefined]]);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'navigator', previous); else delete globalThis.navigator;
    globalThis.chrome = priorChrome;
  }
});
