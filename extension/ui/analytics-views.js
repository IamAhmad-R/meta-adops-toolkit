import '../src/lib/adsLibrary.js';
import { LIBRARY_URL } from '../src/core/context.js';
import { copyText } from '../src/lib/csv.js';
import { destination, reportFormat } from '../src/analytics/normalize.js';
import { AGE_WINDOWS, adAge, adGroups, advertisers, countBy, formatAgeGroups, launchActivity, launchWindowRows, overview, sortLongevity, trends } from '../src/analytics/reports.js';
import { chartSwitch, comparativeMix, formatHeatmap, formatKey, launchCalendar, launchTimeline, rankList } from './analytics-charts.js';
import { landingPages } from './landing-pages.js';
import { element as el, icon } from './research-panel.js';
export { formatKey } from './analytics-charts.js';

const unknown = 'Unknown';
const fmt = (value) => Number(value).toLocaleString();
let percentFormat;
const percent = (count, total) => total ?
  (percentFormat ??= new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })).format(count / total) : '0%';
const muted = (text) => el('p', text, { class: 'muted' });
const empty = (text) => el('p', text, { class: 'empty' });
const external = (label, url) => el('a', label, { href: url, target: '_blank', rel: 'noopener noreferrer' });

async function copyReportText(text, notice) {
  if (await copyText(text)) notice('Copied to clipboard.');
  else notice('Clipboard access is unavailable.', 'error');
}

export function button(label, handler, attrs = {}) {
  const control = el('button', label, { type: 'button', ...attrs });
  control.addEventListener('click', handler);
  return control;
}

export function options(control, entries) {
  const value = control.value;
  control.replaceChildren(...entries.map(([key, label]) => el('option', label, { value: key })));
  if (entries.some(([key]) => key === value)) control.value = value;
  return control;
}

export function section(title, ...content) {
  const node = el('section', null, { class: 'surface' });
  node.append(el('h2', title), ...content);
  return node;
}

function chart(title, buckets, total, drill, caption, palette) {
  const panel = section(title);
  if (caption) panel.append(muted(caption));
  if (!buckets.length) {
    panel.append(muted('No matching data.'));
    return panel;
  }
  const list = el('div', null, { class: 'chart-list' });
  for (const [label, count] of buckets) {
    const row = drill ? button('', () => drill(label), { class: 'bar-row' }) : el('div', null, { class: 'bar-row' });
    const meter = el('meter', null, { min: '0', max: String(Math.max(total, count, 1)), value: String(count),
      'aria-label': `${label}: ${fmt(count)}` });
    if (palette === 'format') meter.dataset.format = formatKey(label);
    if (palette === 'duration') meter.dataset.duration = groupedDurationKeys[label];
    row.append(el('span', label), meter, el('strong', `${fmt(count)} (${percent(count, total)})`));
    list.append(row);
  }
  panel.append(list);
  return panel;
}

const utcDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const utcRange = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
const groupedDurationKeys = { '0–6 days': 'fresh', '7–29 days': 'sustained', '30–89 days': 'long-term', '90+ days': 'evergreen', Unknown: 'unknown' };
const formatLabel = (value) => el('span', reportFormat(value), { class: 'format-label muted', 'data-format': formatKey(value) });

function launchChart(title, { buckets, displayed, outside, missing }, total, entries, drill) {
  const panel = section(title);
  const totals = `${fmt(displayed)} in window · ${fmt(total)} matching ads · ${fmt(outside)} outside · ${fmt(missing)} without a valid launch date`;
  if (!buckets.length) {
    panel.append(muted(totals), empty('No matching ads with a valid reported launch date.'));
    return panel;
  }
  const range = utcRange.formatRange(buckets[0].start, buckets.at(-1).end);
  panel.append(muted(`${range} · Five-day buckets (UTC)`), muted(totals));
  const rowsByPeriod = launchWindowRows(entries, buckets);
  const peak = Math.max(...buckets.map(({ count }) => count));
  const divisions = 2;
  const step = Math.max(1, Math.ceil(peak / divisions));
  const maximum = step * divisions;
  const plot = el('div', null, { class: 'launch-chart v54-launch' });
  const ticks = el('div', null, { class: 'launch-scale', 'aria-hidden': 'true' });
  for (let tick = maximum; tick >= 0; tick -= step) ticks.append(el('span', fmt(tick)));
  const bars = el('ol', null, { class: 'launch-bars', 'aria-label': title });
  const dates = el('div', null, { class: 'launch-dates', 'aria-hidden': 'true' });
  for (const [index, { start, end, count }] of buckets.entries()) {
    const label = utcDate.formatRange(start, end);
    const description = `${utcRange.formatRange(start, end)} · ${fmt(count)} launches`;
    const point = el('li');
    const control = button(null, () => drill(rowsByPeriod[index], `Reported launches · ${utcRange.formatRange(start, end)}`),
      { class: 'launch-period', 'aria-label': description, 'aria-description': `${percent(count, total)} of matching ads` });
    const bar = el('span', null, { class: 'launch-bar', 'aria-hidden': 'true' });
    bar.style.setProperty('--bar-height', `${count / maximum * 100}%`);
    bar.append(el('b', fmt(count)));
    control.append(bar);
    point.append(control, el('span', `${description} · ${percent(count, total)} of matching ads`, { class: 'v54-tooltip', 'aria-hidden': 'true' }));
    bars.append(point);
    dates.append(el('time', label, { datetime: new Date(start).toISOString().slice(0, 10) }));
  }
  plot.append(ticks, bars, dates);
  panel.append(plot);
  return panel;
}

