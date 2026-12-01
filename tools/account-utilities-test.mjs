import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { budgetOffset, calculateBudgets, fetchBudgetSummary, formatBudget } from '../extension/src/features/budget-summary.js';
import { cleanPreset, listPresets, savePreset, removePreset } from '../extension/src/features/column-presets.js';
import { managerAccount } from '../extension/src/core/context.js';

const now = Date.parse('2026-12-01T12:00:00Z');
const account = { id: '200', name: 'Synthetic', currency: 'USD', timezone_name: 'Asia/Karachi' };
const campaign = (id, extra) => ({ id, name: 'Campaign ' + id, status: 'ACTIVE', effective_status: 'ACTIVE', ...extra });
const adset = (id, campaign_id, extra) => ({ id, campaign_id, name: 'Set ' + id, status: 'ACTIVE', effective_status: 'ACTIVE', ...extra });
const calculate = (c, a) => calculateBudgets(account, c, a, { now });
let passed = 0;
async function run(name, test) {
  await test();
  passed += 1;
  console.log('ok   ' + name);
}

await run('ABO-only sums daily and lifetime separately and supports ad set budget sharing', () => {
  const result = calculate([campaign('1', { is_adset_budget_sharing_enabled: true })],
    [adset('11', '1', { daily_budget: '100' }), adset('12', '1', { lifetime_budget: '900' })]);
  assert.equal(result.daily, '100');
  assert.equal(result.lifetime, '900');
  assert.deepEqual(result.totals.ABO, { daily: '100', lifetime: '900', campaigns: 1, adsets: 2 });
  assert.equal(result.rows[0].shared, true);
});
await run('CBO-only counts each campaign once and omits child spending limits', () => {
  const result = calculate([campaign('1', { daily_budget: '500' }), campaign('2', { lifetime_budget: '800' })],
    [adset('11', '1', { daily_min_spend_target: '100' }), adset('12', '1', { daily_spend_cap: '400' }), adset('21', '2')]);
  assert.equal(result.daily, '500');
  assert.equal(result.lifetime, '800');
  assert.equal(result.totals.CBO.adsets, 3);
  assert.equal(result.aboPercent, 0);
});
await run('mixed accounts keep both ownership types and deduplicate campaign and ad set IDs', () => {
  const cbo = campaign('2', { daily_budget: '350' });
  const set = adset('11', '1', { daily_budget: '150' });
  const result = calculate([campaign('1'), cbo, cbo], [set, set, adset('21', '2')]);
  assert.equal(result.daily, '500');
  assert.equal(result.aboPercent, 30);
  assert.equal(result.cboPercent, 70);
  assert.equal(result.rows.length, 2);
});
await run('paused, archived, inactive and scheduled entities are excluded, including paused parents', () => {
  const result = calculate([campaign('1', { status: 'PAUSED', daily_budget: '999' }), campaign('2'),
    campaign('3', { status: 'ARCHIVED' }), campaign('4', { daily_budget: '500' })], [
    adset('11', '1'), adset('21', '2', { start_time: '2026-12-01T18:00:00', daily_budget: '50' }),
    adset('22', '2', { end_time: '2026-12-01T16:00:00', daily_budget: '50' }),
    adset('23', '2', { effective_status: 'ADSET_PAUSED', daily_budget: '50' }),
    adset('24', '2', { start_time: '2026-12-01T16:00:00+0500', daily_budget: '25' }),
  ]);
  assert.equal(result.daily, '25');
  for (const reason of ['Future', 'Completed', 'Parent excluded', 'No eligible']) {
    assert.ok(result.excluded.some((item) => item.reason.includes(reason)));
  }
});
await run('missing and conflicting budget fields are flagged; empty account stays zero', () => {
  const result = calculate([campaign('1'), campaign('2', { daily_budget: '125', lifetime_budget: '400' })],
    [adset('11', '1'), adset('21', '2')]);
  assert.equal(result.daily, '0');
  assert.equal(result.aboPercent, null);
  assert.ok(result.excluded.filter((item) => item.unclassified).length >= 2);
  assert.equal(calculate([], []).rows.length, 0);
  assert.equal(calculate([campaign('1', { daily_budget: '50' }), campaign('1', { daily_budget: '100' })],
    [adset('11', '1')]).daily, '0');
});
await run('currency formatting uses Meta offsets and keeps large integers exact', () => {
  assert.equal(budgetOffset('HUF'), 1);
  assert.equal(budgetOffset('BHD'), 100);
  assert.match(formatBudget('123', 'USD', 'en-US'), /1\.23/);
  assert.match(formatBudget('123', 'JPY', 'en-US'), /123$/);
  assert.match(formatBudget('123', 'BHD', 'en-US'), /1\.23/);
  assert.match(formatBudget('900719925474099399', 'USD', 'en-US'), /9,007,199,254,740,993\.99/);
  assert.match(formatBudget('123', 'ZZZ', 'en-US'), /API units/);
});
await run('read-only pagination rebuilds cursor requests and retains labeled partial data', async () => {
  const paths = [];
  const summary = await fetchBudgetSummary('200', { request: (path) => {
    paths.push(path);
    const url = new URL(path, 'https://graph.facebook.com/');
    if (url.pathname === '/act_200') return { account_id: '200', name: account.name, currency: 'USD', timezone_name: 'UTC' };
    if (url.pathname.endsWith('/campaigns')) {
      if (!url.searchParams.has('after')) return { data: [campaign('1')], paging: { next: 'https://example.com/token', cursors: { after: 'c+1' } } };
      assert.equal(url.searchParams.get('after'), 'c+1');
      return { data: [campaign('2', { daily_budget: '75' })] };
    }
    if (!url.searchParams.has('after')) return { data: [adset('11', '1', { daily_budget: '25' }), adset('21', '2')],
      paging: { next: 'https://example.com/private', cursors: { after: 'sets' } } };
    throw new Error('mock partial failure');
  } });
  assert.equal(summary.daily, '100');
  assert.equal(summary.partial, true);
  assert.equal(paths.length, 5);
  assert.ok(paths.every((path) => path.startsWith('act_200')));
});
await run('only optional Graph fields are retried when an API version does not support them', async () => {
  const result = await fetchBudgetSummary('200', { request: async (path) => {
    if (path.includes('is_adset_budget_sharing_enabled')) throw Object.assign(new Error('Unsupported field'), { code: 100 });
    if (path.includes('/campaigns') || path.includes('/adsets')) return { data: [] };
    return { account_id: '200', currency: 'JPY' };
  } });
  assert.equal(result.partial, false);
  assert.match(result.warnings.join(), /Optional campaigns fields/);
  await assert.rejects(fetchBudgetSummary('200', { request: async () => ({ account_id: '300', currency: 'USD' }) }), /unexpected account/);
});

