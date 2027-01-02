import { expect, onTestFinished, vi } from 'vitest';
import { type Shown } from '../src/charts/build.js';
import { create, type Build, type EasyChart } from '../src/charts/controller.js';
import {
  areaChart,
  barChart,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type PlotOptions,
  type ScatterChartProps,
} from '../src/charts/index.js';
import { sankeyChart, sunburstChart, treemapChart } from '../src/charts/flow.js';
import { funnelChart, pieChart, radialBarChart } from '../src/charts/parts.js';
import { candlestickChart } from '../src/charts/candlestick.js';
import { boxPlotChart, histogramChart } from '../src/charts/distribution.js';
import { heatmapChart } from '../src/charts/heatmap.js';
import { comboChart } from '../src/charts/combo.js';
import { radarChart } from '../src/charts/radar.js';
import { xy } from './helpers.js';
import '../src/loupe.js';
import '../src/syncing.js';
import { colorsFor } from '../src/charts/defaults.js';
import { assign, type FieldProps } from '../src/charts/fields.js';
import { captures } from '../src/chart.js';
import type { AreaProps, Axes, Base, Input, ScatterProps } from '../src/charts/types.js';
import { dots, legend, line, type Link, time, tooltip, type Nested, zoom } from '../src/index.js';
import type { Col, Feature, Hover, Internals, Layout, Mark, Options } from '../src/types.js';
import {
  entriesOf,
  host,
  hover,
  middleOf,
  nextFrame,
  pixel,
  swatchOf,
  rulesOf,
  tipOf,
  tipBoxOf,
  tipLines,
  tipRowsOf,
  wheel,
} from './helpers.js';
import { groupOf } from './keyboard.js';
import schema from '../schema.json';
import * as swiftplot from '../src/index.js';

export const numbers = (c: ArrayLike<number> | undefined) => Array.from(c ?? []);

export const schemed = (scheme: string) => {
  const el = host();
  el.style.colorScheme = scheme;
  return el;
};

export const mockMedia = (matches: boolean) => {
  const media = { matches, listeners: new Set<() => void>() };
  const spy = vi.spyOn(window, 'matchMedia').mockImplementation(
    () =>
      ({
        get matches() {
          return media.matches;
        },
        addEventListener: (_: string, f: () => void) => media.listeners.add(f),
        removeEventListener: (_: string, f: () => void) => media.listeners.delete(f),
      }) as never,
  );
  const flip = (to: boolean) => {
    media.matches = to;
    for (const f of media.listeners) f();
  };
  return { spy, flip, media };
};

/** A class, or an attribute with this value, on the page's root until the test ends; the function returned takes it off. */
export const marker = (name: string, value?: string, on: Element = document.documentElement) => {
  const off = () => (value === undefined ? on.classList.remove(name) : on.removeAttribute(name));
  if (value === undefined) on.classList.add(name);
  else on.setAttribute(name, value);
  onTestFinished(off);
  return off;
};

export type TestProps = Shown<Axes> &
  Omit<Base, 'tooltip'> & { data?: unknown; tooltip?: unknown } & Pick<
    FieldProps<Record<string, number>>,
    'x' | 'y' | 'series'
  >;

export const RED = '#ff0000';
export const BLUE = '#0000ff';
export const ZERO = { top: 0, right: 0, bottom: 0, left: 0 };
export let prepares = 0;
export let paints = 0;
export let builds = 0;
export let grabbed!: Internals;
export let built!: Mark[];

