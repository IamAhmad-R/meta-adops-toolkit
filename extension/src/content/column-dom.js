import { columnBase, metricType, normalized } from '../features/column-engine.js';

const BUTTON = 'button,[role="button"],[role="menuitem"]';
const CHECKBOX = 'input[type="checkbox"],[role="checkbox"]';
const HEADING = 'h1,h2,h3,h4,[role="heading"]';
export const visible = (node) => Boolean(node?.getClientRects().length && !node.closest('[hidden],[aria-hidden="true"],[inert]') &&
  getComputedStyle(node).visibility === 'visible');
const disabled = (node) => node.disabled || node.getAttribute('aria-disabled') === 'true';
const text = (value) => String(value ?? '').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim();

function label(node) {
  const refs = node.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent).join(' ');
  return text(refs || node.getAttribute('aria-label') || node.textContent);
}

function find(root, selector, pattern) {
  const matches = [...root.querySelectorAll(selector)].filter((node) => visible(node) && pattern.test(label(node)));
  return matches.length === 1 ? matches[0] : null;
}

export function toolbarAnchors() {
  const columns = find(document, '#insights_table_column_preset_dropdown,' + BUTTON, /^columns(?:\s*:.*)?$/i);
  const breakdown = find(document, BUTTON, /^breakdown(?:\s*:.*)?$/i);
  if (!columns || !breakdown) return null;
  const ancestry = (node) => {
    const result = [];
    for (let entry = node; entry && result.length < 7; entry = entry.parentElement) result.push(entry);
    return result;
  };
  const parents = ancestry(breakdown);
  const left = ancestry(columns).find((entry) => parents.includes(entry.parentElement));
  const right = parents.find((entry) => entry.parentElement === left?.parentElement);
  if (!left || !right || left === right || !left.parentElement.matches('[role="toolbar"]') &&
      Math.abs(columns.getBoundingClientRect().top - breakdown.getBoundingClientRect().top) > 5) return null;
  let next = left.nextElementSibling;
  while (next && next !== right && (next.id === 'adops-column-presets' || !visible(next) ||
      next.matches('button') && !next.querySelector(BUTTON) && Math.abs(columns.getBoundingClientRect().top - next.getBoundingClientRect().top) < 5)) {
    next = next.nextElementSibling;
  }
  return next === right ? { columns, breakdown, left, right, row: left.parentElement } : null;
}

export function nativePresetLabel() {
  const control = find(document, BUTTON, /^columns\s*:/i);
  return control ? label(control).replace(/^columns\s*:\s*/i, '') : '';
}

export function accountLabel(accountId) {
  const suffix = ` (${accountId})`;
  const names = new Set([...document.querySelectorAll('[role="combobox"]')].filter(visible).map(label)
    .filter((name) => name.endsWith(suffix)).map((name) => name.slice(0, -suffix.length)));
  return names.size === 1 ? [...names][0].slice(0, 240) : '';
}

export function untilDom(read, guard, ms, root = document.body) {
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver(check);
    const timeout = setTimeout(() => check(true), ms);
    function finish(callback, value) {
      clearTimeout(timeout);
      observer.disconnect();
      callback(value);
    }
    function check(expired = false) {
      try {
        guard();
        const value = read();
        if (value || expired === true) finish(resolve, value);
      } catch (error) { finish(reject, error); }
    }
    observer.observe(root, { attributes: true, childList: true, characterData: true, subtree: true });
    check();
  });
}

function columnsDialog() {
  const candidates = [...document.querySelectorAll('[role="dialog"],dialog[open]')].filter((entry) => visible(entry) &&
    (normalized(label(entry)) === 'customize columns' || find(entry, HEADING, /^customize columns$/i)));
  const outer = candidates.filter((entry) => !candidates.some((other) => other !== entry && other.contains(entry)));
  return outer.length === 1 ? outer[0] : null;
}

export const customizeIsOpen = () => Boolean(columnsDialog());

