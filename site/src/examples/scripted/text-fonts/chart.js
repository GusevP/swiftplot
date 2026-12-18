import { barChart } from 'swiftplot/charts';

const revenue = [
  { quarter: 'Q1', online: 42, retail: 31 },
  { quarter: 'Q2', online: 48, retail: 29 },
  { quarter: 'Q3', online: 57, retail: 27 },
  { quarter: 'Q4', online: 69, retail: 33 },
];

const css = `
.roles {
  --swiftplot-tick-font-weight: 600;
  --swiftplot-axis-title-font-style: italic;
  --swiftplot-data-label-font-size: 14px;
  --swiftplot-legend-font-weight: 600;
  --swiftplot-annotation-font-style: italic;
}
`;

const roles = /** @type {const} */ ([
  ['tick', 'Ticks'],
  ['axisTitle', 'Axis titles'],
  ['dataLabel', 'Values on bars'],
  ['legend', 'Legend'],
  ['annotation', 'Rule text'],
]);
/** @type {Record<string, import('swiftplot').FontFace>} */
const looks = { 'as the chart': {}, bold: { weight: 700 }, larger: { size: 15 } };

/**
 * @param {HTMLElement} at
 * @param {string} label
 * @param {string[]} values
 * @param {(value: string) => void} onChange
 */
function choice(at, label, values, onChange) {
  const host = at.appendChild(document.createElement('label'));
  const select = document.createElement('select');
  select.append(...values.map(value => new Option(value)));
  select.onchange = () => onChange(select.value);
  host.append(label, ' ', select);
}

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const style = box.appendChild(document.createElement('style'));
  const section = box.appendChild(document.createElement('section'));
  const controls = box.appendChild(document.createElement('div'));
  style.textContent = css;
  box.style.cssText = 'display: flex; flex-direction: column; height: 100%; overflow: hidden';
  controls.style.cssText = 'display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 8px 0 0';
  section.style.cssText = 'flex: 1; min-height: 140px';

  /** @type {import('swiftplot').FontOptions} */
  const font = {};
  const chart = barChart(section, {
    data: revenue,
    x: 'quarter',
    y: ['online', 'retail'],
    text: true,
    rules: [{ y: 60, text: 'Target', dash: true }],
    xAxis: { label: 'Quarter' },
    yAxis: { label: 'Revenue (k)' },
  });
  const draw = () => chart.update({ font: { ...font } });

  choice(controls, 'Whole chart', ['normal', 'bold'], value => {
    if (value === 'bold') font.weight = 'bold';
    else delete font.weight;
    draw();
  });
  for (const [role, label] of roles)
    choice(controls, label, Object.keys(looks), value => {
      font[role] = looks[value];
      draw();
    });
  const fromCss = controls.appendChild(document.createElement('label'));
  const check = fromCss.appendChild(document.createElement('input'));
  check.type = 'checkbox';
  fromCss.append(' From CSS');
  check.onchange = () => {
    section.classList.toggle('roles', check.checked);
    chart.refresh();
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
