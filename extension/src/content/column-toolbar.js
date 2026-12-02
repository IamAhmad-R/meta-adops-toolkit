import { reportingContext } from '../features/column-engine.js';
import { DESK_DEFAULTS, DESK_PREFS, LIBRARY_KEY, cleanPreset, readLibrary } from '../features/preset-library.js';
import { accountLabel, nativePresetLabel, toolbarAnchors } from './column-dom.js';
import { createColumnController } from './column-controller.js';
import { createReportingDesk } from './column-desk.js';
import { enableMousePan, reportingScroller } from './reporting-scroll.js';

const ID = 'adops-column-presets';
const TAG = 'columnPresets:';
const SETTINGS = chrome.runtime.getURL('ui/options.html');
const BUDGET = chrome.runtime.getURL('ui/account-tools.html');
const glyphs = { chart: 'M4 19V9m8 10V4m8 15v-7', layout: 'M3 4h18v16H3zM9 4v16', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  trend: 'm3 17 6-6 4 4 8-9m-5 0h5v5', video: 'M3 5h18v14H3zM10 9l5 3-5 3z', activity: 'M3 12h4l3-7 4 14 3-7h4',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3 2', budget: 'M3 6h18v12H3zM7 12h10',
  chevron: 'm6 9 6 6 6-6', saved: 'm12 3 2.6 5.6 6.2.8-4.5 4.4 1.1 6.2-5.4-3-5.4 3 1.1-6.2-4.5-4.4 6.2-.8z',
  capture: 'M5 8V5h3m8 0h3v3m0 8v3h-3m-8 0H5v-3m3-4h8' };

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', glyphs[name] || glyphs.chart);
  svg.append(path);
  return svg;
}