async function openDialog(guard) {
  const current = columnsDialog();
  if (current) return { dialog: current, opened: false };
  const columns = find(document, BUTTON, /^columns\s*:/i);
  if (!columns || disabled(columns)) throw new Error('Meta’s Columns control is unavailable.');
  guard();
  columns.click();
  const customize = await untilDom(() => find(document, BUTTON, /^customize columns(?:…|\.\.\.)?$/i), guard, 2200);
  if (!customize) throw new Error('Meta’s Customize Columns command could not be verified.');
  guard();
  customize.click();
  const dialog = await untilDom(columnsDialog, guard, 3000);
  if (!dialog) throw new Error('Meta’s Customize Columns dialog did not open.');
  return { dialog, opened: true };
}

function closeDialog(dialog) {
  const close = find(dialog, BUTTON, /^cancel$/i) || find(dialog, BUTTON, /^close$/i);
  if (close && !disabled(close) && columnsDialog() === dialog) close.click();
}

function exposedId(node) {
  const value = node.getAttribute('data-column-id') || node.getAttribute('data-metric-id') || node.getAttribute('data-column-key') || '';
  return value && columnBase(value) ? value : '';
}

export function renderedHeaders() {
  const table = [...document.querySelectorAll('table,[role="table"],[role="grid"]')].find((node) => visible(node) &&
    node.querySelector('[role="columnheader"],thead th'));
  if (!table) return [];
  return [...table.querySelectorAll('[role="columnheader"],thead th')].filter(visible).map((node) => ({
    id: exposedId(node), label: text(node.querySelector(HEADING)?.textContent || node.getAttribute('data-column-name') || node.textContent),
  })).filter((row) => row.id || row.label);
}

function selectedList(dialog) {
  const explicit = dialog.querySelector('[data-selected-columns]');
  if (visible(explicit)) return { list: explicit, count: Number(explicit.getAttribute('aria-rowcount')) || explicit.children.length };
  const heading = find(dialog, HEADING, /^\d+ (?:columns|metrics) selected$/i);
  if (!heading) return null;
  const count = Number.parseInt(label(heading), 10);
  const matches = [...dialog.querySelectorAll('ul,ol')].filter((list) => visible(list) && list.children.length === count &&
    Boolean(heading.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) &&
    [...list.children].every((entry) => entry.querySelector('li ul li')));
  return matches.length === 1 ? { list: matches[0], count } : null;
}

function selectedVerification(dialog) {
  const selected = selectedList(dialog);
  if (!selected || selected.list.closest('[aria-busy="true"]')) return null;
  const rows = [...selected.list.children].map((row) => {
    const primary = row.querySelector('li ul li') || row;
    const names = [...primary.querySelectorAll(BUTTON)].map(label).filter((value) => /^remove\b/i.test(value));
    let name = text(primary.getAttribute('data-column-name') || primary.getAttribute('data-metric-name') || primary.textContent);
    if (names.length === 1 && name.endsWith(names[0])) name = name.slice(0, -names[0].length).trim();
    const options = [...row.querySelectorAll('input[type="checkbox"][aria-label="Sub category checkbox" i]')].map((node) =>
      [text(node.closest('li')?.textContent), Boolean(node.checked || node.getAttribute('aria-checked') === 'true')]);
    return { id: exposedId(primary) || exposedId(row), label: name, configuration: options.length ? JSON.stringify(options) : '' };
  });
  return rows.length === selected.count && rows.every((row) => row.label) ? rows : null;
}

export async function inspectSelectedForVerification(guard) {
  const { dialog, opened } = await openDialog(guard);
  try { return await untilDom(() => selectedVerification(dialog), guard, 3200, dialog); }
  finally { if (opened) closeDialog(dialog); }
}

