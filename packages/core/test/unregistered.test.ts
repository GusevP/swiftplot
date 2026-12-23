import { afterEach, expect, onTestFinished, test, vi } from 'vitest';

import { barChart, comboChart, heatmapChart, lineChart, mount, pieChart } from '../src/charts/index.js';
import type { Geometry, geometryOf as GeometryOf } from '../src/geometry.js';
import { line, loupe, onLayout, time } from '../src/index.js';
import type { Hover, Layout } from '../src/types.js';
import { host, hover, loupeBox, shows, tipBoxOf } from './helpers.js';
import { groupOf, keys } from './keyboard.js';

// This file never imports '../src/loupe.js', and '../src/geometry.js' only in its last test, so the easy charts find neither registered.

afterEach(() => {
  vi.restoreAllMocks();
});

const CORNER = { size: [60, 40], place: 'top-left' } as const;
const ROOMY = { width: 400, height: 300, animate: false };
const data = [
  { x: 'a', v: 2 },
  { x: 'b', v: 8 },
];
const told = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([m]) => String(m).includes("loupe needs import 'swiftplot/loupe'")).length;

test('loupe: true without swiftplot/loupe tells it once a chart and shows the tooltip with no loupe', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const el = host();
  const c = lineChart(el, { data, x: 'x', y: 'v', ...ROOMY, loupe: true });
  expect(error).toHaveBeenCalledTimes(1);
  expect(error.mock.calls[0]![0]).toBe(
    "lineChart: loupe needs import 'swiftplot/loupe' in the app (two copies of swiftplot also cause this); drawn without it",
  );
  c.update({ loupe: CORNER });
  c.update({ loupe: false });
  c.update({ loupe: true });
  expect(error).toHaveBeenCalledTimes(1);
  groupOf(el).focus();
  await keys('{End}');
  expect(shows(tipBoxOf(el))).toBe(true);
  expect(loupeBox(el)).toBeUndefined();
  lineChart(host(), { data, x: 'x', y: 'v', ...ROOMY, loupe: true });
  expect(error).toHaveBeenCalledTimes(2);
  lineChart(host(), { data, x: 'x', y: 'v', ...ROOMY, loupe: false });
  expect(error).toHaveBeenCalledTimes(2);
});

test("without swiftplot/loupe the prop's own checks still throw", () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const props = { data, x: 'x', y: 'v', ...ROOMY };
  expect(() => lineChart(host(), { ...props, loupe: 'x' } as never)).toThrow(
    'lineChart: loupe takes true, false or an object',
  );
  expect(() => lineChart(host(), { ...props, loupe: { mode: 'x' } } as never)).toThrow(
    "lineChart: loupe: mode does not apply, as the tooltip's text gives it",
  );
  expect(() => mount(host(), { ...props, marks: [], loupe: 1 } as never)).toThrow(
    'mount: loupe takes true, false or an object',
  );
  expect(() => lineChart(host(), { ...props, loupe: null } as never)).not.toThrow();
  const c = lineChart(host(), { ...props, loupe: true } as never);
  expect(() => c.update({ loupe: 1 } as never)).toThrow('lineChart: loupe takes true, false or an object');
});

test('without swiftplot/loupe a loupe the chart refuses throws its own error and tells nothing', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => pieChart(host(), { data, label: 'x', value: 'v', ...ROOMY, loupe: true } as never)).toThrow(
    'pieChart: loupe does not apply, as there are no axes',
  );
  expect(() => mount(host(), { ...explicit(), frame: 'polar', loupe: true } as never)).toThrow(
    "mount: loupe: needs frame 'axes'",
  );
  expect(told(error)).toBe(0);
});

const explicit = () => ({
  ...ROOMY,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  x: time({ label: '' }),
  y: { domain: [0, 1] as [number, number], label: '' },
  marks: [line({ key: 'a', label: 'a', x: [0, 1, 2], y: [0.5, 0.5, 0.5], color: 'red', width: 4 })],
});

test('mount() tells a loupe without swiftplot/loupe, unless the app brings loupe() in use, which shows', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const brought = host();
  mount(brought, { ...explicit(), loupe: true, use: [loupe(CORNER)] });
  expect(told(error)).toBe(0);
  hover(brought, 200, 150);
  expect(shows(loupeBox(brought))).toBe(true);
  const asked = host();
  mount(asked, { ...explicit(), loupe: CORNER });
  expect(told(error)).toBe(1);
  hover(asked, 200, 150);
  expect(shows(tipBoxOf(asked))).toBe(true);
  expect(loupeBox(asked)).toBeUndefined();
});

test("onGeometry without swiftplot/geometry tells it once a chart, set at first or later, and a wrapper's own never", () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const onGeometry = vi.fn();
  const c = barChart(host(), { data, x: 'x', y: 'v', ...ROOMY, onGeometry });
  expect(error.mock.calls).toEqual([
    [
      "barChart: onGeometry needs import 'swiftplot/geometry' in the app (two copies of swiftplot also cause this); it is never called",
    ],
  ]);
  c.update({ onGeometry: undefined });
  c.update({ onGeometry, data: [{ x: 'a', v: 1 }] });
  expect(error).toHaveBeenCalledTimes(1);
  const later = mount(host(), explicit());
  later.update({ onOverlayGeometry() {} } as never);
  expect(error).toHaveBeenCalledTimes(1);
  later.update({ onGeometry });
  expect(error).toHaveBeenCalledTimes(2);
  expect(barChart.spec({ data, x: 'x', y: 'v', onGeometry }).marks).toHaveLength(1);
  expect(error).toHaveBeenCalledTimes(3);
  expect(onGeometry).not.toHaveBeenCalled();
});

