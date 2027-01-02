import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { create, type Build, type ControllerProps } from '../src/charts/controller.js';
import {
  areaChart,
  barChart,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type BarChartProps,
  type EasyChart as PublicChart,
  type LineChartProps,
  type Rule,
  type Zone,
} from '../src/charts/index.js';
import { sankeyChart, sunburstChart, treemapChart } from '../src/charts/flow.js';
import { funnelChart, pieChart, radialBarChart } from '../src/charts/parts.js';
import { candlestickChart } from '../src/charts/candlestick.js';
import { boxPlotChart, histogramChart } from '../src/charts/distribution.js';
import { heatmapChart } from '../src/charts/heatmap.js';
import { comboChart } from '../src/charts/combo.js';
import { radarChart } from '../src/charts/radar.js';
import '../src/loupe.js';
import '../src/syncing.js';
import type { Base } from '../src/charts/types.js';
import {
  band,
  dots,
  legend,
  line,
  onLayout as onLayoutOf,
  plot,
  table as tableOf,
  toBlob,
  whenSettled,
} from '../src/index.js';
import type { Hit, Hover, Layout, Mark, Options } from '../src/types.js';
import { dark, light } from '../src/theme.js';
import {
  click,
  decode,
  drag,
  entriesOf,
  host,
  hover,
  middleOf,
  nextFrame,
  pixel,
  tap,
  tipOf,
  tipBoxOf,
  twoFrames,
  wheel,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import {
  A11Y_BOX,
  ARMS,
  BLUE,
  BOTH,
  BOX,
  DAY,
  DOMAINS,
  DOORS,
  type Dashed,
  FOCUS_THROWS,
  GREEN,
  HALF,
  KEPT,
  LOCALE_KINDS,
  type Loose,
  PARTS,
  PURE,
  RED,
  ROWS,
  SIZE,
  TEXT_BOX,
  XS,
  ZERO,
  axisTextOf,
  barTexts,
  byGroup,
  candles,
  columnOf,
  crossesOf,
  days,
  dotted,
  drawn,
  explicit,
  grab,
  grabbed,
  hideFirst,
  inked,
  internalsOf,
  isColor,
  isRed,
  keysOf,
  lastHit,
  lastLayout,
  linesShown,
  narrower,
  near,
  pair,
  plotText,
  press,
  rgb,
  ruleOf,
  schemed,
  switched,
  tall,
  textsOf,
  tipFrom,
  tipRows,
  twoLines,
  zoomIn,
} from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

const CROSSED = [1, 2, 3].map(n => ({ n, a: n, b: 4 - n }));

test('an easy chart whose tooltip is turned off and on again keeps one focus and one line', () => {
  const el = host();
  const c = lineChart(el, { ...BOX, data: CROSSED, x: 'n' });
  const seen = () => {
    const focus = vi.spyOn(internalsOf(c), 'focus');
    hover(el, 50, 50);
    return [focus.mock.calls.length, crossesOf(el).length, linesShown(el), !!tipRows(el)];
  };
  expect(seen()).toEqual([1, 1, 1, true]);
  c.update({ tooltip: false });
  expect(seen()).toEqual([1, 1, 1, false]);
  c.update({ tooltip: true });
  expect(seen()).toEqual([1, 1, 1, true]);
  c.update({ crosshair: false });
  expect(seen()).toEqual([1, 0, 0, true]);
  c.update({ crosshair: undefined });
  expect(seen()).toEqual([1, 1, 1, true]);
});

test('an easy chart without its tooltip dims or not as update() of dim says, and one with it keeps its chart', () => {
  const el = host();
  const c = lineChart(el, { ...BOX, data: CROSSED, x: 'n', tooltip: false, crosshair: false, dim: false });
  const dims = () => {
    el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave'));
    const rest = drawn(el);
    hover(el, 50, 50);
    return drawn(el) !== rest;
  };
  expect(dims()).toBe(false);
  for (const [dim, on] of [
    [0, true],
    [1, false],
    [0.5, true],
    [false, false],
    [undefined, true],
  ] as const) {
    c.update({ dim });
    expect([dim, dims()]).toEqual([dim, on]);
  }
  c.update({ tooltip: true });
  const { chart } = c;
  c.update({ dim: false });
  expect([dims(), c.chart === chart]).toEqual([false, true]);
});

test('dim: false: a hover clears the rows selected under a tooltip, and leaves them with none', () => {
  for (const tooltip of [true, false]) {
    const el = host();
    const data = { ...BOX, data: [1, 2, 3], dim: false, tooltip } as const;
    barChart(el, { ...data, selected: [{ id: 'value', rows: [0] }] });
    const rest = drawn(el);
    hover(el, 50, 80);
    expect(drawn(el) === rest).toBe(!tooltip);
  }
});

test('an easy chart without its tooltip pins its line under a tap and moves it with the keys', () => {
  const el = host();
  lineChart(el, { ...A11Y_BOX, data: CROSSED, x: 'n', tooltip: false });
  tap(el, 50, 50);
  expect(linesShown(el)).toBe(1);
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  expect(linesShown(el)).toBe(0);
  press(el);
  const left = crossesOf(el)[0]!.style.left;
  expect(linesShown(el)).toBe(1);
  press(el);
  expect(crossesOf(el)[0]!.style.left).not.toBe(left);
});

test('an easy chart with no data takes a hover without its tooltip', () => {
  for (const chart of [lineChart, areaChart, comboChart] as unknown as Loose[]) {
    const el = host();
    chart(el, { ...BOX, data: null, tooltip: false });
    const rest = drawn(el);
    hover(el, 50, 50);
    expect(drawn(el)).toBe(rest);
  }
});

test('types: line, area and combo charts take crosshair', () => {
  lineChart.spec({ data: [1], crosshair: false });
  areaChart.spec({ data: [1], crosshair: false });
  comboChart.spec({ data: CROSSED, lines: 'a', crosshair: true });
  // @ts-expect-error bars take no crosshair
  barChart.spec({ data: [1], crosshair: false });
  // @ts-expect-error a scatter takes no crosshair
  scatterChart.spec({ data: [1], crosshair: false });
});

test.each(DOORS)(
  "%s() puts an app's legend before the tooltip: an entry pointed at focuses its series and hides the tip, which the plot brings back",
  (_, mount) => {
    const el = host();
    mount(el, {
      ...explicit(),
      marks: twoLines(),
      dim: 0.3,
      tooltip: tipFrom('p'),
      use: [legend({ toggle: false }), grab],
    });
    const focus = vi.spyOn(grabbed, 'focus');
    const shown = tipOf(el);
    hover(el, 100, 50);
    expect(shown()).toBe(true);
    const entry = entriesOf(el)[1]!;
    entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    expect([shown(), focus.mock.lastCall?.[0]]).toEqual([false, 'b']);
    hover(el, 100, 50);
    expect([shown(), focus.mock.lastCall?.[0]]).toEqual([true, 'a']);
  },
);

test.each(
  DOORS.flatMap(([name, mount]) => (['x', 'nearest'] as const).map(mode => [name, mode, mount] as const)),
)(
  '%s(): a %s tooltip pinned while the pointer is on a legend entry reads a new tip where it is, and the entry keeps the focus',
  (_, mode, mount) => {
    const el = host();
    const tip = (p: string) =>
      mode === 'x' ? tipFrom(p) : ({ mode: 'nearest', text: (label: string) => `${p}${label}` } as const);
    const m = mount(el, {
      ...explicit(),
      marks: mode === 'x' ? twoLines() : dotted(),
      dim: 0.3,
      tooltip: tip('p'),
      use: [legend({ toggle: false }), grab],
    });
    // The legend looks up the entry under the pointer with elementFromPoint, which finds nothing off-screen.
    el.scrollIntoView();
    const focus = vi.spyOn(grabbed, 'focus');
    hover(el, 100, 50);
    click(el, 100, 50);
    const entry = entriesOf(el)[1]!;
    entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    const [calls, place] = [focus.mock.calls.length, tipBoxOf(el)!.style.transform];
    expect(focus.mock.lastCall?.[0]).toBe('b');
    m.update({ tooltip: tip('q') });
    expect(tipRows(el)).toEqual(mode === 'x' ? [`q${5 * DAY}`, 'a: q0.5', 'b: q0.25'] : ['qa']);
    expect([tipOf(el)(), tipBoxOf(el)!.style.transform, focus.mock.calls.length]).toEqual([
      true,
      place,
      calls,
    ]);
  },
);

test.each(DOORS)(
  '%s(): a nearest tooltip pinned on coincident dots keeps the dot it was pinned on when its text changes under a legend entry of the other series',
  (_, mount) => {
    const el = host();
    const tip = (p: string) => ({ mode: 'nearest', text: (label: string) => `${p}${label}` }) as const;
    const r = new Float64Array(11).fill(3);
    const m = mount(el, {
      ...explicit(),
      marks: [
        dots({ key: 'a', label: 'a', x: XS, y: HALF, r, color: RED }),
        dots({ key: 'b', label: 'b', x: XS, y: HALF, r, color: BLUE }),
      ],
      dim: 0.3,
      tooltip: tip('p'),
      use: [legend({ toggle: false }), grab],
    });
    el.scrollIntoView();
    hover(el, 100, 50);
    click(el, 100, 50);
    const pinned = tipRows(el)!;
    expect(pinned).toHaveLength(1);
    for (const entry of entriesOf(el)) {
      entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
      m.update({ tooltip: tip('q') });
      expect(tipRows(el)).toEqual(pinned.map(r => r.replace('p', 'q')));
      m.update({ tooltip: tip('p') });
    }
  },
);

/** Each kind with table on. */
const TABLE_KINDS: [string, unknown, object][] = [
  ...LOCALE_KINDS.map(([name, chart, given]): [string, unknown, object] =>
    name === 'mount'
      ? [name, chart, { ...given, use: [tableOf(plotText)] }]
      : [name, chart, { ...given, table: true }],
  ),
  ['scatterChart with ticks', scatterChart, { data: ROWS, shape: 'tick', table: true }],
];

test.each(TABLE_KINDS)('%s with table shows its data in a table', (_, chart, given) => {
  const el = host();
  const c = (chart as Loose)(el, { ...A11Y_BOX, ...given });
  viewData(el).click();
  const shown = dataOf(el)!;
  expect(shown.body.length).toBeGreaterThan(0);
  expect(shown.body.flat().join('|')).toMatch(/1,?234\.5|1,?000\.25/);
  if (_ === 'mount') return;
  c.update({ table: false });
  expect(viewData(el)).toBeNull();
});

test("a bar chart's table has a row per category, each series in its own column", () => {
  const el = host();
  const data = [
    { m: 'Jan', a: 10, b: 12 },
    { m: 'Feb', a: 20, b: 22 },
  ];
  barChart(el, { ...A11Y_BOX, data, x: 'm', y: ['a', 'b'], table: true });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['m', 'a', 'b'],
    body: [
      ['Jan', '10', '12'],
      ['Feb', '20', '22'],
    ],
  });
});

test("a bar chart's table gives two fields of one label a column each, keeps the categories in order and hides paging on one page", () => {
  const el = host();
  const data = [
    { m: 'Jan', a: 10, b: 12 },
    { m: 'Feb', b: 22 },
    { m: 'Mar', a: 30, b: 32 },
  ];
  const y = [
    { field: 'a', label: 'Sales' },
    { field: 'b', label: 'Sales' },
  ] as const;
  barChart(el, { ...A11Y_BOX, data, x: 'm', y: [...y], table: true });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['m', 'Sales', 'Sales'],
    body: [
      ['Jan', '10', '12'],
      ['Feb', '', '22'],
      ['Mar', '30', '32'],
    ],
  });
  const next = [...el.querySelectorAll('button')].find(b => b.textContent === 'Next')!;
  expect(next.checkVisibility()).toBe(false);
});

test("a bar chart's table keeps x in one column when the x axis's title is a series' label", () => {
  const el = host();
  const data = [
    { m: 'Jan', a: 10, b: 12 },
    { m: 'Feb', a: 20, b: 22 },
  ];
  barChart(el, {
    ...A11Y_BOX,
    data,
    x: 'm',
    xAxis: { label: 'Sales' },
    y: [
      { field: 'a', label: 'Sales' },
      { field: 'b', label: 'Cost' },
    ],
    table: true,
  });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['Sales', 'Sales', 'Cost'],
    body: [
      ['Jan', '10', '12'],
      ['Feb', '20', '22'],
    ],
  });
});

test("a heatmap's and a pie's table head their cells and give each value a cell of its own", () => {
  const heat = host();
  heatmapChart(heat, {
    ...A11Y_BOX,
    ...(LOCALE_KINDS.find(([n]) => n === 'heatmapChart')![2] as object),
    table: true,
  } as never);
  viewData(heat).click();
  expect(dataOf(heat)).toEqual({
    caption: expect.any(String),
    head: ['d', 'h', 'v'],
    body: [
      ['a', 'b', '1,234.5'],
      ['b', 'b', '1,234.75'],
    ],
  });
  const pie = host();
  pieChart(pie, { ...A11Y_BOX, data: PARTS.data, label: 'n', value: 'v', table: true });
  viewData(pie).click();
  expect(dataOf(pie)).toEqual({
    caption: expect.any(String),
    head: ['n', 'v', 'share'],
    body: [
      ['a', '1,234.5', '34%'],
      ['b', '2,345.75', '66%'],
    ],
  });
});

test('with tooltip off a time chart lists dates, and a combo with tooltip and a11y off lists every x of its series', () => {
  const dated = host();
  lineChart(dated, { ...A11Y_BOX, data: days(3, i => ({ v: i })), tooltip: false, table: true });
  viewData(dated).click();
  expect(dataOf(dated)!.head).toEqual(['date', 'v']);
  expect(dataOf(dated)!.body).toEqual([
    ['2024-01-01', '0'],
    ['2024-01-02', '1'],
    ['2024-01-03', '2'],
  ]);
  const combo = host();
  const data: { date: string; a?: number; b?: number }[] = [
    ...days(2, i => ({ a: i + 1 })),
    ...days(3, i => ({ b: i + 10 })).slice(1),
  ];
  comboChart(combo, { ...A11Y_BOX, data, bars: 'a', lines: 'b', tooltip: false, a11y: false, table: true });
  viewData(combo).click();
  expect(dataOf(combo)!.body).toEqual([
    ['2024-01-01', '1', ''],
    ['2024-01-02', '2', '11'],
    ['2024-01-03', '', '12'],
  ]);
});

test('toBlob of a WebGL scatter asked a few frames later has its dot, which the live layer has lost by then', async () => {
  const el = host();
  // On screen, or the page never shows the frame and the layer keeps its drawing.
  el.style.cssText = 'position:fixed;left:0;top:0';
  const data = Array.from({ length: 30_000 }, () => ({ h: 5, w: 5 }));
  const chart = scatterChart(el, { data, ...BOX, ...DOMAINS, colors: [RED] });
  onTestFinished(() => {
    chart.destroy();
    el.remove();
  });
  expect(el.querySelectorAll('canvas')).toHaveLength(2);
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
  await twoFrames();
  expect(pixel(el, 50, 50, 1)[3]).toBe(0);
  expect((await decode(await toBlob(chart, { scale: 1 }))).at(50, 50)).toEqual([255, 0, 0, 255]);
});

test("toBlob takes an easy chart's handle, and exports the chart a feature toggle put in its place", async () => {
  const el = host();
  const data = [
    { x: 0, a: 1, b: 2 },
    { x: 10, a: 3, b: 4 },
  ];
  const c = lineChart(el, {
    width: 300,
    height: 200,
    animate: false,
    data,
    y: ['a', 'b'],
    colors: [RED, BLUE],
    legend: false,
  });
  expect((await decode(await toBlob(c, { scale: 1 }))).width).toBe(300);
  const before = c.chart;
  c.update({ legend: true });
  expect(c.chart).not.toBe(before);
  const png = await decode(await toBlob(c, { scale: 1 }));
  const swatch = [...el.querySelectorAll('span')].find(s => s.style.backgroundColor)!;
  const [o, r] = [el.firstElementChild!.getBoundingClientRect(), swatch.getBoundingClientRect()];
  expect(png.at(r.left - o.left + r.width / 2, r.top - o.top + r.height / 2)).toEqual([255, 0, 0, 255]);
  await expect(toBlob(before)).rejects.toThrow(/not registered with this copy/);
});

test('whenSettled of an easy chart with animate: false resolves at once, and of one that animates waits', async () => {
  const data = [
    { x: 0, a: 1 },
    { x: 10, a: 3 },
  ];
  const charts = [
    lineChart(host(), { width: 300, height: 200, data, y: 'a', animate: false }),
    lineChart(host(), { width: 300, height: 200, data, y: 'a' }),
  ];
  const settled = charts.map(c => {
    const state = { done: false };
    void whenSettled(c).then(() => (state.done = true));
    return state;
  });
  await new Promise(r => setTimeout(r));
  expect(settled.map(s => s.done)).toEqual([true, false]);
});

test("whenSettled takes an easy chart's handle and waits on the chart a feature toggle put in its place", async () => {
  const el = host();
  const c = lineChart(el, {
    width: 300,
    height: 200,
    data: [
      { x: 0, a: 1, b: 2 },
      { x: 10, a: 3, b: 4 },
    ],
    y: ['a', 'b'],
    colors: [RED, BLUE],
    legend: false,
  });
  const picture = () => {
    const canvas = el.querySelector('canvas')!;
    return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.join();
  };
  const before = c.chart;
  const waiting = whenSettled(c);
  c.update({ legend: true });
  expect(c.chart).not.toBe(before);
  const entering = picture();
  await waiting;
  const settled = picture();
  expect(settled).not.toBe(entering);
  await new Promise(r => setTimeout(r, 400));
  expect(picture()).toBe(settled);
  await expect(whenSettled(before)).rejects.toThrow(/^whenSettled: this chart is not registered/);
});

test('whenSettled right after the class dark goes on the page resolves on the repaint it queued, with no frame run', async () => {
  switched();
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
  onTestFinished(() => void vi.useRealTimers());
  const el = host();
  const c = lineChart(el, { ...BOX, data: BOTH, y: 'sun', colors: ['var(--s)'] });
  const lit = (channel: 1 | 2) => {
    const canvas = el.querySelector('canvas')!;
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((v, i) => i % 4 === channel && v > 200 && data[i + (channel === 1 ? 1 : -1)]! < 50);
  };
  expect([lit(1), lit(2)]).toEqual([true, false]);
  document.documentElement.classList.add('dark');
  onTestFinished(() => document.documentElement.classList.remove('dark'));
  await whenSettled(c);
  expect([lit(1), lit(2)]).toEqual([false, true]);
});

type Got = {
  key?: string;
  group?: string;
  row?: number;
  source?: number;
  x: number;
  y: number;
  value?: number;
};
type Handlers = { onClick: NonNullable<Base['onClick']>; onHover: NonNullable<Base['onHover']> };
/** Every distinct hit that clicks across the chart give, after checking that hovers give the same ones. */
const hitsOf = (draw: (el: HTMLElement, on: Handlers) => unknown): Got[] => {
  const el = host();
  const id = (h: Got) => `${h.key}/${h.row}/${h.source}`;
  const [clicked, hovered] = [new Map<string, Got>(), new Set<string>()];
  const got = (h: Hit & { mark: Mark }): Got => ({
    key: h.mark.key,
    group: h.mark.group,
    row: h.row,
    source: h.source,
    x: h.x,
    y: h.y,
    value: h.value,
  });
  draw(el, {
    onClick: h => h && clicked.set(id(got(h)), got(h)),
    onHover: v => v?.hit && hovered.add(id(got(v.hit))),
  });
  for (let y = 1; y < 100; y += 3)
    for (let x = 1; x < 100; x += 3) {
      click(el, x, y);
      hover(el, x, y);
    }
  expect([...hovered].sort()).toEqual([...clicked.keys()].sort());
  return [...clicked.values()];
};
const sourcesOf = (hits: Got[]) => [...new Set(hits.map(h => h.source!))].sort((a, b) => a - b);

