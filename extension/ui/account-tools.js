import { managerAccount, MANAGER_URL } from '../src/core/context.js';
import { featureSettings } from '../src/core/features.js';
import { formatBudget } from '../src/features/budget-summary.js';
import { cleanPreset, listPresets, savePreset, removePreset } from '../src/features/column-presets.js';
import { toCsv, copyText, downloadCsv } from '../src/lib/csv.js';
import { saveFile } from '../src/analytics/exports.js';
import { element as el } from './research-panel.js';
import { button, options, section } from './analytics-views.js';

const params = new URLSearchParams(location.search);
const scope = document.getElementById('tool');
const notice = document.getElementById('notice');
const progressLine = document.getElementById('progress');
const progressLabel = document.getElementById('progress-label');
const view = params.get('view') === 'presets' ? 'presets' : 'budget';
const srcTab = Number(params.get('tab'));
const srcAccount = params.get('act') || '';
const titles = { budget: 'Active Budget Calculator', presets: 'Column Preset Manager' };
const descriptions = {
  budget: 'Review configured daily and lifetime budgets by campaign and ad set.',
  presets: 'Capture or load an ordered column preset, then review it against another Ads Manager tab.',
};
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
const feature = view === 'budget' ? 'activeBudgetCalculator' : 'columnPresetManager';
const stages = {
  'read-edges': 'Reading campaigns and ad sets',
  'campaigns-ready': 'Reading ad sets',
  'adsets-ready': 'Reading campaigns',
  'calculate-budgets': 'Calculating budgets',
  'verify-columns': 'Verifying columns',
  'verify-native': 'Verifying the native preset',
};
let running;
chrome.runtime.onMessage.addListener((message, sender) => {
  if (!running || running.controller.signal.aborted || sender.id !== chrome.runtime.id || message?.action !== 'accountToolProgress' ||
      message.requestId !== running.id || (view === 'budget' ? sender.tab : sender.tab?.id !== running.record.tab.id) ||
      !Object.hasOwn(stages, message.stage)) return;
  if (message.stage === 'calculate-budgets') running.budgetReady = true;
  if (message.stage === 'campaigns-ready' || message.stage === 'adsets-ready') running.edgesReady.add(message.stage);
  if (view === 'budget' && ((!running.budgetReady && running.edgesReady.size === 2) ||
      (running.budgetReady && message.stage !== 'calculate-budgets'))) return;
  progressLabel.textContent = stages[message.stage];
});