export const testBuild: Build<TestProps> = (p, { source: s, theme, palette: slots, memo }) => {
  builds++;
  const a = memo('fields', [s, p.x, ...[p.y ?? []].flat(), p.series], () => assign(s, p, 'xy', 'testChart'));
  const colors = colorsFor(theme, p.colors, a.ys.length, slots);
  const lines = a.ys.map((y, i) =>
    line({ key: y.name, label: y.name, x: y.x, y: y.y, color: colors[i]!, width: 4 }),
  );
  const first = a.ys[0];
  const counted: Mark[] = first
    ? [
        {
          type: 'counted',
          key: 'counted',
          color: RED,
          options: { x: first.x, y: first.y },
          points: 0,
          channels: { x: [], y: [] },
          places: [],
          prepare: () => (prepares++, { paint: () => paints++ }),
        },
      ]
    : [];
  built = [...lines, ...counted];
  return {
    options: {
      width: 100,
      height: 100,
      margin: ZERO,
      theme,
      y: { domain: 'nice', ...p.yAxis, label: (p.yAxis || {}).label || '' },
      marks: built,
    },
    features: { tooltip: p.tooltip, legend: p.legend, zoom: p.zoom },
    use: () => [
      ...(p.tooltip ? [tooltip({ mode: 'x', title: String, value: String })] : []),
      ...(p.legend ? [legend(p.legend === true ? {} : p.legend)] : []),
      ...(p.zoom ? [zoom(p.zoom === true ? {} : p.zoom)] : []),
      c => ((grabbed = c), { destroy() {} }),
    ],
  };
};

export const easy = (props: TestProps, el = host()) => ({ el, c: create(el, props, testBuild) });
export const ramp = (n: number, f: (i: number) => number = i => i / (n - 1)) =>
  Array.from({ length: n }, (_, i) => ({ x: i, a: f(i) }));
export const pair = (n = 11) => Array.from({ length: n }, (_, i) => ({ x: i, a: i, b: 10 - i }));
export const keysOf = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.map(([o]) => Object.keys(o as object).sort());
export const zoomIn = async (el: HTMLElement) => {
  wheel(el, 50, 50, -300, { ctrlKey: true });
  await nextFrame();
};
export const hideFirst = (el: HTMLElement) => {
  const entry = entriesOf(el)[0]!;
  entry.dispatchEvent(new MouseEvent('click', middleOf(entry)));
};
export const narrower = (s: number[], than: number[]) =>
  expect(s[1]! - s[0]!).toBeLessThan(than[1]! - than[0]!);

/** A series colour that is green, and blue under the class dark on html, until the test ends. */
export const switched = () => {
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = ':root { --s: #00ff00 } :root.dark { --s: #0000ff }';
  onTestFinished(() => style.remove());
};

export const SIZE = { width: 100, height: 100, margin: ZERO };
// Drawn at once: these tests read pixels straight after the chart is made.
export const BOX = { ...SIZE, animate: false };
export const days = <T extends object>(n: number, f: (i: number) => T) =>
  Array.from({ length: n }, (_, i) => ({ date: `2024-01-${String(i + 1).padStart(2, '0')}`, ...f(i) }));
export const tipRows = (el: HTMLElement) => (tipBoxOf(el) ? tipLines(el) : undefined);
export const drawn = (el: HTMLElement) => el.querySelector('canvas')!.toDataURL();
/** Whether some pixel of the canvas is this colour, at least half covered. */
export const shows = (el: HTMLElement, color: string) => {
  const c = el.querySelector('canvas')!;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const want = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3]! > 128 && want.every((v, k) => Math.abs(d[i + k]! - v) <= 3)) return true;
  return false;
};
/** The options each build of an xy chart gave the controller. */
export const builds_ = <D extends Input | undefined = undefined>(
  props: AreaProps<D> & ScatterProps<D>,
  el = host(),
  kind: 'line' | 'area' | 'bar' | 'scatter' = 'line',
) => {
  const seen: Options[] = [];
  const build = xy(`${kind}Chart`, kind);
  const c: EasyChart<AreaProps<D> & ScatterProps<D>> = create(el, props as never, (p, ctx) => {
    const b = build(p, ctx);
    seen.push(b.options as Options);
    return b;
  });
  return { el, c, seen };
};
export const optionsOf = (m: Mark) =>
  m.options as { x: Col; y: Col; color: string; curve?: string; join?: boolean };

/** The rows of one CSS pixel column, top to bottom, in device pixels. */
export const columnOf = (el: HTMLElement, x: number) => {
  const c = el.querySelector('canvas')!;
  const d = c.getContext('2d')!.getImageData(Math.round(x * devicePixelRatio), 0, 1, c.height).data;
  return Array.from({ length: c.height }, (_, i) => [...d.subarray(i * 4, i * 4 + 4)]);
};
export const near = (got: number[], want: number[]) => got.every((v, i) => Math.abs(v - want[i]!) <= 3);
export const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** How many device pixels of the column are this opaque colour. */
export const tall = (column: number[][], color: string) =>
  column.filter(p => near(p, [...rgb(color), 255])).length;