function grid(...panels) {
  const container = el('div', null, { class: 'report-grid' });
  container.append(...panels);
  return container;
}

function table(columns, rows, { name = `${columns[0]} table`, kind = '' } = {}) {
  const wrapper = el('div', null, { class: 'table-wrap', tabindex: '0', role: 'region',
    'aria-label': name });
  const node = el('table');
  if (kind) {
    wrapper.classList.add(kind);
    node.setAttribute('role', 'table');
  }
  const head = node.createTHead().insertRow();
  for (const name of columns) head.append(el('th', name, { scope: 'col' }));
  node.append(tableBody(rows));
  wrapper.append(node);
  return wrapper;
}

function tableBody(rows) {
  const body = el('tbody');
  for (const fields of rows) {
    const row = body.insertRow();
    for (const field of fields) {
      const cell = row.insertCell();
      if (field instanceof Node) cell.append(field);
      else cell.textContent = field ?? unknown;
    }
  }
  return body;
}

function original(id) {
  const url = new URL(LIBRARY_URL);
  url.searchParams.set('id', id);
  return external('View original ad', url.href);
}

function ageLabel(ad) {
  const age = adAge(ad.start);
  return age !== null ? `${fmt(age)} days since launch` : unknown;
}

function destinationLink(value) {
  const url = destination(value);
  if (!url) return muted('Destination unavailable');
  const output = el('div', null, { class: 'destination' });
  const link = external('', url);
  for (const [index, part] of url.split(/(?<=[/?&])/).entries()) {
    if (index) link.append(el('wbr'));
    link.append(part);
  }
  output.append(link);
  const { pathname, search, hash } = new URL(url);
  if (pathname === '/' && !search && !hash) output.append(muted('Only the site root is available.'));
  return output;
}

const activeLabel = (ad) => ad.active === true ? 'Active' : ad.active === false ? 'Inactive' : 'Unknown status';
const deliveryBadge = (ad) => el('span', activeLabel(ad), { class: 'badge',
  'data-tone': ad.active === true ? 'success' : '' });

function galleryTable(rows, preview) {
  return table(['Ad', 'Creative', 'Delivery', 'Destination', 'Library ID'], rows.map(({ ad }) => {
    const creative = el('div');
    creative.append(el('strong', ad.headline || unknown), el('p', ad.primaryText || unknown), formatLabel(ad.mediaType));
    const delivery = el('div');
    delivery.append(deliveryBadge(ad), muted(ad.start || unknown), muted(ageLabel(ad)),
      muted(`Repetition: ${ad.repetition ?? unknown}`), muted(`CTA: ${ad.cta ?? unknown}`));
    const identity = el('div');
    identity.append(el('p', ad.id), previewStrip(ad, true));
    if (ad.assets.length) identity.append(button('Preview creative', () => preview(ad)));
    identity.append(original(ad.id));
    return [ad.advertiser || ad.pageId, creative, delivery,
      destinationLink(ad.destination), identity];
  }));
}

function mediaPreview(asset, thumbnail) {
  const video = asset.type === 'Video' && (!thumbnail || !asset.poster);
  const preview = el(video ? 'video' : 'img');
  preview.addEventListener('error', () => preview.replaceWith(el('div', 'Preview unavailable', { class: 'preview-empty' })));
  if (video) {
    preview.controls = true;
    preview.preload = 'none';
    if (asset.poster) preview.poster = asset.poster;
  } else {
    preview.loading = 'lazy';
    preview.decoding = 'async';
    preview.referrerPolicy = 'no-referrer';
    preview.alt = 'Advertisement creative';
  }
  preview.src = !video && asset.type === 'Video' ? asset.poster : asset.url;
  return preview;
}

