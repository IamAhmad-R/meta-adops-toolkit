import { isCustomMetric, metricLabels, nativeCatalog, normalized, sameReportingContext } from '../features/column-engine.js';
import { DESK_DEFAULTS, DESK_PREFS, DISCOVERY_KEY } from '../features/preset-library.js';
import { enableMousePan } from './reporting-scroll.js';
import { customMetricBadge } from '../../ui/custom-metric-badge.js';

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
  body.tabIndex = 0;
  body.setAttribute('role', 'region');
  const header = make('header', '', 'desk-head');
  header.append(make('strong', 'Reporting Desk'));
  const nav = make('nav', '', 'desk-nav');
  let view = 'Presets';
  let columns = [];
  let name = '';
  let available = [];
  let lastDiscovery;
  let scope;
  let preferences = DESK_DEFAULTS;
  const sections = ['Presets', 'Saved', 'Builder', 'Account metrics', 'Preferences'];
  const launcher = action('Reporting desk', () => panel.matches(':popover-open') ? close() : open(), 'desk-launch');
  launcher.setAttribute('aria-expanded', 'false');
  const closeButton = action('Close', close);
  header.append(closeButton);
  for (const title of sections) nav.append(action(title, () => { view = title; status.textContent = ''; render(); }, 'desk-tab'));
  panel.append(header, nav, status, body);
  shadow.append(launcher, panel);
  enableMousePan(body, ({ target }) => {
    if (!(target instanceof Element) || target.closest('button,input,label,summary,a')) return null;
    return target.closest('.desk-picker .desk-groups') || body;
  }, 'y');

  async function runtime(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) throw new Error(response?.error || 'The extension could not complete the request.');
    return response.result;
  }

  function close(restoreFocus = true) {
    if (!panel.matches(':popover-open')) return;
    panel.hidePopover();
    launcher.setAttribute('aria-expanded', 'false');
    if (restoreFocus && !launcher.hidden) launcher.focus();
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
    body.querySelector('input[type=text]')?.focus({ preventScroll: true });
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
      if (isCustomMetric(column)) metric.append(customMetricBadge(column.formula));
      for (const [symbol, title, work, disabled] of [
        ['↑', 'Move up', () => move(index, index - 1), index === 0],
        ['↓', 'Move down', () => move(index, index + 1), index === columns.length - 1],
        ['×', 'Remove', () => { columns.splice(index, 1); render(); }, false],
      ]) {
        const control = action(symbol, work, 'desk-icon-action');
        control.title = title;
        control.setAttribute('aria-label', title);
        control.disabled = disabled;
        operations.append(control);
      }
      item.append(metric, operations);
      list.append(item);
    });
    const controls = make('div', '', 'desk-actions');
    controls.append(action('Save preset', async () => {
      const preset = await runtime({ action: 'saveColumnDraft', preset: presetFromDraft() });
      status.textContent = `${preset.name} saved.`;
    }, 'small desk-primary'), action('Review and apply', async () => {
      const result = await controller.prepare(presetFromDraft(), context());
      render();
      confirmPreview(result, async () => report(await controller.apply(result.token, result.skipped.length > 0)));
    }), action('Full preset manager', () => runtime({ action: 'openColumnSettings' })));
    list.className = 'desk-selection';
    const catalog = make('details', '', 'desk-picker');
    catalog.append(make('summary', 'Add metrics'));
    searchable([...nativeCatalog.values(), ...available.filter(({ id }) => id && !nativeCatalog.has(id))], catalog);
    body.append(field, controls, catalog, heading, list);
  }

  function searchable(metrics, target = body) {
    const input = make('input'); input.type = 'search'; input.placeholder = 'Find a metric'; input.setAttribute('aria-label', 'Find a metric');
    const results = make('div', '', 'desk-groups');
    function filter() {
      const query = normalized(input.value);
      results.replaceChildren();
      const used = new Set(columns.map(({ id }) => id));
      const groups = new Map();
      for (const metric of metrics.filter((entry) => normalized(`${entry.label} ${entry.id}`).includes(query))) {
        const category = metric.category || 'Metrics';
        if (!groups.has(category)) {
          const group = make('section', '', 'desk-group');
          group.append(make('h2', category));
          groups.set(category, group);
          results.append(group);
        }
        const row = make('div', '', 'desk-row');
        const caption = make('span', metric.label);
        if (isCustomMetric(metric)) caption.append(customMetricBadge(metric.formula));
        row.append(caption);
        if (metric.id && !metric.disabled && !metric.previous && !used.has(metric.id)) row.append(action('Add', () => {
          columns.push({ id: metric.id, label: metric.label, ...(isCustomMetric(metric) ? { type: 'custom' } : {}),
            ...(metric.formula ? { formula: metric.formula } : {}) }); view = 'Builder'; render();
        }));
        groups.get(category).append(row);
      }
      if (!groups.size) results.append(make('p', metrics.length ? 'No matching metrics.' : 'Discover metrics to populate this list.', 'desk-muted'));
    }
    input.oninput = filter;
    filter();
    target.append(input, results);
  }

  function render() {
    if (!panel.matches(':popover-open')) return;
    for (const button of nav.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.textContent === view));
    if (body.getAttribute('aria-label') !== view) {
      body.setAttribute('aria-label', view);
      body.scrollTop = 0;
    }
    body.replaceChildren();
    if (view === 'Builder') return builder();
    if (view === 'Account metrics') {
      body.append(action('Discover account metrics', discover, 'small desk-primary'), make('p', lastDiscovery ? `${available.length} entries · Updated ${new Date(lastDiscovery).toLocaleString()}` : 'Browse metrics available at this reporting level.', 'desk-muted'));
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
    const saved = view === 'Saved';
    if (!saved) body.append(action('Capture current column view', capture, 'small desk-primary'));
    const library = getLibrary();
    const presets = library.presets.filter(({ enabled, origin }) => enabled && (saved ? origin === 'custom' : origin === 'default'));
    const groups = make('div', '', 'desk-groups');
    for (const category of library.categories) {
      const entries = presets.filter((preset) => preset.category === category.id);
      if (!entries.length) continue;
      const group = make('section', '', 'desk-group');
      group.append(make('h2', category.name));
      for (const preset of entries) {
        const row = make('div', '', 'desk-row desk-preset-row');
        const apply = action(preset.name, () => selectPreset(preset), 'desk-preset-name');
        apply.append(make('small', `${preset.columns.length} ${preset.columns.length === 1 ? 'column' : 'columns'}`));
        row.append(apply, action('Edit copy', () => {
          if (columns.length && !confirm('Replace the unsaved builder columns?')) return;
          columns = structuredClone(preset.columns); name = `${preset.name} copy`; view = 'Builder'; render();
        }));
        group.append(row);
      }
      groups.append(group);
    }
    body.append(presets.length ? groups : make('p', 'No saved views yet. Capture the current view or build a preset to get started.', 'desk-muted'));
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

  return { open, close, capture, render, panel, launcher, confirmPreview, progress(message) { status.textContent = message; }, preferences(value) {
    preferences = value; launcher.hidden = !preferences.launcher;
  } };
}