export function startColumnToolbar() {
  let host;
  let anchors;
  let library;
  let theme = 'system';
  let enabled = false;
  let menu;
  let trigger;
  let rows;
  let feedback;
  let notification;
  let pending;
  let observer;
  let delayed;
  let epoch = 0;
  let observedRoot;
  let stopped = false;
  let desk;
  let preferences = DESK_DEFAULTS;
  let stopPan;
  const current = () => reportingContext(location.href);
  const controller = createColumnController(showResult);

  function clear() {
    host?.remove();
    host = null;
    anchors = null;
    desk = null;
  }

  function button(value, className, onClick) {
    const element = node('button', value, className);
    element.type = 'button';
    element.addEventListener('click', onClick);
    return element;
  }

  function showResult(result) {
    if (!notification?.isConnected) return;
    notification.replaceChildren(node('span', result.message));
    const checkedConfiguration = new Set(result.configurationUnverified);
    const lines = [...(result.skipped || []).map(({ label, reason }) => `${label} — ${reason}`),
      ...(result.missing || []).map((label) => `${label} — ${checkedConfiguration.has(label)
        ? 'column found, but the saved breakdown options could not be verified.' : 'could not verify after opening.'}`)];
    if (lines.length) {
      const details = node('details');
      details.append(node('summary', 'Review columns'));
      const list = node('ul');
      list.append(...lines.map((line) => node('li', line)));
      details.append(list);
      notification.append(details);
    }
    if (result.canUndo) notification.append(button('Undo', 'small', () =>
      controller.undo(current()).then(showResult, fail)));
    notification.append(button('Dismiss', 'small', () => notification.hidePopover()));
    if (!notification.matches(':popover-open')) notification.showPopover();
    renderMenu();
  }

  function fail(error) { showResult({ message: error.message }); }

  function closeMenu(restoreFocus = false) {
    if (menu?.matches(':popover-open')) menu.hidePopover();
    trigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger?.focus();
  }

  function positionMenu() {
    if (!menu?.matches(':popover-open')) return;
    const anchor = trigger.getBoundingClientRect();
    const width = Math.min(460, window.innerWidth - 24);
    const below = window.innerHeight - anchor.bottom - 12;
    const above = anchor.top - 12;
    const top = below >= 260 || below >= above;
    menu.style.width = `${width}px`;
    menu.style.maxHeight = `${Math.max(72, Math.min(580, top ? below : above - 6))}px`;
    menu.style.left = `${Math.min(Math.max(12, anchor.left), window.innerWidth - width - 12)}px`;
    menu.style.top = top ? `${anchor.bottom + 6}px` : 'auto';
    menu.style.bottom = top ? 'auto' : `${window.innerHeight - anchor.top + 6}px`;
  }

  async function apply(result, partial, fromDesk = false) {
    pending = true;
    setProgress('Applying columns…');
    if (fromDesk) desk?.progress('Applying columns…');
    try {
      const applied = await controller.apply(result.token, partial);
      if (applied.status === 'verified' || applied.verified) closeMenu();
      if (fromDesk) desk?.progress(applied.message);
    } catch (error) { if (fromDesk) desk?.progress(error.message); fail(error); }
    finally { pending = false; setProgress(''); }
  }

  function setProgress(message) {
    if (!feedback) return;
    menu.removeAttribute('data-review');
    feedback.replaceChildren();
    if (message) feedback.append(node('p', message, 'message'));
    for (const row of rows.querySelectorAll('button')) row.disabled = Boolean(pending);
    trigger?.setAttribute('aria-busy', String(Boolean(pending)));
  }

  async function selectPreset(preset, fromDesk = false, sourceButton) {
    if (pending) return;
    pending = true;
    setProgress('Checking columns…');
    if (fromDesk) desk?.progress('Checking columns…');
    let result;
    try { result = await controller.prepareSaved(preset.id, current()); }
    catch (error) { if (fromDesk) desk?.progress(error.message); fail(error); }
    finally { pending = false; setProgress(''); }
    if (!result) return;
    if (!result.skipped.length) return apply(result, false, fromDesk);
    if (fromDesk) return desk?.confirmPreview(result, () => apply(result, true, true));
    if (!menu.matches(':popover-open')) return;
    const scroll = rows.scrollTop;
    const detail = node('ul', '', 'omissions');
    detail.tabIndex = 0;
    detail.setAttribute('aria-label', 'Columns that need review');
    detail.append(...result.skipped.map(({ label, reason }) => node('li', `${label} — ${reason}`)));
    const actions = node('div', '', 'review-actions');
    if (result.ready.length) actions.append(button(`Apply ${result.ready.length} compatible columns`, 'small', () => apply(result, true)));
    const nativeCount = result.skipped.filter(({ nativeSelection }) => nativeSelection).length;
    if (nativeCount) actions.append(button(`Select ${nativeCount} in Meta’s picker`, 'small', async () => {
      if (pending) return;
      pending = true;
      setProgress('Selecting custom metrics…');
      closeMenu();
      try { await controller.stageCustom(result.token); }
      catch (error) { fail(error); }
      finally { pending = false; setProgress(''); }
    }));
    actions.append(button('Cancel', 'small', () => {
      setProgress('');
      rows.scrollTop = scroll;
      (sourceButton?.isConnected ? sourceButton : trigger).focus({ preventScroll: true });
    }));
    feedback.append(node('p', 'Review columns before applying.', 'message'), detail, actions);
    menu.setAttribute('data-review', '');
    actions.querySelector('button').focus({ preventScroll: true });
  }

  function renderMenu() {
    if (!rows || !library) return;
    const active = controller.activePreset(library, current());
    const scroll = rows.scrollTop;
    const layout = [];
    const capture = button('', 'capture-quick', async () => {
      if (pending) return;
      pending = true;
      closeMenu();
      try { await desk?.open(); await desk?.capture(); }
      catch (error) { desk?.progress(error.message); }
      finally { pending = false; setProgress(''); }
    });
    capture.disabled = Boolean(pending);
    capture.append(icon('capture'), node('span', 'Capture current column view'));
    layout.push(capture);
    function appendGroup(title, presets, saved = false) {
      if (!presets.length) return;
      const group = node('section', '', 'group');
      group.append(node('h2', title));
      for (const preset of presets) {
        const item = button('', 'preset', (event) => selectPreset(preset, false, event.currentTarget));
        const name = node('span', '', 'info');
        name.append(node('strong', preset.name), node('span', preset.description, 'description'));
        item.append(icon(saved ? 'saved' : preset.icon), name, node('span', `${preset.columns.length} cols`, 'count'));
        item.disabled = Boolean(pending);
        if (active === preset.id) item.setAttribute('aria-current', 'true');
        group.append(item);
      }
      layout.push(group);
    }
    const enabledPresets = library.presets.filter((preset) => preset.enabled);
    appendGroup('Saved views', enabledPresets.filter((preset) => preset.origin !== 'default'), true);
    for (const category of library.categories) {
      appendGroup(category.name, enabledPresets.filter((preset) => preset.origin === 'default' && preset.category === category.id));
    }
    rows.replaceChildren(...layout);
    rows.scrollTop = scroll;
  }

  function openMenu() {
    renderMenu();
    setProgress('');
    menu.showPopover();
    trigger.setAttribute('aria-expanded', 'true');
    positionMenu();
    const native = nativePresetLabel();
    menu.querySelector('.current').textContent = native ? `Meta view: ${native}` : '';
    rows.querySelector('button[aria-current],.preset,.capture-quick')?.focus({ preventScroll: true });
  }

  function mount(found) {
    clear();
    // Meta can clone a toolbar wrapper before discarding its original subtree.
    for (const copy of found.row.querySelectorAll('#' + ID)) copy.remove();
    anchors = found;
    host = node('span');
    host.id = ID;
    host.dataset.theme = theme;
    // An inline child preserves the placement and alignment of the surrounding toolbar.
    host.style.cssText = 'display:inline-flex;align-items:center;flex:none;align-self:center;margin-inline:4px';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = node('link');
    style.rel = 'stylesheet';
    style.href = chrome.runtime.getURL('ui/column-toolbar.css');
    trigger = button('', 'trigger', () => menu.matches(':popover-open') ? closeMenu(true) : openMenu());
    trigger.style.height = `${Math.round(found.columns.getBoundingClientRect().height)}px`;
    trigger.setAttribute('aria-controls', 'preset-menu');
    trigger.setAttribute('aria-expanded', 'false');
    const chevron = icon('chevron');
    chevron.classList.add('chevron');
    trigger.append(icon('chart'), node('span', 'Column Presets'), chevron);
    menu = node('section', '', 'menu');
    menu.id = 'preset-menu';
    menu.setAttribute('popover', 'manual');
    menu.setAttribute('aria-label', 'Reporting presets');
    rows = node('div', '', 'rows');
    feedback = node('div', '', 'feedback');
    feedback.setAttribute('aria-live', 'polite');
    const manage = button('Open Reporting Desk', 'manage', () => {
      closeMenu();
      desk?.open().catch(fail);
    });
    menu.append(node('div', '', 'current'), feedback, rows, manage);
    menu.addEventListener('keydown', (event) => {
      if (menu.hasAttribute('data-review')) return;
      if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const items = [...menu.querySelectorAll('button:not(:disabled)')];
      if (!items.length) return;
      event.preventDefault();
      const at = items.indexOf(shadow.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
        (at + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
      items[next]?.focus();
    });
    notification = node('div', '', 'notice');
    notification.setAttribute('popover', 'manual');
    notification.setAttribute('role', 'status');
    shadow.append(style, trigger, menu, notification);
    desk = createReportingDesk({ shadow, controller, context: current, getLibrary: () => library,
      selectPreset: (preset) => selectPreset(preset, true), report: showResult });
    desk.launcher.setAttribute('aria-label', 'Reporting desk');
    desk.launcher.title = 'Reporting desk';
    desk.launcher.replaceChildren(icon('chart'));
    desk.preferences(preferences);
    enableMousePan(rows, () => rows, 'y');
    found.right.before(host);
  }

  function refresh() {
    if (stopped) return;
    if (!enabled || !current()) { clear(); return; }
    if (host?.isConnected && anchors?.columns?.isConnected && anchors?.breakdown?.isConnected && host.nextElementSibling === anchors.right) return;
    const found = toolbarAnchors();
    if (found) mount(found);
    else clear();
  }

  function schedule() {
    if (stopped || delayed) return;
    delayed = setTimeout(() => { delayed = null; refresh(); watch(); }, 100);
  }

  function watch() {
    const root = document.getElementById('ads_pe_container') || document.querySelector('main,[role="main"]');
    if (root === observedRoot && observer) return;
    observer?.disconnect();
    observedRoot = root;
    observer = new MutationObserver(() => {
      if (enabled && (!host?.isConnected || !anchors?.columns?.isConnected || !anchors?.breakdown?.isConnected ||
          host.nextElementSibling !== anchors.right)) schedule();
    });
    if (root) {
      observer.observe(root, { childList: true, subtree: true });
      if (root.parentNode) observer.observe(root.parentNode, { childList: true });
    } else {
      // Observe only top-level insertion while Meta's app root is starting.
      observer.observe(document.body, { childList: true });
    }
  }

  async function readState() {
    const version = ++epoch;
    const [next, features, appearance] = await Promise.all([readLibrary(), chrome.storage.sync.get({ columnPresetManager: true }),
      chrome.storage.local.get({ adLibraryTheme: 'system', [DESK_PREFS]: DESK_DEFAULTS })]);
    if (version !== epoch || stopped) return;
    library = next;
    enabled = features.columnPresetManager;
    controller.enabled(enabled);
    theme = appearance.adLibraryTheme;
    preferences = { ...DESK_DEFAULTS, ...appearance[DESK_PREFS] };
    stopPan?.();
    stopPan = enabled && preferences.dragTable ? enableMousePan(document, (event) => current() && reportingScroller(event), 'x') : null;
    desk?.preferences(preferences);
    if (host) host.dataset.theme = theme;
    refresh();
    renderMenu();
  }

  function route() { closeMenu(); schedule(); }
  function outside(event) {
    if (!host) return;
    const path = event.composedPath();
    if (!path.includes(host)) closeMenu();
    if (desk?.panel.matches(':popover-open') && !path.includes(desk.panel) && !path.includes(desk.launcher)) desk.close(false);
  }
  function scrollPanel(event) {
    if (!host || event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const path = event.composedPath();
    if (!path.includes(host)) return;
    const pane = path.find((node) => node instanceof Element &&
      node.matches('.desk-main,.desk-picker .desk-groups,.rows,.omissions,.notice ul') &&
      node.scrollHeight > node.clientHeight &&
      (event.deltaY < 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1));
    if (!pane) return;
    // Ads Manager handles wheel input on the document. Keep input over our own panels here.
    event.stopPropagation();
    if (!event.cancelable) return;
    event.preventDefault();
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? pane.clientHeight :
      event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    pane.scrollTop += event.deltaY * unit;
  }
  function escape(event) {
    if (event.key !== 'Escape') return;
    if (menu?.matches(':popover-open')) { event.stopPropagation(); closeMenu(true); }
    else if (desk?.panel.matches(':popover-open')) { event.stopPropagation(); desk.close(); }
  }
  function changed(changes, area) {
    if (area === 'local' && changes[LIBRARY_KEY]?.newValue?.version === 2 && library) {
      library = changes[LIBRARY_KEY].newValue;
      renderMenu();
      desk?.render();
    }
    if (area === 'local' && (changes[LIBRARY_KEY] && !changes[LIBRARY_KEY].newValue || changes.adLibraryTheme || changes[DESK_PREFS]) ||
        area === 'sync' && changes.columnPresetManager) {
      readState().catch(fail);
    }
  }

  function messages(message, sender, respond) {
    const page = sender.url?.split(/[?#]/, 1)[0];
    if (sender.id !== chrome.runtime.id || page !== SETTINGS && !(page === BUDGET && message?.action === TAG + 'account') ||
        !message?.action?.startsWith(TAG)) return false;
    const context = current();
    if (!context || context.accountId !== message.accountId || context.level !== message.level) {
      respond({ ok: false, error: 'The destination account or reporting level changed.' });
      return false;
    }
    if (message.action === TAG + 'account') { respond({ ok: true, result: accountLabel(context.accountId) }); return false; }
    const actions = {
      discover: () => controller.discover(context),
      preview: async () => {
        const { categories } = await readLibrary();
        return controller.prepare(cleanPreset(message.preset, categories), context);
      },
      apply: () => controller.apply(message.token, message.allowPartial === true),
      undo: () => controller.undo(context),
    };
    const action = message.action.slice(TAG.length);
    if (!Object.hasOwn(actions, action)) return false;
    Promise.resolve().then(() => {
      if (!enabled) throw new Error('Column Preset Manager is disabled.');
      return actions[action]();
    }).then((result) => respond({ ok: true, result }), (error) => respond({ ok: false, error: error.message }));
    return true;
  }

  chrome.runtime.onMessage.addListener(messages);
  chrome.storage.onChanged.addListener(changed);
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', escape, true);
  window.addEventListener('resize', positionMenu);
  window.addEventListener('wheel', scrollPanel, { capture: true, passive: false });
  window.addEventListener('scroll', positionMenu, true);
  window.addEventListener('popstate', route);
  window.navigation?.addEventListener('currententrychange', route);
  function cleanup(event) {
    if (event.persisted) return;
    stopped = true;
    clearTimeout(delayed);
    observer?.disconnect();
    chrome.runtime.onMessage.removeListener(messages);
    chrome.storage.onChanged.removeListener(changed);
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', escape, true);
    window.removeEventListener('resize', positionMenu);
    window.removeEventListener('wheel', scrollPanel, true);
    window.removeEventListener('scroll', positionMenu, true);
    window.removeEventListener('popstate', route);
    window.navigation?.removeEventListener('currententrychange', route);
    window.removeEventListener('pagehide', cleanup);
    stopPan?.();
    clear();
  }
  window.addEventListener('pagehide', cleanup);
  watch();
  readState().then(() => { if (enabled) return controller.resume(current()); }).catch(fail);
}