function previewStrip(ad, thumbnail = false) {
  const strip = el('div', null, { class: thumbnail ? 'ad-previews ad-thumbnail' : 'ad-previews' });
  const assets = thumbnail ? ad.assets.slice(0, 1) : ad.assets;
  if (!assets.length) strip.append(el('div', 'Preview unavailable', { class: 'preview-empty' }));
  else {
    if (assets.length > 1) {
      strip.classList.add('preview-carousel');
      strip.tabIndex = 0;
      strip.setAttribute('role', 'region');
      strip.setAttribute('aria-label', 'Carousel creative previews');
    }
    strip.append(...assets.map((asset) => mediaPreview(asset, thumbnail)));
  }
  return strip;
}

export function showCreativePreview(dialog, ad) {
  if (dialog.open) return;
  const media = dialog.querySelector('#creativePreviewMedia');
  dialog.querySelector('h2').textContent = ad.headline || ad.advertiser || 'Creative preview';
  const assets = ad.assets;
  const stage = el('div');
  let index = 0;
  function clearStage() {
    for (const video of media.querySelectorAll('video')) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    stage.replaceChildren();
  }
  function showAsset() {
    clearStage();
    stage.append(previewStrip({ ...ad, assets: assets.slice(index, index + 1) }));
    position.textContent = `Creative ${fmt(index + 1)} of ${fmt(assets.length)}`;
    previous.disabled = index === 0;
    next.disabled = index + 1 >= assets.length;
  }
  const previous = button('Previous creative', () => { index--; showAsset(); });
  const next = button('Next creative', () => { index++; showAsset(); });
  const position = el('span', null, { role: 'status' });
  const navigation = el('div', null, { class: 'toolbar preview-navigation', role: 'group',
    'aria-label': 'Carousel previews' });
  navigation.append(position, previous, next);
  media.replaceChildren(stage);
  if (assets.length > 1) media.append(navigation);
  showAsset();
  dialog.onclose = () => {
    clearStage();
    media.replaceChildren();
  };
  dialog.showModal();
}

function galleryCard({ ad }, preview) {
  const card = el('article', null, { class: 'surface creative' });
  const metadata = el('div', null, { class: 'creative-meta' });
  metadata.append(formatLabel(ad.mediaType), deliveryBadge(ad));
  const content = el('div', null, { class: 'creative-info' });
  content.append(el('h3', ad.advertiser || ad.pageId || 'Unknown advertiser'),
    metadata, el('strong', ad.headline || 'Headline unavailable'),
    el('p', ad.primaryText || 'Ad copy unavailable', { class: 'creative-excerpt' }));
  const details = el('details');
  details.append(el('summary', 'Creative details'));
  for (const text of [...ad.copies, ...ad.headlines, ...ad.descriptions]) details.append(el('p', text));
  details.append(muted(`Reported launch: ${ad.start || unknown} / ${ageLabel(ad)}`),
    muted(`Reported end: ${ad.end || unknown}`), muted(`Reported repetition: ${ad.repetition ?? unknown}`),
    muted(`CTA: ${ad.cta || unknown}`), muted(`Platforms: ${ad.platforms.join(', ') || unknown}`),
    muted(`Library ID: ${ad.id}`));
  if (ad.destination) details.append(destinationLink(ad.destination));
  const actions = el('div', null, { class: 'toolbar creative-actions' });
  if (ad.assets.length) actions.append(button('Preview creative', () => preview(ad)));
  actions.append(original(ad.id));
  content.append(details, actions);
  card.append(previewStrip(ad), content);
  return card;
}

function pagination(state, size, total, render) {
  const last = Math.max(1, Math.ceil(total / size));
  const update = (page) => { state.page = page; render(); };
  const controls = el('div', null, { class: 'toolbar' });
  const previous = button('Previous', () => update(state.page - 1));
  const next = button('Next', () => update(state.page + 1));
  previous.disabled = state.page <= 1;
  next.disabled = state.page >= last;
  controls.append(previous, el('span', `Page ${fmt(state.page)} of ${fmt(last)}`), next);
  return controls;
}

function visiblePage(rows, state, size) {
  state.page = Math.max(1, Math.min(state.page, Math.ceil(rows.length / size)));
  return rows.slice((state.page - 1) * size, state.page * size);
}

