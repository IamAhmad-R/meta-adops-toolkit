// Column changes are confined to Meta's visible Customize Columns dialog.
(() => {
  if (window.top !== window) return;
  const BUTTON = 'button, [role="button"], [role="menuitem"]';
  const DIALOG = '[role="dialog"],dialog[open]';
  const SELECTED = '[data-selected-columns], [aria-label="Selected columns" i], [aria-label$="columns selected" i]';
  const ROW = '[data-column-row], [role="listitem"], [role="option"], li';
  const CHECKBOX = 'input[type="checkbox"], [role="checkbox"]';
  const VISIBLE = (node) => node.isConnected && node.getClientRects().length && !node.closest('[hidden],[aria-hidden="true"]');
  const LABEL = /^Customize [Cc]olumns$/i;
  const norm = (value) => (value || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  const disabled = (node) => node.disabled || node.getAttribute('aria-disabled') === 'true';
  const enabled = (node) => VISIBLE(node) && !disabled(node);
  let proposal;
  let verifiedLayout;
  let transferring = false;
  let cancelled = false;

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

  function one(nodes, description) {
    if (nodes.length > 1) throw new Error(`More than one ${description} was found. Close the extra controls and retry.`);
    return nodes[0];
  }

  function controls(root, pattern) {
    return [...root.querySelectorAll(BUTTON)].filter((node) => VISIBLE(node) && pattern.test(name(node)));
  }

  function dialog() {
    return one([...document.querySelectorAll(DIALOG)].filter((node) => VISIBLE(node) &&
      (LABEL.test(name(node)) || [...node.querySelectorAll('h1,h2,h3,[role="heading"]')].some((title) => LABEL.test(name(title))))),
    'Customize Columns dialog');
  }

  async function wait(read, guard, label) {
    if (globalThis.AMHDraftUI) return globalThis.AMHDraftUI.waitFor(read, { guard, label, timeout: 2500 });
    const deadline = Date.now() + 2500;
    do {
      guard();
      const value = read();
      if (value) return value;
      await new Promise((resolve) => setTimeout(resolve, 70));
    } while (Date.now() < deadline);
    throw new Error(`Timed out waiting for ${label}.`);
  }

  function clickControl(node, pattern, guard) {
    if (globalThis.AMHDraftUI) return globalThis.AMHDraftUI.guardedClick(node, pattern, guard);
    guard();
    if (!node || !enabled(node) || !pattern.test(name(node))) throw new Error('The expected column control is unavailable.');
    node.click();
  }

  function openMenu(guard) {
    const columns = one(controls(document, /^Columns(?::\s*.+)?$/i), 'Columns menu');
    if (!columns) throw new Error('Open the native Columns menu in Ads Manager, then retry.');
    clickControl(columns, /^Columns(?::\s*.+)?$/i, guard);
  }

  async function open(guard) {
    guard();
    if (dialog()) return dialog();
    const menu = one(controls(document, LABEL), 'Customize Columns menu item');
    if (!menu) openMenu(guard);
    const customize = menu || await wait(() => one(controls(document, LABEL), 'Customize Columns menu item'), guard, 'Customize Columns');
    clickControl(customize, LABEL, guard);
    return wait(dialog, guard, 'the Customize Columns dialog');
  }

  function selectedRegion(root) {
    const direct = one([...root.querySelectorAll(SELECTED)].filter(VISIBLE), 'selected columns list');
    if (direct) return direct;
    const label = one([...root.querySelectorAll('h2,h3,h4,[role="heading"]')].filter((node) =>
      VISIBLE(node) && /^(?:Selected columns|\d+ columns selected)$/i.test(name(node))), 'selected columns heading');
    return label?.parentElement?.querySelector('ol,ul,[role="list"],[role="listbox"]');
  }

  function metric(node, control = node) {
    const label = node.querySelector('[data-metric-name], [data-column-name], [role="option"]');
    const metricName = norm(node.getAttribute('data-metric-name') || node.getAttribute('data-column-name') ||
      (label ? name(label) : name(control)));
    const id = control.getAttribute('data-metric-id') || control.getAttribute('data-column-id') ||
      node.getAttribute('data-metric-id') || node.getAttribute('data-column-id') || '';
    const metadata = (field) => node.getAttribute(`data-metric-${field}`) ||
      norm(node.querySelector(`[aria-label="${field}" i]`)?.value || node.querySelector(`[aria-label="${field}" i]`)?.textContent);
    const formulaField = node.querySelector('[aria-label="formula" i]');
    const formula = (node.getAttribute('data-metric-formula') || formulaField?.value || formulaField?.textContent || '').trim();
    return { name: metricName.slice(0, 240), id: id.slice(0, 180), formula: formula.length <= 4000 ? formula : '',
      format: metadata('format').slice(0, 100), configuration: metadata('configuration').slice(0, 1000),
      dependencies: metadata('dependencies').split(',').map(norm).filter(Boolean).slice(0, 100),
      custom: Boolean(formula || node.closest('[data-custom-metric="true"],[aria-label="Custom metrics" i]') ||
        controls(node, /^Edit custom metric/i).length),
      mandatory: node.getAttribute('data-mandatory') === 'true' || disabled(control) };
  }

  function read(root) {
    const list = selectedRegion(root);
    if (!list) throw new Error('The ordered selected columns list could not be verified. Open Customize Columns to capture it.');
    const entries = [...list.querySelectorAll(ROW)].filter((node) => VISIBLE(node) && !node.parentElement.closest(ROW));
    const selected = entries.map((node) => {
      const row = metric(node);
      const remove = controls(node, /^Remove(?: .+)?$/i);
      return { ...row, mandatory: row.mandatory || (remove.length === 1 && disabled(remove[0])), node };
    });
    if (!selected.length || selected.length > 300 || selected.some((row) => !row.name)) {
      throw new Error('The selected reporting columns could not be read safely.');
    }
    const catalog = [...root.querySelectorAll(CHECKBOX)].filter((node) => VISIBLE(node) && !list.contains(node))
      .map((node) => {
        const parent = node.closest('[data-metric-id], [data-custom-metric], label, [role="row"]') || node;
        return { ...metric(parent, node), control: node };
      }).filter((row) => row.name &&
        !/^(?:Select all|Save as\b|Set as default\b|Make default\b|Compare attribution\b)/i.test(row.name));
    return { selected, catalog };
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

  async function apply(root, plan, guard) {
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
    const verified = read(await open(guard)).selected;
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

  async function saveNative(presetName, expected, guard) {
    const equivalentName = (value) => norm(value).toLocaleLowerCase();
    const current = await open(guard);
    if (fingerprint(read(current).selected) !== expected) throw new Error('The destination layout changed. Verify it again before saving.');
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
    if (fingerprint(read(root).selected) !== expected) throw new Error('The destination layout changed before saving.');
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
    await wait(() => !dialog(), guard, 'Meta to save the preset');
    openMenu(guard);
    const after = await wait(presetNames, guard, 'the saved preset list');
    const saved = after.filter((value) => equivalentName(value) === equivalentName(presetName));
    return { nativeSaved: saved.length === 1, name: presetName };
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.columnPresetManager?.newValue === false) {
      cancelled = true;
      proposal = null;
      verifiedLayout = null;
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id ||
        sender.url?.split(/[?#]/, 1)[0] !== chrome.runtime.getURL('ui/account-tools.html') ||
        !['columns:inspect', 'columns:preview', 'columns:apply', 'columns:cancel', 'columns:save'].includes(message?.action)) return false;
    if (message.action === 'columns:cancel') {
      cancelled = true;
      proposal = null;
      verifiedLayout = null;
      respond({ ok: true });
      return false;
    }
    if (transferring) {
      respond({ ok: false, error: 'A column operation is already running in this tab.' });
      return false;
    }
    cancelled = false;
    transferring = true;
    const guard = () => {
      const current = context();
      if (cancelled) throw new Error('Column operation cancelled. Inspect Customize Columns before applying any staged changes.');
      if (!/^\d{1,30}$/.test(message.accountId || '') || current.accountId !== message.accountId ||
          !current.level || current.level !== message.level) throw new Error('The Ads Manager account or reporting level changed.');
    };
    Promise.resolve().then(async () => {
      guard();
      const { columnPresetManager } = await chrome.storage.sync.get({ columnPresetManager: true });
      if (!columnPresetManager) throw new Error('Column Preset Manager is disabled.');
      if (message.action === 'columns:save') {
        const presetName = typeof message.name === 'string' ? message.name.trim() : '';
        if (!presetName || presetName.length > 100 || !verifiedLayout || verifiedLayout.token !== message.token ||
            verifiedLayout.accountId !== message.accountId || verifiedLayout.level !== message.level ||
            Date.now() > verifiedLayout.expires) throw new Error('Verify the destination layout before saving a native preset.');
        const result = await saveNative(presetName, verifiedLayout.fingerprint, guard);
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
      const snapshot = read(root);
      if (message.action === 'columns:inspect') return { selected: snapshot.selected.map(plain), presetName };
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
      const result = await apply(root, plan, guard);
      if (result.verified) {
        verifiedLayout = { token: crypto.randomUUID(), accountId: message.accountId, level: message.level,
          expires: Date.now() + 300000, fingerprint: fingerprint(result.applied) };
        result.saveToken = verifiedLayout.token;
      }
      return { ...result, missing: plan.missing, manual: plan.manual };
    }).finally(() => { transferring = false; })
      .then((result) => respond({ ok: true, result }), (error) => respond({ ok: false, error: error.message }));
    return true;
  });
})();
