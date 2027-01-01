import { expect, onTestFinished, test, vi } from 'vitest';

import {
  barChart,
  boxPlotChart,
  candlestickChart,
  heatmapChart,
  histogramChart,
  lineChart,
  mount,
  pieChart,
  radarChart,
  sankeyChart,
  treemapChart,
} from '../src/charts/index.js';
import { dark, light, line, navigator, time, toBlob } from '../src/index.js';
import '../src/navigator.js';
import '../src/notes.js';
import type { Layout, Mark } from '../src/types.js';
import { decode, host, nextFrame, rangeOf, stripOf, wheel } from './helpers.js';

const ROOMY = { width: 400, height: 300, animate: false };
const data = Array.from({ length: 101 }, (_, x) => ({ x, v: x % 10 }));
const props = { ...ROOMY, data, x: 'x', y: 'v' } as const;
const bars = {
  ...ROOMY,
  data: [
    { c: 'a', v: 3 },
    { c: 'b', v: 7 },
  ],
  x: 'c',
  y: 'v',
} as const;
type Loose = (el: HTMLElement, props: object) => { update(props: object): void };
const inked = (canvas: HTMLCanvasElement) =>
  canvas
    .getContext('2d')!
    .getImageData(0, 0, canvas.width, canvas.height)
    .data.some((v, i) => i % 4 === 3 && v > 0);

test.each([
  [pieChart, { data: [1, 2] }, 'pieChart: navigator does not apply, as there are no axes'],
  [radarChart, { data: [{ f: 'a', v: 1 }] }, 'radarChart: navigator does not apply, as there are no axes'],
  [
    treemapChart,
    { data: { name: 'r', children: [{ name: 'a', value: 1 }] } },
    'treemapChart: navigator does not apply, as there are no axes',
  ],
  [boxPlotChart, { data: [1, 2, 3] }, 'boxPlotChart: navigator does not apply to boxes'],
  [
    heatmapChart,
    { data: [{ d: 'a', h: 'b', v: 1 }], x: 'd', y: 'h', value: 'v' },
    'heatmapChart: navigator does not apply to a grid of cells',
  ],
  [
    barChart,
    { ...bars, horizontal: true },
    'barChart: navigator does not apply to horizontal bars, which zoom along y',
  ],
])('a chart with no window on x refuses a navigator at build and at update()', (chart, given, message) => {
  const draw = chart as unknown as Loose;
  expect(() => draw(host(), { ...ROOMY, ...given, navigator: true })).toThrow(message);
  const c = draw(host(), { ...ROOMY, ...given });
  expect(() => c.update({ navigator: {} })).toThrow(message);
});

test('a chart that does not zoom takes a navigator as nothing while it has no data, and refuses it once it has', () => {
  for (const [chart, data] of [
    [heatmapChart, [{ d: 'a', h: 'b', v: 1 }]],
    [boxPlotChart, [1, 2, 3]],
    [pieChart, [1, 2]],
    [radarChart, [{ f: 'a', v: 1 }]],
    [treemapChart, { name: 'r', children: [{ name: 'a', value: 1 }] }],
    [sankeyChart, [{ source: 'a', target: 'b', value: 1 }]],
  ] as const) {
    const el = host();
    const c = (chart as unknown as Loose)(el, { ...ROOMY, data: null, navigator: true });
    expect(rangeOf(el)).toEqual([]);
    expect(() => c.update({ data })).toThrow('navigator does not apply');
  }
});

test('laying the bars of a chart with a navigator throws and keeps it, and navigator: false lies down', () => {
  const el = host();
  const c = barChart(el, { ...bars, navigator: true });
  expect(() => c.update({ horizontal: true })).toThrow('navigator does not apply to horizontal bars');
  expect(stripOf(el)).toBeDefined();
  c.update({ horizontal: true, navigator: false });
  expect(stripOf(el)).toBeUndefined();
});

test.each([
  ['x', 'navigator takes true, false or an object'],
  [[], 'navigator takes true, false or an object'],
  [{ height: 0 }, 'navigator: height takes a number of pixels above 0'],
  [{ height: '40' }, 'navigator: height takes a number of pixels above 0'],
])('navigator: %j throws at build and at update(), on mount() too', (wrong, message) => {
  const marks = [line({ x: [0, 1], y: [0, 1], color: 'red' })];
  for (const [name, draw, given] of [
    ['lineChart', lineChart, props],
    ['mount', mount, { ...ROOMY, marks }],
  ] as const) {
    const make = draw as unknown as Loose;
    expect(() => make(host(), { ...given, navigator: wrong })).toThrow(`${name}: ${message}`);
    const c = make(host(), { ...given, navigator: true });
    expect(() => c.update({ navigator: wrong })).toThrow(`${name}: ${message}`);
  }
});