export const areaOptions = (m: Mark) => m.options as { x: Col; y: Col; alpha?: number; stack?: string };

export const barOptions = (m: Mark) =>
  m.options as { x: Col; y: Col; color: string; stack?: string; dodge?: string };
export const tallShare = (el: HTMLElement, x: number, color: string) => {
  const column = columnOf(el, x);
  return tall(column, color) / column.length;
};

export const GREEN = '#00ff00';
export const YELLOW = '#ffff00';
export const BARE = {
  ...BOX,
  xAxis: false as const,
  yAxis: { domain: [0, 4] as [number, number] },
  grid: false,
  legend: false,
};
export const DOMAINS = {
  xAxis: { domain: [0, 10] as [number, number] },
  yAxis: { domain: [0, 10] as [number, number] },
};
export const isRed = (el: HTMLElement, x: number, y: number) => near(pixel(el, x, y), [...rgb(RED), 255]);

export const spans = [
  { dose: 'none', mean: 5, low: 4, high: 6 },
  { dose: 'some', mean: 7, low: 5, high: 8 },
  { dose: 'much', mean: 3, low: 2, high: 3.5 },
];
export const errorsOf = (o: Options) =>
  o.marks
    .filter(m => m.type === 'errorBars')
    .map(m => {
      const { x, y1, y2 } = m.options as { x: Col; y1: Col; y2: Col };
      return [m.group, numbers(x), numbers(y1), numbers(y2)];
    });
export const PURE = '#00ff00';
export const SPREAD = { low: 'low', high: 'high' } as const;

export const tipColors = (el: HTMLElement) => tipRowsOf(el).map(r => swatchOf(r)?.style.backgroundColor);
export const TEN = { yAxis: { domain: [0, 10] as [number, number] } };
export const lastHit = (spy: { mock: { lastCall?: unknown[] } }) =>
  (spy.mock.lastCall![0] as Hover | null)?.hit;

export const ENDS = { low: 'lo', high: 'hi' } as const;
export const USD = { style: 'currency', currency: 'USD' } as const;

export const LINE_SPANS = [
  { t: 0, v: 2, lo: 1, hi: 3 },
  { t: 1, v: 4, lo: 3, hi: 5 },
  { t: 2, v: null, lo: 5, hi: 8 },
  { t: 3, v: 6, lo: null, hi: 7 },
  { t: 4, v: 5, lo: 4, hi: 6 },
];
export const lineSpans = (props: object = {}) => {
  const el = host();
  const chart = lineChart(el, {
    data: LINE_SPANS,
    x: 't',
    y: 'v',
    errorBars: ENDS,
    table: true,
    ...BOX,
    ...TEN,
    xAxis: { domain: [0, 4] },
    ...props,
  });
  return { el, chart };
};

export const WORDS = { open: ' [', to: ' to ', close: ']', low: 'min', high: 'max' };

export const BOTH = days(3, i => ({ rain: 10 * (i + 1), sun: i + 1, wind: 6 - i }));
export const LOG = { scale: 'log' } as const;
export const ruleOf = (el: HTMLElement, color: string) =>
  rulesOf(el).find(r => r.color === 'rgb(' + rgb(color).join(', ') + ')');
export const ruleTop = (el: HTMLElement, color: string) => {
  const r = ruleOf(el, color);
  return r && { top: r.top, dashed: r.runs.length > 1 };
};

export const DAY = 864e5;
export const XS = Float64Array.from({ length: 11 }, (_, i) => i * DAY);
export const HALF = new Float64Array(11).fill(0.5);
export const QUARTER = new Float64Array(11).fill(0.25);
export const grab: Feature = c => ((grabbed = c), { destroy() {} });
export const twoLines = (a = RED, b = BLUE) => [
  line({ key: 'a', label: 'a', x: XS, y: HALF, color: a, width: 4 }),
  line({ key: 'b', label: 'b', x: XS, y: QUARTER, color: b, width: 4 }),
];
export const explicit = (): Options => ({
  width: 200,
  height: 100,
  margin: ZERO,
  x: time({ label: '' }),
  y: { domain: [0, 1], label: '' },
  marks: [line({ key: 'a', label: 'a', x: XS, y: HALF, color: RED, width: 4 })],
});

