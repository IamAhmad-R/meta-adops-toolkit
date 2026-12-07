import { element as el } from './research-panel.js';
import { options } from './analytics-views.js';
import { customMetricBadge } from './custom-metric-badge.js';
import { saveFile } from '../src/analytics/exports.js';
import { LEVELS, LEVEL_NAMES, isCustomMetric, metricLabels, nativeCatalog, normalized, reportingContext, sameReportingContext } from '../src/features/column-engine.js';
import { DESK_DEFAULTS, DESK_PREFS, DISCOVERY_KEY, ICONS, LIBRARY_KEY, cleanPreset, editLibrary, exportLibrary, importLibrary, readLibrary,
  restoreDefaults, saveDiscovery } from '../src/features/preset-library.js';

const root = document.getElementById('column-settings');
const state = el('p', '', { role: 'status', class: 'cp-status', hidden: '' });
const account = el('select', null, { 'aria-label': 'Ads Manager tab' });
const update = el('span', '', { class: 'sub' });
const search = el('input', null, { type: 'search', placeholder: 'Search presets', 'aria-label': 'Search presets' });
const category = el('select', null, { 'aria-label': 'Preset category' });
const launcher = el('input', null, { type: 'checkbox' });
const tally = el('dl', null, { class: 'cp-summary' });
const list = el('div', null, { class: 'cp-table-wrap' });
const migration = el('details');
const builder = el('dialog', null, { class: 'cp-dialog' });
const importDialog = el('dialog', null, { class: 'cp-dialog cp-compact' });
const categoriesDialog = el('dialog', null, { class: 'cp-dialog cp-compact' });
const selectedIds = new Set();
let library;
let catalogs = {};
let tabs = [];
let editing;

let dragging;
let busy = false;

function announce(message, problem = false) {
  state.textContent = message;
  state.hidden = !message;
  state.dataset.error = String(problem);
}

function button(label, action, kind = 'secondary', attrs = {}) {
  const result = el('button', label, { type: 'button', class: kind, ...attrs });
  result.onclick = () => {
    if (result.disabled) return;
    result.disabled = true;
    Promise.resolve().then(action).catch((error) => {
      if (builder.open) editing?.feedback && (editing.feedback.textContent = error.message);
      else announce(error.message, true);
    }).finally(() => { result.disabled = false; });
  };
  return result;
}

function controls(...items) {
  const row = el('div', null, { class: 'cp-controls' });
  row.append(...items);
  return row;
}

function field(name, control) {
  const label = el('label', name, { class: 'cp-field' });
  label.append(control);
  return label;
}

function activeTab() { return tabs.find((record) => String(record.tab.id) === account.value); }
function accountCatalog() {
  const selected = activeTab();
  return selected ? catalogs[`${selected.accountId}:${selected.level}`] : null;
}

function catalog() {
  const entries = new Map(nativeCatalog);
  for (const row of accountCatalog()?.metrics || []) {
    const original = entries.get(row.id);
    const key = row.id || `label:${row.label}`;
    entries.set(key, { ...original, ...row, category: original?.category || row.category,
      aliases: original?.aliases || [], verification: row.previous ? 'previous' : 'picker' });
  }
  return [...entries.values()];
}

async function send(record, action, payload = {}) {
  if (!record) throw new Error('Choose an Ads Manager tab first.');
  const current = await chrome.tabs.get(record.tab.id).catch(() => null);
  if (!sameReportingContext(record, reportingContext(current?.url))) throw new Error('The account or reporting level changed. Refresh the tab list.');
  let response;
  try {
    response = await chrome.tabs.sendMessage(record.tab.id, { action: `columnPresets:${action}`,
      accountId: record.accountId, level: record.level, ...payload }, { frameId: 0 });
  } catch { throw new Error('Reload the Ads Manager tab to connect Column Preset Manager.'); }
  if (!response?.ok) throw new Error(response?.error || 'Ads Manager could not complete the request.');
  return response.result;
}

