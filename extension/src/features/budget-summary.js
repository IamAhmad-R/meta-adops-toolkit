import { call } from '../lib/api.js';
import { mapLimit } from '../lib/pool.js';

// Meta's published Marketing API offsets differ from some ISO 4217 minor units.
// https://developers.facebook.com/documentation/ads-commerce/marketing-api/currencies
const WHOLE = new Set('CLP COP CRC HUF ISK IDR JPY KRW PYG TWD VND'.split(' '));
const HUNDREDTHS = new Set(('DZD ARS AUD BHD BDT BOB BGN BRL GBP CAD CNY HRK CZK DKK EGP EUR GTQ HNL HKD INR ILS JOD KES LVL LTL MOP MYR MXN NZD NIO NGN NOK PKR PEN PHP PLN QAR RON RUB SAR RSD SGD SKK ZAR SEK CHF THB TRY AED UAH USD UYU VEF FBZ VES').split(' '));
const ID = /^\d{1,30}$/;
const COMMON = 'id,name,status,effective_status,daily_budget,lifetime_budget,start_time';
const CAMPAIGN = COMMON + ',stop_time';
const ADSET = COMMON + ',campaign_id,end_time';
const LIMITS = 'daily_min_spend_target,daily_spend_cap,lifetime_min_spend_target,lifetime_spend_cap';

// Ordered from most to least live. A campaign budget takes the first state found among its ad sets.
export const BUDGET_STATES = ['active', 'review', 'processing', 'scheduled'];
const PERIODS = ['daily', 'lifetime'];
const CHUNK = 50;

export function budgetOffset(currency) {
  return WHOLE.has(currency) ? 1 : HUNDREDTHS.has(currency) ? 100 : null;
}

export function formatBudget(units, currency, locale) {
  const offset = budgetOffset(currency);
  if (!offset) return `${units} API units (${currency || 'currency unavailable'})`;
  const amount = BigInt(units);
  const digits = offset === 1 ? 0 : 2;
  const whole = amount / BigInt(offset);
  const fraction = String(amount % BigInt(offset)).padStart(digits, '0');
  const localDigits = new Intl.NumberFormat(locale, { useGrouping: false });
  return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code',
    minimumFractionDigits: digits, maximumFractionDigits: digits }).formatToParts(whole)
    .map(({ type, value }) => type === 'fraction' ? [...fraction].map((digit) => localDigits.format(Number(digit))).join('') : value).join('');
}

function readAmount(value) {
  if (value === undefined || value === null || value === '') return 0n;
  if (typeof value === 'number' && (!Number.isSafeInteger(value) || value < 0)) return null;
  return /^\d{1,40}$/.test(String(value)) ? BigInt(value) : null;
}

function ownership(entity) {
  const daily = readAmount(entity.daily_budget);
  const lifetime = readAmount(entity.lifetime_budget);
  if (daily === null || lifetime === null || (daily > 0n && lifetime > 0n)) return { invalid: true };
  if (daily > 0n) return { period: 'daily', amount: daily };
  if (lifetime > 0n) return { period: 'lifetime', amount: lifetime };
  return {};
}

