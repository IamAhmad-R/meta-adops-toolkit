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

// Some accounts label this control "Columns" without the active preset name.
const columnsControl = () => find(document, '#insights_table_column_preset_dropdown,' + BUTTON, /^columns(?:\s*:.*)?$/i);

export function toolbarAnchors() {
  const columns = columnsControl();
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

export function untilDom(read, guard, ms, root = document.body, scrollPane = null) {
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver(check);
    const timeout = setTimeout(() => check(true), ms);
    function finish(callback, value) {
      clearTimeout(timeout);
      observer.disconnect();
      scrollPane?.removeEventListener('scroll', check);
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
    scrollPane?.addEventListener('scroll', check);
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
  const columns = columnsControl();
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

function exposedFormula(row) {
  const explicit = row.getAttribute('data-formula') || row.querySelector('[data-formula]')?.getAttribute('data-formula');
  const description = [row, ...row.querySelectorAll('[aria-describedby],[title]')].map((node) => {
    const descriptions = [node.getAttribute('title'),
      ...(node.getAttribute('aria-describedby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent)];
    return descriptions.find((value) => value && (/^\s*formula\s*:/i.test(value) || /^(?:show |view )?formula$/i.test(label(node))));
  }).find(Boolean);
  return text(explicit || description).replace(/^formula\s*:\s*/i, '').slice(0, 2048);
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
  const heading = find(dialog, HEADING, /^\d+ (?:columns|metrics) selected$/i) ||
    find(dialog, ':is(div,span,p):not(:has(*))', /^\d+ (?:columns|metrics) selected$/i);
  const explicit = [...dialog.querySelectorAll('[data-selected-columns],[role="list"],[role="listbox"],[role="grid"],ol,ul')]
    .filter((node) => visible(node) && (node.hasAttribute('data-selected-columns') || /^(?:selected (?:columns|metrics)|(?:columns|metrics) selected)$/i.test(label(node))));
  if (explicit.length > 1) return null;
  if (explicit.length === 1) {
    const [list] = explicit;
    const row = list.firstElementChild;
    const declared = Number(list.getAttribute('aria-rowcount') || row?.getAttribute('aria-setsize'));
    const counted = heading ? Number.parseInt(label(heading), 10) : 0;
    if (declared > 0 && counted && declared !== counted) return null;
    if (declared > 0 || counted) return { list, count: declared > 0 ? declared : counted };
    if ([...list.children].some((entry) => entry.matches('[aria-posinset],[aria-rowindex]'))) return null;
    return { list, count: list.children.length };
  }
  if (!heading) return null;
  const count = Number.parseInt(label(heading), 10);
  const matches = [...dialog.querySelectorAll('ul,ol')].filter((list) => visible(list) && (list.children.length === count ||
    [...list.children].some((row) => row.hasAttribute('aria-posinset') || row.hasAttribute('aria-rowindex'))) &&
    Boolean(heading.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) &&
    [...list.children].every((entry) => entry.querySelector('li ul li')));
  return matches.length === 1 ? { list: matches[0], count } : null;
}

function selectedRows(list) {
  return [...list.children].filter(visible).map((row) => {
    const primary = row.querySelector('li ul li') || row;
    const names = [...primary.querySelectorAll(BUTTON)].map(label).filter((value) => /^remove\b/i.test(value));
    let name = text(primary.getAttribute('data-column-name') || primary.getAttribute('data-metric-name') || primary.textContent);
    if (names.length === 1 && name.endsWith(names[0])) name = name.slice(0, -names[0].length).trim();
    const options = [...row.querySelectorAll('input[type="checkbox"][aria-label="Sub category checkbox" i]')].map((node) =>
      [text(node.closest('li')?.textContent), Boolean(node.checked || node.getAttribute('aria-checked') === 'true')]);
    const formula = exposedFormula(row);
    return { id: exposedId(primary) || exposedId(row), label: name, configuration: options.length ? JSON.stringify(options) : '',
      formula, position: Number(row.getAttribute('aria-posinset') || row.getAttribute('aria-rowindex')) };
  });
}

async function readVirtualSelection(dialog, selected, guard) {
  const { list, count } = selected;
  let pane = list;
  while (pane && pane !== dialog && !(pane.scrollHeight > pane.clientHeight && /^(auto|scroll)$/.test(getComputedStyle(pane).overflowY))) pane = pane.parentElement;
  if (!pane || pane === dialog || count > 1000) return null;
  const originalScroll = pane.scrollTop;
  const entries = new Map();
  let busyBudget = 3200;
  const geometry = () => {
    const current = selectedList(dialog);
    if (current?.list !== list || current.count !== count || list.closest('[aria-busy="true"]')) return [];
    return selectedRows(list);
  };
  const signature = () => geometry().map(({ position }) => position).join(',');
  try {
    for (let step = 0; step < 96; step++) {
      guard();
      if (!list.isConnected || columnsDialog() !== dialog) return null;
      const before = signature();
      const original = pane.scrollTop;
      pane.scrollTop = step ? original + Math.max(1, Math.floor(pane.clientHeight * 0.75)) : 0;
      if (pane.scrollTop !== original) {
        const renderedNextWindow = () => {
          const current = signature();
          return current && current !== before;
        };
        const changed = await untilDom(renderedNextWindow, guard, 360, dialog);
        if (!changed && list.closest('[aria-busy="true"]')) {
          if (!busyBudget) return null;
          const start = performance.now();
          // An acknowledged native render can finish after the ordinary viewport probe.
          // Wait for its DOM to settle, sharing one bounded wait across the whole capture.
          const settled = await untilDom(() => !list.closest('[aria-busy="true"]') && signature(), guard, busyBudget, dialog);
          busyBudget = Math.max(0, busyBudget - (performance.now() - start));
          if (!settled) return null;
        }
      }
      const batch = geometry();
      if (!batch.length || batch.some(({ label: name, position }) => !name || !Number.isInteger(position) || position < 1 || position > count) ||
          new Set(batch.map(({ position }) => position)).size !== batch.length) return null;
      for (const row of batch) {
        const previous = entries.get(row.position);
        if (previous && JSON.stringify(previous) !== JSON.stringify(row)) return null;
        entries.set(row.position, row);
      }
      if (entries.size === count) return [...entries.values()].sort((a, b) => a.position - b.position);
      if (step && pane.scrollTop === original) return null;
    }
    return null;
  } finally { if (pane.isConnected) pane.scrollTop = originalScroll; }
}

export async function inspectSelectedForVerification(guard, { capture = false } = {}) {
  const { dialog, opened } = await openDialog(guard);
  try {
    const result = await untilDom(() => {
      const selected = selectedList(dialog);
      if (!selected || selected.list.closest('[aria-busy="true"]')) return null;
      const rows = selectedRows(selected.list);
      if (!rows.length || rows.some(({ label }) => !label)) return null;
      if (rows.length === selected.count && (!rows.some(({ position }) => position) ||
          rows.every(({ position }, index) => position === index + 1))) return { rows };
      return capture && rows.every(({ position }) => position > 0) ? { selected } : null;
    }, guard, 3200, dialog);
    return result?.rows || (result?.selected ? await readVirtualSelection(dialog, result.selected, guard) : null);
  }
  finally { if (opened) closeDialog(dialog); }
}

export async function selectNativeCustomMetrics(names, guard) {
  if (customizeIsOpen()) throw new Error('Close Meta’s current Customize Columns dialog before staging metrics.');
  const { dialog, opened } = await openDialog(guard);
  let staged = false;
  try {
    const custom = find(dialog, '[role="tab"]', /^custom(?: metrics)?$/i);
    if (!custom || disabled(custom)) throw new Error('Meta’s Custom metrics tab is unavailable.');
    if (custom.getAttribute('aria-selected') !== 'true') custom.click();
    const choices = await untilDom(() => {
      if (custom.getAttribute('aria-selected') !== 'true') return null;
      const options = [...dialog.querySelectorAll('[role="listitem"],label')].filter(visible);
      const matches = names.map((name) => {
        const rows = options.filter((row) => normalized(label(row)) === normalized(name));
        const controls = rows.length === 1 ? [...rows[0].querySelectorAll(CHECKBOX)].filter(visible) : [];
        return controls.length === 1 && !disabled(controls[0]) ? controls[0] : null;
      });
      return matches.every(Boolean) ? matches : null;
    }, guard, 2400, dialog);
    if (!choices) throw new Error('One or more custom metrics could not be uniquely matched in Meta’s picker.');
    const checked = (control) => control.checked || control.getAttribute('aria-checked') === 'true';
    for (const control of choices) {
      guard();
      if (!control.isConnected || disabled(control)) throw new Error('Meta changed the custom metrics list. Review the preset again.');
      if (!checked(control)) control.click();
    }
    if (!await untilDom(() => choices.every((control) => control.isConnected && checked(control)), guard, 1600, dialog)) {
      throw new Error('Meta did not confirm the custom metric selections.');
    }
    staged = true;
  } finally { if (!staged && opened) closeDialog(dialog); }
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
    const formula = source === 'custom' ? exposedFormula(row) : '';
    metrics.push({ id, label: name.slice(0, 240), category, source,
      accountId: context.accountId, level: context.level, disabled: disabled(check), ...(formula ? { formula } : {}) });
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
        let scrolled = false;
        const onScroll = () => { scrolled = true; };
        pane.addEventListener('scroll', onScroll, { once: true });
        try {
          pane.scrollTop = target;
          if (pane.scrollTop === previous && step > 0) break;
          if (pane.scrollTop !== previous) {
            // A programmatic scroll changes scrollTop synchronously. The native
            // listener that renders the picker runs later and can be throttled.
            if (!await untilDom(() => scrolled, guard, 1250, dialog, pane)) return;
            if (pane.closest('[aria-busy="true"]')) {
              if (!await untilDom(() => !pane.closest('[aria-busy="true"]'), guard, 1250, dialog)) return;
            } else await untilDom(() => signature() !== before, guard, 120, dialog);
          }
        } finally {
          pane.removeEventListener('scroll', onScroll);
        }
        collect();
      }
    } finally {
      if (pane.isConnected) pane.scrollTop = originalScroll;
    }
  }
  try {
    await untilDom(collect, guard, 2300, dialog);
    if (opened) {
      const all = find(dialog, BUTTON + ',a', /^show all metrics$/i);
      if (all && !disabled(all)) {
        const before = signature();
        guard();
        all.click();
        await untilDom(() => signature() !== before && collect(), guard, 1250, dialog);
        collect();
      }
      await collectScrollableMetrics();
      const tabs = [...dialog.querySelectorAll('[role="tablist"] [role="tab"]')].filter(visible);
      for (const control of tabs) {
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