async function refreshTabs() {
  const previous = account.value || new URLSearchParams(location.search).get('tab');
  tabs = (await chrome.tabs.query({})).flatMap((tab) => {
    const context = reportingContext(tab.url);
    return context && tab.id ? [{ tab, ...context }] : [];
  });
  const names = await Promise.all(tabs.map((record) => send(record, 'account').catch(() => '')));
  options(account, [['', 'Choose an Ads Manager tab'], ...tabs.map((record, index) => [String(record.tab.id),
    `${names[index] || `Account ${record.accountId}`} · ${LEVEL_NAMES[record.level]}`])]);
  if (tabs.some(({ tab }) => String(tab.id) === previous)) account.value = previous;
  else if (tabs.length === 1) account.value = String(tabs[0].tab.id);
  render();
}

async function discover() {
  if (busy) return;
  const record = activeTab();
  if (!record) throw new Error('Choose an Ads Manager tab first.');
  busy = true;
  announce('Reading Meta’s available metrics…');
  try {
    const result = await send(record, 'discover');
    catalogs[`${record.accountId}:${record.level}`] = await saveDiscovery(record.accountId, record.level, result);
    render();
    announce(`${result.metrics.length} picker entries found. ${result.partial ? 'Discovery is partial. Some entries lack an identifier in Meta’s visible UI.' : ''}`);
  } finally { busy = false; }
}

async function change(edit, revision) {
  library = await editLibrary(edit, revision);
  render();
}

function output(ids) {
  saveFile('adops-column-presets.json', JSON.stringify(exportLibrary(library, ids), null, 2), 'application/json');
}

function relocate(entries, from, to, before = true) {
  const start = entries.findIndex(({ id }) => id === from);
  if (start < 0 || from === to) return;
  const [source] = entries.splice(start, 1);
  const end = entries.findIndex(({ id }) => id === to);
  entries.splice(end < 0 ? entries.length : end + Number(!before), 0, source);
}

function reorderPreset(from, to, nextCategory, before) {
  return change((store) => {
    const preset = store.presets.find(({ id }) => id === from);
    if (!preset || !store.categories.some(({ id }) => id === nextCategory)) return;
    preset.category = nextCategory;
    preset.updatedAt = Date.now();
    relocate(store.presets, from, to, before);
  });
}

function draggable(row, type, id, drop) {
  row.draggable = true;
  row.addEventListener('dragstart', (event) => {
    dragging = { type, id };
    event.dataTransfer.setData('text/plain', id);
    event.dataTransfer.effectAllowed = 'move';
  });
  row.addEventListener('dragend', () => { dragging = null; });
  row.addEventListener('dragover', (event) => { if (dragging?.type === type) event.preventDefault(); });
  row.addEventListener('drop', (event) => {
    if (dragging?.type !== type) return;
    event.preventDefault();
    const from = dragging.id;
    dragging = null;
    Promise.resolve(drop(from)).catch((error) => announce(error.message, true));
  });
}

