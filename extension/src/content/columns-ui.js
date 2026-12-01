// Column changes are confined to Meta's visible Customize Columns dialog.
(() => {
  if (window.top !== window) return;
  const BUTTON = 'button, [role="button"], [role="menuitem"]';
  const DIALOG = '[role="dialog"],dialog[open],[aria-modal="true"]';
  const HEADING = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
  const LIST = 'ol,ul,[role="list"],[role="listbox"],[role="grid"],[role="rowgroup"]';
  const ROW = '[data-column-row],[data-column-name],[role="listitem"],[role="option"],[role="row"],li,[aria-posinset],[aria-rowindex],[draggable="true"]';
  const CHECKBOX = 'input[type="checkbox"], [role="checkbox"]';
  const VISIBLE = (node) => node.isConnected && node.getClientRects().length &&
    !node.closest('[hidden],[aria-hidden="true"],[inert]') && getComputedStyle(node).visibility === 'visible';
  const LABEL = /^Customize columns$/i;
  const SELECTED_LABEL = /^(?:(?:selected (?:columns|metrics)|(?:columns|metrics) selected)(?:\s*\((\d+)\)|:\s*(\d+))?|(\d+) (?:columns|metrics) selected)\s*[:.]?$/i;
  const CATALOG_LABEL = /^(?:available (?:columns|metrics)|(?:columns|metrics) catalog)$/i;
  const REMOVE = /^Remove(?: (?!all\b).+)?$/i;
  const MOVE = /^Move (?:.+ )?(?:up|down)$/i;
  const norm = (value) => (value || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  const disabled = (node) => node.disabled || node.getAttribute('aria-disabled') === 'true';
  const enabled = (node) => VISIBLE(node) && !disabled(node);
  let proposal;
  let verifiedLayout;
  let transferring = false;
  let operation;
  let operationId;

  function context() {
    const url = new URL(location.href);
    const ids = url.searchParams.getAll('act');
    return { accountId: ids.length === 1 ? ids[0] : null, level: url.pathname.match(/\/(campaigns|adsets|ads)(?:\/|$)/)?.[1] };
  }

  function name(node) {
    const labelled = node.getAttribute('aria-labelledby');
    if (labelled) return norm(labelled.split(/\s+/).map((id) => document.getElementById(id)?.textContent).join(' '));
    if (node.labels?.length) return norm([...node.labels].map((label) => label.textContent).join(' '));
    return norm(node.getAttribute('aria-label') || node.textContent);
  }

  function semanticName(node) {
    return node.hasAttribute('aria-label') || node.hasAttribute('aria-labelledby') ? name(node) : '';
  }

  function one(nodes, description) {
    if (nodes.length > 1) throw new Error(`More than one ${description} was found. Close the extra controls and retry.`);
    return nodes[0];
  }

  function controls(root, pattern) {
    return [...root.querySelectorAll(BUTTON)].filter((node) => VISIBLE(node) && pattern.test(name(node)));
  }

  function dialog() {
    const candidates = [...document.querySelectorAll(DIALOG)].filter((node) => VISIBLE(node) &&
      (LABEL.test(semanticName(node)) || [...node.querySelectorAll(HEADING + ',span,div')].some((title) =>
        (title.matches(HEADING) || !title.childElementCount) && LABEL.test(name(title)) && VISIBLE(title))));
    // Prefer the nested dialog when it owns the full UI. A title-only
    // nested dialog can sit inside the modal holding the footer and panel.
    const withFooter = candidates.filter((node) => controls(node, /^(?:Apply|Cancel)$/i).length);
    const relevant = withFooter.length ? withFooter : candidates;
    if (relevant.filter((node) => !relevant.some((other) => other !== node && node.contains(other))).length > 1) {
      throw issue('dialog-ambiguous', 'More than one Customize Columns dialog is visible. Close the extra dialog and retry.');
    }
    return relevant.find((node) => !relevant.some((other) => other !== node && node.contains(other)));
  }

  const issue = (code, message) => Object.assign(new Error(message), { code });

  function wait(read, guard, label, { root = document.body, timeout = 2500, expired } = {}) {
    return new Promise((resolve, reject) => {
      const signal = operation.signal;
      const observer = new MutationObserver(check);
      const timer = setTimeout(() => check(true), timeout);
      function finish(callback, value) {
        observer.disconnect();
        clearTimeout(timer);
        signal.removeEventListener('abort', check);
        callback(value);
      }
      function check(event) {
        try {
          guard();
          const value = read();
          if (value) finish(resolve, value);
          else if (event === true) finish(reject, expired?.() || new Error(`Timed out waiting for ${label}.`));
        } catch (error) { finish(reject, error); }
      }
      signal.addEventListener('abort', check, { once: true });
      observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
      if (root !== document.body && root.parentElement) observer.observe(root.parentElement, { childList: true });
      check();
    });
  }

  function clickControl(node, pattern, guard) {
    guard();
    if (!node || !enabled(node)) throw new Error('The expected column control is unavailable.');
    const label = name(node);
    if (/\b(publish|activate|delete|discard|turn on)\b/i.test(label) || !pattern.test(label)) {
      throw new Error('The expected column control could not be verified.');
    }
    node.click();
  }

  function openMenu(guard) {
    const columns = one(controls(document, /^Columns(?::\s*.+)?$/i), 'Columns menu');
    if (!columns) throw new Error('Open the native Columns menu in Ads Manager, then retry.');
    clickControl(columns, /^Columns(?::\s*.+)?$/i, guard);
  }

  async function open(guard) {
    guard();
    const visible = dialog();
    if (visible) return visible;
    const menu = one(controls(document, LABEL), 'Customize Columns menu item');
    const missing = () => issue('dialog-missing', 'Customize Columns dialog not found. Open it from Meta’s Columns menu, then retry.');
    if (!menu) {
      if (!controls(document, /^Columns(?::\s*.+)?$/i).length) throw missing();
      openMenu(guard);
    }
    const customize = menu || await wait(() => one(controls(document, LABEL), 'Customize Columns menu item'), guard, 'Customize Columns', { expired: missing });
    clickControl(customize, LABEL, guard);
    return wait(dialog, guard, 'the Customize Columns dialog', { expired: missing });
  }

  function rowsIn(list) {
    const explicit = [...list.querySelectorAll(ROW)].filter((node) => VISIBLE(node) && !node.matches(CHECKBOX));
    const candidates = new Set(explicit);
    for (const control of controls(list, REMOVE)) {
      let row = control.parentElement;
      while (row !== list && !candidates.has(row) && !Array.from(row.childNodes).some((child) =>
        child !== control && !child.contains(control) && norm(child.textContent))) row = row.parentElement;
      if (row !== list) candidates.add(row);
    }
    return [...candidates].filter((node) => {
      for (let parent = node.parentElement; parent !== list; parent = parent.parentElement) {
        if (candidates.has(parent)) return false;
      }
      return true;
    }).sort((a, b) => a === b ? 0 : (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1);
  }

  function selectedRegion(root) {
    const labels = [...root.querySelectorAll(HEADING + ',span,div,p,legend')].filter((node) =>
      (!node.childElementCount || node.matches(HEADING + ',legend')) && SELECTED_LABEL.test(name(node)) && VISIBLE(node));
    const direct = [...root.querySelectorAll('[data-selected-columns],[aria-label],[aria-labelledby]')].filter((node) =>
      !node.matches(BUTTON + ',' + CHECKBOX + ',' + HEADING) &&
      (node.hasAttribute('data-selected-columns') || SELECTED_LABEL.test(semanticName(node))) && VISIBLE(node));
    const safe = (node) => !CATALOG_LABEL.test(semanticName(node)) && !node.matches(CHECKBOX) &&
      ![...node.querySelectorAll(CHECKBOX + ',[role="option"][aria-checked]')].some(VISIBLE) &&
      ![...node.querySelectorAll(HEADING + ',legend,[aria-label]')].some((child) =>
        CATALOG_LABEL.test(name(child)) && VISIBLE(child));
    const inferred = [];
    for (const label of labels) {
      for (let node = label.parentElement; node && node !== root; node = node.parentElement) {
        if (!safe(node)) break;
        const lists = [...node.querySelectorAll(LIST)].filter((list) => VISIBLE(list) && safe(list) &&
          Boolean(label.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING));
        if (lists.length || rowsIn(node).length) {
          inferred.push(...(lists.length ? lists : [node]));
          break;
        }
      }
      // Headings and panel wrappers can be siblings rather than sharing
      // an exclusive parent (the common parent may also own the catalog).
      for (let node = label; node !== root && node.parentElement; node = node.parentElement) {
        const panel = node.nextElementSibling;
        if (!panel) continue;
        if (VISIBLE(panel) && safe(panel) && (panel.matches(LIST) || rowsIn(panel).length)) inferred.push(panel);
        break;
      }
    }
    const evidence = [...new Set([...direct.filter(safe), ...inferred])];
    const separate = evidence.filter((node) => !evidence.some((other) => other !== node && other.contains(node)));
    if (separate.length > 1) throw issue('panel-ambiguous',
      'Multiple selected columns panels found. Close any extra Customize Columns panels and retry.');
    const list = separate[0];
    return { list, labels, direct };
  }

  function metric(node, control = node) {
    const label = node.querySelector('[data-metric-name],[data-column-name],[role="option"]');
    let rowText = '';
    if (node === control && !node.matches(CHECKBOX) && !semanticName(node)) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement;
        const decoration = parent.closest(BUTTON + ',' + CHECKBOX + ',[role="img"],[aria-hidden="true"],[hidden],' +
          '[aria-label="formula" i],[aria-label="format" i],[aria-label="dependencies" i],[aria-label="configuration" i]');
        if ((!decoration || !node.contains(decoration) || decoration === node) &&
            getComputedStyle(parent).visibility === 'visible') {
          rowText += ' ' + walker.currentNode.nodeValue;
        }
      }
    }
    const metricName = norm(node.getAttribute('data-metric-name') || node.getAttribute('data-column-name') ||
      label?.getAttribute('data-metric-name') || label?.getAttribute('data-column-name') ||
      (label ? name(label) : semanticName(control) ||
        (node === control && !control.matches(CHECKBOX) ? rowText : name(control))));
    const id = control.getAttribute('data-metric-id') || control.getAttribute('data-column-id') ||
      node.getAttribute('data-metric-id') || node.getAttribute('data-column-id') ||
      label?.getAttribute('data-metric-id') || label?.getAttribute('data-column-id') || '';
    const metadata = (field) => node.getAttribute(`data-metric-${field}`) ||
      norm(node.querySelector(`[aria-label="${field}" i]`)?.value || node.querySelector(`[aria-label="${field}" i]`)?.textContent);
    const formulaField = node.querySelector('[aria-label="formula" i]');
    const formula = (node.getAttribute('data-metric-formula') || formulaField?.value || formulaField?.textContent || '').trim();
    return { name: metricName.slice(0, 240), id: id.slice(0, 180), formula: formula.length <= 4000 ? formula : '',
      format: metadata('format').slice(0, 100), configuration: metadata('configuration').slice(0, 1000),
      dependencies: metadata('dependencies').split(',').map(norm).filter(Boolean).slice(0, 100),
      custom: Boolean(formula || node.closest('[data-custom-metric="true"],[aria-label="Custom metrics" i]') ||
        node.querySelector('[data-custom-metric="true"],[aria-label="Custom metric" i]') ||
        /^custom metric$/i.test(node.getAttribute('aria-roledescription') || '') ||
        controls(node, /^Edit custom metric/i).length),
      mandatory: node.getAttribute('data-mandatory') === 'true' || disabled(control) };
  }

  const incomplete = () => issue('list-incomplete',
    'Incomplete selected columns list detected. Expand the selected list in Meta and retry. If it stays incomplete, export diagnostics.');
  const loading = () => issue('list-loading',
    'Selected columns are still loading. Wait for Meta to finish rendering the selected list, then retry.');
  const unsupported = () => issue('structure-unsupported',
    'Unsupported Meta UI structure. The extension could not verify the selected metric rows or their order. Export capture diagnostics.');

  function selection(root) {
    if (!VISIBLE(root)) throw issue('dialog-missing', 'Customize Columns dialog closed. Reopen it in Meta and retry.');
    const { list, labels, direct } = selectedRegion(root);
    if (!list) {
      if ([...root.querySelectorAll('[aria-busy="true"],[role="progressbar"]')].some(VISIBLE)) throw loading();
      if (direct.length) throw unsupported();
      throw issue('panel-missing', 'Selected columns panel not found. Keep Customize Columns open and export capture diagnostics if the selection is visible.');
    }
    if (list.closest('[aria-busy="true"]') || [...list.querySelectorAll('[aria-busy="true"],[role="progressbar"]')].some(VISIBLE)) {
      throw loading();
    }
    const entries = rowsIn(list);
    if (!entries.length) {
      if (norm(list.textContent) && !SELECTED_LABEL.test(norm(list.textContent))) throw unsupported();
      throw loading();
    }
    const selected = entries.map((node) => {
      const row = metric(node);
      const remove = controls(node, REMOVE);
      return { ...row, mandatory: row.mandatory || (remove.length === 1 && disabled(remove[0])), node };
    });
    if (selected.length > 300) throw incomplete();
    if (selected.some((row) => !row.name) || entries.some((node) => node.matches('[role="row"]') &&
        node.querySelector('[role="columnheader"]'))) throw unsupported();
    const counts = [list.getAttribute('aria-rowcount'), ...[...list.querySelectorAll('[aria-rowcount]')]
      .filter((node) => entries.every((entry) => node.contains(entry))).map((node) => node.getAttribute('aria-rowcount')),
      ...entries.map((node) => node.getAttribute('aria-setsize')),
      ...[...labels.map(name), semanticName(list)].map((label) => {
        const match = label.match(SELECTED_LABEL);
        return match?.[1] || match?.[2] || match?.[3];
      })].filter((count) => /^-?\d+$/.test(count || '')).map(Number);
    const total = counts[0];
    if (counts.some((count) => count !== total) || total > 300 || total < selected.length) throw incomplete();
    const positions = entries.map((node) => {
      const position = node.getAttribute('aria-posinset') ?? node.getAttribute('aria-rowindex');
      return /^[1-9]\d*$/.test(position || '') ? Number(position) : null;
    });
    const indexed = positions.every((position, index) => position && position <= 300 &&
      (total === undefined || position <= total) && (!index || position > positions[index - 1]));
    if (entries.some((node) => node.hasAttribute('aria-posinset') || node.hasAttribute('aria-rowindex')) && !indexed) throw incomplete();
    const scrollables = [];
    for (let node = entries[0].parentElement; node && root.contains(node); node = node.parentElement) {
      if (node !== list && node.querySelector(CHECKBOX)) break;
      if (entries.every((entry) => node.contains(entry)) && node.clientHeight > 0 && node.scrollHeight > node.clientHeight + 2 &&
          /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)) scrollables.push(node);
      if (node === list && scrollables.length) break;
    }
    const scroll = scrollables[0];
    const virtual = entries.some((node) => {
      const style = getComputedStyle(node);
      return style.position === 'absolute' || (style.transform && style.transform !== 'none');
    }) || list.querySelector('[data-virtualized],[data-virtualizer]') ||
      list.matches('[data-virtualized],[data-virtualizer]');
    const pager = controls(list, /^(?:Load|Show|See) more\b/i).length;
    const partial = pager || (total !== undefined && total !== selected.length) ||
      (indexed && positions.some((position, index) => position !== index + 1)) ||
      ((virtual || (indexed && scroll)) && (!indexed || total === undefined));
    return { list, selected, partial, positions, indexed, total, scroll, pager };
  }

  function read(root, snapshot = selection(root)) {
    const { list, selected, partial } = snapshot;
    if (partial) throw incomplete();
    const catalog = [...root.querySelectorAll(CHECKBOX)].filter((node) => VISIBLE(node) && !list.contains(node))
      .map((node) => {
        const parent = node.closest('[data-metric-id], [data-custom-metric], label, [role="row"]') || node;
        return { ...metric(parent, node), control: node };
      }).filter((row) => row.name &&
        !/^(?:Select all|Save as\b|Set as default\b|Make default\b|Compare attribution\b)/i.test(row.name));
    return { selected, catalog };
  }

  function waitForSelection(root, guard, {
    deadline = Date.now() + 4500, accept = () => true, missing, retry = ['panel-missing', 'list-loading', 'structure-unsupported'],
  } = {}) {
    let last = missing;
    return wait(() => {
      try {
        const snapshot = selection(root);
        return accept(snapshot) ? snapshot : null;
      } catch (error) {
        if (!retry.includes(error.code)) throw error;
        last = error;
        return null;
      }
    }, guard, 'selected columns', {
      root, timeout: Math.max(0, deadline - Date.now()), expired: () => last || incomplete(),
    });
  }

  async function capture(root, guard) {
    const deadline = Date.now() + 4500;
    let first = await waitForSelection(root, guard, { deadline });
    if (first.partial && !first.pager && !first.scroll && first.total > first.selected.length) {
      first = await waitForSelection(root, guard, { deadline, accept: (snapshot) => !snapshot.partial, missing: incomplete() });
    }
    if (!first.partial) return first.selected;
    if (!first.scroll || !first.indexed || !first.total || first.pager) throw incomplete();
    const { scroll, total, list } = first;
    const original = scroll.scrollTop;
    const originalContext = context();
    const collected = new Map();
    const aligned = (snapshot) => {
      if (snapshot.list !== list || snapshot.scroll !== scroll || snapshot.total !== total ||
          !snapshot.indexed || snapshot.pager) throw incomplete();
      return snapshot;
    };
    function collect(snapshot) {
      aligned(snapshot);
      snapshot.selected.forEach((row, index) => {
        const position = snapshot.positions[index];
        const old = collected.get(position);
        if (old && (old.name !== row.name || fingerprint([old]) !== fingerprint([row]))) throw incomplete();
        collected.set(position, plain(row));
      });
    }
    const setOffset = (top) => {
      const previous = scroll.scrollTop;
      if (scroll.scrollTo) scroll.scrollTo({ top, behavior: 'instant' });
      else scroll.scrollTop = top;
      // Chromium can defer native scroll events while the source tab is hidden.
      // Notify this viewport only, after a real offset change.
      if (document.hidden && scroll.scrollTop !== previous) scroll.dispatchEvent(new Event('scroll'));
    };
    const move = (top) => {
      guard();
      if (!VISIBLE(scroll)) throw incomplete();
      setOffset(top);
    };
    const windowAt = (matches) => waitForSelection(root, guard,
      { deadline, accept: (snapshot) => matches(aligned(snapshot)), retry: ['panel-missing', 'list-loading'] });
    try {
      move(0);
      collect(await windowAt((snapshot) => snapshot.positions.includes(1)));
      let next = 1;
      for (let step = 0; step < 60 && collected.size < total && Date.now() < deadline; step++) {
        while (collected.has(next)) next++;
        const amount = Math.max(1, Math.floor(scroll.clientHeight / 2));
        const top = scroll.scrollTop;
        if (top >= scroll.scrollHeight - scroll.clientHeight - 1) throw incomplete();
        move(top + amount);
        // Allow scroll-triggered rendering to commit without depending on
        // animation frames in an Ads Manager tab that may be in the background.
        await new Promise((resolve) => setTimeout(resolve, 32));
        guard();
        const snapshot = await windowAt((candidate) => candidate.positions[0] <= next);
        collect(snapshot);
      }
      if (collected.size !== total) throw incomplete();
      guard();
      return Array.from({ length: total }, (_, index) => collected.get(index + 1));
    } finally {
      const current = context();
      if (current.accountId === originalContext.accountId && current.level === originalContext.level &&
          scroll.isConnected && scroll.scrollTop !== original) setOffset(original);
    }
  }

  const plain = ({ node, control, ...data }) => data;
  const key = (row) => row.id ? `id:${row.id}` : `label:${norm(row.name)}`;
  const fingerprint = (rows) => JSON.stringify(rows.map((row) =>
    [key(row), row.mandatory, row.custom, row.formula, row.format, row.configuration, row.dependencies]));
  const sameConfiguration = (expected, actual) => ['configuration', 'formula', 'format'].every((field) =>
    !expected[field] || expected[field] === actual[field]) &&
    (!expected.dependencies?.length || JSON.stringify(expected.dependencies) === JSON.stringify(actual.dependencies));
  const saveLabel = /^Save as (?:a )?(?:column )?preset$/i;
  const on = (node) => node?.checked || node?.getAttribute('aria-checked') === 'true';
  function checkbox(root, pattern) {
    return one([...root.querySelectorAll(CHECKBOX)].filter((node) => VISIBLE(node) && pattern.test(name(node))), 'matching column checkbox');
  }
  function matches(metric, rows) {
    if (metric.id) {
      const exact = rows.filter((item) => item.id === metric.id);
      if (exact.length) return exact;
    }
    return rows.filter((item) => norm(item.name) === norm(metric.name) && (!item.id || !metric.id));
  }

  function planFor(metrics, current, sameAccount) {
    const compatible = [];
    const missing = [];
    const manual = [];
    const chosen = new Set();
    const mandatory = current.selected.filter((row) => row.mandatory);
    for (const item of metrics) {
      const catalog = matches(item, current.catalog);
      const already = matches(item, current.selected);
      const target = catalog.length === 1 && already.length <= 1 ? catalog[0] :
        catalog.length === 0 && already.length === 1 ? already[0] : null;
      if (item.custom || target?.custom) {
        // Account-specific IDs, formulas and references cannot be substituted. Only
        // keep a selected custom metric when its exposed definition verifies it.
        const dependencies = item.dependencies || [];
        const known = sameAccount || (dependencies.length > 0 &&
          dependencies.every((id) => [...current.catalog, ...current.selected].some((row) => row.id === id)));
        if (!known || !target || !item.id || !item.formula || already.length !== 1 ||
            item.id !== already[0].id || item.formula !== already[0].formula || item.format !== already[0].format ||
            JSON.stringify(item.dependencies || []) !== JSON.stringify(already[0].dependencies)) {
          manual.push(item.name);
          continue;
        }
      }
      if (!target || chosen.has(key(target)) || (target.mandatory && !already.length) ||
          (item.configuration && item.configuration !== target.configuration)) {
        missing.push(item.name);
        continue;
      }
      chosen.add(key(target));
      compatible.push(target);
    }
    const mandatoryKeys = new Set(mandatory.map(key));
    const target = [...mandatory, ...compatible.filter((row) => !mandatoryKeys.has(key(row)))];
    return { compatible, missing, manual, mandatory, target };
  }

  function selectMetric(root, metric, wanted, guard) {
    const choices = matches(metric, read(root).catalog);
    const control = one(choices.map((entry) => entry.control), `checkbox for ${metric.name}`);
    if (!control || !enabled(control) || !root.contains(control)) throw new Error(`Cannot change the column “${metric.name}” safely.`);
    const checked = control.matches('input') ? control.checked : control.getAttribute('aria-checked') === 'true';
    guard();
    if (checked !== wanted) control.click();
    return wait(() => Boolean(matches(metric, read(root).selected).length) === wanted, guard, `column “${metric.name}”`);
  }

  async function apply(root, plan, guard, progress) {
    guard();
    if (on(checkbox(root, saveLabel)) || on(checkbox(root, /^(?:Set as|Make)(?: the)? default(?: preset)?$/i))) {
      throw new Error('Turn off Meta’s Save as preset checkbox before applying. Save the verified layout separately in Meta.');
    }
    const targetKeys = plan.target.map(key);
    for (const row of read(root).selected) {
      if (!row.mandatory && !matches(row, plan.target).length) await selectMetric(root, row, false, guard);
    }
    for (const row of plan.target) {
      if (!matches(row, read(root).selected).length) await selectMetric(root, row, true, guard);
    }
    for (const [index, target] of plan.target.entries()) {
      let current = read(root).selected;
      let position = current.findIndex((item) => key(item) === key(target));
      while (position > index) {
        const control = one(controls(current[position].node, /^Move (?:.+ )?up$/i), `move up control for ${target.name}`);
        if (!control) break;
        clickControl(control, /^Move (?:.+ )?up$/i, guard);
        const previous = position;
        current = await wait(() => {
          const next = read(root).selected;
          return next.findIndex((row) => key(row) === key(target)) === previous - 1 ? next : null;
        }, guard, `order of “${target.name}”`);
        position = previous - 1;
      }
    }
    progress('verify-columns');
    const staged = read(root).selected;
    const incompatibleConfiguration = plan.target.filter((row) => {
      const actual = matches(row, staged)[0];
      return actual && !sameConfiguration(row, actual);
    }).map((row) => row.name);
    if (staged.length !== targetKeys.length || incompatibleConfiguration.length ||
        staged.some((row, index) => matches(plan.target[index], [row]).length !== 1)) {
      return { applied: [], incorrectOrder: plan.target.filter((row, index) =>
        !staged[index] || !matches(row, [staged[index]]).length).map((row) => row.name),
      omitted: plan.target.filter((row) => !matches(row, staged).length).map((row) => row.name),
      incompatibleConfiguration, staged: true, verified: false };
    }
    const apply = one(controls(root, /^Apply$/i), 'Apply button');
    clickControl(apply, /^Apply$/i, guard);
    await wait(() => !dialog(), guard, 'Meta to apply the column layout');
    const reopened = await open(guard);
    const verified = read(reopened, await waitForSelection(reopened, guard)).selected;
    const applied = verified.map(plain);
    const incorrectOrder = plan.target.filter((row, index) => matches(row, verified).length &&
      (!verified[index] || !matches(row, [verified[index]]).length)).map((row) => row.name);
    const omitted = plan.target.filter((row) => !matches(row, verified).length).map((row) => row.name);
    const configurationMismatches = plan.target.filter((row) => {
      const actual = matches(row, verified)[0];
      return actual && !sameConfiguration(row, actual);
    }).map((row) => row.name);
    return { applied, incorrectOrder, omitted, incompatibleConfiguration: configurationMismatches,
      verified: applied.length === targetKeys.length && !incorrectOrder.length && !omitted.length &&
        !configurationMismatches.length && !plan.missing.length && !plan.manual.length };
  }

  function presetNames() {
    const group = one([...document.querySelectorAll('[data-column-presets], [aria-label="Column presets" i]')].filter(VISIBLE),
      'native column presets list');
    if (!group) return null;
    if (group.scrollHeight > group.clientHeight + 2 || group.getAttribute('aria-busy') === 'true' ||
        controls(group, /^(?:Load|Show|See) more/i).length) {
      throw new Error('The complete native preset list could not be verified.');
    }
    const entries = [...group.querySelectorAll('[data-preset-name], [role="menuitemradio"], [role="option"]')].filter(VISIBLE);
    if (entries.some((node) => Number(node.getAttribute('aria-setsize')) > entries.length) ||
        (!entries.length && !/^No (?:column )?presets$/i.test(name(group)))) {
      throw new Error('The complete native preset list could not be verified.');
    }
    return entries.map((node) => norm(node.getAttribute('data-preset-name') || name(node)));
  }

  async function saveNative(presetName, expected, guard, progress) {
    const equivalentName = (value) => norm(value).toLocaleLowerCase();
    const current = await open(guard);
    if (fingerprint(read(current, await waitForSelection(current, guard)).selected) !== expected) {
      throw new Error('The destination layout changed. Verify it again before saving.');
    }
    if (on(checkbox(current, saveLabel)) || on(checkbox(current, /^(?:Set as|Make)(?: the)? default(?: preset)?$/i))) {
      throw new Error('Clear the native save and default options before starting a new named save.');
    }
    clickControl(one(controls(current, /^Cancel$/i), 'Cancel button'), /^Cancel$/i, guard);
    await wait(() => !dialog(), guard, 'Customize Columns to close');
    openMenu(guard);
    const existing = await wait(presetNames, guard, 'the visible native column presets list');
    if (existing.some((value) => equivalentName(value) === equivalentName(presetName))) {
      throw new Error('That native preset name already exists. Choose a new name.');
    }
    const root = await open(guard);
    if (fingerprint(read(root, await waitForSelection(root, guard)).selected) !== expected) {
      throw new Error('The destination layout changed before saving.');
    }
    const save = checkbox(root, saveLabel);
    clickControl(save, saveLabel, guard);
    const input = await wait(() => one([...root.querySelectorAll('input[type="text"], input:not([type])')].filter((node) =>
      enabled(node) && /^(?:Column )?Preset name$/i.test(name(node))), 'Preset name input'), guard, 'Preset name');
    guard();
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, presetName);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (input.value !== presetName || on(checkbox(root, /^(?:Set as|Make)(?: the)? default(?: preset)?$/i))) {
      throw new Error('The preset name or default option could not be verified.');
    }
    clickControl(one(controls(root, /^(?:Apply|Save)$/i), 'native preset save button'), /^(?:Apply|Save)$/i, guard);
    progress('verify-native');
    await wait(() => !dialog(), guard, 'Meta to save the preset');
    openMenu(guard);
    const after = await wait(presetNames, guard, 'the saved preset list');
    const saved = after.filter((value) => equivalentName(value) === equivalentName(presetName));
    return { nativeSaved: saved.length === 1, name: presetName };
  }

  function diagnostics() {
    const roles = new Set(['dialog', 'region', 'group', 'heading', 'list', 'listbox', 'listitem', 'option',
      'grid', 'rowgroup', 'row', 'cell', 'button', 'checkbox', 'progressbar', 'status', 'presentation', 'none']);
    const tags = new Set(['DIALOG', 'SECTION', 'DIV', 'P', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'OL', 'UL', 'LI',
      'BUTTON', 'INPUT', 'LABEL', 'FIELDSET', 'LEGEND', 'TABLE', 'TBODY', 'TR', 'TD']);
    const matchers = [DIALOG, HEADING, LIST, ROW, CHECKBOX, '[data-selected-columns]', '[aria-labelledby]',
      '[aria-label]', '[aria-busy="true"]', '[aria-posinset]', '[aria-rowindex]', '[aria-setsize]', '[aria-rowcount]'];
    let failure = null;
    let root;
    try {
      root = dialog();
      if (!root) failure = 'dialog-missing';
      else if (selection(root).partial) failure = 'list-incomplete';
    } catch (error) { failure = error.code || 'structure-unsupported'; }
    const roots = root ? [root] : [...document.querySelectorAll(DIALOG)].filter(VISIBLE).slice(0, 4);
    let remaining = 400;
    function describe(node, depth) {
      remaining--;
      const role = node.getAttribute('role');
      const info = { tag: tags.has(node.tagName) ? node.tagName : 'OTHER', role: roles.has(role) ? role : null,
        matches: matchers.map((selector) => node.matches(selector)),
        customizeLabel: LABEL.test(semanticName(node) || (node.matches(HEADING) ? name(node) : '')),
        selectedLabel: SELECTED_LABEL.test(semanticName(node) || (!node.childElementCount ? name(node) : '')),
        removeControl: node.matches(BUTTON) && REMOVE.test(name(node)),
        moveControl: node.matches(BUTTON) && MOVE.test(name(node)),
        scrollable: node.clientHeight > 0 && node.scrollHeight > node.clientHeight + 2,
        childCount: node.childElementCount, children: [] };
      if (depth < 16) {
        for (const child of node.children) {
          if (!remaining) break;
          if (VISIBLE(child)) info.children.push(describe(child, depth + 1));
        }
      }
      return info;
    }
    return { version: 1, failure, selectors: matchers,
      dialogs: roots.map((node) => remaining ? describe(node, 0) : null).filter(Boolean) };
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.columnPresetManager?.newValue === false) {
      operation?.abort(issue('cancelled', 'Column operation cancelled because Column Preset Manager was disabled.'));
      proposal = null;
      verifiedLayout = null;
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id ||
        sender.url?.split(/[?#]/, 1)[0] !== chrome.runtime.getURL('ui/account-tools.html') ||
        !['columns:inspect', 'columns:preview', 'columns:apply', 'columns:cancel', 'columns:save', 'columns:diagnostics'].includes(message?.action)) return false;
    if (message.action === 'columns:cancel') {
      if (message.requestId && message.requestId !== operationId) {
        respond({ ok: true });
        return false;
      }
      operation?.abort(issue('cancelled', 'Column operation cancelled. Inspect Customize Columns before applying any staged changes.'));
      proposal = null;
      verifiedLayout = null;
      respond({ ok: true });
      return false;
    }
    if (transferring) {
      respond({ ok: false, error: 'A column operation is already running in this tab.' });
      return false;
    }
    operation = new AbortController();
    operationId = message.requestId;
    transferring = true;
    const checkContext = () => {
      const current = context();
      if (!/^\d{1,30}$/.test(message.accountId || '') || current.accountId !== message.accountId ||
          !current.level || current.level !== message.level) throw issue('context-changed',
        'The Ads Manager account or reporting level changed. Refresh the tab list and select the source again.');
    };
    const guard = () => { operation.signal.throwIfAborted(); checkContext(); };
    const onNavigation = () => {
      try { checkContext(); } catch (error) { operation.abort(error); }
    };
    window.navigation?.addEventListener('currententrychange', onNavigation);
    window.addEventListener('popstate', onNavigation);
    const progress = (stage) => {
      if (typeof message.requestId === 'string' && /^[a-f0-9-]{36}$/i.test(message.requestId)) {
        chrome.runtime.sendMessage({ action: 'accountToolProgress', requestId: message.requestId, stage }).catch(() => {});
      }
    };
    Promise.resolve().then(async () => {
      guard();
      const { columnPresetManager } = await chrome.storage.sync.get({ columnPresetManager: true });
      guard();
      if (!columnPresetManager) throw new Error('Column Preset Manager is disabled.');
      if (message.action === 'columns:diagnostics') return diagnostics();
      if (message.action === 'columns:save') {
        const presetName = typeof message.name === 'string' ? message.name.trim() : '';
        if (!presetName || presetName.length > 100 || !verifiedLayout || verifiedLayout.token !== message.token ||
            verifiedLayout.accountId !== message.accountId || verifiedLayout.level !== message.level ||
            Date.now() > verifiedLayout.expires) throw new Error('Verify the destination layout before saving a native preset.');
        const result = await saveNative(presetName, verifiedLayout.fingerprint, guard, progress);
        if (result.nativeSaved) verifiedLayout = null;
        return result;
      }
      if (message.action === 'columns:apply' && (!proposal || proposal.token !== message.token ||
          Date.now() > proposal.expires || proposal.accountId !== message.accountId || proposal.level !== message.level)) {
        throw new Error('Preview the destination again before applying.');
      }
      const columns = controls(document, /^Columns:\s*.+$/i);
      const presetName = columns.length === 1 ? name(columns[0]).replace(/^Columns:\s*/i, '') : '';
      const root = await open(guard);
      if (message.action === 'columns:inspect') {
        const selected = await capture(root, guard);
        guard();
        return { selected: selected.map(plain), presetName };
      }
      const snapshot = read(root, await waitForSelection(root, guard));
      if (message.action === 'columns:preview') {
        verifiedLayout = null;
        if (!Array.isArray(message.metrics) || !message.metrics.length || message.metrics.length > 300 ||
            message.metrics.some((metric) => typeof metric?.name !== 'string' || !metric.name || metric.name.length > 240)) {
          throw new Error('Invalid preset metrics.');
        }
        const plan = planFor(message.metrics, snapshot, message.source === message.accountId);
        proposal = { accountId: message.accountId, level: message.level, token: crypto.randomUUID(),
          expires: Date.now() + 300000, fingerprint: fingerprint(snapshot.selected), plan };
        return { token: proposal.token, compatible: plan.compatible.map((row) => row.name), missing: plan.missing,
          manual: plan.manual, mandatory: plan.mandatory.map((row) => row.name) };
      }
      if (proposal?.fingerprint !== fingerprint(snapshot.selected)) throw new Error('Destination columns changed after preview. Preview them again.');
      const plan = proposal.plan;
      proposal = null;
      if (!plan.compatible.length) throw new Error('No verified compatible metrics to apply.');
      const result = await apply(root, plan, guard, progress);
      if (result.verified) {
        verifiedLayout = { token: crypto.randomUUID(), accountId: message.accountId, level: message.level,
          expires: Date.now() + 300000, fingerprint: fingerprint(result.applied) };
        result.saveToken = verifiedLayout.token;
      }
      return { ...result, missing: plan.missing, manual: plan.manual };
    }).finally(() => {
      transferring = false;
      operation = null;
      operationId = null;
      window.navigation?.removeEventListener('currententrychange', onNavigation);
      window.removeEventListener('popstate', onNavigation);
    }).then((result) => respond({ ok: true, result }), (error) => respond({ ok: false, error: error.message, code: error.code }));
    return true;
  });
})();
