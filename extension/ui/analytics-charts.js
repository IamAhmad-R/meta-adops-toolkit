import { MEDIA, reportFormat } from '../src/analytics/normalize.js';
import { AGE_WINDOWS, launchActivity, launchWindowRows } from '../src/analytics/reports.js';
import { element as el } from './research-panel.js';

const integer = new Intl.NumberFormat();
const share = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' });
const formatKeys = ['image', 'video', 'carousel', 'mixed', 'unknown'];
const svgNS = 'http://www.w3.org/2000/svg';

export const formatKey = (value) => formatKeys[MEDIA.indexOf(reportFormat(value))];
export const chartPercent = (count, total) => total ? share.format(count / total) : '—';
const muted = (text) => el('p', text, { class: 'muted' });
const chart = (title, ...children) => {
  const panel = el('section', null, { class: 'surface intelligence-chart' });
  panel.append(el('h2', title), ...children);
  return panel;
};

export function chartSwitch(label, choices, initial, onChange) {
  const group = el('div', null, { class: 'chart-switch', role: 'group', 'aria-label': label });
  const controls = choices.map(([value, text]) => {
    const button = el('button', text, { type: 'button', 'aria-pressed': String(value === initial) });
    button.onclick = () => {
      for (const option of group.children) option.setAttribute('aria-pressed', String(option === button));
      onChange(value);
    };
    return button;
  });
  group.append(...controls);
  return group;
}

function chartReadout(text) {
  return el('p', text, { class: 'chart-readout muted', 'data-default': text });
}

function mark(text, label, detail, readout, action, attrs = {}) {
  const button = el('button', text, { type: 'button', 'aria-label': label, ...attrs });
  if (detail !== label) {
    const prefix = `${label} · `;
    button.setAttribute('aria-description', detail.startsWith(prefix) ? detail.slice(prefix.length) : detail);
  }
  const show = () => { readout.textContent = detail; };
  const reset = () => { readout.textContent = readout.dataset.default; };
  button.addEventListener('focus', show);
  button.addEventListener('blur', reset);
  button.addEventListener('pointerenter', show);
  button.addEventListener('pointerleave', () => {
    if (document.activeElement !== button) reset();
  });
  button.onclick = action;
  return button;
}

function keyGrid(root, buttons, { left = -1, up = -1 } = {}) {
  if (!buttons.length) return;
  for (const [index, button] of buttons.entries()) button.tabIndex = index === 0 ? 0 : -1;
  root.addEventListener('focusin', ({ target }) => {
    if (!buttons.includes(target)) return;
    root.querySelector('button[tabindex="0"]')?.setAttribute('tabindex', '-1');
    target.tabIndex = 0;
  });
  root.addEventListener('keydown', (event) => {
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    const steps = { ArrowLeft: left, ArrowRight: -left, ArrowUp: up, ArrowDown: -up };
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
      Object.hasOwn(steps, event.key) ? index + steps[event.key] : null;
    if (next === null) return;
    event.preventDefault();
    buttons[Math.max(0, Math.min(buttons.length - 1, next))].focus();
  });
}

function formatLegend() {
  const legend = el('ul', null, { class: 'chart-legend', 'aria-label': 'Creative format colors' });
  for (const format of MEDIA) {
    const label = el('li', format, { 'data-format': formatKey(format) });
    legend.append(label);
  }
  return legend;
}

function dateScope({ displayed, outside, missing }, total) {
  return `${integer.format(displayed)} in window · ${integer.format(total)} matching ads · ${integer.format(outside)} outside · ${integer.format(missing)} without a valid launch date`;
}

export function rankList(items, total) {
  const list = el('ol', null, { class: 'report-rank-list' });
  for (const { label, supporting, count, action } of items) {
    const item = el('li');
    const row = el(action ? 'button' : 'div', null, { class: 'report-rank-row', ...(action ? { type: 'button' } : {}) });
    if (action) row.onclick = action;
    const name = el('span', null, { class: 'report-rank-label' });
    name.append(el('strong', label, { title: label }));
    if (supporting) name.append(el('small', supporting));
    const meter = el('meter', null, { min: 0, max: Math.max(1, total), value: count, 'aria-hidden': 'true' });
    row.append(name, el('b', integer.format(count)), el('span', chartPercent(count, total)), meter);
    item.append(row);
    list.append(item);
  }
  return list;
}

