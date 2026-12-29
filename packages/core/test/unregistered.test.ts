import { afterEach, expect, onTestFinished, test, vi } from 'vitest';

import {
  areaChart,
  barChart,
  comboChart,
  heatmapChart,
  lineChart,
  mount,
  mountBare,
  pieChart,
} from '../src/charts/index.js';
import { define } from '../src/element/index.js';
import type { Geometry, geometryOf as GeometryOf } from '../src/geometry.js';
import { line, linked, loupe, navigator, onLayout, plot, sync, time } from '../src/index.js';
import type { Hover, Layout } from '../src/types.js';
import { host, hover, loupeBox, nextFrame, shows, stripOf, tipBoxOf, wheel } from './helpers.js';
import { groupOf, keys } from './keyboard.js';

// This file never imports '../src/loupe.js' or '../src/navigator.js', and '../src/endText.js', '../src/geometry.js' and '../src/syncing.js' only in its last tests, so the easy charts find none registered.

afterEach(() => {
  vi.restoreAllMocks();
});

const spyErrors = () => vi.spyOn(console, 'error').mockImplementation(() => {});
const CORNER = { size: [60, 40], place: 'top-left' } as const;
const ROOMY = { width: 400, height: 300, animate: false };
const data = [
  { x: 'a', v: 2 },
  { x: 'b', v: 8 },
];
const told = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(([m]) => String(m).includes("loupe needs import 'swiftplot/loupe'")).length;