test('scatterChart hits name their row in the data, with series, a missing x and an unsorted x', () => {
  const data = [
    { x: null, y: 9, s: 'a' },
    { x: 3, y: 30, s: 'b' },
    { x: 1, y: 10, s: 'a' },
    { x: 2, y: 20, s: 'b' },
    { x: 0, y: 0, s: 'a' },
  ];
  const hits = hitsOf((el, on) =>
    scatterChart(el, { data, x: 'x', y: 'y', series: 's', ...BOX, legend: false, ...on }),
  );
  for (const h of hits) expect(data[h.source!]).toEqual({ x: h.x, y: h.y, s: h.group });
  expect(sourcesOf(hits)).toEqual([1, 2, 3, 4]);
  expect(hits.some(h => h.row !== h.source)).toBe(true);

  const pairs: [number, number][] = [
    [2, 8],
    [0, 2],
    [1, 5],
  ];
  const paired = hitsOf((el, on) => scatterChart(el, { data: pairs, ...BOX, ...on }));
  for (const h of paired) expect(pairs[h.source!]).toEqual([h.x, h.y]);
  expect(sourcesOf(paired)).toEqual([0, 1, 2]);
}, 60_000);

test('barChart hits name their row in the data, dodged and stacked, the last row of a category winning', () => {
  const data = [
    { c: 'p', s: 'a', v: 1 },
    { c: 'q', s: 'b', v: 2 },
    { c: 'p', s: 'b', v: 3 },
    { c: null, s: 'a', v: 9 },
    { c: 'q', s: 'a', v: 4 },
    { c: 'p', s: 'a', v: 5 },
  ];
  for (const stack of [false, true]) {
    const hits = hitsOf((el, on) =>
      barChart(el, { data, x: 'c', y: 'v', series: 's', stack, ...BOX, legend: false, ...on }),
    );
    for (const h of hits) {
      const row = data[h.source!]!;
      expect([row.c, row.s, row.v]).toEqual([['p', 'q'][h.row!], h.group, h.value ?? h.y]);
    }
    expect(sourcesOf(hits)).toEqual([1, 2, 4, 5]);
  }

  const columns = { c: [null, 'p', 'q'], v: [9, 1, 2] };
  const wide = hitsOf((el, on) => barChart(el, { data: columns, x: 'c', y: 'v', ...BOX, ...on }));
  for (const h of wide) expect([h.source, columns.v[h.source!]]).toEqual([h.row! + 1, h.y]);
  expect(sourcesOf(wide)).toEqual([1, 2]);

  const numbers = [5, 3, 8];
  const listed = hitsOf((el, on) => barChart(el, { data: numbers, ...BOX, ...on }));
  for (const h of listed) expect(numbers[h.source!]).toBe(h.y);
  expect(sourcesOf(listed)).toEqual([0, 1, 2]);
}, 60_000);

test('comboChart bars give their row in the data as source, with a missing x', () => {
  const data = { n: [null, 5, 1, null, 3], v: [1000, 50, 10, 1000, 30], w: [9, 5, 1, 9, 3] };
  for (const stack of [false, true]) {
    const hits = hitsOf((el, on) =>
      comboChart(el, {
        data,
        x: 'n',
        bars: 'v',
        lines: 'w',
        stack,
        ...BOX,
        legend: false,
        xAxis: { domain: [0, 6] },
        yAxis: { domain: [0, 50] },
        ...on,
      }),
    );
    const [bars, lines] = ['v', 'w'].map(y => hits.filter(h => h.key === `series:${y}`));
    for (const h of bars!)
      expect([h.source, data.n[h.source!], data.v[h.source!]]).toEqual([h.row, h.x, h.value ?? h.y]);
    for (const h of lines!) expect([data.n[h.source!], data.w[h.source!]]).toEqual([h.x, h.y]);
    expect([sourcesOf(bars!), sourcesOf(lines!)]).toEqual([
      [1, 2, 4],
      [1, 2, 4],
    ]);
  }
}, 60_000);

test('pie, funnel, radial bar, radar and candlestick hits give the row they draw as source', () => {
  const data = [
    { name: 'a', n: 3 },
    { name: 'b', n: 5 },
    { name: 'c', n: 2 },
  ];
  for (const chart of [pieChart, funnelChart, radialBarChart]) {
    const hits = hitsOf((el, on) =>
      chart(el, { data, label: 'name', value: 'n', ...BOX, legend: false, ...on }),
    );
    for (const h of hits) expect(data[h.source!]!.name).toBe(['a', 'b', 'c'][h.row!]);
    expect(sourcesOf(hits)).toEqual([0, 1, 2]);
  }
  const spokes = [
    { k: 'a', p: 4, q: 1 },
    { k: 'b', p: 4, q: 1 },
    { k: 'c', p: 4, q: 1 },
  ];
  const radar = hitsOf((el, on) =>
    radarChart(el, { data: spokes, x: 'k', y: ['p', 'q'], ...BOX, legend: false, ...on }),
  );
  for (const h of radar) expect(h.source).toBe(h.row);
  expect(sourcesOf(radar)).toEqual([0, 1, 2]);
  const days = ['2024-01-01', '2024-01-02', '2024-01-03'];
  const candles = days.map((day, i) => ({ day, open: i, close: i + 2, low: i - 1, high: i + 3 }));
  const candle = hitsOf((el, on) => candlestickChart(el, { data: candles, x: 'day', ...BOX, ...on }));
  for (const h of candle) expect(Date.parse(candles[h.source!]!.day)).toBe(h.x);
  expect(sourcesOf(candle)).toEqual([0, 1, 2]);
}, 60_000);

test('a heatmap cell gives the row it shows, the last of those at the cell', () => {
  const data = [
    { x: 'a', y: 'u', v: 2 },
    { x: 'a', y: 'u', v: 9 },
    { x: null, y: 'u', v: 7 },
    { x: 'b', y: 'u', v: 1 },
  ];
  let shown: Hover | undefined;
  const hits = hitsOf((el, on) =>
    heatmapChart(el, {
      data,
      ...BOX,
      ...on,
      onHover: v => {
        on.onHover(v);
        if (v?.hit?.row === 0) shown = v;
      },
    }),
  );
  expect(hits.map(h => [h.row, h.source]).sort((a, b) => a[0]! - b[0]!)).toEqual([
    [0, 1],
    [1, 3],
  ]);
  expect(shown?.hit).toMatchObject({ row: 0, source: 1 });
  const el = host();
  heatmapChart(el, { data, ...BOX, legend: false });
  hover(el, 25, 50);
  expect(tipRows(el)).toEqual(['a · u · v: 9']);
}, 60_000);

test('a sankey link gives its row in the data, counted with the rows dropped for a missing end; a node gives none', () => {
  const data = [
    { from: null, to: 'b', n: 5 },
    { from: 'a', to: 'b', n: 3 },
  ];
  const hits = hitsOf((el, on) =>
    sankeyChart(el, { data, source: 'from', target: 'to', value: 'n', ...BOX, ...on }),
  );
  expect(hits.filter(h => h.row! >= 2).map(h => h.source)).toEqual([1]);
  const nodes = hits.filter(h => h.row! < 2);
  expect(nodes.length).toBeGreaterThan(0);
  for (const h of nodes) expect(h).toHaveProperty('source', undefined);
}, 60_000);

test('a histogram bin, a box plot group, a treemap and a sunburst node give no source', () => {
  const tree = {
    name: 'r',
    children: [
      { name: 'a', value: 1 },
      { name: 'b', value: 2 },
    ],
  };
  const bins = hitsOf((el, on) =>
    histogramChart(el, { data: [1, 1, 9], bins: 4, cumulative: true, ...BOX, ...on }),
  );
  expect(bins.map(h => [h.row, h.x]).sort((a, b) => a[0]! - b[0]!)).toEqual([
    [0, 2],
    [1, 4],
    [2, 6],
    [3, 8],
  ]);
  for (const h of bins) expect(h).toHaveProperty('source', undefined);
  const charts: ((el: HTMLElement, on: Handlers) => unknown)[] = [
    (el, on) =>
      boxPlotChart(el, {
        data: [
          { g: 'a', v: 1 },
          { g: 'a', v: 3 },
          { g: 'b', v: 2 },
        ],
        x: 'g',
        y: 'v',
        ...BOX,
        ...on,
      }),
    (el, on) => treemapChart(el, { data: tree, ...BOX, ...on }),
    (el, on) => sunburstChart(el, { data: tree, ...BOX, ...on }),
  ];
  for (const draw of charts) {
    const hits = hitsOf(draw);
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(h).toHaveProperty('source', undefined);
  }
}, 60_000);

test('onHover gives the new source when new data moves the row under a pointer at rest and leaves its dot as drawn', () => {
  type Row = { s?: string; x: number; y: number };
  const cases: { props: { series?: 's' }; before: Row[]; after: Row[] }[] = [
    {
      props: {},
      before: [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
      ],
      after: [
        { x: Number.NaN, y: 5 },
        { x: 0, y: 0 },
        { x: 10, y: 10 },
      ],
    },
    {
      props: { series: 's' },
      before: [
        { s: 'a', x: 0, y: 0 },
        { s: 'a', x: 10, y: 10 },
        { s: 'b', x: 5, y: 5 },
      ],
      after: [
        { s: 'a', x: 0, y: 0 },
        { s: 'b', x: 5, y: 5 },
        { s: 'a', x: 10, y: 10 },
      ],
    },
  ];
  for (const { props, before, after } of cases) {
    const el = host();
    const onHover = vi.fn();
    const c = scatterChart(el, {
      data: before,
      x: 'x',
      y: 'y',
      ...props,
      ...BOX,
      ...DOMAINS,
      colors: [RED, BLUE],
      legend: false,
      onHover,
    });
    hover(el, 99, 1);
    expect(onHover.mock.lastCall![0].hit).toMatchObject({ x: 10, y: 10, source: 1 });
    const calls = onHover.mock.calls.length;
    c.update({ data: after });
    expect(onHover.mock.calls.length).toBe(calls + 1);
    expect(onHover.mock.lastCall![0].hit).toMatchObject({ x: 10, y: 10, source: 2 });
    expect(after[onHover.mock.lastCall![0].hit.source]).toMatchObject({ x: 10, y: 10 });
  }
});

test('onHover turned off, the pointer leaving and onHover back on with new data gives no stale hit', () => {
  const before = [
    { x: 0, y: 0 },
    { x: 10, y: 10 },
  ];
  const after = [{ x: Number.NaN, y: 5 }, ...before];
  const el = host();
  const first = vi.fn();
  const c = scatterChart(el, {
    data: before,
    x: 'x',
    y: 'y',
    ...BOX,
    ...DOMAINS,
    legend: false,
    onHover: first,
  });
  hover(el, 99, 1);
  expect(first.mock.lastCall![0].hit).toMatchObject({ x: 10, y: 10, source: 1 });
  c.update({ onHover: undefined });
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  const second = vi.fn();
  c.update({ onHover: second, data: after });
  expect(second).not.toHaveBeenCalled();
  hover(el, 99, 1);
  expect(second.mock.lastCall![0].hit).toMatchObject({ x: 10, y: 10, source: 2 });
});

test('onHover turned off from onLayout while a hover is queued gives no stale hit when it is back on', () => {
  const before = [
    { x: 0, y: 0 },
    { x: 10, y: 10 },
  ];
  const el = host();
  const first = vi.fn();
  const onLayout = vi.fn();
  const c = scatterChart(el, {
    data: before,
    x: 'x',
    y: 'y',
    ...BOX,
    ...DOMAINS,
    legend: false,
    onHover: first,
    onLayout,
  });
  hover(el, 99, 1);
  expect(first.mock.lastCall![0].hit).toMatchObject({ x: 10, y: 10, source: 1 });
  const calls = first.mock.calls.length;
  onLayout.mockImplementationOnce(() => c.update({ onHover: undefined }));
  c.update({ data: [{ x: Number.NaN, y: 5 }, ...before], height: 120 });
  expect(onLayout).toHaveBeenCalledTimes(2);
  expect(first).toHaveBeenCalledTimes(calls);
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  const second = vi.fn();
  c.update({ onHover: second, data: [{ x: Number.NaN, y: 5 }, { x: Number.NaN, y: 5 }, ...before] });
  expect(second).not.toHaveBeenCalled();
});

test('a row the data does not have gives no source, and spec() passes onClick and onHover as given', () => {
  let answer: number | undefined;
  const build: Build<ControllerProps & { data: number[] }> = (_, { theme }) => ({
    options: {
      ...SIZE,
      theme,
      marks: [dots({ key: 'd', x: [0, 1, 2], y: [0, 1, 2], r: [4, 4, 4], color: RED })],
    },
    features: null,
    use: () => [],
    rowOf: () => answer,
  });
  const onClick = vi.fn();
  const el = host();
  create(el, { data: [1, 2, 3], onClick }, build);
  for (const [given, source] of [
    [-1, undefined],
    [3, undefined],
    [1.5, undefined],
    [Number.NaN, undefined],
    [undefined, undefined],
    [2, 2],
  ] as const) {
    answer = given;
    click(el, 50, 50);
    expect(onClick.mock.lastCall![0]).toMatchObject({ row: 1 });
    expect(onClick.mock.lastCall![0].source).toBe(source);
  }

  const [f, g] = [vi.fn(), vi.fn()];
  const p = vi.fn();
  const spec = barChart.spec({ data: [1, 2], ...SIZE, onClick: f, onHover: g, onPointerChange: p });
  for (const k of ['onClick', 'onHover', 'onPointerChange']) expect(spec).not.toHaveProperty(k);
  const bare = host();
  plot(bare, spec);
  hover(bare, 25, 90);
  expect([g, p].map(fn => fn.mock.calls.length)).toEqual([1, 1]);
  click(bare, 25, 90);
  expect(f).toHaveBeenCalledTimes(1);
  expect(f.mock.lastCall![0]).toMatchObject({ row: 0 });
  expect(g.mock.lastCall![0]).toMatchObject({ px: 25, py: 90, hit: { row: 0 } });
});

const RISE = [
  { x: 0, y: 0 },
  { x: 10, y: 100 },
];
const TWO = [
  { c: 'a', v: 20 },
  { c: 'b', v: 100 },
];
const withAxes: [string, (el: HTMLElement, p: object) => PublicChart<object>, object][] = [
  ['lineChart', lineChart as never, { data: RISE, x: 'x', y: 'y' }],
  ['areaChart', areaChart as never, { data: RISE, x: 'x', y: 'y' }],
  ['barChart', barChart as never, { data: TWO, x: 'c', y: 'v' }],
  ['scatterChart', scatterChart as never, { data: RISE, x: 'x', y: 'y' }],
  [
    'comboChart',
    comboChart as never,
    { data: TWO.map(r => ({ ...r, w: r.v / 2 })), x: 'c', bars: 'v', lines: 'w' },
  ],
  ['histogramChart', histogramChart as never, { data: [1, 9, 9, 9, 9, 9, 9, 9] }],
  [
    'boxPlotChart',
    boxPlotChart as never,
    {
      data: [1, 2, 3, 4, 5].flatMap(v => [
        { g: 'a', v },
        { g: 'b', v: v * 20 },
      ]),
      x: 'g',
      y: 'v',
    },
  ],
  ['candlestickChart', candlestickChart as never, { data: candles(), x: 'date' }],
  [
    'heatmapChart',
    heatmapChart as never,
    {
      data: [
        { x: 'a', y: 1, v: 1 },
        { x: 'b', y: 1, v: 2 },
        { x: 'b', y: 2, v: 3 },
      ],
      x: 'x',
      y: 'y',
      value: 'v',
    },
  ],
];
/** An opaque grey, as the tick marks are drawn, which no series colour is. */
const grey = (p: number[]) => p[3] === 255 && p[0]! < 200 && p[0] === p[1] && p[1] === p[2];
/** Device pixels of the grid's colour in the column just inside the plot's left edge. */
const gridAt = (el: HTMLElement, layout: Layout) => tall(columnOf(el, layout.margin.left + 2), light.grid);
const shownAndHidden = (
  draw: (el: HTMLElement, p: object) => PublicChart<object>,
  props: object,
  hide: object,
) =>
  [{}, hide].map(extra => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    draw(el, { ...props, ...KEPT, onLayout, ...extra });
    return {
      el,
      layout: onLayout.mock.lastCall![0],
      text: axisTextOf(el),
      named: el.querySelector('canvas')!.getAttribute('aria-label'),
    };
  });

test.each(withAxes)(
  '%s with yAxis: false draws no y text, title or grid lines, keeps x and narrows the left margin',
  (_, draw, props) => {
    const [shown, hidden] = shownAndHidden(draw, { ...props, yAxis: { label: 'up' } }, { yAxis: false });
    expect(shown!.text.yTicks.length).toBeGreaterThan(0);
    expect(shown!.text.yTitle).toEqual(['up']);
    expect(gridAt(shown!.el, shown!.layout)).toBeGreaterThan(0);
    expect(hidden!.text.yTicks).toEqual([]);
    expect(hidden!.text.yTitle).toEqual([]);
    expect(gridAt(hidden!.el, hidden!.layout)).toBe(0);
    expect(hidden!.text.xTicks.length).toBeGreaterThan(0);
    expect(hidden!.layout.margin.left).toBe(14);
    expect(shown!.layout.margin.left).toBeGreaterThan(14);
    expect(shown!.named).toContain('up');
    expect(hidden!.named).toBe(shownAndHidden(draw, props, {})[0]!.named);
  },
);

test.each(withAxes)(
  '%s with xAxis: false draws no x text, title or tick marks, keeps y and its grid, and narrows the bottom margin',
  (_, draw, props) => {
    const [shown, hidden] = shownAndHidden(draw, { ...props, xAxis: { label: 'across' } }, { xAxis: false });
    const ticks = (s: typeof shown) => {
      const { el, layout } = s!;
      const below = layout.height - layout.margin.bottom + 2;
      return Array.from({ length: layout.width }, (_, x) => pixel(el, x, below)).filter(grey).length;
    };
    expect(shown!.text.xTicks.length).toBeGreaterThan(0);
    expect(shown!.text.xTitle).toEqual(['across']);
    expect(ticks(shown)).toBeGreaterThan(0);
    expect(hidden!.text.xTicks).toEqual([]);
    expect(hidden!.text.xTitle).toEqual([]);
    expect(ticks(hidden)).toBe(0);
    expect(hidden!.text.yTicks).toEqual(shown!.text.yTicks);
    expect(gridAt(hidden!.el, hidden!.layout)).toBeGreaterThan(0);
    expect([shown!.layout.margin.bottom, hidden!.layout.margin.bottom]).toEqual([44, 26]);
    expect(shown!.named).toContain('across');
    expect(hidden!.named).toBe(shownAndHidden(draw, props, {})[0]!.named);
  },
);

test.each(withAxes)(
  '%s writes no axis title it was not given and keeps no room for one, and its description still names the axes',
  (_, draw, props) => {
    const spec = (draw as unknown as { spec(p: object): Options }).spec(props);
    const names = { xAxis: { label: spec.x!.label }, yAxis: { label: spec.y!.label } };
    const [none] = shownAndHidden(draw, props, {});
    const [given] = shownAndHidden(draw, { ...props, ...names }, {});
    const [empty] = shownAndHidden(draw, { ...props, xAxis: { label: '' }, yAxis: { label: '' } }, {});
    const [, off] = shownAndHidden(
      draw,
      { ...props, ...names },
      { xAxis: { label: false }, yAxis: { label: false } },
    );
    expect([none!.text.xTitle, none!.text.yTitle]).toEqual([[], []]);
    expect([given!.text.xTitle, given!.text.yTitle]).toEqual(
      [[spec.x!.label], [spec.y!.label]].map(t => t.filter(Boolean)),
    );
    for (const same of [empty!, off!]) {
      expect(same.text).toEqual(none!.text);
      expect(same.layout.margin).toEqual(none!.layout.margin);
    }
    expect(none!.layout.margin.bottom).toBe(26);
    expect(given!.layout.margin.bottom).toBe(44);
    expect(given!.layout.margin.left > none!.layout.margin.left).toBe(!!spec.y!.label);
    expect(none!.named).toBe(given!.named);
    expect(off!.named).toBe(given!.named);
  },
);

