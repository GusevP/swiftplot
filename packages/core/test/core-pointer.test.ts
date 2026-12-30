import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  a11y,
  animate,
  annotate,
  arcs,
  area,
  band,
  brush,
  dark,
  dashed,
  gradient,
  bar,
  box,
  candlestick,
  dots,
  errorBars,
  funnel,
  heatmap,
  hover as hoverOf,
  hoverFocus,
  legend,
  light,
  line,
  log,
  nearestOnLine,
  onClick as onClickOf,
  onHover as onHoverOf,
  onLayout as onLayoutOf,
  onPointerChange as onPointerChangeOf,
  plot,
  radar,
  radialBars,
  rule,
  sankey,
  sequential,
  stack,
  sunburst,
  table,
  ticked,
  ticks,
  time,
  toBlob,
  tooltip,
  treemap,
  whenSettled,
  zoom,
} from '../src/index.js';
import type {
  Axis,
  Col,
  Feature,
  Hover,
  Internals,
  Layout,
  Mark,
  Options,
  TooltipOptions,
} from '../src/index.js';
import type { DotShape, Span } from '../src/types.js';
import { pick } from '../src/features/pointer.js';
import { calendar } from '../src/zone.js';
import { atX, nearest } from '../src/features/describe.js';
import { tabled } from '../src/features/table.js';
import { comboChart } from '../src/charts/combo.js';
import {
  host,
  pixel,
  hover,
  at,
  wheel,
  press,
  release,
  drag,
  click,
  middleOf,
  nextFrame,
  tipOf,
  decode,
  entriesOf,
  twoFrames,
  swatchOf,
  tipRow,
  tipRowsOf,
  tipLines,
  tipBoxOf,
  rulesOf,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import {
  BLUE,
  BLUE_PIXEL,
  CATEGORY,
  GREEN,
  GREEN_PIXEL,
  RED,
  RED_PIXEL,
  WHITE,
  ab,
  boxIn,
  bubble,
  candles,
  channels,
  clickable,
  crossOf,
  flat,
  frame,
  grab,
  inBox,
  inky,
  internalsOf,
  laidOut,
  lastMark,
  leave,
  mounted,
  nearText,
  oneBar,
  padded,
  pie,
  pile,
  rgb,
  ringAt,
  ringed,
  sameImage,
  second,
  texts,
  twoLines,
  unsized,
  varHost,
  warnings,
  windowed,
  xText,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

const rounded = (v: object) =>
  JSON.parse(JSON.stringify(v, (_, n) => (typeof n === 'number' ? +n.toFixed(6) : n)));
// Two rising lines, one on each y axis, each axis fitted to the x window: [0.2, 0.5] and [0, 50] at the start.
const fittedPair = (more: Partial<Options> = {}) =>
  windowed({
    width: 200,
    y: { domain: 'data', label: '', fit: 'window' },
    y2: { domain: 'data', label: '', fit: 'window' },
    view: { x: [0, 5] },
    marks: [line({ x: [0, 10], y: [0.2, 0.8], color: RED }), second([0, 100], { curve: 'linear' })],
    use: [zoom({ axes: 'xy' })],
    ...more,
  });

test('a drag along both axes pans x alone until it leaves the level, so fitted y axes go on fitting, and then holds both', async () => {
  const onViewChange = vi.fn();
  const { el, internals } = fittedPair({ onViewChange });
  drag(el, [150, 50], [110, 57]);
  await nextFrame();
  expect(rounded(internals.view())).toEqual({ x: [1, 6], y: [0.26, 0.56], y2: [10, 60] });
  expect(rounded(onViewChange.mock.lastCall![0])).toEqual({ x: [1, 6] });

  drag(el, [150, 50], [150, 78]);
  await nextFrame();
  expect(rounded(internals.view())).toEqual({ x: [1, 6], y: [0.32, 0.62], y2: [20, 70] });
  expect(rounded(onViewChange.mock.lastCall![0])).toEqual({ x: [1, 6], y: [0.32, 0.62], y2: [20, 70] });

  drag(el, [150, 50], [110, 50]);
  await nextFrame();
  expect(rounded(internals.view())).toEqual({ x: [2, 7], y: [0.32, 0.62], y2: [20, 70] });
});

test('a drag that leaves the level on its way pans y from what was shown there, upwards as well, and stays lifted', async () => {
  const slanted = fittedPair();
  // Level at its midpoint, 12 px up at its end: y starts from the spans fitted to the x window of that moment.
  drag(slanted.el, [150, 50], [110, 38]);
  await nextFrame();
  expect(rounded(slanted.internals.view())).toEqual({ x: [1, 6], y: [0.218, 0.518], y2: [3, 53] });

  const back = fittedPair();
  press(back.el, 'pointerdown', 150, 50);
  press(back.el, 'pointermove', 150, 38);
  press(back.el, 'pointermove', 150, 46);
  release(back.el, 150, 46);
  await nextFrame();
  expect(rounded(back.internals.view())).toEqual({ x: [0, 5], y: [0.212, 0.512], y2: [2, 52] });
});

test('a lifted drag that cannot move an axis shown whole gives it no window', async () => {
  const { el, internals, chart } = windowed({
    y: { domain: 'data', label: '' },
    marks: [line({ x: [0, 10], y: [0.2, 0.8], color: RED })],
    use: [zoom({ axes: 'xy' })],
  });
  drag(el, [50, 50], [50, 80]);
  await nextFrame();
  chart.update({ marks: [line({ x: [0, 10], y: [0.2, 2], color: RED })] });
  expect(internals.view().y).toEqual([0.2, 2]);
});

test('a drag that pans y alone pans it from the first pixels', async () => {
  const { el, internals } = windowed({ view: { y: [0.25, 0.75] }, use: [zoom({ axes: 'y' })] });
  drag(el, [50, 50], [50, 56]);
  await nextFrame();
  expect(internals.view().y.map(v => +v.toFixed(6))).toEqual([0.28, 0.78]);
});

const LIME = [0, 255, 0, 255];
const MUTED = [...channels(light.muted), 255];
const thick = (color: string, label?: string) =>
  line({ x: [0, 10], y: [0.5, 0.5], curve: 'step', color, width: 10, label });
const oneDot = (color: string, n: number) =>
  dots({
    x: Float64Array.from({ length: n }, (_, i) => (i ? 0 : 5)),
    y: new Float64Array(n).fill(0.5),
    r: new Float64Array(n).fill(6),
    color,
  });

test.each([
  ['a line', thick],
  ['a bar', (c: string) => oneBar(c, 1)],
  ['dots', (c: string) => oneDot(c, 1)],
])('%s draws a CSS variable colour on the canvas', (_, mark) => {
  const el = varHost();
  plot(el, { ...frame, marks: [mark('var(--c)')] });
  expect(pixel(el, 50, 50)).toEqual(LIME);
});

test.each([
  ['a bar', oneBar],
  ['dots', oneDot],
])('%s draws a CSS variable colour on WebGL, translucent ones too', (_, mark) => {
  const el = varHost();
  plot(el, { ...frame, marks: [mark('var(--c)', 20_000)] });
  expect(pixel(el, 50, 50, 1)).toEqual(LIME);

  const faint = varHost({ '--c': 'rgba(0, 0, 255, 0.5)' });
  plot(faint, { ...frame, marks: [mark('var(--c)', 20_000)] });
  const [r, g, b, a] = pixel(faint, 50, 50, 1);
  expect([r, g, b]).toEqual([0, 0, 255]);
  expect(Math.abs(a! - 128)).toBeLessThanOrEqual(1);
});

test('gradient stops, slices and ribbons draw CSS variable colours', () => {
  const blended = varHost();
  plot(blended, {
    ...frame,
    marks: [bar({ x1: [0], x2: [10], y1: [0], y2: [1], color: RED, fill: gradient('var(--c)', 'var(--c)') })],
  });
  expect(pixel(blended, 50, 50)).toEqual(LIME);

  const swept = varHost();
  plot(swept, { ...pie, marks: [arcs({ values: [1], colors: ['var(--c)'], sweep: 0.4 })] });
  const [r, g, b, a] = pixel(swept, 49, 5);
  expect([r, g, b]).toEqual([0, 255, 0]);
  expect(a).toBeGreaterThan(240);

  for (const blend of [false, true]) {
    const flowing = varHost();
    plot(flowing, {
      width: 100,
      height: 100,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      frame: 'blank',
      marks: [
        sankey({ nodes: ['A', 'B'], source: [0], target: [1], value: [1], colors: ['var(--c)'], blend }),
      ],
    });
    expect(pixel(flowing, 5, 50)).toEqual(LIME);
    const ribbon = pixel(flowing, 50, 50);
    expect([ribbon[0], ribbon[2]]).toEqual([0, 0]);
    expect(ribbon[1]).toBeGreaterThan(250);
    expect(ribbon[3]).toBeGreaterThan(90);
  }
});

const shown = (color: string, mark: Mark, nth: number, at: [number, number], vars = {}, scheme = 'light') => {
  const el = varHost(vars);
  el.style.colorScheme = scheme;
  plot(el, { ...frame, ...(mark.type === 'sankey' && { frame: 'blank' as const }), marks: [mark] });
  return pixel(el, ...at, nth);
};
const sankeyOf = (color: string) =>
  sankey({ nodes: ['A', 'B'], source: [0], target: [1], value: [1], colors: [color], blend: true });
const wherever: [string, (c: string) => Mark, number, [number, number]][] = [
  ['a line', thick, 0, [50, 50]],
  ['WebGL bars', c => oneBar(c, 20_000), 1, [50, 50]],
  [
    'a gradient stop',
    c => bar({ x1: [4], x2: [6], y1: [0], y2: [1], color: '#888', fill: gradient(c, c) }),
    0,
    [50, 50],
  ],
  [
    "a bar's colour under a gradient",
    c => bar({ x1: [4], x2: [6], y1: [0], y2: [1], color: c, fill: gradient(1, 1) }),
    0,
    [50, 50],
  ],
  ['a sankey blend', sankeyOf, 0, [50, 50]],
];

test.each([
  ['a bare oklch()', 'oklch(0.8664 0.2948 142.5)', {}, 'light', '#00ff00'],
  ['oklch() behind a variable', 'var(--x)', { '--x': 'oklch(0.8664 0.2948 142.5)' }, 'light', '#00ff00'],
  ['a bare light-dark() under a light root', 'light-dark(#00ff00, #0000ff)', {}, 'light', '#00ff00'],
  ['a bare light-dark() under a dark root', 'light-dark(#00ff00, #0000ff)', {}, 'dark', '#0000ff'],
  ['a mixed-case Light-DARK() under a dark root', 'Light-DARK(#00ff00, #0000ff)', {}, 'dark', '#0000ff'],
  ['rgb() of bare channels', 'rgb(var(--x))', { '--x': '255 0 0' }, 'light', '#ff0000'],
  [
    'rgb() of bare channels and an opacity',
    'rgb(var(--x) / 0.5)',
    { '--x': '255 0 0' },
    'light',
    'rgba(255, 0, 0, 0.5)',
  ],
  ['hsl() of bare channels', 'hsl(var(--x))', { '--x': '120 100% 50%' }, 'light', '#00ff00'],
])(
  '%s draws as its hex on the canvas, on WebGL, in gradients and in a sankey blend',
  (_, color, vars, scheme, hex) => {
    const warn = warnings();
    const off = wherever.flatMap(([name, mark, nth, at]) => {
      const got = shown(color, mark(color), nth, at, vars, scheme);
      const want = shown(hex, mark(hex), nth, at);
      return want[3] && got.every((v, i) => Math.abs(v - want[i]!) <= 2) ? [] : [[name, got, want]];
    });
    expect(off).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  },
);

test("a custom mark's fill and stroke, and the theme's own colours, may be CSS variables", () => {
  const el = varHost({ '--c': '#00ff00', '--grid': '#0000ff', '--text': '#ff00ff' });
  const custom: Mark = {
    type: 'custom',
    color: 'var(--c)',
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: ({ ctx, dpr }) => ({
      paint() {
        ctx.fillStyle = 'var(--c)';
        ctx.fillRect(0, 0, 10 * dpr, 10 * dpr);
        ctx.strokeStyle = 'var(--c)';
        ctx.lineWidth = 10 * dpr;
        ctx.strokeRect(30 * dpr, 30 * dpr, 40 * dpr, 40 * dpr);
      },
    }),
  };
  plot(el, {
    ...frame,
    y: {
      domain: [0, 1],
      label: '',
      scale: () => ({ lo: 0, hi: 1, ticks: [{ value: 0.2, label: 'fifth' }] }),
    },
    theme: { ...light, grid: 'var(--grid)', text: 'var(--text)' },
    marks: [custom],
  });
  expect(pixel(el, 5, 5)).toEqual(LIME);
  expect(pixel(el, 30, 50)).toEqual(LIME);
  expect(pixel(el, 90, 80)).toEqual([0, 0, 255, 255]);
  const tick = [...el.querySelectorAll('div')].find(d => d.textContent === 'fifth')!;
  expect(getComputedStyle(tick).color).toBe('rgb(255, 0, 255)');
});

test.each([
  ['var(--missing, #f00)', RED_PIXEL],
  ['var(--missing, currentColor)', [1, 2, 3, 255]],
  ['var(--black)', [0, 0, 0, 255]],
  ['var(--white)', [255, 255, 255, 255]],
  ['var(--clear)', [0, 0, 0, 0]],
])('%s has a value and draws it without a warning', (color, expected) => {
  const warn = warnings();
  const el = varHost({ '--black': '#000', '--white': '#fff', '--clear': 'transparent' });
  el.style.color = 'rgb(1, 2, 3)';
  plot(el, {
    ...frame,
    y: { ...frame.y, scale: () => ({ lo: 0, hi: 1, ticks: [] }) },
    marks: [thick(color)],
  });
  expect(pixel(el, 50, 50)).toEqual(expected);
  expect(warn).not.toHaveBeenCalled();
});

test.each([
  ['currentColor', 'var(--missing, currentColor)'],
  ['a property that does not inherit', 'var(--own)'],
  ['an escaped name of one', 'var(--own\\.b)'],
  ['a hex escape in its name', 'var(--o\\77 n)'],
  ['a hex escape for its dash', 'var(\\2d-own)'],
  ['one named in a fallback', 'var(--missing, var(--own))'],
  ['a color-scheme', 'var(--missing, light-dark(#f00, #0f0))'],
])("%s is the chart root's, whatever the page's rules give its children", (_, color) => {
  const style = document.createElement('style');
  style.textContent = `
    @property --own { syntax: '<color>'; inherits: false; initial-value: #f00; }
    @property --own\\.b { syntax: '<color>'; inherits: false; initial-value: #f00; }
    .rooted > div { color: #0f0; color-scheme: dark; --own: #0f0; --own\\.b: #0f0; }
    .rooted > div > div { color: #f00 !important; color-scheme: light; --own: #f00; --own\\.b: #f00; }
    .rooted * { flood-color: #f00 !important; lighting-color: #00f !important; }`;
  document.head.append(style);
  const el = host();
  el.className = 'rooted';
  plot(el, { ...frame, marks: [thick(color)] });
  style.remove();
  expect(pixel(el, 50, 50)).toEqual(LIME);
});

test.each(['var(--missing)', 'var(--word)', 'var(--channels)', 'var('])(
  '%s draws in muted and warns once, and the legend, tooltip, label and rule show the same colour',
  color => {
    const warn = warnings();
    const el = varHost({ '--word': 'banana', '--channels': '255 0 0' });
    const labelled: Mark = {
      type: 'labelled',
      color,
      options: {},
      points: 0,
      channels: { x: [], y: [] },
      places: [],
      prepare: ({ dpr }) => ({
        labels: [{ x: 100 * dpr, y: 60 * dpr, text: 'limit', color }],
        annotate,
        paint() {},
      }),
    };
    const chart = plot(el, {
      ...frame,
      width: 200,
      height: 200,
      marks: [thick(color, 'a'), rule({ x: 2, color }), labelled],
      use: [legend(), tooltip({ mode: 'x', title: () => 'tip', value: String })],
    });
    expect(pixel(el, 150, 112)).toEqual(MUTED);
    const swatch = el.querySelector<HTMLElement>('span > span')!;
    expect(getComputedStyle(swatch).backgroundColor).toBe(rgb(light.muted));
    hover(el, 100, 100);
    const shown = (text: string) =>
      getComputedStyle([...el.querySelectorAll('div')].findLast(d => d.textContent === text)!).color;
    expect(getComputedStyle(swatchOf(tipRow(el, 'a: 0.5'))!).backgroundColor).toBe(rgb(light.muted));
    expect(shown('limit')).toBe(rgb(light.muted));
    expect(rulesOf(el).map(r => r.color)).toEqual([rgb(light.muted)]);
    chart.update({ theme: { ...light } });
    chart.update({ marks: [thick(color, 'b')] });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain(color);
  },
);

test('a muted colour that has no value itself gives way to the light one', () => {
  warnings();
  const el = varHost();
  plot(el, { ...frame, theme: { ...light, muted: 'var(--missing)' }, marks: [thick('var(--gone)')] });
  expect(pixel(el, 50, 50)).toEqual(MUTED);
});

test('a chart made in a detached host draws a :root variable on the canvas and on WebGL', () => {
  document.documentElement.style.setProperty('--detached', '#00ff00');
  for (const [n, nth] of [
    [1, 0],
    [10_000, 1],
  ] as const) {
    const el = document.createElement('div');
    plot(el, { ...frame, marks: [oneBar('var(--detached)', n)] });
    expect(pixel(el, 50, 50, nth)).toEqual(LIME);
  }
  document.documentElement.style.removeProperty('--detached');
});

test.each([
  [1, 0],
  [10_000, 1],
])('a changed variable is seen once the theme is replaced, not before (%d bars)', (n, nth) => {
  const el = varHost();
  const marks = () => [oneBar('var(--c)', n)];
  const same = marks();
  const chart = plot(el, { ...frame, marks: same, use: [legend()], theme: light });
  el.style.setProperty('--c', '#0000ff');
  chart.update({ marks: same, theme: light });
  chart.update({ dim: 0.5 });
  expect(pixel(el, 50, 50, nth)).toEqual(LIME);
  chart.update({ theme: { ...light } });
  expect(pixel(el, 50, 50, nth)).toEqual([0, 0, 255, 255]);
});

test('a theme replaced by an equal one that resolves as before repaints and lets go of nothing', () => {
  const whys: string[] = [];
  const letGo = vi.fn();
  let prepared = 0;
  const el = varHost();
  const own = { ...light, grid: 'var(--c)' };
  const marks = () => [thick('var(--c)')];
  const counted: Mark = { ...anyhow({}), prepare: () => (prepared++, { paint() {} }) };
  const chart = plot(el, {
    ...frame,
    theme: own,
    marks: [counted],
    use: [c => (c.onPaint((draw, why) => (whys.push(why), draw())), { letGo, destroy() {} })],
  });
  chart.update({ theme: { ...own } });
  expect([whys, letGo.mock.calls.length, prepared]).toEqual([['data'], 0, 1]);
  chart.update({ theme: { ...own }, marks: marks() });
  expect(whys.splice(0)).toEqual(['data', 'data']);
  letGo.mockClear();
  el.style.setProperty('--c', '#0000ff');
  chart.update({ theme: { ...own }, marks: marks() });
  expect([whys.splice(0), letGo.mock.calls.length]).toEqual([['size'], 1]);
  own.grid = '#ff0000';
  chart.update({ theme: { ...own } });
  expect(whys.splice(0)).toEqual(['size']);
  own.muted = '#00ff00';
  chart.update({ theme: own });
  expect(whys.splice(0)).toEqual(['size']);
  own.muted = '#0000ff';
  chart.update({ theme: { ...own } });
  expect(whys).toEqual(['size']);
});

test('a theme written in place since the chart was made and passed as a new object restyles it', () => {
  const own = { ...light };
  const el = host();
  const chart = plot(el, { ...frame, theme: own, marks: [thick('var(--missing, #00ff00)')] });
  const axes = () => [...el.querySelectorAll('div')].some(d => d.style.color === 'rgb(255, 0, 0)');
  own.text = '#ff0000';
  chart.update({ theme: { ...own } });
  expect(axes()).toBe(true);
});

test('a theme replaced by an equal one alone hit tests nothing under a resting pointer and updates no feature', () => {
  const hit = vi.fn(() => ({ x: 5, y: 0.5, distance: 0, row: 0 }));
  const update = vi.fn();
  const { el, chart } = pointed({
    theme: { ...light },
    marks: [{ ...anyhow({}), label: 'A', prepare: () => ({ paint() {}, hit }) }],
    use: [tooltip({ mode: 'nearest', text: () => 'tip' }), () => ({ update, destroy() {} })],
  });
  hover(el, 60, 60);
  hit.mockClear();
  update.mockClear();
  chart.update({ theme: { ...light } });
  expect([hit.mock.calls.length, update.mock.calls.length]).toEqual([0, 0]);
  chart.update({ theme: { ...light, text: '#ff0000' } });
  expect(update).toHaveBeenCalledTimes(1);
});

test("a replaced theme restyles the legend's swatches in a variable's new colour", () => {
  const el = varHost();
  const chart = plot(el, { ...frame, marks: [thick('var(--c)', 'a')], use: [legend()] });
  const swatch = () => getComputedStyle(el.querySelector('span > span')!).backgroundColor;
  el.style.setProperty('--c', '#0000ff');
  chart.update({ dim: 0.5 });
  expect(swatch()).toBe('rgb(0, 255, 0)');
  chart.update({ theme: { ...light } });
  expect(swatch()).toBe('rgb(0, 0, 255)');
});

test("the theme's text colours the legend and the labels at the first draw and later, and brings no other style", () => {
  const layersOf = (el: HTMLElement) => {
    const label = [...el.querySelectorAll('div')].find(d => !d.children.length && d.textContent === 'goal')!;
    return [entriesOf(el)[0]!.parentElement!.parentElement!, label.parentElement!];
  };
  const marks = [thick(RED, 'a'), rule({ y: 0.5, color: BLUE, text: 'goal' })];
  const themed = (text: string) => ({ theme: { ...light, text } });
  const drawn = (text: string) => {
    const el = host();
    const options = { ...frame, height: 200, ...themed(text), marks, use: [legend()] };
    return { el, chart: plot(el, options), options };
  };
  const inks = (el: HTMLElement) => layersOf(el).map(d => d.style.color);
  const others = (el: HTMLElement) => layersOf(el).map(d => [...d.style].filter(k => k !== 'color').sort());
  const { el, chart, options } = drawn('rgb(1, 2, 3)');
  const plain = others(el);
  expect(inks(el)).toEqual(['rgb(1, 2, 3)', 'rgb(1, 2, 3)']);
  chart.update(themed('rgb(4, 5, 6)'));
  expect(inks(el)).toEqual(['rgb(4, 5, 6)', 'rgb(4, 5, 6)']);

  const BAD = 'red;outline:9px solid lime';
  expect(others(drawn(BAD).el)).toEqual(plain);
  chart.update(themed(BAD));
  expect(others(el)).toEqual(plain);

  const late = host();
  const c = plot(late, { ...options, marks: marks.slice(0, 1) });
  c.update({ marks });
  expect(inks(late)).toEqual(['rgb(1, 2, 3)', 'rgb(1, 2, 3)']);
});

test('a missing variable throws nothing on the frames of an animation', async () => {
  warnings();
  const errors: unknown[] = [];
  const failed = (e: ErrorEvent) => (e.preventDefault(), errors.push(e.error));
  addEventListener('error', failed);
  const el = varHost();
  const flow = (value: number) =>
    sankey({
      nodes: ['A', 'B', 'C'],
      source: [0, 0],
      target: [1, 2],
      value: [value, 1],
      colors: ['var(--missing)'],
      blend: true,
      text: false,
    });
  const options = { width: 100, height: 100, frame: 'blank', margin: pie.margin } as const;
  const chart = plot(el, { ...options, marks: [flow(1)], use: [animate({ duration: 20 })] });
  await new Promise(done => setTimeout(done, 60));
  chart.update({ marks: [flow(2)] });
  await new Promise(done => setTimeout(done, 60));
  await whenSettled(chart);
  removeEventListener('error', failed);
  expect(errors).toEqual([]);
  expect(pixel(el, 5, 50)).toEqual(MUTED);
});

test('onLayout fires once after the first paint, with the size, margin, domains and ticks, and px where the labels are', () => {
  const el = host();
  const painted: number[][] = [];
  const onLayout = vi.fn<(layout: Layout) => void>(() => void painted.push(pixel(el, 150, 41)));
  plot(el, {
    ...frame,
    width: 300,
    margin: { left: 40, bottom: 30 },
    y: { domain: [0, 1], label: '', format: v => `y ${v}` },
    y2: { domain: [0, 100], label: 'Right' },
    marks: [flat(0.5)],
    use: [onLayoutOf(onLayout)],
  });
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(painted).toEqual([RED_PIXEL]);
  const layout = onLayout.mock.calls[0]![0];
  expect(layout).toMatchObject({
    width: 300,
    height: 100,
    frame: 'axes',
    margin: { top: 12, left: 40, bottom: 30 },
    x: { domain: [0, 10] },
    y: { domain: [0, 1] },
    y2: { domain: [0, 100] },
  });
  expect(layout.x!.ticks).toContainEqual({ value: 4, label: '4' });
  const box = el.getBoundingClientRect();
  const label = (text: string) => texts(el).find(t => t.text === text)!.box;
  const x = label('4');
  expect(x.left + x.width / 2 - box.left).toBeCloseTo(layout.xPx!(4), 1);
  const y = label(layout.y!.ticks[0]!.label);
  expect(y.top + y.height / 2 - box.top).toBeCloseTo(layout.yPx!(layout.y!.ticks[0]!.value), 1);
  const right = label('100');
  expect(right.top + right.height / 2 - box.top).toBeCloseTo(layout.yPx!(100, 'y2'), 1);
});

test('the conversions of a layout go there and back on linear, log, time and band axes and on y2', () => {
  const day = Date.UTC(2026, 0, 1);
  const cases: [Axis, number][] = [
    [{ domain: [0, 10], label: '' }, 3],
    [log({ label: '', domain: [1, 1000] }), 20],
    [time({ label: '', domain: [day, day + 864e5 * 10] }), day + 864e5 * 4],
    [band({ label: '', categories: ['a', 'b', 'c'] }), 1],
  ];
  for (const [axis, v] of cases) {
    const { layout } = laidOut({ x: axis, y: axis, y2: axis });
    const { xPx, yPx, xValue, yValue } = layout();
    const near = (got: number) => expect(got / v).toBeCloseTo(1, 9);
    near(xValue!(xPx!(v)));
    near(yValue!(yPx!(v)));
    near(yValue!(yPx!(v, 'y2'), 'y2'));
  }
  const { layout } = laidOut({
    height: 300,
    y: log({ label: '', domain: [1, 1000] }),
    y2: { domain: [0, 100], label: '' },
  });
  const { y, yPx, yValue } = layout();
  expect(y!.domain).toEqual([1, 1000]);
  expect(y!.ticks.map(t => String(+t.value.toPrecision(12)))).toEqual(y!.ticks.map(t => t.label));
  expect(yPx!(10)).toBeCloseTo(200);
  expect(yPx!(10, 'y2')).toBeCloseTo(270);
  expect(yValue!(270, 'y2')).toBeCloseTo(10);
});

test('onLayout fires once per update that changes the geometry, and for a feature moving the window', () => {
  const { chart, internals, onLayout, layout } = laidOut({ margin: {}, marks: [flat(0.5)] });
  const wide = { domain: [0, 1], label: '', format: (v: number) => `a wider ${v}` } satisfies Axis;
  const before = layout().margin.left;
  for (const partial of [
    { width: 200 },
    { y: wide },
    { view: { x: [2, 6] } },
    { x: { domain: [0, 10], label: 'Title' } },
    { y2: { domain: [0, 100], label: '' } },
  ] as Partial<Options>[]) {
    onLayout.mockClear();
    chart.update(partial);
    expect(onLayout, JSON.stringify(partial)).toHaveBeenCalledTimes(1);
  }
  expect(layout().margin.left).toBeGreaterThan(before);
  expect(layout().x!.domain).toEqual([2, 6]);
  onLayout.mockClear();
  internals.propose({ x: [3, 5] });
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(layout().x!.domain).toEqual([3, 5]);
});

test('onLayout does not fire for what leaves the geometry alone', () => {
  const { chart, internals, onLayout } = laidOut({ marks: [flat(0.5)] });
  onLayout.mockClear();
  chart.update({ marks: [flat(0.25)] });
  chart.update({ dim: 0.5 });
  internals.focus('A');
  chart.update({ pointer: { x: 3 } });
  chart.update({ theme: { ...light, grid: '#ff0000' } });
  expect(onLayout).not.toHaveBeenCalled();
  chart.update({ width: 200 });
  expect(onLayout).toHaveBeenCalledTimes(1);
});

test('onLayout given as an option throws at plot() and at update(), naming the feature; undefined is let through and lets no gesture go', () => {
  const message = 'plot: onLayout is a feature: use: [onLayout(cb)]';
  const given = { onLayout: vi.fn() } as Partial<Options>;
  expect(() => plot(host(), { ...frame, marks: [], ...given })).toThrow(message);
  const letGo = vi.fn();
  const { chart, onLayout } = laidOut({ use: [() => ({ letGo, destroy() {} })] });
  onLayout.mockClear();
  expect(() => chart.update({ width: 200, ...given })).toThrow(message);
  expect(onLayout).not.toHaveBeenCalled();
  expect((given as { onLayout: () => void }).onLayout).not.toHaveBeenCalled();
  expect(() => plot(host(), { ...frame, marks: [], onLayout: undefined } as Options)).not.toThrow();
  letGo.mockClear();
  chart.update({ onLayout: undefined } as Partial<Options>);
  chart.update({ onLayout: undefined, onHover: undefined } as Partial<Options>);
  expect(letGo).not.toHaveBeenCalled();
  chart.update({ width: 200 });
  expect(onLayout).toHaveBeenCalledTimes(1);
});

test('onLayout reports after the features have updated and before onHover, wherever it stands in use', () => {
  for (const first of [true, false]) {
    const order: string[] = [];
    const say = (what: string) => () => void order.push(what);
    const sync = () => ({ update: say('sync'), destroy() {} });
    const laid = onLayoutOf(say('layout'));
    const { el, chart } = pointed(
      { use: [...(first ? [laid, sync] : [sync, laid]), onHoverOf(say('hover'))] },
      { hover: false },
    );
    hover(el, 60, 60);
    order.length = 0;
    chart.update({ width: 130 });
    expect(order, String(first)).toEqual(['sync', 'layout', 'hover']);
  }
});

test('two onLayout features both report, each once, in the order of use', () => {
  const order: string[] = [];
  const { chart } = laidOut({
    use: [onLayoutOf(l => void order.push(`a ${l.width}`)), onLayoutOf(l => void order.push(`b ${l.width}`))],
  });
  chart.update({ width: 200 });
  chart.update({ dim: 0.5 });
  expect(order).toEqual(['a 100', 'b 100', 'a 200', 'b 200']);
});

test('a destroy() from one onLayout feature silences the next; an update() from it reports the new layout to both', () => {
  const second = vi.fn<(layout: Layout) => void>();
  const gone = laidOut({
    use: [onLayoutOf(({ width }) => width === 200 && gone.chart.destroy()), onLayoutOf(second)],
  });
  second.mockClear();
  gone.chart.update({ width: 200 });
  expect(gone.onLayout.mock.lastCall![0].width).toBe(200);
  expect(second).not.toHaveBeenCalled();
  const widths: number[] = [];
  const grown = laidOut({
    use: [onLayoutOf(({ width }) => width === 200 && grown.chart.update({ width: 300 })), onLayoutOf(second)],
  });
  grown.onLayout.mockClear();
  second.mockClear();
  second.mockImplementation(({ width }) => void widths.push(width));
  grown.chart.update({ width: 200 });
  expect(widths).toEqual([300]);
  expect(grown.onLayout.mock.calls.map(([l]) => l.width)).toEqual([200, 300]);
});

test('a layout kept by the app converts with the axes it was made for after destroy()', () => {
  const { chart, layout } = laidOut({ y: log({ label: '', domain: [1, 1000] }) });
  const kept = layout();
  const [x, y] = [kept.xPx!(5), kept.yPx!(10)];
  chart.destroy();
  expect([kept.xPx!(5), kept.yPx!(10), kept.yValue!(y)]).toEqual([x, y, expect.closeTo(10, 9)]);
});

test('an earlier layout converts by its own geometry and its own rule', () => {
  const { chart, layout } = laidOut({ y: { domain: [0, 1000], label: '' } });
  const first = layout();
  const [x, y] = [first.xPx!(5), first.yPx!(500)];
  chart.update({ width: 200, height: 200 });
  expect([first.width, first.xPx!(5), first.yPx!(500)]).toEqual([100, x, y]);
  expect([layout().xPx!(5), layout().yPx!(500)]).toEqual([100, 100]);
  const linear = layout();
  chart.update({ y: log({ label: '', domain: [10, 1000] }) });
  expect(linear.yPx!(500)).toBe(100);
  expect(linear.yValue!(100)).toBe(500);
  const ten = layout();
  expect(ten.yPx!(100)).toBeCloseTo(100);
  chart.update({ y: { domain: [0, 1000], label: '' } });
  expect(ten.yPx!(100)).toBeCloseTo(100);
  expect(ten.yValue!(100)).toBeCloseTo(100);
});

test('onLayout reports another frame, and another rule of an axis whose ticks and bounds stay', () => {
  const round = laidOut({ frame: 'polar', marks: [] });
  round.onLayout.mockClear();
  round.chart.update({ frame: 'blank' });
  expect(round.layout().frame).toBe('blank');

  const rule = (k: number): Axis => ({
    domain: [0, 10],
    label: '',
    to: v => v / k,
    from: v => v * k,
    scale: plain,
  });
  const plain = () => ({ lo: 0, hi: 10, ticks: [{ value: 0, label: 'zero' }] });
  const custom = laidOut({ x: rule(1) });
  custom.onLayout.mockClear();
  custom.chart.update({ x: rule(2) });
  expect(custom.onLayout).toHaveBeenCalledTimes(1);
  expect(custom.layout().xPx!(10)).toBe(50);

  const blind = (base: number) => ({ ...log({ label: '', base, format: () => '' }), scale: plain });
  const based = laidOut({ x: blind(10) });
  based.onLayout.mockClear();
  based.chart.update({ x: blind(2) });
  expect(based.onLayout).toHaveBeenCalledTimes(1);
  expect(based.layout().xValue!(100)).toBe(1024);
});

test('onLayout reports a changed parameter of a conversion that leaves the bounds and ticks where they are', () => {
  const fixed = {
    domain: [0, 1] as [number, number],
    label: '',
    to: (v: number, a: Axis) => v ** (a as Axis & { exp: number }).exp,
    from: (v: number, a: Axis) => v ** (1 / (a as Axis & { exp: number }).exp),
    scale: () => ({ lo: 0, hi: 1, ticks: [0, 1].map(value => ({ value, label: String(value) })) }),
  };
  const power = (exp: number) => ({ ...fixed, exp });
  const { chart, onLayout, layout } = laidOut({ x: power(0.5) });
  onLayout.mockClear();
  chart.update({ x: power(0.5) });
  expect(onLayout).not.toHaveBeenCalled();
  chart.update({ x: power(0.25) });
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(layout().xPx!(0.0625)).toBeCloseTo(50);
});

test('a conversion may read the standard fields of its axis, and fresh but equal ones report nothing', () => {
  const ends = { lo: 0, hi: 1, ticks: [0, 1].map(value => ({ value, label: String(value) })) };
  type Powered = Axis & { step: number };
  const to = (v: number, a: Axis) => v ** (a as Powered).step;
  const from = (v: number, a: Axis) => v ** (1 / (a as Powered).step);
  const power = (step: number): Powered => ({
    domain: [0, 1],
    label: '',
    step,
    to,
    from,
    scale: () => ends,
    format: v => String(v),
  });
  const { chart, onLayout, layout } = laidOut({ x: power(1) });
  onLayout.mockClear();
  chart.update({ x: power(1) });
  expect(onLayout).not.toHaveBeenCalled();
  chart.update({ x: power(2) });
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(layout().xPx!(0.5)).toBeCloseTo(25);
});

test('onLayout reports nothing for a converted axis given anew with its properties in another order', () => {
  const axis: Axis = { domain: [0, 10], label: '', to: v => v / 2, from: v => v * 2 };
  const { chart, onLayout } = laidOut({ x: axis });
  onLayout.mockClear();
  chart.update({ x: Object.fromEntries(Object.entries(axis).toReversed()) as unknown as Axis });
  expect(onLayout).not.toHaveBeenCalled();
});

test('onLayout reports nothing for a band axis given anew with equal categories', () => {
  const days = () => band({ label: '', categories: ['a', 'b', 'c'] });
  const { chart, onLayout } = laidOut({ x: days() });
  onLayout.mockClear();
  chart.update({ x: days() });
  expect(onLayout).not.toHaveBeenCalled();
});

test('onLayout is called after the features are up to date and onViewChange or onHiddenChange has run', () => {
  const order: string[] = [];
  const say = (what: string) => () => void order.push(what);
  const { chart, internals } = laidOut({
    margin: {},
    marks: [flat(0.5), line({ x: [0, 10], y: [0, 100], label: 'B', color: RED })],
    y: { domain: 'data', label: '' },
    use: [() => ({ update: say('sync'), destroy() {} }), onLayoutOf(say('layout'))],
    onViewChange: say('view'),
    onHiddenChange: say('hidden'),
  });
  expect(order.splice(0)).toEqual(['sync', 'layout']);
  internals.propose({ x: [3, 5] });
  expect(order.splice(0)).toEqual(['sync', 'view', 'layout']);
  internals.hide(['B']);
  expect(order.splice(0)).toEqual(['sync', 'hidden', 'layout']);
  chart.update({ width: 200 });
  expect(order).toEqual(['sync', 'layout']);
});

test('a layout is frozen all the way down, on copies', () => {
  const own = [{ value: 5, label: 'five' }];
  const { layout, internals } = laidOut({
    x: { domain: [0, 10], label: '', scale: () => ({ lo: 0, hi: 10, ticks: own }) },
  });
  const l = layout() as any;
  for (const write of [
    () => (l.width = 1),
    () => (l.margin.left = 1),
    () => (l.x.domain = [0, 1]),
    () => (l.x.domain[0] = 1),
    () => l.x.ticks.push({}),
    () => (l.x.ticks[0].value = 1),
    () => (l.xPx = undefined),
  ])
    expect(write).toThrow(TypeError);
  const round = laidOut({ frame: 'polar' }).layout() as any;
  expect(() => (round.r = 1)).toThrow(TypeError);
  own[0]!.label = 'six';
  own.push({ value: 6, label: 'six' });
  expect(l.x.ticks).toEqual([{ value: 5, label: 'five' }]);
  expect(Object.isFrozen(internals.margin())).toBe(false);
});

test('a blank frame gives the size, the margin and the frame only, and a polar one adds its circle', () => {
  const blank = laidOut({ frame: 'blank', margin: {} });
  expect(blank.layout()).toEqual({
    width: 100,
    height: 100,
    frame: 'blank',
    margin: { top: 8, right: 8, bottom: 8, left: 8 },
  });
  expect(Object.keys(blank.layout()).sort()).toEqual(['frame', 'height', 'margin', 'width']);
  expect(Object.keys(laidOut({}).layout())).not.toContain('cx');

  const round = laidOut({ frame: 'polar', margin: {} });
  expect(round.layout()).toEqual({
    width: 100,
    height: 100,
    frame: 'polar',
    margin: { top: 8, right: 8, bottom: 8, left: 8 },
    cx: 50,
    cy: 50,
    r: 42,
  });
  round.chart.update({ frame: 'blank' });
  expect(Object.keys(round.layout()).sort()).toEqual(['frame', 'height', 'margin', 'width']);
});

test('a polar layout has the centre and radius in CSS pixels at any density, with given margins and on a narrow plot', () => {
  const was = devicePixelRatio;
  const circle = (l: Layout) => [l.cx, l.cy, l.r];
  try {
    for (const dpr of [1, 2, 1.5]) {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      expect(circle(laidOut({ frame: 'polar', margin: {} }).layout())).toEqual([50, 50, 42]);
      const odd = laidOut({ frame: 'polar', width: 201, height: 101, margin: { left: 30, top: 4 } });
      expect(circle(odd.layout())).toEqual([111.5, 48.5, 44.5]);
      odd.onLayout.mockClear();
      odd.chart.update({ margin: { left: 0, top: 0, right: 1, bottom: 1 } });
      expect(odd.onLayout).toHaveBeenCalledTimes(1);
      expect(circle(odd.layout())).toEqual([100, 50, 50]);
      const squeezed = laidOut({ frame: 'polar', margin: { left: 49, right: 49, top: 0, bottom: 0 } });
      expect(circle(squeezed.layout())).toEqual([50, 50, 1]);
    }
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('onLayout does not fire while the chart has no room, and fires when it gets room', () => {
  const { chart, onLayout, layout } = laidOut({ width: 0 });
  chart.update({ height: 50 });
  expect(onLayout).not.toHaveBeenCalled();
  chart.update({ width: 100 });
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(layout()).toMatchObject({ width: 100, height: 50 });
  chart.update({ width: 0 });
  expect(onLayout).toHaveBeenCalledTimes(1);
  chart.update({ width: 100 });
  expect(onLayout).toHaveBeenCalledTimes(2);
});

test('an update made from onLayout reports its own layout, once', () => {
  const { chart, onLayout, layout } = laidOut();
  onLayout.mockClear();
  onLayout.mockImplementationOnce(() => chart.update({ height: 200 }));
  chart.update({ width: 200 });
  expect(onLayout).toHaveBeenCalledTimes(2);
  expect(layout()).toMatchObject({ width: 200, height: 200 });
});

const pointed = (options: Partial<Options> = {}, { click = false, hover = true } = {}) => {
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const made = clickable(
    { ...options, use: [...(hover ? [onHoverOf(onHover)] : []), ...(options.use ?? [])] },
    { click },
  );
  const last = () => onHover.mock.lastCall![0]!;
  const reports = () => onHover.mock.calls.map(([h]) => h && [h.px, h.py, h.hit && h.hit.row]);
  return { ...made, onHover, last, reports };
};
const about = (v: number) => expect.closeTo(v, 5);

test('onHover gives the pointer and the hit at its anchor, null for empty plot, and null once off the plot or in a drag', async () => {
  const { el, dot, onHover, last, reports } = pointed({ use: [zoom()] });
  hover(el, 65, 60);
  expect(last()).toEqual({
    px: 65,
    py: 60,
    hit: { mark: dot, row: 1, x: 5, y: 0.5, px: 60, py: 60, distance: about(5) },
  });
  onHover.mockClear();
  hover(el, 65, 60);
  hover(el, 66, 60);
  hover(el, 95, 60);
  for (const y of [60, 30]) hover(el, 5, y);
  hover(el, 95, 60);
  for (let i = 0; i < 2; i++) leave(el);
  expect(reports()).toEqual([[66, 60, 1], [95, 60, null], null, [95, 60, null], null]);
  onHover.mockClear();
  drag(el, [75, 60], [40, 60]);
  expect(reports()).toEqual([[75, 60, 1], null]);
  await new Promise(r => setTimeout(r, 0));
  expect(reports()).toHaveLength(3);
  expect(reports()[2]!.slice(0, 2)).toEqual([40, 60]);
});

test('onHover reports real values and an anchor on the mark of each kind', () => {
  const lower = bar({ x: [2], y: [0.2], width: 4, color: RED, label: 'A', stack: 's' });
  const upper = bar({ x: [2], y: [0.3], width: 4, color: BLUE, label: 'B', stack: 's' });
  const stacked = pointed({ marks: [lower, upper] });
  hover(stacked.el, 30, 75);
  expect(stacked.last().hit).toMatchObject({ mark: upper, value: about(0.3), y: about(0.5), py: about(60) });

  const right = dots({ x: [5], y: [80], r: [3], color: RED, yAxis: 'y2' });
  const twoAxes = pointed({ marks: [right], y2: { domain: [0, 100], label: '' } });
  hover(twoAxes.el, 60, 31);
  expect(twoAxes.last().hit).toMatchObject({ mark: right, x: 5, y: 80, px: about(60), py: about(30) });

  const y = log({ label: '', domain: [1, 10_000] });
  const decades = pointed({ y, marks: [dots({ x: [5], y: y.col([100]), r: [3], color: RED })] });
  hover(decades.el, 61, 60);
  expect(decades.last().hit).toMatchObject({ y: about(100), px: about(60), py: about(60) });

  const pie = arcs({ values: [1, 1], colors: [RED, BLUE] });
  const round = pointed({ frame: 'polar', marks: [pie] });
  hover(round.el, 100, 50);
  const { hit } = round.last();
  expect(hit).toMatchObject({ mark: pie, row: 0 });
  expect(pixel(round.el, hit!.px, hit!.py)).toEqual(RED_PIXEL);
  expect(hit!.px).toBeGreaterThan(60);

  const bareLine = pointed({ marks: [flat(0.5)] });
  hover(bareLine.el, 60, 60);
  expect(bareLine.last()).toEqual({ px: 60, py: 60, hit: null });
});

test('under a resting pointer onHover reports the new hit after a zoom, a pan, new data and a resize', async () => {
  const { el, chart, internals, onHover, last } = pointed({ use: [zoom({ wheel: 'plain' })] });
  hover(el, 60, 60);
  const moved = (px: number) => {
    expect(onHover).toHaveBeenCalledTimes(1);
    expect(last().hit).toMatchObject({ px: about(px) });
    onHover.mockClear();
  };
  moved(60);
  chart.update({ view: { x: [0, 9] } });
  moved(10 + 500 / 9);
  internals.propose({ x: [0.5, 9.5] });
  moved(60);
  chart.update({ marks: [dots({ x: [5.5], y: [0.5], r: [3], color: RED })] });
  moved(10 + 500 / 9);
  chart.update({ width: 130 });
  moved(10 + (5 * 110) / 9);
  internals.propose(null);
  moved(10 + 5.5 * 11);
  wheel(el, 60, 60, -200);
  await nextFrame();
  expect(onHover).toHaveBeenCalledTimes(1);
  chart.update({ marks: [] });
  expect(last()).toEqual({ px: 60, py: 60, hit: null });
  chart.update({ width: 0 });
  expect(last()).toBeNull();
});

test('onHover does not report an update that leaves what is under the pointer alone', () => {
  const { el, chart, dot, block, onHover } = pointed();
  hover(el, 60, 60);
  onHover.mockClear();
  chart.update({ pointer: { x: 3 } });
  chart.update({
    marks: [dot, block],
    x: { ...frame.x },
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
  });
  chart.update({ dim: 0.5 });
  expect(onHover).not.toHaveBeenCalled();
});

test('onHover through mount(): another function in its place reports nothing, and set where there was none reports what a resting pointer is over', () => {
  const [onHover, other] = [vi.fn<(hover: Hover | null) => void>(), vi.fn()];
  const { el, m } = mounted({ onHover });
  hover(el, 60, 60);
  onHover.mockClear();
  m.update({ onHover: other });
  expect(other).not.toHaveBeenCalled();
  for (const _ of [1, 2]) {
    m.update({ onHover: undefined });
    m.update({ onHover });
  }
  expect(onHover.mock.calls.map(([h]) => h && [h.px, h.py])).toEqual([
    [60, 60],
    [60, 60],
  ]);
  m.update({ onHover: undefined, dim: 0.5 });
  m.update({ onHover, dim: 0.4 });
  expect(onHover).toHaveBeenCalledTimes(3);
  leave(el);
  m.update({ onHover: undefined });
  m.update({ onHover });
  expect(onHover.mock.calls.slice(3)).toEqual([[null]]);
});

test('onHover does not report marks and data made anew with equal values, also from an update it makes itself', () => {
  const fresh = (label = 'A') => [
    dots({ x: [2, 5], y: [0.9, 0.5], r: [3, 3], color: RED, label }),
    bar({ x1: [1], x2: [2], y1: [0], y2: [0.3], color: RED, label: 'B' }),
  ];
  const { el, chart, onHover, last } = pointed({ marks: fresh() });
  onHover.mockImplementation(() => {
    if (onHover.mock.calls.length < 10) chart.update({ marks: fresh() });
  });
  hover(el, 60, 60);
  expect(onHover).toHaveBeenCalledTimes(1);
  chart.update({ marks: fresh() });
  expect(onHover).toHaveBeenCalledTimes(1);
  onHover.mockReset();
  chart.update({ marks: fresh('renamed') });
  expect(last().hit!.mark.label).toBe('renamed');

  const stacked = () =>
    [0.2, 0.3].map((h, i) =>
      bar({ x: [2], y: [h], width: 4, color: [RED, BLUE][i]!, label: 'AB'[i]!, stack: 's' }),
    );
  const bars = pointed({ marks: stacked() });
  hover(bars.el, 30, 75);
  bars.chart.update({ marks: stacked() });
  expect(bars.onHover).toHaveBeenCalledTimes(1);
  bars.chart.update({ marks: stacked().reverse() });
  expect(bars.onHover).toHaveBeenCalledTimes(2);
});

const flow = { source: [0], target: [1], value: [1] };
const twins = { parent: [-1, -1], value: [1, 1] };
test.each<[string, 'polar' | 'blank', [number, number], ((changed?: boolean) => Mark)[]]>([
  [
    'arcs',
    'polar',
    [40, 60],
    [
      c => arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['a', c ? 'c' : 'b'], text: () => '' }),
      c => arcs({ values: [1, 1], colors: [RED, c ? GREEN : BLUE], labels: ['a', 'b'] }),
      c => arcs({ values: Float64Array.of(1, 1).map(v => (c ? v * 2 : v)), colors: [RED, BLUE] }),
    ],
  ],
  [
    'funnel',
    'blank',
    [60, 80],
    [c => funnel({ values: c ? [4, 3] : [4, 4], colors: [RED], labels: ['a', 'b'] })],
  ],
  [
    'radialBars',
    'polar',
    [60, 12],
    [c => radialBars({ values: [1, 1], max: 1, colors: [RED, BLUE], labels: [c ? 'c' : 'a', 'b'] })],
  ],
  ['sankey', 'blank', [12, 60], [c => sankey({ ...flow, nodes: [c ? 'c' : 'a', 'b'], colors: [RED] })]],
  ['treemap', 'blank', [30, 40], [c => treemap({ ...twins, nodes: [c ? 'c' : 'a', 'b'], colors: [RED] })]],
  ['sunburst', 'polar', [100, 50], [c => sunburst({ ...twins, nodes: [c ? 'c' : 'a', 'b'], colors: [RED] })]],
])(
  'onHover reports changed data of %s at the same anchor, and not equal data made anew',
  (_, kind, at, makes) => {
    for (const make of makes) {
      const { el, chart, onHover, last } = pointed({ frame: kind, marks: [make()] });
      onHover.mockImplementation(() => {
        if (onHover.mock.calls.length < 10) chart.update({ marks: [make()] });
      });
      hover(el, ...at);
      expect(last().hit).not.toBeNull();
      chart.update({ marks: [make()] });
      expect(onHover).toHaveBeenCalledTimes(1);
      onHover.mockReset();
      const changed = make(true);
      chart.update({ marks: [changed] });
      expect(onHover).toHaveBeenCalledTimes(1);
      expect(last().hit!.mark).toBe(changed);
    }
  },
);

test.each<[string, 'polar' | 'box', [number, number], (v: Float64Array) => Mark]>([
  ['heatmap', 'box', [30, 30], v => heatmap({ values: v, columns: 2, x: [0, 10], y: [0, 1] })],
  ['arcs', 'polar', [40, 60], v => arcs({ values: v, colors: [RED, BLUE, GREEN, RED] })],
])(
  'onHover reports data of %s written in place and passed as a new view or array, and no new view of equal data',
  (_, kind, at, make) => {
    for (const anew of [(v: Float64Array) => v.subarray(0), (v: Float64Array) => v.slice()]) {
      const v = Float64Array.of(1, 1, 1, 1);
      const { el, chart, onHover, last } = pointed({
        ...(kind === 'polar' && { frame: kind }),
        marks: [make(v)],
      });
      onHover.mockImplementation(() => {
        if (onHover.mock.calls.length < 10) chart.update({ marks: [make(anew(v))] });
      });
      hover(el, ...at);
      expect(last().hit).not.toBeNull();
      expect(onHover).toHaveBeenCalledTimes(1);
      for (const value of [2, 3]) {
        onHover.mockReset();
        v.fill(value);
        const changed = make(anew(v));
        chart.update({ marks: [changed] });
        expect(onHover).toHaveBeenCalledTimes(1);
        expect(last().hit!.mark).toBe(changed);
      }
    }
  },
);

test('onHover keeps no data of a mark it left, or with no listener, to compare a later one with', () => {
  type Way = {
    el: HTMLElement;
    chart: { update(o: { marks: Mark[] }): void };
    leave: () => void;
    back: () => void;
  };
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const last = () => onHover.mock.lastCall![0]!;
  const ways: ((mark: Mark) => Way)[] = [
    mark => {
      const { el, chart } = pointed(
        { frame: 'polar', marks: [mark], use: [onHoverOf(onHover)] },
        { hover: false },
      );
      return {
        el,
        chart,
        leave: () => chart.update({ marks: [] }),
        back: () => chart.update({ marks: [mark] }),
      };
    },
    mark => {
      const { el, m } = mounted({ frame: 'polar', marks: [mark], onHover });
      return {
        el,
        chart: m,
        leave: () => m.update({ onHover: undefined }),
        back: () => m.update({ onHover }),
      };
    },
  ];
  for (const way of ways) {
    const v = Float64Array.of(1, 1, 1, 1);
    const make = (values: Float64Array) => arcs({ values, colors: [RED, BLUE, GREEN, RED] });
    const mark = make(v);
    const { el, chart, leave, back } = way(mark);
    hover(el, 40, 60);
    leave();
    v.fill(2);
    onHover.mockClear();
    back();
    expect(onHover).toHaveBeenCalledTimes(1);
    expect(last().hit!.mark).toBe(mark);
    chart.update({ marks: [make(v.slice())] });
    expect(onHover).toHaveBeenCalledTimes(1);
  }
});

const anyhow = (options: object): Mark => ({
  type: 'own',
  color: RED,
  points: 1,
  channels: { x: [], y: [] },
  places: [],
  options,
  prepare: () => ({ paint() {}, hit: () => ({ x: 5, y: 0.5, distance: 0, row: 1500 }) }),
});

test('onHover reads a little of a long column as the pointer comes to its mark, and not its keys', () => {
  let reads = 0;
  const column = () =>
    new Proxy(
      Array.from({ length: 20_000 }, () => 1),
      {
        get: (t, k, self) => (reads++, Reflect.get(t, k, self)),
        ownKeys: t => ((reads += t.length), Reflect.ownKeys(t)),
      },
    );
  const { el, chart, onHover } = pointed({ marks: [anyhow({ values: column() })] });
  hover(el, 60, 60);
  expect(onHover).toHaveBeenCalledTimes(1);
  expect(reads).toBeLessThan(3000);
  reads = 0;
  chart.update({ marks: [anyhow({ values: column() })] });
  expect(onHover).toHaveBeenCalledTimes(1);
  expect(reads).toBeLessThan(60_000);
});

const under = (options: object) => {
  const at = { row: 1500 };
  const mark = {
    ...anyhow(options),
    prepare: () => ({ paint() {}, hit: () => ({ x: 5, y: 0.5, distance: 0, row: at.row }) }),
  };
  return { at, mark };
};

test('onHover reads no more than the row of a long column as the pointer moves over the same mark', () => {
  let reads = 0;
  const values = new Proxy(
    Array.from({ length: 20_000 }, () => 1),
    { get: (t, k, self) => (reads++, Reflect.get(t, k, self)) },
  );
  const { at, mark } = under({ values });
  const { el, onHover } = pointed({ marks: [mark] });
  hover(el, 60, 60);
  reads = 0;
  for (let i = 1; i <= 10; i++) {
    at.row = 1500 + i;
    hover(el, 60 + i, 60);
  }
  expect(onHover).toHaveBeenCalledTimes(11);
  expect(reads).toBeLessThan(100);
});

test('onHover follows the row the pointer moved to within a long column: equal data reports nothing, a write in place does', () => {
  const values = Float64Array.from({ length: 20_000 }, (_, i) => i);
  const { at, mark } = under({ values });
  const { el, chart, onHover } = pointed({ marks: [mark] });
  hover(el, 60, 60);
  at.row = 5003;
  hover(el, 61, 60);
  chart.update({ marks: [{ ...mark, options: { values: values.subarray(0) } }] });
  expect(onHover).toHaveBeenCalledTimes(2);
  values[5003] = 7;
  chart.update({ marks: [{ ...mark, options: { values: values.subarray(0) } }] });
  expect(onHover).toHaveBeenCalledTimes(3);
});

test('onHover does not read the columns of a mark replaced by an equal one as the pointer moves on', () => {
  const a = new Float64Array(20_000);
  const { at, mark } = under({ values: a });
  const { el, chart, onHover } = pointed({ marks: [mark] });
  hover(el, 60, 60);
  const b = a.slice();
  chart.update({ marks: [{ ...mark, options: { values: b } }] });
  a.fill(9);
  at.row = 5003;
  hover(el, 61, 60);
  expect(onHover).toHaveBeenCalledTimes(2);
  chart.update({ marks: [{ ...mark, options: { values: b.slice() } }] });
  expect(onHover).toHaveBeenCalledTimes(2);
});

test.each([
  ['typed array', (n: number) => new Float64Array(n).fill(1)],
  ['array', (n: number) => Array.from({ length: n }, () => 1)],
])('onHover reports a changed row of a long %s, and one hovered or all written in place', (_, make) => {
  for (const row of [0, 1500, 19_999, 7, 'all'] as const)
    for (const inPlace of [false, true]) {
      if (inPlace && row === 7) continue;
      const v = make(20_000);
      const { el, chart, onHover } = pointed({ marks: [anyhow({ values: v })] });
      hover(el, 60, 60);
      if (!inPlace) chart.update({ marks: [anyhow({ values: v.slice() })] });
      expect(onHover).toHaveBeenCalledTimes(1);
      const next = inPlace ? v : v.slice();
      if (row === 'all') next.fill(2);
      else next[row] = 2;
      chart.update({ marks: [anyhow({ values: next.slice() })] });
      expect(onHover, `${row} ${inPlace}`).toHaveBeenCalledTimes(2);
    }
});

test.each<[string, () => unknown, () => unknown]>([
  ['a date', () => new Date(5), () => new Date(6)],
  ['a map', () => new Map([['a', [new Date(5)]]]), () => new Map([['a', [new Date(6)]]])],
  ['a set', () => new Set([1, 2]), () => new Set([1, 3])],
  ['a URL', () => new URL('https://a.test/1'), () => new URL('https://a.test/2')],
  ['an instance with a cycle', () => new Own(1), () => new Own(2)],
])(
  'onHover reports %s changed in the options of a custom mark, and not an equal one made anew',
  (_, make, other) => {
    const { el, chart, onHover } = pointed({ marks: [anyhow({ value: make() })] });
    const again = (made: () => unknown) => () => {
      if (onHover.mock.calls.length < 10) chart.update({ marks: [anyhow({ value: made() })] });
    };
    onHover.mockImplementation(again(make));
    hover(el, 60, 60);
    expect(onHover).toHaveBeenCalledTimes(1);
    onHover.mockReset();
    onHover.mockImplementation(again(other));
    chart.update({ marks: [anyhow({ value: other() })] });
    expect(onHover).toHaveBeenCalledTimes(1);
  },
);

class Own {
  self = this;
  constructor(readonly v: number) {}
}

test('during a press on an overlay child onHover compares with the mark last seen, also one of equal data', () => {
  const { el, chart, onHover } = overlaid('auto', {
    marks: [anyhow({ values: new Float64Array(5000) })],
  });
  const a = new Float64Array(5000);
  chart.update({ marks: [anyhow({ values: a })] });
  sendUnder(el, 'pointermove', 60, 60);
  sendUnder(el, 'pointerdown', 60, 60, { buttons: 1 });
  chart.update({ marks: [anyhow({ values: new Float64Array(5000) })] });
  expect(onHover).toHaveBeenCalledTimes(1);
  a[3] = 1;
  chart.update({ marks: [anyhow({ values: a.subarray(0) })] });
  expect(onHover).toHaveBeenCalledTimes(2);
});

test.each([false, true])(
  'onHover names the bar on top once the tooltip has focused its series, from the first move (listed after it: %s)',
  after => {
    const whole = (group: string, color: string) =>
      bar({ x1: [0], x2: [10], y1: [0], y2: [1], color, label: group, group });
    const [under, over] = [whole('A', RED), whole('B', BLUE)];
    const near = line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'near', group: 'A' });
    const onHover = vi.fn<(hover: Hover | null) => void>();
    const tip = tooltip({ mode: 'x', title: String, value: String });
    const { el } = pointed(
      {
        dim: 0.3,
        marks: [under, over, near],
        use: after ? [hoverFocus(), tip, onHoverOf(onHover)] : [onHoverOf(onHover), hoverFocus(), tip],
      },
      { hover: false },
    );
    hover(el, 60, 60);
    expect(onHover.mock.lastCall![0]!.hit!.mark).toBe(under);
  },
);

test('onHover reports the new value of a hit whose pixels a changed conversion leaves where they are', () => {
  const fixed = () => ({ lo: 0, hi: 1, ticks: [] });
  const rule = (k: number): Axis => ({
    domain: [0, 1],
    label: '',
    to: v => v / k,
    from: v => v * k,
    scale: fixed,
  });
  const { el, chart, onHover, last } = pointed({ y: rule(1) });
  hover(el, 60, 60);
  expect(last().hit).toMatchObject({ y: 0.5, py: 60 });
  chart.update({ y: rule(10) });
  expect(onHover).toHaveBeenCalledTimes(2);
  expect(last().hit).toMatchObject({ y: 5, py: 60 });
});

test('onHover works beside a tooltip and onClick, and costs no hit test over what onClick does', () => {
  const hit = vi.fn(() => ({ x: 5, y: 0.5, distance: 0, extra: {} }));
  const custom: Mark = {
    type: 'counted',
    color: RED,
    label: 'counted',
    options: {},
    points: 1,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint() {}, hit }),
  };
  const perMove = (use: Feature[]) => {
    const { el } = pointed({ marks: [custom], use }, { hover: false });
    hit.mockClear();
    hover(el, 70, 60);
    return hit.mock.calls.length;
  };
  const onHover = vi.fn();
  expect(perMove([])).toBe(0);
  expect(perMove([onHoverOf(onHover)])).toBe(1);
  expect(perMove([onClickOf(() => {})])).toBe(1);
  expect(perMove([onClickOf(() => {}), onHoverOf(onHover)])).toBe(1);

  const onClick = vi.fn();
  const use = [tooltip({ mode: 'nearest', text: label => label })];
  const { el, chart, ...made } = pointed({ marks: [custom], use: [onClickOf(onClick), ...use] });
  expect(hover(el, 70, 60).innerText).toContain('counted');
  click(el, 70, 60);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(made.last()).toMatchObject({ px: 70, hit: { mark: custom, px: 60 } });
  chart.update({ dim: 0.5 });
  expect(made.onHover).toHaveBeenCalledTimes(1);
});

