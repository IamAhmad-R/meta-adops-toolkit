import { managerAccount } from '../core/context.js';
import { NATIVE_METRICS } from './column-catalog.js';

export const LEVELS = ['campaigns', 'adsets', 'ads'];
export const LEVEL_NAMES = { campaigns: 'Campaigns', adsets: 'Ad sets', ads: 'Ads' };
const identityLabels = { campaigns: ['Campaign', 'Campaign name'], adsets: ['Ad set', 'Ad set name'], ads: ['Ad', 'Ad name'] };
const system = new Set(['row_selector', 'toggle', 'suggestions_toggle']);
// These exact labels were checked against the native Campaigns picker after opening the URL.
const campaignColumnIds = new Map([
  ['actions', 'recommendations_guidance'],
  ['ad set name', 'campaign_name'],
  ['bid strategy', 'bid'],
  ['campaign id', 'campaign_group_id'],
  ['cost per 1,000 meta accounts reached', 'cpp'],
  ['creative diversity', 'creative_diversity_label'],
]);
const headOnly = new Set(['off / on', 'select', 'checkbox to select all the ads']);
const wrappers = new Set(['forObjectType', 'forAttributionWindowType']);
const queryColumns = new Set(['act', 'columns', '$columns', 'column_preset', 'quick_view_id']);
const aliases = {
  'cpm': ['CPM (cost per 1,000 impressions)'], 'cpc': ['CPC (all)'],
  'cost_per_action_type:link_click': ['CPC (cost per link click)'], 'website_ctr:link_click': ['CTR (link click-through rate)'],
  'purchase_roas:omni_purchase': ['Purchase ROAS (return on ad spend)'],
  'action_values:omni_purchase': ['Purchases conversion value'],
  'average_purchases_conversion_value:omni_purchase': ['Average purchases conversion value'],
  'actions:landing_page_view': ['Website landing page views'], 'bid': ['Bid strategy'],
  'link_url': ['Link (ad settings)'], 'location': ['Audience location (Ad set settings)'],
  'related_page': ['Page name'], 'campaign_group_id': ['Campaign ID'], 'campaign_id': ['Campaign ID', 'Ad set ID'],
  'adgroup_id': ['Ad ID'], 'adset_id': ['Ad set ID'],
  'cost_per_action_type:video_view': ['Cost per 3-second video play'],
  'cost_per_thruplay:video_view': ['Cost per 15-second ThruPlay'],
  'video_thruplay_watched_actions:video_view': ['ThruPlay', '15-second ThruPlays'],
  'video_avg_time_watched_actions:video_view': ['Video average play time'],
};
export const nativeCatalog = new Map(NATIVE_METRICS.map(([id, label, category]) => [id,
  { id, label, category, aliases: aliases[id] || [], source: 'native', verification: 'reference' }]));

export const normalized = (value) => String(value ?? '').normalize('NFKC').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

function splitList(text) {
  if (typeof text !== 'string') throw new Error('Invalid column list.');
  if (!text.trim()) return [];
  const tokens = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (depth < 0 || depth > 24) throw new Error('Unbalanced column identifier.');
    if (char === ',' && !depth) {
      tokens.push(text.slice(start, index).trim());
      start = index + 1;
    }
  }
  if (depth) throw new Error('Unbalanced column identifier.');
  tokens.push(text.slice(start).trim());
  if (tokens.some((token) => !token)) throw new Error('Empty column identifier.');
  return tokens;
}

export function columnBase(value) {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return '';
  const token = value.trim();
  const call = token.match(/^([a-zA-Z]+)\((.*)\)$/);
  if (!call) return /^[\p{L}\p{N}_][\p{L}\p{N}_.: -]*$/u.test(token) ? token : '';
  if (!wrappers.has(call[1])) return '';
  try {
    const args = splitList(call[2]);
    return args.length === 2 && /^[\w.-]+$/.test(args[1]) ? columnBase(args[0]) : '';
  } catch { return ''; }
}

export function parseColumnList(text) {
  const tokens = splitList(text);
  if (tokens.some((token) => !columnBase(token))) throw new Error('Invalid column identifier.');
  return tokens;
}

