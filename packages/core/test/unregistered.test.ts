import { expect, onTestFinished, test, vi } from 'vitest';

import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  heatmapChart,
  histogramChart,
  lineChart,
  mount,
  mountBare,
  pieChart,
  radarChart,
  sankeyChart,
  scatterChart,
  treemapChart,
} from '../src/charts/index.js';
import { define } from '../src/element/index.js';
import type { Geometry, geometryOf as GeometryOf } from '../src/geometry.js';
import {
  line,
  linked,
  loupe,
  navigator,
  notes as notesIn,
  onLayout,
  plot,
  sync,
  time,
} from '../src/index.js';
import { captures } from '../src/chart.js';
import type { Hover, Internals, Layout } from '../src/types.js';
import {
  entriesOf,
  host,
  hover,
  loupeBox,
  nextFrame,
  shows,
  stripOf,
  tipBoxOf,
  uiHost,
  wheel,
} from './helpers.js';

// This file never imports '../src/loupe.js' or '../src/navigator.js', and '../src/endText.js', '../src/geometry.js', '../src/syncing.js' and '../src/notes.js' only in its last tests, so the easy charts find none registered.

const CORNER = { size: [60, 40], place: 'top-left' } as const;
const ROOMY = { width: 400, height: 300, animate: false };
const data = [
  { x: 'a', v: 2 },
  { x: 'b', v: 8 },
];
const refusal = (name: string, prop: string, entry = prop) =>
  `${name}: ${prop} needs import 'swiftplot/${entry}' in the app (two copies of swiftplot also cause this)`;
const messageOf = (run: () => void) => {
  try {
    run();
  } catch (e) {
    return (e as Error).message;
  }
  return undefined;
};

test("without its import a prop's own checks come first", () => {
  const props = { data, x: 'x', y: 'v', ...ROOMY } as const;
  for (const prop of ['loupe', 'navigator']) {
    const wrong = `${prop} takes true, false or an object`;
    expect(() => lineChart(host(), { ...props, [prop]: 'x' })).toThrow(`lineChart: ${wrong}`);
    expect(() => mount(host(), { ...explicit(), [prop]: 1 })).toThrow(`mount: ${wrong}`);
    const c = lineChart(host(), props);
    expect(() => c.update({ [prop]: 1 })).toThrow(`lineChart: ${wrong}`);
  }
  expect(() => lineChart(host(), { ...props, loupe: { mode: 'x' } } as never)).toThrow(
    "lineChart: loupe: mode does not apply, as the tooltip's text gives it",
  );
  const lying = { ...props, horizontal: true, navigator: true } as const;
  expect(() => barChart(host(), lying)).toThrow('navigator does not apply to horizontal bars');
});

test('without the imports a chart without axes keeps its own errors, and takes an onGeometry until it has some', () => {
  const pie = { data, label: 'x', value: 'v', ...ROOMY };
  const polar = { ...explicit(), frame: 'polar' as const, marks: [] };
  for (const prop of ['loupe', 'navigator']) {
    expect(() => pieChart(host(), { ...pie, [prop]: true } as never)).toThrow(
      `pieChart: ${prop} does not apply, as there are no axes`,
    );
    expect(() => mount(host(), { ...polar, [prop]: true })).toThrow(`mount: ${prop}: needs frame 'axes'`);
  }
  const onGeometry = vi.fn();
  pieChart(host(), { data: [1, 2], ...ROOMY, onGeometry }).update({ data: [2, 1] });
  pieChart.spec({ data: [1, 2], onGeometry });
  const onLayout = vi.fn();
  const c = mount(host(), { ...polar, onGeometry, onLayout });
  const { chart } = c;
  expect(messageOf(() => c.update({ frame: 'axes' }))).toBe(refusal('mount', 'onGeometry', 'geometry'));
  expect(c.chart).toBe(chart);
  c.update({ width: 300 });
  expect(onLayout.mock.lastCall![0]).toMatchObject({ frame: 'polar', width: 300 });
  c.update({ frame: 'axes', onGeometry: undefined });
  expect(onLayout.mock.lastCall![0]).toMatchObject({ frame: 'axes' });
  expect(onGeometry).not.toHaveBeenCalled();
});

