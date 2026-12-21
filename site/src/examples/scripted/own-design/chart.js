import { barChart, lineChart } from 'swiftplot/charts';

export const months = [
  { month: '2026-01-01', visits: 120, signups: 64, orders: 31 },
  { month: '2026-02-01', visits: 134, signups: 70, orders: 36 },
  { month: '2026-03-01', visits: 128, signups: 81, orders: 40 },
  { month: '2026-04-01', visits: 152, signups: 77, orders: 38 },
  { month: '2026-05-01', visits: 171, signups: 92, orders: 47 },
  { month: '2026-06-01', visits: 163, signups: 99, orders: 52 },
  { month: '2026-07-01', visits: 188, signups: 95, orders: 49 },
  { month: '2026-08-01', visits: 204, signups: 108, orders: 58 },
];

/**
 * @typedef {{
 *   theme?: import('swiftplot').Theme;
 *   colors?: string[];
 *   curve?: 'linear' | 'step' | 'smooth';
 *   lineWidth?: number;
 *   fill?: boolean | import('swiftplot').Gradient;
 *   points?: boolean;
 *   radius?: number;
 *   maxBarWidth?: number;
 *   grid?: boolean | 'x' | 'y' | 'both';
 *   dim?: number;
 *   sparkline?: boolean;
 *   legend?: boolean;
 *   box?: Record<string, string>;
 * }} Design
 */

/** @type {Record<string, Design>} */
export const designs = {
  Default: {},
  0.18: { curve: 'linear', lineWidth: 1.5, fill: false, radius: 0 },
  Tile: { sparkline: true, legend: true },
  Night: {
    theme: { text: '#d6dbe4', muted: '#9aa3b2', grid: '#1d2330', surface: '#0d1117', border: '#2a3242' },
    colors: ['#38bdf8', '#f472b6', '#a3e635'],
    lineWidth: 2.5,
    points: true,
    radius: 6,
    maxBarWidth: 28,
    dim: 0.2,
  },
  Print: {
    theme: { text: '#111111', muted: '#444444', grid: '#d4d4d4', surface: '#ffffff', border: '#8a8a8a' },
    colors: ['#111111', '#555555', '#777777'],
    curve: 'step',
    lineWidth: 1,
    fill: false,
    radius: 0,
    grid: 'both',
    box: { 'font-family': 'Georgia, serif', '--swiftplot-font-size': '13px' },
  },
};

export const keys = /** @type {const} */ ({
  line: ['theme', 'colors', 'grid', 'dim', 'curve', 'lineWidth', 'fill', 'points', 'sparkline', 'legend'],
  bar: ['theme', 'colors', 'grid', 'dim', 'radius', 'maxBarWidth'],
});