test('onHover is called last: after the features, onViewChange or onHiddenChange, onPointerChange and onLayout', () => {
  const order: string[] = [];
  const say = (what: string) => () => void order.push(what);
  const { el, chart, internals } = pointed(
    {
      use: [
        onPointerChangeOf(say('pointer')),
        onHoverOf(say('hover')),
        () => ({ update: say('sync'), destroy() {} }),
        onLayoutOf(say('layout')),
      ],
      onViewChange: say('view'),
      onHiddenChange: say('hidden'),
    },
    { hover: false },
  );
  order.length = 0;
  hover(el, 60, 60);
  expect(order.splice(0)).toEqual(['pointer', 'hover']);
  internals.propose({ x: [1, 9.5] });
  expect(order.splice(0)).toEqual(['sync', 'view', 'layout', 'hover']);
  internals.hide(['A']);
  expect(order.splice(0)).toEqual(['sync', 'hidden', 'hover']);
  chart.update({ hidden: [], width: 130 });
  expect(order).toEqual(['sync', 'layout', 'hover']);
});

test('an update made from onHover reports its own hover, once, and a destroyed chart reports none', () => {
  const { el, chart, onHover, last } = pointed();
  onHover.mockImplementationOnce(() => chart.update({ width: 130 }));
  hover(el, 60, 60);
  expect(onHover).toHaveBeenCalledTimes(2);
  expect(last().hit).toMatchObject({ px: 65 });

  const gone = pointed({ use: [onPointerChangeOf(() => gone.chart.destroy())] });
  hover(gone.el, 60, 60);
  expect(gone.onHover).not.toHaveBeenCalled();
  const dropped = pointed({ use: [onLayoutOf(({ width }) => width === 130 && dropped.chart.destroy())] });
  hover(dropped.el, 60, 60);
  dropped.chart.update({ width: 130 });
  expect(dropped.onHover).toHaveBeenCalledTimes(1);
});

