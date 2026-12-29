import assert from 'node:assert/strict';
import { parseBudgetSelection } from '../extension/src/lib/adIds.js';
import { budgetOffset, calculateBudgets, fetchBudgetSummary, formatBudget, spendUnits } from '../extension/src/features/budget-summary.js';

const now = Date.parse('2026-12-01T12:00:00Z');
const account = { id: '200', name: 'Synthetic', currency: 'USD', timezone_name: 'Asia/Karachi' };
const campaign = (id, extra) => ({ id, name: 'Campaign ' + id, status: 'ACTIVE', effective_status: 'ACTIVE', ...extra });
const adset = (id, campaign_id, extra) => ({ id, campaign_id, name: 'Set ' + id, status: 'ACTIVE', effective_status: 'ACTIVE', ...extra });
const calculate = (c, a, extra) => calculateBudgets(account, c, a, { now, ...extra });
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
await run('paused, archived, and inactive entities are excluded while scheduled ones are counted separately, including paused parents', () => {
  const result = calculate([campaign('1', { status: 'PAUSED', daily_budget: '999' }), campaign('2'),
    campaign('3', { status: 'ARCHIVED' }), campaign('4', { daily_budget: '500' })], [
    adset('11', '1'), adset('21', '2', { start_time: '2026-12-01T18:00:00', daily_budget: '50' }),
    adset('22', '2', { end_time: '2026-12-01T16:00:00', daily_budget: '50' }),
    adset('23', '2', { effective_status: 'ADSET_PAUSED', daily_budget: '50' }),
    adset('24', '2', { start_time: '2026-12-01T16:00:00+0500', daily_budget: '25' }),
  ]);
  assert.equal(result.daily, '75');
  assert.equal(result.states.active.daily, '25');
  assert.equal(result.states.scheduled.daily, '50');
  assert.deepEqual(result.rows[0].states, ['active', 'scheduled']);
  for (const reason of ['Completed', 'Parent excluded', 'No eligible']) {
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
  assert.equal(paths.filter((path) => /\/(campaigns|adsets)\?/.test(path)).length, 4);
  assert.ok(paths.every((path) => path.startsWith('act_200')));
});
await run('only optional Graph fields are retried when an API version does not support them', async () => {
  const result = await fetchBudgetSummary('200', { request: async (path) => {
    if (path.includes('is_adset_budget_sharing_enabled')) throw Object.assign(new Error('Unsupported field'), { code: 100 });
    if (/\/(campaigns|adsets|ads)\?/.test(path)) return { data: [] };
    return { account_id: '200', currency: 'JPY' };
  } });
  assert.equal(result.partial, false);
  assert.match(result.warnings.join(), /Optional campaigns fields/);
  await assert.rejects(fetchBudgetSummary('200', { request: async () => ({ account_id: '300', currency: 'USD' }) }), /unexpected account/);
});

await run('review, processing and scheduled budgets have one state each; a campaign budget follows its most live ad set', () => {
  const result = calculate([campaign('1'), campaign('2', { daily_budget: '900' }), campaign('3', { effective_status: 'IN_PROCESS' })], [
    adset('11', '1', { daily_budget: '10' }), adset('12', '1', { daily_budget: '20' }), adset('13', '1', { lifetime_budget: '40', effective_status: 'IN_PROCESS' }),
    adset('21', '2'), adset('22', '2', { start_time: '2026-12-05T00:00:00Z' }), adset('31', '3', { daily_budget: '5' }),
  ], { pending: new Map([['12', 'review'], ['21', 'review']]) });
  assert.deepEqual(result.states, { active: { daily: '10', lifetime: '0' }, review: { daily: '920', lifetime: '0' },
    processing: { daily: '5', lifetime: '40' }, scheduled: { daily: '0', lifetime: '0' } });
  assert.equal(result.daily, '935');
});
await run('a selection counts only the chosen campaigns or ad sets and explains what it leaves out', () => {
  const data = [[campaign('1'), campaign('2', { daily_budget: '900' }), campaign('3', { status: 'PAUSED' })], [
    adset('11', '1', { daily_budget: '10' }), adset('12', '1', { daily_budget: '20' }), adset('21', '2'), adset('22', '2'), adset('31', '3')]];
  const pick = (kind, ...ids) => calculate(...data, { selection: { kind, ids } });
  assert.equal(pick('campaign', '1').daily, '30');
  assert.equal(pick('adset', '12').daily, '20');
  assert.deepEqual(pick('adset', '12').excluded, []);
  const shared = pick('adset', '11', '21');
  assert.equal(shared.daily, '910');
  assert.match(shared.notes.join(), /whole budget and spend are counted/);
  const missing = pick('campaign', '3', '9');
  assert.equal(missing.daily, '0');
  assert.deepEqual(missing.excluded.map(({ id }) => id), ['3', '31', '9']);
});
await run('the selection follows the open reporting level', () => {
  const url = (query) => 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=200&' + query;
  assert.deepEqual(parseBudgetSelection(url('selected_campaign_ids=1,2&selected_adset_ids=11'), 'campaigns').ids, ['1', '2']);
  assert.deepEqual(parseBudgetSelection(url('selected_campaign_ids=1,2&selected_adset_ids=11'), 'adsets'), { kind: 'adset', ids: ['11'], isHash: false });
  assert.equal(parseBudgetSelection(url('selected_campaign_ids=1'), 'adsets').kind, 'campaign');
  assert.equal(parseBudgetSelection(url('selected_campaign_ids=03c736e9f3b0e44aa4cf42017816cce1'), 'campaigns').isHash, true);
  assert.equal(parseBudgetSelection(url(''), 'ads'), null);
});
await run('spend uses today for daily budgets, all time for lifetime, and is never zero when unknown', async () => {
  assert.equal(spendUnits('12.345', 'USD'), 1235n);
  assert.equal(spendUnits('1200', 'JPY'), 1200n);
  assert.equal(spendUnits('x', 'USD'), null);
  assert.equal(spendUnits('5', 'ZZZ'), null);
  const read = (broken) => fetchBudgetSummary('200', { request: async (path) => {
    const url = new URL(path, 'https://graph.facebook.com/');
    const query = url.searchParams;
    if (url.pathname.endsWith('/campaigns')) return { data: [campaign('1'), campaign('2', { daily_budget: '1000' }), campaign('3', { lifetime_budget: '5000' })] };
    if (url.pathname.endsWith('/adsets')) return { data: [adset('11', '1', { daily_budget: '500' }), adset('12', '1', { daily_budget: '300' }), adset('21', '2'), adset('31', '3')] };
    if (url.pathname.endsWith('/ads')) {
      if (query.get('effective_status').includes('PENDING_REVIEW')) return { data: [
        { id: '91', adset_id: '12', effective_status: 'PENDING_REVIEW' }, { id: '92', adset_id: '21', effective_status: 'PENDING_REVIEW' }] };
      assert.deepEqual(JSON.parse(query.get('filtering'))[0].value, ['12', '21']);
      return { data: [{ id: '93', adset_id: '21' }] };
    }
    if (url.pathname.endsWith('/insights')) {
      if (query.get('date_preset') === broken) throw new Error('report failed');
      if (query.get('date_preset') === 'maximum') return { data: [{ campaign_id: '3', spend: '12.50' }] };
      return { data: query.get('level') === 'campaign' ? [{ campaign_id: '2', spend: '4.00' }] : [{ adset_id: '11', spend: '1.25' }] };
    }
    return { account_id: '200', currency: 'USD', timezone_name: 'UTC' };
  } });
  const result = await read();
  assert.deepEqual(result.spend.daily, { total: '525', ABO: '125', CBO: '400', active: '525', review: '0', processing: '0', scheduled: '0' });
  assert.equal(result.spend.lifetime.total, '1250');
  assert.equal(result.states.review.daily, '300');
  assert.deepEqual(result.warnings, []);
  const failed = await read('maximum');
  assert.equal(failed.spend.lifetime.total, null);
  assert.equal(failed.spend.daily.total, '525');
  assert.match(failed.warnings.join(), /spend could not be read/);
});

console.log(`\n${passed} account utilities checks passed`);
