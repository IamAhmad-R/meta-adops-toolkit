import assert from 'node:assert/strict';
import { budgetOffset, calculateBudgets, fetchBudgetSummary, formatBudget } from '../extension/src/features/budget-summary.js';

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

console.log(`\n${passed} account utilities checks passed`);