test('onHover, onClick and onPointerChange given as options throw at plot() and at update(), naming the feature; undefined is let through', () => {
  for (const k of ['onHover', 'onClick', 'onPointerChange']) {
    const message = `plot: ${k} is a feature: use: [${k}(cb)]`;
    const given = { [k]: vi.fn() } as Partial<Options>;
    expect(() => plot(host(), { ...frame, marks: [], ...given })).toThrow(message);
    const letGo = vi.fn();
    const { chart } = pointed({ use: [() => ({ letGo, destroy() {} })] });
    expect(() => chart.update({ width: 200, ...given })).toThrow(message);
    expect(Object.values(given)[0]).not.toHaveBeenCalled();
    expect(() => plot(host(), { ...frame, marks: [], [k]: undefined } as Options)).not.toThrow();
    letGo.mockClear();
    chart.update({ [k]: undefined } as Partial<Options>);
    expect(letGo).not.toHaveBeenCalled();
  }
});

test('two of each pointer feature both fire, in the order of use, and a destroy() from the first silences the second', () => {
  const calls: string[] = [];
  const say = (what: string) => () => void calls.push(what);
  const { el, chart } = pointed(
    {
      use: [
        onHoverOf(say('hover a')),
        onClickOf(say('click a')),
        onPointerChangeOf(say('pointer a')),
        onHoverOf(say('hover b')),
        onClickOf(say('click b')),
        onPointerChangeOf(say('pointer b')),
      ],
    },
    { hover: false },
  );
  hover(el, 75, 60);
  expect(calls).toEqual(['pointer a', 'pointer b', 'hover a', 'hover b']);
  click(el, 75, 60);
  expect(calls.filter(c => c.startsWith('click'))).toEqual(['click a', 'click b']);
  const second = vi.fn();
  const ways = [
    [onHoverOf, hover],
    [onClickOf, click],
    [onPointerChangeOf, hover],
  ] as [(cb: () => void) => Feature, typeof hover][];
  for (const [feature, act] of ways) {
    const gone = pointed({ use: [feature(() => gone.chart.destroy()), feature(second)] }, { hover: false });
    act(gone.el, 75, 60);
    expect(second).not.toHaveBeenCalled();
  }
  chart.destroy();
});

test('a pointer event during destroy(), or on the root put back after it, reaches no pointer feature', () => {
  const ways = [
    [onHoverOf, hover],
    [onClickOf, click],
    [onPointerChangeOf, hover],
  ] as [(cb: () => void) => Feature, typeof hover][];
  for (const [feature, act] of ways) {
    const cb = vi.fn();
    const made = pointed(
      { use: [feature(cb), () => ({ destroy: () => act(made.el, 75, 60) })] },
      { hover: false },
    );
    const root = made.el.firstElementChild!;
    made.chart.destroy();
    made.el.appendChild(root);
    act(made.el, 75, 60);
    expect(cb).not.toHaveBeenCalled();
    let [el, orphan]: HTMLElement[] = [];
    const during = (chart: Internals) => ({
      destroy: () => {
        [el, orphan] = [chart.root.parentElement!, chart.root];
        act(el, 75, 60);
        leave(el);
      },
    });
    const failed = () => {
      throw new Error('layout');
    };
    expect(() => pointed({ use: [feature(cb), onLayoutOf(failed), during] }, { hover: false })).toThrow(
      'layout',
    );
    expect(orphan!.parentNode).toBeNull();
    el!.appendChild(orphan!);
    act(el!, 75, 60);
    leave(el!);
    expect(cb).not.toHaveBeenCalled();
  }
});

test('an update() from the first of two onHover features reports the new hover to both, the second only that one', () => {
  const second = vi.fn<(hover: Hover | null) => void>();
  const { el, chart, onHover } = pointed({ use: [onHoverOf(second)] });
  onHover.mockImplementationOnce(() => chart.update({ width: 130 }));
  hover(el, 60, 60);
  expect(onHover.mock.calls.map(([h]) => h?.hit?.px)).toEqual([60, 65]);
  expect(second.mock.calls.map(([h]) => h?.hit?.px)).toEqual([65]);
});

test('a sync() from a feature torn down before the others reports no hover', () => {
  let sync = () => {};
  const { el, chart, onHover } = pointed({
    use: [c => ((sync = () => c.sync()), { destroy: () => sync() })],
  });
  hover(el, 60, 60);
  onHover.mockClear();
  chart.update({ width: 130 });
  onHover.mockClear();
  chart.destroy();
  expect(onHover).not.toHaveBeenCalled();
});

test('onHover keeps a resting pointer in a shadow tree through an update', () => {
  const shadow = host().attachShadow({ mode: 'open' });
  const el = shadow.appendChild(document.createElement('div'));
  const onHover = vi.fn();
  const chart = plot(el, { ...frame, marks: [pile(1)], use: [onHoverOf(onHover)] });
  hover(el, 50, 50);
  chart.update({ dim: 0.5 });
  expect(onHover.mock.calls.map(([h]) => h && h.px)).toEqual([50]);
});

const sendUnder = (el: HTMLElement, type: string, x: number, y: number, init: MouseEventInit = {}) => {
  const where = { ...at(el, x, y), ...init };
  const target = document.elementFromPoint(where.clientX, where.clientY)!;
  const pointer = { pointerType: 'mouse', pointerId: 1, ...where };
  target.dispatchEvent(
    type === 'wheel'
      ? new WheelEvent(type, { deltaY: -200, ...where })
      : type === 'dblclick'
        ? new MouseEvent(type, where)
        : new PointerEvent(type, pointer),
  );
  return target;
};
const overlaid = (pointerEvents: 'none' | 'auto', options: Partial<Options> = {}) => {
  const made = pointed(options, { click: true });
  const child = made.chart.overlay.appendChild(document.createElement('div'));
  child.style.cssText = `position:absolute;left:50px;top:50px;width:20px;height:20px;pointer-events:${pointerEvents}`;
  return { ...made, child };
};