function catalogRows(dialog, context) {
  const panel = selectedList(dialog)?.list;
  const metrics = [];
  for (const check of dialog.querySelectorAll(CHECKBOX)) {
    if (!visible(check) || panel?.contains(check) || /^sub category checkbox$/i.test(label(check))) continue;
    let row = check;
    while (row.parentElement && row.parentElement !== dialog && row.parentElement.querySelectorAll(CHECKBOX).length === 1) {
      if (text(row.getAttribute('data-metric-name') || row.textContent) || row.matches('label,[role="listitem"]')) break;
      row = row.parentElement;
    }
    const checkboxName = label(check);
    const matrix = /^columns$/i.test(checkboxName) && check.closest('li,[role="row"]');
    const name = text(row.getAttribute('data-metric-name') || row.getAttribute('data-column-name') ||
      (matrix ? matrix.querySelector('[data-metric-name],[role="rowheader"]')?.textContent || matrix.textContent : checkboxName || row.textContent));
    if (!name || /^(?:columns|save as|set as|make default|select all)(?:\b|$)/i.test(name)) continue;
    const id = exposedId(check) || exposedId(row) || exposedId(row.closest('[data-metric-id],[data-column-id],[data-column-key]') || row);
    const group = row.closest('[data-metric-category],[role="tabpanel"]');
    const tab = dialog.querySelector('[role="tab"][aria-selected="true"]');
    const category = text(group?.getAttribute('data-metric-category') || group?.getAttribute('aria-label') || (tab && label(tab)) || 'Account metrics').slice(0, 100);
    const type = metricType(id);
    const source = type === 'conversion' || /custom conversions/i.test(category) ? 'conversion' :
      type === 'custom' || /^(?:custom|custom metrics)$/i.test(category) ? 'custom' : 'account';
    metrics.push({ id, label: name.slice(0, 240), category, source,
      accountId: context.accountId, level: context.level, disabled: disabled(check) });
  }
  return metrics;
}

export async function discoverMetrics(context, guard) {
  const { dialog, opened } = await openDialog(guard);
  const results = new Map();
  const collect = () => {
    const rows = catalogRows(dialog, context);
    for (const row of rows) results.set(row.id || `${row.category}/${normalized(row.label)}`, row);
    return rows.length;
  };
  const signature = () => catalogRows(dialog, context).map(({ id, label }) => `${id}:${label}`).join('\n');
  async function collectScrollableMetrics() {
    const selected = selectedList(dialog)?.list;
    const scrollers = new Set();
    for (const check of dialog.querySelectorAll(CHECKBOX)) {
      if (!visible(check) || selected?.contains(check) || /^sub category checkbox$/i.test(label(check))) continue;
      for (let pane = check.parentElement; pane && pane !== dialog; pane = pane.parentElement) {
        if (pane.scrollHeight <= pane.clientHeight + 1 || !/^(auto|scroll)$/.test(getComputedStyle(pane).overflowY)) continue;
        if (!selected || !pane.contains(selected)) scrollers.add(pane);
        break;
      }
    }
    // Sample one unambiguous catalog viewport. Keep partial coverage when the picker exposes more panes.
    if (scrollers.size !== 1) return;
    const [pane] = scrollers;
    const originalScroll = pane.scrollTop;
    const originalSignature = signature();
    try {
      for (let step = 0; step < 12; step++) {
        guard();
        if (!pane.isConnected || columnsDialog() !== dialog) break;
        const target = step === 0 ? 0 : pane.scrollTop + Math.max(1, Math.floor(pane.clientHeight * 0.8));
        const before = step === 0 ? originalSignature : signature();
        const previous = pane.scrollTop;
        pane.scrollTop = target;
        if (pane.scrollTop === previous && step > 0) break;
        if (pane.scrollTop !== previous) await untilDom(() => signature() !== before, guard, 120, dialog);
        collect();
      }
    } finally {
      if (pane.isConnected) pane.scrollTop = originalScroll;
    }
  }
  try {
    await untilDom(collect, guard, 2300, dialog);
    if (opened) {
      await collectScrollableMetrics();
      const all = find(dialog, BUTTON + ',a,[role="tab"]', /^(?:show all metrics|all metrics)$/i);
      const tabs = [...dialog.querySelectorAll('[role="tablist"] [role="tab"]')].filter(visible);
      const controls = tabs.length ? tabs : all ? [all] : [];
      for (const control of controls) {
        if (!visible(control) || disabled(control) || control.getAttribute('aria-selected') === 'true') continue;
        const before = signature();
        guard();
        control.click();
        await untilDom(() => signature() !== before && collect(), guard, 950, dialog);
        collect();
        await collectScrollableMetrics();
      }
    }
    guard();
    return { partial: true, metrics: [...results.values()] };
  } finally { if (opened) closeDialog(dialog); }
}
