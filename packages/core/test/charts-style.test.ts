import { afterEach, expect, expectTypeOf, onTestFinished, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  areaChart,
  barChart,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type BarChartProps,
  type LineChartProps,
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
import { captures } from '../src/chart.js';
import type { ComboProps, ScatterProps } from '../src/charts/types.js';
import {
  bar,
  line,
  monotoneX,
  onClick as onClickOf,
  onHover as onHoverOf,
  onLayout as onLayoutOf,
  plot,
  sync,
  ticked,
  time,
  toBlob,
  tooltip,
  whenSettled,
} from '../src/index.js';
import type { BandAxis } from '../src/scales/band.js';
import { type BarOptions } from '../src/marks/bar.js';
import { dashed } from '../src/marks/dashed.js';
import type { Axis, Hover, Internals, Layout, Mark, Options } from '../src/types.js';
import { palette } from '../src/paint.js';
import { light } from '../src/theme.js';
import {
  click,
  decode,
  entriesOf,
  host,
  hover,
  nextFrame,
  pixel,
  swatchOf,
  reddish,
  bluish,
  runOf,
  snapshot,
  tipOf,
  tipLines,
  readDotsIn,
  tipRowsOf,
  twoFrames,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import { ALL_SPECIMENS, CHARTS, SPECIMENS, SPECIMENS_14, answered, specOf } from './acceptance.js';
import * as swiftplot from '../src/index.js';
import {
  A11Y_BOX,
  ARMS,
  AXES,
  BARE,
  BLUE,
  BOTH,
  BOX,
  COMPARED,
  DAY_MS,
  DOMAINS,
  DOORS,
  type Dashed,
  FOUR,
  GAPPED,
  GREEN,
  GROWN,
  HOVER,
  LIT,
  LOCALE_KINDS,
  type Loose,
  PURE,
  RED,
  SIZE,
  SPARK,
  SPREAD,
  TEXT_BOX,
  THOUSANDS,
  TILE,
  YELLOW,
  ZERO,
  axisTextOf,
  builds_,
  byGroup,
  columnOf,
  coveredAxes,
  crossAt,
  daily,
  day,
  dayOf,
  days,
  drawn,
  errorsOf,
  heard,
  hoverBar,
  inkOf,
  internalsOf,
  isColor,
  isRed,
  keysOf,
  lastHit,
  lastLayout,
  linesOf,
  linkedBarsOf,
  linkedLineOf,
  linkedScatterOf,
  linksOf,
  near,
  numbers,
  optionsOf,
  out,
  pair,
  partOf,
  ratings,
  rgb,
  ruleTop,
  shows,
  solid,
  takers,
  tipColors,
  tipRows,
  tipText,
  under,
  visits,
} from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

test("comboChart dashes its lines, by the series' place among all of them or by id, and never its bars", () => {
  const data = pair(3);
  const spec = (p: Partial<ComboProps<typeof data>>) =>
    byGroup(comboChart.spec({ data, x: 'x', lines: 'a', bars: 'b', y2Lines: 'x', ...p }));
  const placed = spec({
    dashes: [
      [1, 1],
      [2, 2],
      [3, 3],
    ],
    dashFrom: 1,
  });
  expect([placed.a!.dash, placed.b!.dash, placed.x!.dash]).toEqual([[1, 1], undefined, [3, 3]]);
  expect([placed.a!.dashFrom, placed.b!.dashFrom, placed.x!.dashFrom]).toEqual([1, undefined, 1]);
  const named = spec({ dash: [5, 5], dashes: { x: [0, 6] } });
  expect([named.a!.dash, named.b!.dash, named.x!.dash]).toEqual([[5, 5], undefined, [0, 6]]);
});

test('dash, dashes and dashFrom: an equal copy sends nothing and a change redraws', () => {
  const data = pair(3);
  const props = (): LineChartProps<typeof data> => ({
    data,
    y: ['a', 'b'],
    dash: [4, 2],
    dashes: { b: [0, 6] },
    dashFrom: 1,
  });
  const c = lineChart(host(), { ...BOX, ...props() });
  const update = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(update).not.toHaveBeenCalled();
  for (const change of [
    { dash: [4, 3] },
    { dashes: { a: [0, 6] } },
    { dashFrom: 2 },
    { dashes: undefined },
  ]) {
    c.update(change);
    expect(update).toHaveBeenCalledTimes(1);
    expect(Object.keys(update.mock.calls[0]![0])).toEqual(['marks']);
    update.mockClear();
  }
});

test("scatterChart: shape draws every dot's glyph, 'dot' a circle, and shapes go by place or by series id", () => {
  const glyphs = (p: Partial<ScatterProps<typeof ARMS>>) =>
    Object.values(byGroup(scatterChart.spec({ data: ARMS, x: 't', y: 'v', series: 'arm', ...p }))).map(
      o => o.shape,
    );
  expect(glyphs({ shape: 'square' })).toEqual(['square', 'square', 'square']);
  expect(glyphs({})).toEqual([undefined, undefined, undefined]);
  expect(glyphs({ shape: 'dot' })).toEqual([undefined, undefined, undefined]);
  expect(glyphs({ shapes: ['star', 'triangle'] })).toEqual(['star', 'triangle', 'star']);
  expect(glyphs({ shape: 'square', shapes: { treated: 'star', gone: 'triangle' } })).toEqual([
    'square',
    'star',
    'square',
  ]);
  expect(glyphs({ shape: 'circle' })).toEqual(['circle', 'circle', 'circle']);
  expect(glyphs({ shape: 'star4', shapes: { treated: 'star' } })).toEqual(['star4', 'star', 'star4']);
  expect(glyphs({ shapes: { control: 'star4' } })).toEqual(['star4', undefined, undefined]);
  expect(() => scatterChart.spec({ data: ARMS, x: 't', y: 'v', shape: 'hexagon' as never })).toThrow(
    "scatterChart: shape takes 'circle', 'square', 'triangle', 'star' or 'star4'",
  );
});

test("scatterChart: shape 'tick' takes no shapes, and keeps its other checks", () => {
  const data = pair(3);
  expect(() => scatterChart.spec({ data, x: 'x', y: 'a', shape: 'tick', shapes: ['star'] })).toThrow(
    "scatterChart: shapes does not apply to shape 'tick'",
  );
  expect(() => scatterChart.spec({ data, x: 'x', y: 'a', shape: 'tick', ring: 1 })).toThrow(
    "scatterChart: ring does not apply to shape 'tick'",
  );
  expect(scatterChart.spec({ data, x: 'x', y: 'a', shape: 'tick' }).marks[0]!.type).toBe('ticks');
});

test('a series per cohort and arm takes its glyph from shapes and its colour from colors, both by id', () => {
  const data = ['a-control', 'a-treated', 'b-control', 'b-treated'].map((g, i) => ({ g, x: i, y: i }));
  const marks = byGroup(
    scatterChart.spec({
      data,
      x: 'x',
      y: 'y',
      series: 'g',
      shapes: { 'a-control': 'square', 'a-treated': 'square', 'b-control': 'star', 'b-treated': 'star' },
      colors: { 'a-control': RED, 'b-control': RED, 'a-treated': BLUE, 'b-treated': BLUE },
    }),
  );
  expect(Object.entries(marks).map(([g, o]) => [g, o.shape, o.color])).toEqual([
    ['a-control', 'square', RED],
    ['a-treated', 'square', BLUE],
    ['b-control', 'star', RED],
    ['b-treated', 'star', BLUE],
  ]);
});

test('colors by id: a listed series takes its colour, the rest their slot, an unknown id nothing, on every series chart', () => {
  const slots = (n: number) => palette.slice(0, n);
  const data = pair(3);
  const colorsOf = (o: Options) => o.marks.filter(m => m.group !== undefined).map(m => m.color);
  const theme = 'light' as const;
  for (const chart of [lineChart, areaChart, barChart] as const)
    expect(
      colorsOf(chart.spec({ data, x: 'x', y: ['a', 'b'], theme, colors: { b: RED, gone: BLUE } })),
    ).toEqual([slots(1)[0], RED]);
  expect(
    colorsOf(
      scatterChart.spec({ data: ARMS, x: 't', y: 'v', series: 'arm', theme, colors: { placebo: RED } }),
    ),
  ).toEqual([...slots(2), RED]);
  expect(
    colorsOf(comboChart.spec({ data, x: 'x', lines: 'a', bars: 'b', theme, colors: { a: RED } })).sort(
      (a, b) => a!.localeCompare(b!),
    ),
  ).toEqual([RED, palette[1]!].sort((a, b) => a.localeCompare(b)));
  const radar = radarChart.spec({ data: ratings(), x: 'feature', y: ['a', 'b'], theme, colors: { b: RED } });
  expect(radar.marks.slice(1).map(m => m.color)).toEqual([palette[0], RED]);
  const pie = pieChart.spec({
    data: visits(),
    label: 'source',
    value: 'visits',
    theme,
    colors: { direct: RED },
  });
  expect(partOf(pie).colors).toEqual([palette[0], RED]);
  const funnel = funnelChart.spec({
    data: visits(),
    label: 'source',
    value: 'visits',
    theme,
    colors: { search: RED },
  });
  expect(partOf(funnel).colors).toEqual([RED, palette[1]]);
  expect(partOf(pieChart.spec({ data: [1, 2], theme, colors: { a: RED } })).colors).toEqual(slots(2));
});

test('colors by id leave an unlisted series on --swiftplot-color-N, in the legend too', () => {
  const el = under('--swiftplot-color-2: #ff00ff');
  lineChart(el, {
    width: 300,
    height: 200,
    animate: false,
    data: pair(),
    y: ['a', 'b', 'x'],
    colors: { x: RED },
  });
  expect(entriesOf(el).map(e => getComputedStyle(e.firstElementChild!).backgroundColor)).toEqual([
    `rgb(${rgb(palette[0]!).join(', ')})`,
    'rgb(255, 0, 255)',
    'rgb(255, 0, 0)',
  ]);
});

test('candlestick, histogram, box plot and heatmap take colors as a list only', () => {
  const day = { day: '2026-11-02', open: 1, high: 2, low: 0, close: 1, t: 'a', s: 'b', v: 1 };
  const colors = { a: RED };
  for (const [made, why] of [
    [() => candlestickChart.spec({ data: [day], x: 'day', colors } as never), 'there is one series'],
    [() => histogramChart.spec({ data: [1, 2], colors } as never), 'there is one series'],
    [() => boxPlotChart.spec({ data: [1, 2], colors } as never), 'there is one series'],
    [
      () => heatmapChart.spec({ data: [day], x: 't', y: 's', value: 'v', colors } as never),
      'the cells take their colours from color',
    ],
  ] as const)
    expect(made).toThrow(`colors by id does not apply, as ${why}; pass a list`);
  for (const chart of [candlestickChart, histogramChart, boxPlotChart, heatmapChart])
    expect(() => chart.spec({ data: [], colors } as never)).toThrow('colors by id does not apply');
  expect(() => histogramChart.spec({ data: [1, 2], colors: [RED] })).not.toThrow();
  expect(() => heatmapChart.spec({ data: [day], x: 't', y: 's', value: 'v', colors: [RED] })).not.toThrow();
});

test.each(LOCALE_KINDS.filter(([name]) => name !== 'mount') as unknown as [string, Loose, object][])(
  '%s takes one colour as text as a list of it, at build and in update(), and throws on an empty one',
  (name, chart, given) => {
    const made = (colors?: unknown) => {
      const el = host();
      return { el, c: chart(el, { ...TEXT_BOX, ...given, ...(colors !== undefined && { colors }) }) };
    };
    const listed = drawn(made([RED]).el);
    const plain = made();
    const own = drawn(plain.el);
    expect(listed === own).toBe(name === 'heatmapChart');
    expect(drawn(made(RED).el) === listed).toBe(true);
    plain.c.update({ colors: RED });
    expect(drawn(plain.el) === listed).toBe(true);
    for (const colors of ['', ' ']) {
      const message = 'colors takes a CSS colour, not an empty string';
      expect(() => made(colors)).toThrow(message);
      expect(() => chart(host(), { ...TEXT_BOX, data: null, colors })).toThrow(message);
      expect(() => plain.c.update({ colors })).toThrow(message);
    }
    plain.c.update({ colors: undefined });
    expect(drawn(plain.el) === own).toBe(true);
  },
);

test('one colour as text goes to every series, and to the earlier one of a compare', () => {
  const two = barChart.spec({ data: pair(3), x: 'x', y: ['a', 'b'], colors: RED });
  expect(two.marks.map(m => m.color)).toEqual([RED, RED]);
  const compared = (colors: string | string[]) =>
    linesOf(lineChart.spec({ data: GROWN, ...COMPARED, colors })).map(m => m.color);
  expect(compared(RED)).toEqual(compared([RED]));
  expect(compared(RED)).toHaveLength(2);
});

test('a sankey takes colors by node name whatever order the links name the nodes in, the rest on their slots', () => {
  const links = [
    { from: 'Visit', to: 'Paid', amount: 2 },
    { from: 'Visit', to: 'Failed', amount: 1 },
    { from: 'Visit', to: 'Left', amount: 1 },
  ];
  for (const data of [links, [...links].reverse()]) {
    const { links: l, colors } = linksOf(
      sankeyChart.spec({ data, theme: 'light', colors: { Paid: RED, Failed: BLUE } }),
    );
    const byNode = Object.fromEntries(l.nodes.map((n, i) => [n, colors[i]]));
    expect([byNode.Paid, byNode.Failed]).toEqual([RED, BLUE]);
    expect(byNode.Visit).toBe(palette[l.nodes.indexOf('Visit')]);
    expect(byNode.Left).toBe(palette[l.nodes.indexOf('Left')]);
  }
});

test('a treemap and a sunburst take colors by the name of the top branch', () => {
  const roots = [
    { name: 'x', value: 1 },
    { name: 'y', value: 2, children: [{ name: 'z', value: 2 }] },
  ];
  const lone = { name: 'all', children: roots };
  for (const chart of [treemapChart, sunburstChart])
    for (const data of [roots, lone]) {
      const m = chart.spec({ data, theme: 'light', colors: { y: RED, z: BLUE, all: BLUE } }).marks[0]!;
      expect((m.options as { colors: string[] }).colors).toEqual([palette[0], RED]);
    }
  const one = treemapChart.spec({ data: { name: 'all', value: 1 }, theme: 'light', colors: { all: RED } });
  expect((one.marks[0]!.options as { colors: string[] }).colors).toEqual([RED]);
});

test("barChart color gives each bar its row's colour by field or by accessor, in the order of the data, lying, labelled and cumulative", () => {
  const rows = [
    { ink: '#00ff00', c: 'b', v: 2 },
    { ink: '#123456', c: null, v: 9 },
    { ink: '#0000ff', c: 'a', v: 1 },
    { c: 'z', v: 3 },
    { ink: '', c: 'd', v: 4 },
  ];
  const drawn = (p: Partial<BarChartProps<typeof rows>>) => {
    const spec = barChart.spec({ data: rows, y: 'v', colors: [RED], ...p });
    const bars = spec.marks.find(m => m.type === 'bar')!;
    return { categories: (spec.x as BandAxis).categories, colors: (bars.options as BarOptions).colors };
  };
  // The colour field is no x candidate, and leaves no text to read as long data.
  expect(drawn({ color: 'ink' })).toEqual({
    categories: ['b', 'a', 'z', 'd'],
    colors: ['#00ff00', '#0000ff', RED, RED],
  });
  for (const more of [{ horizontal: true }, { text: true }, { cumulative: true }])
    expect([more, drawn({ x: 'c', color: 'ink', ...more }).colors]).toEqual([
      more,
      ['#00ff00', '#0000ff', RED, RED],
    ]);
  // Without the field named as color, a text field left over still reads as long data, as on 0.8.0.
  const bare = rows.map(({ c, v }) => ({ c, v }));
  const seen: number[] = [];
  const read = (p: Partial<BarChartProps<typeof bare>>) => {
    const bars = barChart.spec({ data: bare, x: 'c', y: 'v', colors: [RED], ...p }).marks[0]!;
    return (bars.options as BarOptions).colors;
  };
  expect(read({ color: (r, i) => (seen.push(i), i % 2 ? BLUE : r.c === 'b' ? '#00ff00' : null) })).toEqual([
    '#00ff00',
    RED,
    BLUE,
    RED,
  ]);
  expect(seen).toEqual([0, 1, 2, 3, 4]);
  expect(read({})).toBeUndefined();
  // A column with no colour at all reads as no values, not as numbers.
  expect(read({ color: () => '' })).toEqual([RED, RED, RED, RED]);
  expect(
    barChart.spec({ data: { c: ['a', 'b'], v: [1, 2], ink: [RED, BLUE] }, color: 'ink' }).marks[0]!.options,
  ).toMatchObject({ colors: [RED, BLUE] });
  expect(() => barChart.spec({ data: [], color: 'ink' } as never)).not.toThrow();
});

test('barChart color takes a field of CSS colours, on build and on update', () => {
  const rows = [{ c: 'a', v: 1, w: 2, ink: RED }];
  const spec = (p: Record<string, unknown>) => () =>
    barChart.spec({ data: rows, x: 'c', y: 'v', color: 'ink', ...p } as never);
  expect(spec({ data: [{ c: 'a', v: 1 }], color: 'v' })).toThrow(
    /color "v" is number, not CSS colours as text\..*Pass color as a field of CSS colours\.$/,
  );
  expect(spec({ data: [{ c: 'a', v: 1 }], color: () => 1 })).toThrow(
    /the accessor color is number, not CSS colours as text/,
  );
  expect(spec({ color: 'nope' })).toThrow(/there is no field "nope"/);
  expect(spec({})).not.toThrow();

  const el = host();
  const chart = barChart(el, { data: rows, x: 'c', y: 'v', color: 'ink', ...BOX });
  onTestFinished(() => chart.destroy());
  expect(() => chart.update({ data: [{ c: 'a', v: 1, w: 2 }], color: 'w' } as never)).toThrow(
    /color "w" is number, not CSS colours as text/,
  );
});

test('barChart color paints each bar in its colour, a variable resolved, answers the tooltip in it, and toBlob draws it', async () => {
  const el = host();
  el.style.setProperty('--ink', '#00ff00');
  const data = [
    { c: 'a', v: 1, ink: RED },
    { c: 'b', v: 1, ink: BLUE },
    { c: 'c', v: 1, ink: 'var(--ink)' },
  ];
  const chart = barChart(el, {
    data,
    color: 'ink',
    ...BOX,
    xAxis: false,
    yAxis: false,
    grid: false,
  });
  onTestFinished(() => chart.destroy());
  const at = [17, 50, 83];
  expect(at.map(x => pixel(el, x, 95))).toEqual([
    [...rgb(RED), 255],
    [...rgb(BLUE), 255],
    [0, 255, 0, 255],
  ]);
  const image = await decode(await toBlob(chart, { scale: 1 }));
  expect(at.map(x => image.at(x, 95))).toEqual([
    [...rgb(RED), 255],
    [...rgb(BLUE), 255],
    [0, 255, 0, 255],
  ]);
  hover(el, 83, 95);
  expect(tipRowsOf(el).map(r => swatchOf(r)?.style.backgroundColor)).toContain('rgb(0, 255, 0)');
});

const INKED = [
  { c: 'a', s: 'p', v: 4, ink: RED },
  { c: 'a', s: 'q', v: 4, ink: GREEN },
  { c: 'b', s: 'p', v: 4, ink: null },
  { c: 'b', s: 'q', v: 4, ink: YELLOW },
];
const PALETTE = ['#ff00ff', '#00ffff'];

test('barChart color with series paints each dodged bar in its row colour, a row without one in its series colour, upright and lying', () => {
  const paint = (horizontal: boolean) => {
    const el = host();
    barChart(el, {
      ...BARE,
      ...(horizontal && { xAxis: { domain: [0, 4] as [number, number] }, yAxis: false as const }),
      data: INKED,
      x: 'c',
      y: 'v',
      series: 's',
      color: 'ink',
      colors: PALETTE,
      horizontal,
    });
    return [15, 35, 65, 85].map(at => pixel(el, horizontal ? 95 : at, horizontal ? at : 95));
  };
  const want = [RED, GREEN, PALETTE[0]!, YELLOW].map(c => [...rgb(c), 255]);
  expect(paint(false)).toEqual(want);
  expect(paint(true)).toEqual(want);
});

test('barChart color with series paints each dodged bar in its row colour on WebGL too, upright and lying', () => {
  const data = Array.from({ length: 5_000 }, (_, i) =>
    ['p', 'q'].map(s => ({ c: 'c' + i, s, v: 4, ink: i < 2_500 ? RED : GREEN })),
  ).flat();
  for (const horizontal of [false, true]) {
    const el = host();
    barChart(el, {
      ...BARE,
      ...(horizontal && { xAxis: { domain: [0, 4] as [number, number] }, yAxis: false as const }),
      data,
      x: 'c',
      y: 'v',
      series: 's',
      color: 'ink',
      colors: PALETTE,
      horizontal,
    });
    expect(el.querySelectorAll('canvas')).toHaveLength(2);
    const at = (v: number) => pixel(el, horizontal ? 95 : v, horizontal ? v : 95, 1);
    expect([at(25), at(75)]).toEqual([RED, GREEN].map(c => [...rgb(c), 255]));
  }
});

test('barChart color with series gives one colour per bar to a series that lacks a category, and several y take an accessor', () => {
  const el = host();
  barChart(el, {
    ...BARE,
    data: INKED.slice(0, 3),
    x: 'c',
    y: 'v',
    series: 's',
    color: 'ink',
    colors: PALETTE,
  });
  expect([15, 35, 65, 85].map(at => pixel(el, at, 95))).toEqual([
    [...rgb(RED), 255],
    [...rgb(GREEN), 255],
    [...rgb(PALETTE[0]!), 255],
    [0, 0, 0, 0],
  ]);
  const wide = host();
  barChart(wide, {
    ...BARE,
    data: [
      { c: 'a', v: 4, w: 4 },
      { c: 'b', v: 4, w: 4 },
    ],
    x: 'c',
    y: ['v', 'w'],
    color: (_, i) => (i ? undefined : RED),
    colors: PALETTE,
  });
  expect([15, 35, 65, 85].map(at => pixel(wide, at, 95))).toEqual(
    [RED, RED, PALETTE[0]!, PALETTE[1]!].map(c => [...rgb(c), 255]),
  );
});

test('barChart color with series stacked, alone or in groups, paints each member in its row colour', () => {
  const data = [...INKED, { c: 'a', s: 'r', v: 4, ink: BLUE }];
  for (const group of [undefined, { p: 'one', q: 'one', r: 'two' }]) {
    const el = host();
    barChart(el, {
      ...BARE,
      yAxis: { domain: [0, 8] },
      data,
      x: 'c',
      y: 'v',
      series: 's',
      stack: true,
      group,
      color: 'ink',
      colors: [...PALETTE, '#888888'],
    });
    const left = group ? 15 : 25;
    expect([pixel(el, left, 95), pixel(el, left, 5)]).toEqual([RED, GREEN].map(c => [...rgb(c), 255]));
    if (group) expect(pixel(el, 35, 95)).toEqual([...rgb(BLUE), 255]);
  }
});

test("barChart color inks a stack's total for the row colour of the member it ends in, and a dodged bar's label for its own", () => {
  const [pale, navy, darkInk, white] = ['#fde68a', '#1e3a8a', 'rgb(102, 102, 119)', 'rgb(255, 255, 255)'];
  const inks = (el: HTMLElement) =>
    [...el.querySelectorAll('div')]
      .filter(d => !d.children.length && d.style.lineHeight === '16px' && d.style.position === 'absolute')
      .map(d => [d.textContent, d.style.color]);
  const props = {
    ...TEXT_BOX,
    x: 'c',
    y: 'v',
    series: 's',
    horizontal: true,
    text: true,
    margin: ZERO,
    color: 'ink',
    xAxis: { domain: [0, 100] as [number, number] },
  } as const;
  for (const [ink, want] of [
    [navy, white],
    [pale, darkInk],
  ] as const) {
    const el = host();
    barChart(el, {
      ...props,
      data: [
        { c: 'a', s: 'p', v: 50, ink: ink === navy ? pale : navy },
        { c: 'a', s: 'q', v: 50, ink },
      ],
      stack: true,
      colors: ink === navy ? [navy, pale] : [pale, navy],
    });
    expect(inks(el)).toEqual([['100', want]]);
  }
  const dodged = host();
  barChart(dodged, {
    ...props,
    data: [
      { c: 'a', s: 'p', v: 100, ink: navy },
      { c: 'a', s: 'q', v: 99, ink: pale },
    ],
    colors: [pale, navy],
  });
  expect(inks(dodged).sort((a, b) => String(a[0]).localeCompare(String(b[0])))).toEqual([
    ['100', white],
    ['99', darkInk],
  ]);
});

test("barChart color gives a series' legend swatch the colour more than half of its drawn bars show, else an empty one, after update() and in toBlob", async () => {
  const swatches = (el: HTMLElement) =>
    entriesOf(el).map(e => {
      const s = getComputedStyle(e.firstElementChild!);
      return s.backgroundColor === 'rgba(0, 0, 0, 0)' ? `empty ${s.borderTopColor}` : s.backgroundColor;
    });
  const rows = (inks: Record<string, (string | null)[]>, v: (i: number) => number | null = () => 1) =>
    Object.entries(inks).flatMap(([s, list]) => list.map((ink, i) => ({ c: 'c' + i, s, v: v(i), ink })));
  const draw = (data: ReturnType<typeof rows>) => {
    const el = host();
    const chart = barChart(el, {
      ...A11Y_BOX,
      data,
      x: 'c',
      y: 'v',
      series: 's',
      color: 'ink',
      colors: [RED, BLUE],
    });
    onTestFinished(() => chart.destroy());
    return { el, chart };
  };
  const [red, blue, green, empty] = [
    'rgb(255, 0, 0)',
    'rgb(0, 0, 255)',
    'rgb(0, 255, 0)',
    'empty rgb(136, 136, 136)',
  ];
  const all = draw(rows({ p: [GREEN, GREEN], q: [GREEN, null] }));
  expect(swatches(all.el)).toEqual([green, empty]);
  const one = draw(rows({ p: [RED, ...Array(9).fill(null)], q: Array(10).fill(GREEN) }));
  expect(swatches(one.el)).toEqual([red, green]);
  const highlighted = draw(rows({ p: [GREEN, ...Array(9).fill(null)], q: [null] }));
  expect(swatches(highlighted.el)).toEqual([red, blue]);
  const byCategory = draw(rows({ p: [GREEN, YELLOW, BLUE], q: [GREEN, YELLOW, BLUE] }));
  expect(swatches(byCategory.el)).toEqual([empty, empty]);
  entriesOf(byCategory.el)[0]!.click();
  expect(entriesOf(byCategory.el).map(e => e.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  const missing = draw(rows({ p: [GREEN, RED, RED], q: [null] }, i => (i ? null : 1)));
  expect(swatches(missing.el)).toEqual([green, blue]);
  const undrawn = draw(rows({ p: [GREEN], q: [YELLOW] }, () => null));
  expect(swatches(undrawn.el)).toEqual([empty, empty]);
  const beside = draw([...rows({ p: [GREEN, GREEN] }, () => null), ...rows({ q: [YELLOW, YELLOW] })]);
  expect(swatches(beside.el)).toEqual([empty, 'rgb(255, 255, 0)']);

  all.chart.update({ data: rows({ p: [GREEN, YELLOW], q: [YELLOW, YELLOW] }) });
  expect(swatches(all.el)).toEqual([empty, 'rgb(255, 255, 0)']);
  const png = await decode(await toBlob(all.chart, { scale: 1 }));
  const o = all.el.firstElementChild!.getBoundingClientRect();
  const [p, q] = entriesOf(all.el).map(e => e.firstElementChild!.getBoundingClientRect());
  expect(png.at(q!.left - o.left + q!.width / 2, q!.top - o.top + q!.height / 2)).toEqual([255, 255, 0, 255]);
  expect(png.at(p!.left - o.left + p!.width / 2, p!.top - o.top + p!.height / 2)).toEqual([
    255, 255, 255, 255,
  ]);
  expect(near(png.at(p!.left - o.left + 0.5, p!.top - o.top + p!.height / 2), [136, 136, 136, 255])).toBe(
    true,
  );

  const single = host();
  barChart(single, { ...A11Y_BOX, data: [{ c: 'a', v: 1, ink: RED }], x: 'c', y: 'v', color: 'ink' });
  expect(entriesOf(single)).toEqual([]);
});

test("barChart color keeps each mark's palette colour, and a hit speaks in its row's colour beside it", async () => {
  const data = [
    { c: 'a', s: 'p', v: 1, ink: RED },
    { c: 'b', s: 'p', v: 2, ink: RED },
    { c: 'c', s: 'p', v: 3, ink: GREEN },
    { c: 'a', s: 'q', v: 1, ink: BLUE },
  ];
  const single = data.slice(0, 3).map(({ c, v, ink }) => ({ c, v, ink }));
  const one = barChart.spec({ data: single, x: 'c', y: 'v', color: 'ink' });
  expect(one.marks[0]!.color).toBe(palette[0]);
  expect(one.marks[0]!.swatch).toBeUndefined();
  const both = barChart.spec({ data, x: 'c', y: 'v', series: 's', color: 'ink' });
  expect(both.marks.slice(0, 2).map(k => [k.color, k.swatch])).toEqual([
    [palette[0], { fill: RED }],
    [palette[1], { fill: BLUE }],
  ]);

  const el = host();
  const onHover = vi.fn();
  const chart = barChart(el, { ...A11Y_BOX, data: single, x: 'c', y: 'v', color: 'ink', onHover });
  onTestFinished(() => chart.destroy());
  groupOf(el).focus();
  await userEvent.keyboard('{End}');
  const { hit } = onHover.mock.lastCall![0]!;
  expect([hit!.color, hit!.mark.color]).toEqual([GREEN, palette[0]]);
});

test("barChart color's empty legend swatch is outlined in the theme's muted colour after an update() that changes only muted", () => {
  const el = host();
  const data = [
    { c: 'a', s: 'p', v: 1, ink: RED },
    { c: 'b', s: 'p', v: 1, ink: GREEN },
    { c: 'a', s: 'q', v: 1, ink: BLUE },
  ];
  const props = { ...A11Y_BOX, data, x: 'c', y: 'v', series: 's', color: 'ink' } as const;
  const chart = barChart(el, { ...props, theme: { ...light, muted: '#102030' } });
  onTestFinished(() => chart.destroy());
  const border = () => getComputedStyle(entriesOf(el)[0]!.firstElementChild!).borderTopColor;
  expect(border()).toBe('rgb(16, 32, 48)');
  chart.update({ ...props, theme: { ...light, muted: '#405060' } });
  expect(border()).toBe('rgb(64, 80, 96)');
});

test('barChart color throws for several y stacked, at build and on update, and leaves the chart as it was', () => {
  const rows = [{ c: 'a', v: 1, w: 2, ink: RED }];
  const several =
    /^barChart: color does not apply to several y stacked, as a row would paint its whole stack alike. Leave out color or stack, or pass one y.$/;
  const spec = (p: Record<string, unknown>) => () =>
    barChart.spec({ data: rows, x: 'c', y: 'v', color: 'ink', ...p } as never);
  expect(spec({ y: ['v', 'w'], stack: true })).toThrow(several);
  expect(spec({ data: [], y: ['v', 'w'], stack: true })).toThrow(several);
  expect(spec({ y2: 'w', stack: true })).toThrow(several);
  expect(spec({ y: ['v', 'w'] })).not.toThrow();
  expect(spec({ y2: 'w' })).not.toThrow();
  expect(spec({ stack: true })).not.toThrow();
  expect(spec({ data: [{ ...rows[0], s: 'p' }], series: 's', stack: true })).not.toThrow();

  const el = host();
  const chart = barChart(el, { ...BARE, data: rows, x: 'c', y: ['v', 'w'], color: 'ink' });
  onTestFinished(() => chart.destroy());
  const before = [pixel(el, 25, 95), pixel(el, 75, 95)];
  expect(() => chart.update({ color: 'ink', stack: true } as never)).toThrow(several);
  expect([pixel(el, 25, 95), pixel(el, 75, 95)]).toEqual(before);
});

test("barChart color with series lays each row's colour with its value when categories come out of order, are missing or repeat, and an error bar's hit speaks in it", () => {
  const data = [
    { c: 'b', s: 'p', v: 4, low: 1, high: 3, ink: RED },
    { c: 'a', s: 'q', v: 4, low: 1, high: 3, ink: GREEN },
    { c: 'a', s: 'p', v: 4, low: 1, high: 3, ink: BLUE },
    { c: 'b', s: 'q', v: 4, low: 1, high: 3, ink: '#ff00ff' },
    { c: 'b', s: 'q', v: 4, low: 1, high: 3, ink: YELLOW },
    { c: 'c', s: 'p', v: 4, low: 1, high: 3, ink: '#00ffff' },
  ];
  for (const horizontal of [false, true]) {
    const onHover = vi.fn();
    const el = host();
    barChart(el, {
      ...BARE,
      ...(horizontal
        ? { xAxis: { domain: [0, 4] as [number, number] }, yAxis: false as const, height: 150 }
        : { width: 150 }),
      data,
      x: 'c',
      y: 'v',
      series: 's',
      color: 'ink',
      errorBars: SPREAD,
      horizontal,
      onHover,
    });
    // b then a then c: p at 5-25, q at 25-45 of each 50.
    const at = (v: number) => (horizontal ? pixel(el, 95, v) : pixel(el, v, 95));
    expect([15, 35, 65, 85, 115].map(at)).toEqual(
      [RED, YELLOW, BLUE, GREEN, '#00ffff'].map(c => [...rgb(c), 255]),
    );
    if (horizontal) hover(el, 50, 35);
    else hover(el, 35, 50);
    expect(lastHit(onHover)).toMatchObject({ mark: { type: 'errorBars' } });
    expect(tipColors(el)).toEqual(
      horizontal ? ['rgb(255, 255, 0)'] : [undefined, 'rgb(255, 0, 0)', 'rgb(255, 255, 0)'],
    );
  }
});

test("the tooltip over a coloured bar of a series writes its swatch in the bar's colour, and errorBars with stack or group still throw", () => {
  const el = host();
  barChart(el, { ...BARE, data: INKED, x: 'c', y: 'v', series: 's', color: 'ink', colors: PALETTE });
  hover(el, 35, 50);
  expect(tipColors(el)).toEqual([undefined, 'rgb(255, 0, 0)', 'rgb(0, 255, 0)']);
  hover(el, 65, 50);
  expect(tipColors(el)).toEqual([undefined, 'rgb(255, 0, 255)', 'rgb(255, 255, 0)']);
  const rows = INKED.map(r => ({ ...r, low: 1, high: 3 }));
  const spec = (p: object) => () =>
    barChart.spec({
      data: rows,
      x: 'c',
      y: 'v',
      series: 's',
      color: 'ink',
      errorBars: SPREAD,
      ...p,
    } as never);
  expect(spec({ stack: true })).toThrow(/^barChart: errorBars do not apply to stacked bars./);
  expect(spec({ stack: true, group: { p: 'one' } })).toThrow(
    /^barChart: group does not apply with errorBars./,
  );
  expect(spec({})).not.toThrow();
});

const followed = [
  ['lineChart', lineChart, {}],
  ['areaChart', areaChart, {}],
  ['scatterChart', scatterChart, { y: 'a' }],
  ['comboChart', comboChart, { lines: 'a' }],
  ['comboChart with bars', comboChart, { bars: 'a' }],
  ['candlestickChart', candlestickChart, { open: 'a', high: 'a', low: 'a', close: 'a' }],
] as const;
type Followed = { chart: object; update(p: object): void; destroy(): void };
const upToRows = (end: number) => Array.from({ length: end + 1 }, (_, x) => ({ x, a: 1 + (x % 3) }));
const insideOf = (c: Followed) => captures.get(c.chart as never)!(true) as Internals;

test.each(followed)(
  '%s with follow: true follows new data, uncontrolled and with the view echoed',
  async (_, chart, fields) => {
    for (const controlled of [false, true]) {
      const el = host();
      el.style.cssText = 'width:300px;height:200px';
      const onViewChange = vi.fn();
      const draw = chart as unknown as (el: HTMLElement, p: object) => Followed;
      const props = { ...fields, x: 'x', follow: true, zoom: true, animate: false, onViewChange };
      const c = draw(el, { data: upToRows(10), ...props });
      const end = 10;
      if (controlled) {
        onViewChange.mockImplementation(view => c.update({ view }));
        c.update({ view: { x: [end - 5, end] } });
      } else insideOf(c).propose({ x: [end - 5, end] });
      onViewChange.mockClear();
      for (const last of [12, 14]) {
        c.update({ data: upToRows(last) });
        await nextFrame();
        const [lo, hi] = insideOf(c).view().x;
        expect([controlled, hi]).toEqual([controlled, last]);
        expect(hi - lo).toBeCloseTo(5, 9);
      }
      expect(onViewChange).toHaveBeenCalledTimes(2);
      c.destroy();
      el.remove();
    }
  },
);

test('scatterChart with lying error bars follows the dots, not the high end of their intervals', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const rows = (end: number) => upToRows(end).map(r => ({ ...r, low: r.x - 1, high: r.x + 1 }));
  const c = scatterChart(el, {
    data: rows(10),
    x: 'x',
    y: 'a',
    errorBars: { low: 'low', high: 'high', axis: 'x' },
    follow: true,
    zoom: true,
    animate: false,
  });
  onTestFinished(() => c.destroy());
  insideOf(c).propose({ x: [5, 10] });
  c.update({ data: rows(12) });
  await nextFrame();
  expect(insideOf(c).view().x).toEqual([7, 12]);
});

test('follow moves the window once while the new data animates in, and the animation leaves it there', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const onViewChange = vi.fn();
  const c = lineChart(el, {
    data: upToRows(10),
    follow: true,
    zoom: true,
    view: { x: [5, 10] },
    onViewChange,
  });
  await twoFrames();
  c.update({ data: upToRows(12) });
  await nextFrame();
  expect(insideOf(c).view().x).toEqual([7, 12]);
  await new Promise(r => setTimeout(r, 400));
  await nextFrame();
  expect(insideOf(c).view().x).toEqual([7, 12]);
  expect(onViewChange.mock.calls.map(([v]) => v.x)).toEqual([[7, 12]]);
  c.destroy();
});

test('follow: false given by update() stops following, and true starts again', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const c = lineChart(el, {
    data: upToRows(10),
    follow: true,
    zoom: true,
    animate: false,
    view: { x: [5, 10] },
  });
  c.update({ follow: false, data: upToRows(12) });
  await nextFrame();
  expect(insideOf(c).view().x).toEqual([5, 10]);
  c.update({ follow: true, view: { x: [7, 12] } });
  c.update({ data: upToRows(13) });
  await nextFrame();
  expect(insideOf(c).view().x).toEqual([8, 13]);
  c.destroy();
});

test('follow throws on charts with no newest x along their axis and on those without axes, at build and at update', () => {
  const rows = [
    { t: 'a', s: 'b', v: 1 },
    { t: 'a', s: 'd', v: 2 },
  ];
  const root = { name: 'all', children: [{ name: 'a', value: 1 }] };
  for (const [chart, props, says] of [
    [barChart, {}, 'barChart: follow does not apply to bars'],
    [histogramChart, { x: 'v' }, 'histogramChart: follow does not apply to bins'],
    [boxPlotChart, { x: 't', y: 'v' }, 'boxPlotChart: follow does not apply to boxes'],
    [heatmapChart, { x: 't', y: 's', value: 'v' }, 'heatmapChart: follow does not apply to a grid of cells'],
    [pieChart, { label: 't', value: 'v' }, 'pieChart: follow does not apply, as there are no axes'],
    [funnelChart, { label: 't', value: 'v' }, 'funnelChart: follow does not apply, as there are no axes'],
    [
      radialBarChart,
      { label: 't', value: 'v' },
      'radialBarChart: follow does not apply, as there are no axes',
    ],
    [radarChart, { x: 't', y: 'v' }, 'radarChart: follow does not apply, as there are no axes'],
    [
      sankeyChart,
      { source: 't', target: 's', value: 'v' },
      'sankeyChart: follow does not apply, as there are no axes',
    ],
    [treemapChart, { data: root }, 'treemapChart: follow does not apply, as there are no axes'],
    [sunburstChart, { data: root }, 'sunburstChart: follow does not apply, as there are no axes'],
  ] as const) {
    const { spec } = chart as unknown as { spec: (p: object) => unknown };
    expect(() => spec({ data: rows, ...props, follow: true }), says).toThrow(says);
    expect(() => spec({ data: rows, ...props, follow: false }), says).toThrow(says);
  }
  const named = rows.map(({ t, v }) => ({ t, v, open: v, high: v, low: v, close: v }));
  for (const [chart, props, name] of [
    [lineChart, {}, 'lineChart'],
    [areaChart, {}, 'areaChart'],
    [comboChart, { lines: 'v' }, 'comboChart'],
    [candlestickChart, { x: 't' }, 'candlestickChart'],
  ] as const) {
    const { spec } = chart as unknown as { spec: (p: object) => unknown };
    expect(() => spec({ data: named, ...props, follow: true })).toThrow(
      `${name}: follow does not apply to a text x`,
    );
  }
  expectTypeOf<LineChartProps<{ x: number }[]>>().toHaveProperty('follow');
  expectTypeOf<BarChartProps<{ x: number }[]>>().not.toHaveProperty('follow');
  const c = barChart(host(), { data: rows.map(({ t, v }) => ({ t, v })) });
  expect(() => c.update({ follow: true } as never)).toThrow('barChart: follow does not apply to bars');
  c.destroy();
});

test('lineChart gives onHover and onClick the row of the line with its source unless hit is false, and keeps the x tooltip', () => {
  const data = [
    { t: 6, v: 2 },
    { t: 2, v: 8 },
    { t: 4, v: 5 },
  ];
  const tips: unknown[] = [];
  for (const given of [{ hit: false }, {}, { hit: undefined }, { hit: true }]) {
    const [onHover, onClick] = [vi.fn(), vi.fn()];
    const el = host();
    lineChart(el, { data, x: 't', y: 'v', ...given, ...BOX, ...DOMAINS, onHover, onClick });
    hover(el, 21, 23);
    tips.push(tipRows(el));
    click(el, 21, 23);
    if (given.hit === false) {
      expect([lastHit(onHover), onClick.mock.lastCall![0]]).toEqual([null, null]);
      continue;
    }
    expect(lastHit(onHover)).toMatchObject({ row: 0, source: 1, x: 2, y: 8, mark: { type: 'line' } });
    expect(onClick.mock.lastCall![0]).toMatchObject({ row: 0, source: 1 });
    hover(el, 50, 50);
    expect(lastHit(onHover)).toMatchObject({ row: 1, source: 2 });
  }
  for (const tip of tips) expect(tip).toEqual(tips[0]);
});

test('lineChart answers by series and by y with the source of the row', () => {
  const [bySeries, byY] = [vi.fn(), vi.fn()];
  const long = host();
  lineChart(long, {
    data: [
      { t: 2, v: 8, s: 'a' },
      { t: 2, v: 1, s: 'b' },
      { t: 6, v: 2, s: 'a' },
      { t: 6, v: 3, s: 'b' },
    ],
    x: 't',
    y: 'v',
    series: 's',
    ...BOX,
    ...DOMAINS,
    onHover: bySeries,
  });
  const el = host();
  lineChart(el, {
    data: [
      { t: 2, a: 8, b: 1 },
      { t: 6, a: 2, b: 3 },
    ],
    x: 't',
    y: ['a', 'b'],
    ...BOX,
    ...DOMAINS,
    onHover: byY,
  });
  hover(long, 21, 89);
  expect(lastHit(bySeries)).toMatchObject({ row: 0, source: 1, mark: { key: 'series:b' } });
  hover(el, 59, 71);
  expect(lastHit(byY)).toMatchObject({ row: 1, source: 1, mark: { key: 'series:b' } });
});

test("lineChart's keys report the row to onHover at its point", async () => {
  const onHover = vi.fn();
  const el = host();
  lineChart(el, {
    data: [
      { t: 6, v: 2 },
      { t: 2, v: 8 },
    ],
    x: 't',
    y: 'v',
    ...A11Y_BOX,
    onHover,
  });
  groupOf(el).focus();
  await keys('{Home}');
  const first = onHover.mock.lastCall![0] as Hover;
  expect(first.hit).toMatchObject({ row: 0, source: 1, x: 2, y: 8 });
  expect([first.hit!.px, first.hit!.py]).toEqual([first.px, first.py]);
  await keys('{ArrowRight}');
  expect(lastHit(onHover)).toMatchObject({ row: 1, source: 0 });
});

test("comboChart's lines answer, before the bar the pointer is inside within 20 px of them", () => {
  const onHover = vi.fn();
  const el = host();
  comboChart(el, {
    data: [
      { x: 2, a: 9, b: 4 },
      { x: 8, a: 1, b: 4 },
    ],
    x: 'x',
    lines: 'a',
    bars: 'b',
    ...BOX,
    ...DOMAINS,
    onHover,
  });
  hover(el, 50, 50);
  expect(lastHit(onHover)).toMatchObject({ row: 0, source: 0, mark: { type: 'line' } });
  hover(el, 80, 88);
  expect(lastHit(onHover)).toMatchObject({ row: 1, source: 1, mark: { type: 'line' } });
  hover(el, 20, 95);
  expect(lastHit(onHover)).toMatchObject({ row: 0, source: 0, mark: { type: 'bar' }, distance: 0 });
});

test.each([
  ['lineChart', lineChart, { y: 'a' }, 'series:a'],
  ['comboChart', comboChart, { lines: 'a' }, 'series:a'],
  ['comboChart on y2', comboChart, { y2Lines: 'a', y2Axis: { domain: [0, 10] } }, 'series:a'],
  ['lineChart drawn as steps', lineChart, { y: 'a', curve: 'step' }, 'series:a'],
  ['a smooth sparkline', lineChart, { y: 'a', curve: 'smooth', sparkline: true }, 'series:a'],
] as const)(
  '%s reports its line to onHover, onClick, the cursor and a nearest tooltip, and hit: false and back keeps the chart',
  (_, chart, fields, key) => {
    const make = chart as unknown as Loose & { spec(p: object): Options };
    const data = [
      { x: 2, a: 8 },
      { x: 6, a: 2 },
    ];
    const props = { data, x: 'x', ...fields, ...BOX, ...DOMAINS };
    const [onHover, onClick] = [vi.fn(), vi.fn()];
    const el = host();
    const c = make(el, { ...props, onHover, onClick }) as unknown as { update(p: object): void };
    const canvas = el.querySelector('canvas');
    const i = internalsOf(c as never);
    const at = (k: number) => [i.xPx(data[k]!.x), i.yPx(data[k]!.a, 'y2' in i.view() ? 'y2' : 'y')] as const;
    const read = (k: number) => {
      hover(el, at(k)[0], at(k)[1] - 3);
      click(el, at(k)[0], at(k)[1] - 3);
      const cursor = (el.firstElementChild as HTMLElement).style.cursor;
      return [lastHit(onHover)?.source, onClick.mock.lastCall![0]?.source, cursor];
    };
    expect(read(0)).toEqual([0, 0, 'pointer']);
    expect(lastHit(onHover)!.mark.key).toBe(key);
    c.update({ hit: false });
    expect(read(1)).toEqual([undefined, undefined, '']);
    for (const hit of [undefined, false, true]) {
      c.update({ hit });
      expect(read(1), String(hit)).toEqual(hit === false ? [undefined, undefined, ''] : [1, 1, 'pointer']);
    }
    expect(el.querySelector('canvas')).toBe(canvas);

    const tip = (hit?: boolean) => {
      const other = host();
      plot(other, {
        ...make.spec({ ...props, ...(hit !== undefined && { hit }) }),
        use: [tooltip({ mode: 'nearest', text: (_l, x, y) => `${x} ${y}` })],
      });
      hover(other, at(1)[0], at(1)[1] - 3);
      return tipRows(other);
    };
    expect([tip(), tip(false)]).toEqual([['6 2'], []]);
  },
);

test('types: hit is on the xy charts and their series entries, not on a radar entry or a histogram', () => {
  lineChart.spec({ data: [1, 2], hit: true });
  areaChart.spec({ data: [1, 2], hit: false });
  barChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: [{ field: 'v', label: 'V', hit: false }] });
  scatterChart.spec({ data: [{ a: 1, v: 1 }], x: 'a', y: { field: 'v', label: 'V', hit: false }, hit: true });
  comboChart.spec({
    data: [{ x: 1, a: 1 }],
    x: 'x',
    lines: { field: 'a', label: 'A', hit: true },
    hit: false,
  });
  // @ts-expect-error a radar's shapes have no hit of their own
  radarChart.spec({ data: [{ c: 'a', v: 1 }], x: 'c', y: { field: 'v', label: 'V', hit: false } });
  // @ts-expect-error a histogram takes noHit() on plot() instead
  histogramChart.spec({ data: [1, 2], hit: false });
});
const wordsOf = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(d => !d.children.length && !d.hidden && d.textContent);
/** Whether every text the chart writes lies whole inside it. */
const whole = (el: HTMLElement) => {
  const r = el.querySelector('canvas')!.getBoundingClientRect();
  return wordsOf(el).every(d => {
    const t = d.getBoundingClientRect();
    return (
      t.left >= r.left - 0.5 && t.right <= r.right + 0.5 && t.top >= r.top - 0.5 && t.bottom <= r.bottom + 0.5
    );
  });
};