test('onGeometry without swiftplot/geometry tells nothing on a chart without axes, until it has some', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const onGeometry = vi.fn();
  pieChart(host(), { data: [1, 2], ...ROOMY, onGeometry }).update({ data: [2, 1] });
  pieChart.spec({ data: [1, 2], onGeometry });
  const chart = mount(host(), { ...explicit(), frame: 'polar', marks: [], onGeometry });
  expect(error).not.toHaveBeenCalled();
  chart.update({ frame: 'axes' });
  expect(error).toHaveBeenCalledTimes(1);
});

test('without swiftplot/geometry a heatmapChart() makes no list of its rows, and finds the row of a hit in the columns as they are then', () => {
  const N = 1234;
  const lists: unknown[] = [];
  vi.stubGlobal(
    'Int32Array',
    new Proxy(Int32Array, { construct: (of, args) => (lists.push(args[0]), Reflect.construct(of, args)) }),
  );
  onTestFinished(() => void vi.unstubAllGlobals());
  const d = Float64Array.from({ length: N }, (_, i) => i % 2);
  const data = { d, h: new Float64Array(N), v: Float64Array.from({ length: N }, (_, i) => i) };
  const sources: unknown[] = [];
  const el = host();
  const margin = { top: 10, right: 10, bottom: 20, left: 30 };
  const onHover = (at: Hover | null) => void sources.push(at?.hit?.source);
  heatmapChart(el, { data, x: 'd', y: 'h', value: 'v', ...ROOMY, margin, onHover } as never);
  expect(lists.length).toBeGreaterThan(0);
  expect(lists).not.toContain(N);
  d.reverse();
  hover(el, 100, 100);
  hover(el, 300, 100);
  expect(sources).toEqual([N - 1, N - 2]);
});

/** Running totals of bars, with a row left out for having no x. */
const RUNNING = {
  data: [
    { k: 'a', v: 2 },
    { k: null, v: 1 },
    { k: 'b', v: 8 },
  ],
  x: 'k',
  bars: 'v',
  cumulative: true,
};

test('without swiftplot/geometry the bars of a cumulative comboChart() with a row left out draw and give their row in the data', () => {
  const el = host();
  const sources: unknown[] = [];
  const onHover = (at: Hover | null) => void sources.push(at?.hit?.source);
  const margin = { top: 0, right: 0, bottom: 0, left: 0 };
  comboChart(el, { ...RUNNING, ...ROOMY, margin, onHover } as never).update({ width: 300 });
  hover(el, 75, 295);
  hover(el, 225, 295);
  expect(sources).toEqual([0, 2]);
});

// Last, as the import stays for the rest of the file.
test('swiftplot/geometry loaded after a chart gives it geometryOf() from an update of onGeometry alone, and at each draw also to an onLayout in use', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const chart = barChart(el, { data, x: 'x', y: 'v', animate: false });
  let read: typeof GeometryOf | undefined;
  const early = ['resize', 'update', 'resize', 'update'].map((first, i) => {
    const el = host();
    el.style.cssText = 'width:300px;height:200px';
    el.dataset.first = first;
    const seen: [Layout, Geometry | undefined][] = [];
    const heard = (l: Layout) => void seen.push([l, read?.(chart)]);
    const { width: _w, height: _h, margin: _m, ...own } = explicit();
    const chart: ReturnType<typeof mount> = mount(
      el,
      i < 2
        ? { ...own, use: [onLayout(heard)] }
        : barChart.spec({ data, x: 'x', y: 'v', animate: false, onLayout: heard }),
    );
    expect(seen).toHaveLength(1);
    return { el, chart, seen };
  });
  const combo = comboChart(host(), { ...RUNNING, ...ROOMY } as never);
  const { geometryOf } = await import('../src/geometry.js');
  read = geometryOf;
  combo.update({ width: 300 });
  expect(
    geometryOf(combo)!
      .items()
      .map(i => [i.row, i.value]),
  ).toEqual([
    [0, 2],
    [2, 8],
  ]);
  expect(geometryOf(combo)!.keysOf(1)).toEqual([]);
  const got: unknown[][] = [];
  const canvas = el.querySelector('canvas');
  chart.update({ onGeometry: g => got.push([g, geometryOf(chart)]) });
  expect(got).toHaveLength(1);
  el.style.width = '400px';
  await expect.poll(() => got.length).toBe(2);
  expect(el.querySelector('canvas')).toBe(canvas);
  for (const [told, read] of got) {
    expect(told).toBeDefined();
    expect(read).toBe(told);
  }
  expect(geometryOf(chart)).toBe(got[1]![0]);

  for (const { el, chart, seen } of early) {
    const matches = async (n: number) => {
      await expect.poll(() => seen.length).toBe(n);
      const [{ width, height, margin: m }, geometry] = seen[n - 1]!;
      expect(geometry?.plot).toEqual({ x1: m.left, x2: width - m.right, y1: m.top, y2: height - m.bottom });
      expect(geometryOf(chart)).toBe(geometry);
    };
    const resize = (width: number) => void (el.style.width = `${width}px`);
    const steps = [() => resize(250), () => chart.update({ margin: { left: 60 } })];
    if (el.dataset.first === 'update') steps.reverse();
    steps[0]!();
    await matches(2);
    steps[1]!();
    await matches(3);
    resize(0);
    await expect.poll(() => geometryOf(chart)).toBeUndefined();
    resize(350);
    await matches(4);
  }
});
