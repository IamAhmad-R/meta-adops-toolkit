import { destination } from '../src/analytics/normalize.js';
import { AGE_WINDOWS } from '../src/analytics/reports.js';
import { DESTINATION_TYPES, destinationAges, destinationEntries, destinationGroups,
  destinationTypeLabel, filterDestinations, sortDestinations } from '../src/analytics/destinations.js';
import { copyText, downloadCsv, toCsv } from '../src/lib/csv.js';
import { chartPercent, rankList } from './analytics-charts.js';
import { element as el } from './research-panel.js';

const countFormat = new Intl.NumberFormat();
const number = (value) => countFormat.format(value);
const note = (text) => el('p', text, { class: 'muted' });
const action = (label, run, attributes = {}) => {
  const button = el('button', label, { type: 'button', ...attributes });
  button.onclick = run;
  return button;
};
const panel = (label, ...children) => {
  const section = el('section', null, { class: 'surface' });
  section.append(el('h2', label), ...children);
  return section;
};

function select(label, choices) {
  const wrapper = el('label', label);
  const input = el('select', null, { 'aria-label': label });
  input.append(...choices.map(([value, name]) => el('option', name, { value })));
  wrapper.append(input);
  return { wrapper, input };
}

function destinationAnchor(url, label = 'Open destination') {
  return el('a', label, { href: url, target: '_blank', rel: 'noopener noreferrer' });
}

function showAds(group, drill) {
  drill(group.entries.map(({ row }) => row), group.label);
}

function urlActions(group, { drill, notice }) {
  const controls = el('div', null, { class: 'destination-actions' });
  if (group.mode === 'url' && group.key) {
    controls.append(destinationAnchor(group.key), action('Copy full URL', async () => {
      if (await copyText(group.key)) notice('Normalized destination URL copied.');
      else notice('Clipboard access was unavailable.', 'error');
    }));
  }
  controls.append(action('Show ads', () => showAds(group, drill)));
  return controls;
}

function summary(entries) {
  const available = entries.filter(({ value }) => value);
  const urls = new Set(available.map(({ value }) => value));
  const hostnames = new Set(available.map(({ hostname }) => hostname));
  const rootAds = available.filter(({ type }) => type === 'homepage');
  const rootUrls = new Set(rootAds.map(({ value }) => value));
  const total = entries.length;
  const metrics = el('dl', null, { class: 'destination-metrics', 'aria-label': 'Destination coverage' });
  for (const [label, value, help] of [
    ['Unique destination URLs', urls.size, `${number(rootUrls.size)} homepage-only URLs`],
    ['Unique hostnames', hostnames.size, 'Exact captured hostnames'],
    ['Ads with a destination', available.length, `${chartPercent(available.length, total)} of matches · ${number(rootAds.length)} homepage-only`],
    ['Ads without a destination', total - available.length, `${chartPercent(total - available.length, total)} of matches`],
  ]) {
    const metric = el('div');
    metric.append(el('dt', label), el('dd', number(value)), el('small', help));
    metrics.append(metric);
  }
  return metrics;
}

function ageBreakdown(group) {
  const region = el('section', null, { class: 'destination-age' });
  const { wrapper, input } = select('Status for age breakdown', [['all', 'All associated ads'], ['active', 'Reported active']]);
  const distribution = el('div');
  const draw = () => {
    const { counts, total, missing } = destinationAges(group.entries, input.value === 'active');
    const list = el('ul');
    counts.forEach((count, index) => {
      const [key, label, min, max] = AGE_WINDOWS[index];
      const item = el('li');
      const range = max === null ? `${min}+ days` : `${min}–${max} days`;
      item.append(el('span', `${label} · ${range}`),
        el('meter', null, { min: 0, max: Math.max(1, total), value: count, 'data-duration': key, 'aria-hidden': 'true' }),
        el('strong', number(count)), el('span', chartPercent(count, total)));
      list.append(item);
    });
    distribution.replaceChildren(note(`${number(total)} ads in this breakdown · ${number(missing)} with unavailable launch dates`), list);
  };
  input.onchange = draw;
  draw();
  region.append(el('h3', 'Ad age within this destination group'), wrapper, distribution);
  return region;
}

