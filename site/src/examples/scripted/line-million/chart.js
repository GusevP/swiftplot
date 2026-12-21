import { lineChart } from 'swiftplot/charts';

/**
 * A random walk of n steps: x is the step, y where the walk has got to.
 * @param {number} n
 */
export function walk(n) {
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  for (let i = 0, v = 0; i < n; i++) {
    v += Math.random() - 0.5;
    x[i] = i;
    y[i] = v;
  }
  return { x, y };
}

/** @param {HTMLElement} el */
export function mount(el) {
  const chart = lineChart(el, {
    data: walk(1_000_000),
    x: 'x',
    y: 'y',
    xAxis: { label: 'Step' },
    yAxis: { label: 'Value' },
    zoom: true,
  });
  return { destroy: () => chart.destroy() };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