test('a histogram, a box plot, a candlestick and a heatmap name their axes as before and title none of them', () => {
  const named = (o: Options) => [o.x!.label, o.x!.title, o.y!.label, o.y!.title];
  expect(named(histogramChart.spec({ data: [1, 2, 2] }))).toEqual(['value', false, 'count', false]);
  expect(named(histogramChart.spec({ data: [1, 2, 2], cumulative: 'share' }))).toEqual([
    'value',
    false,
    'cumulative share',
    false,
  ]);
  expect(named(boxPlotChart.spec({ data: [1, 2, 3] }))).toEqual(['', undefined, 'value', false]);
  expect(named(candlestickChart.spec({ data: candles(), x: 'date' }))).toEqual([
    'date',
    false,
    '',
    undefined,
  ]);
  const heat = [{ x: 'a', y: 'p', v: 1 }];
  expect(named(heatmapChart.spec({ data: heat, x: 'x', y: 'y', value: 'v' }))).toEqual([
    'x',
    false,
    'y',
    false,
  ]);
  expect(named(heatmapChart.spec({ data: heat, x: 'x', y: 'y', value: 'v', xAxis: { label: 'X' } }))).toEqual(
    ['X', undefined, 'y', false],
  );
});

test("an xy chart's axes are titled only by a label or a single series' own label, on wide and long data", () => {
  const titles = (o: Options) => [o.x!.label, o.x!.title, o.y!.label, o.y!.title, o.y2?.label, o.y2?.title];
  const wide = [
    { x: 1, a: 2, b: 3, c: 4 },
    { x: 2, a: 3, b: 4, c: 5 },
  ];
  const long = [
    { x: 1, s: 'p', v: 2 },
    { x: 2, s: 'q', v: 3 },
  ];
  for (const chart of [lineChart, areaChart, barChart, scatterChart] as const) {
    const one = chart.spec({ data: wide, x: 'x', y: 'a' });
    expect(titles(one)).toEqual(['x', false, 'a', false, undefined, undefined]);
    expect(titles(chart.spec({ data: wide, x: 'x', y: { field: 'a', label: 'Apples' } }))).toEqual([
      'x',
      false,
      'Apples',
      undefined,
      undefined,
      undefined,
    ]);
    expect(
      titles(chart.spec({ data: wide, x: 'x', y: { field: 'a', label: 'Apples' }, yAxis: { label: false } })),
    ).toEqual(['x', false, 'Apples', false, undefined, undefined]);
    expect(
      titles(chart.spec({ data: wide, x: 'x', y: 'a', xAxis: { label: 'Day' }, yAxis: { label: 'Up' } })),
    ).toEqual(['Day', undefined, 'Up', undefined, undefined, undefined]);
    expect(titles(chart.spec({ data: wide, x: 'x', y: 'a', yAxis: { label: '' } }))).toEqual([
      'x',
      false,
      '',
      undefined,
      undefined,
      undefined,
    ]);
    expect(titles(chart.spec({ data: wide, x: r => r.x, y: r => r.a }))).toEqual([
      '',
      undefined,
      '',
      undefined,
      undefined,
      undefined,
    ]);
    expect(titles(chart.spec({ data: [3, 1, 2] }))).toEqual([
      '',
      undefined,
      'value',
      false,
      undefined,
      undefined,
    ]);
    expect(titles(chart.spec({ data: long, x: 'x', y: 'v', series: 's' }))).toEqual([
      'x',
      false,
      'v',
      false,
      undefined,
      undefined,
    ]);
    expect(
      titles(chart.spec({ data: long, x: 'x', y: { field: 'v', label: 'Volume' }, series: 's' })),
    ).toEqual(['x', false, 'Volume', undefined, undefined, undefined]);
  }
  for (const chart of [lineChart, areaChart, barChart] as const) {
    expect(titles(chart.spec({ data: wide, x: 'x', y: ['a', { field: 'b', label: 'Bees' }] }))).toEqual([
      'x',
      false,
      '',
      undefined,
      undefined,
      undefined,
    ]);
    expect(titles(chart.spec({ data: wide, x: 'x', y: 'a', y2: 'b' }))).toEqual([
      'x',
      false,
      'a',
      false,
      'b',
      false,
    ]);
    expect(titles(chart.spec({ data: wide, x: 'x', y: 'a', y2: { field: 'b', label: 'Bees' } }))).toEqual([
      'x',
      false,
      'a',
      false,
      'Bees',
      undefined,
    ]);
    expect(
      titles(
        chart.spec({
          data: wide,
          x: 'x',
          y: 'a',
          y2: { field: 'b', label: 'Bees' },
          y2Axis: { label: false },
        }),
      ),
    ).toEqual(['x', false, 'a', false, 'Bees', false]);
    expect(
      titles(chart.spec({ data: wide, x: 'x', y: 'a', y2: ['b', 'c'], y2Axis: { label: 'More' } })),
    ).toEqual(['x', false, 'a', false, 'More', undefined]);
  }
  expect(titles(lineChart.spec({ data: wide, x: 'x', y: 'a', yAxis: { scale: 'log' } }))).toEqual([
    'x',
    false,
    'a',
    false,
    undefined,
    undefined,
  ]);
  expect(
    titles(
      lineChart.spec({ data: wide, x: 'x', y: { field: 'a', label: 'Apples' }, yAxis: { scale: 'log' } }),
    ),
  ).toEqual(['x', false, 'Apples', undefined, undefined, undefined]);
  const days = [{ d: '2026-11-01', a: 1 }];
  expect(titles(lineChart.spec({ data: days, x: 'd', y: 'a' }))).toEqual([
    'd',
    false,
    'a',
    false,
    undefined,
    undefined,
  ]);
  expect(titles(lineChart.spec({ data: days, x: 'd', y: 'a', xAxis: { label: 'Day' } }))).toEqual([
    'Day',
    undefined,
    'a',
    false,
    undefined,
    undefined,
  ]);
  const text = [{ x: 1, t: 'p' }];
  expect(titles(scatterChart.spec({ data: text, x: 'x', y: 't' }))).toEqual([
    'x',
    false,
    't',
    false,
    undefined,
    undefined,
  ]);
  expect(titles(scatterChart.spec({ data: text, x: 'x', y: { field: 't', label: 'Kind' } }))).toEqual([
    'x',
    false,
    'Kind',
    undefined,
    undefined,
    undefined,
  ]);
  expect(
    titles(
      lineChart.spec({
        data: [] as { a: number; b: number }[],
        y: { field: 'a', label: 'Apples' },
        y2: { field: 'b', label: 'Bees' },
      }),
    ),
  ).toEqual(['', undefined, 'Apples', undefined, 'Bees', undefined]);
  expect(
    titles(
      lineChart.spec({
        data: [] as { a: number }[],
        y: { field: 'a', label: 'Apples' },
        yAxis: { label: false },
      }),
    ),
  ).toEqual(['', undefined, 'Apples', false, undefined, undefined]);
  expect(titles(lineChart.spec({ data: [] as { a: number; b: number }[], y: 'a', y2: 'b' }))).toEqual([
    '',
    undefined,
    '',
    undefined,
    'b',
    false,
  ]);
  expect(
    titles(
      lineChart.spec({ data: [] as { a: number; b: number }[], y: [{ field: 'a', label: 'Apples' }, 'b'] }),
    ),
  ).toEqual(['', undefined, '', undefined, undefined, undefined]);
});

test("update() keeps a single series' own label as the y title from no rows to rows and back, unless label is false", () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const rows = [] as { x: number; a: number }[];
  const c = lineChart(el, { ...KEPT, data: rows, x: 'x', y: { field: 'a', label: 'Apples' }, onLayout });
  const now = () => [axisTextOf(el).yTitle, onLayout.mock.lastCall![0].margin.left];
  const empty = now();
  expect(empty[0]).toEqual(['Apples']);
  c.update({
    data: [
      { x: 0, a: 1 },
      { x: 1, a: 2.5 },
    ],
  });
  expect(now()).toEqual(empty);
  c.update({ data: rows });
  expect(now()).toEqual(empty);
  c.update({ yAxis: { label: false } });
  const off = now();
  expect(off[0]).toEqual([]);
  expect(off[1]).toBeLessThan(empty[1] as number);
  c.update({
    data: [
      { x: 0, a: 1 },
      { x: 1, a: 2.5 },
    ],
  });
  expect(now()).toEqual(off);
  c.update({ data: rows });
  expect(now()).toEqual(off);
});

test("horizontal bars title the values by the series' own label or xAxis.label, and the categories by yAxis.label", () => {
  const titles = (o: Options) => [o.x!.label, o.x!.title, o.y!.label, o.y!.title];
  const bars = (p: object) => titles(barChart.spec({ data: TWO, x: 'c', horizontal: true, ...p }));
  expect(bars({ y: 'v' })).toEqual(['v', false, 'c', false]);
  expect(bars({ y: { field: 'v', label: 'Votes' } })).toEqual(['Votes', undefined, 'c', false]);
  expect(bars({ y: { field: 'v', label: 'Votes' }, xAxis: { label: false } })).toEqual([
    'Votes',
    false,
    'c',
    false,
  ]);
  expect(bars({ y: 'v', xAxis: { label: 'Share' }, yAxis: { label: 'Team' } })).toEqual([
    'Share',
    undefined,
    'Team',
    undefined,
  ]);
  expect(bars({ y: 'v', xAxis: { label: false }, yAxis: { label: false } })).toEqual([
    'v',
    false,
    'c',
    false,
  ]);
  const el = host();
  barChart(el, { ...KEPT, data: TWO, x: 'c', y: { field: 'v', label: 'Votes' }, horizontal: true });
  expect([axisTextOf(el).xTitle, axisTextOf(el).yTitle]).toEqual([['Votes'], []]);
  expect(el.querySelector('canvas')!.getAttribute('aria-label')).toBe('Votes by c: Votes');
});

test('an axis with no title still heads the tooltip and the table with its name', () => {
  const el = host();
  scatterChart(el, { ...A11Y_BOX, data: RISE, x: 'x', y: 'y', table: true });
  expect(axisTextOf(el).xTitle).toEqual([]);
  expect(el.querySelector('canvas')!.getAttribute('aria-label')).toBe('y by x: y');
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({ head: ['x', 'y'] });
  const bars = host();
  barChart(bars, { ...A11Y_BOX, data: TWO, x: 'c', y: 'v', xAxis: { label: false }, table: true });
  viewData(bars).click();
  expect(dataOf(bars)).toMatchObject({ head: ['c', 'v'] });
  const tipWith = (draw: (at: HTMLElement) => unknown) => {
    const at = host();
    draw(at);
    return textsOf(at)[1];
  };
  const off = { xAxis: { label: false }, yAxis: { label: false } } as const;
  const dots = { ...A11Y_BOX, data: RISE, x: 'x' as const, y: 'y' as const };
  expect(tipWith(at => scatterChart(at, dots))).toBe('y: 10, 100');
  expect(tipWith(at => scatterChart(at, { ...dots, ...off }))).toBe('y: 10, 100');
  const columns = { ...A11Y_BOX, data: TWO, x: 'c' as const, y: 'v' as const };
  expect(tipWith(at => barChart(at, columns))).toBe('a / v: 20');
  expect(tipWith(at => barChart(at, { ...columns, ...off }))).toBe('a / v: 20');
});

test("update() moves an axis' title and its room from a label to false, to none and back", () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(el, { ...KEPT, data: RISE, x: 'x', y: 'y', xAxis: { label: 'x' }, onLayout });
  const now = () => [axisTextOf(el).xTitle, onLayout.mock.lastCall![0].margin.bottom];
  expect(now()).toEqual([['x'], 44]);
  c.update({ xAxis: { label: false } });
  expect(now()).toEqual([[], 26]);
  c.update({ xAxis: {} });
  expect(now()).toEqual([[], 26]);
  c.update({ xAxis: { label: 'x' } });
  expect(now()).toEqual([['x'], 44]);
});

test('plot() and mount() draw no title for an axis with title: false, which its label still names', () => {
  const drawn = (draw: typeof plot, title?: false) => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    draw(el, {
      width: 300,
      height: 200,
      x: { domain: 'nice', label: 'Across', ...(title === false && { title }) },
      y: { domain: 'nice', label: 'Up', ...(title === false && { title }) },
      marks: [line({ x: [0, 1], y: [0, 1], label: 'a', color: RED })],
      use: [onLayoutOf(onLayout)],
    });
    return {
      text: axisTextOf(el),
      margin: onLayout.mock.lastCall![0].margin,
      named: el.querySelector('canvas')!.getAttribute('aria-label'),
    };
  };
  for (const draw of [plot, mount as unknown as typeof plot]) {
    const [shown, off] = [drawn(draw), drawn(draw, false)];
    expect([shown.text.xTitle, shown.text.yTitle]).toEqual([['Across'], ['Up']]);
    expect([off.text.xTitle, off.text.yTitle]).toEqual([[], []]);
    expect(off.margin.bottom).toBe(26);
    expect(off.margin.left).toBeLessThan(shown.margin.left);
    expect(off.named).toBe('Up by Across: a');
    expect(shown.named).toBe(off.named);
  }
});

test.each(withAxes)(
  '%s places its marks on the bounds of the axis shown when either axis is hidden',
  (_, draw, props) => {
    const margin = { top: 10, right: 20, bottom: 30, left: 40 };
    const [shown, ...hidden] = [{}, { xAxis: false }, { yAxis: false }, { xAxis: false, yAxis: false }].map(
      extra => shownAndHidden(draw, { ...props, margin }, extra)[1]!,
    );
    for (const h of hidden) {
      expect(h.layout.x!.domain).toEqual(shown!.layout.x!.domain);
      expect(h.layout.y!.domain).toEqual(shown!.layout.y!.domain);
    }
  },
);

test('a one-category bar chart under fixed margins draws its bar at the same pixels with the category axis shown or hidden', () => {
  const margin = { top: 10, right: 10, bottom: 30, left: 40 };
  const bar = (extra: object) => {
    const el = host();
    barChart(el, { data: [{ c: 'only', v: 5 }], x: 'c', y: 'v', colors: [RED], margin, ...KEPT, ...extra });
    const row = Array.from({ length: 300 }, (_, x) => near(pixel(el, x, 150), [...rgb(RED), 255]));
    return { left: row.indexOf(true), right: row.lastIndexOf(true), tall: tall(columnOf(el, 150), RED) };
  };
  const shown = bar({});
  expect(shown.right - shown.left).toBeGreaterThan(50);
  expect(shown.tall).toBeGreaterThan(50);
  expect(bar({ xAxis: false })).toEqual(shown);
});

test.each(withAxes)(
  '%s with grid: false draws no grid lines and keeps its tick marks and text',
  (_, draw, props) => {
    const [shown, plain] = shownAndHidden(draw, props, { grid: false });
    expect(gridAt(shown!.el, shown!.layout)).toBeGreaterThan(0);
    expect(gridAt(plain!.el, plain!.layout)).toBe(0);
    expect(plain!.text).toEqual(shown!.text);
    expect(plain!.layout.margin).toEqual(shown!.layout.margin);
  },
);

/** Device pixels of the grid's colour in the row just under the plot's top edge, which only vertical lines cross. */
const acrossAt = (el: HTMLElement, layout: Layout) => {
  const c = el.querySelector('canvas')!;
  const y = Math.round((layout.margin.top + 2) * devicePixelRatio);
  const d = c.getContext('2d')!.getImageData(0, y, c.width, 1).data;
  return Array.from({ length: c.width }, (_, i) => [...d.subarray(i * 4, i * 4 + 4)]).filter(p =>
    near(p, [...rgb(light.grid), 255]),
  ).length;
};
const gridOn = (el: HTMLElement, layout: Layout) => ({
  x: acrossAt(el, layout) > 0,
  y: gridAt(el, layout) > 0,
});

test.each(withAxes)(
  "%s draws grid: 'x' at the x ticks, 'y' at the y ticks, 'both' both, true and none the y lines, through updates",
  (_, draw, props) => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    const c = draw(el, { ...props, ...KEPT, onLayout, grid: 'x' });
    const lines = () => gridOn(el, onLayout.mock.lastCall![0]);
    expect(lines()).toEqual({ x: true, y: false });
    c.update({ grid: 'y' });
    expect(lines()).toEqual({ x: false, y: true });
    c.update({ grid: 'both' });
    expect(lines()).toEqual({ x: true, y: true });
    c.update({ grid: true });
    expect(lines()).toEqual({ x: false, y: true });
    c.update({ grid: undefined });
    expect(lines()).toEqual({ x: false, y: true });
    c.update({ grid: false });
    expect(lines()).toEqual({ x: false, y: false });
  },
);

test.each(withAxes)(
  "%s with grid: 'both' loses the lines of the axis it hides and keeps the other's",
  (_, draw, props) => {
    const [noX, noY] = [{ xAxis: false }, { yAxis: false }].map(hide => {
      const el = host();
      const onLayout = vi.fn<(layout: Layout) => void>();
      draw(el, { ...props, ...KEPT, onLayout, grid: 'both', ...hide });
      return gridOn(el, onLayout.mock.lastCall![0]);
    });
    expect(noX).toEqual({ x: false, y: true });
    expect(noY).toEqual({ x: true, y: false });
  },
);

test.each(withAxes)(
  '%s throws on another string as grid, built and updated, and keeps what it drew',
  (_, draw, props) => {
    const message = "grid takes true, false, 'x', 'y' or 'both'";
    for (const wrong of ['', 'X', 'z', 'both '])
      expect(() => draw(host(), { ...props, ...KEPT, grid: wrong })).toThrow(message);
    const el = host();
    const c = draw(el, { ...props, ...KEPT, grid: 'x' });
    const before = el.querySelector('canvas')!.toDataURL();
    expect(() => c.update({ grid: 'Y' })).toThrow(message);
    expect(el.querySelector('canvas')!.toDataURL()).toBe(before);
  },
);

test('spec() throws on another string as grid, as the chart does, and keeps the no-axes error where there are no axes', () => {
  const message = "grid takes true, false, 'x', 'y' or 'both'";
  for (const wrong of ['', 'X', 'z', 'both '])
    expect(() => lineChart.spec({ data: [1, 2], grid: wrong as never })).toThrow(message);
  expect(lineChart.spec({ data: [1, 2], grid: 'x' }).grid).toBe('x');
  expect(() =>
    pieChart.spec({ data: [{ name: 'a', n: 1 }], label: 'name', value: 'n', grid: 'z' } as never),
  ).toThrow('grid does not apply, as there are no axes');
});