export function metricType(id) {
  const base = columnBase(id);
  if (!base || base.startsWith('_custom:') || system.has(base)) return 'unsupported';
  if (/^custom_derived_metrics:\d+$/i.test(base)) return 'custom';
  if (/custom_conversion|fb_pixel_custom\./i.test(base)) return 'conversion';
  return 'native';
}

export function isCustomMetric(metric) {
  return metric?.type === 'custom' || metric?.source === 'custom' || metricType(metric?.id) === 'custom' ||
    (!metric?.id && /^(?:hook|hold) rate$/i.test(metric?.label || ''));
}

export function reportingContext(value) {
  const context = managerAccount(value);
  if (!context?.level) return null;
  const url = new URL(value);
  return /^\/adsmanager\/manage\/(?:campaigns|adsets|ads)(?:\/|$)/.test(url.pathname) ? context : null;
}

export function sameReportingContext(left, right) {
  return Boolean(left && right && left.accountId === right.accountId && left.level === right.level);
}

export function reportingUrl(value, columns) {
  const context = reportingContext(value);
  if (!context || !columns.length || columns.some((id) => metricType(id) === 'unsupported')) throw new Error('Invalid reporting view.');
  const url = new URL(value);
  const params = new URLSearchParams([['act', context.accountId], ['columns', columns.join(',')]]);
  for (const [key, field] of url.searchParams) if (!queryColumns.has(key)) params.append(key, field);
  url.search = params.toString();
  return url.href;
}

export function metricLabels(id, level, fallback = '') {
  const base = columnBase(id);
  if (base === 'name') return identityLabels[level] || [];
  const entry = nativeCatalog.get(base);
  return [...new Set([entry?.label, ...(entry?.aliases || []), fallback].filter(Boolean))];
}

export function migrationMetric(metric) {
  const label = String(metric?.name || '').trim();
  if (!label) return null;
  const custom = metric.custom || metric.formula || /^(?:hook|hold) rate$/i.test(label);
  if (custom) return { id: metricType(metric.id) === 'custom' ? metric.id : '', label, type: 'custom', configuration: metric.configuration || '',
    ...(typeof metric.formula === 'string' ? { formula: metric.formula } : {}) };
  if (Object.values(identityLabels).some((names) => names.some((name) => normalized(name) === normalized(label))) && metric.mandatory) {
    return { id: 'name', label, configuration: metric.configuration || '' };
  }
  const matches = [...nativeCatalog.values()].filter((entry) => metricLabels(entry.id, 'campaigns').some((name) => normalized(name) === normalized(label)));
  const id = nativeCatalog.has(metric.id) ? metric.id : matches.length === 1 ? matches[0].id : '';
  return { id, label, configuration: metric.configuration || '' };
}