test.each([24, 32, 40])(
  'a sparkline lineChart %i px tall draws to the edges with no axis, grid, legend or title, and keeps the tooltip and the live region',
  async height => {
    const el = host();
    lineChart(el, { ...TILE, height, data: SPARK, x: 'x', y: ['a', 'b'], sparkline: true });
    const { box, edges } = inkOf(el);
    expect(box).toEqual(edges);
    expect(wordsOf(el)).toEqual([]);
    expect(entriesOf(el)).toEqual([]);
    const spec = lineChart.spec({ data: SPARK, x: 'x', y: ['a', 'b'], sparkline: true });
    expect(spec).toMatchObject({
      x: { domain: 'data', hidden: true },
      y: { domain: 'data', hidden: true },
      grid: false,
    });
    hover(el, 60, height / 2);
    expect(tipRows(el)).toHaveLength(3);
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect(said(el)).toEqual(['0.3', 'a: 1', 'b: 3']);
  },
);

test('a sparkline areaChart fills from its top edge to the bottom one, edge to edge, for positive values', () => {
  const el = host();
  areaChart(el, { ...TILE, data: [2, 5, 3], sparkline: true });
  const { box, edges } = inkOf(el);
  expect(box).toEqual(edges);
  expect(pixel(el, 60, 31)[3]).toBeGreaterThan(0);
  expect(wordsOf(el)).toEqual([]);
});