const AB = [
  { x: 1, a: 1, b: 3 },
  { x: 2, a: 2, b: 1 },
  { x: 3, a: 3, b: 2 },
];
const FOCUS_KINDS: [string, (el: HTMLElement, p: object) => PublicChart<object>, object][] = [
  ['lineChart', lineChart as never, { data: AB, x: 'x', y: ['a', 'b'], ...KEPT }],
  ['areaChart', areaChart as never, { data: AB, x: 'x', y: ['a', 'b'], ...KEPT }],
  ['barChart', barChart as never, { data: AB, x: 'x', y: ['a', 'b'], ...KEPT }],
  [
    'scatterChart',
    scatterChart as never,
    {
      data: AB.flatMap(r => [
        { x: r.x, y: r.a, s: 'a' },
        { x: r.x, y: r.b, s: 'b' },
      ]),
      x: 'x',
      y: 'y',
      series: 's',
      ...KEPT,
    },
  ],
  ['comboChart', comboChart as never, { data: AB, x: 'x', lines: 'a', bars: 'b', ...KEPT }],
  [
    'radarChart',
    radarChart as never,
    { data: AB.map(r => ({ ...r, x: `${r.x}` })), x: 'x', y: ['a', 'b'], ...KEPT },
  ],
  [
    'mount',
    mount as never,
    {
      width: 300,
      height: 200,
      dim: 0.3,
      x: { domain: [0, 1], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [
        line({ x: [0, 1], y: [0, 1], label: 'a', color: RED, width: 4 }),
        line({ x: [0, 1], y: [1, 0], label: 'b', color: BLUE, width: 4 }),
      ],
    },
  ],
];

test.each(FOCUS_KINDS)(
  '%s draws focused over the other series, dimmed, until null; an unknown id or an update without it changes nothing',
  (_, draw, props) => {
    const el = host();
    const shot = () => el.querySelector('canvas')!.toDataURL();
    const c = draw(el, props);
    const plain = shot();
    c.update({ focused: 'a' });
    const a = shot();
    expect(a).not.toBe(plain);
    c.update({ focused: 'b' });
    expect(shot()).not.toBe(a);
    c.update({ focused: 'nobody' });
    expect(shot()).toBe(plain);
    c.update({ focused: 'a' });
    c.update({ focused: undefined });
    expect(shot()).toBe(a);
    const other = host();
    draw(other, { ...props, focused: 'a' });
    expect(other.querySelector('canvas')!.toDataURL()).toBe(a);
    c.update({ focused: null });
    expect(shot()).toBe(plain);
  },
);

test.each(FOCUS_KINDS.filter(([name]) => name !== 'mount'))(
  '%s made again for a feature keeps focused',
  (_, draw, props) => {
    const shotOf = (extra: object) => {
      const el = host();
      draw(el, { ...props, ...extra });
      return el.querySelector('canvas')!.toDataURL();
    };
    const el = host();
    const c = draw(el, { ...props, focused: 'a' });
    const first = c.chart;
    c.update({ legend: true });
    expect(c.chart).not.toBe(first);
    expect(el.querySelector('canvas')!.toDataURL()).toBe(shotOf({ legend: true, focused: 'a' }));
    expect(el.querySelector('canvas')!.toDataURL()).not.toBe(shotOf({ legend: true }));
  },
);

test('an update of focused alone reaches the core as it is and keeps a tooltip held by a tap and a brush', async () => {
  const onBrush = vi.fn();
  const el = host();
  const c = lineChart(el, { data: AB, x: 'x', y: ['a', 'b'], ...KEPT, brush: true, onBrush });
  const spy = vi.spyOn(c.chart, 'update');
  tap(el, 150, 100);
  const shown = tipOf(el);
  expect(shown()).toBe(true);
  c.update({ focused: 'a' });
  expect(shown()).toBe(true);
  c.update({ focused: 'a' });
  expect(keysOf(spy)).toEqual([['focused']]);

  drag(el, [60, 100], [200, 100]);
  expect(onBrush).toHaveBeenCalledTimes(1);
  c.update({ focused: 'b' });
  await nextFrame();
  expect(onBrush).toHaveBeenCalledTimes(1);
});

test.each(
  LOCALE_KINDS.filter(([name]) =>
    [
      'pieChart',
      'funnelChart',
      'radialBarChart',
      'sankeyChart',
      'treemapChart',
      'sunburstChart',
      'heatmapChart',
      'histogramChart',
      'boxPlotChart',
      'candlestickChart',
    ].includes(name),
  ) as unknown as [string, (el: HTMLElement, p: object) => PublicChart<object>, object][],
)(
  '%s throws on a focused id made, updated or as a spec, keeps what it drew, and takes null',
  (_, draw, given) => {
    const props = { ...given, ...KEPT };
    expect(() => draw(host(), { ...props, focused: 'a' })).toThrow(FOCUS_THROWS);
    for (const focused of [['a'], [], { ids: ['a'], pin: true }, 1])
      expect(() => draw(host(), { ...props, focused })).toThrow(FOCUS_THROWS);
    expect(() => (draw as unknown as { spec(p: object): unknown }).spec({ ...given, focused: 'a' })).toThrow(
      FOCUS_THROWS,
    );
    const el = host();
    const c = draw(el, { ...props, focused: null });
    const before = el.querySelector('canvas')!.toDataURL();
    expect(() => c.update({ focused: 'a' })).toThrow(FOCUS_THROWS);
    expect(() => c.update({ focused: ['a'] })).toThrow(FOCUS_THROWS);
    expect(el.querySelector('canvas')!.toDataURL()).toBe(before);
    expect(() => c.update({ focused: null, colors: [RED, BLUE] })).not.toThrow();
  },
);

const SHAPE_THROWS = 'focused takes an id, a list of ids or { ids, pin }';
const WRONG_FOCUS = [
  Array(1),
  { ids: Array(2).fill('a', 1) },
  1,
  0,
  true,
  {},
  { ids: 'a' },
  { ids: [1] },
  [1],
  ['a', null],
  { ids: ['a'], pin: 'yes' },
];
const shotIn = (el: HTMLElement) => el.querySelector('canvas')!.toDataURL();

test.each(FOCUS_KINDS)(
  '%s lights a list as one id, dims every series for a list that names none, and keeps its chart across a string, a list and null',
  (_, draw, props) => {
    const shotOf = (focused: unknown) => {
      const el = host();
      draw(el, { ...props, focused });
      return shotIn(el);
    };
    const [plain, a, b] = [shotOf(undefined), shotOf('a'), shotOf('b')];
    expect(shotOf(['a'])).toBe(a);
    expect(shotOf({ ids: ['a'] })).toBe(a);
    expect(shotOf({ ids: ['a'], pin: true })).toBe(a);
    const none = shotOf([]);
    expect(none).not.toBe(plain);
    expect(shotOf(['nobody'])).toBe(none);
    expect(shotOf('nobody')).toBe(plain);

    const el = host();
    const c = draw(el, props);
    const [chart, canvas] = [c.chart, el.querySelector('canvas')];
    c.update({ focused: 'a' });
    expect(shotIn(el)).toBe(a);
    c.update({ focused: ['b'] });
    expect(shotIn(el)).toBe(b);
    const spy = vi.spyOn(c.chart, 'update');
    c.update({ focused: ['b'] });
    c.update({ focused: { ids: ['b'] } });
    expect(spy).not.toHaveBeenCalled();
    expect(shotIn(el)).toBe(b);
    spy.mockRestore();
    c.update({ focused: 'a' });
    expect(shotIn(el)).toBe(a);
    c.update({ focused: [] });
    expect(shotIn(el)).toBe(none);
    c.update({ focused: undefined });
    expect(shotIn(el)).toBe(none);
    c.update({ focused: null });
    expect(shotIn(el)).toBe(plain);
    expect(c.chart).toBe(chart);
    expect(el.querySelector('canvas')).toBe(canvas);
  },
);

test.each([
  ...FOCUS_KINDS,
  ['mountBare', mountBare as never, FOCUS_KINDS.at(-1)![2]] as (typeof FOCUS_KINDS)[number],
])(
  '%s throws on a focused of another shape, made and updated, and keeps the list it lights',
  (_, draw, props) => {
    for (const wrong of WRONG_FOCUS)
      expect(() => draw(host(), { ...props, focused: wrong })).toThrow(SHAPE_THROWS);
    const el = host();
    const c = draw(el, { ...props, focused: ['a'] });
    const lit = shotIn(el);
    for (const wrong of WRONG_FOCUS) expect(() => c.update({ focused: wrong })).toThrow(SHAPE_THROWS);
    expect(shotIn(el)).toBe(lit);
  },
);

test('spec() throws on a focused of another shape, and gives a list to plot() as a focusing() feature', () => {
  for (const wrong of WRONG_FOCUS)
    expect(() => lineChart.spec({ data: AB, x: 'x', y: ['a', 'b'], focused: wrong as never })).toThrow(
      SHAPE_THROWS,
    );
  const spec = (focused: LineChartProps<typeof AB>['focused']) =>
    lineChart.spec({ data: AB, x: 'x', y: ['a', 'b'], ...KEPT, dim: 0.3, focused });
  expect(spec(['a']).focused).toBe(null);
  const shot = (o: Options) => {
    const el = host();
    plot(el, o);
    return shotIn(el);
  };
  expect(shot(spec(['a']))).toBe(shot(spec('a')));
  expect(shot(spec({ ids: ['a'], pin: true }))).toBe(shot(spec('a')));
});

test('an update without focused, and a failed update, keep the list the chart lit before it', () => {
  const el = host();
  const c = lineChart(el, { data: AB, x: 'x', y: ['a', 'b'], ...KEPT, focused: ['a'] });
  const lit = shotIn(el);
  c.update({ focused: undefined });
  expect(shotIn(el)).toBe(lit);
  expect(() => c.update({ focused: ['b'], grid: 'z' as never })).toThrow(
    "grid takes true, false, 'x', 'y' or 'both'",
  );
  expect(shotIn(el)).toBe(lit);
  expect(() => c.update({ focused: ['b'], legend: true, grid: 'z' as never })).toThrow(
    "grid takes true, false, 'x', 'y' or 'both'",
  );
  expect(shotIn(el)).toBe(lit);
});

const armProps = (name: string) => {
  const rows = Array.from({ length: 11 }, (_, x) => ({ x, a: 1, b: 2, c: 3 }));
  return name === 'mount'
    ? {
        ...KEPT,
        dim: 0.3,
        crosshair: false,
        use: [legend()],
        y: { domain: [0, 4], label: '' },
        x: { domain: [0, 10], label: '' },
        marks: (['a', 'b', 'c'] as const).map((k, i) =>
          line({ x: rows.map(r => r.x), y: rows.map(r => r[k]), label: k, color: [RED, BLUE, GREEN][i]! }),
        ),
      }
    : {
        ...KEPT,
        legend: true,
        data: rows,
        x: 'x',
        y: ['a', 'b', 'c'],
        crosshair: false,
        yAxis: { domain: [0, 4] },
      };
};
const ARM_DOORS = [
  ['lineChart', lineChart as never],
  ['mount', mount as never],
] as [string, (el: HTMLElement, p: object) => PublicChart<object>][];

test.each(ARM_DOORS)(
  '%s: a list given after the pointer or the legend has focused a series yields to it, and a pin let go gives it back',
  (name, draw) => {
    const props = armProps(name);
    const shotOf = (focused: unknown) => {
      const el = host();
      draw(el, { ...props, focused });
      return shotIn(el);
    };
    const made = () => {
      const el = host();
      let layout: Layout | undefined;
      const c = draw(el, { ...props, focused: null, onLayout: (l: Layout) => (layout = l) });
      return { el, c, layout: layout! };
    };
    const entry = (el: HTMLElement, id: string) =>
      [...el.querySelectorAll('span')]
        .find(s => s.textContent === id)!
        .dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));

    const pointed = made();
    hover(pointed.el, pointed.layout.xPx!(5), pointed.layout.yPx!(3));
    expect(shotIn(pointed.el)).toBe(shotOf('c'));
    pointed.c.update({ focused: ['a'] });
    expect(shotIn(pointed.el)).toBe(shotOf('c'));
    pointed.c.update({ focused: { ids: ['a'], pin: true } });
    expect(shotIn(pointed.el)).toBe(shotOf('a'));
    pointed.c.update({ focused: null });
    expect(shotIn(pointed.el)).toBe(shotOf('c'));

    const listed = made();
    entry(listed.el, 'b');
    expect(shotIn(listed.el)).toBe(shotOf('b'));
    listed.c.update({ focused: { ids: ['a'], pin: true } });
    expect(shotIn(listed.el)).toBe(shotOf('a'));
    listed.c.update({ focused: ['a'] });
    expect(shotIn(listed.el)).toBe(shotOf('b'));
  },
);

test.each(ARM_DOORS)(
  '%s: once its list is gone the legend and the pointer share the focus as on a chart that never had one',
  (name, draw) => {
    const props = armProps(name);
    const run = (focused: unknown[]) => {
      const el = host();
      let layout: Layout | undefined;
      const c = draw(el, { ...props, onLayout: (l: Layout) => (layout = l) });
      for (const f of focused) c.update({ focused: f });
      hover(el, layout!.xPx!(5), layout!.yPx!(3));
      [...el.querySelectorAll('span')]
        .find(s => s.textContent === 'b')!
        .dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
      document.body.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', bubbles: true }));
      return shotIn(el);
    };
    const never = run([]);
    expect(run([['a'], null])).toBe(never);
    expect(run([{ ids: ['a'], pin: true }, 'a', null])).toBe(never);
    expect(run([['a']])).not.toBe(never);
  },
);

test.each([
  ['lineChart', lineChart as never],
  ['mount', mount as never],
] as [string, (el: HTMLElement, p: object) => PublicChart<object>][])(
  "%s: an onHover that pins an arm's series while the pointer is on one keeps both lit, and leaving pin out gives the pointer its own again",
  (name, draw) => {
    const rows = Array.from({ length: 11 }, (_, x) => ({ x, a: 1, b: 2, c: 3 }));
    const props =
      name === 'mount'
        ? {
            ...KEPT,
            dim: 0.3,
            crosshair: false,
            y: { domain: [0, 4], label: '' },
            x: { domain: [0, 10], label: '' },
            marks: (['a', 'b', 'c'] as const).map((k, i) =>
              line({
                x: rows.map(r => r.x),
                y: rows.map(r => r[k]),
                label: k,
                color: [RED, BLUE, GREEN][i]!,
              }),
            ),
          }
        : { ...KEPT, data: rows, x: 'x', y: ['a', 'b', 'c'], crosshair: false, yAxis: { domain: [0, 4] } };
    const shotOf = (focused: unknown) => {
      const el = host();
      draw(el, { ...props, focused });
      return shotIn(el);
    };
    const el = host();
    let pinned = true;
    let layout: Layout | undefined;
    const c = draw(el, {
      ...props,
      onLayout: (l: Layout) => (layout = l),
      onHover: (h: Hover | null) =>
        h && c.update({ focused: pinned ? { ids: ['a', 'b'], pin: true } : { ids: ['a', 'b'] } }),
    });
    hover(el, layout!.xPx!(5), layout!.yPx!(1));
    expect(shotIn(el)).toBe(shotOf({ ids: ['a', 'b'], pin: true }));
    pinned = false;
    c.update({ focused: { ids: ['a', 'b'] } });
    expect(shotIn(el)).toBe(shotOf('a'));
    expect(shotIn(el)).not.toBe(shotOf(['a', 'b']));
  },
);

test("with horizontal, grid: 'y' draws the lines at the categories and 'x' those at the value ticks, as true does", () => {
  const lines = (grid: unknown) => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    barChart(el, {
      ...KEPT,
      data: SIDED,
      x: 'c',
      y: 'v',
      horizontal: true,
      xAxis: { domain: [-4, 4], step: 1 },
      onLayout,
      grid: grid as never,
    });
    return gridOn(el, onLayout.mock.lastCall![0]);
  };
  expect(lines(true)).toEqual({ x: true, y: false });
  expect(lines(undefined)).toEqual({ x: true, y: false });
  expect(lines('x')).toEqual({ x: true, y: false });
  expect(lines('y')).toEqual({ x: false, y: true });
  expect(lines('both')).toEqual({ x: true, y: true });
});

test("mount() takes grid: 'x', 'y' and 'both', and throws on another string, as plot() does", () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const marks = [line({ x: [0, 10], y: [0, 100], color: RED })];
  const c = mount(el, { ...KEPT, marks, onLayout, grid: 'x' });
  const lines = () => gridOn(el, onLayout.mock.lastCall![0]);
  expect(lines()).toEqual({ x: true, y: false });
  c.update({ grid: 'both' });
  expect(lines()).toEqual({ x: true, y: true });
  c.update({ grid: 'y' });
  expect(lines()).toEqual({ x: false, y: true });
  expect(() => c.update({ grid: 'z' as never })).toThrow("grid takes true, false, 'x', 'y' or 'both'");
  expect(() => mount(host(), { ...KEPT, marks, grid: 'z' as never })).toThrow(
    "grid takes true, false, 'x', 'y' or 'both'",
  );
});

test("grid: 'x', 'y' and 'both' throw on the charts without axes, as grid: false does", () => {
  const rows = [{ name: 'a', n: 1 }];
  for (const [name, chart] of [
    ['pieChart', pieChart],
    ['funnelChart', funnelChart],
  ] as const)
    for (const grid of ['x', 'y', 'both'] as const)
      expect(() => chart.spec({ data: rows, label: 'name', value: 'n', grid } as never)).toThrow(
        `${name}: grid does not apply, as there are no axes`,
      );
});

test('grid, xAxis: false and yAxis: false follow an update, both ways', () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(el, { data: RISE, x: 'x', y: 'y', ...KEPT, onLayout });
  const grid = () => gridAt(el, onLayout.mock.lastCall![0]);
  const lines = grid();
  expect(lines).toBeGreaterThan(0);
  c.update({ grid: false });
  expect(grid()).toBe(0);
  c.update({ grid: undefined });
  expect(grid()).toBe(lines);
  c.update({ yAxis: false, xAxis: false });
  expect(axisTextOf(el)).toEqual({ xTicks: [], xTitle: [], yTicks: [], yTitle: [] });
  expect(grid()).toBe(0);
  c.update({ yAxis: undefined, xAxis: undefined });
  expect(axisTextOf(el).yTicks.length).toBeGreaterThan(0);
  expect(grid()).toBe(lines);
});

test('mount() takes grid: false and an axis given hidden, as plot() does', () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const marks = [line({ x: [0, 10], y: [0, 100], color: RED })];
  const c = mount(el, { ...KEPT, marks, onLayout });
  const grid = () => gridAt(el, onLayout.mock.lastCall![0]);
  expect(grid()).toBeGreaterThan(0);
  c.update({ grid: false });
  expect(grid()).toBe(0);
  expect(axisTextOf(el).yTicks.length).toBeGreaterThan(0);
  c.update({ grid: true, y: { domain: 'nice', label: '', hidden: true } });
  expect(grid()).toBe(0);
  expect(axisTextOf(el).yTicks).toEqual([]);
  expect(onLayout.mock.lastCall![0].y!.domain).toEqual([0, 100]);
});

const turnedTicks = (el: HTMLElement, deg: number) =>
  [...el.querySelectorAll('div')].filter(d => d.style.transform.includes(`rotate(${deg}deg) translate`));

test.each(withAxes)('%s with xAxis: { rotate: -45 } turns every x tick label', (_, draw, props) => {
  const el = host();
  draw(el, { ...props, ...KEPT, xAxis: { rotate: -45 } });
  expect(turnedTicks(el, -45).length).toBeGreaterThan(0);
  expect(axisTextOf(el).xTicks).toEqual([]);
});

test('xAxis.rotate follows an update under a given margin, and a rotate outside -90 to 90 throws from update()', () => {
  const el = host();
  const margin = { top: 10, right: 10, bottom: 60, left: 40 };
  const c = lineChart(el, { data: RISE, x: 'x', y: 'y', ...KEPT, margin, xAxis: { rotate: -45 } });
  const count = turnedTicks(el, -45).length;
  expect(count).toBeGreaterThan(0);
  c.update({ xAxis: { rotate: 45 } });
  expect(turnedTicks(el, 45)).toHaveLength(count);
  expect(turnedTicks(el, -45)).toEqual([]);
  expect(() => c.update({ xAxis: { rotate: 100 } })).toThrow('rotate takes -90 to 90');
  expect(() => lineChart(host(), { data: RISE, x: 'x', y: 'y', xAxis: { rotate: -100 } })).toThrow(
    'rotate takes -90 to 90',
  );
  c.update({ xAxis: {} });
  expect(axisTextOf(el).xTicks).toHaveLength(count);
});

test('mount() takes an x axis rotate, as plot() does', () => {
  const el = host();
  const marks = [line({ x: [0, 10], y: [0, 100], color: RED })];
  const x = { domain: 'nice' as const, label: '' };
  const c = mount(el, { ...KEPT, marks, x: { ...x, rotate: -90 } });
  expect(turnedTicks(el, -90).length).toBeGreaterThan(1);
  c.update({ x });
  expect(turnedTicks(el, -90)).toEqual([]);
});