export function launchTimeline(rows, timelines, { entries, drill }, state) {
  const panel = chart('Reported launch timeline');
  panel.classList.add('launch-timeline-card');
  let cadence = state.launchCadence || 'daily';
  let shape = state.launchShape || 'bar';
  let split = state.launchSplit || 'total';
  const stage = el('div', null, { class: 'timeline-stage' });
  const layout = el('div', null, { class: 'chart-tools' });
  const segmentation = chartSwitch('Launch series', [['total', 'Total'], ['format', 'By format']], split, (value) => {
    state.launchSplit = split = value;
    draw();
  });
  function draw() {
    const weekly = cadence === 'weekly';
    const stacked = shape === 'bar' && split === 'format';
    segmentation.hidden = shape === 'area';
    const activity = timelines[cadence];
    const { buckets } = activity;
    stage.replaceChildren();
    if (!buckets.length) {
      stage.append(muted(dateScope(activity, rows.length)), el('p', 'No matching ads with a valid reported launch date.', { class: 'empty' }));
      return;
    }
    const groups = launchWindowRows(entries, buckets);
    const label = fullDate.formatRange(buckets[0].start, buckets.at(-1).end);
    stage.append(muted(`${label} · ${weekly ? 'Weeks start Monday' : 'Daily'} (UTC)`), muted(dateScope(activity, rows.length)));
    const readout = chartReadout('Focus or hover for details. Select to show ads.');
    const maximum = 4 * Math.max(1, Math.ceil(Math.max(...buckets.map(({ count }) => count)) / 4));
    const grid = el('div', null, { class: 'intel-timeline' });
    const scale = el('div', null, { class: 'intel-axis', 'aria-hidden': 'true' });
    for (let i = 4; i >= 0; i--) scale.append(el('span', integer.format(maximum * i / 4)));
    const plot = el('div', null, { class: 'intel-plot', 'data-shape': shape });
    const dates = el('div', null, { class: 'intel-dates' });
    const buttons = [];
    if (shape === 'area') {
      const points = buckets.map(({ count }, i) => `${i * 10 + 5},${100 - count / maximum * 100}`);
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      const fill = document.createElementNS(svgNS, 'path');
      const outline = document.createElementNS(svgNS, 'polyline');
      fill.setAttribute('d', `M5,100 L${points.join(' L')} L95,100 Z`);
      outline.setAttribute('points', points.join(' '));
      svg.append(fill, outline);
      plot.append(svg);
    }
    for (const [index, { start, end, count }] of buckets.entries()) {
      const period = fullDate.formatRange(start, end);
      const group = groups[index];
      const column = el('div', null, { class: 'intel-column' });
      const select = () => drill(group, `Reported launches · ${period}`);
      const name = `${period} · ${integer.format(count)} launches`;
      const detail = `${name} · ${chartPercent(count, rows.length)} of all matching ads`;
      if (stacked) {
        for (const format of MEDIA) {
          const items = group.filter(({ ad }) => reportFormat(ad.mediaType) === format);
          if (!items.length) continue;
          const segmentLabel = `${period} · ${format} · ${integer.format(items.length)} launches`;
          const segment = mark('', segmentLabel, `${segmentLabel} · ${chartPercent(items.length, count)} of this period`, readout,
            () => drill(items, `${period} · ${format}`), { class: 'intel-segment', 'data-format': formatKey(format) });
          segment.style.setProperty('--chart-size', `${items.length / maximum * 100}%`);
          column.append(segment);
          buttons.push(segment);
        }
      } else {
        const total = mark('', name, detail, readout, select, { class: 'intel-total' });
        const bar = el('span', null, { 'aria-hidden': 'true' });
        total.style.setProperty('--chart-size', `${count / maximum * 100}%`);
        total.append(bar);
        column.append(total);
        buttons.push(total);
      }
      const dateLabel = shortDate.format(start);
      const periodButton = stacked ? mark(dateLabel, `All formats · ${name}`, detail, readout, select) :
        el('time', dateLabel, { datetime: new Date(start).toISOString().slice(0, 10) });
      if (stacked) buttons.push(periodButton);
      dates.append(periodButton);
      plot.append(column);
    }
    grid.append(scale, plot, dates);
    stage.append(grid);
    if (stacked) stage.append(formatLegend());
    stage.append(readout);
    keyGrid(grid, buttons);
  }
  layout.append(
    chartSwitch('Launch period', [['daily', 'Daily'], ['weekly', 'Weekly']], cadence, (value) => { state.launchCadence = cadence = value; draw(); }),
    chartSwitch('Launch geometry', [['bar', 'Bar'], ['area', 'Area']], shape, (value) => { state.launchShape = shape = value; draw(); }),
    segmentation,
  );
  panel.append(layout, stage);
  draw();
  return panel;
}

const ageLabel = (min, max) => max === null ? `${min}+ days` : `${min}–${max} days`;

function heatLevel(strength) {
  return strength === 0 ? 0 : Math.min(4, Math.ceil(strength * 4));
}