test('loupe: true without swiftplot/loupe tells it once a chart and shows the tooltip with no loupe', async () => {
  const error = spyErrors();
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
  spyErrors();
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
  const error = spyErrors();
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
  const error = spyErrors();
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
  const error = spyErrors();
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
  const error = spyErrors();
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

const UNLINKED =
  "sync needs import 'swiftplot/sync' in the app (two copies of swiftplot also cause this); drawn unlinked";
const DAYS = [1, 2, 3, 4, 5].map(v => ({ d: `2024-01-0${v}`, v }));
const days = { data: DAYS, x: 'd' as const, y: 'v' as const, ...ROOMY };
const TIP = { mode: 'x', title: String, value: String } as const;

const DOORS: [door: string, name: string, draw: (el: HTMLElement, own: object) => void][] = [
  ['lineChart()', 'lineChart', (el, own) => lineChart(el, { ...days, ...own })],
  ['mount()', 'mount', (el, own) => mount(el, { ...explicit(), ...own })],
  ['mountBare()', 'mountBare', (el, own) => mountBare(el, { ...explicit(), tooltip: TIP, ...own })],
  ['spec()', 'lineChart', (el, own) => plot(el, lineChart.spec({ ...days, ...own }))],
  [
    '<swift-plot>',
    'lineChart',
    (el, own) => {
      define({ line: lineChart });
      const child = el.appendChild(document.createElement('swift-plot'));
      child.style.cssText = 'display:block;width:400px;height:300px';
      child.spec = { chart: 'line', props: { ...days, ...own } };
    },
  ],
];
const rootOf = (el: HTMLElement) => el.querySelector('swift-plot')?.shadowRoot?.querySelector('div') ?? el;

test.each(DOORS)(
  'sync without swiftplot/sync on %s is told once and draws a chart that shares no pointer',
  (_, name, draw) => {
    const error = spyErrors();
    const [a, b] = [host(), host()];
    for (const el of [a, b]) draw(el, { sync: 'apart' });
    expect(error.mock.calls).toEqual([[`${name}: ${UNLINKED}`], [`${name}: ${UNLINKED}`]]);
    hover(rootOf(a), 200, 150);
    expect([a, b].map(el => shows(tipBoxOf(rootOf(el))))).toEqual([true, false]);
  },
);

test.each(DOORS.filter(([door]) => door !== 'mountBare()'))(
  'navigator without swiftplot/navigator on %s is told once and draws the chart without a strip',
  (_, name, draw) => {
    const error = spyErrors();
    const el = host();
    draw(el, { navigator: true });
    expect(error.mock.calls).toEqual([
      [
        `${name}: navigator needs import 'swiftplot/navigator' in the app (two copies of swiftplot also cause this); drawn without it`,
      ],
    ]);
    expect(rootOf(el).querySelector('canvas')).not.toBeNull();
    expect(stripOf(rootOf(el))).toBeUndefined();
  },
);

test('without swiftplot/navigator the prop is told once a chart, its own checks still throw, and a navigator() in use needs no import', () => {
  const error = spyErrors();
  const chart = lineChart(host(), { ...days, navigator: true });
  chart.update({ navigator: { height: 50 } });
  chart.update({ navigator: false });
  chart.update({ navigator: true });
  expect(error).toHaveBeenCalledTimes(1);
  expect(() => chart.update({ navigator: 1 } as never)).toThrow(
    'lineChart: navigator takes true, false or an object',
  );
  const lying = { data, x: 'x', y: 'v', ...ROOMY, horizontal: true, navigator: true } as const;
  expect(() => barChart(host(), lying)).toThrow('navigator does not apply to horizontal bars');
  const el = host();
  mount(el, { ...explicit(), navigator: true, use: [navigator()] });
  expect(stripOf(el)).toBeDefined();
  expect(error).toHaveBeenCalledTimes(1);
});

const YEARS = [1950, 1986, 2022].map((x, i) => ({ x, a: 1 + i, b: 9 - i }));
const years = { data: YEARS, x: 'x', y: ['a', 'b'], ...ROOMY } as const;
const UNWRITTEN =
  "text needs import 'swiftplot/text' in the app (two copies of swiftplot also cause this); drawn without it";

test.each(DOORS.filter(([, name]) => name === 'lineChart'))(
  'text without swiftplot/text on %s is told once and draws the chart as if it were left out, its legend and its axis included',
  (_, name, draw) => {
    const error = spyErrors();
    const [el, plain] = [host(), host()];
    const told: Layout[] = [];
    const onLayout = (l: Layout) => void told.push(l);
    draw(el, { ...years, text: true, onLayout });
    draw(plain, { ...years, onLayout });
    expect(error.mock.calls).toEqual([[`${name}: ${UNWRITTEN}`]]);
    const [a, b] = [el, plain].map(e => rootOf(e));
    expect(a!.textContent).toBe(b!.textContent);
    expect(a!.querySelectorAll('[role=button]')).toHaveLength(2);
    expect(told[0]!.x).toEqual(told[1]!.x);
    expect(told[0]!.margin).toEqual(told[1]!.margin);
  },
);

test('without swiftplot/text the prop is told once a chart that draws, only a value of a wrong type throws, and one that writes nothing tells nothing', () => {
  const error = spyErrors();
  for (const [name, chart] of [
    ['lineChart', lineChart],
    ['areaChart', areaChart],
  ] as const) {
    error.mockClear();
    const draw = chart as unknown as typeof lineChart;
    const c = draw(host(), { ...years, text: false });
    for (const text of [undefined, null, { show: false }]) c.update({ text } as never);
    expect(error).not.toHaveBeenCalled();
    for (const text of [0, () => '']) {
      const wrong = `${name}: text takes true, false, 'name', 'value', a list of them or { show, format }`;
      expect(() => c.update({ text } as never)).toThrow(wrong);
      expect(() => draw.spec({ ...years, text } as never)).toThrow(wrong);
    }
    expect(() => draw(host(), { ...years, text: true, points: 'x' } as never)).toThrow('points takes');
    expect(error).not.toHaveBeenCalled();
    const { chart: was } = c;
    for (const text of [true, 'name', false, { format: String }]) c.update({ text } as never);
    expect(error.mock.calls).toEqual([[`${name}: ${UNWRITTEN}`]]);
    expect(c.chart).toBe(was);
    for (const text of ['', []]) {
      error.mockClear();
      const el = host();
      draw(el, { ...years, text } as never);
      expect(error.mock.calls, JSON.stringify(text)).toEqual([[`${name}: ${UNWRITTEN}`]]);
      expect(el.querySelectorAll('[role=button]')).toHaveLength(2);
      const later = draw(host(), years);
      later.update({ text } as never);
      expect(error, JSON.stringify(text)).toHaveBeenCalledTimes(2);
    }
  }
});

test('sync without swiftplot/sync is told once a chart, given at first or later, and not where it is left out', () => {
  const error = spyErrors();
  const chart = lineChart(host(), days);
  chart.update({ sync: undefined });
  chart.update({ sync: null } as never);
  lineChart.spec(days);
  expect(error).not.toHaveBeenCalled();
  const drawn = chart.chart;
  chart.update({ sync: 'apart' });
  chart.update({ sync: undefined });
  chart.update({ sync: { key: sync(), view: true } });
  expect(chart.chart).toBe(drawn);
  chart.update({ tooltip: false });
  expect(error).toHaveBeenCalledTimes(1);
});

test('without swiftplot/sync a sync the chart refuses throws its own error and tells nothing', () => {
  const error = spyErrors();
  const shape = 'sync takes a string, a link from sync() or { key, view }';
  const none = 'sync does not apply, as there is no x axis';
  const by = { key: 'apart', by: Number };
  const wrong = (own: object) => own as never;
  expect(() => lineChart(host(), wrong({ ...days, sync: 1 }))).toThrow(`lineChart: ${shape}`);
  expect(() => lineChart.spec(wrong({ ...days, sync: { view: true } }))).toThrow(`lineChart: ${shape}`);
  expect(() => lineChart(host(), wrong({ ...days, sync: by }))).toThrow('by is an option of sync()');
  expect(() => mount(host(), wrong({ ...explicit(), sync: 1 }))).toThrow(`mount: ${shape}`);
  expect(() => mount(host(), { ...explicit(), frame: 'polar', sync: 'apart' })).toThrow(`mount: ${none}`);
  expect(() => pieChart(host(), wrong({ data: [1, 2], ...ROOMY, sync: 'apart' }))).toThrow(
    `pieChart: ${none}`,
  );
  expect(() => pieChart.spec(wrong({ data: [1, 2], sync: 'apart' }))).toThrow(`pieChart: ${none}`);
  const chart = lineChart(host(), days);
  expect(() => chart.update(wrong({ sync: 1 }))).toThrow(`lineChart: ${shape}`);
  expect(() => chart.update(wrong({ sync: 'apart', grid: 'z' }))).toThrow('grid takes');
  expect(error).not.toHaveBeenCalled();
});

test('linked() in use needs no swiftplot/sync', () => {
  const error = spyErrors();
  const [a, b] = [host(), host()];
  for (const el of [a, b]) mount(el, { ...explicit(), use: [linked('own')] });
  hover(a, 200, 150);
  expect(shows(tipBoxOf(b))).toBe(true);
  expect(error).not.toHaveBeenCalled();
});

// The rest are last, as each import stays for the rest of the file.
test('swiftplot/text loaded after a chart gives it its names at the next update that builds it', async () => {
  const error = spyErrors();
  const el = host();
  el.style.fontFamily = 'system-ui,sans-serif';
  const c = lineChart(el, { ...years, width: 600, text: true });
  const entries = () => [...el.querySelectorAll('[role=button]')].map(e => e.textContent);
  expect(entries()).toEqual(['a', 'b']);
  await import('../src/endText.js');
  c.update({ text: { show: ['name', 'value'] } });
  expect(entries()).toEqual(['a 3', 'b 7']);
  expect(error).toHaveBeenCalledTimes(1);
});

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

test('swiftplot/sync loaded after the charts links each at its next update, telling the window to the new onViewChange alone', async () => {
  const error = spyErrors();
  const shared = { ...days, zoom: true, sync: { key: sync(), view: true } };
  const late = (own: object = {}) => {
    const el = host();
    const old = vi.fn();
    return { el, old, c: lineChart(el, { ...shared, onViewChange: old, ...own }) };
  };
  const [a, still, called, remade, held] = [
    late(),
    late(),
    late(),
    late(),
    late({ view: { x: [Date.UTC(2024, 0, 2), Date.UTC(2024, 0, 3)] } }),
  ];
  const own = host();
  const both = mount(own, { ...explicit(), use: [linked('own')], sync: 'late' });
  const peer = host();
  mount(peer, { ...explicit(), use: [linked('own')] });
  expect(error).toHaveBeenCalledTimes(6);
  await import('../src/syncing.js');

  const kept = a.c.chart;
  a.c.update({});
  expect(a.c.chart).toBe(kept);
  wheel(a.el, 200, 150, -300, { ctrlKey: true });
  await nextFrame();
  const { x } = a.old.mock.lastCall![0];
  expect(still.old).not.toHaveBeenCalled();

  for (const [{ c, old }, more] of [
    [called, {}],
    [remade, { tooltip: false }],
    [held, {}],
  ] as const) {
    const fresh = vi.fn();
    c.update({ onViewChange: fresh, ...more });
    expect(fresh.mock.calls.map(([v]) => v.x)).toEqual([x]);
    expect(old).not.toHaveBeenCalled();
  }

  still.c.update({});
  expect(still.old.mock.calls.map(([v]) => v.x)).toEqual([x]);
  hover(a.el, 200, 150);
  expect([still, called].map(({ el }) => shows(tipBoxOf(el)))).toEqual([true, true]);

  for (let i = 0; i < 2; i++) {
    expect(() => both.update({ height: 200 + i })).toThrow('linked: one per chart');
    hover(own, 200, 125);
    expect([own, peer].map(el => shows(tipBoxOf(el)))).toEqual([true, true]);
  }
  both.update({ sync: undefined, height: 250 });
  hover(own, 200, 125);
  expect(shows(tipBoxOf(own))).toBe(true);
  expect(error).toHaveBeenCalledTimes(6);
});
