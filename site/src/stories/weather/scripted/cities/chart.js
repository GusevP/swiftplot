import { scatterChart } from 'swiftplot/charts';
import data from './cities.json';

/** @typedef {'hot' | 'above'} Metric */

/** @type {{ metric: Metric; label: string }[]} */
const metrics = [
  { metric: 'hot', label: 'Days of 30 C or more' },
  { metric: 'above', label: "Days above the city's 1961-1990 95th percentile" },
];
const change = new Intl.NumberFormat('en', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const names = data.periods.map(([from = 0, to = 0]) => `${from}-${to}`);
const years = data.periods.map(([from = 0, to = 0]) => to - from + 1);

/**
 * A row for each city and period, the cities by the change in days a year, the largest rise first, each named with it.
 * @param {Metric} metric
 */
export function rowsFor(metric) {
  return data.cities
    .map(c => {
      const [early = 0, late = 0] = c[metric];
      const [ya = 1, yb = 1] = years;
      // Over whole counts, so that two equal changes tie exactly.
      return { c, by: (late * ya - early * yb) / (ya * yb) };
    })
    .sort((a, b) => b.by - a.by || a.c.city.localeCompare(b.c.city))
    .flatMap(({ c, by }) =>
      c[metric].map((n, i) => ({
        city: `${c.city} (${change.format(by)})`,
        period: names[i] ?? '',
        days: Math.round((10 * n) / (years[i] ?? 1)) / 10,
      })),
    );
}

const xAxis = { label: 'Days a year' };

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const row = box.appendChild(document.createElement('p'));
  const host = box.appendChild(document.createElement('div'));
  row.style.cssText = 'display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 8px';

  /** @type {Metric} */
  let metric = 'hot';
  const buttons = metrics.map(m => {
    const button = row.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = m.label;
    button.onclick = () => pick(m.metric);
    return button;
  });
  const press = () =>
    metrics.forEach((m, i) => {
      const on = m.metric === metric;
      buttons[i]?.setAttribute('aria-pressed', String(on));
      buttons[i]?.style.setProperty('font-weight', on ? 'bold' : '');
    });

  const chart = scatterChart(host, {
    data: rowsFor(metric),
    x: 'days',
    y: 'city',
    series: 'period',
    xAxis,
    height: 320,
  });

  /** @param {Metric} next */
  function pick(next) {
    metric = next;
    press();
    chart.update({ data: rowsFor(metric) });
  }
  press();

  return {
    destroy() {
      chart.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
