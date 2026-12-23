import { barChart } from 'swiftplot/charts';
import 'swiftplot/geometry'; // once in the app, or onGeometry is never called

const quarters = [
  { quarter: 'Q1', northPhones: 42, northLaptops: 31, southPhones: 36, southLaptops: 22 },
  { quarter: 'Q2', northPhones: 51, northLaptops: 28, southPhones: 33, southLaptops: 40 },
  { quarter: 'Q3', northPhones: 38, northLaptops: 45, southPhones: 47, southLaptops: 26 },
  { quarter: 'Q4', northPhones: 64, northLaptops: 39, southPhones: 52, southLaptops: 48 },
];
// Each region has a stack: the series at its bottom and the one on its top.
/** @type {{ symbol: string, bottom: 'northPhones' | 'southPhones', top: 'northLaptops' | 'southLaptops' }[]} */
const stacks = [
  { symbol: 'N', bottom: 'northPhones', top: 'northLaptops' },
  { symbol: 'S', bottom: 'southPhones', top: 'southLaptops' },
];
const sold = () => Math.round(20 + Math.random() * 45);

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const row = box.appendChild(document.createElement('p'));
  const host = box.appendChild(document.createElement('div'));
  box.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  row.style.cssText = 'margin: 0 0 8px';
  host.style.cssText = 'flex: 1; min-height: 0';

  let rows = quarters;
  const chart = barChart(host, {
    data: rows,
    x: 'quarter',
    y: [
      { field: 'northPhones', label: 'North, phones' },
      { field: 'northLaptops', label: 'North, laptops' },
      { field: 'southPhones', label: 'South, phones' },
      { field: 'southLaptops', label: 'South, laptops' },
    ],
    stack: true,
    group: { northPhones: 'North', northLaptops: 'North', southPhones: 'South', southLaptops: 'South' },
    maxBarWidth: 36,
    xAxis: { tickPadding: 30 },
    yAxis: { domain: [0, 150] },
  });

  /** @param {string} css */
  const node = css => {
    const span = chart.overlay.appendChild(document.createElement('span'));
    span.style.cssText = `position:absolute;font-size:11px;${css}`;
    return span;
  };
  // Made once and then only moved: a node made anew runs no transition.
  const nodes = rows.flatMap((_, row) =>
    stacks.map(stack => ({
      ...stack,
      row,
      badge: node(
        'width:18px;margin:6px 0 0 -9px;line-height:18px;border-radius:9px;text-align:center;background:light-dark(#e2e8f0,#334155)',
      ),
      total: node('transform:translate(-50%,-100%);margin-top:-3px;font-weight:600'),
    })),
  );

  // Set after the handle is there: given to barChart(), onGeometry would first run before it returns.
  chart.update({
    onGeometry(geometry) {
      const timing = geometry?.transition;
      const transition = timing ? `all ${timing.duration}ms ${timing.easing}` : 'none';
      for (const { symbol, bottom, top, row, badge, total } of nodes) {
        const [foot, head] = [geometry?.box(bottom, row), geometry?.box(top, row)];
        // A series hidden in the legend has no box: the other one carries both nodes.
        const bar = head ?? foot;
        badge.hidden = total.hidden = !bar;
        const r = rows[row];
        if (!geometry || !bar || !r) continue;
        badge.textContent = symbol;
        total.textContent = String((foot ? r[bottom] : 0) + (head ? r[top] : 0));
        badge.style.transition = total.style.transition = transition;
        badge.style.left = total.style.left = `${(bar.x1 + bar.x2) / 2}px`;
        badge.style.top = `${geometry.plot.y2}px`;
        total.style.top = `${bar.y1}px`;
      }
    },
  });

  const button = row.appendChild(document.createElement('button'));
  button.textContent = 'New sales';
  button.onclick = () => {
    rows = rows.map(({ quarter }) => ({
      quarter,
      northPhones: sold(),
      northLaptops: sold(),
      southPhones: sold(),
      southLaptops: sold(),
    }));
    chart.update({ data: rows });
  };
  return {
    destroy() {
      chart.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