async function processing(record, message, run, { cancel, timeout = 120000 } = {}) {
  if (running) return;
  const job = { id: crypto.randomUUID(), record, controller: new AbortController(), edgesReady: new Set(), cancel };
  running = job;
  const available = [...scope.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')]
    .filter((node) => !node.hasAttribute('data-cancel-operation'));
  for (const control of available) control.disabled = true;
  status();
  progressLabel.textContent = message;
  progressLine.hidden = false;
  let timer;
  try {
    const deadline = new Promise((_resolve, reject) => {
      timer = setTimeout(() => {
        const timeoutError = new Error(view === 'budget' ? 'Budget calculation timed out. Refresh the calculation to retry.' :
          'Column operation timed out. Inspect the native Customize Columns dialog before retrying.');
        job.controller.abort(timeoutError);
        void job.cancel?.(job.id).catch(() => {});
        reject(timeoutError);
      }, timeout);
    });
    return await Promise.race([run(job), deadline]);
  } finally {
    clearTimeout(timer);
    progressLine.hidden = true;
    for (const control of available) control.disabled = false;
    running = null;
  }
}
document.getElementById('title').textContent = titles[view];
document.getElementById('view-description').textContent = descriptions[view];
document.title = `${titles[view]} | Meta AdOps Toolkit`;
for (const key of Object.keys(titles)) {
  const link = document.getElementById(key + 'Link');
  const linkParams = new URLSearchParams(params);
  linkParams.set('view', key);
  link.href = '?' + linkParams;
  if (view === key) link.setAttribute('aria-current', 'page');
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
  return (await chrome.tabs.query({})).flatMap((tab) => {
    const account = managerAccount(tab.url);
    return account && tab.id ? [{ tab, ...account }] : [];
  });
}

function tabMenu(select, tabs, preferred = '') {
  options(select, [['', 'Choose an Ads Manager tab'], ...tabs.map(({ tab, accountId, level }) =>
    [String(tab.id), `Account ${accountId} / ${level || 'Ads Manager'}`])]);
  if (preferred && tabs.some(({ tab }) => String(tab.id) === preferred)) select.value = preferred;
}

async function verifyTab(record) {
  const tab = await chrome.tabs.get(record.tab.id).catch(() => null);
  const current = managerAccount(tab?.url);
  if (!current || current.accountId !== record.accountId || current.level !== record.level) {
    throw new Error('The selected account or reporting level changed. Refresh the Ads Manager tabs.');
  }
  return current;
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
    await processing(pinned, 'Reading account details', async (job) => {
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
    const { account, rows, excluded, warnings, partial, daily, lifetime, totals, aboPercent, cboPercent, calculatedAt } = summary;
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
      const group = el('div', null, { class: 'budget-summary' });
      const metrics = el('dl', null, { class: 'account-metrics' });
      for (const [caption, value] of [
        [`Combined ${period}`, money(amount)],
        [`ABO ${period}`, money(totals.ABO[period])],
        [`CBO ${period}`, money(totals.CBO[period])],
      ]) {
        const tile = el('div', null, { class: 'budget-metric' });
        tile.append(el('dt', caption), el('dd', value));
        metrics.append(tile);
      }
      group.append(el('h3', title), metrics);
      summaries.append(group);
    }
    if (aboPercent !== null) {
      const split = `ABO ${aboPercent.toFixed(2)}% / CBO ${cboPercent.toFixed(2)}% of the configured daily budget`;
      summaries.firstElementChild.append(el('meter', null, { min: '0', max: '100', value: String(aboPercent), 'aria-label': split }),
        el('p', split, { class: 'muted' }));
    } else summaries.firstElementChild.append(muted('Daily budget share is unavailable when the combined daily total is zero.'));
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

async function presetsUI(tabs) {
  const source = el('select');
  const destination = el('select');
  const picker = el('select');
  const name = el('input', null, { type: 'text', maxlength: '100', placeholder: 'Preset name' });
  const level = options(el('select'), [['campaigns', 'Campaign'], ['adsets', 'Ad set'], ['ads', 'Ad']]);
  const list = el('ol', null, { class: 'metric-order' });
  const review = el('div', null, { class: 'account-stack', id: 'compatibility-review', hidden: '' });
  const metricCount = muted('');
  const selectedPreset = muted('');
  let library = await listPresets();
  let draft = { metrics: [], level: 'campaigns' };
  let active;
  let latest;
  tabMenu(source, tabs, String(srcTab));
  if (srcAccount && !tabs.some((entry) => entry.tab.id === srcTab && entry.accountId === srcAccount)) source.value = '';
  const refreshTabs = action('Refresh tabs', async () => {
    tabs = await managerTabs();
    tabMenu(source, tabs, source.value);
    tabMenu(destination, tabs, destination.value);
    invalidate();
  });
  tabMenu(destination, tabs);
  function invalidate() {
    latest = null;
    review.hidden = true;
    review.replaceChildren();
  }
  function describePreset() {
    selectedPreset.textContent = draft.metrics.length ?
      `Preset for preview: ${draft.name || 'Untitled'} (${draft.metrics.length} columns)` :
      'Capture, choose, or build a preset to preview.';
  }
  destination.onchange = invalidate;
  function render() {
    invalidate();
    options(picker, [['', 'New or unsaved preset'], ...library.map((preset) => [preset.id, preset.name])]);
    picker.value = active || '';
    name.value = draft.name || '';
    level.value = draft.level;
    describePreset();
    metricCount.textContent = draft.metrics.length ? `${draft.metrics.length} columns in this preset` :
      'Capture a column selection, load a saved preset, or add a column by name.';
    list.replaceChildren(...draft.metrics.map((metric, index) => {
      const node = el('li');
      const input = el('input', null, { type: 'text', 'aria-label': `Metric ${index + 1} name` });
      input.value = metric.name;
      input.readOnly = Boolean(metric.id || metric.custom || metric.mandatory);
      input.oninput = () => { metric.name = input.value; invalidate(); };
      function move(direction) {
        const other = index + direction;
        [draft.metrics[index], draft.metrics[other]] = [draft.metrics[other], draft.metrics[index]];
        render();
        const moved = list.children[other];
        (moved.querySelector(direction < 0 ? '[data-order="up"]:enabled' : '[data-order="down"]:enabled') ||
          moved.querySelector('input')).focus();
      }
      const row = el('div', null, { class: 'metric-row' });
      const definition = el('div', null, { class: 'metric-definition' });
      const metadata = [metric.id, metric.mandatory ? 'Mandatory in source' : '',
        metric.custom ? (metric.formula ? `Custom / ${metric.formula}` : 'Custom / formula unavailable') : '',
        metric.format, metric.configuration].filter(Boolean).join(' / ');
      definition.append(input);
      if (metadata) definition.append(muted(metadata));
      const order = (dir, disabled) => ({ 'data-order': dir, ...(disabled ? { disabled: '' } : {}) });
      row.append(definition, toolbar(action('Move up', () => move(-1), order('up', index === 0)),
        action('Move down', () => move(1), order('down', index === draft.metrics.length - 1)),
        action('Remove', () => {
          draft.metrics.splice(index, 1);
          render();
          (list.children[Math.min(index, list.children.length - 1)]?.querySelector('input') || addMetric).focus();
        })));
      node.append(row);
      return node;
    }));
  }
  name.oninput = () => { draft.name = name.value; describePreset(); invalidate(); };
  level.onchange = () => { draft.level = level.value; invalidate(); };
  picker.onchange = () => {
    const chosen = library.find((preset) => preset.id === picker.value);
    active = chosen?.id;
    draft = chosen ? structuredClone(chosen) : { metrics: [], level: level.value };
    render();
  };

  async function send(record, kind, data = {}, job) {
    await verifyTab(record);
    job?.controller.signal.throwIfAborted();
    if (!record.level) throw new Error('Open the Campaigns, Ad Sets, or Ads table in the selected account.');
    const response = await chrome.tabs.sendMessage(record.tab.id,
      { action: 'columns:' + kind, accountId: record.accountId, level: record.level, requestId: job?.id, ...data }, { frameId: 0 })
      .catch(() => null);
    job?.controller.signal.throwIfAborted();
    if (!response?.ok) throw new Error(response?.error || 'Reload the Ads Manager tab, open Customize Columns, then retry.');
    return response.result;
  }

  const selected = (control) => tabs.find(({ tab }) => String(tab.id) === control.value);
  const columnOperation = (record, kind, message, run, timeout) =>
    processing(record, message, (job) => run((data) => send(record, kind, data, job)), {
      cancel: (requestId) => chrome.tabs.sendMessage(record.tab.id, { action: 'columns:cancel', requestId }, { frameId: 0 }), timeout,
    });
  const capture = action('Capture Current Columns', async () => {
    if (running) return;
    const sourceTab = selected(source);
    if (!sourceTab) throw new Error('Choose the source Ads Manager tab.');
    await columnOperation(sourceTab, 'inspect', 'Capturing columns', async (read) => {
      const result = await read();
      active = null;
      draft = { name: draft.name || result.presetName, metrics: result.selected, level: sourceTab.level, source: sourceTab.accountId };
      render();
      status(`Captured ${result.selected.length} columns in their selected order.`, 'success');
    }, 15000);
  }, { class: 'account-primary' });
  const diagnostic = action('Export capture diagnostics', async () => {
    if (running) return;
    const sourceTab = selected(source);
    if (!sourceTab) throw new Error('Choose the source Ads Manager tab.');
    await columnOperation(sourceTab, 'diagnostics', 'Reading capture diagnostics', async (read) => {
      const report = await read();
      saveFile('adops-column-capture-diagnostics.json', JSON.stringify(report, null, 2), 'application/json');
      status('Capture diagnostics exported.');
    }, 5000);
  });

  const save = action('Save Local Preset', async () => {
    const result = await savePreset(draft, active);
    active = result.id;
    draft = structuredClone(result);
    library = await listPresets();
    render();
    status('Saved locally.', 'success');
  });
  async function readImport(file) {
    if (!file || file.size > 2 * 1024 * 1024) throw new Error('Choose a preset JSON file smaller than 2 MB.');
    const data = JSON.parse(await file.text());
    if (data?.format !== 'amh-column-preset' || data.version !== 1) throw new Error('Unsupported preset JSON format.');
    draft = cleanPreset(data.preset);
    active = null;
    render();
    status('Imported into the editor. Save to add it to the local library.');
  }
  const file = el('input', null, { type: 'file', accept: '.json,application/json' });
  file.onchange = () => readImport(file.files[0]).catch(error);
  const addMetric = action('Add metric by display name', () => {
    draft.metrics.push({ name: '' });
    render();
    list.lastElementChild?.querySelector('input').focus();
  });
  const saved = section('Preset editor', toolbar(label('Preset name', name), label('Reporting level', level)),
    toolbar(save, action('Duplicate', () => {
      if (!draft.metrics.length) throw new Error('Choose a preset to duplicate.');
      active = null;
      draft = { ...structuredClone(draft), name: `${(draft.name || 'Preset').slice(0, 95)} copy` };
      render();
      status('Edit the copy and save it as a new local preset.');
    }), action('Delete', async () => {
      if (!active || !confirm('Delete this local preset?')) return;
      await removePreset(active);
      library = await listPresets();
      active = null;
      draft = { level: draft.level, metrics: [] };
      render();
    }), action('Export JSON', () => {
      const preset = cleanPreset(draft);
      saveFile('adops-column-preset.json', JSON.stringify({ format: 'amh-column-preset', version: 1, preset }, null, 2), 'application/json');
    })), metricCount, list, addMetric);

  const preview = action('Preview Transfer', async () => {
    if (running) return;
    const target = selected(destination);
    const preset = cleanPreset(draft);
    if (!target) throw new Error('Choose the destination Ads Manager tab.');
    if (target.level !== preset.level) throw new Error('Open the matching reporting level in the destination account.');
    invalidate();
    await columnOperation(target, 'preview', 'Checking metric compatibility', async (read) => {
      const plan = await read({ metrics: preset.metrics, source: preset.source });
      latest = { target, plan, name: preset.name };
      const panel = section(`Review transfer to account ${target.accountId}`, muted(`Proposed preset name: ${preset.name}`),
        muted(`${preset.metrics.length} source metrics / ${plan.compatible.length} compatible`),
        transferLists(
          listOf('Compatible', plan.compatible, 'success'), listOf('Missing or ambiguous', plan.missing, 'warning'),
          listOf('Custom metrics requiring manual mapping', plan.manual, 'warning'), listOf('Mandatory destination columns', plan.mandatory)),
        muted('Apply updates the reporting columns. Saving a new native preset is a separate confirmation.'),
        action('Apply Preset', runApply, { class: 'account-primary', ...(!plan.compatible.length ? { disabled: '' } : {}) }));
      review.replaceChildren(panel);
      review.hidden = false;
      status('Review compatibility before applying.');
    }, 15000);
  }, { class: 'account-primary', 'aria-controls': review.id });

  async function runApply() {
    if (!latest || running) return;
    const { target, plan, name: proposedName } = latest;
    if (!confirm(`Apply the reviewed reporting columns to Ads Manager account ${target.accountId}?`)) return;
    try {
      await columnOperation(target, 'apply', 'Applying preset', async (read) => {
        const result = await read({ token: plan.token });
        const display = result.verified ? 'Transfer verified' :
          result.staged ? 'Review the staged columns in Meta' : 'Transfer requires review';
        const report = section(display, transferLists(listOf('Applied columns', result.applied.map((row) => row.name), 'success'),
          listOf('Missing or ambiguous', [...result.missing, ...result.omitted], 'warning'), listOf('Incorrect order', result.incorrectOrder, 'warning'),
          listOf('Configuration mismatches', result.incompatibleConfiguration, 'warning'),
          listOf('Custom metrics requiring manual mapping', result.manual, 'warning')),
          muted(result.staged ? 'Meta kept the dialog open for inspection. The extension could not verify the staged configuration.' :
            'A verified transfer can be saved under a new name when Meta exposes its native preset list and save controls.'));
        if (result.saveToken) {
          const nativeName = el('input', null, { type: 'text', maxlength: '100' });
          nativeName.value = proposedName;
          const saveNative = action('Save New Native Preset', async () => {
            if (running) return;
            const title = nativeName.value.trim();
            if (!title) throw new Error('Enter a new native preset name.');
            if (!confirm(`Save a new native preset called “${title}” in Ads Manager account ${target.accountId}?`)) return;
            const saved = await columnOperation(target, 'save', 'Saving new native preset',
              (read) => read({ token: result.saveToken, name: title }), 20000);
            saveNative.disabled = saved.nativeSaved;
            status(saved.nativeSaved ? `Verified the new native preset “${title}” in Meta.` :
              'Meta’s saved preset could not be verified. Check the native Columns menu.', saved.nativeSaved ? 'success' : 'warning');
          }, { class: 'account-primary' });
          report.append(toolbar(label('Native preset name', nativeName), saveNative));
        }
        review.replaceChildren(report);
        status(display, result.verified ? 'success' : 'warning');
      });
    } finally { latest = null; }
  }

  function transferLists(...lists) {
    const node = el('div', null, { class: 'transfer-lists' });
    node.append(...lists);
    return node;
  }

  function listOf(title, items, tone = 'info') {
    const node = el('div', null, { class: 'transfer-counts', 'data-tone': items.length ? tone : 'info' });
    node.append(el('strong', `${title} (${items.length})`));
    if (items.length) {
      const list = el('ul');
      list.append(...items.map((text) => el('li', text)));
      node.append(list);
    }
    return node;
  }

  const capturePanel = el('div', null, { id: 'preset-capture' });
  const savedPanel = el('div', null, { id: 'preset-saved', hidden: '' });
  capturePanel.append(muted('Choose the source account. Capture reads the current column order in Customize Columns.'), toolbar(label('Source tab', source)),
    toolbar(capture, diagnostic));
  savedPanel.append(muted('Choose a local preset or import a preset JSON file.'), toolbar(label('Saved presets', picker)), toolbar(label('Import JSON', file)));
  function setSource(mode) {
    captureMode.setAttribute('aria-pressed', String(mode === 'capture'));
    savedMode.setAttribute('aria-pressed', String(mode === 'saved'));
    capturePanel.hidden = mode !== 'capture';
    savedPanel.hidden = mode !== 'saved';
  }
  const captureMode = action('Transfer from Account', () => setSource('capture'),
    { 'aria-controls': capturePanel.id, 'aria-pressed': 'true' });
  const savedMode = action('Use Saved Preset', () => setSource('saved'),
    { 'aria-controls': savedPanel.id, 'aria-pressed': 'false' });
  const sourceMode = toolbar(captureMode, savedMode);
  sourceMode.classList.add('account-segment');
  sourceMode.setAttribute('role', 'group');
  sourceMode.setAttribute('aria-label', 'Preset source');
  const sourceAndDestination = el('div', null, { class: 'preset-workflow' });
  sourceAndDestination.append(section('Source preset', sourceMode, capturePanel, savedPanel),
    section('Destination', selectedPreset,
      toolbar(label('Destination tab', destination)), toolbar(preview, refreshTabs, action('Cancel operation', async () => {
        if (running) {
          const job = running;
          job.controller.abort(new Error('Column operation cancelled. Inspect Customize Columns if it is open.'));
          await job.cancel(job.id);
        } else if (latest?.target) await send(latest.target, 'cancel');
        invalidate();
        status('Column operation cancelled. Inspect Customize Columns if it is open.');
      }, { 'data-cancel-operation': '' }))));
  scope.append(sourceAndDestination, review, saved);
  render();
  status('');
}

try {
  const settings = await featureSettings();
  if (!settings[feature]) {
    scope.append(section('Feature disabled', muted('Enable this account utility from Feature Management in Settings.'),
      action('Open Settings', () => chrome.runtime.openOptionsPage())));
    status('');
  } else {
    const tabs = await managerTabs();
    if (view === 'budget') { status(''); budgetUI(tabs); }
    else await presetsUI(tabs);
  }
} catch (err) { error(err); }