test('without the imports a chart with no data yet draws its empty state with a loupe or a navigator it can never take, and names the import of one it can', () => {
  const both = ['loupe', 'navigator'] as const;
  const rows = [{ k: 'a', to: 'b', v: 2 }];
  for (const [name, chart, own, never] of [
    ['pieChart', pieChart, { data: rows, label: 'k', value: 'v' }, both],
    ['radarChart', radarChart, { data: rows, x: 'k', y: 'v' }, both],
    ['sankeyChart', sankeyChart, { data: rows, source: 'k', target: 'to', value: 'v' }, both],
    ['treemapChart', treemapChart, { data: { name: 'a', value: 2 } }, both],
    ['heatmapChart', heatmapChart, { data: rows, x: 'k', y: 'to', value: 'v' }, ['navigator']],
    ['boxPlotChart', boxPlotChart, { data: rows, x: 'k', y: 'v' }, ['navigator']],
    ['lineChart', lineChart, { data: rows, x: 'k', y: 'v' }, []],
  ] as const) {
    const draw = chart as unknown as typeof lineChart;
    for (const prop of both) {
      const el = host();
      const empty = { ...ROOMY, data: [], empty: 'None', [prop]: true };
      if (!(never as readonly string[]).includes(prop)) {
        expect(messageOf(() => draw(el, empty))).toBe(refusal(name, prop));
        continue;
      }
      const c = draw(el, empty);
      expect(el.querySelector('canvas'), `${name} ${prop}`).not.toBeNull();
      expect(() => draw.spec(empty)).not.toThrow();
      expect(() => c.update(own as never)).toThrow(`${name}: ${prop} does not apply`);
    }
  }
});

const explicit = () => ({
  ...ROOMY,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  x: time({ label: '' }),
  y: { domain: [0, 1] as [number, number], label: '' },
  marks: [line({ key: 'a', label: 'a', x: [0, 1, 2], y: [0.5, 0.5, 0.5], color: 'red', width: 4 })],
});

test('a feature in use needs no import, but the prop beside it does', () => {
  const noted = [{ x: 1, y: 0.2, text: 'Own' }];
  for (const [prop, given, feature, find] of [
    ['loupe', true, () => loupe(CORNER), (el: HTMLElement) => shows(loupeBox(el))],
    ['navigator', true, () => navigator(), (el: HTMLElement) => !!stripOf(el)],
    ['notes', noted, () => notesIn(noted), (el: HTMLElement) => el.textContent!.includes('Own')],
  ] as const) {
    const el = host();
    mount(el, { ...explicit(), use: [feature()] });
    hover(el, 200, 150);
    expect(find(el), prop).toBe(true);
    expect(messageOf(() => mount(host(), { ...explicit(), [prop]: given, use: [feature()] }))).toBe(
      refusal('mount', prop),
    );
  }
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
      let failed: ErrorEvent | undefined;
      child.addEventListener('swift-plot-error', e => (failed = e as ErrorEvent));
      child.spec = { chart: 'line', props: { ...days, ...own } };
      if (failed) throw failed.error;
    },
  ],
];
const rootOf = (el: HTMLElement) => el.querySelector('swift-plot')?.shadowRoot?.querySelector('div') ?? el;

const IMPORTED: [
  prop: string,
  entry: string,
  value: unknown,
  taken: (door: string, name: string) => boolean,
][] = [
  ['sync', 'sync', 'apart', () => true],
  ['onGeometry', 'geometry', () => {}, () => true],
  ['loupe', 'loupe', true, door => door !== 'mountBare()'],
  ['navigator', 'navigator', { height: 50 }, door => door !== 'mountBare()'],
  ['text', 'text', true, (_, name) => name === 'lineChart'],
  ['notes', 'notes', [], door => door !== 'mountBare()'],
  ['notes', 'notes', [{ x: Date.UTC(2024, 0, 2), y: 2, text: 'a' }], door => door !== 'mountBare()'],
];