test('grid, xAxis: false and yAxis: false throw on the charts without axes', () => {
  const rows = [{ name: 'a', from: 'a', to: 'b', n: 1, s: 1, t: 2 }];
  const tree = { name: 'r', children: [{ name: 'a', value: 1 }] };
  const charts: [string, { spec(p: object): Options }, object][] = [
    ['pieChart', pieChart as never, { data: rows, label: 'name', value: 'n' }],
    ['funnelChart', funnelChart as never, { data: rows, label: 'name', value: 'n' }],
    ['radialBarChart', radialBarChart as never, { data: rows, label: 'name', value: 'n' }],
    ['radarChart', radarChart as never, { data: rows, x: 'name', y: ['s', 't'] }],
    ['sankeyChart', sankeyChart as never, { data: rows, source: 'from', target: 'to', value: 'n' }],
    ['treemapChart', treemapChart as never, { data: tree }],
    ['sunburstChart', sunburstChart as never, { data: tree }],
  ];
  for (const [name, chart, props] of charts) {
    expect(chart.spec(props).marks.length).toBeGreaterThan(0);
    for (const wrong of [{ grid: false }, { grid: true }, { xAxis: false }, { yAxis: false }])
      expect(() => chart.spec({ ...props, ...wrong })).toThrow(
        `${name}: ${Object.keys(wrong)[0]} does not apply, as there are no axes`,
      );
  }
});

test("barChart text: true writes each dodged bar's value in the y axis's format, else in the locale", () => {
  const data = [
    { c: 'a', p: 1234.5, q: 2 },
    { c: 'b', p: 3, q: 4 },
  ];
  const texts = (props: object) => {
    const el = host();
    barChart(el, { ...TEXT_BOX, data, x: 'c', y: ['p', 'q'], text: true, ...props });
    return barTexts(el).map(l => l.text);
  };
  expect(texts({})).toEqual(['1,234.5', '2', '3', '4']);
  expect(texts({ locale: 'de-DE' })).toEqual(['1.234,5', '2', '3', '4']);
  expect(texts({ locale: 'de-DE', yAxis: { format: (v: number) => `${v}%` } })).toEqual([
    '1234.5%',
    '2%',
    '3%',
    '4%',
  ]);
  expect(texts({ text: undefined })).toEqual([]);
});

test("barChart text on y2: a y2 bar's label takes y2Axis.format, a y bar's yAxis.format", () => {
  const el = host();
  barChart(el, {
    ...TEXT_BOX,
    data: [{ c: 'a', p: 1, q: 2 }],
    x: 'c',
    y: 'p',
    y2: 'q',
    yAxis: { format: v => `L${v}` },
    y2Axis: { format: v => `R${v}` },
    text: true,
  });
  expect(barTexts(el).map(l => l.text)).toEqual(['L1', 'R2']);
});

test('barChart text on a stack prints the net sum of its shown series at the end its sign points to', () => {
  const seen: [number, number | undefined][] = [];
  const stack = (up: number, down: number, hidden?: string[]) => {
    const el = host();
    barChart(el, {
      ...TEXT_BOX,
      data: [{ c: 'a', up, down }],
      x: 'c',
      y: ['up', 'down'],
      stack: true,
      hidden,
      text: (v, source) => (seen.push([v, source]), `net ${v}`),
    });
    return barTexts(el).map(l => [l.text, l.top < 150 ? 'top' : 'bottom']);
  };
  expect(stack(5, -3)).toEqual([['net 2', 'top']]);
  expect(stack(-5, -3)).toEqual([['net -8', 'bottom']]);
  expect(stack(5, -3, ['up'])).toEqual([['net -3', 'bottom']]);
  expect(stack(5, -3, ['down'])).toEqual([['net 5', 'top']]);
  expect(seen).toEqual([
    [2, undefined],
    [-8, undefined],
    [-3, undefined],
    [5, undefined],
  ]);
});

test("a legend click on a stack's first series changes the sum the text gets and moves the label", () => {
  const el = host();
  barChart(el, {
    ...TEXT_BOX,
    legend: true,
    data: [{ c: 'a', up: 5, down: -3 }],
    x: 'c',
    y: ['up', 'down'],
    stack: true,
    yAxis: { domain: [-5, 5] },
    text: true,
  });
  const before = barTexts(el);
  expect(before.map(l => l.text)).toEqual(['2']);
  hideFirst(el);
  const after = barTexts(el);
  expect(after.map(l => l.text)).toEqual(['-3']);
  expect(after[0]!.top).toBeGreaterThan(before[0]!.top);
});

test("barChart text as a function gets each bar's value and its row in data, and '' writes none", () => {
  const show = (data: unknown, props: object = {}) => {
    const el = host();
    barChart(el, {
      ...TEXT_BOX,
      data,
      x: 'c',
      y: 'v',
      text: (v: number, source: number | undefined) => (v === 7 ? '' : `${v}@${source}`),
      ...props,
    } as never);
    return barTexts(el).map(l => l.text);
  };
  expect(
    show(
      [
        { c: 'a', s: 'x', v: 1 },
        { c: 'a', s: 'y', v: 2 },
        { c: 'b', s: 'x', v: 3 },
        { c: 'b', s: 'y', v: 4 },
      ],
      { series: 's' },
    ),
  ).toEqual(['1@0', '2@1', '3@2', '4@3']);
  expect(
    show([
      { c: 'a', v: 1 },
      { c: null, v: 9 },
      { c: 'b', v: 2 },
      { c: 'd', v: 7 },
    ]),
  ).toEqual(['1@0', '2@2']);
  expect(show({ c: ['a', 'b'], v: [5, 6] })).toEqual(['5@0', '6@1']);
});

test('a cumulative bar a series has no row for gives the text function no source', () => {
  const el = host();
  const data = [
    { c: 'a', s: 'x', v: 1 },
    { c: 'b', s: 'x', v: 3 },
    { c: 'b', s: 'y', v: 2 },
  ];
  barChart(el, {
    ...TEXT_BOX,
    data,
    x: 'c',
    y: 'v',
    series: 's',
    cumulative: true,
    text: (v, source) => `${v}@${source === undefined ? '-' : data[source]!.c}`,
  });
  expect(
    barTexts(el)
      .map(l => l.text)
      .sort(),
  ).toEqual(['0@-', '1@a', '2@b', '4@b']);
});

test('barChart labels follow update() of the data, the text, the format and the locale, and go with text', () => {
  const el = host();
  const c = barChart(el, { ...TEXT_BOX, data: [{ c: 'a', v: 1000 }], x: 'c', y: 'v', text: true });
  const texts = () => barTexts(el).map(l => l.text);
  expect(texts()).toEqual(['1,000']);
  c.update({ data: [{ c: 'a', v: 2000 }] });
  expect(texts()).toEqual(['2,000']);
  c.update({ locale: 'de-DE' });
  expect(texts()).toEqual(['2.000']);
  c.update({ yAxis: { format: v => `${v} kg` } });
  expect(texts()).toEqual(['2000 kg']);
  c.update({ text: v => `v${v}` });
  expect(texts()).toEqual(['v2000']);
  c.update({ text: v => `w${v}` });
  expect(texts()).toEqual(['w2000']);
  c.update({ text: undefined });
  expect(texts()).toEqual([]);
  c.update({ text: true });
  expect(texts()).toEqual(['2000 kg']);
});

test("ctsim's two bar shapes are one barChart each: labelled with no y axis or grid and turned names, and lying with labels", () => {
  const ages = [
    { group: '18 to 24 years', share: 12 },
    { group: '25 to 34 years', share: 31 },
    { group: '35 to 44 years', share: 27 },
    { group: '45 years or more', share: 30 },
  ];
  const upright = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  barChart(upright, {
    ...TEXT_BOX,
    onLayout,
    data: ages,
    x: 'group',
    y: 'share',
    text: v => `${v}%`,
    yAxis: false,
    grid: false,
    xAxis: { rotate: -45 },
  });
  const labels = barTexts(upright);
  expect(labels.map(l => l.text)).toEqual(['12%', '31%', '27%', '30%']);
  for (const l of labels) expect(l.top).toBeGreaterThanOrEqual(0);
  expect(axisTextOf(upright).yTicks).toEqual([]);
  expect(gridAt(upright, onLayout.mock.lastCall![0])).toBe(0);
  expect(turnedTicks(upright, -45).map(d => d.textContent)).toEqual(ages.map(a => a.group));

  const lying = host();
  barChart(lying, {
    ...TEXT_BOX,
    data: [
      { answer: 'Yes', count: 1250 },
      { answer: 'No', count: 40 },
    ],
    x: 'answer',
    y: 'count',
    horizontal: true,
    text: true,
  });
  expect(
    barTexts(lying)
      .map(l => l.text)
      .sort(),
  ).toEqual(['1,250', '40']);
  expect(axisTextOf(lying).yTicks).toEqual(['Yes', 'No']);
});

test('comboChart takes no text: its bars stay unlabelled', () => {
  const el = host();
  comboChart(el, { ...TEXT_BOX, data: [{ m: 'a', v: 3 }], x: 'm', bars: 'v', text: true } as never);
  expect(barTexts(el)).toEqual([]);
  expect(el.textContent).not.toContain('3a');
});

test('bar labels add nothing to the data table, and the page text holds each label once', () => {
  const data = [
    { m: 'Jan', a: 10 },
    { m: 'Feb', a: 20 },
  ];
  const tabled = (text?: (v: number) => string) => {
    const el = host();
    barChart(el, { ...A11Y_BOX, data, x: 'm', y: 'a', table: true, text });
    viewData(el).click();
    return el;
  };
  const labelled = tabled(v => `#${v}`);
  expect(barTexts(labelled).map(l => l.text)).toEqual(['#10', '#20']);
  expect(dataOf(labelled)).toEqual(dataOf(tabled()));
  for (const t of ['#10', '#20']) expect(labelled.textContent!.split(t)).toHaveLength(2);
});

const LYING = { ...BOX, legend: false, colors: [RED, BLUE] } as const;
const SIDED = [
  { c: 'a', v: 2 },
  { c: 'b', v: -1 },
];
/** The tick labels on the left, top to bottom. */
const leftTicks = (el: HTMLElement) =>
  [...el.querySelectorAll('div')]
    .filter(d => !d.children.length && d.style.transform.startsWith('translate(-100%'))
    .sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))
    .map(d => d.textContent);

test('barChart horizontal lays the categories down the left, the first at the top, and the values along the bottom', () => {
  const el = host();
  barChart(el, { ...LYING, data: SIDED, x: 'c', y: 'v', horizontal: true, xAxis: { domain: [-2, 2] } });
  expect(isColor(pixel(el, 90, 25), RED)).toBe(true);
  expect(isColor(pixel(el, 40, 25), RED)).toBe(false);
  expect(isColor(pixel(el, 30, 75), RED)).toBe(true);
  expect(isColor(pixel(el, 60, 75), RED)).toBe(false);

  const upright = host();
  barChart(upright, { ...LYING, data: SIDED, x: 'c', y: 'v', yAxis: { domain: [-2, 2] } });
  expect(isColor(pixel(upright, 25, 10), RED)).toBe(true);
  expect(isColor(pixel(upright, 90, 25), RED)).toBe(false);

  const named = host();
  const long = 'a category with a long name';
  barChart(named, {
    ...KEPT,
    data: [
      { c: long, v: 3 },
      { c: 'b', v: 1 },
      { c: 'c', v: 2 },
    ],
    x: 'c',
    y: 'v',
    horizontal: true,
  });
  expect(leftTicks(named)).toEqual([long, 'b', 'c']);
  expect(axisTextOf(named).xTicks).toContain('2');
});

test('with horizontal, xAxis styles the values and yAxis the categories', () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  barChart(el, {
    ...KEPT,
    data: SIDED,
    x: 'c',
    y: 'v',
    horizontal: true,
    onLayout,
    text: true,
    xAxis: { format: v => `${v}%`, label: 'Share', domain: [-4, 4], rotate: -45 },
    yAxis: { label: 'Team' },
  });
  const turned = turnedTicks(el, -45).map(d => d.textContent);
  expect(turned).toContain('4%');
  expect(turned).not.toContain('a');
  expect(axisTextOf(el).xTitle).toEqual(['Share']);
  expect(axisTextOf(el).yTitle).toEqual(['Team']);
  expect(leftTicks(el)).toEqual(['a', 'b']);
  expect(onLayout.mock.lastCall![0].x!.domain).toEqual([-4, 4]);
  expect(
    barTexts(el)
      .map(l => l.text)
      .sort(),
  ).toEqual(['-1%', '2%']);
  expect(() => barChart.spec({ data: SIDED, horizontal: true, yAxis: { domain: [0, 'nice'] } })).toThrow(
    'barChart: yAxis.domain with one open end does not apply to categories',
  );
  expect(() =>
    barChart.spec({ data: SIDED, horizontal: true, xAxis: { domain: [0, 'nice'] } }),
  ).not.toThrow();
});

test('with horizontal, series dodge with the first on top in each category, and stack lays them end to end', () => {
  const data = [
    { c: 'a', s: 'p', v: 1 },
    { c: 'a', s: 'q', v: 2 },
  ];
  const dodged = host();
  barChart(dodged, {
    ...LYING,
    data,
    x: 'c',
    y: 'v',
    series: 's',
    horizontal: true,
    xAxis: { domain: [0, 4] },
  });
  expect(isColor(pixel(dodged, 10, 30), RED)).toBe(true);
  expect(isColor(pixel(dodged, 10, 70), BLUE)).toBe(true);
  expect(isColor(pixel(dodged, 40, 70), BLUE)).toBe(true);
  expect(isColor(pixel(dodged, 40, 30), RED)).toBe(false);

  const stacked = host();
  barChart(stacked, {
    ...LYING,
    data,
    x: 'c',
    y: 'v',
    series: 's',
    stack: true,
    horizontal: true,
    xAxis: { domain: [0, 4] },
  });
  expect(isColor(pixel(stacked, 10, 50), RED)).toBe(true);
  expect(isColor(pixel(stacked, 40, 50), BLUE)).toBe(true);
  expect(isColor(pixel(stacked, 60, 50), BLUE)).toBe(true);
  expect(isColor(pixel(stacked, 80, 50), BLUE)).toBe(false);
});

/** Whether a pixel within two CSS pixels up or down of y at x is inked in this colour, if only in part. */
const INK = '#123456';
const around = (el: HTMLElement, x: number, y: number, hex: string) =>
  [-2, -1, 0, 1, 2].some(d => {
    const p = pixel(el, x, y + d);
    return p[3]! > 0 && rgb(hex).every((v, i) => Math.abs(p[i]! - v) <= 3);
  });

test('with horizontal, errorBars lie across the value end of their own bar, dodged or alone', () => {
  const data = [
    { c: 'a', s: 'p', v: 2, lo: 1, hi: 3 },
    { c: 'a', s: 'q', v: 0.4, lo: 0.3, hi: 0.5 },
  ];
  const props: BarChartProps<typeof data> = {
    ...LYING,
    data,
    x: 'c',
    y: 'v',
    series: 's',
    horizontal: true,
    errorBars: { low: 'lo', high: 'hi' },
    xAxis: { domain: [0, 4] },
    theme: { ...light, text: INK },
  };
  const both = host();
  barChart(both, props);
  expect(around(both, 62, 30, INK)).toBe(true);
  expect(around(both, 62, 70, INK)).toBe(false);
  expect(around(both, 11, 70, INK)).toBe(true);
  const alone = host();
  barChart(alone, { ...props, hidden: ['p'] });
  expect(around(alone, 11, 50, INK)).toBe(true);
  expect(around(alone, 62, 50, INK)).toBe(false);
});

test('with horizontal, text sits white inside a bar it fits and beside one it does not, in the theme colour', () => {
  const el = host();
  barChart(el, {
    ...TEXT_BOX,
    data: [
      { c: 'a', v: 100 },
      { c: 'b', v: 2 },
      { c: 'c', v: -100 },
      { c: 'd', v: -2 },
    ],
    x: 'c',
    y: 'v',
    horizontal: true,
    text: true,
    margin: ZERO,
    xAxis: { domain: [-200, 200] },
  });
  const divs = [...el.querySelectorAll('div')].filter(
    d => !d.children.length && d.style.lineHeight === '16px' && d.style.position === 'absolute',
  );
  const at = (t: string) => {
    const d = divs.find(d => d.textContent === t)!;
    return {
      left: parseFloat(d.style.left),
      right: parseFloat(d.style.left) + parseFloat(d.style.width),
      color: d.style.color,
      top: parseFloat(d.style.top),
    };
  };
  const [big, small, below, short] = [at('100'), at('2'), at('-100'), at('-2')];
  expect(big.right).toBeLessThanOrEqual(300);
  expect(big.left).toBeGreaterThan(200);
  expect(big.color).toBe('rgb(255, 255, 255)');
  expect(small.left).toBeGreaterThan(201);
  expect(small.color).not.toBe('rgb(255, 255, 255)');
  expect(below.left).toBeGreaterThanOrEqual(100);
  expect(below.right).toBeLessThan(200);
  expect(below.color).toBe('rgb(255, 255, 255)');
  expect(short.right).toBeLessThan(199);
  expect(short.color).not.toBe('rgb(255, 255, 255)');
  expect(big.top).toBeLessThan(small.top);
  expect(small.top).toBeLessThan(below.top);
  expect(below.top).toBeLessThan(short.top);
});

test('barChart inks a value inside a bar dimmed by a hovered series or bar for the dimmed fill, and again once let go', () => {
  const PALE = '#fde68a';
  const inkOf = (el: HTMLElement, t: string) =>
    [...el.querySelectorAll('div')].find(
      d => !d.children.length && d.textContent === t && d.style.lineHeight === '16px',
    )!.style.color;
  const props = {
    ...TEXT_BOX,
    x: 'c',
    y: 'v',
    horizontal: true,
    text: true,
    margin: ZERO,
    theme: dark,
  } as const;
  const dodged = host();
  barChart(dodged, {
    ...props,
    data: [
      { c: 'a', s: 'p', v: 100 },
      { c: 'a', s: 'q', v: 99 },
    ],
    series: 's',
    colors: [PALE, PALE],
    xAxis: { domain: [0, 100] },
  });
  const one = host();
  barChart(one, {
    ...props,
    data: [
      { c: 'a', v: 100 },
      { c: 'b', v: 99 },
    ],
    colors: [PALE],
    xAxis: { domain: [0, 100] },
  });
  for (const el of [dodged, one]) {
    const full = inkOf(el, '100');
    expect(full).not.toBe('rgb(255, 255, 255)');
    const root = hover(el, 200, 225);
    expect([inkOf(el, '100'), inkOf(el, '99')]).toEqual(['rgb(255, 255, 255)', full]);
    root.dispatchEvent(new PointerEvent('pointerleave'));
    expect([inkOf(el, '100'), inkOf(el, '99')]).toEqual([full, full]);
  }
});

test('barChart inks a value inside a bar for its dimmed fill once an eased dim settles, and back once it eases out', async () => {
  const el = host();
  const c = barChart(el, {
    ...TEXT_BOX,
    animate: true,
    data: [
      { c: 'a', v: 100 },
      { c: 'b', v: 99 },
    ],
    x: 'c',
    y: 'v',
    horizontal: true,
    text: true,
    margin: ZERO,
    theme: dark,
    colors: ['#fde68a'],
    xAxis: { domain: [0, 100] },
  });
  await whenSettled(c);
  const ink = () =>
    [...el.querySelectorAll('div')].find(
      d => !d.children.length && d.textContent === '100' && d.style.lineHeight === '16px',
    )!.style.color;
  const full = ink();
  const root = hover(el, 200, 225);
  await whenSettled(c);
  expect(ink()).toBe('rgb(255, 255, 255)');
  root.dispatchEvent(new PointerEvent('pointerleave'));
  await whenSettled(c);
  expect(ink()).toBe(full);
});