function render() {
  if (!library) return;
  const before = category.value;
  options(category, [['', 'All categories'], ...library.categories.map(({ id, name }) => [id, name])]);
  if (library.categories.some(({ id }) => id === before)) category.value = before;
  const discovery = accountCatalog();
  update.textContent = discovery ? `Last discovery ${new Date(discovery.at).toLocaleString()}${discovery.partial ? ' · partial' : ''}` :
    'Discover metrics available to the selected account.';
  tally.replaceChildren(...[
    ['Total presets', library.presets.length], ['Enabled', library.presets.filter(({ enabled }) => enabled).length],
    ['Custom presets', library.presets.filter(({ origin }) => origin === 'custom').length], ['Metrics', catalog().length],
  ].map(([name, value]) => {
    const pair = el('div'); pair.append(el('dt', name), el('dd', String(value))); return pair;
  }));
  migration.hidden = !library.migration.length;
  migration.replaceChildren(el('summary', 'Migration review'));
  if (library.migration.length) migration.append(...library.migration.map((message) => el('p', message)), button('Export legacy backup', async () => {
    const { adopsColumnLegacyBackupV1 } = await chrome.storage.local.get('adopsColumnLegacyBackupV1');
    saveFile('adops-legacy-column-presets.json', JSON.stringify(adopsColumnLegacyBackupV1, null, 2), 'application/json');
  }));
  const table = el('table', null, { 'aria-label': 'Reporting presets' });
  const heading = table.createTHead().insertRow();
  for (const title of ['Order', 'Preset', 'Category', 'Description', 'Columns', 'Type', 'Enabled', 'Actions']) heading.append(el('th', title, { scope: 'col' }));
  const body = table.createTBody();
  const query = normalized(search.value);
  for (const group of library.categories.filter(({ id }) => !category.value || id === category.value)) {
    const rows = library.presets.filter((preset) => preset.category === group.id);
    const filtered = rows.filter((preset) => !query || normalized(preset.name + ' ' + preset.description).includes(query));
    if (!filtered.length && query) continue;
    const groupRow = body.insertRow();
    const groupCell = groupRow.insertCell(); groupCell.colSpan = 8;
    groupCell.textContent = group.name;
    groupRow.className = 'cp-group';
    groupRow.ondragover = (event) => { if (dragging?.type === 'preset') event.preventDefault(); };
    groupRow.ondrop = (event) => {
      if (dragging?.type !== 'preset') return;
      event.preventDefault();
      void reorderPreset(dragging.id, rows[0]?.id, group.id, true).catch((error) => announce(error.message, true));
      dragging = null;
    };
    for (const preset of filtered) {
      const row = body.insertRow();
      draggable(row, 'preset', preset.id, (from) => reorderPreset(from, preset.id, group.id, true));
      const selected = el('input', null, { type: 'checkbox', 'aria-label': `Select ${preset.name} for export` });
      selected.checked = selectedIds.has(preset.id);
      selected.onchange = () => selected.checked ? selectedIds.add(preset.id) : selectedIds.delete(preset.id);
      row.insertCell().append(el('span', '⠿', { class: 'cp-handle', 'aria-hidden': 'true' }), selected);
      const icons = { chart: '▥', layout: '▤', target: '◎', trend: '↗', video: '▷', activity: '∿', clock: '◷', budget: '◇' };
      row.insertCell().append(el('span', icons[preset.icon], { class: 'cp-icon', 'aria-hidden': 'true' }), el('strong', preset.name));
      const move = options(el('select', null, { 'aria-label': `Category for ${preset.name}` }), library.categories.map(({ id, name }) => [id, name]));
      move.value = preset.category;
      move.onchange = () => reorderPreset(preset.id, null, move.value, true).catch((error) => { render(); announce(error.message, true); });
      row.insertCell().append(move);
      row.insertCell().textContent = preset.description;
      row.insertCell().textContent = String(preset.columns.length);
      row.insertCell().textContent = preset.origin === 'default' ? 'Default' : 'Custom';
      const enabled = el('input', null, { type: 'checkbox', 'aria-label': `Enable ${preset.name}` });
      enabled.checked = preset.enabled;
      enabled.onchange = () => change((store) => {
        const record = store.presets.find(({ id }) => id === preset.id);
        if (record) { record.enabled = enabled.checked; record.updatedAt = Date.now(); }
      }).catch((error) => { render(); announce(error.message, true); });
      row.insertCell().append(enabled);
      const index = rows.indexOf(preset);
      const actions = el('details', null, { class: 'cp-row-actions' });
      actions.append(el('summary', 'Actions'), controls(button('Edit', () => openBuilder(preset)), button('Duplicate', () => openBuilder(preset, true)),
        button('Move up', () => reorderPreset(preset.id, rows[index - 1].id, group.id, true), 'secondary', index ? {} : { disabled: '' }),
        button('Move down', () => reorderPreset(preset.id, rows[index + 1].id, group.id, false), 'secondary', index < rows.length - 1 ? {} : { disabled: '' }),
        button('Export', () => output(new Set([preset.id]))), button('Delete', () => {
          if (!confirm(`Delete “${preset.name}”?`)) return;
          selectedIds.delete(preset.id);
          return change((store) => { store.presets = store.presets.filter(({ id }) => id !== preset.id); });
        })));
      row.insertCell().append(actions);
    }
  }
  list.replaceChildren(body.rows.length ? table : el('p', 'No presets match your search.'));
}