test.each(
  IMPORTED.flatMap(([prop, entry, value, taken]) =>
    DOORS.filter(([door, name]) => taken(door, name)).map(
      ([door, name, draw]) => [prop, door, name, entry, value, draw] as const,
    ),
  ),
)(
  '%s without its import throws on %s, names the import and leaves nothing drawn',
  (prop, _, name, entry, value, draw) => {
    const el = host();
    expect(messageOf(() => draw(el, { [prop]: value }))).toBe(refusal(name, prop, entry));
    expect(rootOf(el).childElementCount).toBe(el.querySelector('swift-plot') ? 1 : 0);
    expect(rootOf(el).querySelector('canvas')).toBeNull();
    const drawn = host();
    draw(drawn, { [prop]: null });
    expect(rootOf(drawn).querySelector('canvas')).not.toBeNull();
  },
);

test.each(IMPORTED)(
  '%s given to an update without its import throws and leaves the chart as it was, and the next right update works',
  (prop, entry, value, taken) => {
    const onLayout = vi.fn();
    const charts = [
      ['lineChart()', 'lineChart', lineChart(host(), { ...days, onLayout })],
      ['mount()', 'mount', mount(host(), { ...explicit(), onLayout })],
      ['mountBare()', 'mountBare', mountBare(host(), { ...explicit(), onLayout })],
    ] as const;
    for (const [door, name, c] of charts) {
      if (!taken(door, name)) continue;
      const { chart } = c;
      onLayout.mockClear();
      const update = (p: object) => c.update(p as never);
      for (const more of [{}, { margin: { left: 99 } }])
        expect(messageOf(() => update({ [prop]: value, ...more }))).toBe(refusal(name, prop, entry));
      expect(c.chart).toBe(chart);
      expect(onLayout).not.toHaveBeenCalled();
      for (const none of [null, undefined]) update({ [prop]: none });
      update({ margin: { left: 77 } });
      expect(onLayout.mock.lastCall![0].margin.left).toBe(77);
      expect(c.chart).toBe(chart);
    }
  },
);

test('false asks for no loupe, no navigator and no text, so it needs no import, and stays a wrong sync', () => {
  for (const own of [
    { loupe: false },
    { navigator: false },
    { text: false },
    { text: { show: false } },
  ] as const)
    expect(() => lineChart(host(), { ...days, ...own }).update({ ...own, width: 300 })).not.toThrow();
  expect(() => mount(host(), { ...explicit(), loupe: false, navigator: false })).not.toThrow();
  expect(() => lineChart(host(), { ...days, sync: false } as never)).toThrow(
    'lineChart: sync takes a string',
  );
});

test("without swiftplot/geometry a wrapper's own onOverlayGeometry is taken and never called", () => {
  const onOverlayGeometry = vi.fn();
  mount(host(), explicit()).update({ onOverlayGeometry } as never);
  expect(onOverlayGeometry).not.toHaveBeenCalled();
});

test('a spec refused for its import keeps the last good chart of <swift-plot>, which takes the next', () => {
  define({ line: lineChart });
  const el = host().appendChild(document.createElement('swift-plot'));
  el.style.cssText = 'display:block;width:400px;height:300px';
  const errors: string[] = [];
  el.addEventListener('swift-plot-error', e => errors.push((e as ErrorEvent).message));
  const onLayout = vi.fn();
  const { width: _w, height: _h, ...own } = days;
  const show = (more: object) => (el.spec = { chart: 'line', props: { ...own, onLayout, ...more } });
  show({});
  const canvas = el.shadowRoot!.querySelector('canvas');
  for (const [prop, , value] of IMPORTED) show({ [prop]: value });
  expect(errors).toEqual(IMPORTED.map(([prop, entry]) => refusal('lineChart', prop, entry)));
  expect(el.shadowRoot!.querySelector('canvas')).toBe(canvas);
  show({ margin: { left: 77 } });
  expect(onLayout.mock.lastCall![0].margin.left).toBe(77);
  expect(errors).toHaveLength(IMPORTED.length);
});

const YEARS = [1950, 1986, 2022].map((x, i) => ({ x, a: 1 + i, b: 9 - i }));
const years = { data: YEARS, x: 'x', y: ['a', 'b'], ...ROOMY } as const;