test('barChart and pieChart write inside a light bar or slice in a dark ink and inside a dark one in white', () => {
  const inks = (el: HTMLElement) =>
    [...el.querySelectorAll('div')]
      .filter(d => !d.children.length && d.style.lineHeight === '16px' && d.style.position === 'absolute')
      .map(d => [d.textContent, d.style.color]);
  const [pale, navy, dark, white] = ['#fde68a', '#1e3a8a', 'rgb(102, 102, 119)', 'rgb(255, 255, 255)'];
  for (const [color, ink] of [
    [pale, dark],
    [navy, white],
  ]) {
    const el = host();
    barChart(el, {
      ...TEXT_BOX,
      data: [{ c: 'a', v: 100 }],
      x: 'c',
      y: 'v',
      horizontal: true,
      text: true,
      margin: ZERO,
      colors: [color!],
      xAxis: { domain: [0, 100] },
    });
    expect(inks(el)).toEqual([['100', ink]]);
  }
  const pie = host();
  pieChart(pie, {
    ...TEXT_BOX,
    data: [
      { name: 'p', n: 1 },
      { name: 'q', n: 1 },
    ],
    value: 'n',
    label: 'name',
    text: true,
    colors: [pale, navy],
  });
  expect(inks(pie)).toHaveLength(2);
  expect(inks(pie)).toEqual(
    expect.arrayContaining([
      ['50%', dark],
      ['50%', white],
    ]),
  );
});

test("with horizontal, the tooltip gives the category and the bar's own value, dodged, negative or stacked", () => {
  const data = [
    { c: 'a', s: 'p', v: -1 },
    { c: 'a', s: 'q', v: 2 },
  ];
  const dodged = host();
  barChart(dodged, {
    ...LYING,
    data,
    x: 'c',
    y: 'v',
    series: 's',
    horizontal: true,
    xAxis: { domain: [-2, 2] },
  });
  hover(dodged, 40, 30);
  expect(tipRows(dodged)).toEqual(['a · p: -1']);
  hover(dodged, 75, 70);
  expect(tipRows(dodged)).toEqual(['a · q: 2']);

  const stacked = host();
  const up = data.map(d => ({ ...d, v: Math.abs(d.v) }));
  barChart(stacked, {
    ...LYING,
    data: up,
    x: 'c',
    y: 'v',
    series: 's',
    stack: true,
    horizontal: true,
    xAxis: { domain: [0, 4] },
  });
  hover(stacked, 50, 50);
  expect(tipRows(stacked)).toEqual(['a · q: 2']);
  hover(stacked, 10, 50);
  expect(tipRows(stacked)).toEqual(['a · p: 1']);
});

test('lying grouped and stacked bars keep the nearest tooltip, keys and table of 0.15', async () => {
  const data = [
    { c: 'a', s: 'p', v: 1 },
    { c: 'a', s: 'q', v: 2 },
    { c: 'b', s: 'p', v: 3 },
  ];
  for (const stack of [false, true]) {
    const el = host();
    barChart(el, {
      ...LYING,
      data,
      x: 'c',
      y: 'v',
      series: 's',
      stack,
      table: true,
      horizontal: true,
      xAxis: { domain: [0, 4] },
    });
    hover(el, 30, 30);
    expect(tipRows(el)).toEqual(['a · q: 2']);
    viewData(el).click();
    expect(dataOf(el)).toMatchObject({
      head: ['c', 'p', 'q'],
      body: [
        ['a', '1', '2'],
        ['b', '3', ''],
      ],
    });
    groupOf(el).focus();
    await keys('{Home}');
    expect(said(el)).toEqual(['a · p: 1']);
    await keys('{ArrowDown}');
    expect(said(el)).toEqual(['b · p: 3']);
  }
});

test('horizontal refuses mode x and its options at build and at update(), and update() of horizontal swaps the reading each way', async () => {
  const data = [
    { c: 'a', s: 'p', v: 1 },
    { c: 'a', s: 'q', v: 2 },
  ];
  const props = {
    ...LYING,
    data,
    x: 'c',
    y: 'v',
    series: 's',
    table: true,
    xAxis: { domain: [0, 4] },
  } as const;
  const spec = (tooltip: object) => () => barChart.spec({ ...props, horizontal: true, tooltip } as never);
  const refused = (k: string) =>
    `barChart: tooltip: ${k} does not apply to horizontal bars, which show what is nearest`;
  expect(spec({ mode: 'x' })).toThrow(refused("mode 'x'"));
  for (const k of ['title', 'value', 'snap', 'after']) expect(spec({ [k]: String })).toThrow(refused(k));
  expect(spec({ title: { prefix: 'N: ' } })).toThrow(refused('title'));
  // Read before the tooltip's own checks, so a mistyped option still names horizontal.
  expect(spec({ title: 1 })).toThrow(refused('title'));
  for (const taken of [
    {},
    { mode: 'nearest' },
    { text: String, reach: 5, missing: null },
    { title: undefined },
  ])
    expect(spec(taken)).not.toThrow();
  expect(spec({ mode: 'y' })).toThrow("barChart: tooltip: mode takes 'x' or 'nearest'");

  for (const upright of [{}, { mode: 'nearest' }]) {
    const el = host();
    const c = barChart(el, { ...props, tooltip: upright } as never);
    const column = 'mode' in upright ? ['a · q: 2'] : ['a', 'p: 1', 'q: 2'];
    const read = async (x = 70) => {
      hover(el, x, 30);
      const tip = tipRows(el);
      groupOf(el).focus();
      await keys('{Home}');
      const keyed = said(el);
      viewData(el).click();
      const table = dataOf(el)!.body;
      viewData(el).click();
      return { tip, keyed, table };
    };
    const shown = await read();
    expect(shown.tip).toEqual(column);
    c.update({ horizontal: true });
    expect(await read(30)).toEqual({ tip: ['a · p: 1'], keyed: ['a · p: 1'], table: [['a', '1', '2']] });
    expect(() => c.update({ tooltip: { mode: 'x' } } as never)).toThrow(refused("mode 'x'"));
    expect(() => c.update({ horizontal: true, tooltip: { title: String } } as never)).toThrow(
      refused('title'),
    );
    hover(el, 30, 30);
    expect(tipRows(el)).toEqual(['a · p: 1']);
    c.update({ horizontal: false });
    expect(await read()).toEqual(shown);
  }
});

test('with horizontal, an x rule and an x zone are a value line and a value band across the categories', () => {
  const el = host();
  barChart(el, {
    ...LYING,
    data: [{ c: 'a', v: 1 }],
    x: 'c',
    y: 'v',
    horizontal: true,
    xAxis: { domain: [0, 4] },
    rules: [
      { x: 3, color: BLUE },
      { x: 2, color: PURE, width: 2, dash: [2, 4] },
    ],
    zones: [{ x: [1, 2], color: BLUE }],
  });
  const line = ruleOf(el, BLUE)!;
  expect([line.left, line.height, line.runs.length]).toEqual([75, 100, 1]);
  const dashed = ruleOf(el, PURE)!;
  expect([dashed.width, dashed.runs.slice(0, 2)]).toEqual([
    2,
    [
      [0, 3],
      [5, 9],
    ],
  ]);
  expect(pixel(el, 37, 95)[3]).toBeGreaterThan(0);
  expect(pixel(el, 60, 95)[3]).toBe(0);
  expect(pixel(el, 20, 95)[3]).toBe(0);
});

test('with horizontal, a y rule or zone and a category as x throw, and update() checks them as the first render does', () => {
  const base = { data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', horizontal: true } as const;
  const wrong = [
    [{ rules: [{ y: 1 }] }, 'barChart: rules[0] takes only x, in numbers, on a horizontal chart'],
    [
      { zones: [{ x: [0, 1] }, { y: [0, 1] }] },
      'barChart: zones[1] takes only x, in numbers, on a horizontal chart',
    ],
    [{ rules: [{ x: 'a' }] }, 'barChart: rules[0] takes only x, in numbers, on a horizontal chart'],
    [{ zones: [{ x: [0, 'a'] }] }, 'barChart: zones[0] takes only x, in numbers, on a horizontal chart'],
  ] as const;
  for (const [props, message] of wrong) {
    expect(() => barChart.spec({ ...base, ...props } as never)).toThrow(message);
    const c = barChart(host(), { ...base, ...BOX });
    expect(() => c.update(props as never)).toThrow(message);
    expect(() => barChart.spec({ ...base, horizontal: false, ...props } as never)).not.toThrow();
  }
  const end = /^barChart: (rules|zones)\[0\]\.x takes a number, a string or a Date$/;
  const flat = /^barChart: (rules|zones)\[0\] takes only x, in numbers, on a horizontal chart$/;
  const placed = (v: unknown) => [
    { rules: [{ x: v }] },
    { zones: [{ x: [v, 3] }] },
    { zones: [{ x: [3, v] }] },
  ];
  const throws = (props: object, message: RegExp) => {
    expect(() => barChart.spec({ ...base, ...props } as never)).toThrow(message);
    expect(() => barChart(host(), { ...base, ...BOX }).update(props as never)).toThrow(message);
  };
  for (const v of [{}, [], [1], true, false]) {
    for (const props of placed(v)) {
      throws(props, end);
      expect(() => barChart.spec({ ...base, horizontal: false, ...props } as never)).toThrow(end);
    }
  }
  // A lying chart takes only numbers: text and a Date keep its own message, and so does an end of a zone left out.
  for (const v of ['a', '', new Date(0)]) for (const props of placed(v)) throws(props, flat);
  for (const v of [null, undefined]) {
    const [rule, ...zones] = placed(v);
    throws(rule!, /^barChart: rules\[0\] takes x, y or y2$/);
    for (const props of zones) throws(props, flat);
  }
  for (const x of [
    ['a', {}],
    [null, []],
    [new Date(0), true],
  ]) {
    throws({ zones: [{ x }] }, end);
    expect(() => barChart.spec({ ...base, horizontal: false, zones: [{ x }] } as never)).toThrow(end);
  }
  const rules: Rule[] = [{ x: 0 }, { x: -2.5 }];
  const zones: Zone[] = [{ x: [0, 1] }];
  expect(() => barChart(host(), { ...base, ...BOX, rules, zones })).not.toThrow();
  for (const x of [{}, 3, [1], 'ab', 0, false, '']) {
    const pair = /^barChart: zones\[0\]\.x takes a pair \[from, to\]$/;
    expect(() => barChart.spec({ ...base, zones: [{ x }] } as never)).toThrow(pair);
    expect(() => barChart(host(), { ...base, ...BOX }).update({ zones: [{ x }] } as never)).toThrow(pair);
  }
  const wrongTypes = () => {
    // @ts-expect-error a rule on y takes a number
    lineChart.spec({ data: BOTH, rules: [{ y: 'a' }] });
  };
  expect(wrongTypes).toBeTypeOf('function');
});

test('with horizontal, zoom and brush act on y unless given axes, and a release reports the categories brushed', async () => {
  const data = Array.from({ length: 10 }, (_, i) => ({ c: 'c' + i, v: i + 1 }));
  const onViewChange = vi.fn();
  const zoomed = host();
  barChart(zoomed, { ...LYING, data, x: 'c', y: 'v', horizontal: true, zoom: true, onViewChange });
  await zoomIn(zoomed);
  const view = onViewChange.mock.lastCall![0];
  expect(view.y[1] - view.y[0]).toBeLessThan(10);
  expect(view.x).toEqual([0, 10]);

  const onBrush = vi.fn();
  const brushed = host();
  barChart(brushed, { ...LYING, data, x: 'c', y: 'v', horizontal: true, brush: true, onBrush });
  drag(brushed, [50, 10], [50, 50]);
  const range = onBrush.mock.lastCall![0];
  expect(range.x).toEqual([0, 10]);
  expect(range.y[0]).toBeCloseTo(0.5, 1);
  expect(range.y[1]).toBeCloseTo(4.5, 1);

  const onHover = vi.fn();
  const top = host();
  barChart(top, { ...LYING, data, x: 'c', y: 'v', horizontal: true, view: { y: [0, 2] }, onHover });
  expect(leftTicks(top)).toEqual(['c0', 'c1', 'c2']);
  hover(top, 5, 10);
  expect(onHover.mock.lastCall![0].hit).toMatchObject({ y: 0, source: 0 });

  onViewChange.mockClear();
  const along = host();
  barChart(along, { ...LYING, data, x: 'c', y: 'v', horizontal: true, zoom: { axes: 'x' }, onViewChange });
  await zoomIn(along);
  expect(onViewChange.mock.lastCall![0].y).toEqual([9.5, -0.5]);
});

test('a scatter zooms x and y unless given axes', async () => {
  const data = Array.from({ length: 11 }, (_, i) => ({ x: i, y: i }));
  const onViewChange = vi.fn();
  const both = host();
  scatterChart(both, { ...LYING, data, zoom: true, onViewChange });
  await zoomIn(both);
  const view = onViewChange.mock.lastCall![0];
  narrower(view.x, [0, 10]);
  narrower(view.y, [0, 10]);

  onViewChange.mockClear();
  const along = host();
  scatterChart(along, { ...LYING, data, zoom: { axes: 'x' }, onViewChange });
  await zoomIn(along);
  expect(onViewChange.mock.lastCall![0].y).toEqual([0, 10]);
});

test('with horizontal, the bars grow into view from the left', async () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  onTestFinished(() => void vi.useRealTimers());
  const el = host();
  barChart(el, {
    ...SIZE,
    legend: false,
    colors: [RED],
    data: [{ c: 'a', v: 4 }],
    x: 'c',
    y: 'v',
    horizontal: true,
    xAxis: { domain: [0, 4] },
    animate: { duration: 600 },
  });
  vi.advanceTimersByTime(100);
  expect(isColor(pixel(el, 5, 40), RED)).toBe(true);
  expect(pixel(el, 95, 40)[3]).toBe(0);
  vi.advanceTimersByTime(600);
  expect(isColor(pixel(el, 95, 40), RED)).toBe(true);
});

test('with horizontal, onHover and onClick hits carry the row of the data as source', () => {
  const data = [
    { c: 'p', s: 'a', v: 1 },
    { c: 'q', s: 'b', v: 2 },
    { c: null, s: 'a', v: 9 },
    { c: 'q', s: 'a', v: 3 },
  ];
  const hits = hitsOf((el, on) =>
    barChart(el, { ...BOX, data, x: 'c', y: 'v', series: 's', horizontal: true, legend: false, ...on }),
  );
  for (const h of hits) expect(data[h.source!]).toMatchObject({ s: h.group, v: h.x });
  expect(sourcesOf(hits)).toEqual([0, 1, 3]);
}, 60_000);

const helpOf = (el: HTMLElement) =>
  document.getElementById(groupOf(el).getAttribute('aria-describedby')!)!.textContent;
const LYING_ROWS = [
  { c: 'a', s: 'p', v: 1 },
  { c: 'a', s: 'q', v: 4 },
  { c: 'b', s: 'p', v: 2 },
  { c: 'b', s: 'q', v: 5 },
  { c: 'c', s: 'p', v: 3 },
  { c: 'c', s: 'q', v: 6 },
];

test('with horizontal, up and down step the categories, left and right change series, and the ring sits on the bar', async () => {
  const el = host();
  const onHover = vi.fn();
  barChart(el, { ...A11Y_BOX, data: LYING_ROWS, x: 'c', y: 'v', series: 's', horizontal: true, onHover });
  expect(helpOf(el)).toBe(
    'Up and down arrows step through the rows. Page Up and Page Down jump, Home and End go to the ends, left and right arrows change series.',
  );
  const ring = groupOf(el).querySelector<HTMLElement>('div[style*="border-radius"]')!;
  groupOf(el).focus();
  const steps = [
    ['{ArrowDown}', ['a · p: 1']],
    ['{ArrowDown}', ['b · p: 2']],
    ['{ArrowRight}', ['q', 'b · q: 5']],
    ['{ArrowUp}', ['a · q: 4']],
    ['{ArrowLeft}', ['p', 'a · p: 1']],
    ['{End}', ['c · p: 3']],
    ['{PageUp}', ['b · p: 2']],
    ['{PageDown}', ['c · p: 3']],
  ] as const;
  let last = Infinity;
  for (const [key, text] of steps) {
    await keys(key);
    expect(said(el)).toEqual(text);
    const { hit } = onHover.mock.lastCall![0]!;
    expect(parseFloat(ring.style.top)).toBeCloseTo(hit.py, 0);
    expect(parseFloat(ring.style.left)).toBeLessThan(hit.px);
    expect(hit.py).not.toBe(last);
    last = hit.py;
  }
});

const ABC = [
  { g: 'A', v: 2, lo: 1, hi: 3 },
  { g: 'B', v: 5, lo: 4, hi: 6 },
  { g: 'C', v: 8, lo: 7, hi: 9 },
];
/** The centres of three category rows, first to last, in a 100 px plot. */
const BANDS = [100 / 6, 50, 500 / 6];
const bandsOf = (reverse?: boolean) => (reverse ? BANDS.toReversed() : BANDS);
const ABC_PROPS = {
  ...BOX,
  data: ABC,
  x: 'v' as const,
  y: 'g' as const,
  xAxis: { domain: [0, 10] as [number, number] },
  colors: [RED],
  legend: false,
};

test('a text y reads top-down on a scatter, by name and by accessor, and yAxis.reverse puts the first at the bottom', () => {
  for (const by of [{ y: 'g' as const }, { y: (d: (typeof ABC)[number]) => d.g }])
    for (const reverse of [undefined, false, true]) {
      const el = host();
      const onLayout = vi.fn();
      scatterChart(el, { ...ABC_PROPS, ...by, yAxis: { reverse }, onLayout });
      const layout = lastLayout(onLayout);
      const rows = bandsOf(reverse);
      [0, 1, 2].forEach(i => expect(layout.yPx!(i)).toBeCloseTo(rows[i]!, 6));
      expect(layout.y!.domain).toEqual(reverse ? [-0.5, 2.5] : [2.5, -0.5]);
      expect([20, 50, 80].map((x, i) => isRed(el, x, Math.round(rows[i]!)))).toEqual([true, true, true]);
      expect(isRed(el, 20, Math.round(rows[2]!))).toBe(false);
    }
});

test('a heatmap of text rows has its first row at the top, one of numbers or dates its lowest at the bottom, and yAxis.reverse flips text', () => {
  const cells = (ys: unknown[]) => [
    { x: 'a', y: ys[0], v: 1 },
    { x: 'b', y: ys[1], v: 2 },
  ];
  const props = { ...BOX, x: 'x', y: 'y', value: 'v', grid: false, legend: false } as const;
  /** Whether the first row's cell, in the left column, is painted at the top. */
  const firstOnTop = (data: object[], yAxis?: object) => {
    const el = host();
    const onLayout = vi.fn();
    heatmapChart(el, { ...props, data, yAxis, onLayout } as never);
    const top = [inked(el, 25, 25), inked(el, 75, 25)];
    const bottom = [inked(el, 25, 75), inked(el, 75, 75)];
    expect([...top, ...bottom].filter(Boolean)).toHaveLength(2);
    return { top: top[0] && bottom[1], domain: lastLayout(onLayout).y!.domain };
  };
  expect(firstOnTop(cells(['P', 'Q']))).toEqual({ top: true, domain: [1.5, -0.5] });
  expect(firstOnTop(cells(['Q', 'P']))).toEqual({ top: true, domain: [1.5, -0.5] });
  expect(firstOnTop(cells(['P', 'Q']), { reverse: true })).toEqual({ top: false, domain: [-0.5, 1.5] });
  expect(firstOnTop(cells(['P', 'Q']), { reverse: false })).toEqual({ top: true, domain: [1.5, -0.5] });
  for (const ys of [
    [1, 2],
    [2, 1],
    ['2026-11-01', '2026-11-02'],
    ['2026-11-02', '2026-11-01'],
  ]) {
    const lowest = ys[0]! < ys[1]!;
    expect(firstOnTop(cells(ys))).toEqual({ top: !lowest, domain: [-0.5, 1.5] });
  }
});