export function resolveColumns(preset, context, discovered = []) {
  const ready = [];
  const skipped = [];
  const seen = new Set();
  const inView = discovered.filter((entry) => entry.level === context.level && entry.accountId === context.accountId);
  const levels = preset.levels || [];
  if (levels.length && !levels.includes(context.level)) throw new Error('This preset does not support the current reporting level.');
  for (const [index, reference] of preset.columns.entries()) {
    const metric = typeof reference === 'string' ? { id: reference } : reference;
    const { configuration } = metric;
    let { id } = metric;
    if (!id && metric.type !== 'custom' && metricLabels('name', context.level).some((label) => normalized(label) === normalized(metric.label))) id = 'name';
    if (!id && metric.type !== 'custom' && context.level === 'campaigns') id = campaignColumnIds.get(normalized(metric.label)) || id;
    if (id === 'name') {
      if (seen.has(id)) continue;
      seen.add(id);
      const [label] = metricLabels(id, context.level);
      ready.push({ id, label, displayNames: metricLabels(id, context.level) });
      continue;
    }
    const named = !id && inView.filter((entry) => normalized(entry.label) === normalized(metric.label));
    if (named?.length === 1 && metric.type !== 'custom' && metricType(named[0].id) === 'native') id = named[0].id;
    const base = columnBase(id);
    const catalog = nativeCatalog.get(base);
    const type = metric.type === 'custom' ? 'custom' : metricType(id);
    const label = metric.label || metricLabels(id, context.level)[0] || id || 'Unmapped column';
    const exact = inView.filter((entry) => entry.id && entry.id === id);
    const displayNames = metricLabels(id, context.level, label).map(normalized);
    const match = exact.length ? exact : inView.filter((entry) => normalized(entry.label) === normalized(label) ||
      displayNames.includes(normalized(entry.label)));
    let reason = '';
    if (type === 'custom' && !id) reason = match.length === 1 ? 'Visible in the destination picker, but Meta does not expose a verified account-specific identifier.' :
      'Account-specific metric could not be verified in the destination.';
    else if (type === 'unsupported' && !id) reason = match.length === 1 ? 'Visible in Meta’s picker without a verified URL identifier.' :
      match.length > 1 ? 'Multiple matching entries in Meta’s picker.' : 'No verified URL identifier.';
    else if (type === 'unsupported') reason = 'Meta cannot apply this identifier.';
    else if (seen.has(id)) reason = 'Duplicate column identifier.';
    else if (match.length === 1 && match[0].disabled) reason = 'Meta’s picker disables this column in the current view.';
    else if (type !== 'native' && exact.length !== 1) reason = 'Account-specific metric could not be verified in the destination.';
    else if (!catalog && exact.length !== 1) reason = 'No verified standard identifier or unique destination match.';
    if (reason) {
      const nativeSelection = match.length === 1 && match[0].source === 'custom' && !match[0].disabled && !exact.length;
      skipped.push({ label, reason: nativeSelection ? 'Select the destination metric by name in Meta’s picker.' : reason, index,
        ...(nativeSelection ? { nativeSelection: true } : {}) });
    }
    else {
      seen.add(id);
      ready.push({ id, label, configuration, displayNames: metricLabels(id, context.level, match[0]?.label || metric.label) });
    }
  }
  if (ready.length && !seen.has('name')) ready.unshift({ id: 'name', label: identityLabels[context.level][0], displayNames: identityLabels[context.level] });
  return { ready, skipped };
}

export function verifyColumns(ready, observed, headers = observed) {
  const requestsActions = ready.some(({ id }) => id === 'recommendations_guidance');
  const actual = observed.filter((row) => !system.has(row.id) && !headOnly.has(normalized(row.label)) &&
    (requestsActions || !(row.id === 'recommendations_guidance' || !row.id && normalized(row.label) === 'actions')));
  const usage = new Map();
  for (const item of ready) for (const label of new Set(item.displayNames.map(normalized))) usage.set(label, (usage.get(label) || 0) + 1);
  const identifies = (row, expected) => {
    if (row.id && row.id !== expected.id) return false;
    const label = normalized(row.label);
    if (!row.id && usage.get(label) > 1) return false;
    return row.id === expected.id || expected.displayNames.some((name) => normalized(name) === label);
  };
  const compatible = (row, expected) => identifies(row, expected) &&
    (!expected.configuration || expected.configuration === row.configuration);
  const unresolved = ready.filter((row) => !actual.some((item) => compatible(item, row)));
  const configurationUnverified = unresolved.filter((row) => row.configuration &&
    (actual.some((item) => identifies(item, row)) || headers.some((item) => identifies(item, row)))).map(({ label }) => label);
  const missing = unresolved.map(({ label }) => label);
  const verified = actual.length === ready.length && ready.every((row, index) => compatible(actual[index], row));
  return { verified, missing, configurationUnverified, observed: actual.map(({ label }) => label) };
}

export function draftColumns(rows, level, url) {
  let tokens = [];
  try { tokens = parseColumnList(new URL(url).searchParams.get('columns') || ''); } catch { /* use native row evidence */ }
  return rows.map((row, index) => {
    const known = [...nativeCatalog.keys()].filter((id) => metricLabels(id, level).some((name) => normalized(name) === normalized(row.label)));
    const token = tokens.length === rows.length ? tokens[index] : '';
    const id = row.id || (known.length === 1 && columnBase(token) === known[0] ? token : known.length === 1 ? known[0] : '');
    return { id, label: row.label, ...(row.configuration ? { configuration: row.configuration } : {}),
      ...(row.formula ? { ...(!id || metricType(id) === 'custom' ? { type: 'custom' } : {}), formula: row.formula } : {}) };
  });
}