test('overlay is one div over the whole chart, above all it draws and under its tooltip, until destroy', () => {
  const { el, chart } = pointed({
    x: { domain: [0, 10], label: 'Time' },
    use: [tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  const root = el.firstElementChild!;
  const before = root.childElementCount;
  const { overlay } = chart;
  expect(chart.overlay).toBe(overlay);
  expect(root.childElementCount).toBe(before + 1);
  expect(overlay.tagName).toBe('DIV');
  expect(overlay.parentNode).toBe(root);
  expect(getComputedStyle(overlay).pointerEvents).toBe('none');
  expect(overlay.getBoundingClientRect()).toEqual(root.getBoundingClientRect());

  const cover = overlay.appendChild(document.createElement('div'));
  cover.style.cssText = 'position:absolute;inset:0;z-index:1000';
  chart.update({ marks: [pile(20_000), rule({ y: 0.5, color: RED, text: 'limit' })] });
  expect(el.querySelectorAll('canvas')).toHaveLength(3);
  hover(el, 60, 60);
  const all = [...root.querySelectorAll<HTMLElement>('*')];
  for (const e of all) e.style.pointerEvents = 'auto';
  const named = (text: string) => all.find(e => !e.children.length && e.textContent === text)!;
  const stacked = (e: Element) => {
    const { clientX, clientY } = middleOf(e);
    return document.elementsFromPoint(clientX, clientY);
  };
  const tip = tipRow(el, 'tip')!;
  expect(tip.contains(stacked(tip)[0]!)).toBe(true);
  for (const e of [named('limit'), named('Time'), ...el.querySelectorAll('canvas')]) {
    const order = stacked(e).filter(s => !tip.contains(s) && s !== tip.parentNode);
    expect(order[0]).toBe(cover);
    expect(order).toContain(e);
  }

  chart.destroy();
  expect(overlay.isConnected).toBe(false);
});

test('a hover, a click, a zoom and a brush go through the overlay and a child that takes no pointer', async () => {
  const onSelect = vi.fn();
  const { el, dot, last, onClick, internals, child } = overlaid('none', {
    use: [zoom(), brush({ axes: 'x', onSelect })],
  });
  child.style.inset = '0';
  child.style.width = child.style.height = 'auto';
  const root = el.firstElementChild!;
  expect(sendUnder(el, 'pointermove', 60, 60)).toBe(root);
  expect(last()).toMatchObject({ px: 60, hit: { mark: dot, row: 1 } });
  sendUnder(el, 'click', 60, 60);
  expect(onClick.mock.calls[0]![0]).toMatchObject({ mark: dot, row: 1 });
  sendUnder(el, 'pointerdown', 40, 60);
  for (const type of ['pointermove', 'pointerup']) sendUnder(el, type, 80, 60);
  expect(onSelect.mock.lastCall![0].x).toEqual([about(3), about(7)]);
  await new Promise(r => setTimeout(r, 0));
  sendUnder(el, 'wheel', 60, 60, { ctrlKey: true });
  await nextFrame();
  expect(internals.view().x[0]).toBeGreaterThan(0);
});

test('moving onto an interactive overlay child over a dot and off it reports no null hover and keeps the tooltip up', () => {
  const { el, child, dot, reports, last } = overlaid('auto', {
    use: [tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  const tip = tipOf(el);
  for (const x of [45, 55, 60, 65, 75]) {
    const target = sendUnder(el, 'pointermove', x, 60);
    expect(target).toBe(x > 50 && x < 70 ? child : el.firstElementChild);
    expect(last()).toMatchObject({ px: x, hit: { mark: dot, row: 1 } });
    expect(tip()).toBe(true);
  }
  expect(reports()).not.toContain(null);
});

test.each([true, false])(
  'an overlay child that stops its moves keeps none from the chart (legend first: %s)',
  first => {
    const onPointerChange = vi.fn();
    const use = [
      legend(),
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: (_, x) => `tip ${x}` }),
    ];
    const { el, child, internals, reports } = overlaid('auto', {
      margin: { top: 10, right: 10, bottom: 10, left: 10 },
      height: 140,
      dim: 0.3,
      use: [onPointerChangeOf(onPointerChange), ...(first ? use : use.reverse())],
    });
    child.addEventListener('pointermove', e => e.stopPropagation());
    child.style.top = `${internals.yPx(0.5) - 10}px`;
    const focus = vi.spyOn(internals, 'focus');
    const entry = [...el.querySelectorAll<HTMLElement>('[role=button]')].find(e => e.textContent === 'B')!;
    entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    expect(focus).toHaveBeenLastCalledWith('B', undefined);
    const where = middleOf(child);
    child.dispatchEvent(new PointerEvent('pointermove', where));
    expect(el.innerText).toContain('tip 5');
    expect(focus).toHaveBeenLastCalledWith('A', expect.anything());
    expect(reports()).toHaveLength(1);
    expect(onPointerChange).toHaveBeenCalledTimes(1);
  },
);

test('a hover on an overlay child stays when the child goes from under the pointer', () => {
  const { el, chart, child, reports } = overlaid('auto');
  expect(sendUnder(el, 'pointermove', 60, 60)).toBe(child);
  child.remove();
  chart.update({ dim: 0.5 });
  expect(reports()).toEqual([[60, 60, 1]]);
});

test('over an overlay child the cursor is its own and onPointerChange goes on', () => {
  const onPointerChange = vi.fn();
  const { el, child } = overlaid('auto', { use: [onPointerChangeOf(onPointerChange)] });
  sendUnder(el, 'pointermove', 47, 60);
  expect(getComputedStyle(el.firstElementChild!).cursor).toBe('pointer');
  expect(sendUnder(el, 'pointermove', 60, 60)).toBe(child);
  expect(getComputedStyle(child).cursor).toBe('auto');
  expect(onPointerChange.mock.calls).toEqual([
    [{ x: about(3.7), y: about(0.5) }],
    [{ x: about(5), y: about(0.5) }],
  ]);
});

test('a wheel, a drag, a double click and a pinch on an overlay child do not reach the chart', async () => {
  const onSelect = vi.fn();
  const { el, child, internals } = overlaid('auto', { use: [zoom(), brush({ onSelect })] });
  const view = () => internals.view().x;
  const swipe = async (x: number, init: MouseEventInit = {}) => {
    const target = sendUnder(el, 'pointerdown', x, 60, { buttons: 1, ...init });
    for (const to of [60, 100]) sendUnder(el, 'pointermove', to, 60, { buttons: 1, ...init });
    sendUnder(el, 'pointerup', 100, 60, init);
    await nextFrame();
    return target;
  };
  const pinch = async (y: number) => {
    for (const [pointerId, x] of [
      [1, 55],
      [2, 65],
    ] as const)
      sendUnder(el, 'pointerdown', x, y, { pointerId, pointerType: 'touch' } as PointerEventInit);
    sendUnder(el, 'pointermove', 100, y, { pointerId: 2, pointerType: 'touch' } as PointerEventInit);
    for (const pointerId of [1, 2])
      sendUnder(el, 'pointerup', 100, y, { pointerId, pointerType: 'touch' } as PointerEventInit);
    await nextFrame();
  };
  const wheel = async (x: number) => {
    const target = sendUnder(el, 'wheel', x, 60, { ctrlKey: true });
    await nextFrame();
    return target;
  };

  expect(await wheel(60)).toBe(child);
  expect(view()).toEqual([0, 10]);
  await pinch(60);
  expect(view()).toEqual([0, 10]);
  await swipe(60);
  expect(onSelect).not.toHaveBeenCalled();
  await swipe(60, { shiftKey: true });
  expect(view()).toEqual([0, 10]);

  await wheel(40);
  const zoomed = view();
  expect(zoomed).not.toEqual([0, 10]);
  sendUnder(el, 'dblclick', 60, 60);
  await nextFrame();
  expect(view()).toEqual(zoomed);
  for (const [from, to] of [
    [60, 40],
    [40, 40],
  ] as const) {
    for (let i = 0; i < 2; i++) {
      sendUnder(el, 'pointerdown', from, 60, { buttons: 1 });
      sendUnder(el, 'pointerup', to, 60);
      sendUnder(el, 'click', to, 60);
    }
    sendUnder(el, 'dblclick', to, 60);
    await nextFrame();
    expect(view()).toEqual(from === 60 ? zoomed : [0, 10]);
  }
  await pinch(80);
  expect(view()).not.toEqual([0, 10]);
  await swipe(40);
  expect(onSelect).toHaveBeenCalled();
});

test('a pan begun on the plot goes on across an overlay child', async () => {
  const { el, child, internals } = overlaid('auto', { use: [zoom()] });
  sendUnder(el, 'wheel', 40, 60, { ctrlKey: true });
  await nextFrame();
  const lo = internals.view().x[0];
  sendUnder(el, 'pointerdown', 45, 60, { buttons: 1 });
  expect(sendUnder(el, 'pointermove', 60, 60, { buttons: 1 })).toBe(child);
  expect(sendUnder(el, 'pointerup', 65, 60)).toBe(child);
  await nextFrame();
  expect(internals.view().x[0]).toBeLessThan(lo);
});

test('a click on an overlay child reaches the child and not onClick, wherever its press is released', () => {
  const { el, child, onClick } = overlaid('auto');
  const own = vi.fn();
  child.addEventListener('click', own);
  const press = (x: number) => sendUnder(el, 'pointerdown', x, 60, { buttons: 1 });
  sendUnder(el, 'click', 60, 60);
  expect(onClick).not.toHaveBeenCalled();
  press(60);
  for (const type of ['pointerup', 'click']) sendUnder(el, type, 60, 60);
  expect(own).toHaveBeenCalledTimes(2);
  press(60);
  // The browser clicks the common ancestor of the two ends.
  for (const type of ['pointerup', 'click']) sendUnder(el, type, 45, 60);
  expect(onClick).not.toHaveBeenCalled();
  press(45);
  for (const type of ['pointerup', 'click']) sendUnder(el, type, 45, 60);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test('while a press on an overlay child is held no hover is reported and the tooltip is down', () => {
  const onPointerChange = vi.fn();
  const { el, chart, child, reports } = overlaid('auto', {
    use: [onPointerChangeOf(onPointerChange), tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  child.addEventListener('pointerdown', e => e.stopPropagation());
  const tip = tipOf(el);
  sendUnder(el, 'pointermove', 60, 60);
  expect(tip()).toBe(true);
  const before = [reports(), onPointerChange.mock.calls.length];
  const held = () => expect([reports(), onPointerChange.mock.calls.length]).toEqual(before);
  sendUnder(el, 'pointerdown', 60, 60, { buttons: 1 });
  for (const x of [65, 75, 45]) sendUnder(el, 'pointermove', x, 60, { buttons: 1 });
  chart.update({ marks: [dots({ x: [2, 5], y: [0.9, 0.5], r: [3, 3], color: RED, label: 'A' })] });
  chart.update({ view: { x: [0, 9] } });
  chart.update({ view: undefined });
  held();
  // The row it names is gone, and the last hover with it.
  const gone = [...(before[0] as unknown[]), [60, 60, null]];
  for (let i = 0; i < 2; i++) {
    chart.update({ marks: [dots({ x: [2], y: [0.5], r: [3], color: RED })] });
    expect(reports()).toEqual(gone);
  }
  expect(onPointerChange.mock.calls.length).toBe(before[1]);
  expect(tip()).toBe(false);
  sendUnder(el, 'pointerup', 45, 60);
  expect(reports().at(-1)).toEqual([45, 60, 0]);
  expect(onPointerChange).toHaveBeenCalledTimes(2);
  expect(tip()).toBe(true);
  sendUnder(el, 'pointermove', 46, 60);
  expect(reports().at(-1)).toEqual([46, 60, 0]);
  expect(tip()).toBe(true);

  sendUnder(el, 'pointerdown', 60, 60, { buttons: 1 });
  leave(el);
  expect(reports().at(-1)).toBeNull();
});

test("a press on an overlay child keeps the app's pointer tooltip down until that pointer's release, also off the chart", () => {
  const { el, child } = overlaid('auto', {
    pointer: { x: 5, y: 0.5 },
    use: [tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  for (const type of ['pointerdown', 'pointermove'])
    child.addEventListener(type, e => {
      if ((e as PointerEvent).buttons) e.stopPropagation();
    });
  const tip = tipOf(el);
  const off = (type: string, pointerId: number) =>
    document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId }));
  expect(tip()).toBe(true);
  for (const hovered of [false, true]) {
    if (hovered) sendUnder(el, 'pointermove', 60, 60);
    sendUnder(el, 'pointerdown', 60, 60, { buttons: 1 });
    expect(tip()).toBe(false);
    off('pointermove', 2);
    expect(tip()).toBe(false);
    off('pointerup', 1);
    expect(tip()).toBe(true);
  }
});

test.each(['pointercancel', 'pointermove'])(
  'a press on an overlay child ends with a %s off the chart, by its pointer and with no button held',
  type => {
    const onPointerChange = vi.fn();
    const { el, reports } = overlaid('auto', {
      pointer: { x: 5, y: 0.5 },
      use: [onPointerChangeOf(onPointerChange), tooltip({ mode: 'nearest', text: () => 'tip' })],
    });
    const tip = tipOf(el);
    const off = (pointerId: number, buttons: number, of = type) =>
      document.body.dispatchEvent(new PointerEvent(of, { bubbles: true, pointerId, buttons }));
    sendUnder(el, 'pointerdown', 60, 60, { buttons: 1 });
    off(2, 0);
    off(1, 1, 'pointermove');
    sendUnder(el, 'pointermove', 47, 60, { buttons: 1 });
    expect([tip(), reports(), onPointerChange.mock.calls.length]).toEqual([false, [], 0]);
    leave(el);
    off(1, 0);
    expect(tip()).toBe(true);
    sendUnder(el, 'pointermove', 47, 60);
    expect(reports()).toEqual([[47, 60, 1]]);
    expect(onPointerChange).toHaveBeenCalledTimes(1);
  },
);

test('of several pointers pressed on an overlay child each holds it, and keeps its click from the chart, for itself', () => {
  const { el, reports, onClick } = overlaid('auto', {
    pointer: { x: 5, y: 0.5 },
    use: [tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  const tip = tipOf(el);
  const send = (type: string, x: number, pointerId: number, pointerType = 'touch') => {
    const buttons = type === 'pointerdown' ? 1 : 0;
    const init: PointerEventInit = { pointerId, pointerType, buttons };
    sendUnder(el, type, x, 60, init);
  };
  for (const finger of [2, 3]) send('pointerdown', 60, finger);
  send('pointerup', 60, 3);
  expect(tip()).toBe(false);
  send('pointerdown', 45, 1, 'mouse');
  expect(tip()).toBe(false);
  for (const type of ['pointerup', 'click']) send(type, 45, 1, 'mouse');
  expect(onClick).toHaveBeenCalledTimes(1);
  send('pointermove', 47, 1, 'mouse');
  expect(reports()).toEqual([]);
  send('pointerup', 60, 2);
  send('click', 45, 2);
  expect(onClick).toHaveBeenCalledTimes(1);
  send('pointermove', 46, 1, 'mouse');
  expect(reports()).toEqual([[46, 60, 1]]);
  expect(tip()).toBe(true);
});

test("a feature's own control over the plot stays out of the hover, the click and the gestures beside an overlay", async () => {
  const { el, onClick, internals, last } = overlaid('auto', {
    use: [
      c => (
        c.layer('button', 'left:20px;top:30px;width:20px;height:20px;pointer-events:auto'),
        { destroy() {} }
      ),
      zoom(),
    ],
  });
  sendUnder(el, 'pointermove', 45, 60);
  expect(last()).not.toBeNull();
  expect(sendUnder(el, 'pointermove', 30, 40).tagName).toBe('BUTTON');
  expect(last()).toBeNull();
  sendUnder(el, 'click', 30, 40);
  sendUnder(el, 'wheel', 30, 40, { ctrlKey: true });
  await nextFrame();
  expect(onClick).not.toHaveBeenCalled();
  expect(internals.view().x).toEqual([0, 10]);
});

const nb = (s: string) => s.replaceAll('_', '\u00a0');
const tickTexts = (el: HTMLElement) =>
  [...el.firstElementChild!.children[1]!.children].map(d => d.textContent);

test("locale writes a linear and a log axis's ticks in its separators, to every digit String writes", () => {
  const el = host();
  const options = {
    width: 400,
    height: 300,
    x: log({ label: '', domain: [1, 10_000] }),
    y: ticked({ domain: [1000, 1001], label: '' }, { step: 0.25 }),
    marks: [],
  };
  const c = plot(el, options);
  expect(tickTexts(el)).toEqual(expect.arrayContaining(['10000', '1000.25', '1000.75']));
  c.update({ locale: 'ru-RU' });
  expect(tickTexts(el)).toEqual(expect.arrayContaining(['10_000', '1_000,25', '1_000,75'].map(nb)));
  expect(tickTexts(el)).not.toContain('1000.25');
});

test('time ticks in a locale take the fields of their step, in UTC and in local time', () => {
  const clock = { hour: 'numeric', minute: '2-digit' } as const;
  const day = { day: 'numeric', month: 'short' } as const;
  for (const utc of [true, false]) {
    const axis = time({ label: '', utc });
    const zone = utc ? { timeZone: 'UTC' } : {};
    const at = (y: number, mo: number, d = 1, h = 0, mi = 0, s = 0) =>
      utc ? Date.UTC(y, mo, d, h, mi, s) : new Date(y, mo, d, h, mi, s).getTime();
    const hours = (t: number) => (utc ? new Date(t).getUTCHours() : new Date(t).getHours());
    const check = (lo: number, hi: number, fields: (t: number) => Intl.DateTimeFormatOptions) => {
      const { ticks } = axis.scale!(axis, () => [lo, hi], undefined, undefined, 'ru-RU');
      expect(ticks.length).toBeGreaterThan(1);
      expect(ticks.map(t => t.value)).toEqual(axis.scale!(axis, () => [lo, hi]).ticks.map(t => t.value));
      expect(ticks.map(t => t.label)).toEqual(
        ticks.map(t => new Intl.DateTimeFormat('ru-RU', { ...fields(t.value), ...zone }).format(t.value)),
      );
      return ticks;
    };
    check(at(2023, 5), at(2029, 5), () => ({ year: 'numeric' }));
    check(at(2025, 10, 15), at(2026, 3, 15), () => ({ month: 'short', year: 'numeric' }));
    check(at(2026, 10, 1), at(2026, 10, 8), () => day);
    const ticks = check(at(2026, 0, 1), at(2026, 0, 2), t => (hours(t) ? clock : day));
    expect(ticks.filter(t => !hours(t.value))).toHaveLength(2);
    check(at(2026, 0, 1, 10), at(2026, 0, 1, 10, 0, 10), () => ({ ...clock, second: '2-digit' }));
  }
});

test('year ticks in a locale write the era before year 1, so year 0 and year 1 stay apart', () => {
  for (const utc of [true, false]) {
    const axis = time({ label: '', utc });
    const at = (y: number) => calendar(utc).instant([y, 0, 1]);
    const { ticks } = axis.scale!(axis, () => [at(-3), at(3)], undefined, undefined, 'en-US');
    const zone = utc ? { timeZone: 'UTC' } : {};
    const year = (t: number) => (utc ? new Date(t).getUTCFullYear() : new Date(t).getFullYear());
    expect(ticks.map(t => year(t.value))).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    expect(ticks.map(t => t.label)).toEqual(
      ticks.map(t =>
        new Intl.DateTimeFormat('en-US', {
          year: 'numeric',
          ...(year(t.value) < 1 && { era: 'short' }),
          ...zone,
        }).format(t.value),
      ),
    );
    expect(new Set(ticks.map(t => t.label)).size).toBe(7);
  }
});

test('plot({ locale }) writes a time axis in it, update() writes it again and without one as before, and format wins', () => {
  const el = host();
  const domain: [number, number] = [Date.UTC(2026, 10, 1), Date.UTC(2026, 10, 8)];
  const options = {
    width: 400,
    height: 300,
    x: time({ label: '', domain }),
    y: { domain: [0, 1] as [number, number], label: '' },
    marks: [],
  };
  const c = plot(el, { ...options, locale: 'ru-RU' });
  const days = (locale: string) =>
    Array.from({ length: 8 }, (_, i) =>
      new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
        domain[0] + i * 864e5,
      ),
    );
  const shown = (locale: string) => tickTexts(el).filter(t => days(locale).includes(t!)).length;
  expect(shown('ru-RU')).toBeGreaterThan(1);
  c.update({ ...options, locale: 'de-DE' });
  expect(shown('de-DE')).toBeGreaterThan(1);
  expect(shown('ru-RU')).toBe(0);
  const english = host();
  plot(english, options);
  c.update({ ...options, locale: undefined });
  expect(tickTexts(el)).toEqual(tickTexts(english));
  expect(tickTexts(el)).toContain('Nov 1');
  c.update({ ...options, locale: 'ru-RU', x: time({ label: '', domain, format: () => 'd' }) });
  expect(tickTexts(el).filter(t => t === 'd').length).toBeGreaterThan(1);
  expect(shown('ru-RU')).toBe(0);
});

test('update() with a locale Intl rejects throws and leaves the chart drawing as it was', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const chart = plot(el, { ...unsized, locale: 'ru-RU', marks: [flat(0.5)] });
  const drawn = el.textContent;
  for (const locale of ['en_US', ['ru-RU', ''], ''])
    expect(() => chart.update({ locale })).toThrow(RangeError);
  expect(() => plot(host(), { ...unsized, locale: '', marks: [flat(0.5)] })).toThrow(RangeError);
  expect(el.textContent).toBe(drawn);
  const errors: unknown[] = [];
  const caught = (e: ErrorEvent) => errors.push(e.error);
  window.addEventListener('error', caught);
  el.style.cssText = 'width:400px;height:300px';
  await expect.poll(() => pixel(el, 350, 150)).toEqual([255, 0, 0, 255]);
  window.removeEventListener('error', caught);
  expect(errors).toEqual([]);
  expect(el.textContent).toContain('0,5');
});

test("locale writes radar's rings, arcs' and funnel's shares and a colour strip's ends, and update() writes them again", () => {
  const el = host();
  const c = plot(el, {
    width: 300,
    height: 300,
    frame: 'polar',
    marks: [
      ...radar({ axes: ['a', 'b', 'c'], series: [{ values: [1500, 1000, 500], color: RED }], max: 1500 }),
      arcs({ values: [1, 3], colors: [RED, RED], text: true }),
      funnel({ values: [4, 1], colors: [RED, RED], labels: ['p', 'q'], text: true }),
      heatmap({ values: [1234.5, 1234.75], columns: 2, color: sequential({ stops: [RED, '#0000ff'] }) }),
    ],
    use: [legend()],
  });
  const text = () => el.firstElementChild!.textContent;
  expect(text()).toContain('1500');
  expect(text()).toContain('25%');
  expect(text()).toContain('q 25%');
  expect(text()).toContain('1234.51234.8');
  c.update({ locale: 'ru-RU' });
  expect(text()).toContain(nb('1_500'));
  expect(text()).toContain(nb('25_%'));
  expect(text()).toContain(nb('q 25_%'));
  expect(text()).toContain(nb('1_234,51_234,8'));
  c.update({ locale: ['ru-RU'] });
  expect(text()).toContain(nb('1_500'));
});

test('a share in a locale rounds as without one', () => {
  const el = host();
  const marks = [funnel({ values: [200, 29], colors: [RED, RED], labels: ['p', 'q'], text: true })];
  const c = plot(el, { width: 300, height: 300, frame: 'polar', marks });
  expect(el.textContent).toContain('q 14%');
  c.update({ locale: 'ru-RU' });
  expect(el.textContent).toContain(nb('q 14_%'));
});
test('describe gives the title and a row per labelled line at x, which joined are the tooltip, and none for a hidden one', () => {
  const t = { mode: 'x', title: (x: number) => `x=${x}`, value: (y: number) => `${y}: a, b` } as const;
  const lines = [
    line({ x: [0, 10], y: [0.2, 0.2], color: RED, label: 'a' }),
    line({ x: [0, 10], y: [0.6, 0.6], color: BLUE, label: 'b' }),
    line({ x: [0, 10], y: [0.9, 0.9], color: GREEN }),
  ];
  const { el, chart, made } = internalsOf({ marks: lines, use: [tooltip(t)] });
  hover(el, 100, 50);
  expect(atX(chart, t, 5)).toEqual({
    title: 'x=5',
    rows: [
      { label: 'a', value: '0.2: a, b', color: RED },
      { label: 'b', value: '0.6: a, b', color: BLUE },
    ],
    series: [
      { label: 'a', y: 0.2, axis: 'y', visible: true },
      { label: 'b', y: 0.6, axis: 'y', visible: true },
    ],
  });
  const { title, rows } = atX(chart, t, 5);
  expect(tipLines(el)).toEqual([title, ...rows.map(r => `${r.label}: ${r.value}`)]);
  made.update({ hidden: ['b'] });
  expect(atX(chart, t, 5).rows.map(r => r.label)).toEqual(['a']);
});

test.each<[string, Partial<Options> & Pick<Options, 'marks'>, [number, number]]>([
  ['a bar', { marks: [bar({ x1: [4], x2: [6], y: [0.5], color: RED, label: 'b' })] }, [100, 150]],
  [
    'a slice',
    { frame: 'polar', marks: [arcs({ values: [1, 3], colors: [RED, BLUE], labels: ['p', 'q'] })] },
    [150, 100],
  ],
  [
    'a heatmap cell',
    { marks: [heatmap({ values: [1, 2], columns: 2, x: [0, 10], y: [0, 1], label: 'h' })] },
    [150, 100],
  ],
])("describe gives %s the tooltip's text, and text an app wrote as one cell", (_, options, [px, py]) => {
  const t = { mode: 'nearest', text: (label: string, x: number, y: number) => `${label} ${x} ${y}` } as const;
  const { el, chart } = internalsOf({ ...options, use: [tooltip(t)] });
  hover(el, px, py);
  const said = nearest(chart, t, chart.hit(px, py, 20)!);
  expect(tipLines(el)).toEqual([said.text]);
  expect(said.cells()).toEqual([{ header: '', value: said.text }]);
});
const ROW_MARKS: [string, Partial<Options> & Pick<Options, 'marks'>, number[], number[]][] = [
  ['arcs', { frame: 'polar', marks: [arcs({ values: [1, 0, 2], colors: [RED, BLUE] })] }, [0, 2], [1]],
  ['bar', { marks: [bar({ x1: [1, 4, 7], x2: [3, 6, 9], y: [0.5, NaN, 0.8], color: RED })] }, [0, 2], [1]],
  [
    'stacked bar',
    {
      marks: [
        bar({ x: [2, 8], y: [0.3, 0.2], stack: 's', color: RED }),
        bar({ x: [2, 8], y: [0.4, 0.5], stack: 's', color: BLUE }),
      ],
    },
    [0, 1],
    [2],
  ],
  [
    'box',
    {
      marks: [
        box({
          x: [3, 7],
          min: [0.1, 0.1],
          q1: [0.3, NaN],
          median: [0.5, 0.5],
          q3: [0.7, 0.7],
          max: [0.9, 0.9],
          color: RED,
        }),
      ],
    },
    [0],
    [1],
  ],
  [
    'collapsed box',
    {
      marks: [box({ x: [5], min: [0.5], q1: [0.5], median: [0.5], q3: [0.5], max: [0.5], color: RED })],
    },
    [0],
    [],
  ],
  ['candlestick', { marks: [candles(first => [first, NaN] as unknown as Col)] }, [0], [1]],
  [
    'candle with its body above the plot',
    {
      marks: [candlestick({ x: [5], open: [8], high: [10], low: [0.5], close: [9], color: RED })],
    },
    [0],
    [],
  ],
  ['dots', { marks: [dots({ x: [2, 5, 20], y: [0.5, 0.2, 0.5], r: [3, 3, 3], color: RED })] }, [0, 1], [2]],
  ['funnel', { frame: 'blank', marks: [funnel({ values: [4, 2, 0], colors: [RED] })] }, [0, 1], [2]],
  [
    'heatmap',
    { marks: [heatmap({ values: [1, NaN, 3, 4], columns: 2, x: [0, 10], y: [0, 1] })] },
    [0, 2, 3],
    [1],
  ],
  [
    'radar',
    { frame: 'polar', marks: radar({ axes: ['a', 'b', 'c'], series: [{ values: [1, 2, 3], color: RED }] }) },
    [0, 1, 2],
    [3],
  ],
  [
    'radialBars',
    { frame: 'polar', marks: [radialBars({ values: [1, 0, 2], max: 2, colors: [RED] })] },
    [0, 2],
    [1],
  ],
  [
    'sankey',
    {
      frame: 'blank',
      marks: [
        sankey({ nodes: ['a', 'b', 'c'], source: [0, 0], target: [1, 2], value: [1, 0], colors: [RED] }),
      ],
    },
    [0, 1, 3],
    [2, 4],
  ],
  [
    'sunburst',
    {
      frame: 'polar',
      marks: [sunburst({ nodes: ['r', 'x', 'y'], parent: [-1, 0, 0], value: [0, 1, 0], colors: [RED] })],
    },
    [0, 1],
    [2],
  ],
  [
    'treemap',
    {
      frame: 'blank',
      marks: [treemap({ nodes: ['a', 'b'], parent: [-1, -1], value: [1, 0], colors: [RED] })],
    },
    [0],
    [1],
  ],
];
test.each(ROW_MARKS)(
  'the row lookup of %s gives what a hit at its pixel gives, and null for a row not drawn',
  (_, options, rows, missing) => {
    const { chart } = internalsOf(options);
    const mark = lastMark(chart);
    for (const i of rows) {
      const found = chart.row(mark, i)!;
      expect(found).toMatchObject({ row: i, distance: 0 });
      const { mark: on, ...hit } = chart.hit(found.px, found.py, 0.5)!;
      expect(on).toBe(mark);
      expect(found).toEqual({ ...hit, distance: 0, px: found.px, py: found.py });
    }
    for (const i of missing) expect(chart.row(mark, i)).toBeNull();
  },
);

test.each(ROW_MARKS)(
  'the row lookup of %s is null for a negative, fractional or past-the-end row',
  (_, options, rows) => {
    const { chart } = internalsOf(options);
    const mark = lastMark(chart);
    for (const i of [-1, -2, rows[0]! + 0.5, mark.points, mark.points + 1, NaN])
      expect(chart.row(mark, i), String(i)).toBeNull();
  },
);

test.each([
  ['the canvas', (v: number) => [v], 0],
  ['WebGL', (v: number) => padded(v), 1],
] as const)(
  "a candlestick's row lookup at dpr 1 lands inside its wick on %s when its edges add up to an odd pixel",
  (_, rows, layer) => {
    const was = devicePixelRatio;
    try {
      Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
      // The middle at 100.6 px and the body from 97 to 104: half of 97 + 104 and the middle round apart.
      const { el, chart } = internalsOf({
        marks: [
          candlestick({
            x: rows(5.03),
            open: rows(8),
            high: rows(10),
            low: rows(0.5),
            close: rows(9),
            width: 0.34,
            color: RED,
          }),
        ],
      });
      const { px, py } = chart.row(lastMark(chart), 0)!;
      expect(pixel(el, Math.floor(px), Math.floor(py), layer)).toEqual(RED_PIXEL);
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
    }
  },
);

test.each([2, 20_000])('two of %i dots on one pixel are each reached by their row', n => {
  const { el, chart } = internalsOf({ marks: [pile(n)] });
  expect(el.querySelectorAll('canvas').length).toBe(n > 2 ? 2 : 1);
  const mark = lastMark(chart);
  expect(chart.hit(100, 100, 5)!.row).toBe(0);
  expect([0, 1].map(i => chart.row(mark, i))).toEqual(
    [0, 1].map(row => ({ x: 5, y: 0.5, distance: 0, row, px: 100, py: 100 })),
  );
});

test.each([
  ['the canvas', 1, 1],
  ['the canvas at dpr 2', 1, 2],
  ['WebGL', 20_000, 1],
] as const)(
  'on %s a dot of radius 32 answers hit, onHover, onClick and the tooltip 30 px from its centre, and not 33',
  (_, n, dpr) => {
    const was = devicePixelRatio;
    try {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      const onClick = vi.fn();
      const onHover = vi.fn();
      const { el, chart } = internalsOf({
        marks: [bubble(n, 5, 32)],
        use: [onClickOf(onClick), onHoverOf(onHover), tooltip({ mode: 'nearest', text: label => label })],
      });
      expect(el.querySelectorAll('canvas').length).toBe(n > 1 ? 2 : 1);
      expect(chart.hit(130, 100, 20)).toMatchObject({ row: 0, distance: 30 });
      expect(chart.hit(100, 133, 20)).toBeNull();
      const shown = tipOf(el);
      hover(el, 130, 100);
      expect(shown()).toBe(true);
      expect(tipLines(el)).toEqual(['big']);
      expect(onHover).toHaveBeenLastCalledWith(
        expect.objectContaining({ hit: expect.objectContaining({ row: 0, distance: 30, px: 100, py: 100 }) }),
      );
      hover(el, 133, 100);
      expect(shown()).toBe(false);
      expect(onHover).toHaveBeenLastCalledWith(expect.objectContaining({ hit: null }));
      click(el, 130, 100);
      click(el, 133, 100);
      expect(onClick.mock.calls.map(([hit]) => hit && { row: hit.row, distance: hit.distance })).toEqual([
        { row: 0, distance: 30 },
        null,
      ]);
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
    }
  },
);

test.each([2, 20_000])(
  'a dot of radius 3 of %i answers at 19 px and not at 21, also beside a bubble that contains the pointer',
  n => {
    const small = dots({ x: [6.5], y: [0.395], r: [3], color: BLUE, label: 'small' });
    for (const [marks, at21] of [
      [[pile(n), small], undefined],
      [[bubble(n, 5, 32), small], 'big'],
      [[small, bubble(n, 5, 32)], 'big'],
    ] as const) {
      const { chart } = internalsOf({ marks: [...marks] });
      const label = (px: number, py: number) => chart.hit(px, py, 20)?.mark.label;
      // The small dot is at (130, 121); the bubble's centre is (100, 100), 30 px from the pointer.
      expect(label(130, 102)).toBe('small');
      expect(chart.hit(130, 102, 20)!.distance).toBeCloseTo(19);
      expect(label(130, 100)).toBe(at21);
      expect(label(130, 142)).toBeUndefined();
    }
  },
);

test('a dot reports its centre distance, so a small dot nearer the pointer wins over the bubble the pointer is in', () => {
  const { chart } = internalsOf({
    marks: [bubble(1, 5, 32), dots({ x: [6.5], y: [0.5], r: [3], color: BLUE, label: 'small' })],
  });
  expect(chart.hit(125, 100, 20)).toMatchObject({ row: 0, distance: 5, mark: { label: 'small' } });
  expect(chart.hit(118, 100, 20)).toMatchObject({ row: 0, distance: 12, mark: { label: 'small' } });
  expect(chart.hit(116, 100, 0)).toMatchObject({ row: 0, distance: 16, mark: { label: 'big' } });
});

test.each([20, 0])(
  'with a limit of %i a bubble over a bar keeps the pointer it contains, and a bar over it takes it',
  max => {
    const block = bar({ x1: [0], x2: [10], y1: [0], y2: [1], color: GREEN, label: 'bar' });
    const over = internalsOf({ marks: [block, bubble(1, 5, 32)] }).chart;
    expect(over.hit(130, 100, max)).toMatchObject({ distance: 30, mark: { label: 'big' } });
    const under = internalsOf({ marks: [bubble(1, 5, 32), block] }).chart;
    expect(under.hit(130, 100, max)).toMatchObject({ distance: max, mark: { label: 'bar' } });
  },
);

test.each([20, 0])(
  'with a limit of %i the nearer centre of two dots the pointer is inside wins in either mark order',
  max => {
    const block = bar({ x1: [0], x2: [10], y1: [0], y2: [1], color: GREEN, label: 'bar' });
    const [far, near] = [bubble(1, 5, 40, 'far'), bubble(1, 5.25, 40, 'near', BLUE)];
    for (const marks of [
      [far, near],
      [near, far],
      [block, far, near],
      [block, near, far],
    ]) {
      const { chart } = internalsOf({ marks });
      expect(chart.hit(130, 100, max)).toMatchObject({ distance: 25, mark: { label: 'near' } });
    }
    const { chart } = internalsOf({ marks: [near, block, far] });
    expect(chart.hit(130, 100, max)).toMatchObject({ distance: 30, mark: { label: 'far' } });
  },
);

test.each([0, 20])(
  'with a limit of %i a small dot centred on the pointer wins over a bubble around it in either mark order',
  max => {
    const small = dots({ x: [6.5], y: [0.5], r: [3], color: BLUE, label: 'small' });
    for (const marks of [
      [bubble(1, 5, 40), small],
      [small, bubble(1, 5, 40)],
    ]) {
      const hit = internalsOf({ marks }).chart.hit(130, 100, max);
      expect(hit).toMatchObject({ distance: 0, mark: { label: 'small' } });
      expect(hit).not.toHaveProperty('inside');
    }
  },
);

test('a dot answers inside its ring and its fractional radius, and one of radius 0 or below never inside it', () => {
  for (const shape of ['circle', 'square', 'triangle', 'star', 'star4'] as const) {
    const { chart } = internalsOf({
      marks: [dots({ x: [9, 9], y: [0.5, 0.2], r: [0, -2], ring: 6, shape, color: RED, label: 'ringed' })],
    });
    expect(chart.hit(181, 100, 0), shape).toBeNull();
    expect(chart.hit(181, 160, 0), shape).toBeNull();
    expect(chart.hit(180, 160, 20), shape).toMatchObject({ row: 1, distance: 0 });
  }
  const { chart } = internalsOf({
    marks: [
      dots({ x: [2], y: [0.5], r: [10], ring: 6, color: RED, label: 'ring' }),
      dots({ x: [5, 8, 8], y: [0.5, 0.5, 0.2], r: [2.5, 0, -5], color: BLUE, label: 'thin' }),
    ],
  });
  expect(chart.hit(52.9, 100, 0)).toMatchObject({ mark: { label: 'ring' }, row: 0 });
  expect(chart.hit(53.1, 100, 0)).toBeNull();
  expect(chart.hit(102.4, 100, 0)).toMatchObject({ mark: { label: 'thin' }, row: 0 });
  expect(chart.hit(102.6, 100, 0)).toBeNull();
  expect(chart.hit(160, 100, 0)).toBeNull();
  expect(chart.hit(160, 160, 0)).toBeNull();
  expect(chart.hit(160, 100, 20)).toMatchObject({ mark: { label: 'thin' }, row: 1, distance: 0 });
});

test('a glyph bigger than the reach answers inside where it is drawn, not across the circle through its corners', () => {
  // 40 px below the middle is inside a circle of radius 50, but past the triangle's side and the star's inner
  // corner, 25 px down, and the square's side, 35.4 px away.
  const hits = (shape: DotShape) => {
    const { chart } = internalsOf({
      marks: [dots({ x: [5], y: [0.5], r: [50], shape, color: RED, label: shape })],
    });
    return [
      [100, 140],
      [140, 100],
      [100, 120],
      [100, 55],
      [130, 130],
    ].map(([x, y]) => chart.hit(x!, y!, 0)?.row ?? null);
  };
  expect(hits('circle')).toEqual([0, 0, 0, 0, 0]);
  expect(hits('square')).toEqual([null, null, 0, null, 0]);
  expect(hits('triangle')).toEqual([null, null, 0, 0, null]);
  expect(hits('star')).toEqual([null, null, 0, 0, null]);
  expect(hits('star4')).toEqual([0, 0, 0, 0, null]);
});

test('a ringed star answers on its painted ring tip, which reaches past its radius plus half the ring', () => {
  const { chart } = internalsOf({
    marks: [dots({ x: [5], y: [0.5], r: [30], ring: 8, shape: 'star', color: RED, label: 'star' })],
  });
  expect(chart.hit(100, 63, 20)).toMatchObject({ row: 0, distance: 37 });
  expect(chart.hit(100, 61.5, 0)).toMatchObject({ row: 0, distance: 38.5 });
  expect(chart.hit(100, 60, 20)).toBeNull();
  const four = internalsOf({
    marks: [dots({ x: [5], y: [0.5], r: [30], ring: 8, shape: 'star4', color: RED, label: 'star4' })],
  }).chart;
  expect(four.hit(100, 59.5, 0)).toMatchObject({ row: 0, distance: 40.5 });
  expect(four.hit(100, 58.5, 0)).toBeNull();
  expect(four.hit(115, 85, 0)).toBeNull();
});

test('under a window a dot centred just outside the plot answers on its painted part only', () => {
  const view = { x: [6, 10] as Span };
  const { el, chart } = internalsOf({
    view,
    marks: [bubble(1, 5.8, 32)],
    use: [tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(chart.hit(20, 100, 20)).toMatchObject({ row: 0, distance: 30 });
  expect(chart.hit(25, 100, 20)).toBeNull();
  hover(el, 20, 100);
  expect(tipLines(el)).toEqual(['big']);
  const cap = internalsOf({ view, marks: [bubble(1, 5.98, 3, 'cap')] }).chart;
  expect(cap.hit(1, 100, 20)).toMatchObject({ row: 0, distance: expect.closeTo(2) });
  expect(cap.hit(3, 100, 20)).toBeNull();
  expect(cap.hit(1, 104, 20)).toBeNull();
});

test('with an x tooltip a dot under the pointer is focused, and one 20 px away is not', () => {
  const el = host();
  plot(el, {
    ...frame,
    grid: false,
    dim: 0.3,
    marks: [
      dots({ x: [3], y: [0.5], r: [20], color: BLUE, label: 'Dot' }),
      line({ x: [0, 10], y: [0.9, 0.9], color: RED, label: 'Line' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: () => 'at', value: String })],
  });
  const line0 = pixel(el, 80, 10);
  hover(el, 45, 50);
  expect(pixel(el, 30, 50)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 80, 10)[3]).toBeLessThan(100);
  hover(el, 70, 50);
  expect(pixel(el, 80, 10)).toEqual(line0);
});

test('a tick answers the pointer within reach of its stem, and the row lookup from its data', () => {
  const { chart } = internalsOf({
    marks: [ticks({ x: [2, 5, 20], y: [0.5, 0.25, 0.5], size: 3, color: RED })],
  });
  const mark = lastMark(chart);
  expect(chart.hit(100, 150, 5)).toMatchObject({ x: 5, y: 0.25, distance: 0, row: 1 });
  expect(chart.hit(100, 172, 20)).toMatchObject({ row: 1, distance: 19 });
  expect(chart.hit(119, 150, 20)).toMatchObject({ row: 1, distance: 18.5 });
  expect([chart.hit(121, 150, 20), chart.hit(100, 174, 20), chart.hit(199, 100, 20)]).toEqual([
    null,
    null,
    null,
  ]);
  expect(chart.hit(100, 150, 0)).toBeNull();
  expect(chart.row(mark, 1)).toEqual({ x: 5, y: 0.25, distance: 0, row: 1, px: 100, py: 150 });
  expect(chart.row(mark, 2)).toBeNull();
  expect(chart.row(line({ x: [0], y: [0], color: RED }), 0)).toBeNull();
});

test('a tick answers where its stroke shows inside the plot, though its centre is outside; the row lookup does not', () => {
  const { chart } = internalsOf({
    width: 220,
    height: 220,
    margin: { top: 20, right: 0, bottom: 0, left: 20 },
    marks: [
      ticks({ x: [5], y: [1.01], size: 10, color: RED }),
      ticks({ x: [-0.05], y: [0.5], size: 3, width: 4, color: RED }),
      ticks({ x: [-0.05], y: [0.25], size: 3, color: RED }),
    ],
  });
  expect(chart.hit(120, 25, 20)).toMatchObject({ x: 5, y: 1.01, distance: 0, row: 0 });
  expect(chart.hit(121, 25, 0)).toBeNull();
  expect(chart.row(chart.marks()[0]!, 0)).toBeNull();
  expect(chart.hit(21, 120, 20)).toMatchObject({ x: -0.05, distance: 0 });
  expect(chart.hit(21, 170, 20)).toBeNull();
});

test.each([
  ['canvas', 1, (...v: number[]) => v],
  ['canvas', 2, (...v: number[]) => v],
  ['WebGL', 1, padded],
])(
  'a bar answers from outside its box by the distance to its nearest edge, upright and lying, on the %s at dpr %d',
  (_, dpr, col) => {
    const was = window.devicePixelRatio;
    Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
    try {
      const { chart } = internalsOf({
        marks: [
          bar({ x1: col(4), x2: col(6), y1: col(0), y2: col(0.5), color: RED }),
          bar({ x1: col(1), x2: col(3), y1: col(0.8), y2: col(0.9), horizontal: true, color: BLUE }),
        ],
      });
      const at = (px: number, py: number, max = 20) => {
        const h = chart.hit(px, py, max);
        return h && [h.mark.color, h.row, h.distance];
      };
      // Upright: 80 to 120 across, 100 to 200 down. Lying: 20 to 60 across, 20 to 40 down.
      expect([at(130, 150), at(100, 81), at(123, 96), at(120, 150)]).toEqual([
        [RED, 0, 10],
        [RED, 0, 19],
        [RED, 0, 5],
        [RED, 0, 0],
      ]);
      expect(at(100, 150)).toEqual([RED, 0, 20]);
      expect([at(141, 150), at(140, 150), at(100, 79), at(121, 150, 0)]).toEqual([null, null, null, null]);
      expect(at(119, 150, 0)).toEqual([RED, 0, 0]);
      expect([at(70, 30), at(40, 55)]).toEqual([
        [BLUE, 0, 10],
        [BLUE, 0, 15],
      ]);
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
    }
  },
);

test('a 2 px bin answers from 10 px away, and the bin under the pointer beats a neighbour 1 px away', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const { el, chart } = internalsOf({
    marks: [bar({ x1: [4.9, 5, 5.1], x2: [5, 5.1, 5.2], y1: [0, 0, 0], y2: [0.5, 0.5, 0.5], color: RED })],
    use: [onHoverOf(onHover)],
  });
  expect(chart.hit(101, 150, 20)).toMatchObject({ row: 1, distance: 20 });
  hover(el, 101, 150);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ row: 1, distance: 0 });
  hover(el, 114, 150);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ row: 2, distance: 10 });
  hover(el, 125, 150);
  expect(onHover.mock.lastCall![0]?.hit).toBeNull();
});

test('a bar answers on its own edge, not where it has no height or lies outside the plot, and at a reach of 0 only inside', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const { el, chart } = internalsOf({
    // Across: 40 to 80, 80 to 120, 120 to 160 with no height, and 210 to 240 past the plot's right edge at 200.
    marks: [
      bar({
        x1: [2, 4, 6, 10.5],
        x2: [4, 6, 8, 12],
        y1: [0, 0, 0.5, 0],
        y2: [0.5, 0.5, 0.5, 0.5],
        color: RED,
      }),
    ],
    use: [onHoverOf(onHover)],
  });
  const hit = (px: number, py: number) => (hover(el, px, py), onHover.mock.lastCall![0]?.hit ?? null);
  expect(hit(80, 150)).toMatchObject({ row: 1, distance: 0 });
  expect(hit(140, 100)).toBeNull();
  expect(hit(195, 150)).toBeNull();
  expect(chart.hit(121, 150, 0)).toBeNull();
  expect(chart.hit(119, 150, 0)).toMatchObject({ row: 1, distance: 0 });
});

test('the bar the pointer is inside beats a dodged neighbour 2 px away, at a reach of 20 and of Infinity', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const { el, internals } = windowed({
    ...CATEGORY,
    marks: [
      bar({ x: [0], y: [0.5], color: RED, dodge: 'd', maxWidth: 20, label: 'a' }),
      bar({ x: [0], y: [0.5], color: BLUE, dodge: 'd', maxWidth: 20, label: 'b' }),
    ],
    use: [onHoverOf(onHover)],
  });
  expect(internals.hit(48, 75, 20)).toMatchObject({ mark: { label: 'b' }, distance: 2 });
  hover(el, 48, 75);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ mark: { label: 'a' }, distance: 0 });
  expect(pick(internals, 48, 75, Infinity)).toMatchObject({ mark: { label: 'a' }, distance: 0 });
});

test('at a reach of Infinity the bar the pointer is inside beats a dot 200 px away and loses to one 10 px away', () => {
  const at = (y: number, x: number) =>
    pick(
      internalsOf({
        marks: [
          bar({ x1: [0], x2: [2], y1: [0], y2: [0.5], color: RED }),
          dots({ x: [x], y: [y], r: [3], color: BLUE }),
        ],
      }).chart,
      20,
      150,
      Infinity,
    );
  expect(at(1, 10)).toMatchObject({ mark: { type: 'bar' }, distance: 0 });
  expect(at(0.3, 1)).toMatchObject({ mark: { type: 'dots' }, distance: 10 });
});

test("two members of one stack: inside the lower and 2 px from the upper one's edge, the lower answers", () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const { el, chart } = internalsOf({
    // The lower member spans 200 to 140 down, the upper 140 to 80.
    marks: [
      bar({ x: [5], y: [0.3], stack: 's', color: RED, label: 'lower' }),
      bar({ x: [5], y: [0.3], stack: 's', color: BLUE, label: 'upper' }),
    ],
    use: [onHoverOf(onHover)],
  });
  expect(chart.hit(100, 142, 20)).toMatchObject({ mark: { label: 'upper' }, distance: 2 });
  hover(el, 100, 142);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ mark: { label: 'lower' }, distance: 0 });
  expect(pick(chart, 100, 142, Infinity)).toMatchObject({ mark: { label: 'lower' }, distance: 0 });
});