function accountClock(now, zone) {
  try {
    const entries = new Intl.DateTimeFormat('en-GB', { timeZone: zone || null, year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const p = Object.fromEntries(entries.map(({ type, value }) => [type, value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  } catch { return NaN; }
}

// Returns { state } for a counted entity or { reason } for an excluded one.
function scheduleState(entity, now, localClock) {
  const status = entity.status || entity.configured_status;
  if (status && status !== 'ACTIVE') return { reason: `Configured status: ${status}` };
  if (!['ACTIVE', 'IN_PROCESS'].includes(entity.effective_status)) return { reason: entity.effective_status ?
    `Effective status: ${entity.effective_status}` : 'Effective status unavailable' };
  let state = entity.effective_status === 'IN_PROCESS' ? 'processing' : 'active';
  for (const [value, isStart] of [[entity.start_time, true], [entity.end_time || entity.stop_time, false]]) {
    if (!value) continue;
    const zoneExplicit = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
    const timestamp = Date.parse(zoneExplicit ? value : value.length === 10 ? `${value}T00:00:00Z` : `${value}Z`);
    const reference = zoneExplicit ? now : localClock;
    if (!Number.isFinite(timestamp) || !Number.isFinite(reference)) return { reason: 'Schedule could not be verified' };
    if (isStart && timestamp > reference) state = 'scheduled';
    if (!isStart && timestamp <= reference) return { reason: 'Completed schedule' };
  }
  return { state };
}

// `pending` maps an ad set to the state of its ads when none of them can deliver yet.
export function calculateBudgets(account, campaigns, adsets, { now = Date.now(), warnings = [], pending = new Map(), selection = null } = {}) {
  const rows = [];
  let excluded = [];
  const notes = [];
  // One entry per counted budget: a CBO campaign or an ABO ad set.
  const entries = [];
  const selected = selection && new Set(selection.ids);
  const localClock = accountClock(now, account.timezone_name);
  const totals = { ABO: { daily: 0n, lifetime: 0n, campaigns: 0, adsets: 0 }, CBO: { daily: 0n, lifetime: 0n, campaigns: 0, adsets: 0 } };
  function exclude(entity, kind, reason, unclassified = false) {
    excluded.push({ id: entity?.id || '', name: entity?.name || '', kind, reason, unclassified });
  }
  function unique(entities, kind) {
    const index = new Map();
    const conflicts = new Set();
    for (const entity of entities) {
      const id = String(entity?.id || '');
      if (!ID.test(id)) { exclude(entity, kind, 'Invalid ID', true); continue; }
      if (conflicts.has(id)) continue;
      const matched = index.get(id);
      if (!matched) index.set(id, entity);
      else if ([...new Set([...Object.keys(matched), ...Object.keys(entity)])].some((field) => matched[field] !== entity[field])) {
        index.delete(id);
        conflicts.add(id);
        exclude(entity, kind, 'Conflicting duplicate ID', true);
      }
    }
    return index;
  }
  const campaignIndex = unique(campaigns, 'Campaign');
  const children = new Map();
  for (const adset of unique(adsets, 'Ad set').values()) {
    const id = String(adset.campaign_id);
    if (!campaignIndex.has(id)) { exclude(adset, 'Ad set', 'Parent campaign unavailable', true); continue; }
    if (!children.has(id)) children.set(id, []);
    children.get(id).push(adset);
  }
  for (const [id, campaign] of campaignIndex) {
    const candidates = children.get(id) || [];
    const chosen = (set) => selection?.kind !== 'adset' || selected.has(String(set.id));
    if (selection?.kind === 'campaign' ? !selected.has(id) : selection && !candidates.some(chosen)) continue;
    const { reason, state: parentState } = scheduleState(campaign, now, localClock);
    if (reason) {
      exclude(campaign, 'Campaign', reason, reason.includes('unavailable') || reason.includes('verified'));
      for (const set of candidates) exclude(set, 'Ad set', `Parent excluded: ${reason}`);
      continue;
    }
    const states = new Map();
    let eligible = candidates.filter((set) => {
      const { reason: why, state } = scheduleState(set, now, localClock);
      const all = [parentState, state, pending.get(String(set.id))];
      states.set(set, ['scheduled', 'processing', 'review'].find((name) => all.includes(name)) || 'active');
      if (why) exclude(set, 'Ad set', why, why.includes('unavailable') || why.includes('verified'));
      return !why;
    });
    if (eligible.length && !eligible.some(chosen)) continue;
    if (!eligible.length) { exclude(campaign, 'Campaign', 'No eligible ad sets'); continue; }
    const budget = ownership(campaign);
    // A campaign budget cannot be divided, so its state still reflects every ad set.
    if (!budget.period) eligible = eligible.filter(chosen);
    const childBudgets = eligible.map((set) => ({ set, budget: ownership(set) }));
    if (budget.invalid || (budget.period && (campaign.is_adset_budget_sharing_enabled === true ||
        childBudgets.some(({ budget }) => budget.period || budget.invalid)))) {
      exclude(campaign, 'Campaign', 'Conflicting or invalid budget ownership', true);
      continue;
    }
    const type = budget.period ? 'CBO' : 'ABO';
    const setRows = [];
    const campaignTotal = { daily: 0n, lifetime: 0n };
    for (const { set, budget } of childBudgets) {
      if (type === 'ABO' && !budget.period) {
        exclude(set, 'Ad set', budget.invalid ? 'Conflicting or invalid budget' : 'Ad set budget unavailable', true);
        continue;
      }
      const state = states.get(set);
      if (type === 'ABO') {
        campaignTotal[budget.period] += budget.amount;
        entries.push({ kind: 'adset', id: String(set.id), campaignId: id, type, state, period: budget.period, amount: String(budget.amount) });
      }
      setRows.push({ id: String(set.id), name: set.name || String(set.id), state,
        period: type === 'ABO' ? budget.period : null, amount: type === 'ABO' ? String(budget.amount) : null });
    }
    if (!setRows.length) { exclude(campaign, 'Campaign', 'No eligible ad sets with a verified budget', true); continue; }
    const rowStates = BUDGET_STATES.filter((state) => setRows.some((set) => set.state === state));
    if (type === 'CBO') {
      rowStates.length = 1;
      campaignTotal[budget.period] = budget.amount;
      entries.push({ kind: 'campaign', id, campaignId: id, type, state: rowStates[0], period: budget.period, amount: String(budget.amount) });
      if (selection?.kind === 'adset') notes.push(`${campaign.name || id} shares one campaign budget between its ad sets, so its whole budget and spend are counted.`);
    }
    const { daily, lifetime } = campaignTotal;
    totals[type].daily += daily;
    totals[type].lifetime += lifetime;
    totals[type].campaigns += 1;
    totals[type].adsets += setRows.length;
    rows.push({ id, name: campaign.name || id, type, states: rowStates,
      daily: String(daily), lifetime: String(lifetime), shared: campaign.is_adset_budget_sharing_enabled === true,
      countedAdsets: setRows.length, adsets: setRows });
  }
  if (selection) {
    // Only problems with the chosen rows matter for a selection.
    excluded = excluded.filter((entry) => selected.has(String(entry.id)) ||
      (selection.kind === 'campaign' ? entry.kind === 'Ad set' && [...children].some(([id, sets]) => selected.has(id) && sets.some((set) => String(set.id) === String(entry.id))) :
        entry.kind === 'Campaign' && (children.get(String(entry.id)) || []).some((set) => selected.has(String(set.id)))));
    const known = new Set((selection.kind === 'campaign' ? campaigns : adsets).map(({ id }) => String(id)));
    for (const id of selected) if (!known.has(id)) exclude({ id }, selection.kind === 'campaign' ? 'Campaign' : 'Ad set', 'Not found in this account', true);
  }
  const states = Object.fromEntries(BUDGET_STATES.map((state) => [state, Object.fromEntries(PERIODS.map((period) =>
    [period, String(entries.filter((entry) => entry.state === state && entry.period === period)
      .reduce((sum, { amount }) => sum + BigInt(amount), 0n))]))]));
  const daily = totals.ABO.daily + totals.CBO.daily;
  const lifetime = totals.ABO.lifetime + totals.CBO.lifetime;
  const aboPercent = daily ? Number((totals.ABO.daily * 10000n + daily / 2n) / daily) / 100 : null;
  for (const item of Object.values(totals)) {
    item.daily = String(item.daily);
    item.lifetime = String(item.lifetime);
  }
  return { account, rows, excluded, warnings, notes, entries, states, selection, totals, daily: String(daily), lifetime: String(lifetime),
    aboPercent, cboPercent: aboPercent === null ? null : 100 - aboPercent, calculatedAt: now };
}

// Insights reports spend as a decimal in the account currency. Budgets use Meta's integer units.
export function spendUnits(value, currency) {
  const offset = budgetOffset(currency);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value ?? ''));
  if (!offset || !match) return null;
  const digits = (match[2] || '').padEnd(3, '0').slice(0, 3);
  return (BigInt(match[1] + digits) * BigInt(offset) + 500n) / 1000n;
}

// `spent` maps "period:kind:id" to units. A missing key means the spend is unknown, never zero.
export function applySpend(summary, spent) {
  const sum = (entries) => {
    let total = 0n;
    for (const { period, kind, id } of entries) {
      const value = spent.get(`${period}:${kind}:${id}`);
      if (value === undefined) return null;
      total += value;
    }
    return String(total);
  };
  const spend = Object.fromEntries(PERIODS.map((period) => {
    const entries = summary.entries.filter((entry) => entry.period === period);
    const groups = { total: sum(entries) };
    for (const type of ['ABO', 'CBO']) groups[type] = sum(entries.filter((entry) => entry.type === type));
    for (const state of BUDGET_STATES) groups[state] = sum(entries.filter((entry) => entry.state === state));
    return [period, groups];
  }));
  const rows = summary.rows.map((row) => {
    const entries = summary.entries.filter(({ campaignId }) => campaignId === row.id);
    return { ...row, spend: Object.fromEntries(PERIODS.map((period) => [period, sum(entries.filter((entry) => entry.period === period))])) };
  });
  return { ...summary, rows, spend };
}

function chunks(items) {
  return Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, index) => items.slice(index * CHUNK, (index + 1) * CHUNK));
}

// Daily budgets compare with today in the account time zone; lifetime budgets with all recorded spend.
async function readSpend(accountId, summary, request, check) {
  const jobs = PERIODS.flatMap((period) => ['campaign', 'adset'].flatMap((kind) =>
    chunks(summary.entries.filter((entry) => entry.period === period && entry.kind === kind).map(({ id }) => id))
      .map((ids) => ({ period, kind, ids }))));
  const spent = new Map();
  let failed = false;
  await mapLimit(jobs, 3, async ({ period, kind, ids }) => {
    await check();
    const params = new URLSearchParams({ level: kind, fields: `${kind}_id,spend`, limit: '100',
      date_preset: period === 'daily' ? 'today' : 'maximum',
      filtering: JSON.stringify([{ field: `${kind}.id`, operator: 'IN', value: ids }]) });
    try {
      const { data, paging } = await request(`act_${accountId}/insights?${params}`);
      if (!Array.isArray(data) || paging?.next) throw new Error('Incomplete spend report');
      const found = new Map(data.map((row) => [String(row[`${kind}_id`]), row.spend]));
      for (const id of ids) {
        // An entity missing from a complete report has not spent anything.
        const value = found.has(id) ? spendUnits(found.get(id), summary.account.currency) : 0n;
        if (value === null) failed = true;
        else spent.set(`${period}:${kind}:${id}`, value);
      }
    } catch { failed = true; }
  });
  const result = applySpend(summary, spent);
  if (failed) result.warnings = [...result.warnings, 'Some spend could not be read. It is shown as unavailable.'];
  return result;
}

// Meta reports review and processing on ads. An ad set counts as active once any of its ads is.
async function readPending(accountId, request, check) {
  const waiting = await readEdge(accountId, 'ads', 'id,adset_id,effective_status', '', request, check,
    { effective_status: '["PENDING_REVIEW","IN_PROCESS"]' });
  const pending = new Map();
  for (const ad of waiting.records) {
    const id = String(ad.adset_id);
    if (ID.test(id) && (ad.effective_status === 'PENDING_REVIEW' || !pending.has(id))) {
      pending.set(id, ad.effective_status === 'PENDING_REVIEW' ? 'review' : 'processing');
    }
  }
  const results = [waiting, ...await mapLimit(chunks([...pending.keys()]), 3, (ids) =>
    readEdge(accountId, 'ads', 'id,adset_id', '', request, check, { effective_status: '["ACTIVE"]',
      filtering: JSON.stringify([{ field: 'adset.id', operator: 'IN', value: ids }]) }))];
  for (const { records } of results.slice(1)) for (const ad of records) pending.delete(String(ad.adset_id));
  const partial = results.some((result) => result.partial);
  return { pending, partial, warnings: partial ? ['Review status could not be fully read. Some budgets may be listed under the wrong status.'] : [] };
}

// GET only. Rebuild the next request from Graph's opaque cursor, never paging.next.
async function readEdge(accountId, edge, required, optional, request, check, query = {}) {
  const records = [];
  const warnings = [];
  const seen = new Set();
  let after;
  let fields = optional ? required + ',' + optional : required;
  async function page() {
    const params = new URLSearchParams({ fields, limit: '100', ...query });
    if (after) params.set('after', after);
    return request(`act_${accountId}/${edge}?${params}`);
  }
  for (;;) {
    await check();
    try {
      let result;
      try { result = await page(); }
      catch (error) {
        if (after || !optional || Number(error.code) !== 100 || !/field|nonexisting/i.test(error.message)) throw error;
        fields = required;
        result = await page();
        warnings.push(`Optional ${edge} fields unavailable in this API version.`);
      }
      if (!Array.isArray(result?.data)) throw new Error('Invalid API response');
      records.push(...result.data);
      if (!result.paging?.next) break;
      after = result.paging?.cursors?.after;
      if (typeof after !== 'string' || !after || after.length > 4096 || seen.has(after)) throw new Error('Invalid pagination cursor');
      seen.add(after);
    } catch {
      warnings.push(`Could not finish reading ${edge}. Loaded ${records.length} records from this edge.`);
      return { records, warnings, partial: true };
    }
  }
  return { records, warnings, partial: false };
}

export async function fetchBudgetSummary(accountId, { request = call, check = () => {}, progress = () => {}, selection = null } = {}) {
  if (!ID.test(accountId || '')) throw new Error('Invalid Ads Manager account.');
  await check();
  const result = await request(`act_${accountId}?fields=account_id,name,currency,timezone_name`);
  if (String(result?.account_id) !== accountId || !/^[A-Z]{3}$/.test(result.currency || '')) {
    throw new Error('Meta returned an unexpected account or currency.');
  }
  const account = { id: accountId, name: result.name || accountId, currency: result.currency, timezone_name: result.timezone_name };
  progress('read-edges');
  const [campaigns, adsets, review] = await Promise.all([
    readEdge(accountId, 'campaigns', CAMPAIGN, 'is_adset_budget_sharing_enabled', request, check)
      .then((result) => { progress('campaigns-ready'); return result; }),
    readEdge(accountId, 'adsets', ADSET, LIMITS, request, check)
      .then((result) => { progress('adsets-ready'); return result; }),
    readPending(accountId, request, check),
  ]);
  await check();
  progress('calculate-budgets');
  const summary = calculateBudgets(account, campaigns.records, adsets.records, { selection, pending: review.pending,
    warnings: [...campaigns.warnings, ...adsets.warnings, ...review.warnings] });
  progress('read-spend');
  const withSpend = await readSpend(accountId, summary, request, check);
  await check();
  return { ...withSpend, partial: campaigns.partial || adsets.partial || review.partial };
}