test('a sparkline of a constant series draws one level line in the middle', () => {
  const el = host();
  lineChart(el, { ...TILE, data: [3, 3, 3], sparkline: true, fill: false });
  const { box, edges } = inkOf(el);
  // The plot stops half the 2 px line short of each edge.
  expect([box[0]! - edges[0]!, edges[2]! - box[2]!]).toEqual([devicePixelRatio, devicePixelRatio]);
  expect(box[1]).toBeGreaterThanOrEqual(14 * devicePixelRatio);
  expect(box[3]).toBeLessThanOrEqual(18 * devicePixelRatio);
});

test('sparkline last puts a dot on the last point with a value, whole inside the chart, which answers no pointer', () => {
  const data = [
    { x: 0, a: 1 },
    { x: 1, a: 2 },
    { x: 2, a: 4 },
    { x: 3, a: null },
  ];
  const spec = lineChart.spec({ data, x: 'x', y: 'a', sparkline: { last: true } });
  expect(spec.marks.map(m => [m.type, m.channels.x, m.channels.y])).toEqual([
    ['line', [Float64Array.from([0, 1, 2, 3])], [Float64Array.from([1, 2, 4, NaN])]],
    ['dots', [[2]], [[4]]],
  ]);
  const el = host();
  const onHover = vi.fn();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(el, {
    ...TILE,
    data,
    x: 'x',
    y: 'a',
    colors: [RED],
    sparkline: { last: true },
    onHover,
    onLayout,
  });
  expect(onLayout.mock.lastCall![0].margin).toEqual({ top: 3, right: 3, bottom: 3, left: 3 });
  const i = internalsOf(c);
  const [cx, cy] = [i.xPx(2), i.yPx(4)];
  expect(cy).toBe(3);
  expect(isColor(pixel(el, cx, cy), RED)).toBe(true);
  expect(wordsOf(el)).toEqual([]);
  hover(el, cx, cy);
  expect(lastHit(onHover)!.mark.type).toBe('line');
});

test.each([
  ['lineChart', lineChart],
  ['areaChart', areaChart],
] as const)(
  '%s sparkline last stays dimmed beside a selected row of its series, as for any other row',
  (_, chart) => {
    const data = [
      { x: 0, a: 1 },
      { x: 1, a: 2 },
      { x: 2, a: 4 },
    ];
    const drawn = (rows: number[]) => {
      const el = host();
      const c = chart(el, {
        ...TILE,
        data,
        x: 'x',
        y: 'a',
        colors: [RED],
        sparkline: { last: true },
        selected: [{ id: 'a', rows }],
      });
      const i = internalsOf(c);
      const [cx, cy] = [i.xPx(2), i.yPx(4)];
      return [pixel(el, cx, cy), pixel(el, cx + 3, cy)];
    };
    const first = drawn([0]);
    expect(isColor(first[0]!, RED)).toBe(false);
    expect(first).toEqual(drawn([1]));
    expect(isColor(drawn([9])[0]!, RED)).toBe(true);
  },
);

test('sparkline last keeps the place and radius of its dot, a trailing null passed over', () => {
  const el = host();
  lineChart(el, { ...TILE, data: [1, 2, 4, 4, null], colors: [RED], sparkline: { last: true } });
  const at = snapshot(el);
  const reds = (xs: number[], ys: number[]) => ys.map(y => xs.filter(x => reddish(at(x, y))));
  const xs = Array.from({ length: 34 }, (_, i) => 86 + i);
  expect(reds(xs, [0, 1, 2, 3, 4, 5, 6])).toEqual([
    [87, 88, 89],
    [86, 87, 88, 89, 90],
    [86, 87, 88, 89, 90],
    [86, 87, 88, 89, 90],
    [86, 87, 88, 89, 90],
    [87, 88, 89],
    [],
  ]);
});

test('a sparkline with no rows writes empty, and with one row draws its last dot whole', () => {
  const el = host();
  const c = lineChart(el, { ...TILE, data: [] as number[], sparkline: { last: true }, empty: 'No data' });
  expect(wordsOf(el).map(d => d.textContent)).toEqual(['No data']);
  c.update({ data: [5] });
  expect(wordsOf(el)).toEqual([]);
  const { box, edges } = inkOf(el);
  expect(box[2]).toBeGreaterThan(0);
  expect(box[0]! > edges[0]! && box[1]! > edges[1]! && box[2]! < edges[2]! && box[3]! < edges[3]!).toBe(true);
});

test('sparkline last on stacked areas sits on the top of each layer, also with one hidden', () => {
  const data = [
    { a: 1, b: 2 },
    { a: 2, b: 3 },
  ];
  const tops = (props: object) => {
    const c = areaChart(host(), {
      ...TILE,
      data,
      y: ['a', 'b'],
      stack: true,
      sparkline: { last: true },
      ...props,
    });
    return internalsOf(c)
      .marks()
      .filter(m => m.type === 'dots')
      .map(m => [m.group, m.channels.y[0]![0]]);
  };
  expect(tops({})).toEqual([
    ['a', 2],
    ['b', 5],
  ]);
  expect(tops({ hidden: ['a'] })).toEqual([['b', 3]]);
});

test('sparkline last on stacked areas follows stack turned on and off by update', () => {
  const c = areaChart(host(), {
    ...TILE,
    data: [
      { x: 0, a: 1, b: 1 },
      { x: 1, a: 2, b: 3 },
    ],
    x: 'x',
    y: ['a', 'b'],
    sparkline: { last: true },
  });
  const tops = () =>
    internalsOf(c)
      .marks()
      .filter(m => m.type === 'dots')
      .map(m => m.channels.y[0]![0]);
  expect(tops()).toEqual([2, 3]);
  c.update({ stack: true });
  expect(tops()).toEqual([2, 5]);
  c.update({ stack: false });
  expect(tops()).toEqual([2, 3]);
});

test.each(['x', 'y', 'both', true] as const)(
  'a sparkline given grid %s draws its lines with no axis text or tick marks; a hidden axis elsewhere still takes them',
  grid => {
    const css = '--swiftplot-muted: #ff00ff; --swiftplot-grid: #00ff00';
    const el = under(css);
    lineChart(el, { ...TILE, height: 64, data: SPARK, x: 'x', y: 'a', colors: [RED], sparkline: true, grid });
    expect([shows(el, '#00ff00'), shows(el, '#ff00ff')]).toEqual([true, false]);
    expect(wordsOf(el)).toEqual([]);
    const plain = under(css);
    lineChart(plain, { ...TILE, height: 64, data: SPARK, x: 'x', y: 'a', colors: [RED], sparkline: true });
    expect(shows(plain, '#00ff00')).toBe(false);
    const hidden = under(css);
    lineChart(hidden, {
      ...TILE,
      data: SPARK,
      x: 'x',
      y: 'a',
      colors: [RED],
      xAxis: false,
      yAxis: false,
      grid,
    });
    expect(shows(hidden, '#00ff00')).toBe(false);
  },
);

test('sparkline beside xAxis shows that axis with its end labels whole', () => {
  const el = host();
  lineChart(el, { ...TILE, data: SPARK, x: 'x', y: 'a', sparkline: true, xAxis: {} });
  expect(axisTextOf(el).xTicks.length).toBeGreaterThan(1);
  expect(axisTextOf(el).yTicks).toEqual([]);
  expect(inkOf(el).box[2]).toBeGreaterThan(0);
  expect(whole(el)).toBe(true);
});

test.each([
  ['yAxis', { y: 'a', yAxis: {} }],
  ['y2Axis', { y: 'b', y2: 'a', y2Axis: {} }],
] as const)(
  'sparkline beside %s draws a 32 px tile with every label whole, and a 64 px one with two',
  (_, props) => {
    for (const height of [32, 64]) {
      const el = host();
      lineChart(el, { ...TILE, height, data: SPARK, x: 'x', sparkline: true, ...props });
      expect(inkOf(el).box[2]).toBeGreaterThan(0);
      expect(whole(el)).toBe(true);
      expect(wordsOf(el).length).toBeGreaterThanOrEqual(height === 64 ? 2 : 0);
    }
  },
);

test('sparkline hides the axis of a y2 series unless given y2Axis, and keeps a domain and a margin given', () => {
  const spec = lineChart.spec({ data: SPARK, x: 'x', y: 'a', y2: 'b', sparkline: true });
  expect(spec.y2).toMatchObject({ domain: 'data', hidden: true });
  const el = host();
  lineChart(el, { ...TILE, data: SPARK, x: 'x', y: 'a', y2: 'b', sparkline: true });
  expect(wordsOf(el)).toEqual([]);

  const kept = lineChart.spec({ data: SPARK, x: 'x', y: 'a', sparkline: true, yAxis: { domain: [0, 10] } });
  expect(kept.y).toMatchObject({ domain: [0, 10] });
  expect(kept.y!.hidden).toBeUndefined();
  const onLayout = vi.fn<(layout: Layout) => void>();
  lineChart(host(), { ...TILE, data: SPARK, x: 'x', y: 'a', sparkline: true, margin: { top: 5 }, onLayout });
  expect(onLayout.mock.lastCall![0].margin).toEqual({ top: 5, right: 1, bottom: 1, left: 1 });
});

test('sparkline false or left out builds as before; turned on and off by update; an equal copy of last sends nothing', () => {
  const props = { data: SPARK, x: 'x', y: ['a', 'b'] } as const;
  const plain = (o: Options) => JSON.stringify({ ...o, use: undefined });
  expect(plain(lineChart.spec({ ...props, sparkline: false }))).toEqual(plain(lineChart.spec(props)));
  expect(plain(areaChart.spec({ ...props, sparkline: false }))).toEqual(plain(areaChart.spec(props)));
  expect('compact' in lineChart.spec(props)).toBe(false);

  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(el, { ...TILE, height: 100, ...props, onLayout });
  const before = { margin: onLayout.mock.lastCall![0].margin, texts: wordsOf(el).length };
  expect(before.texts).toBeGreaterThan(0);
  c.update({ sparkline: { last: true } });
  expect(wordsOf(el)).toEqual([]);
  expect(onLayout.mock.lastCall![0].margin).toEqual({ top: 3, right: 3, bottom: 3, left: 3 });
  const spy = vi.spyOn(c.chart, 'update');
  c.update({ sparkline: { last: true } });
  expect(spy).not.toHaveBeenCalled();
  c.update({ sparkline: false });
  expect(onLayout.mock.lastCall![0].margin).toEqual(before.margin);
  expect(wordsOf(el).length).toBe(before.texts);
});

test("a sparkline's spec draws through plot() with the same layout, and plot() takes compact on its own and by update", () => {
  const margins = (draw: (el: HTMLElement, onLayout: (l: Layout) => void) => void) => {
    const onLayout = vi.fn<(layout: Layout) => void>();
    draw(host(), onLayout);
    const { margin, x, y } = onLayout.mock.lastCall![0];
    return { margin, x: x!.domain, y: y!.domain };
  };
  for (const extra of [
    { sparkline: true },
    { sparkline: { last: true } },
    { sparkline: true, yAxis: {}, grid: true },
  ] as const) {
    const props = { ...TILE, data: SPARK, x: 'x', y: ['a', 'b'], ...extra } as const;
    const spec = lineChart.spec(props);
    expect(spec.compact).toBe(true);
    expect(margins((el, onLayout) => plot(el, { ...spec, use: [onLayoutOf(onLayout)] }))).toEqual(
      margins((el, onLayout) => lineChart(el, { ...props, onLayout })),
    );
  }

  const onLayout = vi.fn<(layout: Layout) => void>();
  const hidden = { domain: 'data', label: '', hidden: true } as const;
  const options = {
    ...TILE,
    height: 100,
    x: hidden,
    y: hidden,
    marks: [line({ x: [0, 1], y: [0, 1], color: RED })],
    use: [onLayoutOf(onLayout)],
  };
  const c = plot(host(), options);
  const full = onLayout.mock.lastCall![0].margin;
  c.update({ compact: true });
  expect(onLayout.mock.lastCall![0].margin).toEqual({ top: 0.75, right: 0.75, bottom: 0.75, left: 0.75 });
  c.update({ compact: false });
  expect(onLayout.mock.lastCall![0].margin).toEqual(full);
  expect(full).not.toEqual({ top: 0.75, right: 0.75, bottom: 0.75, left: 0.75 });
  plot(host(), { ...options, compact: true, frame: 'blank', use: [onLayoutOf(onLayout)] });
  expect(onLayout.mock.lastCall![0].margin).toEqual({ top: 8, right: 8, bottom: 8, left: 8 });
  expectTypeOf({ compact: true, marks: [] } satisfies Options).toMatchTypeOf<Options>();
});

test('types: sparkline is for lines and areas, and other kinds build as without it', () => {
  lineChart.spec({ data: [1, 2], sparkline: { last: true } });
  areaChart.spec({ data: [1, 2], sparkline: true });
  const data = [{ x: 'a', v: 1 }];
  expect(JSON.stringify({ ...barChart.spec({ data, sparkline: true } as never), use: 0 })).toBe(
    JSON.stringify({ ...barChart.spec({ data }), use: 0 }),
  );
  // @ts-expect-error bars take no sparkline
  barChart.spec({ data, sparkline: true });
});
const alphaOf = (m: Mark) => (m.options as { alpha?: number }).alpha;

test('lineChart and comboChart take dash: true as [6, 6], on the earlier series of a comparison too, and draw it so', () => {
  const data = daily(60, i => i);
  const dashOf = (o: Options) => linesOf(o).map(m => (m.options as Dashed).dash);
  expect(dashOf(lineChart.spec({ data, ...COMPARED, dash: true }))).toEqual([
    [6, 6],
    [6, 6],
  ]);
  expect(dashOf(lineChart.spec({ data, dash: true }))).toEqual([[6, 6]]);
  const wide = pair(3);
  expect(
    linesOf(comboChart.spec({ data: wide, x: 'x', lines: 'a', bars: 'b', dash: true })).map(
      m => (m.options as Dashed).dash,
    ),
  ).toEqual([[6, 6]]);
  const shot = (dash?: true | number[]) => {
    const el = host();
    lineChart(el, { ...BOX, data: wide, y: 'a', dash, animate: false });
    return el.querySelector('canvas')!.toDataURL();
  };
  expect(shot(true)).toBe(shot([6, 6]));
  expect(shot(true)).not.toBe(shot());
  for (const [chart, props] of [
    [lineChart, { ...BOX, data: wide, y: 'a', animate: false }],
    [comboChart, { ...BOX, data: wide, x: 'x', lines: 'a', bars: 'b', animate: false }],
  ] as const) {
    const fresh = (dash?: true) => {
      const el = host();
      (chart as unknown as Loose)(el, { ...props, dash });
      return el.querySelector('canvas')!.toDataURL();
    };
    const [solid, dashed] = [fresh(), fresh(true)];
    expect(dashed).not.toBe(solid);
    const el = host();
    const c = (chart as unknown as Loose)(el, props);
    const shown = () => el.querySelector('canvas')!.toDataURL();
    c.update({ dash: true });
    expect(shown()).toBe(dashed);
    c.update({ dash: undefined });
    expect(shown()).toBe(solid);
  }
});

test('compare draws the newest days as the series and the days before at the same x, dashed and faded in its colour', () => {
  const data = daily(60, i => i);
  const spec = lineChart.spec({ data, ...COMPARED });
  const [now, then] = linesOf(spec);
  expect([now!.key, then!.key, now!.label, then!.label]).toEqual([
    'series:v',
    'series:previous',
    'v',
    'Previous',
  ]);
  expect(Array.from(optionsOf(now!).y)).toEqual(Array.from({ length: 30 }, (_, i) => 30 + i));
  expect(Array.from(optionsOf(then!).y)).toEqual(Array.from({ length: 30 }, (_, i) => i));
  expect(Array.from(optionsOf(then!).x)).toEqual(Array.from(optionsOf(now!).x));
  expect(then!.options).toMatchObject({ color: palette[0], alpha: 0.5, dash: [6, 6] });
  expect(now!.options).not.toHaveProperty('dash');
  expect(now!.options).not.toHaveProperty('alpha');
  expect(then!.group).toBe('previous');
  const listed = linesOf(lineChart.spec({ data, ...COMPARED, colors: [RED, BLUE] }));
  expect(listed.map(m => [m.color, alphaOf(m)])).toEqual([
    [RED, undefined],
    [RED, 0.5],
  ]);
  const named = linesOf(lineChart.spec({ data, ...COMPARED, colors: { v: RED, previous: BLUE } }));
  expect(named.map(m => [m.color, alphaOf(m)])).toEqual([
    [RED, undefined],
    [BLUE, undefined],
  ]);
  expect((named[1]!.options as Dashed).dash).toEqual([6, 6]);
  const dashOf = (o: Options) => linesOf(o).map(m => (m.options as Dashed).dash);
  expect(
    dashOf(
      lineChart.spec({
        data,
        ...COMPARED,
        dashes: [
          [2, 2],
          [8, 4],
        ],
      }),
    ),
  ).toEqual([
    [2, 2],
    [6, 6],
  ]);
  expect(dashOf(lineChart.spec({ data, ...COMPARED, dashes: [[2, 2]], dash: [3, 1] }))).toEqual([
    [2, 2],
    [3, 1],
  ]);
  expect(dashOf(lineChart.spec({ data, ...COMPARED, dashes: [] }))).toEqual([undefined, [6, 6]]);
  expect(dashOf(lineChart.spec({ data, ...COMPARED, dashes: { previous: [8, 4] } }))).toEqual([
    undefined,
    [8, 4],
  ]);

  const el = host();
  const c = lineChart(el, { ...A11Y_BOX, data: daily(60, i => (i < 30 ? i : 100 + i)), ...COMPARED });
  const view = internalsOf(c).view();
  expect(view.x).toEqual([dayOf('2024-01-31'), dayOf('2024-02-29')]);
  expect(view.y[0]).toBeLessThanOrEqual(0);
  expect(view.y[1]).toBeGreaterThanOrEqual(159);
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['v', 'Previous']);
  c.update({ compare: { days: 30, label: 'Last month' } });
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['v', 'Last month']);
});

test("changing the earlier line's default dash in one spec leaves the next spec and dashed()", () => {
  const data = daily(60, i => i);
  (linesOf(lineChart.spec({ data, ...COMPARED }))[1]!.options as Dashed).dash!.fill(0);
  expect((linesOf(lineChart.spec({ data, ...COMPARED }))[1]!.options as Dashed).dash).toEqual([6, 6]);
  expect(dashed().dash).toEqual([6, 6]);
});

test('a new compare label keeps the id and the shifted rows', () => {
  const { c, seen } = builds_({ data: GROWN, ...COMPARED } as never);
  const before = linesOf(seen.at(-1)!)[1]!;
  c.update({ compare: { days: 30, label: 'Before' } } as never);
  const after = linesOf(seen.at(-1)!)[1]!;
  expect([after.key, after.group, after.label]).toEqual(['series:previous', 'previous', 'Before']);
  expect(optionsOf(after).x).toBe(optionsOf(before).x);
  expect(optionsOf(after).y).toBe(optionsOf(before).y);
});

test('a compared tooltip snaps to a day and adds the earlier date and the change, as the live region and the table do', async () => {
  const el = host();
  const c = lineChart(el, { ...A11Y_BOX, data: GROWN, ...COMPARED, table: true });
  hover(el, internalsOf(c).xPx(dayOf('2024-02-14')) + 1, 100);
  expect(tipRows(el)).toEqual(['Feb 14, 2024', 'v: 127', 'Previous: 100 (Jan 15, 2024, +27%)']);
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['Jan 31, 2024', 'v: 127', 'Previous: 100 (Jan 1, 2024, +27%)']);
  viewData(el).click();
  const body = dataOf(el)!.body;
  expect(body).toHaveLength(30);
  expect(body[14]).toEqual(['2024-02-14', '127', '100 (2024-01-15, +27%)']);

  const de = host();
  const d = lineChart(de, {
    ...A11Y_BOX,
    data: GROWN,
    ...COMPARED,
    locale: 'de-DE',
    yAxis: { format: v => `${v} €` },
  });
  hover(de, internalsOf(d).xPx(dayOf('2024-02-14')), 100);
  const rows = tipRows(de)!;
  expect(rows[1]).toBe('v: 127 €');
  expect(rows[2]).toMatch(/^Previous: 100 € \(.+, \+27\xa0%\)$/);
});

test('compare draws the earlier line with the label its marks are keyed by', () => {
  let reads = 0;
  const compare = Object.defineProperty({ days: 2 }, 'label', {
    enumerable: true,
    get: () => (reads++ ? 'later' : 'first'),
  });
  const { marks } = lineChart.spec({ data: daily(4, i => i), compare } as never);
  expect(marks.filter(m => m.type === 'line').map(m => m.label)).toEqual(['v', 'first']);
});

test('compare leaves its label unread while there are no earlier rows to draw', () => {
  const compare = Object.defineProperty({ days: 30 }, 'label', {
    enumerable: true,
    get: () => {
      throw new Error('label read');
    },
  });
  const { marks } = lineChart.spec({ data: daily(20, i => i), x: 'date', y: 'v', compare } as never);
  expect(marks.map(m => m.key)).toEqual(['series:v']);
});

test('compare: the earlier line answers with its own row, dated days before the x it is drawn at', () => {
  const onHover = vi.fn();
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    data: GROWN,
    ...COMPARED,
    onHover,
    yAxis: { domain: [90, 140] },
  });
  const i = internalsOf(c);
  hover(el, i.xPx(dayOf('2024-02-10')), i.yPx(100, 'y'));
  const hit = lastHit(onHover)!;
  expect(hit.mark.key).toBe('series:previous');
  expect(hit.source).toBe(10);
  expect(dayOf(GROWN[hit.source!]!.date)).toBe(hit.x - 30 * DAY_MS);
});

test('compare with errorBars draws the earlier bounds on the earlier rows, faded in its colour', () => {
  const data = daily(60, i => i)
    .map((r, i) => ({ ...r, lo: i - 1, hi: i + 2 }))
    .reverse();
  const spec = lineChart.spec({ data, ...COMPARED, errorBars: { low: 'lo', high: 'hi' } });
  const [now, then] = spec.marks.filter(m => m.type === 'errorBars');
  const earlier = Array.from({ length: 30 }, (_, i) => i);
  expect(errorsOf(spec)).toEqual([
    ['v', numbers(optionsOf(linesOf(spec)[0]!).x), earlier.map(i => i + 29), earlier.map(i => i + 32)],
    ['previous', numbers(optionsOf(linesOf(spec)[0]!).x), earlier.map(i => i - 1), earlier.map(i => i + 2)],
  ]);
  expect(then!.options).toMatchObject({ color: palette[0], alpha: 0.5 });
  expect(now!.options).not.toHaveProperty('alpha');

  const onHover = vi.fn();
  const el = host();
  const rows = GROWN.map(r => ({ ...r, lo: r.v! - 5, hi: r.v! + 5 }));
  const c = lineChart(el, { ...BOX, data: rows, ...COMPARED, errorBars: { low: 'lo', high: 'hi' }, onHover });
  const i = internalsOf(c);
  hover(el, i.xPx(dayOf('2024-02-10')), i.yPx(104, 'y'));
  const hit = lastHit(onHover)!;
  expect(hit.mark.type).toBe('errorBars');
  expect(hit.mark.group).toBe('previous');
  expect(hit.source).toBe(10);
});

test('compare reads each series at its own rows: a missing earlier day or value writes no Previous row, and a missing current day is not snapped to', () => {
  const values = GROWN.map(r => ({ ...r }));
  values[12]!.v = null;
  const data = values.filter((_, i) => i !== 10 && i !== 11 && i !== 45);
  const el = host();
  const c = lineChart(el, { ...BOX, data: [...data].reverse(), ...COMPARED, join: true });
  const [now, then] = linesOf(lineChart.spec({ data: [...data].reverse(), ...COMPARED }));
  expect(optionsOf(then!).x).toHaveLength(28);
  expect(optionsOf(now!).x).toHaveLength(29);
  const at = (iso: string) => internalsOf(c).xPx(dayOf(iso));
  for (const [iso, title] of [
    ['2024-02-10', 'Feb 10, 2024'],
    ['2024-02-11', 'Feb 11, 2024'],
    ['2024-02-12', 'Feb 12, 2024'],
  ]) {
    hover(el, at(iso!), 50);
    expect(tipRows(el)).toEqual([title, 'v: 127']);
  }
  hover(el, at('2024-02-15'), 50);
  expect(tipRows(el)![0]).not.toBe('Feb 15, 2024');
  expect(tipRows(el)![1]).toBe('v: 127');
  hover(el, at('2024-02-13'), 50);
  expect(tipRows(el)).toEqual(['Feb 13, 2024', 'v: 127', 'Previous: 100 (Jan 14, 2024, +27%)']);
});

test('compare: an earlier 0 shows no percent, a negative one a change over its magnitude; dashFrom leaves the earlier line dashed', () => {
  const el = host();
  const data = daily(4, i => [0, -100, 5, 50][i]!);
  lineChart(el, { ...A11Y_BOX, data, x: 'date', y: 'v', compare: { days: 2 }, table: true });
  viewData(el).click();
  expect(dataOf(el)!.body).toEqual([
    ['2024-01-03', '5', '0 (2024-01-01)'],
    ['2024-01-04', '50', '-100 (2024-01-02, +150%)'],
  ]);
  const falls = host();
  const fell = daily(2, i => [200, 50][i]!);
  lineChart(falls, { ...A11Y_BOX, data: fell, x: 'date', y: 'v', compare: { days: 1 }, table: true });
  viewData(falls).click();
  expect(dataOf(falls)!.body).toEqual([['2024-01-02', '50', '200 (2024-01-01, -75%)']]);
  const past = byGroup(lineChart.spec({ data: GROWN, ...COMPARED, dashFrom: '2025-01-01' }));
  expect(past.v!.dashFrom).toBe(dayOf('2025-01-01'));
  expect(past.previous).toMatchObject({ dash: [6, 6] });
  expect(past.previous).not.toHaveProperty('dashFrom');
});