function gallery(rows, state, { render, clearDrill, preview }) {
  const wrapper = el('div');
  const controls = el('div', null, { class: 'toolbar' });
  if (state.drill) controls.append(button('Clear associated ads', clearDrill));
  const mode = button(state.gallery === 'grid' ? 'Table view' : 'Grid view', () => {
    state.gallery = state.gallery === 'grid' ? 'table' : 'grid';
    state.page = 1;
    render();
  });
  const sort = el('select', null, { 'aria-label': 'Creative sort order' });
  options(sort, [['source', 'Source file order'], ['newest', 'Newest launch'], ['oldest', 'Oldest launch'], ['repeated', 'Reported repetition']]);
  sort.value = state.sort;
  sort.onchange = () => { state.sort = sort.value; state.page = 1; render(); };
  controls.append(mode, sort, el('p', `${fmt(rows.length)} ads`, { class: 'muted' }));
  wrapper.append(controls);
  const sorted = [...rows];
  if (['newest', 'oldest'].includes(state.sort)) {
    const ages = new Map(sorted.map(({ ad }) => [ad.id, adAge(ad.start)]));
    sorted.sort(({ ad: a }, { ad: b }) => {
      const x = ages.get(a.id);
      const y = ages.get(b.id);
      if (x === null || y === null) return Number(x === null) - Number(y === null);
      return state.sort === 'newest' ? x - y : y - x;
    });
  }
  if (state.sort === 'repeated') sorted.sort(({ ad: a }, { ad: b }) => (b.repetition ?? 0) - (a.repetition ?? 0));
  const size = state.gallery === 'grid' ? 15 : 25;
  const page = visiblePage(sorted, state, size);
  if (!page.length) wrapper.append(empty('No ads match these filters.'));
  else if (state.gallery === 'table') wrapper.append(galleryTable(page, preview));
  else {
    const cards = el('div', null, { class: 'gallery' });
    cards.append(...page.map((row) => galleryCard(row, preview)));
    wrapper.append(cards);
  }
  if (rows.length > size) wrapper.append(pagination(state, size, rows.length, render));
  return wrapper;
}

function groupOverview(title, rows, field, drill) {
  return chart(title, adGroups(rows, field).slice(0, 5).map((group) => [
    group.label, group.count,
  ]), rows.length, (label) => drill(adGroups(rows, field).find((group) => group.label === label).rows, label));
}

function coveragePanel(session, rows, entries, verified) {
  const limit = Number(session.limit);
  const share = limit > 0 ? session.count / limit : null;
  const panel = el('section', null, { class: 'surface metrics v54-summary', 'aria-label': 'Collection coverage and matching ad metrics' });
  const coverage = el('div', null, { class: 'v54-coverage' });
  const dial = el('div', share === null ? '—' : percent(session.count, limit), { class: 'v54-dial' });
  dial.style.setProperty('--coverage', (Math.min(1, Math.max(0, share ?? 0)) * 100) + '%');
  const label = el('div', null, { class: 'v54-metric' });
  label.append(el('h2', 'Collected ads'), el('strong', fmt(session.count)),
    muted(limit > 0 ? `${fmt(limit)} requested · session total` : 'Requested scan limit unavailable'));
  coverage.append(dial, label);
  panel.append(coverage);
  const active = rows.reduce((count, { ad }) => count + Number(ad.active === true), 0);
  const evergreen = entries.reduce((count, { row, age }) => count + Number(row.ad.active === true && age >= 90), 0);
  const unresolved = rows.reduce((count, { ad }) => count + Number(!ad.pageId), 0);
  for (const [name, value, context, tone] of [
    ['Reported active ads', active, `Of ${fmt(rows.length)} matching ads · ${fmt(evergreen)} launched 90+ days ago`, 'active'],
    ['Verified advertisers', verified, `Among matching ads · ${fmt(unresolved)} ads without a Page ID`, 'advertiser'],
  ]) {
    const item = el('div', null, { class: 'v54-summary-metric', 'data-metric': tone });
    const copy = el('div', null, { class: 'v54-metric' });
    copy.append(el('h2', name), el('strong', fmt(value)), muted(context));
    item.append(copy);
    panel.append(item);
  }
  return panel;
}

