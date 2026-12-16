import { lineChart } from 'swiftplot/charts';
import degrees from './periods-degrees.json';
import years from './periods-years.json';

/** @typedef {readonly [number, number]} Period */

/** @type {Period} */
const base = [1961, 1990];
/** @type {Period} */
const latest = [1991, 2020];
/** @type {Period[]} */
const periods = [[1941, 1970], [1971, 2000], latest];
const first = Math.min(...years.map(y => y.year));
const last = Math.max(...years.map(y => y.year));
/**
 * The year nearest x, held to the data's.
 * @param {number} x
 */
const year = x => Math.min(Math.max(Math.round(x), first), last);
const none = degrees.years[0]?.days.map(() => 0) ?? [];
const warmest = degrees.from + none.length - 1;

/**
 * The whole years a brushed or typed range rounds to inside the data, or null for none or fewer than ten.
 * @param {{ x: readonly [number, number] } | null} range
 * @returns {Period | null}
 */
export function wholeYears(range) {
  if (!range) return null;
  const from = Math.max(Math.round(range.x[0]), first);
  const to = Math.min(Math.round(range.x[1]), last);
  return to - from + 1 >= 10 ? [from, to] : null;
}

/**
 * The percent of the period's days whose high fell in each whole degree.
 * @param {Period} period
 */
function shares([from, to]) {
  const sums = degrees.years
    .filter(y => y.year >= from && y.year <= to)
    .reduce((sum, y) => sum.map((s, k) => s + (y.days[k] ?? 0)), none);
  const all = sums.reduce((a, b) => a + b, 0);
  return sums.map(s => (100 * s) / all);
}

const before = shares(base);
/** @param {Period} period */
const name = ([from, to]) => `${from}-${to}`;
/**
 * A row per degree, and one closing the last degree's step at the next.
 * @param {Period} period
 */
export const rows = period => {
  const after = shares(period);
  const bins = before.map((share, k) => ({ degree: degrees.from + k, before: share, after: after[k] ?? 0 }));
  return [...bins, ...bins.slice(-1).map(r => ({ ...r, degree: r.degree + 1 }))];
};
/**
 * The whole degree x falls in, held to the binned ones, as the closing row and a pointer past either end read.
 * @param {number} x
 */
const bin = x => Math.min(Math.max(Math.floor(x), degrees.from), warmest);
export const tooltip = {
  snap: bin,
  /** @param {number} x */
  title: x => {
    const d = bin(x);
    return `${d} to ${d + 1} C`;
  },
};
/** @param {Period} period */
const series = period =>
  /** @type {const} */ ([
    { field: 'before', label: name(base) },
    { field: 'after', label: name(period) },
  ]);
/** @param {Period} period */
const zone = period => [{ x: period, text: name(period) }];

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const form = box.appendChild(document.createElement('form'));
  const row = form.appendChild(document.createElement('p'));
  const note = box.appendChild(document.createElement('p'));
  const top = box.appendChild(document.createElement('div'));
  const below = box.appendChild(document.createElement('div'));
  box.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  row.style.cssText = 'display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0';
  note.style.cssText = 'margin: 4px 0; min-height: 1.5em';
  note.setAttribute('role', 'status');
  top.style.cssText = 'flex: 2; min-height: 0';
  below.style.cssText = 'flex: 3; min-height: 0';

  let period = latest;
  const buttons = periods.map(p => {
    const button = row.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = name(p);
    button.onclick = () => pick(p);
    return button;
  });
  /**
   * @param {string} text
   * @param {number} value
   */
  const field = (text, value) => {
    const label = row.appendChild(document.createElement('label'));
    label.textContent = `${text} `;
    const input = label.appendChild(document.createElement('input'));
    Object.assign(input, { type: 'number', min: first, max: last, required: true, value });
    input.style.width = '5em';
    return input;
  };
  const start = field('From', period[0]);
  const end = field('to', period[1]);
  row.appendChild(document.createElement('button')).textContent = 'Compare';
  /** @param {{ x: readonly [number, number] } | null} range */
  const compare = range => {
    const picked = wholeYears(range);
    if (picked) pick(picked);
    else note.textContent = 'Pick ten years or more to compare them.';
  };
  form.onsubmit = event => {
    event.preventDefault();
    compare({ x: [start.valueAsNumber, end.valueAsNumber] });
  };
  const press = () =>
    periods.forEach((p, i) => {
      const on = name(p) === name(period);
      buttons[i]?.setAttribute('aria-pressed', String(on));
      buttons[i]?.style.setProperty('font-weight', on ? 'bold' : '');
    });

  const yearly = lineChart(top, {
    data: years,
    x: 'year',
    y: [{ field: 'high', label: 'Mean daily high' }],
    brush: true,
    tooltip: { snap: year },
    onBrush(range) {
      if (range) compare(range);
    },
    zones: zone(period),
    xAxis: { label: '', format: { useGrouping: false }, valueFormat: { useGrouping: false } },
    yAxis: { label: 'Mean daily high (C)' },
  });
  const spread = lineChart(below, {
    data: rows(period),
    x: 'degree',
    y: series(period),
    curve: 'step',
    tooltip,
    xAxis: { label: 'Daily high, from (C)' },
    yAxis: { label: 'Share of days (%)' },
  });

  /** @param {Period} next */
  function pick(next) {
    period = next;
    note.textContent = '';
    start.valueAsNumber = next[0];
    end.valueAsNumber = next[1];
    press();
    yearly.update({ zones: zone(period) });
    spread.update({ data: rows(period), y: series(period) });
  }
  press();

  return {
    destroy() {
      yearly.destroy();
      spread.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
