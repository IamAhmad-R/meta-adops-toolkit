import '../src/lib/adsLibrary.js';
import { LIBRARY_URL } from '../src/core/context.js';
import { copyText } from '../src/lib/csv.js';
import { destination } from '../src/analytics/normalize.js';
import { adAge, adGroups, advertisers, overview, sortLongevity, trends } from '../src/analytics/reports.js';
import { element as el, icon } from './research-panel.js';

const unknown = 'Unknown';
const fmt = (value) => Number(value).toLocaleString();
const percent = (count, total) => total ? new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(count / total) : '0%';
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

function chart(title, buckets, total, drill, caption) {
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
    row.append(el('span', label), meter, el('strong', `${fmt(count)} (${percent(count, total)})`));
    list.append(row);
  }
  panel.append(list);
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
  const body = node.createTBody();
  for (const fields of rows) {
    const row = body.insertRow();
    for (const field of fields) {
      const cell = row.insertCell();
      if (field instanceof Node) cell.append(field);
      else cell.textContent = field ?? unknown;
    }
  }
  wrapper.append(node);
  return wrapper;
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

function galleryTable(rows) {
  return table(['Ad', 'Creative', 'Delivery', 'Destination', 'Library ID'], rows.map(({ ad }) => {
    const creative = el('div');
    creative.append(el('strong', ad.headline || unknown), el('p', ad.primaryText || unknown), muted(ad.mediaType));
    const delivery = el('div');
    delivery.append(deliveryBadge(ad), muted(ad.start || unknown), muted(ageLabel(ad)),
      muted(`Repetition: ${ad.repetition ?? unknown}`), muted(`CTA: ${ad.cta ?? unknown}`));
    const identity = el('div');
    identity.append(el('p', ad.id), previewStrip(ad, true), original(ad.id));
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

function galleryCard({ ad }) {
  const card = el('article', null, { class: 'surface creative' });
  const metadata = el('div', null, { class: 'creative-meta' });
  metadata.append(el('span', ad.mediaType), deliveryBadge(ad));
  const content = el('div', null, { class: 'creative-info' });
  content.append(el('h3', ad.advertiser || ad.pageId || 'Unknown advertiser'),
    metadata, el('strong', ad.headline || 'Headline unavailable'),
    el('p', ad.primaryText?.length > 240 ? ad.primaryText.slice(0, 240) + '…' : ad.primaryText || 'Ad copy unavailable'));
  const details = el('details');
  details.append(el('summary', 'Creative details'));
  for (const text of [...ad.copies, ...ad.headlines, ...ad.descriptions]) details.append(el('p', text));
  details.append(muted(`Reported launch: ${ad.start || unknown} / ${ageLabel(ad)}`),
    muted(`Reported end: ${ad.end || unknown}`), muted(`Reported repetition: ${ad.repetition ?? unknown}`),
    muted(`CTA: ${ad.cta || unknown}`), muted(`Platforms: ${ad.platforms.join(', ') || unknown}`),
    muted(`Library ID: ${ad.id}`));
  if (ad.destination) details.append(destinationLink(ad.destination));
  content.append(details, original(ad.id));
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

function gallery(rows, state, render, clearDrill) {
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
  else if (state.gallery === 'table') wrapper.append(galleryTable(page));
  else {
    const cards = el('div', null, { class: 'gallery' });
    cards.append(...page.map(galleryCard));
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

function overviewView(rows, callbacks) {
  const stats = overview(rows);
  const summary = el('dl', null, { class: 'metrics' });
  const labels = [['Matching ads', stats.count], ['Reported active', stats.active], ['Verified advertisers', stats.advertisers],
    ['Active, launched 90+ days ago', stats.long], ['Launched in last 7 days', stats.recent], ['Unique ad copies', stats.copies],
    ['Unique headlines', stats.headlines], ['Unique landing pages', stats.destinations]];
  for (const [label, value] of labels) {
    const metric = el('div', null, { class: 'metric' });
    metric.append(el('dt', label), el('dd', fmt(value)));
    summary.append(metric);
  }
  const age = trends(rows);
  const { drill, setFilter } = callbacks;
  const candidates = rows.filter(({ ad }) => ad.active === true)
    .map((row) => ({ row, age: adAge(row.ad.start) })).filter(({ age }) => age >= 7);
  const longest = sortLongevity(candidates).slice(0, 5).map(({ row }) => row);
  const launches = age.daily.slice(0, 8);
  const longestPanel = section('Longest since launch', ...(longest.length ? [galleryTable(longest)] : [muted('No matching active ads with launch dates.')]));
  const media = [...stats.media];
  if (!media.some(([type]) => type === 'Carousel')) media.push(['Carousel', 0]);
  const composition = grid(chart('Media mix', media, rows.length, (value) => setFilter('media', value, 'gallery')),
    chart('Ad age', age.age, rows.length));
  const panels = grid(chart('Launch activity', launches, rows.length, null, 'Most recent reported launch dates'),
    chart('Platforms', stats.platforms, rows.length, null, 'An ad can appear on several platforms.'),
    chart('Calls to action', stats.ctas, rows.length), groupOverview('Repeated ad copies', rows, 'copies', drill),
    groupOverview('Repeated headlines', rows, 'headlines', drill),
    groupOverview('Promoted landing pages', rows, 'destination', drill));
  const root = el('div', null, { class: 'stack' });
  root.append(summary, composition, longestPanel, panels);
  return root;
}

function textGroups(view, rows, state, callbacks) {
  const title = { copies: 'Ad copies', headlines: 'Headlines', landing: 'Landing pages' }[view];
  const field = view === 'landing' ? 'destination' : view;
  const controls = el('div', null, { class: 'toolbar' });
  const sort = el('select', null, { 'aria-label': 'Group sort order' });
  options(sort, [['ads', 'Most ads'], ['newest', 'Newest launch'], ['alphabetical', 'Alphabetical']]);
  sort.value = state.groupSort;
  sort.onchange = () => { state.groupSort = sort.value; state.page = 1; callbacks.render(); };
  controls.append(sort);
  const groups = adGroups(rows, field);
  if (state.groupSort === 'newest') groups.sort((a, b) => (b.newest || '').localeCompare(a.newest || ''));
  if (state.groupSort === 'alphabetical') groups.sort((a, b) => a.label.localeCompare(b.label));
  if (field === 'destination' && groups.length) {
    const associated = groups.flatMap((group) => group.rows.map((row) => ({ group, row })));
    const results = el('div', null, { class: 'stack' });
    results.append(controls);
    const displayed = new Map();
    for (const { group, row } of visiblePage(associated, state, 20)) {
      if (!displayed.has(group)) displayed.set(group, []);
      displayed.get(group).push(row);
    }
    for (const [group, ads] of displayed) {
      const panel = section('Landing page',
        destinationLink(group.label),
        muted(`${fmt(group.count)} ads / ${fmt(group.advertisers)} advertisers / ${fmt(group.active)} active / ${percent(group.count, rows.length)} of this sample`),
        muted(`Oldest launch: ${group.oldest || unknown} / Newest launch: ${group.newest || unknown}`),
        button('Copy link', () => copyReportText(group.label, callbacks.notice)),
        galleryTable(ads));
      results.append(panel);
    }
    if (associated.length > 20) results.append(pagination(state, 20, associated.length, callbacks.render));
    return results;
  }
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
  cover.append(muted(ad.mediaType));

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
    [25, 50, 100].map((size) => [String(size), String(size)]));
  sort.value = state.rankSort;
  pageSize.value = String(state.rankSize);
  const heading = el('div', null, { class: 'longevity-heading' });
  const intro = el('div');
  intro.append(el('h2', 'Ad Longevity Ranking'),
    muted('Days since Meta’s reported launch. Continuous delivery and commercial performance are unverified.'));
  if (callbacks.undated) intro.append(muted(`${fmt(callbacks.undated)} ${callbacks.undated === 1 ? 'ad has' : 'ads have'} no valid launch date and cannot be ranked.`));
  const controls = el('div', null, { class: 'toolbar longevity-controls' });
  const sortLabel = el('label', 'Sort by');
  sortLabel.append(sort);
  const sizeLabel = el('label', 'Ads per page');
  sizeLabel.append(pageSize);
  const csv = button('Export matching CSV', () => callbacks.exportRanking(sorted.map(({ row }) => row)));
  controls.append(sortLabel, sizeLabel, csv);
  heading.append(intro, controls);

  const results = el('div', null, { class: 'longevity-results' });
  const pager = el('div', null, { class: 'longevity-pager', role: 'group', 'aria-label': 'Ranking pagination' });
  const range = el('p', null, { role: 'status', 'aria-atomic': 'true' });
  const previous = button('Previous', () => { state.page--; renderPage(); });
  const next = button('Next', () => { state.page++; renderPage(); });
  pager.append(range, previous, next);
  let sorted = sortLongevity(callbacks.entries, state.rankSort);
  function renderPage() {
    const size = state.rankSize;
    const page = visiblePage(sorted, state, size);
    const first = (state.page - 1) * size;
    const total = sorted.length;
    const pages = Math.max(1, Math.ceil(total / size));
    results.replaceChildren(page.length ? table(
      ['Rank', 'Creative', 'Advertiser', 'Ad content', 'Age and reported status', 'Destination', 'Library ID and actions'],
      page.map((item, index) => longevityRow(item, first + index + 1, callbacks)),
      { name: 'Ad Longevity Ranking results', kind: 'longevity-table' }) :
      empty('No ads with a valid reported launch date match these filters. Try a broader age or status range.'));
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
  renderPage();
  return panel;
}

export function reportView(view, rows, session, state, callbacks) {
  switch (view) {
    case 'gallery': return gallery(rows, state, callbacks.render, callbacks.clearDrill);
    case 'top-ads': return rankView(state, callbacks);
    case 'advertisers': return advertiserView(rows, session, state, callbacks);
    case 'copies':
    case 'headlines':
    case 'landing': return textGroups(view, rows, state, callbacks);
    case 'trends': {
      const data = trends(rows);
      const blocks = grid(chart('Daily launches', data.daily.slice(0, 10), rows.length),
        chart('Weekly launches', data.weekly.slice(0, 10), rows.length), chart('Age distribution', data.age, rows.length),
        chart('Media mix, launched in last 7 days', data.recentMedia, data.recentMedia.reduce((sum, [, n]) => sum + n, 0)),
        chart('Media mix, launched earlier', data.olderMedia, data.olderMedia.reduce((sum, [, n]) => sum + n, 0)),
        chart('Advertiser activity', advertisers(rows).slice(0, 8).map((group) => [`${group.label} (${group.id})`, group.count]), rows.length));
      const root = el('div', null, { class: 'stack' });
      root.append(muted('Launch trends cover dated ads in this sample. Observation dates reflect when this extension imported records.'),
        blocks, callbacks.comparison());
      return root;
    }
    default: return overviewView(rows, callbacks);
  }
}