test('compare draws only the last two periods, and no earlier line from fewer rows than a period', () => {
  const [now, then] = linesOf(lineChart.spec({ data: daily(90, i => i), ...COMPARED }));
  expect(Array.from(optionsOf(now!).y)).toEqual(Array.from({ length: 30 }, (_, i) => 60 + i));
  expect(Array.from(optionsOf(then!).y)).toEqual(Array.from({ length: 30 }, (_, i) => 30 + i));
  const short = linesOf(lineChart.spec({ data: daily(20, i => i), ...COMPARED }));
  expect(short.map(m => m.key)).toEqual(['series:v']);
  expect(optionsOf(short[0]!).y).toHaveLength(20);
});

test('compare moves half-hourly rows by a calendar day in the zone and keeps them ascending across a spring gap', () => {
  const start = Date.UTC(2024, 2, 8, 5);
  const data = Array.from({ length: 142 }, (_, i) => ({ t: new Date(start + i * 18e5).toISOString(), v: i }));
  const zone = { timeZone: 'America/New_York' };
  const then = optionsOf(
    linesOf(lineChart.spec({ data, x: 't', y: 'v', compare: { days: 1 }, xAxis: zone }))[1]!,
  );
  const xs = Array.from(then.x);
  expect(xs.every((v, i) => !i || v >= xs[i - 1]!)).toBe(true);
  const noon = data.findIndex(r => r.t === '2024-03-09T17:00:00.000Z');
  expect(then.y[xs.indexOf(Date.parse('2024-03-10T16:00:00.000Z'))]).toBe(noon);
  const gap = data.findIndex(r => r.t === '2024-03-09T07:30:00.000Z');
  expect(then.y[xs.indexOf(Date.parse('2024-03-10T07:30:00.000Z'))]).toBe(gap);
  const el = host();
  const c = lineChart(el, { ...A11Y_BOX, data, x: 't', y: 'v', compare: { days: 1 }, xAxis: zone });
  hover(el, internalsOf(c).xPx(Date.parse('2024-03-10T07:30:00.000Z')), 100);
  const later = data.findIndex(r => r.t === '2024-03-09T08:30:00.000Z');
  expect(tipRows(el)![2]).toMatch(new RegExp(`^Previous: ${later} \\(`));
});

test('compare leaves out a row before the previous period that the spring gap moves into the window', () => {
  const zone = { timeZone: 'America/New_York' };
  const at = ['2024-03-09T07:30:00Z', '2024-03-09T08:00:00Z', '2024-03-09T08:30:00Z', '2024-03-09T17:00:00Z'];
  const data = [...at, '2024-03-10T16:00:00Z', '2024-03-11T07:00:00Z'].map((t, v) => ({ t, v }));
  const then = optionsOf(
    linesOf(lineChart.spec({ data, x: 't', y: 'v', compare: { days: 1 }, xAxis: zone }))[1]!,
  );
  expect(Array.from(then.x)).toEqual([
    Date.parse('2024-03-10T07:30:00Z'),
    Date.parse('2024-03-10T16:00:00Z'),
  ]);
  expect(Array.from(then.y)).toEqual([2, 3]);
});

test('compare keeps the previous rows after a newest time that falls in the spring gap two days before', () => {
  const zone = { timeZone: 'America/New_York' };
  const at = ['2024-03-10T06:00:00Z', '2024-03-10T06:30:00Z', '2024-03-10T07:00:00Z', '2024-03-10T07:30:00Z'];
  const data = [...at, '2024-03-11T06:30:00Z', '2024-03-11T07:00:00Z', '2024-03-12T06:30:00Z'].map(
    (t, v) => ({ t, v }),
  );
  const then = optionsOf(
    linesOf(lineChart.spec({ data, x: 't', y: 'v', compare: { days: 1 }, xAxis: zone }))[1]!,
  );
  expect(Array.from(then.x)).toEqual(
    ['2024-03-11T07:00:00Z', '2024-03-11T07:30:00Z', '2024-03-12T06:30:00Z'].map(Date.parse),
  );
  expect(Array.from(then.y)).toEqual([2, 3, 4]);
});

/** Rows every step ms from from to to, each valued by its index, compared in New York. */
const nyCompared = (from: string, to: string, step: number, days: number) => {
  const data: { t: string; v: number }[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += step)
    data.push({ t: new Date(t).toISOString(), v: data.length });
  const spec = lineChart.spec({
    data,
    x: 't',
    y: 'v',
    compare: { days },
    xAxis: { timeZone: 'America/New_York' },
  });
  const [now, then] = linesOf(spec).map(m => optionsOf(m));
  const wall = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York',
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const walls = data.map(r => wall.format(Date.parse(r.t)));
  return {
    now: Array.from(now!.y),
    was: Array.from(then!.y),
    wasX: Array.from(then!.x),
    index: (t: string) => data.findIndex(r => Date.parse(r.t) === Date.parse(t)),
    /** The rows whose wall time is after lo and, given, not after hi. */
    within: (lo: string, hi = '9') => walls.flatMap((w, i) => (w > lo && w <= hi ? [i] : [])),
  };
};

test.each([
  [
    'newest at 02:00 the day after the spring gap',
    '2024-03-09T05:00:00Z',
    '2024-03-11T06:00:00Z',
    36e5,
    1,
    '2024-03-11 02:00',
  ],
  [
    'newest a day after the gap, cut on its first time',
    '2024-03-09T05:00:00Z',
    '2024-03-11T07:00:00Z',
    18e5,
    1,
    '2024-03-11 03:00',
  ],
  [
    'newest a day after the gap, cut just before it',
    '2024-03-09T05:00:00Z',
    '2024-03-11T05:30:00Z',
    18e5,
    1,
    '2024-03-11 01:30',
  ],
  [
    'newest whose 2 × days back is in the spring gap',
    '2024-03-09T05:00:00Z',
    '2024-03-14T06:30:00Z',
    18e5,
    2,
    '2024-03-14 02:30',
  ],
  [
    'newest in the repeated autumn hour',
    '2024-11-01T04:00:00Z',
    '2024-11-03T06:15:00Z',
    9e5,
    1,
    '2024-11-03 01:15',
  ],
  [
    'cut in the repeated autumn hour',
    '2024-11-02T04:00:00Z',
    '2024-11-04T06:15:00Z',
    9e5,
    1,
    '2024-11-04 01:15',
  ],
])('compare puts a row by its wall time in exactly one period: %s', (_, from, to, step, days, newest) => {
  const c = nyCompared(from, to, step, days);
  const back = (n: number) => {
    const [d, time] = newest.split(' ');
    return `${new Date(Date.parse(d!) - n * days * DAY_MS).toISOString().slice(0, 10)} ${time}`;
  };
  expect(c.now).toEqual(c.within(back(1)));
  expect([...c.was].sort((a, b) => a - b)).toEqual(c.within(back(2), back(1)));
  expect(c.wasX.every((v, i) => !i || v >= c.wasX[i - 1]!)).toBe(true);
});

test('compare keeps the 03:00 row of the spring gap day in the current series when the newest row is 02:00 the day after', () => {
  const c = nyCompared('2024-03-09T05:00:00Z', '2024-03-11T06:00:00Z', 36e5, 1);
  expect(c.now[0]).toBe(c.index('2024-03-10T07:00:00Z'));
  expect(c.now).toHaveLength(24);
  expect(c.was).toEqual(Array.from({ length: 23 }, (_, i) => 3 + i));
  expect(c.wasX[0]).toBe(Date.parse('2024-03-10T07:00:00Z'));
});

test('compare leaves out a previous row the spring gap moves past the newest one, so x ends at the newest row', () => {
  const [from, to] = ['2024-03-08T05:00:00Z', '2024-03-10T07:00:00Z'];
  const c = nyCompared(from, to, 18e5, 1);
  expect(c.was).not.toContain(c.index('2024-03-09T07:30:00Z'));
  expect(c.was.at(-1)).toBe(c.index('2024-03-09T08:00:00Z'));
  expect(c.wasX.at(-1)).toBe(Date.parse(to));
  const data: { t: string; v: number }[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 18e5)
    data.push({ t: new Date(t).toISOString(), v: data.length });
  const chart = lineChart(host(), {
    ...BOX,
    data,
    x: 't',
    y: 'v',
    compare: { days: 1 },
    xAxis: { timeZone: 'America/New_York' },
  });
  expect(internalsOf(chart).view().x[1]).toBe(Date.parse(to));
});

test('a compared table sets each earlier row of a day beside the current row on its line, the tooltip the last two', () => {
  const rows = (was: number[], now: number[]) => [
    ...was.map(v => ({ date: '2024-01-01', v })),
    ...now.map(v => ({ date: '2024-01-02', v })),
  ];
  const tableOf = (was: number[], now: number[]) => {
    const el = host();
    const c = lineChart(el, {
      ...A11Y_BOX,
      data: rows(was, now),
      x: 'date',
      y: 'v',
      compare: { days: 1 },
      table: true,
    });
    viewData(el).click();
    return { el, c, body: dataOf(el)!.body };
  };
  expect(tableOf([10, 20], [15, 40]).body).toEqual([
    ['2024-01-02', '15', '10 (2024-01-01, +50%)'],
    ['2024-01-02', '40', '20 (2024-01-01, +100%)'],
  ]);
  const more = tableOf([10, 20, 30], [15, 40]);
  expect(more.body).toEqual([
    ['2024-01-02', '15', '10 (2024-01-01, +50%)'],
    ['2024-01-02', '40', '20 (2024-01-01, +100%)'],
    ['2024-01-02', '', '30 (2024-01-01)'],
  ]);
  hover(more.el, internalsOf(more.c).xPx(dayOf('2024-01-02')), 100);
  expect(tipRows(more.el)).toEqual(['Jan 2, 2024', 'v: 40', 'Previous: 30 (Jan 1, 2024, +33%)']);
  expect(tableOf([10], [15, 40]).body).toEqual([
    ['2024-01-02', '15', '10 (2024-01-01, +50%)'],
    ['2024-01-02', '40', ''],
  ]);
});

test('a focused current row is compared with the earlier row shown beside it, the pointer with the last', async () => {
  const el = host();
  const c = lineChart(el, {
    ...A11Y_BOX,
    data: [10, 20, 15, 40].map((v, i) => ({ date: i < 2 ? '2024-01-01' : '2024-01-02', v })),
    x: 'date',
    y: 'v',
    compare: { days: 1 },
  });
  groupOf(el).focus();
  await keys('{Home}');
  const first = ['Jan 2, 2024', 'v: 15', 'Previous: 20 (Jan 1, 2024, -25%)'];
  expect(said(el)).toEqual(first);
  expect(tipRows(el)).toEqual(first);
  await keys('{ArrowRight}');
  const last = ['Jan 2, 2024', 'v: 40', 'Previous: 20 (Jan 1, 2024, +100%)'];
  expect(said(el)).toEqual(last);
  expect(tipRows(el)).toEqual(last);
  groupOf(el).blur();
  hover(el, internalsOf(c).xPx(dayOf('2024-01-02')), 100);
  expect(tipRows(el)).toEqual(last);
});

test.each(['2024-10-01T00:00:00Z', '2024-10-01T04:30:00Z'])(
  'daily rows stamped at %s are compared on every day in New York, across the change of offset',
  stamp => {
    const data = Array.from({ length: 60 }, (_, i) => ({
      date: new Date(Date.parse(stamp) + i * DAY_MS).toISOString(),
      v: i < 30 ? 100 : 127,
    }));
    const el = host();
    lineChart(el, { ...A11Y_BOX, data, ...COMPARED, table: true, xAxis: { timeZone: 'America/New_York' } });
    viewData(el).click();
    const body = dataOf(el)!.body;
    expect(body).toHaveLength(30);
    for (const row of body) expect(row[2]).toMatch(/, \+27%\)$/);
  },
);

test("compare: zoomed between two days, yAxis.fit 'window' fits the lines crossing the window", () => {
  const c = lineChart(host(), {
    ...BOX,
    data: daily(60, i => (i < 30 ? 2 * i : 10)),
    ...COMPARED,
    zoom: true,
    yAxis: { fit: 'window' },
    view: { x: [dayOf('2024-02-10') + DAY_MS / 2, dayOf('2024-02-12') + DAY_MS / 2] },
  });
  const [lo, hi] = internalsOf(c).view().y;
  expect(lo).toBeLessThanOrEqual(10);
  expect(hi).toBeGreaterThanOrEqual(25);
  expect(hi).toBeLessThan(58);
});

test('compare on a log y, beside sparkline, and over no rows, then rows, then none', () => {
  const el = host();
  const c = lineChart(el, { ...BOX, data: GROWN, ...COMPARED, yAxis: { scale: 'log' } });
  hover(el, internalsOf(c).xPx(dayOf('2024-02-14')), 50);
  expect(tipRows(el)).toEqual(['Feb 14, 2024', 'v: 127', 'Previous: 100 (Jan 15, 2024, +27%)']);
  const spark = lineChart.spec({ data: GROWN, ...COMPARED, sparkline: { last: true } });
  expect(spark.marks.map(m => m.key)).toEqual(['series:v', 'series:previous', 'last:v']);
  const e = lineChart(host(), { ...BOX, data: [] as typeof GROWN, ...COMPARED });
  e.update({ data: GROWN });
  expect(
    internalsOf(e)
      .marks()
      .map(m => m.key),
  ).toEqual(['series:v', 'series:previous']);
  e.update({ data: [] });
  expect(internalsOf(e).marks()).toEqual([]);
});

test('compare refuses days that are not a positive whole number, and with rows what it cannot compare, at build and at update', () => {
  const rows = daily(4, i => i).map(r => ({ ...r, w: 1, n: 1, previous: 1 }));
  const ok = { data: rows, x: 'date', y: 'v', compare: { days: 2 } } as const;
  const faults: [object, RegExp][] = [
    ...[0, -1, 1.5, '2', Number.NaN, undefined].map((days): [object, RegExp] => [
      { compare: { days } },
      /^lineChart: compare\.days takes a whole number of days above 0/,
    ]),
    [{ x: 'n' }, /^lineChart: compare needs dates on x/],
    [{ y: ['v', 'w'] }, /^lineChart: compare takes one y, not named previous/],
    [{ y: 'previous' }, /^lineChart: compare takes one y, not named previous/],
    [{ series: 's' }, /^lineChart: compare does not apply with series\. Leave out compare or series\.$/],
    [{ stack: true }, /^lineChart: compare does not apply with stack\./],
    [{ y2: 'w' }, /^lineChart: compare does not apply with y2\./],
    [{ cumulative: true }, /^lineChart: compare does not apply with cumulative\./],
  ];
  for (const [change, error] of faults)
    expect(() => lineChart.spec({ ...ok, ...change } as never)).toThrow(error);
  for (const days of [0, 1.5])
    expect(() => lineChart.spec({ ...ok, data: [], compare: { days } } as never)).toThrow(/compare\.days/);
  expect(() => lineChart.spec({ ...ok, data: [], x: 'n' } as never)).not.toThrow();

  const el = host();
  const chart = lineChart(el, { ...ok, ...BOX });
  onTestFinished(() => chart.destroy());
  const before = drawn(el);
  for (const [change, error] of faults) {
    expect(() => chart.update(change as never)).toThrow(error);
    expect(drawn(el)).toBe(before);
  }
  // @ts-expect-error areas take no compare
  areaChart.spec({ data: daily(4, i => i), compare: { days: 2 } });
});

test('hidden and focused take previous; compare, the data and the zone rebuild it, and an equal copy sends nothing', () => {
  const { c, seen } = builds_({
    ...BOX,
    data: GROWN,
    ...COMPARED,
    hidden: ['previous'],
    focused: 'previous',
  } as never);
  expect(internalsOf(c).hidden()).toEqual(['previous']);
  const earlier = () => optionsOf(linesOf(seen.at(-1)!)[1]!).x;
  const update = vi.spyOn(c.chart, 'update');
  c.update({ compare: { days: 30 } } as never);
  expect(update).not.toHaveBeenCalled();
  for (const change of [
    { compare: { days: 20 } },
    { data: daily(60, i => i) },
    { xAxis: { timeZone: 'America/New_York' } },
  ]) {
    const was = earlier();
    c.update(change as never);
    expect(earlier()).not.toBe(was);
  }
});

test('an easy chart eases the dim of a focus by default, and with animate: false dims at once', () => {
  onTestFinished(() => void vi.useRealTimers());
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'],
  });
  const data = days(5, () => ({ api: 0.25, web: 0.55 }));
  const shown = (animate?: boolean) => {
    const el = host();
    const props = {
      data,
      ...SIZE,
      animate,
      legend: false,
      colors: [RED, BLUE],
      yAxis: { domain: [0, 1] as [number, number] },
    };
    const c = lineChart(el, props);
    vi.advanceTimersByTime(700);
    const y = Math.round(internalsOf(c).yPx(0.55));
    c.update({ ...props, focused: 'api' });
    const web = () => {
      return Math.max(...[-2, -1, 0, 1, 2].map(d => pixel(el, 50, y + d)[3]!));
    };
    const at = [web()];
    vi.advanceTimersByTime(60);
    at.push(web());
    vi.advanceTimersByTime(150);
    return [...at, web()];
  };
  const [first, partway, last] = shown();
  expect(first).toBeGreaterThan(150);
  expect(Math.abs(last! - first! * 0.3)).toBeLessThanOrEqual(1);
  expect(partway).toBeGreaterThan(last! + 10);
  expect(partway).toBeLessThan(first! - 10);
  expect(shown(false)).toEqual([last, last, last]);
});

const DOTTED = { ...BOX, legend: false, grid: false, colors: [RED, BLUE] } as const;
const LONE = [
  { x: 0, a: 1 },
  { x: 1, a: null },
  { x: 2, a: 2 },
  { x: 3, a: null },
  { x: 4, a: 3 },
];
const pointsOf = (c: { chart: object }) =>
  internalsOf(c)
    .marks()
    .filter(m => m.type === 'dots')
    .map(m => [m.group, Array.from(m.channels.y[0]!)]);

test('points: true paints a dot of radius 3 in the series colour at each row with a value, a lone one between gaps too', () => {
  const draw = (points?: boolean) => {
    const el = host();
    const c = lineChart(el, {
      ...DOTTED,
      data: LONE,
      x: 'x',
      y: 'a',
      xAxis: { domain: [-1, 5] },
      yAxis: { domain: [0, 4] },
      points,
    });
    const i = internalsOf(c);
    return [0, 2, 4].map(x => {
      const [cx, cy] = [i.xPx(x), i.yPx(x / 2 + 1)];
      return [pixel(el, cx, cy), pixel(el, cx + 1, cy), pixel(el, cx, cy - 1), pixel(el, cx + 5, cy)];
    });
  };
  for (const [at, right, up, past] of draw(true)) {
    expect([at, right, up].every(p => isColor(p!, RED))).toBe(true);
    expect(past![3]).toBe(0);
  }
  for (const [at] of draw()) expect(at![3]).toBe(0);
});

test("points { r: 5, shape: 'square' } paints that glyph, and r: 0 paints none", () => {
  const draw = (points: { r?: number; shape?: 'square' }) => {
    const el = host();
    const c = lineChart(el, {
      ...DOTTED,
      data: [{ x: 0, a: 2 }],
      x: 'x',
      y: 'a',
      xAxis: { domain: [-1, 1] },
      yAxis: { domain: [0, 4] },
      points,
    });
    const [cx, cy] = [internalsOf(c).xPx(0), internalsOf(c).yPx(2)];
    return [pixel(el, cx + 2, cy + 2), pixel(el, cx + 3, cy)].map(p => isColor(p, RED));
  };
  expect(draw({ r: 5 })).toEqual([true, true]);
  expect(draw({ r: 5, shape: 'square' })).toEqual([true, false]);
  expect(draw({ r: 0 })).toEqual([false, false]);
});

test('points with join stand on the rows with a value, not where the line crosses a gap', () => {
  const el = host();
  const c = lineChart(el, {
    ...DOTTED,
    data: [
      { x: 0, a: 2 },
      { x: 1, a: null },
      { x: 2, a: 2 },
    ],
    x: 'x',
    y: 'a',
    xAxis: { domain: [-1, 3] },
    yAxis: { domain: [0, 4] },
    join: true,
    points: true,
    fill: false,
  });
  const i = internalsOf(c);
  const below = (x: number) => pixel(el, i.xPx(x), i.yPx(2) + 2);
  expect([below(0)[3]! > 128, below(2)[3]! > 128]).toEqual([true, true]);
  expect(below(1)[3]).toBe(0);
  expect(pixel(el, i.xPx(1), i.yPx(2))[3]).toBeGreaterThan(0);
});

test('points with cumulative stand on the running totals, none on a row without a value', () => {
  const el = host();
  const c = lineChart(el, {
    ...DOTTED,
    data: [1, null, 3],
    cumulative: true,
    points: true,
    fill: false,
    xAxis: { domain: [-1, 3] },
    yAxis: { domain: [0, 5] },
  });
  expect(pointsOf(c)).toEqual([['value', [1, 1, 4]]]);
  const i = internalsOf(c);
  const below = (x: number) => pixel(el, i.xPx(x), i.yPx(1) + 2);
  expect(below(0)[3]).toBeGreaterThan(128);
  expect(below(1)[3]).toBe(0);
});

test("points on a stacked areaChart stand on each layer's top, none on a row without a value, also with one hidden", () => {
  const data = [
    { x: 0, a: 1, b: 1 },
    { x: 1, a: 1, b: null },
    { x: 2, a: 1, b: 1 },
  ];
  const props = {
    ...DOTTED,
    data,
    x: 'x' as const,
    y: ['a', 'b'] as const,
    stack: true,
    points: true,
    xAxis: { domain: [-1, 3] as [number, number] },
    yAxis: { domain: [0, 3] as [number, number] },
  };
  const el = host();
  const c = areaChart(el, props);
  expect(pointsOf(c)).toEqual([
    ['a', [1, 1, 1]],
    ['b', [2, 1, 2]],
  ]);
  const i = internalsOf(c);
  expect(isColor(pixel(el, i.xPx(1), i.yPx(1) - 1), RED)).toBe(true);
  expect(isColor(pixel(el, i.xPx(0), i.yPx(2) - 1), BLUE)).toBe(true);
  expect(pointsOf(areaChart(host(), { ...props, hidden: ['a'] }))).toEqual([['b', [1, 0, 1]]]);
  c.update({ ...props, stack: false });
  expect(pointsOf(c)).toEqual([
    ['a', [1, 1, 1]],
    ['b', [1, NaN, 1]],
  ]);
});

test('points on a comboChart stand on lines and y2Lines, not on bars', () => {
  const data = [
    { x: 0, a: 1, b: 2, c: 30 },
    { x: 1, a: 2, b: 1, c: 10 },
  ];
  const spec = comboChart.spec({ data, x: 'x', lines: 'a', bars: 'b', y2Lines: 'c', points: true });
  expect(spec.marks.filter(m => m.type === 'dots').map(m => [m.group, m.yAxis])).toEqual([
    ['a', undefined],
    ['c', 'y2'],
  ]);
  const text = comboChart.spec({
    data: data.map(r => ({ ...r, x: 'p' + r.x })),
    x: 'x',
    lines: 'a',
    bars: 'b',
    points: true,
  });
  expect(text.marks.filter(m => m.type === 'dots').map(m => m.group)).toEqual(['a']);
});

test("compare's earlier series has its points faded as its line is", () => {
  const data = days(4, i => ({ v: i + 1 }));
  const spec = lineChart.spec({ data, x: 'date', y: 'v', compare: { days: 2 }, points: true });
  const alpha = (type: string) =>
    spec.marks.filter(m => m.type === type).map(m => [m.group, (m.options as { alpha?: number }).alpha]);
  expect(alpha('dots')).toEqual(alpha('line'));
  expect(alpha('dots')).toEqual([
    ['v', undefined],
    ['previous', 0.5],
  ]);
});

const told = (v: unknown) =>
  JSON.stringify(v, (k, x: unknown) => (k === 'mark' ? `${(x as Mark).type}:${(x as Mark).group}` : x));
/** What the pointer, a click, the keys, the table and the legend give on a chart, read at the row (x, y). */
const readAll = async (chart: Loose, props: object, [x, y]: [number, number]) => {
  const [onHover, onClick] = [vi.fn(), vi.fn()];
  const el = host();
  const c = chart(el, { ...A11Y_BOX, table: true, ...props, onHover, onClick }) as unknown as {
    chart: object;
  };
  const i = internalsOf(c);
  const [px, py] = [i.xPx(x), i.yPx(y)];
  hover(el, px, py);
  const pointed = [told(onHover.mock.lastCall), tipRows(el)];
  click(el, px, py);
  const clicked = told(onClick.mock.lastCall);
  const legend = entriesOf(el).map(e => e.textContent);
  viewData(el).click();
  const table = dataOf(el);
  groupOf(el).focus();
  await keys('{Home}');
  const first = said(el);
  await keys('{ArrowRight}');
  return { pointed, clicked, legend, table, said: [first, said(el)] };
};

test.each([
  ['lineChart', lineChart, {}],
  ['lineChart with hit: false', lineChart, { hit: false }],
  ['areaChart stacked', areaChart, { stack: true }],
  ['comboChart', comboChart, { lines: 'a', y2Lines: 'b', y: undefined }],
] as const)(
  '%s points answer no pointer, click or key, and add no legend entry, table column or live-region text',
  async (_, chart, extra) => {
    const props = { data: GAPPED, x: 'x', y: ['a', 'b'], ...extra };
    const at: [number, number] = [1, 2];
    const plain = await readAll(chart as unknown as Loose, props, at);
    expect(plain.pointed[0]).not.toBe(undefined);
    expect(await readAll(chart as unknown as Loose, { ...props, points: { r: 8 } }, at)).toEqual(plain);
  },
);