function heatLegend(max, percent = false, calendar = false) {
  const legend = el('div', null, { class: 'chart-heat-key', 'aria-label': 'Heat intensity scale' });
  legend.append(el('span', 'Zero', { 'data-heat': '0' }));
  for (const [index, text] of ['Low', 'Medium-low', 'Medium-high', 'High'].entries()) {
    legend.append(el('span', text, { 'data-heat': index + 1 }));
  }
  if (calendar) legend.append(el('span', 'Outside window', { class: 'calendar-outside' }));
  legend.append(muted(`Scale maximum ${percent ? share.format(max) : integer.format(max)}`));
  return legend;
}

export function formatHeatmap(groups, drill, state) {
  const panel = chart('Creative format × launch age', muted('Matching ads by creative format and days since reported launch.'));
  const stage = el('div');
  const dated = groups.map(({ bands }) => bands.reduce((sum, cells) => sum + cells.length, 0));
  const missing = groups.reduce((sum, group) => sum + group.missing.length, 0);
  function draw(mode) {
    state.heatmapMode = mode;
    const relative = mode === 'percent';
    const value = (count, row) => relative ? (dated[row] ? count / dated[row] : 0) : count;
    const max = relative ? 1 : Math.max(0, ...groups.flatMap(({ bands }) => bands.map((items) => items.length)));
    const readout = chartReadout('Select a cell to show its ads.');
    const wrap = el('div', null, { class: 'intel-table-wrap' });
    const table = el('table', null, { class: 'intel-heatmap', 'aria-label': 'Creative formats by launch age' });
    const head = table.createTHead().insertRow();
    for (const label of ['Format', ...AGE_WINDOWS.map(([, , min, max]) => ageLabel(min, max).replace(' days', 'd')), 'Dated', 'Unavailable']) {
      head.append(el('th', label, { scope: 'col' }));
    }
    const body = table.createTBody();
    const buttons = [];
    for (const [index, group] of groups.entries()) {
      const row = body.insertRow();
      row.append(el('th', group.format, { scope: 'row', 'data-format': formatKey(group.format) }));
      for (const [column, items] of group.bands.entries()) {
        const [, , min, maxAge] = AGE_WINDOWS[column];
        const period = ageLabel(min, maxAge);
        const label = `${group.format} · ${period}`;
        const detail = `${label} · ${integer.format(items.length)} ads · ${chartPercent(items.length, dated[index])} of ${integer.format(dated[index])} dated ads in this format`;
        const text = relative ? chartPercent(items.length, dated[index]) : integer.format(items.length);
        const button = mark(text, detail, detail, readout, () => drill(items, label), { class: 'chart-heat-cell' });
        button.dataset.heat = relative && !dated[index] ? 'unavailable' :
          String(heatLevel(max ? value(items.length, index) / max : 0));
        row.insertCell().append(button);
        buttons.push(button);
      }
      row.insertCell().textContent = integer.format(dated[index]);
      const unavailable = row.insertCell();
      unavailable.className = 'heat-unavailable';
      unavailable.textContent = integer.format(group.missing.length);
    }
    wrap.append(table);
    keyGrid(table, buttons, { up: -AGE_WINDOWS.length });
    stage.replaceChildren(wrap, heatLegend(max, relative),
      muted(`${integer.format(missing)} matching ads have unavailable launch dates. Percentages use dated ads within each format. A dash indicates no dated denominator.`), readout);
  }
  const initial = state.heatmapMode || 'counts';
  panel.append(chartSwitch('Heatmap values', [['counts', 'Counts'], ['percent', '% within format']], initial, draw), stage);
  draw(initial);
  return panel;
}

export function comparativeMix(groups, drill) {
  const panel = chart('Creative format mix by launch age');
  const readout = chartReadout('Select a format to show its ads.');
  const missing = groups.reduce((sum, group) => sum + group.missing.length, 0);
  const breakdown = el('details', null, { class: 'mix-breakdown' });
  const table = el('table', null);
  const head = table.createTHead().insertRow();
  const body = table.createTBody();
  for (const text of ['Format', '0–6 days', '7+ days']) head.append(el('th', text, { scope: 'col' }));
  const totals = {};
  const buttons = [];
  for (const [key, label] of [['recent', '0–6 days'], ['older', '7+ days']]) {
    const total = groups.reduce((sum, group) => sum + group[key].length, 0);
    totals[key] = total;
    const cohort = el('div', null, { class: 'mix-cohort' });
    const heading = el('h3', label);
    heading.append(el('small', `${integer.format(total)} dated ads`));
    cohort.append(heading);
    panel.append(cohort);
    if (!total) {
      cohort.append(muted('No matching ads in this age group.'));
      continue;
    }
    const bar = el('div', null, { class: 'chart-stack', role: 'group', 'aria-label': label });
    for (const group of groups) {
      const relevant = group[key];
      if (!relevant.length) continue;
      const scope = `${group.format} · ${label}`;
      const detail = `${scope} · ${integer.format(relevant.length)} of ${integer.format(total)} dated ads (${chartPercent(relevant.length, total)})`;
      const segment = mark('', detail, detail, readout, () => drill(relevant, scope), { 'data-format': formatKey(group.format) });
      segment.style.flexGrow = String(relevant.length);
      segment.append(el('span', chartPercent(relevant.length, total), { 'aria-hidden': 'true' }));
      bar.append(segment);
      buttons.push(segment);
    }
    cohort.append(bar);
  }
  for (const group of groups) {
    const row = body.insertRow();
    row.append(el('th', group.format, { scope: 'row' }));
    for (const key of ['recent', 'older']) row.insertCell().textContent = `${integer.format(group[key].length)} · ${chartPercent(group[key].length, totals[key])}`;
  }
  breakdown.append(el('summary', 'Format counts and percentages'), table);
  panel.append(formatLegend(), muted(`${integer.format(missing)} matching ads have unavailable launch dates and are excluded.`), readout, breakdown);
  keyGrid(panel, buttons);
  return panel;
}