function formatPanel(rows, filter) {
  const panel = section('Creative formats', muted('Distribution across matching collected ads'));
  const counts = countBy(rows, (ad) => [reportFormat(ad.mediaType)]);
  if (!counts.length) {
    panel.append(empty('No matching ads to summarize.'));
    return panel;
  }
  const layout = el('div', null, { class: 'v54-format-layout' });
  const ring = el('div', null, { class: 'v54-format-ring' });
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 128 128');
  svg.setAttribute('aria-label', 'Creative formats chart');
  const center = el('strong', fmt(rows.length));
  center.append(el('small', 'ads'));
  const legend = el('div', null, { class: 'v54-format-legend' });
  let offset = 0;
  for (const [name, count] of counts) {
    const share = count / rows.length * 1000;
    const control = button(null, () => filter('media', name, 'gallery'), { class: 'v54-format-row' });
    const swatch = el('i', null, { 'data-format': formatKey(name), 'aria-hidden': 'true' });
    control.append(swatch, el('span', name), el('b', fmt(count)), el('span', percent(count, rows.length)));
    legend.append(control);
    const arc = document.createElementNS(ns, 'circle');
    for (const [key, value] of Object.entries({ cx: 64, cy: 64, r: 50, pathLength: 1000,
      'data-format': formatKey(name), 'stroke-dasharray': `${share} ${1000 - share}`,
      'stroke-dashoffset': -offset, tabindex: 0, role: 'button',
      'aria-label': `Filter ${name}: ${fmt(count)} (${percent(count, rows.length)})` })) arc.setAttribute(key, value);
    const activate = () => filter('media', name, 'gallery');
    arc.addEventListener('click', activate);
    arc.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); }
    });
    svg.append(arc);
    offset += share;
  }
  ring.append(svg, center);
  layout.append(ring, legend);
  panel.append(layout);
  return panel;
}

function agePanel(entries, apply, state) {
  const panel = section('Ad longevity', muted(`Days since reported launch · ${fmt(entries.length)} matching ads`));
  const list = el('div', null, { class: 'v54-age-list' });
  const caption = muted('');
  function draw(mode) {
    state.ageChart = mode;
    const thresholds = mode === 'thresholds';
    const groups = thresholds ? AGE_WINDOWS.slice(1).map(([key, , min]) => [key, `${min}+ days`, min, null]) : AGE_WINDOWS;
    caption.textContent = thresholds ? 'Thresholds overlap. Shares use all matching ads, including unavailable ages.' : '';
    caption.hidden = !thresholds;
    list.replaceChildren();
    for (const [key, label, min, max] of groups) {
      const count = entries.reduce((total, { age }) => total + Number(age !== null && age >= min && (max === null || age <= max)), 0);
      const line = button(null, () => apply(min, max), { class: 'v54-age-row', disabled: '' });
      line.disabled = count === 0;
      line.append(el('span', label), el('span', thresholds ? '' : max === null ? min + '+ d' : min + '–' + max + ' d'),
        el('meter', null, { min: 0, max: Math.max(1, entries.length), value: count, 'data-duration': key, 'aria-label': label + ' ads' }),
        el('b', fmt(count)), el('span', percent(count, entries.length)));
      list.append(line);
    }
  }
  const initial = state.ageChart || 'bands';
  draw(initial);
  const missing = entries.reduce((total, { age }) => total + Number(age === null), 0);
  panel.append(chartSwitch('Longevity view', [['bands', 'Age bands'], ['thresholds', 'Thresholds']], initial, draw),
    caption, list, el('p', `Missing launch date or invalid · ${fmt(missing)} (${percent(missing, entries.length)})`, { class: 'v54-missing muted' }));
  return panel;
}