test('without swiftplot/text a text of a wrong type and another wrong prop throw their own error, any other text names the import, and bars need none', () => {
  for (const [name, chart] of [
    ['lineChart', lineChart],
    ['areaChart', areaChart],
  ] as const) {
    const draw = chart as unknown as typeof lineChart;
    for (const text of [0, () => ''])
      expect(() => draw.spec({ ...years, text } as never)).toThrow(
        `${name}: text takes true, false, 'name', 'value', a list of them or { show, format }`,
      );
    expect(() => draw(host(), { ...years, text: true, points: 'x' } as never)).toThrow('points takes');
    for (const text of [true, 'name', '', [], { format: String }])
      expect(
        messageOf(() => draw(host(), { ...years, text } as never)),
        JSON.stringify(text),
      ).toBe(refusal(name, 'text'));
  }
  expect(() => barChart(host(), { data, x: 'x', y: 'v', ...ROOMY, text: true })).not.toThrow();
});

test('without swiftplot/sync a sync the chart refuses throws its own error', () => {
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
});

test('linked() in use needs no swiftplot/sync', () => {
  const [a, b] = [host(), host()];
  for (const el of [a, b]) mount(el, { ...explicit(), use: [linked('own')] });
  hover(a, 200, 150);
  expect(shows(tipBoxOf(b))).toBe(true);
});