export function launchCalendar(rows, { entries, now, drill }, state) {
  const panel = chart('Reported launch calendar', muted('Observed launches among matching collected ads. A zero does not establish that no ads launched.'));
  panel.classList.add('launch-calendar-card');
  const stage = el('div', null, { class: 'calendar-stage' });
  function draw(periods) {
    state.calendarDays = periods;
    panel.dataset.calendarRange = periods;
    const activity = launchActivity(rows, now, { days: 1, periods: Number(periods) });
    const { buckets } = activity;
    stage.replaceChildren();
    if (!buckets.length) {
      stage.append(muted(dateScope(activity, rows.length)), el('p', 'No matching ads with a valid reported launch date.', { class: 'empty' }));
      return;
    }
    const first = buckets[0].start;
    const last = buckets.at(-1).start;
    const weekday = (new Date(first).getUTCDay() + 6) % 7;
    const weeks = Math.ceil((weekday + buckets.length) / 7);
    const groups = launchWindowRows(entries, buckets);
    const max = Math.max(...buckets.map(({ count }) => count));
    const wrap = el('div', null, { class: 'calendar-scroll' });
    const grid = el('div', null, { class: 'intel-calendar', role: 'group', 'aria-label': 'Calendar of reported UTC launches' });
    grid.style.setProperty('--calendar-weeks', String(weeks));
    const readout = chartReadout('Arrow keys move between dates. Select a date to show its ads.');
    for (const [index, day] of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].entries()) {
      const label = el('span', day, { class: 'calendar-weekday' });
      label.style.gridRow = String(index + 2);
      grid.append(label);
    }
    const buttons = [];
    let month = '';
    let lastMonthLabel;
    for (let i = 0; i < weeks * 7; i++) {
      const bucket = buckets[i - weekday];
      const column = Math.floor(i / 7) + 2;
      const row = i % 7 + 2;
      let cell;
      if (bucket) {
        const date = fullDate.format(bucket.start);
        const text = `${date} · ${integer.format(bucket.count)} reported launches`;
        cell = mark('', text, text, readout, () => drill(groups[i - weekday], `Reported launches · ${date}`), { class: 'chart-heat-cell' });
        cell.dataset.heat = String(heatLevel(max ? bucket.count / max : 0));
        if (bucket.count) cell.append(el('span', null, { class: 'calendar-positive', 'aria-hidden': 'true' }));
        buttons.push(cell);
        const currentMonth = monthName.format(bucket.start);
        if (currentMonth !== month) {
          if (lastMonthLabel?.style.gridColumn === String(column)) {
            lastMonthLabel.textContent += ` / ${currentMonth}`;
          } else {
            lastMonthLabel = el('span', currentMonth, { class: 'calendar-month' });
            lastMonthLabel.style.gridColumn = String(column);
            grid.append(lastMonthLabel);
          }
          month = currentMonth;
        }
      } else {
        cell = el('span', '', { class: 'calendar-outside', 'aria-hidden': 'true' });
      }
      cell.style.gridColumn = String(column);
      cell.style.gridRow = String(row);
      grid.append(cell);
    }
    wrap.append(grid);
    keyGrid(grid, buttons, { left: -7, up: -1 });
    stage.append(muted(`${fullDate.formatRange(first, last)} · Ends at the latest valid matching launch (UTC)`),
      muted(dateScope(activity, rows.length)), wrap, heatLegend(max, false, true), readout);
  }
  const initial = state.calendarDays || '30';
  panel.append(chartSwitch('Calendar window', [['30', '30 days'], ['90', '90 days'], ['180', '180 days']], initial, draw), stage);
  draw(initial);
  return panel;
}