/** @param {string} color */
const luminance = color => {
  const [r, g, b] = /** @type {[number, number, number]} */ (
    [1, 3, 5].map(i => {
      const c = parseInt(color.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    })
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** The WCAG contrast of two colours written #rrggbb. @param {string} a @param {string} b */
const contrast = (a, b) => {
  const [hi, lo] = /** @type {[number, number]} */ ([luminance(a), luminance(b)].sort((p, q) => q - p));
  return (hi + 0.05) / (lo + 0.05);
};
/** @param {number} h @param {number} s @param {number} l */
const hsl = (h, s, l) => {
  const a = s * Math.min(l, 1 - l);
  const f = (/** @type {number} */ n) => {
    const k = (n + h / 30) % 12;
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
};
/** The colour of hue h and saturation s nearest lightness l, stepping away from the surface, that keeps ratio on it. */
const against = (
  /** @type {string} */ surface,
  /** @type {boolean} */ dark,
  /** @type {number} */ h,
  /** @type {number} */ s,
  /** @type {number} */ l,
  /** @type {number} */ ratio,
) => {
  for (let step = 0; ; step++) {
    const color = hsl(h, s, Math.min(1, Math.max(0, l + (dark ? step : -step) / 100)));
    if (contrast(color, surface) >= ratio || step > 100) return color;
  }
};

/**
 * A design drawn at random from bounded choices, so that every draw stays readable.
 * @param {() => number} random @param {boolean} [dark] a dark surface; left out, drawn at random too @returns {Design}
 */
export function randomDesign(random, dark = random() < 0.5) {
  /** @template T @param {readonly T[]} list @returns {T} */
  const pick = list => /** @type {T} */ (list[Math.floor(random() * list.length)]);
  const between = (/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ step) =>
    +(from + Math.round((random() * (to - from)) / step) * step).toFixed(2);
  const hue = Math.floor(random() * 360);
  const lightness = dark ? between(0.06, 0.16, 0.01) : between(0.94, 1, 0.01);
  const surface = hsl(hue, 0.25, lightness);
  const grey = (/** @type {number} */ ratio) => against(surface, dark, hue, 0.12, lightness, ratio);
  const first = Math.floor(random() * 360);
  const saturation = between(0.7, 0.95, 0.05);
  const tint = between(0, 0.4, 0.05);
  return {
    theme: {
      text: grey(7),
      muted: grey(4.5),
      grid: hsl(hue, 0.12, lightness + (dark ? 0.06 : -0.06)),
      surface,
      border: hsl(hue, 0.12, lightness + (dark ? 0.12 : -0.12)),
    },
    colors: [0, 1, 2].map(i => against(surface, dark, (first + i * 120) % 360, saturation, 0.5, 3)),
    curve: pick(/** @type {const} */ (['linear', 'step', 'smooth'])),
    lineWidth: between(1, 4, 0.5),
    fill: tint ? { from: tint, to: 0, toward: 'down' } : false,
    points: random() < 0.3,
    radius: between(0, 12, 1),
    maxBarWidth: between(16, 64, 4),
    grid: pick(/** @type {const} */ ([false, 'x', 'y', 'both'])),
    dim: between(0.15, 0.5, 0.05),
    box: {
      'font-family': pick(['system-ui, sans-serif', 'Georgia, serif', 'ui-monospace, monospace']),
      '--swiftplot-font-size': `${between(11, 14, 1)}px`,
    },
  };
}

/** @param {Design} design @param {readonly (keyof Design)[]} of */
export const propsOf = (design, of) =>
  Object.fromEntries(of.flatMap(k => (design[k] === undefined ? [] : [[k, design[k]]])));

/** @param {HTMLElement} el */
export function mount(el) {
  const box = el.appendChild(document.createElement('div'));
  const buttons = box.appendChild(document.createElement('div'));
  const row = box.appendChild(document.createElement('div'));
  const shown = box.appendChild(document.createElement('div'));
  box.style.cssText = 'height: 100%; box-sizing: border-box; padding: 12px; overflow: auto';
  buttons.style.cssText = 'display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px';
  row.style.cssText = 'display: flex; gap: 12px';
  shown.style.cssText = 'display: flex; flex-wrap: wrap; gap: 0 24px; font-size: 12px';
  const host = (/** @type {string} */ name) => {
    const div = row.appendChild(document.createElement('div'));
    div.dataset.chart = name;
    div.style.cssText = 'flex: 1 1 0; min-width: 0; height: 180px';
    return div;
  };
  const charts = /** @type {const} */ ([
    [lineChart(host('one'), { data: months, x: 'month', y: 'visits' }), keys.line],
    [lineChart(host('three'), { data: months, x: 'month', y: ['visits', 'signups', 'orders'] }), keys.line],
    [barChart(host('bars'), { data: months, x: 'month', y: 'orders' }), keys.bar],
  ]);
  const code = (/** @type {string} */ title, /** @type {string} */ name) => {
    const at = shown.appendChild(document.createElement('figure'));
    at.style.margin = '0';
    at.appendChild(document.createElement('figcaption')).textContent = title;
    const pre = at.appendChild(document.createElement('pre'));
    pre.dataset.props = name;
    return pre;
  };
  const shownLine = code('lineChart', 'line');
  const shownBar = code('barChart', 'bar');
  const shownBox = code('CSS on the box', 'box');

  /** @type {Design} */
  let design = {};
  const show = () => {
    shownLine.textContent = JSON.stringify(propsOf(design, keys.line), null, 2);
    shownBar.textContent = JSON.stringify(propsOf(design, keys.bar), null, 2);
    shownBox.textContent = Object.entries(design.box ?? {})
      .map(([name, value]) => `${name}: ${value};`)
      .join('\n');
  };
  // update() merges its patch, so a key the new design leaves out is passed as undefined to drop the old value.
  const apply = (/** @type {Design} */ next) => {
    for (const name of Object.keys(design.box ?? {})) box.style.removeProperty(name);
    for (const [name, value] of Object.entries(next.box ?? {})) box.style.setProperty(name, value);
    box.style.background = next.theme?.surface ?? '';
    box.style.color = next.theme?.text ?? '';
    design = next;
    for (const [chart, of] of charts) {
      chart.update(Object.fromEntries(of.map(k => [k, next[k]])));
      chart.refresh();
    }
    show();
  };
  const button = (/** @type {string} */ name, /** @type {() => Design} */ next) => {
    const b = buttons.appendChild(document.createElement('button'));
    b.textContent = name;
    b.onclick = () => apply(next());
  };
  for (const [name, next] of Object.entries(designs)) button(name, () => next);
  button('Random', () => randomDesign(Math.random));
  show();
  return {
    destroy() {
      for (const [chart] of charts) chart.destroy();
      box.remove();
    },
  };
}

const el = document.getElementById('chart');
export const chart = el ? mount(el) : undefined;