export const DOORS = [
  ['mount', mount],
  ['mountBare', mountBare],
] as const;
export const throwing: Mark = {
  type: 'throwing',
  key: 'throwing',
  label: 'throwing',
  color: RED,
  options: {},
  points: 0,
  channels: { x: [], y: [] },
  places: [],
  prepare: () => {
    throw new Error('boom');
  },
};
export const boom = () => {
  throw new Error('boom');
};

export type Visit = { source: string; visits: number; share: number | null };
export const visits = (): Visit[] => [
  { source: 'search', visits: 1, share: 4 },
  { source: 'direct', visits: 1, share: null },
];
export type PartOptions = { values: Col; labels?: string[]; colors: string[] };
export const partOf = (o: Options) => {
  expect(o.marks).toHaveLength(1);
  const { type, label, options } = o.marks[0]!;
  const { values: v, labels, colors, ...rest } = options as PartOptions & Record<string, unknown>;
  return { type, label, values: Array.from(v), labels, colors, rest };
};

export type Rating = { feature: string; a: number; b: number | null };
export const ratings = (): Rating[] => [
  { feature: 'screen', a: 1, b: 2 },
  { feature: 'sound', a: 3, b: null },
  { feature: 'price', a: 4, b: 2 },
  { feature: 'size', a: 4, b: -2 },
];

export type Load = { day: string; hour: string; requests: number };
export const loads = (): Load[] => [
  { day: 'Sun', hour: '00', requests: 1 },
  { day: 'Sun', hour: '01', requests: 2 },
  { day: 'Sat', hour: '00', requests: 3 },
  { day: 'Sat', hour: '01', requests: 4 },
];

export const only = (o: Options) => {
  expect(o.marks).toHaveLength(1);
  return o.marks[0]!;
};

export type Candle = { date: string; open: number; high: number; low: number; close: number };
export const candles = (): Candle[] => [
  { date: '2026-11-03', open: 20, high: 90, low: 10, close: 70 },
  { date: '2026-11-06', open: 80, high: 85, low: 15, close: 30 },
  { date: '2026-11-05', open: 30, high: 60, low: 20, close: 50 },
];
export const linksOf = (o: Options) => {
  const m = only(o);
  expect(m.type).toBe('sankey');
  const { nodes, source, target, value, colors, ...rest } = m.options as {
    nodes: string[];
    source: Col;
    target: Col;
    value: Col;
    colors: string[];
  };
  return {
    links: { nodes, source: Array.from(source), target: Array.from(target), value: Array.from(value) },
    colors,
    rest,
  };
};

export const disk = (): Nested[] => [
  {
    name: 'Media',
    children: [
      { name: 'Photos', value: 60 },
      { name: 'Video', value: 20 },
    ],
  },
  { name: 'Code', value: 20 },
];

export const scattered = (props: Partial<ScatterChartProps<{ x: number; y: number }[]>> = {}) => {
  const el = host();
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const data = [0, 5, 10].map(v => ({ x: v, y: v }));
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = scatterChart(el, { data, x: 'x', y: 'y', ...BOX, margin: ZERO, onHover, onLayout, ...props });
  const { width, height } = onLayout.mock.lastCall![0];
  hover(el, width / 2, height / 2);
  expect(onHover.mock.lastCall![0]).toMatchObject({ hit: { row: 1, px: width / 2 } });
  return { el, c, onHover, onLayout, data, width, height };
};
export type Loose = (el: HTMLElement, props: object) => EasyChart<object>;

