import { collectionClock, collectionDiagnostics, connectLibrary } from '../src/analytics/live-collection.js';
import { LIBRARY_URL, MANAGER_URL, libraryContext, sameSearch, searchLabel } from '../src/core/context.js';
import { featureSettings } from '../src/core/features.js';
import { backupResearch, changeSession, clearResearch, deleteSession, listSessions, readSession,
  researchUsage, restoreResearch } from '../src/analytics/database.js';
import { collectFile } from '../src/analytics/collector.js';
import { researchCsv, saveFile } from '../src/analytics/exports.js';
import { DAY, LIMITS, MAX_FILE_BYTES, MEDIA, ctaKey, parseAdFile, validLimit } from '../src/analytics/normalize.js';
import { parsePastedAds } from '../src/analytics/pasted-ads.js';
import { AGE_THRESHOLDS, AGE_WINDOWS, QUICK_MINIMUM_AGES, adAge, advertisers, ageWindowCounts, compareObservations, ctaOptions,
  filterBaseRows, filterRows, matchesAge, minimumAgeCounts, readAgeRange } from '../src/analytics/reports.js';
import { element as el } from './research-panel.js';
import { button, formatKey, options, showCreativePreview, reportView, section } from './analytics-views.js';

const $ = (id) => document.getElementById(id);
const filters = $('filters');
const control = (name) => filters.elements.namedItem(name);
const report = $('report');
const params = new URLSearchParams(location.search);
const nav = [...$('navigation').querySelectorAll('a')];
const titles = Object.fromEntries(nav.map((link) => [new URL(link.href).searchParams.get('view'), link.textContent]));
titles.overview = 'Research overview';
titles.import = 'Analyze Ads';
titles.manager = 'Ads Manager tools'; // Preserve existing dashboard bookmarks.
const nonReport = new Set(['saved', 'settings', 'manager', 'import']);
const state = { view: Object.hasOwn(titles, params.get('view')) ? params.get('view') : 'overview',
  saved: [], data: null, filter: {}, page: 1, gallery: 'grid', sort: 'source', groupSort: 'ads',
  rankSort: 'longest', rankSize: 25, ageDraft: null, drill: null, preparing: false, importing: false, enabled: false };
const requests = new BroadcastChannel('research-change');
const date = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(value);
const number = (value) => Number(value).toLocaleString();
const empty = (text) => el('p', text, { class: 'empty' });
const muted = (text) => el('p', text, { class: 'muted' });
const sessionStatus = { collecting: 'Collecting', waiting: 'Waiting for more ads', completed: 'Collected to limit', exhausted: 'Source exhausted', partial: 'Partial collection',
  stopped: 'Stopped', interrupted: 'Interrupted', failed: 'Failed', error: 'Collection error', 'access limited': 'Access limited' };
let selection = 0;
let baseCache;
let lastWindowCounts;
let lastCollectionDiagnostic;
let requestedResult;
let ranking;
function diagnosticDownload(diagnostic) {
  return safeButton('Export collection diagnostics', async () => {
    saveFile('meta-adops-collection-diagnostics.json', JSON.stringify(await diagnostic.report(), null, 2), 'application/json');
  });
}

const topAds = () => state.view === 'top-ads';
const displayedStatus = () => state.filter.active || (topAds() ? 'true' : 'any');
const rangeFields = () => ({ minAge: control('minAge').value, maxAge: control('maxAge').value });
const ageButtons = QUICK_MINIMUM_AGES.map((minimum) => button('', () => applyAge(minimum, null), { 'aria-pressed': 'false' }));
$('quickAges').append(...ageButtons);
options($('minimumAgeChoices'), AGE_THRESHOLDS.map((age) => [String(age), `${age}+ days`]));
function populateAgeWindows(counts) {
  options($('ageWindow'), [['all', 'All ages'], ...AGE_WINDOWS.map(([key, label, minimum, maximum], index) => {
    const count = counts?.[index];
    return [key, `${label} (${minimum}${maximum === null ? '+' : '–' + maximum} days)` +
      (count === undefined ? '' : ` · ${number(count)} ${count === 1 ? 'ad' : 'ads'}`)];
  }), ['unknown', 'Unknown launch date'], ['custom', 'Custom range']]);
}
function paintAge(range, counts) {
  const { minimum, maximum } = range;
  const unknown = control('unknownLaunch').value === '1';
  $('ageWindow').value = unknown ? 'unknown' : minimum === null && maximum === null ? 'all' :
    AGE_WINDOWS.find(([, , min, max]) => min === minimum && max === maximum)?.[0] || 'custom';
  ageButtons.forEach((button, index) => {
    const value = QUICK_MINIMUM_AGES[index];
    if (counts) button.textContent = `${value === null ? 'All ages' : value + '+ days'} (${number(counts[index])})`;
    button.setAttribute('aria-pressed', String(!unknown && maximum === null && minimum === value));
  });
}

function validateAgeEditor() {
  const values = rangeFields();
  const error = $('ageError');
  let range;
  try {
    range = readAgeRange(values);
    error.textContent = '';
  } catch (problem) {
    error.textContent = problem.message + ' Showing the last applied range.';
  }
  error.hidden = Boolean(range);
  for (const name of ['minAge', 'maxAge']) control(name).setAttribute('aria-invalid', String(!range));
  if (range) paintAge(range);
  else {
    $('ageWindow').value = 'custom';
    for (const button of ageButtons) button.setAttribute('aria-pressed', 'false');
  }
  return range;
}

function applyAge(minimum, maximum, unknown = false) {
  control('unknownLaunch').value = unknown ? '1' : '';
  control('minAge').value = minimum ?? '';
  control('maxAge').value = maximum ?? '';
  changeFilters();
}

for (const name of ['minAge', 'maxAge']) control(name).oninput = () => {
  control('unknownLaunch').value = '';
  state.ageDraft = rangeFields();
  validateAgeEditor();
};
$('ageWindow').onchange = () => {
  const key = $('ageWindow').value;
  if (key === 'custom') {
    control('minAge').focus();
  } else if (key === 'unknown') applyAge(null, null, true);
  else if (key === 'all') applyAge(null, null);
  else {
    const [, , minimum, maximum] = AGE_WINDOWS.find(([value]) => value === key);
    applyAge(minimum, maximum);
  }
};
$('resetAge').onclick = () => applyAge(null, null);

function notice(text, tone = '') {
  const feedback = $('notice');
  feedback.textContent = text || '';
  feedback.dataset.tone = tone;
  feedback.hidden = !text;
}

function errorNotice(error) {
  notice(error.message || 'A local research operation failed.', 'error');
}

function safeButton(label, handler, attrs) {
  return button(label, async (event) => {
    const control = event.currentTarget;
    if (control.disabled) return;
    control.disabled = true;
    try { await handler(event); } catch (error) { errorNotice(error); } finally { control.disabled = false; }
  }, attrs);
}