function overviewView(rows, session, state, callbacks) {
  const { drill, setFilter } = callbacks;
  const groups = advertisers(rows, true);
  const verified = groups.filter(({ id }) => id);
  const available = groups.length;
  const ranked = verified.slice(0, 3);
  const leaders = chart('Advertiser rankings', ranked.map(({ label, count }) => [label, count]),
    ranked[0]?.count || 0, null, 'Matching ads · Bars relative to the leading verified advertiser');
  leaders.classList.add('v54-leaders');
  const rankingLines = leaders.querySelectorAll('.bar-row');
  ranked.forEach((group, index) => {
    const old = rankingLines[index];
    const row = button(null, () => setFilter('advertiser', group.id, 'gallery'), { class: old.className });
    row.append(el('span', group.label), old.querySelector('meter'), el('strong', fmt(group.count)));
    old.replaceWith(row);
  });
  const discovery = el('details', null, { class: 'v54-discover' });
  const viewAll = button(`View all ${fmt(available)} advertiser ${available === 1 ? 'group' : 'groups'}`, () => callbacks.navigate('advertisers'),
    { class: 'advertiser-view-all' });
  discovery.append(el('summary', 'Deep Discovery'),
    muted('On the advertiser’s website, open Find Brand Ads and select Deep Discovery.'));
  leaders.append(viewAll, discovery);
  const activity = launchActivity(rows, callbacks.now, { days: 5, periods: 4 });
  const composition = grid(launchChart('Reported launch activity', activity, rows.length, callbacks.entries, drill),
    formatPanel(rows, setFilter), agePanel(callbacks.entries, callbacks.filterAge, state), leaders);
  composition.classList.add('overview-composition', 'v54-analytics');
  const supplementary = el('details', null, { class: 'surface v54-more' });
  supplementary.append(el('summary', 'Additional research signals'));
  supplementary.addEventListener('toggle', () => {
    if (!supplementary.open || supplementary.children.length > 1) return;
    const stats = overview(rows, callbacks.now);
    supplementary.append(muted(`${fmt(stats.long)} reported active, launched 90+ days ago · ${fmt(stats.recent)} launched in the last seven days · ${fmt(stats.copies)} unique ad copies · ${fmt(stats.headlines)} unique headlines · ${fmt(stats.destinations)} unique landing pages`),
      grid(chart('Platforms', stats.platforms, rows.length, null, 'An ad can appear on several platforms.'),
        chart('Calls to action', stats.ctas, rows.length), groupOverview('Repeated ad copies', rows, 'copies', drill),
        groupOverview('Repeated headlines', rows, 'headlines', drill), groupOverview('Promoted landing pages', rows, 'destination', drill)));
  });
  const previewState = { ...state, page: 1, rankSize: 5 };
  const ranking = rankView(previewState, { ...callbacks, heading: 'Top Ads',
    undated: callbacks.entries.filter(({ age }) => age === null).length,
    entries: callbacks.entries.filter(({ age }) => age !== null) });
  const root = el('div', null, { class: 'stack v54-overview' });
  root.append(coveragePanel(session, rows, callbacks.entries, verified.length), composition, ranking, supplementary);
  return root;
}

function textGroups(view, rows, state, callbacks) {
  const title = { copies: 'Ad copies', headlines: 'Headlines' }[view];
  const controls = el('div', null, { class: 'toolbar' });
  const sort = el('select', null, { 'aria-label': 'Group sort order' });
  options(sort, [['ads', 'Most ads'], ['newest', 'Newest launch'], ['alphabetical', 'Alphabetical']]);
  sort.value = state.groupSort;
  sort.onchange = () => { state.groupSort = sort.value; state.page = 1; callbacks.render(); };
  controls.append(sort);
  const groups = adGroups(rows, view);
  if (state.groupSort === 'newest') groups.sort((a, b) => (b.newest || '').localeCompare(a.newest || ''));
  if (state.groupSort === 'alphabetical') groups.sort((a, b) => a.label.localeCompare(b.label));
  const page = visiblePage(groups, state, 20);
  const data = page.map((group) => {
    const label = el('div');
    label.append(el('p', group.label));
    const actions = el('div', null, { class: 'toolbar' });
    actions.append(button('Show ads', () => callbacks.drill(group.rows, group.label)),
      button('Copy', () => copyReportText(group.label, callbacks.notice)));
    return [label, fmt(group.count), fmt(group.advertisers), fmt(group.active), percent(group.count, rows.length),
      group.oldest, group.newest, actions];
  });
  if (!data.length) return empty(`No ${title.toLowerCase()} were captured for these ads. Reanalyze the live results to capture fields shown on the cards.`);
  const panel = section(title, controls, table([title, 'Ads', 'Advertisers', 'Active', 'Share', 'Oldest', 'Newest', 'Actions'], data));
  if (groups.length > 20) panel.append(pagination(state, 20, groups.length, callbacks.render));
  return panel;
}