test('at a reach of Infinity outside every shape the nearer of a line and a bar edge answers', () => {
  const { chart } = internalsOf({
    // The bar spans 0 to 20 across and 100 to 200 down; the line runs at 125.
    marks: [
      bar({ x1: [0], x2: [1], y1: [0], y2: [0.5], color: RED }),
      line({ x: [0, 10], y: [0.375, 0.375], color: BLUE, hit: nearestOnLine }),
    ],
  });
  expect(pick(chart, 120, 150, Infinity)).toMatchObject({ mark: { type: 'line' } });
  expect(pick(chart, 10, 60, Infinity)).toMatchObject({ mark: { type: 'bar' }, distance: 40 });
  expect(pick(chart, 120, 150)).toBeNull();
});

test('inside a bar a line answers at 19 and 20 px from its drawn edge and the bar at 21, at a reach of 20 and of Infinity', () => {
  const { chart } = internalsOf({
    // The bar spans 0 to 200 across and 100 to 200 down; the line's stroke 149 to 151.
    marks: [
      bar({ x1: [0], x2: [10], y1: [0], y2: [0.5], color: RED }),
      line({ x: [0, 10], y: [0.25, 0.25], width: 2, color: BLUE, hit: nearestOnLine }),
    ],
  });
  for (const reach of [20, Infinity]) {
    const at = (py: number) => pick(chart, 100, py, reach);
    expect(at(170)).toMatchObject({ mark: { type: 'line' }, distance: 19 });
    expect(at(171)).toMatchObject({ mark: { type: 'line' }, distance: 20 });
    expect(at(172)).toMatchObject({ mark: { type: 'bar' }, distance: 0 });
  }
});

test('at a reach of Infinity outside every shape a line beats a farther radar corner, which answers at its own distance', () => {
  const { chart } = internalsOf({
    // A corner of the radar is at (178, 100); the line runs at 150.
    marks: [
      ...radar({ axes: ['a', 'b', 'c', 'd'], max: 1, series: [{ values: [1, 1, 1, 1], color: RED }] }),
      line({ x: [0, 10], y: [0.25, 0.25], width: 0, color: BLUE, hit: nearestOnLine }),
    ],
  });
  expect(pick(chart, 194, 125, Infinity)).toMatchObject({ mark: { type: 'line' }, distance: 25 });
  expect(chart.hit(194, 125, Infinity)).toMatchObject({ mark: { type: 'radar' } });
  // 25 px from both: the tie goes to the corner, found first.
  expect(pick(chart, 178, 125, Infinity)).toMatchObject({ mark: { type: 'radar' }, distance: 25 });
  expect(pick(chart, 178, 75, Infinity)).toMatchObject({ mark: { type: 'radar' }, distance: 25 });
  expect(pick(chart, 178, 125)).toBeNull();
});

test('a tick of negative size answers as one of that size, and a fractional width from its drawn edge', () => {
  const was = window.devicePixelRatio;
  Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
  try {
    for (const size of [10, -10]) {
      const { chart } = internalsOf({ marks: [ticks({ x: [5], y: [0.5], size, color: RED })] });
      // The stroke is centred on (100, 100) and reaches 10 px up and down.
      const at = (px: number, py: number) => chart.hit(px, py, 5)?.distance ?? null;
      expect([at(100, 100), at(100, 109), at(100, 113), at(100, 116)]).toEqual([0, 0, 3, null]);
    }
    const at = (width: number) =>
      internalsOf({ marks: [ticks({ x: [5], y: [0.5], size: 10, width, color: RED })] }).chart.hit(
        101,
        100,
        5,
      )?.distance;
    expect([at(0.5), at(0), at(2)]).toEqual([0.75, 0.5, 0]);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('a 60 px tick answers across its width and up to 20 px past its end, from its edge', () => {
  const { chart } = internalsOf({ marks: [ticks({ x: [5], y: [0.5], size: 10, width: 60, color: RED })] });
  // The stroke is 70 to 130 across and 90 to 110 down.
  const at = (px: number, py: number, max = 20) => chart.hit(px, py, max)?.distance ?? null;
  expect([at(100, 100), at(129, 100), at(130, 100), at(149, 100), at(133, 114)]).toEqual([0, 0, 0, 19, 5]);
  expect([at(151, 100), at(100, 131), at(129, 100, 0)]).toEqual([null, null, null]);
});

test('a dot answers 19 px from its centre and not 21, at a radius of 3 or of 15, as on 0.14', () => {
  for (const r of [3, 15]) {
    const { chart } = internalsOf({ marks: [dots({ x: [5], y: [0.5], r: [r], color: RED })] });
    expect(chart.hit(119, 100, 20)).toMatchObject({ distance: 19 });
    expect(chart.hit(121, 100, 20)).toBeNull();
  }
});

test('an error-bar stem alone answers at 4 px and not at 6, at a reach of 20 and of Infinity', () => {
  const { chart } = internalsOf({ marks: [errorBars({ x: [5], y1: [0.25], y2: [0.75], color: RED })] });
  for (const reach of [20, Infinity]) {
    expect(pick(chart, 104, 100, reach)).toMatchObject({ distance: 3.5 });
    expect(pick(chart, 106, 100, reach)).toBeNull();
  }
});

test('inside a box a line within 20 px answers first, and the box past it reports 20 as on 0.14', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const { el } = internalsOf({
    // The box spans 60 to 140 across and 60 to 140 down; the line runs at 110.
    marks: [
      line({ x: [0, 10], y: [0.45, 0.45], color: BLUE, hit: nearestOnLine }),
      box({ x: [5], min: [0.1], q1: [0.3], median: [0.5], q3: [0.7], max: [0.9], width: 4, color: RED }),
    ],
    use: [onHoverOf(onHover)],
  });
  hover(el, 100, 113);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ mark: { type: 'line' } });
  hover(el, 100, 135);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ mark: { type: 'box' }, distance: 20 });
});

test.each([false, true])(
  'inside a bar a line or dot within 20 px answers first and the bar past them, in the tooltip, onHover and onClick (bar on top: %s)',
  onTop => {
    const onHover = vi.fn<(h: Hover | null) => void>();
    const onClick = vi.fn();
    const el = host();
    const shapes = [
      line({ x: [0, 10], y: [0.5, 0.5], color: BLUE, label: 'line', hit: nearestOnLine }),
      dots({ x: [5], y: [0], r: [3], color: BLUE, label: 'dot' }),
    ];
    const box = bar({ x1: [2], x2: [8], y1: [0], y2: [0.8], color: RED, label: 'bar' });
    plot(el, {
      ...frame,
      marks: onTop ? [...shapes, box] : [box, ...shapes],
      use: [tooltip({ mode: 'nearest', text: label => label }), onHoverOf(onHover), onClickOf(onClick)],
    });
    // The line runs at 50 down, the dot sits at 100 and the bar spans 20 to 100.
    const points = [
      [50, 53],
      [50, 75],
      [50, 90],
    ] as const;
    const hovered = points.map(([px, py]) => {
      const tip = hover(el, px, py).innerText;
      return [['line', 'dot', 'bar'].find(l => tip.includes(l)), onHover.mock.lastCall![0]?.hit?.mark.label];
    });
    // A click pins the tooltip, so the clicks come after the hovers.
    const clicked = points.map(([px, py]) => (click(el, px, py), onClick.mock.lastCall![0]?.mark.label));
    expect(hovered).toEqual([
      ['line', 'line'],
      ['bar', 'bar'],
      ['dot', 'dot'],
    ]);
    expect(clicked).toEqual(['line', 'bar', 'dot']);
  },
);

test.each([false, true])(
  'inside both a box and a candlestick a line 3 px away answers in the tooltip, onHover and onClick (a bar elsewhere: %s)',
  withBar => {
    const onHover = vi.fn<(h: Hover | null) => void>();
    const onClick = vi.fn();
    const el = host();
    plot(el, {
      ...frame,
      width: 200,
      height: 200,
      // The box and the candle span 60 to 140 across and 60 to 140 down; the line runs at 110, the bar far left.
      marks: [
        ...(withBar ? [bar({ x1: [0], x2: [0.5], y1: [0], y2: [0.1], color: RED, label: 'bar' })] : []),
        line({ x: [0, 10], y: [0.45, 0.45], color: BLUE, label: 'line', hit: nearestOnLine }),
        box({
          x: [5],
          min: [0.1],
          q1: [0.3],
          median: [0.5],
          q3: [0.7],
          max: [0.9],
          width: 4,
          color: RED,
          label: 'box',
        }),
        candlestick({
          x: [5],
          open: [0.3],
          high: [0.9],
          low: [0.1],
          close: [0.7],
          width: 4,
          color: RED,
          label: 'candle',
        }),
      ],
      use: [tooltip({ mode: 'nearest', text: label => label }), onHoverOf(onHover), onClickOf(onClick)],
    });
    const tip = hover(el, 100, 113).innerText;
    expect(['line', 'box', 'candle'].filter(l => tip.includes(l))).toEqual(['line']);
    expect(onHover.mock.lastCall![0]?.hit?.mark.label).toBe('line');
    click(el, 100, 113);
    expect(onClick.mock.lastCall![0]?.mark.label).toBe('line');
    hover(el, 100, 135);
    expect(onHover.mock.lastCall![0]?.hit?.mark.label).toBe('candle');
  },
);

test.each([
  [40, 10],
  [10, 40],
])(
  'onHover at a reach of %s and onClick at %s on one chart each pick at their own, and the cursor follows the click',
  (hoverReach, clickReach) => {
    const onHover = vi.fn<(h: Hover | null) => void>();
    const onClick = vi.fn();
    const { el } = internalsOf({
      marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'dot' })],
      use: [onHoverOf(onHover, { reach: hoverReach }), onClickOf(onClick, { reach: clickReach })],
    });
    // The dot is at (100, 100), the pointer 30 px under it.
    const root = hover(el, 100, 130);
    expect(onHover.mock.lastCall![0]?.hit?.mark.label).toBe(hoverReach > 30 ? 'dot' : undefined);
    expect(root.style.cursor).toBe(clickReach > 30 ? 'pointer' : '');
    click(el, 100, 130);
    expect(onClick.mock.lastCall![0]?.mark.label).toBe(clickReach > 30 ? 'dot' : undefined);
  },
);

test('onHover and onClick at one reach pick once per move', () => {
  const { el, chart } = internalsOf({
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'dot' })],
    use: [onHoverOf(() => {}), onClickOf(() => {}, { reach: 20 })],
  });
  const alone = internalsOf({
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'dot' })],
    use: [onHoverOf(() => {})],
  });
  const calls = [chart, alone.chart].map((c, i) => {
    const hit = vi.spyOn(c, 'hit');
    hover([el, alone.el][i]!, 100, 130);
    return hit.mock.calls.length;
  });
  expect(calls[0]).toBe(calls[1]);
});

test('reach: 0 answers a dot, bar or tick the pointer is on and nothing 1 px off, in the tooltip, onHover and onClick', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const onClick = vi.fn();
  const { el } = internalsOf({
    marks: [
      dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'dot' }),
      bar({ x1: [7], x2: [8], y1: [0], y2: [0.5], color: RED, label: 'bar' }),
      ticks({ x: [3], y: [0.5], size: 3, width: 3, color: RED, label: 'tick' }),
    ],
    use: [
      tooltip({ mode: 'nearest', text: label => label, reach: 0 }),
      onHoverOf(onHover, { reach: 0 }),
      onClickOf(onClick, { reach: 0 }),
    ],
  });
  const shown = tipOf(el);
  // The dot is at (100, 100) with a radius of 3; the bar spans 140 to 160 across and 100 to 200 down, its far edges
  // outside it as task 2's edge tests pin; the tick's stroke spans 58.5 to 61.5 across and 97 to 103 down.
  const points = [
    [60, 100],
    [61.5, 103],
    [62, 100],
    [100, 102],
    [100, 104],
    [150, 150],
    [140, 150],
    [160, 150],
    [161, 150],
    [150, 99],
  ] as const;
  const seen = points.map(([px, py]) => {
    hover(el, px, py);
    return [shown() ? tipLines(el).join() : null, onHover.mock.lastCall![0]?.hit?.mark.label];
  });
  expect(seen).toEqual([
    ['tick', 'tick'],
    ['tick', 'tick'],
    [null, undefined],
    ['dot', 'dot'],
    [null, undefined],
    ['bar', 'bar'],
    ['bar', 'bar'],
    [null, undefined],
    [null, undefined],
    [null, undefined],
  ]);
  const clicked = points.map(([px, py]) => (click(el, px, py), onClick.mock.lastCall![0]?.mark.label));
  expect(clicked).toEqual([
    'tick',
    'tick',
    undefined,
    'dot',
    undefined,
    'bar',
    'bar',
    undefined,
    undefined,
    undefined,
  ]);
});