export const BIG = 1234.5;
export const ROWS = [
  { x: 1000.25, a: BIG, b: 2345.75 },
  { x: 2000.5, a: 2345.75, b: BIG },
];
export const PARTS = {
  data: [
    { n: 'a', v: BIG },
    { n: 'b', v: 2345.75 },
  ],
  label: 'n',
  value: 'v',
};
export const TREE = {
  name: 'root',
  children: [
    { name: 'a', value: BIG },
    { name: 'b', value: 2345.75 },
  ],
};
export const LOCALE_KINDS = [
  ['lineChart', lineChart, { data: ROWS }],
  ['areaChart', areaChart, { data: ROWS }],
  ['barChart', barChart, { data: ROWS }],
  ['scatterChart', scatterChart, { data: ROWS }],
  ['comboChart', comboChart, { data: ROWS, bars: 'a' }],
  ['pieChart', pieChart, PARTS],
  ['funnelChart', funnelChart, PARTS],
  ['radialBarChart', radialBarChart, PARTS],
  [
    'radarChart',
    radarChart,
    {
      data: [
        { f: 'a', y: BIG },
        { f: 'b', y: 2345.75 },
        { f: 'c', y: 1000.25 },
      ],
      x: 'f',
      y: 'y',
    },
  ],
  [
    'heatmapChart',
    heatmapChart,
    {
      data: [
        { d: 'a', h: 'b', v: BIG },
        { d: 'b', h: 'b', v: 1234.75 },
      ],
      x: 'd',
      y: 'h',
      value: 'v',
    },
  ],
  ['histogramChart', histogramChart, { data: [1000.25, 1000.75, 1001.25], bins: 3 }],
  ['boxPlotChart', boxPlotChart, { data: [BIG, 2345.75, 1000.25] }],
  [
    'candlestickChart',
    candlestickChart,
    {
      data: [{ t: 1000.5, o: BIG, h: 2345.75, l: 1000.25, c: 1500.5 }],
      x: 't',
      open: 'o',
      high: 'h',
      low: 'l',
      close: 'c',
    },
  ],
  ['sankeyChart', sankeyChart, { data: [{ source: 'a', target: 'b', value: BIG }] }],
  ['treemapChart', treemapChart, { data: TREE }],
  ['sunburstChart', sunburstChart, { data: TREE }],
  [
    'mount',
    mount,
    { defaults: false, marks: [line({ x: [1000.25, 2000.5], y: [BIG, 2345.75], label: 'a', color: RED })] },
  ],
] as const;
/** '_' for the no-break space ru-RU groups digits with. */
export const nb = (s: string) => s.replaceAll('_', '\u00a0');
/** The chart's text, then the tooltip's at the first point, scanning the chart in rows, where one shows. */
export const textsOf = (el: HTMLElement) => {
  const all = [...el.firstElementChild!.children]
    .filter(c => (c as HTMLElement).style.zIndex !== '100' && c.getAttribute('role') !== 'group')
    .map(c => c.textContent)
    .join('');
  for (let y = 5; y < 200; y += 5)
    for (let x = 5; x < 300; x += 5) {
      hover(el, x, y);
      const rows = tipRows(el);
      if (!rows) return [all, ''];
      if (tipOf(el)()) return [all, rows.join(' / ')];
    }
  return [all, ''];
};

/** A host inside an element with this style, which goes when the test ends. */
export const under = (css: string) => {
  const outer = document.body.appendChild(document.createElement('div'));
  outer.style.cssText = css;
  onTestFinished(() => outer.remove());
  return outer.appendChild(document.createElement('div'));
};
export const internalsOf = (c: { chart: object }) => captures.get(c.chart as never)!() as Internals;

/** A rule of the page until the test ends. */
export const sheeted = (css: string) => {
  const sheet = document.head.appendChild(document.createElement('style'));
  sheet.textContent = css;
  onTestFinished(() => sheet.remove());
};

export const THOUSANDS = [
  { n: 1000, a: 1, b: 4 },
  { n: 2000, a: 2, b: null },
  { n: 3000, a: 3, b: 6 },
];

export const plotText = { mode: 'x', title: String, value: String } as const;
export const A11Y_BOX = { width: 300, height: 200, animate: false };

/** A tip whose text starts with `p`, so a test can tell which closure wrote it. */
export const tipFrom = (p: string) =>
  ({ mode: 'x', title: (x: number) => `${p}${x}`, value: (y: number) => `${p}${y}` }) as const;