test('the strip of a candlestick chart has the second colour for falling candles, and follows it', () => {
  const el = host();
  const c = candlestickChart(el, {
    ...ROOMY,
    data: [0, 1, 2].map(x => ({ x, open: x % 2 ? 9 : 1, high: 10, low: 0, close: x % 2 ? 1 : 9 })),
    x: 'x',
    colors: ['#ff0000', '#0000ff'],
    navigator: true,
  });
  const seen = (want: number[]) => {
    const { width, height } = stripOf(el)!;
    const ink = stripOf(el)!.getContext('2d')!.getImageData(0, 0, width, height).data;
    return ink.some((_, i) => i % 4 === 0 && want.every((v, k) => ink[i + k] === v));
  };
  const [red, green, blue] = [
    [255, 0, 0, 255],
    [0, 255, 0, 255],
    [0, 0, 255, 255],
  ] as const;
  expect([red, green, blue].map(k => seen([...k]))).toEqual([true, false, true]);
  c.update({ colors: ['#ff0000', '#00ff00'] });
  expect([red, green, blue].map(k => seen([...k]))).toEqual([true, true, false]);
});

test('a navigator put on, given another height and taken off keeps the window shown', async () => {
  const el = host();
  let layout!: Layout;
  const c = lineChart(el, { ...props, zoom: true, onLayout: l => (layout = l) });
  wheel(el, 200, 120, -300, { ctrlKey: true });
  await nextFrame();
  const { domain } = layout.x!;
  expect(domain[1] - domain[0]).toBeLessThan(90);
  const bottom = layout.margin.bottom;
  for (const [given, room] of [
    [true, 48],
    [{ height: 60 }, 68],
    [false, 0],
  ] as const) {
    c.update({ navigator: given });
    expect(layout.x!.domain).toEqual(domain);
    expect(layout.margin.bottom - bottom).toBe(room);
    expect(!!stripOf(el)).toBe(!!given);
  }
});

test('xAxis.valueFormat writes the window for a screen reader, a new one at once on the same chart, else xAxis.format', () => {
  const el = host();
  const view = { x: [20, 40] as [number, number] };
  const c = lineChart(el, {
    ...props,
    view,
    navigator: true,
    xAxis: { format: v => `${v} t`, valueFormat: v => `${v} km` },
  });
  const drawn = c.chart;
  expect(rangeOf(el)).toEqual(['20 km', '20 km to 40 km', '40 km']);
  c.update({ xAxis: { format: v => `${v} t`, valueFormat: v => `${v} m` } });
  expect(rangeOf(el)).toEqual(['20 m', '20 m to 40 m', '40 m']);
  c.update({ xAxis: { valueFormat: { style: 'unit', unit: 'liter' } } });
  expect(rangeOf(el)[0]).toBe('20 L');
  c.update({ xAxis: { format: v => `${v} t` } });
  expect(rangeOf(el)[0]).toBe('20 t');
  const x = { format: (v: number) => `${v} t` };
  for (const unit of ['km', 'm']) {
    c.update({ xAxis: { ...x, valueFormat: (v: number) => `${v} ${unit}` } });
    expect(rangeOf(el)[0]).toBe(`20 ${unit}`);
  }
  expect(c.chart).toBe(drawn);
  const counted = host();
  histogramChart(counted, {
    ...ROOMY,
    data: [0, 1, 2, 10],
    navigator: true,
    view: { x: [2, 4] },
    xAxis: { valueFormat: v => `${v} s` },
  });
  expect(rangeOf(counted)[0]).toBe('2 s');
});

test('xAxis.valueFormat writes dates as it gives them, both ends alike too, and bars are read by their names', () => {
  const xAxis = { valueFormat: () => 'January' };
  const days = Array.from({ length: 31 }, (_, i) => ({ d: new Date(Date.UTC(2026, 0, i + 1)), v: i }));
  const [dates, names] = [host(), host()];
  const view = { x: [Date.UTC(2026, 0, 5), Date.UTC(2026, 0, 9)] as [number, number] };
  lineChart(dates, { ...ROOMY, data: days, x: 'd', y: 'v', navigator: true, view, xAxis });
  expect(rangeOf(dates)).toEqual(['January', 'January', 'January']);
  barChart(names, { ...bars, navigator: true, xAxis });
  expect(rangeOf(names)).toEqual(['a', 'a to b', 'b']);
});