function advertiserView(rows, session, state, callbacks) {
  const groups = advertisers(rows, true);
  if (!groups.length) return empty('No advertiser names or Page IDs were captured for these ads.');
  const page = visiblePage(groups, state, 20);
  const data = page.map((group) => {
    const brand = el('div');
    brand.append(button(group.label, () => group.id ? callbacks.setFilter('advertiser', group.id, 'gallery') :
      callbacks.drill(group.rows, group.label)), muted(group.id ? `Page ${group.id}` : 'Name only'));
    const url = group.id && globalThis.AdsLibrary.brandLibraryUrl({ candidateIds: [group.id],
      linkUrl: `https://www.facebook.com/profile.php?id=${group.id}`, pageUrl: session.context.url });
    return [brand, fmt(group.count), percent(group.count, rows.length), fmt(group.active), fmt(group.long), fmt(group.recent),
      group.oldest, group.media.map(([name, count]) => `${name}: ${count}`).join(', '), url ? external('Open advertiser library', url) : 'Unavailable'];
  });
  const panel = section('Advertiser activity', muted('Counts refer to matching ads in this saved sample. “Name only” rows group matching display names without a Page ID.'),
    table(['Advertiser', 'Ads', 'Share', 'Active', 'Active 90+ days', 'Recent launches', 'Oldest launch', 'Media', 'Library'], data));
  if (groups.length > 20) panel.append(pagination(state, 20, groups.length, callbacks.render));
  return panel;
}

function longevityRow({ row: { ad }, age }, rank, callbacks) {
  const cover = el('div', null, { class: 'longevity-creative' });
  const still = ad.assets.find((asset) => asset.type === 'Image' || asset.poster);
  if (ad.assets.length) {
    const view = button('', () => callbacks.preview(ad), { class: 'longevity-preview',
      'aria-label': `Preview creative for ad ${ad.id}` });
    view.append(still ? mediaPreview(still, true) : icon('previews'), el('span', 'Preview'));
    cover.append(view);
  } else cover.append(el('span', 'No preview', { class: 'longevity-placeholder' }));
  cover.append(formatLabel(ad.mediaType));

  const copy = el('div', null, { class: 'longevity-content' });
  if (ad.headline) copy.append(el('strong', ad.headline));
  if (ad.primaryText?.length > 125) {
    const detail = el('details', null, { class: 'longevity-copy' });
    detail.append(el('summary', 'Read full copy'), el('p', ad.primaryText, { class: 'full-copy' }));
    copy.append(el('p', ad.primaryText.slice(0, 125) + '…', { class: 'copy-excerpt' }), detail);
  } else if (ad.primaryText) copy.append(el('p', ad.primaryText));
  else if (!ad.headline) copy.append(muted('Ad content unavailable'));

  const launch = el('div', null, { class: 'longevity-launch' });
  launch.append(el('strong', `${fmt(age)} ${age === 1 ? 'day' : 'days'}`), el('time', ad.start, { datetime: ad.start }), deliveryBadge(ad));

  const actions = el('div', null, { class: 'longevity-actions' });
  actions.append(el('span', ad.id, { class: 'library-number' }), original(ad.id));
  const available = [['Copy headline', ad.headline], ['Copy ad copy', ad.primaryText],
    ['Copy destination URL', destination(ad.destination)], ['Copy Library ID', ad.id]];
  const menu = el('details');
  const menuItems = el('div', null, { class: 'copy-fields' });
  for (const [label, value] of available) {
    if (value) menuItems.append(button(label, () => copyReportText(value, callbacks.notice)));
  }
  menu.append(el('summary', 'Copy fields'), menuItems);
  actions.append(menu);
  return [fmt(rank), cover, ad.advertiser || ad.pageId, copy, launch, destinationLink(ad.destination), actions];
}