export const press = (el: HTMLElement, key = 'ArrowRight') =>
  groupOf(el).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

export const dotted = () => [
  dots({ key: 'a', label: 'a', x: XS, y: HALF, r: new Float64Array(11).fill(3), color: RED }),
  dots({ key: 'b', label: 'b', x: XS, y: QUARTER, r: new Float64Array(11).fill(3), color: BLUE }),
];

export const crossesOf = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(d => d.style.borderLeftStyle === 'dashed');

export const linesShown = (el: HTMLElement) => crossesOf(el).filter(d => d.style.display !== 'none').length;
export const framed = (o: Partial<PlotOptions> & Pick<PlotOptions, 'marks'>): PlotOptions => ({
  width: 200,
  height: 100,
  margin: ZERO,
  grid: false,
  x: { domain: [0, 10], label: '' },
  y: { domain: [0, 4], label: '', format: v => `${v} kg` },
  ...o,
});
export const { errorBars } = swiftplot;

export const pointed = (px: number, py: number, o: Partial<PlotOptions> & Pick<PlotOptions, 'marks'>) => {
  const el = host();
  mount(el, framed({ animate: false, ...o }));
  hover(el, px, py);
  return tipRows(el);
};

/** Each easy kind with two things or more to point at, and whether its tooltip is in mode x. */
export const HOVER_KINDS: [string, Loose, object, boolean][] = LOCALE_KINDS.flatMap(
  ([name, chart, given]) => {
    const several: Record<string, object> = {
      comboChart: { lines: 'b' },
      radarChart: { data: ['a', 'b', 'c'].map((f, i) => ({ f, y: i + 1, z: 4 - i })), y: ['y', 'z'] },
      boxPlotChart: { data: ['a', 'a', 'b', 'b'].map((g, i) => ({ g, v: i })) },
      candlestickChart: { data: [0, 1].map(t => ({ t, o: 1, h: 3, l: 0, c: 2 })) },
      sankeyChart: { data: ['a', 'b'].map(s => ({ source: s, target: s + s, value: 1 })) },
    };
    const drawnOf = { ...given, ...several[name] };
    const along = ['lineChart', 'areaChart', 'comboChart'].includes(name);
    return name === 'mount' ? [] : [[name, chart as unknown as Loose, drawnOf, along]];
  },
);
export const KEPT = { width: 300, height: 200, animate: false, legend: false };
/** The axis text of a chart: tick labels and titles, by the side they are drawn on. */
export const axisTextOf = (el: HTMLElement) => {
  const divs = [...el.querySelectorAll('div')].filter(d => !d.children.length && d.textContent);
  const by = (f: (t: string) => boolean) => divs.filter(d => f(d.style.transform)).map(d => d.textContent);
  return {
    xTicks: by(t => /^translate\(-50%(, 0px)?\)$/.test(t)),
    xTitle: by(t => t === 'translate(-50%, -100%)'),
    yTicks: by(t => t.startsWith('translate(-100%')),
    yTitle: by(t => t.includes('rotate(-90deg)')),
  };
};
export const FOCUS_THROWS = 'focused does not apply, as its ids are the parts of one mark';

export const barTexts = (el: HTMLElement) =>
  [...el.querySelectorAll('div')]
    .filter(d => !d.children.length && d.style.lineHeight === '16px' && d.style.position === 'absolute')
    .map(d => ({
      text: d.textContent!,
      mid: parseFloat(d.style.left) + parseFloat(d.style.width) / 2,
      top: parseFloat(d.style.top),
    }))
    .sort((a, b) => a.mid - b.mid);
export const TEXT_BOX = { width: 400, height: 300, animate: false, legend: false } as const;
export const isColor = (p: number[], hex: string) => near(p, [...rgb(hex), 255]);
export const inked = (el: HTMLElement, x: number, y: number) => pixel(el, x, Math.round(y))[3]! > 0;
export const lastLayout = (spy: { mock: { lastCall?: unknown[] } }) => spy.mock.lastCall![0] as Layout;

