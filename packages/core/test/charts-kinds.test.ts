import { afterEach, expect, expectTypeOf, onTestFinished, test, vi } from 'vitest';
import { create } from '../src/charts/controller.js';
import {
  areaChart,
  barChart,
  equal,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type LineChartProps,
  type PlotOptions,
} from '../src/charts/index.js';
import { sankeyBuild, sankeyChart, sunburstChart, treemapChart } from '../src/charts/flow.js';
import { funnelChart, pieChart, radialBarChart } from '../src/charts/parts.js';
import { candlestickChart } from '../src/charts/candlestick.js';
import { boxPlotChart, histogramChart } from '../src/charts/distribution.js';
import { fits, heatmapChart } from '../src/charts/heatmap.js';
import { comboChart } from '../src/charts/combo.js';
import { radarChart } from '../src/charts/radar.js';
import { channels } from '../src/scales/color.js';
import { loupe } from '../src/features/loupe.js';
import '../src/loupe.js';
import '../src/navigator.js';
import '../src/syncing.js';
import { source, type Source } from '../src/charts/source.js';
import { copied, sameData } from '../src/equal.js';
import type { ComboProps, HeatmapProps, PieProps, RadarProps } from '../src/charts/types.js';
import {
  bin,
  dots,
  fiveNumbers,
  gradient,
  legend,
  line,
  monotoneX,
  onLayout,
  plot,
  sequential,
  sharedZero,
  ticked,
  time,
  toBlob,
  tooltip,
  type Nested,
  zoom,
} from '../src/index.js';
import type { BandAxis } from '../src/scales/band.js';
import type { ColorScale } from '../src/scales/color.js';
import type { Axis, Col, Feature, Hover, Internals, Layout, Mark, Options, Span } from '../src/types.js';
import { palette, paletteDark, type Gradient } from '../src/paint.js';
import { dark, light, type Theme } from '../src/theme.js';
import {
  click,
  decode,
  drag,
  entriesOf,
  host,
  hover,
  leaderRuns,
  middleOf,
  nextFrame,
  pixel,
  tap,
  rulesOf,
  snapshot,
  tipOf,
  twoFrames,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import * as swiftplot from '../src/index.js';
import {
  A11Y_BOX,
  BLUE,
  BOTH,
  BOX,
  COMPARED,
  DAY,
  DOORS,
  ENDS,
  LINE_SPANS,
  LOG,
  type Load,
  PURE,
  QUARTER,
  RED,
  ROOMY,
  type Rating,
  SIZE,
  SPREAD,
  TEN,
  type TestProps,
  type Visit,
  WORDS,
  XS,
  ZERO,
  areaOptions,
  barOptions,
  boom,
  builds_,
  candles,
  daily,
  days,
  disk,
  drawn,
  easy,
  explicit,
  grab,
  grabbed,
  hideFirst,
  internalsOf,
  isRed,
  keysOf,
  lastHit,
  lastLayout,
  lineSpans,
  linesOf,
  linksOf,
  loads,
  marker,
  mockMedia,
  narrower,
  nb,
  near,
  numbers,
  only,
  optionsOf,
  out,
  paints,
  pair,
  partOf,
  pointed,
  prepares,
  ratings,
  rgb,
  ruleOf,
  ruleTop,
  scattered,
  schemed,
  sheeted,
  shows,
  spans,
  tallShare,
  testBuild,
  throwing,
  tipColors,
  tipFrom,
  tipRows,
  twoLines,
  under,
  visits,
  zoomIn,
} from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

test('tooltip interval on bars, in their column and nearest, and on a scatter: the box, the live region and the table take the same words', async () => {
  const bars = [
    { c: 'p', v: 5, lo: 4, hi: 6 },
    { c: 'q', v: null, lo: 1, hi: 3 },
  ];
  const column = host();
  barChart(column, {
    data: bars,
    x: 'c',
    y: 'v',
    errorBars: ENDS,
    table: true,
    ...BOX,
    ...TEN,
    tooltip: { interval: WORDS },
  });
  hover(column, 25, 80);
  expect(tipRows(column)).toEqual(['p', 'v: 5 [4 to 6]']);
  hover(column, 75, 50);
  expect(tipRows(column)).toEqual(['q', 'v: – [1 to 3]']);
  hover(column, 200, 200);
  viewData(column).click();
  expect(dataOf(column)).toMatchObject({
    head: ['c', 'v', 'min', 'max'],
    body: [
      ['p', '5', '4', '6'],
      ['q', '–', '1', '3'],
    ],
  });

  const nearest = host();
  barChart(nearest, {
    data: bars,
    x: 'c',
    y: 'v',
    errorBars: ENDS,
    table: true,
    ...BOX,
    ...TEN,
    tooltip: { mode: 'nearest', interval: WORDS },
  });
  hover(nearest, 25, 80);
  expect(tipRows(nearest)).toEqual(['p · v: 5 [4 to 6]']);
  hover(nearest, 200, 200);
  groupOf(nearest).focus();
  await keys('{Home}');
  expect(said(nearest).join(' ')).toContain('p · v: 5 [4 to 6]');
  (document.activeElement as HTMLElement).blur();
  viewData(nearest).click();
  expect(dataOf(nearest)!.head).toEqual(['c', 'v', 'min', 'max']);

  const dots = host();
  scatterChart(dots, {
    data: [{ x: 5, m: 5, lo: 4, hi: 6 }],
    x: 'x',
    y: 'm',
    errorBars: ENDS,
    table: true,
    ...BOX,
    ...TEN,
    xAxis: { domain: [0, 10] },
    tooltip: { interval: WORDS },
  });
  hover(dots, 50, 50);
  expect(tipRows(dots)).toEqual(['m: 5, 5 [4 to 6]']);
  hover(dots, 200, 200);
  viewData(dots).click();
  expect(dataOf(dots)).toMatchObject({ head: ['x', 'm', 'min', 'max'], body: [['5', '5', '4', '6']] });

  const lying = host();
  scatterChart(lying, {
    data: [{ s: 'A', est: 2, lo: 1, hi: 3 }],
    x: 'est',
    y: 's',
    errorBars: ENDS,
    ...BOX,
    xAxis: { domain: [0, 10] },
    tooltip: { interval: WORDS },
  });
  hover(lying, 20, 50);
  expect(tipRows(lying)).toEqual(['s: 2 [1 to 3], A']);
});

test('tooltip interval: low and high of one word head two columns of the nearest table, each with its end', () => {
  const el = host();
  scatterChart(el, {
    data: [{ x: 5, m: 5, lo: 4, hi: 6 }],
    x: 'x',
    y: 'm',
    errorBars: ENDS,
    table: true,
    ...BOX,
    ...TEN,
    tooltip: { interval: { low: 'end', high: 'end' } },
  });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({ head: ['x', 'm', 'end', 'end'], body: [['5', '5', '4', '6']] });
});

test("tooltip missing in mode nearest: a radar's spoke and a scatter's row with no value take it, null writing an empty value", () => {
  const ring = ['N', 'E', 'S', 'W'].map(feature => ({ feature, a: feature === 'E' ? 1 : null }));
  for (const [missing, shown] of [
    [undefined, '–'],
    ['n/a', 'n/a'],
    ['', ''],
    [null, ''],
  ] as const) {
    const radar = host();
    radarChart(radar, { ...BOX, max: 1, legend: false, data: ring, tooltip: { missing } });
    hover(radar, 45, 55);
    expect(tipRows(radar)).toEqual([`W · a: ${shown}`]);

    const dots = host();
    scatterChart(dots, {
      data: [{ x: 5, mean: null, low: 1, high: 9 }],
      x: 'x',
      y: 'mean',
      errorBars: SPREAD,
      ...BOX,
      ...TEN,
      xAxis: { domain: [0, 10] },
      tooltip: { missing },
    });
    hover(dots, 50, 50);
    expect(tipRows(dots)).toEqual([`mean: 5, ${shown}`]);
  }
});

test('tooltip interval and missing: an update() of either alone rewrites the box at rest, the live region and the open table, and keeps the chart', async () => {
  const { el, chart } = lineSpans();
  const { chart: core } = chart;
  const spy = vi.spyOn(core, 'update');
  hover(el, 50, 50);
  viewData(el).click();
  chart.update({ tooltip: { interval: WORDS } });
  expect(tipRows(el)).toEqual(['2', 'v: – [5 to 8]']);
  expect(dataOf(el)!.head).toEqual(['t', 'v', 'min', 'max']);
  chart.update({ tooltip: { interval: WORDS, missing: 'none' } });
  expect(tipRows(el)).toEqual(['2', 'v: none [5 to 8]']);
  expect(dataOf(el)!.body[2]).toEqual(['2', 'none', '5', '8']);
  chart.update({ tooltip: true });
  expect(tipRows(el)).toEqual(['2', 'v: – (5 – 8)']);
  expect(dataOf(el)!.head).toEqual(['t', 'v', 'low', 'high']);
  expect(chart.chart).toBe(core);
  expect(spy).not.toHaveBeenCalled();
  viewData(el).click();
  groupOf(el).focus();
  await keys('{Home}');
  chart.update({ tooltip: { interval: { to: ' to ' } } });
  expect(said(el)).toEqual(['0', 'v: 2 (1 to 3)']);
});

test('a wrong tooltip interval throws at build and at update(), and the chart before the update stays', () => {
  const message = 'tooltip: interval takes { open, to, close, low, high } as strings';
  const spec = (interval: unknown) => () =>
    lineChart.spec({
      data: LINE_SPANS,
      x: 't',
      y: 'v',
      errorBars: ENDS,
      tooltip: { interval: interval as never },
    });
  for (const wrong of ['x', 1, [], [' to '], { to: 1 }, { from: ' (' }, { toString: 'x' }])
    expect(spec(wrong)).toThrow(`lineChart: ${message}`);
  for (const fine of [
    undefined,
    null,
    {},
    { to: undefined },
    { to: null },
    { open: '', to: '', close: '', low: '', high: '' },
  ])
    expect(spec(fine)).not.toThrow();
  expect(() => pieChart.spec({ data: [1], tooltip: { interval: { to: 1 } } as never })).toThrow(
    `pieChart: ${message}`,
  );
  const { el, chart } = lineSpans();
  const { chart: core } = chart;
  expect(() => chart.update({ tooltip: { interval: { low: 0 } as never } })).toThrow(`lineChart: ${message}`);
  expect(chart.chart).toBe(core);
  hover(el, 25, 50);
  expect(tipRows(el)).toEqual(['1', 'v: 4 (3 – 5)']);
});

test('types: errorBars check field names, and alpha and ring are for scatter', () => {
  const cols = { t: [1], v: [1], lo: [1], hi: [1], note: ['a'] };
  lineChart.spec({
    data: cols,
    x: 't',
    y: 'v',
    series: 'note',
    errorBars: { low: 'lo', high: 'hi', cap: 0 },
  });
  barChart.spec({ data: spans, y: 'mean', errorBars: { low: d => d.low, high: 'high', width: 2 } });
  lineChart.spec({ errorBars: { low: 'anything', high: 'anything' } });
  const wrong = () => {
    // @ts-expect-error not a field of the rows
    lineChart.spec({ data: spans, errorBars: { low: 'nope', high: 'high' } });
    // @ts-expect-error a text field is not an end
    barChart.spec({ data: spans, errorBars: { low: 'low', high: 'dose' } });
    // @ts-expect-error a list is not an end
    scatterChart.spec({ data: spans, errorBars: { low: ['low'], high: 'high' } });
    // @ts-expect-error both ends are needed
    scatterChart.spec({ data: spans, errorBars: { low: 'low' } });
    // @ts-expect-error not a column
    lineChart.spec({ data: cols, errorBars: { low: 'nope', high: 'hi' } });
    // @ts-expect-error numbers have no fields to name
    lineChart.spec({ data: [1, 2], errorBars: { low: 'value', high: 'value' } });
    // @ts-expect-error an area chart has no error bars
    areaChart.spec({ data: spans, errorBars: { low: 'low', high: 'high' } });
    // @ts-expect-error a line has no ring
    lineChart.spec({ data: spans, ring: 2 });
    // @ts-expect-error bars have no alpha
    barChart.spec({ data: spans, alpha: 0.5 });
  };
  expect(wrong).toBeTypeOf('function');
});
const axesOf = (o: Options) => o.marks.map(m => [m.label, m.yAxis ?? 'y']);

test('y2 adds series on a right-hand axis with its own settings, and its fields are not guessed for y', () => {
  for (const chart of [lineChart, areaChart, barChart, scatterChart]) {
    const spec = chart.spec({ data: BOTH, y: 'sun', y2: 'rain', y2Axis: { step: 10 }, colors: [RED, BLUE] });
    expect(axesOf(spec)).toEqual([
      ['sun', 'y'],
      ['rain', 'y2'],
    ]);
    expect(spec.marks.map(m => m.color)).toEqual([RED, BLUE]);
    expect(spec.y).toMatchObject({ label: 'sun', domain: 'nice' });
    expect(spec.y2).toEqual(ticked({ label: 'rain', title: false, domain: 'nice' }, { step: 10 }));
    expect(chart.spec({ data: BOTH, y: 'sun', y2Axis: { step: 10 } })).not.toHaveProperty('y2');
    expect(chart.spec({ data: BOTH, y: 'sun', y2: [] })).not.toHaveProperty('y2');
    expect(axesOf(chart.spec({ data: BOTH, y: 'sun', y2: ['rain', 'wind'] }))).toEqual([
      ['sun', 'y'],
      ['rain', 'y2'],
      ['wind', 'y2'],
    ]);
  }
  expect(axesOf(lineChart.spec({ data: BOTH, y2: 'rain' }))).toEqual([
    ['sun', 'y'],
    ['wind', 'y'],
    ['rain', 'y2'],
  ]);
  const rain = { field: 'rain', label: 'Rain' } as const;
  expect(axesOf(lineChart.spec({ data: BOTH, y2: rain }))).toEqual([
    ['sun', 'y'],
    ['wind', 'y'],
    ['Rain', 'y2'],
  ]);
  expect(axesOf(scatterChart.spec({ data: BOTH, y2: rain }))).toEqual([
    ['sun', 'y'],
    ['Rain', 'y2'],
  ]);
  const noted = BOTH.map(d => ({ ...d, note: 'a' }));
  expect(axesOf(lineChart.spec({ data: noted, y: 'sun', y2: 'rain' }))).toEqual([
    ['sun', 'y'],
    ['rain', 'y2'],
  ]);
  const two = lineChart.spec({ data: BOTH, y: d => d.sun, y2: [d => d.rain, 'wind'] });
  expect(axesOf(two)).toEqual([
    ['y1', 'y'],
    ['y2', 'y2'],
    ['wind', 'y2'],
  ]);
  expect([(two.y as { label?: string }).label, two.y2!.label]).toEqual(['', '']);
  const el = host();
  lineChart(el, { data: BOTH, y: 'sun', y2: 'rain', y2Axis: { label: 'mm' }, width: 300, height: 200 });
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['sun', 'rain']);
  expect(el.textContent).toContain('mm');
});

test('an accessor beside y2 is named apart from the columns y1 and y2', () => {
  const data = [{ x: 1, y1: 2, y2: 3 }];
  expect(axesOf(lineChart.spec({ data, x: 'x', y: d => d.y2, y2: 'y1' }))).toEqual([
    ['y2', 'y'],
    ['y1', 'y2'],
  ]);
  expect(axesOf(lineChart.spec({ data, x: 'x', y: 'y2', y2: d => d.y1 }))).toEqual([
    ['y2', 'y'],
    ['y3', 'y2'],
  ]);
  expect(axesOf(lineChart.spec({ data, x: 'x', y: [d => d.y2, d => d.x], y2: 'y1' }))).toEqual([
    ['y2', 'y'],
    ['y3', 'y'],
    ['y1', 'y2'],
  ]);
});

test('y2 errors name the chart, the fields and the props', () => {
  const bad = (props: object) => () => lineChart.spec({ data: BOTH, ...props } as never);
  expect(bad({ y: 'sun', y2: 'date' })).toThrow(/^lineChart: y2 "date" is time, not numbers/);
  expect(bad({ y: 'sun', y2: 'nope' })).toThrow(/no field "nope".*Pass y2 as one of these fields/);
  expect(bad({ y: 'sun', y2: () => 'a' })).toThrow(/the accessor y2 is text/);
  expect(bad({ y: ['sun', 'rain'], y2: 'rain' })).toThrow(/"rain" is named in both y and y2/);
  expect(() => areaChart.spec({ data: BOTH, y: 'sun', y2: ['rain', 'rain'], stack: true })).toThrow(
    /^areaChart: "rain" is named twice in y2.*Pass it once\.$/,
  );
  expect(bad({ y2: ['sun', 'rain', 'wind'] })).toThrow(/no field of numbers for y\./);
  expect(bad({ y: 'sun', y2: 'rain', series: 'wind' })).toThrow(/series and y2 do not go together/);
  expect(bad({ y: 'sun', y2: 'rain', errorBars: { low: 'wind', high: 'wind' } })).toThrow(
    /errorBars and y2 do not go together/,
  );
  expect(() => scatterChart.spec({ data: BOTH, y: 'sun', y2: 'rain', series: 'wind' })).toThrow(
    /^scatterChart: series and y2/,
  );
  const stacked = { y: 'sun', y2: 'rain', stack: true } as const;
  expect(() => barChart.spec({ data: BOTH, ...stacked })).toThrow(
    /^barChart: stack does not apply to bars on both y and y2\. Leave out stack or y2\.$/,
  );
  expect(() => barChart.spec({ data: null, y2: 'rain', stack: true })).not.toThrow();
  expect(lineChart.spec({ data: null, y2: 'rain' }).y2).toMatchObject({ label: 'rain' });
});

test('bars on both axes stand side by side, and areas stack within their axis only', () => {
  const box = { ...BOX, legend: false, colors: [RED, BLUE] };
  const bars = host();
  barChart(bars, {
    data: [{ name: 'a', p: 1, q: 30 }],
    y: 'p',
    y2: 'q',
    ...box,
    yAxis: { domain: [0, 4] },
    y2Axis: { domain: [0, 40] },
  });
  expect(tallShare(bars, 30, RED)).toBeCloseTo(0.25, 1);
  expect(tallShare(bars, 30, BLUE)).toBe(0);
  expect(tallShare(bars, 70, BLUE)).toBeCloseTo(0.75, 1);
  expect(tallShare(bars, 70, RED)).toBe(0);

  const areas = host();
  areaChart(areas, {
    data: days(5, () => ({ a: 1, b: 2, c: 10 })),
    y: ['a', 'b'],
    y2: 'c',
    stack: true,
    ...box,
    yAxis: { domain: [0, 4] },
    y2Axis: { domain: [0, 40] },
  });
  const filled = (y: number) => pixel(areas, 50, y)[3]! > 0;
  expect([20, 30, 60, 90].map(filled)).toEqual([false, true, true, true]);
  // The area on y2 is see-through, so the stack on y shows under it.
  expect(pixel(areas, 50, 90)).not.toEqual(pixel(areas, 50, 60));
  expect(areaChart.spec({ data: BOTH, y: 'sun', y2: 'rain', stack: true }).marks.map(m => m.options)).toEqual(
    [0, 1].map(() => expect.objectContaining({ stack: 'stack', alpha: 0.5 })),
  );
});

test('the tooltip gives each value in the format of its axis and follows a new y2 format', () => {
  const formats = {
    yAxis: { domain: [0, 4] as [number, number], format: (v: number) => `${v} h` },
    y2Axis: { domain: [0, 40] as [number, number], format: (v: number) => `${v} mm` },
  };
  const lines = host();
  const c = lineChart(lines, { data: BOTH, y: 'sun', y2: 'rain', ...BOX, legend: false, ...formats });
  hover(lines, 50, 50);
  expect(tipRows(lines)).toEqual(['Jan 2, 2024', 'sun: 2 h', 'rain: 20 mm']);
  const { chart } = c;
  c.update({ y2Axis: { ...formats.y2Axis, format: v => `${v / 10} cm` } });
  expect(c.chart).toBe(chart);
  hover(lines, 50, 50);
  expect(tipRows(lines)).toEqual(['Jan 2, 2024', 'sun: 2 h', 'rain: 2 cm']);

  const bars = host();
  const data = [{ name: 'a', p: 2, q: 30 }];
  barChart(bars, { data, y: 'p', y2: 'q', ...BOX, legend: false, ...formats });
  hover(bars, 30, 90);
  expect(tipRows(bars)).toEqual(['a', 'p: 2 h', 'q: 30 mm']);
  hover(bars, 70, 90);
  expect(tipRows(bars)).toEqual(['a', 'p: 2 h', 'q: 30 mm']);

  const points = host();
  scatterChart(points, {
    data: [{ x: 5, p: 2, q: 30 }],
    x: 'x',
    y: 'p',
    y2: 'q',
    ...BOX,
    legend: false,
    xAxis: { domain: [0, 10] },
    ...formats,
  });
  hover(points, 50, 50);
  expect(tipRows(points)).toEqual(['p: 5, 2 h']);
  hover(points, 50, 25);
  expect(tipRows(points)).toEqual(['q: 5, 30 mm']);
});

test('y2 identity: an equal copy sends nothing, and a field moved between the axes moves', () => {
  const props = () => ({ data: BOTH, y: ['sun'] as const, y2: ['rain'] as const, y2Axis: { step: 10 } });
  const el = host();
  const c = lineChart(el, { ...BOX, ...props() });
  const update = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(update).not.toHaveBeenCalled();
  const fresh = (p: LineChartProps<typeof BOTH>) => {
    const one = host();
    lineChart(one, { ...BOX, ...p });
    return drawn(one);
  };
  c.update({ y: ['sun', 'rain'], y2: undefined, y2Axis: undefined });
  expect(drawn(el)).toBe(fresh({ data: BOTH, y: ['sun', 'rain'] }));
  c.update(props());
  expect(drawn(el)).toBe(fresh(props()));
});

test('a recreation carries a zoomed y2 window, and one fitted to the x window refits', async () => {
  const wide = (k: number) => days(9, i => ({ a: i, b: k * i * i }));
  const base = { y: 'a', y2: 'b', ...BOX, legend: false } as const;
  const onViewChange = vi.fn();
  const el = host();
  const c = lineChart(el, { data: wide(1), ...base, zoom: { axes: 'xy' }, onViewChange });
  await zoomIn(el);
  const zoomed = drawn(el);
  const view = onViewChange.mock.calls.at(-1)![0];
  expect(view.y2).toHaveLength(2);
  const { chart } = c;
  c.update({ zoom: true });
  expect(c.chart).not.toBe(chart);
  expect(drawn(el)).toBe(zoomed);
  const other = host();
  lineChart(other, { data: wide(1), ...base, view: { x: view.x, y: view.y } });
  expect(drawn(other)).not.toBe(zoomed);

  const fit = { ...base, y2Axis: { fit: 'window' as const } };
  const fitted = host();
  const f = lineChart(fitted, { data: wide(1), ...fit, zoom: true, onViewChange });
  await zoomIn(fitted);
  const { x, y2 } = onViewChange.mock.calls.at(-1)![0];
  expect(y2).toBeUndefined();
  f.update({ zoom: { axes: 'x' } });
  f.update({ data: wide(3.3) });
  const fresh = host();
  lineChart(fresh, { data: wide(3.3), ...fit, view: { x } });
  expect(drawn(fitted)).toBe(drawn(fresh));
});

test('types: y2 takes number fields of rows and columns', () => {
  const cols = { t: [1], v: [1], w: [1], note: ['a'] };
  lineChart.spec({ data: cols, x: 't', y: 'v', y2: ['w'], y2Axis: { format: String, fit: 'window' } });
  scatterChart.spec({ data: BOTH, y: 'sun', y2: ['rain', d => d.wind] });
  areaChart.spec({ y2: 'anything', y2Axis: { label: 'mm' } });
  const wrong = () => {
    // @ts-expect-error not a field of the rows
    lineChart.spec({ data: BOTH, y2: 'nope' });
    // @ts-expect-error a text field is not drawn
    barChart.spec({ data: BOTH, y2: 'date' });
    // @ts-expect-error not a column of numbers
    areaChart.spec({ data: cols, y2: ['w', 'note'] });
    // @ts-expect-error numbers have no fields to name
    lineChart.spec({ data: [1, 2], y2: 'value' });
    // @ts-expect-error pairs have no second axis
    scatterChart.spec({ data: [[0, 1]], y2Axis: { label: 'mm' } });
    // @ts-expect-error y2Axis takes what yAxis takes
    lineChart.spec({ data: BOTH, y2: 'rain', y2Axis: { unit: 'day' } });
  };
  expect(wrong).toBeTypeOf('function');
});

const GROWTH = [
  { week: 1, users: 100, other: 10, low: 10, high: 1000 },
  { week: 2, users: 0, other: -1, low: 0, high: 10 },
  { week: 3, users: 1000, other: 1, low: 100, high: 10000 },
];

test("yAxis.scale 'log' draws through the core's log axis, with a gap at or below zero", () => {
  const format = (v: number) => `${v} users`;
  const spec = lineChart.spec({
    data: GROWTH,
    x: 'week',
    y: 'users',
    yAxis: { ...LOG, format, domain: [1, 1e4] },
  });
  expect(spec.y).toMatchObject({ base: 10, label: 'users', domain: [0, 4], format });
  expect(numbers(optionsOf(spec.marks[0]!).y)).toEqual([2, Number.NaN, 3]);
  expect(numbers(optionsOf(spec.marks[0]!).x)).toEqual([1, 2, 3]);
  expect(lineChart.spec({ data: GROWTH, y: 'users', yAxis: { scale: 'linear' } }).y).toEqual(
    lineChart.spec({ data: GROWTH, y: 'users' }).y,
  );

  for (const chart of [lineChart, scatterChart]) {
    const two = chart.spec({ data: GROWTH, x: 'week', y: 'users', y2: 'other', y2Axis: LOG });
    expect(two.y).not.toHaveProperty('base');
    expect(two.y2).toMatchObject({ base: 10, domain: 'nice' });
    expect(two.marks.map(m => numbers(optionsOf(m).y))).toEqual([
      [100, 0, 1000],
      [1, Number.NaN, 0],
    ]);
  }

  const el = host();
  const box = { ...BOX, legend: false, xAxis: { domain: [0, 4] as [number, number] } };
  const c = scatterChart(el, {
    data: GROWTH,
    x: 'week',
    y: 'users',
    ...box,
    yAxis: { ...LOG, format, domain: [1, 1e4] },
  });
  hover(el, 25, 50);
  expect(tipRows(el)).toEqual(['users: 1, 100 users']);
  c.update({ yAxis: { format, domain: [0, 200] } });
  hover(el, 25, 50);
  expect(tipRows(el)).toEqual(['users: 1, 100 users']);
  expect(tipOf(el)()).toBe(true);

  const twenty = {
    data: [
      { week: 1, users: 1, other: 20 },
      { week: 2, users: 20, other: 20 },
      { week: 3, users: 1, other: 20 },
    ],
    x: 'week',
    y: 'users',
    y2: 'other',
    ...box,
    yAxis: { ...LOG, format, domain: [1, 400] as [number, number] },
    y2Axis: { ...LOG, format, domain: [20, 2000] as [number, number] },
  } as const;
  const dotted = host();
  scatterChart(dotted, twenty);
  hover(dotted, 50, 50);
  expect(tipRows(dotted)).toEqual(['users: 2, 20 users']);
  const lined = host();
  lineChart(lined, twenty);
  hover(lined, 50, 50);
  expect(tipRows(lined)).toEqual(['2', 'users: 20 users', 'other: 20 users']);

  const precise = {
    ...twenty,
    data: [
      { week: 1, users: 20, other: 20 },
      { week: 2, users: 1.0000000000001, other: 20.000000000001 },
      { week: 2.5, users: 1.0000000000002, other: 21 },
      { week: 3, users: 20, other: 22 },
    ],
  } as const;
  const point = host();
  scatterChart(point, precise);
  hover(point, 50, 97);
  expect(tipRows(point)).toEqual(['users: 2, 1.0000000000001 users']);
  const exact = host();
  const path = lineChart(exact, precise);
  hover(exact, 50, 50);
  expect(tipRows(exact)).toEqual(['2', 'users: 1.0000000000001 users', 'other: 20.000000000001 users']);
  path.update({ curve: 'step' });
  hover(exact, internalsOf(path).xPx(2.5), 50);
  expect(tipRows(exact)!.slice(1)).toEqual(['users: 1.0000000000002 users', 'other: 21 users']);
});

test('a log scale throws on areas and bars, with a step, and with a domain that is not above zero', () => {
  const bad = (chart: typeof areaChart | typeof barChart, props: object) => () =>
    chart.spec({ data: GROWTH, x: 'week', y: 'users', ...props } as never);
  expect(bad(areaChart, { yAxis: LOG })).toThrow(/^areaChart: yAxis.scale 'log' does not apply/);
  expect(bad(barChart, { yAxis: LOG })).toThrow(/^barChart: yAxis.scale 'log' does not apply/);
  expect(bad(barChart, { y2: 'other', y2Axis: LOG })).toThrow(/^barChart: y2Axis.scale 'log'/);
  expect(() => lineChart.spec({ data: GROWTH, yAxis: { ...LOG, step: 10 } })).toThrow(
    /^lineChart: yAxis.step does not apply to a log scale/,
  );
  expect(() => scatterChart.spec({ data: GROWTH, y2: 'other', y2Axis: { ...LOG, step: 10 } })).toThrow(
    /^scatterChart: y2Axis.step/,
  );
  for (const domain of [
    [0, 10],
    [1, Infinity],
  ] as [number, number][])
    expect(() => lineChart.spec({ data: GROWTH, yAxis: { ...LOG, domain } })).toThrow(
      /^lineChart: yAxis.domain must be above zero/,
    );
});

test('a y rule, a y zone and error bars on a log axis land at the logarithm of their values', () => {
  const { marks } = lineChart.spec({
    data: GROWTH,
    x: 'week',
    y: 'users',
    errorBars: SPREAD,
    yAxis: LOG,
    rules: [{ y: 1000 }, { x: 2 }, { y: 0 }],
    zones: [{ y: [10, 100] }, { x: [1, 2] }, { y: [0, 100] }],
  });
  const [band, along, open, errors, , up, across, none] = marks.map(
    m => m.options as Record<string, number & Col>,
  );
  expect([band!.y1, band!.y2]).toEqual([1, 2]);
  expect([along!.x1, along!.x2]).toEqual([1, 2]);
  expect([open!.y1, open!.y2]).toEqual([-Infinity, 2]);
  expect([numbers(errors!.y1!), numbers(errors!.y2!)]).toEqual([
    [1, Number.NaN, 2],
    [3, 1, 4],
  ]);
  expect([up!.y, across!.x, none!.y]).toEqual([3, 2, Number.NaN]);

  const el = host();
  lineChart(el, {
    data: GROWTH,
    x: 'week',
    y: 'users',
    ...BOX,
    yAxis: { ...LOG, domain: [1, 100] },
    zones: [{ y: [0, 10], color: PURE }],
  });
  expect([pixel(el, 50, 25)[3], pixel(el, 50, 75)[3]! > 0]).toEqual([0, true]);
});

test('rules and zones are marks with keys, zones under the data and rules over it, in no legend and no guess', () => {
  for (const chart of [lineChart, areaChart, barChart, scatterChart]) {
    const props = {
      data: BOTH,
      y: 'sun',
      y2: 'rain',
      rules: [
        { y: 2, text: 'two', dash: true, color: RED },
        { y: 1, text: undefined },
      ],
      zones: [{ y: [1, 2], text: 'between', color: BLUE }, { y: [2, 1] }],
    } as const;
    const spec = chart.spec(props);
    const plain = chart.spec({ data: BOTH, y: 'sun', y2: 'rain' });
    expect(spec.marks.map(m => m.key)).toEqual([
      'zone:0',
      'zone:1',
      ...plain.marks.map(m => m.key),
      'rule:0',
      'rule:1',
    ]);
    expect(spec.marks.slice(2, 4).map(m => m.options)).toEqual(plain.marks.map(m => m.options));
    expect(spec.marks.map(m => m.type).filter(t => t === 'zone' || t === 'rule')).toHaveLength(4);
    expect(spec.marks.filter(m => m.label).map(m => m.label)).toEqual(['sun', 'rain']);
    expect(spec.marks[4]!.options).toEqual({ key: 'rule:0', y: 2, text: 'two', dash: true, color: RED });
    expect(spec.marks[5]!.options).toEqual({ key: 'rule:1', y: 1, color: light.text });
    expect(spec.marks[0]!.options).toEqual({ key: 'zone:0', y1: 1, y2: 2, text: 'between', color: BLUE });
    expect(spec.marks[1]!.options).toEqual({ key: 'zone:1', y1: 2, y2: 1, color: light.muted });
    expect(chart.spec({ ...props, theme: 'dark' }).marks[5]!.color).toBe(dark.text);
    expect(chart.spec({ ...props, data: null }).marks).toHaveLength(4);
    expect(() => chart.spec({ data: BOTH, y: 'sun', rules: [{ text: 'x' }] } as never)).toThrow(
      /^\w+Chart: rules\[0\] takes x, y or y2$/,
    );
    expect(() => chart.spec({ data: BOTH, y: 'sun', zones: [{ text: 'x' }] } as never)).toThrow(
      /^\w+Chart: zones\[0\] takes x, y or y2$/,
    );
  }
  const one = host();
  lineChart(one, { data: days(3, i => ({ v: i })), width: 300, height: 200, rules: [{ y: 1, text: 'one' }] });
  expect(entriesOf(one)).toEqual([]);
  expect(one.textContent).toContain('one');
});

type Drawn2 = (el: HTMLElement, props: object) => { update(p: object): void; destroy(): void };
const SECONDS: [string, Drawn2 & { spec(p: object): Options }, object][] = [
  ['lineChart', lineChart as never, { y: 'sun', y2: 'rain' }],
  ['areaChart', areaChart as never, { y: 'sun', y2: 'rain' }],
  ['barChart', barChart as never, { y: 'sun', y2: 'rain' }],
  ['scatterChart', scatterChart as never, { y: 'sun', y2: 'rain' }],
  ['comboChart y2Lines', comboChart as never, { x: 'date', lines: 'sun', y2Lines: 'rain' }],
  ['comboChart y2Bars', comboChart as never, { x: 'date', lines: 'sun', y2Bars: 'rain' }],
];

test('the easy rules take dash, width and a text object, and throw what rule() throws with the chart name and index, at build, on update and with no data', () => {
  const text = { value: 'two', align: 'start', color: RED } as const;
  for (const chart of [lineChart, areaChart, barChart, scatterChart]) {
    const spec = chart.spec({ data: BOTH, y: 'sun', rules: [{ y: 2, dash: [2, 4], width: 2, text }] });
    expect(spec.marks.at(-1)!.options).toEqual({
      key: 'rule:0',
      y: 2,
      dash: [2, 4],
      width: 2,
      text,
      color: light.text,
    });
    const stray = chart.spec({ data: BOTH, y: 'sun', rules: [{ y: 2, yAxis: 'y2', other: 1 } as never] });
    expect(stray.marks.at(-1)!.options).toEqual({ key: 'rule:0', y: 2, color: light.text });
  }
  const lengths = 'dash takes lengths of 0 or more, not all 0';
  const wrong = [
    [{ y: 1, dashed: true }, 'rules[1] takes dash, not dashed'],
    [{ y: 1, dash: [] }, `rules[1].${lengths}`],
    [{ y: 1, dash: [0, 0] }, `rules[1].${lengths}`],
    [{ y: 1, dash: false }, `rules[1].${lengths}`],
    [{ y: 1, width: 0 }, 'rules[1].width takes a number above 0'],
    [
      { y: 1, text: { value: 'a', verticalAlign: 'top' } },
      'rules[1].text takes a string or { value, align, color }',
    ],
    [{ y: 1, text: { value: 'a', color: 1 } }, 'rules[1].text takes a string or { value, align, color }'],
    [{ y: 1, text: { value: 'a', align: 'left' } }, "rules[1].text.align takes 'start', 'center' or 'end'"],
  ] as const;
  for (const [given, message] of wrong)
    for (const [name, chart, fields] of SECONDS) {
      const rules = [{ y: 2 }, given];
      const at = `${name} ${JSON.stringify(given)}`;
      const said = name.split(' ')[0] + ': ' + message;
      expect(() => chart.spec({ data: BOTH, ...fields, rules }), at).toThrow(said);
      expect(() => chart.spec({ data: [], ...fields, rules }), at).toThrow(said);
      const el = host();
      const drawn = chart(el, {
        ...BOX,
        data: BOTH,
        ...fields,
        rules: [{ y2: 15, color: PURE, dash: true }],
      });
      const before = ruleOf(el, PURE);
      expect(() => drawn.update({ rules }), at).toThrow(said);
      expect(ruleOf(el, PURE), at).toEqual(before);
      drawn.destroy();
    }
});

test('the easy zones take hatch and a text object, and throw what zone() throws with the chart name and index, at build, on update and with no data', () => {
  const text = { value: 'low', align: 'end', verticalAlign: 'bottom', color: RED } as const;
  for (const chart of [lineChart, areaChart, barChart, scatterChart]) {
    const spec = chart.spec({ data: BOTH, y: 'sun', zones: [{ y: [1, 2], hatch: { angle: -45 }, text }] });
    expect(spec.marks[0]!.options).toEqual({
      key: 'zone:0',
      y1: 1,
      y2: 2,
      hatch: { angle: -45 },
      text,
      color: light.muted,
    });
    const stray = chart.spec({ data: BOTH, y: 'sun', zones: [{ y: [1, 2], alpha: 1 } as never] });
    expect(stray.marks[0]!.options).toEqual({ key: 'zone:0', y1: 1, y2: 2, color: light.muted });
  }
  const wrong = [
    [{ y: [0, 1], hatch: false }, 'zones[1].hatch takes true or { angle, gap, width }'],
    [{ y: [0, 1], hatch: { spacing: 4 } }, 'zones[1].hatch takes true or { angle, gap, width }'],
    [{ y: [0, 1], hatch: { angle: 91 } }, 'zones[1].hatch.angle takes -90 to 90'],
    [{ y: [0, 1], hatch: { gap: 0 } }, 'zones[1].hatch.gap and hatch.width take a number above 0'],
    [{ y: [0, 1], hatch: { width: -1 } }, 'zones[1].hatch.gap and hatch.width take a number above 0'],
    [
      { y: [0, 1], text: { value: 'a', side: 'left' } },
      'zones[1].text takes a string or { value, align, verticalAlign, color }',
    ],
    [
      { y: [0, 1], text: { value: 'a', align: 'left' } },
      "zones[1].text.align takes 'start', 'center' or 'end'",
    ],
    [
      { y: [0, 1], text: { value: 'a', verticalAlign: 'center' } },
      "zones[1].text.verticalAlign takes 'top', 'middle' or 'bottom'",
    ],
  ] as const;
  for (const [given, message] of wrong)
    for (const [name, chart, fields] of SECONDS) {
      const zones = [{ y: [0, 1] }, given];
      const at = `${name} ${JSON.stringify(given)}`;
      const said = name.split(' ')[0] + ': ' + message;
      expect(() => chart.spec({ data: BOTH, ...fields, zones }), at).toThrow(said);
      expect(() => chart.spec({ data: [], ...fields, zones }), at).toThrow(said);
      const el = host();
      const drawn = chart(el, {
        ...BOX,
        data: BOTH,
        ...fields,
        zones: [{ y2: [0, 100], color: PURE, alpha: 1 }],
      });
      const before = pixel(el, 50, 50);
      expect(() => drawn.update({ zones }), at).toThrow(said);
      expect(() => drawn.update({ data: [], zones }), at).toThrow(said);
      expect(pixel(el, 50, 50), at).toEqual(before);
      drawn.destroy();
    }
});

test('the easy rules and zones write nothing for a falsy text, as on 0.17, at build, on update and with no data', () => {
  for (const text of ['', null, false, 0, Number.NaN])
    for (const [name, chart, fields] of SECONDS) {
      const at = `${name} ${String(text)}`;
      const marked = { rules: [{ y: 2, text }], zones: [{ y: [0, 1], text }] };
      expect(() => chart.spec({ data: BOTH, ...fields, ...marked }), at).not.toThrow();
      expect(() => chart.spec({ data: [], ...fields, ...marked }), at).not.toThrow();
      const [plain, el] = [host(), host()];
      chart(plain, { ...BOX, data: BOTH, ...fields, rules: [{ y: 2 }], zones: [{ y: [0, 1] }] });
      const drawn = chart(el, { ...BOX, data: BOTH, ...fields, ...marked });
      expect(el.textContent, at).toBe(plain.textContent);
      expect(() => drawn.update({ ...marked }), at).not.toThrow();
      expect(() => drawn.update({ data: [], ...marked }), at).not.toThrow();
      drawn.destroy();
    }
});

test("a hatched zone's lines stand apart from its fill on an easy chart in light and dark, at 45° and -45° side by side", () => {
  const rows = Array.from({ length: 11 }, (_, i) => ({ x: i, v: i }));
  for (const theme of ['light', 'dark'] as const) {
    let layout!: Layout;
    const drawn = (hatched: boolean) => {
      const el = host();
      lineChart(el, {
        ...BOX,
        width: 200,
        data: rows,
        x: 'x',
        y: 'v',
        theme,
        onLayout: l => (layout = l),
        zones: [
          { x: [1, 5], ...(hatched && { hatch: true }) },
          { x: [5, 9], ...(hatched && { hatch: { angle: -45 } }) },
        ],
      });
      return snapshot(el);
    };
    // The same chart with no hatch: the series line and the grid are in both, the hatch only in one.
    const [hatched, plain] = [drawn(true), drawn(false)];
    const [x0, x1, x2] = [1, 5, 9].map(v => layout.xPx!(v));
    for (const [from, to] of [
      [x0!, x1!],
      [x1!, x2!],
    ] as const) {
      // The canvas is filled with the theme's surface: its red is the grey seen.
      const apart: number[] = [];
      for (let x = Math.ceil(from) + 2; x < to - 2; x++)
        apart.push(Math.abs(hatched(x, 60)[0]! - plain(x, 60)[0]!));
      const at = `${theme} from ${from}`;
      expect(Math.max(...apart), at).toBeGreaterThan(20);
      expect(Math.min(...apart), at).toBeLessThanOrEqual(2);
    }
  }
});

test('a 2 px zero line on barChart through rules: [{ y: 0, width: 2 }], in the theme text colour, solid', () => {
  const el = host();
  barChart(el, { ...BOX, data: [{ c: 'a', v: 3 }], x: 'c', y: 'v', rules: [{ y: 0, width: 2 }] });
  const [zero, ...rest] = rulesOf(el);
  expect(rest).toEqual([]);
  const probe = document.body.appendChild(document.createElement('i'));
  probe.style.color = light.text;
  expect(zero).toMatchObject({ height: 2, color: getComputedStyle(probe).color });
  probe.remove();
  expect(zero!.runs).toHaveLength(1);
});

test('a { y2 } rule and zone stand on the second axis, keep text, dash and color, and widen no domain', () => {
  for (const [label, chart, fields] of SECONDS) {
    const props = { ...BOX, grid: false, data: BOTH, ...fields };
    const overlaid = {
      rules: [
        { y2: 15, text: 'fifteen', dash: true, color: PURE },
        { y: 2.5, color: BLUE },
      ],
      zones: [{ y2: [22, 28], text: 'wet', color: RED }],
    };
    const spec = chart.spec({ ...props, ...overlaid });
    const of = (type: string) => spec.marks.filter(m => m.type === type).map(m => [m.options, m.yAxis]);
    expect(of('rule'), label).toEqual([
      [{ key: 'rule:0', y: 15, text: 'fifteen', dash: true, color: PURE, yAxis: 'y2' }, 'y2'],
      [{ key: 'rule:1', y: 2.5, color: BLUE }, undefined],
    ]);
    expect(of('zone'), label).toEqual([
      [{ key: 'zone:0', y1: 22, y2: 28, text: 'wet', color: RED, yAxis: 'y2' }, 'y2'],
    ]);

    const onLayout = vi.fn();
    const el = host();
    const drawn = chart(el, { ...props, ...overlaid, onLayout });
    onTestFinished(() => drawn.destroy());
    const l = lastLayout(onLayout);
    // 15 on the left axis is far above the plot, so a rule drawn there would not be drawn at all.
    expect(l.yPx!(15), label).toBeLessThan(0);
    expect(Math.abs(ruleTop(el, PURE)!.top - l.yPx!(15, 'y2')), label).toBeLessThan(1);
    expect(ruleTop(el, PURE)!.dashed, label).toBe(true);
    expect(Math.abs(ruleTop(el, BLUE)!.top - l.yPx!(2.5)), label).toBeLessThan(1);
    expect(ruleTop(el, BLUE)!.dashed, label).toBe(false);

    const plain = vi.fn();
    chart(host(), { ...props, onLayout: plain });
    const far = vi.fn();
    chart(host(), { ...props, onLayout: far, rules: [{ y2: 1000 }], zones: [{ y2: [-500, 500] }] });
    const domains = (spy: typeof plain) => [lastLayout(spy).y!.domain, lastLayout(spy).y2!.domain];
    expect(domains(far), label).toEqual(domains(plain));
    expect(domains(onLayout), label).toEqual(domains(plain));
  }

  const el = host();
  const onLayout = vi.fn();
  lineChart(el, {
    ...BOX,
    grid: false,
    data: BOTH,
    y: 'sun',
    y2: 'rain',
    zones: [{ y2: [22, 28], color: RED }],
    onLayout,
  });
  const l = lastLayout(onLayout);
  // At x = 2 both lines run near their lowest value, far below the band.
  expect(pixel(el, 2, Math.round(l.yPx!(25, 'y2')))[3]).toBeGreaterThan(0);
  expect(pixel(el, 2, Math.round(l.yPx!(19, 'y2')))[3]).toBe(0);
});

/** The texts at the edges of the plot for rules off the axis, from the top down. */
const offEdge = (el: HTMLElement) =>
  [...el.querySelectorAll('div')]
    .filter(d => !d.children.length && /[→←↓↑]$/.test(d.textContent!))
    .sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
const edgeTexts = (el: HTMLElement) => offEdge(el).map(d => d.textContent);

const grabbing =
  (f: (c: Internals) => void): Feature =>
  c => ({ update: () => f(c), destroy() {} });

type OffCase = [name: string, props: object, domain: object, edge?: string[], chart?: unknown];
const OFF_ROWS = [1, 4, 9.3].map((v, x) => ({ x, v, w: v * 10 }));
const ROWS_OF = (...vs: number[]) => vs.map((v, x) => ({ x, v }));
test.each<OffCase>([
  ['none', {}, { y: [1, 10] }],
  ['one inside', { rules: [{ y: 9.8 }] }, { y: [1, 10] }],
  ['above', { rules: [{ y: 14 }] }, { y: [0, 14] }],
  ['below', { rules: [{ y: -5 }] }, { y: [-6, 10] }],
  [
    'both, of which the nearest alone fits',
    { rules: [{ y: -5 }, { y: 14, text: 'a' }] },
    { y: [0, 14] },
    ['-5 ↓'],
  ],
  [
    'far off on both sides, each side nearest first',
    { rules: [1100, -2000, 1000, -900].map(y => ({ y, text: 'at' })) },
    { y: [1, 10] },
    ['at 1,000 ↑', 'at 1,100 ↑', 'at -900 ↓', 'at -2,000 ↓'],
  ],
  [
    'a text that has the value',
    { rules: [{ y: 90, text: { value: '90 mm' } }] },
    { y: [1, 10] },
    ['90 mm ↑'],
  ],
  [
    'a text with digits of the value, which is not the value',
    {
      rules: [
        { y: 20, text: 'Limit for 2025' },
        { y: 25, text: '125' },
        { y: -9, text: 'Q-9 target' },
      ],
    },
    { y: [1, 10] },
    ['Limit for 2025 20 ↑', '125 25 ↑', 'Q-9 target -9 ↓'],
  ],
  [
    'a text that has the value as the format writes it',
    { rules: [{ y: 90, text: 'Up to 90 mm' }], yAxis: { format: (v: number) => `${v} mm` } },
    { y: [1, 10] },
    ['Up to 90 mm ↑'],
  ],
  [
    'below one, past two decimals',
    { data: ROWS_OF(0.0001, 0.0002), rules: [{ y: 0.001 }, { y: 0.002, text: 'Q0' }, { y: -0.0011 }] },
    { y: [0.0001, 0.0002] },
    ['0.001 ↑', 'Q0 0.002 ↑', '-0.0011 ↓'],
  ],
  [
    'below one and past a thousand in a locale',
    { data: ROWS_OF(0.0001, 0.0002), rules: [{ y: 0.001 }, { y: 1234.5678 }], locale: 'de' },
    { y: [0.0001, 0.0002] },
    ['0,001 ↑', '1.234,5678 ↑'],
  ],
  [
    'below one on a log axis',
    { data: ROWS_OF(0.1, 1), yAxis: LOG, rules: [{ y: 0.00001 }] },
    { y: [-1, 0] },
    ['0.00001 ↓'],
  ],
  ['a format', { rules: [{ y: 90 }], yAxis: { format: (v: number) => `${v}%` } }, { y: [1, 10] }, ['90% ↑']],
  ['neither finite nor missing', { rules: [{ y: Infinity }, { y: Number.NaN }] }, { y: [1, 10] }],
  ['exactly twice', { data: ROWS_OF(0, 10), rules: [{ y: 20 }] }, { y: [0, 20] }],
  ['past twice', { data: ROWS_OF(0, 10), rules: [{ y: 20.1 }] }, { y: [0, 10] }, ['20.1 ↑']],
  ['twice, in fractions', { data: ROWS_OF(0.2, 0.5), rules: [{ y: 0.8 }] }, { y: [0.2, 0.8] }],
  ['flat data', { data: ROWS_OF(10, 10), rules: [{ y: 18 }] }, { y: [4, 18] }],
  ['all zeros', { data: ROWS_OF(0, 0), rules: [{ y: 2 }, { y: 80 }] }, { y: [-1, 2] }, ['80 ↑']],
  ['a fraction over whole data', { data: ROWS_OF(0, 3), rules: [{ y: 3.5 }] }, { y: [0, 4] }],
  ['y2 alone', { y2: 'w', rules: [{ y2: 150 }] }, { y: [1, 10], y2: [0, 160] }],
  ['y2 far off', { y2: 'w', rules: [{ y2: 900 }] }, { y: [1, 10], y2: [10, 100] }, ['900 ↑']],
  ['a given end', { rules: [{ y: 14 }, { y: -5 }], yAxis: { domain: [0, 'nice'] } }, { y: [0, 10] }],
  ["'nice'", { rules: [{ y: 14 }], yAxis: { domain: 'nice' } }, { y: [1, 10] }],
  ["'data'", { rules: [{ y: 14 }], yAxis: { domain: 'data' } }, { y: [1, 9.3] }],
  ['a fixed domain', { rules: [{ y: 14 }], yAxis: { domain: [0, 12] } }, { y: [0, 12] }],
  ['a step', { rules: [{ y: 14 }], yAxis: { step: 3 } }, { y: [0, 15] }],
  ['listed ticks', { rules: [{ y: 14 }], yAxis: { ticks: [0, 5, 12] } }, { y: [0, 14] }],
  ['a hidden axis', { rules: [{ y: 14 }], yAxis: false }, { y: [0, 14] }],
  ['a sparkline', { rules: [{ y: 14 }], sparkline: true }, { y: [1, 9.3] }],
  ['a sparkline with its axis', { rules: [{ y: 90 }], sparkline: true, yAxis: {} }, { y: [1, 10] }],
  ['x', { rules: [{ x: 50 }] }, { x: [0, 2], y: [1, 10] }],
  [
    'a log axis, in log space',
    { data: ROWS_OF(1, 10), yAxis: LOG, rules: [{ y: 50 }, { y: 5000 }, { y: 0 }, { y: -1 }] },
    { y: [0, 2] },
    ['5,000 ↑'],
  ],
  [
    'lying bars',
    { data: ROWS_OF(30, 55), horizontal: true, rules: [{ x: 80 }, { x: 950 }, { x: 900 }, { x: -700 }] },
    { x: [0, 80] },
    ['-700 ←', '900 →', '950 →'],
    barChart,
  ],
  ['bars', { data: ROWS_OF(30, 55), rules: [{ y: 80, text: 'Target' }] }, { y: [0, 80] }, [], barChart],
  ['dots', { rules: [{ y: 14 }, { x: 50 }] }, { x: [0, 2], y: [0, 14] }, [], scatterChart],
  [
    'dots at a text y, whose numbers are slots',
    {
      data: [
        { x: 1, v: 'a' },
        { x: 2, v: 'b' },
      ],
      rules: [{ y: 9 }],
    },
    { x: [1, 2] },
    [],
    scatterChart,
  ],
  [
    "align: 'zero', on fractions",
    {
      x: 'x',
      y: undefined,
      lines: 'v',
      y2Bars: 'w',
      y2Axis: { align: 'zero' },
      rules: [{ y: 14 }, { y2: 150 }],
    },
    { y: [0, 10], y2: [0, 100] },
    ['14 ↑', '150 ↑'],
    comboChart,
  ],
  [
    "align: 'zero', on whole values",
    {
      data: [
        { x: 0, v: -2, w: -20 },
        { x: 1, v: 5, w: 50 },
      ],
      y2: 'w',
      y2Axis: { align: 'zero' },
      rules: [{ y: 9 }, { y2: -90 }],
    },
    { y: [-2, 5], y2: [-20, 50] },
    ['9 ↑', '-90 ↓'],
  ],
])('rules make room on an axis left to the chart: %s', (_, props, domain, edge = [], chart = lineChart) => {
  const el = host();
  const draw = chart as typeof lineChart;
  const all = { ...BOX, width: 400, height: 240, data: OFF_ROWS, x: 'x', y: 'v', ...props } as never;
  const shown = internalsOf(draw(el, all)).domain();
  expect(shown).toMatchObject(domain);
  expect(edgeTexts(el)).toEqual(edge);
  const on = host();
  let told!: Span | undefined;
  plot(on, { ...draw.spec(all), use: [...draw.spec(all).use!, grabbing(c => (told = c.domain().y))] });
  expect([told, edgeTexts(on)]).toEqual([shown.y, edge]);
});

test.each([
  ['above', 1, [100, 200], ['100 ↑', '200 ↑']],
  ['below', -1, [100, 200], ['-100 ↓', '-200 ↓']],
])(
  'on a plot too short for all the rules %s it, the nearest are written, in order',
  (_, sign, near, texts) => {
    const el = host();
    const rules = [400, 200, 300, 100].map(v => ({ y: sign * v }));
    const props = {
      ...BOX,
      width: 400,
      data: [1, 9],
      rules,
      margin: { top: 10, bottom: 30 },
    };
    const c = lineChart(el, { ...props, height: 80 });
    expect(edgeTexts(el)).toEqual(texts);
    c.update({ height: 64 });
    expect(edgeTexts(el)).toEqual(texts.slice(0, 1));
    c.update({ height: 64, rules: rules.filter(r => !near.slice(0, 1).includes(Math.abs(r.y))) });
    expect(edgeTexts(el)).toEqual(texts.slice(1));
  },
);

test('a spec() with rules given again is no new layout, on a linear and on a log axis', () => {
  for (const yAxis of [undefined, LOG]) {
    const spec = () =>
      lineChart.spec({ ...BOX, data: ROWS_OF(1, 10), x: 'x', y: 'v', yAxis, rules: [{ y: 5 }, { y: 14 }] });
    const reports = vi.fn();
    const c = plot(host(), { ...spec(), use: [onLayout(reports)] });
    for (let i = 0; i < 3; i++) c.update(spec());
    expect(reports).toHaveBeenCalledTimes(1);
  }
});

test("a rule past the last x of an axis of numbers is not drawn, and is with xAxis.domain 'nice'", () => {
  const el = host();
  const data = [0, 20, 51].map(x => ({ x, v: x }));
  const c = lineChart(el, { ...BOX, width: 400, data, x: 'x', y: 'v', rules: [{ x: 55 }] });
  expect([internalsOf(c).domain().x[1], rulesOf(el), edgeTexts(el)]).toEqual([51, [], []]);
  c.update({ xAxis: { domain: 'nice' } });
  expect(internalsOf(c).domain().x[1]).toBeGreaterThan(55);
  expect(rulesOf(el)).toHaveLength(1);
});

test('a rule makes no room and has no text at the edge until its axis has a value', () => {
  const rules = [{ y: 1.5 }, { y: 80, text: 'Target' }];
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    width: 400,
    height: 240,
    data: [] as { x: number; v: number | null }[],
    x: 'x',
    y: 'v',
    rules,
  });
  const { chart } = c;
  const state = () => [internalsOf(c).domain().y, edgeTexts(el)];
  expect(state()).toEqual([[0, 1], []]);
  c.update({ data: [{ x: 0, v: null }] });
  expect(state()).toEqual([[0, 1], []]);
  c.update({ data: ROWS_OF(0, 1) });
  expect(state()).toEqual([[0, 2], ['Target 80 ↑']]);
  expect(c.chart).toBe(chart);

  const bars = host();
  const zero = barChart(bars, { ...BOX, data: [{ x: 0, v: null }], x: 'x', y: 'v', rules });
  const second = host();
  const two = lineChart(second, {
    ...BOX,
    width: 400,
    height: 240,
    data: [
      { x: 0, v: 1, w: null },
      { x: 1, v: 9, w: null },
    ],
    x: 'x',
    y: 'v',
    y2: 'w',
    rules: [{ y2: 1.5 }, { y2: 80 }, { y: 14 }],
  });
  expect([edgeTexts(bars), edgeTexts(second)]).toEqual([[], []]);
  expect(internalsOf(zero).domain().y).toEqual([-1, 1]);
  expect(internalsOf(two).domain()).toMatchObject({ y: [0, 14], y2: [0, 1] });
});

const NONE = null as number | null;
const ERRORS = { low: 'lo', high: 'hi' } as const;
const RULED = [{ y: 1.5 }, { y: 90 }];
const XY = { ...BOX, width: 400, height: 240, x: 'x', y: 'v', rules: RULED } as const;
type FedCase = [name: string, draw: (el: HTMLElement) => { chart: unknown }, fed: boolean];
const FED: FedCase[] = [
  ['a line with no rows', el => lineChart(el, { ...XY, data: [] as { x: number; v: number }[] }), false],
  ['a line of null', el => lineChart(el, { ...XY, data: [{ x: 0, v: NONE }] }), false],
  ['a line of one zero', el => lineChart(el, { ...XY, data: [{ x: 0, v: 0 }] }), true],
  ['a line from 0 to 1', el => lineChart(el, { ...XY, data: ROWS_OF(0, 1) }), true],
  [
    'a line with one value among null',
    el =>
      lineChart(el, {
        ...XY,
        data: [
          { x: 0, v: NONE },
          { x: 1, v: 1 },
        ],
      }),
    true,
  ],
  [
    'a log line with no value above zero',
    el => lineChart(el, { ...XY, yAxis: { scale: 'log' }, data: ROWS_OF(0, -1) }),
    false,
  ],
  ['one bar of null', el => barChart(el, { ...XY, data: [{ x: 'a', v: NONE }] }), false],
  [
    'bars of null',
    el =>
      barChart(el, {
        ...XY,
        data: [
          { x: 'a', v: NONE },
          { x: 'b', v: NONE },
        ],
      }),
    false,
  ],
  ['one bar of zero', el => barChart(el, { ...XY, data: [{ x: 'a', v: 0 }] }), true],
  [
    'stacked areas of null, which are stacked as zero',
    el =>
      areaChart(el, {
        ...XY,
        y: ['v', 'w'],
        stack: true,
        data: [
          { x: 0, v: NONE, w: NONE },
          { x: 1, v: NONE, w: NONE },
        ],
      }),
    true,
  ],
  [
    'stacked bars of null, which are stacked as zero',
    el =>
      barChart(el, {
        ...XY,
        y: ['v', 'w'],
        stack: true,
        data: [
          { x: 0, v: NONE, w: NONE },
          { x: 1, v: NONE, w: NONE },
        ],
      }),
    true,
  ],
  [
    'stacked areas with one value',
    el =>
      areaChart(el, {
        ...XY,
        y: ['v', 'w'],
        stack: true,
        data: [
          { x: 0, v: NONE, w: NONE },
          { x: 1, v: NONE, w: 1 },
        ],
      }),
    true,
  ],
  [
    'a combo of null',
    el =>
      comboChart(el, {
        ...BOX,
        x: 'x',
        rules: RULED,
        lines: 'w',
        bars: 'v',
        data: [{ x: 'a', v: NONE, w: NONE }],
      }),
    false,
  ],
  [
    'error bars with one end',
    el => lineChart(el, { ...XY, errorBars: ERRORS, data: [{ x: 0, v: NONE, lo: 4, hi: NONE }] }),
    false,
  ],
  [
    'error bars with one end each',
    el =>
      lineChart(el, {
        ...XY,
        errorBars: ERRORS,
        data: [
          { x: 0, v: NONE, lo: 4, hi: NONE },
          { x: 1, v: NONE, lo: NONE, hi: 8 },
        ],
      }),
    false,
  ],
  [
    'error bars with both ends',
    el => lineChart(el, { ...XY, errorBars: ERRORS, data: [{ x: 0, v: NONE, lo: 4, hi: 8 }] }),
    true,
  ],
  [
    'error bars with one end under a value',
    el => lineChart(el, { ...XY, errorBars: ERRORS, data: [{ x: 0, v: 3, lo: 4, hi: NONE }] }),
    true,
  ],
  [
    'error bars with one end on a bar',
    el => barChart(el, { ...XY, errorBars: ERRORS, data: [{ x: 'a', v: NONE, lo: 4, hi: NONE }] }),
    false,
  ],
  [
    'error bars along x at no y',
    el =>
      scatterChart(el, {
        ...XY,
        errorBars: { ...ERRORS, axis: 'x' },
        data: [{ x: 1, v: NONE, lo: 0, hi: 2 }],
      }),
    false,
  ],
  [
    'error bars along x with one end at a y',
    el =>
      scatterChart(el, {
        ...XY,
        errorBars: { ...ERRORS, axis: 'x' },
        data: [{ x: 1, v: 3, lo: 0, hi: NONE }],
      }),
    true,
  ],
];
test.each(FED)('the rules of %s go by whether a row is drawn on the axis', (_, draw, fed) => {
  const el = host();
  draw(el);
  expect(edgeTexts(el)).toEqual(fed ? ['90 ↑'] : []);
});

test('lying bars of null give their rules no room and no text, and a value gives both', () => {
  const el = host();
  const rules = [{ x: 1.5 }, { x: 90 }];
  const c = barChart(el, { ...XY, rules, horizontal: true, data: [{ x: 'a', v: NONE }] } as never);
  expect(edgeTexts(el)).toEqual([]);
  c.update({ data: [{ x: 'a', v: 1 }] } as never);
  expect([internalsOf(c).domain().x[1], edgeTexts(el)]).toEqual([2, ['90 →']]);
});

test('an error bar given its other end gives the rules room, and loses it with that end', () => {
  const el = host();
  const data = (hi: number | null) => [{ x: 0, v: NONE, lo: 1, hi }];
  const c = lineChart(el, { ...XY, errorBars: ERRORS, data: data(null) });
  const state = () => [internalsOf(c).domain().y, edgeTexts(el)];
  expect(state()).toEqual([[0, 1], []]);
  c.update({ data: data(1.4) });
  expect(edgeTexts(el)).toEqual(['90 ↑']);
  expect(internalsOf(c).domain().y[1]).toBeGreaterThanOrEqual(1.5);
  c.update({ data: data(null) });
  expect(state()).toEqual([[0, 1], []]);
});

test('whether an axis has data is worked out once, however many rules it has', () => {
  const reads = (rules: { y: number }[]) => {
    const isFinite = vi.spyOn(Number, 'isFinite');
    lineChart.spec({ data: Array.from({ length: 500 }, (_, x) => ({ x, v: NONE })), x: 'x', y: 'v', rules });
    const { length } = isFinite.mock.calls;
    isFinite.mockRestore();
    return length;
  };
  const one = reads([{ y: 1 }]);
  expect(reads(Array.from({ length: 10 }, (_, i) => ({ y: i }))) - one).toBeLessThan(500);
});

test('a rule goes by error bars alone on the axis they run along', () => {
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    width: 400,
    height: 240,
    data: [
      { x: 0, v: null, lo: 4, hi: 8 },
      { x: 1, v: null, lo: 5, hi: 9 },
    ],
    x: 'x',
    y: 'v',
    errorBars: { low: 'lo', high: 'hi' },
    rules: [{ y: 12 }, { y: 90 }],
  });
  expect([internalsOf(c).domain().y, edgeTexts(el)]).toEqual([[4, 12], ['90 ↑']]);

  const across = host();
  const dotted = scatterChart(across, {
    ...BOX,
    data: [
      { x: 1, v: null, lo: 0, hi: 2 },
      { x: 2, v: null, lo: 1, hi: 3 },
    ],
    x: 'x',
    y: 'v',
    errorBars: { low: 'lo', high: 'hi', axis: 'x' },
    rules: [{ y: 1.5 }, { y: 90 }],
  });
  expect([internalsOf(dotted).domain().y, edgeTexts(across)]).toEqual([[0, 1], []]);
});

test('a rule off the axis follows update() of rules alone, of the domain and of the data', () => {
  const el = host();
  const c = lineChart(el, { ...BOX, width: 400, height: 240, data: ROWS_OF(1, 9), x: 'x', y: 'v' });
  const state = () => [internalsOf(c).domain().y, rulesOf(el).length, edgeTexts(el)];
  const plain = state();
  expect(plain).toEqual([[1, 9], 0, []]);
  c.update({ rules: [{ y: 14 }] });
  expect(state()).toEqual([[0, 14], 1, []]);
  const { chart } = c;
  c.update({ rules: [{ y: 15, text: 'max' }] });
  expect(state()).toEqual([[0, 16], 1, []]);
  c.update({ rules: [{ y: 90, text: 'max', color: PURE }] });
  expect(state()).toEqual([[1, 9], 0, ['max 90 ↑']]);
  expect(offEdge(el)[0]!.style.color).toBe('rgb(0, 255, 0)');
  expect(offEdge(el)[0]!.closest('[aria-hidden]')).toBeNull();
  c.update({ yAxis: { format: v => `${v} m` } });
  expect(edgeTexts(el)).toEqual(['max 90 m ↑']);
  c.update({ data: ROWS_OF(1, 80) });
  expect(state()).toEqual([[0, 90], 1, []]);
  expect(c.chart).toBe(chart);
  c.update({ yAxis: { domain: 'nice' } });
  expect(state()).toEqual([[0, 80], 0, []]);
  c.update({ data: ROWS_OF(1, 9), yAxis: undefined, rules: undefined });
  expect(state()).toEqual(plain);
});

test('rules go by the series shown of a stack', () => {
  const el = host();
  const data = [
    { x: 0, a: 4, b: 50 },
    { x: 1, a: 9, b: 40 },
  ];
  const props = { ...BOX, width: 400, height: 240, data, x: 'x', y: ['a', 'b'], stack: true } as const;
  const c = areaChart(el, { ...props, rules: [{ y: 18 }, { y: 70 }] });
  const top = () => internalsOf(c).domain().y[1];
  expect([top(), rulesOf(el).length, edgeTexts(el)]).toEqual([70, 2, []]);
  c.update({ hidden: ['b'] });
  expect([top(), rulesOf(el).length, edgeTexts(el)]).toEqual([18, 1, ['70 ↑']]);
});

test('a rule holds the room it has as the rows leave', () => {
  const c = lineChart(host(), {
    ...BOX,
    data: [
      { x: 5, a: 1 },
      { x: 9, a: 9 },
    ],
    rules: [{ y: 14 }],
  });
  c.update({ data: [] });
  expect(internalsOf(c).domain().y).toEqual([0, 14]);
});

test("a zoom moves a rule out of view with no mark at the edge, but on an axis with fit: 'window'", () => {
  const data = Array.from({ length: 50 }, (_, i) => ({ x: i, v: i }));
  const draw = (yAxis: object, view: object) => {
    const el = host();
    const c = lineChart(el, {
      ...BOX,
      width: 400,
      height: 240,
      data,
      x: 'x',
      y: 'v',
      yAxis,
      view,
      rules: [{ y: 40 }],
    });
    return { el, c, y: () => internalsOf(c).view().y };
  };
  const held = draw({}, { y: [0, 20] });
  expect([held.y(), edgeTexts(held.el)]).toEqual([[0, 20], []]);
  const fit = draw({ fit: 'window' }, { x: [0, 10] });
  expect([fit.y(), edgeTexts(fit.el)]).toEqual([[0, 10], ['40 ↑']]);
  fit.c.update({ view: { x: [0, 20] } });
  expect([fit.y(), edgeTexts(fit.el)]).toEqual([[0, 40], []]);
  fit.c.update({ view: { x: [0, 10], y: [0, 5] } });
  expect([fit.y(), edgeTexts(fit.el)]).toEqual([[0, 5], []]);
});

test('a text at the edge keeps clear of the text of another rule, and is left out where the plot is too narrow', () => {
  const el = host();
  const props = { ...BOX, height: 240, data: ROWS_OF(30, 55), x: 'x', y: 'v' } as const;
  const rules = [
    { y: 80, text: 'Target' },
    { y: 900, text: 'Most of all' },
  ];
  const c = barChart(el, { ...props, width: 400, rules });
  const target = [...el.querySelectorAll('div')].findLast(d => d.textContent === 'Target');
  const [a, b] = [target!, offEdge(el)[0]!].map(d => d.getBoundingClientRect());
  expect(b!.top).toBeGreaterThanOrEqual(a!.bottom - 1);
  c.update({ width: 90 });
  expect(edgeTexts(el)).toEqual([]);
});

test('a text at the lower edge is in the PNG at the edge of its taller plot, without the navigator', async () => {
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    width: 400,
    height: 300,
    margin: { bottom: 30 },
    data: ROWS_OF(1, 9),
    x: 'x',
    y: 'v',
    navigator: true,
    rules: [{ y: -900, text: 'MMMM', color: PURE }],
  });
  const top = () => offEdge(el)[0]!.style.top;
  const before = top();
  expect(parseFloat(before)).toBeLessThan(240);
  const { all, width, height } = await decode(await toBlob(c, { scale: 1 }));
  const green = Array.from({ length: height }, (_, y) => y).filter(y =>
    Array.from({ length: width }, (_, x) => 4 * (y * width + x)).some(
      i => all[i]! < 100 && all[i + 1]! > 200 && all[i + 2]! < 100,
    ),
  );
  expect(green[0]).toBeGreaterThan(250);
  expect(green.at(-1)).toBeLessThan(270);
  expect(top()).toBe(before);
});

test("a { y2 } rule and zone go through a log y2 and stand where y2Axis.align 'zero' puts the axis", () => {
  const draw = (extra: object) => {
    const onLayout = vi.fn();
    const el = host();
    lineChart(el, {
      ...BOX,
      data: BOTH,
      y: 'wind',
      y2: 'rain',
      rules: [{ y2: 20, color: PURE }],
      onLayout,
      ...extra,
    });
    return { el, l: lastLayout(onLayout) };
  };
  const logged = draw({ y2Axis: LOG });
  expect(Math.abs(ruleTop(logged.el, PURE)!.top - logged.l.yPx!(20, 'y2'))).toBeLessThan(1);
  const spec = lineChart.spec({
    data: BOTH,
    y: 'wind',
    y2: 'rain',
    y2Axis: LOG,
    rules: [{ y2: 20 }, { y2: -1 }],
    zones: [{ y2: [0, 20] }, { y2: [20, 100] }],
  });
  const opts = spec.marks.filter(m => m.type === 'rule' || m.type === 'zone').map(m => m.options);
  const on = spec.y2 as Axis;
  expect(opts).toMatchObject([
    { y1: -Infinity, y2: on.to!(20, on) },
    { y1: on.to!(20, on), y2: on.to!(100, on) },
    { y: on.to!(20, on) },
    {},
  ]);
  expect(on.to!(20, on)).not.toBe(20);
  expect((opts[3] as { y: number }).y).toBeNaN();

  const aligned = draw({ y2Axis: { align: 'zero' }, data: BOTH.map(d => ({ ...d, wind: d.wind - 5 })) });
  expect(aligned.l.yPx!(0, 'y2')).toBeCloseTo(aligned.l.yPx!(0));
  expect(Math.abs(ruleTop(aligned.el, PURE)!.top - aligned.l.yPx!(20, 'y2'))).toBeLessThan(1);
});

test('a { y2 } rule keeps to the second axis with every y2 series hidden and on an empty chart', () => {
  for (const [label, chart, fields] of SECONDS) {
    const props = { ...BOX, data: BOTH, ...fields, rules: [{ y2: 15, color: PURE }] };
    const shown = vi.fn();
    chart(host(), { ...props, onLayout: shown });
    const onLayout = vi.fn();
    const el = host();
    chart(el, { ...props, hidden: ['rain'], onLayout });
    const l = lastLayout(onLayout);
    // The axis stays while the props name a y2 field, and with nothing shown on it keeps the extent of its series.
    expect(l.y2?.domain, label).toEqual(lastLayout(shown).y2!.domain);
    expect(Math.abs(ruleTop(el, PURE)!.top - l.yPx!(15, 'y2')), label).toBeLessThan(1);
    expect(l.yPx!(15), label).toBeLessThan(0);
  }
  for (const data of [null, []])
    for (const [label, chart, fields] of SECONDS) {
      const spec = chart.spec({ data, ...fields, rules: [{ y2: 1 }], zones: [{ y2: [1, 2] }] });
      expect(
        spec.marks.filter(m => m.type === 'rule' || m.type === 'zone').map(m => m.yAxis),
        label,
      ).toEqual(['y2', 'y2']);
      const el = host();
      expect(() => chart(el, { ...BOX, data, ...fields, rules: [{ y2: 1 }] }).destroy(), label).not.toThrow();
    }
});

test('a { y2 } rule or zone throws on a chart with no second axis, at build and on update, and leaves the chart', () => {
  const none = (what: string) =>
    new RegExp(`^\\w+Chart: ${what}\\[0\\] takes y2 on a chart with a second y axis$`);
  for (const [label, chart, fields] of SECONDS) {
    const one = Object.fromEntries(Object.entries(fields).filter(([k]) => !k.startsWith('y2')));
    expect(() => chart.spec({ data: BOTH, ...one, rules: [{ y2: 1 }] }), label).toThrow(none('rules'));
    expect(() => chart.spec({ data: BOTH, ...one, zones: [{ y2: [1, 2] }] }), label).toThrow(none('zones'));
    expect(() => chart.spec({ data: [], ...one, rules: [{ y2: 1 }] }), label).toThrow(none('rules'));
    expect(() => chart.spec({ data: BOTH, ...one, y2Axis: {}, rules: [{ y2: 1 }] }), label).toThrow(
      none('rules'),
    );

    const el = host();
    const drawn = chart(el, { ...BOX, data: BOTH, ...fields, rules: [{ y2: 15, color: PURE }] });
    onTestFinished(() => drawn.destroy());
    const before = ruleTop(el, PURE);
    const dropped = Object.fromEntries(
      Object.keys(fields)
        .filter(k => k.startsWith('y2'))
        .map(k => [k, undefined]),
    );
    expect(() => drawn.update(dropped), label).toThrow(none('rules'));
    expect(ruleTop(el, PURE), label).toEqual(before);
    expect(() => drawn.update({ ...dropped, rules: [], zones: [{ y2: [1, 2] }] }), label).toThrow(
      none('zones'),
    );
    expect(ruleTop(el, PURE), label).toEqual(before);
  }
  const flat = /^barChart: (rules|zones)\[0\] takes only x, in numbers, on a horizontal chart$/;
  expect(() => barChart.spec({ data: BOTH, y: 'sun', horizontal: true, rules: [{ y2: 1 }] })).toThrow(flat);
  expect(() => barChart.spec({ data: BOTH, y: 'sun', horizontal: true, zones: [{ y2: [1, 2] }] })).toThrow(
    flat,
  );
  for (const k of ['y', 'y2'])
    expect(() =>
      barChart.spec({ data: BOTH, y: 'sun', horizontal: true, zones: [{ [k]: 3 }] } as never),
    ).toThrow(flat);
});

test('a rule or zone with an object x names itself, at build and on update, and leaves the chart', () => {
  const end = (what: string) => new RegExp(`^\\w+Chart: ${what}\\.x takes a number, a string or a Date$`);
  const pair = (what: string, k = 'x') =>
    new RegExp(`^\\w+Chart: ${what}\\.${k} takes a pair \\[from, to\\]$`);
  const wrong = [
    [{ rules: [{ x: {} }] }, end('rules\\[0\\]')],
    [{ rules: [{ y: 1 }, { x: [1] }] }, end('rules\\[1\\]')],
    [{ zones: [{ x: [{}, 3] }] }, end('zones\\[0\\]')],
    [{ zones: [{ y: [0, 1] }, { x: [3, true] }] }, end('zones\\[1\\]')],
    ...[{}, 3, true, [1], [1, 2, 3], 'ab', 0, false, ''].map(
      x => [{ zones: [{ x }] }, pair('zones\\[0\\]')] as const,
    ),
    [{ zones: [{ x: 0, y: [1, 2] }] }, pair('zones\\[0\\]')],
    ...(['y', 'y2'] as const).flatMap(k =>
      [{}, 3, true, [1], [1, 2, 3], 'ab', 0, false, ''].map(
        v => [{ zones: [{ x: [1, 2] }, { [k]: v }] }, pair('zones\\[1\\]', k)] as const,
      ),
    ),
  ] as const;
  for (const [label, chart, fields] of SECONDS) {
    const el = host();
    const drawn = chart(el, { ...BOX, data: BOTH, ...fields, rules: [{ y: 2, color: PURE }] });
    onTestFinished(() => drawn.destroy());
    const before = ruleTop(el, PURE);
    expect(before, label).toBeDefined();
    expect(
      () => chart.spec({ data: BOTH, ...fields, zones: [{ x: null, y: [0, 1] }] } as never),
      label,
    ).not.toThrow();
    for (const [props, said] of wrong) {
      for (const data of [BOTH, []])
        expect(() => chart.spec({ data, ...fields, ...props } as never), label).toThrow(said);
      expect(() => drawn.update(props as never), label).toThrow(said);
      expect(ruleTop(el, PURE), label).toEqual(before);
    }
  }
});

test('a rule or zone x given a Date, an ISO string or a category, or a zone end of null as on 0.17, is placed as before', () => {
  const at = (o: Options) =>
    o.marks
      .filter(m => m.type === 'rule' || m.type === 'zone')
      .map(m => m.options as { x?: number; x1?: number; x2?: number });
  const day = Date.UTC(2024, 0, 2);
  const dated = at(
    lineChart.spec({
      data: BOTH,
      y: 'sun',
      rules: [{ x: new Date(day) }, { x: '2024-01-03' }],
      zones: [{ x: [new Date(day), '2024-01-03'] }, { x: [null as never, '2024-01-03'] }],
    }),
  );
  expect(dated.map(o => [o.x ?? o.x1, o.x2])).toEqual([
    [day, day + 864e5],
    [Number.NaN, Number.NaN],
    [day, undefined],
    [day + 864e5, undefined],
  ]);
  const banded = at(
    barChart.spec({
      data: [
        { c: 'a', v: 1 },
        { c: 'b', v: 2 },
      ],
      x: 'c',
      y: 'v',
      rules: [{ x: 'b' }],
      zones: [{ x: ['a', 'b'] }],
    }),
  );
  expect(banded.map(o => [o.x ?? o.x1, o.x2])).toEqual([
    [-0.5, 1.5],
    [1, undefined],
  ]);
});

test('types: a rule and a zone take y2, on one axis only', () => {
  lineChart.spec({ data: BOTH, y2: 'rain', rules: [{ y2: 1 }], zones: [{ y2: [1, 2] }] });
  const wrong = () => {
    // @ts-expect-error a rule is on one axis
    lineChart.spec({ data: BOTH, y2: 'rain', rules: [{ y: 1, y2: 1 }] });
    // @ts-expect-error a rule is on one axis
    lineChart.spec({ data: BOTH, y2: 'rain', rules: [{ x: 1, y2: 1 }] });
    // @ts-expect-error a zone is on one axis
    lineChart.spec({ data: BOTH, y2: 'rain', zones: [{ y: [1, 2], y2: [1, 2] }] });
    // @ts-expect-error a zone has two edges
    lineChart.spec({ data: BOTH, y2: 'rain', zones: [{ y2: 1 }] });
  };
  expect(wrong).toBeTypeOf('function');
});

test('the x of a rule or a zone is a number, a date as the data writes them, or a category', () => {
  const at = (o: Options) =>
    o.marks
      .filter(m => m.type === 'rule' || m.type === 'zone')
      .map(m => m.options as { x?: number; x1?: number; x2?: number })
      .map(({ x, x1, x2 }) => x ?? [x1, x2]);
  const day = Date.UTC(2024, 0, 2);
  const dated = {
    rules: [{ x: '2024-01-02' }, { x: new Date(day) }, { x: day }, { x: 'nope' }],
    zones: [{ x: ['2024-01-02', new Date(day + 5)] }],
  } as const;
  expect(at(lineChart.spec({ data: BOTH, y: 'sun', ...dated }))).toEqual([
    [day, day + 5],
    day,
    day,
    day,
    Number.NaN,
  ]);
  expect(
    at(lineChart.spec({ data: BOTH, y: 'sun', xAxis: { utc: false }, rules: [{ x: '2024-01-02' }] })),
  ).toEqual([new Date(2024, 0, 2).getTime()]);
  expect(at(barChart.spec({ data: BOTH, y: 'sun', rules: dated.rules }))).toEqual([1, 1, 1, Number.NaN]);
  const midnights = ['2024-01-01', '2024-01-02'].map(date => ({ date, kind: 1, v: 1 }));
  for (const series of [undefined, 'kind'] as const)
    expect(
      at(
        barChart.spec({
          data: midnights,
          x: 'date',
          y: 'v',
          ...(series && { series }),
          rules: [{ x: '2024-01-01T12:00' }, { x: new Date(Date.UTC(2024, 0, 2)) }],
          zones: [{ x: ['2024-01-01', '2024-01-02T12:00'] }],
        } as never),
      ),
    ).toEqual([[Number.NaN, Number.NaN], Number.NaN, 1]);

  const named = { rules: [{ x: 'some' }, { x: 'nope' }], zones: [{ x: ['much', 'some'] }] } as const;
  for (const chart of [lineChart, barChart, scatterChart, areaChart])
    expect(at(chart.spec({ data: spans, x: 'dose', y: 'mean', ...named }))).toEqual([
      [0.5, 2.5],
      1,
      Number.NaN,
    ]);
  const years = [
    { year: 2019, v: 1 },
    { year: 2020, v: 2 },
  ];
  expect(
    at(
      barChart.spec({
        data: years,
        x: 'year',
        y: 'v',
        rules: [{ x: 2020 }],
        zones: [{ x: [2019, 2020] }],
      }),
    ),
  ).toEqual([[-0.5, 1.5], 1]);
  expect(at(lineChart.spec({ data: [], ...named }))).toEqual([
    [Number.NaN, Number.NaN],
    Number.NaN,
    Number.NaN,
  ]);
});

test('lineChart passes fill to the line; an equal copy of fill, rules, zones and a log scale sends nothing', () => {
  expect(lineChart.spec({ data: BOTH, y: 'sun' }).marks[0]!.options).toMatchObject({ fill: true });
  expect(lineChart.spec({ data: BOTH, y: 'sun', fill: false }).marks[0]!.options).toMatchObject({
    fill: false,
  });
  for (const m of lineChart.spec({ data: BOTH, y: ['sun', 'rain'] }).marks)
    expect(m.options).not.toHaveProperty('fill');
  const fade = gradient(0.4, 0);
  for (const fill of [true, fade])
    expect(lineChart.spec({ data: BOTH, y: 'sun', fill }).marks[0]!.options).toMatchObject({ fill });
  const props = () => ({
    data: BOTH,
    y: 'sun' as const,
    fill: gradient(0.4, 0),
    yAxis: { scale: 'log' as const },
    rules: [{ x: '2024-01-02', text: 'here' }],
    zones: [{ y: [1, 2] as const }],
    brush: { axes: 'xy' as const },
  });
  const el = host();
  const c = lineChart(el, { ...BOX, ...props(), theme: 'light' });
  const { chart } = c;
  const update = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(update).not.toHaveBeenCalled();
  for (const change of [
    { fill: true },
    { rules: [{ x: '2024-01-03', text: 'here' }] },
    { zones: [] },
    { rules: undefined },
  ]) {
    c.update(change);
    expect(update).toHaveBeenCalledTimes(1);
    expect(Object.keys(update.mock.calls[0]![0])).toEqual(['marks']);
    update.mockClear();
  }
  expect(c.chart).toBe(chart);
});

test('lineChart fill: true draws the fade it drew on 0.12.0, and a gradient as plain data draws as gradient() does, at build and on update', () => {
  const props = { ...BOX, data: BOTH, y: 'sun' as const };
  const plain = (g: Gradient) => JSON.parse(JSON.stringify(g)) as Gradient;
  const draw = (fill?: boolean | Gradient) => {
    const el = host();
    lineChart(el, { ...props, fill });
    return drawn(el);
  };
  const fade = draw(gradient(0.18, 0));
  const blend = draw(gradient(RED, BLUE, 'right'));
  expect(draw(true)).toBe(fade);
  expect(draw(plain(gradient(0.18, 0)))).toBe(fade);
  expect(draw(plain(gradient(RED, BLUE, 'right')))).toBe(blend);
  expect(draw()).toBe(fade);
  expect(draw(false)).not.toBe(fade);
  expect(draw('#00ff00' as never)).not.toBe(draw(false));
  const el = host();
  const c = lineChart(el, props);
  for (const [fill, want] of [
    [true, fade],
    [plain(gradient(RED, BLUE, 'right')), blend],
    [false, draw(false)],
    [null, fade],
    [false, draw(false)],
    [undefined, fade],
  ] as const) {
    c.update({ fill: fill as never });
    expect(drawn(el), JSON.stringify(fill)).toBe(want);
  }
});

test('funnelChart and boxPlotChart given a gradient as plain data draw as given gradient(), at build and on update', () => {
  const g = gradient(RED, BLUE);
  const plain = JSON.parse(JSON.stringify(g)) as Gradient;
  const funnelProps = { ...BOX, data: [{ v: 3 }, { v: 2 }, { v: 1 }], value: 'v' as const };
  const boxProps = { ...BOX, data: [1, 2, 3, 4, 9] };
  for (const [chart, props] of [
    [funnelChart, funnelProps],
    [boxPlotChart, boxProps],
  ] as const) {
    const [given, written, updated] = [host(), host(), host()];
    (chart as typeof funnelChart)(given, { ...props, fill: g } as never);
    (chart as typeof funnelChart)(written, { ...props, fill: plain } as never);
    (chart as typeof funnelChart)(updated, props as never).update({ fill: plain } as never);
    expect(drawn(written), chart.name).toBe(drawn(given));
    expect(drawn(updated), chart.name).toBe(drawn(given));
  }
});

test('brush reports the range to the newest onBrush, and only a change of brush recreates the chart', () => {
  const calls = [vi.fn(), vi.fn(), vi.fn()];
  for (const chart of [lineChart, areaChart, barChart, scatterChart]) {
    calls.forEach(f => f.mockClear());
    const el = host();
    const box = { ...BOX, legend: false, yAxis: { domain: [0, 10] as [number, number] } };
    const c = chart(el, { data: BOTH, y: 'sun', ...box, brush: true, onBrush: calls[0] });
    const { chart: first } = c;
    const update = vi.spyOn(c.chart, 'update');
    c.update({ onBrush: calls[1] });
    c.update({ brush: true, onBrush: calls[2] });
    expect(c.chart).toBe(first);
    expect(update).not.toHaveBeenCalled();
    drag(el, [20, 50], [80, 50]);
    expect(calls.map(f => f.mock.calls.length)).toEqual([0, 0, 1]);
    const { x, y } = calls[2]!.mock.calls[0]![0];
    expect(y).toEqual([0, 10]);
    expect(x[0]).toBeLessThan(x[1]);

    c.update({ brush: { axes: 'y' } });
    expect(c.chart).not.toBe(first);
    calls[2]!.mockClear();
    drag(el, [50, 80], [50, 20]);
    const [low, high] = calls[2]!.mock.calls.at(-1)![0].y;
    expect(low).toBeCloseTo(2, 0);
    expect(high).toBeCloseTo(8, 0);
    calls[2]!.mockClear();
    c.update({ brush: undefined });
    drag(el, [50, 80], [50, 20]);
    expect(calls[2]).not.toHaveBeenCalled();
  }
});

test('with zoom a release of the brush shows the range brushed, and a spec holds no onBrush', () => {
  const [onBrush, onViewChange] = [vi.fn(), vi.fn()];
  const data = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const base = { data, ...BOX, brush: true, onBrush, onViewChange } as const;
  const zoomed = host();
  lineChart(zoomed, { ...base, zoom: true });
  drag(zoomed, [20, 50], [60, 50]);
  expect(onBrush).toHaveBeenCalledTimes(1);
  const { x } = onBrush.mock.calls[0]![0];
  expect(x[0]).toBeCloseTo(2, 0);
  expect(x[1]).toBeCloseTo(6, 0);
  expect(onViewChange.mock.calls[0]![0].x).toEqual(x);

  onViewChange.mockClear();
  const still = host();
  lineChart(still, base);
  drag(still, [20, 50], [60, 50]);
  expect(onViewChange).not.toHaveBeenCalled();
  expect(lineChart.spec(base)).not.toHaveProperty('onBrush');
  expect(lineChart.spec(base).use).toHaveLength(4);
});

test("an easy chart's zoom passes min and max on", () => {
  const onViewChange = vi.fn();
  const el = host();
  const data = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  lineChart(el, { data, ...BOX, brush: true, zoom: { min: 6, max: 8 }, onViewChange });
  drag(el, [20, 50], [60, 50]);
  const [lo, hi] = onViewChange.mock.calls[0]![0].x;
  expect(hi - lo).toBeCloseTo(6, 9);
  expect((lo + hi) / 2).toBeCloseTo(4, 0);
});

test('a recreation that fails leaves the old brush reporting to the old onBrush', () => {
  const [was, now] = [vi.fn(), vi.fn()];
  const el = host();
  const c = lineChart(el, { data: BOTH, y: 'sun', ...BOX, brush: true, onBrush: was });
  const boom = () => {
    throw new Error('boom');
  };
  expect(() => c.update({ zoom: true, onBrush: now, yAxis: { format: boom } })).toThrow('boom');
  drag(el, [20, 50], [80, 50]);
  expect([was.mock.calls.length, now.mock.calls.length]).toEqual([1, 0]);
});

test('types: a log scale is for line and scatter, fill for line, and a rule takes x or y', () => {
  scatterChart.spec({ data: BOTH, yAxis: LOG, y2: 'rain', y2Axis: LOG });
  lineChart.spec({
    data: [1, 2],
    yAxis: LOG,
    rules: [{ y: 1 }],
    zones: [{ x: [0, 1] }],
    brush: true,
    fill: true,
  });
  lineChart.spec({ data: [[0, 1]], onBrush: range => range?.x[0].toFixed() });
  const wrong = () => {
    // @ts-expect-error an area starts at zero
    areaChart.spec({ data: BOTH, yAxis: LOG });
    // @ts-expect-error a bar starts at zero
    barChart.spec({ data: BOTH, yAxis: LOG });
    // @ts-expect-error a rule is on one axis
    lineChart.spec({ data: BOTH, rules: [{ x: 1, y: 1 }] });
    // @ts-expect-error a zone has two edges
    lineChart.spec({ data: BOTH, zones: [{ y: 1 }] });
    // @ts-expect-error dots have no fill
    scatterChart.spec({ data: BOTH, fill: true });
    // @ts-expect-error not an axis
    barChart.spec({ data: BOTH, brush: { axes: 'z' } });
  };
  expect(wrong).toBeTypeOf('function');
});

test.each(DOORS)(
  '%s draws what plot draws, draws new marks, exposes the core chart and is gone after destroy',
  (_, mount) => {
    const [a, b] = [host(), host()];
    const m = mount(a, { ...explicit(), defaults: false, use: [legend()] });
    plot(b, { ...explicit(), use: [legend()] });
    expect(drawn(a)).toBe(drawn(b));
    expect(a.textContent).toBe(b.textContent);
    expect(shows(a, RED)).toBe(true);
    const spy = vi.spyOn(m.chart, 'update');
    m.update({ marks: [line({ key: 'a', label: 'a', x: XS, y: QUARTER, color: BLUE, width: 4 })] });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(shows(a, BLUE)).toBe(true);
    expect(shows(a, RED)).toBe(false);
    m.destroy();
    expect(a.childElementCount).toBe(0);
    m.update({ marks: [] });
    expect(a.childElementCount).toBe(0);
  },
);

test.each(DOORS)(
  '%s sends nothing for an equal copy of the options, so a tapped tooltip stays',
  (_, mount) => {
    const el = host();
    const m = mount(el, { ...explicit(), use: [tooltip({ mode: 'x', title: String, value: String })] });
    const spy = vi.spyOn(m.chart, 'update');
    m.update(explicit());
    m.update({ ...explicit(), x: { ...explicit().x! }, y: { domain: [0, 1], label: '' } });
    expect(spy).not.toHaveBeenCalled();
    tap(el, 100, 50);
    const shown = tipOf(el);
    expect(shown()).toBe(true);
    m.update(explicit());
    expect(shown()).toBe(true);
  },
);

test.each(DOORS)(
  '%s keeps an uncontrolled window and hidden series, sends given state and drops it once undefined',
  async (_, mount) => {
    const el = host();
    const m = mount(el, { ...explicit(), marks: twoLines(), use: [zoom(), legend(), grab] });
    await zoomIn(el);
    const zoomed = grabbed.view().x;
    narrower(zoomed, grabbed.domain().x);
    hideFirst(el);
    expect(grabbed.hidden()).toEqual(['a']);
    m.update({ marks: twoLines(BLUE, RED) });
    expect(grabbed.view().x).toEqual(zoomed);
    expect(grabbed.hidden()).toEqual(['a']);
    const spy = vi.spyOn(m.chart, 'update');
    const view = { x: [2 * DAY, 4 * DAY] as [number, number] };
    m.update({ view, hidden: ['b'] });
    expect(keysOf(spy)).toEqual([['hidden', 'view']]);
    expect(grabbed.view().x).toEqual(view.x);
    expect(grabbed.hidden()).toEqual(['b']);
    m.update({ view: undefined, hidden: undefined, marks: twoLines() });
    expect(keysOf(spy).at(-1)).toEqual(['marks']);
    expect(grabbed.view().x).toEqual(view.x);
    m.update({ view, hidden: ['b'] });
    expect(keysOf(spy).at(-1)).toEqual(['hidden', 'view']);
  },
);

test.each(DOORS)(
  '%s keeps an uncontrolled window through an update that gives an equal axis with a new scale function',
  async (_, mount) => {
    const el = host();
    const axis = () => {
      const t = time({ label: '' });
      return { ...t, scale: (...a: Parameters<NonNullable<typeof t.scale>>) => t.scale!(...a) };
    };
    const use = [zoom(), grab];
    const m = mount(el, { ...explicit(), x: axis(), use });
    await zoomIn(el);
    const zoomed = grabbed.view().x;
    narrower(zoomed, grabbed.domain().x);
    m.update({ ...explicit(), x: axis(), use });
    expect(grabbed.view().x).toEqual(zoomed);
  },
);

test.each(DOORS)('%s sends an option set to undefined, so the core goes back to its default', (_, mount) => {
  const [el, ref] = [host(), host()];
  const m = mount(el, {
    ...explicit(),
    defaults: false,
    tooltip: tipFrom('p'),
    dim: 0.5,
    x: { domain: [0, 100 * DAY], label: '' },
  });
  const spy = vi.spyOn(m.chart, 'update');
  m.update({ dim: undefined });
  m.update({ x: undefined });
  expect(spy.mock.calls.map(([o]) => Object.entries(o))).toEqual([[['dim', undefined]], [['x', undefined]]]);
  plot(ref, { ...explicit(), x: undefined });
  expect(drawn(el)).toBe(drawn(ref));
});

test.each(DOORS)(
  "%s reads use once, and with no theme follows the page's switch as an easy chart does",
  async (_, mount) => {
    const el = host();
    const m = mount(el, { ...explicit(), use: [grab] });
    const root = el.firstElementChild;
    const spy = vi.spyOn(m.chart, 'update');
    m.update({ use: [zoom()] });
    expect(spy).not.toHaveBeenCalled();
    expect(el.firstElementChild).toBe(root);
    expect(el.childElementCount).toBe(1);
    expect(grabbed.theme()).toBe(light);

    const off = marker('dark');
    await twoFrames();
    expect(spy.mock.calls).toEqual([[{ theme: dark }]]);
    expect(spy.mock.calls[0]![0].theme).toBe(dark);
    off();
    await twoFrames();
    expect(grabbed.theme()).toBe(light);
    m.destroy();

    const darkPage = schemed('dark');
    mount(darkPage, { ...explicit(), use: [grab] }).destroy();
    expect(grabbed.theme()).toBe(dark);
    darkPage.remove();
  },
);

test.each(DOORS)(
  "%s keeps 'light' on a dark page, and passes a Theme object through, read again on a switch",
  async (_, mount) => {
    const darkPage = schemed('dark');
    const lit = mount(darkPage, { ...explicit(), theme: 'light', use: [grab] });
    expect(grabbed.theme()).toBe(light);
    lit.destroy();
    darkPage.remove();

    const own: Theme = { ...dark };
    const el = host();
    const m = mount(el, { ...explicit(), theme: own, use: [grab] });
    expect(grabbed.theme()).toBe(own);
    const spy = vi.spyOn(m.chart, 'update');
    m.update({ marks: twoLines() });
    expect(spy.mock.calls.map(([o]) => Object.keys(o))).toEqual([['marks']]);
    marker('light');
    await twoFrames();
    expect(spy).toHaveBeenCalledTimes(2);
    const copy = spy.mock.calls[1]![0].theme;
    expect(copy).toEqual(own);
    expect(copy).not.toBe(own);
    m.destroy();
  },
);

test('equal compares plain objects and arrays by value and anything else by identity', () => {
  const f = () => 0;
  const typed = new Float64Array([1]);
  expect(equal({ a: [1, { b: 2 }], f }, { a: [1, { b: 2 }], f })).toBe(true);
  expect(equal(Object.assign(Object.create(null), { a: 1 }), { a: 1 })).toBe(true);
  expect(equal({ a: 1 }, { a: 1, b: undefined })).toBe(false);
  expect(equal({ a: undefined }, { b: undefined })).toBe(false);
  expect(equal([1, 2], { 0: 1, 1: 2 })).toBe(false);
  expect(equal(typed, typed)).toBe(true);
  expect(equal(typed, new Float64Array([1]))).toBe(false);
  expect(
    equal(
      () => 0,
      () => 0,
    ),
  ).toBe(false);
  expect(equal(new Date(0), new Date(0))).toBe(false);
  expect(equal(NaN, NaN)).toBe(true);
  expect(equal([], Array(1))).toBe(false);
  const holed = [1];
  holed.length = 2;
  expect(equal([1], holed)).toBe(false);
  const cycle = (leaf: number) => {
    const o: Record<string, unknown> = { leaf };
    o.self = o;
    o.list = [o];
    return o;
  };
  expect(equal(cycle(1), cycle(1))).toBe(true);
  expect(equal(cycle(1), cycle(2))).toBe(false);
});

test('arrays are compared and copied with their holes and own properties, and a sparse one without scanning its length', () => {
  const sparse = (unit: string) => {
    const a: unknown[] = [1];
    a.length = 2 ** 32 - 1;
    return Object.assign(a, { unit });
  };
  const holed = [1];
  holed.length = 2;
  for (const same of [equal, sameData]) {
    expect(same(sparse('a'), sparse('a'))).toBe(true);
    expect(same(sparse('a'), sparse('b'))).toBe(false);
    expect(same(holed, [1, undefined])).toBe(false);
  }
  expect(sameData(sparse('a'), copied(sparse('a')))).toBe(true);
  expect(sameData(holed, copied(holed))).toBe(true);
});

test('DataViews are compared by identity and not copied', () => {
  const view = () => new DataView(new ArrayBuffer(8));
  const a = view();
  expect(sameData({ a }, copied({ a }))).toBe(true);
  expect(sameData({ a }, { a: view() })).toBe(false);
  expect(sameData({ a }, { a: new Uint8Array(8) })).toBe(false);
});

test.each(DOORS)('%s installs a mark whose key alone changed and prepares it', (_, mount) => {
  const el = host();
  const m = mount(el, explicit());
  const old = explicit().marks[0]!;
  const prepare = vi.fn((...a: Parameters<Mark['prepare']>) => old.prepare(...a));
  const spy = vi.spyOn(m.chart, 'update');
  m.update({ marks: [{ ...old, key: 'replacement', prepare }] });
  expect(spy).toHaveBeenCalledTimes(1);
  expect(prepare).toHaveBeenCalled();
});

const capture = (o: unknown) =>
  typeof o === 'boolean' ? o : !!(o as AddEventListenerOptions | undefined)?.capture;
/** The document listeners added since the call and not removed since, by type, handler and capture. */
const documentListeners = () => {
  const add = vi.spyOn(document, 'addEventListener');
  const remove = vi.spyOn(document, 'removeEventListener');
  return {
    added: () => add.mock.calls.length,
    left: () => {
      const left = add.mock.calls.map(([t, f, o]) => [t, f, capture(o)] as const);
      for (const [t, f, o] of remove.mock.calls) {
        const i = left.findIndex(([a, b, c]) => a === t && b === f && c === capture(o));
        if (i >= 0) left.splice(i, 1);
      }
      return left;
    },
  };
};
type Pair = { x: number; a: number; b: number };

test('props rebuilt on every call with equal values read no column again and send nothing', () => {
  let reads = 0;
  const x = (d: Pair) => (reads++, d.x);
  const data = pair();
  const props = (): LineChartProps<Pair[]> => ({
    data,
    x,
    y: ['a', 'b'],
    xAxis: { label: 'x' },
    yAxis: { label: 'v' },
    colors: [RED, BLUE],
    ...BOX,
  });
  const c = lineChart(host(), props());
  const r = reads;
  expect(r).toBeGreaterThan(0);
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  c.update(props());
  expect(reads).toBe(r);
  expect(spy).not.toHaveBeenCalled();
});

test('a prop removed by an update goes back to what the chart does without it', async () => {
  const el = host();
  const like = (p: LineChartProps<Pair[]>) => {
    const ref = host();
    const r = lineChart(ref, p);
    expect(drawn(el)).toBe(drawn(ref));
    expect(el.textContent).toBe(ref.textContent);
    r.destroy();
    ref.remove();
  };
  const data = pair();
  const c = lineChart(el, { data, ...BOX, zoom: true, y: 'a', xAxis: { domain: [0, 20] } });
  const zoomed = c.chart;
  c.update({ zoom: undefined });
  expect(c.chart).not.toBe(zoomed);
  const before = drawn(el);
  await zoomIn(el);
  expect(drawn(el)).toBe(before);
  like({ data, ...BOX, y: 'a', xAxis: { domain: [0, 20] } });
  c.update({ y: undefined });
  like({ data, ...BOX, xAxis: { domain: [0, 20] } });
  c.update({ xAxis: undefined });
  like({ data, ...BOX });
  c.update({ data: undefined });
  like({ ...BOX });
});

test('a new inline callback on every call prepares and paints nothing, and the newest one is called', async () => {
  const fns = () => ({
    onClick: vi.fn(),
    onViewChange: vi.fn(),
    onHiddenChange: vi.fn(),
    onPointerChange: vi.fn(),
  });
  const props = (f: ReturnType<typeof fns>): TestProps => ({
    data: pair(),
    y: ['a', 'b'],
    zoom: true,
    legend: true,
    ...f,
  });
  const data = pair();
  const first = fns();
  const { el, c } = easy({ ...props(first), data });
  const [p, q] = [prepares, paints];
  const calls = [fns(), fns(), fns()];
  for (const f of calls) c.update({ ...props(f), data });
  expect([prepares, paints]).toEqual([p, q]);
  const newest = calls.at(-1)!;
  await zoomIn(el);
  hideFirst(el);
  hover(el, 50, 60);
  click(el, 50, 60);
  for (const k of Object.keys(newest) as (keyof typeof newest)[]) {
    expect(newest[k]).toHaveBeenCalled();
    for (const f of [first, ...calls.slice(0, -1)]) expect(f[k]).not.toHaveBeenCalled();
  }
});

test('a failed first lineChart leaves nothing behind, and good props on the same element draw', () => {
  const { media } = mockMedia(false);
  const el = schemed('light dark');
  expect(() => lineChart(el, { data: pair(), y: 'nope' as 'a', ...BOX })).toThrow(/no field "nope"/);
  expect(el.childElementCount).toBe(0);
  expect(media.listeners.size).toBe(0);
  lineChart(el, { data: pair(), ...BOX });
  expect(el.childElementCount).toBe(1);
  expect(shows(el, palette[0]!)).toBe(true);
});

test('create, destroy and create again on one element leave one root and one set of listeners', () => {
  const { media } = mockMedia(false);
  const el = schemed('light dark');
  const props: LineChartProps<Pair[]> = { data: pair(), y: ['a', 'b'], legend: true, ...BOX };
  const once = documentListeners();
  const baseline = lineChart(schemed('light dark'), props);
  const one = once.left().length;
  expect(one).toBeGreaterThan(0);
  const watched = media.listeners.size;
  baseline.destroy();
  vi.restoreAllMocks();
  const { media: again } = mockMedia(false);
  const docs = documentListeners();
  lineChart(el, props).destroy();
  const survivor = lineChart(el, props);
  expect(el.childElementCount).toBe(1);
  expect(docs.left()).toHaveLength(one);
  expect(again.listeners.size).toBe(watched);
  survivor.destroy();
});

test('a failed first draw destroys the features, removes their listeners and only its own root', () => {
  for (const draw of [plot, mount] as const) {
    const el = host();
    const other = el.appendChild(document.createElement('p'));
    let destroyed = 0;
    const observed: Feature = () => ({ destroy: () => void destroyed++ });
    const docs = documentListeners();
    expect(() =>
      draw(el, {
        ...explicit(),
        marks: [...twoLines(), throwing],
        use: [tooltip({ mode: 'x', title: String, value: String }), legend(), observed],
      }),
    ).toThrow('boom');
    expect(docs.added()).toBeGreaterThanOrEqual(2);
    expect(docs.left()).toEqual([]);
    expect(destroyed).toBe(1);
    expect([...el.children]).toEqual([other]);
    vi.restoreAllMocks();
  }
});

test('a failed first draw runs every cleanup when one throws and rethrows the draw error', () => {
  const el = host();
  const other = el.appendChild(document.createElement('p'));
  let destroyed = 0;
  const failing: Feature = () => ({
    destroy: () => {
      throw new Error('cleanup');
    },
  });
  const observed: Feature = () => ({ destroy: () => void destroyed++ });
  const docs = documentListeners();
  expect(() =>
    plot(el, { ...explicit(), marks: [...twoLines(), throwing], use: [failing, legend(), observed] }),
  ).toThrow('boom');
  expect(destroyed).toBe(1);
  expect(docs.left()).toEqual([]);
  expect([...el.children]).toEqual([other]);
});

test('a plot whose density query throws unwinds the observer and listeners it set up', () => {
  const el = host();
  const other = el.appendChild(document.createElement('p'));
  const docs = documentListeners();
  const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
  const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
  vi.spyOn(window, 'matchMedia').mockImplementation(() => {
    throw new Error('no media');
  });
  expect(() =>
    plot(el, { ...explicit(), width: undefined, height: undefined, marks: twoLines(), use: [legend()] }),
  ).toThrow('no media');
  expect(observe).toHaveBeenCalled();
  expect(disconnect).toHaveBeenCalled();
  expect(docs.left()).toEqual([]);
  expect([...el.children]).toEqual([other]);
});

test('a mount whose rollback fails before its features start restores the series hidden before the failure', () => {
  const el = host();
  let inits = 0;
  const flaky: Feature = () => {
    if (++inits === 2) throw new Error('flaky');
    return { destroy() {} };
  };
  const good = (): Options => ({ ...explicit(), marks: twoLines(), use: [flaky, legend(), grab] });
  const m = mount(el, { ...good(), defaults: false });
  hideFirst(el);
  expect(() => m.update({ hidden: ['b'], marks: [throwing] })).toThrow('boom');
  expect(el.childElementCount).toBe(0);
  m.update(good());
  expect(grabbed.hidden()).toEqual(['a']);
  expect(shows(el, RED)).toBe(false);
  expect(shows(el, BLUE)).toBe(true);
});

test('a mark release that throws while features are recreated fails the update and keeps a live chart', () => {
  const el = host();
  let releases = 0;
  const leaky: Mark = {
    ...throwing,
    prepare: () => ({ paint() {} }),
    release: () => {
      if (++releases === 1) throw new Error('release');
    },
  };
  const c = create<TestProps>(el, {}, p => ({
    options: { ...explicit(), marks: [...twoLines(), leaky] },
    features: { zoom: p.zoom },
    use: () => [...(p.zoom ? [zoom()] : []), grab],
  }));
  expect(() => c.update({ zoom: true })).toThrow('release');
  expect(releases).toBe(1);
  expect(el.childElementCount).toBe(1);
  expect(shows(el, RED)).toBe(true);
  c.destroy();
  expect(el.childElementCount).toBe(0);
});

test('a mount whose rollback fails plots again on the next update, even an unchanged one', () => {
  const el = host();
  let inits = 0;
  const flaky: Feature = () => {
    if (++inits === 2) throw new Error('flaky');
    return { destroy() {} };
  };
  const good = (): Options => ({ ...explicit(), marks: twoLines(), use: [flaky, grab] });
  const m = mount(el, { ...good(), defaults: false });
  expect(() => m.update({ marks: [throwing] })).toThrow('boom');
  expect(inits).toBe(2);
  expect(el.childElementCount).toBe(0);
  m.update(good());
  expect(inits).toBe(3);
  expect(el.childElementCount).toBe(1);
  expect(shows(el, RED)).toBe(true);
  const live = m.chart;
  m.update({ ...good(), marks: twoLines(BLUE, BLUE) });
  expect(m.chart).toBe(live);
  expect(shows(el, RED)).toBe(false);
  m.destroy();
  expect(el.childElementCount).toBe(0);
});

test('a lineChart whose first tick layout throws removes the listeners and only its own root', () => {
  const el = host();
  const other = el.appendChild(document.createElement('p'));
  const docs = documentListeners();
  expect(() =>
    lineChart(el, { data: pair(), y: ['a', 'b'], legend: true, xAxis: { format: boom }, ...BOX }),
  ).toThrow('boom');
  expect(docs.added()).toBeGreaterThanOrEqual(2);
  expect(docs.left()).toEqual([]);
  expect([...el.children]).toEqual([other]);
});

test('a failed update recovers: the last good options draw, answer hits and keep the window and hidden series', async () => {
  const el = host();
  el.style.cssText = 'width:200px;height:100px';
  const onPointerChange = vi.fn();
  const r = new Float64Array(11).fill(3);
  const good = (): PlotOptions => ({
    ...explicit(),
    onPointerChange,
    width: undefined,
    height: undefined,
    marks: [...twoLines(), dots({ label: 'b', x: XS, y: QUARTER, r, color: BLUE })],
    use: [zoom(), legend(), grab],
  });
  const m = mount(el, { ...good(), defaults: false });
  await zoomIn(el);
  const zoomed = grabbed.view().x;
  narrower(zoomed, grabbed.domain().x);
  hideFirst(el);
  expect(() => m.update({ marks: [throwing] })).toThrow('boom');
  const spy = vi.spyOn(m.chart, 'update');
  m.update(good());
  expect(spy).not.toHaveBeenCalled();
  expect(el.childElementCount).toBe(1);
  expect(grabbed.view().x).toEqual(zoomed);
  expect(grabbed.hidden()).toEqual(['a']);
  expect(shows(el, BLUE)).toBe(true);
  expect(shows(el, RED)).toBe(false);
  hover(el, 100, 75);
  expect(onPointerChange).toHaveBeenLastCalledWith(expect.objectContaining({ x: expect.any(Number) }));
  expect(grabbed.hit(100, 75, 100)?.mark.label).toBe('b');
  el.style.width = '300px';
  await nextFrame();
  await nextFrame();
  expect(el.querySelector('canvas')!.style.width).toBe('300px');
  expect(grabbed.view().x).toEqual(zoomed);
  expect(grabbed.hidden()).toEqual(['a']);
  expect(shows(el, BLUE)).toBe(true);
  expect(() => m.update({ marks: [throwing] })).toThrow('boom');
});

test('a failed update rolls back to a controlled view it dropped and to a pointer kept after its prop was dropped', () => {
  const el = host();
  const view = { x: [2 * DAY, 6 * DAY] as [number, number] };
  const m = mount(el, { ...explicit(), marks: twoLines(), view, pointer: { x: 5 * DAY }, use: [grab] });
  m.update({ pointer: undefined });
  expect(grabbed.pointer()).not.toBeNull();
  expect(() => m.update({ view: undefined, marks: [throwing] })).toThrow('boom');
  expect(grabbed.view().x).toEqual(view.x);
  expect(grabbed.pointer()).not.toBeNull();
});
const partCharts = [
  ['pieChart', pieChart, 'arcs', 'polar'],
  ['funnelChart', funnelChart, 'funnel', 'blank'],
  ['radialBarChart', radialBarChart, 'radialBars', 'polar'],
] as const;

test.each(partCharts)('%s picks label and value: named, guessed or positional', (_, chart, type, frame) => {
  const rows = visits();
  const guessed = chart.spec({ data: rows.map(({ source: s, visits: v }) => ({ v, s })) });
  expect(guessed).toMatchObject({ frame });
  expect(guessed).not.toHaveProperty('x');
  expect(partOf(guessed)).toMatchObject({ type, label: 'v', values: [1, 1], labels: ['search', 'direct'] });
  expect(partOf(chart.spec({ data: rows, value: 'visits' }))).toMatchObject({
    label: 'visits',
    labels: ['search', 'direct'],
  });
  expect(partOf(chart.spec({ data: rows, value: 'share', label: 'visits' }))).toMatchObject({
    values: [4, NaN],
    labels: ['1', '1'],
  });
  expect(partOf(chart.spec({ data: rows, label: 'share' }))).toMatchObject({
    label: 'visits',
    labels: ['4', ''],
  });
  expect(
    partOf(chart.spec({ data: rows, label: d => d.source.toUpperCase(), value: d => d.visits * 2 })),
  ).toMatchObject({ label: 'value', values: [2, 2], labels: ['SEARCH', 'DIRECT'] });
  expect(partOf(chart.spec({ data: { a: ['x', 'y'], b: ['p', 'q'], n: [3, 5] } }))).toMatchObject({
    label: 'n',
    values: [3, 5],
    labels: ['x', 'y'],
  });
  expect(partOf(chart.spec({ data: [{ day: '2026-11-01', n: 1 }], label: 'day' }))).toMatchObject({
    labels: ['2026-11-01'],
  });
  expect(
    partOf(
      chart.spec({
        data: [
          ['a', 1],
          ['b', 2],
        ],
      }),
    ),
  ).toMatchObject({ values: [1, 2], labels: ['a', 'b'] });
});

test.each(partCharts)(
  '%s color gives a part its own colour, one without it the colour of colors',
  (name, chart) => {
    const rows = [
      { ink: PURE, part: 'a', n: 2, size: 1 },
      { ink: null, part: 'b', n: 2, size: 1 },
      { ink: '', part: 'c', n: 0, size: 1 },
    ];
    const props = { data: rows, value: 'n', color: 'ink', colors: [RED, BLUE] } as const;
    // The colour field stands before the name in the row and is not taken for it.
    expect(partOf(chart.spec(props))).toMatchObject({ labels: ['a', 'b', 'c'], colors: [PURE, BLUE, RED] });
    expect(partOf(chart.spec({ ...props, colors: { b: '#00ffff' } })).colors).toEqual([
      PURE,
      '#00ffff',
      palette[2],
    ]);
    expect(
      partOf(chart.spec({ ...props, color: (r, i) => (r.part === 'b' || i === 2 ? BLUE : null) })),
    ).toEqual(expect.objectContaining({ colors: [RED, BLUE, BLUE] }));
    expect(
      partOf(chart.spec({ data: { ink: [PURE, BLUE], part: ['a', 'b'], n: [1, 2] }, color: 'ink' })),
    ).toMatchObject({ labels: ['a', 'b'], colors: [PURE, BLUE] });
    const unnamed = partOf(chart.spec({ data: [{ ink: PURE, n: 1 }], color: 'ink' }));
    expect([unnamed.labels, unnamed.colors]).toEqual([undefined, [PURE]]);
    expect(partOf(chart.spec({ ...props, color: () => undefined })).colors).toEqual([RED, BLUE, RED]);
    expect(() => chart.spec({ ...props, color: 'size' } as never)).toThrow(
      `${name}: color "size" is number, not CSS colours as text`,
    );
    expect(() => chart.spec({ ...props, color: 'nope' } as never)).toThrow('there is no field "nope"');
    expect(() => chart.spec({ data: [], color: 'ink' } as never)).not.toThrow();
  },
);

test.each(partCharts)(
  '%s color reaches the picture, the legend, the tooltip and the PNG, and follows update()',
  async (_, chart) => {
    const el = host();
    el.style.setProperty('--ink', PURE);
    const data = [
      { ink: 'var(--ink)', part: 'a', n: 4 },
      { ink: null, part: 'b', n: 4 },
    ];
    const c = chart(el, {
      data,
      color: 'ink',
      colors: [RED, BLUE],
      legend: true,
      table: true,
      width: 300,
      height: 300,
      animate: false,
    });
    const { chart: core } = c;
    const swatches = () => entriesOf(el).map(e => getComputedStyle(e.firstElementChild!).backgroundColor);
    expect([shows(el, PURE), shows(el, BLUE), shows(el, RED)]).toEqual([true, true, false]);
    expect(swatches()).toEqual(['rgb(0, 255, 0)', 'rgb(0, 0, 255)']);
    groupOf(el).focus();
    await keys('{Home}');
    expect(tipColors(el)).toEqual(['rgb(0, 255, 0)']);
    (document.activeElement as HTMLElement).blur();
    viewData(el).click();
    expect(dataOf(el)!.head.slice(0, 2)).toEqual(['part', 'n']);
    const green = [...rgb(PURE), 255].join();
    const { all } = await decode(await toBlob(core, { scale: 1 }));
    expect(Array.from({ length: all.length / 4 }, (_, i) => all.slice(i * 4, i * 4 + 4).join())).toContain(
      green,
    );
    expect(() => c.update({ color: 'n' } as never)).toThrow('color "n" is number, not CSS colours as text');
    c.update({ color: undefined, label: 'part' });
    expect([shows(el, PURE), shows(el, RED)]).toEqual([false, true]);
    expect(swatches()).toEqual(['rgb(255, 0, 0)', 'rgb(0, 0, 255)']);
    c.update({ color: r => (r.part === 'b' ? PURE : null) });
    expect(swatches()).toEqual(['rgb(255, 0, 0)', 'rgb(0, 255, 0)']);
    expect(c.chart).toBe(core);
  },
);

test.each(partCharts)(
  'the tooltip of %s with no names has the colour of the part, by the pointer and by the keys',
  async (_, chart) => {
    for (const props of [
      {
        data: [
          { n: 4, ink: RED },
          { n: 3, ink: BLUE },
        ],
        color: 'ink',
      },
      { data: [4, 3], colors: [RED, BLUE] },
    ]) {
      const el = host();
      const c = chart(el, { ...props, width: 300, height: 300, animate: false } as never);
      const inner = internalsOf(c);
      const { px, py } = inner.row(inner.marks()[0]!, 1)!;
      hover(el, px, py);
      expect(tipColors(el)).toEqual(['rgb(0, 0, 255)']);
      groupOf(el).focus();
      await keys('{Home}');
      expect(tipColors(el)).toEqual(['rgb(255, 0, 0)']);
      await keys('{End}');
      expect(tipColors(el)).toEqual(['rgb(0, 0, 255)']);
      (document.activeElement as HTMLElement).blur();
    }
  },
);

test('funnelChart draws its fill over color, which its legend keeps', () => {
  const el = host();
  const data = [
    { ink: PURE, part: 'a', n: 4 },
    { ink: PURE, part: 'b', n: 2 },
  ];
  funnelChart(el, {
    data,
    color: 'ink',
    fill: gradient(RED, RED),
    text: false,
    width: 300,
    height: 300,
    animate: false,
  });
  expect([shows(el, RED), shows(el, PURE)]).toEqual([true, false]);
  expect(entriesOf(el).map(e => getComputedStyle(e.firstElementChild!).backgroundColor)).toEqual([
    'rgb(0, 255, 0)',
    'rgb(0, 255, 0)',
  ]);
});

test("pieChart's centre with a caption alone writes the total as the tooltip writes a value, and follows the data, the locale and update()", () => {
  const el = host();
  const data = [
    { part: 'a', n: 1234.5 },
    { part: 'b', n: 0.256 },
    { part: 'c', n: 0 },
    { part: 'd', n: -40 },
  ];
  const props = {
    data,
    inner: 0.6,
    text: false,
    legend: false,
    width: 300,
    height: 300,
    animate: false,
  } as const;
  const c = pieChart(el, { ...props, hidden: ['b'], center: { caption: 'visits' } });
  const { chart } = c;
  const centre = () =>
    [...el.querySelectorAll('div')]
      .filter(d => !d.children.length && d.style.lineHeight && d.textContent)
      .map(d => d.textContent);
  expect(centre()).toEqual(['1,234.76', 'visits']);
  c.update({ locale: 'de-DE' });
  expect(centre()).toEqual(['1.234,76', 'visits']);
  c.update({ center: total => ({ caption: `of ${Math.round(total)}` }) });
  expect(centre()).toEqual(['1.234,76', 'of 1235']);
  c.update({ data: [{ part: 'a', n: 2000 }] });
  expect(centre()).toEqual(['2.000', 'of 2000']);
  c.update({ center: { value: '2k', caption: 'visits' } });
  expect(centre()).toEqual(['2k', 'visits']);
  c.update({ center: { caption: 'visits' }, locale: undefined });
  expect(centre()).toEqual(['2,000', 'visits']);
  const none = 'arcs: center takes a value, a caption or both';
  for (const center of [{}, () => ({}), { color: RED }] as never[])
    expect(() => c.update({ center })).toThrow(none);
  expect(centre()).toEqual(['2,000', 'visits']);
  expect(c.chart).toBe(chart);
  expect(() => pieChart.spec({ ...props, center: {} as never })).toThrow(none);
  expect(() => pieChart.spec({ data: [], center: {} as never })).toThrow(none);
});

test.each(partCharts)('%s with no text field draws parts without names', (_, chart) => {
  for (const data of [
    [{ n: 3 }, { n: 5 }],
    [3, 5],
  ]) {
    const { values: v, labels } = partOf(chart.spec({ data: data as { n: number }[] }));
    expect(v).toEqual([3, 5]);
    expect(labels).toBeUndefined();
  }
  const el = host();
  chart(el, { data: [3, 5], width: 300, height: 300 });
  expect(entriesOf(el)).toEqual([]);
});

test.each(partCharts)('%s errors name the chart, the fields and the props to pass', (name, chart) => {
  const rows = visits();
  expect(() => chart.spec({ data: rows })).toThrow(
    new RegExp(
      `^${name}: .*"visits", "share".* The fields are source \\(text\\), visits \\(number\\), share \\(number\\)\\. Pass value as one of them\\.$`,
    ),
  );
  expect(() => chart.spec({ data: [{ a: 'x', b: '5' }] })).toThrow(
    /no field of numbers for value; "b" holds numbers as text.*Pass value as a field of numbers\.$/,
  );
  expect(() => chart.spec({ data: rows, value: 'source' as 'visits' })).toThrow(
    /value "source" is text, not numbers/,
  );
  expect(() => chart.spec({ data: rows, label: 'nope' as 'source' })).toThrow(
    /no field "nope".*Pass label as/,
  );
  expect(() => chart.spec({ data: rows, value: () => 'x' })).toThrow(/accessor value is text, not numbers/);
  for (const wrong of [{ x: 'source' }, { y: 'visits' }, { x: false }, { y: false }])
    expect(() => chart.spec({ data: rows, value: 'visits', ...wrong } as object)).toThrow(
      `${name}: use label and value, not x and y`,
    );
  for (const wrong of [
    { xAxis: {} },
    { yAxis: { label: 'v' } },
    { zoom: true },
    { xAxis: false },
    { yAxis: false },
    { zoom: false },
  ])
    expect(() => chart.spec({ data: rows, value: 'visits', ...wrong } as object)).toThrow(
      `${name}: ${Object.keys(wrong)[0]} does not apply, as there are no axes`,
    );
});

test.each(partCharts)(
  '%s with no data chooses nothing and throws nothing, and later data draws',
  (_, chart) => {
    for (const data of [undefined, null, []])
      expect(chart.spec({ data, label: 'a', value: 'b' } as object).marks).toEqual([]);
    const el = host();
    const c = chart(el, { ...BOX, colors: [RED] });
    expect(shows(el, RED)).toBe(false);
    c.update({ data: visits(), value: 'visits' });
    expect(shows(el, RED)).toBe(true);
  },
);

test.each(partCharts)('%s installs no zoom while data is pending', (_, chart) => {
  for (const data of [undefined, null, []]) {
    const count = (props: object) => chart.spec({ data, ...props } as object).use!.length;
    expect(count({ zoom: true })).toBe(count({}));
    expect(count({ zoom: {} })).toBe(count({}));
  }
});

test.each(partCharts)(
  '%s colours follow the theme and wrap, and the chart props reach plot()',
  (_, chart) => {
    const props = { data: visits(), value: 'visits' } as const;
    expect(partOf(chart.spec(props)).colors).toEqual(palette.slice(0, 2));
    expect(partOf(chart.spec({ ...props, theme: 'dark' })).colors).toEqual(paletteDark.slice(0, 2));
    expect(partOf(chart.spec({ ...props, colors: [RED] })).colors).toEqual([RED, RED]);
    const given = { ...SIZE, description: 'visits', hidden: ['visits'] };
    expect(chart.spec({ ...props, ...given })).toMatchObject(given);
  },
);

test.each(partCharts)(
  '%s lists two or more parts in a legend unless it is false or they are all named',
  (name, chart) => {
    const names = (props: object) => {
      const el = host();
      chart(el, { data: visits(), value: 'visits', width: 300, height: 300, ...props });
      return entriesOf(el).map(e => e.textContent);
    };
    expect(names({})).toEqual(name === 'pieChart' ? ['search', 'direct'] : []);
    expect(names({ legend: {} })).toEqual(['search', 'direct']);
    expect(names({ legend: false })).toEqual([]);
    expect(names({ data: visits().slice(0, 1) })).toEqual([]);
  },
);

test.each(partCharts)(
  '%s sends nothing for an identical update and redraws after a dataVersion bump',
  (name, chart) => {
    const data = { name: ['a', 'b'], n: new Float64Array([3, 3]) };
    const props = () => ({ data, label: 'name', value: 'n', colors: [RED, BLUE], ...BOX }) as const;
    const el = host();
    const c = chart(el, props());
    const spy = vi.spyOn(c.chart, 'update');
    c.update(props());
    expect(spy).not.toHaveBeenCalled();
    // Only the funnel had no legend, as it has room for every name, and is laid out again.
    c.update({ legend: {} });
    expect(keysOf(spy)).toEqual(name === 'funnelChart' ? [['focused']] : []);
    spy.mockClear();
    const before = drawn(el);
    data.n[1] = 1;
    c.update({ dataVersion: 1 });
    expect(keysOf(spy)).toEqual([['marks']]);
    expect(drawn(el)).not.toBe(before);
  },
);

test.each(partCharts)(
  '%s answers the tooltip with the part and its value, also after new data',
  (_, chart) => {
    const el = host();
    const c = chart(el, { data: visits(), value: 'visits', ...BOX, legend: false, inner: 0.3 } as object);
    const live = c.chart;
    // Inside the second slice of the pie, the second stage and, on the second ring, the second bar.
    const at = { pieChart: [20, 50], funnelChart: [50, 75], radialBarChart: [74, 50] }[_] as [number, number];
    hover(el, ...at);
    expect(tipRows(el)).toEqual(['direct: 1']);
    c.update({
      data: [
        { source: 'a', visits: 1234.567 },
        { source: 'b', visits: 1234.567 },
      ],
    } as object);
    hover(el, ...at);
    expect(tipRows(el)).toEqual(['b: 1,234.57']);
    c.update({
      data: [
        { source: 'a', visits: 1 },
        { source: null, visits: 1 },
      ],
    } as object);
    hover(el, ...at);
    expect(tipRows(el)).toEqual(['visits: 1']);
    expect(c.chart).toBe(live);
    c.update({ tooltip: false });
    hover(el, ...at);
    expect(tipRows(el)).toBeUndefined();
  },
);

test('pieChart sends nothing when its centre is replaced by an equal one', () => {
  const el = host();
  const data = visits();
  const props = () =>
    ({ data, value: 'visits', inner: 0.6, center: { value: '3', caption: 'in all' }, ...BOX }) as const;
  const c = pieChart(el, props());
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(spy).not.toHaveBeenCalled();
  c.update({ center: { value: '3', caption: 'all told' } });
  expect(keysOf(spy)).toEqual([['marks']]);
  const font = () => ({ value: '3', font: { family: 'serif', weight: 'bold' as const } });
  c.update({ center: font() });
  spy.mockClear();
  c.update({ center: font() });
  expect(spy).not.toHaveBeenCalled();
});

test('pieChart, funnelChart and radialBarChart pass their own props to the mark', () => {
  const props = { data: visits(), value: 'visits' } as const;
  expect(partOf(pieChart.spec(props)).rest).toEqual({ key: 'pie', label: 'visits', text: true });
  expect(
    partOf(pieChart.spec({ ...props, inner: 0.6, text: false, sweep: 0.3, center: 'All' })).rest,
  ).toEqual({
    key: 'pie',
    label: 'visits',
    inner: 0.6,
    sweep: 0.3,
    center: 'All',
  });
  const total = (n: number) => `${n}`;
  expect(partOf(pieChart.spec({ ...props, center: total })).rest).toMatchObject({ center: total });
  const centre = { value: '1 240', caption: 'users' };
  expect(partOf(pieChart.spec({ ...props, center: centre })).rest).toMatchObject({ center: centre });
  const both = () => centre;
  expect(partOf(pieChart.spec({ ...props, center: both })).rest).toMatchObject({ center: both });
  const fill = gradient(RED, BLUE);
  expect(partOf(funnelChart.spec(props)).rest).toEqual({ key: 'funnel', label: 'visits', text: true });
  expect(partOf(funnelChart.spec({ ...props, text: false, fill })).rest).toEqual({
    key: 'funnel',
    label: 'visits',
    fill,
  });
  expect(partOf(radialBarChart.spec(props)).rest).toEqual({ key: 'radialBar', label: 'visits' });
  expect(partOf(radialBarChart.spec({ ...props, max: 100, sweep: 0.35, inner: 0.5 })).rest).toEqual({
    key: 'radialBar',
    label: 'visits',
    max: 100,
    sweep: 0.35,
    inner: 0.5,
  });
});

test('pieChart passes stroke and strokeWidth to its slices; a negative strokeWidth throws from the chart and from update', () => {
  const props = { data: visits(), value: 'visits' } as const;
  expect(partOf(pieChart.spec({ ...props, stroke: '#fff', strokeWidth: 2 })).rest).toEqual({
    key: 'pie',
    label: 'visits',
    text: true,
    stroke: '#fff',
    strokeWidth: 2,
  });
  expect(() => pieChart.spec({ ...props, strokeWidth: -1 })).toThrow('strokeWidth takes 0 or more');
  const c = pieChart(host(), { ...props, ...BOX });
  expect(() => c.update({ strokeWidth: -1 })).toThrow('strokeWidth takes 0 or more');
  expect(() => pieChart.spec({ data: [], strokeWidth: -1 })).toThrow('strokeWidth takes 0 or more');
  const empty = pieChart(host(), { data: [], ...BOX });
  expect(() => empty.update({ strokeWidth: Infinity })).toThrow('strokeWidth takes 0 or more');
});

const leadersIn = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(d => d.style.transform.startsWith('rotate'));
const textsIn = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('div')]
    .filter(d => !d.children.length && d.style.lineHeight && d.textContent)
    .map(d => d.textContent);
const square = { width: 300, height: 300, margin: ZERO, animate: false, legend: false } as const;
const pieLaid = (props: Record<string, unknown>) => {
  const el = host();
  let layout!: Layout;
  const chart = pieChart(el, { ...square, ...props, onLayout: (l: Layout) => (layout = l) } as never);
  return { el, chart, circle: () => [layout.cx, layout.cy, layout.r], layout: () => layout };
};

test("pieChart's text: 'outside' names both slices of a binary pie outside with leaders, the outline-only one too, the shares inside", () => {
  const { el, circle } = pieLaid({
    data: [
      ['Yes', 1],
      ['No', 7],
    ],
    text: 'outside',
    colors: ['none', '#1f77b4'],
    stroke: '#444',
    width: 400,
  });
  const [cx, cy, r] = circle() as number[];
  expect(textsIn(el)).toEqual(['88%', 'No', '13%', 'Yes']);
  expect(leadersIn(el)).toHaveLength(2);
  for (const d of el.querySelectorAll<HTMLElement>('div')) {
    if (d.children.length || !d.style.lineHeight || !d.textContent) continue;
    const [l, t, w] = [d.style.left, d.style.top, d.style.width].map(parseFloat) as [number, number, number];
    const far = Math.hypot(l + w / 2 - cx!, t + 8 - cy!);
    expect(d.textContent!.endsWith('%') ? far < r! : far > r!, d.textContent!).toBe(true);
  }
});

test("pieChart's circle gives up the widest label outside on each side, and is as on 0.9.1 with none outside", () => {
  const two = (a: string, b: string) => [
    [a, 1],
    [b, 1],
  ];
  expect(pieLaid({ data: two('a', 'b') }).circle()).toEqual([150, 150, 150]);
  expect(pieLaid({ data: two('a', 'b'), margin: undefined }).circle()).toEqual([150, 150, 142]);
  const { el, circle } = pieLaid({ data: two('Yes', 'No'), text: 'outside' });
  const width = (text: string) =>
    parseFloat([...el.querySelectorAll('div')].find(d => d.textContent === text)!.style.width);
  const [left, right] = [width('No') + 18, width('Yes') + 18];
  const [cx, cy, r] = circle() as number[];
  expect(r).toBeCloseTo((300 - left - right) / 2, 4);
  expect(cx).toBeCloseTo(left + (300 - left - right) / 2, 4);
  expect(cy).toBe(150);
});

test('pieChart keeps a given margin, and a label outside that then leaves the chart drops with its leader', () => {
  const margin = { top: -150, right: 0, bottom: 0, left: 0 };
  const { el, layout } = pieLaid({
    data: [
      ['first', 1],
      ['most', 98],
      ['last', 1],
    ],
    text: 'outside',
    margin,
  });
  expect(layout().margin).toEqual(margin);
  expect(textsIn(el).filter(t => !t!.endsWith('%'))).toEqual(['most']);
  expect(leaderRuns(el)).toHaveLength(1);
});

test("pieChart fits a donut's centre against the circle that labels outside leave", () => {
  const props = {
    data: [
      ['Yes', 1],
      ['No', 1],
    ],
    inner: 0.25,
    center: { value: '1', caption: 'c' },
    width: 200,
    height: 200,
  } as const;
  expect(textsIn(pieLaid(props).el)).toContain('c');
  const outside = pieLaid({ ...props, text: 'outside' });
  expect(leadersIn(outside.el)).toHaveLength(2);
  expect(textsIn(outside.el)).not.toContain('c');
});

test('an update of pieChart that lets its last label outside fit inside grows the circle back', () => {
  const { el, chart, circle } = pieLaid({
    data: [
      ['a', 98],
      ['b', 2],
    ],
  });
  expect(circle()[2]).toBeLessThan(150);
  expect(leadersIn(el)).toHaveLength(1);
  chart.update({
    data: [
      ['a', 1],
      ['b', 1],
    ],
  });
  expect(circle()).toEqual([150, 150, 150]);
  expect(leadersIn(el)).toHaveLength(0);
});

test('pieChart refuses another string as text, at build and at update, and keeps its chart', () => {
  const message = `pieChart: text takes true, false or 'outside', not "inside"`;
  const props = { data: visits(), value: 'visits' } as const;
  expect(() => pieChart.spec({ ...props, text: 'inside' as 'outside' })).toThrow(message);
  expect(() => pieChart.spec({ text: 'inside' as 'outside' })).toThrow(message);
  expect(partOf(pieChart.spec({ ...props, text: 'outside' })).rest).toEqual({
    key: 'pie',
    label: 'visits',
    text: true,
    outside: true,
  });
  const el = host();
  const c = pieChart(el, { ...props, ...square, text: 'outside' });
  const before = textsIn(el);
  expect(before).toContain('search');
  expect(() => c.update({ text: 'inside' as 'outside' })).toThrow(message);
  expect(textsIn(el)).toEqual(before);
});

test('types: the part charts check field names and take no axis props', () => {
  const rows = visits();
  const columns = { name: ['a'], n: new Float64Array([1]) };
  for (const chart of [pieChart, funnelChart, radialBarChart] as const) {
    expectTypeOf(chart.spec({ data: rows, label: 'source', value: 'share' })).toEqualTypeOf<Options>();
    const c = chart(host(), { data: rows, value: d => d.visits });
    c.update({ label: 'source', value: 'visits' });
    chart.spec({ data: columns, label: 'name', value: 'n' });
    chart.spec({ label: 'anything' });
    expect(chart.spec({ data: [] }).marks).toEqual([]);
    const later = chart(host(), {});
    later.update({ data: rows, value: 'visits' });
    const wrong = () => {
      // @ts-expect-error not a field of the rows
      chart.spec({ data: rows, label: 'nope' });
      // @ts-expect-error a text field is not a value
      chart.spec({ data: rows, value: 'source' });
      // @ts-expect-error not a column
      chart.spec({ data: columns, label: 'nope' });
      // @ts-expect-error a text column is not a value
      chart.spec({ data: columns, value: 'name' });
      // @ts-expect-error a number array has no fields to name
      chart.spec({ data: [1, 2], value: 'value' });
      // @ts-expect-error pairs have no fields to name
      chart.spec({ data: [['a', 1]], label: 'x' });
      // @ts-expect-error not a field of the rows
      c.update({ label: 'nope' });
      // @ts-expect-error not a field of the rows
      later.update({ data: rows, label: 'nope' });
      // @ts-expect-error parts have no x
      chart.spec({ data: rows, x: 'source' });
      // @ts-expect-error parts have no y
      chart.spec({ data: rows, y: 'visits' });
      // @ts-expect-error there are no axes
      chart.spec({ data: rows, yAxis: {} });
      // @ts-expect-error there are no axes
      chart.spec({ data: rows, xAxis: {} });
      // @ts-expect-error there are no axes
      chart.spec({ data: rows, zoom: true });
      // @ts-expect-error there are no axes
      chart.spec({ data: rows, view: {} });
    };
    expect(wrong).toBeTypeOf('function');
  }
  expectTypeOf<NonNullable<PieProps<Visit[]>['inner']>>().toEqualTypeOf<number>();
});
type RadarMark = { axes: string[]; hi: number; fill: number; values: Col; color: string };
const radarOf = (o: Options) => {
  const [grid, ...shapes] = o.marks;
  expect(grid).toMatchObject({ type: 'radar-grid', key: 'radar-grid' });
  const { axes, hi } = grid!.options as RadarMark;
  return {
    axes,
    hi,
    shapes: shapes.map(m => {
      const { values: v, color, fill } = m.options as RadarMark;
      expect(m).toMatchObject({ type: 'radar', key: `shape:${m.label}`, group: m.label });
      return { label: m.label, values: Array.from(v), color, fill };
    }),
  };
};
const shapesOf = (o: Options) => radarOf(o).shapes.map(s => [s.label, s.values]);

test('radarChart picks spokes and shapes: guessed, named or positional', () => {
  const rows = ratings();
  const guessed = radarChart.spec({ data: rows.map(({ feature, ...n }) => ({ ...n, feature })) });
  expect(guessed).toMatchObject({ frame: 'polar' });
  expect(guessed).not.toHaveProperty('x');
  expect(radarOf(guessed)).toEqual({
    axes: ['screen', 'sound', 'price', 'size'],
    hi: 4,
    shapes: [
      { label: 'a', values: [1, 3, 4, 4], color: palette[0], fill: 0.15 },
      { label: 'b', values: [2, NaN, 2, -2], color: palette[1], fill: 0.15 },
    ],
  });
  expect(shapesOf(radarChart.spec({ data: rows, y: ['b', 'a'] }))).toEqual([
    ['b', [2, NaN, 2, -2]],
    ['a', [1, 3, 4, 4]],
  ]);
  expect(shapesOf(radarChart.spec({ data: rows, y: 'a' }))).toEqual([['a', [1, 3, 4, 4]]]);
  const numbered = radarChart.spec({ data: rows, x: 'a' });
  expect(radarOf(numbered).axes).toEqual(['1', '3', '4', '4']);
  expect(shapesOf(numbered)).toEqual([['b', [2, NaN, 2, -2]]]);
  const read = radarChart.spec({
    data: rows,
    x: d => d.feature.toUpperCase(),
    y: [d => d.a * 2, 'b'],
  });
  expect(radarOf(read).axes[0]).toBe('SCREEN');
  expect(radarOf(read).shapes.map(s => s.label)).toEqual(['y1', 'b']);
  const dated = [{ day: '2026-11-01', when: 'early', n: 1 }];
  expect(radarOf(radarChart.spec({ data: dated })).axes).toEqual(['early']);
  expect(radarOf(radarChart.spec({ data: dated, x: 'day' })).axes).toEqual(['2026-11-01']);
  expect(radarOf(radarChart.spec({ data: { a: ['x', null], n: new Float64Array([3, 5]) } }))).toMatchObject({
    axes: ['x', ''],
    shapes: [{ label: 'n', values: [3, 5] }],
  });
  expect(
    radarOf(
      radarChart.spec({
        data: [
          ['a', 1],
          ['b', 2],
        ],
      }),
    ),
  ).toMatchObject({ axes: ['a', 'b'], shapes: [{ label: 'y', values: [1, 2] }] });
  expect(radarOf(radarChart.spec({ data: [3, 5] }))).toMatchObject({
    axes: ['', ''],
    shapes: [{ label: 'value', values: [3, 5] }],
  });
});

test('radarChart errors name the chart, the fields and the props to pass', () => {
  const rows = ratings();
  expect(() => radarChart.spec({ data: [{ a: 'x', b: '5' }] })).toThrow(
    /^radarChart: there is no field of numbers for y; "b" holds numbers as text.*Pass y as a field of numbers\.$/,
  );
  expect(() => radarChart.spec({ data: rows, y: 'feature' as 'a' })).toThrow(
    /y "feature" is text, not numbers/,
  );
  expect(() => radarChart.spec({ data: rows, x: 'nope' as 'a' })).toThrow(/no field "nope".*Pass x as/);
  expect(() => radarChart.spec({ data: rows, y: () => 'x' })).toThrow(/accessor y1 is text, not numbers/);
  for (const wrong of [{ label: 'feature' }, { value: 'a' }, { label: false }])
    expect(() => radarChart.spec({ data: rows, ...wrong } as object)).toThrow(
      'radarChart: use x and y, not label and value',
    );
  for (const k of ['xAxis', 'yAxis', 'zoom'])
    for (const v of [{}, false])
      expect(() => radarChart.spec({ data: rows, [k]: v } as object)).toThrow(
        `radarChart: ${k} does not apply, as there are no axes`,
      );
});

test('pieChart, radialBarChart and sunburstChart reach r from the centre of their layout; a radar stays inside it', () => {
  const was = devicePixelRatio;
  type Draw = (el: HTMLElement, onLayout: (l: Layout) => void) => unknown;
  const laid = (draw: Draw) => {
    const el = host();
    let layout!: Layout;
    draw(el, l => (layout = l));
    return { el, ...(layout as Required<Pick<Layout, 'cx' | 'cy' | 'r'>>) };
  };
  const tree = { name: 'All', children: [{ name: 'a', value: 1 }] };
  try {
    for (const dpr of [1, 2]) {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      for (const margin of [undefined, { left: 30, top: 4 }]) {
        const size = { width: 201, height: 121, animate: false, legend: false, margin } as const;
        const parts = { ...size, data: visits().slice(0, 1), value: 'visits' } as const;
        const charts: [string, Draw][] = [
          ['pie', (el, onLayout) => pieChart(el, { ...parts, onLayout })],
          ['radial bars', (el, onLayout) => radialBarChart(el, { ...parts, onLayout })],
          ['sunburst', (el, onLayout) => sunburstChart(el, { ...size, data: tree, onLayout })],
        ];
        for (const [name, draw] of charts) {
          const { el, cx, cy, r } = laid(draw);
          const at = `${name} at dpr ${dpr}, margin ${JSON.stringify(margin)}`;
          expect(r, at).toBeGreaterThan(40);
          // Whole pixels, as the helper blends neighbours at a fraction; just inside is as filled as further in.
          const [inside, deeper, outside] = [2, 8, -1].map(k => (c: number) => Math.ceil(c + r) - 1 - k);
          const [x, y] = [Math.floor(cx), Math.floor(cy)];
          const fill = pixel(el, deeper!(cx), y);
          expect(fill[3], at).toBeGreaterThan(0);
          expect(pixel(el, inside!(cx), y), at).toEqual(fill);
          expect(pixel(el, outside!(cx), y)[3], at).toBe(0);
          expect(pixel(el, x, inside!(cy)), at).toEqual(pixel(el, x, deeper!(cy)));
          expect(pixel(el, x, outside!(cy))[3], at).toBe(0);
        }
      }
    }
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }

  const data = ratings().map(d => ({ ...d, a: 10 }));
  const { el, cx, cy, r } = laid((el, onLayout) =>
    radarChart(el, { data, y: 'a', width: 300, height: 200, animate: false, colors: [RED], onLayout }),
  );
  const c = el.querySelector('canvas')!;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let far = 0;
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3]! && d[i]! > d[i + 1]! + 100 && d[i]! > d[i + 2]! + 100) {
      const [x, y] = [((i / 4) % c.width) / devicePixelRatio, Math.floor(i / 4 / c.width) / devicePixelRatio];
      far = Math.max(far, Math.hypot(x - cx, y - cy));
    }
  expect(far).toBeGreaterThan(r / 2);
  expect(far).toBeLessThan(r);
});

test('radarChart with no data chooses nothing, throws nothing and installs no zoom, and later data draws', () => {
  for (const data of [undefined, null, []]) {
    const spec = (props: object) => radarChart.spec({ data, x: 'a', y: 'b', ...props } as object);
    expect(spec({}).marks).toEqual([]);
    expect(spec({ zoom: true }).use!.length).toBe(spec({}).use!.length);
  }
  const el = host();
  const c = radarChart(el, { ...BOX, colors: [RED] });
  expect(shows(el, RED)).toBe(false);
  c.update({ data: ratings() });
  expect(shows(el, RED)).toBe(true);
});

test('radarChart passes max and fill to the mark, colours wrap, and the chart props reach plot()', () => {
  const props = { data: ratings(), colors: [RED] };
  const { hi, shapes } = radarOf(radarChart.spec({ ...props, max: 10, fill: 0 }));
  expect(hi).toBe(10);
  expect(shapes.map(s => [s.color, s.fill])).toEqual([
    [RED, 0],
    [RED, 0],
  ]);
  const onDark = radarOf(radarChart.spec({ data: ratings(), theme: 'dark' }));
  expect(onDark.shapes.map(s => s.color)).toEqual(paletteDark.slice(0, 2));
  const given = { ...SIZE, description: 'phones', hidden: ['a'] };
  expect(radarChart.spec({ ...props, ...given })).toMatchObject(given);
});

test('radarChart lists two or more shapes in a legend unless it is false, and hides them', () => {
  const names = (props: object) => {
    const el = host();
    radarChart(el, { data: ratings(), width: 300, height: 300, ...props });
    return entriesOf(el).map(e => e.textContent);
  };
  expect(names({})).toEqual(['a', 'b']);
  expect(names({ y: 'a' })).toEqual([]);
  expect(names({ legend: false })).toEqual([]);

  const el = host();
  const onHiddenChange = vi.fn();
  radarChart(el, {
    data: ratings(),
    width: 300,
    height: 300,
    animate: false,
    colors: [RED, BLUE],
    onHiddenChange,
  });
  expect(shows(el, RED)).toBe(true);
  hideFirst(el);
  expect(onHiddenChange).toHaveBeenCalledWith(['a']);
  expect(shows(el, RED)).toBe(false);
  expect(shows(el, BLUE)).toBe(true);
  const given = host();
  radarChart(given, { data: ratings(), ...BOX, legend: false, colors: [RED, BLUE], hidden: ['b'] });
  expect(shows(given, RED)).toBe(true);
  expect(shows(given, BLUE)).toBe(false);
});

test('radarChart sends nothing for an identical update and redraws after a dataVersion bump', () => {
  const data = { name: ['p', 'q', 'r'], n: new Float64Array([3, 3, 3]), m: [1, 1, 1] };
  const props = () => ({ data, x: 'name', y: ['n', 'm'], max: 4, colors: [RED, BLUE], ...BOX }) as const;
  const el = host();
  const c = radarChart(el, props());
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(spy).not.toHaveBeenCalled();
  const before = drawn(el);
  data.n[1] = 1;
  c.update({ dataVersion: 1 });
  expect(keysOf(spy)).toEqual([['marks']]);
  expect(drawn(el)).not.toBe(before);
});

test('radarChart answers the tooltip with the spoke, the shape and its value, also after new data', () => {
  const el = host();
  const props = { ...BOX, max: 1, legend: false };
  const row = (feature: string, a: number | null) => ({ feature, a });
  const ring = (a: number | null) => ['N', 'E', 'S', 'W'].map(f => row(f, f === 'N' ? a : null));
  const c = radarChart(el, { ...props, data: ring(1234.567) });
  const live = c.chart;
  // The first spoke runs up to the rim, 25 px out at least; the corners of the rest are at the centre.
  hover(el, 50, 25);
  expect(tipRows(el)).toEqual(['N · a: 1,234.57']);
  c.update({ data: ring(2) });
  hover(el, 50, 25);
  expect(tipRows(el)).toEqual(['N · a: 2']);
  expect(c.chart).toBe(live);
  c.update({ data: ring(null).map(r => ({ ...r, a: r.feature === 'E' ? 1 : null })) });
  hover(el, 45, 55);
  expect(tipRows(el)).toEqual(['W · a: –']);
  c.update({ data: [{ a: 5 }] as never });
  hover(el, 50, 25);
  expect(tipRows(el)).toEqual(['a: 5']);
  c.update({ tooltip: false });
  hover(el, 50, 25);
  expect(tipRows(el)).toBeUndefined();
});

test('radarChart answers the tooltip with the value of the shape hit when two shapes share a label', () => {
  const el = host();
  const data = ['N', 'E', 'S', 'W'].map(name => ({ name, y1: name === 'N' ? 0.5 : 0, y2: 0 }));
  radarChart(el, { ...BOX, data, y: ['y2', d => d.y1 * 2], max: 1, legend: false });
  hover(el, 50, 25);
  expect(tipRows(el)).toEqual(['N · y2: 1']);
});

test('radarChart hides and pairs shapes that share a label, or are named like the grid, one by one', () => {
  const data = ['N', 'E', 'S', 'W'].map(name => ({ name, y1: name === 'N' ? 0.5 : 0, y2: 0 }));
  const props = { data, y: ['y2', (d: (typeof data)[0]) => d.y1 * 2], max: 1, colors: [RED, BLUE] } as const;
  const el = host();
  const onHiddenChange = vi.fn();
  radarChart(el, { ...props, width: 300, height: 300, onHiddenChange });
  expect(entriesOf(el).map(e => e.textContent)).toEqual(['y2', 'y2']);
  hideFirst(el);
  expect(onHiddenChange).toHaveBeenLastCalledWith(['y2']);
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([false, true]);
  hideFirst(el);
  entriesOf(el)[1]!.click();
  expect(onHiddenChange).toHaveBeenLastCalledWith(['y2 (2)']);
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([true, false]);

  const marksOf = (y: readonly (string | ((d: never) => number))[]) =>
    radarChart.spec({
      data: [{ name: 'N', y2: 1, 'y2 (2)': 2, 'radar-grid': 3 }],
      x: 'name',
      y: y as never,
    }).marks;
  const marks = marksOf(['y2', () => 1, 'y2', 'y2 (2)', 'radar-grid']);
  expect(new Set(marks.map(m => m.key)).size).toBe(6);
  expect(marks.map(m => m.group)).toEqual([undefined, 'y2', 'y2 (3)', 'y2 (4)', 'y2 (2)', 'radar-grid']);
  expect(marksOf([() => 1, 'y2']).map(m => m.group)).toEqual([undefined, 'y1', 'y2']);
});

test('types: radarChart checks field names and takes no axis props', () => {
  const rows = ratings();
  const columns = { name: ['a'], n: new Float64Array([1]) };
  expectTypeOf(radarChart.spec({ data: rows, x: 'feature', y: ['a', 'b'] })).toEqualTypeOf<Options>();
  const c = radarChart(host(), { data: rows, y: d => d.a });
  c.update({ x: 'feature', y: 'b' });
  radarChart.spec({ data: columns, x: 'name', y: ['n'] });
  radarChart.spec({ x: 'anything' });
  expect(radarChart.spec({ data: [] }).marks).toEqual([]);
  const later = radarChart(host(), {});
  later.update({ data: rows, y: 'a' });
  const wrong = () => {
    // @ts-expect-error not a field of the rows
    radarChart.spec({ data: rows, x: 'nope' });
    // @ts-expect-error a text field is not a shape
    radarChart.spec({ data: rows, y: ['a', 'feature'] });
    // @ts-expect-error not a column
    radarChart.spec({ data: columns, x: 'nope' });
    // @ts-expect-error a text column is not a shape
    radarChart.spec({ data: columns, y: 'name' });
    // @ts-expect-error a number array has no fields to name
    radarChart.spec({ data: [1, 2], y: 'value' });
    // @ts-expect-error pairs have no fields to name
    radarChart.spec({ data: [['a', 1]], x: 'x' });
    // @ts-expect-error not a field of the rows
    c.update({ x: 'nope' });
    // @ts-expect-error not a field of the rows
    later.update({ data: rows, x: 'nope' });
    // @ts-expect-error a radar has no label
    radarChart.spec({ data: rows, label: 'feature' });
    // @ts-expect-error a radar has no series field
    radarChart.spec({ data: rows, series: 'feature' });
    // @ts-expect-error there are no axes
    radarChart.spec({ data: rows, xAxis: {} });
    // @ts-expect-error there are no axes
    radarChart.spec({ data: rows, yAxis: {} });
    // @ts-expect-error there are no axes
    radarChart.spec({ data: rows, zoom: true });
    // @ts-expect-error there are no axes
    radarChart.spec({ data: rows, view: {} });
  };
  expect(wrong).toBeTypeOf('function');
  expectTypeOf<NonNullable<RadarProps<Rating[]>['fill']>>().toEqualTypeOf<number>();
});
const gridOf = (o: Options) => {
  expect(o.marks).toHaveLength(1);
  const { type, label, options } = o.marks[0]!;
  const { values: v, columns, color } = options as { values: Col; columns: number; color?: ColorScale };
  const side = (a: Options['x']) => (a as BandAxis).categories;
  return { type, label, values: Array.from(v), columns, color, x: side(o.x), y: side(o.y) };
};

test('heatmapChart lays long rows on a row-major grid, text in order of first appearance, numbers and dates ascending', () => {
  const grid = { values: [1, 2, 3, 4], columns: 2, x: ['00', '01'], y: ['Sun', 'Sat'] };
  const rows = loads();
  const named = { x: 'hour', y: 'day' } as const;
  expect(gridOf(heatmapChart.spec({ data: rows, ...named }))).toMatchObject({
    type: 'heatmap',
    label: 'requests',
    ...grid,
  });
  const shuffled = [0, 3, 2, 1].map(i => rows[i]!);
  expect(gridOf(heatmapChart.spec({ data: shuffled, ...named }))).toMatchObject(grid);
  expect(gridOf(heatmapChart.spec({ data: rows.toReversed(), ...named }))).toMatchObject({
    values: [4, 3, 2, 1],
    x: ['01', '00'],
    y: ['Sat', 'Sun'],
  });
  expect(gridOf(heatmapChart.spec({ data: rows, x: 'day', y: 'hour' }))).toMatchObject({
    values: [1, 3, 2, 4],
    x: ['Sun', 'Sat'],
    y: ['00', '01'],
  });
  const dated = [
    { hour: 10, date: '2026-11-02', n: 4 },
    { hour: 9, date: '2026-11-01', n: 1 },
    { hour: 10, date: '2026-11-01', n: 2 },
    { hour: 9, date: '2026-11-02', n: 3 },
  ];
  for (const data of [dated, dated.toReversed()])
    expect(gridOf(heatmapChart.spec({ data, x: 'hour', y: 'date' }))).toMatchObject({
      values: [1, 2, 3, 4],
      x: ['9', '10'],
      y: ['2026-11-01', '2026-11-02'],
    });
});

test('heatmapChart leaves a missing cell NaN, keeps the last of a repeated one and drops a row without a place', () => {
  const data = [
    ...loads().slice(0, 3),
    { day: 'Sun', hour: '01', requests: 9 },
    { day: null, hour: '07', requests: 5 },
    { day: 'Fri', hour: null, requests: 5 },
  ];
  expect(gridOf(heatmapChart.spec({ data, x: 'hour', y: 'day' }))).toMatchObject({
    values: [1, 9, 3, NaN],
    x: ['00', '01'],
    y: ['Sun', 'Sat'],
  });
  const el = host();
  heatmapChart(el, { ...BOX, data: data.slice(4), x: 'hour', y: 'day' });
  expect(legendOf(el)).toBe('');
});

test('heatmapChart guesses x and y from text and dates and value from the number left', () => {
  const data = loads().map(({ day, hour, requests }) => ({ requests, day, hour }));
  expect(heatmapChart.spec({ data })).toMatchObject({ x: { label: 'day' }, y: { label: 'hour' } });
  expect(gridOf(heatmapChart.spec({ data })).label).toBe('requests');
  expect(heatmapChart.spec({ data, x: 'hour' })).toMatchObject({ x: { label: 'hour' }, y: { label: 'day' } });
  expect(heatmapChart.spec({ data, y: 'day' })).toMatchObject({ x: { label: 'hour' }, y: { label: 'day' } });
  const when = { n: [1], when: ['2026-11-01'], at: ['a'] };
  expect(heatmapChart.spec({ data: when })).toMatchObject({ x: { label: 'when' }, y: { label: 'at' } });
  const read = heatmapChart.spec({
    data,
    x: d => d.day.toUpperCase(),
    y: 'hour',
    value: d => d.requests * 2,
  });
  expect(read).toMatchObject({ x: { label: '' } });
  expect(gridOf(read)).toMatchObject({ label: 'value', values: [2, 6, 4, 8], x: ['SUN', 'SAT'] });
  const labelled = { xAxis: { label: 'Hour' }, yAxis: { label: '' } };
  expect(heatmapChart.spec({ data, ...labelled })).toMatchObject({ x: { label: 'Hour' }, y: { label: '' } });
});

test('heatmapChart errors name the chart, the fields and the props to pass', () => {
  const rows = loads();
  expect(() => heatmapChart.spec({ data: rows.map(r => ({ ...r, errors: 1 })) })).toThrow(
    /^heatmapChart: "requests", "errors" are all fields of numbers.*Pass value as one of them\.$/,
  );
  expect(() => heatmapChart.spec({ data: [{ a: 'x', b: 'y', c: '5' }] })).toThrow(
    /no field of numbers for value; "c" holds numbers as text/,
  );
  expect(() => heatmapChart.spec({ data: [{ n: 1 }] })).toThrow(/left for x\..*Pass x as/);
  expect(() => heatmapChart.spec({ data: [{ a: 'x', n: 1 }] })).toThrow(/left for y\..*Pass y as/);
  expect(() => heatmapChart.spec({ data: rows, x: 'nope' as 'day' })).toThrow(/no field "nope".*Pass x as/);
  expect(() => heatmapChart.spec({ data: rows, value: 'day' as 'requests' })).toThrow(
    /value "day" is text, not numbers/,
  );
  for (const data of [[1, 2], [['a', 1]]])
    expect(() => heatmapChart.spec({ data } as object)).toThrow(/Pass rows or columns with fields for x, y/);
  expect(() => heatmapChart.spec({ data: rows, label: 'day' } as object)).toThrow(
    'heatmapChart: use x, y and value, not label and value',
  );
  for (const zoomed of [true, false])
    expect(() => heatmapChart.spec({ data: rows, zoom: zoomed } as object)).toThrow(
      'heatmapChart: zoom does not apply',
    );
});

test('heatmapChart refuses a grid over ten million cells, with its dimensions, before laying it out', () => {
  expect([fits(10_000, 1000), fits(10_000, 1001), fits(1001, 10_000)]).toEqual([true, false, false]);
  const data = Array.from({ length: 10_000 }, (_, i) => ({ a: i, b: i % 1001, n: 1 }));
  expect(() => heatmapChart.spec({ data, x: 'a', y: 'b', value: 'n' })).toThrow(
    /^heatmapChart: a grid of 10,000 columns by 1,001 rows is over the limit of 10,000,000 cells\..*Pass x and y as/,
  );
});

test('heatmapChart names distinct times apart on both sides and in the tooltip', () => {
  const at = (ms: number) => new Date(Date.UTC(2026, 10, 22, 12) + ms);
  const data = [
    { x: at(1000), y: at(1250), n: 1 },
    { x: at(2000), y: at(1500), n: 2 },
  ];
  const x = ['2026-11-22 12:00:01', '2026-11-22 12:00:02'];
  const y = ['2026-11-22 12:00:01.250', '2026-11-22 12:00:01.500'];
  expect(gridOf(heatmapChart.spec({ data }))).toMatchObject({ x, y });
  const minutes = data.map((d, i) => ({ ...d, x: at(i * 6e4 + 1000) }));
  expect(gridOf(heatmapChart.spec({ data: minutes })).x).toEqual(['2026-11-22 12:00', '2026-11-22 12:01']);
  const el = host();
  heatmapChart(el, { ...BOX, data, legend: false });
  hover(el, 75, 25);
  expect(tipRows(el)).toEqual([`${x[1]} · ${y[1]} · n: 2`]);
});

test('heatmapChart with no data chooses nothing, throws nothing and installs no zoom, and later data draws', () => {
  for (const data of [undefined, null, []]) {
    const spec = (props: object) => heatmapChart.spec({ data, x: 'a', value: 'b', ...props } as object);
    expect(spec({}).marks).toEqual([]);
    expect(spec({ zoom: true }).use!.length).toBe(spec({}).use!.length);
  }
  const el = host();
  const c = heatmapChart(el, { ...BOX, legend: false, color: sequential({ stops: [RED, RED] }) });
  expect(shows(el, RED)).toBe(false);
  c.update({ data: loads() });
  expect(shows(el, RED)).toBe(true);
});

const legendOf = (el: HTMLElement) =>
  [...el.querySelectorAll('span')]
    .filter(s => s.style.backgroundImage.includes('linear-gradient'))
    .map(s => s.parentElement!.textContent)
    .join();

test('heatmapChart colours by the scale given and shows its strip unless legend is false', () => {
  const color = sequential({ stops: [RED, BLUE] });
  const props = { data: loads(), color };
  expect(gridOf(heatmapChart.spec(props)).color).toBe(color);
  expect(gridOf(heatmapChart.spec({ data: loads() })).color!.stops).toEqual(LIGHT_RAMP);
  const el = host();
  heatmapChart(el, { ...props, width: 300, height: 300, animate: false });
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([true, true]);
  expect(legendOf(el)).toBe('requests 14');
  const bare = host();
  heatmapChart(bare, { ...props, width: 300, height: 300, legend: false });
  expect(legendOf(bare)).toBe('');
  const given = { ...SIZE, description: 'load', hidden: ['requests'] };
  expect(heatmapChart.spec({ ...props, ...given })).toMatchObject(given);
});

const LIGHT_RAMP = ['#e6f4f7', '#0891b2', '#045062'];
const DARK_RAMP = ['#182629', '#0891b2', '#77c3d5'];
const legendColors = (el: HTMLElement) =>
  [...el.querySelectorAll('span')].find(s => s.style.backgroundImage.includes('linear-gradient'))!.style
    .backgroundImage;

test("heatmapChart's default ramp runs from near the surface through the first colour to a deep step of it, with no element", () => {
  const stops = (props: object) => gridOf(heatmapChart.spec({ data: loads(), ...props })).color!.stops;
  expect(stops({})).toEqual(LIGHT_RAMP);
  expect(stops({ colors: [RED] })).toEqual(LIGHT_RAMP);
  expect(stops({ theme: 'dark' })).toEqual(DARK_RAMP);
  expect(stops({ theme: { ...light, surface: '#000' } })).toEqual(['#010f12', '#0891b2', '#77c3d5']);
  // A colour that needs the page is the built-in palette's, or the light surface, where there is none.
  expect(stops({ theme: { ...light, surface: 'var(--surface)' } })).toEqual(LIGHT_RAMP);
});

test('heatmapChart paints its default ramp on the light and the dark theme, and from --swiftplot-color-1 as rgb()', () => {
  for (const [theme, [low, , high]] of [
    ['light', LIGHT_RAMP],
    ['dark', DARK_RAMP],
  ] as const) {
    const el = host();
    heatmapChart(el, { ...BOX, data: loads(), theme, legend: false });
    expect([shows(el, low!), shows(el, high!)]).toEqual([true, true]);
  }
  const branded = host();
  branded.style.setProperty('--swiftplot-color-1', 'rgb(255, 0, 0)');
  heatmapChart(branded, { ...BOX, data: loads() });
  expect([shows(branded, '#8c0000'), shows(branded, '#045062')]).toEqual([true, false]);
  expect(legendColors(branded)).toContain('rgb(140, 0, 0)');
  const black = host();
  black.style.cssText += ';--swiftplot-color-1: rgb(255, 0, 0); --swiftplot-surface: #000';
  heatmapChart(black, { ...BOX, data: loads(), legend: false });
  expect([shows(black, '#ff7373'), shows(black, '#8c0000')]).toEqual([true, false]);
});

test("heatmapChart's default ramp on a translucent surface heads its deep step by that surface over white, as its low step", () => {
  const ramp = (surface: string) => {
    const el = host();
    heatmapChart(el, { ...BOX, data: loads(), theme: { ...light, surface } });
    return legendColors(el);
  };
  for (const [translucent, opaque] of [
    ['rgba(0, 0, 0, 0.2)', '#ccc'],
    ['rgba(0, 0, 0, 0.8)', '#333'],
    ['rgba(0, 0, 0, 0)', '#fff'],
  ])
    expect(ramp(translucent!), translucent).toBe(ramp(opaque!));
});

test("heatmapChart's default ramp follows a surface's CSS variable after refresh(), and comes back when color is cleared", () => {
  const el = host();
  el.style.setProperty('--surface', '#fff');
  const c = heatmapChart(el, { ...BOX, data: loads(), theme: { ...light, surface: 'var(--surface)' } });
  expect(shows(el, '#045062')).toBe(true);
  el.style.setProperty('--surface', '#000');
  c.refresh();
  expect([shows(el, '#77c3d5'), shows(el, '#045062')]).toEqual([true, false]);
  expect(legendColors(el)).toContain('rgb(119, 195, 213)');
  c.update({ color: sequential({ stops: [RED, BLUE] }) });
  expect([shows(el, BLUE), shows(el, '#77c3d5')]).toEqual([true, false]);
  c.update({ color: undefined });
  expect([shows(el, BLUE), shows(el, '#77c3d5')]).toEqual([false, true]);
});

test("one heatmapChart spec on two hosts reads its default ramp on each one's surface, through redraws and after either is destroyed", () => {
  const spec = heatmapChart.spec({ ...BOX, data: loads(), theme: { ...light, surface: 'var(--surface)' } });
  const DARK = ['#77c3d5', 'rgb(119, 195, 213)'] as const;
  const LIGHT = ['#045062', 'rgb(4, 80, 98)'] as const;
  const looks = (
    el: HTMLElement,
    [deep, strip]: readonly [string, string],
    [other]: readonly [string, string],
  ) => {
    expect([shows(el, deep), shows(el, other)]).toEqual([true, false]);
    expect(legendColors(el)).toContain(strip);
    hover(el, 50, 50);
    expect([...el.querySelectorAll('span')].map(s => s.style.backgroundColor)).toContain(strip);
    out(el);
  };
  for (const [door, more] of [
    [mount, { animate: false }],
    [mountBare, {}],
  ] as const)
    for (const darkFirst of [true, false]) {
      const make = (surface: string) => {
        const el = host();
        el.style.setProperty('--surface', surface);
        return { el, c: (door as typeof mount)(el, { ...spec, ...more }) };
      };
      const first = make(darkFirst ? '#000' : '#fff');
      const second = make(darkFirst ? '#fff' : '#000');
      const [dark, plain] = darkFirst ? [first, second] : [second, first];
      const [mine, theirs] = darkFirst ? [DARK, LIGHT] : [LIGHT, DARK];
      looks(dark.el, DARK, LIGHT);
      looks(plain.el, LIGHT, DARK);
      first.c.update({ width: 310 } as never);
      looks(first.el, mine, theirs);
      second.c.destroy();
      first.c.update({ width: 300 } as never);
      looks(first.el, mine, theirs);
      first.c.destroy();
    }
});

test("one heatmapChart spec drawn twice with a loupe each shows each host's own ramp in its loupe", async () => {
  // Every cell of one value takes the step nearest the surface.
  const data = loads().map(r => ({ ...r, requests: 1 }));
  const spec = heatmapChart.spec({ ...ROOMY, data, theme: { ...light, surface: 'var(--surface)' } });
  const lit = (c: HTMLCanvasElement, color: string) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const want = channels(color);
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3]! > 128 && want.every((v, k) => Math.abs(d[i + k]! - v) <= 3)) return true;
    return false;
  };
  const els = ['#000', '#fff'].map(surface => {
    const el = host();
    el.style.setProperty('--surface', surface);
    plot(el, { ...spec, use: [...spec.use!, loupe({ mode: 'nearest', size: [80, 60], place: 'top-left' })] });
    return el;
  });
  for (const [el, mine, theirs] of [
    [els[0]!, '#010f12', '#e6f4f7'],
    [els[1]!, '#e6f4f7', '#010f12'],
  ] as const) {
    hover(el, 200, 150);
    await nextFrame();
    const lens = [...el.querySelectorAll('div')].find(d => d.style.zIndex === '99')!.querySelector('canvas')!;
    expect([lit(lens, mine), lit(lens, theirs)]).toEqual([true, false]);
    out(el);
  }
});

test('heatmapChart sends nothing for an identical update, with a scale made inline, and redraws what changed', () => {
  const data = { x: ['a', 'b'], y: ['p', 'p'], n: new Float64Array([1, 2]) };
  const props = (to = BLUE) => ({ data, color: sequential({ stops: [RED, to], domain: [0, 4] }), ...BOX });
  const el = host();
  const c = heatmapChart(el, props());
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(spy).not.toHaveBeenCalled();
  const before = drawn(el);
  data.n[1] = 4;
  c.update({ dataVersion: 1 });
  const after = drawn(el);
  expect(after).not.toBe(before);
  c.update(props('#00ff00'));
  expect(keysOf(spy)).toEqual([['marks'], ['marks']]);
  expect(drawn(el)).not.toBe(after);
});

test('heatmapChart answers the tooltip with the cell and its value, also after new data', () => {
  const el = host();
  const c = heatmapChart(el, { ...BOX, data: loads(), x: 'hour', y: 'day', legend: false });
  const live = c.chart;
  hover(el, 75, 75);
  expect(tipRows(el)).toEqual(['01 · Sat · requests: 4']);
  c.update({ data: loads().map(r => ({ ...r, day: r.day === 'Sat' ? 'Fri' : r.day, requests: 1234.567 })) });
  hover(el, 75, 75);
  expect(tipRows(el)).toEqual(['01 · Fri · requests: 1,234.57']);
  expect(c.chart).toBe(live);
  c.update({ tooltip: false });
  hover(el, 75, 75);
  expect(tipRows(el)).toBeUndefined();
});

test('types: heatmapChart checks field names and takes axis titles only', () => {
  const rows = loads();
  const columns = { a: ['p'], b: ['q'], n: new Float64Array([1]) };
  expectTypeOf(
    heatmapChart.spec({ data: rows, x: 'hour', y: d => d.day, value: 'requests' }),
  ).toEqualTypeOf<Options>();
  const c = heatmapChart(host(), { data: rows, x: 'hour', y: 'day' });
  c.update({ x: 'day', y: 'hour' });
  heatmapChart.spec({ data: columns, x: 'a', y: 'b', value: 'n' });
  heatmapChart.spec({ x: 'anything' });
  heatmapChart.spec({ data: [], x: 'anything' });
  const later = heatmapChart(host(), {});
  later.update({ data: rows, x: 'hour' });
  const wrong = () => {
    // @ts-expect-error not a field of the rows
    heatmapChart.spec({ data: rows, x: 'nope' });
    // @ts-expect-error a text field is not a value
    heatmapChart.spec({ data: rows, value: 'day' });
    // @ts-expect-error not a column
    heatmapChart.spec({ data: columns, y: 'nope' });
    // @ts-expect-error a text column is not a value
    heatmapChart.spec({ data: columns, value: 'a' });
    // @ts-expect-error numbers have no cells
    heatmapChart.spec({ data: [1, 2] });
    // @ts-expect-error pairs have no cells
    heatmapChart.spec({ data: [['a', 1]] });
    // @ts-expect-error not a field of the rows
    c.update({ x: 'nope' });
    // @ts-expect-error not a field of the rows
    later.update({ data: rows, x: 'nope' });
    // @ts-expect-error a heatmap has no label
    heatmapChart.spec({ data: rows, label: 'day' });
    // @ts-expect-error a category axis takes a title only
    heatmapChart.spec({ data: rows, xAxis: { step: 1 } });
    // @ts-expect-error a category axis takes a title only
    heatmapChart.spec({ data: rows, yAxis: { format: String } });
    // @ts-expect-error a heatmap does not zoom
    heatmapChart.spec({ data: rows, zoom: true });
    // @ts-expect-error a heatmap does not zoom
    heatmapChart.spec({ data: rows, view: {} });
  };
  expect(wrong).toBeTypeOf('function');
  expectTypeOf<NonNullable<HeatmapProps<Load[]>['color']>>().toEqualTypeOf<ColorScale>();
});
const barsOf = (o: Options) => {
  const { x1, x2, y2 } = only(o).options as { x1: Col; x2: Col; y2: Col };
  return { x1: Array.from(x1), x2: Array.from(x2), y2: Array.from(y2) };
};

test('histogramChart counts numbers, the sole number field or the field named into bins', () => {
  const numbers = [1, 2, 2, 3, 9, 5];
  const auto = bin(numbers);
  const rows = numbers.map(ms => ({ page: 'a', ms }));
  for (const spec of [
    histogramChart.spec({ data: numbers }),
    histogramChart.spec({ data: Float64Array.from(numbers) }),
    histogramChart.spec({ data: rows }),
    histogramChart.spec({ data: { ms: numbers, page: rows.map(r => r.page) } }),
    histogramChart.spec({ data: rows.map(r => ({ ...r, other: 1 })), x: 'ms' }),
    histogramChart.spec({ data: rows, x: d => d.ms }),
  ]) {
    expect(only(spec)).toMatchObject({ type: 'bar', label: 'count', options: { gap: 1 } });
    expect(barsOf(spec)).toEqual({ x1: [...auto.x1], x2: [...auto.x2], y2: [...auto.y2] });
  }
  expect(histogramChart.spec({ data: rows })).toMatchObject({
    x: { label: 'ms', domain: 'nice' },
    y: { label: 'count', domain: 'nice' },
  });
  expect(histogramChart.spec({ data: numbers })).toMatchObject({ x: { label: 'value' } });
  expect(histogramChart.spec({ data: rows, x: d => d.ms })).toMatchObject({ x: { label: '' } });
});

test('histogramChart takes bins as a count or as edges, up to a million of a count', () => {
  const data = [0, 1, 2, 10, null];
  expect(barsOf(histogramChart.spec({ data, bins: 2 }))).toEqual({ x1: [0, 5], x2: [5, 10], y2: [3, 1] });
  for (const bins of [[0, 1, 10], new Float64Array([0, 1, 10])])
    expect(barsOf(histogramChart.spec({ data, bins }))).toEqual({ x1: [0, 1], x2: [1, 10], y2: [1, 3] });
  expect(barsOf(histogramChart.spec({ data, bins: 1_000_000 })).y2).toHaveLength(1_000_000);
  expect(() => histogramChart.spec({ data, bins: 1_000_001 })).toThrow(
    'histogramChart: 1,000,001 bins are over the limit of 1,000,000',
  );
});

test('histogramChart passes the axis settings on and zooms', async () => {
  const format = (v: number) => `${v} ms`;
  const props = {
    data: [1, 2, 3],
    xAxis: { label: 'Load', step: 1, format },
    yAxis: { label: 'Pages', step: 2 },
  };
  expect(histogramChart.spec(props)).toMatchObject({
    x: { label: 'Load', tickStep: 1, format },
    y: { label: 'Pages', tickStep: 2 },
  });
  const el = host();
  const onViewChange = vi.fn();
  histogramChart(el, { ...BOX, data: [1, 2, 3], zoom: true, onViewChange });
  await zoomIn(el);
  expect(onViewChange).toHaveBeenCalled();
});

test('histogramChart errors name the chart, the fields and the prop to pass', () => {
  expect(() => histogramChart.spec({ data: [{ a: 1, b: 2 }] })).toThrow(
    /^histogramChart: "a", "b" are all fields of numbers, so x cannot be guessed\..*Pass x as one of them\.$/,
  );
  expect(() => histogramChart.spec({ data: [{ a: '5' }] })).toThrow(
    /no field of numbers for x; "a" holds numbers as text/,
  );
  expect(() => histogramChart.spec({ data: [{ a: 1 }], x: 'nope' as 'a' })).toThrow(/no field "nope"/);
  expect(() => histogramChart.spec({ data: [{ a: 'p' }], x: 'a' as never })).toThrow(
    /x "a" is text, not numbers/,
  );
  expect(() => histogramChart.spec({ data: [[1, 2]] } as object)).toThrow(/a list of pairs/);
  for (const k of ['y', 'label', 'value'])
    expect(() => histogramChart.spec({ data: [{ a: 1 }], [k]: 'a' })).toThrow(
      `histogramChart: use x for the values counted, not ${k}`,
    );
});

test('histogramChart with no bins given has round edges, whole counts and no comma, and follows new data', () => {
  const ticks: { y: number[] } = { y: [] };
  const props = { ...BOX, height: 300, table: true, data: [1000, 1001, 1001, 1002] };
  const el = host();
  const c = histogramChart(el, {
    ...props,
    onLayout: l => (ticks.y = l.y!.ticks.map(t => t.value)),
  });
  const whole = () => ticks.y.every(Number.isInteger);
  const cells = () => {
    viewData(el).click();
    const { body } = dataOf(el)!;
    viewData(el).click();
    return body;
  };
  expect(whole()).toBe(true);
  expect(cells()).toEqual([
    ['1000 – 1001', '1'],
    ['1001 – 1002', '2'],
    ['1002 – 1003', '1'],
  ]);
  hover(el, 50, 200);
  expect(tipRows(el)).toEqual(['1001 – 1002 · count: 2']);
  c.update({ yAxis: { integer: false } });
  expect(whole()).toBe(false);
  c.update({ yAxis: { step: 0.5 } });
  expect(whole()).toBe(false);
  c.update({ yAxis: { ticks: [0.5, 2] } });
  expect(ticks.y).toEqual([0.5, 2]);
  c.update({ yAxis: undefined, cumulative: 'share' });
  expect(whole()).toBe(false);
  c.update({ cumulative: true });
  expect(whole()).toBe(true);
  expect(cells().map(r => r.slice(0, 2))).toEqual([
    ['< 1001', '1'],
    ['< 1002', '3'],
    ['≤ 1003', '4'],
  ]);
  c.update({ cumulative: undefined, data: [0.1, 0.2, 0.6] });
  expect(cells().map(r => r[0])).toEqual(['0 – 0.5', '0.5 – 1']);
  c.update({ data: [1000, 1001, 1001, 1002], locale: 'de-DE' });
  expect(cells()[0]![0]).toBe('1.000 – 1.001');
  c.update({ bins: 2, locale: undefined });
  expect(cells().map(r => r[0])).toEqual(['1000 – 1001', '1001 – 1002']);
});

test('histogramChart writes the edges of a list in full with no locale, and rounds equal parts and a list in a locale', () => {
  const el = host();
  const c = histogramChart(el, { ...BOX, table: true, data: [1, 2, 3], bins: [0, 1.125, 5] });
  const ranges = () => {
    viewData(el).click();
    const { body } = dataOf(el)!;
    viewData(el).click();
    return body.map(r => r[0]);
  };
  expect(ranges()).toEqual(['0 – 1.125', '1.125 – 5']);
  hover(el, 75, 75);
  expect(tipRows(el)).toEqual(['1.125 – 5 · count: 2']);
  c.update({ cumulative: true });
  expect(ranges()).toEqual(['< 1.125', '≤ 5']);
  c.update({ cumulative: undefined, locale: 'de-DE' });
  expect(ranges()).toEqual(['0 – 1,13', '1,13 – 5']);
  c.update({
    locale: undefined,
    data: [-1, 0.1, 3],
    bins: new Float64Array([-1234.5678, -0, 0.1 + 0.2, 1e21]),
  });
  expect(ranges()).toEqual(['-1234.5678 – 0', '0 – 0.3', '0.3 – 1e+21']);
  c.update({ bins: [-Infinity, 1.125, Infinity] });
  expect(ranges()).toEqual(['-∞ – 1.125', '1.125 – ∞']);
  c.update({ bins: 3, data: [0, 0.5, 1] });
  expect(ranges()).toEqual(['0 – 0.33', '0.33 – 0.67', '0.67 – 1']);
});

test('histogramChart sends nothing for an identical update, with edges made inline, and redraws what changed', () => {
  const data = new Float64Array([0.5, 1.5, 1.5]);
  const props = (to = 2) => ({ ...BOX, data, bins: [0, 1, to] });
  const el = host();
  const c = histogramChart(el, props());
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(spy).not.toHaveBeenCalled();
  const before = drawn(el);
  c.update({ bins: [0, 0.2, 2] });
  expect(drawn(el)).not.toBe(before);
  c.update(props());
  expect(drawn(el)).toBe(before);
  data[1] = 0.5;
  data[2] = 0.5;
  c.update({ dataVersion: 1 });
  expect(drawn(el)).not.toBe(before);
});

test('histogramChart draws in the first colour and answers the tooltip with the bin, also after an update', () => {
  const el = host();
  const props = { ...BOX, data: [0, 1, 1, 1], bins: 2, colors: [RED, BLUE], legend: false };
  const c = histogramChart(el, props);
  const live = c.chart;
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([true, false]);
  hover(el, 75, 75);
  expect(tipRows(el)).toEqual(['0.5 – 1 · count: 3']);
  c.update({ data: [0, 0.001, 0.001, 0.0015] });
  hover(el, 60, 90);
  expect(tipRows(el)).toEqual(['0.00075 – 0.0015 · count: 3']);
  c.update({ data: [0, 1.5e-22], bins: [0, 1e-22, 2e-22] });
  hover(el, 75, 75);
  expect(tipRows(el)).toEqual(['1e-22 – 2e-22 · count: 1']);
  c.update({ data: [0, 0.001, 0.001, 0.0015], bins: 2 });
  c.update({ xAxis: { format: v => `${v}s` }, yAxis: { format: v => `${v} rows` } });
  hover(el, 60, 90);
  expect(tipRows(el)).toEqual(['0.00075s – 0.0015s · count: 3 rows']);
  expect(c.chart).toBe(live);
  c.update({ tooltip: false });
  hover(el, 60, 90);
  expect(tipRows(el)).toBeUndefined();
});

const UNSORTED = [
  { day: '2024-01-03', a: 1, b: 10 },
  { day: '2024-01-01', a: 2, b: 20 },
  { day: '2024-01-02', a: 4, b: null },
];
const ysOf = (o: Options) => o.marks.map(m => Array.from(optionsOf(m).y));

test('cumulative: true draws each series as its running total in the x order drawn, on y and y2', () => {
  expect(ysOf(lineChart.spec({ data: UNSORTED, x: 'day', y: 'a', y2: 'b', cumulative: true }))).toEqual([
    [2, 6, 7],
    [20, 20, 30],
  ]);
  expect(ysOf(lineChart.spec({ data: UNSORTED, x: 'day', y: 'a', y2: 'b' }))).toEqual([
    [2, 4, 1],
    [20, Number.NaN, 10],
  ]);
  const stacked = areaChart.spec({ data: UNSORTED, x: 'day', y: ['a', 'b'], stack: true, cumulative: true });
  expect(ysOf(stacked)).toEqual([
    [2, 6, 7],
    [20, 20, 30],
  ]);
  expect(stacked.marks.map(m => areaOptions(m).stack)).toEqual(['stack', 'stack']);
  const sales = [
    { name: 'a', v: 1 },
    { name: 'b', v: 2 },
    { name: 'c', v: 3 },
  ];
  expect(ysOf(barChart.spec({ data: sales, cumulative: true }))).toEqual([[1, 3, 6]]);
  const combo = comboChart.spec({ data: UNSORTED, x: 'day', lines: 'a', bars: 'b', cumulative: true });
  const [bars, lines] = combo.marks;
  expect(Array.from(optionsOf(lines!).y)).toEqual([2, 6, 7]);
  // A bar keeps the row of its data, so the totals go back to the order of the rows.
  expect(Array.from(optionsOf(bars!).y)).toEqual([30, 20, 20]);
  expect(ysOf(comboChart.spec({ data: UNSORTED, x: 'day', y2Lines: 'a', cumulative: true }))).toEqual([
    [2, 6, 7],
  ]);
});

test('cumulative takes no errorBars, on lineChart and barChart', () => {
  for (const [chart, name] of [
    [lineChart, 'lineChart'],
    [barChart, 'barChart'],
  ] as const)
    expect(() =>
      chart.spec({ data: spans, x: 'dose', y: 'mean', errorBars: SPREAD, cumulative: true }),
    ).toThrow(
      new RegExp(`^${name}: errorBars do not apply to running totals. Leave out cumulative or errorBars.`),
    );
});

test('the running total is taken once per data change, not again for a zoom or a resize', async () => {
  const data = pair();
  const { el, c, seen } = builds_({ data, x: 'x', y: 'a', cumulative: true, zoom: true, ...BOX });
  const first = optionsOf(seen.at(-1)!.marks[0]!).y;
  expect(Array.from(first).slice(0, 4)).toEqual([0, 1, 3, 6]);
  await zoomIn(el);
  c.update({ width: 120 });
  expect(seen.length).toBeGreaterThan(1);
  expect(optionsOf(seen.at(-1)!.marks[0]!).y).toBe(first);
  data[1]!.a = 2;
  c.update({ dataVersion: 1 });
  const bumped = optionsOf(seen.at(-1)!.marks[0]!).y;
  expect(bumped).not.toBe(first);
  expect(Array.from(bumped).slice(0, 4)).toEqual([0, 2, 4, 7]);
  c.update({ data: pair(3) });
  expect(Array.from(optionsOf(seen.at(-1)!.marks[0]!).y)).toEqual([0, 1, 3]);
});

test("a cumulative tooltip gives the running total first and the row's own value second", () => {
  const el = host();
  const values = [1205, 35, 10];
  lineChart(el, { data: days(3, i => ({ v: values[i]! })), cumulative: true, ...BOX });
  for (const x of [45, 50, 60]) {
    hover(el, x, 50);
    expect(tipRows(el)).toEqual(['Jan 2, 2024', 'v: 1,240 (+35)']);
  }
  const bars = host();
  barChart(bars, {
    data: [
      { name: 'a', value: 1 },
      { name: 'b', value: 2 },
      { name: 'c', value: 3 },
    ],
    cumulative: true,
    ...BOX,
    yAxis: { domain: [0, 6] },
  });
  hover(bars, 50, 90);
  expect(tipRows(bars)).toEqual(['b', 'value: 3 (+2)']);
  const plain = host();
  lineChart(plain, { data: days(3, i => ({ v: values[i]! })), ...BOX });
  hover(plain, 50, 50);
  expect(tipRows(plain)).toEqual(['Jan 2, 2024', 'v: 35']);
  const long = host();
  lineChart(long, {
    data: [
      { x: 1, s: 'a', v: 1 },
      { x: 3, s: 'a', v: 1 },
      { x: 1, s: 'b', v: 1 },
      { x: 2, s: 'b', v: 2 },
      { x: 3, s: 'b', v: 3 },
    ],
    x: 'x',
    y: 'v',
    series: 's',
    cumulative: true,
    ...BOX,
  });
  hover(long, 55, 50);
  expect(tipRows(long)).toEqual(['2', 'a: 1.5', 'b: 3 (+2)']);
});

test('a cumulative chart gives each of two rows at one x its own change, in the table and on the keys', async () => {
  const el = host();
  const data = [
    { x: 1, v: 2 },
    { x: 1, v: 3 },
    { x: 2, v: 4 },
  ];
  lineChart(el, { ...A11Y_BOX, data, x: 'x', y: 'v', cumulative: true, table: true });
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    body: [
      ['1', '2 (+2)'],
      ['1', '5 (+3)'],
      ['2', '9 (+4)'],
    ],
  });
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['1', 'v: 2 (+2)']);
  await keys('{Shift>}{ArrowRight}{/Shift}');
  expect(said(el)).toEqual(['1', 'v: 5 (+3)']);
});

test('a cumulative chart reads no change beside the running totals a page step passes over', async () => {
  const el = host();
  const data = Array.from({ length: 41 }, (_, x) => ({ x, v: x + 1 }));
  lineChart(el, { ...A11Y_BOX, data, x: 'x', y: 'v', cumulative: true });
  groupOf(el).focus();
  await keys('{Home}', '{PageUp}');
  expect(said(el)).toEqual(['4', 'v: 15 (+5)', 'v, passed over: 3 to 10']);
});

test('a cumulative wide chart snaps to the x column its series share without building a union', () => {
  const el = host();
  const sort = vi.spyOn(Float64Array.prototype, 'sort');
  lineChart(el, {
    data: [
      { x: 1, a: 1, b: 1 },
      { x: 3, a: 1, b: 3 },
    ],
    x: 'x',
    y: ['a', 'b'],
    cumulative: true,
    ...BOX,
  });
  expect(sort).not.toHaveBeenCalled();
  sort.mockRestore();
  hover(el, 40, 50);
  expect(tipRows(el)).toEqual(['1', 'a: 1 (+1)', 'b: 1 (+1)']);
});

test('an unsynced long lineChart snaps to the nearest x of its series apart without sorting a union of them', () => {
  const el = host();
  const data = [
    { x: 0, s: 'a', v: 1 },
    { x: 10, s: 'a', v: 2 },
    { x: 4, s: 'b', v: 3 },
    { x: 7, s: 'b', v: 4 },
  ];
  lineChart(el, { data, x: 'x', y: 'v', series: 's', ...BOX });
  const sort = vi.spyOn(Float64Array.prototype, 'sort');
  const read = (px: number) => (hover(el, px, 50), tipRows(el)![0]);
  expect([20, 24, 52, 56, 84, 88, 200].map(read)).toEqual(['0', '4', '4', '7', '7', '10', '10']);
  expect(sort).not.toHaveBeenCalled();
  sort.mockRestore();
});

test('turning cumulative on and off with update keeps the tooltip on rows and adds the change only while on', () => {
  const el = host();
  const c = lineChart(el, { data: days(3, i => ({ v: [1205, 35, 10][i]! })), ...BOX, curve: 'linear' });
  c.update({ cumulative: true });
  hover(el, 45, 50);
  expect(tipRows(el)).toEqual(['Jan 2, 2024', 'v: 1,240 (+35)']);
  c.update({ cumulative: false });
  hover(el, 45, 50);
  expect(tipRows(el)).toEqual(['Jan 2, 2024', 'v: 35']);
});

test("histogramChart cumulative: true holds the running count and 'share' the share of all values", () => {
  const data = [0, 0.5, 1, 1];
  expect(barsOf(histogramChart.spec({ data, bins: 2, cumulative: true })).y2).toEqual([1, 4]);
  expect(barsOf(histogramChart.spec({ data, bins: 2, cumulative: 'share' })).y2).toEqual([0.25, 1]);
  expect(barsOf(histogramChart.spec({ data, bins: 2 })).y2).toEqual([1, 3]);
  expect(histogramChart.spec({ data, cumulative: true })).toMatchObject({ y: { label: 'cumulative count' } });
  expect(histogramChart.spec({ data, cumulative: 'share' })).toMatchObject({
    y: { label: 'cumulative share' },
  });
  const labelled = histogramChart.spec({ data, cumulative: 'share', yAxis: { label: 'Pages' } });
  expect(labelled).toMatchObject({ y: { label: 'Pages' } });
  expect(barsOf(histogramChart.spec({ data: [Number.NaN], bins: 2, cumulative: 'share' })).y2).toEqual([
    0, 0,
  ]);

  const el = host();
  const c = histogramChart(el, { ...BOX, data, bins: 2, cumulative: true, yAxis: { domain: [0, 4] } });
  hover(el, 75, 75);
  expect(tipRows(el)).toEqual(['≤ 1 · count: 4, 100%']);
  hover(el, 25, 90);
  expect(tipRows(el)).toEqual(['< 0.5 · count: 1, 25%']);
  c.update({ cumulative: 'share', yAxis: { domain: [0, 1] } });
  hover(el, 25, 90);
  expect(tipRows(el)).toEqual(['< 0.5 · count: 1, 25%']);
});

test('a cumulative share reads the same with and without a locale where it rounds a tie', () => {
  for (const [part, all, text] of [
    [23, 160, '14.37%'],
    [29, 800, '3.62%'],
    [3, 4000, '0.08%'],
  ] as const) {
    const data = Array.from({ length: all }, (_, i) => +(i >= part));
    for (const locale of [undefined, 'en-US']) {
      const el = host();
      histogramChart(el, {
        ...BOX,
        data,
        bins: 2,
        cumulative: 'share',
        locale,
        yAxis: { domain: [0, part / all] },
      });
      hover(el, 25, 99);
      expect(tipRows(el), `${part} of ${all} in ${locale}`).toEqual([`< 0.5 · count: ${part}, ${text}`]);
    }
  }
});

type Trip = { day: string; minutes: number };
const trips = (): Trip[] => [
  { day: 'Tue', minutes: 10 },
  { day: 'Mon', minutes: 1 },
  { day: 'Tue', minutes: 20 },
  { day: 'Mon', minutes: 3 },
  { day: 'Tue', minutes: 30 },
];
const boxesOf = (o: Options) => {
  const { x, min, q1, median, q3, max } = only(o).options as Record<string, Col>;
  return {
    at: Array.from(x!),
    five: [min, q1, median, q3, max].map(c => Array.from(c!)),
    names: (o.x as BandAxis).categories,
  };
};
const fives = (...groups: number[][]) => Object.values(fiveNumbers(groups)).map(c => Array.from(c));

test('boxPlotChart draws one box with no text field, of numbers, or with x null', () => {
  const one = { at: [0], five: fives([1, 2, 3, 10]), names: [''] };
  const minutes = [1, 2, 3, 10];
  const rows = minutes.map((m, i) => ({ id: `r${i}`, minutes: m }));
  for (const spec of [
    boxPlotChart.spec({ data: minutes }),
    boxPlotChart.spec({ data: new Float32Array(minutes) }),
    boxPlotChart.spec({ data: minutes.map(m => ({ minutes: m })) }),
    boxPlotChart.spec({ data: { minutes } }),
    boxPlotChart.spec({ data: rows, x: null }),
  ])
    expect(boxesOf(spec)).toEqual(one);
  expect(boxPlotChart.spec({ data: rows, x: null })).toMatchObject({
    x: { label: '' },
    y: { label: 'minutes', domain: 'nice' },
  });
  expect(only(boxPlotChart.spec({ data: rows, x: null }))).toMatchObject({ type: 'box', label: 'minutes' });
});

test('boxPlotChart groups by the sole text field or the x named, in order of first appearance', () => {
  const rows = trips();
  const two = { at: [0, 1], five: fives([10, 20, 30], [1, 3]), names: ['Tue', 'Mon'] };
  for (const spec of [
    boxPlotChart.spec({ data: rows }),
    boxPlotChart.spec({ data: rows, x: 'day', y: 'minutes' }),
    boxPlotChart.spec({ data: rows, x: d => d.day, y: d => d.minutes }),
    boxPlotChart.spec({ data: { day: rows.map(r => r.day), minutes: rows.map(r => r.minutes) } }),
    boxPlotChart.spec({ data: rows.map(r => [r.day, r.minutes] as [string, number]) }),
  ])
    expect(boxesOf(spec)).toEqual(two);
  expect(boxPlotChart.spec({ data: rows })).toMatchObject({ x: { label: 'day' }, y: { label: 'minutes' } });
  expect(boxPlotChart.spec({ data: rows, x: d => d.day, y: d => d.minutes })).toMatchObject({
    x: { label: '' },
    y: { label: '' },
    marks: [{ label: 'y' }],
  });
  const numbered = rows.map(r => ({ hour: r.day === 'Tue' ? 9 : 8, minutes: r.minutes }));
  expect(boxesOf(boxPlotChart.spec({ data: numbered, x: 'hour' }))).toEqual({ ...two, names: ['9', '8'] });
  const dated = rows.map(r => ({ ...r, day: r.day === 'Tue' ? '2026-11-02' : '2026-11-01' }));
  expect(boxesOf(boxPlotChart.spec({ data: dated, x: 'day' })).names).toEqual(['2026-11-02', '2026-11-01']);
});

test('boxPlotChart drops a row without a group and leaves a group without values empty', () => {
  const data = [...trips(), { day: null, minutes: 99 }, { day: 'Wed', minutes: null }];
  const { five, names } = boxesOf(boxPlotChart.spec({ data }));
  expect(names).toEqual(['Tue', 'Mon', 'Wed']);
  expect(five).toEqual(fives([10, 20, 30], [1, 3], []));
});

test('boxPlotChart errors name the chart, the fields and the props to pass', () => {
  const rows = trips();
  const ids = rows.map((r, i) => ({ id: `r${i}`, minutes: r.minutes }));
  expect(() => boxPlotChart.spec({ data: ids })).toThrow(
    /^boxPlotChart: no value of "id" repeats.*Pass x as the field of groups, or x: null for one box\.$/,
  );
  expect(() =>
    boxPlotChart.spec({ data: [...ids, { id: null, minutes: 1 }, { id: null, minutes: 2 }] }),
  ).toThrow(/no value of "id" repeats/);
  expect(boxesOf(boxPlotChart.spec({ data: ids, x: 'id' })).names).toHaveLength(5);
  expect(() => boxPlotChart.spec({ data: rows.map(r => ({ ...r, town: 'A' })) })).toThrow(
    /^boxPlotChart: "day", "town" are all fields of text.*Pass x as one of them, or x: null for one box\.$/,
  );
  expect(() => boxPlotChart.spec({ data: rows.map(r => ({ ...r, km: 1 })) })).toThrow(
    /"minutes", "km" are all fields of numbers, so y cannot be guessed/,
  );
  expect(() => boxPlotChart.spec({ data: rows, y: 'day' as 'minutes' })).toThrow(
    /y "day" is text, not numbers/,
  );
  expect(() => boxPlotChart.spec({ data: rows, x: 'nope' as 'day' })).toThrow(/no field "nope".*Pass x as/);
  expect(() => boxPlotChart.spec({ data: rows, value: 'minutes' } as object)).toThrow(
    'boxPlotChart: use x and y, not label and value',
  );
  for (const zoomed of [true, false])
    expect(() => boxPlotChart.spec({ data: rows, zoom: zoomed } as object)).toThrow('boxPlotChart: zoom');
});

test('histogramChart and boxPlotChart with no data choose nothing and throw nothing, and later data draws', () => {
  for (const data of [undefined, null, []]) {
    expect(histogramChart.spec({ data, x: 'a', y: 'b', bins: 1e9 } as object).marks).toEqual([]);
    const spec = (props: object) => boxPlotChart.spec({ data, x: 'a', value: 'b', ...props } as object);
    expect(spec({}).marks).toEqual([]);
    expect(spec({ zoom: true }).use!.length).toBe(spec({}).use!.length);
  }
  const [bars, box] = [host(), host()];
  const h = histogramChart(bars, { ...BOX, colors: [RED] });
  const b = boxPlotChart(box, { ...BOX, colors: [RED] });
  expect([shows(bars, RED), shows(box, RED)]).toEqual([false, false]);
  h.update({ data: trips() });
  b.update({ data: trips() });
  expect([shows(bars, RED), shows(box, RED)]).toEqual([true, true]);
});

test('boxPlotChart takes axis settings and a fill, and sends nothing for an identical update', () => {
  const data = trips();
  const props = (from = 0.6) => ({
    ...BOX,
    data,
    fill: gradient(from, 0.05),
    yAxis: { step: 5, label: 'Min' },
  });
  expect(boxPlotChart.spec({ ...props(), xAxis: { label: 'Day' } })).toMatchObject({
    x: { label: 'Day' },
    y: { label: 'Min', tickStep: 5 },
    marks: [{ options: { fill: gradient(0.6, 0.05) } }],
  });
  expect(only(boxPlotChart.spec({ data })).options).not.toHaveProperty('fill');
  const el = host();
  const c = boxPlotChart(el, props());
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(spy).not.toHaveBeenCalled();
  const before = drawn(el);
  c.update(props(0.9));
  expect(keysOf(spy)).toEqual([['marks']]);
  expect(drawn(el)).not.toBe(before);
});

test('boxPlotChart draws in the first colour and answers the tooltip with the group and its five numbers', () => {
  const el = host();
  const c = boxPlotChart(el, {
    ...BOX,
    data: trips(),
    colors: [RED, BLUE],
    legend: false,
    yAxis: { domain: [0, 40] },
  });
  const live = c.chart;
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([true, false]);
  hover(el, 25, 50);
  expect(tipRows(el)).toEqual(['Tue · minutes: min 10, q1 15, median 20, q3 25, max 30']);
  c.update({
    data: trips().map(r => ({ ...r, day: 'All' })),
    yAxis: { domain: [0, 40], format: v => `${v}m` },
  });
  hover(el, 50, 75);
  expect(tipRows(el)).toEqual(['All · minutes: min 1m, q1 3m, median 10m, q3 20m, max 30m']);
  c.update({ x: null });
  hover(el, 50, 75);
  expect(tipRows(el)).toEqual(['minutes: min 1m, q1 3m, median 10m, q3 20m, max 30m']);
  expect(c.chart).toBe(live);
});

test('types: histogramChart and boxPlotChart check field names and props', () => {
  const rows = trips();
  const columns = { day: ['p'], minutes: new Float64Array([1]) };
  expectTypeOf(
    histogramChart.spec({ data: rows, x: 'minutes', bins: 4, zoom: true }),
  ).toEqualTypeOf<Options>();
  histogramChart.spec({ data: columns, x: 'minutes', bins: new Float32Array(2) });
  histogramChart.spec({ x: 'anything' });
  boxPlotChart.spec({ data: rows, x: 'day', y: d => d.minutes, fill: RED });
  boxPlotChart.spec({ data: columns, x: null, y: 'minutes' });
  boxPlotChart.spec({ x: 'anything' });
  const later = histogramChart(host(), {});
  later.update({ data: rows, x: 'minutes' });
  const xAxis = { label: 'Minutes', step: 1, format: String, fit: 'all', domain: 'data' } as const;
  histogramChart.spec({ data: rows, x: 'minutes', xAxis, view: {}, onViewChange: () => {} });
  histogramChart.spec({ data: columns, xAxis });
  histogramChart.spec({ data: [1, 2], xAxis });
  histogramChart.spec({ xAxis });
  const wrong = () => {
    // @ts-expect-error the values are never dates
    histogramChart.spec({ data: rows, xAxis: { unit: 'day' } });
    // @ts-expect-error the values are never dates
    histogramChart.spec({ data: columns, xAxis: { every: 2 } });
    // @ts-expect-error the values are never dates
    histogramChart.spec({ data: [1, 2], xAxis: { utc: false } });
    // @ts-expect-error the values are never dates
    histogramChart.spec({ xAxis: { unit: 'day' } });
    // @ts-expect-error the values are never dates
    later.update({ xAxis: { utc: false } });
    // @ts-expect-error the values are never dates
    histogramChart.spec({ data: [1, 2], xAxis: { timeZone: 'Asia/Tokyo' } });
    // @ts-expect-error not a field of the rows
    histogramChart.spec({ data: rows, x: 'nope' });
    // @ts-expect-error a text field is not counted
    histogramChart.spec({ data: rows, x: 'day' });
    // @ts-expect-error a text column is not counted
    histogramChart.spec({ data: columns, x: 'day' });
    // @ts-expect-error numbers have no fields
    histogramChart.spec({ data: [1, 2], x: 'value' });
    // @ts-expect-error pairs are not one list of values
    histogramChart.spec({ data: [['a', 1]] });
    // @ts-expect-error a histogram has no y
    histogramChart.spec({ data: rows, y: 'minutes' });
    // @ts-expect-error not a field of the rows
    later.update({ data: rows, x: 'nope' });
    // @ts-expect-error not a field of the rows
    boxPlotChart.spec({ data: rows, x: 'nope' });
    // @ts-expect-error a text field is not a value
    boxPlotChart.spec({ data: rows, y: 'day' });
    // @ts-expect-error a text column is not a value
    boxPlotChart.spec({ data: columns, y: 'day' });
    // @ts-expect-error numbers have no fields
    boxPlotChart.spec({ data: [1, 2], x: null });
    // @ts-expect-error a category axis takes a title only
    boxPlotChart.spec({ data: rows, xAxis: { step: 1 } });
    // @ts-expect-error a box plot does not zoom
    boxPlotChart.spec({ data: rows, zoom: true });
    // @ts-expect-error a box plot does not zoom
    boxPlotChart.spec({ data: rows, view: {} });
  };
  expect(wrong).toBeTypeOf('function');
});
const candlesOf = (o: Options) => {
  const m = only(o);
  expect(m.type).toBe('candlestick');
  const { x, open, high, low, close, width } = m.options as Record<
    'x' | 'open' | 'high' | 'low' | 'close',
    Col
  > & {
    width: number;
  };
  return { x: Array.from(x), prices: [open, high, low, close].map(c => Array.from(c)), width };
};
const WHOLE_DAY = 864e5;

test('candlestickChart matches the four prices by full name in any case, or takes the fields named', () => {
  const rows = candles();
  const prices = (['open', 'high', 'low', 'close'] as const).map(k => rows.map(r => r[k]));
  const x = rows.map(r => Date.parse(r.date));
  const expected = { x, prices, width: 0.6 * WHOLE_DAY };
  const [first, highest, lowest, last] = prices as [number[], number[], number[], number[]];
  for (const spec of [
    candlestickChart.spec({ data: rows }),
    candlestickChart.spec({
      data: rows.map(r => ({
        Close: r.close,
        volume: 5,
        LOW: r.low,
        High: r.high,
        OPEN: r.open,
        day: r.date,
      })),
    }),
    candlestickChart.spec({
      data: { date: x.map(t => new Date(t)), open: first, high: highest, low: lowest, close: last },
    }),
    candlestickChart.spec({
      data: rows.map(r => ({ o: r.open, h: r.high, l: r.low, c: r.close, t: r.date })),
      open: 'o',
      high: d => d.h,
      low: d => d.l,
      close: 'c',
      x: d => d.t,
    }),
    candlestickChart.spec({ data: rows.map(r => ({ ...r, Open: 1 })), open: 'open' }),
    candlestickChart.spec({ data: rows.map(r => ({ ...r, Open: null })), open: 'open' }),
  ])
    expect(candlesOf(spec)).toEqual(expected);
  const missing = candlestickChart.spec({ data: rows.map(r => ({ ...r, open: null })) });
  expect(candlesOf(missing).prices).toEqual([[NaN, NaN, NaN], highest, lowest, last]);
  expect(candlestickChart.spec({ data: rows })).toMatchObject({
    x: { label: 'date', utc: true },
    y: { label: '', domain: 'nice' },
    marks: [{ label: 'price' }],
  });
});

test('candlestickChart errors name the chart, the fields and the four props', () => {
  const rows = candles();
  const pass = 'Pass open, high, low and close as fields of numbers\\.$';
  expect(() =>
    candlestickChart.spec({
      data: rows.map(r => ({ t: r.date, o: r.open, h: r.high, l: r.low, c: r.close })),
    }),
  ).toThrow(
    new RegExp(`^candlestickChart: there is no field called open\\. The fields are t \\(time\\), o.*${pass}`),
  );
  expect(() =>
    candlestickChart.spec({ data: rows.map(({ date, open, high, close }) => ({ date, open, high, close })) }),
  ).toThrow(new RegExp(`there is no field called low\\..*${pass}`));
  expect(() => candlestickChart.spec({ data: rows.map(r => ({ ...r, CLOSE: 1 })) })).toThrow(
    new RegExp(`"close", "CLOSE" are all called close, so it cannot be guessed\\..*${pass}`),
  );
  expect(() => candlestickChart.spec({ data: rows.map(r => ({ ...r, open: 'x' })) })).toThrow(
    /open "open" is text, not numbers/,
  );
  expect(() => candlestickChart.spec({ data: rows.map(r => ({ ...r, OPEN: null })) })).toThrow(
    /"open", "OPEN" are all called open, so it cannot be guessed/,
  );
  expect(() => candlestickChart.spec({ data: rows.map(r => ({ ...r, open: {} })) })).toThrow(
    /"open" holds values that are not numbers, dates or text.*Pass open as another field/,
  );
  expect(() => candlestickChart.spec({ data: rows.map(r => ({ ...r, date: 1 })) })).toThrow(
    /no field of dates or text for x/,
  );
  expect(() => candlestickChart.spec({ data: rows, x: 'nope' as 'date' })).toThrow(/no field "nope"/);
  expect(() => candlestickChart.spec({ data: [[1, 2]] } as object)).toThrow(/has no candles/);
  for (const k of ['y', 'series', 'label', 'value'])
    expect(() => candlestickChart.spec({ data: rows, [k]: 'open' })).toThrow(
      `candlestickChart: use x, open, high, low and close, not ${k}`,
    );
});

test('candlestickChart prefers dates over text, gives each text row a category and takes a number x named', () => {
  const rows = candles().map(({ open, high, low, close }, i) => ({
    week: ['Mon', 'Tue', 'Mon'][i]!,
    n: i * 5,
    open,
    high,
    low,
    close,
  }));
  const spec = candlestickChart.spec({ data: rows });
  expect(candlesOf(spec)).toMatchObject({ x: [0, 1, 2], width: 0.6 });
  expect(spec.x).toMatchObject({ label: 'week', categories: ['Mon', 'Tue', 'Mon'] });
  const dated = candlestickChart.spec({ data: rows.map((r, i) => ({ ...r, at: candles()[i]!.date })) });
  expect(dated.x).toMatchObject({ label: 'at', utc: true });
  const numbered = candlestickChart.spec({ data: rows, x: 'n' });
  expect(candlesOf(numbered)).toMatchObject({ x: [0, 5, 10], width: 3 });
  expect(numbered.x).toMatchObject({ label: 'n', domain: 'nice' });
  const gap = candlestickChart.spec({ data: rows.map((r, i) => ({ ...r, week: i === 1 ? null : r.week })) });
  expect(candlesOf(gap)).toMatchObject({ x: [0, Number.NaN, 2], width: 0.6 });
  expect(gap.x).toMatchObject({ categories: ['Mon', '', 'Mon'] });
});

test('candlestickChart is 0.6 of the smallest gap wide, and a candle alone 0.6 of a day or a unit of axis', () => {
  const at = (...times: (string | null)[]) => times.map(date => ({ ...candles()[0]!, date }));
  const width = (...times: (string | null)[]) =>
    candlesOf(candlestickChart.spec({ data: at(...times) })).width;
  expect(width('2026-11-02T12:00', null, '2026-11-02T10:00', '2026-11-02T12:00', '2026-11-02T10:30')).toBe(
    0.6 * 18e5,
  );
  const t = Date.parse('2026-11-02');
  for (const times of [['2026-11-02'], ['2026-11-02', '2026-11-02', null]]) {
    expect(width(...times)).toBe(0.6 * WHOLE_DAY);
    expect(candlestickChart.spec({ data: at(...times) }).x).toMatchObject({
      domain: [t - WHOLE_DAY / 2, t + WHOLE_DAY / 2],
    });
  }
  expect(candlestickChart.spec({ data: at('2026-11-02'), xAxis: { domain: [0, t] } }).x).toMatchObject({
    domain: [0, t],
  });
  expect(candlestickChart.spec({ data: candles() }).x).toMatchObject({ domain: 'data' });
  const el = host();
  candlestickChart(el, { ...BOX, data: at('2026-11-02'), colors: [RED], yAxis: { domain: [0, 100] } });
  expect([10, 50, 90].map(x => pixel(el, x, 45)[0] === 255)).toEqual([false, true, false]);
  const numbered = (n: number, count = 1) => Array.from({ length: count }, () => ({ ...candles()[0]!, n }));
  for (const data of [numbered(5), numbered(5, 2)]) {
    const spec = candlestickChart.spec({ data, x: 'n' });
    expect(candlesOf(spec).width).toBe(0.6);
    expect(spec.x).toMatchObject({ domain: [4.5, 5.5] });
  }
  expect(candlestickChart.spec({ data: numbered(5), x: 'n', xAxis: { domain: [0, 10] } }).x).toMatchObject({
    domain: [0, 10],
  });
  const el2 = host();
  candlestickChart(el2, {
    ...BOX,
    data: numbered(5),
    x: 'n',
    colors: [RED],
    yAxis: { domain: [0, 100] },
  });
  expect([10, 50, 90].map(x => pixel(el2, x, 45)[0] === 255)).toEqual([false, true, false]);
  const text = candlestickChart.spec({ data: [{ ...candles()[0]!, date: 'Mon' }] });
  expect(candlesOf(text)).toMatchObject({ x: [0], width: 0.6 });
});

const [RISES, FALLS] = ['#0891b2', '#d9480f'];

test('candlestickChart draws up and down in their colours, else in the first and second of colors', () => {
  const el = host();
  const c = candlestickChart(el, { ...BOX, data: candles(), up: RED, down: BLUE, legend: false });
  expect([shows(el, RED), shows(el, BLUE)]).toEqual([true, true]);
  c.update({ up: undefined, down: undefined, colors: ['#00ff00', RED] });
  expect([shows(el, '#00ff00'), shows(el, RED), shows(el, BLUE)]).toEqual([true, true, false]);
  const { options } = only(candlestickChart.spec({ data: candles() }));
  expect(options).not.toHaveProperty('up');
  expect(options).toMatchObject({ color: RISES, down: FALLS });
});

test('candlestickChart takes up and down, then colors, then its own pair, and no slot of the palette', () => {
  const inks = (p: object) => {
    const { color, up, down } = only(candlestickChart.spec({ data: candles(), ...p })).options as {
      color: string;
      up?: string;
      down: string;
    };
    return [up ?? color, down];
  };
  for (const theme of ['light', 'dark'])
    for (const [p, want] of [
      [{}, [RISES, FALLS]],
      [{ up: RED }, [RED, FALLS]],
      [{ down: RED }, [RISES, RED]],
      [{ colors: RED }, [RED, FALLS]],
      [{ colors: [RED] }, [RED, FALLS]],
      [{ colors: [] }, [RISES, FALLS]],
      [{ colors: [undefined, RED] }, [RISES, RED]],
      [{ colors: [RED, BLUE, PURE] }, [RED, BLUE]],
      [{ colors: [RED, BLUE], up: PURE }, [PURE, BLUE]],
      [{ colors: [RED, BLUE], down: PURE }, [RED, PURE]],
    ] as const)
      expect(inks({ ...p, theme }), `${theme} ${JSON.stringify(p)}`).toEqual(want);
});

/** The colours of a rising and a falling candle as the hit gives them, each checked on the canvas and the swatch. */
const candleInks = (el: HTMLElement, props: object = {}) => {
  const onHover = vi.fn();
  const chart = candlestickChart(el, {
    ...BOX,
    data: candles(),
    yAxis: { domain: [0, 100] },
    onHover,
    ...props,
  });
  const read = () =>
    [13, 87].map(x => {
      hover(el, x, 50);
      const color = lastHit(onHover)!.color!;
      expect(tipColors(el)).toEqual([`rgb(${rgb(color).join(', ')})`]);
      expect(shows(el, color)).toBe(true);
      return color;
    });
  return { chart, read };
};

test('--swiftplot-color-up and -down each set their candles, under colors, up and down, and the slots 1 and 2 set none', () => {
  const up = '--swiftplot-color-up: #00ff00';
  const down = '--swiftplot-color-down: #ff0000';
  for (const theme of ['light', 'dark', { ...dark }] as const)
    for (const [css, props, want] of [
      ['--swiftplot-color-1: #00ff00; --swiftplot-color-2: #ff0000', {}, [RISES, FALLS]],
      [up, {}, [PURE, FALLS]],
      [down, {}, [RISES, RED]],
      ['--swiftplot-color-up: ; --swiftplot-color-down: ', {}, [RISES, FALLS]],
      [`${up}; ${down}`, {}, [PURE, RED]],
      [`${up}; ${down}`, { colors: BLUE }, [BLUE, RED]],
      [`${up}; ${down}`, { colors: [RED, BLUE] }, [RED, BLUE]],
      [`${up}; ${down}`, { up: BLUE }, [BLUE, RED]],
      [`${up}; ${down}`, { down: BLUE }, [PURE, BLUE]],
    ] as const)
      expect(candleInks(under(css), { ...props, theme }).read(), `${css} ${JSON.stringify(props)}`).toEqual(
        want,
      );
});

test('--swiftplot-color-up and -down stay through update() of colors and theme, and .spec() reads neither', () => {
  const { chart, read } = candleInks(under('--swiftplot-color-up: #00ff00; --swiftplot-color-down: #ff0000'));
  chart.update({ colors: [BLUE, PURE] });
  expect(read()).toEqual([BLUE, PURE]);
  chart.update({ colors: undefined });
  expect(read()).toEqual([PURE, RED]);
  chart.update({ theme: 'dark' });
  expect(read()).toEqual([PURE, RED]);
  sheeted(':root { --swiftplot-color-up: #00ff00; --swiftplot-color-down: #ff0000 }');
  expect(only(candlestickChart.spec({ data: candles() })).options).toMatchObject({
    color: RISES,
    down: FALLS,
  });
});

test('a change of --swiftplot-color-up or -down is followed on the root, and by refresh() elsewhere', async () => {
  sheeted(':root.dark { --swiftplot-color-down: #ff0000 }');
  const el = under('');
  const { chart, read } = candleInks(el, { theme: 'light' });
  expect(read()).toEqual([RISES, FALLS]);
  const off = marker('dark');
  await twoFrames();
  expect(read()).toEqual([RISES, RED]);
  off();
  await twoFrames();
  expect(read()).toEqual([RISES, FALLS]);
  document.documentElement.style.setProperty('--swiftplot-color-up', PURE);
  onTestFinished(() => void document.documentElement.style.removeProperty('--swiftplot-color-up'));
  await twoFrames();
  expect(read()).toEqual([PURE, FALLS]);
  el.parentElement!.style.setProperty('--swiftplot-color-down', BLUE);
  chart.refresh();
  expect(read()).toEqual([PURE, BLUE]);
});

test('--swiftplot-color-up and -down take light-dark(), another variable and oklch()', () => {
  const draw = (css: string, props: object = {}) => {
    const el = under(css);
    candlestickChart(el, { ...BOX, data: candles(), ...props });
    return el;
  };
  const dual =
    '--swiftplot-color-up: light-dark(#ff0000, #0000ff); --brand: #00ff00; --swiftplot-color-down: var(--brand)';
  for (const [scheme, color] of [
    ['light', RED],
    ['dark', BLUE],
  ] as const) {
    const el = draw(`color-scheme: ${scheme}; ${dual}`);
    expect([shows(el, color), shows(el, PURE)], scheme).toEqual([true, true]);
  }
  const ok = 'oklch(0.6 0.2 30)';
  expect(drawn(draw(`--swiftplot-color-down: ${ok}`))).toBe(drawn(draw('', { down: ok })));
});

test('the strip of a navigator draws the candles in --swiftplot-color-up and -down', () => {
  const el = under('--swiftplot-color-up: #00ff00; --swiftplot-color-down: #ff0000');
  candlestickChart(el, { ...ROOMY, animate: false, data: candles(), navigator: true });
  const strip = [...el.querySelectorAll('canvas')].find(k => k.style.bottom === '0px' && !k.style.top)!;
  const { data } = strip.getContext('2d')!.getImageData(0, 0, strip.width, strip.height);
  const seen = new Set<string>();
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) seen.add(data.slice(i, i + 3).join());
  expect(['0,255,0', '255,0,0'].map(c => seen.has(c))).toEqual([true, true]);
});

test('candlestickChart draws rising and falling candles in their colours on WebGL too', () => {
  const data = Array.from({ length: 10_000 }, (_, n) => {
    const [open, close] = n % 2 ? [80, 20] : [20, 80];
    return { n, open, close, low: 10, high: 90 };
  });
  for (const [css, props] of [
    ['', { colors: [RED, BLUE] }],
    ['--swiftplot-color-up: #ff0000; --swiftplot-color-down: #0000ff', {}],
  ] as const) {
    const el = under(css);
    candlestickChart(el, {
      ...BOX,
      data,
      x: 'n',
      yAxis: { domain: [0, 100] },
      view: { x: [-0.5, 2.5] },
      ...props,
    });
    expect(!!el.querySelectorAll('canvas')[1]?.getContext('webgl2')).toBe(true);
    expect([16, 50].map(x => pixel(el, x, 50, 1))).toEqual([
      [...rgb(RED), 255],
      [...rgb(BLUE), 255],
    ]);
  }
});

test('candlestickChart passes the axis settings on, reads local time with utc false, and zooms', async () => {
  const format = (v: number) => `$${v}`;
  const spec = candlestickChart.spec({
    data: candles(),
    xAxis: { label: 'Day', unit: 'day', every: 2, utc: false },
    yAxis: { label: 'Price', step: 20, format },
  });
  expect(spec).toMatchObject({
    x: { label: 'Day', unit: 'day', every: 2, utc: false },
    y: { label: 'Price', tickStep: 20, format },
  });
  expect(candlesOf(spec).x[0]).toBe(new Date(2026, 10, 3).getTime());
  const weeks = candles().map((r, i) => ({ ...r, date: `week ${i}` }));
  for (const data of [candles(), weeks]) {
    const el = host();
    const onViewChange = vi.fn();
    candlestickChart(el, { ...BOX, data, zoom: true, onViewChange });
    await zoomIn(el);
    expect(onViewChange).toHaveBeenCalled();
  }
});

test('candlestickChart answers the tooltip with the date and the four prices, also after an update', () => {
  const el = host();
  const props = { ...BOX, data: candles(), yAxis: { domain: [0, 100] as [number, number] } };
  const c = candlestickChart(el, props);
  const live = c.chart;
  hover(el, 8, 50);
  expect(tipRows(el)).toEqual(['2026-11-03 · open 20, high 90, low 10, close 70']);
  c.update({ data: candles().map((r, i) => ({ ...r, date: `2026-11-03T10:0${i}`, close: 1234.567 })) });
  hover(el, 8, 50);
  expect(tipRows(el)).toEqual(['2026-11-03 10:00 · open 20, high 90, low 10, close 1,234.57']);
  const folded = candles().map((r, i) => ({ ...r, date: `2026-11-01T0${5 + i}:30Z` }));
  c.update({ data: folded, xAxis: { utc: false } });
  hover(el, 8, 50);
  expect(tipRows(el)).toEqual(['2026-11-01 01:30 UTC-04:00 · open 20, high 90, low 10, close 70']);
  c.update({ data: candles().map((r, i) => ({ ...r, date: `week ${i}` })) });
  c.update({ yAxis: { ...props.yAxis, format: v => `$${v}` } });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['week 1 · open $80, high $85, low $15, close $30']);
  expect(c.chart).toBe(live);
  c.update({ tooltip: false });
  hover(el, 50, 50);
  expect(tipRows(el)).toBeUndefined();
});

test('candlestickChart sends nothing for an identical update and redraws what changed', () => {
  const rows = candles();
  const data = {
    date: rows.map(r => r.date),
    open: rows.map(r => r.open),
    high: rows.map(r => r.high),
    low: rows.map(r => r.low),
    close: Float64Array.from(rows, r => r.close),
  };
  const props = () => ({ ...BOX, data, down: RED, xAxis: { label: 'Day' } });
  const el = host();
  const c = candlestickChart(el, props());
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(spy).not.toHaveBeenCalled();
  const before = drawn(el);
  data.close[0] = 40;
  c.update({ dataVersion: 1 });
  expect(drawn(el)).not.toBe(before);
  c.update({ down: BLUE });
  expect(keysOf(spy)).toEqual([['marks'], ['marks']]);
});

test('candlestickChart keeps the categories of unchanged data', () => {
  const data = candles().map((r, i) => ({ ...r, date: `week ${i}` }));
  const c = candlestickChart(host(), { ...BOX, data, xAxis: { label: 'a' } });
  const spy = vi.spyOn(c.chart, 'update');
  for (const label of ['b', 'c']) c.update({ xAxis: { label } });
  expect(keysOf(spy)).toEqual([['x'], ['x']]);
  const [first, second] = spy.mock.calls.map(([o]) => (o.x as { categories?: string[] }).categories);
  expect(first).toEqual(['week 0', 'week 1', 'week 2'].slice(0, data.length));
  expect(second).toBe(first);
});

test('candlestickChart with no data chooses nothing and throws nothing, and later data draws', () => {
  for (const data of [undefined, null, []])
    expect(candlestickChart.spec({ data, x: 'a', open: 'b', y: 'c' } as object).marks).toEqual([]);
  const el = host();
  const c = candlestickChart(el, { ...BOX, colors: [RED] });
  expect(shows(el, RED)).toBe(false);
  c.update({ data: candles() });
  expect(shows(el, RED)).toBe(true);
});

test('types: candlestickChart checks field names and props', () => {
  const rows = candles();
  const columns = { day: ['p'], open: [1], high: [2], low: [0], close: new Float64Array([1]) };
  expectTypeOf(
    candlestickChart.spec({
      data: rows,
      x: 'date',
      open: 'open',
      high: d => d.high,
      up: RED,
      down: BLUE,
      zoom: true,
    }),
  ).toEqualTypeOf<Options>();
  candlestickChart.spec({ data: columns, x: 'day', close: 'close', xAxis: { unit: 'day' }, view: {} });
  candlestickChart.spec({ x: 'anything', open: 'anything' });
  candlestickChart.spec({ data: [], x: 'anything' });
  const later = candlestickChart(host(), {});
  later.update({ data: rows, x: 'date' });
  const wrong = () => {
    // @ts-expect-error not a field of the rows
    candlestickChart.spec({ data: rows, x: 'nope' });
    // @ts-expect-error a text field is not a price
    candlestickChart.spec({ data: rows, open: 'date' });
    // @ts-expect-error a text column is not a price
    candlestickChart.spec({ data: columns, high: 'day' });
    // @ts-expect-error not a column
    candlestickChart.spec({ data: columns, low: 'nope' });
    // @ts-expect-error numbers have no candles
    candlestickChart.spec({ data: [1, 2] });
    // @ts-expect-error pairs have no candles
    candlestickChart.spec({ data: [['a', 1]] });
    // @ts-expect-error a candlestick chart has no y
    candlestickChart.spec({ data: rows, y: 'close' });
    // @ts-expect-error not a field of the rows
    later.update({ data: rows, close: 'nope' });
  };
  expect(wrong).toBeTypeOf('function');
});

type Flow = { from: string; to: string; amount: number };
const flows = (): Flow[] => [
  { from: 'Salary', to: 'Budget', amount: 4200 },
  { from: 'Freelance', to: 'Budget', amount: 800 },
  { from: 'Budget', to: 'Home', amount: 3000 },
];

test('sankeyChart guesses source, target and value, or takes the fields named', () => {
  const rows = flows();
  const expected = {
    nodes: ['Salary', 'Budget', 'Freelance', 'Home'],
    source: [0, 2, 1],
    target: [1, 1, 3],
    value: [4200, 800, 3000],
  };
  const columns = {
    from: rows.map(r => r.from),
    to: rows.map(r => r.to),
    amount: Float64Array.from(rows, r => r.amount),
  };
  for (const spec of [
    sankeyChart.spec({ data: rows }),
    sankeyChart.spec({ data: columns }),
    sankeyChart.spec({
      data: rows.map(({ from, to, amount }) => ({ id: 7, to, from, amount })),
      source: 'from',
      value: 'amount',
    }),
    sankeyChart.spec({ data: rows, source: d => d.from, target: d => d.to, value: d => d.amount }),
  ])
    expect(linksOf(spec).links).toEqual(expected);
  const back = sankeyChart.spec({ data: rows.slice(0, 1), source: 'to' });
  expect(linksOf(back).links).toMatchObject({ nodes: ['Budget', 'Salary'], source: [0], target: [1] });
  const numbered = sankeyChart.spec({ data: [{ a: 1, b: 2, n: 5 }], source: 'a', target: 'b' });
  expect(linksOf(numbered).links.nodes).toEqual(['1', '2']);
  expect(sankeyChart.spec({ data: rows }).frame).toBe('blank');
  expect(linksOf(sankeyChart.spec({ data: rows })).colors).toEqual(palette.slice(0, 4));
  expect(linksOf(sankeyChart.spec({ data: rows, colors: [RED, BLUE] })).colors).toEqual([
    RED,
    BLUE,
    RED,
    BLUE,
  ]);
});

test('sankeyChart drops a link without an end and passes blend and text to the mark', () => {
  const rows = [{ from: null, to: 'Budget', amount: 1 }, ...flows(), { from: 'Home', to: '', amount: 2 }];
  expect(linksOf(sankeyChart.spec({ data: rows })).links).toEqual(
    linksOf(sankeyChart.spec({ data: flows() })).links,
  );
  const rest = (props: object) => linksOf(sankeyChart.spec({ data: flows(), ...props })).rest;
  expect(rest({})).toEqual({ key: 'sankey', label: 'amount' });
  expect(rest({ text: true, blend: true })).toEqual({ key: 'sankey', label: 'amount', blend: true });
  expect(rest({ text: false })).toEqual({ key: 'sankey', label: 'amount', text: false });
});

const NODES = { width: 300, height: 200, animate: false };
/** The node labels a sankey writes, top to bottom. */
const nodeTexts = (el: HTMLElement) =>
  [...el.querySelectorAll('div')]
    .filter(d => d.style.whiteSpace === 'nowrap' && d.style.textAlign === 'center')
    .map(d => d.textContent);

test("sankeyChart text writes each node's total in the locale, its share of the first column, or what a function returns", () => {
  const written = (props: object) =>
    (linksOf(sankeyChart.spec({ data: flows(), ...props })).rest as { text?: unknown }).text;
  expect(written({ text: 'value' })).toEqual(['4,200', '5,000', '800', '3,000']);
  expect(written({ text: 'value', locale: 'de-DE' })).toEqual(['4.200', '5.000', '800', '3.000']);
  expect(written({ text: 'share' })).toEqual(['84%', '100%', '16%', '60%']);
  expect(written({ text: 'share', locale: 'de-DE' })).toEqual(
    ['84', '100', '16', '60'].map(s => nb(`${s}_%`)),
  );
  const seen: unknown[] = [];
  expect(written({ text: (node: object) => (seen.push(node), 'n') })).toEqual(['n', 'n', 'n', 'n']);
  expect(seen).toEqual([
    { name: 'Salary', value: 4200, share: 0.84 },
    { name: 'Budget', value: 5000, share: 1 },
    { name: 'Freelance', value: 800, share: 0.16 },
    { name: 'Home', value: 3000, share: 0.6 },
  ]);
  expect(linksOf(sankeyChart.spec({ data: flows(), text: 'name' })).rest).toEqual({
    key: 'sankey',
    label: 'amount',
  });
  const el = host();
  sankeyChart(el, { ...NODES, data: flows(), text: 'share' });
  expect(nodeTexts(el).sort()).toEqual(['100%', '16%', '60%', '84%']);
  const names = host();
  sankeyChart(names, { ...NODES, data: flows(), text: 'name' });
  expect(nodeTexts(names).sort()).toEqual(['Budget', 'Freelance', 'Home', 'Salary']);
});

test('sankeyChart text: a total past the largest number, a first column of 0, and a tie rounded alike with and without a locale', () => {
  const written = (data: object[], props: object) =>
    (linksOf(sankeyChart.spec({ data, ...props })).rest as { text?: unknown }).text;
  const huge = [
    { from: 'A', to: 'B', n: 1e308 },
    { from: 'A', to: 'C', n: 1e308 },
  ];
  expect(written(huge, { text: 'share' })).toEqual(['100%', '50%', '50%']);
  expect((written(huge, { text: 'value' }) as string[])[0]).toBe('over 1.79e+308');
  const nothing = [{ from: 'A', to: 'B', n: 0 }];
  expect(written(nothing, { text: 'share' })).toEqual(['', '']);
  expect(written(nothing, { text: 'value' })).toEqual(['0', '0']);
  const shares: unknown[] = [];
  written(nothing, { text: ({ share }: { share?: number }) => (shares.push(share), '') });
  expect(shares).toEqual([undefined, undefined]);
  const el = host();
  sankeyChart(el, { ...NODES, data: nothing, text: 'share' });
  expect(nodeTexts(el)).toEqual([]);
  // A first column of 8 (1 + 3 + 4) gives A 12.5% and C 37.5%, both on the tie.
  const ties = [
    { from: 'A', to: 'X', n: 1 },
    { from: 'C', to: 'X', n: 3 },
    { from: 'D', to: 'X', n: 4 },
  ];
  expect(written(ties, { text: 'share' })).toEqual(['13%', '100%', '38%', '50%']);
  expect(written(ties, { text: 'share', locale: 'en-US' })).toEqual(written(ties, { text: 'share' }));
  // 3 and 5 over the largest, 5, would give 0.6 / 1.6, a hair under 0.375.
  const inexact = [
    { from: 'A', to: 'X', n: 3 },
    { from: 'C', to: 'X', n: 5 },
  ];
  expect(written(inexact, { text: 'share' })).toEqual(['38%', '100%', '63%']);
  expect(written(inexact, { text: 'share', locale: 'en-US' })).toEqual(['38%', '100%', '63%']);
});

test('sankeyChart text share is the exact ratio of the totals, past the largest number and below the smallest', () => {
  const shares = (data: object[]) => {
    const seen: unknown[] = [];
    sankeyChart.spec({ data, text: ({ share }: { share?: number }) => (seen.push(share), '') });
    return seen;
  };
  const written = (data: object[]) =>
    (linksOf(sankeyChart.spec({ data, text: 'share' })).rest as { text?: unknown }).text;
  const near = [
    { from: 'A', to: 'X', n: 3749999999999 },
    { from: 'C', to: 'X', n: 6250000000001 },
  ];
  expect(shares(near)).toEqual([0.3749999999999, 1, 0.6250000000001]);
  expect(written(near)).toEqual(['37%', '100%', '63%']);
  const apart = [
    { from: 'A', to: 'B', n: 1e-300 },
    { from: 'B', to: 'C', n: 1e300 },
  ];
  expect(shares(apart)).toEqual([1, Infinity, Infinity]);
  expect((written(apart) as string[])[0]).toBe('100%');
  const split = [
    { from: 'A', to: 'B', n: 1e308 },
    { from: 'B', to: 'C', n: 1e308 },
    { from: 'B', to: 'D', n: 1e308 },
  ];
  expect(shares(split)).toEqual([1, 2, 1, 1]);
  const tiny = [
    { from: 'A', to: 'B', n: 1e-320 },
    { from: 'B', to: 'C', n: 1e308 },
    { from: 'B', to: 'D', n: 1e308 },
  ];
  expect(shares(tiny)).toEqual([1, Infinity, Infinity, Infinity]);
  const over = [
    { from: 'A', to: 'C', n: 1.5e308 },
    { from: 'B', to: 'C', n: 1.5e308 },
  ];
  expect(shares(over)).toEqual([0.5, 1, 0.5]);
});

test('sankeyChart drops a node text too wide for the chart whole, as it drops a name', () => {
  const el = host();
  const long = 'w'.repeat(120);
  sankeyChart(el, { ...NODES, data: flows(), text: ({ name }) => (name === 'Salary' ? long : name) });
  expect(nodeTexts(el).sort()).toEqual(['Budget', 'Freelance', 'Home']);
});

test('sankeyChart refuses another string as text, at build and at update, and keeps its chart', () => {
  const message = `sankeyChart: text takes true, false, 'name', 'value', 'share' or a function, not "percent"`;
  expect(() => sankeyChart.spec({ data: flows(), text: 'percent' as 'share' })).toThrow(message);
  expect(() => sankeyChart.spec({ text: 'percent' as 'share' })).toThrow(message);
  const el = host();
  const c = sankeyChart(el, { ...NODES, data: flows(), text: 'value' });
  const before = nodeTexts(el);
  expect(() => c.update({ text: 'percent' as 'share' })).toThrow(message);
  expect(nodeTexts(el)).toEqual(before);
});

test('sankeyChart rewrites its values when the locale changes, and its text leaves the tooltip, live region and table as they were', async () => {
  const el = host();
  const c = sankeyChart(el, { ...NODES, data: flows(), text: 'value' });
  expect(nodeTexts(el).sort()).toEqual(['3,000', '4,200', '5,000', '800']);
  c.update({ locale: 'de-DE' });
  expect(nodeTexts(el).sort()).toEqual(['3.000', '4.200', '5.000', '800']);

  const read = async (text?: 'value' | 'share') => {
    const at = host();
    sankeyChart(at, { ...NODES, data: flows(), text, table: true });
    hover(at, 3, 100);
    const tip = tipRows(at);
    hover(at, -50, -50);
    viewData(at).click();
    const table = dataOf(at);
    groupOf(at).focus();
    await keys('{Home}');
    return [tip, table, said(at)];
  };
  const plain = await read();
  expect(plain[0]).toBeDefined();
  expect(await read('value')).toEqual(plain);
  expect(await read('share')).toEqual(plain);
});

test('toBlob draws the shares a sankeyChart writes on its nodes', async () => {
  const inked = async (text: 'share' | false) => {
    const el = host();
    const c = sankeyChart(el, { ...NODES, data: flows(), text, theme: 'light' });
    const png = await decode(await toBlob(c, { scale: 1 }));
    let dark = 0;
    // Right of the first column's nodes, where their labels start.
    for (let y = 0; y < 200; y++) for (let x = 20; x < 60; x++) if (png.at(x, y)[0]! < 128) dark++;
    return dark;
  };
  expect(await inked(false)).toBe(0);
  expect(await inked('share')).toBeGreaterThan(10);
});

const FUNNEL = [
  { from: 'Visit', to: 'Failed', n: 20 },
  { from: 'Visit', to: 'Paid', n: 50 },
  { from: 'Visit', to: 'Pending', n: 30 },
  { from: 'Paid', to: 'Done', n: 50 },
  { from: 'Pending', to: 'Later', n: 30 },
];
const TALL = { width: 300, height: 400, margin: ZERO, animate: false };
/** The node names of a sankey, each column top to bottom, columns left to right. */
const stackedIn = (el: HTMLElement) => {
  const placed = [...el.querySelectorAll('div')]
    .filter(d => d.style.whiteSpace === 'nowrap' && d.style.textAlign === 'center')
    .map(d => ({ text: d.textContent, box: d.getBoundingClientRect() }));
  const byColumn = new Map<number, typeof placed>();
  for (const p of placed) {
    const x = Math.round((p.box.left + p.box.right) / 2 / 100);
    byColumn.set(x, [...(byColumn.get(x) ?? []), p]);
  }
  return [...byColumn.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, c]) => c.sort((a, b) => a.box.top - b.box.top).map(p => p.text));
};

test('sankeyChart order puts the nodes it names at the top of their columns, in its order, and the rest below by their links', () => {
  const laid = (order?: unknown) => {
    const el = host();
    sankeyChart(el, { ...TALL, data: FUNNEL, order: order as string[] });
    return stackedIn(el);
  };
  const plain = laid();
  expect(plain).toEqual([['Visit'], ['Failed', 'Paid', 'Pending'], ['Done', 'Later']]);
  expect(laid(['Paid', 'Pending', 'Failed'])).toEqual([
    ['Visit'],
    ['Paid', 'Pending', 'Failed'],
    ['Done', 'Later'],
  ]);
  expect(laid(['Failed', 'Pending'])).toEqual([['Visit'], ['Failed', 'Pending', 'Paid'], ['Done', 'Later']]);
  expect(laid(['Later', 'Paid'])).toEqual([['Visit'], ['Paid', 'Failed', 'Pending'], ['Later', 'Done']]);
  expect(laid(['Paid', 'Failed', 'Paid'])).toEqual(laid(['Paid', 'Failed']));
  expect(laid(['Visit', 'Paid', 'Pending', 'Failed', 'Later', 'Done'])).toEqual([
    ['Visit'],
    ['Paid', 'Pending', 'Failed'],
    ['Later', 'Done'],
  ]);
  for (const nothing of [[], ['Nobody'], null]) expect(laid(nothing)).toEqual(plain);
  const rest = (props: object) => linksOf(sankeyChart.spec({ data: FUNNEL, ...props })).rest;
  expect(rest({ order: ['Paid'] })).toEqual({ key: 'sankey', label: 'n', order: ['Paid'] });
  expect(rest({ order: null })).toEqual({ key: 'sankey', label: 'n' });
});

test('sankeyChart order: links stack in the order of their far ends, and hover and colours by name go by node', () => {
  const el = host();
  sankeyChart(el, { ...TALL, data: FUNNEL, order: ['Paid', 'Pending', 'Failed'], colors: { Failed: RED } });
  const seen: string[] = [];
  for (let y = 1; y < 400; y += 2) {
    hover(el, 20, y);
    const link = tipRows(el)?.[0]?.split(':')[0];
    if (link && seen.at(-1) !== link) seen.push(link);
  }
  expect(seen).toEqual(['Visit → Paid', 'Visit → Pending', 'Visit → Failed']);
  hover(el, 150, 395);
  expect(tipRows(el)).toEqual(['Failed: 20']);
  const tint = (order?: string[]) =>
    linksOf(sankeyChart.spec({ data: FUNNEL, order, colors: { Failed: RED } })).colors;
  expect(tint(['Paid', 'Failed'])).toEqual(tint());
  expect(tint()[1]).toBe(RED);
  expect(shows(el, RED)).toBe(true);
});

test('sankeyChart refuses an order that is not a list of names, at build and at update, and keeps its chart', () => {
  const message = 'sankeyChart: order takes a list of node names';
  for (const order of ['Paid', [1], ['Paid', 2], { Paid: 0 }, Object.assign([], { 1: 'Paid' }), 0])
    expect(() => sankeyChart.spec({ data: FUNNEL, order: order as string[] })).toThrow(message);
  expect(() => sankeyChart.spec({ order: 'Paid' as unknown as string[] })).toThrow(message);
  const el = host();
  const c = sankeyChart(el, { ...TALL, data: FUNNEL, order: ['Paid'] });
  const before = stackedIn(el);
  expect(() => c.update({ order: 'Failed' as unknown as string[] })).toThrow(message);
  expect(stackedIn(el)).toEqual(before);
});

test('sankeyChart re-lays for a new order and sends nothing for an equal copy', () => {
  const el = host();
  const c = sankeyChart(el, { ...TALL, data: FUNNEL, order: ['Paid', 'Failed'] });
  const spy = vi.spyOn(c.chart, 'update');
  c.update({ order: ['Paid', 'Failed'] });
  expect(spy).not.toHaveBeenCalled();
  c.update({ order: ['Pending', 'Failed'] });
  expect(stackedIn(el)[1]).toEqual(['Pending', 'Failed', 'Paid']);
  c.update({ order: undefined });
  expect(stackedIn(el)[1]).toEqual(['Failed', 'Paid', 'Pending']);
  expect(keysOf(spy)).toEqual([['marks'], ['marks']]);
});

const SHOP = [
  { from: 'visit', to: 'other_pay', n: 20 },
  { from: 'visit', to: 'paid', n: 50 },
  { from: 'paid', to: 'other_ship', n: 10 },
  { from: 'paid', to: 'done', n: 40 },
];
const sankeyText = (o: Options) => linksOf(o) as ReturnType<typeof linksOf> & { rest: { text?: unknown } };
const SHOP_LABELS = {
  visit: 'Visit',
  other_pay: 'Other',
  paid: 'Paid',
  other_ship: 'Other',
  nobody: 'Nobody',
};
/** What a sankey's tooltip says, the pointer swept down each of its columns and between them. */
const tipsOf = (el: HTMLElement) => {
  const seen = new Set<string>();
  for (const x of [3, 50, 150, 250, 297])
    for (let y = 1; y < 400; y += 2) {
      hover(el, x, y);
      for (const row of tipRows(el) ?? []) seen.add(row);
    }
  return [...seen].sort();
};

test('sankeyChart labels writes a name per node id, and two ids of one label stay two nodes, coloured and ordered by id', () => {
  const spec = (props: object) => sankeyText(sankeyChart.spec({ data: SHOP, ...props }));
  const named = spec({ labels: SHOP_LABELS, colors: { other_pay: RED }, order: ['other_ship'] });
  expect(named.links.nodes).toEqual(['visit', 'other_pay', 'paid', 'other_ship', 'done']);
  expect(named.rest).toEqual({
    key: 'sankey',
    label: 'n',
    order: ['other_ship'],
    text: ['Visit', 'Other', 'Paid', 'Other', 'done'],
  });
  expect(named.colors).toEqual([palette[0], RED, palette[2], palette[3], palette[4]]);
  expect(spec({ labels: { paid: 'Paid' }, text: 'name' }).rest.text).toEqual([
    'visit',
    'other_pay',
    'Paid',
    'other_ship',
    'done',
  ]);
  for (const labels of [undefined, null])
    expect(spec({ labels }).rest).toEqual({ key: 'sankey', label: 'n' });
  expect(spec({ labels: SHOP_LABELS, text: false }).rest).toEqual({ key: 'sankey', label: 'n', text: false });
  expect(spec({ labels: SHOP_LABELS, text: 'value' }).rest.text).toEqual(spec({ text: 'value' }).rest.text);
  const seen: unknown[] = [];
  spec({ labels: SHOP_LABELS, text: (node: { name: string }) => (seen.push(node.name), node.name) });
  expect(seen).toEqual(['Visit', 'Other', 'Paid', 'Other', 'done']);

  const el = host();
  sankeyChart(el, { ...TALL, data: SHOP, labels: SHOP_LABELS, order: ['other_ship'] });
  expect(stackedIn(el)).toEqual([['Visit'], ['Other', 'Paid'], ['Other', 'done']]);
  const moved = host();
  sankeyChart(moved, { ...TALL, data: SHOP, labels: SHOP_LABELS, order: ['done'] });
  expect(stackedIn(moved)[2]).toEqual(['done', 'Other']);
  // An id an object would inherit a name from is still an id the labels leave out.
  const odd = sankeyText(sankeyChart.spec({ data: [{ a: 'constructor', b: 'toString', n: 1 }], labels: {} }));
  expect(odd.rest.text).toEqual(['constructor', 'toString']);
  const numbered = sankeyChart.spec({
    data: [{ a: 1, b: 2, n: 5 }],
    source: 'a',
    target: 'b',
    labels: { 2: '' },
  });
  expect(sankeyText(numbered).rest.text).toEqual(['1', '']);
  for (const labels of [
    Object.assign(Object.create(null) as object, { paid: 'Paid' }),
    Object.defineProperty({}, 'paid', { value: 'Paid' }),
  ])
    expect(spec({ labels }).rest.text).toEqual(['visit', 'other_pay', 'Paid', 'other_ship', 'done']);
});

test('sankeyChart lays out its marks again for new labels only when the mark writes names', () => {
  const memos = new Map<string, { deps: readonly unknown[]; value: unknown }>();
  let made = 0;
  const memo = <T>(name: string, deps: readonly unknown[], make: () => T): T => {
    const was = memos.get(name);
    if (was?.deps.length === deps.length && was.deps.every((d, i) => Object.is(d, deps[i])))
      return was.value as T;
    if (name === 'marks') made++;
    const value = make();
    memos.set(name, { deps, value });
    return value;
  };
  const data = source(SHOP) as Source<never>;
  const remakes = (text: unknown) => {
    memos.clear();
    made = 0;
    for (const labels of [{ visit: 'Visit' }, { visit: 'Start' }, undefined])
      sankeyBuild({ data: SHOP, text, labels } as never, { source: data, theme: light, memo });
    return made - 1;
  };
  for (const text of [false, 'value', 'share']) expect(remakes(text), String(text)).toBe(0);
  for (const text of [true, 'name', String]) expect(remakes(text), String(text)).toBe(2);
});

test('sankeyChart labels is what the tooltip of a node and a link, the live region and the table write', async () => {
  const read = async (labels?: Record<string, string>) => {
    const el = host();
    sankeyChart(el, { ...TALL, data: SHOP, labels, table: true });
    const tips = tipsOf(el);
    hover(el, -50, -50);
    viewData(el).click();
    const table = dataOf(el)!.body;
    groupOf(el).focus();
    await keys('{Home}');
    return { tips, table, said: said(el).join(' ') };
  };
  const ids = await read();
  expect(ids.tips).toContain('visit → other_pay: 20');
  const named = await read(SHOP_LABELS);
  expect(named.tips).toEqual(
    [
      'Visit: 70',
      'Other: 20',
      'Paid: 50',
      'Other: 10',
      'done: 40',
      'Visit → Other: 20',
      'Visit → Paid: 50',
      'Paid → Other: 10',
      'Paid → done: 40',
    ].sort(),
  );
  expect(named.table).toEqual([
    ['Visit', '70', '', ''],
    ['Other', '20', '', ''],
    ['Paid', '50', '', ''],
    ['Other', '10', '', ''],
    ['done', '40', '', ''],
    ['', '20', 'Visit', 'Other'],
    ['', '50', 'Visit', 'Paid'],
    ['', '10', 'Paid', 'Other'],
    ['', '40', 'Paid', 'done'],
  ]);
  expect(named.said).toContain('Visit: 70');
  expect(named.said).not.toContain('visit');
});

test('sankeyChart with text: false renames its open table for new labels, and sends nothing for an equal copy', () => {
  for (const text of [false, 'value', true] as const) {
    const el = host();
    const c = sankeyChart(el, { ...TALL, data: SHOP, text, table: true, labels: { visit: 'Visit' } });
    viewData(el).click();
    const spy = vi.spyOn(c.chart, 'update');
    const first = () => dataOf(el)!.body[0]![0];
    expect(first()).toBe('Visit');
    c.update({ labels: { visit: 'Visit' } });
    expect(spy).not.toHaveBeenCalled();
    c.update({ labels: { visit: 'Start' } });
    expect(first(), String(text)).toBe('Start');
    c.update({ labels: undefined });
    expect(first(), String(text)).toBe('visit');
    expect(keysOf(spy), String(text)).toEqual(text === true ? [['marks'], ['marks']] : []);
  }
});

test('sankeyChart refuses labels that are not an object of names, at build and at update, and keeps its chart', () => {
  const message = 'sankeyChart: labels takes an object of names by node id';
  for (const labels of [
    'Visit',
    ['Visit'],
    { visit: 1 },
    { visit: 'Visit', paid: 2 },
    Object.defineProperty({ visit: 'Visit' }, 'paid', { value: 7 }),
    new Map([['visit', 'Visit']]),
    new (class {
      visit = 'Visit';
    })(),
    0,
    true,
  ])
    for (const data of [SHOP, undefined])
      expect(() => sankeyChart.spec({ data, labels: labels as unknown as Record<string, string> })).toThrow(
        message,
      );
  const el = host();
  const c = sankeyChart(el, { ...TALL, data: SHOP, labels: { visit: 'Visit' } });
  const before = stackedIn(el);
  expect(() => c.update({ labels: ['Visit'] as unknown as Record<string, string> })).toThrow(message);
  expect(stackedIn(el)).toEqual(before);
});

test('sankeyChart errors name the chart, the fields and the props to pass', () => {
  const rows = flows();
  expect(() => sankeyChart.spec({ data: rows.map(({ from, amount }) => ({ from, amount })) })).toThrow(
    /^sankeyChart: there is no field of text left for target\. The fields are from \(text\), amount \(number\)\. Pass target as/,
  );
  expect(() => sankeyChart.spec({ data: rows.map(r => ({ ...r, rate: 1 })) })).toThrow(
    /"amount", "rate" are all fields of numbers, so value cannot be guessed/,
  );
  expect(() => sankeyChart.spec({ data: rows, target: 'nope' as 'to' })).toThrow(/no field "nope"/);
  expect(() => sankeyChart.spec({ data: [['a', 1]] } as object)).toThrow(/has no links/);
  for (const k of ['x', 'y', 'label', 'series'])
    expect(() => sankeyChart.spec({ data: rows, [k]: 'from' })).toThrow(
      `sankeyChart: use source, target and value, not ${k}`,
    );
  expect(() => sankeyChart.spec({ data: rows, zoom: true } as object)).toThrow(
    'sankeyChart: zoom does not apply, as there are no axes',
  );
  expect(() => sankeyChart.spec({ data: [{ from: 'a', to: 'a', n: 1 }] })).toThrow(
    /^sankeyChart: a links to itself/,
  );
  const circle = [
    { from: 'a', to: 'b', n: 1 },
    { from: 'b', to: 'a', n: 1 },
  ];
  expect(() => sankeyChart.spec({ data: circle })).toThrow(/^sankeyChart: the links go round in a circle/);
});

test('sankeyChart sends nothing for an identical update and redraws what changed', () => {
  const data = flows();
  const props = () => ({ ...BOX, data, text: false, colors: [RED, BLUE] });
  const el = host();
  const c = sankeyChart(el, props());
  const spy = vi.spyOn(c.chart, 'update');
  c.update(props());
  expect(spy).not.toHaveBeenCalled();
  const before = drawn(el);
  data[0]!.amount = 1;
  c.update({ dataVersion: 1 });
  expect(drawn(el)).not.toBe(before);
  c.update({ blend: true });
  expect(keysOf(spy)).toEqual([['marks'], ['marks']]);
});

test('sankeyChart answers the tooltip with a node and its flow, or a link, also after new data', () => {
  const el = host();
  const c = sankeyChart(el, { ...BOX, data: [{ a: 'In', b: 'Out', n: 1234.567 }], text: false });
  const live = c.chart;
  hover(el, 3, 50);
  expect(tipRows(el)).toEqual(['In: 1,234.57']);
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['In → Out: 1,234.57']);
  c.update({
    data: [
      { a: 'New', b: 'Out', n: 5 },
      { a: 'New', b: 'Out', n: -2 },
      { a: 'Out', b: 'End', n: 7 },
    ],
  });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['Out: 7']);
  expect(c.chart).toBe(live);
  c.update({ tooltip: false });
  hover(el, 50, 50);
  expect(tipRows(el)).toBeUndefined();
});

test('hovering a sankeyChart link dims the links off its path and keeps the ones it feeds', () => {
  const el = host();
  sankeyChart(el, {
    width: 300,
    height: 120,
    animate: false,
    text: false,
    data: [
      { a: 'A', b: 'B', n: 1 },
      { a: 'A', b: 'C', n: 1 },
      { a: 'B', b: 'D', n: 1 },
      { a: 'C', b: 'E', n: 1 },
      { a: 'A', b: 'Z', n: 0 },
    ],
  });
  const found = new Map<string, [number, number][]>();
  for (let y = 2; y < 120; y += 3)
    for (let x = 2; x < 300; x += 3) {
      hover(el, x, y);
      const link = tipRows(el)?.[0]?.match(/^(. → .):/)?.[1];
      if (!link) continue;
      if (!found.has(link)) found.set(link, []);
      found.get(link)!.push([x, y]);
    }
  hover(el, -50, -50);
  expect([...found.keys()].sort()).toEqual(['A → B', 'A → C', 'B → D', 'C → E']);
  const middle = (link: string) => {
    const at = found.get(link)!;
    return at[Math.floor(at.length / 2)]!;
  };
  const alpha = (link: string) => pixel(el, ...middle(link))[3]!;
  const idle = { on: alpha('C → E'), off: [alpha('A → B'), alpha('B → D')] };
  expect(idle.on).toBeGreaterThan(0);
  hover(el, ...middle('A → C'));
  expect(alpha('C → E')).toBe(idle.on);
  expect(alpha('A → B')).toBeLessThan(idle.off[0]!);
  expect(alpha('B → D')).toBeLessThan(idle.off[1]!);
});

test('sankeyChart with no data chooses nothing and throws nothing, and later data draws', () => {
  for (const data of [undefined, null, []])
    expect(sankeyChart.spec({ data, source: 'a', x: 'b' } as object).marks).toEqual([]);
  const el = host();
  const c = sankeyChart(el, { ...BOX, colors: [RED], legend: false });
  expect(shows(el, RED)).toBe(false);
  c.update({ data: flows() });
  expect(shows(el, RED)).toBe(true);
});
const treeOf = (o: Options) => {
  const m = only(o);
  const { nodes, parent, value, colors, ...rest } = m.options as {
    nodes: string[];
    parent: Col;
    value: Col;
    colors: string[];
  };
  return { type: m.type, nodes, parent: Array.from(parent), value: Array.from(value), colors, rest };
};
const TREES = [
  ['treemapChart', treemapChart, 'treemap', 'blank'],
  ['sunburstChart', sunburstChart, 'sunburst', 'polar'],
] as const;

for (const [name, chart, type, frame] of TREES) {
  test(`${name} takes one root or a list of roots, with a colour per branch`, () => {
    const spec = chart.spec({ data: disk() });
    expect(spec.frame).toBe(frame);
    expect(treeOf(spec)).toEqual({
      type,
      nodes: ['Media', 'Photos', 'Video', 'Code'],
      parent: [-1, 0, 0, -1],
      value: [0, 60, 20, 20],
      colors: palette.slice(0, 2),
      rest: { key: type },
    });
    const root = { name: 'Disk', children: [...disk(), { name: 'Rest', value: 1 }] };
    expect(treeOf(chart.spec({ data: root }))).toMatchObject({
      nodes: ['Disk', 'Media', 'Photos', 'Video', 'Code', 'Rest'],
      parent: [-1, 0, 1, 1, 0, 0],
      colors: palette.slice(0, 3),
    });
    expect(treeOf(chart.spec({ data: root, colors: [RED, BLUE] })).colors).toEqual([RED, BLUE, RED]);
    const same = { name: 'Same', value: 1 };
    expect(treeOf(chart.spec({ data: [same, same] as readonly Nested[] })).nodes).toEqual(['Same', 'Same']);
    const el = host();
    chart(el, { ...BOX, data: disk(), colors: [RED, BLUE], text: false });
    expect([shows(el, RED), shows(el, BLUE)]).toEqual([true, true]);
  });

  test(`${name} draws a lone node in the first colour`, () => {
    const solo = { name: 'Solo', value: 7 };
    for (const data of [solo, [{ ...solo, children: [] }]])
      for (const props of [{}, { shade: 1 }]) {
        const el = host();
        chart(el, { ...BOX, data, colors: [RED], text: false, ...props });
        expect(shows(el, RED)).toBe(true);
      }
    expect(treeOf(chart.spec({ data: solo })).colors).toEqual(palette.slice(0, 1));
  });

  test(`${name} passes shade and text to the mark`, () => {
    const rest = (props: object) => treeOf(chart.spec({ data: disk(), ...props })).rest;
    expect(rest({ shade: 0.3, text: true })).toEqual({ key: type, shade: 0.3 });
    expect(rest({ text: false })).toEqual({ key: type, text: false });
  });

  test(`${name} errors name the chart and the shape of the data`, () => {
    const shape = `${name}: data must be a root { name, value, children } or a list of roots`;
    const bad: unknown[] = [
      [1, 2],
      [['a', 1]],
      [null],
      { name: ['a'], value: [1] },
      [{ folder: 'a', size: 1 }],
      { name: 'a', children: [null] },
      { name: 'a', children: 5 },
    ];
    for (const data of bad) expect(() => chart.spec({ data } as object)).toThrow(shape);
    const loop: Nested = { name: 'Loop', children: [] };
    loop.children!.push(loop);
    expect(() => chart.spec({ data: loop })).toThrow(`${name}: Loop is among its own children`);
    for (const k of ['x', 'y', 'series', 'label', 'value', 'source', 'target'])
      expect(() => chart.spec({ data: disk(), [k]: 'name' })).toThrow(
        `${name}: ${k} does not apply, as data is a tree of { name, value, children }`,
      );
    expect(() => chart.spec({ data: disk(), xAxis: {} } as object)).toThrow(
      `${name}: xAxis does not apply, as there are no axes`,
    );
  });

  test(`${name} with no data draws an empty frame, and later data draws`, () => {
    for (const data of [undefined, null, [], {}])
      expect(chart.spec({ data, x: 'a' } as object).marks).toEqual([]);
    const el = host();
    const c = chart(el, { ...BOX, colors: [RED], legend: false });
    expect(shows(el, RED)).toBe(false);
    c.update({ data: disk() });
    expect(shows(el, RED)).toBe(true);
    c.update({ data: null });
    expect(shows(el, RED)).toBe(false);
  });

  test(`${name} sends nothing for an identical update and sees an in-place change after a dataVersion bump`, () => {
    for (const data of [disk(), { name: 'Disk', children: disk() }]) {
      const props = () => ({ ...BOX, data, text: false, colors: [RED, BLUE] });
      const el = host();
      const c = chart(el, props());
      const spy = vi.spyOn(c.chart, 'update');
      c.update(props());
      expect(spy).not.toHaveBeenCalled();
      const before = drawn(el);
      (Array.isArray(data) ? data[0]! : data.children[0]!).children![0]!.value = 1;
      c.update(props());
      expect(drawn(el)).toBe(before);
      c.update({ dataVersion: 1 });
      expect(drawn(el)).not.toBe(before);
      c.update({ shade: 0.3 });
      expect(keysOf(spy)).toEqual([['marks'], ['marks']]);
    }
  });

  test(`${name} answers the tooltip with the path to a node and its size, also after new data`, () => {
    const el = host();
    const c = chart(el, { ...BOX, data: { name: 'All', children: [{ name: 'One', value: 1234.567 }] } });
    const live = c.chart;
    hover(el, 85, 50);
    expect(tipRows(el)).toEqual(['All · One: 1,234.57']);
    c.update({ data: [{ name: 'Solo', value: 7, children: [] }] });
    hover(el, 60, 50);
    expect(tipRows(el)).toEqual(['Solo: 7']);
    expect(c.chart).toBe(live);
    c.update({ tooltip: false });
    hover(el, 60, 50);
    expect(tipRows(el)).toBeUndefined();
  });
}

test('sunburstChart gives a parent in the tooltip the sum of what is under it', () => {
  const el = host();
  const kids = [
    { name: 'a', value: 3 },
    { name: 'b', value: -5 },
    { name: 'c', value: 4, children: [{ name: 'd', value: 2 }] },
  ];
  sunburstChart(el, { ...BOX, data: { name: 'All', value: 100, children: kids } });
  hover(el, 50, 50);
  expect(tipRows(el)).toEqual(['All: 5']);
});

test('a total past the largest number says so in the tooltip of a parent and of a flow node', () => {
  const tree = host();
  const kids = [
    { name: 'a', value: 1e308 },
    { name: 'b', value: 1e308 },
  ];
  sunburstChart(tree, { ...BOX, data: { name: 'All', children: kids } });
  hover(tree, 50, 50);
  expect(tipRows(tree)).toEqual(['All: over 1.79e+308']);
  const flow = host();
  const data = kids.map(k => ({ from: k.name, to: 'Out', n: k.value }));
  sankeyChart(flow, { ...BOX, data, text: false });
  hover(flow, 97, 50);
  expect(tipRows(flow)).toEqual(['Out: over 1.79e+308']);
  const ru = host();
  sankeyChart(ru, { ...BOX, data, text: false, locale: 'ru-RU' });
  hover(ru, 97, 50);
  expect(tipRows(ru)).toEqual(['Out: over 1,79E308']);
  const ruTree = host();
  sunburstChart(ruTree, { ...BOX, data: { name: 'All', children: kids }, locale: 'ru-RU' });
  hover(ruTree, 50, 50);
  expect(tipRows(ruTree)).toEqual(['All: over 1,79E308']);
  const [later, laterTree] = [host(), host()];
  sankeyChart(later, { ...BOX, data, text: false }).update({ locale: 'ru-RU' });
  hover(later, 97, 50);
  expect(tipRows(later)).toEqual(['Out: over 1,79E308']);
  sunburstChart(laterTree, { ...BOX, data: { name: 'All', children: kids } }).update({ locale: 'ru-RU' });
  hover(laterTree, 50, 50);
  expect(tipRows(laterTree)).toEqual(['All: over 1,79E308']);
});

test('a total from 1e13 to 1e15 keeps its cents in the tooltip of a parent and a flow node and in a sankey text', () => {
  // Added in binary, the two make 123456789012345.69.
  const kids = [
    { name: 'a', value: 123456789012345.67 },
    { name: 'b', value: 0.01 },
  ];
  const parent = (locale?: string) => {
    const el = host();
    sunburstChart(el, { ...BOX, data: { name: 'All', children: kids }, locale });
    hover(el, 50, 50);
    return tipRows(el);
  };
  expect(parent()).toEqual(['All: 123,456,789,012,345.68']);
  expect(parent('de-DE')).toEqual(['All: 123.456.789.012.345,68']);
  const flow = host();
  const data = kids.map(k => ({ from: k.name, to: 'Out', n: k.value }));
  sankeyChart(flow, { ...BOX, data, text: false });
  hover(flow, 97, 50);
  expect(tipRows(flow)).toEqual(['Out: 123,456,789,012,345.68']);
  // Below 1e13 the total is the exact sum too: 0.01 and 0.075 make 0.085, where the binary sum is 0.08499999999999999.
  const tie = host();
  sankeyChart(tie, {
    ...BOX,
    data: [
      { from: 'a', to: 'Out', n: 0.01 },
      { from: 'b', to: 'Out', n: 0.075 },
    ],
    text: false,
  });
  hover(tie, 97, 50);
  expect(tipRows(tie)).toEqual(['Out: 0.09']);
  // One input is written as the link or the leaf: in 15 digits it would be .01 before the cents.
  const one = host();
  sankeyChart(one, { ...BOX, data: [{ from: 'a', to: 'b', n: 1234567890123.015 }], text: false });
  hover(one, 3, 50);
  expect(tipRows(one)).toEqual(['a: 1,234,567,890,123.02']);
  hover(one, 97, 50);
  expect(tipRows(one)).toEqual(['b: 1,234,567,890,123.02']);
  hover(one, 50, 50);
  expect(tipRows(one)).toEqual(['a → b: 1,234,567,890,123.02']);
  const leaf = host();
  treemapChart(leaf, { ...BOX, data: [{ name: 'a', value: 1234567890123.015 }] });
  hover(leaf, 50, 50);
  expect(tipRows(leaf)).toEqual(['a: 1,234,567,890,123.02']);
  const lone = host();
  sunburstChart(lone, { ...BOX, data: { name: 'All', children: [{ name: 'a', value: 1234567890123.015 }] } });
  hover(lone, 50, 50);
  expect(tipRows(lone)).toEqual(['All: 1,234,567,890,123.02']);
  const written = (rows: object[]) =>
    (linksOf(sankeyChart.spec({ data: rows, text: 'value' })).rest as { text?: string[] }).text!;
  expect(written(data)).toEqual(['123,456,789,012,345.67', '123,456,789,012,345.68', '0.01']);
  expect(
    written([
      { from: 'a', to: 'b', n: 0.1 },
      { from: 'c', to: 'b', n: 0.2 },
    ]),
  ).toEqual(['0.1', '0.3', '0.2']);
  expect(written([{ from: 'a', to: 'b', n: 1234567890123.015 }])).toEqual([
    '1,234,567,890,123.02',
    '1,234,567,890,123.02',
  ]);
  expect(written([{ from: 'a', to: 'b', n: 0.05 }])).toEqual(['0.05', '0.05']);
  expect(written([{ from: 'a', to: 'b', n: 0 }])).toEqual(['0', '0']);
  expect(written([{ from: 'a', to: 'b', n: 1e-300 }])).toEqual(['0', '0']);
  expect(
    written([
      { from: 'a', to: 'b', n: 1e15 },
      { from: 'c', to: 'b', n: 1e15 },
    ])[1],
  ).toBe('2,000,000,000,000,000');
});

test('an easy sankey and tree add up their exact totals once per data: an update that keeps the data adds up none', () => {
  const spy = vi.spyOn(globalThis, 'BigInt');
  onTestFinished(() => spy.mockRestore());
  // The pass reads each value's text; a read of a total takes numbers alone.
  const passes = () => spy.mock.calls.filter(([v]) => typeof v === 'string').length;
  const kids = (cents: number) => [
    { name: 'a', value: 123456789012345.67 },
    { name: 'b', value: cents },
  ];
  const rows = (cents: number) => kids(cents).map(k => ({ from: k.name, to: 'Out', n: k.value }));
  const flow = host();
  const sankey = sankeyChart(flow, { ...BOX, data: rows(0.01), text: 'value' });
  hover(flow, 97, 50);
  expect(tipRows(flow)).toEqual(['Out: 123,456,789,012,345.68']);
  const once = passes();
  expect(once).toBeGreaterThan(0);
  sankey.update({ colors: [BLUE, RED], labels: { Out: 'Total' } });
  hover(flow, 97, 52);
  expect(tipRows(flow)).toEqual(['Total: 123,456,789,012,345.68']);
  expect(passes()).toBe(once);
  sankey.update({ data: rows(0.02) });
  hover(flow, 97, 50);
  expect(tipRows(flow)).toEqual(['Total: 123,456,789,012,345.69']);
  expect(passes()).toBeGreaterThan(once);

  const ring = host();
  const tree = sunburstChart(ring, { ...BOX, data: { name: 'All', children: kids(0.01) } });
  spy.mockClear();
  hover(ring, 50, 50);
  expect(tipRows(ring)).toEqual(['All: 123,456,789,012,345.68']);
  const read = passes();
  expect(read).toBeGreaterThan(0);
  tree.update({ colors: [BLUE], shade: 0.5, locale: 'de-DE' });
  hover(ring, 51, 50);
  expect(tipRows(ring)).toEqual(['All: 123.456.789.012.345,68']);
  expect(passes()).toBe(read);
  tree.update({ data: { name: 'All', children: kids(0.02) } });
  hover(ring, 50, 50);
  expect(tipRows(ring)).toEqual(['All: 123.456.789.012.345,69']);
  expect(passes()).toBeGreaterThan(read);
});

test('a mark adds up its own exact totals: a new sankey or sunburst on options reassigned since the last reads the new values', () => {
  const blank = { x: undefined, y: undefined, frame: 'blank' } as const;
  const links = {
    nodes: ['A', 'B'],
    source: [0],
    target: [1],
    value: [2e13 + 0.25],
    colors: [RED],
    text: false,
  };
  expect(pointed(5, 50, { ...blank, marks: [swiftplot.sankey(links)] })).toEqual(['A: 20000000000000.25']);
  links.value = [3e13 + 0.5];
  expect(pointed(5, 50, { ...blank, marks: [swiftplot.sankey(links)] })).toEqual(['A: 30000000000000.5']);
  const tree = {
    nodes: ['root', 'a'],
    parent: [-1, 0],
    value: [0, 2e13 + 0.25],
    colors: [RED],
    text: false as const,
  };
  expect(pointed(100, 50, { ...blank, frame: 'polar', marks: [swiftplot.sunburst(tree)] })).toEqual([
    'root: 20000000000000.25',
  ]);
  tree.value = [0, 3e13 + 0.5];
  expect(pointed(100, 50, { ...blank, frame: 'polar', marks: [swiftplot.sunburst(tree)] })).toEqual([
    'root: 30000000000000.5',
  ]);
});

test('types: sankeyChart checks field names; the tree charts take a nested tree and no fields', () => {
  const rows = flows();
  const columns = { a: ['x'], b: ['y'], n: new Float64Array([1]) };
  expectTypeOf(
    sankeyChart.spec({ data: rows, source: 'from', target: d => d.to, value: 'amount', blend: true }),
  ).toEqualTypeOf<Options>();
  sankeyChart.spec({ data: columns, source: 'a', target: 'b', value: 'n', text: false });
  sankeyChart.spec({ source: 'anything' });
  sankeyChart.spec({ data: [], source: 'anything' });
  const later = sankeyChart(host(), {});
  later.update({ data: rows, source: 'from' });
  const inferred = { name: 'Disk', children: [{ name: 'a', value: 1 }, { name: 'b' }] };
  const root: Nested = inferred;
  for (const chart of [treemapChart, sunburstChart] as const) {
    expectTypeOf(chart.spec({ data: root, shade: 0.3, text: false })).toEqualTypeOf<Options>();
    chart.spec({ data: inferred });
    chart.spec({ data: [root] as readonly Nested[] });
    const c = chart(host(), {});
    c.update({ data: root, colors: [RED] });
    c.update({ data: [root], shade: 0.5 });
    const wrongTree = () => {
      // @ts-expect-error a node has a name
      chart.spec({ data: [{ folder: 'a', size: 1 }] });
      // @ts-expect-error numbers are not a tree
      chart.spec({ data: [1, 2] });
      // @ts-expect-error columns are not a tree
      chart.spec({ data: { name: ['a'], value: [1] } });
      // @ts-expect-error a tree has no fields to name
      chart.spec({ data: root, value: 'value' });
      // @ts-expect-error there are no axes
      chart.spec({ data: root, zoom: true });
      // @ts-expect-error a node has a name
      c.update({ data: [{ folder: 'a' }] });
    };
    expect(wrongTree).toBeTypeOf('function');
  }
  const wrong = () => {
    // @ts-expect-error not a field of the rows
    sankeyChart.spec({ data: rows, source: 'nope' });
    // @ts-expect-error a text field is not a value
    sankeyChart.spec({ data: rows, value: 'from' });
    // @ts-expect-error not a column
    sankeyChart.spec({ data: columns, target: 'nope' });
    // @ts-expect-error a text column is not a value
    sankeyChart.spec({ data: columns, value: 'a' });
    // @ts-expect-error numbers have no links
    sankeyChart.spec({ data: [1, 2] });
    // @ts-expect-error pairs have no links
    sankeyChart.spec({ data: [['a', 1]] });
    // @ts-expect-error a sankey has no x
    sankeyChart.spec({ data: rows, x: 'from' });
    // @ts-expect-error not a field of the rows
    later.update({ data: rows, target: 'nope' });
  };
  expect(wrong).toBeTypeOf('function');
});

const CLIMATE = [
  { month: 'Jan', temperature: 3, rain: 78 },
  { month: 'Feb', temperature: 4, rain: 61 },
  { month: 'Mar', temperature: 7, rain: 55 },
];
const MIXED = days(3, i => ({ a: i + 1, b: 2, c: 10 * (i + 1), d: 30 }));

test('comboChart draws the bars of rain on y2 under the line of temperature over a band x', () => {
  const spec = comboChart.spec({
    data: CLIMATE,
    lines: 'temperature',
    y2Bars: 'rain',
    y2Axis: { label: 'Rain (mm)' },
    colors: [RED, BLUE],
  });
  expect(spec.x).toMatchObject({ label: 'month', categories: ['Jan', 'Feb', 'Mar'] });
  expect([spec.y, spec.y2]).toMatchObject([
    { label: 'temperature', title: false, domain: 'nice' },
    { label: 'Rain (mm)', domain: 'nice' },
  ]);
  expect(spec.y2).not.toHaveProperty('title');
  expect(spec.marks.map(m => [m.type, m.label, m.yAxis ?? 'y', m.color, numbers(barOptions(m).y)])).toEqual([
    ['bar', 'rain', 'y2', BLUE, [78, 61, 55]],
    ['line', 'temperature', 'y', RED, [3, 4, 7]],
  ]);
  expect(spec.marks.map(m => numbers(barOptions(m).x))).toEqual([
    [0, 1, 2],
    [0, 1, 2],
  ]);
  expect(spec.marks[0]!.options).toHaveProperty('width', 0.62);
  expect(comboChart.spec({ data: CLIMATE, lines: 'temperature', y2Axis: {} })).not.toHaveProperty('y2');
});

test('lineChart and comboChart pass y2Axis align on to the second axis, and zero is at one height', () => {
  for (const axes of [{ y2Axis: { scale: 'log' } }, { yAxis: { scale: 'log' } }] as const)
    expect(() =>
      lineChart.spec({
        data: BOTH,
        y: 'sun',
        y2: 'rain',
        ...axes,
        y2Axis: { ...axes.y2Axis, align: 'zero' },
      }),
    ).toThrow(/^lineChart: y2Axis\.align 'zero' does not apply to a log (scale|y)$/);
  expect(lineChart.spec({ data: BOTH, y: 'sun', y2: 'rain', y2Axis: { align: 'zero' } }).y2).toMatchObject({
    align: sharedZero,
  });
  expect(
    comboChart.spec({ data: CLIMATE, lines: 'temperature', y2Bars: 'rain', y2Axis: { align: 'zero' } }).y2,
  ).toMatchObject({
    align: sharedZero,
  });
  const onLayout = vi.fn<(layout: Layout) => void>();
  lineChart(host(), {
    data: BOTH.map((r, i) => ({ ...r, sun: r.sun - 2, rain: r.rain + i })),
    y: 'sun',
    y2: 'rain',
    y2Axis: { align: 'zero' },
    ...BOX,
    onLayout,
  });
  const layout = onLayout.mock.lastCall![0];
  expect(layout.yPx!(0, 'y2')).toBeCloseTo(layout.yPx!(0));
});

test("lineChart maps y2Axis.align 'zero' to sharedZero and leaves out any other string, as 0.12 ignored it", () => {
  const spec = (align: unknown) =>
    lineChart.spec({ data: BOTH, y: 'sun', y2: 'rain', y2Axis: { align } as never }).y2!;
  expect(spec('zero').align).toBe(sharedZero);
  expect(spec('middle')).not.toHaveProperty('align');
  expect(spec(undefined)).not.toHaveProperty('align');
  expect(() =>
    lineChart(host(), { ...BOX, data: BOTH, y: 'sun', y2: 'rain', y2Axis: { align: 'middle' } as never }),
  ).not.toThrow();
});

test('comboChart takes all four props, one field or a list, with the bars first and colours in prop order', () => {
  const spec = comboChart.spec({
    data: MIXED,
    lines: 'a',
    bars: ['b'],
    y2Lines: d => d.c,
    y2Bars: 'd',
    colors: ['#000001', '#000002', '#000003', '#000004'],
  });
  expect(spec.marks.map(m => [m.type, m.label, m.yAxis ?? 'y', m.color])).toEqual([
    ['bar', 'b', 'y', '#000002'],
    ['bar', 'd', 'y2', '#000004'],
    ['line', 'a', 'y', '#000001'],
    ['line', 'y3', 'y2', '#000003'],
  ]);
  expect(spec.x).toMatchObject({ label: 'date', utc: true });
  expect(comboChart.spec({ data: { n: [1, 2], v: [3, 4] }, bars: 'v' }).x).toMatchObject({ label: 'n' });
  expect(comboChart.spec({ data: [{ n: 1, v: 2 }], y2Bars: 'v' }).x).toMatchObject({ label: 'n' });
  const indexed = comboChart.spec({ data: [{ v: 2 }, { v: 3 }], bars: 'v' });
  expect(indexed.x).toMatchObject({ label: '' });
  expect(numbers(barOptions(indexed.marks[0]!).x)).toEqual([0, 1]);
});

test('comboChart draws lines over bars, and bars of both axes side by side', () => {
  const el = host();
  comboChart(el, {
    data: [
      { name: 'p', bar: 3, other: 30, line: 2 },
      { name: 'q', bar: 3, other: 30, line: 2 },
    ],
    lines: 'line',
    bars: 'bar',
    y2Bars: 'other',
    ...BOX,
    legend: false,
    colors: [PURE, RED, BLUE],
    yAxis: { domain: [0, 4] },
    y2Axis: { domain: [0, 40] },
  });
  expect(near(pixel(el, 15, 90), [...rgb(RED), 255])).toBe(true);
  expect(near(pixel(el, 35, 90), [...rgb(BLUE), 255])).toBe(true);
  expect(pixel(el, 35, 50)[1]).toBeGreaterThan(150);
  expect(pixel(el, 35, 20)[3]).toBe(0);
});

test('comboChart bars on a number or time x take 0.6 of the smallest gap together, a lone one of a day or 1', () => {
  const widths = (o: Options) =>
    o.marks.filter(m => m.type === 'bar').map(m => (m.options as { width?: number }).width);
  const dates = ['2024-01-01', '2024-01-02', '2024-01-02', '2024-01-05'].map(date => ({ date, v: 1, w: 2 }));
  expect(widths(comboChart.spec({ data: dates, bars: ['v', 'w'] }))).toEqual([0.6 * DAY, 0.6 * DAY]);
  const unordered = comboChart.spec({ data: { n: [5, 1, 3], v: [50, 10, 30] }, x: 'n', bars: 'v' });
  expect(widths(unordered)[0]).toBeCloseTo(1.2);
  expect(numbers(barOptions(unordered.marks[0]!).y)).toEqual([50, 10, 30]);
  const lone = comboChart.spec({ data: dates.slice(0, 1), bars: 'v' });
  const start = Date.UTC(2024, 0, 1);
  expect(widths(lone)).toEqual([0.6 * DAY]);
  expect(lone.x).toMatchObject({ domain: [start - DAY / 2, start + DAY / 2] });
  expect(widths(comboChart.spec({ data: { n: [4], v: [1] }, x: 'n', bars: 'v' }))).toEqual([0.6]);
  expect(
    comboChart.spec({ data: { n: [4], v: [1] }, x: 'n', bars: 'v', xAxis: { domain: [0, 9] } }).x,
  ).toMatchObject({ domain: [0, 9] });
  expect(comboChart.spec({ data: { n: [4], v: [1] }, x: 'n', lines: 'v' }).x).toMatchObject({
    domain: ['nice', -Infinity],
  });

  const el = host();
  const props = {
    data: { n: [0, 10], v: [1, 1], w: [1, 1] },
    x: 'n',
    bars: ['v', 'w'],
    ...BOX,
    legend: false,
    colors: [RED, BLUE],
    xAxis: { domain: [-5, 15] as [number, number] },
    yAxis: { domain: [0, 1] as [number, number] },
  } as const;
  const c = comboChart(el, props);
  expect([8, 12, 22, 28, 38, 42].map(x => pixel(el, x, 55)[3] === 255)).toEqual([
    false,
    true,
    true,
    true,
    true,
    false,
  ]);
  expect(isRed(el, 20, 50)).toBe(true);
  expect(isRed(el, 30, 50)).toBe(false);
  c.update({ hidden: ['w'] });
  expect(isRed(el, 30, 50)).toBe(true);
});

test('comboChart stacks the bars of one axis and not its lines', () => {
  const spec = comboChart.spec({ data: MIXED, lines: 'a', bars: ['b', 'd'], y2Lines: 'c', stack: true });
  expect(spec.marks.map(m => [m.type, barOptions(m).stack, barOptions(m).dodge])).toEqual([
    ['bar', 'stack', undefined],
    ['bar', 'stack', undefined],
    ['line', undefined, undefined],
    ['line', undefined, undefined],
  ]);
  expect(() => comboChart.spec({ data: MIXED, lines: 'a', y2Bars: ['b', 'd'], stack: true })).not.toThrow();
  const both = { bars: 'b', y2Bars: 'd', stack: true } as const;
  expect(() => comboChart.spec({ data: MIXED, ...both })).toThrow(
    /^comboChart: stack does not apply to bars on both y and y2\. Leave out stack or y2Bars\.$/,
  );
  expect(() => comboChart.spec({ data: null, ...both })).not.toThrow();

  const el = host();
  comboChart(el, {
    data: MIXED,
    bars: ['a', 'b'],
    stack: true,
    ...BOX,
    legend: false,
    colors: [RED, BLUE],
    yAxis: { domain: [0, 10], format: v => `${v} mm` },
  });
  expect(tallShare(el, 50, RED)).toBeCloseTo(0.2, 1);
  expect(tallShare(el, 50, BLUE)).toBeCloseTo(0.2, 1);
  hover(el, 50, 90);
  expect(tipRows(el)).toEqual(['Jan 2, 2024', 'a: 2 mm', 'b: 2 mm']);
});

test('comboChart errors name the four props, and nothing throws without data', () => {
  const bad = (props: object) => () => comboChart.spec({ data: MIXED, ...props } as never);
  for (const props of [{}, { lines: [], bars: [] }])
    expect(bad(props)).toThrow(
      /^comboChart: none of lines, bars, y2Lines and y2Bars is given\. The fields are date \(time\).*Pass at least one/,
    );
  expect(bad({ lines: 'a', y2Bars: ['b', 'a'] })).toThrow(
    /"a" is named in both lines and y2Bars.*Pass it in one/,
  );
  expect(bad({ bars: ['a', 'a'] })).toThrow(/"a" is named twice in bars.*Pass it once\.$/);
  expect(bad({ bars: 'date' })).toThrow(/^comboChart: bars "date" is time, not numbers/);
  expect(bad({ lines: 'a', y2Bars: 'nope' })).toThrow(/no field "nope".*Pass y2Bars as one of these fields/);
  expect(bad({ y2Lines: () => 'a' })).toThrow(/the accessor y2Lines is text/);
  for (const k of ['y', 'y2', 'series', 'errorBars'])
    expect(bad({ [k]: 'a' })).toThrow(`comboChart: use lines, bars, y2Lines and y2Bars, not ${k}`);
  expect(bad({ data: [1, 2], lines: 'value' })).toThrow(/^comboChart: a list of numbers or pairs/);
  expect(bad({ bars: 'a', yAxis: LOG })).toThrow(
    "comboChart: yAxis.scale 'log' does not apply, as bars start at zero, which it cannot show",
  );
  expect(bad({ lines: 'a', y2Bars: 'b', y2Axis: LOG })).toThrow(/^comboChart: y2Axis.scale 'log'/);
  const across = comboChart.spec({ data: GROWTH, x: 'week', lines: 'users', y2Bars: 'other', yAxis: LOG });
  expect(across.y).toMatchObject({ base: 10 });
  expect(numbers(optionsOf(across.marks[1]!).y)).toEqual([2, Number.NaN, 3]);
  for (const data of [null, undefined, []]) {
    expect(comboChart.spec({ data }).marks).toEqual([]);
    expect(comboChart.spec({ data, lines: 'a', y2Bars: ['b', 'b'] }).y2).toMatchObject({ domain: 'nice' });
    expect(comboChart.spec({ data, y: 'a' } as never).marks).toEqual([]);
  }
  comboChart(host(), { data: null, bars: 'a' });
});

test('comboChart tooltip gives every series at the nearest row in the format of its axis', () => {
  const formats = {
    yAxis: { domain: [0, 8] as [number, number], format: (v: number) => `${v} °C` },
    y2Axis: { domain: [0, 100] as [number, number], format: (v: number) => `${v} mm` },
  };
  const el = host();
  const c = comboChart(el, {
    data: CLIMATE,
    lines: 'temperature',
    y2Bars: 'rain',
    ...BOX,
    legend: false,
    ...formats,
  });
  for (const x of [38, 50, 60]) {
    hover(el, x, 60);
    expect(tipRows(el)).toEqual(['Feb', 'rain: 61 mm', 'temperature: 4 °C']);
  }
  c.update({ y2Axis: { ...formats.y2Axis, format: v => `${v / 10} cm` } });
  hover(el, 50, 60);
  expect(tipRows(el)).toEqual(['Feb', 'rain: 6.1 cm', 'temperature: 4 °C']);

  const timed = host();
  comboChart(timed, {
    data: MIXED.map(d => ({ ...d, b: d.a === 2 ? null : d.b })),
    lines: 'a',
    bars: 'b',
    ...BOX,
    legend: false,
  });
  for (const x of [35, 65]) {
    hover(timed, x, 50);
    expect(tipRows(timed)).toEqual(['Jan 2, 2024', 'a: 2']);
  }
});

test('comboChart tooltip on the boundary of two categories gives the title and the values of one row', () => {
  const el = host();
  const data = [
    { name: 'p', a: 1, b: 10 },
    { name: 'q', a: 2, b: 20 },
  ];
  comboChart(el, { data, lines: 'a', bars: 'b', ...BOX, legend: false });
  const rows = [
    ['p', 'b: 10', 'a: 1'],
    ['q', 'b: 20', 'a: 2'],
  ];
  for (const x of [49, 50]) {
    hover(el, x, 60);
    expect(rows).toContainEqual(tipRows(el));
  }
  hover(el, 51, 60);
  expect(tipRows(el)).toEqual(rows[1]);
});

test('comboChart fits a window to its lines as drawn at the edges, as lineChart does', () => {
  const props = { data: { n: [0, 10, 20], v: [0, 1, 1000] }, x: 'n', ...BOX, legend: false } as const;
  const fit = { yAxis: { fit: 'window' } } as const;
  for (const x of [
    [9, 16],
    [-5, 4],
  ] as [number, number][]) {
    const [combo, plain] = [host(), host()];
    comboChart(combo, { ...props, ...fit, lines: 'v', view: { x } });
    lineChart(plain, { ...props, ...fit, y: 'v', view: { x }, fill: false });
    expect(drawn(combo)).toBe(drawn(plain));
  }
});

test('comboChart bars of an unsorted x with gaps are clicked, selected and hovered by their row in the data', () => {
  const props = {
    data: { n: [null, 5, 1, null, 3], v: [1000, 50, 10, 1000, 30], w: [9, 5, 1, 9, 3] },
    x: 'n',
    bars: 'v',
    ...BOX,
    legend: false,
    xAxis: { domain: [0, 6] as [number, number] },
    yAxis: { domain: [0, 50] as [number, number] },
  } as const;
  for (const stack of [false, true]) {
    const el = host();
    const onClick = vi.fn();
    comboChart(el, { ...props, stack, lines: { field: 'w', label: 'w', hit: false }, onClick });
    for (const [px, row] of [
      [83, 1],
      [17, 2],
      [50, 4],
    ] as const) {
      click(el, px, 95);
      expect(onClick.mock.lastCall![0]).toMatchObject({ row, x: props.data.n[row] });
      hover(el, px, 95);
      expect(tipRows(el)).toEqual([
        String(props.data.n[row]),
        `v: ${props.data.v[row]}`,
        `w: ${props.data.w[row]}`,
      ]);
    }
    const quiet = host();
    const nothing = vi.fn();
    comboChart(quiet, { ...props, stack, lines: 'w', hit: false, onClick: nothing });
    click(quiet, 83, 95);
    expect(nothing.mock.lastCall![0]).toBe(null);
    const [plain, picked] = [host(), host()];
    comboChart(plain, { ...props, stack });
    comboChart(picked, { ...props, stack, dim: false, selected: [{ id: 'v', rows: [1] }] });
    const differs = (from: number) =>
      [...Array(33).keys()].some(i => !near(pixel(plain, from + i, 95), pixel(picked, from + i, 95)));
    expect([0, 33, 66].map(differs)).toEqual([false, false, true]);
  }
});

test('comboChart bars on a text x with a gap are clicked and selected by their row in the data', () => {
  const props = {
    data: { name: [null, 'p', 'q'], v: [1000, 50, 40] },
    x: 'name',
    bars: 'v',
    ...BOX,
    legend: false,
    yAxis: { domain: [0, 50] as [number, number] },
  } as const;
  for (const stack of [false, true]) {
    const onClick = vi.fn();
    const [el, picked] = [host(), host()];
    comboChart(el, { ...props, stack, onClick });
    for (const [px, row] of [
      [25, 1],
      [75, 2],
    ] as const) {
      click(el, px, 95);
      expect(onClick.mock.lastCall![0]).toMatchObject({ row });
    }
    comboChart(picked, { ...props, stack, dim: false, selected: [{ id: 'v', rows: [1] }] });
    const differs = (from: number) =>
      [...Array(50).keys()].some(i => !near(pixel(el, from + i, 95), pixel(picked, from + i, 95)));
    expect([0, 50].map(differs)).toEqual([true, false]);
  }
});

test('comboChart lists two or more series in the legend, and takes rules, zones and brush', () => {
  const box = { width: 300, height: 200 };
  const legendOf_ = (props: object) => {
    const el = host();
    comboChart(el, { data: CLIMATE, lines: 'temperature', y2Bars: 'rain', ...box, ...props });
    return entriesOf(el).map(e => e.textContent);
  };
  expect(legendOf_({})).toEqual(['rain', 'temperature']);
  expect(legendOf_({ legend: false })).toEqual([]);
  expect(legendOf_({ y2Bars: undefined })).toEqual([]);
  const spec = comboChart.spec({
    data: CLIMATE,
    lines: 'temperature',
    y2Bars: 'rain',
    rules: [{ x: 'Feb' }],
    zones: [{ x: ['Jan', 'Feb'] }],
  });
  expect(spec.marks.map(m => m.key)).toEqual(['zone:0', 'series:rain', 'series:temperature', 'rule:0']);
  expect(spec.marks[0]!.options).toMatchObject({ x1: -0.5, x2: 1.5 });
  const onBrush = vi.fn();
  const el = host();
  comboChart(el, { data: MIXED, bars: 'a', ...BOX, brush: true, onBrush });
  drag(el, [20, 50], [80, 50]);
  expect(onBrush).toHaveBeenCalledTimes(1);
});

test('comboChart identity: an equal copy sends nothing, and a field moved between the props moves', () => {
  for (const x of ['month', 'n']) {
    const data = CLIMATE.map((d, n) => ({ ...d, n }));
    type Row = (typeof data)[number];
    const props = (): ComboProps<Row[]> => ({
      data,
      x: x as 'n',
      lines: ['temperature'],
      y2Bars: ['rain'],
      curve: 'smooth',
      join: true,
      y2Axis: { step: 20 },
      zones: [{ y: [1, 2] }],
    });
    const el = host();
    const c = comboChart(el, { ...BOX, ...props() });
    const update = vi.spyOn(c.chart, 'update');
    c.update(props());
    expect(update).not.toHaveBeenCalled();
    const fresh = (p: ComboProps<Row[]>) => {
      const one = host();
      comboChart(one, { ...BOX, ...props(), ...p });
      return drawn(one);
    };
    for (const p of [
      { lines: 'temperature', bars: 'rain', y2Bars: undefined },
      { lines: ['temperature', 'rain'], bars: undefined, y2Bars: undefined },
      { lines: 'temperature', bars: undefined, y2Bars: 'rain' },
    ] as ComboProps<Row[]>[]) {
      c.update(p);
      expect(drawn(el)).toBe(fresh(p));
    }
  }
});

test('comboChart gives curve and join to its lines on both axes and to no bar, and draws a smooth line on y2 beside bars', () => {
  const data = [0, 10, 0].map((v, n) => ({ n, v, w: v * 2, b: 4 }));
  const props = { data, x: 'n', lines: 'v', bars: 'b', y2Lines: 'w', curve: 'smooth', join: true } as const;
  for (const cumulative of [false, true]) {
    const { marks } = comboChart.spec({ ...props, cumulative });
    expect(linesOf({ marks }).map(m => [m.group, m.yAxis, m.options])).toEqual([
      ['v', undefined, expect.objectContaining({ curve: monotoneX, join: true })],
      ['w', 'y2', expect.objectContaining({ curve: monotoneX, join: true })],
    ]);
    const [own] = marks.filter(m => m.type === 'bar');
    expect(own!.options).not.toHaveProperty('curve');
    expect(own!.options).not.toHaveProperty('join');
  }
  const { marks } = comboChart.spec(props);
  expect(linesOf({ marks }).map(m => m.sampleAtX!(0.5))).toEqual([6.25, 12.5]);
  const [bent, straight] = [host(), host()];
  comboChart(bent, { ...BOX, ...props, lines: undefined });
  comboChart(straight, { ...BOX, ...props, lines: undefined, curve: 'linear' });
  expect(drawn(bent)).not.toBe(drawn(straight));
  const [bars, plain] = [host(), host()];
  comboChart(bars, { ...BOX, data, x: 'n', bars: 'b', curve: 'smooth', join: true });
  comboChart(plain, { ...BOX, data, x: 'n', bars: 'b' });
  expect(drawn(bars)).toBe(drawn(plain));
});

test("comboChart's lines draw as lineChart's with each curve and join: gaps, running totals, a dash and any kind of x", () => {
  const v = [null, 1, 4, null, 2, 6, null];
  const xs = {
    number: v.map((_, i) => i * i),
    date: v.map((_, i) => `2024-01-0${i + 1}`),
    text: v.map((_, i) => `p${i}`),
  };
  const look = { ...BOX, legend: false, tooltip: false } as const;
  for (const [kind, n] of Object.entries(xs))
    for (const curve of ['linear', 'step', 'smooth', undefined, null])
      for (const join of [false, true])
        for (const more of [
          {},
          { cumulative: true },
          { dashFrom: n[3]! },
          { data: { n: [n[2]!], v: [3] } },
        ]) {
          const props = { ...look, data: { n, v }, curve, join, ...more };
          const [combo, line] = [host(), host()];
          comboChart(combo, { ...props, x: 'n', lines: 'v' } as never);
          lineChart(line, { ...props, x: 'n', y: 'v', fill: false } as never);
          const of = [kind, curve, join, Object.keys(more)].join();
          expect(drawn(combo) === drawn(line), of).toBe(true);
        }
});

test('comboChart join bridges a gap beside bars, and the bars keep their gap', () => {
  const data = [1.2, 1.2, null, 1.2, 1.2].map((v, n) => ({ n, v, b: v && 0.4 }));
  const props = { ...BOX, grid: false, data, x: 'n', lines: 'v', bars: 'b', legend: false } as const;
  const axes = { xAxis: { domain: 'data' as const }, yAxis: { domain: [0, 2] as [number, number] } };
  const [gap, joined] = [host(), host()];
  comboChart(gap, { ...props, ...axes });
  comboChart(joined, { ...props, ...axes, join: true });
  expect(pixel(gap, 50, 40)[3]).toBe(0);
  expect(pixel(joined, 50, 40)[3]).toBeGreaterThan(0);
  expect(pixel(joined, 50, 95)[3]).toBe(0);
});

test('comboChart update of curve and of join rebuilds the lines, and leaving them out puts them back', () => {
  const data = [1, 5, 2, null, 2, 5].map((v, n) => ({ n, v, b: 1 }));
  const props = { ...BOX, data, x: 'n', bars: 'b', y2Lines: 'v' } as const;
  const el = host();
  const c = comboChart(el, props);
  const plain = drawn(el);
  const seen = new Set([plain]);
  for (const p of [
    { curve: 'linear' },
    { curve: 'step' },
    { join: true },
    { curve: 'smooth' },
    { curve: 'linear' },
  ] as const) {
    c.update(p);
    seen.add(drawn(el));
  }
  expect(seen.size).toBe(6);
  const fresh = host();
  comboChart(fresh, { ...props, curve: 'linear', join: true });
  expect(drawn(el)).toBe(drawn(fresh));
  c.update({ curve: undefined, join: undefined });
  expect(drawn(el)).toBe(plain);
});

test('comboChart throws on another curve, with rows or without and from update(), and takes none as a null', () => {
  const props = { data: MIXED, lines: 'a' } as const;
  const message = "comboChart: curve takes 'linear', 'step' or 'smooth'";
  for (const curve of ['x', '', true, monotoneX])
    for (const given of [props, { data: MIXED, bars: 'a' }, { data: null }])
      expect(() => comboChart.spec({ ...given, curve } as never)).toThrow(message);
  const c = comboChart(host(), { ...BOX, ...props });
  expect(() => c.update({ curve: 'x' } as never)).toThrow(message);
  for (const curve of ['linear', 'step', 'smooth', null, undefined])
    expect(() => comboChart.spec({ ...props, curve } as never)).not.toThrow();
});

test('lineChart takes curve with compare, which comboChart does not have', () => {
  const props = { data: daily(60, i => (i * 7) % 5), ...COMPARED } as const;
  const { marks } = lineChart.spec({ ...props, curve: 'smooth' });
  expect(linesOf({ marks }).map(m => [m.group, (m.options as { curve?: unknown }).curve])).toEqual([
    ['v', monotoneX],
    ['previous', monotoneX],
  ]);
  const [bent, straight] = [host(), host()];
  lineChart(bent, { ...BOX, ...props, curve: 'smooth' });
  lineChart(straight, { ...BOX, ...props, curve: 'linear' });
  expect(drawn(bent)).not.toBe(drawn(straight));
});

test('types: comboChart takes curve and join', () => {
  comboChart.spec({ data: CLIMATE, lines: 'temperature', curve: 'smooth', join: true });
  // @ts-expect-error not a curve
  expect(() => comboChart.spec({ data: CLIMATE, lines: 'temperature', curve: 'x' })).toThrow('curve takes');
});

test('types: comboChart takes number fields of rows and columns', () => {
  const cols = { t: [1], v: [1], w: [1], note: ['a'] };
  comboChart.spec({ data: cols, x: 't', lines: 'v', y2Bars: ['w'], y2Axis: { scale: 'linear' } });
  comboChart.spec({ data: CLIMATE, lines: [d => d.temperature], y2Bars: 'rain', stack: true });
  comboChart.spec({ lines: 'anything', y2Bars: ['other'] });
  const later = comboChart(host(), {});
  later.update({ data: CLIMATE, bars: 'rain' });
  const wrong = () => {
    // @ts-expect-error not a field of the rows
    comboChart.spec({ data: CLIMATE, lines: 'nope' });
    // @ts-expect-error a text field is not drawn
    comboChart.spec({ data: CLIMATE, bars: 'month' });
    // @ts-expect-error not a column of numbers
    comboChart.spec({ data: cols, y2Lines: ['w', 'note'] });
    // @ts-expect-error a field list holds fields of the rows
    comboChart.spec({ data: CLIMATE, y2Bars: ['rain', 'nope'] });
    // @ts-expect-error the fields are named by lines and bars
    comboChart.spec({ data: CLIMATE, y: 'rain' });
    // @ts-expect-error numbers have no fields to name
    comboChart.spec({ data: [1, 2], lines: 'value' });
    // @ts-expect-error not a field of the rows
    later.update({ data: CLIMATE, bars: 'nope' });
  };
  expect(wrong).toBeTypeOf('function');
});

test('an easy chart sees a changed variable once its theme is replaced by an equal one', () => {
  const el = host();
  el.style.setProperty('--c', '#00ff00');
  const theme = { ...light };
  const props = { ...BOX, data: BOTH, y: ['sun', 'rain'] as const, colors: ['var(--c)'], theme };
  const c = lineChart(el, props);
  const { chart } = c;
  const swatch = () => getComputedStyle(entriesOf(el)[0]!.firstElementChild!).backgroundColor;
  const update = vi.spyOn(chart, 'update');
  el.style.setProperty('--c', '#0000ff');
  c.update({ theme });
  expect(update).not.toHaveBeenCalled();
  expect(swatch()).toBe('rgb(0, 255, 0)');
  c.update({ theme: { ...theme } });
  expect(keysOf(update)).toEqual([['theme']]);
  expect(swatch()).toBe('rgb(0, 0, 255)');
  expect(c.chart).toBe(chart);
});

test('an inline theme of equal colours leaves an update of the data a data change', () => {
  const whys: string[] = [];
  const theme = () => ({ ...dark, grid: '#262626' });
  const grab: Feature = c => (c.onPaint((draw, why) => (whys.push(why), draw())), { destroy() {} });
  const m = mount(host(), { ...explicit(), theme: theme(), use: [grab] });
  const marks = explicit().marks;
  m.update({ theme: theme(), marks });
  m.update({ theme: theme() });
  m.update({ theme: theme(), marks: [line({ x: [0, 10], y: [0, 1], color: '#ff0000' })] });
  expect(whys.at(-1)).toBe('data');
  expect(whys).not.toContain('size');
});

test('lineChart and mount pass onLayout on, and a chart recreated for a changed feature reports its layout again', () => {
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(host(), { data: pair(), y: 'a', ...BOX, onLayout });
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(onLayout.mock.calls[0]![0]).toMatchObject({ frame: 'axes', x: { domain: [0, 10] } });
  c.update({ zoom: true });
  expect(onLayout).toHaveBeenCalledTimes(2);
  const spec = lineChart.spec({ data: pair(), y: 'a', ...BOX, onLayout });
  expect(spec).not.toHaveProperty('onLayout');
  plot(host(), spec);
  expect(onLayout).toHaveBeenCalledTimes(3);
  expect(onLayout.mock.lastCall![0]).toMatchObject({ frame: 'axes', x: { domain: [0, 10] } });

  const mounted = vi.fn<(layout: Layout) => void>();
  const m = mount(host(), { ...explicit(), onLayout: mounted });
  expect(mounted).toHaveBeenCalledTimes(1);
  m.update({ width: 300 });
  expect(mounted).toHaveBeenCalledTimes(2);
  expect(mounted.mock.lastCall![0].width).toBe(300);
});

test('a new inline onLayout on every update is not called for it, and the newest one is called for a new layout', () => {
  const fns = [vi.fn(), vi.fn(), vi.fn()];
  const c = lineChart(host(), { data: pair(), y: 'a', ...BOX, onLayout: fns[0] });
  for (const onLayout of fns.slice(1)) c.update({ onLayout });
  expect(fns.map(f => f.mock.calls.length)).toEqual([1, 0, 0]);
  c.update({ width: 333 });
  expect(fns.map(f => f.mock.calls.length)).toEqual([1, 0, 1]);
  c.update({ onLayout: undefined });
  c.update({ onLayout: fns[0] });
  expect(fns.map(f => f.mock.calls.length)).toEqual([2, 0, 1]);
});

test('onLayout turned off and on through mount() and an easy chart reports the layout at once, unchanged or not, and nothing while off', () => {
  type Made = { update(p: { onLayout?: (l: Layout) => void; width?: number; zoom?: boolean }): void };
  const makers: [string, (onLayout: (l: Layout) => void) => Made][] = [
    ['mount', onLayout => mount(host(), { ...explicit(), onLayout }) as Made],
    ['lineChart', onLayout => lineChart(host(), { data: pair(), y: 'a', ...BOX, onLayout }) as Made],
  ];
  for (const [name, make] of makers) {
    const onLayout = vi.fn<(layout: Layout) => void>();
    const c = make(onLayout);
    c.update({ onLayout: undefined });
    c.update({ width: 300 });
    expect(onLayout, name).toHaveBeenCalledTimes(1);
    c.update({ onLayout });
    expect(onLayout, name).toHaveBeenCalledTimes(2);
    expect(onLayout.mock.lastCall![0].width, name).toBe(300);
    c.update({ onLayout: undefined });
    c.update({ onLayout });
    expect(onLayout, name).toHaveBeenCalledTimes(3);
    expect(onLayout.mock.lastCall![0].width, name).toBe(300);
    c.update({ onLayout: undefined });
    c.update({ onLayout, width: 320 });
    expect(onLayout.mock.calls.map(([l]) => l.width).slice(3), name).toEqual([320]);
  }
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(host(), { data: pair(), y: 'a', ...BOX });
  c.update({ onLayout, zoom: true });
  expect(onLayout).toHaveBeenCalledTimes(1);
  c.update({ onLayout: undefined, zoom: false });
  c.update({ onLayout, zoom: true });
  expect(onLayout).toHaveBeenCalledTimes(2);
});

test('onLayout swapped for another function through mount() and an easy chart: the old one is not called again, the new one is', () => {
  type Made = { update(p: { onLayout?: (l: Layout) => void; width?: number }): void };
  const makers: [string, (onLayout: (l: Layout) => void) => Made][] = [
    ['mount', onLayout => mount(host(), { ...explicit(), onLayout }) as Made],
    ['lineChart', onLayout => lineChart(host(), { data: pair(), y: 'a', ...BOX, onLayout }) as Made],
  ];
  for (const [name, make] of makers) {
    const first = vi.fn<(layout: Layout) => void>();
    const next = vi.fn<(layout: Layout) => void>();
    const c = make(first);
    expect(first, name).toHaveBeenCalledTimes(1);
    c.update({ onLayout: next });
    expect(next, name).not.toHaveBeenCalled();
    c.update({ width: 300 });
    expect(first, name).toHaveBeenCalledTimes(1);
    expect(next, name).toHaveBeenCalledTimes(1);
    expect(next.mock.lastCall![0].width, name).toBe(300);
  }
});

test('onLayout set by mount() while the chart has no room reports once it has room, and a failed update that sets it reports nothing', () => {
  const onLayout = vi.fn<(layout: Layout) => void>();
  const m = mount(host(), { ...explicit(), onLayout });
  m.update({ width: 0 });
  m.update({ onLayout: undefined });
  m.update({ onLayout });
  expect(onLayout).toHaveBeenCalledTimes(1);
  m.update({ width: 200 });
  expect(onLayout).toHaveBeenCalledTimes(2);
  const late = vi.fn<(layout: Layout) => void>();
  const n = mount(host(), explicit());
  expect(() => n.update({ onLayout: late, marks: [throwing] })).toThrow('boom');
  expect(late).not.toHaveBeenCalled();
  n.update({ onLayout: late });
  expect(late).toHaveBeenCalledTimes(1);
});

test('an update of onLayout alone through mount() lets nothing go', () => {
  const letGo = vi.fn();
  const m = mount(host(), { ...explicit(), use: [() => ({ letGo, destroy() {} })] });
  m.update({ onLayout: vi.fn() });
  m.update({ onLayout: undefined });
  expect(letGo).not.toHaveBeenCalled();
});

test('an update made from onLayout applies on top of the update that reported it, recreated or not', () => {
  for (const partial of [{ width: 300 }, { zoom: true }]) {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    const c = lineChart(el, { data: pair(), y: 'a', ...BOX, onLayout });
    onLayout.mockImplementationOnce(() => c.update({ height: 250 }));
    c.update(partial);
    expect(el.childElementCount).toBe(1);
    expect(onLayout.mock.lastCall![0]).toMatchObject({ height: 250 });
    const calls = onLayout.mock.calls.length;
    c.update({ height: 250 });
    expect(onLayout).toHaveBeenCalledTimes(calls);
    c.update({ height: 260 });
    expect(onLayout.mock.lastCall![0]).toMatchObject({ height: 260 });
  }
});

test('a chart recreated from onLayout during a zoom keeps the zoomed window', async () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const onViewChange = vi.fn<(v: { x: Span }) => void>();
  const c = lineChart(el, { data: pair(), y: 'a', ...BOX, zoom: true, onLayout, onViewChange });
  const was = c.chart;
  onLayout.mockClear();
  onLayout.mockImplementationOnce(() => c.update({ tooltip: false }));
  await zoomIn(el);
  expect(c.chart).not.toBe(was);
  expect(onViewChange).toHaveBeenCalledTimes(1);
  const [{ x }] = onViewChange.mock.lastCall!;
  expect(x[1] - x[0]).toBeLessThan(10);
  expect(onLayout).toHaveBeenCalledTimes(2);
  for (const [layout] of onLayout.mock.calls) expect(layout.x!.domain).toEqual(x);
});

test('a chart recreated in onViewChange reports only the layout of the new one', async () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(el, { data: pair(), y: 'a', ...BOX, zoom: true, onLayout });
  c.update({ onViewChange: () => c.update({ tooltip: false, width: 300 }) });
  onLayout.mockClear();
  await zoomIn(el);
  expect(onLayout.mock.calls.map(([l]) => l.width)).toEqual([300]);
});

test('an onLayout that throws in an update leaves the chart updated and live', () => {
  const el = host();
  const onLayout = vi.fn<(layout: Layout) => void>();
  const c = lineChart(el, { data: pair(), y: 'a', ...BOX, onLayout });
  onLayout.mockImplementationOnce(boom);
  const was = c.chart;
  expect(() => c.update({ width: 300 })).toThrow('boom');
  expect(c.chart).toBe(was);
  expect(el.childElementCount).toBe(1);
  c.update({ width: 310 });
  expect(onLayout.mock.lastCall![0].width).toBe(310);
});

test('a failed update reports the layout of the chart that replaced it', () => {
  const onLayout = vi.fn<(layout: Layout) => void>();
  const m = mount(host(), { ...explicit(), onLayout });
  expect(() => m.update({ width: 300, marks: [throwing] })).toThrow('boom');
  expect(onLayout).toHaveBeenCalledTimes(2);
  expect(onLayout.mock.lastCall![0].width).toBe(200);
});

test('lineChart and mount pass onHover on, and a new inline one on every update is not called for it', () => {
  const el = host();
  const fns = [vi.fn(), vi.fn()];
  const c = lineChart(el, { data: pair(), y: 'a', ...BOX, onHover: fns[0] });
  hover(el, 60, 60);
  const told = [
    {
      px: 60,
      py: 60,
      hit: expect.objectContaining({ mark: expect.anything() }),
      rows: [{ label: 'a', y: expect.any(Number), axis: 'y', visible: true }],
    },
  ];
  expect(fns[0]!.mock.calls).toEqual([told]);
  c.update({ onHover: fns[1] });
  expect(fns[1]).not.toHaveBeenCalled();
  hover(el, 61, 60);
  expect(fns.map(f => f.mock.calls.length)).toEqual([1, 1]);
  const spec = lineChart.spec({ data: pair(), y: 'a', ...BOX, onHover: fns[0] });
  expect(spec).not.toHaveProperty('onHover');
  const bare = host();
  plot(bare, spec);
  hover(bare, 60, 60);
  expect(fns[0]!.mock.lastCall).toEqual(told);

  const mounted = vi.fn();
  const box = host();
  mount(box, { ...explicit(), onHover: mounted });
  hover(box, 60, 60);
  expect(mounted).toHaveBeenCalledTimes(1);
});

test('onHover does not report inline accessors or rows made anew with equal values', () => {
  const props = () => ({
    data: [0, 5, 10].map(v => ({ x: v, y: v })),
    x: (d: { x: number }) => d.x,
    y: (d: { y: number }) => d.y,
  });
  const { c, onHover } = scattered(props());
  onHover.mockClear();
  onHover.mockImplementation(() => onHover.mock.calls.length < 10 && c.update(props()));
  c.update(props());
  expect(onHover).not.toHaveBeenCalled();
});

test('onHover does not report views of equal columns made anew', () => {
  const el = host();
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const v = Float64Array.of(0, 5, 10);
  const data = () => ({ x: v.subarray(0), y: v.subarray(0) });
  const c = scatterChart(el, { data: data(), x: 'x', y: 'y', ...BOX, margin: ZERO, onHover });
  onHover.mockImplementation(() => {
    if (onHover.mock.calls.length < 10) c.update({ data: data() });
  });
  hover(el, BOX.width / 2, BOX.height / 2);
  expect(onHover.mock.lastCall![0]!.hit).not.toBeNull();
  expect(onHover).toHaveBeenCalledTimes(1);
});

test('onHover reports a renamed slice of a pie, and not rows made anew with equal values', () => {
  const rows = (second = 'b') => [
    { name: 'a', n: 1 },
    { name: second, n: 1 },
  ];
  const el = host();
  const onHover = vi.fn<(hover: Hover | null) => void>();
  const c = pieChart(el, { data: rows(), value: 'n', label: 'name', ...BOX, legend: false, onHover });
  onHover.mockImplementation(() => {
    if (onHover.mock.calls.length < 10) c.update({ data: rows() });
  });
  hover(el, 70, 50);
  expect(onHover.mock.lastCall![0]!.hit).not.toBeNull();
  c.update({ data: rows() });
  expect(onHover).toHaveBeenCalledTimes(1);
  onHover.mockReset();
  c.update({ data: rows('c') });
  expect(onHover).toHaveBeenCalledTimes(1);
  expect(onHover.mock.lastCall![0]!.hit!.mark.entries).toMatchObject([{ label: 'a' }, { label: 'c' }]);
});

test('an update made from onHover applies on top of the update that reported it', () => {
  const { c, data, onHover, width, height } = scattered();
  onHover.mockImplementationOnce(() => c.update({ height: height + 20 }));
  c.update({ width: width + 10 });
  expect(onHover.mock.lastCall![0]!.hit).toMatchObject({ px: width / 2 + 5, py: height / 2 + 10 });
  const calls = onHover.mock.calls.length;
  c.update({ data, height: height + 20 });
  expect(onHover).toHaveBeenCalledTimes(calls);
});

test('onHover after an update comes after onLayout, keeps the newest hover when onLayout updates or throws, and stops with destroy', () => {
  const { c, onHover, onLayout, width } = scattered();
  const anchors = () => onHover.mock.calls.map(([h]) => h!.hit!.px);
  onHover.mockClear();
  onLayout.mockImplementationOnce(() => c.update({ width: width + 20 }));
  c.update({ width: width + 10 });
  expect(anchors()).toEqual([width / 2 + 10]);
  onHover.mockClear();
  onLayout.mockImplementationOnce(boom);
  expect(() => c.update({ width: width + 10 })).toThrow('boom');
  expect(anchors()).toEqual([width / 2 + 5]);
  onHover.mockClear();
  onLayout.mockImplementationOnce(() => c.destroy());
  c.update({ width });
  expect(onHover).not.toHaveBeenCalled();
});

test('the overlay is the same element with its children through a recreation, a failed one and the retry', () => {
  const el = host();
  const c = lineChart(el, { data: pair(), y: 'a', ...BOX });
  const { overlay } = c;
  expect(c.chart.overlay).toBe(overlay);
  const child = overlay.appendChild(document.createElement('b'));
  const kept = (was: typeof c.chart) => {
    expect(c.chart).not.toBe(was);
    expect(c.overlay).toBe(overlay);
    expect(c.chart.overlay).toBe(overlay);
    expect(overlay.parentNode).toBe(el.firstElementChild);
    expect([...overlay.childNodes]).toEqual([child]);
  };
  let was = c.chart;
  c.update({ tooltip: false });
  kept(was);
  was = c.chart;
  c.update({ tooltip: true });
  kept(was);
  was = c.chart;
  expect(() => c.update({ zoom: true, yAxis: { format: boom } })).toThrow('boom');
  kept(was);
  was = c.chart;
  c.update({ zoom: true, yAxis: {} });
  kept(was);
  c.destroy();
  expect(overlay.isConnected).toBe(false);
});

test('a press on an overlay child is held, and its click kept from the chart, when the chart is made again from it', () => {
  const el = host();
  const [onHover, onPointerChange, onClick] = [vi.fn(), vi.fn(), vi.fn()];
  const c = lineChart(el, { data: pair(), y: 'a', ...BOX, zoom: true, onHover, onPointerChange, onClick });
  const child = c.overlay.appendChild(document.createElement('b'));
  const send = (target: Element, type: string, buttons: number) => {
    const spot = { buttons, ...middleOf(el.firstElementChild!) };
    target.dispatchEvent(type === 'click' ? new MouseEvent(type, spot) : new PointerEvent(type, spot));
  };
  child.addEventListener('pointerdown', () => c.update({ zoom: false }), { once: true });
  const was = c.chart;
  send(child, 'pointerdown', 1);
  expect(c.chart).not.toBe(was);
  const root = el.firstElementChild!;
  for (const target of [child, root]) send(target, 'pointermove', 1);
  expect(onHover).not.toHaveBeenCalled();
  expect(onPointerChange).not.toHaveBeenCalled();
  expect(tipOf(el)()).toBe(false);
  for (const type of ['pointerup', 'click']) send(root, type, 0);
  expect(onClick).not.toHaveBeenCalled();
  expect(onHover).toHaveBeenCalledTimes(1);
  expect(onPointerChange).toHaveBeenCalledTimes(1);
  expect(tipOf(el)()).toBe(true);
  send(root, 'pointermove', 0);
  expect(onHover).toHaveBeenCalledTimes(1);
  send(root, 'pointerdown', 1);
  for (const type of ['pointerup', 'click']) send(root, type, 0);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test('a release is listened for on the document only while a child of the overlay is pressed, by the live chart', () => {
  const docs = documentListeners();
  const el = host();
  const c = lineChart(el, { data: pair(), y: 'a', ...BOX, zoom: true });
  const child = c.overlay.appendChild(document.createElement('b'));
  const idle = docs.left().length;
  const send = (type: string, pointerId: number) =>
    child.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId }));
  expect(docs.left().some(([type]) => type === 'pointermove')).toBe(false);
  for (const id of [1, 2]) send('pointerdown', id);
  expect(docs.left()).toHaveLength(idle + 3);
  c.update({ zoom: false });
  expect(docs.left()).toHaveLength(idle + 3);
  send('pointerup', 1);
  expect(docs.left()).toHaveLength(idle + 3);
  send('pointerup', 2);
  expect(docs.left()).toHaveLength(idle);

  // The old chart's root is still on the event's path here.
  el.addEventListener('pointerdown', () => c.update({ zoom: true }), { once: true, capture: true });
  send('pointerdown', 1);
  expect(docs.left()).toHaveLength(idle + 3);
  send('pointerup', 1);
  expect(docs.left()).toHaveLength(idle);
  send('pointerdown', 1);
  c.destroy();
  expect(docs.left()).toEqual([]);
});

test('an overlay first read while no chart is live is the one of the next chart', () => {
  let fail = false;
  const c = create<TestProps>(host(), { data: pair(), y: ['a', 'b'] }, (p, ctx) => {
    const b = testBuild(p, ctx);
    return { ...b, use: () => (fail ? [boom] : b.use()) };
  });
  fail = true;
  expect(() => c.update({ zoom: true })).toThrow('boom');
  const { overlay } = c;
  expect(overlay.isConnected).toBe(false);
  fail = false;
  c.update({ zoom: true });
  expect(c.overlay).toBe(overlay);
  expect(c.chart.overlay).toBe(overlay);
  expect(overlay.isConnected).toBe(true);
});

test('mount keeps the overlay and its children through updates and its rollback', () => {
  const el = host();
  const m = mount(el, explicit());
  const { overlay } = m;
  const child = overlay.appendChild(document.createElement('b'));
  m.update({ width: 300, theme: dark });
  const was = m.chart;
  expect(() => m.update({ marks: [throwing] })).toThrow('boom');
  expect(m.chart).not.toBe(was);
  expect(m.overlay).toBe(overlay);
  expect(m.chart.overlay).toBe(overlay);
  expect(overlay.parentNode).toBe(el.firstElementChild);
  expect([...overlay.childNodes]).toEqual([child]);
});

test('a chart made again under a hover reports one null, also after a failure, and none with nothing hovered', () => {
  const { c, el, onHover, width, height } = scattered();
  const recreated = (change: () => void) => {
    onHover.mockClear();
    change();
    expect(onHover.mock.calls).toEqual([[null]]);
    onHover.mockClear();
  };
  recreated(() => c.update({ zoom: true }));
  c.update({ zoom: false });
  expect(onHover).not.toHaveBeenCalled();
  const again = () => hover(el, width / 2, height / 2);
  again();
  recreated(() => expect(() => c.update({ zoom: true, yAxis: { format: boom } })).toThrow('boom'));
  again();
  recreated(() => expect(() => c.update({ yAxis: { format: boom } })).toThrow('boom'));
  again();
  const next = vi.fn();
  c.update({ zoom: true, onHover: next });
  expect(next.mock.calls).toEqual([[null]]);
});