function setUrl() {
  params.set('view', state.view);
  if (state.data) params.set('session', state.data.session.id);
  else params.delete('session');
  for (const field of [...filters.elements]) {
    if (!field.name || field.name === 'session') continue;
    if (state.filter[field.name]) params.set(field.name, state.filter[field.name]);
    else params.delete(field.name);
  }
  const query = '?' + params;
  if (location.search !== query) history.replaceState(null, '', query);
  const home = new URLSearchParams(params);
  home.set('view', 'overview');
  $('researchHome').href = '?' + home;
  for (const link of nav) {
    const view = new URL(link.href).searchParams.get('view');
    const url = new URLSearchParams(params);
    url.set('view', view);
    link.href = '?' + url;
    if (view === state.view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function changeView(view, preserveDrill = false) {
  if (state.preparing || state.importing) {
    notice(state.preparing ? 'Wait while the source search is checked.' : 'Wait for the current import or select Stop.');
    return;
  }
  state.view = view;
  ranking = null;
  state.page = 1;
  if (!preserveDrill) state.drill = null;
  notice('');
  setUrl();
  render();
}

nav.forEach((link) => link.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  changeView(new URL(link.href).searchParams.get('view'));
}));
$('researchHome').onclick = (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  changeView('overview');
};
$('newResearch').onclick = (event) => { event.preventDefault(); changeView('import'); };

globalThis.AdOpsAppearance.bind($('theme'), errorNotice);

function renderSessionChoices() {
  options(control('session'), state.saved.map((item) => [item.id, item.name || searchLabel(item.context)]));
  control('session').value = state.data?.session.id || '';
}

function renderFilterChoices() {
  const rows = state.data?.rows || [];
  const list = (field) => [...new Set(rows.flatMap(({ ad }) => ad[field] || []))]
    .sort((a, b) => a.localeCompare(b)).map((item) => [item, item]);
  renderSessionChoices();
  options(control('advertiser'), [['', 'All advertisers'], ...advertisers(rows).map((group) => [group.id, group.label])]);
  options(control('media'), [['', 'All media'], ...MEDIA.map((kind) => [kind, kind])]);
  options(control('platform'), [['', 'All platforms'], ...list('platforms')]);
  options(control('cta'), [['', 'All calls to action'], ...[...ctaOptions(rows)].sort((a, b) => a[1].localeCompare(b[1]))]);
  if (state.filter.cta) state.filter.cta = ctaKey(state.filter.cta);
  for (const field of filters.querySelectorAll('[name]')) {
    if (['session', 'active'].includes(field.name)) continue;
    if (state.ageDraft && Object.hasOwn(state.ageDraft, field.name)) {
      field.value = state.ageDraft[field.name];
      continue;
    }
    field.value = state.filter[field.name] ?? (field.name === 'dateBasis' ? 'launched' : '');
    if (!field.value && state.filter[field.name]) delete state.filter[field.name];
  }
  control('active').value = displayedStatus();
  validateAgeEditor();
  for (const label of filters.querySelectorAll('[data-custom]')) label.hidden = state.filter.preset !== 'custom';
}

async function selectSession(id, reset = false, background = false) {
  const request = ++selection;
  const data = id ? await readSession(id) : null;
  if (request !== selection || !state.enabled || state.importing) return;
  const sameRanking = background && topAds() && data && state.data?.session.id === id;
  if (sameRanking && JSON.stringify(state.data.session) === JSON.stringify(data.session)) {
    renderSessionChoices();
    return;
  }
  // Saved observations are append-only within a session. A metadata edit does
  // not invalidate the visible ranked rows.
  if (sameRanking && state.data.session.count === data.session.count) data.rows = state.data.rows;
  state.data = data;
  if (reset) { state.filter = {}; state.ageDraft = null; }
  if (!sameRanking) {
    state.drill = null;
    state.page = 1;
    ranking = null;
  }
  renderFilterChoices();
  setUrl();
  render();
}

async function refreshSaved(id = state.data?.session.id, background = false) {
  if (!state.enabled || state.importing) return;
  state.saved = await listSessions();
  if (state.importing) return;
  const next = state.saved.some((item) => item.id === id) ? id : state.saved[0]?.id;
  await selectSession(next, false, background);
}

function changeFilters(event) {
  const range = validateAgeEditor();
  if (event?.target.name === 'active') state.filter.active = control('active').value;
  const status = state.filter.active;
  const previous = { minAge: state.filter.minAge, maxAge: state.filter.maxAge };
  state.ageDraft = range ? null : rangeFields();
  const next = Object.fromEntries([...new FormData(filters)].filter(([key, value]) =>
    !['session', 'active', 'minAge', 'maxAge'].includes(key) && value));
  if (status) next.active = status;
  if (range) {
    if (range.minimum !== null) next.minAge = String(range.minimum);
    if (range.maximum !== null) next.maxAge = String(range.maximum);
  } else {
    for (const [key, value] of Object.entries(previous)) if (value !== undefined) next[key] = value;
  }
  state.filter = next;
  notice('');
  state.page = 1;
  for (const label of filters.querySelectorAll('[data-custom]')) label.hidden = state.filter.preset !== 'custom';
  setUrl();
  render();
}
let debounce;
filters.onsubmit = (event) => { event.preventDefault(); changeFilters(); };
filters.onchange = (event) => {
  if (event.target.id === 'ageWindow') return;
  clearTimeout(debounce);
  if (event.target.name === 'session') selectSession(event.target.value, true).catch(errorNotice);
  else changeFilters(event);
};
filters.elements.namedItem('text').oninput = () => {
  clearTimeout(debounce);
  debounce = setTimeout(changeFilters, 150);
};
$('resetFilters').onclick = () => {
  state.filter = {};
  state.ageDraft = null;
  state.drill = null;
  state.page = 1;
  renderFilterChoices();
  setUrl();
  render();
};

function drill(rows, label) {
  state.filter.active = displayedStatus();
  state.drill = { label, ids: new Set(rows.map(({ ad }) => ad.id)) };
  changeView('gallery', true);
  $('sample').querySelector('.associated-selection')?.focus();
}

function setFilter(key, value, view) {
  state.filter.active = displayedStatus();
  state.filter[key] = value;
  renderFilterChoices();
  changeView(view);
}

function sampleContent(session, count, active) {
  const match = !Number.isSafeInteger(session.reportedCount) ? 'Unavailable' :
    `${session.reportedCountApproximate ? 'About ' : ''}${number(session.reportedCount)}`;
  const type = session.context.type === 'advertiser' ? 'Advertiser research' :
    session.context.type === 'keyword' ? 'Keyword research' : 'Browse research';
  const source = el('a', 'Open source search', { href: session.context.url, target: '_blank', rel: 'noopener noreferrer' });
  const context = el('div', null, { class: 'sample-head' });
  const status = session.status === 'exhausted' && session.reason?.startsWith('Meta stopped loading new cards.') &&
    session.reportedCount > session.count ? 'partial' : session.status;
  const tone = ['completed', 'exhausted'].includes(status) ? 'success' :
    ['failed', 'error'].includes(status) ? 'error' :
      ['partial', 'stopped', 'interrupted', 'access limited'].includes(status) ? 'warning' : '';
  context.append(el('strong', type), el('time', date(session.createdAt), { datetime: new Date(session.createdAt).toISOString() }),
    el('span', status === 'partial' && session.reason?.startsWith('Probable end.') ? 'Probable end' : sessionStatus[status] || status, { class: 'badge', 'data-tone': tone }), source);
  const coverage = el('dl', null, { class: 'sample-counts' });
  for (const [label, value] of [['Collected ads', number(session.count)], ['Matching ads', number(count)],
    ['Meta-reported matches', match], ['Reported active in sample', number(active)]]) {
    const item = el('div');
    item.append(el('dt', label), el('dd', value));
    coverage.append(item);
  }
  const details = el('details', null, { class: 'sample-details' });
  const metadata = Object.entries(session.context.filters).map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`).join(' / ');
  details.append(el('summary', 'Research Details'), el('p', `Collection limit ${number(session.limit)} ads · Country ${session.context.country || 'Unknown'}`));
  if (metadata) details.append(el('p', metadata));
  if (session.reason) details.append(el('p', session.reason));
  if (lastCollectionDiagnostic?.session === session.id) details.append(diagnosticDownload(lastCollectionDiagnostic));
  if (state.view === 'overview') {
    details.querySelector('summary').after(el('p', 'Collection coverage is relative to the requested scan limit.'), coverage);
    return [context, details];
  }
  return [context, coverage, details];
}

function comparePanel() {
  const base = state.data;
  const older = state.saved.filter((item) => item.createdAt < base.session.createdAt && sameSearch(item.context, base.session.context));
  const panel = section('Compare saved observations');
  if (!older.length) {
    panel.append(muted('Save another sample with the same search and filters to compare observations.'));
    return panel;
  }
  const picker = options(el('select', null, { 'aria-label': 'Earlier research session' }),
    [['', 'Select an earlier session'], ...older.map((item) => [item.id, `${item.name} / ${date(item.createdAt)}`])]);
  const results = el('div');
  picker.onchange = async () => {
    const id = picker.value;
    results.replaceChildren();
    if (!id) return;
    try {
      const earlier = await readSession(id);
      if (!earlier || picker.value !== id) return;
      const now = Date.now();
      const currentlyFiltered = filterRows(base.rows, state.filter, now);
      const earlierFiltered = filterRows(earlier.rows, state.filter, now);
      const data = compareObservations({ ...base, rows: currentlyFiltered }, { ...earlier, rows: earlierFiltered });
      if (!data) return;
      const sessions = el('div', null, { class: 'research-compare-sessions' });
      for (const [label, item, count] of [
        ['Earlier', earlier.session, earlierFiltered.length], ['Newer', base.session, currentlyFiltered.length],
      ]) {
        const tile = el('div');
        tile.append(el('strong', `${label} · ${date(item.createdAt)}`),
          muted(`${searchLabel(item.context)} · ${number(item.count)} of ${number(item.limit)} collected · ${sessionStatus[item.status] || item.status} · ${number(count)} matching ads`));
        sessions.append(tile);
      }
      const totals = el('dl', null, { class: 'research-compare-metrics' });
      for (const [label, count] of [
        ['Observed in both', new Set(currentlyFiltered.map(({ ad }) => ad.id)).size - data.newlyObserved.length],
        ['Newly observed', data.newlyObserved.length],
        ['Not observed again', data.notObserved.length],
        ['Known status changes', data.reportedStatusChanges.length],
      ]) {
        const item = el('div');
        item.append(el('dt', label), el('dd', number(count)));
        totals.append(item);
      }
      results.append(sessions, totals, muted('Status changes are included in the ads observed in both samples.'));
      for (const [label, ids] of [['Newly observed in this sample', data.newlyObserved],
        ['Not observed in this sample', data.notObserved], ['Reported status changed', data.reportedStatusChanges]]) {
        const detail = el('details');
        detail.append(el('summary', `${number(ids.length)} ${label.toLowerCase()}`), muted(ids.join(', ') || 'None'));
        results.append(detail);
      }
    } catch (error) { errorNotice(error); }
  };
  panel.append(muted('Compares saved sessions from the same source search using the current filters. These are differences between collected samples.'), picker, results);
  return panel;
}

function savedView() {
  if (!state.saved.length) return empty('Choose New research to save your first sample.');
  const view = el('div', null, { class: 'sample-list' });
  for (const session of state.saved) {
    const actions = el('div', null, { class: 'toolbar' });
    actions.append(safeButton('Open report', async () => {
      await selectSession(session.id, true);
      changeView('overview');
    }), safeButton('Rename', async () => {
      const name = prompt('Research name', session.name)?.trim().slice(0, 120);
      if (!name || name === session.name) return;
      await changeSession(session.id, { name });
      requests.postMessage('updated');
      await refreshSaved();
    }), safeButton('Export CSV', async () => {
      const data = await readSession(session.id);
      if (data) saveFile(`meta-adops-research-${session.id}.csv`, researchCsv(data), 'text/csv;charset=utf-8');
    }), safeButton('Delete', async () => {
      if (!confirm(`Delete “${session.name}” and its research observations?`)) return;
      await deleteSession(session.id);
      requests.postMessage('updated');
      await refreshSaved();
    }, { class: 'destructive-control' }));
    const row = el('article');
    const summary = el('div');
    summary.append(el('h2', session.name), muted(searchLabel(session.context)),
      muted(`${date(session.createdAt)} / ${sessionStatus[session.status] || session.status} / ${number(session.count)} of ${number(session.limit)} ads`));
    row.append(summary, actions);
    view.append(row);
  }
  return view;
}

async function readJson(file, maxBytes = MAX_FILE_BYTES) {
  if (!file) throw new Error('Choose a JSON file.');
  if (file.size > maxBytes) throw new Error(`Choose a JSON file smaller than ${number(maxBytes / (1024 * 1024))} MB.`);
  return file.text();
}

function settingsView() {
  const usage = muted('Select Check storage to measure the size of a local JSON backup.');
  const input = el('input', null, { type: 'file', accept: '.json,application/json', 'aria-label': 'Research backup file' });
  const actions = el('div', null, { class: 'controls' });
  actions.append(safeButton('Check storage', async () => {
    const data = await researchUsage();
    usage.textContent = `${number(data.sessions)} sessions / ${number(data.observations)} observations / ${number(Math.ceil(data.backupBytes / 1024))} KiB as JSON`;
  }), safeButton('Download JSON backup', async () => {
    saveFile('meta-adops-research-backup.json', JSON.stringify(await backupResearch()), 'application/json');
  }), input, safeButton('Restore backup', async () => {
    const backup = JSON.parse(await readJson(input.files[0], 100 * 1024 * 1024));
    const count = await restoreResearch(backup);
    requests.postMessage('updated');
    await refreshSaved();
    notice(`Restored ${number(count)} new sessions. Existing session IDs were kept.`);
  }), safeButton('Clear research data', async () => {
    if (!confirm('Delete all saved Ad Library research on this device?')) return;
    await listSessions();
    await clearResearch();
    requests.postMessage('updated');
    await refreshSaved();
    notice('Ad Library research cleared.');
  }));
  return section('Local research data', usage, actions,
    safeButton('Extension Settings', () => chrome.runtime.openOptionsPage()));
}

function importView() {
  const picker = el('select', null, { id: 'sourceTab' });
  const sourceUrl = el('input', null, { type: 'url', id: 'sourceUrl', placeholder: 'https://www.facebook.com/ads/library/…' });
  const sourceByUrl = el('details');
  sourceByUrl.append(el('summary', 'Use an Ad Library search URL'));
  const limit = options(el('select', null, { id: 'limit' }), Object.entries(LIMITS).map(([n, label]) => [n, `${number(n)} Ads — ${label}`]));
  limit.value = validLimit(Number(params.get('limit'))) ? params.get('limit') : '100';
  const file = el('input', null, { id: 'researchFile', type: 'file', accept: '.json,application/json' });
  const pasted = el('textarea', null, { id: 'pastedAds', rows: '5', spellcheck: 'false',
    placeholder: 'Paste copied ad cards here', 'aria-describedby': 'pasteHelp' });
  const contextText = muted('Looking for an open Meta Ad Library tab…');
  const chosenContext = new Map();
  const label = (text, control) => {
    const node = el('label', text);
    node.append(control);
    return node;
  };
  sourceByUrl.append(label('Ad Library search URL', sourceUrl));
  const controls = el('div', null, { class: 'controls' });
  const diagnose = el('input', null, { type: 'checkbox', id: 'collectionDiagnostics' });
  diagnose.checked = params.get('diagnostics') === '1';
  const diagnosticLabel = el('label', ' Record collection diagnostics', { class: 'inline-checkbox' });
  diagnosticLabel.prepend(diagnose);
  const status = el('p', null, { role: 'status', class: 'research-status' });
  const statusText = el('span');
  const dots = el('span', null, { class: 'adops-dots', 'aria-hidden': 'true', hidden: '' });
  status.append(statusText, dots);
  function showStatus(text, { busy = false, error = false } = {}) {
    statusText.textContent = text;
    dots.hidden = !busy;
    status.dataset.tone = error ? 'error' : '';
  }
  showStatus('Checking for an open Ad Library search', { busy: true });
  const meter = el('progress', null, { value: '0', max: '100', 'aria-label': 'Import progress', hidden: '' });
  const preview = el('div', null, { class: 'stack' });
  const stop = button('Stop', () => { stop.disabled = true; cancelled = true; liveReader?.close(); }, { hidden: '' });
  const begin = button('Analyze Ads', analyze, { class: 'primary' });
  const chooseFile = button('Choose JSON File', () => file.click(), { id: 'chooseResearchFile' });
  function analyze(keepSource = false) {
    if (begin.disabled || state.importing) return;
    if (!chosenContext.has(picker.value) && !sourceUrl.value.trim()) {
      showStatus('Select an open Ad Library search first.');
      picker.focus();
    } else {
      begin.disabled = true;
      state.preparing = true;
      showStatus('Checking the source search', { busy: true });
      start(keepSource === true).catch((error) => showStatus(error.message || 'Could not analyze this sample.', { error: true }))
        .finally(() => { state.preparing = false; begin.disabled = false; });
    }
  }
  let cancelled = false;
  let liveReader;
  const sourceChanged = () => {
    if (state.importing) return;
    const context = chosenContext.get(picker.value);
    contextText.textContent = context ? `${searchLabel(context)} / Country: ${context.country || 'unknown'}` :
      'Open a Meta Ad Library search and return to this dashboard.';
    const selectedFile = file.files[0];
    showStatus(!context ? 'Select an open Ad Library search to continue.' :
      selectedFile ? `Ready to analyze ${selectedFile.name}.` : 'Ready to analyze the ads loaded in the selected tab.');
  };
  picker.onchange = () => { sourceUrl.value = ''; sourceChanged(); };
  file.onchange = () => {
    if (file.files.length) pasted.value = '';
    sourceChanged();
  };
  pasted.onpaste = (event) => {
    const text = event.clipboardData?.getData('text/plain');
    if (!text?.trim() || begin.disabled || state.importing) return;
    event.preventDefault();
    pasted.value = text;
    file.value = '';
    analyze();
  };
  pasted.oninput = () => {
    if (pasted.value.trim()) file.value = '';
  };
  async function refreshTabs() {
    const tabs = await chrome.tabs.query({});
    chosenContext.clear();
    for (const tab of tabs) {
      const context = libraryContext(tab.url);
      if (context) chosenContext.set(String(tab.id), context);
    }
    const previous = picker.value || params.get('tab');
    options(picker, [['', 'Choose an Ad Library tab'], ...[...chosenContext].map(([id, context]) => [id, searchLabel(context)])]);
    if (chosenContext.has(previous)) picker.value = previous;
    else if (chosenContext.size === 1) picker.value = chosenContext.keys().next().value;
    const requested = libraryContext(params.get('source'));
    if (requested && previous === params.get('tab') && !sameSearch(requested, chosenContext.get(previous))) {
      picker.value = '';
      notice('The original search changed. Select the intended source tab again.');
      params.delete('source');
    }
    sourceChanged();
  }
  refreshTabs().then(() => {
    if (params.get('auto') === '1') {
      params.delete('auto');
      params.delete('diagnostics');
      setUrl();
      analyze(true);
    }
  }).catch((error) => { showStatus('Could not list open Ad Library searches.', { error: true }); errorNotice(error); });
  controls.append(label('Source search', picker), label('Collection limit', limit),
    safeButton('Refresh tabs', refreshTabs), begin, stop);
  const json = el('details');
  json.append(el('summary', 'Import a sample instead'), label('Authorized JSON file', file), chooseFile,
    el('p', 'Pasting copied cards starts analysis of that text.', { id: 'pasteHelp', class: 'muted' }), label('Copied ad cards', pasted));

  async function openSource(address) {
    const expected = libraryContext(address);
    if (!expected) throw new Error('Enter a valid Meta Ad Library search URL.');
    const [tabs, ownerTab] = await Promise.all([chrome.tabs.query({}), chrome.tabs.getCurrent()]);
    const matches = tabs.filter(({ url }) => sameSearch(expected, libraryContext(url)));
    const existing = matches.find((tab) => tab.windowId === ownerTab?.windowId) || matches[0];
    if (existing) return existing;
    const tab = await chrome.tabs.create({ url: address, active: false, windowId: ownerTab?.windowId });
    return new Promise((resolve, reject) => {
      const finish = (found) => {
        clearTimeout(timeout);
        chrome.tabs.onUpdated.removeListener(updated);
        chrome.tabs.onRemoved.removeListener(removed);
        if (found) resolve(found);
        else reject(new Error('The new tab did not open the selected Ad Library search.'));
      };
      const updated = (id, change, current) => {
        if (id !== tab.id) return;
        if (sameSearch(expected, libraryContext(current.url))) finish(current);
        else if (change.status === 'complete') finish(null);
      };
      const removed = (id) => { if (id === tab.id) finish(null); };
      const timeout = setTimeout(() => finish(null), 15000);
      chrome.tabs.onUpdated.addListener(updated);
      chrome.tabs.onRemoved.addListener(removed);
      chrome.tabs.get(tab.id).then((current) => {
        if (sameSearch(expected, libraryContext(current.url))) finish(current);
        else if (current.status === 'complete') finish(null);
      }).catch(() => finish(null));
    });
  }

  async function start(keepSource) {
    if (state.importing || !state.enabled) return;
    const fileToRead = file.files[0];
    const pastedText = pasted.value.trim();
    const live = !pastedText && !fileToRead;
    const explicitUrl = live && !keepSource ? sourceUrl.value.trim() : '';
    const selectedId = Number(picker.value);
    const context = explicitUrl ? libraryContext(explicitUrl) : chosenContext.get(picker.value);
    if (!context || (!explicitUrl && (!Number.isSafeInteger(selectedId) || selectedId < 1))) {
      throw new Error(explicitUrl ? 'Enter a valid Meta Ad Library search URL.' : 'Select an open Ad Library search.');
    }
    const sourceTab = explicitUrl ? await openSource(explicitUrl) : await chrome.tabs.get(selectedId).catch(() => null);
    if (!sameSearch(context, libraryContext(sourceTab?.url))) throw new Error('The source search changed. Refresh tabs and select it again.');
    const tabId = sourceTab.id;
    const sourceQuery = new URL(sourceTab.url).search;
    const count = Number(limit.value);
    const owner = (await chrome.tabs.getCurrent())?.id;
    const progressKey = `researchProgress:${tabId}`;
    const stopKey = `researchStop:${tabId}`;
    const diagnostic = live && diagnose.checked ? collectionDiagnostics(count) : null;
    if (diagnostic) lastCollectionDiagnostic = diagnostic;
    state.preparing = false;
    state.importing = true;
    cancelled = false;
    [picker, sourceUrl, limit, file, pasted, chooseFile, diagnose].forEach((item) => { item.disabled = true; });
    stop.disabled = false;
    stop.hidden = false;
    meter.hidden = false;
    meter.max = count;
    meter.value = 0;
    preview.replaceChildren();
    showStatus(live ? 'Reading loaded ad cards' : pastedText ? 'Reading pasted ads' : 'Reading local file', { busy: true });
    notice('');
    let interrupted = '';
    let latest = null;
    let publication = -Infinity;
    let storagePublication = -Infinity;
    let nativeTimings;
    let collectionStatus = 'Reading loaded ad cards';
    const rows = [];
    const profile = diagnostic ? { normalizeMs: 0, writeMs: 0, publishMs: 0, analyticsMs: 0 } : null;
    let runId;
    let startedAt;
    const publish = async (run) => {
      await chrome.storage.session.set({ [progressKey]: run }).catch(() => {});
      if (live) void chrome.tabs.sendMessage(tabId, { action: 'researchRunStatus', run }, { frameId: 0 }).catch(() => {});
    };
    const onUpdate = (id, change, tab) => {
      if (id === tabId && change.discarded === true) {
        interrupted = 'Chrome discarded the source tab. Saved ads are available.';
        liveReader?.close();
      } else if (id === tabId && (change.status === 'loading' || (change.url && (!sameSearch(context, libraryContext(tab.url)) || new URL(tab.url).search !== sourceQuery)))) {
        interrupted = 'The source search or filters changed during collection.';
        liveReader?.close();
      }
    };
    const onRemove = (id) => {
      if (id !== tabId) return;
      interrupted = 'The source tab closed during collection.';
      liveReader?.close();
    };
    const onStop = (changes, area) => {
      if (area === 'sync' && changes.adLibraryIntelligence?.newValue === false) liveReader?.close();
      if (area !== 'session' || !runId || changes[stopKey]?.newValue !== runId) return;
      cancelled = true;
      liveReader?.close();
    };
    chrome.tabs.onUpdated.addListener(onUpdate);
    chrome.tabs.onRemoved.addListener(onRemove);
    chrome.storage.onChanged.addListener(onStop);
    try {
      await navigator.locks.request(`research-source:${tabId}`, { ifAvailable: true }, async (lock) => {
        if (!lock) throw new Error('An import is already active for this source tab.');
        let input;
        if (live) {
          runId = crypto.randomUUID();
          startedAt = Date.now();
          await publish({ id: runId, count: 0, limit: count, status: 'collecting',
            owner, source: context.url, boundUrl: sourceTab.url, startedAt, elapsedMs: 0, stage: 'Connecting to Ad Library' });
          if (!keepSource && !document.hidden) {
            const dashboardTab = owner ? await chrome.tabs.get(owner).catch(() => null) : null;
            if (dashboardTab?.active && !document.hidden) {
              await chrome.tabs.update(tabId, { active: true });
              if (sourceTab.windowId !== dashboardTab.windowId) await chrome.windows.update(sourceTab.windowId, { focused: true });
            }
          }
          const clock = collectionClock();
          const reader = connectLibrary(tabId, sourceTab.url, count, diagnostic?.record);
          liveReader = reader;
          const ready = await reader.ready;
          const initializationError = ready.state !== 'ready' && !cancelled && !interrupted ?
            (ready.state === 'changed' ? 'The source search changed or collection is disabled.' :
              'Reload the Ad Library tab after reloading the extension, then click Analyze Ads.') : '';
          const first = ready.state === 'ready' ? await reader.next(3000, false) : {};
          nativeTimings = first.timings;
          let previousBatch = first;
          let readerProgress = first.progress || 0;
          let paginationAttempted = first.paginationAttempted;
          let nudged = false;
          let batchMs = 0;
          let lastCount = 0;
          let awaitingForeground = false;
          const endFor = (state) => ({
            'probable-end': { status: 'partial', reason: 'Probable end. The final short batch was followed by a stable result list and an unsuccessful request for more ads. Native exhaustion remains unverified.' },
            end: { status: 'exhausted', reason: 'Meta displayed an explicit end of results.' },
            access: { status: 'access limited', reason: 'Meta displayed a loading or access error.' },
            changed: { status: 'interrupted', reason: 'The source search or filters changed during collection.' },
            'session-lost': { status: 'interrupted', reason: 'The live reader session was reset. Saved ads are available.' },
            'reader-error': { status: 'error', reason: 'The source reader could not process the current Ad Library window. Saved ads are available.' },
            'safety-deadline': { status: 'partial', reason: reader.waitingForSource ?
              'Safety deadline reached while waiting for the background source tab. Saved ads are available.' :
              'Safety deadline reached. Saved ads are available.' },
          })[state];
          const readerEnd = (batch) => {
            if (batch.state !== 'disconnected') return endFor(batch.state);
            const reason = {
              'heartbeat-timeout': 'The source reader stopped sending heartbeats.',
              'response-timeout': 'The source reader remained connected but did not complete the batch request.',
              'initialization-timeout': 'The source reader did not acknowledge reconnection.',
            }[batch.cause] || 'The source tab message channel disconnected.';
            return { status: 'error', reason: reason + ' Reconnection did not complete. Saved ads are available.' };
          };
          const updateProgress = (session, force = false) => {
            const elapsedMs = Date.now() - session.createdAt;
            if (!force && elapsedMs - publication < 350) return;
            publication = elapsedMs;
            const rate = session.count / Math.max(1, elapsedMs / 1000);
            const estimate = session.reportedCount;
            const coverage = estimate > 0 ? `Meta ${session.reportedCountApproximate ? '≈' : ''}${number(estimate)} · ${(100 * session.count / estimate).toFixed(1)}% coverage` : '';
            const stage = session.status === 'collecting' ? collectionStatus : sessionStatus[session.status] || session.status;
            showStatus([stage, `${number(session.count)} of ${number(count)} ads`, coverage,
              `${Math.floor(elapsedMs / 1000)}s`, `${rate.toFixed(1)} ads/sec`, session.reason].filter(Boolean).join(' / '),
            { busy: session.status === 'collecting' });
          };
          let publishedStage;
          const publishLive = (session, timings = {}, force = false) => {
            const elapsedMs = Date.now() - session.createdAt;
            const stage = session.status === 'collecting' ? collectionStatus : undefined;
            if (!force && publishedStage === stage && elapsedMs - storagePublication < 750) return Promise.resolve();
            storagePublication = elapsedMs;
            publishedStage = stage;
            return publish({ id: session.id, count: session.count, limit: count, status: session.status,
              advertisers: session.advertiserIds.length, reportedCount: session.reportedCount,
              reportedCountApproximate: session.reportedCountApproximate, startedAt: session.createdAt,
              elapsedMs, owner, source: session.context.url, boundUrl: sourceTab.url, reason: session.reason, stage,
              telemetry: { ...nativeTimings, ...timings } });
          };
          let readAhead;
          const prepareNext = () => {
            if (readAhead || previousBatch.state !== 'cards' || cancelled || interrupted || !state.enabled) return;
            const wait = clock.next(performance.now()).waitMs;
            if (wait) readAhead = reader.next(wait, false);
          };
          input = { ...first, context: sourceTab.url, startedAt, records: first.records || [], provenance: 'rendered-card', prepareNext, loadMore: async () => {
            if (initializationError) return { status: 'error', reason: initializationError };
            if (latest?.count > lastCount) {
              lastCount = latest.count;
              clock.progressed(performance.now(), batchMs);
              nudged = false;
            }
            const initialEnd = readerEnd(previousBatch);
            if (initialEnd) return initialEnd;
            for (;;) {
              if (cancelled || interrupted || !state.enabled) return { reason: 'Analysis stopped before the next batch.' };
              const before = performance.now();
              const idle = clock.next(before);
              if (previousBatch.visible === false && idle.cause === 'idle') awaitingForeground = true;
              const budget = awaitingForeground ? clock.next(before, true) : idle;
              if (budget.reason) {
                if (budget.cause === 'idle' && !paginationAttempted) {
                  return { status: 'partial', reason: 'Pagination could not be triggered. The collector did not advance through the results.' };
                }
                return budget;
              }
              collectionStatus = awaitingForeground ?
                'Return to Ad Library to continue.' :
                previousBatch.nativeLoading ? 'Waiting for Meta' : 'Collecting next batch';
              if (latest) {
                updateProgress(latest);
                await publishLive(latest);
              }
              const retry = !awaitingForeground && ['idle', 'loading'].includes(previousBatch.state) && !nudged &&
                (!previousBatch.nativeLoading || previousBatch.awaitMs >= 10000);
              if (retry) nudged = true;
              const batch = readAhead ? await readAhead : await reader.next(budget.waitMs, retry);
              readAhead = undefined;
              previousBatch = batch;
              if (awaitingForeground && (batch.visible || batch.records?.length)) {
                awaitingForeground = false;
                clock.activity(performance.now());
                nudged = false;
              }
              paginationAttempted ||= batch.paginationAttempted;
              if (batch.progress > readerProgress) {
                readerProgress = batch.progress;
                clock.activity(performance.now());
              }
              nativeTimings = batch.timings || nativeTimings;
              const end = readerEnd(batch);
              if (end) return end;
              if (batch.records?.length) {
                batchMs = performance.now() - before;
                return { records: batch.records, reportedCount: batch.reportedCount,
                  reportedCountApproximate: batch.reportedCountApproximate };
              }
            }
          }, updateProgress, publishLive };
        } else {
          input = pastedText ? parsePastedAds(pastedText) : parseAdFile(await readJson(fileToRead));
        }
        const getStatus = async () => {
          if (cancelled || !state.enabled) return { status: 'stopped', reason: cancelled ? 'Stopped by the user.' : 'Ad Library Intelligence was switched off.' };
          if (interrupted) return { status: 'interrupted', reason: interrupted };
          const [tab, bag] = await Promise.all([
            chrome.tabs.get(tabId).catch(() => null), chrome.storage.session.get(stopKey),
          ]);
          if (!sameSearch(context, libraryContext(tab?.url)) || new URL(tab.url).search !== sourceQuery) return { status: 'interrupted', reason: 'The source search is no longer open.' };
          if (latest && bag[stopKey] === latest.id) return { status: 'stopped', reason: 'Stopped from the Ad Library panel.' };
          return null;
        };
        if (!cancelled && !state.enabled) throw new Error('Ad Library Intelligence is disabled.');
        const onBatch = diagnostic ? (counts) => diagnostic.record({ kind: 'intake', ...counts }) : undefined;
        const result = await collectFile({ input, context, limit: count, getStatus, onBatch, id: runId, onProgress: async (session, added, timings) => {
          const publishStarted = profile ? performance.now() : 0;
          latest = session;
          rows.push(...added);
          diagnostic?.save(added);
          const elapsedMs = Date.now() - session.createdAt;
          meter.value = session.count;
          const final = session.status !== 'collecting';
          if (final && diagnostic) {
            diagnostic.session = session.id;
            const formats = Object.create(null);
            for (const { ad } of rows) formats[ad.mediaType] = (formats[ad.mediaType] || 0) + 1;
            diagnostic.record({ kind: 'review-counts', reportedCount: session.reportedCount ?? null,
              reportedCountApproximate: session.reportedCountApproximate, saved: session.count,
              overviewCount: rows.length, formats });
            diagnostic.stop(session.status, session.reason, nativeTimings);
          }
          if (live) {
            collectionStatus = 'Reading loaded ad cards';
            input.updateProgress(session, final);
          } else showStatus(`${session.status} / ${number(session.count)} of ${number(count)} ads / ${number(session.advertiserIds.length)} verified advertisers`,
            { busy: !final, error: session.status === 'failed' });
          if (final) {
            const renderStarted = profile ? performance.now() : 0;
            preview.replaceChildren(...sampleContent(session, rows.length, rows.filter(({ ad }) => ad.active === true).length));
            if (rows.length) {
              const now = Date.now();
              const openSaved = () => notice('Open the saved report to explore or filter the collected ads.');
              preview.append(reportView('overview', rows, session, state, {
                now, entries: rows.map((row) => ({ row, age: adAge(row.ad.start, now) })),
                drill: openSaved, navigate: openSaved, setFilter: openSaved, filterAge: openSaved,
                notice,
                preview: (ad) => showCreativePreview($('creativePreview'), ad),
                exportRanking: (matches) => saveFile(`meta-adops-top-ads-${session.id}.csv`,
                  researchCsv({ session, rows: matches }), 'text/csv;charset=utf-8'),
              }));
            }
            if (profile) profile.analyticsMs += performance.now() - renderStarted;
          }
          if (live) await input.publishLive(session, timings, final);
          else if (final || elapsedMs - storagePublication >= 350) {
            storagePublication = elapsedMs;
            await publish({ id: session.id, count: session.count, limit: count, status: session.status, elapsedMs,
              owner, source: session.context.url, reason: session.reason });
          }
          if (profile) {
            profile.normalizeMs = timings.normalizeMs;
            profile.writeMs = timings.writeMs;
            profile.publishMs += performance.now() - publishStarted;
          }
        } });
        if (result) {
          requests.postMessage('updated');
          if (state.enabled) {
            state.saved = await listSessions();
            state.data = { session: result, rows };
            state.filter = {};
            state.ageDraft = null;
            if (live) { params.set('tab', String(tabId)); params.set('source', context.url); }
            renderFilterChoices();
            setUrl();
            controls.append(button('Open saved report', () => changeView('overview')));
          }
        }
        await chrome.storage.session.remove(stopKey).catch(() => {});
      });
    } catch (error) {
      const reason = error.message || 'Could not analyze this sample.';
      showStatus(reason, { error: true });
      if (live && runId && !latest) {
        await publish({ id: runId, count: 0, limit: count, status: 'error', saved: false,
          owner, source: context.url, boundUrl: sourceTab.url, elapsedMs: Date.now() - startedAt, reason });
      }
      if (diagnostic && !diagnostic.outcome) {
        diagnostic.stop('error', 'The collector could not initialize or save the session.', nativeTimings);
        preview.append(diagnosticDownload(diagnostic));
      }
    } finally {
      chrome.tabs.onUpdated.removeListener(onUpdate);
      chrome.tabs.onRemoved.removeListener(onRemove);
      chrome.storage.onChanged.removeListener(onStop);
      liveReader?.close();
      liveReader = undefined;
      state.importing = false;
      const source = await chrome.tabs.get(tabId).catch(() => null);
      if (!source) await chrome.storage.session.remove([stopKey, progressKey]).catch(() => {});
      [picker, sourceUrl, limit, file, pasted, chooseFile, diagnose].forEach((item) => { item.disabled = false; });
      stop.hidden = true;
      meter.hidden = true;
      dots.hidden = true;
      const renderStarted = profile ? performance.now() : 0;
      if (!state.enabled) render();
      else if (requestedResult && requestedResult === state.data?.session.id) changeView('overview');
      requestedResult = undefined;
      if (profile) {
        profile.analyticsMs += performance.now() - renderStarted;
        diagnostic.record({ kind: 'dashboard-performance', ...profile });
      }
    }
  }
  const url = el('a', 'Open Meta Ad Library', { href: LIBRARY_URL, target: '_blank', rel: 'noopener noreferrer' });
  const intake = section('Analyze loaded ads',
    muted('Loads and analyzes results from the selected Ad Library tab up to the collection limit.'),
    url, controls, sourceByUrl, contextText, diagnosticLabel, json, meter, status, preview);
  intake.classList.add('research-intake');
  return intake;
}

function reportRows(data, now = Date.now()) {
  const { minAge, maxAge, unknownLaunch, ...filters } = state.filter;
  filters.active = displayedStatus();
  const key = JSON.stringify([Math.floor(now / DAY), filters]);
  if (!baseCache || baseCache.rows !== data.rows || baseCache.key !== key || baseCache.drill !== state.drill) {
    const local = filterBaseRows(data.rows, filters, now)
      .filter(({ ad }) => !state.drill || state.drill.ids.has(ad.id));
    baseCache = { rows: data.rows, key, drill: state.drill, candidates: local.map((row) => ({ row, age: adAge(row.ad.start, now) })),
      active: data.rows.reduce((count, { ad }) => count + Number(ad.active === true), 0) };
  }
  const range = readAgeRange({ minAge, maxAge });
  const entries = baseCache.candidates.filter(({ age }) => unknownLaunch === '1' ? !topAds() && age === null : matchesAge(age, range, topAds()));
  const counts = topAds() ? (baseCache.counts ??= minimumAgeCounts(baseCache.candidates)) : null;
  const windows = baseCache.windows ??= ageWindowCounts(baseCache.candidates);
  const undated = topAds() ? (baseCache.undated ??= baseCache.candidates.reduce((sum, { age }) => sum + Number(age === null), 0)) : 0;
  const ageExcludedUndated = state.view === 'landing' && !entries.length && unknownLaunch !== '1' &&
    (range.minimum !== null || range.maximum !== null) && baseCache.candidates.length > 0 &&
    baseCache.candidates.every(({ age }) => age === null) ? baseCache.candidates.length : 0;
  return { entries, range, counts, windows, undated, ageExcludedUndated, active: baseCache.active };
}

function paintFilterStatus(range) {
  const media = control('media');
  media.dataset.format = media.value ? formatKey(media.value) : '';
  const values = ['advertiser', 'media', 'active', 'platform', 'cta']
    .filter((name) => state.filter[name] && control(name).value !== 'any')
    .map((name) => control(name).selectedOptions[0]?.textContent)
    .filter(Boolean);
  if (state.filter.text) values.push(`Search: ${state.filter.text}`);
  if (state.filter.preset) {
    const basis = control('dateBasis').selectedOptions[0].textContent;
    const period = state.filter.preset === 'custom' ?
      [state.filter.from, state.filter.to].filter(Boolean).join(' to ') || 'unbounded' :
      control('preset').selectedOptions[0].textContent;
    values.push(`${basis}: ${period}`);
  }
  if (state.filter.unknownLaunch === '1') values.push('Unknown launch date');
  else if (range.minimum !== null || range.maximum !== null) {
    values.push(range.maximum === null ? `${range.minimum}+ days old` : `${range.minimum ?? 0}–${range.maximum} days old`);
  }
  $('filterStatus').textContent = values.join(' · ');
  // Show reset even for settings without a visible filter value, such as the date basis.
  $('resetFilters').disabled = !Object.keys(state.filter).some((key) => key !== 'dateBasis' || state.filter[key] !== 'launched') &&
    !state.drill && !state.ageDraft;
}

function render() {
  const isReport = !nonReport.has(state.view);
  const hasSample = state.enabled && isReport && Boolean(state.data);
  $('title').textContent = titles[state.view];
  document.title = `${titles[state.view]} | Meta AdOps Toolkit`;
  $('reportContext').textContent = hasSample ? state.data.session.name : '';
  $('reportContext').hidden = !hasSample;
  $('sample').hidden = !hasSample;
  filters.hidden = !hasSample;
  const ageSlot = $(topAds() ? 'topAgeFilters' : 'advancedAgeFilters');
  if ($('ageFilters').parentElement !== ageSlot) ageSlot.append($('ageFilters'));
  $('topAgeFilters').hidden = !topAds();
  $('advancedAgeFilters').hidden = topAds();
  $('quickAges').hidden = !topAds();
  control('active').value = displayedStatus();
  $('newResearch').hidden = !state.enabled;
  report.setAttribute('aria-busy', 'false');
  if (!state.enabled) {
    report.replaceChildren(section('Ad Library Intelligence is disabled',
      safeButton('Open Feature Management', () => chrome.runtime.openOptionsPage())));
    return;
  }
  if (!isReport) {
    const views = { saved: savedView, settings: settingsView, import: importView, manager: () =>
      section('Ads Manager tools', muted('Open Ads Manager and use the extension toolbar to access Creative Tools and Account Tools.'),
        el('a', 'Open Ads Manager', { href: MANAGER_URL, target: '_blank', rel: 'noopener noreferrer' })) };
    report.replaceChildren(views[state.view]());
    return;
  }
  if (!hasSample) {
    report.replaceChildren(section('Analyze your first sample', muted('Import ad metadata from an authorized source to explore creatives, advertisers and launch trends.'),
      button('Analyze Ads', () => changeView('import'))));
    return;
  }
  const data = state.data;
  const now = Date.now();
  const { entries, range, counts, windows, undated, ageExcludedUndated, active } = reportRows(data, now);
  const filtered = entries.map(({ row }) => row);
  if (windows !== lastWindowCounts) {
    populateAgeWindows(windows);
    lastWindowCounts = windows;
  }
  paintAge(range, counts);
  paintFilterStatus(range);
  if (state.ageDraft) validateAgeEditor();
  const sample = $('sample');
  const detailsOpen = Boolean(sample.querySelector('details[open]'));
  sample.replaceChildren(...sampleContent(data.session, filtered.length, active));
  sample.querySelector('details').open = detailsOpen;
  if (state.drill) {
    const selected = el('p', `Associated ads: ${state.drill.label}`, { class: 'associated-selection', tabindex: '-1' });
    selected.append(el('small', 'Selection applies to this open report. Clear it to show all ads matching your filters.'));
    $('sample').append(selected);
  }
  const callbacks = {
    render, notice, drill, setFilter, comparison: comparePanel, entries, undated, ageExcludedUndated, now, navigate: changeView,
    filterAge: (min, max) => {
      const minimum = Math.max(min, range.minimum ?? 0);
      const maximum = Math.min(max ?? Infinity, range.maximum ?? Infinity);
      const next = { ...state.filter, active: displayedStatus(), minAge: String(minimum) };
      delete next.unknownLaunch;
      if (maximum === Infinity) delete next.maxAge;
      else next.maxAge = String(maximum);
      state.ageDraft = null;
      state.filter = next;
      renderFilterChoices();
      changeView('top-ads');
    },
    preview: (ad) => showCreativePreview($('creativePreview'), ad),
    exportRanking: (rows) => saveFile(`meta-adops-top-ads-${data.session.id}.csv`, researchCsv({ session: data.session, rows }),
      'text/csv;charset=utf-8'),
    clearDrill: () => { state.drill = null; state.page = 1; render(); },
    keepRanking: (panel, update) => { ranking = { panel, update }; },
  };
  if (topAds() && ranking?.panel.parentElement === report) ranking.update(callbacks);
  else report.replaceChildren(reportView(state.view, filtered, data.session, state, callbacks));
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.tab || message?.action !== 'showResearchResults') return false;
  chrome.tabs.getCurrent().then((owner) => {
    if (owner?.id !== message.owner) return; // Other open workspaces must not respond.
    if (state.importing && state.view === 'import') requestedResult = message.id;
    else if (state.data?.session.id === message.id) changeView('overview');
    else { respond(false); return; }
    respond(true);
  }).catch(() => {});
  return true;
});
requests.onmessage = () => {
  if (state.view !== 'import') refreshSaved(state.data?.session.id, true).catch(errorNotice);
};
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes.adLibraryIntelligence) return;
  state.enabled = changes.adLibraryIntelligence.newValue !== false;
  if (state.importing) return;
  if (state.enabled) refreshSaved().catch(errorNotice);
  else render();
});

try {
  state.enabled = (await featureSettings()).adLibraryIntelligence;
  state.filter = Object.fromEntries([...filters.querySelectorAll('[name]')].flatMap((field) => {
    const value = params.get(field.name);
    return field.name !== 'session' && value ? [[field.name, value.slice(0, 300)]] : [];
  }));
  try { readAgeRange(state.filter); } catch {
    state.ageDraft = { minAge: state.filter.minAge || '', maxAge: state.filter.maxAge || '' };
    delete state.filter.minAge;
    delete state.filter.maxAge;
  }
  if (state.enabled) await refreshSaved(params.get('session'));
  else { setUrl(); render(); }
} catch (error) {
  report.setAttribute('aria-busy', 'false');
  report.replaceChildren(empty('Saved research couldn’t be loaded. Reload the dashboard to retry.'));
  errorNotice(error);
}