function openCategories() {
  const initial = library.revision;
  const drafts = structuredClone(library.categories);
  const content = el('div');
  function renderCategories() {
    content.replaceChildren(...drafts.map((group, index) => {
      const name = el('input', null, { 'aria-label': 'Category name', maxlength: '100' });
      name.value = group.name;
      name.oninput = () => { group.name = name.value; };
      const row = controls(el('span', '⠿', { class: 'cp-handle', 'aria-hidden': 'true' }), name,
        button('Move up', () => { relocate(drafts, group.id, drafts[index - 1].id); renderCategories(); }, 'secondary', index ? {} : { disabled: '' }),
        button('Move down', () => { relocate(drafts, group.id, drafts[index + 1].id, false); renderCategories(); }, 'secondary', index < drafts.length - 1 ? {} : { disabled: '' }),
        button('Remove', () => { drafts.splice(index, 1); renderCategories(); }, 'secondary',
          library.presets.some(({ category }) => category === group.id) || drafts.length === 1 ? { disabled: '' } : {}));
      draggable(row, 'category', group.id, (from) => { relocate(drafts, from, group.id); renderCategories(); });
      return row;
    }));
  }
  renderCategories();
  categoriesDialog.replaceChildren(el('h2', 'Manage categories'), content,
    controls(button('Add category', () => { drafts.push({ id: crypto.randomUUID(), name: 'New category' }); renderCategories(); }),
      button('Save categories', async () => {
        if (drafts.some(({ name }) => !name.trim()) || new Set(drafts.map(({ name }) => normalized(name))).size !== drafts.length) {
          throw new Error('Use a unique name for every category.');
        }
        await change((store) => { store.categories = drafts.map(({ id, name }) => ({ id, name: name.trim() })); }, initial);
        categoriesDialog.close();
      }, 'primary'), button('Cancel', () => categoriesDialog.close())));
  categoriesDialog.showModal();
}

function dirty() { return Boolean(editing && JSON.stringify(editing.original) !== JSON.stringify(editing.draft)); }
function warnOnLeave(event) { if (dirty()) { event.preventDefault(); event.returnValue = ''; } }
function closeBuilder() {
  if (dirty() && !confirm('Discard your unsaved preset changes?')) return;
  builder.close();
}