function details(group, callbacks) {
  const content = el('div', null, { class: 'destination-expanded' });
  const identity = el('section');
  identity.append(el('h3', 'Destination details'));
  if (group.mode === 'url' && group.key) {
    identity.append(note('Full normalized URL'), el('p', group.key, { class: 'destination-full-url' }), urlActions(group, callbacks));
    if (destinationTypeLabel(group) === 'Homepage') identity.append(note('The captured URL identifies only the website root.'));
  } else if (group.urls.size) {
    identity.append(note(`${number(group.urls.size)} captured destinations in this group`));
    const destinations = sortDestinations(destinationGroups(group.entries.filter(({ value }) => value)), 'ads');
    const links = el('ul', null, { class: 'destination-children' });
    let offset = 0;
    const more = action('Show more destinations', appendPage);
    function appendPage() {
      for (const item of destinations.slice(offset, offset + 12)) {
        const link = el('li');
        link.append(el('strong', item.key, { class: 'destination-full-url' }),
          note(`${destinationTypeLabel(item)} · ${number(item.entries.length)} ads`), urlActions(item, callbacks));
        links.append(link);
      }
      offset += 12;
      more.hidden = offset >= destinations.length;
    }
    appendPage();
    identity.append(links, more);
  } else {
    identity.append(note('No valid destination was captured for these ads.'));
  }
  content.append(identity, ageBreakdown(group));
  return content;
}

const rankingColumns = [
  ['Destination group', (group) => group.label],
  ['Distinct URLs', (group) => group.urls.size],
  ['Inferred type', destinationTypeLabel],
  ['Associated ads', (group) => group.entries.length],
  ['Reported active', (group) => group.active],
  ['Verified advertisers', (group) => group.pages.size],
  ['Active 30+ days', (group) => group.active30],
  ['Active 90+ days', (group) => group.active90],
];