test('reach: Infinity answers anywhere in the plot and nothing outside it, where a finite reach goes 20 px', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const onClick = vi.fn();
  const made = (reach: number) =>
    internalsOf({
      margin: { top: 20, right: 20, bottom: 20, left: 20 },
      marks: [dots({ x: [0.5], y: [0.95], r: [3], color: RED, label: 'dot' })],
      use: [
        tooltip({ mode: 'nearest', text: label => label, reach }),
        hoverFocus({ mode: 'nearest', reach }),
        onHoverOf(onHover, { reach }),
        onClickOf(onClick, { reach }),
      ],
    });
  const { el, chart } = made(Infinity);
  const lit = vi.spyOn(chart, 'focus');
  const shown = tipOf(el);
  // The dot is at (28, 28), near the plot's top left corner; the plot runs from 20 to 180 both ways.
  const tipAt = (px: number, py: number) => (hover(el, px, py), shown());
  expect([
    tipAt(180, 180),
    tipAt(100, 179),
    tipAt(20, 28),
    tipAt(19, 28),
    tipAt(10, 28),
    tipAt(190, 190),
  ]).toEqual([true, true, true, false, false, false]);
  expect([onHover.mock.lastCall![0], lit.mock.lastCall![0]]).toEqual([null, null]);
  const finite = made(40);
  const near = tipOf(finite.el);
  hover(finite.el, 10, 28);
  expect(near()).toBe(true);
  hover(finite.el, 5, 28);
  expect(near()).toBe(false);
  hover(el, 180, 180);
  expect(onHover.mock.lastCall![0]?.hit?.mark.label).toBe('dot');
  click(el, 180, 180);
  expect(onClick.mock.lastCall![0]?.mark.label).toBe('dot');
  const clicks = onClick.mock.calls.length;
  click(el, 10, 28);
  expect(onClick.mock.calls.length).toBe(clicks);
});

test.each([40, 41, 42, 50, Infinity])(
  'the tooltip and onClick pick the same point at a reach of %s',
  reach => {
    const onClick = vi.fn();
    const { el } = internalsOf({
      marks: [
        dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'near' }),
        dots({ x: [6], y: [0.5], r: [3], color: BLUE, label: 'far' }),
      ],
      use: [tooltip({ mode: 'nearest', text: label => label, reach }), onClickOf(onClick, { reach })],
    });
    // The dots are at (100, 100) and (120, 100): 40.8 and 41.8 px from the pointer.
    const tip = tipOf(el);
    hover(el, 108, 140);
    const shown = tip() ? tipLines(el).join() : undefined;
    click(el, 108, 140);
    expect(shown).toBe(reach > 40.8 ? 'near' : undefined);
    expect(onClick.mock.lastCall![0]?.mark.label).toBe(shown);
  },
);

test("in mode 'x' a tooltip given reach shows nothing where the row it snaps to is farther, and reads at any distance without one", () => {
  const xs = [0, 1, 2, 8, 9, 10];
  const snap = (x: number) => xs.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  const shown = (reach?: number, focus?: boolean) => {
    const t = {
      mode: 'x',
      title: (x: number) => `x ${x}`,
      value: (y: number) => `${y}`,
      snap,
      reach,
    } as const;
    const { el, chart } = internalsOf({
      marks: [line({ x: xs, y: xs.map(() => 0.5), color: RED, label: 'a' })],
      use: [tooltip(t), ...(focus ? [hoverFocus(t)] : [])],
    });
    const lit = vi.spyOn(chart, 'focus');
    const tip = tipOf(el);
    // 20 px a unit: at 100 the nearest row, 2, is 60 px away; at 50 it is 10 px away.
    return [100, 50].map(px => {
      hover(el, px, 100);
      return [tip(), ...(focus ? [lit.mock.lastCall?.[0] ?? null] : [])];
    });
  };
  expect(shown()).toEqual([[true], [true]]);
  expect(shown(20)).toEqual([[false], [true]]);
  expect(shown(60)).toEqual([[true], [true]]);
  expect(shown(0)).toEqual([[false], [false]]);
  expect(shown(20, true)).toEqual([
    [false, null],
    [true, 'a'],
  ]);
});

test("hoverFocus's line pick in mode 'x' keeps 30 px up and down, and follows a given reach", () => {
  const picked = (reach?: number) => {
    const { el, chart } = internalsOf({
      marks: [
        line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'a', group: 'a' }),
        line({ x: [0, 10], y: [0.1, 0.1], color: BLUE, label: 'b', group: 'b' }),
      ],
      use: [hoverFocus({ reach })],
    });
    const lit = vi.spyOn(chart, 'focus');
    // Line a runs at 100 down, b at 180.
    hover(el, 100, 125);
    return lit.mock.lastCall?.[0];
  };
  expect([picked(), picked(26), picked(20), picked(Infinity)]).toEqual(['a', 'a', null, 'a']);
});

test("hoverFocus in mode 'x' at reach 0 lights a line the pointer is on and nothing 1 px off it", () => {
  const lit = (py: number) => {
    const { el, chart } = internalsOf({
      marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'a', group: 'a' })],
      use: [hoverFocus({ mode: 'x', reach: 0 })],
    });
    const focus = vi.spyOn(chart, 'focus');
    hover(el, 100, py);
    return focus.mock.lastCall?.[0];
  };
  expect([lit(100), lit(101), lit(99)]).toEqual(['a', null, null]);
});

test("in mode 'x' at reach 0 an unsnapped reader shows where xPx(xValue(px)) misses px by an ulp, and a snap that moves x hides", () => {
  const seen = (px: number, snap?: (x: number) => number) => {
    const t = {
      mode: 'x',
      title: (x: number) => `x ${x}`,
      value: (y: number) => `${y}`,
      snap,
      reach: 0,
    } as const;
    const { el, chart } = internalsOf({
      width: 70,
      marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'a', group: 'a' })],
      use: [tooltip(t), hoverFocus(t)],
    });
    const lit = vi.spyOn(chart, 'focus');
    const tip = tipOf(el);
    hover(el, px, 100);
    return [tip(), lit.mock.lastCall?.[0] ?? null];
  };
  // 7 px a unit: 29 / 7 * 7 is 29.000000000000004.
  expect((29 / 7) * 7).not.toBe(29);
  for (const px of [0, 29, 29.3, 70]) {
    expect(seen(px)).toEqual([true, 'a']);
    expect(seen(px, x => x)).toEqual([true, 'a']);
  }
  expect(seen(29, Math.round)).toEqual([false, null]);
  expect(seen(28, Math.round)).toEqual([true, 'a']);
});

test('at reach 0 a tick answers the pointer on its stroke, while chart.hit at 0 and hoverFocus under it keep the bar beneath, as on 0.14', () => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const tick = ticks({ x: [5], y: [0.5], size: 3, width: 3, color: BLUE, label: 'tick', group: 'tick' });
  const box = bar({
    x1: [4],
    x2: [6],
    y1: [0],
    y2: [0.8],
    color: RED,
    hoverColor: GREEN,
    label: 'bar',
    group: 'bar',
  });
  const { el, chart } = internalsOf({
    marks: [box, tick],
    use: [hoverFocus(), onHoverOf(onHover, { reach: 0 })],
  });
  const lit = vi.spyOn(chart, 'focus');
  // The tick's stroke spans 98.5 to 101.5 across and 97 to 103 down, inside the bar.
  hover(el, 100, 100);
  expect(onHover.mock.lastCall![0]?.hit?.mark.label).toBe('tick');
  expect(chart.hit(100, 100, 0)?.mark.label).toBe('bar');
  expect(lit.mock.lastCall).toEqual(['bar', { mark: box, row: 0 }]);
});

test("hoverFocus in mode 'nearest' lights what its reach finds", () => {
  const lit = (reach?: number) => {
    const { el, chart } = internalsOf({
      marks: [dots({ x: [5, 9], y: [0.5, 0.1], r: [3, 3], color: RED, label: 'a', group: 'a' })],
      use: [hoverFocus({ mode: 'nearest', reach })],
    });
    const focus = vi.spyOn(chart, 'focus');
    hover(el, 100, 130);
    return focus.mock.lastCall?.[1]?.row ?? null;
  };
  expect([lit(), lit(40), lit(Infinity)]).toEqual([null, 0, 0]);
});

test('a reach below 0, NaN or not a number throws from tooltip(), hoverFocus(), onHover() and onClick(); 0, Infinity and null are taken', () => {
  const makers: Record<string, (reach: unknown) => Feature> = {
    tooltip: reach => tooltip({ mode: 'nearest', text: label => label, reach } as TooltipOptions),
    hoverFocus: reach => hoverFocus({ reach } as { reach: number }),
    onHover: reach => onHoverOf(() => {}, { reach } as { reach: number }),
    onClick: reach => onClickOf(() => {}, { reach } as { reach: number }),
  };
  for (const [name, make] of Object.entries(makers)) {
    for (const bad of [-1, -Infinity, Number.NaN, '5', true, {}])
      expect(() => make(bad), `${name} ${JSON.stringify(bad)}`).toThrow(`${name}: reach takes 0 or more`);
    for (const good of [0, 0.5, Infinity, null, undefined]) expect(() => make(good)).not.toThrow();
  }
  expect(() => hoverOf({ mode: 'nearest', text: label => label, reach: -1 })).toThrow(
    'reach takes 0 or more',
  );
});

test('error bars answer within 4 px of a stem or cap and not at 6, at a reach of 0 only on the stroke, upright and level', () => {
  const { chart } = internalsOf({
    marks: [
      errorBars({ x: [5, 7], y1: [0.25, 0.25], y2: [0.75, NaN], color: RED }),
      errorBars({ y: [0.1], x1: [2.5], x2: [7.5], color: RED, point: [4], hitColor: BLUE }),
    ],
  });
  const at = (px: number, py: number, max = 20) => {
    const h = chart.hit(px, py, max);
    return h && { x: h.x, y: h.y, row: h.row, distance: h.distance, color: h.color };
  };
  const upright = { x: 5, y: 0.5, row: 0, color: undefined };
  expect(at(100, 100)).toEqual({ ...upright, distance: 0 });
  expect(at(104, 100)).toEqual({ ...upright, distance: 3.5 });
  expect(at(106, 100)).toBeNull();
  expect(at(103, 153)).toEqual({ ...upright, distance: 2.5 });
  expect(at(103, 156)).toBeNull();
  expect(at(100.4, 100, 0)).toEqual({ ...upright, distance: 0 });
  expect(at(101, 100, 0)).toBeNull();
  expect(at(140, 100)).toBeNull();
  const level = { x: 4, y: 0.1, row: 0, color: BLUE };
  expect(at(100, 184)).toEqual({ ...level, distance: 3.5 });
  expect(at(100, 186)).toBeNull();
  expect(at(153, 183)).toEqual({ ...level, distance: 2.5 });
  expect(at(156, 180)).toBeNull();
  expect(chart.hit(100, 100, 20)).not.toHaveProperty('value');
});

test('error bars answer where their strokes show inside the plot, though their centre is outside, on both renderers', () => {
  for (const column of [(...v: number[]) => v, padded]) {
    const { chart } = internalsOf({
      width: 220,
      height: 220,
      margin: { top: 20, right: 0, bottom: 0, left: 20 },
      marks: [
        errorBars({ x: column(-0.1), y1: column(0.25), y2: column(0.75), color: RED }),
        errorBars({ x: column(5), y1: column(1.02), y2: column(1.04), color: RED }),
        errorBars({ y: column(1.01), x1: column(4), x2: column(6), color: RED }),
      ],
    });
    const row = (px: number, py: number) => chart.hit(px, py, 20)?.row ?? null;
    const at = (px: number, py: number) => chart.hit(px, py, 20)?.x ?? null;
    expect([at(21, 70), at(21, 170), at(21, 120)]).toEqual([-0.1, -0.1, null]);
    expect(row(120, 20.5)).toBeNull();
    expect([at(100, 21), at(140, 21), at(120, 21)]).toEqual([5, 5, null]);
  }
});

test('an error bar given only bounds reports their middle, and its point where given, per row in hitColor', () => {
  const { chart } = internalsOf({
    y: { domain: [0, 10], label: '' },
    marks: [
      errorBars({ x: [0, 5], y1: [5, 2], y2: [8, 6], point: [NaN, 3], hitColor: [RED, BLUE], color: GREEN }),
    ],
  });
  expect(chart.hit(1, 70, 20)).toMatchObject({ x: 0, y: 6.5, row: 0, color: RED });
  expect(chart.hit(100, 140, 20)).toMatchObject({ x: 5, y: 3, row: 1, color: BLUE });
  expect(chart.row(lastMark(chart), 0)).toBeNull();
});

test('an error bar given only bounds near the largest double reports their middle, not Infinity', () => {
  const { chart } = internalsOf({
    y: { domain: [1e308, 1.7e308], label: '' },
    marks: [errorBars({ x: [0], y1: [1e308], y2: [1.6e308], color: GREEN })],
  });
  expect(chart.hit(1, 100, 20)).toMatchObject({ x: 0, y: 1.3e308, row: 0 });
});

test('error bars answer from one geometry on the canvas and on WebGL, beside the bar they stand on', () => {
  for (const column of [(...v: number[]) => v, padded]) {
    const { el, chart } = internalsOf({
      marks: [
        bar({ x1: column(4), x2: column(6), y: column(0.5), color: BLUE }),
        errorBars({ x: column(5), y1: column(0.3), y2: column(0.7), color: RED, width: 2 }),
      ],
    });
    const type = (px: number, py: number) => chart.hit(px, py, 20)?.mark.type;
    expect([type(106, 130), type(100, 130), type(103, 61), type(100, 20)]).toEqual([
      'bar',
      'errorBars',
      'errorBars',
      undefined,
    ]);
    expect(chart.hit(100, 130, 20)).toMatchObject({ x: 5, y: 0.5, row: 0, distance: 0 });
    if (column === padded) expect(pixel(el, 100, 70, 1)).toEqual(RED_PIXEL);
  }
});

test('a cap over a bar leaves the bar focused by an x-mode tooltip', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.2,
    marks: [
      bar({ x1: [1], x2: [3], y: [0.8], color: BLUE, label: 'b', group: 'b' }),
      line({ x: [0, 10], y: [0.05, 0.05], color: RED, width: 4, label: 'l', group: 'l' }),
      errorBars({ x: [2], y1: [0.5], y2: [0.7], color: GREEN, group: 'e' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: () => 'at', value: String })],
  });
  hover(el, 20, 30);
  expect(pixel(el, 15, 50)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 80, 95)[3]).toBeLessThan(100);
});