function openBuilder(preset, duplicate = false) {
  const original = preset ? structuredClone(preset) : { id: crypto.randomUUID(), name: '', description: '',
    category: category.value || library.categories[0].id, icon: 'chart', columns: [], levels: [], enabled: true, origin: 'custom' };
  if (duplicate) Object.assign(original, { id: crypto.randomUUID(), name: `${original.name} copy`.slice(0, 120), origin: 'custom', createdAt: Date.now() });
  const revision = library.revision;
  const draft = structuredClone(original);
  const undo = [];
  const redo = [];
  const feedback = el('p', '', { role: 'status', class: 'cp-status' });
  const compatibility = el('div');
  editing = { original, draft, feedback };
  const metricSearch = el('input', null, { type: 'search', placeholder: 'Search name, identifier or alias', 'aria-label': 'Search metrics' });
  const metricList = el('ul', null, { class: 'cp-metrics' });
  const ordered = el('ol', null, { class: 'cp-metrics cp-selected' });
  const resultCount = el('span', '', { class: 'sub' });
  const chosenCount = el('span', '', { class: 'sub' });
  const metrics = catalog();
  const metricGroup = options(el('select', null, { 'aria-label': 'Metric category' }),
    [['', 'All categories'], ...[...new Set(metrics.map(({ category }) => category))].map((value) => [value, value])]);
  const name = el('input', null, { maxlength: '120' });
  const description = el('textarea', null, { maxlength: '600', rows: '2' });
  const group = options(el('select'), library.categories.map(({ id, name }) => [id, name]));
  const icon = options(el('select'), ICONS.map((value) => [value, value[0].toUpperCase() + value.slice(1)]));
  const enabled = el('input', null, { type: 'checkbox' });
  const title = el('h2', preset ? duplicate ? 'Duplicate preset' : 'Edit preset' : 'Create preset', { id: 'column-builder-title' });
  builder.setAttribute('aria-labelledby', title.id);

  function bindProperties() {
    name.value = draft.name; description.value = draft.description; group.value = draft.category;
    icon.value = draft.icon; enabled.checked = draft.enabled;
    for (const check of levels.querySelectorAll('input')) check.checked = draft.levels.includes(check.value);
  }

  function edited() { compatibility.replaceChildren(); }
  for (const [property, node] of [['name', name], ['description', description], ['category', group], ['icon', icon], ['enabled', enabled]]) {
    node.oninput = () => { draft[property] = property === 'enabled' ? node.checked : node.value; edited(); };
  }
  const levels = el('fieldset', null, { class: 'cp-levels' });
  levels.append(el('legend', 'Reporting levels'), ...LEVELS.map((level) => {
    const check = el('input', null, { type: 'checkbox', value: level });
    check.onchange = () => { draft.levels = [...levels.querySelectorAll('input:checked')].map(({ value }) => value); edited(); };
    return field(LEVEL_NAMES[level], check);
  }));
  levels.append(el('small', 'Leave blank to permit any reporting level. Individual metrics still need verification.', { class: 'sub' }));
  bindProperties();

  function metricName(metric) { return metric.label || metricLabels(metric.id, activeTab()?.level || 'campaigns')[0] || metric.id; }
  function columnKey(metric) { return metric.id || `label:${metric.label}`; }
  function changed(edit, focusKey) {
    undo.push(structuredClone(draft.columns));
    redo.length = 0;
    edit();
    edited();
    draw();
    if (focusKey) [...ordered.children].find((row) => row.dataset.columnKey === focusKey)?.querySelector('button:not(:disabled)')?.focus();
  }
  function move(from, to) {
    const start = draft.columns.findIndex((item) => columnKey(item) === from);
    if (start < 0 || start === to || to < 0 || to >= draft.columns.length) return;
    changed(() => { const [metric] = draft.columns.splice(start, 1); draft.columns.splice(to, 0, metric); }, from);
  }
  const undoButton = button('Undo', () => {
    redo.push(structuredClone(draft.columns)); draft.columns = undo.pop(); edited(); draw();
  });
  const redoButton = button('Redo', () => {
    undo.push(structuredClone(draft.columns)); draft.columns = redo.pop(); edited(); draw();
  });

  function drawCatalog() {
    const term = normalized(metricSearch.value);
    const chosen = new Set(draft.columns.map(columnKey));
    const filtered = metrics.filter((metric) => (!metricGroup.value || metric.category === metricGroup.value) &&
      normalized([metric.id, metric.label, metric.description, ...(metric.aliases || [])].join(' ')).includes(term));
    const scroll = metricList.scrollTop;
    resultCount.textContent = `${filtered.length} metrics`;
    metricList.replaceChildren(...filtered.map((metric) => {
      const line = el('li');
      const info = el('span');
      info.append(el('strong', metricName(metric)));
      if (isCustomMetric(metric)) info.append(customMetricBadge(metric.formula));
      info.append(el('small', `${metric.id || 'Identifier unavailable'} · ${metric.source}`, { class: 'sub' }));
      line.append(info, button('Add', () => changed(() => draft.columns.push({ id: metric.id, label: metric.label,
        ...(isCustomMetric(metric) ? { type: 'custom' } : {}), ...(metric.formula ? { formula: metric.formula } : {}) })), 'secondary', metric.id && !metric.disabled && !chosen.has(columnKey(metric)) ?
        { 'aria-label': `Add ${metric.label}` } : { disabled: '', 'aria-label': `Add ${metric.label}` }));
      return line;
    }));
    metricList.scrollTop = scroll;
  }
  function draw() {
    drawCatalog();
    const scroll = ordered.scrollTop;
    chosenCount.textContent = `${draft.columns.length} selected`;
    undoButton.disabled = !undo.length;
    redoButton.disabled = !redo.length;
    ordered.replaceChildren(...draft.columns.map((metric, index) => {
      const key = columnKey(metric);
      const line = el('li');
      line.dataset.columnKey = key;
      draggable(line, 'metric', key, (from) => move(from, index));
      const info = el('span');
      info.append(el('strong', `${index + 1}. ${metricName(metric)}`));
      if (isCustomMetric(metric)) info.append(customMetricBadge(metric.formula));
      info.append(el('small',
        !metric.id ? 'Needs an identifier before it can apply' : metric.configuration ? 'Verify breakdown settings after applying' : '', { class: 'sub' }));
      line.append(info, controls(button('↑', () => move(key, index - 1), 'secondary', { 'aria-label': 'Move up', ...(index ? {} : { disabled: '' }) }),
        button('↓', () => move(key, index + 1), 'secondary', { 'aria-label': 'Move down', ...(index < draft.columns.length - 1 ? {} : { disabled: '' }) }),
        button('Remove', () => changed(() => draft.columns.splice(index, 1)))));
      return line;
    }));
    ordered.scrollTop = scroll;
  }

  async function save(asNew) {
    const candidate = { ...draft, updatedAt: Date.now() };
    if (asNew) Object.assign(candidate, { id: crypto.randomUUID(), origin: 'custom', createdAt: Date.now() });
    await change((store) => {
      const ready = cleanPreset(candidate, store.categories);
      const index = store.presets.findIndex(({ id }) => id === ready.id);
      if (index < 0) store.presets.push(ready);
      else store.presets[index] = ready;
    }, revision);
    builder.close();
    announce('Preset saved.');
  }

  async function preview(mappings = new Map()) {
    const destination = activeTab();
    const base = cleanPreset(draft, library.categories);
    const presetToApply = { ...base, columns: base.columns.map((column, index) => mappings.get(index) || column) };
    compatibility.replaceChildren();
    feedback.textContent = 'Checking the destination columns…';
    const report = await send(destination, 'preview', { preset: presetToApply });
    if (!builder.open || editing?.draft !== draft || JSON.stringify(cleanPreset(draft, library.categories).columns) !== JSON.stringify(base.columns)) return;
    feedback.textContent = `${report.ready.length} compatible columns · ${report.skipped.length} to review`;
    if (report.skipped.length) {
      const reasons = el('ul'); reasons.append(...report.skipped.map(({ label, reason }) => el('li', `${label} — ${reason}`)));
      compatibility.append(reasons);
      const candidates = catalog().filter((entry) => entry.id && !entry.disabled && !entry.previous &&
        !presetToApply.columns.some(({ id }) => id === entry.id));
      if (candidates.length) {
        const choices = options(el('select'), report.skipped.map(({ label, index }) => [String(index), label]));
        const alternate = options(el('select'), [['', 'Choose a replacement'], ...candidates.map(({ id, label }) => [id, `${label} · ${id}`])]);
        compatibility.append(controls(field('Unresolved column', choices), field('Replacement for this view', alternate),
          button('Verify replacement', () => {
            const entry = candidates.find(({ id }) => id === alternate.value);
            if (!entry) throw new Error('Choose a replacement to verify.');
            return preview(new Map(mappings).set(Number(choices.value), { id: entry.id, label: entry.label }));
          })));
      }
    }
    if (mappings.size) compatibility.append(el('p', [...mappings].map(([index, item]) =>
      `${index + 1}. ${base.columns[index].label || base.columns[index].id} → ${item.label}`).join(' · '), { class: 'sub' }));
    if (report.ready.length) compatibility.append(button(report.skipped.length ? `Apply ${report.ready.length} compatible columns` : 'Apply to this tab', async () => {
      const response = await send(destination, 'apply', { token: report.token, allowPartial: report.skipped.length > 0 });
      compatibility.replaceChildren();
      feedback.textContent = response.message;
      if (response.canUndo) compatibility.append(button('Undo application', async () => {
        const restore = await send(destination, 'undo'); feedback.textContent = restore.message; compatibility.replaceChildren();
      }));
      compatibility.append(button('Go to Ads Manager', () => chrome.tabs.update(destination.tab.id, { active: true })));
    }, 'primary'));
  }

  metricSearch.oninput = drawCatalog;
  metricGroup.onchange = drawCatalog;
  const available = el('section', null, { class: 'cp-builder-pane' });
  available.append(el('h3', 'Available Metrics'), controls(metricSearch, metricGroup, resultCount), metricList);
  const selected = el('section', null, { class: 'cp-builder-pane' });
  selected.append(el('h3', 'Selected Columns'), controls(chosenCount, undoButton, redoButton,
    button('Clear all', () => { if (draft.columns.length) changed(() => { draft.columns = []; }); })), ordered);
  const panes = el('div', null, { class: 'cp-builder-grid' }); panes.append(available, selected);
  builder.replaceChildren(title, controls(field('Preset name', name), field('Category', group), field('Icon', icon), field('Enabled', enabled)),
    field('Description', description), levels, panes, feedback, compatibility,
    controls(button('Save Preset', () => save(false), 'primary'), button('Save as New Preset', () => save(true)),
      button('Apply to Ads Manager', preview), button('Reset Changes', () => {
        Object.assign(draft, structuredClone(original)); undo.length = 0; redo.length = 0; bindProperties(); edited(); draw();
      }), button('Cancel', closeBuilder)));
  builder.oncancel = (event) => { event.preventDefault(); closeBuilder(); };
  builder.onclose = () => { editing = null; window.removeEventListener('beforeunload', warnOnLeave); };
  window.addEventListener('beforeunload', warnOnLeave);
  draw();
  builder.showModal();
}