const fixture = readFileSync(new URL('./fixtures/account-columns.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../extension/src/content/columns-ui.js', import.meta.url), 'utf8');
async function ui(id, extra = '') {
  const dom = new JSDOM(fixture, { url: `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${id}${extra}`, runScripts: 'dangerously' });
  const { window } = dom;
  window.HTMLElement.prototype.getClientRects = function () { return this.closest('[hidden]') ? [] : [1]; };
  let handler;
  window.chrome = { runtime: { id: 'fixture', getURL: (path) => 'chrome-extension://fixture/' + path,
    onMessage: { addListener: (fn) => { handler = fn; } } }, storage: { sync: { get: async () => ({ columnPresetManager: true }) },
    onChanged: { addListener() {} } } };
  window.eval(script);
  const send = (kind, data = {}) => new Promise((resolve) => handler({ action: 'columns:' + kind, accountId: id, level: 'campaigns', ...data },
    { id: 'fixture', url: 'chrome-extension://fixture/ui/account-tools.html' }, (response) => resolve(JSON.parse(JSON.stringify(response)))));
  return { window, send };
}
const standard = [{ id: 'impressions', name: 'Impressions' }, { id: 'clicks', name: 'Link clicks' }];
await run('captures ordered standard and custom definitions from the native dialog', async () => {
  const { send, window } = await ui('200');
  const response = await send('inspect');
  assert.equal(response.ok, true);
  assert.equal(response.result.presetName, 'Performance');
  assert.deepEqual(response.result.selected.slice(0, 3).map((row) => row.id), ['campaign', 'impressions', 'clicks']);
  assert.equal(response.result.selected[3].formula, 'clicks / impressions');
  assert.equal(response.result.selected[3].format, 'percentage');
  assert.deepEqual(response.result.selected[3].dependencies, ['clicks', 'impressions']);
  assert.equal(window.fixtureColumns().applies, 0);
  window.close();
});
await run('captures an already open nested, scrollable list by its separate heading', async () => {
  const { send, window } = await ui('200', '&open=1&columnsUI=semantic&long=1');
  window.document.getElementById('columns').onclick = () => { throw new Error('Unexpected menu click'); };
  const result = await send('inspect');
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.result.selected.map((row) => row.id), Array.from(window.fixtureColumns().saved));
  assert.equal(result.result.selected.length, 48);
  assert.equal(result.result.selected[0].mandatory, true);
  assert.equal(result.result.selected[6].custom, true);
  assert.equal(window.fixtureColumns().applies, 0);
  window.close();
});
await run('reads selected rows with remove controls without collecting catalog checkboxes', async () => {
  const { send, window } = await ui('200', '&open=1');
  const list = window.document.querySelector('[data-selected-columns]');
  list.replaceChildren();
  const make = (text, locked) => {
    const row = window.document.createElement('div');
    const remove = window.document.createElement('button');
    remove.setAttribute('aria-label', 'Remove ' + text);
    remove.textContent = 'Remove';
    remove.disabled = locked;
    row.append(text, remove);
    return row;
  };
  list.append(make('First metric', true), make('Second metric', false));
  const result = await send('inspect');
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.result.selected.map((row) => [row.name, row.id, row.mandatory]),
    [['First metric', '', true], ['Second metric', '', false]]);
  window.close();
});
await run('waits for rendering, prevents duplicate operations and disconnects the observer', async () => {
  const { send, window } = await ui('200', '&delay=90');
  const Original = window.MutationObserver;
  const observers = new Set();
  window.MutationObserver = class extends Original {
    observe(...args) { observers.add(this); super.observe(...args); }
    disconnect() { observers.delete(this); super.disconnect(); }
  };
  const first = send('inspect');
  const duplicate = await send('inspect');
  assert.match(duplicate.error, /already running/);
  assert.equal((await first).result.selected.length, 6);
  assert.equal(observers.size, 0);
  window.close();
});
await run('distinguishes a closed dialog, missing panel, ambiguous panels and incomplete rows', async () => {
  const { send, window } = await ui('200', '&open=1');
  const list = window.document.querySelector('[data-selected-columns]');
  const parent = list.parentElement;
  const duplicate = list.cloneNode(true);
  parent.append(duplicate);
  assert.equal((await send('inspect')).code, 'panel-ambiguous');
  duplicate.remove();
  list.setAttribute('aria-rowcount', '5');
  assert.equal((await send('inspect')).code, 'list-incomplete');
  list.removeAttribute('aria-rowcount');
  list.replaceChildren(window.document.createElement('strong'));
  list.firstChild.textContent = 'Unexpected panel markup';
  assert.equal((await send('diagnostics')).result.failure, 'structure-unsupported');
  const catalog = window.document.createElement('div');
  catalog.setAttribute('role', 'listbox');
  catalog.setAttribute('aria-label', 'Available metrics');
  catalog.innerHTML = '<div role="option">Catalog metric only</div>';
  list.after(catalog);
  list.remove();
  assert.equal((await send('diagnostics')).result.failure, 'panel-missing');
  parent.hidden = true;
  window.document.getElementById('columns').hidden = true;
  assert.equal((await send('inspect')).code, 'dialog-missing');
  window.close();
});
await run('cancels pending capture on explicit stop or account change and times out on loading', async () => {
  for (const mode of ['cancelled', 'context-changed', 'list-loading']) {
    const { send, window } = await ui('200', '&open=1&delay=timeout');
    const pending = send('inspect');
    if (mode !== 'list-loading') {
      await new Promise((resolve) => setTimeout(resolve, 30));
      if (mode === 'cancelled') await send('cancel');
      else {
        window.history.pushState({}, '', '?act=300');
        window.dispatchEvent(new window.PopStateEvent('popstate'));
      }
    }
    assert.equal((await pending).code, mode);
    assert.equal(window.fixtureColumns().applies, 0);
    window.close();
  }
});
await run('exports structure, known roles and match flags without arbitrary DOM values', async () => {
  const { send, window } = await ui('200', '&open=1');
  const list = window.document.getElementById('selected');
  list.className = 'secret-class';
  list.setAttribute('data-cookie', 'secret-cookie');
  list.firstElementChild.setAttribute('aria-label', 'secret-token');
  list.firstElementChild.setAttribute('role', 'secret-role');
  list.firstElementChild.append('secret-text');
  const { result } = await send('diagnostics');
  assert.equal(result.failure, null);
  assert.ok(result.dialogs[0].children.some((node) => node.tag === 'OL' && node.matches.some(Boolean)));
  assert.doesNotMatch(JSON.stringify(result), /secret-|conversion_123|accountId|Blended rate/);
  window.close();
});
await run('verifies destination account, reports missing metrics and keeps the mandatory column', async () => {
  assert.equal(managerAccount('https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=200&act=300'), null);
  const { send, window } = await ui('300');
  const incompatible = { id: 'reach', name: 'Reach' };
  const custom = { id: 'custom2', custom: true, name: 'Account event rate', formula: 'conversion_123 / impressions' };
  const preview = await send('preview', { metrics: [...standard, incompatible, custom], source: '200' });
  assert.deepEqual(preview.result.mandatory, ['Campaign']);
  assert.deepEqual(preview.result.missing, ['Reach']);
  assert.deepEqual(preview.result.manual, ['Account event rate']);
  const wrong = await send('apply', { token: preview.result.token, accountId: '999' });
  assert.match(wrong.error, /account or reporting level changed/);
  const applied = await send('apply', { token: preview.result.token });
  assert.equal(applied.result.verified, false);
  assert.deepEqual(applied.result.applied.map((row) => row.id), ['campaign', 'impressions', 'clicks']);
  window.close();
});
await run('verifies read-back, cancellation and unsupported order before Apply', async () => {
  for (const [suffix, claimed] of [['', true], ['&failVerify=1', false], ['&noMove=1', false]]) {
    const { send, window } = await ui('300', suffix);
    const preview = await send('preview', { metrics: standard, source: '200' });
    const result = await send('apply', { token: preview.result.token });
    assert.equal(result.result.verified, claimed);
    if (suffix === '&noMove=1') assert.equal(window.fixtureColumns().applies, 0);
    window.close();
  }
  const { send, window } = await ui('300');
  const preview = await send('preview', { metrics: [...standard, { name: 'Set as default preset' }] });
  assert.deepEqual(preview.result.missing, ['Set as default preset']);
  await send('cancel');
  assert.match((await send('apply', { token: preview.result.token })).error, /Preview the destination/);
  assert.equal(window.fixtureColumns().applies, 0);
  window.close();
});
await run('rejects duplicate native preset names and verifies a separately confirmed named save', async () => {
  const { send, window } = await ui('300');
  const preview = await send('preview', { metrics: standard, source: '200' });
  const result = await send('apply', { token: preview.result.token });
  assert.equal(result.result.verified, true);
  const token = result.result.saveToken;
  const duplicate = await send('save', { token, name: 'Performance' });
  assert.match(duplicate.error, /already exists/);
  assert.equal(window.fixtureColumns().applies, 1);
  const save = await send('save', { token, name: 'Weekly review' });
  assert.equal(save.result.nativeSaved, true);
  assert.equal(window.fixtureColumns().nativeNames[1], 'Weekly review');
  assert.deepEqual(JSON.parse(JSON.stringify(window.fixtureColumns().saved)), ['campaign', 'impressions', 'clicks']);
  window.close();
});
await run('presets save, restore and round-trip JSON with unique names and stable order', async () => {
  const saved = {};
  const previous = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request: (_key, task) => task() } } });
  globalThis.chrome = { storage: { local: {
    get: async (defaults) => structuredClone({ ...defaults, ...saved }),
    set: async (changes) => Object.assign(saved, structuredClone(changes)),
  } } };
  try {
    const preset = await savePreset({ name: 'Daily', level: 'campaigns', source: '200', metrics: standard, secret: 'discard me' });
    const restored = (await listPresets())[0];
    assert.deepEqual(restored, preset);
    assert.deepEqual(cleanPreset(JSON.parse(JSON.stringify(restored))).metrics.map((row) => row.id), ['impressions', 'clicks']);
    assert.equal(restored.secret, undefined);
    await assert.rejects(savePreset({ ...restored, name: 'DAILY' }), /already in use/);
    const rename = await savePreset({ ...restored, name: 'Renamed' }, preset.id);
    assert.equal(rename.id, preset.id);
    await removePreset(preset.id);
    assert.deepEqual(await listPresets(), []);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: previous });
    delete globalThis.chrome;
  }
});
console.log(`\n${passed} account utilities checks passed`);
