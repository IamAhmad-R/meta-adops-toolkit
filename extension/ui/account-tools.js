import { managerAccount, MANAGER_URL } from '../src/core/context.js';
import { featureSettings } from '../src/core/features.js';
import { formatBudget } from '../src/features/budget-summary.js';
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
const stages = {
  'read-edges': 'Reading campaigns and ad sets',
  'campaigns-ready': 'Reading ad sets',
  'adsets-ready': 'Reading campaigns',
  'calculate-budgets': 'Calculating budgets',
};
let running;
chrome.runtime.onMessage.addListener((message, sender) => {
  if (!running || running.controller.signal.aborted || sender.id !== chrome.runtime.id || message?.action !== 'accountToolProgress' ||
      message.requestId !== running.id || sender.tab ||
      !Object.hasOwn(stages, message.stage)) return;
  if (message.stage === 'calculate-budgets') running.budgetReady = true;
  if (message.stage === 'campaigns-ready' || message.stage === 'adsets-ready') running.edgesReady.add(message.stage);
  if ((!running.budgetReady && running.edgesReady.size === 2) ||
      (running.budgetReady && message.stage !== 'calculate-budgets')) return;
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
  const search = el('input', null, { type: 'search', placeholder: 'Name or campaign ID' });
  const type = options(el('select'), [['all', 'All campaigns'], ['ABO', 'ABO'], ['CBO', 'CBO']]);
  const sort = options(el('select'), [['daily', 'Highest daily budget'], ['lifetime', 'Highest lifetime budget'], ['name', 'Campaign name']]);
  const results = el('div', null, { class: 'account-stack' });
  let summary;
  tabMenu(account, tabs, String(srcTab));
  if (srcAccount && !tabs.some((entry) => entry.tab.id === srcTab && entry.accountId === srcAccount)) account.value = '';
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
  const sourcePanel = section('Source account', toolbar(label('Ads Manager tab', account), refresh, refreshTabs));
  sourcePanel.classList.add('budget-source');
  scope.append(sourcePanel, results);
  account.onchange = () => { summary = null; drawEmpty(); status(); };

  function drawEmpty() {
    const message = account.value ? 'Refresh the calculation to load budgets for this account.' :
      'Choose an open Ads Manager tab to calculate its configured budgets.';
    results.replaceChildren(section('Budget summary', muted(message)));
  }

  async function calculate() {
    if (running) return;
    const pinned = tabs.find(({ tab }) => String(tab.id) === account.value);
    if (!pinned) throw new Error('Open an Ads Manager account and choose its tab.');
    await processing('Reading account details', async (job) => {
      await verifyTab(pinned);
      job.controller.signal.throwIfAborted();
      const response = await chrome.runtime.sendMessage({ action: 'calculateActiveBudgets',
        tabId: pinned.tab.id, accountId: pinned.accountId, requestId: job.id });
      job.controller.signal.throwIfAborted();
      if (!response?.ok) throw new Error(response?.error || 'The budget request failed.');
      summary = response.result;
      draw();
    });
  }

  function draw() {
    if (!summary) return;
    const { account, rows, excluded, warnings, partial, daily, lifetime, totals, aboPercent, calculatedAt } = summary;
    const money = (value) => formatBudget(value, account.currency);
    const uncertain = excluded.filter((entry) => entry.unclassified).length;
    const coverage = partial ? 'Partial results. At least one API response or page could not be read.' :
      uncertain ? 'Some budgets could not be verified. Totals cover the classified records.' : 'All requested API pages loaded.';
    const headline = section(account.name);
    headline.classList.add('account-summary');
    const accountMeta = el('div', null, { class: 'account-summary-meta' });
    accountMeta.append(muted(`Account ${account.id} / ${account.currency} / ${account.timezone_name || 'Time zone unavailable'}`),
      muted(`Last calculated ${new Date(calculatedAt).toLocaleString()}`));
    headline.append(accountMeta);
    const summaries = el('div', null, { class: 'budget-summaries' });
    for (const [title, period, amount] of [['Daily budget', 'daily', daily], ['Lifetime budget', 'lifetime', lifetime]]) {
      const group = el('div', null, { class: 'budget-summary', 'data-period': period });
      const metrics = el('dl', null, { class: 'account-metrics' });
      for (const [kind, caption, value] of [
        ['combined', `Combined ${period}`, money(amount)],
        ['abo', `ABO ${period}`, money(totals.ABO[period])],
        ['cbo', `CBO ${period}`, money(totals.CBO[period])],
      ]) {
        const tile = el('div', null, { class: 'budget-metric', 'data-budget-kind': kind });
        tile.append(el('dt', caption), el('dd', value));
        metrics.append(tile);
      }
      group.append(el('h3', title), metrics);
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
    headline.append(summaries, muted(`Active coverage: ${totalsLabel('ABO')} and ${totalsLabel('CBO')}`),
      muted('Budget values represent configured amounts and are separate from actual spend.'),
      el('p', coverage, { class: 'account-coverage', 'data-tone': partial || uncertain ? 'warning' : 'success' }));
    for (const warning of warnings) headline.append(el('p', warning, { class: 'account-coverage', 'data-tone': 'warning' }));
    const tableRegion = el('div', null, { class: 'campaign-results' });
    const count = el('p', null, { class: 'muted', role: 'status' });
    let shown = [];
    const copy = action('Copy budget summary', async () => {
      const copied = await copyText([account.name, coverage, `Daily: ${money(daily)} / ABO ${money(totals.ABO.daily)} / CBO ${money(totals.CBO.daily)}`,
        `Lifetime: ${money(lifetime)} / ABO ${money(totals.ABO.lifetime)} / CBO ${money(totals.CBO.lifetime)}`].join('\n'));
      status(copied ? 'Budget summary copied.' : 'Clipboard access was unavailable.');
    });
    const exportCsv = action('Export CSV', () => {
      const safe = (value) => /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
      const columns = ['Campaign', 'Campaign ID', 'Type', 'Active ad sets', 'Daily configured', 'Lifetime configured', 'Status', 'Coverage'];
      const csvRows = shown.map((row) => [safe(row.name), row.id, row.type, row.activeAdsets, money(row.daily),
        money(row.lifetime), row.status, coverage]);
      downloadCsv(`adops-budget-${account.id}.csv`, toCsv(csvRows, columns.map((label, i) => ({ label, get: (record) => record[i] }))));
    });
    const breakdown = section('Campaign breakdown',
      toolbar(label('Search campaigns', search), label('Budget type', type), label('Sort', sort), copy, exportCsv), count, tableRegion);

    function drawCampaigns() {
      const query = search.value.trim().toLocaleLowerCase();
      shown = rows.filter((row) => (type.value === 'all' || type.value === row.type) &&
        (!query || row.name.toLocaleLowerCase().includes(query) || String(row.id).includes(query)));
      shown.sort((a, b) => sort.value === 'name' ? a.name.localeCompare(b.name) :
        BigInt(a[sort.value]) === BigInt(b[sort.value]) ? a.name.localeCompare(b.name) :
          BigInt(a[sort.value]) < BigInt(b[sort.value]) ? 1 : -1);
      count.textContent = `${number(shown.length)} of ${entityCount(rows.length, 'campaign')}`;
      tableRegion.replaceChildren(shown.length ? table(
        ['Campaign', 'ID', 'Type', 'Active ad sets', 'Daily budget', 'Lifetime budget', 'Status', 'Ads Manager'],
        shown.map((row) => {
          const detail = el('details');
          const link = campaignLink(account.id, row.id);
          link.setAttribute('aria-label', `View campaign ${row.name}`);
          detail.append(el('summary', row.name), ...row.adsets.map((set) =>
            muted(set.period ? `${set.name} / ${set.period} / ${money(set.amount)}` : `${set.name} / ${set.status}`)));
          return [detail, row.id, row.shared ? 'ABO / sharing' : row.type, row.activeAdsets,
            row.daily !== '0' ? money(row.daily) : '—', row.lifetime !== '0' ? money(row.lifetime) : '—',
            row.status, link];
        }), 'Campaign budgets') : muted(rows.length ? 'No campaigns match these filters.' : 'No eligible campaigns for this account.'));
    }
    search.oninput = type.onchange = sort.onchange = drawCampaigns;
    drawCampaigns();
    const exceptions = section(`Excluded or unclassified entities (${number(excluded.length)})`);
    if (excluded.length) {
      const detail = el('details');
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