function presentImport(incoming) {
  const revision = library.revision;
  const existing = new Set(library.presets.map(({ id }) => id));
  const signatures = new Set();
  const duplicates = [];
  for (const preset of incoming.presets) {
    const signature = JSON.stringify(preset.columns.map(({ id, configuration, label }) => [id || label, configuration]));
    if (signatures.has(signature)) duplicates.push(preset.name);
    signatures.add(signature);
  }
  const detail = el('ul');
  detail.append(...incoming.presets.map((preset) => el('li', `${preset.name} · ${preset.columns.length} columns${existing.has(preset.id) ? ' · existing ID' : ''}`)));
  async function commit(replace) {
    if (replace && !confirm('Replace your current preset library? Export it first if you want to keep a backup.')) return;
    await change((store) => {
      if (replace) {
        store.categories = incoming.categories.length ? incoming.categories : store.categories;
        store.presets = incoming.presets;
      } else {
        for (const item of incoming.categories) if (!store.categories.some(({ id }) => id === item.id)) store.categories.push(item);
        for (const item of incoming.presets) {
          const old = store.presets.find(({ id }) => id === item.id);
          if (old && JSON.stringify(old) === JSON.stringify(item)) continue;
          store.presets.push(old ? { ...item, id: crypto.randomUUID(), origin: 'custom' } : item);
        }
      }
    }, revision);
    selectedIds.clear();
    importDialog.close();
    announce('Preset import complete.');
  }
  importDialog.replaceChildren(el('h2', 'Review import'), el('p', `${incoming.presets.length} presets · ${incoming.categories.length} categories`),
    detail, ...[...incoming.warnings, ...duplicates.map((name) => `${name} repeats a column configuration in this file.`)].map((message) => el('p', message, { class: 'sub' })),
    controls(button('Merge presets', () => commit(false), 'primary'), button('Replace library', () => commit(true)), button('Cancel', () => importDialog.close())));
  importDialog.showModal();
}