test('a sparkline takes a navigator where it has the room, from edge to edge', () => {
  const [tall, low] = [host(), host()];
  lineChart(tall, { ...props, height: 160, sparkline: true, navigator: { height: 24 } });
  lineChart(low, { ...props, height: 48, sparkline: true, navigator: { height: 24 } });
  expect(stripOf(tall)!.getBoundingClientRect().width).toBeGreaterThan(380);
  expect(inked(stripOf(tall)!)).toBe(true);
  expect(stripOf(low)).toBeUndefined();
});

test('without OffscreenCanvas a chart draws its strip', () => {
  vi.stubGlobal('OffscreenCanvas', undefined);
  onTestFinished(() => void vi.unstubAllGlobals());
  const el = host();
  lineChart(el, { ...props, animate: true, navigator: true });
  expect(inked(stripOf(el)!)).toBe(true);
});

test('mount() takes navigator, one in use replaces it, and a frame without axes throws', () => {
  const given = {
    ...ROOMY,
    x: time({ label: '' }),
    y: { domain: [0, 1] as [number, number], label: '' },
    marks: [line({ x: [0, 1, 2], y: [0.2, 0.5, 0.8], color: 'red' })],
  };
  const el = host();
  const c = mount(el, { ...given, navigator: { height: 30 } });
  expect(stripOf(el)!.style.height).toBe('30px');
  expect(() => c.update({ frame: 'polar' })).toThrow("mount: navigator: needs frame 'axes'");
  c.update({ navigator: false });
  expect(stripOf(el)).toBeUndefined();
  const own = host();
  mount(own, { ...given, navigator: true, use: [navigator({ height: 50 })] });
  expect(stripOf(own)!.style.height).toBe('50px');
  expect(rangeOf(own)).toHaveLength(3);
});

test.each(['lineChart', 'mount'] as const)(
  'the PNG of %s with a navigator has the notes of the chart without one',
  async kind => {
    const list = [
      { x: 50, y: 5, text: 'Peak', ring: true, leader: true },
      { x: 20, y: 8, text: 'W'.repeat(80), ring: true },
    ];
    const marks = [line({ x: [0, 100], y: [0, 9], color: 'red' })];
    const draw = (theme: typeof light, strip: boolean) => {
      const el = host();
      const given = { theme, notes: list, navigator: strip };
      const chart =
        kind === 'mount' ? mount(el, { ...ROOMY, marks, ...given }) : lineChart(el, { ...props, ...given });
      return { el, chart };
    };
    for (const theme of [light, dark])
      for (const scale of [1, 2.5]) {
        const [on, off] = [draw(theme, true), draw(theme, false)];
        const before = on.el.innerHTML;
        const [got, want] = [
          await decode(await toBlob(on.chart, { scale })),
          await decode(await toBlob(off.chart, { scale })),
        ];
        expect(got.all.length).toBe(want.all.length);
        expect(got.all.every((v, i) => v === want.all[i])).toBe(true);
        expect(on.el.innerHTML).toBe(before);
      }
  },
);

test.each([1, 2])('the notes prop of mount() updated from paint %i of a PNG is in it', async paint => {
  const taken = async (first: string, then?: string) => {
    let at = -Infinity;
    const el = host();
    const listed = (text: string) => [{ x: 50, y: 5, text, ring: true }];
    const under = line({ x: [0, 100], y: [0, 9], color: 'red' });
    const acting: Mark = {
      ...under,
      prepare: (...given) => {
        const made = under.prepare(...given);
        return {
          ...made,
          paint: (...how) => {
            if (++at === paint) chart.update({ notes: listed(then!) });
            made.paint(...how);
          },
        };
      },
    };
    const chart = mount(el, { ...ROOMY, marks: [acting], notes: listed(first), navigator: true });
    if (then) at = 0;
    return { png: await decode(await toBlob(chart, { scale: 1 })), text: el.textContent };
  };
  const [got, want] = [await taken('Before', 'After'), await taken('After')];
  expect(got.png.all.every((v, i) => v === want.png.all[i])).toBe(true);
  expect(got.text).toBe(want.text);
  expect(got.text).toContain('After');
});