test('a11y() makes the plot a focusable group labelled by the description, with key help, a polite live region and the canvas hidden', () => {
  const el = host();
  const chart = plot(el, { ...frame, description: 'Orders fell', marks: twoLines(), use: [a11y(xText)] });
  const group = groupOf(el);
  expect(group.tabIndex).toBe(0);
  expect(group.getAttribute('aria-roledescription')).toBe('chart');
  expect(group.getAttribute('aria-label')).toBe('Orders fell');
  const help = document.getElementById(group.getAttribute('aria-describedby')!)!;
  expect(help.textContent).toContain('arrows step along x');
  expect(group.querySelector('[aria-live]')!.getAttribute('aria-live')).toBe('polite');
  expect(el.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
  chart.update({ description: 'Orders rose' });
  expect(group.getAttribute('aria-label')).toBe('Orders rose');
  const other = host();
  plot(other, { ...frame, marks: twoLines(), use: [a11y(xText)] });
  expect(groupOf(other).getAttribute('aria-label')).toBe('aa, bb');
  expect(groupOf(other).getAttribute('aria-describedby')).not.toBe(help.id);
});

test('without a11y() the plot has no group, no live region and a canvas that is not hidden', () => {
  const el = host();
  plot(el, { ...frame, marks: twoLines(), use: [tooltip(xText)] });
  expect(el.querySelector('[role=group], [aria-live], [tabindex]')).toBeNull();
  expect(el.querySelector('canvas')!.hasAttribute('aria-hidden')).toBe(false);
});

test('a11y() keys step along x, page, go to the ends, change series and drop the point, only while the plot has focus', async () => {
  const el = host();
  const a = line({
    x: Array.from({ length: 21 }, (_, i) => i / 2),
    y: Array.from({ length: 21 }, (_, i) => i * 0.04),
    color: RED,
    label: 'a',
  });
  const b = line({ x: [1, 3, 5, 7, 9], y: [0.9, 0.8, 0.7, 0.6, 0.5], color: RED, label: 'b' });
  plot(el, { ...frame, marks: [a, b], use: [a11y(xText)] });
  groupOf(el).focus();
  expect(await keys('{ArrowRight}')).toBe(true);
  expect(said(el)).toEqual(['x=0', 'a: 0.00', 'b: –']);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=0.5', 'a: 0.04', 'b: –']);
  await keys('{ArrowRight}', '{ArrowLeft}');
  expect(said(el)).toEqual(['x=0.5', 'a: 0.04', 'b: –']);
  await keys('{Shift>}{ArrowRight}{/Shift}');
  expect(said(el)).toEqual(['x=1', 'a: 0.08', 'b: 0.90']);
  await keys('{End}');
  expect(said(el)).toEqual(['x=10', 'a: 0.80', 'b: –']);
  await keys('{Home}');
  expect(said(el)).toEqual(['x=0', 'a: 0.00', 'b: –']);
  await keys('{PageUp}');
  expect(said(el)).toEqual(['x=1', 'a: 0.08', 'b: 0.90', 'a, passed over: 0.04 to 0.04']);
  await keys('{PageUp}', '{PageDown}');
  expect(said(el)).toEqual(['x=1', 'a: 0.08', 'b: 0.90', 'a, passed over: 0.12 to 0.12']);
  await keys('{ArrowDown}');
  expect(said(el)).toEqual(['b', 'x=1', 'a: 0.08', 'b: 0.90']);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=3', 'a: 0.24', 'b: 0.80']);
  await keys('{ArrowUp}', '{ArrowRight}');
  expect(said(el)).toEqual(['x=3.5', 'a: 0.28', 'b: 0.78']);
  expect(await keys('{Escape}')).toBe(true);
  expect(said(el)).toEqual([]);
  expect(await keys('{Escape}')).toBe(false);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=0', 'a: 0.00', 'b: –']);
  groupOf(el).blur();
  for (const k of ['{ArrowRight}', '{PageDown}', '{End}', '{ArrowDown}', '{Escape}'])
    expect(await keys(k)).toBe(false);
  expect(said(el)).toEqual(['x=0', 'a: 0.00', 'b: –']);
});

test('with 100,000 rows in 400 px a Right press moves a pixel and names the least and greatest value passed over', async () => {
  const el = host();
  const n = 100_000;
  const y = new Float64Array(n).fill(0.5);
  y[100] = 0.95;
  y[150] = 0.05;
  const x = Float64Array.from({ length: n }, (_, i) => i);
  plot(el, {
    ...frame,
    width: 400,
    x: { domain: [0, n - 1], label: '' },
    marks: [line({ x, y, color: RED, label: 'a' })],
    use: [a11y(xText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  expect(said(el)).toEqual(['x=250', 'a: 0.50', 'a, passed over: 0.05 to 0.95']);
  await keys('{Shift>}{ArrowRight}{/Shift}');
  expect(said(el)).toEqual(['x=251', 'a: 0.50']);
});

test('two rows at one x are two Shift steps, each read with its own value', async () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [line({ x: [0, 1, 1, 2], y: [0.1, 0.2, 0.6, 0.3], color: RED, label: 'a' })],
    use: [a11y(xText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{Shift>}{ArrowRight}{/Shift}');
  expect(said(el)).toEqual(['x=1', 'a: 0.20']);
  await keys('{Shift>}{ArrowRight}{/Shift}');
  expect(said(el)).toEqual(['x=1', 'a: 0.60']);
  await keys('{Shift>}{ArrowRight}{/Shift}');
  expect(said(el)).toEqual(['x=2', 'a: 0.30']);
});

test("a stacked area reads its band's thickness, and the extremes it passes over are of that thickness", async () => {
  const el = host();
  const n = 1000;
  const low = new Float64Array(n).fill(0.3);
  const high = new Float64Array(n).fill(0.1);
  high[5] = 0.4;
  const [under, over] = stack([low, high]);
  const x = Float64Array.from({ length: n }, (_, i) => i);
  plot(el, {
    ...frame,
    x: { domain: [0, n - 1], label: '' },
    marks: [
      area({ x, ...under!, color: RED, label: 'low' }),
      area({ x, ...over!, color: RED, label: 'high' }),
    ],
    use: [a11y(xText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowDown}');
  expect(said(el)).toEqual(['high', 'x=0', 'low: 0.30', 'high: 0.10']);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=10', 'low: 0.30', 'high: 0.10', 'high, passed over: 0.10 to 0.40']);
});

test('the point stays on its series when a series before it is hidden', async () => {
  const el = host();
  const of = (label: string, y: number) =>
    line({ x: [0, 1, 2], y: [y, y + 0.1, y + 0.2], color: RED, label });
  const c = line({ x: [0, 0.5, 1, 1.5, 2], y: [0.6, 0.65, 0.7, 0.75, 0.8], color: RED, label: 'c' });
  const chart = plot(el, { ...frame, marks: [of('a', 0.1), of('b', 0.4), c], use: [a11y(xText)] });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowDown}');
  expect(said(el)).toEqual(['b', 'x=0', 'a: 0.10', 'b: 0.40', 'c: 0.60']);
  chart.update({ hidden: ['a'] });
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=1', 'b: 0.50', 'c: 0.70']);
  await keys('{ArrowUp}');
  expect(said(el)).toEqual(['x=1', 'b: 0.50', 'c: 0.70']);
});

test('a one-row area on a log y reads its value from 0, as the tooltip does', async () => {
  const el = host();
  const y = log({ label: '', domain: [1, 1000] });
  plot(el, {
    ...frame,
    y,
    marks: [area({ x: [5], y: y.col([100]), color: RED, label: 'a' })],
    use: [a11y({ mode: 'x', title: (x: number) => `x=${x}`, value: (v: number) => v.toFixed(0) })],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=5', 'a: 100']);
});

test.each([false, true])('combo bars, stacked %s, read their own row and x', async stacked => {
  const el = host();
  const spec = comboChart.spec({
    data: { d: [0, 1, 2], a: [0.1, 0.2, 0.3], b: [0.4, 0.3, 0.2] },
    x: 'd',
    bars: ['a', 'b'],
    stack: stacked,
  });
  plot(el, { ...spec, ...frame, x: spec.x, y: spec.y, use: [a11y(xText)] });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=0', 'a: 0.10', 'b: 0.40']);
  await keys('{ArrowRight}', '{ArrowDown}', '{ArrowRight}');
  expect(said(el)).toEqual(['x=2', 'a: 0.30', 'b: 0.20']);
});

test('the point stays on a stacked series when one stacked under it is hidden', async () => {
  const el = host();
  const of = (label: string) =>
    area({ key: label, x: [0, 1, 2], y: [0.1, 0.2, 0.3], stack: 's', color: RED, label });
  const chart = plot(el, { ...frame, marks: [of('a'), of('b'), of('c')], use: [a11y(xText)] });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowDown}', '{ArrowDown}');
  expect(said(el)).toEqual(['c', 'x=0', 'a: 0.10', 'b: 0.10', 'c: 0.10']);
  chart.update({ hidden: ['a'] });
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=1', 'b: 0.20', 'c: 0.20']);
  await keys('{ArrowUp}');
  expect(said(el)).toEqual(['b', 'x=1', 'b: 0.20', 'c: 0.20']);
});

test('the keys start on the first series with a point in the x window, and up and down pass over series with none', async () => {
  const el = host();
  const of = (label: string, x: number[], y: number[]) => line({ x, y, color: RED, label });
  plot(el, {
    ...frame,
    x: { domain: [0, 10], label: '' },
    marks: [
      of('out', [20, 30], [0.1, 0.2]),
      of('a', [1, 2], [0.3, 0.4]),
      of('gaps', [1, 2], [NaN, NaN]),
      of('c', [1, 2], [0.5, 0.6]),
    ],
    use: [a11y(xText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['a', 'x=1', 'out: –', 'a: 0.30', 'gaps: –', 'c: 0.50']);
  await keys('{Home}');
  expect(said(el)).toEqual(['x=1', 'out: –', 'a: 0.30', 'gaps: –', 'c: 0.50']);
  await keys('{ArrowDown}');
  expect(said(el)).toEqual(['c', 'x=1', 'out: –', 'a: 0.30', 'gaps: –', 'c: 0.50']);
  await keys('{ArrowUp}');
  expect(said(el)).toEqual(['a', 'x=1', 'out: –', 'a: 0.30', 'gaps: –', 'c: 0.50']);
  await keys('{ArrowUp}');
  expect(said(el)).toEqual(['a', 'x=1', 'out: –', 'a: 0.30', 'gaps: –', 'c: 0.50']);
});

test('a mark that reads at x but gives no rows is not stepped, so the keys over it alone scroll the page', async () => {
  const el = host();
  const x = [1, 2];
  const y = [0.3, 0.4];
  const unrowed = { ...line({ x, y, color: RED, label: 'u' }), channels: { x: [x], y: [y, y] } };
  const chart = plot(el, { ...frame, marks: [unrowed], use: [a11y(xText)] });
  groupOf(el).focus();
  for (const k of ['{ArrowRight}', '{Home}', '{ArrowDown}']) expect(await keys(k)).toBe(false);
  expect(said(el)).toEqual([]);
  chart.update({ marks: [unrowed, line({ x, y: [0.5, 0.6], color: RED, label: 'a' })] });
  expect(await keys('{ArrowRight}')).toBe(true);
  expect(said(el)).toEqual(['x=1', 'u: 0.30', 'a: 0.50']);
  expect(await keys('{ArrowUp}')).toBe(true);
  expect(said(el)).toEqual(['x=1', 'u: 0.30', 'a: 0.50']);
});

test('series that share a label are named with their place among them as up and down move between them', async () => {
  const el = host();
  const of = (label: string, group: string, y: number) =>
    line({ x: [0, 1], y: [y, y], color: RED, label, group });
  const chart = plot(el, {
    ...frame,
    marks: [of('Total', 't1', 0.1), of('Total', 't2', 0.2), of('Total', 't3', 0.3), of('Other', 'o', 0.4)],
    use: [a11y(xText)],
  });
  const lines = ['x=0', 'Total: 0.10', 'Total: 0.20', 'Total: 0.30', 'Other: 0.40'];
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowDown}');
  expect(said(el)).toEqual(['Total, 2 of 3', ...lines]);
  await keys('{ArrowDown}');
  expect(said(el)).toEqual(['Total, 3 of 3', ...lines]);
  await keys('{ArrowDown}');
  expect(said(el)).toEqual(['Other', ...lines]);
  chart.update({ hidden: ['t1'] });
  await keys('{ArrowUp}');
  expect(said(el)).toEqual(['Total, 2 of 2', 'x=0', 'Total: 0.20', 'Total: 0.30', 'Other: 0.40']);

  const blank = host();
  plot(blank, { ...frame, marks: [of('', 'b1', 0.1), of('', 'b2', 0.2)], use: [a11y(xText)] });
  groupOf(blank).focus();
  await keys('{ArrowRight}', '{ArrowDown}');
  expect(said(blank)).toEqual(['', 'x=0', ': 0.10', ': 0.20']);
});

test('a band row with one edge missing is a gap the keys step over', async () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [area({ x: [0, 1, 2], y1: [0.1, NaN, 0.2], y2: [0.3, 0.6, 0.5], color: RED, label: 'a' })],
    use: [a11y(xText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{Shift>}{ArrowRight}{/Shift}');
  expect(said(el)).toEqual(['x=2', 'a: 0.30']);
});
const keyedLines = () => [
  line({
    key: 'a',
    x: [2, 4, 6, 8],
    y: [0.25, 0.25, 0.25, 0.25],
    color: RED,
    width: 4,
    label: 'aa',
    group: 'aa',
  }),
  line({
    key: 'b',
    x: [2, 4, 6, 8],
    y: [0.75, 0.75, 0.75, 0.75],
    color: RED,
    width: 4,
    label: 'bb',
    group: 'bb',
  }),
];
const keyedChart = (options: Partial<Options> = {}) => {
  const el = host();
  let internals!: Internals;
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: keyedLines(),
    use: [onHoverOf(onHover), hoverOf(xText), a11y(xText), grab(c => (internals = c))],
    ...options,
  });
  const strength = () => [pixel(el, 50, internals.yPx(0.25))[3], pixel(el, 50, internals.yPx(0.75))[3]];
  const last = () => onHover.mock.lastCall![0];
  groupOf(el).focus();
  return { el, chart, onHover, last, strength };
};

test('a key press puts the ring, the tooltip, the crosshair and the dimming on its point, over a resting mouse', async () => {
  const { el, strength } = keyedChart();
  hover(el, 70, 50);
  expect(tipLines(el)[0]).toBe('x=7');
  expect(ringAt(el)).toBeNull();
  await keys('{ArrowRight}');
  expect(ringAt(el)).toEqual([20, 75]);
  expect(tipLines(el)).toEqual(['x=2', 'aa: 0.25', 'bb: 0.75']);
  expect(tipLines(el)).toEqual(said(el));
  expect(crossOf(el).style.left).toBe('20px');
  expect(strength()[0]).toBe(255);
  expect(strength()[1]).toBeLessThan(100);
  await keys('{ArrowDown}');
  expect(ringAt(el)).toEqual([20, 25]);
  expect(strength()[0]).toBeLessThan(100);
  expect(strength()[1]).toBe(255);
});

test("the keyboard point wins over the app's pointer, which shows again after Escape", async () => {
  const { el, chart } = keyedChart();
  chart.update({ pointer: { x: 9 } });
  expect(tipLines(el)[0]).toBe('x=9');
  await keys('{ArrowRight}', '{ArrowRight}');
  expect(tipLines(el)).toEqual(['x=4', 'aa: 0.25', 'bb: 0.75']);
  chart.update({ pointer: { x: 8 } });
  expect(tipLines(el)[0]).toBe('x=4');
  expect(crossOf(el).style.left).toBe('40px');
  await keys('{Escape}');
  expect(tipLines(el)[0]).toBe('x=8');
  expect(ringAt(el)).toBeNull();
});

test('a pointer that moves takes the point over, one at rest does not, and a later key press takes it back from where it was', async () => {
  const { el, last } = keyedChart();
  hover(el, 70, 50);
  await keys('{ArrowRight}');
  expect(last()).toEqual({ px: 20, py: 75, hit: null });
  hover(el, 70, 50);
  expect(tipLines(el)[0]).toBe('x=2');
  expect(ringAt(el)).toEqual([20, 75]);
  hover(el, 71, 50);
  expect(tipLines(el)[0]).toBe('x=7.1');
  expect(ringAt(el)).toBeNull();
  expect(last()).toEqual({ px: 71, py: 50, hit: null });
  await keys('{ArrowRight}');
  expect(tipLines(el)[0]).toBe('x=4');
  expect(ringAt(el)).toEqual([40, 75]);
  expect(last()).toEqual({ px: 40, py: 75, hit: null });
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerdown', at(el, 71, 50)));
  expect(tipLines(el)[0]).toBe('x=7.1');
  expect(ringAt(el)).toBeNull();
});

test("onHover gets the keyed row's hit where its mark answers the row lookup", async () => {
  const el = host();
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const spec = comboChart.spec({ data: { d: [0, 1, 2], a: [0.1, 0.2, 0.3] }, x: 'd', bars: ['a'] });
  let internals!: Internals;
  plot(el, {
    ...spec,
    ...frame,
    x: spec.x,
    y: spec.y,
    use: [onHoverOf(onHover), a11y(xText), grab(c => (internals = c))],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  const hover = onHover.mock.lastCall![0]!;
  expect(hover.hit).toMatchObject({ row: 1, x: about(1), y: about(0.2) });
  const placed = internals.row(
    internals.marks().find(k => k.type === 'bar')!,
    1,
  )!;
  expect([hover.px, hover.py]).toEqual([placed.px, placed.py]);
  expect(ringAt(el)).toEqual([expect.closeTo(hover.px, 1), expect.closeTo(hover.py, 1)]);
});

test("a dodged bar's ring and onHover stand on that bar, not on its category's middle", async () => {
  const el = host();
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const spec = comboChart.spec({
    data: { d: [0, 1, 2], a: [0.1, 0.2, 0.3], b: [0.4, 0.5, 0.6] },
    x: 'd',
    bars: ['a', 'b'],
  });
  plot(el, { ...spec, ...frame, x: spec.x, y: spec.y, use: [onHoverOf(onHover), a11y(xText)] });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  const a = onHover.mock.lastCall![0]!;
  await keys('{ArrowDown}');
  const b = onHover.mock.lastCall![0]!;
  expect(a.hit).toMatchObject({ row: 1, y: about(0.2) });
  expect(b.hit).toMatchObject({ row: 1, y: about(0.5) });
  expect(a.px).toBeLessThan(50);
  expect(b.px).toBeGreaterThan(50);
  expect(ringAt(el)).toEqual([expect.closeTo(b.px, 1), expect.closeTo(b.py, 1)]);
});

test('with a fixed y domain the keys step over a point drawn above the plot', async () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [line({ x: [2, 4, 6], y: [0.25, 2, 0.25], color: RED, label: 'a' })],
    use: [a11y(xText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  expect(said(el)).toEqual(['x=6', 'a: 0.25']);
  await keys('{ArrowLeft}');
  expect(said(el)[0]).toBe('x=2');
});

test("new data at the keyboard point reads the row's new value in the live region, as in the tooltip", async () => {
  const { el, chart } = keyedChart();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=2', 'aa: 0.25', 'bb: 0.75']);
  const [, b] = keyedLines();
  chart.update({
    marks: [line({ key: 'a', x: [2, 4], y: [0.5, 0.5], color: RED, label: 'aa', group: 'aa' }), b!],
  });
  expect(said(el)).toEqual(['x=2', 'aa: 0.50', 'bb: 0.75']);
  expect(said(el)).toEqual(tipLines(el));
});

test('a zoom or new data keeps the keyboard point where its row is still drawn and drops it where not', async () => {
  const { el, chart, onHover, last } = keyedChart();
  await keys('{ArrowRight}');
  expect(last()).toEqual({ px: 20, py: 75, hit: null });
  chart.update({ view: { x: [0, 5] } });
  expect(last()).toEqual({ px: 40, py: 75, hit: null });
  expect(ringAt(el)).toEqual([40, 75]);
  expect(crossOf(el).style.left).toBe('40px');
  chart.update({ view: { x: [3, 10] } });
  expect(last()).toBeNull();
  expect(ringAt(el)).toBeNull();
  expect(tipOf(el)()).toBe(false);
  chart.update({ view: undefined });
  expect(last()).toEqual({ px: 20, py: 75, hit: null });
  onHover.mockClear();
  chart.update({ dim: 0.5 });
  expect(onHover).not.toHaveBeenCalled();
  const [, b] = keyedLines();
  chart.update({
    marks: [line({ key: 'a', x: [2, 4], y: [0.5, 0.5], color: RED, label: 'aa', group: 'aa' }), b!],
  });
  expect(last()).toEqual({ px: 20, py: 50, hit: null });
  expect(tipLines(el)).toEqual(['x=2', 'aa: 0.50', 'bb: 0.75']);
  chart.update({ marks: [line({ key: 'a', x: [2], y: [0.5], color: RED, label: 'aa' }), b!] });
  expect(last()).toEqual({ px: 20, py: 50, hit: null });
  chart.update({ marks: [line({ key: 'a', x: [5], y: [0.5], color: RED, label: 'aa' }), b!] });
  expect(last()).toEqual({ px: 50, py: 50, hit: null });
  chart.update({ marks: [b!] });
  expect(last()).toBeNull();
  expect(tipOf(el)()).toBe(false);
});

test('a key press lets a pinned tooltip go', async () => {
  const { el } = keyedChart();
  hover(el, 70, 50);
  el.firstElementChild!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  expect(tipLines(el)[0]).toBe('x=7');
  await keys('{ArrowRight}');
  expect(tipLines(el)[0]).toBe('x=2');
  await keys('{Escape}');
  expect(tipOf(el)()).toBe(false);
});

test.each<(typeof ROW_MARKS)[number]>([
  ...ROW_MARKS,
  [
    'tick scatter',
    { marks: [ticks({ x: [2, 5, 20, 8], y: [0.5, 0.25, 0.5, 0.75], size: 3, color: RED })] },
    [0, 1, 3],
    [2],
  ],
])(
  "a11y() steps the rows of %s in order, passing those not drawn, and reads the tooltip's text there",
  async (_, options, rows) => {
    const onHover = vi.fn<(hover: Hover | null) => void>();
    const { el, chart } = internalsOf({
      ...options,
      use: [onHoverOf(onHover), tooltip(nearText), a11y(nearText)],
    });
    const mark = chart.marks().find(k => chart.row(k, rows[0]!) !== null)!;
    groupOf(el).focus();
    const step = async (key: string, i: number) => {
      expect(await keys(key)).toBe(true);
      const placed = chart.row(mark, i)!;
      expect(said(el)).toEqual([nearest(chart, nearText, { ...placed, mark }).text]);
      expect(said(el)[0]).toMatch(new RegExp(` row ${i}$`));
      expect(tipLines(el)).toEqual(said(el));
      const hover = onHover.mock.lastCall![0]!;
      expect([hover.px, hover.py]).toEqual([placed.px, placed.py]);
      expect(hover.hit).toMatchObject({ row: i, x: placed.x, y: placed.y, mark: { color: mark.color } });
      expect(ringAt(el)).toEqual([expect.closeTo(placed.px, 1), expect.closeTo(placed.py, 1)]);
    };
    for (const i of rows) await step('{ArrowRight}', i);
    await step('{ArrowRight}', rows.at(-1)!);
    for (const i of rows.slice(0, -1).reverse()) await step('{ArrowLeft}', i);
    await step('{End}', rows.at(-1)!);
    await step('{Home}', rows[0]!);
  },
);

test.each([2, 20_000])(
  'two of %i dots on one pixel are two key steps, and onHover reports each row',
  async n => {
    const onHover = vi.fn<(hover: Hover | null) => void>();
    const { el } = internalsOf({ marks: [pile(n)], use: [onHoverOf(onHover), a11y(nearText)] });
    groupOf(el).focus();
    const row = () => onHover.mock.lastCall![0]!.hit;
    await keys('{ArrowRight}');
    expect(row()).toMatchObject({ row: 0, px: 100, py: 100 });
    await keys('{ArrowRight}');
    expect(row()).toMatchObject({ row: 1, px: 100, py: 100 });
    expect(said(el)).toEqual([' 5 0.5 row 1']);
    await keys('{ArrowLeft}');
    expect(row()).toMatchObject({ row: 0, px: 100, py: 100 });
  },
);

test('a11y() in mode nearest passes a row that is not drawn, pages a tenth of the rows and changes mark with up and down', async () => {
  const el = host();
  const x = Array.from({ length: 21 }, (_, i) => i / 2);
  plot(el, {
    ...frame,
    marks: [
      dots({ x, y: x.map((_, i) => (i === 3 ? NaN : 0.5)), r: x.map(() => 3), color: RED, label: 'p' }),
      dots({ x: [1, 2], y: [0.25, 0.25], r: [3, 3], color: BLUE, label: 'q' }),
    ],
    use: [a11y(nearText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}', '{ArrowRight}');
  expect(said(el)).toEqual(['p 1 0.5 row 2']);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['p 2 0.5 row 4']);
  await keys('{PageUp}');
  expect(said(el)).toEqual(['p 3.5 0.5 row 7']);
  await keys('{PageDown}');
  expect(said(el)).toEqual(['p 2 0.5 row 4']);
  await keys('{ArrowDown}');
  expect(said(el)).toEqual(['q', 'q 2 0.25 row 1']);
  expect(await keys('{ArrowDown}')).toBe(true);
  expect(said(el)).toEqual(['q', 'q 2 0.25 row 1']);
  await keys('{ArrowUp}');
  expect(said(el)).toEqual(['p', 'p 2 0.5 row 4']);
});

test('a11y() in mode nearest changes mark from where the keyed row was last drawn after an update stops drawing it', async () => {
  const el = host();
  const p = (y0: number) => dots({ key: 'p', x: [1, 2], y: [y0, 0.5], r: [3, 3], color: RED, label: 'p' });
  const q = dots({ x: [1, 2], y: [0.25, 0.25], r: [3, 3], color: BLUE, label: 'q' });
  const chart = plot(el, { ...frame, marks: [p(0.5), q], use: [a11y(nearText)] });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['p 1 0.5 row 0']);
  chart.update({ marks: [p(NaN), q] });
  expect(await keys('{ArrowDown}')).toBe(true);
  expect(said(el)).toEqual(['q', 'q 1 0.25 row 0']);
});

test('a11y() in mode nearest steps the new marks after the app updates the chart from onHover', async () => {
  const el = host();
  const p = (y: number) =>
    dots({ key: 'p', x: [1, 2, 3], y: [y, y, y], r: [3, 3, 3], color: RED, label: 'p' });
  let updated = false;
  const chart = plot(el, {
    ...frame,
    marks: [p(0.5)],
    use: [
      onHoverOf(() => {
        if (updated) return;
        updated = true;
        chart.update({ marks: [p(0.25)] });
      }),
      a11y(nearText),
    ],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(updated).toBe(true);
  expect(await keys('{ArrowRight}')).toBe(true);
  expect(said(el)).toEqual(['p 2 0.25 row 1']);
});

test('a11y() in mode nearest makes no row lookups for a key it does not step on, and scans a mark with no row drawn once per redraw', async () => {
  const { el, chart } = internalsOf({
    marks: [
      line({ x: [0, 5, 10], y: [0.2, 0.4, 0.6], color: BLUE, label: 'l' }),
      dots({ x: [2, 5], y: [0.5, 0.5], r: [3, 3], color: RED, label: 'p' }),
    ],
    use: [a11y(nearText)],
  });
  const [flatLine] = chart.marks();
  const row = vi.spyOn(chart, 'row');
  groupOf(el).focus();
  expect(await keys('a')).toBe(false);
  expect(row).not.toHaveBeenCalled();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['p 2 0.5 row 0']);
  row.mockClear();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['p 5 0.5 row 1']);
  expect(row.mock.calls.filter(([k]) => k === flatLine)).toEqual([]);
});

test('a11y() over a mark that answers neither lookup keeps the labelled group, with no stepping', async () => {
  const el = host();
  plot(el, { ...frame, description: 'Flat', marks: [flat(0.5)], use: [a11y(nearText)] });
  const group = groupOf(el);
  group.focus();
  expect(document.activeElement).toBe(group);
  expect(group.getAttribute('aria-label')).toBe('Flat');
  expect(await keys('{ArrowRight}')).toBe(false);
  expect(await keys('{End}')).toBe(false);
  expect(said(el)).toEqual([]);
  expect(ringAt(el)).toBeNull();
});

test('table() is a button in the tab order, hidden until focused, that shows the values by x and closes on a second press or Escape', async () => {
  const el = host();
  plot(el, { ...frame, description: 'Orders', marks: ab(), use: [table(xText)] });
  const button = viewData(el);
  expect(button.textContent).toBe('View data');
  expect(getComputedStyle(button).clipPath).toBe('inset(50%)');
  expect(dataOf(el)).toBeNull();
  const before = el.parentNode!.insertBefore(document.createElement('button'), el);
  before.focus();
  await userEvent.tab();
  expect(document.activeElement).toBe(button);
  expect(getComputedStyle(button).clipPath).toBe('none');
  await userEvent.keyboard('{Enter}');
  expect(dataOf(el)).toEqual({
    caption: 'Orders',
    head: ['', 'a', 'b'],
    body: [
      ['x=0', '0.25', '1.00'],
      ['x=5', '0.50', ''],
      ['x=10', '0.75', '0.00'],
    ],
  });
  expect(button.getAttribute('aria-expanded')).toBe('true');
  await userEvent.keyboard('{Enter}');
  expect(dataOf(el)).toBeNull();
  expect(document.activeElement).toBe(button);
  await userEvent.keyboard('{Enter}');
  expect(dataOf(el)).not.toBeNull();
  await userEvent.keyboard('{Escape}');
  expect(dataOf(el)).toBeNull();
  expect(document.activeElement).toBe(button);
  before.focus();
  expect(getComputedStyle(button).clipPath).toBe('inset(50%)');
});

test("table() heads x with its x option, such as the x axis's label", () => {
  const el = host();
  plot(el, { ...frame, x: { ...frame.x, label: 'Date' }, marks: ab(), use: [table(xText, { x: 'Date' })] });
  viewData(el).click();
  expect(dataOf(el)!.head).toEqual(['Date', 'a', 'b']);
});

test('table() takes its button text from label, and a formatter text goes whole into one cell', () => {
  const el = host();
  const odd = { mode: 'x', title: () => '1,5: ok', value: () => '1,5: ok' } as const;
  plot(el, { ...frame, marks: ab(), use: [table(odd, { label: 'Numbers' })] });
  expect(viewData(el).textContent).toBe('Numbers');
  viewData(el).click();
  expect(dataOf(el)!.body[0]).toEqual(['1,5: ok', '1,5: ok', '1,5: ok']);
});

test('table() shows 100 rows a page with previous and next, the window shown, no hidden series and no rows without data', () => {
  const el = host();
  let internals!: Internals;
  const n = 250;
  const long = line({
    x: Array.from({ length: n }, (_, i) => i),
    y: Array.from({ length: n }, () => 0.5),
    color: RED,
    label: 'a',
  });
  const chart = plot(el, {
    ...frame,
    x: { domain: [0, n - 1], label: '' },
    marks: [long, line({ x: [0, 1], y: [0, 0], color: RED, label: 'b', group: 'b' })],
    hidden: ['b'],
    use: [table(xText), grab(c => (internals = c))],
  });
  viewData(el).click();
  const nav = (name: string) => [...el.querySelectorAll('button')].find(b => b.textContent === name)!;
  const firsts = () => dataOf(el)!.body.map(r => r[0]);
  expect(dataOf(el)!.head).toEqual(['', 'a']);
  expect(dataOf(el)!.body).toHaveLength(100);
  expect(nav('Previous').disabled).toBe(true);
  expect(nav('Next').checkVisibility()).toBe(true);
  nav('Next').click();
  expect(firsts()[0]).toBe('x=100');
  nav('Next').click();
  expect(firsts()).toEqual(Array.from({ length: 50 }, (_, i) => `x=${200 + i}`));
  expect(nav('Next').disabled).toBe(true);
  nav('Previous').click();
  expect(firsts()[0]).toBe('x=100');
  internals.propose({ x: [2, 4] });
  expect(firsts()).toEqual(['x=2', 'x=3', 'x=4']);
  expect(nav('Next').closest('[hidden]')).not.toBeNull();
  expect(nav('Next').checkVisibility()).toBe(false);
  chart.update({ marks: [] });
  expect(dataOf(el)!.body).toEqual([]);
});

test("table() with an app's own text in mode nearest shows that text in one cell a row", () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [dots({ x: [2, 8], y: [0.5, 0.25], r: [3, 3], color: RED })],
    use: [table(nearText)],
  });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({ head: [''], body: [[' 2 0.5 row 0'], [' 8 0.25 row 1']] });
});

test('a nearest text may be a string or a title and rows: the box, the live region and the table read the same lines', async () => {
  const text = (label: string, x: number, y: number, row?: number) =>
    row === 0
      ? `<b>${label}</b> **${x}**`
      : {
          title: `<b>${label}</b>`,
          rows: [
            { label: '**y**', value: String(y) },
            { label: '', value: 'row 1' },
          ],
        };
  const lines = ['<b>A</b>', '**y**: 0.25', ': row 1'];
  const marks = [dots({ x: [2, 8], y: [0.5, 0.25], r: [3, 3], color: RED, label: 'A' })];
  const el = host();
  plot(el, {
    ...frame,
    marks,
    use: [
      hoverOf({ mode: 'nearest', text }),
      a11y({ mode: 'nearest', text }),
      table({ mode: 'nearest', text }),
    ],
  });
  hover(el, 20, 50);
  expect(tipLines(el)).toEqual(['<b>A</b> **2**']);
  hover(el, 80, 75);
  expect(tipLines(el)).toEqual(lines);
  const [title, first, second] = tipRowsOf(el);
  expect(getComputedStyle(title!).fontWeight).toBe('700');
  expect(swatchOf(title)!.style.backgroundColor).toBe('rgb(255, 0, 0)');
  expect([swatchOf(first), swatchOf(second)]).toEqual([undefined, undefined]);
  expect(first!.children[1]!.textContent).toBe('0.25');
  expect(tipBoxOf(el)!.querySelector('b')).toBeNull();
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['<b>A</b> **2**']);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(lines);
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({ head: [''], body: [['<b>A</b> **2**'], [lines.join('\n')]] });
  expect(getComputedStyle(el.querySelectorAll('tbody td')[1]!).whiteSpace).toBe('pre-line');

  const cells = (label: string, x: number) => [{ header: label, value: String(x) }];
  const own = host();
  plot(own, { ...frame, marks, use: [tabled({ mode: 'nearest', text, cells })] });
  viewData(own).click();
  expect(dataOf(own)).toMatchObject({ head: ['A'], body: [['2'], ['8']] });
});

test('a nearest text with no title puts the swatch on its first row, and odd parts are written as text', () => {
  const node = document.createElement('i');
  let said: unknown = {
    rows: [
      { label: 'a', value: '1' },
      { label: 'b', value: '2' },
    ],
  };
  const el = host();
  plot(el, {
    ...frame,
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [tooltip({ mode: 'nearest', text: () => said as string })],
  });
  hover(el, 50, 50);
  expect(tipLines(el)).toEqual(['a: 1', 'b: 2']);
  expect(swatchOf(tipRowsOf(el)[0])).toBeDefined();
  expect(swatchOf(tipRowsOf(el)[1])).toBeUndefined();
  // eslint-disable-next-line no-sparse-arrays
  said = { title: 7, rows: [null, { label: node, value: 5 }, , { label: 0 }] };
  hover(el, 52, 50);
  expect(tipLines(el)).toEqual([
    '7',
    'undefined: undefined',
    '[object HTMLElement]: 5',
    'undefined: undefined',
    '0: undefined',
  ]);
  expect(node.isConnected).toBe(false);
  for (const [given, shown] of [
    [{ title: '', rows: [] }, ['']],
    [{ rows: [] }, []],
    [{ rows: 'a' }, ['[object Object]']],
    [undefined, ['undefined']],
    [null, ['null']],
    [Symbol('x'), ['Symbol(x)']],
    [3, ['3']],
  ] as const) {
    said = given;
    hover(el, 50, 50);
    hover(el, 51, 50);
    expect(tipLines(el)).toEqual(shown);
  }
});

test('a nearest text that is neither a string nor a title and rows reaches the live region and the table as its String()', async () => {
  for (const [given, shown] of [
    [Symbol('x'), 'Symbol(x)'],
    [null, 'null'],
    [undefined, 'undefined'],
  ] as const) {
    const text = () => given as unknown as string;
    const el = host();
    plot(el, {
      ...frame,
      marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
      use: [a11y({ mode: 'nearest', text }), table({ mode: 'nearest', text })],
    });
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(said(el)).toEqual([shown]);
    viewData(el).click();
    expect(dataOf(el)).toMatchObject({ head: [''], body: [[shown]] });
  }
});

test('table() in mode nearest with no key gives an unlabelled and a blank-labelled series one blank column, and a key two', () => {
  const marks = () => [
    dots({ x: [2], y: [0.5], r: [3], color: RED }),
    dots({ x: [8], y: [0.25], r: [3], color: RED, label: '' }),
  ];
  const text = (label: string, x: number) => `${label}x=${x}`;
  const el = host();
  plot(el, { ...frame, marks: marks(), use: [table({ mode: 'nearest', text })] });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({ head: [''], body: [['x=2'], ['x=8']] });
  const keyed = host();
  plot(keyed, { ...frame, marks: marks(), use: [tabled({ mode: 'nearest', text, key: x => x })] });
  viewData(keyed).click();
  expect(dataOf(keyed)).toMatchObject({
    head: ['', ''],
    body: [
      ['x=2', ''],
      ['', 'x=8'],
    ],
  });
});

test('table() formats nothing while closed, a page of rows when opened and one more page for next', () => {
  const el = host();
  const n = 100_000;
  const value = vi.fn((y: number) => y.toFixed(2));
  const title = vi.fn((x: number) => `x=${x}`);
  const xs = Float64Array.from({ length: n }, (_, i) => i);
  const chart = plot(el, {
    ...frame,
    x: { domain: [0, n - 1], label: '' },
    marks: [line({ x: xs, y: new Float64Array(n).fill(0.5), color: RED, label: 'a' })],
    use: [table({ mode: 'x', title, value })],
  });
  chart.update({ y: { domain: [0, 2], label: '' } });
  expect(value.mock.calls.length + title.mock.calls.length).toBe(0);
  viewData(el).click();
  expect(value).toHaveBeenCalledTimes(100);
  expect(title).toHaveBeenCalledTimes(100);
  [...el.querySelectorAll('button')].find(b => b.textContent === 'Next')!.click();
  expect(value).toHaveBeenCalledTimes(200);
  expect(dataOf(el)!.body[0]).toEqual(['x=100', '0.50']);
});

test('table() in mode nearest over two marks formats a page of rows when opened, on update and for next', () => {
  const n = 10_000;
  const xs = Float64Array.from({ length: n }, (_, i) => (i * 10) / n);
  const two = (label: string) => [
    dots({ x: xs, y: new Float64Array(n).fill(0.5), r: new Float64Array(n).fill(1), color: RED, label: 'a' }),
    dots({ x: xs, y: new Float64Array(n).fill(0.25), r: new Float64Array(n).fill(1), color: RED, label }),
  ];
  const text = vi.fn((label: string, x: number, y: number) => `${label} ${x} ${y}`);
  const cells = vi.fn((label: string, x: number, y: number) => [
    { header: 'x', value: String(x) },
    { header: label, value: String(y) },
  ]);
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: two('b'),
    use: [tabled({ mode: 'nearest', text, cells, key: x => x })],
  });
  chart.update({ y: { domain: [0, 2], label: '' } });
  expect(text.mock.calls.length + cells.mock.calls.length).toBe(0);
  viewData(el).click();
  // A page of 100 lines, two rows each, and each mark's first row to set the columns.
  expect(cells).toHaveBeenCalledTimes(202);
  expect(dataOf(el)!.body[1]).toEqual(['0.001', '0.5', '0.25']);
  chart.update({ y: { domain: [0, 1], label: '' } });
  expect(cells).toHaveBeenCalledTimes(404);
  [...el.querySelectorAll('button')].find(b => b.textContent === 'Next')!.click();
  expect(cells).toHaveBeenCalledTimes(606);

  const own = host();
  const said = vi.fn((label: string, x: number) => `${label} ${x}`);
  plot(own, { ...frame, marks: two('a'), use: [table({ mode: 'nearest', text: said })] });
  viewData(own).click();
  expect(said).toHaveBeenCalledTimes(100 + 2);
});

test('table() gives an x a series reads twice two rows, each reading on its own row and none under another x', () => {
  const el = host();
  const a = line({ x: [1, 1, 3], y: [0.1, 0.2, 0.3], color: RED, label: 'A' });
  const b = line({ x: [2, 3], y: [0.5, 0.6], color: RED, label: 'B', group: 'B' });
  plot(el, { ...frame, marks: [a, b], use: [table(xText)] });
  viewData(el).click();
  expect(dataOf(el)!.body).toEqual([
    ['x=1', '0.10', ''],
    ['x=1', '0.20', ''],
    ['x=2', '', '0.50'],
    ['x=3', '0.30', '0.60'],
  ]);
});

test('table() in mode x gives a mark that reads at x but gives no rows no column', () => {
  const el = host();
  const x = [1, 2];
  const y = [0.3, 0.4];
  const unrowed = { ...line({ x, y, color: RED, label: 'u' }), channels: { x: [x], y: [y, y] } };
  plot(el, {
    ...frame,
    marks: [unrowed, line({ x, y: [0.5, 0.6], color: RED, label: 'a' })],
    use: [table(xText)],
  });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['', 'a'],
    body: [
      ['x=1', '0.50'],
      ['x=2', '0.60'],
    ],
  });
});

test('toBlob resolves a PNG of the chart at its CSS size times scale, the line in its colour, on the theme surface', async () => {
  const el = host();
  const chart = plot(el, { ...frame, grid: false, marks: [flat(0.5)] });
  const blob = await toBlob(chart, { scale: 2 });
  expect(blob.type).toBe('image/png');
  const png = await decode(blob);
  expect([png.width, png.height]).toEqual([200, 200]);
  expect(png.at(100, 100)).toEqual(RED_PIXEL);
  expect(png.at(100, 20)).toEqual(WHITE);
});

test('toBlob draws the y tick labels and the legend swatches', async () => {
  const el = host();
  const chart = plot(el, {
    width: 300,
    height: 200,
    marks: [line({ x: [0, 10], y: [0, 1], color: RED, width: 2, label: 'a' })],
    use: [legend()],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const root = el.firstElementChild!;
  const tick = [...root.querySelectorAll('div')].find(d => d.style.transform === 'translate(-100%, -50%)')!;
  expect(inBox(png, boxIn(el, tick)).some(inky)).toBe(true);
  const swatch = [...root.querySelectorAll('span')].find(s => s.style.backgroundColor)!;
  const r = boxIn(el, swatch);
  expect(png.at((r.left + r.right) / 2, (r.top + r.bottom) / 2)).toEqual(RED_PIXEL);
});

test('toBlob draws the outlines of slices and an outlined legend swatch', async () => {
  const el = host();
  let inside!: Internals;
  const chart = plot(el, {
    ...ringed,
    height: 130,
    marks: [
      arcs({ values: [1, 1], colors: ['none', BLUE], labels: ['a', 'b'], stroke: GREEN, strokeWidth: 2 }),
    ],
    use: [legend(), c => ((inside = c), { destroy() {} })],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const swatch = el.querySelector<HTMLElement>('span > span')!;
  const r = boxIn(el, swatch);
  const middle = (r.top + r.bottom) / 2;
  expect(inBox(png, r).some(([red, green, blue]) => green === 255 && red! < 100 && blue! < 100)).toBe(true);
  expect(png.at((r.left + r.right) / 2, middle)).toEqual(WHITE);
  const { top, bottom, right } = inside.margin();
  const [x, y] = [100 - right - 1, (top + 130 - bottom) / 2];
  expect([png.at(x, y), png.at(x - 20, y)]).toEqual([GREEN_PIXEL, WHITE]);
});

test('toBlob draws the dashed swatch of a dashed line', async () => {
  const el = host();
  const chart = plot(el, {
    width: 300,
    height: 200,
    marks: [line({ x: [0, 10], y: [0, 1], color: RED, width: 2, dash: dashed([4, 4]), label: 'a' })],
    use: [legend()],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const r = boxIn(el, el.querySelector<HTMLElement>('span > span')!);
  const row = Math.floor(r.bottom - 1);
  const red = inBox(png, { ...r, top: row, bottom: row + 1 }).map(
    ([red, green, blue]) => red! > 200 && green! < 100 && blue! < 100,
  );
  expect([red.some(Boolean), red.some(on => !on)]).toEqual([true, true]);
  expect(png.at((r.left + r.right) / 2, r.top + 1)).toEqual(WHITE);
});

/** Offsets from the middle of a dot of radius 20 inside its glyph, and inside the circle but outside the glyph. */
const GLYPH_SAMPLES = {
  square: {
    inside: [
      [0, 0],
      [12, 12],
      [-12, -12],
      [0, -12],
    ],
    outside: [
      [0, -17],
      [17, 3],
      [-17, -3],
    ],
  },
  triangle: {
    inside: [
      [0, 0],
      [0, -16],
      [0, 7],
    ],
    outside: [
      [0, 16],
      [0, 13],
      [-12, -8],
      [12, -8],
    ],
  },
  star: {
    inside: [
      [0, 0],
      [0, -14],
      [0, 7],
    ],
    outside: [
      [0, 14],
      [8.82, -12.14],
      [-8.82, -12.14],
    ],
  },
  star4: {
    inside: [
      [0, 0],
      [0, -14],
      [14, 0],
      [0, 14],
      [-14, 0],
    ],
    outside: [
      [8, -8],
      [8, 8],
      [-8, 8],
      [-8, -8],
    ],
  },
} as const;

/** A dot of radius r at the middle of the frame, n times over, so 20,000 and more draw on WebGL. */
const glyphs = (n: number, o: Partial<Parameters<typeof dots>[0]> = {}, r = 20) =>
  dots({
    x: new Float64Array(n).fill(5),
    y: new Float64Array(n).fill(0.5),
    r: new Float64Array(n).fill(r),
    color: RED,
    ...o,
  });

test.each(Object.entries(GLYPH_SAMPLES))(
  'a %s dot fills its glyph and leaves the rest of its circle empty, on the canvas and on WebGL alike',
  (shape, { inside, outside }) => {
    for (const [n, nth] of [
      [1, 0],
      [20_000, 1],
    ] as const) {
      const el = host();
      plot(el, { ...frame, marks: [glyphs(n, { shape: shape as 'square' })] });
      expect(el.querySelectorAll('canvas'), shape).toHaveLength(nth + 1);
      for (const [dx, dy] of inside)
        expect(pixel(el, 50 + dx, 50 + dy, nth), `${shape} ${n} ${dx},${dy}`).toEqual(RED_PIXEL);
      for (const [dx, dy] of outside)
        expect(pixel(el, 50 + dx, 50 + dy, nth)[3], `${shape} ${n} ${dx},${dy}`).toBe(0);
    }
  },
);

test("shape 'circle' draws the pixels of a dot with no shape, on the canvas and on WebGL", () => {
  for (const n of [1, 20_000]) {
    const picture = (o: object) => {
      const el = host();
      plot(el, { ...frame, marks: [glyphs(n, o, 7.3)] });
      const source = el.querySelectorAll('canvas')[n > 1 ? 1 : 0]!;
      const copy = document.createElement('canvas');
      [copy.width, copy.height] = [source.width, source.height];
      const ctx = copy.getContext('2d')!;
      ctx.drawImage(source, 0, 0);
      return ctx.getImageData(0, 0, copy.width, copy.height).data;
    };
    const plain = picture({});
    expect(plain.some(v => v > 0)).toBe(true);
    expect(sameImage(picture({ shape: 'circle' }), plain), String(n)).toBe(true);
  }
});

test('glyph dots of every shape on one WebGL chart each keep their own, and a circle after a star stays round', () => {
  const at = (x: number, shape: 'circle' | 'star' | 'square') =>
    dots({
      x: new Float64Array(20_000).fill(x),
      y: new Float64Array(20_000).fill(0.5),
      r: new Float64Array(20_000).fill(20),
      color: RED,
      shape,
    });
  const el = host();
  plot(el, {
    ...frame,
    width: 300,
    x: { domain: [0, 30], label: '' },
    marks: [at(5, 'star'), at(15, 'circle'), at(25, 'square')],
  });
  expect(pixel(el, 50, 64, 1)[3]).toBe(0);
  expect(pixel(el, 150, 66, 1)).toEqual(RED_PIXEL);
  expect(pixel(el, 250, 33, 1)[3]).toBe(0);
  expect(pixel(el, 262, 62, 1)).toEqual(RED_PIXEL);
});

test('a glyph dot with r of 0, negative or fractional, or a missing row, draws without throwing', () => {
  for (const n of [3, 20_001]) {
    const r = new Float64Array(n).fill(0.5);
    [r[0], r[1]] = [0, -2];
    const y = new Float64Array(n).fill(0.5);
    y[2] = NaN;
    for (const shape of ['square', 'triangle', 'star', 'star4'] as const) {
      const el = host();
      expect(() =>
        plot(el, { ...frame, marks: [dots({ x: new Float64Array(n).fill(5), y, r, color: RED, shape })] }),
      ).not.toThrow();
    }
  }
});

test.each([
  ['canvas', 1, 0],
  ['WebGL', 20_000, 1],
])(
  'a dot of every shape with r of 0 or negative paints nothing on the %s, also when selected',
  (_, n, nth) => {
    const dpr = devicePixelRatio;
    // The middle of a device pixel, where a point of size 1 covers the pixel.
    const mid = (Math.round(50 * dpr) + 0.5) / dpr;
    const block = (el: HTMLElement) => {
      const copy = document.createElement('canvas').getContext('2d')!;
      const side = Math.round(10 * dpr);
      const at = Math.round(45 * dpr);
      copy.drawImage(el.querySelectorAll('canvas')[nth]!, at, at, side, side, 0, 0, side, side);
      return [...copy.getImageData(0, 0, side, side).data];
    };
    const picture = (x: number, r: number, shape: DotShape, selected: boolean, ring?: number) => {
      const el = host();
      plot(el, {
        ...frame,
        selected: selected ? [{ id: 'A', rows: [0] }] : [],
        marks: [
          dots({
            x: new Float64Array(n).fill(x),
            y: new Float64Array(n).fill(1 - mid / 100),
            r: new Float64Array(n).fill(r),
            color: RED,
            shape,
            ring,
            label: 'A',
          }),
        ],
      });
      return block(el);
    };
    for (const ring of n > 1 ? [undefined] : [undefined, 6])
      for (const shape of ['circle', 'square', 'triangle', 'star', 'star4'] as const)
        for (const selected of [false, true]) {
          const blank = picture(100, 0, shape, selected, ring);
          for (const r of [0, -2])
            expect(picture(mid / 10, r, shape, selected, ring), `${shape} ${r} ${selected} ${ring}`).toEqual(
              blank,
            );
          expect(picture(mid / 10, 3, shape, selected, ring)).not.toEqual(blank);
        }
  },
);

test('a four-point star of r 1 or 0.5 paints, on the canvas and on WebGL', () => {
  for (const [n, nth] of [
    [1, 0],
    [20_000, 1],
  ] as const)
    for (const r of [1, 0.5]) {
      const el = host();
      plot(el, { ...frame, marks: [glyphs(n, { shape: 'star4' }, r)] });
      const dpr = devicePixelRatio;
      const [at, side] = [Math.floor(47 * dpr), Math.ceil(6 * dpr)];
      const copy = document.createElement('canvas').getContext('2d')!;
      copy.drawImage(el.querySelectorAll('canvas')[nth]!, at, at, side, side, 0, 0, side, side);
      expect(
        copy.getImageData(0, 0, side, side).data.some((v, i) => i % 4 === 3 && v > 0),
        `${n} ${r}`,
      ).toBe(true);
    }
});

test('a ring follows the glyph, and its mitred corner is not cut at the edge of the plot', () => {
  const el = host();
  plot(el, { ...frame, marks: [glyphs(1, { shape: 'square', ring: 4, fill: BLUE }, 14.142136)] });
  expect(pixel(el, 50, 40)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 50)).toEqual(BLUE_PIXEL);
  expect(pixel(el, 50, 35)[3]).toBe(0);
  const tip = host();
  plot(tip, {
    ...frame,
    margin: { top: 30, right: 0, bottom: 0, left: 0 },
    y: { domain: [0, 1], label: '' },
    marks: [dots({ x: [5], y: [1], r: [10], color: RED, shape: 'triangle', ring: 10 })],
  });
  expect(pixel(tip, 50, 13)).toEqual(RED_PIXEL);
  expect(pixel(tip, 50, 8)[3]).toBe(0);
});

test.each([
  ['canvas', 1, 0],
  ['WebGL', 20_000, 1],
])("a selected glyph dot on the %s is outlined along the glyph's edge, not its circle", (_, n, nth) => {
  const { el } = windowed({
    marks: [glyphs(n, { shape: 'square', label: 'A' }, 14.142136)],
    selected: [{ id: 'A', rows: [0] }],
  });
  for (const [x, y] of [
    [40, 53],
    [59, 53],
    [50, 40],
  ] as const)
    expect(pixel(el, x, y, nth)[1], `${x},${y}`).toBeGreaterThan(20);
  expect(pixel(el, 45, 50, nth)).toEqual(RED_PIXEL);
  expect(pixel(el, 37, 53, nth)[3]).toBe(0);
});

test('40,000 ringed glyph dots paint on the canvas in well under a second', () => {
  const el = host();
  const start = performance.now();
  plot(el, { ...frame, marks: [glyphs(40_000, { shape: 'star', ring: 1 }, 3)] });
  pixel(el, 50, 50);
  expect(performance.now() - start).toBeLessThan(1000);
});

test.each(['dot', 'tick', 'Square', ''])('dots({ shape: %j }) throws', shape => {
  expect(() => dots({ x: [0], y: [0], r: [3], color: RED, shape: shape as 'square' })).toThrow(
    "shape takes 'circle', 'square', 'triangle', 'star' or 'star4'",
  );
});

test('the legend swatch of a glyph dot is the glyph; a circle or no shape keeps the square', () => {
  const swatch = (o: object) => {
    const el = host();
    plot(el, {
      ...frame,
      marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'a', ...o })],
      use: [legend()],
    });
    const s = el.querySelector<HTMLElement>('span > span')!;
    return [s.style.backgroundColor, (s.style.clipPath.match(/-?[\d.e-]+px/g) ?? []).length];
  };
  expect(swatch({ shape: 'square' })).toEqual(['rgb(255, 0, 0)', 16]);
  expect(swatch({ shape: 'triangle' })).toEqual(['rgb(255, 0, 0)', 12]);
  expect(swatch({ shape: 'star' })).toEqual(['rgb(255, 0, 0)', 20]);
  expect(swatch({ shape: 'star4' })).toEqual(['rgb(255, 0, 0)', 16]);
  const el = host();
  plot(el, {
    ...frame,
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'a', shape: 'star4' })],
    use: [legend()],
  });
  const points = [
    ...el
      .querySelector<HTMLElement>('span > span')!
      .style.clipPath.matchAll(/(-?[\d.e-]+)px (-?[\d.e-]+)px/g),
  ];
  const [top, notch, right] = points.map(([, x, y]) => [Number(x), Number(y)]);
  expect(top![0]).toBeCloseTo(5);
  expect(top![1]).toBeCloseTo(0);
  expect(notch![0]).toBeCloseTo(5 + 2 * Math.SQRT1_2);
  expect(notch![1]).toBeCloseTo(5 - 2 * Math.SQRT1_2);
  expect(right![0]).toBeCloseTo(10);
  expect(right![1]).toBeCloseTo(5);
  for (const o of [{}, { shape: 'circle' }]) expect(swatch(o)).toEqual(['rgb(255, 0, 0)', 0]);
});

test('toBlob draws a WebGL glyph and the glyph of its legend swatch', async () => {
  const { el, chart, internals } = windowed({
    height: 140,
    marks: [glyphs(20_000, { shape: 'triangle', label: 'a' })],
    use: [legend()],
  });
  expect(el.querySelectorAll('canvas')).toHaveLength(2);
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const [x, y] = [internals.xPx(5), internals.yPx(0.5)];
  expect([png.at(x, y - 16), png.at(x, y + 16)]).toEqual([RED_PIXEL, WHITE]);
  const r = boxIn(el, el.querySelector<HTMLElement>('span > span')!);
  const middle = (r.left + r.right) / 2;
  expect(png.at(middle, (r.top + r.bottom) / 2)).toEqual(RED_PIXEL);
  expect([png.at(r.left + 0.5, r.top + 0.5), png.at(middle, r.bottom - 1)]).toEqual([WHITE, WHITE]);
});

test('background fills what nothing draws on, the theme surface by default, and a dark theme exports dark', async () => {
  const el = host();
  const chart = plot(el, { ...frame, grid: false, marks: [flat(0.5)] });
  expect((await decode(await toBlob(chart, { scale: 1 }))).at(50, 10)).toEqual(WHITE);
  expect((await decode(await toBlob(chart, { scale: 1, background: '#00ff00' }))).at(50, 10)).toEqual([
    0, 255, 0, 255,
  ]);
  const night = plot(host(), { ...frame, grid: false, theme: dark, marks: [flat(0.5)] });
  expect((await decode(await toBlob(night, { scale: 1 }))).at(50, 10)).toEqual([26, 26, 26, 255]);
});

test('scale defaults to the window devicePixelRatio when toBlob is called', async () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [flat(0.5)] });
  vi.stubGlobal('devicePixelRatio', 3);
  try {
    const png = await decode(await toBlob(chart));
    expect([png.width, png.height]).toEqual([300, 300]);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('a rotated y-axis title runs up the left edge, from bottom to top', async () => {
  const el = host();
  // A serif default, as on Linux, inks the dots nearly as much as the letters.
  el.style.fontFamily = 'sans-serif';
  const chart = plot(el, {
    width: 300,
    height: 240,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: 'WWWWWWWW.........', format: () => '' },
    marks: [flat(0.9)],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const title = [...el.querySelectorAll('div')].find(d => d.textContent === 'WWWWWWWW.........')!;
  const tall = boxIn(el, title);
  expect(tall.bottom - tall.top).toBeGreaterThan(tall.right - tall.left);
  const inked = inBox(png, tall).filter(inky).length;
  expect(inked).toBeGreaterThan(20);
  const mid = (tall.top + tall.bottom) / 2;
  const lower = inBox(png, { ...tall, top: mid }).filter(inky).length;
  const upper = inBox(png, { ...tall, bottom: mid }).filter(inky).length;
  expect(lower).toBeGreaterThan(upper * 1.4);
  // Where an unrotated title would run, right of the tall box, nothing is drawn.
  const half = (title as HTMLElement).offsetWidth / 2;
  const across = {
    left: tall.right + 1,
    right: (tall.left + tall.right) / 2 + half,
    top: mid - 6,
    bottom: mid + 6,
  };
  expect(inBox(png, across).filter(inky)).toEqual([]);
});

test('a dashed rule has gaps in the picture', async () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [rule({ y: 0.5, color: RED, width: 2, dash: true })] });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const along = Array.from({ length: 80 }, (_, i) => png.at(10 + i, 50));
  const reddish = (p: number[]) => p[0]! > 200 && p[1]! < 120;
  expect(along.some(reddish)).toBe(true);
  expect(along.some(p => !reddish(p))).toBe(true);
});

test('a gradient legend strip differs from one end to the other', async () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    width: 300,
    height: 200,
    x: { domain: 'data', label: '' },
    y: { domain: 'data', label: '' },
    marks: [
      heatmap({
        values: [0, 1],
        columns: 2,
        label: 'Load',
        color: sequential({ stops: ['#ff0000', '#0000ff'] }),
      }),
    ],
    use: [legend()],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const strip = [...el.querySelectorAll('span')].find(s => s.style.backgroundImage)!;
  const r = boxIn(el, strip);
  const y = (r.top + r.bottom) / 2;
  const [start, end] = [png.at(r.left + 3, y), png.at(r.right - 3, y)];
  expect(start[0]).toBeGreaterThan(200);
  expect(start[2]).toBeLessThan(60);
  expect(end[2]).toBeGreaterThan(200);
  expect(end[0]).toBeLessThan(60);
});

test('a zoomed WebGL mark leaves the margin clean, as the page clips it', async () => {
  const el = host();
  const n = 30_000;
  const chart = plot(el, {
    ...frame,
    width: 200,
    margin: { top: 0, right: 40, bottom: 0, left: 0 },
    view: { x: [4, 5] },
    marks: [
      dots({
        x: Float64Array.from({ length: n }, (_, i) => (i / n) * 10),
        y: new Float64Array(n).fill(0.5),
        r: new Float64Array(n).fill(3),
        color: RED,
      }),
    ],
  });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  const png = await decode(await toBlob(chart, { scale: 1 }));
  expect(png.at(80, 50)).toEqual(RED_PIXEL);
  expect(png.at(190, 50)).toEqual(WHITE);
});

test('a WebGL dot is in the picture in its colour, also when asked after the frame it was drawn in', async () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [pile(30_000)] });
  expect(pixel(el, 50, 50, 1)).toEqual(RED_PIXEL);
  await twoFrames();
  // The WebGL drawing buffer is gone once the frame is shown, so toBlob must repaint before it copies.
  expect(pixel(el, 50, 50, 1)[3]).toBe(0);
  expect((await decode(await toBlob(chart, { scale: 1 }))).at(50, 50)).toEqual(RED_PIXEL);
});