const file = el('input', null, { type: 'file', accept: '.json,application/json', hidden: '' });
file.onchange = async () => {
  try {
    if (file.files[0]) presentImport(importLibrary(JSON.parse(await file.files[0].text())));
  } catch (error) { announce(error.message, true); }
  finally { file.value = ''; }
};
search.oninput = render;
category.onchange = render;
account.onchange = render;
launcher.onchange = async () => {
  launcher.disabled = true;
  try {
    const preferences = await chrome.storage.local.get({ [DESK_PREFS]: DESK_DEFAULTS });
    await chrome.storage.local.set({ [DESK_PREFS]: { ...DESK_DEFAULTS, ...preferences[DESK_PREFS], launcher: launcher.checked } });
  } catch (error) {
    launcher.checked = !launcher.checked;
    announce(error.message, true);
  } finally { launcher.disabled = false; }
};
const launcherSetting = el('label', null, { class: 'cp-launcher-setting' });
launcherSetting.append(launcher, 'Show floating Reporting Desk button');
const header = el('header', null, { class: 'cp-header' });
const title = el('div');
title.append(el('h2', 'Column Preset Manager'),
  el('p', 'Create, organize and manage the reporting views available directly inside Meta Ads Manager.', { class: 'sub' }));
header.append(title, button('Create Preset', () => openBuilder(), 'primary'));
const source = controls(field('Ads Manager tab', account), button('Refresh tabs', refreshTabs),
  button('Discover Account Metrics', discover), update, launcherSetting);
