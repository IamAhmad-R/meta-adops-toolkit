import { metricLabels, nativeCatalog, normalized, sameReportingContext } from '../features/column-engine.js';
import { DISCOVERY_KEY } from '../features/preset-library.js';

export const DESK_PREFS = 'adopsReportingDesk';
export const DESK_DEFAULTS = { launcher: true, dragTable: true };

export function createReportingDesk({ shadow, controller, context, getLibrary, selectPreset, report }) {
  const make = (tag, value, className) => {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    if (className) element.className = className;
    return element;
  };
  const action = (title, work, className = 'small') => {
    const button = make('button', title, className);
    button.type = 'button';
    button.onclick = async () => {
      button.disabled = true;
      try { await work(); } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    };
    return button;
  };
  const panel = make('section', '', 'reporting-desk');
  panel.setAttribute('popover', 'manual');
  panel.setAttribute('aria-label', 'Reporting desk');
  const status = make('p', '', 'desk-status');
  status.setAttribute('role', 'status');
  const body = make('div', '', 'desk-main');
  const header = make('header', 'Reporting desk', 'desk-head');
  const nav = make('nav', '', 'desk-nav');
  let view = 'Presets';
  let columns = [];
  let name = '';
  let available = [];
  let lastDiscovery;
  let scope;
  let preferences = DESK_DEFAULTS;
  const sections = ['Presets', 'Builder', 'Account metrics', 'Preferences'];
  const launcher = action('Reporting desk', () => panel.matches(':popover-open') ? close() : open(), 'desk-launch');
  launcher.setAttribute('aria-expanded', 'false');
  const closeButton = action('Close', close);
  header.append(closeButton);
  for (const title of sections) nav.append(action(title, () => { view = title; status.textContent = ''; render(); }));
  panel.append(header, nav, status, body);
  shadow.append(launcher, panel);

  async function runtime(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) throw new Error(response?.error || 'The extension could not complete the request.');
    return response.result;
  }

  function close() {
    if (!panel.matches(':popover-open')) return;
    panel.hidePopover();
    launcher.setAttribute('aria-expanded', 'false');
    if (!launcher.hidden) launcher.focus();
  }

  function confirmPreview(result, onApply) {
    status.textContent = `${result.ready.length} columns ready · ${result.skipped.length} to review`;
    const omissions = make('ul');
    omissions.append(...result.skipped.map(({ label, reason }) => make('li', `${label} — ${reason}`)));
    body.prepend(omissions);
    if (result.ready.length) body.prepend(action(result.skipped.length ? 'Apply compatible columns' : 'Apply reviewed columns', onApply));
  }

  function presetFromDraft() {
    const library = getLibrary();
    if (!columns.length) throw new Error('Add at least one column.');
    return { id: crypto.randomUUID(), name: name.trim() || 'Untitled view', columns, category: library.categories[0].id,
      levels: [context().level], enabled: true, origin: 'custom' };
  }

  async function capture() {
    const destination = context();
    status.textContent = 'Reading the current report…';
    const captured = await controller.capture(destination);
    if (!sameReportingContext(destination, context())) return;
    if (columns.length && !confirm('Replace the unsaved builder columns with this view?')) { status.textContent = ''; return; }
    columns = captured;
    name = 'Captured view';
    view = 'Builder';
    status.textContent = `${columns.length} columns captured for review. Save to keep the draft.`;
    render();
  }

  async function discover() {
    const destination = context();
    status.textContent = 'Reading Meta’s account metric picker…';
    const result = await controller.discover(destination);
    if (!sameReportingContext(destination, context())) return;
    const cached = await runtime({ action: 'saveColumnDiscovery', metrics: result.metrics });
    available = cached.metrics;
    lastDiscovery = cached.at;
    status.textContent = `${result.metrics.length} picker entries found. Meta may omit identifiers and some categories.`;
    render();
  }

  function label(column) { return column.label || metricLabels(column.id, context()?.level)[0] || column.id; }

  function builder() {
    const field = make('input'); field.type = 'text'; field.value = name; field.maxLength = 120; field.placeholder = 'Preset name';
    field.setAttribute('aria-label', 'Preset name'); field.oninput = () => { name = field.value; };
    const heading = make('h2', `Selected columns (${columns.length})`);
    const list = make('ol');
    function move(index, other) {
      [columns[index], columns[other]] = [columns[other], columns[index]];
      render();
    }
    columns.forEach((column, index) => {
      const item = make('li');
      const metric = make('span', label(column));
      const operations = make('span', '', 'desk-row-actions');
      if (!column.id) metric.append(make('small', 'Identifier unavailable'));
      if (index) operations.append(action('Move up', () => move(index, index - 1)));
      if (index < columns.length - 1) operations.append(action('Move down', () => move(index, index + 1)));
      operations.append(action('Remove', () => { columns.splice(index, 1); render(); }));
      item.append(metric, operations);
      list.append(item);
    });
    const controls = make('div', '', 'desk-actions');
    controls.append(action('Save preset', async () => {
      const preset = await runtime({ action: 'saveColumnDraft', preset: presetFromDraft() });
      status.textContent = `${preset.name} saved.`;
    }), action('Review and apply', async () => {
      const result = await controller.prepare(presetFromDraft(), context());
      render();
      confirmPreview(result, async () => report(await controller.apply(result.token, result.skipped.length > 0)));
    }), action('Full preset manager', () => runtime({ action: 'openColumnSettings' })));
    list.className = 'desk-selection';
    body.append(field, heading, list, controls);
    searchable([...nativeCatalog.values(), ...available.filter(({ id }) => id && !nativeCatalog.has(id))]);
  }

  function searchable(metrics) {
    const input = make('input'); input.type = 'search'; input.placeholder = 'Find a metric'; input.setAttribute('aria-label', 'Find a metric');
    const results = make('div');
    function filter() {
      const query = normalized(input.value);
      results.replaceChildren();
      const used = new Set(columns.map(({ id }) => id));
      for (const metric of metrics.filter((entry) => normalized(`${entry.label} ${entry.id}`).includes(query))) {
        const row = make('div', '', 'desk-row');
        const caption = make('span', metric.label);
        if (!metric.id) caption.append(make('small', 'Identifier unavailable'));
        row.append(caption);
        if (metric.id && !metric.disabled && !metric.previous && !used.has(metric.id)) row.append(action('Add', () => {
          columns.push({ id: metric.id, label: metric.label }); view = 'Builder'; render();
        }));
        results.append(row);
      }
    }
    input.oninput = filter;
    filter();
    body.append(input, results);
  }

  function render() {
    if (!panel.matches(':popover-open')) return;
    for (const button of nav.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.textContent === view));
    body.replaceChildren();
    if (view === 'Builder') return builder();
    if (view === 'Account metrics') {
      body.append(action('Discover account metrics', discover), make('p', lastDiscovery ? `Last discovery ${new Date(lastDiscovery).toLocaleString()}` : 'Read the metric choices available in Meta’s picker.'));
      return searchable(available);
    }
    if (view === 'Preferences') {
      for (const [key, title] of [['launcher', 'Show the desk launcher'], ['dragTable', 'Drag the reporting table horizontally']]) {
        const label = make('label', '', 'desk-actions'); const input = make('input'); input.type = 'checkbox'; input.checked = preferences[key];
        input.onchange = () => chrome.storage.local.set({ [DESK_PREFS]: { ...preferences, [key]: input.checked } })
          .catch((error) => { status.textContent = error.message; });
        label.append(input, title); body.append(label);
      }
      body.append(action('Open extension settings', () => runtime({ action: 'openColumnSettings' })));
      return;
    }
    body.append(action('Capture current column view', capture));
    for (const preset of getLibrary().presets.filter(({ enabled }) => enabled)) {
      const row = make('div', '', 'desk-row desk-preset-row');
      row.append(action(`${preset.name} · ${preset.columns.length}`, () => selectPreset(preset)),
        action('Edit copy', () => {
          if (columns.length && !confirm('Replace the unsaved builder columns?')) return;
          columns = structuredClone(preset.columns); name = `${preset.name} copy`; view = 'Builder'; render();
        }));
      body.append(row);
    }
  }

  async function open() {
    const destination = context();
    if (!destination) return;
    if (!sameReportingContext(scope, destination)) { scope = destination; columns = []; name = ''; available = []; lastDiscovery = undefined; status.textContent = ''; }
    const { [DISCOVERY_KEY]: cache = {} } = await chrome.storage.local.get(DISCOVERY_KEY);
    if (!sameReportingContext(destination, context())) return;
    const record = cache[`${destination.accountId}:${destination.level}`];
    available = record?.metrics || [];
    lastDiscovery = record?.at;
    if (!panel.matches(':popover-open')) panel.showPopover();
    launcher.setAttribute('aria-expanded', 'true');
    render();
    closeButton.focus();
  }

  return { open, close, render, panel, confirmPreview, progress(message) { status.textContent = message; }, preferences(value) {
    preferences = value; launcher.hidden = !preferences.launcher;
  } };
}
