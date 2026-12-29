import { draftColumns, parseColumnList, metricType, reportingContext, reportingUrl, resolveColumns, sameReportingContext, verifyColumns } from '../features/column-engine.js';
import { DISCOVERY_KEY, readLibrary } from '../features/preset-library.js';
import { customizeIsOpen, discoverMetrics, inspectSelectedForVerification, renderedHeaders, selectNativeCustomMetrics, untilDom } from './column-dom.js';

const COLUMN_STORAGE = 'ads_manager_custom_column_preset';

function setMirror(value) {
  if (value === null) localStorage.removeItem(COLUMN_STORAGE);
  else localStorage.setItem(COLUMN_STORAGE, value);
}

// Some accounts ignore an in-page address change. Loading the same address makes Meta read it.
function reloadAt(url) {
  history.replaceState(history.state, '', url);
  location.reload();
}

function moveWithinPage(url) {
  if (location.href === url) return;
  history.replaceState(history.state, '', url);
  window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
}

export function createColumnController(report) {
  let busy = false;
  let reviewed;
  let active;
  let disabled = false;

  async function session(record) {
    const response = await chrome.runtime.sendMessage({ action: 'columnViewSession', record });
    if (!response?.ok) throw new Error(response?.error || 'Could not store reporting recovery state.');
    return response.result;
  }

  const guardFor = (context) => () => {
    if (disabled) throw new Error('Column Preset Manager is disabled.');
    if (!sameReportingContext(context, reportingContext(location.href))) throw new Error('The Ads Manager account or reporting level changed.');
  };

  function run(context, action) {
    if (busy) return Promise.reject(new Error('A column operation is already running.'));
    const guard = guardFor(context);
    busy = true;
    return Promise.resolve().then(() => { guard(); return action(guard); }).finally(() => { busy = false; });
  }

  async function check(ready, guard) {
    let headers = renderedHeaders();
    let latest = verifyColumns(ready, headers);
    // A rendered table can verify plain labels. Native selected rows are needed for hidden columns and breakdown settings.
    if (!ready.some(({ configuration }) => configuration)) {
      const match = await untilDom(() => {
        headers = renderedHeaders();
        latest = verifyColumns(ready, headers);
        return latest.verified ? latest : null;
      }, guard, 2600);
      if (match) return match;
    }
    try {
      headers = renderedHeaders();
      latest = verifyColumns(ready, headers);
      const selected = await inspectSelectedForVerification(guard);
      if (selected) return verifyColumns(ready, selected, headers);
    } catch { guard(); }
    return latest;
  }

  function statePreserved(record) {
    const proposed = new URL(record.after);
    const current = new URL(location.href);
    const keys = new Set(proposed.searchParams.keys());
    keys.delete('columns');
    return current.origin === proposed.origin && current.pathname === proposed.pathname && current.hash === proposed.hash &&
      [...keys].every((key) => JSON.stringify(current.searchParams.getAll(key)) === JSON.stringify(proposed.searchParams.getAll(key)));
  }

  async function finalize(record, guard, result) {
    guard();
    const intact = statePreserved(record);
    const verified = result.verified && intact && !record.skipped.length;
    const recovery = { ...record, phase: verified ? 'verified' : 'review', actualVerified: result.verified && intact, after: location.href };
    await session(recovery);
    active = recovery.actualVerified ? recovery : null;
    const summary = { status: verified ? 'verified' : 'review', ...result, skipped: record.skipped,
      message: verified ? `${record.name} applied and verified.` : !intact ? 'Ads Manager changed reporting state while opening the preset. Use Undo to restore it.' : result.verified ?
        `${record.name} opened with ${result.observed.length} verified columns. Review the omitted columns.` :
        `${record.name} needs review. ${result.observed.length ? `Meta shows: ${result.observed.slice(0, 12).join(', ')}${result.observed.length > 12 ? '…' : ''}.` :
          'Meta’s columns could not be read.'}`, canUndo: true };
    report(summary);
    return summary;
  }

  async function prepare(preset, context) {
    return run(context, async (guard) => {
      const href = location.href;
      const { [DISCOVERY_KEY]: cache = {} } = await chrome.storage.local.get(DISCOVERY_KEY);
      let metrics = (cache[`${context.accountId}:${context.level}`]?.metrics || []).filter((row) => !row.previous);
      let plan = resolveColumns(preset, context, metrics);
      if (plan.skipped.length || preset.columns.some((row) => ['custom', 'conversion'].includes(metricType(row.id || row)))) {
        try { metrics = (await discoverMetrics(context, guard)).metrics; }
        catch { guard(); }
        plan = resolveColumns(preset, context, metrics);
      }
      guard();
      if (location.href !== href) throw new Error('The reporting view changed while checking compatibility.');
      reviewed = { token: crypto.randomUUID(), context, href, plan, preset, expires: Date.now() + 300000 };
      return { token: reviewed.token, ready: plan.ready.map(({ label }) => label), skipped: plan.skipped };
    });
  }

  async function apply(token, allowPartial) {
    const proposal = reviewed;
    if (!proposal || proposal.token !== token || Date.now() > proposal.expires || proposal.href !== location.href) {
      throw new Error('Review this preset again before applying.');
    }
    return run(proposal.context, async (guard) => {
      const { ready, skipped } = proposal.plan;
      if (!ready.length) throw new Error('No compatible columns could be verified.');
      if (skipped.length && !allowPartial) throw new Error('Confirm the compatible subset before applying.');
      if (customizeIsOpen()) throw new Error('Close Meta’s Customize Columns dialog before applying.');
      reviewed = null;
      const before = location.href;
      const after = reportingUrl(before, ready.map(({ id }) => id));
      let mirror;
      try {
        // Account-specific identifiers stay in the guarded URL. The origin-wide mirror is for standard columns.
        if (ready.every(({ id }) => metricType(id) === 'native')) mirror = {
          before: localStorage.getItem(COLUMN_STORAGE), after: JSON.stringify([...new Set([...ready.map(({ id }) => id), 'recommendations_guidance'])]),
        };
      } catch { /* The URL still works when Meta origin storage is unavailable. */ }
      const record = { phase: 'navigating', presetId: proposal.preset.id, name: proposal.preset.name,
        before, after, ready, skipped, mirror, startedAt: Date.now() };
      await session(record);
      guard();
      if (location.href !== before) throw new Error('The reporting view changed before applying.');
      try {
        if (mirror && localStorage.getItem(COLUMN_STORAGE) === mirror.before) setMirror(mirror.after);
      } catch { /* Preserve the URL path. */ }
      try { moveWithinPage(after); }
      catch {
        if (mirror && localStorage.getItem(COLUMN_STORAGE) === mirror.after) setMirror(mirror.before);
        await session(null);
        throw new Error('Ads Manager blocked the in-page reporting update.');
      }
      const result = await check(ready, guard);
      // Unconfirmed breakdown options are not fixed by loading the page again.
      const onlyOptions = result.missing.length > 0 && result.missing.length === result.configurationUnverified.length;
      if (result.verified || onlyOptions) return finalize(record, guard, result);
      guard();
      await session({ ...record, reloaded: true, startedAt: Date.now() });
      guard();
      reloadAt(after);
      const summary = { status: 'reloading', message: `Reloading Ads Manager to open ${record.name}…` };
      report(summary);
      return summary;
    });
  }

  async function stageCustom(token) {
    const proposal = reviewed;
    if (!proposal || proposal.token !== token || Date.now() > proposal.expires || proposal.href !== location.href) {
      throw new Error('Review this preset again before selecting its custom metrics.');
    }
    return run(proposal.context, async (guard) => {
      const names = proposal.plan.skipped.filter(({ nativeSelection }) => nativeSelection).map(({ label }) => label);
      if (!names.length) throw new Error('There are no uniquely matched custom metrics to select.');
      await selectNativeCustomMetrics(names, guard);
      reviewed = null;
    });
  }

  async function resume(context) {
    if (!context || busy || disabled) return;
    const record = await session();
    if (!record || !sameReportingContext(context, reportingContext(record.after))) return;
    if (record.phase !== 'navigating') {
      active = record.actualVerified ? record : null;
      return;
    }
    if (Date.now() - record.startedAt > 60000) {
      await session(null);
      return;
    }
    await run(context, async (guard) => {
      // Ads Manager renders its toolbar and table well after the document loads.
      await untilDom(() => document.getElementById('adops-column-presets') && renderedHeaders().length, guard, 30000);
      return finalize(record, guard, await check(record.ready, guard));
    });
  }

  async function undo(context) {
    return run(context, async (guard) => {
      const record = await session();
      if (!record || location.href !== record.after || !sameReportingContext(context, reportingContext(record.before))) {
        throw new Error('The reporting view changed. Undo is available only on the view this extension opened.');
      }
      guard();
      active = null;
      if (record.mirror) {
        try { if (localStorage.getItem(COLUMN_STORAGE) === record.mirror.after) setMirror(record.mirror.before); } catch { /* Cross-tab changes take priority. */ }
      }
      if (!record.reloaded) moveWithinPage(record.before);
      await session(null);
      if (record.reloaded) reloadAt(record.before);
      return { status: 'restored', message: 'Previous reporting view restored.' };
    });
  }

  function activePreset(library, context) {
    if (active && location.href === active.after && library.presets.some(({ id }) => id === active.presetId)) return active.presetId;
    const raw = new URL(location.href).searchParams.get('columns');
    if (!raw || !context) return '';
    let current;
    try { current = parseColumnList(raw); } catch { return ''; }
    const matches = library.presets.filter((preset) => {
      if (preset.levels.length && !preset.levels.includes(context.level)) return false;
      const columns = preset.columns.map(({ id }) => id);
      if (columns.some((id) => metricType(id) === 'unsupported')) return false;
      if (!columns.includes('name')) columns.unshift('name');
      return JSON.stringify(columns) === JSON.stringify(current);
    });
    return matches.length === 1 ? matches[0].id : '';
  }

  return { prepare, apply, stageCustom, resume, undo, activePreset, enabled(value) { disabled = !value; },
    discover: (context) => run(context, (guard) => discoverMetrics(context, guard)),
    capture: (context) => run(context, async (guard) => {
      const href = location.href;
      const rows = await inspectSelectedForVerification(guard, { capture: true });
      guard();
      if (!rows?.length || location.href !== href) throw new Error('The full column order could not be verified. Open Customize Columns and retry once the selected list has loaded.');
      return draftColumns(rows, context.level, href);
    }),
    async prepareSaved(id, context) {
      const { presets } = await readLibrary();
      const preset = presets.find((entry) => entry.id === id);
      if (!preset) throw new Error('This preset was removed. Refresh the library.');
      return prepare(preset, context);
    } };
}