source.classList.add('cp-source');
const filters = controls(search, category, button('Manage categories', openCategories));
filters.classList.add('cp-filters');
const libraryActions = controls(button('Import', () => file.click()),
    button('Export', () => output(selectedIds.size ? selectedIds : undefined)), button('Restore Default Presets', async () => {
      await change(restoreDefaults); announce('Missing default presets restored.');
    }));
const tableToolbar = el('div', null, { class: 'cp-table-toolbar' });
tableToolbar.append(filters, libraryActions);
root.append(header, source, state, tally, tableToolbar, list, migration, file, builder, importDialog, categoriesDialog);

try {
  const [store, cache] = await Promise.all([readLibrary({ persist: true }), chrome.storage.local.get([DISCOVERY_KEY, DESK_PREFS])]);
  library = store;
  catalogs = cache[DISCOVERY_KEY] || {};
  launcher.checked = cache[DESK_PREFS]?.launcher ?? DESK_DEFAULTS.launcher;
  render();
  await refreshTabs();
} catch (error) { announce(error.message, true); }

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes[LIBRARY_KEY]?.newValue) library = changes[LIBRARY_KEY].newValue;
  if (changes[DISCOVERY_KEY]) catalogs = changes[DISCOVERY_KEY].newValue || {};
  if (changes[DESK_PREFS]) launcher.checked = changes[DESK_PREFS].newValue?.launcher ?? DESK_DEFAULTS.launcher;
  if (changes[LIBRARY_KEY] || changes[DISCOVERY_KEY]) render();
});
