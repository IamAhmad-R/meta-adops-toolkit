import { managerAccount, MANAGER_URL } from '../src/core/context.js';
import { featureSettings } from '../src/core/features.js';
import { BUDGET_STATES, formatBudget } from '../src/features/budget-summary.js';
import { parseBudgetSelection } from '../src/lib/adIds.js';
import { toCsv, copyText, downloadCsv } from '../src/lib/csv.js';
import { element as el } from './research-panel.js';
import { button, options, section } from './analytics-views.js';

const params = new URLSearchParams(location.search);
const scope = document.getElementById('tool');
const notice = document.getElementById('notice');
const progressLine = document.getElementById('progress');
const progressLabel = document.getElementById('progress-label');
if (params.get('view') === 'presets') {
  params.delete('view');
  location.replace('options.html?' + params + '#column-presets');
}
const srcTab = Number(params.get('tab'));
const srcAccount = params.get('act') || '';
const status = (text = '', tone = 'info') => {
  notice.textContent = text;
  notice.dataset.tone = tone;
  notice.hidden = !text;
};
const error = (err) => status(err?.message || String(err), 'error');
const muted = (text) => el('p', text, { class: 'muted' });
const label = (name, input) => { const node = el('label', name); node.append(input); return node; };
const external = (name, href) => el('a', name, { href, target: '_blank', rel: 'noopener noreferrer' });
const toolbar = (...items) => { const node = el('div', null, { class: 'toolbar account-toolbar' }); node.append(...items); return node; };
const action = (name, run, attrs = {}) => button(name, () => Promise.resolve().then(run).catch(error), attrs);
const number = (value) => value.toLocaleString();
const stateNames = { active: 'Active', review: 'In review', processing: 'Processing', scheduled: 'Scheduled' };
const stages = {
  'read-edges': 'Reading campaigns and ad sets',
  'campaigns-ready': 'Reading ad sets',
  'adsets-ready': 'Reading campaigns',
  'calculate-budgets': 'Calculating budgets',
  'read-spend': 'Reading spend',
};
let running;
chrome.runtime.onMessage.addListener((message, sender) => {
  if (!running || running.controller.signal.aborted || sender.id !== chrome.runtime.id || message?.action !== 'accountToolProgress' ||
      message.requestId !== running.id || sender.tab ||
      !Object.hasOwn(stages, message.stage)) return;
  if (message.stage === 'calculate-budgets') running.budgetReady = true;
  if (message.stage === 'campaigns-ready' || message.stage === 'adsets-ready') running.edgesReady.add(message.stage);
  if ((!running.budgetReady && running.edgesReady.size === 2) ||
      (running.budgetReady && !['calculate-budgets', 'read-spend'].includes(message.stage))) return;
  progressLabel.textContent = stages[message.stage];
});