export function landingPages(entries, callbacks) {
  const population = destinationEntries(entries);
  const root = el('div', null, { class: 'stack landing-intelligence' });
  const grouping = select('Group by', [['url', 'Full destination URL'], ['hostname', 'Hostname'], ['type', 'Inferred page type']]);
  const sort = select('Sort destinations', [['ads', 'Most associated ads'], ['active', 'Most reported active'],
    ['active30', 'Most active 30+ days'], ['active90', 'Most active 90+ days'], ['pages', 'Most verified advertisers'],
    ['share', 'Highest share of matching ads'], ['newest', 'Newest reported launch'], ['oldest', 'Oldest reported launch'],
    ['name', 'Alphabetical hostname or URL']]);
  const type = select('Inferred type', [['', 'All inferred types'], ...DESTINATION_TYPES]);
  const availability = select('Destination availability', [['', 'Any destination'], ['available', 'Available only'], ['missing', 'Missing only']]);
  const size = select('Groups per page', [['20', '20'], ['50', '50']]);
  const search = el('input', null, { type: 'search', placeholder: 'Hostname, path or full URL' });
  const searchLabel = el('label', 'Search destinations');
  searchLabel.append(search);
  const filters = el('div', null, { class: 'destination-controls' });
  filters.append(grouping.wrapper, searchLabel, sort.wrapper, type.wrapper, availability.wrapper, size.wrapper);
  const chart = el('details', null, { class: 'surface destination-ranking-chart', open: '' });
  const chartToggle = el('summary');
  chartToggle.append(el('h2', 'Most promoted destinations'));
  const chartBody = el('div');
  chart.append(chartToggle, note(`Top five normalized URLs · Bars show share of all ${number(population.length)} matching ads · Advertising frequency in this sample`), chartBody);
  const results = el('div');
  const nav = el('div', null, { class: 'destination-pager' });
  const count = el('p', null, { role: 'status' });
  const previous = action('Previous', () => { page--; drawRows(); });
  const next = action('Next', () => { page++; drawRows(); });
  const exportButton = action('Export groups CSV', () => {
    const fields = [...rankingColumns, ['Share of matching ads', (group) => chartPercent(group.entries.length, population.length)],
      ['Oldest reported launch', (group) => group.oldest], ['Newest reported launch', (group) => group.newest]];
    downloadCsv('meta-adops-destination-groups.csv',
      toCsv(missing ? [...groups, missing] : groups, fields.map(([label, get]) => ({ label, get }))));
  });
  nav.append(count, previous, next, exportButton);
  const rankings = panel('Destination rankings', note('Types are inferred from URL patterns. Shares use all matching ads. Active 30+ and 90+ count ads reported active with the stated minimum age.'),
    filters, results, nav);
  root.append(summary(population), chart, rankings);
  let page = 1;
  let groups = [];
  let missing;

  function drawRows() {
    const pageSize = Number(size.input.value);
    const pages = Math.max(1, Math.ceil(groups.length / pageSize));
    const offset = (page - 1) * pageSize;
    previous.disabled = page <= 1;
    next.disabled = page >= pages;
    exportButton.disabled = !groups.length && !missing;
    count.textContent = `${number(groups.length)} ranked groups · Page ${number(page)} of ${number(pages)}${missing ? ' · 1 unranked group' : ''}`;
    if (!groups.length && !missing) {
      const undated = callbacks.ageExcludedUndated;
      const message = undated ?
        `The ad age filter excludes all ${number(undated)} otherwise matching ${undated === 1 ? 'ad because its launch date is' : 'ads because their launch dates are'} unavailable or invalid. Clear the age filter to check their destinations.` :
        'No destination groups match these filters.';
      results.replaceChildren(el('p', message, { class: 'empty' }));
      return;
    }
    const wrap = el('div', null, { class: 'table-wrap destination-table-wrap', role: 'region', tabindex: 0, 'aria-label': 'Destination group rankings' });
    const table = el('table', null, { class: 'destination-table' });
    const headings = ['Rank', 'Destination', 'Inferred type', 'Ads', 'Active', 'Verified', 'Active 30+', 'Active 90+', 'Share', 'Launch dates', 'Actions'];
    table.createTHead().insertRow().append(...headings.map((heading) => el('th', heading, {
      scope: 'col', ...(heading === 'Verified' ? { title: 'Verified advertisers', 'aria-label': 'Verified advertisers' } : {}),
    })));
    const body = table.createTBody();
    let openRow;
    let openControl;
    function appendGroup(region, group, rank) {
      const row = region.insertRow();
      row.dataset.destinationGroup = group.key;
      const position = row.insertCell();
      position.textContent = rank === null ? '—' : String(rank);
      if (rank === null) position.setAttribute('aria-label', 'Unranked');
      const name = el('div', null, { class: 'destination-cell' });
      if (group.mode === 'url' && group.key) {
        const url = destination(group.key);
        const title = el('strong', group.hostname);
        const path = el('small', group.path, { title: group.key });
        if (url) {
          const link = destinationAnchor(url, null);
          link.className = 'destination-link';
          title.append(el('span', '↗', { 'aria-hidden': 'true' }));
          link.append(title, path);
          name.append(link);
        } else name.append(title, path);
      } else {
        name.append(el('strong', group.label));
        if (group.urls.size) name.append(el('small', `${number(group.urls.size)} distinct URLs`));
      }
      row.insertCell().append(name);
      for (const text of [destinationTypeLabel(group), number(group.entries.length), number(group.active),
        number(group.pages.size), number(group.active30), number(group.active90), chartPercent(group.entries.length, population.length)]) {
        row.insertCell().textContent = text;
      }
      const dates = el('div', null, { class: 'destination-dates' });
      dates.append(el('span', group.oldest ? `From ${group.oldest}` : 'Unavailable'));
      if (group.newest) dates.append(el('span', `To ${group.newest}`));
      row.insertCell().append(dates);
      const actions = el('div', null, { class: 'destination-row-actions' });
      const detailId = `destination-detail-${rank ?? 'missing'}`;
      const expand = action('Details', () => {
        const wasOpen = openControl === expand;
        openRow?.remove();
        openControl?.setAttribute('aria-expanded', 'false');
        openControl?.removeAttribute('aria-controls');
        openControl = null;
        if (wasOpen) return;
        openRow = el('tr', null, { id: detailId, class: 'destination-detail-row' });
        const cell = openRow.insertCell();
        cell.colSpan = headings.length;
        cell.append(details(group, callbacks));
        row.after(openRow);
        openControl = expand;
        expand.setAttribute('aria-expanded', 'true');
        expand.setAttribute('aria-controls', detailId);
      }, { 'aria-expanded': 'false' });
      actions.append(action('Show ads', () => showAds(group, callbacks.drill)), expand);
      row.insertCell().append(actions);
    }
    groups.slice(offset, offset + pageSize).forEach((group, index) => appendGroup(body, group, offset + index + 1));
    if (missing) {
      const unranked = table.createTBody();
      unranked.className = 'destination-unranked';
      unranked.setAttribute('aria-label', 'Unranked destination group');
      appendGroup(unranked, missing, null);
    }
    wrap.append(table);
    results.replaceChildren(wrap);
  }

  function update() {
    const filtered = filterDestinations(population, { query: search.value, type: type.input.value, availability: availability.input.value });
    const byUrl = destinationGroups(filtered);
    const top = sortDestinations(byUrl.filter(({ key }) => key), 'ads').slice(0, 5);
    chartBody.replaceChildren(top.length ? rankList(top.map((group) => ({
      label: group.path, supporting: group.hostname, count: group.entries.length, action: () => showAds(group, callbacks.drill),
    })), population.length) : note('No captured URLs match these destination filters.'));
    const grouped = grouping.input.value === 'url' ? byUrl : destinationGroups(filtered, grouping.input.value);
    missing = grouped.find(({ urls }) => urls.size === 0);
    groups = sortDestinations(grouped.filter(({ urls }) => urls.size > 0), sort.input.value);
    page = 1;
    drawRows();
  }

  search.oninput = update;
  for (const { input } of [grouping, sort, type, availability]) input.onchange = update;
  size.input.onchange = () => { page = 1; drawRows(); };
  update();
  return root;
}