test('points hide with their series and dim with it', () => {
  const draw = (props: object) => {
    const el = host();
    const c = lineChart(el, {
      ...DOTTED,
      data: [{ x: 0, a: 1, b: 3 }],
      x: 'x',
      y: ['a', 'b'],
      xAxis: { domain: [-1, 1] },
      yAxis: { domain: [0, 4] },
      points: true,
      ...props,
    });
    const i = internalsOf(c);
    return [pixel(el, i.xPx(0), i.yPx(1)), pixel(el, i.xPx(0), i.yPx(3))];
  };
  const [a, b] = draw({});
  expect([isColor(a!, RED), isColor(b!, BLUE)]).toEqual([true, true]);
  const [gone, kept] = draw({ hidden: ['a'] });
  expect([gone![3], isColor(kept!, BLUE)]).toEqual([0, true]);
  const [dim, lit] = draw({ focused: 'b' });
  expect(dim![3]).toBeGreaterThan(0);
  expect(dim![3]).toBeLessThan(200);
  expect(isColor(lit!, BLUE)).toBe(true);
});

test('a point at the edge of the domain is whole, the margins growing by its radius as for a scatter', () => {
  const margins = (chart: Loose, props: object) => {
    const onLayout = vi.fn<(layout: Layout) => void>();
    chart(host(), {
      ...A11Y_BOX,
      legend: false,
      colors: [RED],
      data: [1, 2],
      xAxis: false,
      yAxis: false,
      ...props,
      onLayout,
    });
    return onLayout.mock.lastCall![0].margin;
  };
  const line = lineChart as unknown as Loose;
  const grown = margins(line, { points: { r: 20 } });
  expect(grown).toEqual(margins(scatterChart as unknown as Loose, { r: 20 }));
  expect(grown).not.toEqual(margins(line, {}));
  expect(grown.top).toBeGreaterThanOrEqual(20);
  const el = host();
  const c = lineChart(el, {
    ...A11Y_BOX,
    legend: false,
    colors: [RED],
    data: [1, 2],
    xAxis: false,
    yAxis: false,
    points: { r: 20 },
  });
  const i = internalsOf(c);
  expect(isColor(pixel(el, i.xPx(1), i.yPx(2) - 18), RED)).toBe(true);
  expect(isColor(pixel(el, i.xPx(1) + 18, i.yPx(2)), RED)).toBe(true);
});

test('a sparkline with points keeps its plot short of the radius, and with last paints one dot on the last row', () => {
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(host(), {
    ...TILE,
    data: SPARK,
    x: 'x',
    y: 'a',
    sparkline: { last: true },
    points: { r: 5 },
    onLayout,
  });
  expect(onLayout.mock.lastCall![0].margin).toEqual({ top: 5, right: 5, bottom: 5, left: 5 });
  expect(
    internalsOf(c)
      .marks()
      .filter(m => m.type === 'dots')
      .map(m => [m.key, m.points]),
  ).toEqual([['points:a', 3]]);
  c.update({ points: false });
  expect(
    internalsOf(c)
      .marks()
      .filter(m => m.type === 'dots')
      .map(m => [m.key, m.points]),
  ).toEqual([['last:a', 1]]);
  expect(onLayout.mock.lastCall![0].margin).toEqual({ top: 3, right: 3, bottom: 3, left: 3 });
  c.update({ points: { r: 40 } });
  expect(Object.values(onLayout.mock.lastCall![0].margin).every(Number.isFinite)).toBe(true);
});

test.each([
  ['lineChart', lineChart, {}],
  ['areaChart', areaChart, {}],
  ['comboChart', comboChart, { lines: 'a' }],
] as const)(
  '%s points with a bad r or shape throw named for the chart, with rows, without and on update',
  (name, chart, fields) => {
    const mount = chart as unknown as Loose;
    const { spec } = chart as unknown as { spec: (p: object) => unknown };
    const data = [{ x: 0, a: 1 }];
    for (const [points, message] of [
      [{ r: -1 }, 'points.r takes 0 or more'],
      [{ r: Number.NaN }, 'points.r takes 0 or more'],
      [{ r: Infinity }, 'points.r takes 0 or more'],
      [{ r: '3' }, 'points.r takes 0 or more'],
      [{ shape: 'hexagon' }, "points.shape takes 'circle', 'square', 'triangle', 'star' or 'star4'"],
      ['false', 'points takes true, false or { r, shape }'],
      [2, 'points takes true, false or { r, shape }'],
      [[], 'points takes true, false or { r, shape }'],
    ] as const) {
      const thrown = `${name}: ${message}`;
      expect(() => spec({ data, x: 'x', ...fields, points })).toThrow(thrown);
      expect(() => spec({ points })).toThrow(thrown);
      const c = mount(host(), { ...BOX, data, x: 'x', ...fields });
      expect(() => c.update({ points })).toThrow(thrown);
    }
    for (const shape of ['star', 'star4'])
      expect(() => spec({ data, x: 'x', ...fields, points: { r: 0, shape } })).not.toThrow();
    expect(() =>
      mount(host(), {
        ...BOX,
        data: [
          { x: 0, a: null },
          { x: 1, a: 2 },
        ],
        x: 'x',
        ...fields,
        points: { r: 2.5 },
      }),
    ).not.toThrow();
  },
);

test('points turned on by update draw dots, an equal copy sends nothing, and turned off they go', () => {
  const c = lineChart(host(), { ...DOTTED, data: [1, 2, 3] });
  const dotted = () =>
    internalsOf(c)
      .marks()
      .filter(m => m.type === 'dots').length;
  expect(dotted()).toBe(0);
  c.update({ points: true });
  expect(dotted()).toBe(1);
  const spy = vi.spyOn(c.chart, 'update');
  for (const points of [{}, { r: 3 }, { r: 3, shape: 'circle' as const }, true]) c.update({ points });
  expect(spy).not.toHaveBeenCalled();
  c.update({ points: { r: 4 } });
  expect(spy).toHaveBeenCalledTimes(1);
  c.update({ points: false });
  expect(dotted()).toBe(0);
});

/** Each legend entry's swatch: 'glyph' clipped to a polygon, 'dash' a dashed rule, else 'fill'. */
const swatchesOf = (el: HTMLElement) =>
  entriesOf(el).map(e => {
    const s = e.querySelector<HTMLElement>(':scope > span')!;
    return s.style.clipPath.includes('polygon(') ? 'glyph' : s.style.borderBottom ? 'dash' : 'fill';
  });

test.each([
  ['a glyph and no dash', lineChart, { points: { shape: 'star' } }, ['glyph', 'glyph']],
  ['circles', lineChart, { points: true }, ['fill', 'fill']],
  ['a glyph on dashed lines', lineChart, { points: { shape: 'star' }, dash: [4, 4] }, ['dash', 'dash']],
  [
    'a glyph and a dash on one line',
    lineChart,
    { points: { shape: 'star' }, dashes: { b: [4, 4] } },
    ['glyph', 'dash'],
  ],
  ['a glyph and dashFrom alone', lineChart, { points: { shape: 'star' }, dashFrom: 1 }, ['glyph', 'glyph']],
  [
    'a glyph with dash and dashFrom',
    lineChart,
    { points: { shape: 'star' }, dash: [4, 4], dashFrom: 1 },
    ['fill', 'fill'],
  ],
  ['a glyph on areas', areaChart, { points: { shape: 'square' } }, ['glyph', 'glyph']],
  [
    'a glyph on a combo',
    comboChart,
    { points: { shape: 'triangle' }, y: undefined, lines: 'a', bars: 'b' },
    ['fill', 'glyph'],
  ],
] as const)('the legend swatch with points of %s', (_, chart, props, want) => {
  const el = host();
  (chart as unknown as Loose)(el, { ...A11Y_BOX, data: GAPPED, x: 'x', y: ['a', 'b'], ...props });
  expect(swatchesOf(el)).toEqual(want);
});

test('the legend swatch follows points.shape on update', () => {
  const el = host();
  const c = lineChart(el, { ...A11Y_BOX, data: GAPPED, x: 'x', y: ['a', 'b'], points: { shape: 'star' } });
  const clip = () => el.querySelector<HTMLElement>('span > span')!.style.clipPath;
  const star = clip();
  c.update({ points: { shape: 'square' } });
  expect(clip()).toContain('polygon(');
  expect(clip()).not.toBe(star);
  c.update({ points: true });
  expect(swatchesOf(el)).toEqual(['fill', 'fill']);
});

test('25,000 rows with points draw their dots on the WebGL layer, and the pointer, clicks, selected and keys answer as without points', async () => {
  const data = Array.from({ length: 25_000 }, (_, i) => ({ x: i, a: 2 }));
  const props = {
    legend: false,
    grid: false,
    colors: [RED],
    data,
    x: 'x' as const,
    y: 'a' as const,
    yAxis: { domain: [0, 4] as [number, number] },
    fill: false,
  };
  const el = host();
  const c = lineChart(el, { ...A11Y_BOX, ...props, points: { r: 6 } });
  expect(el.querySelectorAll('canvas')).toHaveLength(2);
  const i = internalsOf(c);
  const [px, py] = [i.xPx(12_000), i.yPx(2) + 4];
  expect(isColor(pixel(el, px, py, 1), RED)).toBe(true);
  expect(pixel(el, px, py)[3]).toBe(0);
  const chosen = { ...props, selected: [{ id: 'a', rows: [12_000] }] };
  const plain = await readAll(lineChart as unknown as Loose, chosen, [12_000, 2]);
  expect(await readAll(lineChart as unknown as Loose, { ...chosen, points: { r: 6 } }, [12_000, 2])).toEqual(
    plain,
  );
});

/** The ink down one CSS pixel column between two rows, in CSS pixels of full opacity. */
const inkDown = (el: HTMLElement, x: number, from = 0, to = Infinity) =>
  columnOf(el, x)
    .slice(Math.round(from * devicePixelRatio), Math.round(to * devicePixelRatio))
    .reduce((sum, p) => sum + p[3]! / 255, 0) / devicePixelRatio;
const FLAT = { ...DOTTED, data: [0, 5, 10].map(x => ({ x, a: 2, c: 30 })), x: 'x' as const };
const FLAT_AXES = {
  xAxis: { domain: [-1, 11] as [number, number] },
  yAxis: { domain: [0, 4] as [number, number] },
};

test('lineChart lineWidth paints the line that wide, redraws on update, an equal value sends nothing, and left out it is 2 px', () => {
  const el = host();
  const c = lineChart(el, { ...FLAT, ...FLAT_AXES, y: 'a', fill: false });
  expect(inkDown(el, 30)).toBeCloseTo(2, 0);
  const update = vi.spyOn(c.chart, 'update');
  c.update({ lineWidth: 4 });
  expect(keysOf(update)).toEqual([['marks']]);
  expect(inkDown(el, 30)).toBeCloseTo(4, 0);
  expect([48, 49, 50, 51].every(y => isRed(el, 30, y))).toBe(true);
  c.update({ lineWidth: 4 });
  expect(update).toHaveBeenCalledTimes(1);
  c.update({ lineWidth: 2.5 });
  expect(inkDown(el, 30)).toBeCloseTo(2.5, 0);
  c.update({ lineWidth: undefined });
  expect(inkDown(el, 30)).toBeCloseTo(2, 0);
  const built = host();
  lineChart(built, { ...FLAT, ...FLAT_AXES, y: 'a', lineWidth: 4, fill: false });
  expect(inkDown(built, 30)).toBeCloseTo(4, 0);
});

test('comboChart lineWidth widens its lines and y2Lines and leaves the bars as they were', () => {
  const props = {
    ...FLAT,
    data: [0, 5, 10].map(x => ({ x, a: 1, b: 0.5, c: 30 })),
    lines: 'a' as const,
    bars: 'b' as const,
    y2Lines: 'c' as const,
    ...FLAT_AXES,
    y2Axis: { domain: [0, 40] as [number, number] },
  };
  const el = host();
  const c = comboChart(el, props);
  const lines = () => [inkDown(el, 30, 0, 50), inkDown(el, 30, 50, 85)];
  const bar = pixel(el, 50, 95);
  expect(lines().map(w => Math.round(w * 2) / 2)).toEqual([2, 2]);
  c.update({ lineWidth: 4 });
  expect(lines().map(w => Math.round(w))).toEqual([4, 4]);
  expect(pixel(el, 50, 95)).toEqual(bar);
});

test("lineWidth reaches compare's earlier series, and a sparkline keeps its plot short of half the width unless points reach further", () => {
  const spec = lineChart.spec({
    data: days(4, i => ({ v: i + 1 })),
    x: 'date',
    y: 'v',
    compare: { days: 2 },
    lineWidth: 4,
  });
  expect(
    spec.marks.filter(m => m.type === 'line').map(m => [m.group, (m.options as { width?: number }).width]),
  ).toEqual([
    ['v', 4],
    ['previous', 4],
  ]);
  const compared = host();
  const was = lineChart(compared, {
    ...DOTTED,
    data: days(4, i => ({ v: i < 2 ? 1 : 3 })),
    x: 'date',
    y: 'v',
    compare: { days: 2 },
    colors: { v: RED, previous: BLUE },
    dash: [1000, 1],
    yAxis: { domain: [0, 4] },
    lineWidth: 1,
  });
  const previous = () => inkDown(compared, 90, 50, 100);
  expect(previous()).toBeCloseTo(1, 0);
  was.update({ lineWidth: 4 });
  expect(previous()).toBeCloseTo(4, 0);
  const tile = host();
  const spark = lineChart(tile, {
    ...TILE,
    data: SPARK,
    x: 'x',
    y: 'a',
    sparkline: true,
    lineWidth: 1,
    fill: false,
  });
  expect(inkDown(tile, 40)).toBeCloseTo(1, 0);
  spark.update({ lineWidth: 4 });
  expect(inkDown(tile, 40)).toBeGreaterThan(3.5);
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(host(), {
    ...TILE,
    data: SPARK,
    x: 'x',
    y: 'a',
    sparkline: true,
    lineWidth: 4,
    onLayout,
  });
  const margin = () => onLayout.mock.lastCall![0].margin;
  expect(margin()).toEqual({ top: 2, right: 2, bottom: 2, left: 2 });
  c.update({ points: { r: 5 } });
  expect(margin()).toEqual({ top: 5, right: 5, bottom: 5, left: 5 });
  c.update({ lineWidth: 12 });
  expect(margin()).toEqual({ top: 6, right: 6, bottom: 6, left: 6 });
  c.update({ lineWidth: 0, points: false });
  expect(margin()).toEqual(ZERO);
  c.update({ lineWidth: 1000 });
  expect(Object.values(margin()).every(Number.isFinite)).toBe(true);
});

test.each([
  ['lineChart', lineChart, { y: 'a' }],
  ['comboChart', comboChart, { lines: 'a' }],
] as const)(
  '%s lineWidth takes 0 or more, at build with rows and without, and on update, the chart left as it was',
  (name, chart, fields) => {
    const mount = chart as unknown as Loose;
    const { spec } = chart as unknown as { spec: (p: object) => unknown };
    const data = [
      { x: 0, a: 1 },
      { x: 1, a: 2 },
    ];
    const wide = new RegExp(`^${name}: lineWidth takes 0 or more$`);
    for (const lineWidth of [-1, -0.5, Number.NaN, Infinity, -Infinity, '2']) {
      expect(() => spec({ data, x: 'x', ...fields, lineWidth })).toThrow(wide);
      expect(() => spec({ lineWidth })).toThrow(wide);
      expect(() => mount(host(), { ...BOX, data: [], x: 'x', ...fields, lineWidth })).toThrow(wide);
      const el = host();
      const c = mount(el, { ...BOX, data, x: 'x', ...fields, lineWidth: 3 });
      const before = drawn(el);
      expect(() => c.update({ lineWidth })).toThrow(wide);
      expect(drawn(el)).toBe(before);
      const empty = mount(host(), { ...BOX, data: [], x: 'x', ...fields });
      expect(() => empty.update({ lineWidth })).toThrow(wide);
    }
    for (const lineWidth of [0, 0.5, 40])
      expect(() => spec({ data, x: 'x', ...fields, lineWidth })).not.toThrow();
  },
);

test('lineWidth 0 paints no line, dashed or not, at build and on update, and keeps the fill, the points, the tooltip and hit', () => {
  const props = { ...FLAT, ...FLAT_AXES, y: 'a' as const };
  const at = (el: HTMLElement) => inkDown(el, 30, 40, 60);
  for (const extra of [{}, { dash: [4, 4] }, { curve: 'step' as const }]) {
    const el = host();
    lineChart(el, { ...props, ...extra, lineWidth: 0 });
    expect(at(el)).toBe(0);
  }
  const el = host();
  const onHover = vi.fn();
  const c = lineChart(el, { ...props, lineWidth: 4, fill: true, points: true, onHover });
  const under = pixel(el, 30, 70)[3]!;
  expect(under).toBeGreaterThan(0);
  expect(inkDown(el, 30, 40, 50)).toBeGreaterThan(1.5);
  c.update({ lineWidth: 0 });
  expect(inkDown(el, 30, 40, 50)).toBe(0);
  expect(pixel(el, 30, 70)[3]).toBe(under);
  const i = internalsOf(c);
  expect(isColor(pixel(el, i.xPx(5), i.yPx(2)), RED)).toBe(true);
  hover(el, 30, 52);
  expect(tipRows(el)?.length).toBeGreaterThan(0);
  expect(lastHit(onHover)).toMatchObject({ row: 1 });
  c.update({ lineWidth: undefined });
  expect(inkDown(el, 30, 40, 50)).toBeGreaterThan(0.5);
});

const LOOKED = (o: Options) =>
  o.marks
    .filter(m => m.type === 'line')
    .map(m => {
      const { width, curve, fill } = m.options as { width?: number; curve?: unknown; fill?: unknown };
      return [m.group, width, curve, fill];
    });

test('a lineChart of one series is 2 px, smooth and tinted by default; several series, y2, compare and lineWidth 0 have no tint; a combo and an area are smooth', () => {
  const one = { data: BOTH, y: 'sun' } as const;
  expect(LOOKED(lineChart.spec(one))).toEqual([['sun', 2, monotoneX, true]]);
  expect(LOOKED(lineChart.spec({ ...one, fill: null as never }))).toEqual([['sun', 2, monotoneX, true]]);
  expect(LOOKED(lineChart.spec({ ...one, y: ['sun', 'rain'] }))).toEqual([
    ['sun', 2, monotoneX, undefined],
    ['rain', 2, monotoneX, undefined],
  ]);
  expect(LOOKED(lineChart.spec({ ...one, y2: 'rain' }))).toEqual([
    ['sun', 2, monotoneX, undefined],
    ['rain', 2, monotoneX, undefined],
  ]);
  expect(LOOKED(lineChart.spec({ ...one, compare: { days: 1 } }))).toEqual([
    ['sun', 2, monotoneX, undefined],
    ['previous', 2, monotoneX, undefined],
  ]);
  expect(LOOKED(lineChart.spec({ ...one, compare: { days: 30 } }))).toEqual([
    ['sun', 2, monotoneX, undefined],
  ]);
  expect(LOOKED(lineChart.spec({ ...one, lineWidth: 0 }))).toEqual([['sun', 0, monotoneX, undefined]]);
  expect(LOOKED(lineChart.spec({ ...one, lineWidth: 0, fill: true }))).toEqual([['sun', 0, monotoneX, true]]);
  expect(LOOKED(lineChart.spec({ ...one, curve: 'step' }))).toEqual([['sun', 2, 'step', true]]);
  expect(LOOKED(lineChart.spec({ ...one, fill: false, curve: 'linear', lineWidth: 1.5 }))).toEqual([
    ['sun', 1.5, 'linear', false],
  ]);
  expect(LOOKED(lineChart.spec({ ...one, data: [] as typeof BOTH }))).toEqual([]);
  expect(LOOKED(comboChart.spec({ data: BOTH, x: 'date', lines: 'sun', bars: 'wind' }))).toEqual([
    ['sun', 2, monotoneX, undefined],
  ]);
  expect(areaChart.spec(one).marks.map(m => (m.options as { curve?: unknown }).curve)).toEqual([monotoneX]);
  expect(
    areaChart.spec({ ...one, curve: 'linear' }).marks.map(m => (m.options as { curve?: unknown }).curve),
  ).toEqual(['linear']);
});

test('the default line draws as smooth, 2 px and fill: true given, on one row, gaps, a series with no value and no rows', () => {
  for (const data of [[3], [1, 5, 2, 8], [1, null, 4, 2, null, 6], [null, null], []]) {
    const [plain, said] = [host(), host()];
    lineChart(plain, { ...BOX, data });
    lineChart(said, { ...BOX, data, curve: 'smooth', lineWidth: 2, fill: true });
    expect(drawn(plain), JSON.stringify(data)).toBe(drawn(said));
  }
  const [tinted, bare] = [host(), host()];
  lineChart(tinted, { ...FLAT, ...FLAT_AXES, y: 'a' });
  lineChart(bare, { ...FLAT, ...FLAT_AXES, y: 'a', fill: false });
  expect(pixel(tinted, 30, 70)[3]).toBeGreaterThan(0);
  expect(pixel(bare, 30, 70)[3]).toBe(0);
});

test('update moves the default tint with the series: to two and back, to compare, to y2, to lineWidth 0, from fill: false to none, each as built fresh', () => {
  const start = { ...BOX, data: BOTH, y: 'sun' } as Record<string, unknown>;
  const el = host();
  const c = lineChart(el, start as never);
  const tinted = drawn(el);
  const fresh = (p: object) => {
    const f = host();
    lineChart(f, p as never);
    return drawn(f);
  };
  let props = start;
  for (const [change, tint] of [
    [{ y: ['sun', 'rain'] }, false],
    [{ y: 'sun' }, true],
    [{ compare: { days: 1 } }, false],
    [{ compare: undefined }, true],
    [{ y2: 'rain' }, false],
    [{ y2: undefined }, true],
    [{ lineWidth: 0 }, false],
    [{ lineWidth: undefined }, true],
    [{ fill: false }, false],
    [{ fill: undefined }, true],
  ] as const) {
    c.update(change as never);
    props = { ...props, ...change };
    const of = JSON.stringify(change);
    expect(drawn(el), of).toBe(fresh(props));
    if (tint) expect(drawn(el), of).toBe(tinted);
    else expect(drawn(el), of).not.toBe(tinted);
  }
  const update = vi.spyOn(c.chart, 'update');
  c.update({ curve: 'smooth', lineWidth: 2, fill: true });
  c.update({ curve: undefined, lineWidth: undefined, fill: undefined });
  expect(update).not.toHaveBeenCalled();
});

test('mount() and plot() with an explicit line() draw it 1.5 px, straight and untinted, as on 0.18.1', () => {
  const spec = lineChart.spec({ ...FLAT, ...FLAT_AXES, y: 'a' });
  const x = Float64Array.of(0, 5, 10);
  const flat = () => line({ x, y: Float64Array.of(2, 2, 2), color: RED });
  const peak = (o: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ x, y: Float64Array.of(1, 3, 1), color: RED, ...o });
  for (const draw of [
    (el: HTMLElement, marks: Mark[]) => mount(el, { ...spec, animate: false, marks }),
    (el: HTMLElement, marks: Mark[]) => plot(el, { ...spec, marks }),
  ]) {
    const drawing = (marks: Mark[]) => {
      const el = host();
      draw(el, marks);
      return el;
    };
    const el = drawing([flat()]);
    expect(inkDown(el, 30)).toBeCloseTo(1.5, 0);
    expect(pixel(el, 30, 70)[3]).toBe(0);
    const given = drawn(drawing([peak()]));
    expect(given).toBe(drawn(drawing([peak({ curve: 'linear', width: 1.5 })])));
    expect(given).not.toBe(drawn(drawing([peak({ curve: monotoneX })])));
    expect(given).not.toBe(drawn(drawing([peak({ width: 2 })])));
  }
});

test.each([...DOORS, ['plot', plot]] as const)(
  '%s with an explicit bar() draws it square, as on 0.18.1, not with the easy 4 px radius',
  (_, door) => {
    const shot = (o: { radius?: number } = {}) => {
      const el = host();
      (door as unknown as Loose)(el, {
        ...BOX,
        x: { domain: [0, 10], label: '' },
        y: { domain: [0, 1], label: '' },
        marks: [bar({ x1: [2], x2: [8], y: [0.8], color: RED, ...o })],
      });
      return drawn(el);
    };
    const given = shot();
    expect(given).toBe(shot({ radius: 0 }));
    expect(given).not.toBe(shot({ radius: 4 }));
  },
);