async function processing(message, run) {
  if (running) return;
  const job = { id: crypto.randomUUID(), controller: new AbortController(), edgesReady: new Set() };
  running = job;
  const available = [...scope.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')];
  for (const control of available) control.disabled = true;
  status();
  progressLabel.textContent = message;
  progressLine.hidden = false;
  let timer;
  try {
    const deadline = new Promise((_resolve, reject) => {
      timer = setTimeout(() => {
        const timeoutError = new Error('Budget calculation timed out. Refresh the calculation to retry.');
        job.controller.abort(timeoutError);
        reject(timeoutError);
      }, 120000);
    });
    return await Promise.race([run(job), deadline]);
  } finally {
    clearTimeout(timer);
    progressLine.hidden = true;
    for (const control of available) control.disabled = false;
    running = null;
  }
}
function table(headings, rows, name) {
  const wrap = el('div', null, { class: 'table-wrap account-tools', tabindex: '0', role: 'region', 'aria-label': name });
  const table = el('table');
  const head = table.createTHead().insertRow();
  for (const heading of headings) head.append(el('th', heading, { scope: 'col' }));
  const body = table.createTBody();
  for (const fields of rows) {
    const row = body.insertRow();
    for (const field of fields) {
      const cell = row.insertCell();
      if (field instanceof Node) cell.append(field);
      else cell.textContent = field;
    }
  }
  wrap.append(table);
  return wrap;
}

async function managerTabs() {
  const records = (await chrome.tabs.query({})).flatMap((tab) => {
    const account = managerAccount(tab.url);
    return account && tab.id ? [{ tab, ...account }] : [];
  });
  return Promise.all(records.map(async (record) => {
    const { tab, accountId, level } = record;
    const result = await chrome.tabs.sendMessage(tab.id, { action: 'columnPresets:account', accountId, level },
      { frameId: 0 }).catch(() => null);
    return { ...record, accountName: result?.result || '' };
  }));
}

function tabMenu(select, tabs, preferred = '') {
  options(select, [['', 'Choose an Ads Manager tab'], ...tabs.map(({ tab, accountId, level, accountName }) =>
    [String(tab.id), `${accountName ? `${accountName} (${accountId})` : `Account ${accountId}`} / ${level || 'Ads Manager'}`])]);
  if (preferred && tabs.some(({ tab }) => String(tab.id) === preferred)) select.value = preferred;
}

async function verifyTab(record) {
  const tab = await chrome.tabs.get(record.tab.id).catch(() => null);
  const current = managerAccount(tab?.url);
  if (!current || current.accountId !== record.accountId || current.level !== record.level) {
    throw new Error('The selected account or reporting level changed. Refresh the Ads Manager tabs.');
  }
  return tab;
}

function campaignLink(accountId, campaignId) {
  const url = new URL(MANAGER_URL.replace(/\/ads$/, '/campaigns'));
  url.searchParams.set('act', accountId);
  url.searchParams.set('selected_campaign_ids', campaignId);
  return external('View campaign', url.href);
}

function budgetUI(tabs) {
  const account = el('select');
  const coverageScope = options(el('select'), [['all', 'Whole account'], ['selected', 'Selected in Ads Manager']]);
  const search = el('input', null, { type: 'search', placeholder: 'Name or campaign ID' });
  const type = options(el('select'), [['all', 'All campaigns'], ['ABO', 'ABO'], ['CBO', 'CBO']]);
  const state = options(el('select'), [['all', 'All statuses'], ...BUDGET_STATES.map((key) => [key, stateNames[key]])]);
  const sort = options(el('select'), [['daily', 'Highest daily budget'], ['lifetime', 'Highest lifetime budget'], ['name', 'Campaign name']]);
  const results = el('div', null, { class: 'account-stack' });
  let summary;
  tabMenu(account, tabs, String(srcTab));
  if (srcAccount && !tabs.some((entry) => entry.tab.id === srcTab && entry.accountId === srcAccount)) account.value = '';
  const pinnedTab = () => tabs.find(({ tab }) => String(tab.id) === account.value);
  // Ticked rows are the likely intent. The summary heading always names the scope.
  const suggestScope = () => {
    const pinned = pinnedTab();
    coverageScope.value = pinned && parseBudgetSelection(pinned.tab.url, pinned.level) ? 'selected' : 'all';
  };
  suggestScope();
  const refreshTabs = action('Refresh tabs', async () => {
    const previous = account.value;
    tabs = await managerTabs();
    tabMenu(account, tabs, previous);
    if (!account.value && previous) {
      summary = null;
      drawEmpty();
      status('The previous Ads Manager tab is no longer available.', 'warning');
    }
  });
  const refresh = action('Refresh calculation', calculate, { class: 'account-primary' });
  const sourcePanel = section('Source account', toolbar(label('Ads Manager tab', account), label('Calculate', coverageScope), refresh, refreshTabs));
  sourcePanel.classList.add('budget-source');
  scope.append(sourcePanel, results);
  account.onchange = () => { summary = null; suggestScope(); drawEmpty(); status(); };
  coverageScope.onchange = () => { summary = null; drawEmpty(); if (account.value) calculate().catch(error); };

  function drawEmpty() {
    const message = account.value ? 'Refresh the calculation to load budgets for this account.' :
      'Choose an open Ads Manager tab to calculate its configured budgets.';
    results.replaceChildren(section('Budget summary', muted(message)));
  }

  async function calculate() {
    if (running) return;
    const pinned = pinnedTab();
    if (!pinned) throw new Error('Open an Ads Manager account and choose its tab.');
    await processing('Reading account details', async (job) => {
      const tab = await verifyTab(pinned);
      const selection = coverageScope.value === 'selected' ? parseBudgetSelection(tab.url, pinned.level) : null;
      if (selection?.isHash) throw new Error('Meta hides the IDs of a very large selection. Select fewer rows, or calculate the whole account.');
      if (coverageScope.value === 'selected' && !selection) {
        throw new Error('Nothing is selected. Tick campaigns or ad sets in Ads Manager, then refresh the calculation.');
      }
      job.controller.signal.throwIfAborted();
      const response = await chrome.runtime.sendMessage({ action: 'calculateActiveBudgets',
        tabId: pinned.tab.id, accountId: pinned.accountId, requestId: job.id,
        selection: selection && { kind: selection.kind, ids: selection.ids } });
      job.controller.signal.throwIfAborted();
      if (!response?.ok) throw new Error(response?.error || 'The budget request failed.');
      summary = response.result;
      draw();
    });
  }

  function draw() {
    if (!summary) return;
    const { account, rows, excluded, warnings, notes, partial, daily, lifetime, totals, states, spend, selection, aboPercent, calculatedAt } = summary;
    const money = (value) => formatBudget(value, account.currency);
    const spentText = (value) => value === null ? 'Unavailable' : money(value);
    const scopeText = selection ? `${selection.ids.length} selected ${selection.kind === 'campaign' ? 'campaign' : 'ad set'}${selection.ids.length === 1 ? '' : 's'} only` : 'Whole account';
    const uncertain = excluded.filter((entry) => entry.unclassified).length;
    const coverage = partial ? 'Partial results. At least one API response or page could not be read.' :
      uncertain ? 'Some budgets could not be verified. Totals cover the classified records.' : 'All requested API pages loaded.';
    const headline = section(`${account.name} · ${scopeText}`);
    headline.classList.add('account-summary');
    const accountMeta = el('div', null, { class: 'account-summary-meta' });
    accountMeta.append(muted(`Account ${account.id} / ${account.currency} / ${account.timezone_name || 'Time zone unavailable'}`),
      muted(`Last calculated ${new Date(calculatedAt).toLocaleString()}`));
    headline.append(accountMeta);
    const share = (part, whole) => Number(BigInt(part) * 1000n / BigInt(whole)) / 10;
    // Meta can spend above a daily budget on some days, so nothing left is not an error.
    const remaining = (total, spent) => spent === null ? 'Unavailable' :
      money(BigInt(total) > BigInt(spent) ? String(BigInt(total) - BigInt(spent)) : '0');
    const summaries = el('div', null, { class: 'budget-summaries' });
    for (const [title, period, amount] of [['Daily budget', 'daily', daily], ['Lifetime budget', 'lifetime', lifetime]]) {
      const group = el('div', null, { class: 'budget-summary', 'data-period': period });
      const metrics = el('dl', null, { class: 'account-metrics' });
      for (const [kind, caption, value] of [
        ['combined', `Total ${period}`, money(amount)],
        ['spent', period === 'daily' ? 'Spent today' : 'Spent so far', spentText(spend[period].total)],
        ['left', period === 'daily' ? 'Left today' : 'Left', remaining(amount, spend[period].total)],
        ['abo', `ABO ${period}`, money(totals.ABO[period])],
        ['cbo', `CBO ${period}`, money(totals.CBO[period])],
      ]) {
        const tile = el('div', null, { class: 'budget-metric', 'data-budget-kind': kind });
        tile.append(el('dt', caption), el('dd', value));
        metrics.append(tile);
      }
      group.append(el('h3', title), metrics);
      if (spend[period].total !== null && amount !== '0') {
        const used = share(spend[period].total, amount);
        const usedText = `${used}% of the ${period} budget spent${period === 'daily' ? ' today' : ''}`;
        const bar = el('div', null, { class: 'budget-used', role: 'img', 'aria-label': usedText });
        const fill = el('span', null, { 'aria-hidden': 'true' });
        fill.style.inlineSize = `${Math.min(100, used)}%`;
        bar.append(fill);
        group.append(bar, muted(usedText));
      }
      const combined = BigInt(amount);
      const aboShare = period === 'daily' ? aboPercent :
        combined > 0n ? Number((BigInt(totals.ABO.lifetime) * 10000n + combined / 2n) / combined) / 100 : null;
      if (aboShare === null) {
        group.append(muted(`${title} share is unavailable when the combined total is zero.`));
      } else {
        const split = `ABO ${aboShare.toFixed(2)}% / CBO ${(100 - aboShare).toFixed(2)}% of the configured ${period} budget`;
        const bar = el('div', null, { class: 'budget-share', role: 'img', 'aria-label': split });
        const abo = el('span', null, { 'data-budget-kind': 'abo', 'aria-hidden': 'true' });
        abo.style.inlineSize = `${aboShare}%`;
        bar.append(abo);
        group.append(bar, muted(split));
      }
      summaries.append(group);
    }
    const entityCount = (count, label) => `${number(count)} ${label}${count === 1 ? '' : 's'}`;
    const totalsLabel = (kind) => `${kind} ${entityCount(totals[kind].campaigns, 'campaign')} / ${entityCount(totals[kind].adsets, 'ad set')}`;
    const byStatus = table(['Status', 'Daily budget', 'Spent today', 'Lifetime budget', 'Spent so far'], BUDGET_STATES.map((key) =>
      [stateNames[key], money(states[key].daily), spentText(spend.daily[key]), money(states[key].lifetime), spentText(spend.lifetime[key])]), 'Budget by status');
    byStatus.classList.add('budget-states');
    headline.append(summaries, byStatus, muted(`Counted: ${totalsLabel('ABO')} and ${totalsLabel('CBO')}`),
      muted('Totals include active, in review, processing and scheduled budgets. Today follows the account time zone. Meta can spend above a daily budget on some days.'),
      el('p', coverage, { class: 'account-coverage', 'data-tone': partial || uncertain ? 'warning' : 'success' }));
    for (const note of notes) headline.append(muted(note));
    for (const warning of warnings) headline.append(el('p', warning, { class: 'account-coverage', 'data-tone': 'warning' }));
    const rowStatus = (row) => row.states.map((key) => stateNames[key]).join(', ');
    const tableRegion = el('div', null, { class: 'campaign-results' });
    const count = el('p', null, { class: 'muted', role: 'status' });
    let shown = [];
    const copy = action('Copy budget summary', async () => {
      const copied = await copyText([`${account.name} · ${scopeText}`, coverage, `Daily: ${money(daily)} / Spent today ${spentText(spend.daily.total)} / ABO ${money(totals.ABO.daily)} / CBO ${money(totals.CBO.daily)}`,
        `Lifetime: ${money(lifetime)} / Spent ${spentText(spend.lifetime.total)} / ABO ${money(totals.ABO.lifetime)} / CBO ${money(totals.CBO.lifetime)}`,
        ...BUDGET_STATES.map((key) => `${stateNames[key]}: Daily ${money(states[key].daily)} / Lifetime ${money(states[key].lifetime)}`)].join('\n'));
      status(copied ? 'Budget summary copied.' : 'Clipboard access was unavailable.');
    });
    const exportCsv = action('Export CSV', () => {
      const safe = (value) => /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
      const columns = ['Campaign', 'Campaign ID', 'Type', 'Counted ad sets', 'Daily configured', 'Spent today', 'Lifetime configured', 'Lifetime spent', 'Status', 'Scope', 'Coverage'];
      const csvRows = shown.map((row) => [safe(row.name), row.id, row.type, row.countedAdsets, money(row.daily), spentText(row.spend.daily),
        money(row.lifetime), spentText(row.spend.lifetime), rowStatus(row), scopeText, coverage]);
      downloadCsv(`adops-budget-${account.id}.csv`, toCsv(csvRows, columns.map((label, i) => ({ label, get: (record) => record[i] }))));
    });
    const breakdown = section('Campaign breakdown',
      toolbar(label('Search campaigns', search), label('Budget type', type), label('Status', state), label('Sort', sort), copy, exportCsv), count, tableRegion);

    function drawCampaigns() {
      const query = search.value.trim().toLocaleLowerCase();
      shown = rows.filter((row) => (type.value === 'all' || type.value === row.type) &&
        (state.value === 'all' || row.states.includes(state.value)) &&
        (!query || row.name.toLocaleLowerCase().includes(query) || String(row.id).includes(query)));
      shown.sort((a, b) => sort.value === 'name' ? a.name.localeCompare(b.name) :
        BigInt(a[sort.value]) === BigInt(b[sort.value]) ? a.name.localeCompare(b.name) :
          BigInt(a[sort.value]) < BigInt(b[sort.value]) ? 1 : -1);
      count.textContent = `${number(shown.length)} of ${entityCount(rows.length, 'campaign')}`;
      tableRegion.replaceChildren(shown.length ? table(
        ['Campaign', 'ID', 'Type', 'Ad sets', 'Daily budget', 'Spent today', 'Lifetime budget', 'Spent so far', 'Status', 'Ads Manager'],
        shown.map((row) => {
          const detail = el('details');
          const link = campaignLink(account.id, row.id);
          link.setAttribute('aria-label', `View campaign ${row.name}`);
          detail.append(el('summary', row.name), ...row.adsets.map((set) =>
            muted(set.period ? `${set.name} / ${stateNames[set.state]} / ${set.period} / ${money(set.amount)}` : `${set.name} / ${stateNames[set.state]}`)));
          return [detail, row.id, row.shared ? 'ABO / sharing' : row.type, row.countedAdsets,
            ...['daily', 'lifetime'].flatMap((period) => row[period] !== '0' ? [money(row[period]), spentText(row.spend[period])] : ['—', '—']),
            rowStatus(row), link];
        }), 'Campaign budgets') : muted(rows.length ? 'No campaigns match these filters.' : selection ? 'None of the selected rows has a budget to count. See the exclusions below.' : 'No eligible campaigns for this account.'));
    }
    search.oninput = type.onchange = state.onchange = sort.onchange = drawCampaigns;
    drawCampaigns();
    const exceptions = section(`Excluded or unclassified entities (${number(excluded.length)})`);
    if (excluded.length) {
      const detail = el('details');
      detail.open = Boolean(selection);
      detail.append(el('summary', `Review exclusions / ${number(uncertain)} unclassified`),
        table(['Name', 'ID', 'Entity', 'Reason'], excluded.map((entry) => [entry.name, entry.id, entry.kind, entry.reason]),
          'Excluded or unclassified entities'));
      exceptions.append(detail);
    }
    results.replaceChildren(headline, breakdown, ...(excluded.length ? [exceptions] : []));
  }
  drawEmpty();
  if (account.value && srcAccount) calculate().catch(error);
}

try {
  const settings = await featureSettings();
  if (!settings.activeBudgetCalculator) {
    scope.append(section('Feature disabled', muted('Enable this account utility from Feature Management in Settings.'),
      action('Open Settings', () => chrome.runtime.openOptionsPage())));
    status('');
  } else {
    const tabs = await managerTabs();
    status('');
    budgetUI(tabs);
  }
} catch (err) { error(err); }