function rankView(state, callbacks) {
  const sort = options(el('select', null, { 'aria-label': 'Sort ads' }), [['longest', 'Longest since launch'],
    ['recent', 'Recently launched'], ['advertiser', 'Advertiser name'], ['media', 'Media type']]);
  const pageSize = options(el('select', null, { 'aria-label': 'Ads per page' }),
    (callbacks.heading ? [5, 25, 50, 100] : [25, 50, 100]).map((size) => [String(size), String(size)]));
  sort.value = state.rankSort;
  pageSize.value = String(state.rankSize);
  const heading = el('div', null, { class: 'longevity-heading' });
  const intro = el('div');
  intro.append(el('h2', callbacks.heading || 'Ad Longevity Ranking'),
    muted('Days since Meta’s reported launch. Continuous delivery and commercial performance are unverified.'));
  const undated = muted('');
  intro.append(undated);
  const controls = el('div', null, { class: 'toolbar longevity-controls' });
  const sortLabel = el('label', 'Sort by');
  sortLabel.append(sort);
  const sizeLabel = el('label', 'Ads per page');
  sizeLabel.append(pageSize);
  const csv = button('Export matching CSV', () => callbacks.exportRanking(sorted.map(({ row }) => row)));
  controls.append(sortLabel, sizeLabel, csv);
  heading.append(intro, controls);

  const results = el('div', null, { class: 'longevity-results' });
  const viewport = table(['Rank', 'Creative', 'Advertiser', 'Ad content', 'Age and reported status', 'Destination', 'Library ID and actions'],
    [], { name: 'Ad Longevity Ranking results', kind: 'longevity-table' });
  const emptyResults = empty('No ads with a valid reported launch date match these filters. Try a broader age or status range.');
  results.append(viewport, emptyResults);
  const pager = el('div', null, { class: 'longevity-pager', role: 'group', 'aria-label': 'Ranking pagination' });
  const range = el('p', null, { role: 'status', 'aria-atomic': 'true' });
  const previous = button('Previous', () => { state.page--; renderPage(); viewport.scrollTop = 0; });
  const next = button('Next', () => { state.page++; renderPage(); viewport.scrollTop = 0; });
  pager.append(range, previous, next);
  let sorted;
  let renderedPage;
  function renderPage() {
    const size = state.rankSize;
    const page = visiblePage(sorted, state, size);
    const first = (state.page - 1) * size;
    const total = sorted.length;
    renderedPage = state.page;
    const pages = Math.max(1, Math.ceil(total / size));
    // Keep the scrolling element connected while the ranked rows change.
    viewport.querySelector('tbody').replaceWith(tableBody(page.map((item, index) => longevityRow(item, first + index + 1, callbacks))));
    viewport.hidden = !page.length;
    emptyResults.hidden = Boolean(page.length);
    const records = page.length === 1 ? fmt(first + 1) : `${fmt(first + 1)}–${fmt(first + page.length)}`;
    range.textContent = `${total ? `${records} of ${fmt(total)}` : '0 matching ads'} · Page ${fmt(state.page)} of ${fmt(pages)}`;
    previous.disabled = state.page <= 1;
    next.disabled = state.page >= pages;
    csv.disabled = !total;
  }
  sort.onchange = () => {
    state.rankSort = sort.value;
    state.page = 1;
    sorted = sortLongevity(callbacks.entries, state.rankSort);
    renderPage();
  };
  pageSize.onchange = () => { state.rankSize = Number(pageSize.value); state.page = 1; renderPage(); };
  const panel = el('section', null, { class: 'surface longevity' });
  panel.append(heading, results, pager);
  const update = (nextCallbacks) => {
    const previousEntries = callbacks.entries;
    callbacks = nextCallbacks;
    const count = callbacks.undated;
    undated.hidden = !count;
    undated.textContent = count ? `${fmt(count)} ${count === 1 ? 'ad has' : 'ads have'} no valid launch date and cannot be ranked.` : '';
    if (sorted && renderedPage === state.page && callbacks.entries.length === previousEntries.length &&
        callbacks.entries.every(({ row, age }, index) => row === previousEntries[index].row && age === previousEntries[index].age)) return;
    sorted = sortLongevity(callbacks.entries, state.rankSort);
    renderPage();
  };
  callbacks.keepRanking?.(panel, update);
  update(callbacks);
  return panel;
}

export function reportView(view, rows, session, state, callbacks) {
  switch (view) {
    case 'gallery': return gallery(rows, state, callbacks);
    case 'top-ads': return rankView(state, callbacks);
    case 'advertisers': return advertiserView(rows, session, state, callbacks);
    case 'copies':
    case 'headlines': return textGroups(view, rows, state, callbacks);
    case 'landing': return landingPages(callbacks.entries, callbacks, state.destinationView ??= { mode: 'map', limit: 50 });
    case 'trends': {
      const data = trends(rows, callbacks.now);
      const formats = formatAgeGroups(callbacks.entries);
      const longevity = agePanel(callbacks.entries, callbacks.filterAge, state);
      longevity.classList.add('trends-longevity');
      const blocks = grid(longevity, comparativeMix(formats, callbacks.drill));
      const verified = advertisers(rows).slice(0, 8);
      const activity = section('Advertiser activity', muted(`Verified Page IDs · Share of all ${fmt(rows.length)} matching ads`),
        verified.length ? rankList(verified.map(({ label, id, count }) => ({ label, supporting: `Page ID ${id}`, count })), rows.length) :
          muted('No verified advertisers in these matches.'));
      const activityRow = grid(launchCalendar(rows, callbacks, state), activity);
      activityRow.classList.add('trends-activity');
      const root = el('div', null, { class: 'stack report-trends' });
      root.append(launchTimeline(rows, data, callbacks, state), blocks, formatHeatmap(formats, callbacks.drill, state),
        activityRow,
        callbacks.comparison());
      return root;
    }
    default: return overviewView(rows, session, state, callbacks);
  }
}
