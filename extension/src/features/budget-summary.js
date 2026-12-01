import { call } from '../lib/api.js';

// Meta's published Marketing API offsets differ from some ISO 4217 minor units.
// https://developers.facebook.com/documentation/ads-commerce/marketing-api/currencies
const WHOLE = new Set('CLP COP CRC HUF ISK IDR JPY KRW PYG TWD VND'.split(' '));
const HUNDREDTHS = new Set(('DZD ARS AUD BHD BDT BOB BGN BRL GBP CAD CNY HRK CZK DKK EGP EUR GTQ HNL HKD INR ILS JOD KES LVL LTL MOP MYR MXN NZD NIO NGN NOK PKR PEN PHP PLN QAR RON RUB SAR RSD SGD SKK ZAR SEK CHF THB TRY AED UAH USD UYU VEF FBZ VES').split(' '));
const ID = /^\d{1,30}$/;
const COMMON = 'id,name,status,effective_status,daily_budget,lifetime_budget,start_time';
const CAMPAIGN = COMMON + ',stop_time';
const ADSET = COMMON + ',campaign_id,end_time';
const LIMITS = 'daily_min_spend_target,daily_spend_cap,lifetime_min_spend_target,lifetime_spend_cap';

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

function scheduleState(entity, now, localClock) {
  const status = entity.status || entity.configured_status;
  if (status && status !== 'ACTIVE') return `Configured status: ${status}`;
  if (entity.effective_status !== 'ACTIVE') return entity.effective_status ?
    `Effective status: ${entity.effective_status}` : 'Effective status unavailable';
  for (const [value, isStart] of [[entity.start_time, true], [entity.end_time || entity.stop_time, false]]) {
    if (!value) continue;
    const zoneExplicit = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
    const timestamp = Date.parse(zoneExplicit ? value : value.length === 10 ? `${value}T00:00:00Z` : `${value}Z`);
    const reference = zoneExplicit ? now : localClock;
    if (!Number.isFinite(timestamp) || !Number.isFinite(reference)) return 'Schedule could not be verified';
    if (isStart && timestamp > reference) return 'Future schedule';
    if (!isStart && timestamp <= reference) return 'Completed schedule';
  }
  return null;
}

export function calculateBudgets(account, campaigns, adsets, { now = Date.now(), warnings = [] } = {}) {
  const rows = [];
  const excluded = [];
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
    const reason = scheduleState(campaign, now, localClock);
    const candidates = children.get(id) || [];
    if (reason) {
      exclude(campaign, 'Campaign', reason, reason.includes('unavailable') || reason.includes('verified'));
      for (const set of candidates) exclude(set, 'Ad set', `Parent excluded: ${reason}`);
      continue;
    }
    const eligible = candidates.filter((set) => {
      const why = scheduleState(set, now, localClock);
      if (why) exclude(set, 'Ad set', why, why.includes('unavailable') || why.includes('verified'));
      return !why;
    });
    if (!eligible.length) { exclude(campaign, 'Campaign', 'No eligible active ad sets'); continue; }
    const budget = ownership(campaign);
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
      if (type === 'ABO') campaignTotal[budget.period] += budget.amount;
      setRows.push({ id: String(set.id), name: set.name || String(set.id), status: set.effective_status,
        period: type === 'ABO' ? budget.period : null, amount: type === 'ABO' ? String(budget.amount) : null });
    }
    if (!setRows.length) { exclude(campaign, 'Campaign', 'No eligible ad sets with a verified budget', true); continue; }
    if (type === 'CBO') campaignTotal[budget.period] = budget.amount;
    const { daily, lifetime } = campaignTotal;
    totals[type].daily += daily;
    totals[type].lifetime += lifetime;
    totals[type].campaigns += 1;
    totals[type].adsets += setRows.length;
    rows.push({ id, name: campaign.name || id, type, status: campaign.effective_status,
      daily: String(daily), lifetime: String(lifetime), shared: campaign.is_adset_budget_sharing_enabled === true,
      activeAdsets: eligible.length, adsets: setRows });
  }
  const daily = totals.ABO.daily + totals.CBO.daily;
  const lifetime = totals.ABO.lifetime + totals.CBO.lifetime;
  const aboPercent = daily ? Number((totals.ABO.daily * 10000n + daily / 2n) / daily) / 100 : null;
  for (const item of Object.values(totals)) {
    item.daily = String(item.daily);
    item.lifetime = String(item.lifetime);
  }
  return { account, rows, excluded, warnings, totals, daily: String(daily), lifetime: String(lifetime),
    aboPercent, cboPercent: aboPercent === null ? null : 100 - aboPercent, calculatedAt: now };
}

// GET only. Rebuild the next request from Graph's opaque cursor, never paging.next.
async function readEdge(accountId, edge, required, optional, request, check) {
  const records = [];
  const warnings = [];
  const seen = new Set();
  let after;
  let fields = required + ',' + optional;
  async function page() {
    const params = new URLSearchParams({ fields, limit: '100' });
    if (after) params.set('after', after);
    return request(`act_${accountId}/${edge}?${params}`);
  }
  for (;;) {
    await check();
    try {
      let result;
      try { result = await page(); }
      catch (error) {
        if (after || Number(error.code) !== 100 || !/field|nonexisting/i.test(error.message)) throw error;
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

export async function fetchBudgetSummary(accountId, { request = call, check = () => {}, progress = () => {} } = {}) {
  if (!ID.test(accountId || '')) throw new Error('Invalid Ads Manager account.');
  await check();
  const result = await request(`act_${accountId}?fields=account_id,name,currency,timezone_name`);
  if (String(result?.account_id) !== accountId || !/^[A-Z]{3}$/.test(result.currency || '')) {
    throw new Error('Meta returned an unexpected account or currency.');
  }
  const account = { id: accountId, name: result.name || accountId, currency: result.currency, timezone_name: result.timezone_name };
  progress('read-edges');
  const [campaigns, adsets] = await Promise.all([
    readEdge(accountId, 'campaigns', CAMPAIGN, 'is_adset_budget_sharing_enabled', request, check)
      .then((result) => { progress('campaigns-ready'); return result; }),
    readEdge(accountId, 'adsets', ADSET, LIMITS, request, check)
      .then((result) => { progress('adsets-ready'); return result; }),
  ]);
  await check();
  progress('calculate-budgets');
  return { ...calculateBudgets(account, campaigns.records, adsets.records, { warnings: [...campaigns.warnings, ...adsets.warnings] }),
    partial: campaigns.partial || adsets.partial };
}
