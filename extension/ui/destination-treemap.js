import { DESTINATION_TYPES, destinationTypeLabel } from '../src/analytics/destinations.js';
import { squarify } from '../src/analytics/treemap.js';
import { chartPercent, rankList } from './analytics-charts.js';
import { element as el } from './research-panel.js';

const number = new Intl.NumberFormat();
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const displayDate = (value) => value ? date.format(new Date(value)) : 'Unavailable';
const labelFor = (group) => group.name || group.hostname;
const typeFor = (group) => group.types.values().next().value;

export function destinationVisualization({ total, unavailable, searchLabel, drill, link }) {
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
  const details = el('aside', null, { class: 'destination-map-detail', 'aria-label': 'Destination details' });
  const inspect = el('select', null, { 'aria-label': 'Inspect any destination' });
  const info = el('div', null, { class: 'destination-map-tooltip', id: 'destination-map-tooltip', role: 'tooltip' });
  const detailActions = el('div', null, { class: 'destination-map-actions' });
  const legend = el('ul', null, { class: 'destination-type-legend', 'aria-label': 'Inferred page types' });
  const ranking = el('div', null, { class: 'destination-viz-ranking' });
  const dialog = el('dialog', null, { class: 'destination-viz-dialog', 'aria-label': 'Expanded destination visualization' });

  let mode = 'map';
  let limit = 50;
  let zoom = 1;
  let groups = [];
  let displayed = [];
  let tiles = [];
  let selected;
  let focusIndex = 0;
  let layoutWidth = 0;
  let layoutHeight = 0;

  function button(text, onClick, attributes = {}) {
    const node = el('button', text, { type: 'button', ...attributes });
    node.onclick = onClick;
    return node;
  }

  const modeButtons = new Map([['map', 'Treemap'], ['ranking', 'Ranking']].map(([key, text]) => [key, button(text, () => {
    mode = key;
    render();
  })]));
  const limitButtons = new Map([10, 25, 50, 100, Infinity].map((amount) => [amount, button(Number.isFinite(amount) ? `Top ${amount}` : 'All', () => {
    limit = amount;
    render();
  })]));

  function expand() {
    if (dialog.open) { dialog.close(); return; }
    dialog.append(content);
    expandButton.textContent = 'Exit expanded view';
    dialog.showModal();
    expandButton.focus();
  }

  const expandButton = button('Expand', expand);
  dialog.addEventListener('close', () => {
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
  controls.append(expandButton, zoomOut, zoomReadout, zoomIn, reset, pan);
  modes.append(...modeButtons.values());
  limits.append(...limitButtons.values());
  tools.append(modes, limits, controls);
  details.append(inspect, info, detailActions);
  viewport.append(map);
  viz.append(viewport, details);
  content.append(tools, coverage, empty, viz, legend, ranking);
  section.append(summary, content, dialog);

  // Keep one shared search available when the visualization is collapsed.
  // Move the same control into the modal where the rest of the chart goes.
  const searchHome = el('div', null, { class: 'destination-viz-search' });
  searchHome.append(searchLabel);
  expandButton.addEventListener('click', () => {
    if (dialog.open) content.insertBefore(searchLabel, coverage);
  });
  dialog.addEventListener('close', () => searchHome.append(searchLabel));

  function inspectGroup(group) {
    if (!group || (selected === group && info.childElementCount)) return;
    selected = group;
    inspect.value = group.key;
    const facts = el('dl');
    for (const [term, value] of [
      ['Page type', destinationTypeLabel(group)], ['Associated ads', number.format(group.entries.length)],
      ['Share of matching ads', chartPercent(group.entries.length, total)], ['Reported active', number.format(group.active)],
      ['Active 30+ days', number.format(group.active30)], ['Active 90+ days', number.format(group.active90)],
      ['Verified advertisers', number.format(group.pages.size)], ['Oldest reported launch', displayDate(group.oldest)],
      ['Newest reported launch', displayDate(group.newest)],
    ]) facts.append(el('dt', term), el('dd', value));
    info.replaceChildren(el('strong', labelFor(group)), el('p', group.key), facts);
    detailActions.replaceChildren(link(group.key, 'Open destination'), button('Show ads', () => openGallery(group)));
  }

  function openGallery(group) {
    if (dialog.open) dialog.close();
    drill(group);
  }

  inspect.onchange = () => inspectGroup(groups.find(({ key }) => key === inspect.value));

  function setZoom(value) {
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
      tile.dataset.size = width >= 130 && height >= 93 ? 'large' :
        width >= 74 && height >= 48 ? 'medium' : width >= 32 && height >= 20 ? 'small' : 'tiny';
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
    if (tile && !tile.contains(event.relatedTarget)) inspectGroup(displayed[Number(tile.dataset.tile)]);
  });
  map.addEventListener('focusin', (event) => {
    const index = Number(event.target.closest('[data-tile]')?.dataset.tile);
    if (!Number.isInteger(index)) return;
    setFocus(index);
    inspectGroup(displayed[index]);
  });
  map.addEventListener('click', (event) => {
    const control = event.target.closest('.destination-tile-action');
    if (control) openGallery(displayed[Number(control.parentElement.dataset.tile)]);
  });
  map.addEventListener('keydown', (event) => {
    if (!event.target.matches('.destination-tile-action')) return;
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
    for (const [key, node] of modeButtons) node.setAttribute('aria-pressed', key === mode);
    for (const [amount, node] of limitButtons) node.setAttribute('aria-pressed', amount === limit);
    const visible = groups.slice(0, limit);
    const covered = visible.reduce((sum, group) => sum + group.entries.length, 0);
    coverage.textContent = `Showing ${number.format(visible.length)} of ${number.format(groups.length)} destinations · ${number.format(covered)} of ${number.format(total)} matching ads (${chartPercent(covered, total)}) · ${number.format(unavailable)} with unavailable destinations`;
    viz.hidden = mode !== 'map' || !visible.length;
    ranking.hidden = mode !== 'ranking' || !visible.length;
    empty.hidden = Boolean(visible.length);
    legend.hidden = viz.hidden;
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
    displayed = visible;
    focusIndex = 0;
    tiles = visible.map((group, index) => {
      const count = `${number.format(group.entries.length)} ${group.entries.length === 1 ? "ad" : "ads"}`;
      const share = chartPercent(group.entries.length, total);
      const tile = el('div', null, { class: 'destination-tile', 'data-tile': index, 'data-page-type': typeFor(group) });
      const control = el('button', null, { type: 'button', class: 'destination-tile-action', tabindex: index ? -1 : 0,
        'aria-label': `${labelFor(group)} · ${group.key} · ${count} · ${share}. Show ads`, 'aria-describedby': 'destination-map-tooltip' });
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
    legend.replaceChildren(...DESTINATION_TYPES.filter(([key]) => counts.has(key)).map(([key, label]) =>
      el('li', `${label} (${number.format(counts.get(key))})`, { 'data-page-type': key })));
    const selectedKey = selected?.key;
    selected = undefined;
    inspect.replaceChildren(...groups.map((group) => el('option', `${labelFor(group)} · ${group.path}`, { value: group.key })));
    if (visible.length) inspectGroup(groups.find(({ key }) => key === selectedKey) || visible[0]);
    layout();
  }

  const observer = new ResizeObserver(() => {
    if (!section.isConnected) { observer.disconnect(); return; }
    if (!viz.hidden && (layoutWidth !== viewport.clientWidth || layoutHeight !== viewport.clientHeight)) layout();
  });
  observer.observe(viewport);
  setZoom(1);
  return { section, searchHome, update(data) { groups = data; render(); } };
}