export type Dashed = { color: string; dash?: number[]; dashFrom?: number; shape?: string };
export const byGroup = (o: Options): Record<string, Dashed> =>
  Object.fromEntries(o.marks.map(m => [m.group!, m.options as Dashed]));
export const ARMS = [
  { t: 0, arm: 'control', v: 1 },
  { t: 0, arm: 'treated', v: 2 },
  { t: 1, arm: 'control', v: 2 },
  { t: 1, arm: 'treated', v: 3 },
  { t: 1, arm: 'placebo', v: 1 },
];

/** The device pixels the first canvas inks, as [left, top, right, bottom], and its size. */
export const inkOf = (el: HTMLElement) => {
  const c = el.querySelector('canvas')!;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const box = [Infinity, Infinity, -1, -1];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (d[(y * c.width + x) * 4 + 3]! > 0)
        [box[0], box[1], box[2], box[3]] = [
          Math.min(box[0]!, x),
          Math.min(box[1]!, y),
          Math.max(box[2]!, x),
          y,
        ];
  return { box, edges: [0, 0, c.width - 1, c.height - 1] };
};
export const SPARK = [
  { x: 0.3, a: 1, b: 3 },
  { x: 4, a: 5, b: 2 },
  { x: 9.7, a: 2, b: 6 },
];
export const TILE = { width: 120, height: 32, animate: false } as const;

export const DAY_MS = 864e5;
/** n daily rows from 2024-01-01, written as dates. */
export const daily = (n: number, f: (i: number) => number | null, from = Date.UTC(2024, 0, 1)) =>
  Array.from({ length: n }, (_, i) => ({
    date: new Date(from + i * DAY_MS).toISOString().slice(0, 10),
    v: f(i),
  }));
export const dayOf = (iso: string) => Date.parse(iso);
export const COMPARED = { x: 'date', y: 'v', compare: { days: 30 } } as const;
/** 100 on the earlier days and 127 on the current ones. */
export const GROWN = daily(60, i => (i < 30 ? 100 : 127));
export const linesOf = (o: Options) => o.marks.filter(m => m.type === 'line');
export const GAPPED = [
  { x: 0, a: 1, b: 3 },
  { x: 1, a: 2, b: null },
  { x: 2, a: 3, b: 1 },
];

export const AXES = ['x', 'y', 'y2'] as const;
/** Each kind the schema gives this option, with the axes that take it, or none for an option of the chart. */
export const takers = (option: string) => {
  type Part = { properties?: Record<string, Part>; anyOf?: Part[] };
  const kinds = schema.$defs as unknown as Record<string, Part>;
  const has = (p: Part | undefined, key: string): boolean =>
    !!p && (key in (p.properties ?? {}) || !!p.anyOf?.some(q => has(q, key)));
  const part = (p: Part, key: string) => [p, ...(p.anyOf ?? [])].flatMap(q => q.properties?.[key] ?? []);
  return Object.entries(kinds).flatMap(([kind, def]) => {
    const axes = AXES.filter(a => part(def, `${a}Axis`).some(axis => has(axis, option)));
    return has(def, option) || axes.length ? [[kind, ...axes].join(' ')] : [];
  });
};

/** Each kind with the axes its specimens set, as takers writes them. */
export const coveredAxes = (specimens: readonly (readonly [string, string, object, ...unknown[]])[]) => {
  const covered = new Map<string, Set<string>>();
  for (const [kind, , props] of specimens)
    covered.set(kind, new Set([...(covered.get(kind) ?? []), ...AXES.filter(a => `${a}Axis` in props)]));
  return [...covered].map(([kind, axes]) => [kind, ...AXES.filter(a => axes.has(a))].join(' '));
};

export const LIT = [0, 255, 0, 255];
export const HOVERED = [
  { c: 'a', v: 4, w: 3, l: 1 },
  { c: 'b', v: 4, w: 3, l: 1 },
];
export const HOVER = { ...BARE, data: HOVERED, x: 'c', colors: [RED, BLUE], hoverColor: GREEN };
export const hoverBar = barChart as unknown as Loose;
export const solid = (hex: string) => [...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), 255];

export const linkedLine =
  (link: Link | string): Loose =>
  (el, p) =>
    lineChart(el, { ...p, sync: link } as never) as never;