test.each(DOORS)(
  '%s with an explicit line has no read dot, and its crosshair follows the pointer between rows',
  (_, door) => {
    const el = host();
    const m = door(el, {
      ...BOX,
      x: { domain: [0, 10], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [line({ key: 'a', label: 'a', x: [0, 5, 10], y: [0.2, 0.8, 0.4], color: RED })],
      tooltip: { mode: 'x', title: String, value: String },
    });
    const chart = internalsOf(m);
    hover(el, chart.xPx(3.7), 50);
    expect([tipOf(el)(), crossAt(el), readDotsIn(el)]).toEqual([true, Math.round(chart.xPx(3.7)), []]);
  },
);

test("mount()'s own tooltip titles a date row as on 0.18.1, not in the easy charts' words", () => {
  const el = host();
  const day = Date.UTC(2026, 10, 6);
  const x = [day, day + 864e5, day + 2 * 864e5];
  const m = mount(el, {
    ...BOX,
    animate: false,
    x: time({ label: '' }),
    y: { domain: [0, 1], label: '' },
    marks: [line({ key: 'a', label: 'a', x, y: [0.2, 0.8, 0.4], color: RED })],
  });
  hover(el, internalsOf(m).xPx(x[1]!), 50);
  expect(tipLines(el)).toEqual(['2026-11-07', 'a: 0.8']);
});

const CAPPED_SPREAD = [
  { q: 'one', s: 'a', v: 4, low: 2, high: 8 },
  { q: 'one', s: 'b', v: 4, low: 2, high: 8 },
];

test.each([false, true])(
  'barChart maxBarWidth stands two series capped and touching about their category, each error bar on the middle of its bar, lying: %s',
  horizontal => {
    const onHover = vi.fn();
    const el = host();
    const c = barChart(el, {
      data: CAPPED_SPREAD,
      y: 'v',
      series: 's',
      x: 'q',
      errorBars: { ...SPREAD, width: 2 },
      ...BOX,
      legend: false,
      theme: { ...light, text: PURE },
      colors: [RED, BLUE],
      maxBarWidth: 20,
      onHover,
      ...(horizontal ? { horizontal, xAxis: { domain: [0, 10] } } : { yAxis: { domain: [0, 10] } }),
    });
    // Across the category runs along x when upright, down y when lying; the bars stand from 0 to 4 of 10.
    const across = (at: number, is = reddish, length = 100) => runOf(el, at, 0, is, horizontal, length);
    const green = (v: number) =>
      near(pixel(el, horizontal ? 75 : v, horizontal ? v : 25), [...rgb(PURE), 255]);
    const stands = (mid: number, length = 100) => {
      const bar = horizontal ? 10 : 90;
      expect([across(bar, reddish, length), across(bar, bluish, length)]).toEqual([
        [mid - 20, mid],
        [mid, mid + 20],
      ]);
      expect([mid - 15, mid - 10, mid - 5, mid + 5, mid + 10, mid + 15].map(green)).toEqual([
        false,
        true,
        false,
        false,
        true,
        false,
      ]);
    };
    stands(50);
    hover(el, horizontal ? 75 : 40, horizontal ? 40 : 25);
    expect(lastHit(onHover)).toMatchObject({ row: 0, mark: { type: 'errorBars' } });
    hover(el, horizontal ? 75 : 30, horizontal ? 30 : 25);
    expect(lastHit(onHover)).toBeNull();
    // Upright, the pointer in the column lights its bar.
    out(el);
    c.update(horizontal ? { height: 200 } : { width: 200 });
    stands(100, 200);
    c.update({
      ...(horizontal ? { height: 100 } : { width: 100 }),
      view: { [horizontal ? 'y' : 'x']: [-0.25, 0.25] },
    });
    stands(50);
    c.update({ view: undefined, hidden: ['b'] });
    expect(across(horizontal ? 10 : 90)).toEqual([40, 60]);
    expect([45, 50, 55].map(green)).toEqual([false, true, false]);
  },
);

test.each([false, true])(
  'barChart maxBarWidth caps the bars and their error bars on WebGL, the hit too, and a zoom uploads no rows, lying: %s',
  horizontal => {
    const data = Array.from({ length: 4_000 }, (_, i) =>
      CAPPED_SPREAD.map(r => ({ ...r, q: 'c' + i })),
    ).flat();
    const onHover = vi.fn();
    const el = host();
    const c = barChart(el, {
      data,
      y: 'v',
      series: 's',
      x: 'q',
      errorBars: { ...SPREAD, width: 2 },
      ...BOX,
      legend: false,
      theme: { ...light, text: PURE },
      colors: [RED, BLUE],
      maxBarWidth: 20,
      onHover,
      ...(horizontal ? { horizontal, xAxis: { domain: [0, 10] } } : { yAxis: { domain: [0, 10] } }),
    });
    const upload = vi.spyOn(WebGL2RenderingContext.prototype, 'bufferData');
    c.update({ view: { [horizontal ? 'y' : 'x']: [-0.5, 0.5] } });
    expect(upload).not.toHaveBeenCalled();
    upload.mockRestore();
    expect(el.querySelectorAll('canvas')).toHaveLength(2);
    const bar = horizontal ? 10 : 90;
    expect([runOf(el, bar, 1, reddish, horizontal), runOf(el, bar, 1, bluish, horizontal)]).toEqual([
      [30, 50],
      [50, 70],
    ]);
    const green = (v: number) =>
      near(pixel(el, horizontal ? 75 : v, horizontal ? v : 25, 1), [...rgb(PURE), 255]);
    expect([30, 35, 40, 45, 55, 60, 65, 70].map(green)).toEqual([
      false,
      false,
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
    hover(el, horizontal ? 75 : 60, horizontal ? 60 : 25);
    expect(lastHit(onHover)).toMatchObject({ row: 0, mark: { type: 'errorBars' } });
    hover(el, horizontal ? 75 : 70, horizontal ? 70 : 25);
    expect(lastHit(onHover)).toBeNull();
  },
);

test('barChart maxBarWidth caps categories of text, dates and numbers alike, a lone bar too, and 0 leaves each bar its pixel', () => {
  const capped = (data: object[], o: object = {}) => {
    const el = host();
    barChart(el, { ...BOX, ...BARE, data, colors: [RED], maxBarWidth: 20, ...o } as never);
    return runOf(el, 90);
  };
  expect(capped([{ c: 'a', v: 4 }], { maxBarWidth: undefined })).toEqual([19, 81]);
  for (const x of ['a', new Date(Date.UTC(2026, 0, 1)), 5])
    expect(capped([{ c: x, v: 4 }])).toEqual([40, 60]);
  const two = (x: readonly [unknown, unknown]) => {
    const el = host();
    barChart(el, { ...BARE, data: x.map(c => ({ c, v: 4 })), colors: [RED], maxBarWidth: 20 } as never);
    return [runOf(el, 90).toString(), runOf(el, 90, 0, reddish, false, 50).toString()];
  };
  for (const x of [
    ['a', 'b'],
    [new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2026, 0, 2))],
    [5, 7],
  ] as const)
    expect(two(x)).toEqual(['15,85', '15,35']);
  expect(capped([{ c: 'a', v: 4 }], { maxBarWidth: 0 })).toEqual([50, 51]);
});

test.each([
  ['text', ['p', 'q']],
  ['number', [0, 10]],
  ['date', [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 11)]],
] as const)(
  "comboChart maxBarWidth caps its bars and y2Bars on a %s x, touching about each x, with a line still through the bars' centre",
  (_, xs) => {
    const data = xs.map(x => ({ x: typeof x === 'number' && x > 1e9 ? new Date(x) : x, a: 2, b: 1, c: 1 }));
    const props = {
      ...BOX,
      data,
      x: 'x',
      lines: 'a',
      bars: 'b',
      colors: [GREEN, RED, BLUE],
      legend: false,
      grid: false,
      yAxis: { domain: [0, 4] as [number, number] },
      y2Axis: { domain: [0, 4] as [number, number] },
      maxBarWidth: 10,
    };
    const el = host();
    const c = comboChart(el, props as never);
    const i = internalsOf(c);
    const mid = Math.round(i.xPx(typeof xs[0] === 'string' ? 0 : xs[0]));
    expect(runOf(el, 90, 0, reddish, false, 50)).toEqual([mid - 5, mid + 5]);
    const lined = (p: number[]) => p[1]! > 128 && p[0]! < 128 && p[3]! > 128;
    expect(runOf(el, Math.round(i.yPx(2)), 0, lined)[0]).toBeLessThanOrEqual(mid);
    const both = host();
    comboChart(both, { ...props, y2Bars: 'c' } as never);
    expect([runOf(both, 90, 0, reddish, false, 50), runOf(both, 90, 0, bluish, false, 50)]).toEqual([
      [mid - 10, mid],
      [mid, mid + 10],
    ]);
  },
);

test('barChart and comboChart update({ maxBarWidth }) redraw the bars, and an equal value sends nothing', () => {
  const el = host();
  const c = barChart(el, { ...BARE, data: [{ c: 'a', v: 4 }], colors: [RED], maxBarWidth: 20 });
  const update = vi.spyOn(c.chart, 'update');
  c.update({ maxBarWidth: 20 });
  expect(update).not.toHaveBeenCalled();
  c.update({ maxBarWidth: 40 });
  expect(keysOf(update)).toEqual([['marks']]);
  expect(runOf(el, 90)).toEqual([30, 70]);
  c.update({ maxBarWidth: undefined });
  expect(runOf(el, 90)).toEqual([19, 81]);
  const combo = host();
  const d = comboChart(combo, { ...BARE, data: [{ x: 'a', b: 4 }], x: 'x', bars: 'b', colors: [RED] });
  expect(runOf(combo, 90)).toEqual([19, 81]);
  d.update({ maxBarWidth: 20 });
  expect(runOf(combo, 90)).toEqual([40, 60]);
});

test.each([
  ['barChart', barChart, { y: 'a' }],
  ['comboChart', comboChart, { bars: 'a' }],
] as const)(
  '%s maxBarWidth takes 0 or more, at build with rows and without, and on update, the chart left as it was',
  (name, chart, fields) => {
    const mount = chart as unknown as Loose;
    const { spec } = chart as unknown as { spec: (p: object) => unknown };
    const data = [
      { x: 0, a: 1 },
      { x: 1, a: 2 },
    ];
    const wide = new RegExp(`^${name}: maxBarWidth takes 0 or more$`);
    for (const maxBarWidth of [-1, -0.5, Number.NaN, Infinity, -Infinity, '2']) {
      expect(() => spec({ data, x: 'x', ...fields, maxBarWidth })).toThrow(wide);
      expect(() => spec({ maxBarWidth })).toThrow(wide);
      expect(() => mount(host(), { ...BOX, data: [], x: 'x', ...fields, maxBarWidth })).toThrow(wide);
      const el = host();
      const c = mount(el, { ...BOX, data, x: 'x', ...fields, maxBarWidth: 3 });
      const before = drawn(el);
      expect(() => c.update({ maxBarWidth })).toThrow(wide);
      expect(drawn(el)).toBe(before);
      const empty = mount(host(), { ...BOX, data: [], x: 'x', ...fields });
      expect(() => empty.update({ maxBarWidth })).toThrow(wide);
    }
    for (const maxBarWidth of [0, 0.5, 40])
      expect(() => spec({ data, x: 'x', ...fields, maxBarWidth })).not.toThrow();
  },
);

const barMarks = (o: Options) =>
  o.marks.filter(m => m.type === 'bar').map(m => m.options as { radius?: number; width?: number });

test('barChart and comboChart round the value ends by radius, 4 when left out, lying and below zero through the mark; 0 is square and a histogram stays square', () => {
  const rows = [{ c: 'a', v: 2, w: -1 }];
  const radii = (o: Options) => barMarks(o).map(b => b.radius);
  expect(radii(barChart.spec({ data: rows, x: 'c', y: 'v' }))).toEqual([4]);
  expect(radii(barChart.spec({ data: rows, x: 'c', y: ['v', 'w'], horizontal: true, radius: 0 }))).toEqual([
    0, 0,
  ]);
  expect(radii(comboChart.spec({ data: rows, x: 'c', lines: 'w', bars: 'v' }))).toEqual([4]);
  expect(radii(comboChart.spec({ data: rows, x: 'c', bars: 'v', y2Bars: 'w', radius: 6.5 }))).toEqual([
    6.5, 6.5,
  ]);
  expect(radii(histogramChart.spec({ data: [1, 2, 3] }))).toEqual([undefined]);
  const top = (o: object, at = 50) => {
    const el = host();
    barChart(el, { ...BARE, data: [{ c: 'a', v: 2 }], x: 'c', y: 'v', colors: [RED], ...o } as never);
    return runOf(el, at);
  };
  expect(top({ radius: 0 })).toEqual([19, 81]);
  const [from, to] = top({});
  expect(from).toBeGreaterThan(19);
  expect(to).toBeLessThan(81);
  expect(top({})).toEqual(top({ radius: 4 }));
  expect(top({}, 70)).toEqual([19, 81]);
  expect(top({ radius: 1e6 }, 90)).toEqual([19, 81]);
  expect(top({ radius: 0.5 })).toEqual([19, 81]);
});

test("barChart and comboChart give one series' bars 0.62 of their category; grouped, stacked and continuous-x bars keep theirs, and the column still answers across the whole category", () => {
  const rows = [
    { c: 'a', d: '2026-01-01', n: 1, v: 2, w: 3 },
    { c: 'b', d: '2026-01-02', n: 3, v: 1, w: 2 },
  ];
  const widths = (o: Options) => barMarks(o).map(b => b.width);
  for (const x of ['c', 'd', 'n'] as const) {
    const data = rows.map(r => ({ at: r[x], v: r.v }));
    expect(widths(barChart.spec({ data, x: 'at', y: 'v' })), x).toEqual([0.62]);
  }
  expect(widths(barChart.spec({ data: rows, x: 'c', y: 'v', horizontal: true }))).toEqual([0.62]);
  expect(widths(barChart.spec({ data: rows, x: 'c', y: ['v', 'w'] }))).toEqual([undefined, undefined]);
  expect(widths(barChart.spec({ data: rows, x: 'c', y: 'v', stack: true }))).toEqual([undefined]);
  expect(widths(comboChart.spec({ data: rows, x: 'c', lines: 'w', bars: 'v' }))).toEqual([0.62]);
  expect(widths(comboChart.spec({ data: rows, x: 'c', bars: ['v', 'w'] }))).toEqual([undefined, undefined]);
  expect(widths(comboChart.spec({ data: rows, x: 'c', bars: 'v', y2Bars: 'w' }))).toEqual([
    undefined,
    undefined,
  ]);
  expect(widths(comboChart.spec({ data: rows, x: 'n', bars: 'v' }))).toEqual([1.2]);

  const el = host();
  const one = [{ c: 'a', v: 2, w: 2 }];
  const c = barChart(el, { ...BARE, data: one, x: 'c', y: 'v', colors: [RED, BLUE], radius: 0 });
  expect(runOf(el, 90)).toEqual([19, 81]);
  c.update({ y: ['v', 'w'] });
  expect([runOf(el, 90), runOf(el, 90, 0, bluish)]).toEqual([
    [10, 50],
    [50, 90],
  ]);
  c.update({ y: 'v' });
  expect(runOf(el, 90)).toEqual([19, 81]);
  const long = host();
  const l = barChart(long, {
    ...BARE,
    data: [{ c: 'a', s: 'p', v: 2 }],
    x: 'c',
    y: 'v',
    series: 's',
    colors: [RED, BLUE],
    radius: 0,
  });
  expect(runOf(long, 90)).toEqual([19, 81]);
  l.update({
    data: [
      { c: 'a', s: 'p', v: 2 },
      { c: 'a', s: 'q', v: 2 },
    ],
  });
  expect([runOf(long, 90), runOf(long, 90, 0, bluish)]).toEqual([
    [10, 50],
    [50, 90],
  ]);

  for (const chart of [barChart, comboChart] as const) {
    const at = host();
    const fields = chart === barChart ? { y: 'v' } : { bars: 'v' };
    (chart as unknown as Loose)(at, { ...BOX, data: rows, x: 'c', ...fields, yAxis: { domain: [0, 4] } });
    hover(at, 3, 90);
    expect(tipRows(at)).toEqual(['a', 'v: 2']);
    hover(at, 47, 90);
    expect(tipRows(at)).toEqual(['a', 'v: 2']);
  }
});

test('barChart and comboChart update({ radius }) redraw the bars, an equal value sends nothing, and leaving it out again is the default', () => {
  for (const [chart, fields] of [
    [barChart, { y: 'b' }],
    [comboChart, { bars: 'b' }],
  ] as const) {
    const mount = chart as unknown as Loose;
    const props = { ...BARE, data: [{ x: 'a', b: 2 }], x: 'x', ...fields, colors: [RED] };
    const plain = host();
    mount(plain, props);
    const el = host();
    const c = mount(el, { ...props, radius: 0 });
    expect(drawn(el)).not.toBe(drawn(plain));
    const update = vi.spyOn(c.chart, 'update');
    c.update({ radius: 0 });
    expect(update).not.toHaveBeenCalled();
    c.update({ radius: undefined });
    expect(keysOf(update)).toEqual([['marks']]);
    expect(drawn(el)).toBe(drawn(plain));
    c.update({ radius: 4 });
    expect(update).toHaveBeenCalledTimes(1);
  }
});

test.each([
  ['barChart', barChart, { y: 'a' }],
  ['comboChart', comboChart, { bars: 'a' }],
] as const)(
  '%s radius takes 0 or more, at build with rows and without, and on update, the chart left as it was',
  (name, chart, fields) => {
    const mount = chart as unknown as Loose;
    const { spec } = chart as unknown as { spec: (p: object) => unknown };
    const data = [
      { x: 0, a: 1 },
      { x: 1, a: 2 },
    ];
    const wrong = new RegExp(`^${name}: radius takes 0 or more$`);
    for (const radius of [-1, -0.5, Number.NaN, Infinity, -Infinity, '2']) {
      expect(() => spec({ data, x: 'x', ...fields, radius })).toThrow(wrong);
      expect(() => spec({ radius })).toThrow(wrong);
      expect(() => mount(host(), { ...BOX, data: [], x: 'x', ...fields, radius })).toThrow(wrong);
      const el = host();
      const c = mount(el, { ...BOX, data, x: 'x', ...fields, radius: 3 });
      const before = drawn(el);
      expect(() => c.update({ radius })).toThrow(wrong);
      expect(drawn(el)).toBe(before);
      const empty = mount(host(), { ...BOX, data: [], x: 'x', ...fields });
      expect(() => empty.update({ radius })).toThrow(wrong);
    }
    for (const radius of [0, 0.5, 1e6]) expect(() => spec({ data, x: 'x', ...fields, radius })).not.toThrow();
  },
);

const ticksOn = (a: Axis | undefined, extent: [number, number] = [0, 100]) =>
  a!.scale!(a!, () => extent).ticks.map(t => t.value);
const POINTS = [
  { at: 2, v: 5, w: 30 },
  { at: 8, v: 50, w: 70 },
];
const NAMED = POINTS.map((p, i) => ({ ...p, t: 'ab'[i]! }));

test('xAxis.ticks in numbers draws exactly them on a scatter, a histogram and lying bars, and yAxis.ticks and y2Axis.ticks on line, bar and combo', () => {
  const scatter = scatterChart.spec({ data: POINTS, x: 'at', y: 'v', xAxis: { ticks: [8, 2, 5] } });
  expect(ticksOn(scatter.x, [0, 10])).toEqual([2, 5, 8]);
  const lying = barChart.spec({
    data: NAMED,
    x: 't',
    y: 'v',
    horizontal: true,
    xAxis: { ticks: [0, 25, 50] },
  });
  expect(ticksOn(lying.x)).toEqual([0, 25, 50]);
  const line = lineChart.spec({
    data: POINTS,
    x: 'at',
    y: 'v',
    y2: 'w',
    yAxis: { ticks: [10, 40] },
    y2Axis: { ticks: [65] },
  });
  expect([ticksOn(line.y), ticksOn(line.y2)]).toEqual([[10, 40], [65]]);
  const bars = barChart.spec({ data: NAMED, x: 't', y: 'v', yAxis: { ticks: [0, 50] } });
  expect(ticksOn(bars.y)).toEqual([0, 50]);
  const combo = comboChart.spec({
    data: POINTS,
    x: 'at',
    bars: 'v',
    y2Lines: 'w',
    yAxis: { ticks: [20] },
    y2Axis: { ticks: [30, 60] },
  });
  expect([ticksOn(combo.y), ticksOn(combo.y2)]).toEqual([[20], [30, 60]]);
});

test("a histogram's xAxis.ticks at its bin edges draws every one, and its y, a box plot's y and a candlestick's axes take ticks", () => {
  const values = Array.from({ length: 40 }, (_, i) => (i * 7) % 100);
  const edges = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const el = host();
  histogramChart(el, {
    ...BOX,
    width: 200,
    data: values,
    bins: 10,
    xAxis: { ticks: edges },
    yAxis: { ticks: [3] },
  });
  const shown = [...el.querySelectorAll('div')].map(d => d.textContent);
  for (const e of edges) expect(shown, String(e)).toContain(String(e));
  const spec = histogramChart.spec({ data: values, xAxis: { ticks: edges }, yAxis: { ticks: [3] } });
  expect(ticksOn(spec.x)).toEqual(edges);
  expect(ticksOn(spec.y, [0, 10])).toEqual([3]);
  const boxes = boxPlotChart.spec({ data: NAMED, x: 't', y: 'v', yAxis: { ticks: [5, 45] } });
  expect(ticksOn(boxes.y)).toEqual([5, 45]);
  const prices = [
    { date: '2026-11-02', open: 1, high: 4, low: 1, close: 3 },
    { date: '2026-11-04', open: 3, high: 5, low: 2, close: 2 },
  ];
  const candles = candlestickChart.spec({
    data: prices,
    xAxis: { ticks: ['2026-11-03'] },
    yAxis: { ticks: [2, 4] },
  });
  const day = Date.UTC(2026, 10, 3);
  expect(ticksOn(candles.x, [day - 864e5, day + 864e5])).toEqual([day]);
  expect(ticksOn(candles.y, [0, 5])).toEqual([2, 4]);
});

test("xAxis.ticks in dates takes a Date, ms and ISO text, read in xAxis.timeZone, and yAxis.ticks takes a log scale's real values", () => {
  const rows = days(5, i => ({ v: 10 ** i }));
  const at = (d: number) => Date.UTC(2024, 0, d);
  const spec = (xAxis: object) =>
    lineChart.spec({ data: rows, xAxis: { ...xAxis, ticks: [new Date(at(2)), at(3), '2024-01-04'] } });
  expect(ticksOn(spec({}).x, [at(1), at(5)])).toEqual([at(2), at(3), at(4)]);
  const paris = spec({ timeZone: 'Europe/Paris' }).x;
  expect(ticksOn(paris, [at(1), at(5)])).toEqual([at(2), at(3), at(4) - 36e5]);
  const listed = (a: Axis | undefined) => (a as { tickList?: string }).tickList;
  const ticks = [new Date(at(2)), at(3), '2024-01-04'];
  expect(listed(lineChart.spec({ data: [], xAxis: { ticks } }).x)).toBe(`${at(2)},${at(3)},${at(4)}`);
  expect(listed(lineChart.spec({ xAxis: { ticks } }).x)).toBe(`${at(2)},${at(3)},${at(4)}`);
  expect(listed(lineChart.spec({ xAxis: { timeZone: 'Europe/Paris', ticks: ['2024-01-04'] } }).x)).toBe(
    String(at(4) - 36e5),
  );
  expect(listed(candlestickChart.spec({ data: [], xAxis: { ticks: ['2024-01-02'] } }).x)).toBe(String(at(2)));
  expect(listed(scatterChart.spec({ data: [], xAxis: { ticks } }).x)).toBe(`${at(2)},${at(3)},${at(4)}`);
  expect(listed(comboChart.spec({ xAxis: { ticks: ['2024-01-02'] } }).x)).toBe(String(at(2)));
  const lying = { data: NAMED, x: 't', y: 'v', horizontal: true } as const;
  expect(listed(barChart.spec({ ...lying, xAxis: { ticks: [0, 2] } }).x)).toBe('0,2');
  expect(listed(barChart.spec({ horizontal: true, xAxis: { ticks: [-1, 0.5] } }).x)).toBe('-1,0.5');
  const logged = lineChart.spec({ data: rows, yAxis: { scale: 'log', ticks: [1, 100, 3] } });
  expect(ticksOn(logged.y, [0, 4])).toEqual([0, Math.log10(3), 2]);
  const second = comboChart.spec({
    data: rows.map(r => ({ ...r, w: r.v })),
    lines: 'v',
    y2Lines: 'w',
    y2Axis: { scale: 'log', ticks: [1000] },
  });
  expect(ticksOn(second.y2, [0, 4])).toEqual([3]);
});

test('ticks on an axis: an equal copy on re-render sends nothing and a new list redraws', () => {
  const props = () =>
    ({ data: POINTS, x: 'at', y: 'v', xAxis: { ticks: [2, 8] }, yAxis: { ticks: [10] } }) as const;
  const el = host();
  const c = lineChart(el, { ...BOX, ...props() });
  const update = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(update).not.toHaveBeenCalled();
  c.update({ xAxis: { ticks: [5] } });
  expect(keysOf(update)).toEqual([['x']]);
});