test('horizontal bars put their first category at the top whatever it is read from, and yAxis.reverse at the bottom', () => {
  for (const cs of [
    ['a', 'b'],
    ['2026-11-01', '2026-11-02'],
    [1, 2],
  ])
    for (const reverse of [undefined, true]) {
      const el = host();
      const data = [
        { c: cs[0], v: 2 },
        { c: cs[1], v: 1 },
      ];
      barChart(el, {
        ...LYING,
        data,
        x: 'c',
        y: 'v',
        horizontal: true,
        xAxis: { domain: [0, 2] },
        yAxis: { reverse },
      });
      const [first, second] = reverse ? [75, 25] : [25, 75];
      expect([isColor(pixel(el, 90, first), RED), isColor(pixel(el, 90, second), RED)], String(cs)).toEqual([
        true,
        false,
      ]);
      expect(isColor(pixel(el, 40, second), RED)).toBe(true);
    }
});

test('horizontal dodged bars and their error bars mirror inside each category with yAxis.reverse, the first series lowest', () => {
  const data = [
    { c: 'a', s: 'p', v: 1, lo: 0.5, hi: 1.5 },
    { c: 'a', s: 'q', v: 4, lo: 3.5, hi: 4.5 },
  ];
  for (const reverse of [undefined, true]) {
    const el = host();
    barChart(el, {
      ...LYING,
      data,
      x: 'c',
      y: 'v',
      series: 's',
      horizontal: true,
      xAxis: { domain: [0, 10] },
      errorBars: { low: 'lo', high: 'hi' },
      yAxis: { reverse },
    });
    const [p, q] = reverse ? [70, 30] : [30, 70];
    expect([isColor(pixel(el, 5, p - 15), RED), isColor(pixel(el, 5, q + 15), BLUE)]).toEqual([true, true]);
    const barred = (y: number) => [-2, -1, 0, 1, 2].some(d => inked(el, 43, y + d));
    expect([barred(q), barred(p)]).toEqual([true, false]);
  }
});

test('with yAxis.reverse the legend of lying bars lists the series from the top: dodged, stacks in groups, one stack', () => {
  const data = ['p', 'q', 'r'].map((s, i) => ({ c: 'a', s, v: i + 1 }));
  const listed = (el: HTMLElement) => entriesOf(el).map(e => e.textContent);
  const lying = (more: object) => {
    const el = host();
    const c = barChart(el, {
      ...LYING,
      legend: true,
      data,
      x: 'c',
      y: 'v',
      series: 's',
      horizontal: true,
      ...more,
    });
    return [el, c] as const;
  };
  const [dodged, chart] = lying({ yAxis: { reverse: true } });
  expect(listed(dodged)).toEqual(['r', 'q', 'p']);
  entriesOf(dodged)[0]!.click();
  expect(entriesOf(dodged).map(e => e.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'true']);
  entriesOf(dodged)[0]!.click();
  chart.update({ hidden: ['q'] });
  expect(listed(dodged)).toEqual(['r', 'q', 'p']);
  chart.update({ yAxis: { reverse: false } });
  expect(listed(dodged)).toEqual(['p', 'q', 'r']);
  chart.update({ yAxis: { reverse: true } });
  expect(listed(dodged)).toEqual(['r', 'q', 'p']);
  expect(listed(lying({})[0])).toEqual(['p', 'q', 'r']);
  const grouped = { stack: true, group: { p: 'g', q: 'g' }, yAxis: { reverse: true } };
  expect(listed(lying(grouped)[0])).toEqual(['r', 'p', 'q']);
  expect(listed(lying({ stack: true, yAxis: { reverse: true } })[0])).toEqual(['p', 'q', 'r']);
  const upright = host();
  barChart(upright, { ...LYING, legend: true, data, x: 'c', y: 'v', series: 's' });
  expect(listed(upright)).toEqual(['p', 'q', 'r']);
});

test('an update of yAxis.reverse redraws on the scatter, the heatmap and horizontal bars, and an equal copy sends nothing', () => {
  const [dots, map, bars] = [host(), host(), host()];
  const charts: [PublicChart<object>, (y: number) => boolean][] = [
    [scatterChart(dots, ABC_PROPS) as never, y => isRed(dots, 20, Math.round(y))],
    [
      heatmapChart(map, {
        ...BOX,
        data: ABC,
        x: 'g',
        y: 'g',
        value: 'v',
        grid: false,
        legend: false,
      }) as never,
      y => inked(map, 100 / 6, y),
    ],
    [
      barChart(bars, {
        ...LYING,
        data: ABC.map(r => ({ ...r, v: 10 - r.v })),
        x: 'g',
        y: 'v',
        horizontal: true,
        xAxis: { domain: [0, 10] },
      }) as never,
      y => isRed(bars, 70, Math.round(y)),
    ],
  ];
  for (const [c, first] of charts) {
    const spy = vi.spyOn(c.chart, 'update');
    expect([first(BANDS[0]!), first(BANDS[2]!)]).toEqual([true, false]);
    c.update({ yAxis: { reverse: true } });
    expect(keysOf(spy)).toEqual([['y']]);
    expect([first(BANDS[0]!), first(BANDS[2]!)]).toEqual([false, true]);
    c.update({ yAxis: { reverse: true } });
    expect(spy).toHaveBeenCalledTimes(1);
    c.update({ yAxis: { reverse: false } });
    expect([first(BANDS[0]!), first(BANDS[2]!)]).toEqual([true, false]);
  }
});

test('yAxis.reverse throws on a y of numbers or dates and on upright bars, at build and on update; false throws nowhere', () => {
  const textY = /^(scatterChart|heatmapChart): yAxis.reverse applies to a text y$/;
  const upright = /^barChart: yAxis.reverse applies to horizontal bars$/;
  const numbers = { data: [{ v: 1, n: 2 }], x: 'v', y: 'n' } as const;
  const grid = (y: unknown) => ({ data: [{ x: 'a', y, v: 1 }], x: 'x', y: 'y', value: 'v' }) as const;
  const wrong: [(o: object) => unknown, object, RegExp][] = [
    [scatterChart.spec as never, numbers, textY],
    [heatmapChart.spec as never, grid(1), textY],
    [heatmapChart.spec as never, grid('2026-11-01'), textY],
    [barChart.spec as never, { data: TWO, x: 'c', y: 'v' }, upright],
    [barChart.spec as never, {}, upright],
  ];
  for (const [spec, props, message] of wrong) {
    expect(() => spec({ ...props, yAxis: { reverse: true } })).toThrow(message);
    expect(() => spec({ ...props, yAxis: { reverse: false } })).not.toThrow();
    expect(() => spec(props)).not.toThrow();
  }
  expect(() =>
    scatterChart.spec({ data: [{ at: '2026-01-02', n: 1 }], x: 'n', y: 'at', yAxis: { reverse: true } }),
  ).toThrow(/^scatterChart: y "at" is time, not numbers or text/);
  const mounted: [PublicChart<object>, HTMLElement, number, number][] = [];
  const dots = host();
  mounted.push([
    scatterChart(dots, { ...BOX, ...numbers, xAxis: { domain: [0, 2] }, yAxis: { domain: [0, 4] } }) as never,
    dots,
    50,
    50,
  ]);
  const map = host();
  mounted.push([heatmapChart(map, { ...BOX, ...grid(1) }) as never, map, 50, 50]);
  const bars = host();
  mounted.push([
    barChart(bars, { ...BOX, data: TWO, x: 'c', y: 'v', yAxis: { domain: [0, 100] } }) as never,
    bars,
    75,
    50,
  ]);
  for (const [c, el, x, y] of mounted) {
    const live = c.chart;
    expect(inked(el, x, y)).toBe(true);
    expect(() => c.update({ yAxis: { reverse: true } })).toThrow(/yAxis.reverse applies to/);
    expect(inked(el, x, y)).toBe(true);
    expect(c.chart).toBe(live);
  }
});

test('a scatter and a heatmap mounted empty with yAxis.reverse take text data, refuse numbers and keep the last data they took', () => {
  const textY = /: yAxis.reverse applies to a text y$/;
  const scatter = host();
  const dots = scatterChart(scatter, { ...ABC_PROPS, data: undefined, yAxis: { reverse: true } });
  const map = host();
  const grid = heatmapChart(map, {
    ...BOX,
    x: 'g',
    y: 'g',
    value: 'v',
    grid: false,
    legend: false,
    yAxis: { reverse: true },
  });
  for (const [c, first] of [
    [dots, () => isRed(scatter, 20, Math.round(BANDS[2]!))],
    [grid, () => inked(map, 100 / 6, BANDS[2]!)],
  ] as const) {
    const numbers = ABC.map(r => ({ ...r, g: r.v }));
    expect(() => c.update({ data: numbers } as never)).toThrow(textY);
    expect(first()).toBe(false);
    c.update({ data: ABC } as never);
    expect(first()).toBe(true);
    expect(() => c.update({ data: numbers } as never)).toThrow(textY);
    expect(first()).toBe(true);
    c.update({ data: [] } as never);
    expect(first()).toBe(false);
  }
});

test("lying error bars, a y rule and a y zone at a slot land on that category's row on a scatter, both ways", () => {
  for (const reverse of [undefined, true]) {
    const rows = bandsOf(reverse);
    const barred = host();
    scatterChart(barred, {
      ...ABC_PROPS,
      grid: false,
      errorBars: { low: 'lo', high: 'hi' },
      yAxis: { reverse },
    });
    const near = (y: number) => [-1, 0, 1].some(d => pixel(barred, 12, Math.round(y) + d)[3]! > 0);
    expect([near(rows[0]!), near(rows[1]!), near(rows[2]!)]).toEqual([true, false, false]);
    const placed = host();
    scatterChart(placed, {
      ...ABC_PROPS,
      grid: false,
      zones: [{ y: [-0.5, 0.5], color: BLUE }],
      rules: [{ y: 2, color: BLUE }],
      yAxis: { reverse },
    });
    expect([0, 1, 2].map(i => inked(placed, 5, rows[i]!))).toEqual([true, false, false]);
    expect(Math.abs(ruleOf(placed, BLUE)!.top - rows[2]!)).toBeLessThan(1);
  }
});

test("a hit, the tooltip and a heatmap's cell name what is under the pointer, both ways", () => {
  for (const reverse of [undefined, true]) {
    const rows = bandsOf(reverse);
    const onHover = vi.fn();
    const el = host();
    scatterChart(el, { ...ABC_PROPS, yAxis: { reverse }, onHover });
    hover(el, 20, rows[0]!);
    expect(tipRows(el)).toEqual(['g: 2, A']);
    expect(lastHit(onHover)).toMatchObject({ y: 0, source: 0 });
    hover(el, 80, rows[2]!);
    expect(tipRows(el)).toEqual(['g: 8, C']);
    const map = host();
    heatmapChart(map, { ...BOX, data: ABC, x: 'g', y: 'g', value: 'v', legend: false, yAxis: { reverse } });
    hover(map, 100 / 6, rows[0]!);
    expect(tipRows(map)).toEqual(['A · A · v: 2']);
    hover(map, 500 / 6, rows[2]!);
    expect(tipRows(map)).toEqual(['C · C · v: 8']);
  }
});

test('a wheel zoom on a text y keeps the row under the pointer, and a y brush reports and shows the categories brushed, both ways', async () => {
  for (const reverse of [undefined, true]) {
    const rows = bandsOf(reverse);
    const zoomed = host();
    const c = scatterChart(zoomed, { ...ABC_PROPS, yAxis: { reverse }, zoom: true });
    wheel(zoomed, 50, rows[0]!, -300, { ctrlKey: true });
    await nextFrame();
    const i = internalsOf(c);
    narrower(
      i.view().y.toSorted((a, b) => a - b),
      [-0.5, 2.5],
    );
    expect(i.yValue(rows[0]!)).toBeCloseTo(0, 1);

    const onBrush = vi.fn();
    const brushed = host();
    scatterChart(brushed, { ...ABC_PROPS, yAxis: { reverse }, brush: { axes: 'y' }, zoom: true, onBrush });
    drag(brushed, [50, reverse ? 99 : 1], [50, reverse ? 34 : 66]);
    const { y } = onBrush.mock.lastCall![0];
    expect(y[0]).toBeCloseTo(-0.5, 1);
    expect(y[1]).toBeCloseTo(1.5, 1);
    expect(leftTicks(brushed)).toEqual(reverse ? ['B', 'A'] : ['A', 'B']);
  }
});

const sorted = (s: readonly number[]) => s.toSorted((a, b) => a - b);

test("a y window is reported in the band's order on a scatter and horizontal bars, and a controlled view.y fed back shows the same rows", async () => {
  for (const reverse of [undefined, true]) {
    const onLayout = vi.fn();
    barChart(host(), { ...LYING, data: ABC, x: 'g', y: 'v', horizontal: true, yAxis: { reverse }, onLayout });
    expect(lastLayout(onLayout).y!.domain).toEqual(reverse ? [-0.5, 2.5] : [2.5, -0.5]);
    for (const draw of [
      (el: HTMLElement, p: object) =>
        scatterChart(el, { ...ABC_PROPS, zoom: true, yAxis: { reverse }, ...p }),
      (el: HTMLElement, p: object) =>
        barChart(el, {
          ...LYING,
          data: ABC,
          x: 'g',
          y: 'v',
          horizontal: true,
          zoom: true,
          yAxis: { reverse },
          ...p,
        }),
    ]) {
      const onViewChange = vi.fn();
      const el = host();
      const c = draw(el, { onViewChange });
      await zoomIn(el);
      const [a, b] = onViewChange.mock.lastCall![0].y as number[];
      expect(reverse ? a! < b! : a! > b!).toBe(true);
      const fed = draw(host(), { view: { y: [a, b] } });
      expect(sorted(internalsOf(fed).view().y)).toEqual(sorted(internalsOf(c).view().y));
    }
  }
});

test('after a zoom on y the same categories stay in view when yAxis.reverse flips, alone or in an update that rebuilds the chart', async () => {
  for (const start of [undefined, true])
    for (const rebuild of [false, true]) {
      const el = host();
      const c = scatterChart(el, { ...ABC_PROPS, zoom: true, yAxis: { reverse: start } });
      wheel(el, 50, bandsOf(start)[0]!, -300, { ctrlKey: true });
      await nextFrame();
      const shown = sorted(internalsOf(c).view().y);
      narrower(shown, [-0.5, 2.5]);
      const live = c.chart;
      c.update({ yAxis: { reverse: !start }, ...(rebuild && { table: true }) });
      expect(c.chart !== live).toBe(rebuild);
      expect(sorted(internalsOf(c).view().y)).toEqual(shown);
      c.update({ table: !rebuild });
      expect(sorted(internalsOf(c).view().y)).toEqual(shown);
      c.update({ yAxis: { reverse: start } });
      expect(sorted(internalsOf(c).view().y)).toEqual(shown);
    }
});

test('a controlled view.y released before yAxis.reverse flips shows the same rows; one kept through the flip is read as given', () => {
  for (const given of [
    [0.5, 2.5],
    [2.5, 0.5],
  ] as [number, number][]) {
    const c = scatterChart(host(), { ...ABC_PROPS, view: { y: given } });
    expect(sorted(internalsOf(c).view().y)).toEqual([0.5, 2.5]);
    c.update({ view: undefined });
    c.update({ yAxis: { reverse: true } });
    expect(sorted(internalsOf(c).view().y)).toEqual([0.5, 2.5]);
    c.update({ yAxis: { reverse: undefined } });
    expect(sorted(internalsOf(c).view().y)).toEqual([0.5, 2.5]);
  }
  const descending = scatterChart(host(), { ...ABC_PROPS, view: { y: [2, 1] } });
  expect(sorted(internalsOf(descending).view().y)).toEqual([1, 2]);
  descending.update({ yAxis: { reverse: true } });
  expect(sorted(internalsOf(descending).view().y)).toEqual([-0.5, 2.5]);
  const ascending = scatterChart(host(), { ...ABC_PROPS, view: { y: [1, 2] } });
  ascending.update({ yAxis: { reverse: true } });
  expect(sorted(internalsOf(ascending).view().y)).toEqual([1, 2]);
  const under = scatterChart(host(), { ...ABC_PROPS, yAxis: { reverse: true }, view: { y: [2, 1] } });
  expect(sorted(internalsOf(under).view().y)).toEqual([-0.5, 2.5]);
  const sentUnder = vi.spyOn(under.chart, 'update');
  under.update({ view: undefined });
  expect(sorted(internalsOf(under).view().y)).toEqual([-0.5, 2.5]);
  under.update({ data: [] });
  under.update({ data: ABC });
  expect(sorted(internalsOf(under).view().y)).toEqual([-0.5, 2.5]);
  expect(sentUnder.mock.calls.some(([p]) => 'view' in p)).toBe(false);
  const lying = barChart(host(), {
    ...LYING,
    data: ABC,
    x: 'g',
    y: 'v',
    horizontal: true,
    yAxis: { reverse: true },
    view: { y: [2, 1] },
  });
  lying.update({ view: undefined });
  expect(sorted(internalsOf(lying).view().y)).toEqual([-0.5, 2.5]);
  const topDown = scatterChart(host(), { ...ABC_PROPS, view: { y: [1, 2] } });
  const sentTopDown = vi.spyOn(topDown.chart, 'update');
  topDown.update({ view: undefined });
  expect(sorted(internalsOf(topDown).view().y)).toEqual([1, 2]);
  expect(sentTopDown.mock.calls.some(([p]) => 'view' in p)).toBe(false);
});

test('a stored y window holds only what the band shows: it turns when the known direction flips and is dropped where the ascending band ignored it, on a scatter and lying bars', async () => {
  const charts = {
    scatter: (el: HTMLElement, p: object) => scatterChart(el, { ...ABC_PROPS, zoom: true, ...p }),
    lying: (el: HTMLElement, p: object) =>
      barChart(el, { ...LYING, data: ABC, x: 'g', y: 'v', horizontal: true, zoom: true, ...p }),
  };
  const sent = (c: { chart: { update: (p: object) => void } }) => vi.spyOn(c.chart, 'update');
  const viewSent = (s: ReturnType<typeof sent>) => s.mock.calls.some(([p]) => 'view' in (p as object));
  for (const draw of Object.values(charts)) {
    for (const start of [undefined, true])
      for (const via of ['empty', 'rebuild', 'in place'] as const) {
        const el = host();
        const c = draw(el, { yAxis: { reverse: start } });
        wheel(el, 50, bandsOf(start)[0]!, -300, { ctrlKey: true });
        await nextFrame();
        const shown = sorted(internalsOf(c).view().y);
        narrower(shown, [-0.5, 2.5]);
        if (via === 'empty') c.update({ data: [] });
        c.update({ data: ABC, yAxis: { reverse: !start }, ...(via === 'rebuild' && { table: true }) });
        expect(sorted(internalsOf(c).view().y)).toEqual(shown);
        c.update({ yAxis: { reverse: start } });
        expect(sorted(internalsOf(c).view().y)).toEqual(shown);
      }
    for (const rebuild of [false, true]) {
      const under = draw(host(), { yAxis: { reverse: true }, view: { y: [2, 1] } });
      expect(sorted(internalsOf(under).view().y)).toEqual([-0.5, 2.5]);
      const s = sent(under);
      under.update({ view: undefined });
      under.update({ data: [] });
      under.update({ data: ABC });
      expect(sorted(internalsOf(under).view().y)).toEqual([-0.5, 2.5]);
      expect(viewSent(s)).toBe(false);
      under.update({ yAxis: { reverse: undefined }, ...(rebuild && { table: true }) });
      expect(sorted(internalsOf(under).view().y)).toEqual([-0.5, 2.5]);
      under.update({ yAxis: { reverse: true } });
      expect(sorted(internalsOf(under).view().y)).toEqual([-0.5, 2.5]);

      const released = draw(host(), { yAxis: { reverse: true }, view: { y: [2, 1] } });
      released.update({ view: undefined });
      released.update({ yAxis: { reverse: undefined }, ...(rebuild && { table: true }) });
      expect(sorted(internalsOf(released).view().y)).toEqual([-0.5, 2.5]);

      const empty = draw(host(), { data: [], yAxis: { reverse: true }, view: { y: [2, 1] } });
      empty.update({ view: undefined });
      empty.update({ data: ABC });
      expect(sorted(internalsOf(empty).view().y)).toEqual([-0.5, 2.5]);
      empty.update({ yAxis: { reverse: undefined }, ...(rebuild && { table: true }) });
      expect(sorted(internalsOf(empty).view().y)).toEqual([-0.5, 2.5]);

      const top = draw(host(), { view: { y: [2, 1] } });
      top.update({ view: undefined });
      top.update({ yAxis: { reverse: true }, ...(rebuild && { table: true }) });
      expect(sorted(internalsOf(top).view().y)).toEqual([1, 2]);
      top.update({ yAxis: { reverse: undefined } });
      expect(sorted(internalsOf(top).view().y)).toEqual([1, 2]);

      const kept = draw(host(), { yAxis: { reverse: true }, view: { y: [2, 1] } });
      kept.update({ yAxis: { reverse: undefined }, ...(rebuild && { table: true }) });
      expect(sorted(internalsOf(kept).view().y)).toEqual([1, 2]);
      kept.update({ view: undefined });
      expect(sorted(internalsOf(kept).view().y)).toEqual([1, 2]);
    }
  }
});

