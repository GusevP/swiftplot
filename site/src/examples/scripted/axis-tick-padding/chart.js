import { barChart } from 'swiftplot/charts';

const regions = [
  { region: 'North', sales: 42 },
  { region: 'East', sales: 35 },
  { region: 'South', sales: 51 },
  { region: 'West', sales: 28 },
  { region: 'Centre', sales: 46 },
];
const trends = ['up', 'down', 'up', 'flat', 'up'];
/** @type {Record<string, string>} */
const symbols = { up: '▲', down: '▼', flat: '●' };
/** @type {Record<string, string>} */
const colors = { up: '#16a34a', down: '#dc2626', flat: '#64748b' };

/** @param {HTMLElement} el */
export function mount(el) {
  const chart = barChart(el, {
    data: regions,
    x: 'region',
    y: 'sales',
    xAxis: { label: '', tickPadding: 26 },
    yAxis: { label: 'Sales (k)' },
  });
  const marks = trends.map(trend => {
    const mark = chart.overlay.appendChild(document.createElement('span'));
    mark.textContent = symbols[trend] ?? '';
    mark.style.cssText = `position:absolute;transform:translateX(-50%);margin-top:6px;font-size:12px;line-height:1;color:${colors[trend]}`;
    return mark.style;
  });

  // Set after the handle is there: given to barChart(), onLayout would first run before it returns.
  chart.update({
    onLayout({ height, margin, xPx }) {
      if (!xPx) return;
      marks.forEach((style, i) => {
        style.left = `${xPx(i)}px`;
        style.top = `${height - margin.bottom}px`;
      });
    },
  });
  return chart;
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