test("ticks throw where the axis is text, on bars' categories, beside y2Axis.align 'zero', and as ticked() does, at build and on update", () => {
  const texts = [
    [
      () => lineChart.spec({ data: NAMED, x: 't', y: 'v', xAxis: { ticks: [1] } }),
      'lineChart: xAxis.ticks applies to numbers and dates',
    ],
    [
      () => comboChart.spec({ data: NAMED, x: 't', lines: 'v', xAxis: { ticks: [1] } }),
      'comboChart: xAxis.ticks applies to numbers and dates',
    ],
    [
      () => scatterChart.spec({ data: NAMED, x: 'at', y: 't', yAxis: { ticks: [1] } }),
      'scatterChart: yAxis.ticks applies to numbers and dates',
    ],
    [
      () =>
        heatmapChart.spec({
          data: [{ t: 'a', u: 'b', v: 1 }],
          x: 't',
          y: 'u',
          value: 'v',
          xAxis: { ticks: [1] },
        } as never),
      'heatmapChart: xAxis.ticks applies to numbers and dates',
    ],
    [
      () => boxPlotChart.spec({ data: NAMED, x: 't', y: 'v', xAxis: { ticks: [1] } } as never),
      'boxPlotChart: xAxis.ticks applies to numbers and dates',
    ],
    [
      () => barChart.spec({ data: POINTS, x: 'at', y: 'v', xAxis: { ticks: [2] } }),
      "barChart: xAxis.ticks does not apply to bars' categories",
    ],
    [
      () => barChart.spec({ xAxis: { ticks: [2] } }),
      "barChart: xAxis.ticks does not apply to bars' categories",
    ],
    [
      () => barChart.spec({ data: NAMED, x: 't', y: 'v', horizontal: true, yAxis: { ticks: [0] } }),
      "barChart: yAxis.ticks does not apply to bars' categories",
    ],
    [
      () => barChart.spec({ horizontal: true, yAxis: { ticks: [0] } }),
      "barChart: yAxis.ticks does not apply to bars' categories",
    ],
    [
      () => lineChart.spec({ data: POINTS, x: 'at', y: 'v', yAxis: { ticks: [NaN] } }),
      'lineChart: yAxis.ticks takes a list of finite values',
    ],
    [
      () => lineChart.spec({ yAxis: { ticks: [1, Infinity] } }),
      'lineChart: yAxis.ticks takes a list of finite values',
    ],
    [
      () => lineChart.spec({ data: POINTS, x: 'at', y: 'v', yAxis: { ticks: 5 as never } }),
      'lineChart: yAxis.ticks takes a list of finite values',
    ],
    ...[{}, { step: 5 }, Float64Array.of(2, 5)].map(
      ticks =>
        [
          () => lineChart.spec({ data: POINTS, x: 'at', y: 'v', yAxis: { ticks: ticks as never } }),
          'lineChart: yAxis.ticks takes a list of finite values',
        ] as const,
    ),
    [
      () => lineChart.spec({ data: POINTS, x: 'at', y: 'v', yAxis: { scale: 'log', ticks: [0] } }),
      'lineChart: yAxis.ticks takes a list of finite values',
    ],
    [
      () => lineChart.spec({ data: days(2, i => ({ v: i })), xAxis: { ticks: ['soon'] } }),
      'lineChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () => barChart.spec({ data: NAMED, x: 't', y: 'v', horizontal: true, xAxis: { ticks: [new Date(0)] } }),
      'barChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () => barChart.spec({ horizontal: true, xAxis: { ticks: ['2024-01-02'] } }),
      'barChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () =>
        lineChart.spec({
          data: [
            { at: 1, v: 2 },
            { at: 5, v: 3 },
          ],
          x: 'at',
          xAxis: { ticks: [new Date(3)] },
        }),
      'lineChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () =>
        areaChart.spec({
          data: [
            { at: 1, v: 2 },
            { at: 5, v: 3 },
          ],
          x: 'at',
          xAxis: { ticks: ['2024-01-02'] },
        }),
      'areaChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () =>
        scatterChart.spec({
          data: [
            { at: 1, v: 2 },
            { at: 2, v: 3 },
          ],
          x: 'at',
          xAxis: { ticks: ['2024-01-02'] },
        }),
      'scatterChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () => lineChart.spec({ data: [2, 3], xAxis: { ticks: [new Date(1)] } }),
      'lineChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () => histogramChart.spec({ data: [1, 2, 3], xAxis: { ticks: ['2024-01-02'] } }),
      'histogramChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () => histogramChart.spec({ data: [], xAxis: { ticks: [new Date(0)] } }),
      'histogramChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () =>
        candlestickChart.spec({
          data: [{ at: 1, open: 1, high: 2, low: 0, close: 1 }],
          x: 'at',
          xAxis: { ticks: ['2024-01-02'] },
        } as never),
      'candlestickChart: xAxis.ticks takes a list of finite values',
    ],
    [
      () => lineChart.spec({ data: POINTS, x: 'at', y: 'v', xAxis: { ticks: [1], step: 2 } }),
      'lineChart: xAxis.ticks does not apply with step',
    ],
    [
      () => lineChart.spec({ data: days(2, i => ({ v: i })), xAxis: { ticks: [0], step: 1 } }),
      'lineChart: xAxis.ticks does not apply with step',
    ],
    [
      () => lineChart.spec({ data: days(2, i => ({ v: i })), xAxis: { ticks: [0], unit: 'day' } }),
      'lineChart: xAxis.ticks does not apply with unit',
    ],
    [
      () =>
        lineChart.spec({
          data: POINTS,
          x: 'at',
          y: 'v',
          y2: 'w',
          yAxis: { ticks: [1] },
          y2Axis: { align: 'zero' },
        }),
      "lineChart: y2Axis.align 'zero' does not apply with ticks",
    ],
    [
      () =>
        comboChart.spec({
          data: POINTS,
          x: 'at',
          lines: 'v',
          y2Lines: 'w',
          y2Axis: { align: 'zero', ticks: [1] },
        }),
      "comboChart: y2Axis.align 'zero' does not apply with ticks",
    ],
  ] as const;
  for (const [made, message] of texts) expect(made, message).toThrow(message);
  expect(() =>
    lineChart.spec({
      data: POINTS,
      x: 'at',
      y: 'v',
      y2: 'w',
      xAxis: { ticks: [1] },
      y2Axis: { align: 'zero' },
    }),
  ).not.toThrow();
  expect(() =>
    lineChart.spec({ data: POINTS, x: 'at', y: 'v', yAxis: { ticks: [1] }, y2Axis: { align: 'zero' } }),
  ).not.toThrow();

  const el = host();
  const c = lineChart(el, { ...BOX, data: POINTS, x: 'at', y: 'v', y2: 'w', y2Axis: { align: 'zero' } });
  const before = drawn(el);
  expect(() => c.update({ yAxis: { ticks: [1] } })).toThrow(
    "lineChart: y2Axis.align 'zero' does not apply with ticks",
  );
  expect(() => c.update({ y2Axis: { align: 'zero', ticks: [1] } })).toThrow(
    "lineChart: y2Axis.align 'zero' does not apply with ticks",
  );
  expect(() => c.update({ xAxis: { ticks: [Number.NaN] } })).toThrow(
    'lineChart: xAxis.ticks takes a list of finite values',
  );
  const bars = barChart(host(), { ...BOX, data: NAMED, x: 't', y: 'v' });
  expect(() => bars.update({ xAxis: { ticks: [0] } })).toThrow(
    "barChart: xAxis.ticks does not apply to bars' categories",
  );
  const open = lineChart(host(), {
    ...BOX,
    data: POINTS.slice(0, 0),
    x: 'at',
    y: 'v',
    xAxis: { ticks: ['2024-01-02'] },
  });
  expect(() => open.update({ data: POINTS })).toThrow('lineChart: xAxis.ticks takes a list of finite values');
  expect(drawn(el)).toBe(before);
});

test('mount takes a ticked() axis and a bar() with maxWidth, and draws them', () => {
  const el = host();
  mount(el, {
    ...SIZE,
    defaults: false,
    x: ticked({ domain: [-0.5, 0.5], label: '' }, [-0.25, 0.25]),
    y: { domain: [0, 1], label: '', hidden: true },
    marks: [bar({ x1: [-0.4], x2: [0.4], y: [1], color: RED, maxWidth: 40 })],
  });
  expect(runOf(el, 25)).toEqual([30, 70]);
  const labels = [...el.querySelectorAll('div')].filter(d => !d.children.length).map(d => d.textContent);
  expect(labels).toEqual(expect.arrayContaining(['-0.25', '0.25']));
});

const ARM_INKS = { A: RED, B: BLUE, C: '#ff00ff' } as const;

test("acceptance: ctsim's grouped bars coloured by arm are one barChart with series, color, errorBars and maxBarWidth", () => {
  const data = (['A', 'B', 'C'] as const).flatMap(arm =>
    (['early', 'late'] as const).map(cohort => ({
      arm,
      cohort,
      v: cohort === 'early' ? 4 : 6,
      low: 1,
      high: 9,
    })),
  );
  const props = {
    ...BOX,
    width: 1200,
    height: 200,
    data,
    x: 'arm',
    y: 'v',
    series: 'cohort',
    color: (r: (typeof data)[number]) => ARM_INKS[r.arm],
    errorBars: { ...SPREAD, width: 2 },
    theme: { ...light, text: PURE },
    yAxis: { domain: [0, 10] as [number, number] },
    grid: false,
  } as const;
  const onLayout = vi.fn();
  const el = host();
  barChart(el, { ...props, maxBarWidth: 100, onLayout });
  const l = lastLayout(onLayout);
  const read = snapshot(el);
  const run = (y: number, ink: string) => {
    const [from, to] = runOf(read, Math.round(y), 0, p => isColor(p, ink), false, 1200);
    const solid = Array.from({ length: to! - from! }, (_, k) => read(from! + k, Math.round(y))[3]! > 128);
    return [from, to, solid.filter(Boolean).length];
  };
  (['A', 'B', 'C'] as const).forEach((arm, i) => {
    const mid = Math.round(l.xPx!(i));
    expect(run(l.yPx!(2), ARM_INKS[arm]), arm).toEqual([mid - 100, mid + 100, 200]);
    expect(run(l.yPx!(5), ARM_INKS[arm]), arm).toEqual([mid, mid + 100, 100]);
    const green = (x: number) => isColor(read(x, Math.round(l.yPx!(8))), PURE);
    expect(
      [-75, -50, -25, 0, 25, 50, 75].map(d => green(mid + d)),
      arm,
    ).toEqual([false, true, false, false, false, true, false]);
  });
  const swatch = (e: Element) => getComputedStyle(e.firstElementChild!);
  expect(entriesOf(el).map(e => [swatch(e).backgroundColor, swatch(e).borderTopColor])).toEqual([
    ['rgba(0, 0, 0, 0)', 'rgb(136, 136, 136)'],
    ['rgba(0, 0, 0, 0)', 'rgb(136, 136, 136)'],
  ]);

  const loose = host();
  barChart(loose, { ...props, maxBarWidth: 1000 });
  const uncapped = host();
  barChart(uncapped, props);
  expect(drawn(loose)).toBe(drawn(uncapped));
});

test("acceptance: ctsim's trial sizing power line is a comboChart with points, lineWidth: 2 and a { y2 } rule", () => {
  const data = [100, 200, 300, 400].map((n, i) => ({
    n,
    events: 10 * (i + 1),
    power: [0.5, 0.7, 0.9, 0.9][i]!,
  }));
  const props = {
    ...BOX,
    width: 400,
    height: 200,
    data,
    x: 'n',
    bars: 'events',
    y2Lines: 'power',
    colors: [RED, BLUE],
    legend: false,
    grid: false,
    xAxis: { domain: [50, 450] as [number, number] },
    y2Axis: { domain: [0, 1] as [number, number] },
    rules: [{ y2: 0.8, dash: true, color: PURE }],
  } as const;
  const onLayout = vi.fn();
  const el = host();
  const c = comboChart(el, { ...props, points: true, lineWidth: 2, onLayout });
  const l = lastLayout(onLayout);
  expect(Math.abs(ruleTop(el, PURE)!.top - l.yPx!(0.8, 'y2'))).toBeLessThan(1);
  expect(ruleTop(el, PURE)!.dashed).toBe(true);
  expect(pointsOf(c)).toEqual([['power', [0.5, 0.7, 0.9, 0.9]]]);
  const beside = (on: HTMLElement) => pixel(on, Math.round(l.xPx!(100)) - 2, Math.round(l.yPx!(0.5, 'y2')));
  expect(isColor(beside(el), BLUE)).toBe(true);
  const plain = host();
  comboChart(plain, props);
  expect(beside(plain)[3]).toBe(0);
  const flat = l.yPx!(0.9, 'y2');
  expect(inkDown(el, Math.round(l.xPx!(350)), flat - 8, flat + 8)).toBeCloseTo(2, 1);
  expect(inkDown(plain, Math.round(l.xPx!(350)), flat - 8, flat + 8)).toBeCloseTo(2, 1);
});

test("acceptance: ctsim's histogram passes its bin edges as xAxis.ticks in place of a custom scale, and every edge is drawn", () => {
  const edges = [0, 0.5, 1, 1.5, 2];
  const data = Array.from({ length: 40 }, (_, i) => (i % 20) / 10);
  const el = host();
  histogramChart(el, {
    ...BOX,
    width: 300,
    margin: { ...ZERO, right: 20 },
    data,
    bins: edges,
    xAxis: { ticks: edges },
  });
  const shown = [...el.querySelectorAll('div')].filter(d => !d.children.length).map(d => d.textContent);
  expect(shown).toEqual(expect.arrayContaining(edges.map(String)));
  expect(ticksOn(histogramChart.spec({ data, bins: edges, xAxis: { ticks: edges } }).x, [0, 2])).toEqual(
    edges,
  );
});

test('each option of 0.12 reaches every kind that takes it, and is absent without it', () => {
  const of = (o: Options, type: string) => o.marks.filter(m => m.type === type);
  const both = { data: BOTH, y: 'sun', y2: 'rain' } as const;
  const combo = { data: BOTH, x: 'date', lines: 'sun', bars: 'wind', y2Lines: 'rain' } as const;

  const points: [string, (on: boolean) => Options][] = [
    ['lineChart', on => lineChart.spec({ ...both, points: on })],
    ['areaChart', on => areaChart.spec({ ...both, points: on })],
    ['comboChart', on => comboChart.spec({ ...combo, points: on })],
  ];
  for (const [label, spec] of points)
    expect([of(spec(true), 'dots').length, of(spec(false), 'dots').length], label).toEqual([2, 0]);

  const widths = (o: Options) => of(o, 'line').map(m => (m.options as { width?: number }).width);
  const lineWidth: [string, (w?: number) => Options][] = [
    ['lineChart', w => lineChart.spec({ ...both, lineWidth: w })],
    ['comboChart', w => comboChart.spec({ ...combo, lineWidth: w })],
  ];
  for (const [label, spec] of lineWidth) {
    expect(widths(spec(4)), label).toEqual([4, 4]);
    expect(widths(spec()), label).toEqual([2, 2]);
  }

  const caps = (o: Options) => of(o, 'bar').map(m => (m.options as { maxWidth?: number }).maxWidth);
  const maxBarWidth: [string, (w?: number) => Options][] = [
    ['barChart', w => barChart.spec({ ...both, maxBarWidth: w })],
    ['comboChart', w => comboChart.spec({ ...combo, y2Lines: undefined, y2Bars: 'rain', maxBarWidth: w })],
  ];
  for (const [label, spec] of maxBarWidth) {
    expect(caps(spec(30)), label).toEqual([30, 30]);
    expect(caps(spec()), label).toEqual([undefined, undefined]);
  }

  const axisOf = (o: Options) => of(o, 'rule').map(m => m.yAxis);
  const y2: [string, (rules: { y2: number }[] | { y: number }[]) => Options][] = [
    ['lineChart', rules => lineChart.spec({ ...both, rules })],
    ['areaChart', rules => areaChart.spec({ ...both, rules })],
    ['barChart', rules => barChart.spec({ ...both, rules })],
    ['scatterChart', rules => scatterChart.spec({ ...both, rules })],
    ['comboChart', rules => comboChart.spec({ ...combo, rules })],
  ];
  for (const [label, spec] of y2) {
    expect(axisOf(spec([{ y2: 15 }])), label).toEqual(['y2']);
    expect(axisOf(spec([{ y: 15 }])), label).toEqual([undefined]);
  }

  const xy = { data: POINTS, x: 'at', y: 'v', y2: 'w' } as const;
  const bars = { data: NAMED, x: 't', y: 'v' } as const;
  const lined = { data: POINTS, x: 'at', bars: 'v', y2Lines: 'w' } as const;
  const day = Date.UTC(2026, 10, 3);
  const prices = [
    { date: '2026-11-02', open: 1, high: 4, low: 1, close: 3 },
    { date: '2026-11-04', open: 3, high: 5, low: 2, close: 2 },
  ];
  const ticks: [string, (t?: number[]) => Axis | undefined, number[], [number, number]?][] = [
    ['lineChart x', t => lineChart.spec({ ...xy, xAxis: { ticks: t } }).x, [3, 7], [0, 10]],
    ['lineChart y', t => lineChart.spec({ ...xy, yAxis: { ticks: t } }).y, [13, 37]],
    ['lineChart y2', t => lineChart.spec({ ...xy, y2Axis: { ticks: t } }).y2, [13, 37]],
    ['areaChart x', t => areaChart.spec({ ...xy, xAxis: { ticks: t } }).x, [3, 7], [0, 10]],
    ['areaChart y', t => areaChart.spec({ ...xy, yAxis: { ticks: t } }).y, [13, 37]],
    ['areaChart y2', t => areaChart.spec({ ...xy, y2Axis: { ticks: t } }).y2, [13, 37]],
    ['scatterChart x', t => scatterChart.spec({ ...xy, xAxis: { ticks: t } }).x, [3, 7], [0, 10]],
    ['scatterChart y', t => scatterChart.spec({ ...xy, yAxis: { ticks: t } }).y, [13, 37]],
    ['scatterChart y2', t => scatterChart.spec({ ...xy, y2Axis: { ticks: t } }).y2, [13, 37]],
    ['comboChart x', t => comboChart.spec({ ...lined, xAxis: { ticks: t } }).x, [3, 7], [0, 10]],
    ['comboChart y', t => comboChart.spec({ ...lined, yAxis: { ticks: t } }).y, [13, 37]],
    ['comboChart y2', t => comboChart.spec({ ...lined, y2Axis: { ticks: t } }).y2, [13, 37]],
    ['barChart y', t => barChart.spec({ ...bars, yAxis: { ticks: t } }).y, [13, 37]],
    ['barChart y2', t => barChart.spec({ ...bars, y2: 'w', y2Axis: { ticks: t } }).y2, [13, 37]],
    ['barChart lying x', t => barChart.spec({ ...bars, horizontal: true, xAxis: { ticks: t } }).x, [13, 37]],
    ['histogramChart x', t => histogramChart.spec({ data: [1, 9], xAxis: { ticks: t } }).x, [3, 7], [0, 10]],
    ['histogramChart y', t => histogramChart.spec({ data: [1, 9], yAxis: { ticks: t } }).y, [13, 37]],
    ['boxPlotChart y', t => boxPlotChart.spec({ ...bars, yAxis: { ticks: t } }).y, [13, 37]],
    [
      'candlestickChart x',
      t => candlestickChart.spec({ data: prices, xAxis: { ticks: t } }).x,
      [day],
      [day - 864e5, day + 864e5],
    ],
    [
      'candlestickChart y',
      t => candlestickChart.spec({ data: prices, yAxis: { ticks: t } }).y,
      [1.3, 3.7],
      [0, 5],
    ],
  ];
  for (const [label, axis, list, extent] of ticks) {
    expect(ticksOn(axis(list), extent), label).toEqual(list);
    const free = axis();
    expect(free?.scale && ticksOn(free, extent), label).not.toEqual(list);
  }
});

// The rows follow each door's own tooltip: mount()'s snaps to a row, and an onHover() with no mode has none.
const unsourced = (v: unknown) =>
  JSON.parse(JSON.stringify(v, (k, x: unknown) => (k === 'source' || k === 'rows' ? undefined : x)));

test('acceptance: easy charts given each specimen draw and answer as mount() given their spec and callbacks, and plot() given it and the features, each unlike the chart without the option', () => {
  for (const [kind, name, props, without] of ALL_SPECIMENS) {
    const chart = CHARTS[kind] as unknown as (el: HTMLElement, props: object) => unknown;
    const spec = specOf(kind, props);
    const easy = answered((el, calls) => chart(el, { ...props, ...calls }));
    const mounted = answered((el, calls) => mount(el, { ...spec, animate: false, ...calls }));
    const plotted = answered((el, calls) =>
      plot(el, {
        ...spec,
        use: [
          ...(spec.use ?? []),
          onHoverOf(calls.onHover),
          onClickOf(calls.onClick),
          onLayoutOf(calls.onLayout),
        ],
      }),
    );
    expect(easy.calls.onLayout, name).toHaveBeenCalled();
    expect(unsourced(mounted.seen), name).toEqual(unsourced(easy.seen));
    expect(unsourced(plotted.seen), name).toEqual(unsourced(easy.seen));
    expect(answered((el, calls) => chart(el, { ...without, ...calls })).seen, name).not.toEqual(easy.seen);
  }
});

test('acceptance: each specimen on an easy chart shows what its option does', () => {
  const seen = Object.fromEntries(
    SPECIMENS.map(([kind, name, props]) => [
      name,
      answered((el, calls) => (CHARTS[kind] as unknown as typeof plot)(el, { ...props, ...calls } as never)),
    ]),
  );
  expect(seen['hit: true']!.calls.onHover.mock.calls[0]![0]).toMatchObject({
    hit: { x: 5, row: 5, source: 5 },
  });
  expect(seen['xAxis.step']!.seen.text).toContain('7.5');
  expect(seen['a rule with text']!.seen.text).toContain('goal');
  const layout = seen["y2Axis.align: 'zero'"]!.calls.onLayout.mock.lastCall![0] as Layout;
  expect(layout.yPx!(0, 'y2')).toBeCloseTo(layout.yPx!(0), 6);
  expect(seen['a WebGL scatter']!.seen.canvases).toHaveLength(2);
  const el = host();
  scatterChart(el, SPECIMENS.find(([, name]) => name === 'a WebGL scatter')![2] as never);
  const gl = el.querySelectorAll('canvas')[1]!;
  const blank = Object.assign(document.createElement('canvas'), { width: gl.width, height: gl.height });
  expect(gl.toDataURL()).not.toBe(blank.toDataURL());
});

test('acceptance: the specimens of 0.14 cover every kind and axis the schema gives each option', () => {
  for (const option of ['crosshair', 'hoverColor', 'integer', 'maxTicks']) {
    const specimens = SPECIMENS_14.filter(([, name]) => name.endsWith(option));
    for (const [, name, props] of specimens)
      if (AXES.some(a => `${a}Axis` in props)) expect(name).toMatch(/integer|maxTicks/);
    expect(coveredAxes(specimens).sort(), option).toEqual(takers(option).sort());
  }
});

test('acceptance: each specimen of 0.14 on an easy chart shows what its option does', () => {
  const whole = (ticks: number[]) => ticks.every(Number.isInteger);
  const few = (ticks: number[]) => ticks.length <= 3;
  for (const [kind, name, props, without] of SPECIMENS_14) {
    const [on, off] = [props, without].map(p =>
      answered((el, calls) => (CHARTS[kind] as unknown as Loose)(el, { ...p, ...calls })),
    ) as [ReturnType<typeof answered>, ReturnType<typeof answered>];
    const lines = [on, off].map(({ seen }) => seen.lit.map(l => l.crosshairs));
    if (name.endsWith('crosshair'))
      expect(lines, name).toEqual([
        [0, 0],
        [1, 1],
      ]);
    if (name.endsWith('hoverColor')) {
      expect(on.seen.canvases, name).toEqual(off.seen.canvases);
      expect(on.seen.lit[0]!.canvases, name).not.toEqual(off.seen.lit[0]!.canvases);
    }
    const shows = name.endsWith('integer') ? whole : few;
    for (const a of AXES.filter(a => `${a}Axis` in props)) {
      const ticks = [on, off].map(({ calls }) =>
        (calls.onLayout.mock.lastCall![0] as Layout)[a]!.ticks.map(t => t.value),
      );
      expect(ticks.map(shows), `${name} ${a}: ${ticks.join(' / ')}`).toEqual([true, false]);
    }
  }
});

const upTo = (low: number, top: number) =>
  [low, (low + top) / 2, top].map((v, i) => ({ n: v, v, w: v, c: `c${i}` }));
/** A line's, an area's and a combo's x ends at its last value without it. */
const NICE = { xAxis: { domain: 'nice' } };
/** Each easy kind with the linear axes it ends on its data, and its props for values from low to top. */
const LINEAR: [string, Loose, readonly (typeof AXES)[number][], (low: number, top: number) => object][] = [
  ['lineChart', lineChart as never, AXES, (...v) => ({ data: upTo(...v), x: 'n', y: 'v', y2: 'w', ...NICE })],
  ['areaChart', areaChart as never, AXES, (...v) => ({ data: upTo(...v), x: 'n', y: 'v', y2: 'w', ...NICE })],
  ['barChart', barChart as never, ['y', 'y2'], (...v) => ({ data: upTo(...v), x: 'c', y: 'v', y2: 'w' })],
  ['barChart', barChart as never, ['x'], (...v) => ({ data: upTo(...v), x: 'c', y: 'v', horizontal: true })],
  ['scatterChart', scatterChart as never, AXES, (...v) => ({ data: upTo(...v), x: 'n', y: 'v', y2: 'w' })],
  [
    'comboChart',
    comboChart as never,
    AXES,
    (...v) => ({ data: upTo(...v), x: 'n', lines: 'v', y2Lines: 'w', ...NICE }),
  ],
  ['histogramChart', histogramChart as never, ['x'], (...v) => ({ data: upTo(...v).map(r => r.v), bins: 3 })],
  ['histogramChart', histogramChart as never, ['y'], (low, top) => ({ data: Array(top).fill(low) })],
  ['boxPlotChart', boxPlotChart as never, ['y'], (...v) => ({ data: upTo(...v), x: 'c', y: 'v' })],
  [
    'candlestickChart',
    candlestickChart as never,
    ['y'],
    (...v) => ({ data: upTo(...v), x: 'n', open: 'v', high: 'v', low: 'v', close: 'v' }),
  ],
];
/** An axis of a chart at 120 px and at 600 px: its ends and its labels. */
const axisAt = (chart: Loose, props: object, a: (typeof AXES)[number]) =>
  [120, 600].map(size => {
    const onLayout = vi.fn<(layout: Layout) => void>();
    chart(host(), { ...BOX, legend: false, ...props, width: size, height: size, onLayout });
    const { domain, ticks } = onLayout.mock.lastCall![0][a]!;
    return { domain, labels: ticks.map(t => t.value) };
  });