test('the tooltip, the crosshair, the a11y ring, an open table and the overlay children are not in the picture', async () => {
  const text = { mode: 'x', title: (x: number) => x.toFixed(1), value: (y: number) => y.toFixed(1) } as const;
  const el = host();
  const chart = plot(el, {
    ...frame,
    width: 200,
    marks: [line({ x: [0, 10], y: [0.2, 0.8], color: RED, width: 2, label: 'a' })],
    use: [hoverOf(text), a11y(text), table(text)],
  });
  const before = (await decode(await toBlob(chart, { scale: 1 }))).all;

  hover(el, 100, 50);
  expect(tipOf(el)()).toBe(true);
  expect(crossOf(el).style.display).toBe('');
  expect(sameImage((await decode(await toBlob(chart, { scale: 1 }))).all, before)).toBe(true);

  const group = groupOf(el);
  group.focus();
  await userEvent.keyboard('{ArrowRight}');
  const ring = [...group.querySelectorAll('div')].find(d => d.style.borderRadius === '50%')!;
  expect(ring.style.display).not.toBe('none');
  expect(sameImage((await decode(await toBlob(chart, { scale: 1 }))).all, before)).toBe(true);

  const button = el.querySelector('button')!;
  button.click();
  expect(el.querySelector('table')).not.toBeNull();
  const mine = chart.overlay.appendChild(document.createElement('div'));
  mine.style.cssText = 'position:absolute;inset:0;background:#00f';
  expect(sameImage((await decode(await toBlob(chart, { scale: 1 }))).all, before)).toBe(true);
});

test('a chart mounted off screen exports at its own size', async () => {
  const el = host();
  el.style.cssText = 'position:absolute;left:-5000px;top:-5000px;width:300px;height:150px';
  const chart = plot(el, { ...unsized, marks: [flat(0.5)] });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  expect([png.width, png.height]).toEqual([300, 150]);
  expect(png.at(150, 75)).toEqual(RED_PIXEL);
});

test.each([
  ['no room to draw', () => toBlob(plot(host(), { ...frame, width: 0, marks: [flat(0.5)] })), /no room/],
  [
    'a scale of 0',
    () => toBlob(plot(host(), { ...frame, marks: [flat(0.5)] }), { scale: 0 }),
    /scale must be/,
  ],
  [
    'a negative scale',
    () => toBlob(plot(host(), { ...frame, marks: [flat(0.5)] }), { scale: -1 }),
    /scale must be/,
  ],
  [
    'a NaN scale',
    () => toBlob(plot(host(), { ...frame, marks: [flat(0.5)] }), { scale: NaN }),
    /scale must be/,
  ],
  [
    'a picture over 16384 px',
    () => toBlob(plot(host(), { ...frame, marks: [flat(0.5)] }), { scale: 200 }),
    /1 to 16384/,
  ],
  ['null', () => toBlob(null), /^toBlob: no chart is mounted$/],
  [
    'a destroyed chart',
    () => {
      const chart = plot(host(), { ...frame, marks: [flat(0.5)] });
      chart.destroy();
      return toBlob(chart);
    },
    /not registered with this copy of swiftplot; check that it is still mounted/,
  ],
] as const)('toBlob rejects for %s', async (_, call, message) => {
  await expect(call()).rejects.toThrow(message);
});