// The rest are last, as each import stays for the rest of the file.
test('swiftplot/text loaded after a chart gives it its names from an update that sets the prop', async () => {
  const el = host();
  el.style.fontFamily = 'system-ui,sans-serif';
  const c = lineChart(el, { ...years, width: 600 });
  expect(() => c.update({ text: true })).toThrow(refusal('lineChart', 'text'));
  const entries = () => [...el.querySelectorAll('[role=button]')].map(e => e.textContent);
  expect(entries()).toEqual(['a', 'b']);
  await import('../src/endText.js');
  c.update({ text: { show: ['name', 'value'] } });
  expect(entries()).toEqual(['a 3', 'b 7']);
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

test('swiftplot/sync loaded after the charts links each at the update that sets the prop, telling the window to the new onViewChange alone', async () => {
  const linkedBy = { sync: { key: sync(), view: true } };
  const shared = { ...days, zoom: true };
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
  const both = mount(own, { ...explicit(), use: [linked('own')] });
  const peer = host();
  mount(peer, { ...explicit(), use: [linked('own')] });
  expect(() => a.c.update(linkedBy)).toThrow(refusal('lineChart', 'sync'));
  await import('../src/syncing.js');

  const kept = a.c.chart;
  a.c.update(linkedBy);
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
    c.update({ ...linkedBy, onViewChange: fresh, ...more });
    expect(fresh.mock.calls.map(([v]) => v.x)).toEqual([x]);
    expect(old).not.toHaveBeenCalled();
  }

  still.c.update(linkedBy);
  expect(still.old.mock.calls.map(([v]) => v.x)).toEqual([x]);
  hover(a.el, 200, 150);
  expect([still, called].map(({ el }) => shows(tipBoxOf(el)))).toEqual([true, true]);

  for (let i = 0; i < 2; i++) {
    expect(() => both.update({ sync: 'late', height: 200 + i })).toThrow('linked: one per chart');
    hover(own, 200, 125);
    expect([own, peer].map(el => shows(tipBoxOf(el)))).toEqual([true, true]);
  }
  both.update({ height: 250 });
  hover(own, 200, 125);
  expect(shows(tipBoxOf(own))).toBe(true);
});

test('without swiftplot/notes each chart that takes notes names the import, also for a wrong list', () => {
  for (const [name, chart, own] of [
    ['lineChart', lineChart, { x: 'x', y: 'v' }],
    ['areaChart', areaChart, { x: 'x', y: 'v' }],
    ['barChart', barChart, { x: 'x', y: 'v' }],
    ['scatterChart', scatterChart, { x: 'v', y: 'v' }],
    ['comboChart', comboChart, { x: 'x', bars: 'v' }],
    ['histogramChart', histogramChart, { x: 'v' }],
    ['boxPlotChart', boxPlotChart, { x: 'x', y: 'v' }],
    ['candlestickChart', candlestickChart, { x: 'x', open: 'v', high: 'v', low: 'v', close: 'v' }],
    ['heatmapChart', heatmapChart, { x: 'x', y: 'x', value: 'v' }],
  ] as const) {
    const draw = chart as unknown as typeof lineChart;
    for (const notes of [[], false, [{ x: 'a', y: 2 }]])
      expect(messageOf(() => draw.spec({ data, ...own, notes } as never))).toBe(refusal(name, 'notes'));
    expect(() => draw.spec({ data, ...own, notes: null } as never)).not.toThrow();
  }
});

test('swiftplot/notes loaded after a chart gives it its notes from an update that sets the prop, which makes the plot anew once with its window and hidden series', async () => {
  const el = uiHost();
  const c = lineChart(el, { ...years, zoom: true });
  const notes = [{ x: 1986, y: 8, text: 'Peak' }];
  const written = () => [...el.querySelectorAll('div')].filter(e => e.style.paintOrder === 'stroke');
  expect(() => c.update({ notes })).toThrow(refusal('lineChart', 'notes'));
  const first = c.chart;
  const others = (
    [
      [histogramChart, { data: [1, 2, 2, 5] }, { x: 3, y: 1 }],
      [boxPlotChart, { data: [1, 5, 9] }, { x: 0, y: 5 }],
      [
        candlestickChart,
        { data, x: 'x', open: 'v', high: 'v', low: 'v', close: 'v', yAxis: { domain: [0, 10] } },
        { x: 'a', y: 5 },
      ],
      [heatmapChart, { data, x: 'x', y: 'x', value: 'v' }, { x: 'a', y: 'a' }],
    ] as const
  ).map(([chart, own, point]) => {
    const at = host();
    const made = (chart as unknown as typeof lineChart)(at, { ...own, ...ROOMY } as never);
    return { at, made, before: made.chart, notes: [{ ...point, text: 'Late' }] };
  });
  const two = [...explicit().marks, line({ key: 'b', label: 'b', x: [0, 2], y: [0.9, 0.9], color: 'blue' })];
  const plotted = [[], [notesIn([{ x: 1, y: 0.2, text: 'Own' }])]].map(use => {
    const at = uiHost();
    const made = mount(at, { ...explicit(), marks: two, hidden: ['a'], use });
    const late = { notes: [{ x: 1, y: 0.2, text: 'Late' }] };
    expect(() => made.update(late)).toThrow(refusal('mount', 'notes'));
    expect(at.textContent!.includes('Own')).toBe(!!use.length);
    return { at, made, before: made.chart, late, use };
  });
  await import('../src/notes.js');
  for (const { at, made, before, late, use } of plotted) {
    expect(made.chart).toBe(before);
    made.update(late);
    const { chart } = made;
    expect(chart).not.toBe(before);
    expect((captures.get(chart as never)!() as Internals).hidden()).toEqual(['a']);
    expect(at.textContent).toContain('Late');
    expect(at.textContent).not.toContain('Own');
    made.update({ notes: undefined });
    expect(at.textContent!.includes('Own')).toBe(!!use.length);
    expect(at.textContent).not.toContain('Late');
    expect(made.chart).toBe(chart);
  }
  for (const { at, made, before, notes } of others) {
    made.update({ notes } as never);
    expect(made.chart).not.toBe(before);
    expect(at.textContent).toContain('Late');
  }
  entriesOf(el)[0]!.click();
  wheel(el, 200, 150, -300, { ctrlKey: true });
  await nextFrame();
  const on = () => captures.get(c.chart as never)!() as Internals;
  const view = on().view();
  expect(view.x).not.toEqual([1950, 2022]);
  expect(c.chart).toBe(first);
  c.update({ notes });
  const made = c.chart;
  expect(made).not.toBe(first);
  expect(written().map(e => e.textContent)).toEqual(['Peak']);
  const kept = () => {
    expect(on().view().x).toEqual(view.x);
    expect(on().hidden()).toEqual(['a']);
  };
  kept();
  for (const text of ['Top', 'Peak']) {
    c.update({ notes: [{ ...notes[0]!, text }] });
    expect(written().map(e => e.textContent)).toEqual([text]);
  }
  c.update({ notes: null as never });
  expect(written()).toEqual([]);
  expect(c.chart).toBe(made);
  kept();
});