test('a stored y window survives an empty update that also flips yAxis.reverse, and comes back with the data in a rebuild, on a scatter and lying bars', async () => {
  const charts = {
    scatter: (el: HTMLElement, p: object) => scatterChart(el, { ...ABC_PROPS, zoom: true, ...p }),
    lying: (el: HTMLElement, p: object) =>
      barChart(el, { ...LYING, data: ABC, x: 'g', y: 'v', horizontal: true, zoom: true, ...p }),
  };
  for (const draw of Object.values(charts))
    for (const start of [undefined, true]) {
      const el = host();
      const zoomed = draw(el, { yAxis: { reverse: start } });
      wheel(el, 50, bandsOf(start)[0]!, -300, { ctrlKey: true });
      await nextFrame();
      const released = draw(host(), {
        yAxis: { reverse: start },
        view: { y: start ? [-0.5, 0.5] : [0.5, -0.5] },
      });
      released.update({ view: undefined });
      for (const c of [zoomed, released]) {
        const shown = sorted(internalsOf(c).view().y);
        narrower(shown, [-0.5, 2.5]);
        c.update({ data: [], yAxis: { reverse: !start } });
        c.update({ data: ABC, table: true });
        expect(sorted(internalsOf(c).view().y)).toEqual(shown);
        c.update({ yAxis: { reverse: start } });
        expect(sorted(internalsOf(c).view().y)).toEqual(shown);
      }
    }
});

test('a released descending window with the band swapped to ascending shows the whole domain on mount() and plot(), as before', () => {
  const y = (reverse: boolean) => band({ label: '', categories: ['A', 'B', 'C'], reverse });
  const marks = [dots({ x: [1, 2, 3], y: [0, 1, 2], r: [4, 4, 4], color: RED })];
  const m = mount(host(), {
    ...BOX,
    x: { domain: [0, 4], label: '' },
    y: y(true),
    marks,
    view: { y: [2, 1] },
  });
  expect(sorted(internalsOf(m).view().y)).toEqual([1, 2]);
  m.update({ view: undefined });
  m.update({ y: y(false) });
  expect(sorted(internalsOf(m).view().y)).toEqual([-0.5, 2.5]);
  const chart = plot(host(), {
    ...BOX,
    x: { domain: [0, 4], label: '' },
    y: y(true),
    marks,
    view: { y: [2, 1] },
  });
  chart.update({ y: y(false) });
  expect(sorted(internalsOf({ chart }).view().y)).toEqual([-0.5, 2.5]);
});

test('with horizontal and yAxis.reverse, up and down move the way they point, Home and End go to the first and last category', async () => {
  const el = host();
  const onHover = vi.fn();
  barChart(el, {
    ...A11Y_BOX,
    data: LYING_ROWS,
    x: 'c',
    y: 'v',
    series: 's',
    horizontal: true,
    yAxis: { reverse: true },
    onHover,
  });
  const ring = groupOf(el).querySelector<HTMLElement>('div[style*="border-radius"]')!;
  groupOf(el).focus();
  const steps = [
    ['{ArrowDown}', ['a · p: 1'], 0],
    ['{ArrowUp}', ['b · p: 2'], -1],
    ['{ArrowUp}', ['c · p: 3'], -1],
    ['{ArrowDown}', ['b · p: 2'], 1],
    ['{ArrowRight}', ['q', 'b · q: 5'], -1],
    ['{ArrowLeft}', ['p', 'b · p: 2'], 1],
    ['{PageDown}', ['a · p: 1'], 1],
    ['{PageUp}', ['b · p: 2'], -1],
    ['{End}', ['c · p: 3'], -1],
    ['{Home}', ['a · p: 1'], 1],
  ] as const;
  let last = NaN;
  for (const [key, text, way] of steps) {
    await keys(key);
    expect(said(el), key).toEqual(text);
    const { hit } = onHover.mock.lastCall![0]!;
    expect(parseFloat(ring.style.top)).toBeCloseTo(hit.py, 0);
    if (way) expect(Math.sign(hit.py - last), key).toBe(way);
    last = hit.py;
  }
});

test('on upright bars and a line chart up and down still change series', async () => {
  const charts = [
    [
      (el: HTMLElement) => barChart(el, { ...A11Y_BOX, data: LYING_ROWS, x: 'c', y: 'v', series: 's' }),
      'p',
      'q',
    ],
    [(el: HTMLElement) => lineChart(el, { ...A11Y_BOX, data: pair(3), y: ['a', 'b'] }), 'a', 'b'],
  ] as const;
  for (const [draw, one, other] of charts) {
    const el = host();
    draw(el);
    groupOf(el).focus();
    await keys('{ArrowRight}', '{ArrowDown}');
    expect(said(el)[0]).toBe(other);
    await keys('{ArrowUp}');
    expect(said(el)[0]).toBe(one);
  }
});

test('a scatter and a heatmap step their marks, and tables list their rows, in one order whatever way y runs', async () => {
  const twice = [...ABC, { g: 'A', v: 6, lo: 5, hi: 7 }].map((r, i) => ({ ...r, s: i % 2 ? 'odd' : 'even' }));
  const charts: [string, (el: HTMLElement, reverse?: boolean) => unknown][] = [
    [
      'two in a category',
      (el, reverse) =>
        scatterChart(el, { ...A11Y_BOX, data: twice, x: 'v', y: 'g', table: true, yAxis: { reverse } }),
    ],
    [
      'split by series',
      (el, reverse) =>
        scatterChart(el, {
          ...A11Y_BOX,
          data: twice,
          x: 'v',
          y: 'g',
          series: 's',
          table: true,
          yAxis: { reverse },
        }),
    ],
    [
      'three columns',
      (el, reverse) =>
        heatmapChart(el, {
          ...A11Y_BOX,
          data: twice,
          x: 'g',
          y: 's',
          value: 'v',
          table: true,
          yAxis: { reverse },
        }),
    ],
  ];
  for (const [name, draw] of charts) {
    const read = async (reverse?: boolean) => {
      const el = host();
      draw(el, reverse);
      groupOf(el).focus();
      const heard = [];
      for (const key of [
        '{ArrowRight}',
        '{ArrowRight}',
        '{ArrowRight}',
        '{ArrowDown}',
        '{ArrowRight}',
        '{End}',
        '{ArrowLeft}',
      ]) {
        await keys(key);
        heard.push(said(el).join(' / '));
      }
      viewData(el).click();
      return { heard, table: dataOf(el)!.body };
    };
    expect(await read(true), name).toEqual(await read());
  }
});

test('on WebGL a text y has its dots and lying error bars, and horizontal bars their category, painted and hit at its row, both ways', () => {
  const many = Array.from({ length: 30_000 }, (_, i) => ABC[i % 3]!);
  for (const reverse of [undefined, true]) {
    const rows = bandsOf(reverse);
    const onHover = vi.fn();
    const el = host();
    scatterChart(el, {
      ...ABC_PROPS,
      data: many,
      grid: false,
      errorBars: { low: 'lo', high: 'hi' },
      yAxis: { reverse },
      onHover,
    });
    expect(el.querySelectorAll('canvas')).toHaveLength(2);
    const at = (x: number, y: number) => isColor(pixel(el, x, Math.round(y), 1), RED);
    expect([at(20, rows[0]!), at(20, rows[2]!), at(80, rows[2]!), at(80, rows[0]!)]).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect([-1, 0, 1].some(d => pixel(el, 12, Math.round(rows[0]!) + d, 1)[3]! > 0)).toBe(true);
    expect([-1, 0, 1].some(d => pixel(el, 12, Math.round(rows[2]!) + d, 1)[3]! > 0)).toBe(false);
    hover(el, 12, rows[0]!);
    expect(lastHit(onHover)).toMatchObject({ y: 0, mark: { type: 'errorBars' } });
    hover(el, 20, rows[0]! + 8);
    expect(lastHit(onHover)).toMatchObject({ y: 0, mark: { type: 'dots' } });

    const bars = host();
    const onBar = vi.fn();
    const data = Array.from({ length: 10_000 }, (_, i) => ({ c: 'c' + i, v: i < 100 ? 10 : 1 }));
    barChart(bars, {
      ...LYING,
      data,
      x: 'c',
      y: 'v',
      horizontal: true,
      xAxis: { domain: [0, 10] },
      yAxis: { reverse },
      onHover: onBar,
    });
    expect(bars.querySelectorAll('canvas')).toHaveLength(2);
    const [first, last] = reverse ? [99.5, 0.5] : [0.5, 99.5];
    expect([pixel(bars, 95, first, 1)[3]! > 0, pixel(bars, 95, last, 1)[3]! > 0]).toEqual([true, false]);
    hover(bars, 95, first);
    expect(lastHit(onBar)!.y).toBeLessThan(100);
  }
}, 60_000);

test('with horizontal, the data table is the one the upright chart gives', () => {
  const tabled = (horizontal: boolean) => {
    const el = host();
    barChart(el, { ...A11Y_BOX, data: LYING_ROWS, x: 'c', y: 'v', series: 's', table: true, horizontal });
    viewData(el).click();
    return dataOf(el);
  };
  const upright = tabled(false);
  expect(upright!.body.length).toBe(3);
  expect(upright!.caption).toBe('v by c: p, q');
  expect(tabled(true)).toEqual(upright);
});

test('with horizontal, xAxis: false hides the values and yAxis: false the categories', () => {
  const drawn = (props: object) => {
    const el = host();
    barChart(el, { ...KEPT, data: SIDED, x: 'c', y: 'v', horizontal: true, ...props });
    return { left: leftTicks(el), bottom: axisTextOf(el).xTicks };
  };
  const shown = drawn({});
  expect(shown.left).toEqual(['a', 'b']);
  expect(shown.bottom.length).toBeGreaterThan(0);
  expect(drawn({ xAxis: false })).toEqual({ left: ['a', 'b'], bottom: [] });
  expect(drawn({ yAxis: false })).toEqual({ left: [], bottom: shown.bottom });
});

test('a window zoomed on both axes is dropped when update() lays the bars down or stands them up', async () => {
  const el = host();
  const onViewChange = vi.fn();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const props = {
    ...LYING,
    data: SIDED,
    x: 'c',
    y: 'v',
    zoom: { axes: 'xy' },
    onViewChange,
    onLayout,
  } as const;
  const c = barChart(el, { ...props, horizontal: true });
  const whole = () => {
    const { x, y } = onLayout.mock.lastCall![0];
    return { x: x!.domain, y: y!.domain };
  };
  const lying = whole();
  await zoomIn(el);
  expect(whole()).not.toEqual(lying);
  c.update({ horizontal: false });
  const upright = whole();
  const fresh = host();
  barChart(fresh, { ...props });
  expect(upright).toEqual(whole());
  c.update({ horizontal: true });
  expect(whole()).toEqual(lying);
});

test('with horizontal, the grid lines stand at the value ticks, none lies across a category, and grid: false hides them', () => {
  const drawn = (extra: object) => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    barChart(el, {
      ...KEPT,
      data: SIDED,
      x: 'c',
      y: 'v',
      horizontal: true,
      xAxis: { domain: [-4, 4], step: 1 },
      onLayout,
      ...extra,
    });
    const { xPx } = onLayout.mock.lastCall![0];
    const most = (v: number) => Math.max(...[-1, 0, 1].map(d => tall(columnOf(el, xPx!(v) + d), light.grid)));
    return { atTick: most(2), between: most(3) };
  };
  const shown = drawn({});
  expect(shown.atTick).toBeGreaterThan(100);
  expect(shown.between).toBe(0);
  expect(drawn({ grid: false })).toEqual({ atTick: 0, between: 0 });
});

test('with horizontal, the description names the values by the categories, as the upright chart does', () => {
  const named = (horizontal: boolean) => {
    const el = host();
    barChart(el, { ...LYING, data: SIDED, x: 'c', y: 'v', horizontal });
    return el.querySelector('canvas')!.getAttribute('aria-label');
  };
  expect(named(true)).toBe('v by c: v');
  expect(named(false)).toBe('v by c: v');
});

test('horizontal throws on a combo and with y2 or y2Axis, from update() too', () => {
  const data = [{ c: 'a', v: 1, w: 2 }];
  for (const horizontal of [true, false])
    expect(() => comboChart.spec({ data, x: 'c', bars: 'v', horizontal } as never)).toThrow(
      "comboChart: horizontal does not apply, as a combo's bars stand upright",
    );
  const message = 'barChart: horizontal does not apply with y2 or y2Axis, as lying bars have one value axis';
  expect(() => barChart.spec({ data, x: 'c', y: 'v', y2: 'w', horizontal: true })).toThrow(message);
  for (const y2Axis of [{}, false] as const)
    expect(() => barChart.spec({ data, x: 'c', y: 'v', y2Axis, horizontal: true })).toThrow(message);
  const c = barChart(host(), { ...BOX, data, x: 'c', y: 'v', y2: 'w' });
  expect(() => c.update({ horizontal: true })).toThrow(message);
});

test('update() lays the bars down and stands them up again, with the keys, zoom and help text following', async () => {
  const el = host();
  const onViewChange = vi.fn();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = barChart(el, { ...LYING, data: SIDED, x: 'c', y: 'v', zoom: true, onViewChange, onLayout });
  const upright = helpOf(el);
  const whole = () => {
    const { x, y } = onLayout.mock.lastCall![0];
    return { x: x!.domain, y: y!.domain };
  };
  const first = whole();
  c.update({ horizontal: true });
  expect(helpOf(el)).toContain('Up and down arrows step through the rows.');
  await zoomIn(el);
  expect(onViewChange.mock.lastCall![0].x).toEqual([-1, 2]);
  c.update({ horizontal: false });
  expect(whole()).toEqual(first);
  expect(helpOf(el)).toBe(upright);
  onViewChange.mockClear();
  await zoomIn(el);
  expect(onViewChange.mock.lastCall![0].y).toEqual([-1, 2]);
});

test('lineChart: dash dashes every line, dashes go by place, repeated, or by series id, and dashFrom reaches each', () => {
  const wide = pair(3);
  const dashOf = (p: LineChartProps<typeof wide>) =>
    Object.values(byGroup(lineChart.spec({ data: wide, y: ['a', 'b', 'x'], ...p }))).map(o => o.dash);
  expect(dashOf({})).toEqual([undefined, undefined, undefined]);
  expect(dashOf({ dash: [4, 2] })).toEqual([
    [4, 2],
    [4, 2],
    [4, 2],
  ]);
  expect(
    dashOf({
      dashes: [
        [1, 1],
        [0, 6],
      ],
    }),
  ).toEqual([
    [1, 1],
    [0, 6],
    [1, 1],
  ]);
  expect(dashOf({ dash: [4, 2], dashes: { b: [0, 6], gone: [9, 9] } })).toEqual([
    [4, 2],
    [0, 6],
    [4, 2],
  ]);
  expect(dashOf({ dashes: [] })).toEqual([undefined, undefined, undefined]);
  for (const data of [ARMS, [...ARMS].reverse()]) {
    const lines = byGroup(
      lineChart.spec({ data, x: 't', y: 'v', series: 'arm', dashes: { treated: [2, 2] } }),
    );
    expect(Object.keys(lines).sort()).toEqual(['control', 'placebo', 'treated']);
    expect(lines.treated!.dash).toEqual([2, 2]);
    expect([lines.control!.dash, lines.placebo!.dash]).toEqual([undefined, undefined]);
  }
  const from = byGroup(lineChart.spec({ data: wide, y: ['a', 'b'], dashFrom: 1 }));
  expect([from.a!.dashFrom, from.b!.dashFrom]).toEqual([1, 1]);
  expect(lineChart.spec({ data: wide }).marks[0]!.options).not.toHaveProperty('dashFrom');
  const dated = lineChart.spec({ data: days(3, i => ({ v: i })), dashFrom: '2024-01-02' });
  expect((dated.marks[0]!.options as Dashed).dashFrom).toBe(Date.UTC(2024, 0, 2));
});

test('dash, dashes, dashFrom and shapes given loose, as from JSON, throw their own errors', () => {
  const wide = pair(3);
  const lined = (p: object) => () => lineChart.spec({ data: wide, y: ['a', 'b'], ...p });
  const combo = (p: object) => () => comboChart.spec({ data: wide, x: 'x', lines: 'a', bars: 'b', ...p });
  const dashed = 'dash takes lengths of 0 or more, not all 0';
  for (const p of [
    { dashes: [4, 2] },
    { dashes: { a: 4 } },
    { dashes: [true] },
    { dash: 4 },
    { dash: '4' },
    { dash: false },
  ]) {
    expect(lined(p), JSON.stringify(p)).toThrow(`lineChart: ${dashed}`);
    expect(combo(p), JSON.stringify(p)).toThrow(`comboChart: ${dashed}`);
  }
  for (const dashes of [4, 'x', true]) {
    expect(lined({ dashes })).toThrow('lineChart: dashes takes a list, or an object by series id');
    expect(combo({ dashes })).toThrow('comboChart: dashes takes a list, or an object by series id');
  }
  for (const shapes of ['star', 5])
    expect(() =>
      scatterChart.spec({ data: ARMS, x: 't', y: 'v', series: 'arm', shapes: shapes as never }),
    ).toThrow('scatterChart: shapes takes a list, or an object by series id');
  for (const dashFrom of [{}, [1], true])
    expect(lined({ dashFrom })).toThrow('lineChart: dashFrom takes a finite x');
  expect(combo({ dashFrom: 'nowhere' })).toThrow('comboChart: dashFrom takes a finite x');
  expect(lined({ dash: null, dashes: null })).not.toThrow();
  const c = lineChart(host(), { ...BOX, data: wide, y: ['a', 'b'] });
  expect(() => c.update({ dashes: [4, 2] as never })).toThrow(`lineChart: ${dashed}`);
  expect(() => c.update({ dashes: 4 as never })).toThrow('dashes takes a list, or an object by series id');
  for (const loose of ['4,2', ['4', '2'], [new Number(4), 2]]) {
    const one = lineChart(host(), { ...BOX, data: wide, y: 'a', dashes: [[4, 2]] });
    expect(() => one.update({ dashes: [loose] as never }), JSON.stringify(loose)).toThrow(dashed);
  }
});

test('a chart handle counts the updates it took, not one refused nor a refresh, and a copy of it holds no props', () => {
  const el = schemed('light');
  const c = lineChart(el, { ...BOX, data: [{ x: 1, y: 2 }], x: 'x', y: 'y', theme: 'auto' });
  const own = () =>
    Object.entries({ ...c }).filter(([k, v]) => k !== 'chart' && k !== 'overlay' && typeof v !== 'function');
  expect(own()).toEqual([['revision', 0]]);
  const listener = () => {
    throw new Error('laid');
  };
  expect(() => c.update({ onLayout: listener })).toThrow('laid');
  expect(own()).toEqual([['revision', 1]]);
  c.update({ onLayout: undefined });
  expect(() => c.update({ lineWidth: -1 })).toThrow('lineWidth takes');
  const redrawn = vi.spyOn(c.chart, 'update');
  el.style.colorScheme = 'dark';
  c.refresh();
  expect(redrawn).toHaveBeenCalledWith(expect.objectContaining({ theme: dark }));
  expect(own()).toEqual([['revision', 2]]);
});