test('the kinds with a linear axis are those that take integer', () => {
  const kinds = takers('integer').map(k => `${k.split(' ')[0]}Chart`);
  expect([...new Set(LINEAR.map(([name]) => name))].sort()).toEqual(kinds.sort());
});

test.each(LINEAR.map(row => [`${row[0]} ${row[2].join(', ')}`, ...row] as const))(
  '%s: a linear axis has the same end at 120 px and at 600 px, labelled at both',
  (_, name, chart, axes, propsOf) => {
    for (const [top, end, along, up] of [
      [175, 180, [0, 80, 180], [0, 60, 120, 180]],
      [140, 140, [0, 60, 140], [0, 40, 80, 140]],
      [101, 120, [0, 60, 120], [0, 40, 80, 120]],
      [99, 100, [0, 50, 100], [0, 50, 100]],
    ] as const) {
      for (const a of axes) {
        const [short, tall] = axisAt(chart, propsOf(0, top), a);
        expect([short!.domain, tall!.domain], a).toEqual([
          [0, end],
          [0, end],
        ]);
        expect(short!.labels, a).toEqual(a === 'x' ? along : up);
        expect(tall!.labels.at(-1), a).toBe(end);
      }
    }
    // The exceptions: zero inside the axis, and an end off a tick. Even labels from zero, and the end may have none.
    for (const a of axes) {
      const ends = name === 'histogramChart' && a === 'y' ? [] : axisAt(chart, propsOf(-20, 90), a);
      for (const { domain } of ends) expect(domain, a).toEqual([-20, 100]);
      if (ends.length) expect(ends[0]!.labels, a).toEqual([0, 40, 80]);
      const given = { ...propsOf(0, 150), [`${a}Axis`]: { domain: [0, 170] } };
      const [short, tall] = axisAt(chart, given, a);
      expect([short!.domain, tall!.domain], a).toEqual([
        [0, 170],
        [0, 170],
      ]);
      expect(short!.labels, a).toEqual(a === 'x' ? [0, 60, 120] : [0, 40, 80, 120, 160]);
      expect(tall!.labels.at(-1), a).toBe(160);
    }
  },
);

test('a radar writes the value of its rim, the same at 120 px and at 600 px', () => {
  for (const size of [120, 600]) {
    const el = host();
    radarChart(el, {
      ...BOX,
      data: [10, 175, 20].map((v, i) => ({ f: 'abc'[i]!, v })),
      x: 'f',
      y: 'v',
      width: size,
      height: size,
    });
    const texts = [...el.querySelectorAll('div')].filter(d => !d.children.length).map(d => d.textContent);
    expect(texts).toContain('180');
  }
});

test('acceptance: the bare API as the plan writes it draws, steps its x ticks and calls its features', () => {
  const {
    plot,
    line,
    monotoneX,
    dashed,
    nearestOnLine,
    gradient,
    ticked,
    sharedZero,
    onHover,
    onClick,
    onLayout,
  } = swiftplot;
  const el = host();
  el.style.cssText = 'width:600px;height:200px';
  const [x, y] = [
    [0, 10, 20, 30, 40],
    [1, -2, 4, 3, 5],
  ];
  const [show, open, place] = [vi.fn(), vi.fn(), vi.fn<(layout: Layout) => void>()];

  plot(el, {
    x: ticked({ domain: 'nice', label: 'Day' }, { step: 5 }),
    y2: { domain: 'nice', label: '', align: sharedZero },
    marks: [
      line({
        x,
        y,
        color: RED,
        curve: monotoneX,
        dash: dashed([6, 6], { fromX: 20 }),
        hit: nearestOnLine,
        fill: gradient(0.18, 0),
      }),
    ],
    use: [onHover(hit => show(hit)), onClick(hit => open(hit)), onLayout(l => place(l))],
  });

  expect(axisTextOf(el)).toMatchObject({
    xTicks: ['0', '5', '10', '15', '20', '25', '30', '35', '40'],
    xTitle: ['Day'],
  });
  expect(place).toHaveBeenCalledTimes(1);
  const layout = place.mock.lastCall![0];
  const [px, py] = [layout.xPx!(20), layout.yPx!(4)];
  hover(el, px, py);
  expect(show).toHaveBeenCalledTimes(1);
  expect(show.mock.lastCall![0]).toMatchObject({ hit: { x: 20, y: 4, row: 2 } });
  click(el, px, py);
  expect(open).toHaveBeenCalledTimes(1);
  expect(open.mock.lastCall![0]).toMatchObject({ x: 20, y: 4, row: 2 });
});
const hoverCombo = comboChart as unknown as Loose;

test('barChart hoverColor lights the bar under the pointer with series, a stack or horizontal, with the tooltip and the dim off too', () => {
  for (const off of [{}, { tooltip: false }, { dim: false }, { tooltip: false, dim: false }] as const) {
    const one = host();
    hoverBar(one, { ...HOVER, ...off, y: 'v' });
    hover(one, 25, 50);
    expect(pixel(one, 25, 50)).toEqual(LIT);
    expect(pixel(one, 75, 50)[3]).toBe('dim' in off ? 255 : 77);
    const two = host();
    hoverBar(two, { ...HOVER, ...off, y: ['w', 'v'] });
    hover(two, 35, 50);
    expect([pixel(two, 35, 50), pixel(two, 85, 50)]).toEqual([LIT, solid(BLUE)]);
    expect(pixel(two, 15, 50)[3]).toBe('dim' in off ? 255 : 77);
  }
  const stacked = host();
  hoverBar(stacked, { ...HOVER, yAxis: { domain: [0, 8] }, y: ['v', 'w'], stack: true });
  hover(stacked, 25, 40);
  expect(pixel(stacked, 25, 40)).toEqual(LIT);
  expect(pixel(stacked, 25, 75)).not.toEqual(LIT);
  const lying = host();
  hoverBar(lying, { ...HOVER, yAxis: false, xAxis: { domain: [0, 4] }, y: 'v', horizontal: true });
  hover(lying, 50, 75);
  expect(pixel(lying, 50, 75)).toEqual(LIT);
});

test("comboChart and barChart light the bar whose column the pointer is in with its hoverColor; with mode 'nearest' barChart's bars answer only within the reach", () => {
  const combo = host();
  hoverCombo(combo, { ...HOVER, bars: 'w', lines: 'l' });
  hover(combo, 25, 2);
  expect(pixel(combo, 25, 50)).toEqual(LIT);
  expect(pixel(combo, 75, 50)).toEqual(solid(BLUE));
  const column = host();
  hoverBar(column, { ...HOVER, y: 'w' });
  hover(column, 25, 2);
  expect(pixel(column, 25, 50)).toEqual(LIT);
  const bars = host();
  hoverBar(bars, { ...HOVER, y: 'w', tooltip: { mode: 'nearest' } });
  hover(bars, 25, 2);
  expect(pixel(bars, 25, 50)).toEqual(solid(RED));
  hover(bars, 25, 10);
  expect(pixel(bars, 25, 50)).toEqual(LIT);
});

test('the y domain of a bar chart is the one it had before bars were read by x', () => {
  const zoomed = { ...BOX, xAxis: { domain: [0.6, 2.4] as [number, number] } };
  const rows = [
    { c: 'a', d: '2024-01-01', v: 1, w: 9, x: 0.5 },
    { c: 'b', d: '2024-01-02', v: 5, w: -2, x: 1.5 },
    { c: 'c', d: '2024-01-04', v: 2, w: 4, x: 2.5 },
    { c: 'd', d: '2024-01-05', v: 8, w: 1, x: 2.6 },
  ];
  const of = (...keys: (keyof (typeof rows)[number])[]) =>
    rows.map(r => Object.fromEntries(keys.map(k => [k, r[k]])));
  const ys = [
    hoverBar(host(), { ...BOX, data: of('c', 'v'), x: 'c', y: 'v' }),
    hoverBar(host(), { ...BOX, data: of('c', 'v', 'w'), x: 'c', y: ['v', 'w'], stack: true }),
    hoverBar(host(), { ...BOX, data: of('d', 'v', 'w'), x: 'd', y: ['v', 'w'] }),
    hoverBar(host(), { ...zoomed, data: of('x', 'v'), x: 'x', y: 'v' }),
    histogramChart(host(), { ...BOX, data: rows.map(r => r.x) }),
    hoverCombo(host(), { ...BOX, data: of('d', 'v', 'w', 'x'), x: 'd', bars: ['v', 'w'], lines: 'x' }),
    hoverCombo(host(), { ...zoomed, data: of('x', 'v', 'w'), x: 'x', bars: 'w', lines: 'v' }),
  ].map(c => internalsOf(c).view().y);
  expect(ys).toEqual([
    [0, 8],
    [-2, 10],
    [-2, 10],
    [0, 8],
    [0, 2],
    [-2, 10],
    [-2, 10],
  ]);
});

test('barChart and comboChart update({ hoverColor }) recolour the bar under a resting pointer, and take it away', () => {
  for (const [chart, fields] of [
    [barChart, { y: 'v' }],
    [comboChart, { bars: 'v' }],
  ] as const) {
    for (const tooltip of [true, false]) {
      const el = host();
      const c = (chart as unknown as Loose)(el, {
        ...HOVER,
        ...fields,
        tooltip,
        dim: false,
        hoverColor: undefined,
      });
      hover(el, 25, 50);
      expect(pixel(el, 25, 50)).toEqual(solid(RED));
      c.update({ hoverColor: GREEN });
      hover(el, 25, 51);
      expect(pixel(el, 25, 50)).toEqual(LIT);
      c.update({ hoverColor: BLUE });
      expect(pixel(el, 25, 50)).toEqual(solid(BLUE));
      c.update({ hoverColor: undefined });
      expect(pixel(el, 25, 50)).toEqual(solid(RED));
    }
  }
});

test.each([
  ['barChart', barChart, { y: 'v' }],
  ['comboChart', comboChart, { bars: 'v' }],
] as const)(
  '%s hoverColor takes a colour, at build with rows and without, and on update, the chart left as it was',
  (name, chart, fields) => {
    const mount = chart as unknown as Loose;
    const { spec } = chart as unknown as { spec: (p: object) => unknown };
    const wrong = new RegExp(`^${name}: hoverColor takes a colour$`);
    for (const hoverColor of [1, true, {}]) {
      expect(() => spec({ ...HOVER, ...fields, hoverColor })).toThrow(wrong);
      expect(() => spec({ hoverColor })).toThrow(wrong);
      const el = host();
      const c = mount(el, { ...HOVER, ...fields });
      const before = drawn(el);
      expect(() => c.update({ hoverColor })).toThrow(wrong);
      expect(drawn(el)).toBe(before);
    }
  },
);

test('comboChart without hoverColor dims no sibling of the one visible bar series it hovers, and with it does', () => {
  for (const hoverColor of [undefined, GREEN]) {
    const el = host();
    hoverCombo(el, { ...HOVER, bars: 'v', hoverColor });
    hover(el, 25, 50);
    expect(pixel(el, 25, 50)).toEqual(hoverColor ? LIT : solid(RED));
    expect(pixel(el, 75, 50)[3]).toBe(hoverColor ? 77 : 255);
  }
});

test('comboChart hoverColor lights the bar the pointer is in, over the top of its neighbour too, and the line near the pointer in its place', async () => {
  const el = host();
  hoverCombo(el, {
    ...HOVER,
    lines: 'l',
    bars: ['v', 'w'],
    colors: ['#000000', RED, BLUE],
    table: false,
  });
  hover(el, 15, 27);
  expect(pixel(el, 15, 50)).toEqual(LIT);
  hover(el, 35, 27);
  expect([pixel(el, 35, 50), pixel(el, 15, 50)[3], pixel(el, 85, 50)]).toEqual([LIT, 77, solid(BLUE)]);
  hover(el, 35, 70);
  expect([pixel(el, 15, 50)[3], pixel(el, 35, 50)[3]]).toEqual([77, 77]);
  hover(el, 35, 10);
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect([pixel(el, 15, 50), pixel(el, 65, 50)]).toEqual([LIT, solid(RED)]);
  await keys('{ArrowRight}');
  expect([pixel(el, 15, 50), pixel(el, 65, 50)]).toEqual([solid(RED), LIT]);
  await keys('{Escape}');
  expect([pixel(el, 15, 50), pixel(el, 65, 50)]).toEqual([solid(RED), solid(RED)]);
});

test('comboChart with several rows out of order lights by key the bar it reads', async () => {
  const el = host();
  hoverCombo(el, {
    ...HOVER,
    data: [
      { x: 2, v: 4 },
      { x: 0, v: 4 },
      { x: 1, v: 4 },
    ],
    x: 'x',
    bars: 'v',
    margin: ZERO,
  });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  const lit = runOf(el, 50, 0, p => p[1]! > 128 && p[0]! < 128);
  expect(lit[0]).toBeLessThan(20);
});

test('barChart inks the value inside the hovered bar for its hoverColor, and for its own again once let go', async () => {
  const [pale, navy, dark_] = ['#fde68a', '#1e3a8a', 'rgb(102, 102, 119)'];
  for (const animate of [false, true])
    for (const stack of [false, true]) {
      const el = host();
      const c = barChart(el, {
        ...TEXT_BOX,
        animate,
        data: [{ c: 'a', v: 100, w: 0 }],
        x: 'c',
        y: stack ? ['v', 'w'] : 'v',
        stack,
        horizontal: true,
        text: true,
        margin: ZERO,
        colors: [pale, pale],
        hoverColor: navy,
        xAxis: { domain: [0, 100] },
      });
      await whenSettled(c);
      const ink = () =>
        [...el.querySelectorAll('div')].find(
          d => !d.children.length && d.textContent === '100' && d.style.lineHeight === '16px',
        )!.style.color;
      expect(ink()).toBe(dark_);
      const root = hover(el, 200, 150);
      await whenSettled(c);
      expect(ink()).toBe('rgb(255, 255, 255)');
      root.dispatchEvent(new PointerEvent('pointerleave'));
      await whenSettled(c);
      expect(ink()).toBe(dark_);
    }
});

test('an easy scatter sends the key of the dot it hits, in data out of x order, within the reach its pointer has', () => {
  const link = sync();
  const got = heard(link);
  const plain = linkedScatterOf(link);
  hover(plain, 30, 60);
  out(plain);
  const none = linkedScatterOf(link, { reach: 0 });
  hover(none, 30, 60);
  out(none);
  const far = linkedScatterOf(link, { reach: Infinity });
  hover(far, 30, 80);
  out(far);
  expect(got).toEqual([{ x: 3, key: 3 }, null, { x: 3, key: 3 }, null]);
});

test("a reach given to an easy chart's tooltip reaches the box alone: onHover and sync keep the chart's", () => {
  const link = sync();
  const got = heard(link);
  const onHover = vi.fn();
  const el = linkedScatterOf(link, { tooltip: { reach: Infinity }, onHover });
  hover(el, 30, 80);
  expect(tipRows(el)).toEqual(['y: 3, 5']);
  expect(onHover.mock.lastCall?.[0]?.hit).toBeNull();
  expect(got).toEqual([]);
  hover(el, 30, 60);
  expect(got).toEqual([{ x: 3, key: 3 }]);
});

test("a snap given to an easy line's tooltip reads the box there and is the row sync sends", () => {
  const link = sync();
  const got = heard(link);
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    data: THOUSANDS,
    x: 'n',
    y: 'a',
    sync: link,
    tooltip: { snap: () => 3000 },
  });
  hover(el, internalsOf(c).xPx(1000), 50);
  expect(tipRows(el)).toEqual(['3000', 'a: 3']);
  expect(got).toEqual([{ x: 1000, key: 3000 }]);
});

test("a synced chart shows the row the sender's snap chose and does not snap it again, in the box and onHover's rows", () => {
  const link = sync();
  const rows = [
    { n: 0, a: 10 },
    { n: 1, a: 11 },
    { n: 2, a: 12 },
  ];
  const onHover = vi.fn();
  const [a, b] = [host(), host()];
  const chart = (el: HTMLElement, more = {}) =>
    lineChart(el, {
      ...BOX,
      data: rows,
      x: 'n',
      y: 'a',
      sync: link,
      tooltip: { snap: x => Math.floor(x) + 1 },
      ...more,
    });
  const sender = chart(a);
  chart(b, { onHover });
  hover(a, internalsOf(sender).xPx(0.25), 50);
  expect([tipRows(a), tipRows(b)]).toEqual([
    ['1', 'a: 11'],
    ['1', 'a: 11'],
  ]);
  expect(onHover.mock.lastCall![0].rows).toEqual([expect.objectContaining({ label: 'a', y: 11 })]);
});

test("a lineChart above a barChart of the same days: the bars show the tip and the lit bar of the line's day, the line its crosshair and tip at the day of the bar", () => {
  const link = sync();
  const a = linkedLineOf(link, FOUR);
  const b = linkedBarsOf(link, FOUR);
  hover(a.el, 36, 50);
  expect(tipText(b.el)).toBe('2024-01-02 | v: 2');
  expect([pixel(b.el, 37, 90), pixel(b.el, 12, 90)[3]]).toEqual([LIT, 77]);
  out(a.el);
  expect([tipText(b.el), pixel(b.el, 37, 90)]).toEqual([null, solid(RED)]);
  hover(b.el, 62, 90);
  expect([crossAt(a.el), tipText(a.el)]).toEqual([67, 'Jan 3, 2024 | v: 3']);
  out(b.el);
  expect([crossAt(a.el), tipText(a.el)]).toEqual([null, null]);
});

test('two synced daily lines title the same day on either side of noon, the sender too; sync given by update() and taken away', () => {
  const link = sync();
  const a = linkedLineOf(link, FOUR);
  const b = linkedLineOf(link, FOUR);
  const titles = (x: number) => {
    hover(a.el, x, 50);
    const both = [tipText(a.el), tipText(b.el), crossAt(b.el), crossAt(a.el)];
    out(a.el);
    return both;
  };
  expect(titles(45)).toEqual(['Jan 2, 2024 | v: 2', 'Jan 2, 2024 | v: 2', 33, 33]);
  expect(titles(55)).toEqual(['Jan 3, 2024 | v: 3', 'Jan 3, 2024 | v: 3', 67, 67]);
  const el = host();
  const plain = lineChart(el, { ...BARE, data: FOUR, x: 'd', y: 'v' } as never);
  const free = () => (hover(el, 55, 50), tipText(el));
  expect([free(), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', null]);
  plain.update({ sync: link } as never);
  expect([tipText(el), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', null]);
  expect([free(), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', 'Jan 3, 2024 | v: 3']);
  plain.update({ sync: undefined } as never);
  expect([tipText(el), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', null]);
  expect([free(), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', null]);
  plain.update({ sync: link } as never);
  expect([tipText(el), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', null]);
  const spec = host();
  mount(spec, {
    ...lineChart.spec({ ...BARE, data: FOUR, x: 'd', y: 'v', sync: link } as never),
    animate: false,
  });
  hover(spec, 55, 50);
  expect([tipText(spec), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', 'Jan 3, 2024 | v: 3']);
});

test('a spec given sync by mount() or mountBare() titles the row it sends on either side of noon, as update() turns sync on and off; unlinked it reads the same row and sends none', () => {
  const link = sync();
  const b = linkedLineOf(link, FOUR);
  const specOf = () => lineChart.spec({ ...BARE, data: FOUR, x: 'd', y: 'v' } as never);
  for (const [door, more] of [
    [mount, { animate: false }],
    [mountBare, {}],
  ] as const) {
    const el = host();
    const c = (door as typeof mount)(el, { ...specOf(), ...more, sync: link } as never);
    const titles = (x: number) => (hover(el, x, 50), [tipText(el), tipText(b.el)]);
    expect(titles(45)).toEqual(['Jan 2, 2024 | v: 2', 'Jan 2, 2024 | v: 2']);
    expect(titles(55)).toEqual(['Jan 3, 2024 | v: 3', 'Jan 3, 2024 | v: 3']);
    c.update({ sync: undefined } as never);
    expect(tipText(el)).toBe('Jan 3, 2024 | v: 3');
    expect(titles(55)).toEqual(['Jan 3, 2024 | v: 3', null]);
    c.update({ sync: link } as never);
    expect(tipText(el)).toBe('Jan 3, 2024 | v: 3');
    expect(titles(55)).toEqual(['Jan 3, 2024 | v: 3', 'Jan 3, 2024 | v: 3']);
    out(el);
    c.destroy();
  }
  const free = host();
  mount(free, { ...specOf(), animate: false });
  hover(free, 55, 50);
  expect([tipText(free), tipText(b.el)]).toEqual(['Jan 3, 2024 | v: 3', null]);
});

test('one spec on two charts at once, one synced and one not, sends only from the synced one, in either order, through update() and after either is destroyed', () => {
  const link = sync();
  const b = linkedLineOf(link, FOUR);
  const spec = lineChart.spec({ ...BARE, data: FOUR, x: 'd', y: 'v' } as never);
  const SNAPPED = ['Jan 3, 2024 | v: 3', 'Jan 3, 2024 | v: 3'];
  const FREE = ['Jan 3, 2024 | v: 3', null];
  for (const [door, more] of [
    [mount, { animate: false }],
    [mountBare, {}],
  ] as const)
    for (const linkedFirst of [true, false]) {
      const make = (linked: boolean) => {
        const el = host();
        const c = (door as typeof mount)(el, { ...spec, ...more, ...(linked && { sync: link }) } as never);
        return { el, c };
      };
      const first = make(linkedFirst);
      const second = make(!linkedFirst);
      const [linked, plain] = linkedFirst ? [first, second] : [second, first];
      const titles = (el: HTMLElement, x = 55) => {
        hover(el, x, 50);
        const got = [tipText(el), tipText(b.el)];
        out(el);
        return got;
      };
      expect([titles(plain.el), titles(linked.el), titles(plain.el)]).toEqual([FREE, SNAPPED, FREE]);
      expect(titles(linked.el, 45)).toEqual(['Jan 2, 2024 | v: 2', 'Jan 2, 2024 | v: 2']);
      plain.c.update({ sync: link } as never);
      linked.c.update({ sync: undefined } as never);
      expect([titles(plain.el), titles(linked.el)]).toEqual([SNAPPED, FREE]);
      plain.c.update({ sync: undefined } as never);
      linked.c.update({ sync: link } as never);
      const gone = linkedFirst ? linked : plain;
      const kept = linkedFirst ? plain : linked;
      const keeps = linkedFirst ? FREE : SNAPPED;
      gone.c.destroy();
      expect(titles(kept.el)).toEqual(keeps);
      kept.c.update({ animate: false } as never);
      expect(titles(kept.el)).toEqual(keeps);
      kept.c.destroy();
    }
});

test('linked bars show nothing for a day they lack, find a day by its key in any order, and match a Date to a string of the same instant', () => {
  const link = sync();
  const a = linkedLineOf(link, FOUR);
  const lacking = linkedBarsOf(
    link,
    FOUR.filter(r => r.v !== 2),
  );
  const turned = linkedBarsOf(link, FOUR.toReversed());
  const dated = linkedBarsOf(
    link,
    FOUR.map(r => ({ ...r, d: new Date(day(r.v)) })),
  );
  hover(a.el, 36, 50);
  expect(tipText(lacking.el)).toBeNull();
  expect([0, 1, 2].map(i => pixel(lacking.el, 100 / 6 + (i * 100) / 3, 95))).not.toContainEqual(LIT);
  expect([tipText(turned.el), pixel(turned.el, 62, 95)]).toEqual(['2024-01-02 | v: 2', LIT]);
  expect([tipText(dated.el), pixel(dated.el, 37, 95)]).toEqual(['2024-01-02 | v: 2', LIT]);
  hover(a.el, 70, 50);
  expect([tipText(lacking.el), pixel(lacking.el, 50, 95)]).toEqual(['2024-01-03 | v: 3', LIT]);
});

test('a line of local days and bars of UTC days meet only where local midnight is UTC midnight', () => {
  const link = sync();
  const a = linkedLineOf(
    link,
    FOUR.map(r => ({ ...r, d: new Date(2024, 0, r.v) })),
  );
  const b = linkedBarsOf(link, FOUR);
  hover(a.el, 36, 50);
  const same = new Date(2024, 0, 2).getTime() === day(2);
  expect(tipText(b.el)).toBe(same ? '2024-01-02 | v: 2' : null);
});

test("a move between two rows of a line sends the nearer row's key, with the tooltip on, off, or onHover alone", () => {
  for (const more of [{}, { tooltip: false }, { tooltip: false, onHover: () => {} }]) {
    const link = sync();
    const got = heard(link);
    const a = linkedLineOf(link, FOUR, more);
    const b = linkedBarsOf(link, FOUR);
    hover(a.el, 45, 50);
    hover(a.el, 55, 50);
    expect(got.map(m => (m as { key: number }).key)).toEqual([day(2), day(3)]);
    expect(tipText(b.el)).toBe('2024-01-03 | v: 3');
  }
});

test('a linked line shows a key only at a row of exactly that key: never between two rows of sparse data', () => {
  const link = sync();
  const sparse = linkedLineOf(
    link,
    FOUR.filter(r => r.v !== 3),
  );
  const full = linkedLineOf(link, FOUR);
  hover(sparse.el, 60, 50);
  expect(crossAt(full.el)).toBe(33);
  hover(sparse.el, 80, 50);
  expect(crossAt(full.el)).toBe(100);
  out(sparse.el);
  hover(full.el, 67, 50);
  expect([crossAt(sparse.el), tipText(sparse.el)]).toEqual([null, null]);
  hover(full.el, 34, 50);
  expect(crossAt(sparse.el)).toBe(33);
});