export const linkedBars =
  (link: Link | string): Loose =>
  (el, p) =>
    barChart(el, { ...p, sync: link } as never) as never;
export const crossIn = (el: HTMLElement) =>
  [...el.firstElementChild!.children].find(e => (e as HTMLElement).style.borderLeftStyle === 'dashed') as
    | HTMLElement
    | undefined;
export const tipText = (el: HTMLElement) => (tipOf(el)() ? tipLines(el).join(' | ') : null);
export const FOUR = [1, 2, 3, 4].map(v => ({ d: `2024-01-0${v}`, v }));
export const out = (el: HTMLElement) =>
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
export const crossAt = (el: HTMLElement) => {
  const c = crossIn(el);
  return c && c.style.display !== 'none' ? Math.round(parseFloat(c.style.left)) : null;
};
/** The messages a link carries, as one more member hears them. */
export const heard = (link: Link) => {
  const got: unknown[] = [];
  link.join(m => got.push(m));
  return got;
};
export const day = (n: number, hours = 0) => Date.UTC(2024, 0, n, hours);
export const linkedBarsOf = (link: Link | string, data: object[], more: object = {}) => {
  const el = host();
  return {
    el,
    chart: linkedBars(link)(el, { ...BARE, data, x: 'd', y: 'v', colors: [RED], hoverColor: GREEN, ...more }),
  };
};
export const linkedLineOf = (link: Link | string, data: object[], more: object = {}) => {
  const el = host();
  return { el, chart: linkedLine(link)(el, { ...BARE, data, x: 'd', y: 'v', ...more }) };
};

export const linkedScatterOf = (link: Link, more: object = {}) => {
  const el = host();
  const data = [3, 1, 2].map(x => ({ x, y: 5 }));
  scatterChart(el, {
    ...BOX,
    ...DOMAINS,
    data,
    x: 'x',
    y: 'y',
    r: 2,
    colors: [RED],
    sync: link,
    ...more,
  } as never);
  return el;
};
export const KG = { label: '', domain: [0, 10] as [number, number], format: (v: number) => `${v} kg` };
export const METRES = { label: '', domain: [0, 10] as [number, number], format: (v: number) => `${v} m` };
export const ROOMY = { width: 400, height: 300, animate: false };

/** Each visible text node's computed weight, size and style, and whether its box is inside el's. */
export const typeset = (el: HTMLElement) => {
  const box = el.getBoundingClientRect();
  return [...el.querySelectorAll<HTMLElement>('*')]
    .filter(
      e =>
        [...e.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()) &&
        e.getBoundingClientRect().width > 0,
    )
    .map(e => {
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const inside =
        r.left >= box.left - 0.5 &&
        r.right <= box.right + 0.5 &&
        r.top >= box.top - 0.5 &&
        r.bottom <= box.bottom + 0.5;
      return { text: e.textContent, face: `${s.fontWeight} ${s.fontSize} ${s.fontStyle}`, inside };
    });
};
export const FACE = { tick: '700 10px normal', dataLabel: '700 12px italic', rest: '700 12px normal' };
export const UNTICKED = ['pieChart', 'funnelChart', 'sankeyChart', 'treemapChart', 'sunburstChart'];
export const LABELLED = [
  'barChart',
  'pieChart',
  'funnelChart',
  'sankeyChart',
  'treemapChart',
  'sunburstChart',
];
/** That el's text shows each role name has in its font, and none is cut. */
export const fontedAs = (el: HTMLElement, name: string) => {
  const seen = typeset(el);
  const faces = new Set(seen.map(t => t.face));
  expect(faces.has(FACE.tick), name).toBe(!UNTICKED.includes(name));
  expect(faces.has(FACE.dataLabel), name).toBe(LABELLED.includes(name));
  expect(
    [...faces].filter(f => !Object.values(FACE).includes(f)),
    name,
  ).toEqual([]);
  expect(
    seen.filter(t => !t.inside),
    name,
  ).toEqual([]);
};

export const asStyled = (css: string) => {
  const e = document.createElement('div');
  e.style.color = css;
  return e.style.color;
};
