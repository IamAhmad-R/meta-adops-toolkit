import { destinationShade, destinationShadeScale } from '../src/analytics/destination-shades.js';
import { copyText } from '../src/lib/csv.js';
import { DESTINATION_TYPES, destinationTypeLabel } from '../src/analytics/destinations.js';
import { squarify } from '../src/analytics/treemap.js';
import { chartPercent, rankList } from './analytics-charts.js';
import { element as el } from './research-panel.js';

const number = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const displayDate = (value) => value ? date.format(new Date(value)) : 'Unavailable';
const labelFor = (group) => group.name || group.hostname;
const typeFor = (group) => group.types.values().next().value;

export function destinationVisualization({ total, unavailable, searchLabel, drill, link, notice, preferences }) {
  const section = el('details', null, { class: 'surface destination-ranking-chart', open: '' });
  const summary = el('summary');
  summary.append(el('h2', 'Most promoted destinations'));
  const content = el('div', null, { class: 'destination-viz' });
  const tools = el('div', null, { class: 'destination-viz-tools' });
  const modes = el('div', null, { class: 'chart-switch', role: 'group', 'aria-label': 'Destination visualization' });
  const limits = el('div', null, { class: 'chart-switch', role: 'group', 'aria-label': 'Destination display limit' });
  const coverage = el('p', null, { role: 'status', class: 'destination-viz-coverage' });
  const controls = el('div', null, { class: 'destination-viz-controls', role: 'group', 'aria-label': 'Treemap view controls' });
  const zoomReadout = el('output', '100%', { 'aria-label': 'Treemap zoom' });
  const empty = el('p', 'No captured URLs match these destination filters.', { class: 'muted' });
  const viz = el('div', null, { class: 'destination-map-layout' });
  const viewport = el('div', null, { class: 'destination-map-scroll', role: 'region', 'aria-label': 'Destination treemap. Scroll to pan.', tabindex: 0 });
  const map = el('div', null, { class: 'destination-map' });
  const details = el('section', null, { class: 'destination-map-detail', popover: 'auto',
    id: 'destination-map-detail', role: 'dialog', 'aria-label': 'Destination details' });
  const tooltip = el('div', null, { class: 'destination-map-hover', popover: 'manual', id: 'destination-map-tooltip', role: 'tooltip' });
  const inspectSearch = el('input', null, { type: 'search', placeholder: 'Name or URL', 'aria-label': 'Find a destination to inspect' });
  const inspect = el('select', null, { 'aria-label': 'Inspect any destination' });
  const info = el('div', null, { class: 'destination-map-tooltip' });
  const detailActions = el('div', null, { class: 'destination-map-actions' });
  const legend = el('ul', null, { class: 'destination-type-legend', 'aria-label': 'Inferred page types' });
  const shadeLegend = el('div', null, { class: 'destination-shade-legend', 'aria-label': 'Ad count shade scale' });
  const legends = el('div', null, { class: 'destination-legends' });
  legends.append(legend, shadeLegend);
  const ranking = el('div', null, { class: 'destination-viz-ranking' });
  const dialog = el('dialog', null, { class: 'destination-viz-dialog', 'aria-label': 'Expanded destination visualization' });

  let { mode, limit } = preferences;
  let zoom = 1;
  let groups = [];
  let displayed = [];
  let tiles = [];
  let selected;
  let focusIndex = 0;
  let layoutWidth = 0;
  let layoutHeight = 0;
  let tooltipTarget;

  function button(text, onClick, attributes = {}) {
    const node = el('button', text, { type: 'button', ...attributes });
    node.onclick = onClick;
    return node;
  }

  const modeButtons = new Map([['map', 'Treemap'], ['ranking', 'Ranking']].map(([key, text]) => [key, button(text, () => {
    preferences.mode = mode = key;
    render();
  })]));
  const limitButtons = new Map([10, 25, 50, 100, Infinity].map((amount) => [amount, button(Number.isFinite(amount) ? `Top ${amount}` : 'All', () => {
    preferences.limit = limit = amount;
    render();
  })]));

  function expand() {
    if (dialog.open) { dialog.close(); return; }
    hideTooltip();
    if (details.matches(':popover-open')) details.hidePopover();
    dialog.append(content);
    expandButton.textContent = 'Exit expanded view';
    dialog.showModal();
    expandButton.focus();
  }

  const expandButton = button('Expand', expand);
  dialog.addEventListener('close', () => {
    hideTooltip();
    if (details.matches(':popover-open')) details.hidePopover();
    section.insertBefore(content, dialog);
    expandButton.textContent = 'Expand';
    expandButton.focus({ preventScroll: true });
  });
  const zoomOut = button('−', () => setZoom(zoom - 0.5), { 'aria-label': 'Zoom out' });
  const zoomIn = button('+', () => setZoom(zoom + 0.5), { 'aria-label': 'Zoom in' });
  const reset = button('Reset zoom', () => setZoom(1));
  const pan = el('div', null, { class: 'destination-pan', role: 'group', 'aria-label': 'Pan treemap', hidden: '' });
  for (const [glyph, name, x, y] of [['←', 'left', -1, 0], ['↑', 'up', 0, -1], ['↓', 'down', 0, 1], ['→', 'right', 1, 0]]) {
    pan.append(button(glyph, () => viewport.scrollBy(x * viewport.clientWidth / 2, y * viewport.clientHeight / 2),
      { 'aria-label': `Pan ${name}` }));
  }
  const openDetails = button('Destination details', () => {
    hideTooltip();
    if (details.matches(':popover-open')) { details.hidePopover(); return; }
    inspectSearch.value = '';
    fillInspector();
    details.showPopover();
    inspectSearch.focus({ preventScroll: true });
  }, { 'aria-controls': details.id, 'aria-expanded': 'false' });
  const dismissDetails = button('Close details', closeDetails);
  function closeDetails() {
    details.hidePopover();
    openDetails.focus({ preventScroll: true });
  }
  details.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    closeDetails();
  });
  details.addEventListener('toggle', () => {
    openDetails.setAttribute('aria-expanded', details.matches(':popover-open'));
  });
  controls.append(openDetails, expandButton, zoomOut, zoomReadout, zoomIn, reset, pan);
  modes.append(...modeButtons.values());
  limits.append(...limitButtons.values());
  tools.append(modes, limits, controls);
  details.append(inspectSearch, inspect, info, detailActions, dismissDetails);
  viewport.append(map);
  viz.append(viewport);
  content.append(tools, coverage, empty, viz, legends, ranking, details, tooltip);
  section.append(summary, content, dialog);

  // Keep one shared search available when the visualization is collapsed.
  // Move the same control into the modal where the rest of the chart goes.
  const searchHome = el('div', null, { class: 'destination-viz-search' });
  searchHome.append(searchLabel);
  expandButton.addEventListener('click', () => {
    if (dialog.open) content.insertBefore(searchLabel, coverage);
  });
  dialog.addEventListener('close', () => searchHome.append(searchLabel));

  function groupFacts(group) {
    const facts = el('dl');
    for (const [term, value] of [
      ['Page type', destinationTypeLabel(group)], ['Associated ads', number.format(group.entries.length)],
      ['Share of matching ads', chartPercent(group.entries.length, total)], ['Reported active', number.format(group.active)],
      ['Active 30+ days', number.format(group.active30)], ['Active 90+ days', number.format(group.active90)],
      ['Verified advertisers', number.format(group.pages.size)], ['Oldest reported launch', displayDate(group.oldest)],
      ['Newest reported launch', displayDate(group.newest)],
    ]) facts.append(el('dt', term), el('dd', value));
    return [el('strong', labelFor(group)), el('p', group.key), facts];
  }

  function inspectGroup(group) {
    if (!group || selected === group) return;
    selected = group;
    inspect.value = group.key;
    info.replaceChildren(...groupFacts(group));
    detailActions.replaceChildren(link(group.key, 'Open destination'),
      button('Copy URL', async () => {
        const copied = await copyText(group.key);
        notice(copied ? 'Normalized destination URL copied.' : 'Clipboard access was unavailable.', copied ? undefined : 'error');
      }), button('Show ads', () => openGallery(group)));
  }

  function hideTooltip() {
    tooltipTarget?.removeAttribute('aria-describedby');
    tooltipTarget = undefined;
    if (tooltip.matches(':popover-open')) tooltip.hidePopover();
  }

  function showTooltip(group, target, pointer) {
    inspectGroup(group);
    if (details.matches(':popover-open')) return;
    hideTooltip();
    tooltip.replaceChildren(...groupFacts(group));
    tooltip.showPopover();
    const anchor = target.getBoundingClientRect();
    const { width, height } = tooltip.getBoundingClientRect();
    const x = pointer?.clientX ?? Math.min(anchor.right, innerWidth);
    const y = pointer?.clientY ?? Math.max(anchor.top, 0);
    tooltip.style.left = Math.max(8, Math.min(x + 12, innerWidth - width - 8)) + 'px';
    tooltip.style.top = Math.max(8, Math.min(y + 12, innerHeight - height - 8)) + 'px';
    tooltipTarget = target;
    target.setAttribute('aria-describedby', tooltip.id);
  }

  function fillInspector() {
    const term = inspectSearch.value.trim().toLowerCase();
    const matches = groups.filter((group) => !term || `${labelFor(group)} ${group.key}`.toLowerCase().includes(term));
    inspect.replaceChildren(...matches.map((group) => el('option', `${labelFor(group)} · ${group.path}`, { value: group.key })));
    inspect.disabled = !matches.length;
    if (matches.some(({ key }) => key === selected?.key)) inspect.value = selected.key;
    else if (matches.length) inspectGroup(matches[0]);
    else {
      info.textContent = 'No destinations match this search.';
      detailActions.replaceChildren();
      selected = undefined;
    }

  }

  function openGallery(group) {
    hideTooltip();
    if (details.matches(':popover-open')) details.hidePopover();
    if (dialog.open) dialog.close();
    drill(group);
  }

  inspectSearch.oninput = fillInspector;
  inspect.onchange = () => inspectGroup(groups.find(({ key }) => key === inspect.value));

  function setZoom(value) {
    hideTooltip();
    const next = Math.max(1, Math.min(4, value));
    const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / zoom;
    const centerY = (viewport.scrollTop + viewport.clientHeight / 2) / zoom;
    zoom = next;
    map.style.setProperty('--map-zoom', String(zoom));
    zoomReadout.value = `${Math.round(zoom * 100)}%`;
    zoomOut.disabled = zoom === 1;
    zoomIn.disabled = zoom === 4;
    reset.disabled = zoom === 1;
    pan.hidden = zoom === 1 || viz.hidden;
    viewport.scrollLeft = zoom === 1 ? 0 : centerX * zoom - viewport.clientWidth / 2;
    viewport.scrollTop = zoom === 1 ? 0 : centerY * zoom - viewport.clientHeight / 2;
    relabel();
  }

  function relabel(rectangles = tiles.map(({ rectangle }) => rectangle)) {
    tiles.forEach(({ tile }, index) => {
      const rectangle = rectangles[index];
      if (!rectangle) return;
      const width = rectangle.width * zoom;
      const height = rectangle.height * zoom;
      tile.dataset.size = width >= 140 && height >= 102 ? 'large' :
        width >= 82 && height >= 46 ? 'medium' : width >= 32 && height >= 20 ? 'small' : 'tiny';
    });
  }

  function layout() {
    layoutWidth = viewport.clientWidth;
    layoutHeight = viewport.clientHeight;
    if (!layoutWidth || !layoutHeight) return;
    map.style.setProperty('--map-height', layoutHeight + 'px');
    const rectangles = squarify(displayed.map(({ entries }) => entries.length), layoutWidth, layoutHeight);
    rectangles.forEach((rectangle, index) => {
      const tile = tiles[index].tile;
      tiles[index].rectangle = rectangle;
      tile.style.left = `${rectangle.x / layoutWidth * 100}%`;
      tile.style.top = `${rectangle.y / layoutHeight * 100}%`;
      tile.style.width = `${rectangle.width / layoutWidth * 100}%`;
      tile.style.height = `${rectangle.height / layoutHeight * 100}%`;
    });
    relabel(rectangles);
  }

  function setFocus(index) {
    tiles[focusIndex]?.control.setAttribute('tabindex', '-1');
    focusIndex = index;
    tiles[index].control.tabIndex = 0;
  }

  map.addEventListener('pointerover', (event) => {
    const tile = event.target.closest('[data-tile]');
    if (tile && !tile.contains(event.relatedTarget)) {
      const index = Number(tile.dataset.tile);
      showTooltip(displayed[index], tiles[index].control, event);
    }
  });
  map.addEventListener('pointerleave', hideTooltip);
  map.addEventListener('focusout', hideTooltip);
  viewport.addEventListener('scroll', hideTooltip, { passive: true });
  content.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && tooltip.matches(':popover-open')) hideTooltip();
  });
  map.addEventListener('focusin', (event) => {
    const index = Number(event.target.closest('[data-tile]')?.dataset.tile);
    if (!Number.isInteger(index)) return;
    setFocus(index);
    if (event.target.matches('.destination-tile-action')) showTooltip(displayed[index], event.target);
    else inspectGroup(displayed[index]);
  });
  map.addEventListener('click', (event) => {
    const control = event.target.closest('.destination-tile-action');
    if (control) openGallery(displayed[Number(control.parentElement.dataset.tile)]);
  });
  map.addEventListener('keydown', (event) => {
    if (!event.target.matches('.destination-tile-action')) return;
    if (event.key.toLowerCase() === 'i' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      openDetails.click();
      return;
    }
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step && !['Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const last = tiles.length - 1;
    const index = step ? Math.min(last, Math.max(0, focusIndex + step)) : event.key === 'Home' ? 0 : last;
    const { tile, control } = tiles[index];
    control.focus({ preventScroll: true });
    const mark = tile.getBoundingClientRect();
    const frame = viewport.getBoundingClientRect();
    viewport.scrollBy(Math.min(0, mark.left - frame.left) || Math.max(0, mark.right - frame.right),
      Math.min(0, mark.top - frame.top) || Math.max(0, mark.bottom - frame.bottom));
  });

  function render() {
    hideTooltip();
    for (const [key, node] of modeButtons) node.setAttribute('aria-pressed', key === mode);
    for (const [amount, node] of limitButtons) node.setAttribute('aria-pressed', amount === limit);
    const visible = groups.slice(0, limit);
    const covered = visible.reduce((sum, group) => sum + group.entries.length, 0);
    coverage.textContent = `Showing ${number.format(visible.length)} of ${number.format(groups.length)} destinations · ${number.format(covered)} of ${number.format(total)} matching ads (${chartPercent(covered, total)}) · ${number.format(unavailable)} with unavailable destinations`;
    viz.hidden = mode !== 'map' || !visible.length;
    ranking.hidden = mode !== 'ranking' || !visible.length;
    empty.hidden = Boolean(visible.length);
    legends.hidden = viz.hidden;
    openDetails.hidden = viz.hidden;
    if (viz.hidden && details.matches(':popover-open')) details.hidePopover();
    pan.hidden = viz.hidden || zoom === 1;
    for (const node of [zoomOut, zoomIn, zoomReadout, reset]) node.hidden = viz.hidden;
    if (mode === 'ranking') {
      ranking.replaceChildren(visible.length ? rankList(visible.map((group) => ({
        label: group.path, supporting: group.hostname, count: group.entries.length, action: () => openGallery(group),
      })), total) : '');
      return;
    }

    // Limits and filters recreate marks. Resizes, zoom and hover update the
    // existing nodes. The resize observer skips hidden views.
    const scale = destinationShadeScale(groups);
    displayed = visible;
    focusIndex = 0;
    tiles = visible.map((group, index) => {
      const count = `${number.format(group.entries.length)} ${group.entries.length === 1 ? "ad" : "ads"}`;
      const share = chartPercent(group.entries.length, total);
      const intensity = scale.intensity(group.entries.length);
      const tile = el('div', null, { class: 'destination-tile', 'data-tile': index, 'data-page-type': typeFor(group), 'data-shade': intensity });
      const shade = destinationShade(typeFor(group), intensity);
      tile.style.setProperty('--tile-fill', shade.background);
      tile.style.setProperty('--tile-ink', shade.color);
      const control = el('button', null, { type: 'button', class: 'destination-tile-action', tabindex: index ? -1 : 0,
        'aria-label': `${labelFor(group)} · ${group.key} · ${count} · ${share}. Show ads` });
      control.append(el('strong', labelFor(group)), el('small', destinationTypeLabel(group), { class: 'destination-tile-type' }),
        el('b', share), el('span', count));
      const external = link(group.key, '↗');
      external.className = 'destination-tile-link';
      external.setAttribute('aria-label', `Open ${labelFor(group)} in a new tab`);
      external.tabIndex = -1; // Every URL also has a keyboard-reachable link in details.
      tile.append(control, external);
      return { tile, control };
    });
    map.replaceChildren(...tiles.map(({ tile }) => tile));
    const counts = new Map();
    for (const group of visible) counts.set(typeFor(group), (counts.get(typeFor(group)) || 0) + 1);
    const represented = DESTINATION_TYPES.filter(([key]) => counts.has(key));
    legend.replaceChildren(...represented.map(([key, label]) => {
      const mark = el('i', null, { 'aria-hidden': 'true' });
      mark.style.background = destinationShade(key, 0.75).background;
      const item = el('li', null, { 'data-page-type': key });
      item.append(mark, `${label} (${number.format(counts.get(key))})`);
      return item;
    }));
    const ramps = el('div', null, { class: 'destination-shade-ramps', 'aria-hidden': 'true' });
    for (const [key] of represented.slice(0, 2)) {
      const ramp = el('div');
      for (const step of [0, 0.25, 0.5, 0.75, 1]) {
        const mark = el('i');
        mark.style.background = destinationShade(key, step).background;
        ramp.append(mark);
      }
      ramps.append(ramp);
    }
    shadeLegend.replaceChildren(...(scale.minimum === scale.maximum ?
      [el('span', `All destinations · ${number.format(scale.minimum)} ads each`)] :
      [el('span', `Fewer ads · ${number.format(scale.minimum)}`), ramps, el('span', `${number.format(scale.maximum)} · More ads`)]));
    const selectedKey = selected?.key;
    selected = undefined;
    if (visible.length) inspectGroup(groups.find(({ key }) => key === selectedKey) || visible[0]);
    fillInspector();
    layout();
  }

  const observer = new ResizeObserver(() => {
    if (!section.isConnected) { observer.disconnect(); return; }
    hideTooltip();
    if (!viz.hidden && (layoutWidth !== viewport.clientWidth || layoutHeight !== viewport.clientHeight)) layout();
  });
  observer.observe(viewport);
  setZoom(1);
  return { section, searchHome, update(data) { groups = data; render(); } };
}
