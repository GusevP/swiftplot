import { afterEach, expect, expectTypeOf, onTestFinished, test, vi } from 'vitest';
import {
  a11y,
  animate,
  annotate,
  arcs,
  area,
  band,
  bare,
  brush,
  dark,
  gradient,
  bar,
  candlestick,
  crosshair,
  dots,
  errorBars,
  heatmap,
  hover as hoverOf,
  hoverFocus,
  legend,
  light,
  line,
  linked,
  log,
  loupe,
  monotoneX,
  onClick as onClickOf,
  onHover as onHoverOf,
  onPointerChange as onPointerChangeOf,
  plot,
  radar,
  rule,
  sharedZero,
  sync,
  ticked,
  time,
  toBlob,
  tooltip,
  zone,
  zoom,
} from '../src/index.js';
import type {
  AnnotationText,
  Axis,
  BarOptions,
  Col,
  Feature,
  Internals,
  Link,
  Mark,
  Options,
  RuleOptions,
  ZoneOptions,
} from '../src/index.js';
import type { Annotate, Prepared, Span } from '../src/types.js';
import { scale } from '../src/scale.js';
import { calendar } from '../src/zone.js';
import {
  host,
  uiHost,
  other as framed,
  pixel,
  snapshot,
  hover,
  touch,
  at,
  wheel,
  press,
  drag,
  click,
  doubleClick,
  pinch,
  tap,
  entriesOf,
  middleOf,
  nextFrame,
  tipOf,
  decode,
  tipRow,
  tipLines,
  ruleCanvas,
  rulesOf,
} from './helpers.js';
import { groupOf, keys, said } from './keyboard.js';
import {
  BLUE,
  BLUE_PIXEL,
  DAY,
  DAY_TIP,
  GREEN,
  GREEN_PIXEL,
  INK,
  RED,
  RED_PIXEL,
  RULED,
  X_TIP,
  ZONED,
  brushed,
  candles,
  clickable,
  crossOf,
  dayOn,
  daysOf,
  fakeClock,
  fitY,
  flat,
  frame,
  grab,
  labelled,
  labelsOf,
  laidOut,
  leave,
  level,
  losing,
  loupeNth,
  measured,
  mounted,
  near,
  nearText,
  nice,
  padded,
  pie,
  pile,
  rgb,
  second,
  series,
  stepped,
  textOf,
  texts,
  twoBars,
  twoLines,
  windowed,
  xTip,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});
const rise = (name: string, top: number) =>
  line({ x: [0, 10], y: [0, top], color: RED, width: 4, label: name });

test('a series hidden from the start is not drawn, sampled, hit or labelled, and is still named', () => {
  const el = host();
  let internals!: Internals;
  const note: Mark = {
    type: 'noted',
    group: 'B',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: view => ({
      paint() {},
      labels: [{ x: 50 * view.dpr, y: 50 * view.dpr, text: 'note' }],
      annotate,
    }),
  };
  const marks = [
    series('A', 0.25),
    series('B', 0.75, BLUE),
    dots({ x: [5], y: [0.75], r: [3], color: BLUE, group: 'B' }),
    note,
  ];
  let shown!: Internals;
  plot(host(), { ...frame, marks, use: [grab(c => (shown = c))] });
  expect(shown.hit(50, shown.yPx(0.75), 20)).not.toBeNull();
  plot(el, {
    ...frame,
    hidden: ['B'],
    marks,
    use: [tooltip({ mode: 'x', title: () => 'title', value: String }), grab(c => (internals = c))],
  });
  expect(pixel(el, 50, internals.yPx(0.25))).toEqual(RED_PIXEL);
  expect(pixel(el, 50, internals.yPx(0.75))[3]).toBe(0);
  expect(el.textContent).not.toContain('note');
  expect(internals.hit(50, internals.yPx(0.75), 20)).toBeNull();
  hover(el, 50, 50);
  expect(tipLines(el)).toEqual(['title', 'A: 0.25']);
  expect(el.querySelector('canvas')!.ariaLabel).toBe('A, B');
});

test('hiding a series re-fits a nice domain to what is shown, unless the axis fits all or is fixed', () => {
  const marks = [rise('a', 1), rise('b', 2), rise('c', 20)];
  const make = (y: Axis) => {
    let internals!: Internals;
    const el = host();
    plot(el, { ...frame, grid: false, y, marks, use: [grab(c => (internals = c))] });
    return { el, internals };
  };
  const nice = make({ domain: 'nice', label: '' });
  expect(nice.internals.view().y[1]).toBe(20);
  nice.internals.hide(['c']);
  expect(nice.internals.view().y[1]).toBe(2);
  nice.internals.hide(['a', 'b', 'c']);
  expect(nice.internals.view().y[1]).toBe(2);
  expect(pixel(nice.el, 30, nice.internals.yPx(0.6))[3]).toBe(0);
  expect(pixel(nice.el, 30, nice.internals.yPx(0.3))[3]).toBe(0);

  const all = make({ domain: 'nice', label: '', fit: 'all' });
  all.internals.hide(['c']);
  expect(all.internals.view().y[1]).toBe(20);

  const fixed = make({ domain: [0, 50], label: '' });
  fixed.internals.hide(['c']);
  expect(fixed.internals.view().y).toEqual([0, 50]);
});

test('the hidden ids are read when given, not later through the caller array', () => {
  let internals!: Internals;
  const ids: string[] = [];
  const chart = plot(host(), {
    ...frame,
    hidden: ids,
    marks: [series('A', 0.25), series('B', 0.75), series('C', 0.5)],
    onHiddenChange: got => got.push('C'),
    use: [grab(c => (internals = c))],
  });
  ids.push('B');
  chart.update({ hidden: ids });
  expect(internals.marks().map(k => k.label)).toEqual(['A', 'C']);
  const given = ['A'];
  internals.hide(given);
  expect(internals.marks().map(k => k.label)).toEqual(['B', 'C']);
  chart.update({ height: 140 });
  expect(internals.marks().map(k => k.label)).toEqual(['B', 'C']);
  expect(internals.hidden()).toEqual(['A']);
  chart.update({ hidden: given });
  expect(internals.marks().map(k => k.label)).toEqual(['B']);
  expect(internals.hidden()).toEqual(['A', 'C']);
});

test('an axis of a chart hidden from the start keeps its first domain while its data changes', () => {
  let internals!: Internals;
  const chart = plot(host(), {
    ...frame,
    y: { domain: 'nice', label: '' },
    hidden: ['a'],
    marks: [rise('a', 2)],
    use: [grab(c => (internals = c))],
  });
  expect(internals.view().y[1]).toBe(2);
  chart.update({ marks: [rise('a', 20)] });
  expect(internals.view().y[1]).toBe(2);
});

test('hide() reports the hidden ids once, update() reports nothing, and unknown ids are kept', () => {
  const el = host();
  let internals!: Internals;
  const onHiddenChange = vi.fn();
  const chart = plot(el, {
    ...frame,
    marks: [series('A', 0.25), series('B', 0.75)],
    onHiddenChange,
    use: [grab(c => (internals = c))],
  });
  internals.hide(['B']);
  expect(onHiddenChange.mock.calls).toEqual([[['B']]]);
  expect(internals.hidden()).toEqual(['B']);
  chart.update({ hidden: ['nobody', 'A'] });
  expect(onHiddenChange).toHaveBeenCalledTimes(1);
  expect(internals.hidden()).toEqual(['nobody', 'A']);
  internals.hide(['A', 'nobody']);
  expect(onHiddenChange).toHaveBeenCalledTimes(1);
  expect(internals.listed()).toHaveLength(2);
  expect(internals.marks().map(k => k.label)).toEqual(['B']);
  expect(pixel(el, 50, internals.yPx(0.75))).toEqual(RED_PIXEL);
  expect(pixel(el, 50, internals.yPx(0.25))[3]).toBe(0);
});

test('hiding the focused series lights the rest, and one series left picks out its rows', () => {
  const el = host();
  let internals!: Internals;
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [series('A', 0.25), series('B', 0.75)],
    use: [grab(c => (internals = c))],
  });
  internals.focus('B');
  expect(pixel(el, 50, internals.yPx(0.25))[3]).toBeLessThan(100);
  internals.hide(['B']);
  expect(pixel(el, 50, internals.yPx(0.25))).toEqual(RED_PIXEL);

  const two = host();
  let chart!: Internals;
  plot(two, {
    ...frame,
    dim: 0.3,
    marks: [
      bar({ x1: [1, 5], x2: [3, 7], y1: [0, 0], y2: [0.8, 0.8], color: RED, label: 'a' }),
      bar({ x1: [8], x2: [10], y1: [0], y2: [0.8], color: RED, label: 'b' }),
    ],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
      grab(c => (chart = c)),
    ],
  });
  chart.hide(['b']);
  hover(two, 20, 55);
  expect(pixel(two, 20, 55)).toEqual(RED_PIXEL);
  expect(pixel(two, 60, 55)[3]).toBeLessThan(100);
});

test('a zoom window is clamped while a series is hidden and comes back when it is shown', () => {
  let internals!: Internals;
  const onViewChange = vi.fn();
  plot(host(), {
    ...frame,
    y: { domain: 'nice', label: '' },
    view: { y: [50, 90] },
    marks: [rise('low', 60), rise('tall', 100)],
    onViewChange,
    use: [grab(c => (internals = c))],
  });
  expect(internals.view().y).toEqual([50, 90]);
  internals.hide(['tall']);
  const [lo, hi] = internals.view().y;
  expect(hi).toBe(internals.domain().y[1]);
  expect(hi).toBeLessThan(90);
  expect(hi - lo).toBeCloseTo(40);
  internals.hide([]);
  expect(internals.view().y).toEqual([50, 90]);
  expect(onViewChange).not.toHaveBeenCalled();
});

test('a hidden WebGL mark is drawn again when shown, and released only when it leaves the marks or the chart', () => {
  const el = host();
  let internals!: Internals;
  const released: string[] = [];
  const at = (x: number, label: string, color: string) => {
    const k = dots({
      x: new Float64Array(20_000).fill(x),
      y: new Float64Array(20_000).fill(0.5),
      r: new Float64Array(20_000).fill(3),
      color,
      label,
    });
    const free = k.release!.bind(k);
    k.release = layer => (released.push(label), free(layer));
    return k;
  };
  const [a, b] = [at(3, 'A', RED), at(7, 'B', BLUE)];
  const chart = plot(el, { ...frame, marks: [a, b], use: [grab(c => (internals = c))] });
  expect(pixel(el, 70, 50, 1)).toEqual([0, 0, 255, 255]);
  internals.hide(['B']);
  expect(pixel(el, 70, 50, 1)[3]).toBe(0);
  expect(pixel(el, 30, 50, 1)).toEqual(RED_PIXEL);
  internals.hide([]);
  expect(pixel(el, 70, 50, 1)).toEqual([0, 0, 255, 255]);
  expect(released).toEqual([]);
  internals.hide(['B']);
  chart.update({ marks: [a] });
  expect(released).toEqual(['B']);
  chart.destroy();
  expect(released).toEqual(['B', 'A']);
});

test('under animate() hiding a series paints the final state at once', () => {
  fakeClock();
  const el = host();
  let internals!: Internals;
  plot(el, {
    ...frame,
    marks: [series('A', 0.25), series('B', 0.75)],
    use: [animate({ duration: 600 }), grab(c => (internals = c))],
  });
  vi.advanceTimersByTime(1000);
  internals.hide(['B']);
  expect(pixel(el, 50, internals.yPx(0.75))[3]).toBe(0);
  expect(pixel(el, 50, internals.yPx(0.25))).toEqual(RED_PIXEL);
});

test('under animate() the same hidden ids in another order leave a data change to cross-fade', () => {
  fakeClock();
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    hidden: ['B', 'A'],
    marks: [series('A', 0.5), series('B', 0.5), series('C', 0.25)],
    use: [animate({ duration: 600 }), grab(c => (internals = c))],
  });
  vi.advanceTimersByTime(1000);
  chart.update({ hidden: ['A', 'B'], marks: [series('A', 0.5), series('B', 0.5), series('C', 0.75)] });
  expect(pixel(el, 50, internals.yPx(0.25))).toEqual(RED_PIXEL);
});

const days = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
const climb = line({ x: days(180, i => i), y: days(180, i => 2 * i), color: RED, label: 'climb' });
const daily = (options: Partial<Options> = {}) =>
  windowed({ x: { domain: 'data', label: '' }, y: fitY, marks: [climb], ...options });

test("fit: 'window' fits y to the points inside the x window; without it y keeps the whole extent", () => {
  expect(daily({ view: { x: [50, 87.5] } }).internals.view().y).toEqual([100, 180]);
  expect(daily({ view: { x: [50, 87.5] }, y: { domain: 'nice', label: '' } }).internals.view().y).toEqual([
    0, 400,
  ]);
  expect(daily().internals.view().y).toEqual([0, 400]);
});

test("fit: 'window' counts a line's value at the window's edge, leaves out a hidden series and keeps a baseline", () => {
  const steep = line({ x: [0, 10, 20], y: [1000, 10, 20], color: RED });
  expect(windowed({ y: fitY, view: { x: [5, 10] }, marks: [steep] }).internals.view().y).toEqual([0, 550]);

  const high = line({ x: [0, 179], y: [1000, 1000], color: RED, label: 'high' });
  const { internals } = daily({ view: { x: [50, 87.5] }, marks: [climb, high] });
  expect(internals.view().y).toEqual([100, 1000]);
  internals.hide(['high']);
  expect(internals.view().y).toEqual([100, 180]);

  const bars = bar({ x1: days(10, i => i), x2: days(10, i => i + 1), y: days(10, i => 50 + i), color: RED });
  expect(windowed({ y: fitY, view: { x: [5, 8] }, marks: [bars] }).internals.view().y).toEqual([0, 60]);
  const filled = area({ x: days(10, i => i), y: days(10, i => 50 + i), color: RED });
  expect(windowed({ y: fitY, view: { x: [5, 8] }, marks: [filled] }).internals.view().y).toEqual([0, 60]);
});

test("a y window wins over fit: 'window', a fixed domain ignores it, and a reset gives the whole fit", async () => {
  expect(daily({ view: { x: [50, 87.5], y: [20, 30] } }).internals.view().y).toEqual([20, 30]);
  expect(daily({ view: { x: [50, 87.5] }, y: { ...fitY, domain: [0, 200] } }).internals.view().y).toEqual([
    0, 200,
  ]);

  const brushedY = brushed({ x: { domain: 'data', label: '' }, y: fitY, marks: [climb] }, 'xy', true);
  const [top, bottom] = [brushedY.internals.yValue(30), brushedY.internals.yValue(70)];
  drag(brushedY.el, [30, 30], [70, 70]);
  near(brushedY.internals.view().y, [bottom, top]);

  const onViewChange = vi.fn();
  const { el, internals } = daily({ use: [zoom()], onViewChange });
  expect(internals.propose({ x: [50, 87.5] })).toBe(true);
  expect(internals.propose({ x: [50, 87.5] })).toBe(false);
  expect(onViewChange.mock.calls).toEqual([[{ x: [50, 87.5] }]]);
  doubleClick(el, 50, 50);
  await nextFrame();
  expect(internals.view()).toEqual({ x: [0, 179], y: [0, 400] });
  expect(onViewChange).toHaveBeenLastCalledWith({ x: [0, 179] });
});

test("fit: 'window' over a window with no points keeps the last fitted y", () => {
  const gapped = dots({
    x: [0, 1, 2, 8, 9, 10],
    y: [10, 20, 30, 300, 400, 500],
    r: days(6, () => 2),
    color: RED,
  });
  const { internals } = windowed({ y: fitY, marks: [gapped] });
  internals.propose({ x: [0, 2.5] });
  expect(internals.view().y).toEqual([10, 30]);
  internals.propose({ x: [4, 6] });
  expect(internals.view().y).toEqual([10, 30]);
  expect(windowed({ y: fitY, view: { x: [4, 6] }, marks: [gapped] }).internals.view().y).toEqual([0, 500]);
  internals.propose(null);
  expect(internals.view().y).toEqual([0, 500]);
  internals.propose({ x: [4, 6] });
  expect(internals.view().y).toEqual([0, 500]);
});

test("fit: 'window' over a window with no points in replaced data gives the new data's whole fit", () => {
  const before = dots({ x: [0, 1, 2, 10], y: [10, 20, 30, 40], r: days(4, () => 2), color: RED });
  const after = dots({ x: [-1, 5, 10], y: [1000, 2000, 3000], r: days(3, () => 2), color: RED });
  const { chart, internals } = windowed({ y: fitY, marks: [before] });
  internals.propose({ x: [0, 2.5] });
  expect(internals.view().y).toEqual([10, 30]);
  chart.update({ marks: [after] });
  expect(internals.view().y).toEqual(
    windowed({ y: fitY, view: { x: [-1, 10] }, marks: [after] }).internals.view().y,
  );
});

test("a y window given as an option, also one equal to the whole y domain, wins over fit: 'window'; a y proposed as it is shown does not", () => {
  expect(daily({ view: { x: [50, 87.5], y: [0, 400] } }).internals.view().y).toEqual([0, 400]);
  const onViewChange = vi.fn();
  const { internals } = daily({ onViewChange });
  internals.propose({ x: [50, 87.5], y: [0, 400] });
  expect(internals.view().y).toEqual([100, 180]);
  expect(onViewChange).toHaveBeenLastCalledWith({ x: [50, 87.5] });
  internals.propose({ y: [100, 150] });
  expect(onViewChange).toHaveBeenLastCalledWith({ x: [50, 87.5], y: [100, 150] });
  internals.propose({ x: [50, 60], y: [100, 150] });
  expect(onViewChange).toHaveBeenLastCalledWith({ x: [50, 60], y: [100, 150] });
});

test("fit: 'window' panned from bars or an area to an empty gap keeps their fit, not their baseline", () => {
  const bars = bar({ x1: [0, 1, 8, 9], x2: [1, 2, 9, 10], y: [50, 60, 70, 80], color: RED });
  const filled = [
    area({ x: [0, 1, 2], y: [50, 55, 60], color: RED }),
    area({ x: [8, 9, 10], y: [70, 75, 80], color: RED }),
  ];
  for (const marks of [[bars], filled]) {
    const { internals } = windowed({ y: fitY, marks });
    internals.propose({ x: [0, 2] });
    expect(internals.view().y).toEqual([0, 60]);
    internals.propose({ x: [4, 6] });
    expect(internals.view().y).toEqual([0, 60]);
  }
});

const dataY = { domain: 'data', label: '', fit: 'window' } satisfies Axis;

test("fit: 'window' adds nothing of a mark with no row in the window, its baseline neither, and keeps the baseline of one before it", () => {
  const near = bar({ x1: [5, 6], x2: [6, 7], y: [50, 60], color: RED });
  const far = bar({ x1: [20], x2: [21], y: [500], color: RED });
  const rising = line({ x: [5, 6, 7], y: [100, 110, 120], color: RED });
  const fitted = (marks: Mark[]) => windowed({ y: dataY, view: { x: [5, 7] }, marks }).internals.view().y;
  expect(fitted([rising, far])).toEqual([100, 120]);
  expect(fitted([near, far])).toEqual([0, 60]);
});

test('a smooth line samples and fits as it is drawn, and a step line has no value past its end', () => {
  const curved = line({ x: [0, 1, 2], y: [0, 10, 0], curve: monotoneX, color: RED });
  expect(curved.sampleAtX!(0.5)).toBe(6.25);
  expect(windowed({ y: dataY, view: { x: [0, 0.5] }, marks: [curved] }).internals.view().y).toEqual([
    0, 6.25,
  ]);

  const stepped = line({ x: [0, 1, 2], y: [1, 2, 3], curve: 'step', color: RED });
  const far = dots({ x: [8, 10], y: [100, 200], r: [2, 2], color: RED });
  const { internals } = windowed({ y: dataY, marks: [stepped, far] });
  internals.propose({ x: [0, 1.5] });
  expect(internals.view().y).toEqual([1, 2]);
  internals.propose({ x: [4, 6] });
  expect(internals.view().y).toEqual([1, 2]);
});

test("fit: 'window' counts a smooth line's straight value at an edge where its rows share a pixel column", () => {
  const dense = line({ x: [0, 0.0001, 1, 2], y: [0, 0, 10, 0], curve: monotoneX, color: RED });
  expect(dense.sampleAtX!(0.25)).toBeCloseTo(1.56, 2);
  const { internals } = windowed({ y: dataY, view: { x: [0, 0.25] }, marks: [dense] });
  expect(internals.view().y[1]).toBeCloseTo(2.5, 2);
});

test("fit: 'window' leaves out a row of a band or bars with one of its values missing", () => {
  const banded = area({ x: [0, 1, 2, 3, 4], y1: [0, 0, NaN, 0, 0], y2: [1, 2, 10_000, 2, 1], color: RED });
  const barred = bar({
    x1: [0, 1, 2, 3],
    x2: [1, 2, 3, 4],
    y1: [0, 0, NaN, 0],
    y2: [1, 2, 10_000, 2],
    color: RED,
  });
  expect(windowed({ y: dataY, view: { x: [0.5, 3.5] }, marks: [banded] }).internals.view().y).toEqual([0, 2]);
  expect(windowed({ y: dataY, view: { x: [0.5, 3.5] }, marks: [barred] }).internals.view().y).toEqual([0, 2]);
});

test("a smooth band's tangents stop at a row where its other outline is missing", () => {
  const x = [0, 1, 2, 3];
  const [gap, peak] = [
    [NaN, 0, 0, 0],
    [0, 0, 10, 0],
  ];
  for (const [y1, y2, edge] of [
    [gap, peak, 'y2'],
    [peak, gap, 'y1'],
  ] as const) {
    const band = area({ x, y1, y2, curve: monotoneX, color: RED });
    expect(band.sampleAtX!(1.5)).toMatchObject({ [edge]: 6.25 });
    expect(band.sampleAtX!(1.5, true)).toMatchObject({ [edge]: 5 });
    expect(windowed({ y: dataY, view: { x: [1, 1.5] }, marks: [band] }).internals.view().y).toEqual([
      0, 6.25,
    ]);
  }
});

test("fit: 'window' scans a proposed x window once, and not at all under an explicit y", () => {
  const counted = {
    ...climb,
    sampleAtX: vi.fn((v: number, straight?: boolean) => climb.sampleAtX!(v, straight)),
  };
  const { internals } = daily({ marks: [counted] });
  internals.propose({ x: [50, 87.5] });
  expect(counted.sampleAtX).toHaveBeenCalledTimes(4);
  counted.sampleAtX.mockClear();
  internals.propose({ x: [60, 97.5], y: [0, 400] });
  expect(counted.sampleAtX).not.toHaveBeenCalled();
});

test("fit: 'window' counts every row at the window's left edge", () => {
  const upright = line({ x: [0, 1, 1, 2], y: [0, 100, 1, 2], color: RED });
  expect(windowed({ y: dataY, view: { x: [1, 2] }, marks: [upright] }).internals.view().y).toEqual([1, 100]);
});

test('fit previews the y a proposed x window or a cleared y window would show', () => {
  expect(daily().internals.fit({ x: [50, 87.5] }).y).toEqual([100, 180]);
  const { internals } = daily({ view: { x: [50, 87.5], y: [20, 30] } });
  expect(internals.fit({ y: undefined }).y).toEqual([100, 180]);
  internals.propose({ y: undefined });
  expect(internals.view().y).toEqual([100, 180]);
});

test('a click calls onClick with the mark and row within 20 px and the real x and y, or with null on empty plot', () => {
  const { el, onClick, dot, block } = clickable();
  click(el, 75, 60);
  click(el, 25, 95);
  click(el, 90, 60);
  expect(
    onClick.mock.calls.map(([hit, at]) => [hit && { mark: hit.mark, row: hit.row, x: hit.x, y: hit.y }, at]),
  ).toEqual([
    [
      { mark: dot, row: 1, x: 5, y: 0.5 },
      { x: expect.closeTo(6.5), y: expect.closeTo(0.5) },
    ],
    [
      { mark: block, row: 0, x: expect.closeTo(1.5), y: expect.closeTo(0.3) },
      { x: expect.closeTo(1.5), y: expect.closeTo(0.15) },
    ],
    [null, { x: expect.closeTo(8), y: expect.closeTo(0.5) }],
  ]);
});

test('a click on the legend, in the margin, or ending a pan or a brush calls nothing; a double click calls twice', async () => {
  const shown = clickable({ use: [legend()] });
  shown.el.querySelector('span')!.dispatchEvent(new MouseEvent('click', at(shown.el, 75, 60)));
  click(shown.el, 5, 60);
  click(shown.el, 60, 115);
  expect(shown.onClick).not.toHaveBeenCalled();

  for (const use of [[zoom()], [brush({})]]) {
    const { el, onClick } = clickable({ view: { x: [2, 6] }, use });
    drag(el, [80, 60], [40, 60]);
    expect(onClick).not.toHaveBeenCalled();
    await new Promise(r => setTimeout(r, 0));
    click(el, 90, 30);
    expect(onClick).toHaveBeenCalledTimes(1);
  }

  const twice = clickable();
  doubleClick(twice.el, 90, 30);
  expect(twice.onClick).toHaveBeenCalledTimes(2);
});

test('update({ onClick: other }) through mount() makes the next click call other only', () => {
  const [onClick, other] = [vi.fn(), vi.fn()];
  const { el, m } = mounted({ onClick });
  m.update({ onClick: other });
  click(el, 90, 30);
  expect(onClick).not.toHaveBeenCalled();
  expect(other).toHaveBeenCalledTimes(1);
});

test('onPointerChange gets real values over the plot, null once for the margin, a leave or a drag, and nothing for update()', async () => {
  const onPointerChange = vi.fn();
  const { el, chart } = clickable({ view: { x: [2, 6] }, use: [onPointerChangeOf(onPointerChange), zoom()] });
  const values = () => onPointerChange.mock.calls.map(([p]) => p);
  hover(el, 75, 60);
  hover(el, 5, 60);
  hover(el, 5, 30);
  hover(el, 75, 60);
  leave(el);
  leave(el);
  expect(values()).toEqual([
    { x: expect.closeTo(4.6), y: expect.closeTo(0.5) },
    null,
    { x: expect.closeTo(4.6), y: expect.closeTo(0.5) },
    null,
  ]);
  onPointerChange.mockClear();
  drag(el, [80, 60], [40, 60]);
  expect(values()).toEqual([{ x: expect.closeTo(4.8), y: expect.closeTo(0.5) }, null]);
  await new Promise(r => setTimeout(r, 0));
  hover(el, 75, 60);
  expect(values()).toHaveLength(3);
  expect(values()[2]).toEqual({ x: expect.any(Number), y: expect.closeTo(0.5) });
  onPointerChange.mockClear();
  chart.update({ pointer: { x: 3 } });
  chart.update({ pointer: null });
  expect(onPointerChange).not.toHaveBeenCalled();
});

test('update({ pointer }) shows the x tooltip there, focusing a series only with a y, and nothing outside the window', () => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: twoLines(),
    use: [hoverOf(X_TIP), grab(c => (internals = c))],
  });
  const root = el.firstElementChild as HTMLElement;
  const strength = () => [pixel(el, 50, internals.yPx(0.25))[3], pixel(el, 50, internals.yPx(0.75))[3]];
  chart.update({ pointer: { x: 3 } });
  expect(root.innerText).toContain('x=3');
  expect(crossOf(el).style.display).toBe('');
  expect(crossOf(el).style.left).toBe('30px');
  expect(strength()).toEqual([255, 255]);
  chart.update({ pointer: { x: 4, y: 0.75 } });
  expect(root.innerText).toContain('x=4');
  expect(strength()[0]).toBeLessThan(100);
  expect(strength()[1]).toBe(255);
  chart.update({ pointer: null });
  expect(root.innerText).not.toContain('x=');
  expect(crossOf(el).style.display).toBe('none');
  expect(strength()).toEqual([255, 255]);
  chart.update({ view: { x: [5, 10] }, pointer: { x: 3 } });
  expect(root.innerText).not.toContain('x=');
});

test('update({ pointer }) shows the nearest tooltip only for a point with a y and a mark within reach', () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [tooltip({ mode: 'nearest', text: (label, x, y) => `${label} at ${x}, ${y}` })],
  });
  const root = el.firstElementChild as HTMLElement;
  chart.update({ pointer: { x: 5 } });
  expect(root.innerText).not.toContain('A at');
  chart.update({ pointer: { x: 5, y: 0.5 } });
  expect(root.innerText).toContain('A at 5, 0.5');
  chart.update({ pointer: { x: 9, y: 0.1 } });
  expect(root.innerText).not.toContain('A at');
  chart.update({ pointer: { x: 5, y: 0.5 } });
  chart.update({ pointer: null });
  expect(root.innerText).not.toContain('A at');
});

test("while the mouse is over the chart the app's pointer is ignored, and it shows once the mouse leaves", () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: twoLines(), use: [legend(), xTip()] });
  const root = el.firstElementChild as HTMLElement;
  chart.update({ pointer: { x: 3 } });
  hover(el, 70, 50);
  expect(root.innerText).toContain('x=7');
  chart.update({ pointer: { x: 4 } });
  expect(root.innerText).toContain('x=7');
  expect(root.innerText).not.toContain('x=4');
  el.querySelector('span')!.dispatchEvent(
    new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }),
  );
  chart.update({ pointer: { x: 4 } });
  expect(root.innerText).not.toContain('x=');
  leave(el);
  expect(root.innerText).toContain('x=4');
});

test('two charts that pass each other their pointer both show it, and each callback runs once per move', () => {
  const [a, b] = [host(), host()];
  const charts: ReturnType<typeof plot>[] = [];
  const calls = [vi.fn(), vi.fn()];
  for (const [i, el] of [a, b].entries()) {
    charts.push(
      plot(el, {
        ...frame,
        marks: twoLines(),
        use: [
          onPointerChangeOf(p => (calls[i]!(p), charts[1 - i]!.update({ pointer: p }))),
          xTip(),
          crosshair(),
        ],
      }),
    );
  }
  hover(a, 30, 50);
  expect([crossOf(a).style.left, crossOf(b).style.left]).toEqual(['30px', '30px']);
  expect(crossOf(b).style.display).toBe('');
  expect(calls.map(c => c.mock.calls.length)).toEqual([1, 0]);
  leave(a);
  expect(crossOf(b).style.display).toBe('none');
  hover(b, 70, 50);
  expect([crossOf(a).style.left, crossOf(b).style.left]).toEqual(['70px', '70px']);
  expect(crossOf(a).style.display).toBe('');
  expect(calls.map(c => c.mock.calls.length)).toEqual([2, 1]);
});

test('a chart passed a pointer whose y is outside its y range still shows the crosshair at its x, with no series focused', () => {
  const [a, b] = [host(), host()];
  let internals!: Internals;
  const other = plot(b, {
    ...frame,
    dim: 0.3,
    marks: twoLines(),
    use: [hoverOf(X_TIP), grab(c => (internals = c))],
  });
  plot(a, {
    ...frame,
    y: { domain: [0, 1000], label: '' },
    marks: twoLines(),
    use: [onPointerChangeOf(p => other.update({ pointer: p })), xTip()],
  });
  hover(a, 30, 50);
  expect(crossOf(b).style.display).toBe('');
  expect(crossOf(b).style.left).toBe('30px');
  expect((b.firstElementChild as HTMLElement).innerText).toContain('x=3');
  expect([0.25, 0.75].map(y => pixel(b, 50, internals.yPx(y))[3])).toEqual([255, 255]);
});
const SHARED = Symbol.for('swiftplot.sync.1');
const links = () => (globalThis as { [SHARED]?: Map<string, Link> })[SHARED];
const linkedDays = (link: string | Link, ...use: Feature[]) => {
  const el = host();
  return { el, chart: plot(el, daysOf(link, ...use)) };
};
const shownAt = (el: HTMLElement) => (crossOf(el).style.display === 'none' ? null : crossOf(el).style.left);

test('two time charts linked by a string show either pointer at its x on the other, clear it on a leave, and let the string go with the last chart', () => {
  const key = 'linked: two time charts';
  const a = linkedDays(key);
  const b = linkedDays(key);
  hover(a.el, 30, 50);
  expect([shownAt(a.el), shownAt(b.el)]).toEqual(['30px', '30px']);
  expect(dayOn(b.el)).toBe('day 3');
  leave(a.el);
  expect([shownAt(a.el), shownAt(b.el)]).toEqual([null, null]);
  expect(dayOn(b.el)).toBeNull();
  hover(b.el, 70, 50);
  expect([shownAt(a.el), dayOn(a.el)]).toEqual(['70px', 'day 7']);
  a.chart.destroy();
  expect(links()?.has(key)).toBe(true);
  b.chart.destroy();
  expect(links()?.has(key)).toBe(false);
});

test('a move onto the other linked chart before the leave of the first leaves no ghost, as the late clear is dropped', () => {
  const link = sync();
  const [a, b] = [linkedDays(link), linkedDays(link)];
  hover(a.el, 30, 50);
  hover(b.el, 70, 50);
  leave(a.el);
  expect([shownAt(a.el), shownAt(b.el)]).toEqual(['70px', '70px']);
  leave(b.el);
  expect([shownAt(a.el), shownAt(b.el)]).toEqual([null, null]);
});

test('of three linked charts the others follow the one under the pointer, a receiver destroyed clears nothing, and the sender destroyed mid-hover clears the rest', () => {
  const link = sync();
  const [a, b, c] = [linkedDays(link), linkedDays(link), linkedDays(link)];
  hover(a.el, 30, 50);
  expect([shownAt(b.el), shownAt(c.el)]).toEqual(['30px', '30px']);
  b.chart.destroy();
  expect(shownAt(c.el)).toBe('30px');
  a.chart.destroy();
  expect(shownAt(c.el)).toBeNull();
});

test('a link tells every other member, drops a clear from any but the last sender, skips a member that left while told, and a leave of the last sender clears', () => {
  const link = sync();
  const [a, b, c] = [vi.fn(), vi.fn(), vi.fn()];
  const leaveA = link.join(a);
  const leaveB = link.join(b);
  const leaveC = link.join(c);
  link.send(a, { x: 1 });
  link.send(b, { x: 2 });
  link.send(a, null);
  expect([a.mock.calls, b.mock.calls, c.mock.calls]).toEqual([
    [[{ x: 2 }]],
    [[{ x: 1 }]],
    [[{ x: 1 }], [{ x: 2 }]],
  ]);
  a.mockImplementation(() => leaveC());
  link.send(b, { x: 3 });
  expect(c.mock.calls).toHaveLength(2);
  leaveA();
  leaveA();
  expect(b.mock.calls).toHaveLength(1);
  const d = vi.fn();
  link.join(d);
  leaveB();
  expect(d.mock.calls).toEqual([[null]]);
});

test('a send reaches each member there when it starts and still there once, so a member that leaves and joins again from its call, or one remade with a new function, is told once', () => {
  const link = sync();
  const a = vi.fn();
  link.join(a);
  const b = vi.fn();
  let leaveB = link.join(b);
  b.mockImplementation(() => {
    leaveB();
    leaveB = link.join(b);
  });
  let made = 0;
  let leaveC = () => {};
  const fresh = () => () => {
    made++;
    leaveC();
    leaveC = link.join(fresh());
  };
  leaveC = link.join(fresh());
  const d = vi.fn();
  link.join(d);
  link.send(a, { x: 1 });
  expect([b.mock.calls.length, made, d.mock.calls.length]).toEqual([1, 1, 1]);
  link.send(a, { x: 2 });
  expect([b.mock.calls.length, made, d.mock.calls.length]).toEqual([2, 2, 2]);
});

test("a chart whose onHover destroys it and mounts it again on the same link is told the sender's hover once", () => {
  const link = sync();
  const s = linkedDays(link);
  let mounts = 0;
  const el = host();
  const remount = (): ReturnType<typeof plot> => {
    mounts++;
    return plot(
      el,
      daysOf(
        link,
        onHoverOf(h => {
          if (h && mounts < 50) {
            r.destroy();
            r = remount();
          }
        }),
      ),
    );
  };
  let r = remount();
  hover(s.el, 30, 50);
  expect(mounts).toBe(2);
});

test('a keyboard step sent from a chart shrunk past drawing, to zero or below its margins, is cleared on the others and sent again once it is drawn', async () => {
  const link = sync();
  const a = linkedDays(link, a11y(DAY_TIP));
  const b = linkedDays(link);
  groupOf(a.el).focus();
  await keys('{ArrowRight}');
  expect(shownAt(b.el)).toBe('0px');
  const wide = { top: 0, bottom: 0, left: 50, right: 50 };
  for (const size of [{ width: 0 }, { width: 0, height: 0 }, { height: 0 }, { margin: wide }]) {
    a.chart.update(size);
    expect(shownAt(b.el)).toBeNull();
    a.chart.update({ width: frame.width, height: frame.height, margin: frame.margin });
    expect(shownAt(b.el)).toBe('0px');
  }
});

test('a member that makes the sender leave while it is told leaves the rest with the clear, not the message', () => {
  const link = sync();
  const [b, c] = [vi.fn(), vi.fn()];
  const a = vi.fn();
  const leaveA = link.join(a);
  link.join(b);
  link.join(c);
  b.mockImplementationOnce(() => leaveA());
  link.send(a, { x: 1 });
  expect(c.mock.calls).toEqual([[null]]);
});

test("linked() pins nothing by itself: a click on an empty plot beside a nearest tooltip lets the next hover show its tip, and the sender's onHover hears each move once", () => {
  const link = sync();
  const onHover = vi.fn();
  const el = host();
  plot(el, {
    ...daysOf(link),
    marks: [dots({ x: [4 * DAY], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [linked(link), tooltip({ mode: 'nearest', text: label => `${label} here` }), onHoverOf(onHover)],
  });
  const b = linkedDays(link);
  click(el, 80, 90);
  expect(shownAt(b.el)).toBe('80px');
  hover(el, 40, 50);
  expect((el.firstElementChild as HTMLElement).innerText).toContain('A here');
  expect(shownAt(b.el)).toBe('40px');
  expect(onHover.mock.calls.map(([h]) => h && [h.px, h.synced])).toEqual([
    [80, undefined],
    [40, undefined],
  ]);
});

test('onHover on a linked receiver reports the linked hover once per change with synced and a py of NaN, and its clear once; onPointerChange hears neither', () => {
  const link = sync();
  const onHover = vi.fn();
  const onPointer = vi.fn();
  const a = linkedDays(link);
  const b = linkedDays(link, onHoverOf(onHover), onPointerChangeOf(onPointer));
  hover(a.el, 30, 50);
  hover(a.el, 30, 50);
  b.chart.update({ dim: 0.5 });
  hover(a.el, 40, 50);
  leave(a.el);
  leave(a.el);
  expect(onHover.mock.calls.map(([h]) => h)).toEqual([
    { px: 30, py: NaN, hit: null, synced: true },
    { px: 40, py: NaN, hit: null, synced: true },
    null,
  ]);
  expect(onPointer).not.toHaveBeenCalled();
  hover(b.el, 50, 50);
  expect(onHover.mock.lastCall![0]).toStrictEqual({ px: 50, py: 50, hit: null });
  expect(onPointer).toHaveBeenCalledTimes(1);
});

test("a keyboard step is sent, the receiver's live region says nothing of it, and a receiver under a resting pointer sends nothing back", async () => {
  const link = sync();
  const a = linkedDays(link, a11y(DAY_TIP));
  const b = linkedDays(link, a11y(DAY_TIP));
  hover(b.el, 70, 50);
  expect(shownAt(a.el)).toBe('70px');
  groupOf(a.el).focus();
  await keys('{ArrowRight}');
  expect([shownAt(a.el), shownAt(b.el)]).toEqual(['0px', '70px']);
  leave(b.el);
  expect(shownAt(b.el)).toBe('0px');
  expect(said(b.el)).toEqual([]);
  expect(said(a.el)).toEqual(['day 0', 'aa: 0.25']);
});

test("a receiver shows its app's pointer over the link's, keeps a pinned tip, and hides a linked hover while it is dragged", async () => {
  const link = sync();
  const a = linkedDays(link, zoom());
  const b = linkedDays(link, zoom());
  b.chart.update({ pointer: { x: 2 * DAY } });
  hover(a.el, 30, 50);
  expect(shownAt(a.el)).toBe('30px');
  expect(shownAt(b.el)).toBe('20px');
  b.chart.update({ pointer: null });
  expect(shownAt(b.el)).toBe('30px');
  tap(b.el, 60, 50);
  expect(shownAt(a.el)).toBe('60px');
  hover(a.el, 40, 50);
  expect(shownAt(b.el)).toBe('60px');
  leave(a.el);
  expect([shownAt(a.el), shownAt(b.el)]).toEqual([null, '60px']);
  click(b.el, 90, 5);
  press(b.el, 'pointerdown', 50, 50);
  press(b.el, 'pointermove', 80, 50);
  b.el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  expect(shownAt(b.el)).toBeNull();
  hover(a.el, 20, 50);
  expect(shownAt(b.el)).toBeNull();
});

test("in mode 'nearest' a sender sends the key of the point within reach and a clear past it, and a receiver shows nothing outside its window", () => {
  const link = sync();
  const el = host();
  plot(el, {
    ...daysOf(link),
    marks: [dots({ x: [0], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [linked(link, { mode: 'nearest' })],
  });
  const b = linkedDays(link);
  const c = linkedDays(link);
  c.chart.update({ view: { x: [5 * DAY, 10 * DAY] } });
  hover(el, 5, 52);
  expect([shownAt(b.el), shownAt(c.el)]).toEqual(['0px', null]);
  hover(el, 50, 52);
  expect(shownAt(b.el)).toBeNull();
});

test("a sender's own pan publishes a clear", () => {
  const link = sync();
  const a = linkedDays(link, zoom());
  const b = linkedDays(link);
  hover(a.el, 30, 50);
  expect(shownAt(b.el)).toBe('30px');
  press(a.el, 'pointerdown', 30, 50);
  press(a.el, 'pointermove', 60, 50);
  expect(shownAt(b.el)).toBeNull();
});

test('a tap on a sender whose only reader is linked(), or beside a nearest tooltip that misses, clears the others as the finger lifts', () => {
  const link = sync();
  const el = host();
  plot(el, { ...daysOf(link), use: [linked(link)] });
  const near = host();
  plot(near, {
    ...daysOf(link),
    marks: [dots({ x: [4 * DAY], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [linked(link), tooltip({ mode: 'nearest', text: label => label })],
  });
  const b = linkedDays(link);
  tap(el, 30, 50);
  expect(shownAt(b.el)).toBeNull();
  tap(near, 80, 90);
  expect(shownAt(b.el)).toBeNull();
  hover(el, 30, 50);
  expect(shownAt(b.el)).toBe('30px');
});

test("a receiver whose only pointer reader is linked() in mode 'nearest' tells its onHover a linked hover once, and its clear once", () => {
  const link = sync();
  const onHover = vi.fn();
  const a = linkedDays(link);
  plot(host(), { ...daysOf(link), use: [linked(link, { mode: 'nearest' }), onHoverOf(onHover)] });
  hover(a.el, 30, 50);
  hover(a.el, 30, 50);
  leave(a.el);
  leave(a.el);
  expect(onHover.mock.calls.map(([h]) => h)).toEqual([{ px: 30, py: NaN, hit: null, synced: true }, null]);
});

test('a second linked() on one chart throws and leaves the link the first joined', () => {
  const key = 'linked: twice';
  expect(() => plot(host(), { ...daysOf(key), use: [linked(key), linked(sync())] })).toThrow(
    new Error('linked: one per chart'),
  );
  expect(links()?.has(key)).toBe(false);
});

test('a member that throws leaves the others told and its error thrown after, and a sender destroyed beside an onHover that throws on the clear still clears the third chart', () => {
  const link = sync();
  const [a, b, c] = [
    vi.fn(),
    vi.fn(() => {
      throw new Error('b');
    }),
    vi.fn(),
  ];
  [a, b, c].forEach(m => link.join(m));
  expect(() => link.send(a, { x: 1 })).toThrow('b');
  expect(c.mock.calls).toEqual([[{ x: 1 }]]);
  const other = sync();
  const s = linkedDays(other);
  linkedDays(
    other,
    onHoverOf(h => {
      if (!h) throw new Error('cleared');
    }),
  );
  const third = linkedDays(other);
  hover(s.el, 30, 50);
  expect(shownAt(third.el)).toBe('30px');
  expect(() => s.chart.destroy()).toThrow('cleared');
  expect(shownAt(third.el)).toBeNull();
});

test('a local hover on a receiver followed by a linked one at the same x is one report', () => {
  const link = sync();
  const onHover = vi.fn();
  const a = linkedDays(link);
  const b = linkedDays(link, onHoverOf(onHover));
  hover(b.el, 50, 50);
  hover(a.el, 50, 60);
  leave(b.el);
  hover(a.el, 60, 60);
  leave(a.el);
  expect(onHover.mock.calls.map(([h]) => h)).toEqual([
    { px: 50, py: 50, hit: null },
    { px: 60, py: NaN, hit: null, synced: true },
    null,
  ]);
});

test('a local hover on a dot of a receiver followed by a linked one at the same x is one report, the clear after it one more, and new marks under it another', () => {
  const link = sync();
  const onHover = vi.fn();
  const a = linkedDays(link);
  const el = host();
  const options = {
    ...daysOf(link),
    marks: [dots({ x: [5 * DAY], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [linked(link), onHoverOf(onHover)],
  };
  const b = plot(el, options);
  hover(el, 50, 50);
  hover(a.el, 50, 60);
  leave(el);
  leave(a.el);
  leave(a.el);
  hover(el, 50, 50);
  hover(a.el, 50, 60);
  leave(el);
  b.update({ ...options, marks: [dots({ x: [5 * DAY], y: [0.25], r: [3], color: RED, label: 'B' })] });
  expect(onHover.mock.calls.map(([h]) => h?.hit?.mark.label ?? h?.synced ?? h)).toEqual([
    'A',
    null,
    'A',
    true,
  ]);
});

test('a linked hover after a local hit on a receiver repeats that hit until what it says changes: the series hidden, the dot moved, the marks removed or replaced, the pointer gone', () => {
  const link = sync();
  const onHover = vi.fn();
  const a = linkedDays(link);
  const el = host();
  const dotA = () => dots({ x: [5 * DAY], y: [0.5], r: [3], color: RED, label: 'A' });
  const options = { ...daysOf(link), marks: [dotA()], use: [linked(link), onHoverOf(onHover)] };
  const taller = { ...options, y: { domain: [0, 1.1], label: '' } } satisfies Partial<Options>;
  const b = plot(el, options);
  const handOff = () => {
    leave(a.el);
    hover(el, 50, 50);
    hover(a.el, 50, 60);
    leave(el);
  };
  handOff();
  b.update({ ...options, marks: [dotA()] });
  b.update({ ...options, hidden: ['A'] });
  b.update({ ...options, hidden: [] });
  handOff();
  b.update(taller);
  handOff();
  b.update({ ...taller, marks: [] });
  b.update(taller);
  handOff();
  b.update({ ...taller, marks: [dots({ x: [5 * DAY], y: [0.25], r: [3], color: RED, label: 'B' })] });
  leave(a.el);
  expect(
    onHover.mock.calls.map(([h]) => h && [h.hit?.mark.label ?? h.synced, Math.round(h.hit?.py ?? h.py)]),
  ).toEqual([
    ['A', 50],
    [true, NaN],
    null,
    ['A', 50],
    [true, NaN],
    null,
    ['A', 55],
    [true, NaN],
    null,
    ['A', 55],
    [true, NaN],
    null,
  ]);
});

test("a receiver's onHover runs once the sender's own readers are shown", () => {
  const link = sync();
  const seen: (string | null)[] = [];
  const a = linkedDays(link);
  linkedDays(
    link,
    onHoverOf(h => seen.push(h && dayOn(a.el))),
  );
  hover(a.el, 30, 50);
  expect(seen).toEqual(['day 3']);
});

test("a tap pin that another chart's hover cleared on the rest is sent again on the pinned chart's next change", () => {
  const link = sync();
  const a = linkedDays(link);
  const b = linkedDays(link);
  tap(b.el, 60, 50);
  hover(a.el, 40, 50);
  leave(a.el);
  expect([shownAt(a.el), shownAt(b.el)]).toEqual([null, '60px']);
  b.chart.update({ pointer: null });
  expect(shownAt(a.el)).toBe('60px');
});

test('linked(link, { view: true }) shares a zoom between log x axes of other bases in values, not with a linear x, and not without view', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  onTestFinished(() => warn.mockRestore());
  const link = sync();
  const zoomed = (x: Options['x'], cols: number[], view = true) => {
    const el = host();
    const onViewChange = vi.fn();
    plot(el, {
      ...frame,
      x,
      y: { domain: [0, 1], label: '' },
      marks: [line({ x: cols, y: [0.5, 0.5], color: RED, label: 'a' })],
      onViewChange,
      use: [zoom(), linked(link, { view })],
    });
    return { el, x: () => onViewChange.mock.lastCall?.[0].x as number[] | undefined };
  };
  const ten = log({ label: '', base: 10, domain: [1, 1e4] });
  const two = log({ label: '', base: 2, domain: [1, 1e4] });
  const a = zoomed(ten, ten.col([1, 1e4]));
  const b = zoomed(two, two.col([1, 1e4]));
  const off = zoomed(ten, ten.col([1, 1e4]), false);
  const plain = zoomed({ domain: [1, 1e4], label: '' }, [1, 1e4]);
  wheel(a.el, 50, 50, -300, { ctrlKey: true });
  await nextFrame();
  const [lo, hi] = a.x() as [number, number];
  expect(hi / lo).toBeLessThan(1e4);
  expect(b.x()!.map((v, i) => v / [lo, hi][i]!)).toEqual([expect.closeTo(1, 9), expect.closeTo(1, 9)]);
  expect([off.x(), plain.x()]).toEqual([undefined, undefined]);
  expect(warn.mock.calls).toEqual([['swiftplot: linked() shows no window of a log x axis on a linear one']]);
});

test('linked(link, { view: true }) shares a zoom between a reversed x and an upright one both ways, linear or band, and between log bases above and below 1', async () => {
  const zoomed = (link: Link, x: Options['x'], cols: number[]) => {
    const el = host();
    const onViewChange = vi.fn();
    plot(el, {
      ...frame,
      x,
      y: { domain: [0, 1], label: '' },
      marks: [line({ x: cols, y: [0.5, 0.5], color: RED, label: 'a' })],
      onViewChange,
      use: [zoom(), linked(link, { view: true })],
    });
    return {
      el,
      x: () => (onViewChange.mock.lastCall?.[0].x as number[] | undefined)?.toSorted((p, q) => p - q),
    };
  };
  const same = (a: number[], b: number[]) =>
    expect(a.map((v, i) => v / b[i]!)).toEqual([expect.closeTo(1, 9), expect.closeTo(1, 9)]);
  const [linear, logs, bands] = [sync(), sync(), sync()];
  const up = zoomed(linear, { domain: [1, 1e4], label: '' }, [1, 1e4]);
  const down = zoomed(linear, { domain: [1e4, 1], label: '' }, [1, 1e4]);
  const [ten, half] = [10, 0.5].map(base => log({ label: '', base, domain: [1, 1e4] }));
  const high = zoomed(logs, ten!, ten!.col([1, 1e4]));
  const low = zoomed(logs, half!, half!.col([1, 1e4]));
  const categories = 'abcdefghij'.split('');
  const [upright, reversed] = [false, true].map(reverse =>
    zoomed(
      bands,
      band({ label: '', categories, reverse }),
      categories.map((_, i) => i),
    ),
  );
  for (const [from, to] of [
    [up, down],
    [down, up],
    [high, low],
    [low, high],
    [reversed!, upright!],
    [upright!, reversed!],
  ] as const) {
    wheel(from.el, 30, 50, -300, { ctrlKey: true });
    await nextFrame();
    const [lo, hi] = from.x()!;
    expect(hi! / lo!).toBeLessThan(1e4);
    same(to.x()!, from.x()!);
  }
});

test('linked() takes a string or a link and throws for anything else', () => {
  for (const bad of [undefined, null, 1, {}, { join() {} }, sync])
    expect(() => linked(bad as never)).toThrow(new TypeError('linked: takes a string or a link from sync()'));
  expect(() => [linked(''), linked(sync())]).not.toThrow();
  const bare = { join: () => () => {}, send() {} };
  expect(() => linked(bare as never, { view: true })).toThrow(
    new TypeError('linked: takes a string or a link from sync()'),
  );
  expect(() => linked(bare as never)).not.toThrow();
});

/** What a link carries, as one more member hears it. */
const sentOn = (link: Link) => {
  const got: unknown[] = [];
  link.join(m => void got.push(m));
  return got;
};
const DAYS = Array.from({ length: 11 }, (_, i) => i * DAY);
const daysLine = (...use: Feature[]): Options => ({
  ...frame,
  x: time({ label: '', domain: [0, 10 * DAY] }),
  marks: [line({ x: DAYS, y: DAYS.map(() => 0.5), color: RED })],
  use,
});
const toDay = (x: number) => Math.round(x / DAY) * DAY;
/** Three bars on a band, the first lit by a nearest hover in green. */
const bandBars = (link: Link, categories: string[], keys?: number[]) => {
  const el = host();
  plot(el, {
    ...frame,
    x: band({ label: '', categories, ...(keys && { keys }) }),
    marks: [
      bar({
        x1: [-0.4, 0.6, 1.6],
        x2: [0.4, 1.4, 2.4],
        y1: [0, 0, 0],
        y2: [1, 1, 1],
        color: RED,
        hoverColor: GREEN,
        label: 'v',
      }),
    ],
    use: [
      linked(link, { mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: (_l, x) => `at ${x}` }),
      hoverFocus({ mode: 'nearest' }),
    ],
  });
  return el;
};
const litAt = (el: HTMLElement) =>
  [17, 50, 83].findIndex(x => pixel(el, x, 90)[1] === 255 && pixel(el, x, 90)[0] === 0);

test('linked() alone in plot() sends the key of a row where its snap or a hit gives one, and the x alone without', () => {
  const link = sync();
  const got = sentOn(link);
  const [plain, snapped, near] = [host(), host(), host()];
  plot(plain, daysLine(linked(link)));
  plot(snapped, daysLine(linked(link, { snap: toDay })));
  plot(near, {
    ...daysLine(linked(link, { mode: 'nearest' })),
    marks: [dots({ x: DAYS, y: DAYS.map(() => 0.5), r: DAYS.map(() => 4), color: RED })],
  });
  for (const el of [plain, snapped, near]) {
    hover(el, 32, 50);
    leave(el);
  }
  expect(got).toEqual([
    { x: expect.closeTo(3.2 * DAY) },
    null,
    { x: expect.closeTo(3.2 * DAY), key: 3 * DAY },
    null,
    { x: 3 * DAY, key: 3 * DAY },
    null,
  ]);
});

test('a band receiver in mode nearest shows the row of the key as a hover would, by its keys or by its text in any order, and nothing for a key it lacks or an x alone', () => {
  const link = sync();
  const keyed = bandBars(link, ['c', 'b', 'a'], [5 * DAY, 3 * DAY, 1 * DAY]);
  const named = bandBars(link, ['z', 'b', 'x']);
  const sender = host();
  plot(sender, daysLine(linked(link, { snap: toDay })));
  const bars = (el: HTMLElement) => [17, 50, 83].map(x => pixel(el, x, 90));
  hover(sender, 32, 50);
  const linkedShows = [tipOf(keyed)(), litAt(keyed), bars(keyed)];
  expect(tipOf(named)()).toBe(false);
  leave(sender);
  hover(keyed, 50, 90);
  expect(linkedShows).toEqual([true, 1, bars(keyed)]);
  leave(keyed);
  hover(sender, 32, 50);
  hover(sender, 18, 50);
  expect([tipOf(keyed)(), litAt(keyed)]).toEqual([false, -1]);
  leave(sender);
  const loose = host();
  plot(loose, daysLine(linked(link)));
  hover(loose, 50, 50);
  expect([tipOf(keyed)(), litAt(keyed)]).toEqual([false, -1]);
  leave(loose);
  const other = bandBars(link, ['b', 'x', 'z']);
  hover(other, 17, 90);
  expect([tipOf(named)(), litAt(named)]).toEqual([true, 1]);
  expect(tipOf(keyed)()).toBe(false);
});

test('a scatter receiver in mode nearest shows the dot of the key, the first of two at it', () => {
  const link = sync();
  const el = host();
  const text = vi.fn((_l: string, x: number, y: number) => `${x / DAY}, ${y}`);
  plot(el, {
    ...daysLine(linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text })),
    marks: [dots({ x: [2 * DAY, 3 * DAY, 3 * DAY], y: [0.2, 0.4, 0.8], r: [4, 4, 4], color: RED })],
  });
  const sender = host();
  plot(sender, daysLine(linked(link, { snap: toDay })));
  hover(sender, 32, 50);
  expect([tipOf(el)(), text.mock.lastCall?.slice(1, 3)]).toEqual([true, [3 * DAY, 0.4]]);
  hover(sender, 52, 50);
  expect(tipOf(el)()).toBe(false);
});

test('a candlestick receiver in mode nearest shows the candle of the key', () => {
  const link = sync();
  const el = host();
  const text = vi.fn((_l: string, x: number) => `${x / DAY}`);
  const at = [0.3, 0.6];
  plot(el, {
    ...daysLine(linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text })),
    marks: [candlestick({ x: [2 * DAY, 3 * DAY], open: at, high: at, low: at, close: at, color: RED })],
  });
  const sender = host();
  plot(sender, daysLine(linked(link, { snap: toDay })));
  hover(sender, 32, 50);
  expect([tipOf(el)(), text.mock.lastCall?.[1]]).toEqual([true, 3 * DAY]);
  hover(sender, 42, 50);
  expect(tipOf(el)()).toBe(false);
});

test("a sender in mode 'nearest' sends its hit's own key, not its snap's", () => {
  const link = sync();
  const got = sentOn(link);
  const el = host();
  plot(el, {
    ...daysLine(linked(link, { mode: 'nearest', snap: toDay })),
    marks: [dots({ x: [3.4 * DAY], y: [0.5], r: [4], color: RED })],
  });
  hover(el, 34, 50);
  expect(got).toEqual([{ x: 3.4 * DAY, key: 3.4 * DAY }]);
});

test('a row at x = 5 is one key on a linear x and on a log x of base 10 or 2, sent either way, where 10 ** Math.log10(5) is not 5', () => {
  const link = sync();
  const got = sentOn(link);
  const at = (x: Options['x'], xs: number[]) => {
    const el = host();
    const text = vi.fn(() => 'here');
    plot(el, {
      ...frame,
      x,
      marks: [dots({ x: xs, y: xs.map(() => 0.5), r: xs.map(() => 4), color: RED })],
      use: [linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text })],
    });
    return { el, shown: () => tipOf(el)() };
  };
  const ten = log({ label: '', base: 10, domain: [1, 100] });
  const two = log({ label: '', base: 2, domain: [1, 100] });
  const plain = at(frame.x, [5]);
  const tens = at(ten, ten.col([0, 5]));
  const twos = at(two, two.col([5]));
  hover(plain.el, 50, 50);
  expect([tens.shown(), twos.shown()]).toEqual([true, true]);
  leave(plain.el);
  hover(tens.el, (100 * Math.log10(5)) / 2, 50);
  expect([plain.shown(), twos.shown()]).toEqual([true, true]);
  leave(tens.el);
  hover(twos.el, (100 * Math.log2(5)) / Math.log2(100), 50);
  expect([plain.shown(), tens.shown()]).toEqual([true, true]);
  leave(twos.el);
  expect(got.filter(Boolean).map(m => (m as { key: number }).key)).toEqual([5, 5, 5]);
});

test('a row at x = 100 / 3 is one key on a linear x and on a log x, where a shorter number has the same logarithm', () => {
  const link = sync();
  const got = sentOn(link);
  const v = 100 / 3;
  const at = (x: Options['x'], xs: ArrayLike<number>) => {
    const el = host();
    plot(el, {
      ...frame,
      x,
      marks: [dots({ x: xs, y: [0.5], r: [4], color: RED })],
      use: [linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'here' })],
    });
    return { el, shown: () => tipOf(el)() };
  };
  const ten = log({ label: '', base: 10, domain: [1, 100] });
  const plain = at({ label: '', domain: [0, 100] }, [v]);
  const tens = at(ten, ten.col(new Float64Array([v])));
  hover(plain.el, v, 50);
  expect(tens.shown()).toBe(true);
  leave(plain.el);
  hover(tens.el, (100 * Math.log10(v)) / 2, 50);
  expect(plain.shown()).toBe(true);
  leave(tens.el);
  expect(got.filter(Boolean).map(m => (m as { key: number }).key)).toEqual([v, v]);
});

const logLinked = (link = sync()) => {
  const got = sentOn(link);
  const at = (x: Options['x'], xs: ArrayLike<number>) => {
    const el = host();
    plot(el, {
      ...frame,
      x,
      marks: [dots({ x: xs, y: [0.5], r: [4], color: RED })],
      use: [linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'here' })],
    });
    return { el, shown: () => tipOf(el)() };
  };
  const keys = () => got.filter(Boolean).map(m => (m as { key: number }).key);
  return { at, keys };
};

test.each([
  ['no by', undefined, 5, [5, 5]],
  ['by x => x', (x: number) => x, 5, [5, 5]],
  ['by Math.floor', Math.floor, 8, [8, 8]],
])(
  'a log place made with to(), not col(), is one key with a linear row, sent either way, %s',
  (_, by, v, sent) => {
    const { at, keys } = logLinked(sync(by && { by }));
    const ten = log({ label: '', base: 10, domain: [1, 100] });
    const plain = at({ domain: [0, 10], label: '' }, [v]);
    const tens = at(ten, [ten.to(v, ten)]);
    hover(plain.el, v * 10, 50);
    expect(tens.shown()).toBe(true);
    leave(plain.el);
    hover(tens.el, (100 * Math.log10(v)) / 2, 50);
    expect(plain.shown()).toBe(true);
    leave(tens.el);
    expect(keys()).toEqual(sent);
  },
);

test.each([
  ['100 / 3', 100 / 3, 33.33333333333334],
  ['435', 435, 435],
])(
  'with no by, a linear row at %s finds a log place made with to() or col() by its place, and a negative one finds none',
  (_, v, shortest) => {
    const { at, keys } = logLinked();
    const ten = () => log({ label: '', base: 10, domain: [1, 1000] });
    const [a, b] = [ten(), ten()];
    const made = at(a, [a.to(v, a)]);
    const given = at(b, b.col([v]));
    const plain = at({ domain: [-1000, 1000], label: '' }, [v]);
    const negative = at({ domain: [-1000, 1000], label: '' }, [-v]);
    const px = (100 * Math.log10(v)) / 3;
    hover(plain.el, 50 + v / 20, 50);
    expect([made.shown(), given.shown()]).toEqual([true, true]);
    leave(plain.el);
    hover(negative.el, 50 - v / 20, 50);
    expect([made.shown(), given.shown()]).toEqual([false, false]);
    leave(negative.el);
    hover(given.el, px, 50);
    expect([plain.shown(), made.shown()]).toEqual([true, true]);
    leave(given.el);
    // A place made with to() sends the shortest number landing there, which a linear row at 100 / 3 is not.
    hover(made.el, px, 50);
    expect([plain.shown(), given.shown()]).toEqual([v === shortest, true]);
    leave(made.el);
    expect(keys()).toEqual([v, -v, v, shortest]);
  },
);

test('with no by, a log receiver indexes its rows without searching a number for each', () => {
  const link = sync();
  const ten = log({ label: '', base: 10, domain: [1, 1000] });
  const xs = Float64Array.from({ length: 1000 }, (_, i) => ten.to(1 + i / 3, ten));
  const el = host();
  plot(el, {
    ...frame,
    x: ten,
    marks: [dots({ x: xs, y: xs.map(() => 0.5), r: xs.map(() => 4), color: RED })],
    use: [linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'here' })],
  });
  const sender = logLinked(link).at({ domain: [0, 1000], label: '' }, [1 + 1 / 3]);
  const to = vi.spyOn(ten, 'to');
  hover(sender.el, (1 + 1 / 3) / 10, 50);
  expect(tipOf(el)()).toBe(true);
  expect(to.mock.calls.length).toBeLessThan(10);
});

test('a key made by by() finds no log place by its value, and a by is never given its own key', () => {
  const plainAt = (at: ReturnType<typeof logLinked>['at']) => at({ domain: [0, 20], label: '' }, [10]);
  const ten = () => log({ label: '', base: 10, domain: [1, 100] });
  const decade = logLinked(sync({ by: x => Math.floor(Math.log10(x)) }));
  const sender = plainAt(decade.at);
  const a = ten();
  const b = ten();
  const two = decade.at(a, a.col([2]));
  const twenty = decade.at(b, b.col([20]));
  hover(sender.el, 50, 50);
  expect([two.shown(), twenty.shown()]).toEqual([false, true]);
  leave(sender.el);
  expect(decade.keys()).toEqual([1]);
  const floor = logLinked(sync({ by: Math.floor }));
  const eight = floor.at({ domain: [0, 20], label: '' }, [8]);
  const c = ten();
  const seven = floor.at(c, c.col([7.5]));
  hover(eight.el, 40, 50);
  expect(seven.shown()).toBe(false);
  leave(eight.el);
  expect(floor.keys()).toEqual([8]);
  const raw = logLinked(
    sync({
      by: x => {
        if (x >= 1000) throw new Error('given its own key');
        return x * 1000;
      },
    }),
  );
  const from = raw.at(frame.x, [5]);
  const into = raw.at(frame.x, [5]);
  hover(from.el, 50, 50);
  expect(into.shown()).toBe(true);
  expect(raw.keys()).toEqual([5000]);
});

test("a log column whose source given col() was refilled since keys its rows by their places, not the source's new values", () => {
  const { at, keys } = logLinked();
  const ten = log({ label: '', base: 10, domain: [1, 100] });
  const scratch = new Float64Array([5]);
  const plain = at(frame.x, [5]);
  const tens = at(ten, ten.col(scratch));
  scratch[0] = 7;
  ten.col(scratch);
  hover(plain.el, 50, 50);
  expect(tens.shown()).toBe(true);
  leave(plain.el);
  hover(tens.el, (100 * Math.log10(5)) / 2, 50);
  expect(plain.shown()).toBe(true);
  leave(tens.el);
  expect(keys()).toEqual([5, 5]);
});

test('of many rows of one key, repeated places among them, the one nearest the x sent is shown', () => {
  const link = sync({ by: () => 0 });
  const el = host();
  const text = vi.fn((_l: string, x: number) => `${x / DAY}`);
  const xs = [2, 2, 3, 3, 4, 3, 2, 4].map(d => d * DAY);
  plot(el, {
    ...daysLine(linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text })),
    marks: [dots({ x: xs, y: xs.map(() => 0.5), r: xs.map(() => 4), color: RED })],
  });
  const sender = host();
  plot(sender, daysLine(linked(link, { snap: toDay })));
  for (const d of [3, 2, 4]) {
    hover(sender, d * 10, 50);
    expect([tipOf(el)(), text.mock.lastCall?.[1]]).toEqual([true, d * DAY]);
  }
});

test.each([
  ['its own options', true],
  ['options of its own', false],
])(
  "core linked() in mode 'nearest' beside a nearest tooltip given %s sends the row the tooltip's reach finds",
  (_, shared) => {
    for (const [reach, near, far] of [
      [5, 3, 10],
      [40, 30, 45],
    ]) {
      const link = sync();
      const got = sentOn(link);
      const el = host();
      const tip = { mode: 'nearest' as const, text: () => 'here', reach };
      plot(el, {
        ...frame,
        marks: [dots({ x: [5], y: [0.5], r: [2], color: RED })],
        use: [tooltip(tip), linked(link, shared ? tip : { mode: 'nearest' })],
      });
      hover(el, 50 + far!, 50);
      expect(got).toEqual([]);
      hover(el, 50 + near!, 50);
      expect(got).toEqual([{ x: 5, key: 5 }]);
    }
  },
);

test('a scatter receiver in mode nearest shows the drawn dot of the key when the first at it is outside the view', () => {
  const link = sync();
  const el = host();
  const text = vi.fn((_l: string, x: number, y: number) => `${x / DAY}, ${y}`);
  plot(el, {
    ...daysLine(linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text })),
    marks: [dots({ x: [2 * DAY, 2 * DAY], y: [5, 0.25], r: [4, 4], color: RED })],
  });
  const sender = host();
  plot(sender, daysLine(linked(link, { snap: toDay })));
  hover(sender, 22, 50);
  expect([tipOf(el)(), text.mock.lastCall?.slice(1, 3)]).toEqual([true, [2 * DAY, 0.25]]);
});

test('a key heard with no x shows the first row of that key, in the order of the data', () => {
  const link = sync({ by: () => 0 });
  const el = host();
  const text = vi.fn((_l: string, x: number) => `${x / DAY}`);
  plot(el, {
    ...daysLine(linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text })),
    marks: [dots({ x: [3 * DAY, 1 * DAY, 2 * DAY], y: [0.5, 0.5, 0.5], r: [4, 4, 4], color: RED })],
  });
  const sender = bandBars(link, ['a', 'b', 'c'], [DAY, 2 * DAY, 3 * DAY]);
  hover(sender, 17, 90);
  expect([tipOf(el)(), text.mock.lastCall?.[1]]).toEqual([true, 3 * DAY]);
});

const dodgedPair = (...use: Feature[]) => {
  const el = host();
  const one = (color: string, label: string) => bar({ x: [2], y: [0.5], dodge: 'd', color, label });
  plot(el, { ...frame, marks: [one(RED, 'a'), one(BLUE, 'b')], use });
  return el;
};

test("a dodged bar on a continuous x sends its category as the key in mode 'nearest', hovered or stepped by the keys, and a twin or a line shows it", async () => {
  const link = sync();
  const got = sentOn(link);
  const sender = dodgedPair(linked(link, { mode: 'nearest' }), a11y(nearText));
  const title = vi.fn((x: number) => `${x}`);
  const twin = dodgedPair(linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'bar' }));
  const lined = host();
  plot(lined, {
    ...frame,
    marks: [line({ x: [1, 2, 3], y: [0.5, 0.5, 0.5], color: RED })],
    use: [linked(link), tooltip({ mode: 'x', title, value: y => `${y}` })],
  });
  for (const x of [18, 22]) {
    hover(sender, x, 80);
    expect([got.at(-1), tipOf(twin)(), tipOf(lined)(), title.mock.lastCall?.[0]]).toEqual([
      { x: 2, key: 2 },
      true,
      true,
      2,
    ]);
    leave(sender);
  }
  groupOf(sender).focus();
  await keys('{ArrowRight}');
  expect([got.at(-1), tipOf(twin)()]).toEqual([{ x: 2, key: 2 }, true]);
  await keys('{ArrowDown}');
  expect([said(sender)[0], got.at(-1), tipOf(lined)()]).toEqual(['b', { x: 2, key: 2 }, true]);
});

test('dodged bars stepped by the keys send their category where it repeats in a mark or sits closer than their width', async () => {
  const link = sync();
  const got = sentOn(link);
  const el = host();
  const one = (color: string, label: string) =>
    bar({ x: [1, 1.5, 1.5], y: [0.5, 0.5, 0.5], dodge: 'd', color, label });
  plot(el, {
    ...frame,
    marks: [one(RED, 'a'), one(BLUE, 'b')],
    use: [linked(link, { mode: 'nearest' }), a11y(nearText)],
  });
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}', '{ArrowRight}');
  expect(got).toEqual([
    { x: 1, key: 1 },
    { x: 1.5, key: 1.5 },
  ]);
});

test("bars out of x order resolve every row by its own x: a hover, a keyboard step in mode 'nearest', a receiver's overlapping bars and its mode 'x' tooltip", async () => {
  const link = sync();
  const got = sentOn(link);
  const outOfOrder = (...use: Feature[]) => {
    const el = host();
    const marks = [bar({ x1: [1.6, 0.6], x2: [2.4, 1.4], y1: [0, 0], y2: [0.5, 0.5], color: RED })];
    plot(el, { ...frame, marks, use });
    return el;
  };
  const hovered = outOfOrder(
    linked(link, { mode: 'nearest' }),
    tooltip({ mode: 'nearest', text: () => 'bar' }),
  );
  const stepped = outOfOrder(linked(link), a11y(nearText));
  // The interval of the row centred at 2.5 holds 2 too, and starts later.
  const overlapping = (...use: Feature[]) => {
    const el = host();
    const marks = [bar({ x1: [1.5, 1], x2: [3.5, 3], y1: [0, 0], y2: [0.3, 0.8], color: RED, label: 'a' })];
    plot(el, { ...frame, marks, use: [linked(link, { mode: 'nearest' }), ...use] });
    return el;
  };
  const text = vi.fn((_l: string, x: number) => `${x}`);
  const near = overlapping(tooltip({ mode: 'nearest', text }));
  const title = vi.fn((x: number) => `${x}`);
  const value = vi.fn((y: number) => `${y}`);
  const along = overlapping(tooltip({ mode: 'x', title, value }));
  const shown = () => [
    tipOf(near)(),
    text.mock.lastCall?.[1],
    tipOf(along)(),
    title.mock.lastCall?.[0],
    value.mock.lastCall?.[0],
  ];
  hover(hovered, 20, 80);
  expect([got.at(-1), ...shown()]).toEqual([{ x: 2, key: 2 }, true, 2, true, 2, 0.8]);
  leave(hovered);
  text.mockClear();
  title.mockClear();
  value.mockClear();
  groupOf(stepped).focus();
  await keys('{ArrowRight}');
  expect([said(stepped), got.at(-1), ...shown()]).toEqual([
    [' 2 0.5 row 0'],
    { x: 2, key: 2 },
    true,
    2,
    true,
    2,
    0.8,
  ]);
  await keys('{ArrowRight}');
  expect([said(stepped), got.at(-1), tipOf(near)(), tipOf(along)()]).toEqual([
    [' 1 0.5 row 1'],
    { x: 1, key: 1 },
    false,
    false,
  ]);
});

test('a key heard with no x shows the first continuous bar of that key in the order of the data, not of x', () => {
  const link = sync({ by: () => 0 });
  const el = host();
  const text = vi.fn((_l: string, x: number) => `${x}`);
  plot(el, {
    ...frame,
    marks: [bar({ x1: [2.6, 0.6], x2: [3.4, 1.4], y1: [0, 0], y2: [0.5, 0.5], color: RED })],
    use: [linked(link, { mode: 'nearest' }), tooltip({ mode: 'nearest', text })],
  });
  const sender = bandBars(link, ['a', 'b', 'c'], [1, 2, 3]);
  hover(sender, 17, 90);
  expect([tipOf(el)(), text.mock.lastCall?.[1]]).toEqual([true, 3]);
});

test('linked() throws for a by, which goes on sync()', () => {
  expect(() => linked('a', { by: (k: number) => k } as never)).toThrow(
    new Error('linked: by is an option of sync(), not of linked()'),
  );
  expect(() => linked(sync({ by: k => k }))).not.toThrow();
});

test('a string finds a link another copy of swiftplot put on the page under the shared key', () => {
  const key = 'linked: another copy';
  const theirs = sync();
  const heard = vi.fn();
  const shared = ((globalThis as { [SHARED]?: Map<string, Link> })[SHARED] ??= new Map());
  shared.set(key, theirs);
  onTestFinished(() => void shared.delete(key));
  theirs.join(heard);
  const a = linkedDays(key);
  hover(a.el, 30, 50);
  expect(heard.mock.lastCall).toEqual([{ x: expect.closeTo(3 * DAY) }]);
  leave(a.el);
  expect(heard.mock.lastCall).toEqual([null]);
  theirs.send(heard, { x: 6 * DAY });
  expect(shownAt(a.el)).toBe('60px');
});

test('a chart in another window shares its pointer through a link object', async () => {
  const link = sync();
  const a = linkedDays(link);
  const { el } = await framed();
  const other = plot(el, daysOf(link));
  hover(a.el, 30, 50);
  expect(shownAt(el)).toBe('30px');
  leave(a.el);
  expect(shownAt(el)).toBeNull();
  other.destroy();
  hover(a.el, 30, 50);
  expect(shownAt(a.el)).toBe('30px');
});

test('charts made, destroyed and made again with the same linked() features, as StrictMode does, join one new link by the string', () => {
  const key = 'linked: StrictMode';
  const [ea, eb] = [host(), host()];
  const [oa, ob] = [daysOf(key), daysOf(key)];
  plot(ea, oa).destroy();
  plot(eb, ob).destroy();
  expect(links()?.has(key)).toBe(false);
  const [a, b] = [plot(ea, oa), plot(eb, ob)];
  hover(ea, 30, 50);
  expect(shownAt(eb)).toBe('30px');
  a.destroy();
  expect(shownAt(eb)).toBeNull();
  b.destroy();
  expect(links()?.has(key)).toBe(false);
});

test("the app's pointer moved after the mouse went onto a legend entry leaves the entry's highlight", () => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: twoLines(),
    use: [legend(), hoverFocus(), xTip(), grab(c => (internals = c))],
  });
  chart.update({ pointer: { x: 3 } });
  const b = entriesOf(el)[1]!;
  b.dispatchEvent(new PointerEvent('pointermove', middleOf(b)));
  chart.update({ pointer: { x: 4 } });
  expect(pixel(el, 50, internals.yPx(0.25))[3]).toBeLessThan(100);
  expect(pixel(el, 50, internals.yPx(0.75))[3]).toBe(255);
});

test("a finger lifted from a legend entry that does not toggle shows the app's pointer again", () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: twoLines(),
    use: [legend({ toggle: false }), xTip(), crosshair()],
  });
  const root = el.firstElementChild as HTMLElement;
  chart.update({ pointer: { x: 3 } });
  touch(entriesOf(el)[0]!);
  expect(crossOf(el).style.display).toBe('');
  expect(root.innerText).toContain('x=3');
});

test("once the user's pointer leaves or lifts, a tip it shows is held and anything else gives way to the app's pointer", async () => {
  const modes = [
    {
      tip: tooltip({ mode: 'nearest', text: (label, x) => `${label} at ${x}` }),
      app: [{ x: 8, y: 0.5 }, { x: 2, y: 0.5 }, 'A at 8', 'A at 2'],
      own: 'A at 5',
      bare: (c: Internals) => [c.xPx(5), c.yPx(0.95)] as const,
    },
    {
      tip: xTip(),
      app: [{ x: 8 }, { x: 2 }, 'x=8', 'x=2'],
      own: 'x=5',
      bare: (c: Internals) => [c.margin().left / 2, c.yPx(0.5)] as const,
    },
  ] as const;
  for (const { tip, app, own, bare: bareOf } of modes) {
    const el = host();
    let internals!: Internals;
    const chart = plot(el, {
      ...frame,
      margin: { top: 0, right: 0, bottom: 0, left: 20 },
      marks: [
        dots({ x: [2, 5, 8], y: [0.5, 0.5, 0.5], r: [3, 3, 3], color: RED, label: 'A' }),
        ...twoLines(),
      ],
      use: [legend({ toggle: false }), tip, zoom(), grab(c => (internals = c))],
    });
    const mark = [internals.xPx(5), internals.yPx(0.5)] as const;
    const bare = bareOf(internals);
    const root = el.firstElementChild as HTMLElement;
    const [first, second, firstText, secondText] = app;
    const showsApp = () => {
      expect(root.innerText).toContain(firstText);
      chart.update({ pointer: second });
      expect(root.innerText).toContain(secondText);
      chart.update({ pointer: first });
    };
    const finger = (x: number, y: number) => {
      const { clientX, clientY } = at(el, x, y);
      touch(root, clientX, clientY);
    };
    chart.update({ pointer: first });

    hover(el, mark[0], mark[1]);
    expect(root.innerText).toContain(own);
    leave(el);
    showsApp();

    press(el, 'pointerdown', mark[0], mark[1], { pointerType: 'touch' });
    expect(root.innerText).toContain(own);
    press(el, 'pointercancel', mark[0], mark[1], { pointerType: 'touch' });
    showsApp();

    finger(mark[0], mark[1]);
    expect(root.innerText).toContain(own);
    chart.update({ pointer: second });
    expect(root.innerText).toContain(own);
    expect(root.innerText).not.toContain(secondText);
    chart.update({ pointer: first, dim: 0.5 });
    showsApp();

    finger(bare[0], bare[1]);
    showsApp();

    touch(entriesOf(el)[0]!);
    showsApp();

    const settled = async () => {
      await new Promise(r => setTimeout(r, 0));
      showsApp();
    };
    drag(el, [mark[0], mark[1]], [mark[0] + 20, mark[1]]);
    leave(el);
    await settled();

    pinch(el, [mark[0] - 10, mark[1]], [mark[0] + 10, mark[1]], [mark[0] - 5, mark[1]], [...mark]);
    root.dispatchEvent(
      new PointerEvent('pointerleave', { ...at(el, mark[0], mark[1]), pointerType: 'touch' }),
    );
    await settled();
  }
});

test('a tip held by a tap survives updates of the pointer or callbacks alone, and is let go by any other', () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [tooltip({ mode: 'nearest', text: (label, x, y) => `${label} at ${x}, ${y}` })],
  });
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  const tap = () => touch(root, box.left + 55, box.top + 52);
  tap();
  chart.update({ pointer: null });
  chart.update({ onViewChange: vi.fn() });
  expect(root.innerText).toContain('A at 5, 0.5');
  chart.update({});
  expect(root.innerText).not.toContain('A at');
  tap();
  expect(root.innerText).toContain('A at 5, 0.5');
  chart.update({ pointer: null, dim: 0.5 });
  expect(root.innerText).not.toContain('A at');
});

const pinned = (tip: 'nearest' | 'x', options: Partial<Options> = {}, before: Feature[] = []) => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    margin: { top: 0, right: 0, bottom: 0, left: 20 },
    marks: [
      dots({ x: [2], y: [0.5], r: [3], color: RED, label: 'A' }),
      dots({ x: [8], y: [0.5], r: [3], color: RED, label: 'B' }),
    ],
    ...options,
    use: [
      ...before,
      hoverFocus({ mode: tip }),
      tip === 'x' ? xTip() : tooltip({ mode: 'nearest', text: (label, x) => `${label} at ${x}` }),
      grab(c => (internals = c)),
      ...(options.use ?? []),
    ],
  });
  const spot = (x: number) => [internals.xPx(x), internals.yPx(0.5)] as const;
  const [a, b, bare] = [spot(2), spot(8), [10, 95] as const];
  const [first, second] = tip === 'x' ? ['x=2', 'x=8'] : ['A at 2', 'B at 8'];
  const root = el.firstElementChild as HTMLElement;
  const shows = (text: string) => {
    expect(root.innerText).toContain(text);
    expect(root.innerText).not.toContain(text === first ? second : first);
  };
  const shown = tipOf(el);
  return { el, chart, root, internals, a, b, bare, first, second, shows, shown };
};

test.each(['nearest', 'x'] as const)(
  'the %s tooltip clicked open stays as the mouse moves, until a click elsewhere, a press off the chart or Escape',
  tip => {
    const { el, a, b, bare, first, second, shows, shown } = pinned(tip, { use: [legend({ toggle: false })] });
    hover(el, ...a);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    shows(first);
    click(el, ...a);
    hover(el, ...b);
    shows(first);
    entriesOf(el)[1]!.dispatchEvent(new PointerEvent('pointermove', middleOf(entriesOf(el)[1]!)));
    press(el, 'pointerup', ...b);
    leave(el);
    shows(first);

    hover(el, ...b);
    click(el, ...b);
    hover(el, ...a);
    shows(second);

    click(el, ...bare);
    expect(shown()).toBe(false);
    hover(el, ...a);
    shows(first);

    click(el, ...a);
    host().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
    expect(shown()).toBe(false);
    hover(el, ...b);
    shows(second);

    click(el, ...b);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(shown()).toBe(false);
    hover(el, ...a);
    shows(first);
  },
);

test('a pinned tip keeps its focus: a legend entry pointed at takes it, the plot gives it back, and an update there leaves it', () => {
  const { el, chart, internals, a, b, shows, shown } = pinned('nearest', {
    dim: 0.3,
    use: [legend({ toggle: false })],
  });
  const focus = vi.spyOn(internals, 'focus');
  hover(el, ...a);
  click(el, ...a);
  const entry = entriesOf(el)[1]!;
  entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
  expect(focus.mock.lastCall?.[0]).toBe('B');
  hover(el, ...b);
  expect(focus.mock.lastCall?.[0]).toBe('A');
  shows('A at 2');
  entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
  chart.update({ pointer: null });
  chart.update({ onViewChange: vi.fn() });
  expect([shown(), focus.mock.lastCall?.[0]]).toEqual([true, 'B']);
  chart.update({ dim: 0.2 });
  expect([shown(), focus.mock.lastCall?.[0]]).toEqual([false, 'B']);
});

test('a clicked tip stays on its point when the page scrolls under the mouse', () => {
  const { el, a, b, shows } = pinned('nearest');
  hover(el, ...a);
  click(el, ...a);
  el.style.marginTop = '40px';
  hover(el, ...b);
  shows('A at 2');
});

test('Escape lets a clicked tip go and leaves the legend its focus and the app no pointer over the user', () => {
  const { el, internals, a, shown } = pinned('nearest', {
    dim: 0.3,
    pointer: { x: 8, y: 0.5 },
    use: [legend({ toggle: false })],
  });
  const focus = vi.spyOn(internals, 'focus');
  hover(el, ...a);
  click(el, ...a);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(shown()).toBe(false);

  click(el, ...a);
  const entry = entriesOf(el)[1]!;
  entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect([shown(), focus.mock.lastCall?.[0]]).toEqual([false, 'B']);
});

test.each([
  ['a pan', [zoom()], {}],
  ['a shift pan', [zoom({ drag: 'shift' })], { shiftKey: true }],
  ['a brush', [brush()], {}],
  ['a brush that zooms', [brush({ zoom: true }), zoom()], {}],
] as const)('a click that ends %s pins no tip', async (_, use, init) => {
  const { el, a, bare, shown } = pinned('nearest', { use: [...use] });
  hover(el, ...a);
  drag(el, [...a], [a[0] + 20, a[1]], init);
  await new Promise(r => setTimeout(r, 0));
  hover(el, ...bare);
  expect(shown()).toBe(false);
});

test('a click on a legend entry pins no tip', () => {
  const { el, a, b, second, shows } = pinned('nearest', { use: [legend({ toggle: false })] });
  hover(el, ...a);
  const entry = entriesOf(el)[0]!;
  for (const type of ['pointerdown', 'pointerup', 'click'])
    entry.dispatchEvent(new PointerEvent(type, middleOf(entry)));
  hover(el, ...b);
  shows(second);
});

test.each([false, true])(
  'onClick gets the click that pins the tip, and an update it makes keeps the pin (listed before the tooltip: %s)',
  before => {
    let chart!: ReturnType<typeof plot>;
    const onClick = vi.fn<Parameters<typeof onClickOf>[0]>(() => chart.update({ dim: 0.5 }));
    const made = before
      ? pinned('nearest', {}, [onClickOf(onClick)])
      : pinned('nearest', { use: [onClickOf(onClick)] });
    chart = made.chart;
    const { el, a, b, first, shows } = made;
    hover(el, ...a);
    click(el, ...a);
    expect(onClick.mock.calls[0]![0]).toMatchObject({ x: 2, y: 0.5 });
    hover(el, ...b);
    shows(first);
  },
);

test('a clicked tip is let go by an update of the marks and not by one of the pointer, and goes with destroy()', () => {
  const { el, chart, root, a, b, first, second, shows, shown } = pinned('nearest');
  hover(el, ...a);
  click(el, ...a);
  chart.update({ pointer: null });
  hover(el, ...b);
  shows(first);
  chart.update({ marks: [dots({ x: [8], y: [0.5], r: [3], color: RED, label: 'B' })] });
  expect(shown()).toBe(false);
  hover(el, ...b);
  shows(second);
  click(el, ...b);
  chart.destroy();
  expect(root.isConnected).toBe(false);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
});

test("selected draws its rows at full strength with an outline in the theme's text and every other row at dim", () => {
  const { el, chart } = windowed({ dim: 0.3, marks: twoBars(), selected: [{ id: 'a', rows: [2] }] });
  const alpha = (x: number) => pixel(el, x, 75)[3]!;
  expect(pixel(el, 45, 75)).toEqual(RED_PIXEL);
  expect(pixel(el, 40, 75)).toEqual(INK);
  expect([5, 25, 65, 85].map(alpha).every(a => a > 60 && a < 100)).toBe(true);
  chart.update({ selected: null });
  expect([5, 25, 45, 65, 85].map(x => pixel(el, x, 75))).toEqual(Array(5).fill(RED_PIXEL));
  expect(pixel(el, 40, 75)).toEqual(RED_PIXEL);
});

test('a selected bar on WebGL is drawn at full strength inside an outline, and the rest at dim', () => {
  const n = 20_000;
  const [x1, x2] = [new Float64Array(n), new Float64Array(n).fill(1)];
  [x1[2], x2[2]] = [4, 5];
  const marks = [bar({ x1, x2, y: new Float64Array(n).fill(0.5), color: RED, label: 'a' })];
  const { el } = windowed({ dim: 0.3, marks, selected: [{ id: 'a', rows: [2] }] });
  expect([pixel(el, 45, 75, 1), pixel(el, 40, 75, 1)]).toEqual([RED_PIXEL, INK]);
  expect(pixel(el, 5, 75, 1)[3]).toBeLessThan(100);
});

test.each([
  ['canvas', 5, 0],
  ['WebGL', 30_000, 1],
])(
  'selected dots on the %s are drawn over the rest at full strength; an unknown id or a row past the end changes nothing',
  (_, n, nth) => {
    const x = new Float64Array(n).fill(5);
    [x[1], x[3]] = [2, 8];
    const dotsA = dots({
      x,
      y: new Float64Array(n).fill(0.55),
      r: new Float64Array(n).fill(3),
      color: RED,
      label: 'A',
    });
    const dotB = dots({ x: [8], y: [0.55], r: [3], color: BLUE, label: 'B' });
    const { el, chart } = windowed({ dim: 0.3, marks: [dotsA, dotB], selected: [{ id: 'A', rows: [1, 3] }] });
    expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
    expect([pixel(el, 20, 45, nth), pixel(el, 80, 45, nth)]).toEqual([RED_PIXEL, RED_PIXEL]);
    expect(pixel(el, 50, 45, nth)[3]).toBeLessThan(100);
    chart.update({
      selected: [
        { id: 'zz', rows: [1] },
        { id: 'A', rows: [n, -1, 1.5] },
      ],
    });
    expect([pixel(el, 50, 45, nth), pixel(el, 20, 45, nth)]).toEqual([RED_PIXEL, RED_PIXEL]);
    expect(pixel(el, 80, 45, nth)).toEqual([0, 0, 255, 255]);
  },
);

test('selecting several rows of an area draws it whole once, not once per row', () => {
  const shade = (rows: number[]) => {
    const marks = [area({ x: [0, 5, 10], y: [1, 1, 1], color: RED, alpha: 0.5, label: 'L' })];
    return pixel(windowed({ dim: 0.3, marks, selected: [{ id: 'L', rows }] }).el, 50, 50);
  };
  expect(shade([0, 1, 2])).toEqual(shade([0]));
});

test.each([
  [
    'canvas',
    'an area',
    () => area({ x: [0, 5, 10], y: [1, 1, 1], color: RED, alpha: 0.5, label: 'L' }),
    0,
    50,
  ],
  [
    'WebGL',
    'error bars',
    () =>
      errorBars({
        x: padded(5),
        y1: padded(0.2),
        y2: padded(0.8),
        color: RED,
        alpha: 0.5,
        width: 2,
        label: 'L',
      }),
    1,
    30,
  ],
])('on the %s %s both focused and selected is drawn once, as when only focused', (_, _what, mark, nth, y) => {
  const shade = (selected?: Options['selected']) =>
    pixel(windowed({ dim: 0.3, focused: 'L', marks: [mark()], selected }).el, 50, y, nth);
  expect(shade()[3]).toBeGreaterThan(0);
  expect(shade([{ id: 'L', rows: [0] }])).toEqual(shade());
});

test.each([
  ['canvas', 1, 0],
  ['WebGL', 20_000, 1],
])(
  'on the %s a selected row keeps its outline on top whether its series is focused or dimmed',
  (_, n, nth) => {
    const series = (label: string, color: string, row: [number, number], rest: [number, number]) => {
      const [x1, x2] = [new Float64Array(n).fill(rest[0]), new Float64Array(n).fill(rest[1])];
      [x1[0], x2[0]] = row;
      return bar({ x1, x2, y: new Float64Array(n).fill(0.5), color, label });
    };
    const marks = [series('a', RED, [4, 5], [0, 1]), series('b', BLUE, [3, 6], [8, 9])];
    const { el, chart } = windowed({ dim: 0.3, focused: 'b', marks, selected: [{ id: 'a', rows: [0] }] });
    expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
    expect([pixel(el, 40, 75, nth), pixel(el, 45, 75, nth)]).toEqual([INK, RED_PIXEL]);
    chart.update({ focused: 'a' });
    expect([pixel(el, 40, 75, nth), pixel(el, 45, 75, nth)]).toEqual([INK, RED_PIXEL]);
    chart.update({ selected: [{ id: 'b', rows: [0] }] });
    expect([pixel(el, 30, 75, nth), pixel(el, 45, 75, nth)]).toEqual([INK, BLUE_PIXEL]);
  },
);

test('a translucent selected dot on WebGL keeps its colour inside the outline', () => {
  const n = 30_000;
  const marks = [
    dots({
      x: new Float64Array(n).fill(2),
      y: new Float64Array(n).fill(0.55),
      r: new Float64Array(n).fill(3),
      color: RED,
      alpha: 0.4,
      label: 'A',
    }),
  ];
  const { el } = windowed({ dim: 0.3, marks, selected: [{ id: 'A', rows: [0] }] });
  const [red, green] = pixel(el, 20, 45, 1);
  expect(red).toBeGreaterThan(200);
  expect(green).toBeLessThan(10);
});

test('a hovered mark focuses over a selection, leaving shows it again, and update({ selected }) only repaints', () => {
  const [onViewChange, onHiddenChange, onPointerChange] = [vi.fn(), vi.fn(), vi.fn()];
  const marks = twoBars();
  const { el, chart, whys } = windowed({
    dim: 0.3,
    marks,
    selected: [{ id: 'a', rows: [2] }],
    onViewChange,
    onHiddenChange,
    use: [
      onPointerChangeOf(onPointerChange),
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: label => label }),
    ],
  });
  const alphas = () => [5, 45, 65, 85].map(x => pixel(el, x, 75)[3]! > 200);
  hover(el, 65, 75);
  expect(alphas()).toEqual([false, false, true, true]);
  leave(el);
  expect(alphas()).toEqual([false, true, false, false]);
  onPointerChange.mockClear();
  const prepare = marks.map(k => vi.spyOn(k, 'prepare'));
  whys.length = 0;
  chart.update({ selected: [{ id: 'b', rows: [0] }] });
  expect(alphas()).toEqual([false, false, true, false]);
  expect(whys).toEqual(['focus']);
  for (const p of prepare) expect(p).not.toHaveBeenCalled();
  for (const f of [onViewChange, onHiddenChange, onPointerChange]) expect(f).not.toHaveBeenCalled();
});

test('at the default dim a hovered bar hides the outline of a selected one until the pointer leaves', () => {
  const { el } = windowed({
    marks: twoBars(),
    selected: [{ id: 'a', rows: [2] }],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(pixel(el, 40, 75)).toEqual(INK);
  hover(el, 65, 75);
  expect(pixel(el, 40, 75)).toEqual(RED_PIXEL);
  leave(el);
  expect(pixel(el, 40, 75)).toEqual(INK);
});

test("with onClick the root's cursor is a pointer over a dot or bar within reach and the default elsewhere; without, it never changes", () => {
  const { el, chart, block } = clickable();
  const root = el.firstElementChild as HTMLElement;
  const cursorAt = (x: number, y: number) => (hover(el, x, y), root.style.cursor);
  expect([cursorAt(75, 60), cursorAt(90, 30), cursorAt(25, 95), cursorAt(5, 60)]).toEqual([
    'pointer',
    '',
    'pointer',
    '',
  ]);
  hover(el, 75, 60);
  leave(el);
  expect(root.style.cursor).toBe('');
  hover(el, 75, 60);
  expect(root.style.cursor).toBe('pointer');
  chart.update({ marks: [block] });
  expect(root.style.cursor).toBe('');
  const plain = clickable({}, { click: false });
  hover(plain.el, 75, 60);
  hover(plain.el, 25, 95);
  expect((plain.el.firstElementChild as HTMLElement).style.cursor).toBe('');
});

test('onClick through mount() taken away and given back sets the cursor over a resting pointer at once, each time', () => {
  const onClick = vi.fn();
  const { el, m, root } = mounted({ onClick });
  hover(el, 75, 60);
  const cursors = [root.style.cursor];
  for (const next of [undefined, onClick, undefined, onClick, vi.fn()]) {
    m.update({ onClick: next });
    cursors.push(root.style.cursor);
  }
  expect(cursors).toEqual(['pointer', '', 'pointer', '', 'pointer', 'pointer']);
  m.update({ onClick: undefined, dim: 0.5 });
  expect(root.style.cursor).toBe('');
  m.update({ onClick, dim: 0.4 });
  expect(root.style.cursor).toBe('pointer');
  expect(onClick).not.toHaveBeenCalled();
});

test('the cursor follows what a resting pointer is over after hidden, view, a wheel zoom or a resize', async () => {
  const { el, chart } = clickable({ use: [zoom()] });
  const root = hover(el, 75, 60);
  chart.update({ hidden: ['A'] });
  expect(root.style.cursor).toBe('');
  chart.update({ hidden: [] });
  expect(root.style.cursor).toBe('pointer');
  chart.update({ view: { x: [4, 8] } });
  expect(root.style.cursor).toBe('');
  chart.update({ view: undefined });
  expect(root.style.cursor).toBe('pointer');
  wheel(el, 110, 60, -1000, { ctrlKey: true });
  await expect.poll(() => root.style.cursor).toBe('');

  const sized = clickable({ width: undefined, height: undefined });
  sized.el.style.cssText = 'width:120px;height:120px';
  await expect.poll(() => sized.internals.size().width).toBe(120);
  const resting = hover(sized.el, 75, 60);
  expect(resting.style.cursor).toBe('pointer');
  sized.el.style.width = '240px';
  await expect.poll(() => sized.internals.size().width).toBe(240);
  expect(resting.style.cursor).toBe('');
});

const bounds = (k: Mark) => {
  const { x1, x2, y1, y2 } = k.options as Record<string, ArrayLike<number> | undefined>;
  const all = (c?: ArrayLike<number>) => c && Array.from(c);
  return { x1: all(x1), x2: all(x2), y1: all(y1), y2: all(y2) };
};
const layer = (label: string, y: number[], options: Partial<Parameters<typeof area>[0]> = {}) =>
  area({ x: [0, 1, 2], y, stack: 'load', color: RED, label, ...options });

test('stacked areas are stacked over the shown ones in listed order, also when one is shown again', () => {
  const { internals } = windowed({
    marks: [layer('A', [1, 2, 3]), layer('B', [2, 2, 2]), layer('C', [3, 1, 1]), layer('D', [1, 1, 1])],
  });
  const drawn = () => internals.marks().map(k => ({ label: k.label, ...bounds(k) }));
  expect(drawn().map(k => k.y2)).toEqual([
    [1, 2, 3],
    [3, 4, 5],
    [6, 5, 6],
    [7, 6, 7],
  ]);
  internals.hide(['B']);
  const [a, c] = drawn();
  expect(c!.y1).toEqual(a!.y2);
  internals.hide(['A']);
  expect(drawn()[0]).toMatchObject({ label: 'B', y1: [0, 0, 0], y2: [2, 2, 2] });
  internals.hide([]);
  expect(drawn().map(k => [k.label, k.y1])).toEqual([
    ['A', [0, 0, 0]],
    ['B', [1, 2, 3]],
    ['C', [3, 4, 5]],
    ['D', [6, 5, 6]],
  ]);
});

test("the y extent follows the restacked top under the default fit and fit: 'window', the whole stack under fit: 'all'", () => {
  const marks = [layer('A', [1, 2, 3]), layer('B', [2, 2, 2]), layer('C', [3, 1, 1])];
  const fitted = (y: Axis, view?: Options['view']) => {
    const { internals } = windowed({ x: { domain: 'data', label: '' }, y, marks, view });
    internals.hide(['C']);
    return internals.view().y;
  };
  expect(fitted({ domain: 'data', label: '' })).toEqual([0, 5]);
  expect(fitted({ domain: 'data', label: '', fit: 'window' }, { x: [0, 1] })).toEqual([0, 4]);
  expect(fitted({ domain: 'data', label: '', fit: 'all' })).toEqual([0, 6]);

  const { internals } = windowed({
    y: { domain: 'data', label: '' },
    marks: [layer('A', [1, 1, 1]), layer('B', [-2, -2, -2]), layer('C', [1, 1, 1])],
  });
  expect(internals.view().y).toEqual([-2, 2]);
  internals.hide(['A']);
  expect(internals.view().y).toEqual([-2, 1]);
});

test('a stacked or dodged mark listed twice is laid out once per listing', () => {
  const a = area({ x: [0, 1], y: [1, 1], stack: 's', color: RED, label: 'A' });
  const b = area({ x: [0, 1], y: [2, 2], stack: 's', color: BLUE, label: 'B' });
  const { internals } = windowed({ y: { domain: 'data', label: '' }, marks: [a, b, a] });
  const layers = () => internals.marks().map(k => [bounds(k).y1, bounds(k).y2]);
  expect(layers()).toEqual([
    [
      [0, 0],
      [1, 1],
    ],
    [
      [1, 1],
      [3, 3],
    ],
    [
      [3, 3],
      [4, 4],
    ],
  ]);
  expect(internals.view().y).toEqual([0, 4]);
  internals.hide(['B']);
  expect(layers()).toEqual([
    [
      [0, 0],
      [1, 1],
    ],
    [
      [1, 1],
      [2, 2],
    ],
  ]);

  const d = bar({ x: [0], y: [1], dodge: 'd', color: RED });
  const slots = windowed({ x: { domain: [-0.5, 0.5], label: '' }, marks: [d, d] }).internals.marks();
  expect(slots.map(k => bounds(k).x1![0]!.toFixed(2))).toEqual(['-0.40', '0.00']);
});

test('hiding one of two dodged bar series gives the other the whole slot, centred on its category', () => {
  const series = (label: string, color: string) =>
    bar({ x: [0, 1, 2], y: [1, 1, 1], dodge: 'years', color, label });
  const { el, internals } = windowed({
    x: { domain: [-0.5, 2.5], label: '' },
    marks: [series('A', RED), series('B', BLUE)],
  });
  const slots = () =>
    internals
      .marks()
      .map(k => [k.label, ...[bounds(k).x1, bounds(k).x2].map(c => c!.map(v => +v.toFixed(2)))]);
  const both = [
    ['A', [-0.4, 0.6, 1.6], [0, 1, 2]],
    ['B', [0, 1, 2], [0.4, 1.4, 2.4]],
  ];
  expect(slots()).toEqual(both);
  internals.hide(['A']);
  expect(slots()).toEqual([['B', [-0.4, 0.6, 1.6], [0.4, 1.4, 2.4]]]);
  expect(pixel(el, 10, 50)).toEqual([0, 0, 255, 255]);
  internals.hide([]);
  expect(slots()).toEqual(both);
  expect(pixel(el, 10, 50)).toEqual(RED_PIXEL);
});

test('the x tooltip and onClick report a layer its own value, and the legend still lists a hidden layer', () => {
  const { el, internals } = windowed({
    x: { domain: [0, 2], label: '' },
    y: { domain: [0, 4], label: '' },
    marks: [layer('A', [1, 1, 1]), layer('B', [2, 2, 2])],
    use: [tooltip({ mode: 'x', title: () => 'at', value: String }), legend()],
  });
  hover(el, 50, 80);
  expect(tipLines(el)).toContain('B: 2');
  internals.hide(['A']);
  expect([...el.querySelectorAll('[role=button]')].map(s => s.textContent)).toEqual(['A', 'B']);

  const onClick = vi.fn();
  const top = bar({ x: [0], y: [2], stack: 's', color: BLUE, label: 'B' });
  const clicked = windowed({
    x: { domain: [-0.5, 0.5], label: '' },
    y: { domain: [0, 4], label: '' },
    marks: [bar({ x: [0], y: [1], stack: 's', color: RED, label: 'A' }), top],
    use: [onClickOf(onClick)],
  });
  click(clicked.el, 50, 50);
  expect(onClick.mock.calls[0]![0]).toMatchObject({ mark: top, row: 0, y: 3, value: 2 });
});

test('the nearest tooltip on a stacked bar sits at the top of the bar and names its own value', () => {
  const layers = ['A', 'B', 'C'].map(label => bar({ x: [0], y: [5], stack: 's', color: RED, label }));
  const { el, internals } = windowed({
    x: { domain: [-0.5, 0.5], label: '' },
    y: { domain: [0, 15], label: '' },
    marks: layers,
    use: [tooltip({ mode: 'nearest', text: (label, _, y) => `${label} ${y}` })],
  });
  const root = hover(el, 50, Math.round(internals.yPx(12.5)));
  const tip = [...root.querySelectorAll('div')].find(d => d.textContent === 'C 5')!;
  expect(tip.style.transform).toContain(`${internals.yPx(15) + 12}px`);
});

test('width is the share of x the dodged or stacked bars of one place take together', () => {
  for (const [way, left, right] of [
    [{ dodge: 'd' }, 45, 54],
    [{ stack: 's' }, 45, 54],
  ] as const) {
    const el = host();
    const one = (color: string) =>
      bar({ x: [5], y: [0.5], width: 1, color, ...way } as Parameters<typeof bar>[0]);
    plot(el, { ...frame, marks: [one(RED), one(BLUE)] });
    expect([pixel(el, 43, 95), pixel(el, 57, 95)].map(p => p[3])).toEqual([0, 0]);
    expect([pixel(el, left, 95), pixel(el, right, 95)].map(p => p[3])).toEqual([255, 255]);
  }
});

test('a bar given stack or dodge as undefined is drawn by its own bounds', () => {
  expect(bar({ x: [0], y: [1], color: RED, stack: undefined }).arrange).toBeUndefined();
  expect(bar({ x: [0], y: [1], color: RED, dodge: undefined }).arrange).toBeUndefined();
  expect(bounds(bar({ x1: [0], x2: [1], y: [1], color: RED, stack: undefined })).x2).toEqual([1]);
});

function rejectsArrangedBounds() {
  // @ts-expect-error a bar given x1 and x2 is not stacked
  bar({ x1: [0], x2: [1], y: [1], stack: 's', color: RED });
  // @ts-expect-error a bar given y1 and y2 is not dodged
  bar({ x: [0], y1: [0], y2: [1], dodge: 'd', color: RED });
}
void rejectsArrangedBounds;

const grouped = (label: string, v: number[], color: string, way: object, more: object = {}) =>
  bar({ x: [0, 1], y: v, color, label, ...way, ...more } as BarOptions);
const twoPlaces = (c?: number[]) => c?.map(v => +v.toFixed(2));
const GROUPED = {
  x: { domain: [-0.5, 1.5], label: '' },
  y: { domain: [-4, 4], label: '' },
} satisfies Partial<Options>;

test('stacks in one dodge stand side by side in each category, each from the baseline, negatives down, upright and lying', () => {
  const drawn = (horizontal: boolean) => {
    const at = (label: string, v: number[], color: string, stack: string) =>
      bar({
        ...(horizontal ? { x: v, y: [0, 1] } : { x: [0, 1], y: v }),
        stack,
        dodge: 'd',
        horizontal,
        color,
        label,
      });
    const marks = [at('A1', [1, -1], RED, 'a'), at('B1', [3, 1], BLUE, 'b'), at('A2', [2, -2], GREEN, 'a')];
    const onClick = vi.fn();
    const { el, internals } = windowed({
      ...(horizontal ? { x: GROUPED.y, y: GROUPED.x } : GROUPED),
      marks,
      use: [onClickOf(onClick)],
    });
    return { el, internals, marks, onClick };
  };
  const upright = drawn(false);
  const shape = (k: Mark) => {
    const b = bounds(k);
    return [k.label, ...[b.x1, b.x2, b.y1, b.y2].map(twoPlaces)];
  };
  expect(upright.internals.marks().map(shape)).toEqual([
    ['A1', [-0.4, 0.6], [0, 1], [0, 0], [1, -1]],
    ['B1', [0, 1], [0.4, 1.4], [0, 0], [3, 1]],
    ['A2', [-0.4, 0.6], [0, 1], [1, -1], [3, -3]],
  ]);
  const lying = drawn(true);
  expect(lying.internals.marks().map(shape)).toEqual(
    upright.internals.marks().map(k => {
      const [label, x1, x2, y1, y2] = shape(k);
      return [label, y1, y2, x1, x2];
    }),
  );
  const { el } = upright;
  expect([
    pixel(el, 15, 25),
    pixel(el, 15, 45),
    pixel(el, 35, 20),
    pixel(el, 65, 70),
    pixel(el, 65, 55),
  ]).toEqual([GREEN_PIXEL, RED_PIXEL, BLUE_PIXEL, GREEN_PIXEL, RED_PIXEL]);
  expect([pixel(el, 85, 45), pixel(el, 85, 30)[3]]).toEqual([BLUE_PIXEL, 0]);
  for (let x = 2; x < 100; x += 5)
    for (let y = 4; y < 100; y += 5)
      expect([x, y, pixel(lying.el, 99 - y, 99 - x)]).toEqual([x, y, pixel(el, x, y)]);
});

test('members of stacks declared interleaved keep their own hits, rows, focus and colours', () => {
  const marks = [
    grouped('A1', [1, -1], RED, { stack: 'a', dodge: 'd' }),
    grouped('B1', [3, 1], BLUE, { stack: 'b', dodge: 'd' }),
    grouped('A2', [2, -2], GREEN, { stack: 'a', dodge: 'd' }),
  ];
  const onClick = vi.fn();
  const { el, internals } = windowed({ ...GROUPED, marks, use: [onClickOf(onClick)] });
  for (const [px, py, mark, hit] of [
    [15, 25, marks[2], { row: 0, value: 2, y: 3 }],
    [65, 70, marks[2], { row: 1, value: -2, y: -3 }],
    [15, 45, marks[0], { row: 0, value: 1, y: 1 }],
    [35, 20, marks[1], { row: 0, value: 3, y: 3 }],
  ] as const) {
    onClick.mockClear();
    click(el, px, py);
    expect(onClick.mock.calls[0]![0]).toMatchObject({ mark, ...hit });
  }
  expect(internals.row(internals.marks()[2]!, 1)).toMatchObject({ row: 1, value: -2, y: -3 });

  const lit = windowed({ ...GROUPED, marks, focused: 'A2', dim: 0.3 }).el;
  expect(pixel(lit, 15, 25)).toEqual(GREEN_PIXEL);
  expect([pixel(lit, 15, 45), pixel(lit, 35, 20)]).not.toContainEqual(RED_PIXEL);
  expect(pixel(lit, 35, 20)).not.toEqual(BLUE_PIXEL);
});

test('stacks in a dodge take the widths and gaps of as many plain dodged bars', () => {
  const draw = (marks: Mark[]) => {
    const el = host();
    plot(el, { ...frame, x: { domain: [-0.5, 0.5], label: '' }, y: { domain: [0, 4], label: '' }, marks });
    return el;
  };
  const one = (v: number, color: string, way: object) =>
    bar({ x: [0], y: [v], color, gap: 3, ...way } as BarOptions);
  const stacks = draw([
    one(1, RED, { stack: 'a', dodge: 'd' }),
    one(2, RED, { stack: 'a', dodge: 'd' }),
    one(3, BLUE, { stack: 'b', dodge: 'd' }),
  ]);
  const plain = draw([one(3, RED, { dodge: 'd' }), one(3, BLUE, { dodge: 'd' })]);
  expect(pixel(stacks, 48, 80)[3]).toBe(0);
  for (let x = 0; x < 100; x += 1)
    for (let y = 2; y < 100; y += 7) expect([x, y, pixel(stacks, x, y)]).toEqual([x, y, pixel(plain, x, y)]);
});

test('a stack in a dodge writes one label, its shown net sum; hiding a member closes its stack and a whole stack frees its slot', () => {
  const text = (_: number, v: number) => String(v);
  const marks = [
    grouped('A1', [1, -1], RED, { stack: 'a', dodge: 'd' }, { text }),
    grouped('B1', [3, 1], BLUE, { stack: 'b', dodge: 'd' }, { text }),
    grouped('A2', [2, -2], GREEN, { stack: 'a', dodge: 'd' }, { text }),
  ];
  const { el, internals } = windowed({ ...GROUPED, marks });
  const written = () =>
    labelsOf(el)
      .map(d => d.textContent)
      .sort();
  const slots = () => internals.marks().map(k => [k.label, twoPlaces(bounds(k).x1), twoPlaces(bounds(k).y2)]);
  expect(written()).toEqual(['-3', '1', '3', '3']);
  internals.hide(['A2']);
  expect(slots()).toEqual([
    ['A1', [-0.4, 0.6], [1, -1]],
    ['B1', [0, 1], [3, 1]],
  ]);
  expect(written()).toEqual(['-1', '1', '1', '3']);
  internals.hide(['A1', 'A2']);
  expect(slots()).toEqual([['B1', [-0.4, 0.6], [3, 1]]]);
  expect(twoPlaces(bounds(internals.marks()[0]!).x2)).toEqual([0.4, 1.4]);
  expect(written()).toEqual(['1', '3']);
});

test('a dodge with one stack draws and writes as the stack alone, pixel for pixel', () => {
  const draw = (way: object) => {
    const el = host();
    const text = (_: number, v: number) => String(v);
    plot(el, {
      ...frame,
      ...GROUPED,
      marks: [grouped('A1', [1, -1], RED, way, { text }), grouped('A2', [2, -2], BLUE, way, { text })],
    });
    return el;
  };
  const [both, alone] = [draw({ stack: 's', dodge: 'd' }), draw({ stack: 's' })];
  expect(pixel(both, 15, 25)).toEqual(BLUE_PIXEL);
  for (let x = 0; x < 100; x += 1)
    for (let y = 1; y < 100; y += 3) expect([x, y, pixel(both, x, y)]).toEqual([x, y, pixel(alone, x, y)]);
  const placed = (el: HTMLElement) =>
    labelsOf(el).map(d => {
      const [box, at] = [d.getBoundingClientRect(), el.getBoundingClientRect()];
      return [d.textContent, box.left - at.left, box.top - at.top];
    });
  expect(placed(both)).toEqual(placed(alone));
});

test('in a dodge, stacks on y and on y2 take separate slots, and a plain dodged bar keeps its own hit and label', () => {
  const { internals } = windowed({
    ...GROUPED,
    y2: { domain: [-4, 4], label: '' },
    marks: [
      grouped('L', [1, 1], RED, { stack: 's', dodge: 'd' }),
      grouped('R', [2, 2], BLUE, { stack: 's', dodge: 'd' }, { yAxis: 'y2' }),
    ],
  });
  expect(internals.marks().map(k => [twoPlaces(bounds(k).x1), bounds(k).y1])).toEqual([
    [
      [-0.4, 0.6],
      [0, 0],
    ],
    [
      [0, 1],
      [0, 0],
    ],
  ]);

  const text = (_: number, v: number) => `v${v}`;
  const beside = (a: object, b: object) => {
    // A slot of 13 px holds no line, so the set would be left out; 'drop' keeps 0.17's labels.
    const p = grouped('P', [2, -1], GREEN, { dodge: 'd' }, { text, textOverlap: 'drop' });
    const onClick = vi.fn();
    const { el } = windowed({
      ...GROUPED,
      marks: [grouped('A', [1, 1], RED, a), grouped('B', [1, 1], BLUE, b), p],
      use: [onClickOf(onClick)],
    });
    const at = el.getBoundingClientRect();
    click(el, 37, 30);
    click(el, 88, 55);
    return {
      hits: onClick.mock.calls.map(([hit]) => ({ ...hit, mark: hit.mark === p })),
      labels: labelsOf(el).map(d => {
        const box = d.getBoundingClientRect();
        return [d.textContent, box.left - at.left, box.top - at.top];
      }),
    };
  };
  const mixed = beside({ stack: 'a', dodge: 'd' }, { stack: 'b', dodge: 'd' });
  expect(mixed.hits.map(h => [h.mark, h.row, 'value' in h])).toEqual([
    [true, 0, false],
    [true, 1, false],
  ]);
  expect(mixed.labels.map(l => l[0])).toEqual(['v2', 'v-1']);
  expect(mixed).toEqual(beside({ dodge: 'd' }, { dodge: 'd' }));
});

test('a dodge named y:g, a stack g and stacked areas are laid out apart', () => {
  const { internals } = windowed({
    ...GROUPED,
    marks: [
      grouped('G', [1, 1], RED, { stack: 'g' }),
      grouped('A', [1, 1], BLUE, { stack: 'a', dodge: 'y:g' }),
      grouped('B', [1, 1], BLUE, { stack: 'b', dodge: 'y:g' }),
      area({ x: [0, 1], y: [1, 1], stack: 'a', color: RED, label: 'S1' }),
      area({ x: [0, 1], y: [2, 2], stack: 'a', color: RED, label: 'S2' }),
    ],
  });
  expect(internals.marks().map(k => [k.label, twoPlaces(bounds(k).x1), bounds(k).y1, bounds(k).y2])).toEqual([
    ['G', [-0.4, 0.6], [0, 0], [1, 1]],
    ['A', [-0.4, 0.6], [0, 0], [1, 1]],
    ['B', [0, 1], [0, 0], [1, 1]],
    ['S1', undefined, [0, 0], [1, 1]],
    ['S2', undefined, [1, 1], [3, 3]],
  ]);
});

test("fit: 'all' fits the tallest stack of a dodge, with a member hidden", () => {
  const marks = [
    grouped('A1', [1, 1], RED, { stack: 'a', dodge: 'd' }),
    grouped('A2', [3, 3], RED, { stack: 'a', dodge: 'd' }),
    grouped('B1', [2, 2], BLUE, { stack: 'b', dodge: 'd' }),
  ];
  const fitted = (y: Axis) => {
    const { internals } = windowed({ x: GROUPED.x, y, marks });
    internals.hide(['A2']);
    return internals.view().y;
  };
  expect(fitted({ domain: 'data', label: '' })).toEqual([0, 2]);
  expect(fitted({ domain: 'data', label: '', fit: 'all' })).toEqual([0, 4]);
});

test('the same columns dodged or stacked with horizontal draw the upright bars turned onto a band y, rounded at the value end', () => {
  const [cats, a, b] = [
    [0, 1],
    [0.6, -0.4],
    [0.3, 0.2],
  ];
  const band: Axis = { domain: [-0.5, 1.5], label: '' };
  const value: Axis = { domain: [-1, 1], label: '' };
  for (const way of [{ dodge: 'd' }, { stack: 's' }]) {
    const drawn = (horizontal: boolean) => {
      const el = host();
      const series = (v: number[], color: string) =>
        bar({
          ...(horizontal ? { x: v, y: cats } : { x: cats, y: v }),
          color,
          radius: 6,
          horizontal,
          ...way,
        } as BarOptions);
      plot(el, {
        ...frame,
        grid: false,
        x: horizontal ? value : band,
        y: horizontal ? band : value,
        marks: [series(a, RED), series(b, BLUE)],
      });
      return el;
    };
    const [upright, lying] = [drawn(false), drawn(true)];
    // A stack is rounded at its outer end only: the joint at 20 px is square on both sides.
    const joint = 'stack' in way ? 255 : 0;
    expect([way, pixel(upright, 5, 19)[3], pixel(upright, 5, 20)[3], pixel(upright, 5, 49)]).toEqual([
      way,
      joint,
      joint,
      RED_PIXEL,
    ]);
    const points = [
      [5, 19],
      [5, 20],
      [5, 49],
    ];
    for (let x = 2; x < 100; x += 5) for (let y = 2; y < 100; y += 5) points.push([x, y]);
    for (const [x, y] of points) {
      expect([way, x, y, pixel(lying, 99 - y!, 99 - x!)]).toEqual([way, x, y, pixel(upright, x!, y!)]);
    }
  }
});

test('a gap comes off the height of lying dodged bars, the far edge of each', () => {
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [0, 1], label: '' },
    y: { domain: [-0.5, 0.5], label: '' },
    marks: [RED, BLUE].map(color => bar({ x: [1], y: [0], dodge: 'd', gap: 2, horizontal: true, color })),
  });
  expect([47, 48, 49, 50, 87, 88].map(y => pixel(el, 50, y))).toEqual([
    BLUE_PIXEL,
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    RED_PIXEL,
    RED_PIXEL,
    [0, 0, 0, 0],
  ]);
});

test('an upright dodge named lying:d and a lying dodge named d are laid out apart, each on its own axis', () => {
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [-0.5, 0.5], label: '' },
    y: { domain: [-0.5, 0.5], label: '' },
    marks: [
      bar({ x: [0], y: [0.5], dodge: 'lying:d', color: RED }),
      bar({ x: [0.5], y: [0], dodge: 'd', horizontal: true, color: BLUE }),
    ],
  });
  expect([pixel(el, 20, 25), pixel(el, 75, 75), pixel(el, 20, 75)]).toEqual([
    RED_PIXEL,
    BLUE_PIXEL,
    [0, 0, 0, 0],
  ]);
});

test('a lying dodged or stacked bar answers hit, row and select for the bar under the pointer', () => {
  const cases = [
    [{ dodge: 'd' }, [30, 15], { x: 0.6, y: 1.2 }, [15, 65]],
    [{ stack: 's' }, [50, 25], { x: 0.8, y: 1, value: 0.6 }, [55, 75]],
  ] as const;
  for (const [way, [px, py], hit, dimmed] of cases) {
    const onClick = vi.fn();
    const series = (v: number[], color: string, label: string) =>
      bar({ x: v, y: [0, 1], horizontal: true, color, label, ...way } as BarOptions);
    const marks = [series([0.4, 0.2], RED, 'A'), series([0.3, 0.6], BLUE, 'B')];
    const { el, internals } = windowed({
      x: { domain: [0, 1], label: '' },
      y: { domain: [-0.5, 1.5], label: '' },
      marks,
      use: [onClickOf(onClick)],
      dim: 0.3,
      selected: [{ id: 'B', rows: [1] }],
    });
    expect([pixel(el, px, py), pixel(el, px, 5)]).toEqual([BLUE_PIXEL, INK]);
    expect(pixel(el, dimmed[0], dimmed[1])).not.toEqual(BLUE_PIXEL);
    expect(internals.row(internals.marks()[1]!, 1)).toMatchObject({ row: 1, px, py, ...hit });
    click(el, px, py);
    expect(onClick.mock.calls[0]![0]).toMatchObject({ mark: marks[1], row: 1, ...hit });
  }
});

test('a bar given four bounds and horizontal reports its value end on x, as a lying bar', () => {
  for (const [horizontal, hit] of [
    [true, { x: 8, y: 0.5 }],
    [false, { x: 5, y: 0.6 }],
  ] as const) {
    const onClick = vi.fn();
    const { el } = windowed({
      marks: [bar({ x1: [2], x2: [8], y1: [0.4], y2: [0.6], horizontal, color: RED })],
      use: [onClickOf(onClick)],
    });
    click(el, 50, 50);
    expect(onClick.mock.calls[0]![0]).toMatchObject({ row: 0, ...hit });
  }
});

test('10,000 lying dodged or stacked bars on WebGL have the canvas geometry, with negative and missing values, on y either way', () => {
  const anchors = {
    dodge: [
      [40, 55, RED_PIXEL],
      [40, 45, [0, 0, 0, 0]],
      [35, 17, BLUE_PIXEL],
    ],
    stack: [
      [40, 45, RED_PIXEL],
      [35, 30, BLUE_PIXEL],
      [90, 30, [0, 0, 0, 0]],
    ],
  } as const;
  for (const [way, y] of [
    [{ dodge: 'd' }, [-1, 3]],
    [{ stack: 's' }, [-1, 3]],
    [{ dodge: 'd' }, [3, -1]],
    [{ stack: 's' }, [3, -1]],
  ] as const) {
    const draw = (col: (...first: number[]) => Col) => {
      const el = host();
      const series = (v: number[], color: string) =>
        bar({ x: col(...v), y: col(0, 1, 2), horizontal: true, gap: 2, color, ...way } as BarOptions);
      plot(el, {
        ...frame,
        x: { domain: [-1, 1], label: '' },
        y: { domain: [...y], label: '' },
        marks: [series([0.6, -0.4, NaN], RED), series([0.3, NaN, -0.5], BLUE)],
      });
      return el;
    };
    const [small, large] = [draw((...v) => v), draw(padded)];
    expect(large.querySelectorAll('canvas')[1]!.style.display).toBe('');
    for (const [x, at, ink] of anchors['dodge' in way ? 'dodge' : 'stack']) {
      const py = y[0] < y[1] ? at : 99 - at;
      expect([way, x, py, pixel(small, x, py), pixel(large, x, py, 1)]).toEqual([way, x, py, ink, ink]);
    }
    for (let x = 2; x < 100; x += 5)
      for (let py = 2; py < 100; py += 5)
        expect([way, x, py, pixel(large, x, py, 1)]).toEqual([way, x, py, pixel(small, x, py)]);
  }
}, 60_000);

test('10,000 stacked bars in a dodge on WebGL have the canvas geometry, with negative and missing values, upright and lying', () => {
  for (const horizontal of [false, true]) {
    const draw = (col: (...first: number[]) => Col) => {
      const el = host();
      const series = (v: number[], color: string, stack: string) =>
        bar({
          ...(horizontal ? { x: col(...v), y: col(0, 1, 2) } : { x: col(0, 1, 2), y: col(...v) }),
          horizontal,
          gap: 2,
          color,
          stack,
          dodge: 'd',
        });
      const band: Axis = { domain: [-0.5, 2.5], label: '' };
      const value: Axis = { domain: [-1, 1], label: '' };
      plot(el, {
        ...frame,
        grid: false,
        x: horizontal ? value : band,
        y: horizontal ? band : value,
        marks: [
          series([0.4, -0.4, NaN], RED, 'a'),
          series([0.3, NaN, -0.5], BLUE, 'b'),
          series([0.2, -0.3, 0.5], GREEN, 'a'),
        ],
      });
      return el;
    };
    const [small, large] = [draw((...v) => v), draw(padded)];
    expect(large.querySelectorAll('canvas')[1]!.style.display).toBe('');
    const [[gx, gy], [rx, ry]] = horizontal
      ? [
          [75, 90],
          [60, 90],
        ]
      : [
          [8, 25],
          [8, 40],
        ];
    expect([pixel(small, gx, gy), pixel(small, rx, ry)]).toEqual([GREEN_PIXEL, RED_PIXEL]);
    for (let x = 1; x < 100; x += 3)
      for (let y = 1; y < 100; y += 3)
        expect([horizontal, x, y, pixel(large, x, y, 1)]).toEqual([horizontal, x, y, pixel(small, x, y)]);
  }
});

test('update() with equal options keeps the laid-out marks, and hiding and showing frees what it lays out again', () => {
  const rows = 10_000;
  const [x, y] = [Float64Array.from({ length: rows }, (_, i) => i), new Float64Array(rows).fill(1)];
  const many = (label: string) => bar({ x, y, stack: 's', color: RED, label });
  const created = vi.spyOn(WebGL2RenderingContext.prototype, 'createBuffer');
  const deleted = vi.spyOn(WebGL2RenderingContext.prototype, 'deleteBuffer');
  const { el, chart, internals } = windowed({
    x: { domain: [-1, rows], label: '' },
    y: { domain: [0, 3], label: '' },
    marks: [many('A'), many('B')],
  });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  const drawn = internals.marks();
  chart.update({ marks: [many('A'), many('B')] });
  expect(internals.marks().every((k, i) => k === drawn[i])).toBe(true);

  const live = () => created.mock.calls.length - deleted.mock.calls.length;
  try {
    internals.hide(['A']);
    internals.hide([]);
    const [settled, made] = [live(), created.mock.calls.length];
    for (let i = 0; i < 3; i++) {
      internals.hide(['A']);
      internals.hide([]);
    }
    expect(created.mock.calls.length).toBeGreaterThan(made);
    expect(live()).toBe(settled);
  } finally {
    chart.destroy();
    created.mockRestore();
    deleted.mockRestore();
  }
});

test('a stacked member relaid or replaced by update() moves from the mark drawn for it, taking a focused row along, and the last one removed is released', () => {
  const prepared: [Mark, Mark | undefined][] = [];
  const released: Mark[] = [];
  const watched = (label: string, y: number[]): Mark => {
    const b = bar({ x: [0, 1], y, stack: 's', color: RED, label });
    const lay = (members: readonly Mark[]) => b.arrange!.lay(members);
    // No group, so a focused row is drawn beside the other series.
    return {
      ...b,
      group: undefined,
      arrange: {
        ...b.arrange!,
        lay: members =>
          lay(members).map(d => {
            const k: Mark = {
              ...d,
              group: undefined,
              prepare: (v, previous) => (prepared.push([k, previous]), d.prepare(v, previous)),
              release: g => (released.push(k), d.release?.(g)),
            };
            return k;
          }),
      },
    };
  };
  const from = (k: Mark) => prepared.findLast(([d]) => d === k)?.[1];
  const a = watched('A', [1, 1]);
  const { el, chart, internals } = windowed({
    x: { domain: [-0.5, 1.5], label: '' },
    y: { domain: [0, 4], label: '' },
    dim: 0.2,
    marks: [a, watched('B', [1, 1])],
  });
  const [a0, b0] = internals.marks();
  internals.focus(null, { mark: b0!, row: 0 });
  chart.update({ marks: [a, watched('B', [2, 2])] });
  const [a1, b1] = internals.marks();
  expect([from(a1!), from(b1!)]).toEqual([a0, b0]);
  expect(released).toEqual([a0, b0]);
  expect(pixel(el, 25, 40)[3]).toBe(255);
  expect(pixel(el, 75, 40)[3]).toBeLessThan(255);

  internals.hide(['A']);
  const [b2] = internals.marks();
  expect(from(b2!)).toBe(b1);
  expect(released).toEqual([a0, b0, a1, b1]);
  expect(pixel(el, 25, 70)[3]).toBe(255);
  expect(pixel(el, 75, 70)[3]).toBeLessThan(255);

  const d = dots({ x: [0], y: [1], r: [3], color: RED });
  chart.update({ marks: [d] });
  expect(internals.marks()).toEqual([d]);
  expect(released).toEqual([a0, b0, a1, b1, b2]);
});

test('a click on a stacked bar or one listed twice reports the mark as listed, not the one drawn in its place', () => {
  const onClick = vi.fn();
  const [a, b] = ['A', 'B'].map(label => bar({ x: [0], y: [1], stack: 's', color: RED, label }));
  const { el } = windowed({
    x: { domain: [-0.5, 0.5], label: '' },
    y: { domain: [0, 3], label: '' },
    marks: [a!, b!, a!],
    use: [onClickOf(onClick)],
  });
  click(el, 50, 80);
  click(el, 50, 50);
  click(el, 50, 20);
  expect(onClick.mock.calls.map(([hit]) => hit?.mark)).toEqual([a, b, a]);
  expect(onClick.mock.calls.every(([hit], i) => hit.mark === [a, b, a][i])).toBe(true);
});

test('a mark whose arrange has no arranger, as written for 0.12, throws naming it, at mount, in update() before it changes the chart, and hidden', () => {
  const old = (label: string) => {
    const { arrange, ...b } = bar({ x: [0], y: [1], stack: 's', color: RED, label });
    const { arranger: _, ...was } = arrange!;
    return { ...b, arrange: was } as never as Mark;
  };
  const message = 'Mark.arrange needs arranger';
  expect(() => windowed({ marks: [old('A')] })).toThrow(message);
  expect(() => windowed({ hidden: ['A'], marks: [old('A')] })).toThrow(message);
  const ok = bar({ x: [0], y: [1], stack: 's', color: RED, label: 'B' });
  expect(() => windowed({ marks: [ok, old('A')] })).toThrow(message);
  const { chart } = windowed({ marks: [ok] });
  expect(() => chart.update({ marks: [ok, old('A')] })).toThrow(message);
  expect(() => chart.update({ hidden: ['B'] })).not.toThrow();
  const other = bar({ x: [0], y: [2], stack: 's', color: RED, label: 'C' });
  expect(() => chart.update({ hidden: [], marks: [ok, other] })).not.toThrow();
});

test('the arranger lays out every mark again after the listed marks change, not after hiding or showing one', () => {
  let laid = 0;
  const counted = (label: string): Mark => {
    const b = bar({ x: [0], y: [1], stack: 's', color: RED, label });
    return { ...b, arrange: { ...b.arrange!, lay: members => (laid++, b.arrange!.lay(members)) } };
  };
  const marks = [counted('A'), counted('B')];
  const a = marks[0]!.arrange!.arranger();
  const none = () => {};
  a.show(marks, new Map(), none, marks);
  const all = a.all(marks);
  expect(laid).toBe(1);
  a.show(marks.slice(1), new Map(), none, marks);
  a.show(marks, new Map(), none, marks);
  expect(a.all([...marks])).toBe(all);
  expect(laid).toBe(3);
  a.show([], new Map(), none, []);
  expect(a.all(marks)).not.toBe(all);
  expect(laid).toBe(4);
  const d = dots({ x: [0], y: [1], r: [3], color: RED });
  a.show([d], new Map(), none, [d]);
  a.all(marks);
  expect(laid).toBe(5);
});

test('a zone is under an opaque line listed before or after it, spans the plot, and is cut to it', () => {
  const flat = line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 6 });
  const band = () => zone({ x1: 2, x2: 6, color: BLUE, alpha: 0.5 });
  for (const marks of [
    [band(), flat],
    [flat, band()],
  ]) {
    const el = host();
    plot(el, { ...ZONED, marks });
    expect(pixel(el, 40, 50)).toEqual(RED_PIXEL);
    for (const y of [12, 30, 88]) {
      const [r, g, b, a] = pixel(el, 40, y);
      expect([r, g, b]).toEqual([0, 0, 255]);
      expect(Math.abs(a! - 128)).toBeLessThanOrEqual(2);
    }
    expect(pixel(el, 40, 5)[3]).toBe(0);
    expect(pixel(el, 40, 95)[3]).toBe(0);
    expect(pixel(el, 70, 30)[3]).toBe(0);
  }

  const part = host();
  plot(part, { ...ZONED, view: { x: [2, 6] }, marks: [zone({ x1: 0, x2: 4, color: BLUE, alpha: 1 })] });
  expect(pixel(part, 12, 30)).toEqual([0, 0, 255, 255]);
  expect(pixel(part, 48, 30)).toEqual([0, 0, 255, 255]);
  expect(pixel(part, 52, 30)[3]).toBe(0);
  expect(pixel(part, 5, 30)[3]).toBe(0);

  const out = host();
  plot(out, { ...ZONED, marks: [zone({ x1: 12, x2: 15, color: BLUE, alpha: 1, text: 'out' })] });
  for (const x of [5, 50, 92, 98]) expect(pixel(out, x, 30)[3]).toBe(0);
  expect(labelsOf(out).map(d => d.textContent)).not.toContain('out');
});

test('a zone does not widen a fitted domain, nor take it over when every series is hidden', () => {
  let internals!: Internals;
  plot(host(), {
    ...ZONED,
    y: { domain: 'nice', label: '' },
    marks: [line({ x: [0, 10], y: [0, 3], color: RED, label: 'a' }), zone({ y1: 8, y2: 10, color: BLUE })],
    use: [grab(c => (internals = c))],
  });
  expect(internals.domain().y).toEqual([0, 3]);
  internals.hide(['a']);
  expect(internals.domain().y).toEqual([0, 3]);
});

test('20,000 bars followed by a zone stay on WebGL, over the zone', () => {
  const n = 20_000;
  const el = host();
  const column = (at: (i: number) => number) => Float64Array.from({ length: n }, (_, i) => at(i));
  plot(el, {
    ...ZONED,
    y: { domain: [0, 4], label: '' },
    marks: [
      bar({ x1: column(i => (i ? 20 : 4)), x2: column(i => (i ? 21 : 6)), y: column(() => 2), color: BLUE }),
      zone({ y1: 1, y2: 3, color: RED, alpha: 1 }),
    ],
  });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  expect(pixel(el, 50, 60, 1)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 50, 40, 1)[3]).toBe(0);
  expect(pixel(el, 50, 40)).toEqual(RED_PIXEL);
});

test('a zone with text is no series: no legend entry, no part in hover, and its strength beside a focused group', () => {
  const el = host();
  plot(el, {
    ...ZONED,
    dim: 0.3,
    marks: [
      zone({ y1: 0.9, y2: 1, color: BLUE, alpha: 1, text: 'target' }),
      bar({ x1: [1, 5], x2: [3, 7], y1: [0, 0], y2: [0.8, 0.8], color: RED, label: 'a' }),
    ],
    use: [legend(), hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  expect(entriesOf(el).map(s => s.textContent)).toEqual(['a']);
  expect(labelsOf(el).map(d => d.textContent)).toContain('target');
  hover(el, 26, 60);
  expect(pixel(el, 26, 60)).toEqual(RED_PIXEL);
  expect(pixel(el, 58, 60)[3]).toBeLessThan(100);

  const two = host();
  let chart!: Internals;
  plot(two, {
    ...ZONED,
    dim: 0.3,
    marks: [series('A', 0.25), series('B', 0.5), zone({ y1: 0.8, y2: 1, color: BLUE, alpha: 1 })],
    use: [grab(c => (chart = c))],
  });
  chart.focus('B');
  expect(pixel(two, 50, chart.yPx(0.25))[3]).toBeLessThan(100);
  expect(pixel(two, 50, chart.yPx(0.9))).toEqual([0, 0, 255, 255]);
});

test('a grouped backdrop stays under the other marks when its group is focused', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...ZONED,
    dim: 0.3,
    marks: [
      { ...zone({ y1: 0, y2: 1, color: BLUE, alpha: 1 }), group: 'A' },
      { ...line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 6 }), group: 'B' },
    ],
    use: [grab(c => (chart = c))],
  });
  chart.focus('A');
  expect(pixel(el, 50, 50)[0]).toBeGreaterThan(50);
  expect(pixel(el, 50, 30)).toEqual([0, 0, 255, 255]);
});

test('a zone seen as a thin sliver at the right or bottom edge has its text beside it, inside the plot', () => {
  const wide = { ...ZONED, width: 200, height: 200, margin: { top: 10, right: 60, bottom: 60, left: 10 } };
  const right = host();
  plot(right, {
    ...wide,
    view: { x: [0, 10] },
    marks: [zone({ x1: 9.85, x2: 12, color: BLUE, text: 'edge' })],
  });
  const [r] = labelsOf(right).map(styleBox);
  expect(r!.right).toBeCloseTo(140 - 2 - 4, 2);
  expect(r!.left).toBeGreaterThanOrEqual(10);
  const bottom = host();
  plot(bottom, {
    ...wide,
    y: { domain: [0, 10], label: '' },
    marks: [zone({ y1: -1, y2: 0.15, color: BLUE, text: 'edge' })],
  });
  const [b] = labelsOf(bottom).map(styleBox);
  expect(b!.bottom).toBeCloseTo(140 - 2 - 1, 2);
  const inside = host();
  plot(inside, { ...wide, marks: [zone({ x1: 2, x2: 6, color: BLUE, text: 'edge' })] });
  expect(labelsOf(inside).map(styleBox)).toEqual([
    {
      left: expect.closeTo(10 + 26 + 4, 2),
      top: expect.closeTo(10 + 2, 2),
      right: expect.any(Number),
      bottom: expect.closeTo(28, 2),
    },
  ]);
});

// A label's box in CSS px, from its style.
const styleBox = (d: HTMLElement) => {
  const [left, top, width, height] = ['left', 'top', 'width', 'lineHeight'].map(k =>
    parseFloat(d.style[k as 'left']),
  );
  return { left: left!, top: top!, right: left! + width!, bottom: top! + height! };
};

const HATCHED = {
  ...ZONED,
  x: { domain: [0, 10], label: '' },
  y: { domain: [0, 10], label: '' },
} satisfies Partial<Options>;
// Upright lines 1 px wide and 5 px apart from the plot's left edge at 10: each a whole pixel, at 16 and 22, not 15 or 17.
const upright = (o: Partial<ZoneOptions> = {}) =>
  zone({ x1: -100, x2: 100, color: BLUE, alpha: 0.2, hatch: { angle: 90, gap: 5 }, ...o } as ZoneOptions);
// Off the grid lines, which fall every 8 px from 10.
const alphas = (el: HTMLElement, xs: number[], y = 54) => xs.map(x => pixel(el, x, y)[3]!);

test('a hatched zone draws its lines over its fill at 1x and 2x, anchored to the plot so a pan leaves them still', () => {
  const was = devicePixelRatio;
  try {
    for (const dpr of [1, 2]) {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      const el = host();
      const chart = plot(el, { ...HATCHED, marks: [upright()] });
      // On a line 0.5 over 0.2: 0.6, so 153; beside and between them the fill's 0.2, 51.
      const xs = [16, 22, 15, 17, 12];
      const seen = alphas(el, xs);
      const at = `dpr ${dpr}`;
      for (const [i, a] of seen.entries())
        expect(Math.abs(a - (i < 2 ? 153 : 51)), `${at} x ${xs[i]}`).toBeLessThanOrEqual(3);
      chart.update({ ...HATCHED, x: { domain: [0.3, 10.3], label: '' }, marks: [upright()] });
      expect(alphas(el, xs), at).toEqual(seen);
      chart.update({ ...HATCHED, marks: [upright({ hatch: undefined })] });
      expect(alphas(el, xs), at).toEqual(xs.map(() => seen[2]));
      chart.update({ ...HATCHED, marks: [upright()] });
      expect(alphas(el, xs), at).toEqual(seen);
    }
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('hatched zones side by side at 45° or -45° meet as one band, overlapping ones both draw, and one partly outside is cut to the plot', () => {
  for (const angle of [45, -45]) {
    const hatch = { angle };
    const two = host();
    plot(two, {
      ...HATCHED,
      marks: [zone({ x1: 0, x2: 5, color: BLUE, hatch }), zone({ x1: 5, x2: 10, color: BLUE, hatch })],
    });
    const one = host();
    plot(one, { ...HATCHED, marks: [zone({ x1: 0, x2: 10, color: BLUE, hatch })] });
    const [a, b] = [snapshot(two), snapshot(one)];
    let worst = 0;
    const seen = new Set<number>();
    for (let x = 10; x < 90; x++)
      for (let y = 10; y < 90; y++) {
        worst = Math.max(worst, Math.abs(a(x, y)[3]! - b(x, y)[3]!));
        seen.add(b(x, y)[3]!);
      }
    expect(worst, `${angle}°`).toBeLessThanOrEqual(2);
    expect(seen.size, `${angle}°`).toBeGreaterThan(2);
  }
  const both = host();
  plot(both, {
    ...HATCHED,
    marks: [upright({ x1: 0, x2: 6 }), upright({ x1: 4, x2: 10 })],
  });
  const [single, twice] = [alphas(both, [12]), alphas(both, [54])];
  expect(twice[0]).toBeGreaterThan(single[0]! + 20);
  const out = host();
  plot(out, { ...HATCHED, marks: [upright({ x1: 8, x2: 20 })] });
  expect(alphas(out, [86, 92, 95]).map(a => a > 0)).toEqual([true, false, false]);
});

test('a hatched zone split inside a line, at 1x with a 4 px line and at 1.5x, draws as the whole zone', () => {
  const was = devicePixelRatio;
  try {
    for (const [dpr, hatch] of [
      [1, { angle: 90, width: 4 }],
      [1.5, { angle: 90 }],
      [1.5, { angle: 45, width: 3 }],
    ] as const) {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      const whole = host();
      plot(whole, { ...HATCHED, marks: [zone({ x1: 0, x2: 10, color: BLUE, hatch })] });
      const b = snapshot(whole);
      // Every CSS px of a cut from the plot's left, so one falls inside a line whatever its width and the dpr.
      for (let cut = 1; cut <= 12; cut++) {
        const at = `${JSON.stringify(hatch)} at dpr ${dpr}, cut at ${cut} px`;
        const split = host();
        plot(split, {
          ...HATCHED,
          marks: [
            zone({ x1: 0, x2: cut / 8, color: BLUE, hatch }),
            zone({ x1: cut / 8, x2: 10, color: BLUE, hatch }),
          ],
        });
        const a = snapshot(split);
        let worst = 0;
        for (let d = 10 * dpr; d < 90 * dpr; d++)
          for (const y of [30, 54]) worst = Math.max(worst, Math.abs(a(d / dpr, y)[3]! - b(d / dpr, y)[3]!));
        // Chrome shades a diagonal's edge pixels a few levels apart for other end points at 1.5x; a lost strip is ~100.
        expect(worst, at).toBeLessThanOrEqual(hatch.angle === 90 ? 2 : 16);
      }
    }
    // The 4 px line from 20 to 24 is there at 23 in the whole zone, so the cut at 13 px falls inside it.
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    const thick = host();
    plot(thick, { ...HATCHED, marks: [upright({ hatch: { angle: 90, width: 4, gap: 6 } })] });
    expect(alphas(thick, [21, 23, 25]).map(a => a > 100)).toEqual([true, true, false]);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('a zone writes its text in a band exactly as wide or as high as it needs at its place, and beside one a pixel short', () => {
  const wide = { ...HATCHED, width: 200, height: 200 };
  const placed = (band: object, text: Partial<AnnotationText>) => {
    const el = host();
    plot(el, {
      ...wide,
      marks: [zone({ ...band, color: BLUE, text: { value: 'No data', ...text } } as ZoneOptions)],
    });
    return labelsOf(el).map(styleBox);
  };
  const [ref] = placed({ x1: 0, x2: 10 }, {});
  const w = Math.ceil(ref!.right - ref!.left);
  // Flush with the plot's right edge at 190, 18 px a unit.
  const right = (px: number) => ({ x1: 10 - px / 18, x2: 10 });
  for (const [align, inset] of [
    ['start', 4],
    ['end', 4],
    ['center', 0],
  ] as const) {
    const [inside] = placed(right(w + inset), { align });
    expect([inside!.left >= 190 - w - inset - 0.5, inside!.right <= 190.5], align).toEqual([true, true]);
    const [beside] = placed(right(w + inset - 1), { align });
    expect(beside!.right, align).toBeCloseTo(190 - (w + inset - 1) - 4, 0);
  }
  // A 16 px line at the bottom edge, 18 px a unit: in an 18 px band at the top or bottom, above a 17 px one; in a
  // 16 px band in the middle.
  const bottom = (px: number) => ({ y1: 0, y2: px / 18 });
  for (const [verticalAlign, need] of [
    ['top', 18],
    ['bottom', 18],
    ['middle', 16],
  ] as const) {
    const [inside] = placed(bottom(need), { verticalAlign });
    expect([inside!.top >= 190 - need - 0.5, inside!.bottom <= 190.5], verticalAlign).toEqual([true, true]);
    const [beside] = placed(bottom(need - 1), { verticalAlign });
    expect(beside!.bottom, verticalAlign).toBeCloseTo(190 - (need - 1) - 1, 0);
  }
});

test('a zero-width band draws nothing and writes nothing; a hair gap and width draw in finite time', () => {
  const el = host();
  plot(el, { ...HATCHED, marks: [zone({ x1: 5, x2: 5, color: BLUE, alpha: 1, hatch: true, text: 'none' })] });
  expect(alphas(el, [49, 50, 51]).every(a => a === 0)).toBe(true);
  expect(labelsOf(el)).toEqual([]);
  const hair = host();
  plot(hair, { ...HATCHED, marks: [upright({ hatch: { gap: 1e-9, width: 1e-9 } })] });
  expect(alphas(hair, [30])[0]).toBeGreaterThan(0);
});

test('zone() checks its text and hatch when called', () => {
  const zoned = (o: object) => () => zone({ y1: 0, y2: 1, color: BLUE, ...o } as ZoneOptions);
  const hatch = 'zone: hatch takes true or { angle, gap, width }';
  const angle = 'zone: hatch.angle takes -90 to 90';
  const sized = 'zone: hatch.gap and hatch.width take a number above 0';
  const text = 'zone: text takes a string or { value, align, verticalAlign, color }';
  for (const [given, message] of [
    [{ hatch: false }, hatch],
    [{ hatch: null }, hatch],
    [{ hatch: 'yes' }, hatch],
    [{ hatch: [] }, hatch],
    [{ hatch: { spacing: 4 } }, hatch],
    [{ hatch: { angle: 90.5 } }, angle],
    [{ hatch: { angle: -91 } }, angle],
    [{ hatch: { angle: Number.NaN } }, angle],
    [{ hatch: { angle: '45' } }, angle],
    [{ hatch: { gap: 0 } }, sized],
    [{ hatch: { width: -1 } }, sized],
    [{ hatch: { gap: Infinity } }, sized],
    [{ hatch: { width: '1' } }, sized],
    [{ text: { value: 1 } }, text],
    [{ text: { value: 'a', side: 'left' } }, text],
    [{ text: { value: 'a', color: null } }, text],
    [{ text: true }, text],
    [{ text: { value: 'a', align: 'left' } }, "zone: text.align takes 'start', 'center' or 'end'"],
    [
      { text: { value: 'a', verticalAlign: 'center' } },
      "zone: text.verticalAlign takes 'top', 'middle' or 'bottom'",
    ],
  ] as const)
    expect(zoned(given), JSON.stringify(given)).toThrow(message);
  for (const given of [
    { hatch: true },
    { hatch: {} },
    { hatch: { angle: -90, gap: 0.5, width: 0.25 } },
    { hatch: { angle: 90 } },
    { hatch: undefined },
    { text: '' },
    { text: undefined },
    { text: { value: '', align: 'center', verticalAlign: 'middle', color: 'red' } },
  ])
    expect(zoned(given), JSON.stringify(given)).not.toThrow();
});

test('a zone writes its text at each place across and down an x band and a y band, in its colour', () => {
  const wide = { ...HATCHED, width: 200, height: 200 };
  const cases = [
    ['start', 'top'],
    ['center', 'middle'],
    ['end', 'bottom'],
  ] as const;
  for (const band of [
    { x1: 2, x2: 8 },
    { y1: 2, y2: 8 },
  ])
    for (const [align, verticalAlign] of cases) {
      const el = host();
      plot(el, {
        ...wide,
        marks: [zone({ ...band, color: BLUE, text: { value: 'mid', align, verticalAlign, color: '#c00' } })],
      });
      const [d] = labelsOf(el);
      const box = styleBox(d!);
      const at = `${JSON.stringify(band)} ${align} ${verticalAlign}`;
      // An x band spans the plot's height, a y band its width.
      const [l, r, t, b] = 'x1' in band ? [46, 154, 10, 190] : [10, 190, 46, 154];
      const across = align === 'start' ? l + 4 : align === 'end' ? r - 4 : (l + r) / 2;
      const down = verticalAlign === 'top' ? t + 2 : verticalAlign === 'bottom' ? b - 18 : (t + b) / 2 - 8;
      expect(
        align === 'start' ? box.left : align === 'end' ? box.right : (box.left + box.right) / 2,
        at,
      ).toBeCloseTo(across, 5);
      expect(box.top, at).toBeCloseTo(down, 5);
      expect(d!.style.color, at).toBe('rgb(204, 0, 0)');
    }
});

test('a band too thin for its text has it beside, on the side with more room, and none where neither side has room', () => {
  const wide = { ...HATCHED, width: 200, height: 200 };
  const text = (o: Partial<AnnotationText> = {}) => ({ value: 'No data', ...o });
  const placed = (options: Options) => {
    const el = host();
    plot(el, options);
    return labelsOf(el).map(styleBox);
  };
  // 18 px wide, near the left: on its right, at its verticalAlign.
  const [right] = placed({
    ...wide,
    marks: [zone({ x1: 1, x2: 2, color: BLUE, text: text({ verticalAlign: 'bottom' }) })],
  });
  expect([right!.left, right!.bottom]).toEqual([expect.closeTo(28 + 18 + 4, 2), expect.closeTo(190 - 2, 2)]);
  // At the plot's right edge: on its left.
  const [left] = placed({ ...wide, marks: [zone({ x1: 9, x2: 10, color: BLUE, text: text() })] });
  expect([left!.right, left!.top]).toEqual([expect.closeTo(172 - 4, 2), expect.closeTo(12, 2)]);
  // A 20 px band 'No data' does not fit in, as on a lineChart.
  expect(
    placed({ ...wide, marks: [zone({ x1: 4, x2: 5.1, color: BLUE, text: text() })] })[0]!.left,
  ).toBeCloseTo(10 + 18 * 5.1 + 4, 0);
  // 9 px high, in the middle: below, keeping its align.
  const [below] = placed({
    ...wide,
    marks: [zone({ y1: 5, y2: 5.5, color: BLUE, text: text({ align: 'end' }) })],
  });
  expect([below!.right, below!.top]).toEqual([expect.closeTo(190 - 4, 2), expect.closeTo(100 + 1, 2)]);
  // At the bottom: above.
  const [above] = placed({ ...wide, marks: [zone({ y1: 0, y2: 0.5, color: BLUE, text: text() })] });
  expect([above!.left, above!.bottom]).toEqual([expect.closeTo(14, 2), expect.closeTo(181 - 1, 2)]);
  // At the top: below.
  const [under] = placed({ ...wide, marks: [zone({ y1: 9.5, y2: 10, color: BLUE, text: text() })] });
  expect(under!.top).toBeCloseTo(19 + 1, 2);
  // In a plot lower than its line, wide enough for it, no text, as on 0.17.
  expect(
    placed({ ...wide, height: 26, marks: [zone({ x1: 0, x2: 10, color: BLUE, text: text() })] }),
  ).toEqual([]);
  // Neither side has room.
  const small = { ...HATCHED, width: 60, height: 40 };
  expect(placed({ ...small, marks: [zone({ x1: 4, x2: 6, color: BLUE, text: text() })] })).toEqual([]);
  expect(placed({ ...small, marks: [zone({ y1: 4, y2: 6, color: BLUE, text: text() })] })).toEqual([]);
});

test("a hatched zone has its lines in toBlob's picture and in the loupe", async () => {
  const el = host();
  const chart = plot(el, {
    ...HATCHED,
    marks: [upright(), line({ x: [0, 10], y: [5, 5], color: RED })],
    use: [loupe({ size: [80, 40] })],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const [on, off] = [png.at(16, 54), png.at(12, 54)];
  // Over white, a line is bluer: less red than the fill alone.
  expect(off[0]! - on[0]!).toBeGreaterThan(40);
  hover(el, 50, 50);
  await nextFrame();
  // Along a row of the loupe, away from the red line, against the same loupe over a zone with no hatch.
  const row = (on: HTMLElement) => {
    const lens = snapshot(on, loupeNth(on));
    return Array.from({ length: 80 }, (_, x) => lens(x, 8)[3]!);
  };
  const plain = host();
  plot(plain, {
    ...HATCHED,
    marks: [upright({ hatch: undefined }), line({ x: [0, 10], y: [5, 5], color: RED })],
    use: [loupe({ size: [80, 40] })],
  });
  hover(plain, 50, 50);
  await nextFrame();
  const [hatched, filled] = [row(el), row(plain)];
  expect(Math.min(...filled)).toBeGreaterThan(0);
  expect(Math.max(...hatched.map((a, x) => a - filled[x]!))).toBeGreaterThan(50);
  expect(hatched.filter((a, x) => a === filled[x]).length).toBeGreaterThan(0);
});

test('a radar draws its rings under its series whatever their order', () => {
  const el = host();
  const axes = ['A', 'B', 'C', 'D'];
  plot(el, {
    ...pie,
    marks: radar({ axes, max: 1, series: [{ values: [1, 1, 1, 1], color: RED }] }).reverse(),
  });
  expect(pixel(el, 50, 22)).toEqual(RED_PIXEL);
});
const boxOf = (el: HTMLElement, d: Element) => {
  const [a, b] = [d.getBoundingClientRect(), el.firstElementChild!.getBoundingClientRect()];
  return { left: a.left - b.left, top: a.top - b.top, width: a.width, height: a.height };
};

test('a rule is a line across the plot at each of its values, in its colour, width and dash', () => {
  const el = host();
  plot(el, { ...RULED, marks: [rule({ y: 5, color: BLUE })] });
  const [one, ...rest] = rulesOf(el);
  expect(rest).toEqual([]);
  expect(one).toEqual({ left: 10, top: 50, width: 80, height: 1, color: 'rgb(0, 0, 255)', runs: [[10, 90]] });

  const styled = host();
  plot(styled, { ...RULED, marks: [rule({ x: 5, color: BLUE, width: 2, dash: true })] });
  const upright = rulesOf(styled)[0]!;
  expect(upright).toMatchObject({ left: 49, top: 10, width: 2, color: 'rgb(0, 0, 255)' });
  // 6 on, 6 off from the plot's top, each dash's round caps reaching 1 px, half the width, into its gaps.
  expect(upright.runs.slice(0, 2)).toEqual([
    [10, 17],
    [21, 29],
  ]);

  const many = host();
  plot(many, { ...RULED, view: { y: [0, 6] }, marks: [rule({ y: [2, 4, 8], color: BLUE })] });
  expect(rulesOf(many).map(r => Math.round(r.top))).toEqual([36, 63]);

  const edge = host();
  plot(edge, { ...RULED, marks: [rule({ y: 0, color: BLUE })] });
  expect(rulesOf(edge)[0]!.top).toBe(89);
});

test('a rule at either end of an axis is drawn whatever its ends and the size of the plot', () => {
  for (const height of [60, 97, 200])
    for (const domain of [
      [0, 1.2],
      [-20, 16],
      [0.1, 0.7],
      [5, 35],
    ] as Span[]) {
      const el = host();
      const y = { domain, label: '' };
      plot(el, { ...RULED, height, y, marks: [rule({ y: domain, color: BLUE })] });
      expect(rulesOf(el), `${height} ${domain.join()}`).toHaveLength(2);
    }
});

test('a rule does not widen a fitted domain, nor take it over when every series is hidden', () => {
  let internals!: Internals;
  plot(host(), {
    ...ZONED,
    y: { domain: 'nice', label: '' },
    marks: [line({ x: [0, 10], y: [0, 3], color: RED, label: 'a' }), rule({ y: 10, color: BLUE })],
    use: [grab(c => (internals = c))],
  });
  expect(internals.domain().y).toEqual([0, 3]);
  internals.hide(['a']);
  expect(internals.domain().y).toEqual([0, 3]);
});

test('the rules lie over every canvas and under the axis text, whichever layer is made first', () => {
  const n = 20_000;
  const column = (at: (i: number) => number) => Float64Array.from({ length: n }, (_, i) => at(i));
  const bars = bar({
    x1: column(i => (i / n) * 10),
    x2: column(i => ((i + 1) / n) * 10),
    y: column(() => 2),
    color: RED,
  });
  const check = (el: HTMLElement) => {
    const layers = [...el.firstElementChild!.children];
    const rules = layers.indexOf(ruleCanvas(el)!);
    const canvases = [...el.querySelectorAll('canvas')].map(c => layers.indexOf(c)).filter(i => i !== rules);
    expect(canvases).toHaveLength(2);
    expect(Math.max(...canvases)).toBeLessThan(rules);
    expect(rulesOf(el)).toHaveLength(1);
    expect(layers.slice(rules + 1).some(d => /\d/.test(d.textContent ?? ''))).toBe(true);
    expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
    expect(losing(el).layer).toBe(el.querySelectorAll('canvas')[1]);
  };
  const first = host();
  plot(first, { ...RULED, marks: [bars, rule({ y: 5, color: BLUE })] });
  check(first);
  expect(ruleCanvas(first)!.style.clipPath).toBe(first.querySelectorAll('canvas')[1]!.style.clipPath);

  const later = host();
  const chart = plot(later, { ...RULED, marks: [rule({ y: 5, color: BLUE })] });
  chart.update({ marks: [bars, rule({ y: 5, color: BLUE })] });
  check(later);
  expect(ruleCanvas(later)!.style.clipPath).toBe(later.querySelectorAll('canvas')[1]!.style.clipPath);
});

test('the rules are clipped and faded with the WebGL layer during an entrance and follow a resize and a window', () => {
  fakeClock();
  const fading = host();
  plot(fading, {
    ...frame,
    marks: [pile(30_000), rule({ y: 0.5, color: BLUE })],
    use: [animate({ duration: 300, enter: 'fade' })],
  });
  const faded = ruleCanvas(fading)!;
  expect(faded.style.opacity).toBe('0');
  vi.advanceTimersByTime(400);
  expect(faded.style.opacity).toBe('');

  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [pile(30_000), rule({ y: 0.5, color: BLUE })],
    use: [animate({ duration: 300 })],
  });
  const layer = ruleCanvas(el)!;
  const gl = el.querySelectorAll('canvas')[1]!;
  expect(layer.style.clipPath).toContain('polygon');
  expect(layer.style.clipPath).toBe(gl.style.clipPath);
  vi.advanceTimersByTime(150);
  expect(layer.style.clipPath).toBe(gl.style.clipPath);
  vi.advanceTimersByTime(250);
  expect(layer.style.clipPath).toBe('inset(0px)');

  chart.update({ width: 200 });
  expect(rulesOf(el)[0]!.width).toBe(200);
  chart.update({ view: { y: [0.25, 0.75] } });
  expect(rulesOf(el)[0]!.top).toBe(50);
  chart.update({ view: { y: [0, 0.25] } });
  expect(rulesOf(el)).toEqual([]);

  const plain = host();
  plot(plain, { ...frame, marks: [rule({ y: 0.5, color: BLUE })], use: [animate({ duration: 300 })] });
  expect(ruleCanvas(plain)!.style.clipPath).toContain('polygon');
});

test('a rule names itself at its end inside the plot, gives way to a stronger label, and is no series', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...RULED,
    dim: 0.3,
    marks: [
      series('A', 2),
      series('B', 8),
      rule({ y: 3, color: BLUE, text: 'goal' }),
      rule({ x: 5, color: BLUE, text: 'now' }),
    ],
    use: [legend(), grab(c => (chart = c))],
  });
  const goal = labelsOf(el).find(d => d.textContent === 'goal')!;
  const [across, upright] = rulesOf(el);
  const box = boxOf(el, goal);
  expect(box.left + box.width).toBeLessThanOrEqual(across!.left + across!.width);
  expect(box.left + box.width).toBeGreaterThan(across!.left + across!.width - 10);
  expect(box.top + box.height).toBeLessThanOrEqual(across!.top);
  const now = boxOf(
    el,
    labelsOf(el).find(d => d.textContent === 'now')!,
  );
  expect(now.left).toBeGreaterThanOrEqual(upright!.left + upright!.width);
  expect(now.top).toBeGreaterThanOrEqual(upright!.top);
  expect(entriesOf(el).map(s => s.textContent)).toEqual(['A', 'B']);
  chart.focus('A');
  for (let at: HTMLElement | null = ruleCanvas(el)!; at && at !== el; at = at.parentElement)
    expect(getComputedStyle(at).opacity).toBe('1');
  expect(rulesOf(el).map(r => r.color)).toEqual(['rgb(0, 0, 255)', 'rgb(0, 0, 255)']);

  const beaten = host();
  const high = [{ x: 80, y: 41, text: 'high', priority: 1 }];
  plot(beaten, { ...RULED, marks: [rule({ y: 5, color: BLUE, text: 'goal' }), labelled(high)] });
  const texts = labelsOf(beaten).map(d => d.textContent);
  expect(texts).toContain('high');
  expect(texts).not.toContain('goal');
});

test('a rule colour the canvas does not take draws in the theme text colour, not the last rule colour', () => {
  const el = host();
  plot(el, { ...RULED, marks: [rule({ y: 3, color: BLUE }), rule({ y: 5, color: 'red;background:red' })] });
  expect(rulesOf(el).map(r => r.color)).toEqual([rgb(light.text), 'rgb(0, 0, 255)']);
  expect(ruleCanvas(el)!.style.background).toBe('');
});

test('a rule in a colour the canvas does not take is drawn again in the new theme text colour when only the theme changes', () => {
  const el = host();
  const marks = [rule({ y: 5, color: 'red;background:red' })];
  const chart = plot(el, { ...RULED, marks });
  expect(rulesOf(el).map(r => r.color)).toEqual([rgb(light.text)]);
  chart.update({ ...RULED, theme: dark, marks });
  expect(rgb(dark.text)).not.toBe(rgb(light.text));
  expect(rulesOf(el).map(r => r.color)).toEqual([rgb(dark.text)]);
});

test('the rules canvas takes the chart size in CSS px even when its bitmap keeps the size it was made at', () => {
  const was = devicePixelRatio;
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    const el = host();
    // At 2 px a CSS px a 150 by 75 chart needs a 300 by 150 bitmap, the size a new canvas has.
    const chart = plot(el, {
      ...frame,
      width: 150,
      height: 75,
      y: { domain: [0, 10], label: '' },
      marks: [rule({ y: 5, color: BLUE })],
    });
    const c = ruleCanvas(el)!;
    expect([c.width, c.height, c.style.width, c.style.height]).toEqual([300, 150, '150px', '75px']);
    expect(rulesOf(el)).toMatchObject([{ left: 0, width: 150, top: 37, height: 1 }]);
    chart.update({ width: 150.2 });
    expect([c.width, c.height, c.style.width, c.style.height]).toEqual([300, 150, '150.2px', '75px']);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

/** The stretches along row (or column, `down`) `at` of a picture taken at `k` px a CSS px that are inked blue, in CSS px. */
const pictureRuns = (png: Awaited<ReturnType<typeof decode>>, at: number, k: number, down = false) => {
  const runs: [number, number][] = [];
  const n = down ? png.height : png.width;
  for (let j = 0, s = -1; j <= n; j++) {
    const p = j < n ? png.at(down ? at : j, down ? j : at) : [255, 255, 255];
    // Bluer than the grid, whose grey leans a little blue: any part of a blue rule.
    const lit = p[2]! - p[0]! > 8;
    if (lit && s < 0) s = j;
    else if (!lit && s >= 0) [runs[runs.length], s] = [[s / k, j / k], -1];
  }
  return runs;
};

test('a [2, 4] rule on y and on x has that period and caps half its width into each gap, on the page and in the picture at 1x and 2x', async () => {
  const was = devicePixelRatio;
  // From the plot's edge at 10: a 2 px dash with a 1 px cap past each end, its first cap cut at the edge.
  const expected = [
    [10, 13],
    [15, 19],
    [21, 25],
    [27, 31],
  ];
  try {
    for (const dpr of [1, 2]) {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      for (const on of [{ y: 5 }, { x: 5 }]) {
        const el = host();
        const chart = plot(el, { ...RULED, marks: [rule({ ...on, color: BLUE, width: 2, dash: [2, 4] })] });
        const [r, ...rest] = rulesOf(el);
        const at = `${JSON.stringify(on)} at dpr ${dpr}`;
        expect(rest, at).toEqual([]);
        expect(r!.runs.slice(0, 4), at).toEqual(expected);
        const png = await decode(await toBlob(chart));
        const mid = Math.floor(('y' in on ? r!.top + r!.height / 2 : r!.left + r!.width / 2) * dpr) - 1;
        // The axis text in the margin is left out.
        const inPlot = pictureRuns(png, mid, dpr, 'x' in on).filter(([a]) => a >= 10);
        expect(inPlot.slice(0, 4), at).toEqual(expected);
      }
    }
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('a rule is stroked once in the picture, above the marks', async () => {
  const el = host();
  const chart = plot(el, {
    ...RULED,
    marks: [
      rule({ y: 5, color: 'rgba(0, 0, 255, 0.5)', width: 2 }),
      bar({ x1: [0], x2: [10], y: [10], color: RED }),
    ],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  // Half blue once over red; twice would be three quarters blue.
  const [r, g, b] = png.at(50, 49);
  expect([Math.abs(r! - 128) <= 2, g, Math.abs(b! - 127) <= 2]).toEqual([true, 0, true]);
});

test('rule() takes dash: true for [6, 6], [0, 6] for dots, and draws solid without dash', () => {
  const runsOf = (o: Partial<RuleOptions>) => {
    const el = host();
    plot(el, { ...RULED, marks: [rule({ y: 5, color: BLUE, width: 2, ...o } as RuleOptions)] });
    return rulesOf(el)[0]!.runs;
  };
  expect(runsOf({ dash: true })).toEqual(runsOf({ dash: [6, 6] }));
  expect(runsOf({ dash: true }).slice(0, 2)).toEqual([
    [10, 17],
    [21, 29],
  ]);
  expect(runsOf({})).toEqual([[10, 90]]);
  expect(runsOf({ dash: [0, 6] }).slice(0, 3)).toEqual([
    [10, 11],
    [15, 17],
    [21, 23],
  ]);
});

test.each([[[]], [[0, 0]], [[-1, 2]], [[NaN]], [false], [null], ['6 6']])(
  'rule({ dash: %j }) throws the message of dashed()',
  dash => {
    expect(() => rule({ y: 1, color: BLUE, dash } as never)).toThrow(
      'dash takes lengths of 0 or more, not all 0',
    );
  },
);

test.each([
  [{ dashed: true }, 'rule takes dash, not dashed'],
  [{ dashed: false }, 'rule takes dash, not dashed'],
  [{ width: 0 }, 'rule: width takes a number above 0'],
  [{ width: -1 }, 'rule: width takes a number above 0'],
  [{ width: NaN }, 'rule: width takes a number above 0'],
  [{ width: Infinity }, 'rule: width takes a number above 0'],
  [{ width: '2' }, 'rule: width takes a number above 0'],
  [{ text: 5 }, 'rule: text takes a string or { value, align, color }'],
  [{ text: true }, 'rule: text takes a string or { value, align, color }'],
  [{ text: {} }, 'rule: text takes a string or { value, align, color }'],
  [{ text: { value: 5 } }, 'rule: text takes a string or { value, align, color }'],
  [{ text: { value: 'a', color: 1 } }, 'rule: text takes a string or { value, align, color }'],
  [{ text: { value: 'a', color: null } }, 'rule: text takes a string or { value, align, color }'],
  [{ text: { value: 'a', verticalAlign: 'top' } }, 'rule: text takes a string or { value, align, color }'],
  [{ text: { value: 'a', align: 'left' } }, "rule: text.align takes 'start', 'center' or 'end'"],
])('rule(%j) throws when it is called', (o, message) => {
  expect(() => rule({ y: 1, color: BLUE, ...o } as never)).toThrow(message);
});

test('rule() and zone() take dashed: undefined, a fractional width and a falsy text, writing nothing, as 0.17 did', () => {
  for (const text of ['', null, false, 0, Number.NaN, undefined]) {
    const el = host();
    plot(el, {
      ...RULED,
      marks: [
        rule({ y: 5, color: BLUE, width: 0.5, text, dashed: undefined } as RuleOptions),
        rule({ x: 5, color: BLUE, text } as RuleOptions),
        zone({ x1: 0, x2: 10, color: BLUE, text } as ZoneOptions),
        zone({ y1: 0, y2: 10, color: BLUE, text } as ZoneOptions),
      ],
    });
    expect(rulesOf(el), String(text)).toHaveLength(2);
    expect(labelsOf(el), String(text)).toEqual([]);
  }
});

test('a rule writes its text at the start, centre or end along its line, in its colour, and on its other side where it does not fit', () => {
  const placed = (on: { x: number } | { y: number }, align?: 'start' | 'center' | 'end') => {
    const el = host();
    plot(el, { ...RULED, marks: [rule({ ...on, color: BLUE, text: { value: 'go', align, color: RED } })] });
    const d = labelsOf(el).find(d => d.textContent === 'go')!;
    return { box: boxOf(el, d), color: getComputedStyle(d).color };
  };
  for (const align of [undefined, 'start', 'center', 'end'] as const) {
    const level = placed({ y: 5 }, align);
    expect(level.color, align).toBe('rgb(255, 0, 0)');
    const upright = placed({ x: 5 }, align);
    expect(upright.color, align).toBe('rgb(255, 0, 0)');
    // Along a y rule from 10 to 90, left to right; along an x rule, top to bottom.
    const x = {
      start: level.box.left - 14,
      center: level.box.left + level.box.width / 2 - 50,
      end: level.box.left + level.box.width - 86,
    };
    const y = {
      start: upright.box.top - 12,
      center: upright.box.top + upright.box.height / 2 - 50,
      end: upright.box.top + upright.box.height - 88,
    };
    expect(Math.abs(x[align ?? 'end']), align).toBeLessThan(1);
    expect(Math.abs(y[align ?? 'start']), align).toBeLessThan(1);
    expect(level.box.top + level.box.height, align).toBeLessThanOrEqual(50);
    expect(upright.box.left, align).toBeGreaterThanOrEqual(50);
  }
  const low = host();
  plot(low, { ...RULED, marks: [rule({ y: 9.9, color: BLUE, text: { value: 'go', align: 'start' } })] });
  const under = boxOf(
    low,
    labelsOf(low).find(d => d.textContent === 'go')!,
  );
  expect(under.top).toBeGreaterThanOrEqual(rulesOf(low)[0]!.top);
  expect(Math.abs(under.left - 14)).toBeLessThan(1);
});

test('update() to a new dash, width or colour redraws the rule; removing the last rule clears its canvas and keeps the labels', () => {
  const el = host();
  const chart = plot(el, {
    ...RULED,
    marks: [rule({ y: 5, color: BLUE, width: 2, dash: [2, 4] }), noting([{ x: 50, y: 20, text: 'kept' }])],
  });
  const first = rulesOf(el)[0]!;
  chart.update({
    marks: [rule({ y: 5, color: RED, width: 1, dash: [8, 4] }), noting([{ x: 50, y: 20, text: 'kept' }])],
  });
  const next = rulesOf(el)[0]!;
  expect(next.color).toBe('rgb(255, 0, 0)');
  expect(next.height).toBe(1);
  expect(next.runs[1]![0] - next.runs[0]![0]).not.toBe(first.runs[1]![0] - first.runs[0]![0]);
  const canvas = ruleCanvas(el)!;
  chart.update({ marks: [noting([{ x: 50, y: 20, text: 'kept' }])] });
  expect(ruleCanvas(el)).toBe(canvas);
  expect(rulesOf(el)).toEqual([]);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['kept']);
});

test('a chart with labels and no rule makes no canvas for rules', () => {
  const el = host();
  plot(el, { ...RULED, marks: [noting([{ x: 50, y: 20, text: 'only' }])] });
  expect(el.querySelectorAll('canvas')).toHaveLength(1);
  expect(ruleCanvas(el)).toBeUndefined();
});

test('a rule near the top or right edge of the plot keeps its text inside the plot', () => {
  const margin = { top: 30, right: 30, bottom: 10, left: 10 };
  const top = host();
  plot(top, { ...RULED, margin, marks: [rule({ y: 9.8, color: BLUE, text: 'goal' })] });
  const across = rulesOf(top)[0]!;
  const goal = boxOf(
    top,
    labelsOf(top).find(d => d.textContent === 'goal')!,
  );
  expect(goal.top).toBeGreaterThanOrEqual(margin.top);
  expect(goal.top).toBeGreaterThanOrEqual(across.top);
  const right = host();
  plot(right, { ...RULED, margin, marks: [rule({ x: 9.5, color: BLUE, text: 'now' })] });
  const upright = rulesOf(right)[0]!;
  const now = boxOf(
    right,
    labelsOf(right).find(d => d.textContent === 'now')!,
  );
  expect(now.left + now.width).toBeLessThanOrEqual(upright.left);
  expect(now.left).toBeGreaterThanOrEqual(margin.left);
});

test('a rule draws its text wholly inside the plot or not at all, in either direction', () => {
  const long = 'fourteen chars';
  const cases = [
    {
      width: 200,
      margin: { top: 10, right: 40, bottom: 10, left: 80 },
      mark: { y: 5 },
      text: long,
      shown: false,
    },
    {
      width: 200,
      margin: { top: 10, right: 40, bottom: 10, left: 80 },
      mark: { y: 5 },
      text: 'goal',
      shown: true,
    },
    { height: 30, mark: { y: 5 }, text: 'goal', shown: false },
    { height: 50, mark: { y: 9 }, text: 'goal', shown: true },
    { height: 30, mark: { x: 5 }, text: 'now', shown: false },
    { mark: { x: 5 }, text: long, shown: false },
    { mark: { x: 2 }, text: 'now', shown: true },
  ] as const;
  for (const c of cases) {
    const el = uiHost();
    const [width, height] = ['width' in c ? c.width : 100, 'height' in c ? c.height : 100];
    const margin = 'margin' in c ? c.margin : ZONED.margin;
    plot(el, { ...RULED, width, height, margin, marks: [rule({ ...c.mark, color: BLUE, text: c.text })] });
    const label = labelsOf(el).find(d => d.textContent === c.text);
    expect(!!label, JSON.stringify(c)).toBe(c.shown);
    if (!label) continue;
    const box = boxOf(el, label);
    expect(box.left).toBeGreaterThanOrEqual(margin.left);
    expect(box.top).toBeGreaterThanOrEqual(margin.top);
    expect(box.left + box.width).toBeLessThanOrEqual(width - margin.right);
    expect(box.top + box.height).toBeLessThanOrEqual(height - margin.bottom);
  }
});

const noting = (
  labels: { x: number; y: number; text: string; priority?: number }[],
  group?: string,
): Mark => ({
  type: 'noting',
  group,
  color: RED,
  options: {},
  points: 0,
  channels: { x: [], y: [] },
  places: [],
  prepare: ({ dpr }) => ({
    paint() {},
    labels: labels.map(l => ({ ...l, x: l.x * dpr, y: l.y * dpr })),
    annotate,
  }),
});

test("a later mark's stronger label wins over an earlier mark's, and a tie goes to the mark listed first, on either layer", () => {
  const el = host();
  plot(el, {
    ...frame,
    width: 300,
    marks: [
      noting([{ x: 100, y: 50, text: 'weak' }]),
      noting([{ x: 104, y: 52, text: 'strong', priority: 1 }]),
    ],
  });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['strong']);

  // The bar on WebGL labels '0.5' at x 30, its middle 8 px below a top of 34, at the priority of its value. A bar keeps
  // the layer only with nothing but a backdrop after it on the canvas.
  const bars = () =>
    bar({ x1: padded(2, 6), x2: padded(4, 8), y: padded(0.5, 1), color: BLUE, text: (_, v) => `${v}` });
  const rival = () => ({
    ...noting([{ x: 30, y: 42, text: 'rival', priority: 0.5 }]),
    backdrop: true as const,
  });
  for (const [marks, kept] of [
    [[rival(), bars()], 'rival'],
    [[bars(), rival()], '0.5'],
  ] as const) {
    const tied = host();
    plot(tied, { ...frame, marks: [...marks] });
    expect(tied.querySelectorAll('canvas')[1]!.style.display).toBe('');
    const texts = labelsOf(tied).map(d => d.textContent);
    expect(texts).toContain(kept);
    expect(texts).not.toContain(kept === 'rival' ? '0.5' : 'rival');
  }
});

test('hiding the last mark with labels clears them, removing the last with rules clears both, and showing it writes them again', () => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...RULED,
    marks: [
      bar({ x1: [2], x2: [4], y: [6], color: BLUE, label: 'b', text: (_, v) => `${v}` }),
      rule({ y: 3, color: RED }),
    ],
    use: [grab(c => (internals = c))],
  });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['6']);
  expect(rulesOf(el)).toHaveLength(1);
  internals.hide(['b']);
  expect(labelsOf(el)).toEqual([]);
  expect(rulesOf(el)).toHaveLength(1);
  internals.hide([]);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['6']);
  chart.update({ marks: [line({ x: [0, 10], y: [1, 2], color: RED })] });
  expect(labelsOf(el)).toEqual([]);
  expect(rulesOf(el)).toEqual([]);
  chart.update({ marks: [rule({ y: 3, color: RED, text: 'again' })] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['again']);
  expect(rulesOf(el)).toHaveLength(1);
});

test('a chart left with no labels or rules clears them once, not on every resize, and writes them again when they return', () => {
  const writes: number[] = [];
  const counting: Annotate = (...a) => {
    const notes = annotate(...a);
    const writer: ReturnType<Annotate> = {
      ...notes,
      write: (labels, rules, ...rest) => (
        writes.push(labels.length + rules.length),
        notes.write(labels, rules, ...rest) && writer
      ),
    };
    return writer;
  };
  const ruled = (text: string): Mark => {
    const r = rule({ y: 3, color: RED, text });
    return { ...r, prepare: v => ({ ...r.prepare(v), annotate: counting }) };
  };
  const el = host();
  const chart = plot(el, { ...RULED, marks: [ruled('r')] });
  expect(writes).toEqual([2]);
  chart.update({ marks: [line({ x: [0, 10], y: [1, 2], color: RED })] });
  chart.update({ width: 250 });
  chart.update({ width: 0 });
  chart.update({ width: 300 });
  expect(writes).toEqual([2, 0]);
  const layers = el.querySelectorAll('div').length;
  chart.update({ marks: [ruled('again')] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['again']);
  expect(rulesOf(el)).toHaveLength(1);
  chart.update({ marks: [] });
  chart.update({ width: 200 });
  expect(writes).toEqual([2, 0, 2, 0]);
  expect(el.querySelectorAll('div')).toHaveLength(layers);
});

test('two plots on one page keep their own labels and rules, from one mark or from their own', () => {
  const shared = rule({ y: 5, color: BLUE, text: 'shared' });
  const [a, b] = [host(), host()];
  const one = plot(a, { ...RULED, marks: [shared] });
  plot(b, { ...RULED, height: 200, marks: [shared, noting([{ x: 50, y: 150, text: 'own' }])] });
  expect(labelsOf(a).map(d => d.textContent)).toEqual(['shared']);
  expect(
    labelsOf(b)
      .map(d => d.textContent)
      .sort(),
  ).toEqual(['own', 'shared']);
  expect(rulesOf(a)[0]!.top).toBe(50);
  expect(rulesOf(b)[0]!.top).toBe(100);
  one.update({ marks: [] });
  expect(labelsOf(a)).toEqual([]);
  expect(rulesOf(a)).toEqual([]);
  expect(
    labelsOf(b)
      .map(d => d.textContent)
      .sort(),
  ).toEqual(['own', 'shared']);
  expect(rulesOf(b)).toHaveLength(1);
});

test('a mark that gives labels or rules without annotate throws naming it, at mount, in update() and once shown', () => {
  const message = 'Prepared.labels and rules need annotate';
  const bare = (p: Partial<Prepared>, group?: string): Mark => ({
    ...noting([], group),
    prepare: () => ({ paint() {}, ...p }),
  });
  const label = { x: 10, y: 10, text: 'old' };
  const ruled = { y: 20, color: RED, width: 1 };
  for (const p of [{ labels: [label] }, { labels: [] }, { rules: [ruled] }])
    expect(() => plot(host(), { ...frame, marks: [bare(p)] }), JSON.stringify(p)).toThrow(message);
  const chart = plot(host(), { ...frame, marks: [noting([label])] });
  expect(() => chart.update({ marks: [noting([label]), bare({ labels: [label] })] })).toThrow(message);
  let internals!: Internals;
  plot(host(), {
    ...frame,
    hidden: ['old'],
    marks: [bare({ labels: [label] }, 'old')],
    use: [grab(c => (internals = c))],
  });
  expect(() => internals.hide([])).toThrow(message);
});

const LOG_FRAME = { ...frame, x: bare([0, 10]) } satisfies Partial<Options>;
/** The y tick labels and their heights, on a chart whose x axis is bare. */
const yTicksOf = (el: HTMLElement) =>
  [...el.firstElementChild!.querySelector(':scope > div')!.children]
    .filter(d => d.textContent)
    .map(d => ({ label: d.textContent!, top: parseFloat((d as HTMLElement).style.top) }));

test('a log column keeps its array type, turns zero, negatives and NaN into NaN, and comes back through from', () => {
  const y = log({ label: '' });
  const typed = y.col(new Float64Array([1, 100, 0, -5, NaN]));
  expect(typed).toBeInstanceOf(Float64Array);
  expect([...typed]).toEqual([0, 2, NaN, NaN, NaN]);
  const plain = y.col([1000, 0]);
  expect(Array.isArray(plain)).toBe(true);
  expect(plain).toEqual([3, NaN]);
  for (const base of [10, 2, Math.E, 3]) {
    const a = log({ label: '', base });
    for (const v of [1e-7, 0.3, 1, 7, 123.456, 1e12]) {
      expect(+a.from!(a.to!(v, a), a).toPrecision(12), `${base} ${v}`).toBe(+v.toPrecision(12));
    }
  }
});

test('a nice log axis ticks each power evenly, adds 2 and 5 with room to spare, keeps exact data ends, and checks its domain', () => {
  const y = log({ label: '' });
  const ticked = (height: number, axis = y, values = [1, 1000]) => {
    const el = host();
    plot(el, {
      ...LOG_FRAME,
      height,
      y: axis,
      marks: [line({ x: [0, 10], y: axis.col(values), color: RED })],
    });
    return yTicksOf(el);
  };
  const decades = ticked(100);
  expect(decades.map(t => t.label)).toEqual(['1', '10', '100', '1000']);
  const tops = decades.map(t => t.top);
  for (let i = 1; i < 3; i++) expect(tops[i]! - tops[i + 1]!).toBeCloseTo(tops[0]! - tops[1]!, 2);
  expect(ticked(400).map(t => t.label)).toEqual([
    '1',
    '2',
    '5',
    '10',
    '20',
    '50',
    '100',
    '200',
    '500',
    '1000',
  ]);
  const two = log({ label: '', base: 2 });
  expect(ticked(400, two).map(t => t.label)).toEqual([
    '1',
    '2',
    '4',
    '8',
    '16',
    '32',
    '64',
    '128',
    '256',
    '512',
    '1024',
  ]);
  const exact = log({ label: '', domain: 'data' });
  const { internals } = windowed({
    ...LOG_FRAME,
    y: exact,
    marks: [line({ x: [0, 10], y: exact.col([2, 300]), color: RED })],
  });
  expect(internals.view().y).toEqual([Math.log10(2), Math.log10(300)]);
  expect(() => log({ label: '', domain: [0, 10] })).toThrow(/bound 0\b/);
  expect(() => log({ label: '', domain: [1, -5] })).toThrow(/bound -5\b/);
  expect(log({ label: '', domain: [1, 100] }).domain).toEqual([0, 2]);
});

test('a line on a log axis breaks at a zero as it does at NaN', () => {
  const y = log({ label: '', domain: [1, 100] });
  const drawn = (values: number[]) => {
    const el = host();
    plot(el, {
      ...LOG_FRAME,
      x: bare([0, 4]),
      y,
      marks: [line({ x: [0, 1, 2, 3, 4], y: y.col(values), color: RED, width: 4 })],
    });
    return el;
  };
  const zero = drawn([3, 3, 0, 3, 3]);
  const gap = drawn([3, 3, NaN, 3, 3]);
  expect(pixel(zero, 12, 76)).toEqual([255, 0, 0, 255]);
  expect(pixel(zero, 50, 76)[3]).toBe(0);
  for (const x of [12, 30, 50, 70, 88]) expect(pixel(zero, x, 76)).toEqual(pixel(gap, x, 76));
});

test('on a log axis every value the app is given or gives is a real one', async () => {
  const y = log({ label: '', domain: [1, 10000] });
  const options = { ...LOG_FRAME, y } satisfies Partial<Options>;
  const dot = dots({ x: [5], y: y.col([100]), r: [3], color: RED, label: 'dot' });
  const text = vi.fn(() => '');
  hover(windowed({ ...options, marks: [dot], use: [tooltip({ mode: 'nearest', text })] }).el, 50, 50);
  expect(text).toHaveBeenCalledWith('dot', 5, 100, 0);

  const [title, value] = [vi.fn(() => ''), vi.fn(() => '')];
  const flatLine = line({ x: [0, 10], y: y.col([100, 100]), color: RED, label: 'l' });
  hover(windowed({ ...options, marks: [flatLine], use: [tooltip({ mode: 'x', title, value })] }).el, 50, 50);
  expect(title).toHaveBeenCalledWith(5);
  expect(value).toHaveBeenCalledWith(100, 'y', 'l');

  const onClick = vi.fn();
  const onPointerChange = vi.fn();
  const onViewChange = vi.fn();
  const { el, internals } = windowed({
    ...options,
    marks: [dot],
    onViewChange,
    use: [onClickOf(onClick), onPointerChangeOf(onPointerChange)],
  });
  click(el, 50, 50);
  const [hit, at] = onClick.mock.calls.at(-1)! as [{ y: number }, { y: number }];
  expect(hit.y).toBe(100);
  expect(at.y).toBeCloseTo(100, 9);
  hover(el, 50, 25);
  expect(onPointerChange.mock.calls.at(-1)![0].y).toBeCloseTo(1000, 9);
  internals.propose({ y: [1, 2] });
  expect(onViewChange.mock.calls.at(-1)![0].y).toEqual([10, 100]);

  const onSelect = vi.fn();
  const brushed = windowed({ ...options, use: [brush({ axes: 'y', onSelect })] });
  drag(brushed.el, [50, 25], [50, 50]);
  const picked = onSelect.mock.calls.at(-1)![0].y as number[];
  expect(picked[0]).toBeCloseTo(100, 9);
  expect(picked[1]).toBeCloseTo(1000, 9);

  const shown = windowed({ ...options, view: { y: [10, 100] }, pointer: { x: 5, y: 100 } });
  expect(shown.internals.view().y).toEqual([1, 2]);
  expect(yTicksOf(shown.el).map(t => t.label)).toEqual(['10', '20', '50', '100']);
  expect(shown.internals.pointer()).toEqual({ x: 50, y: 0 });
});

test('on a log axis a band reports the real distance between its edges, a y-only area and a stacked bar their own value', () => {
  const y = log({ label: '', domain: [1, 10000] });
  const options = { ...LOG_FRAME, y } satisfies Partial<Options>;
  const band = area({ x: [0, 10], y1: y.col([10, 10]), y2: y.col([100, 100]), color: RED, label: 'band' });
  const value = vi.fn<(y: number) => string>(() => '');
  hover(
    windowed({ ...options, marks: [band], use: [tooltip({ mode: 'x', title: String, value })] }).el,
    50,
    50,
  );
  expect(value.mock.calls.at(-1)![0]).toBeCloseTo(90, 9);
  const plain = area({ x: [0, 10], y: y.col([100, 100]), color: RED, label: 'plain' });
  hover(
    windowed({ ...options, marks: [plain], use: [tooltip({ mode: 'x', title: String, value })] }).el,
    50,
    50,
  );
  expect(value.mock.calls.at(-1)![0]).toBeCloseTo(100, 9);

  const stacked = bar({ x: [5], y: y.col([1000]), stack: 's', color: RED, label: 'bar' });
  const text = vi.fn<(label: string, x: number, y: number) => string>(() => '');
  hover(windowed({ ...options, marks: [stacked], use: [tooltip({ mode: 'nearest', text })] }).el, 50, 50);
  expect(text.mock.calls.at(-1)![2]).toBeCloseTo(1000, 9);
  const onClick = vi.fn();
  click(windowed({ ...options, marks: [stacked], use: [onClickOf(onClick)] }).el, 50, 50);
  expect(onClick.mock.calls.at(-1)![0].value).toBeCloseTo(1000, 9);
});

test('a wheel zoom on a log axis keeps the real value under the pointer and stays inside the limits', async () => {
  const y = log({ label: '', domain: [1, 10000] });
  const { el, internals } = windowed({ ...LOG_FRAME, y, use: [zoom({ axes: 'y' })] });
  const under = internals.real('y', internals.yValue(30));
  wheel(el, 50, 30, -200, { ctrlKey: true });
  await nextFrame();
  const [lo, hi] = internals.view().y;
  expect(hi! - lo!).toBeLessThan(4);
  expect(internals.real('y', internals.yValue(30))).toBeCloseTo(under, 6);
  wheel(el, 50, 30, 100000, { ctrlKey: true });
  await nextFrame();
  expect(internals.view().y).toEqual([0, 4]);
  expect(internals.real('y', internals.view().y[0]!)).toBe(1);

  const inside = windowed({ ...LOG_FRAME, y, view: { y: [20, 50] } });
  expect(yTicksOf(inside.el).length).toBeGreaterThan(1);
  const [a, b] = inside.internals.view().y;
  expect([10 ** a!, 10 ** b!].map(v => +v.toPrecision(12))).toEqual([20, 50]);
});

test('an update with an equal log axis prepares and paints nothing', () => {
  let prepares = 0;
  const mark: Mark = {
    type: 'counted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => (prepares++, { paint() {} }),
  };
  const { chart, whys } = windowed({ y: log({ label: 'Y' }), marks: [mark] });
  const paints = whys.length;
  chart.update({ y: log({ label: 'Y' }) });
  expect(prepares).toBe(1);
  expect(whys).toHaveLength(paints);
  chart.update({ y: log({ label: 'Y', base: 2 }) });
  expect(whys.length).toBeGreaterThan(paints);
});

test('nice log bounds enclose data tightly straddling a power, keep a span, and stop at a power that is the data', () => {
  for (const base of [10, 2, 3, Math.E]) {
    const y = log({ label: '', base });
    for (const [a, b] of [
      [9.999999999, 10.000000001],
      [base * (1 - 1e-15), base * (1 + 1e-15)],
    ]) {
      const [lo, hi] = y.col([a!, b!]);
      const r = y.scale!(y, () => [lo!, hi!]);
      expect(r.lo, `${base} ${a}`).toBeLessThanOrEqual(lo!);
      expect(r.hi, `${base} ${b}`).toBeGreaterThanOrEqual(hi!);
      expect(r.hi).toBeGreaterThan(r.lo);
    }
    const [lo, hi] = y.col([1, base ** 5]);
    expect(y.scale!(y, () => [lo!, hi!])).toMatchObject({ lo: 0, hi: 5 });
  }
});

test('a log axis with a base close to 1 spreads its ticks over a wide domain', () => {
  const y = log({ label: '', base: 1.001, domain: [1, 1e6] });
  const [lo, hi] = y.domain as [number, number];
  const ticks = y.scale!(y, () => [lo, hi], { length: 600, horizontal: true }).ticks;
  expect(ticks.length).toBeGreaterThan(1);
  expect(ticks[0]!.value).toBe(lo);
  expect(ticks.at(-1)!.value).toBeGreaterThan(lo + (hi - lo) * 0.75);
});

test('a log axis with a base close to 1 ends its ticks on a narrow window at a huge exponent', () => {
  const y = log({ label: '', base: 1 + Number.EPSILON, domain: [100, 100.000000000001] });
  const [lo, hi] = y.domain as [number, number];
  const ticks = y.scale!(y, () => [lo, hi], { length: 600, horizontal: true }).ticks;
  expect(ticks.length).toBeGreaterThan(0);
  expect(new Set(ticks.map(t => t.value)).size).toBe(ticks.length);
  for (const t of ticks) expect(t.value >= lo && t.value <= hi).toBe(true);
});

test('a window a gesture wrote on a log axis keeps its real values after a change of base', () => {
  const ten = log({ label: '', domain: [1, 1e6] });
  const { chart, internals } = windowed({ ...LOG_FRAME, y: ten });
  internals.propose({ y: [1, 2] });
  expect(internals.view().y).toEqual([1, 2]);
  chart.update({ y: log({ label: '', base: 2, domain: [1, 1e6] }) });
  const [a, b] = internals.view().y.map(v => internals.real('y', v));
  expect(a).toBeCloseTo(10, 9);
  expect(b).toBeCloseTo(100, 9);
});

test("a custom mark's sample on a linear axis shows its own value", () => {
  const mark: Mark = {
    type: 'custom',
    color: RED,
    label: 'c',
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint() {} }),
    sampleAtX: () => ({ value: 2, y1: 10, y2: 12 }),
  };
  const value = vi.fn<(y: number) => string>(() => '');
  hover(
    windowed({
      y: { domain: [0, 20], label: '' },
      marks: [mark],
      use: [tooltip({ mode: 'x', title: String, value })],
    }).el,
    50,
    50,
  );
  expect(value).toHaveBeenLastCalledWith(2, 'y', 'c');
});

test("a custom mark's band with no rows, or before its first row, reads in mode x", () => {
  const at = (i: number) => {
    if (i < 0) throw new Error(`row ${i}`);
    return { y1: 1, y2: 2, band: true };
  };
  for (const rows of [undefined, { x: [8, 9], at }]) {
    const mark: Mark = {
      type: 'custom',
      color: RED,
      label: 'c',
      options: {},
      points: 0,
      channels: { x: [], y: [] },
      places: [],
      prepare: () => ({ paint() {} }),
      sampleAtX: () => ({ y1: 10, y2: 12, band: true }),
      rows,
    };
    const value = vi.fn<(...a: unknown[]) => string>(() => '');
    hover(
      windowed({
        y: { domain: [0, 20], label: '' },
        marks: [mark],
        use: [tooltip({ mode: 'x', title: String, value })],
      }).el,
      50,
      50,
    );
    expect(value).toHaveBeenLastCalledWith(2, 'y', 'c');
  }
});

test('a pointer given at creation shows its tooltip on a chart of fixed size, before any update', () => {
  const el = host();
  plot(el, { ...frame, marks: twoLines(), pointer: { x: 3 }, use: [xTip(), crosshair()] });
  expect((el.firstElementChild as HTMLElement).innerText).toContain('x=3');
  expect(crossOf(el).style.display).toBe('');
});

test.each([1, 2, 12])(
  "fit: 'window' counts a heatmap of %i cells by its bounds where it reaches into the x window",
  cells => {
    const heat = heatmap({ values: days(cells, i => i), columns: cells, x: [0, 10], y: [100, 200] });
    const dot = dots({ x: [3, 15], y: [150, 500], r: [3, 3], color: RED });
    const fitted = (x: [number, number], marks: Mark[]) =>
      windowed({ x: { domain: [0, 20], label: '' }, y: fitY, view: { x }, marks }).internals.view().y;
    expect(fitted([1, 5], [heat, dot])).toEqual([100, 200]);
    expect(fitted([1, 5], [heat])).toEqual([100, 200]);
    expect(fitted([12, 18], [heat, dot])).toEqual(fitted([12, 18], [dot]));
  },
);

test('a window in real values on a log axis of base below 1 is shown in either order, on x and y', () => {
  for (const k of ['x', 'y'] as const) {
    const auto = log({ label: '', base: 0.1 });
    const given = log({ label: '', base: 0.1, domain: [1, 100] });
    const ten = log({ label: '', domain: [1, 100] });
    const shown = (axis: typeof auto, view: [number, number]) => {
      const logged = axis.col([1, 100]);
      const marks = [
        line({ ...(k === 'x' ? { x: logged, y: [0, 1] } : { x: [0, 10], y: logged }), color: RED }),
      ];
      const { internals } = windowed({ [k]: axis, marks, view: { [k]: view } });
      return internals.view()[k].map(v => +v.toFixed(9));
    };
    expect(shown(auto, [10, 100]), k).toEqual([-2, -1]);
    expect(shown(auto, [100, 10]), k).toEqual([-2, -1]);
    expect(shown(given, [10, 100]), k).toEqual([-1, -2]);
    expect(shown(given, [100, 10]), k).toEqual([-1, -2]);
    expect(shown(ten, [10, 100]), k).toEqual([1, 2]);
    expect(shown(ten, [100, 10]), k).toEqual([0, 2]);
  }
  const onViewChange = vi.fn();
  const y = log({ label: '', base: 0.1 });
  const { chart, internals } = windowed({
    ...LOG_FRAME,
    y,
    marks: [line({ x: [0, 10], y: y.col([1, 100]), color: RED })],
    onViewChange,
  });
  internals.propose({ y: [-2, -1] });
  const reported = onViewChange.mock.lastCall![0].y as [number, number];
  expect(reported.map(v => +v.toPrecision(12))).toEqual([100, 10]);
  chart.update({ view: { y: [...reported] } });
  expect(internals.view().y.map(v => +v.toFixed(9))).toEqual([-2, -1]);
});

test.each([
  [0.1, [1, 100], ['1', '10', '100']],
  [0.5, [1, 1024], ['1', '2', '4', '8', '16', '32', '64', '128', '256', '512', '1024']],
  [10, [1000, 1], ['1', '10', '100', '1000']],
] as const)(
  'a log axis of base %s over %j, descending in log space, has one tick per power',
  (base, domain, labels) => {
    const y = log({ label: '', base, domain: [...domain] });
    const ticks = y.scale!(y, () => [0, 1]).ticks.map(t => t.label);
    expect(ticks.sort((a, b) => +a - +b)).toEqual(labels);
  },
);

test('a fitted window of a log axis of base below 1 has one tick per power', () => {
  const y = log({ label: '', base: 0.1, domain: [1, 10000] });
  const { el } = windowed({
    ...LOG_FRAME,
    height: 300,
    y,
    view: { y: [10, 1000] },
    marks: [line({ x: [0, 10], y: y.col([1, 10000]), color: RED })],
  });
  expect(
    yTicksOf(el)
      .map(t => t.label)
      .sort((a, b) => +a - +b),
  ).toEqual(['10', '100', '1000']);
});

test('a window of a log axis of base below 1 inside one power of the base still has ticks', () => {
  const y = log({ label: '', base: 0.1, domain: [5, 2] });
  expect(y.scale!(y, () => [0, 1]).ticks.map(t => t.label)).toContain('3');
});

test('a log x of base below 1 widens its right margin to fit the label at its right edge', () => {
  const el = host();
  let chart!: Internals;
  const x = log({ label: '', base: 0.1, domain: [1, 1000], format: v => `${v.toFixed(6)} kg` });
  plot(el, {
    ...frame,
    width: 400,
    height: 300,
    margin: undefined,
    x,
    marks: [],
    use: [c => ((chart = c), { destroy() {} })],
  });
  const last = '1000.000000 kg';
  expect(chart.xPx(-3) + measured(getComputedStyle(el).fontFamily, last) / 2).toBeLessThanOrEqual(400);
  const root = el.firstElementChild!.getBoundingClientRect();
  expect(textOf(el, last).getBoundingClientRect().right).toBeLessThanOrEqual(root.left + 400);
});

test('a log axis inside one power of the base spreads its ticks over the axis without overlap', () => {
  const y = log({ label: '', domain: [2, 90] });
  const { lo, hi, ticks } = y.scale!(y, () => [0, 1], { length: 100, horizontal: false });
  const at = ticks.map(t => ((t.value - lo) / (hi - lo)) * 100);
  expect(at[0]).toBeLessThanOrEqual(25);
  expect(at.at(-1)).toBeGreaterThanOrEqual(75);
  for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThanOrEqual(22);
});

test('a legend toggle after an update that dropped a mark still moves the restacked bars', () => {
  const layer = (label: string) => bar({ x: [0, 1], y: [1, 1], stack: 's', color: RED, label });
  const moves = (drop: boolean) => {
    const [a, b, c] = [layer('A'), layer('B'), dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'C' })];
    const { chart, internals } = windowed({ y: { domain: [0, 3], label: '' }, marks: [a, b, c] });
    if (drop) chart.update({ marks: [a, b] });
    internals.hide(['A']);
    return internals.morph(0.5);
  };
  expect(moves(false)).toBe(true);
  expect(moves(true)).toBe(true);
});

test('a click on a polar or a blank frame calls onClick with the slice under it, and none in the margin', () => {
  for (const f of ['polar', 'blank'] as const) {
    const onClick = vi.fn();
    const slice = arcs({ values: [1], colors: [RED] });
    const { el } = windowed({
      frame: f,
      margin: { top: 10, right: 10, bottom: 10, left: 10 },
      marks: [slice],
      use: [onClickOf(onClick)],
    });
    click(el, 50, 50);
    click(el, 5, 50);
    expect(
      onClick.mock.calls.map(([hit]) => hit?.mark),
      f,
    ).toEqual([slice]);
  }
});

test.each(['down', 'right'] as const)(
  'a %s gradient on bars with values at or below zero on a log axis leaves gaps and draws the rest',
  toward => {
    const ax = log({ label: '', domain: [1, 100] });
    const [lows, highs] = [ax.col([0, 1, 0, 1]), ax.col([10, 0, -1, 10])];
    const [from, to] = [
      [0, 2, 4, 6],
      [1, 3, 5, 7],
    ];
    const upright = toward === 'down';
    const fill = gradient(RED, BLUE, toward);
    const marks = [
      bar(
        upright
          ? { x1: from, x2: to, y1: lows, y2: highs, fill, color: RED, label: 'a' }
          : { x1: lows, x2: highs, y1: from, y2: to, fill, color: RED, label: 'a' },
      ),
    ];
    const { el, internals } = windowed({
      dim: 0.3,
      ...(upright ? { y: ax } : { x: ax, y: { domain: [0, 10], label: '' } }),
      marks,
      selected: [{ id: 'a', rows: [0, 1, 2, 3] }],
    });
    const [drawn, gap] = upright
      ? [
          [65, 75],
          [5, 75],
        ]
      : [
          [25, 35],
          [25, 95],
        ];
    expect(pixel(el, drawn[0]!, drawn[1]!)[3]).toBe(255);
    expect(pixel(el, gap[0]!, gap[1]!)[3]).toBe(0);
    internals.focus(null, { mark: internals.marks()[0]!, row: 3 });
    expect(pixel(el, drawn[0]!, drawn[1]!)[3]).toBe(255);
  },
);

test('a step or a time unit too fine for the span gives way to the automatic ticks, and one just fine enough is kept', () => {
  const room = { length: 300, horizontal: true };
  const fine = stepped([0, 989], [0, 1], room, 1);
  expect(fine.ticks).not.toEqual(scale([0, 989], [0, 1], room).ticks);
  expect(fine.ticks.at(-1)).toBeGreaterThan(800);
  for (const hi of [990, 5000])
    expect(stepped([0, hi], [0, 1], room, 1), String(hi)).toEqual(scale([0, hi], [0, 1], room));

  const lo = Date.UTC(2026, 0, 1);
  const ticks = (axis: ReturnType<typeof time>, s: number) =>
    axis.scale!(axis, () => [lo, lo + s], { length: 600, horizontal: true }).ticks;
  const auto = time({ label: '' });
  const seconds = time({ label: '', unit: 'second' });
  const kept = ticks(seconds, 989e3);
  expect(kept).not.toEqual(ticks(auto, 989e3));
  expect(kept.every(t => (t.value - lo) % 1e3 === 0)).toBe(true);
  expect(kept.at(-1)!.value - lo).toBeGreaterThanOrEqual(900e3);
  expect(ticks(seconds, 990e3)).toEqual(ticks(auto, 990e3));
  const fives = time({ label: '', unit: 'minute', every: 5 });
  expect(ticks(fives, 4950 * 6e4)).toEqual(ticks(auto, 4950 * 6e4));
  // @ts-expect-error every is read only with a unit
  time({ label: '', every: 3 });
});

test('a fixed time unit gives way at its 991st aligned tick, counting a step that does not divide its period', () => {
  const values = (axis: ReturnType<typeof time>, lo: number, hi: number) =>
    axis.scale!(axis, () => [lo, hi]).ticks.map(t => t.value);
  const auto = time({ label: '' });
  // Every 59 seconds ticks at :00 and :59 of each minute.
  const odd = time({ label: '', unit: 'second', every: 59 });
  const kept = values(odd, 0, 29699e3);
  expect(kept).toHaveLength(990);
  expect(kept.at(-1)).toBe(29699e3);
  for (const hi of [29700e3, 54e6]) expect(values(odd, 0, hi), String(hi)).toEqual(values(auto, 0, hi));
  const fives = time({ label: '', unit: 'month', every: 5 });
  const months = values(fives, 0, Date.UTC(2299, 10, 1));
  expect(months).toHaveLength(990);
  expect(months.at(-1)).toBe(Date.UTC(2299, 10, 1));
  const past = Date.UTC(2300, 0, 1);
  expect(values(fives, 0, past)).toEqual(values(auto, 0, past));
  // A step of 20 days ticks once a month, so the walk runs past 1000 steps to the end of the domain.
  const days = values(time({ label: '', unit: 'day', every: 20 }), 0, 19e3 * 864e5);
  expect(days.at(-1)).toBe(Date.UTC(2022, 0, 1));
});

test('a fixed step from a fractional timestamp ticks whole seconds on every clock', () => {
  for (const axis of [
    time({ label: '', unit: 'second' }),
    time({ label: '', utc: false, unit: 'second' }),
    time({ label: '', timeZone: 'America/New_York', unit: 'second' }),
    time({ label: '', timeZone: 'Asia/Kolkata', unit: 'second' }),
  ]) {
    const values = (lo: number, hi: number) => axis.scale!(axis, () => [lo, hi]).ticks.map(t => t.value);
    expect(values(0.5, 3000.5)).toEqual([1000, 2000, 3000]);
    expect(values(-2000.5, -0.5)).toEqual([-2000, -1000]);
    expect(values(-0.5, 2000.25)).toEqual([0, 1000, 2000]);
  }
});

test('time ticks stop at the ends of the Date range and none come from a domain wholly past them', () => {
  for (const axis of [
    time({ label: '', unit: 'second' }),
    time({ label: '', utc: false, unit: 'second' }),
    time({ label: '', timeZone: 'America/New_York', unit: 'second' }),
    time({ label: '', timeZone: 'Asia/Kolkata', unit: 'second' }),
    time({ label: '', unit: 'year' }),
  ]) {
    const ticks = (lo: number, hi: number) => axis.scale!(axis, () => [lo, hi]).ticks;
    const clock = calendar(axis.timeZone ?? axis.utc);
    for (const end of [8.64e15, -8.64e15]) {
      const name = `${clock.zone} ${axis.unit} ${end}`;
      const past = end + Math.sign(end) * 2000;
      const shown = ticks(Math.min(end, past), Math.max(end, past));
      // A clock whose wall time at an end lies past the Date range cannot read that end.
      const readable = axis.unit === 'second' && !Number.isNaN(clock.offset(end));
      expect(
        shown.map(t => t.value),
        name,
      ).toEqual(readable ? [end] : []);
      expect(
        shown.filter(t => t.label.includes('NaN')),
        name,
      ).toEqual([]);
    }
    expect(ticks(1e16, 1e16 + 5000)).toEqual([]);
    expect(ticks(-1e16 - 5000, -1e16)).toEqual([]);
  }
});

test('time() and log() pass fit on to the axis, so a time x holds still and a log y fits the window', () => {
  const series = (label: string, to: number) => line({ x: [0, to], y: [0.5, 0.5], color: RED, label });
  for (const fit of ['all', undefined] as const) {
    const { internals } = windowed({
      x: time({ label: '', fit }),
      marks: [series('A', 10), series('B', 20)],
      hidden: ['B'],
    });
    expect(internals.view().x, String(fit)).toEqual(fit ? [0, 20] : [0, 10]);
  }
  for (const fit of ['window', undefined] as const) {
    const y = log({ label: '', domain: 'data', fit });
    const { internals } = windowed({
      x: { domain: [0, 20], label: '' },
      y,
      view: { x: [0, 5] },
      marks: [line({ x: [0, 10, 20], y: y.col([1, 10, 100]), color: RED })],
    });
    const [a, b] = internals.view().y;
    expect(a, String(fit)).toBeCloseTo(0, 9);
    expect(b, String(fit)).toBeCloseTo(fit ? 0.5 : 2, 9);
  }
});

test('log().col() types a readonly or Col-typed array by what it may return', () => {
  const y = log({ label: '' });
  const fixed: readonly number[] = [1, 10];
  const held: Col = [1, 10];
  expectTypeOf(y.col(fixed)).toEqualTypeOf<number[]>();
  expectTypeOf(y.col(new Float64Array(2))).toEqualTypeOf<Float64Array>();
  expectTypeOf(y.col(held)).toEqualTypeOf<number[] | Float64Array>();
  expect(y.col(fixed)).toEqual([0, 1]);
  expect(Array.isArray(y.col(held))).toBe(true);
  expect(y.col({ length: 1, 0: 100 })).toBeInstanceOf(Float64Array);
});

test('a candle is a body from open to close on a wick from low to high, in the rising or the falling colour', () => {
  const el = host();
  plot(el, { ...frame, marks: [candles()] });
  expect(pixel(el, 25, 60)).toEqual(GREEN_PIXEL);
  expect(pixel(el, 30, 25)).toEqual(GREEN_PIXEL);
  expect(pixel(el, 30, 85)).toEqual(GREEN_PIXEL);
  expect(pixel(el, 25, 25)[3]).toBe(0);
  expect(pixel(el, 30, 95)[3]).toBe(0);
  expect(pixel(el, 65, 50)).toEqual(RED_PIXEL);
  expect(pixel(el, 70, 15)).toEqual(RED_PIXEL);
  expect(pixel(el, 65, 75)[3]).toBe(0);

  const dimmed = host();
  plot(dimmed, {
    ...frame,
    dim: 0.2,
    marks: [candles()],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  hover(dimmed, 30, 25);
  expect(pixel(dimmed, 25, 60)).toEqual(GREEN_PIXEL);
  // Off the grid line at 0.5, which lies under a dimmed candle.
  expect(pixel(dimmed, 65, 45)[3]).toBe(51);
});

test('a click anywhere on a candle, its wick or the space beside the wick names its row and colour, and the axis makes room for whole candles', () => {
  const el = host();
  const onClick = vi.fn();
  let chart!: Internals;
  plot(el, { ...frame, marks: [candles()], use: [onClickOf(onClick), c => ((chart = c), { destroy() {} })] });
  click(el, 30, 25);
  click(el, 72, 15);
  click(el, 65, 50);
  click(el, 50, 50);
  click(el, 85, 15);
  click(el, 82, 50);
  click(el, 84, 50);
  expect(onClick.mock.calls.map(([hit]) => hit && [hit.row, hit.color, hit.y])).toEqual([
    [0, GREEN, 0.6],
    [1, RED, 0.3],
    [1, RED, 0.3],
    null,
    null,
    [1, RED, 0.3],
    null,
  ]);

  const fitted = host();
  plot(fitted, {
    ...frame,
    x: { domain: 'data', label: '' },
    marks: [candles()],
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(chart.xPx(2)).toBeCloseTo(0);
  expect(chart.xPx(8)).toBeCloseTo(100);
});

test('10,000 candles are drawn by WebGL as on the canvas, and the one pointed at stands out', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.2,
    marks: [candles(padded)],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  expect(pixel(el, 25, 60, 1)).toEqual(GREEN_PIXEL);
  expect(pixel(el, 30, 25, 1)).toEqual(GREEN_PIXEL);
  expect(pixel(el, 25, 25, 1)[3]).toBe(0);
  expect(pixel(el, 65, 50, 1)).toEqual(RED_PIXEL);
  expect(pixel(el, 70, 15, 1)).toEqual(RED_PIXEL);
  expect(pixel(el, 65, 75, 1)[3]).toBe(0);
  hover(el, 30, 25);
  expect(pixel(el, 25, 60, 1)).toEqual(GREEN_PIXEL);
  expect(pixel(el, 65, 50, 1)[3]).toBeLessThan(100);
});

test('a candle with a number missing draws nothing and answers no pointer', () => {
  const el = host();
  const onClick = vi.fn();
  plot(el, {
    ...frame,
    grid: false,
    marks: [
      candlestick({
        x: [3, 7],
        open: [0.2, 0.7],
        high: [NaN, 0.9],
        low: [0.1, 0.2],
        close: [0.6, 0.3],
        width: 2,
        color: RED,
      }),
    ],
    use: [onClickOf(onClick)],
  });
  expect(pixel(el, 25, 60)[3]).toBe(0);
  expect(pixel(el, 65, 50)).toEqual(RED_PIXEL);
  click(el, 25, 60);
  expect(onClick.mock.calls[0]![0]).toBeNull();
});
const y2 = { domain: [0, 100], label: '' } satisfies Axis;

test('a mark given yAxis y2 is drawn against the second axis, and on y while the chart has none', () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [flat(0.5), second([0.25, 0.25])] });
  expect(pixel(el, 50, 75)).toEqual(BLUE_PIXEL);
  expect(pixel(el, 50, 50)).toEqual(RED_PIXEL);
  chart.update({ y2: { domain: [0, 0.3125], label: '' } });
  expect(pixel(el, 50, 20)).toEqual(BLUE_PIXEL);
  expect(pixel(el, 50, 75)[3]).toBe(0);
  expect(pixel(el, 50, 50)).toEqual(RED_PIXEL);
  chart.update({ y2: undefined });
  expect(pixel(el, 50, 75)).toEqual(BLUE_PIXEL);
});

test('each y axis takes its extent from its own marks, and the second has its ticks and label on the right', () => {
  const { el, internals, chart } = windowed({
    width: 300,
    height: 200,
    margin: {},
    y: { domain: 'data', label: '' },
    y2: { domain: 'data', label: 'Right' },
    marks: [line({ x: [0, 10], y: [0.2, 0.8], color: RED }), second([200, 800], { curve: 'linear' })],
  });
  expect(internals.domain()).toEqual({ x: [0, 10], y: [0.2, 0.8], y2: [200, 800] });
  const right = 300 - internals.margin().right;
  expect(internals.margin().right).toBe(14 + 3 * 7 + 20);
  const box = el.getBoundingClientRect();
  const found = texts(el).filter(t => ['400', 'Right'].includes(t.text));
  expect(found.map(t => t.text).sort()).toEqual(['400', 'Right']);
  for (const t of found) expect(t.box.left - box.left).toBeGreaterThanOrEqual(right);
  expect(internals.yPx(400, 'y2')).toBeCloseTo(internals.yPx(0.4));
  const tick = found.find(t => t.text === '400')!.box;
  expect(tick.top + tick.height / 2 - box.top).toBeCloseTo(internals.yPx(400, 'y2'), 0);
  chart.update({ hidden: ['second'] });
  expect(internals.domain()).toEqual({ x: [0, 10], y: [0.2, 0.8], y2: [200, 800] });
});

test('a y window takes y2 through the same pixels, both are reported, and y2 may be given a window of its own', () => {
  const onViewChange = vi.fn();
  const { internals, chart } = windowed({ y2, marks: [flat(0.5), second([25, 25])], onViewChange });
  expect(internals.propose({ y: [0.25, 0.75] })).toBe(true);
  expect(internals.view()).toEqual({ x: [0, 10], y: [0.25, 0.75], y2: [25, 75] });
  expect(onViewChange).toHaveBeenLastCalledWith({ x: [0, 10], y: [0.25, 0.75], y2: [25, 75] });
  internals.propose({ y: [0.5, 0.75] });
  expect(internals.view().y2).toEqual([50, 75]);
  internals.propose({ y: undefined });
  expect(internals.view()).toEqual({ x: [0, 10], y: [0, 1], y2: [0, 100] });
  chart.update({ view: { y2: [10, 20] } });
  expect(internals.view()).toEqual({ x: [0, 10], y: [0, 1], y2: [10, 20] });
  expect(onViewChange).toHaveBeenCalledTimes(3);
  internals.propose({ x: [2, 6], y: [0, 1] });
  expect(internals.view()).toEqual({ x: [2, 6], y: [0, 1], y2: [10, 20] });
  internals.propose({ y: [0.25, 0.75] });
  expect(internals.view().y2).toEqual([12.5, 17.5]);
});

test('with fit window each y axis fits its own marks inside the x window, and neither is reported as a window', () => {
  const onViewChange = vi.fn();
  const { internals } = windowed({
    onViewChange,
    y: { domain: 'data', label: '', fit: 'window' },
    y2: { domain: 'data', label: '', fit: 'window' },
    view: { x: [0, 5] },
    marks: [line({ x: [0, 10], y: [0.2, 0.8], color: RED }), second([0, 100], { curve: 'linear' })],
  });
  expect(internals.view().y).toEqual([0.2, 0.5]);
  expect(internals.view().y2).toEqual([0, 50]);
  internals.propose({ x: [0, 2.5] });
  expect(internals.view().y2).toEqual([0, 25]);
  expect(onViewChange).toHaveBeenLastCalledWith({ x: [0, 2.5] });
});

const aligned = { domain: 'nice', label: '', align: sharedZero } satisfies Options['y2'];
const zeroes = (internals: Internals): [number, number] => [internals.yPx(0), internals.yPx(0, 'y2')];

test('align zero widens y2 alone so that zero is at the same height on both axes', () => {
  const mixed = windowed({
    y: nice,
    y2: aligned,
    marks: [level([-2, 8]), second([-10, 100], { curve: 'linear' })],
  });
  expect(mixed.internals.domain().y).toEqual([-2, 8]);
  const [lo, hi] = mixed.internals.domain().y2!;
  expect([lo, hi]).toEqual([expect.closeTo(-25), 100]);
  const [a, b] = zeroes(mixed.internals);
  expect(b).toBeCloseTo(a);
  expect(a).toBeCloseTo(80);

  const positive = windowed({
    y: nice,
    y2: aligned,
    marks: [level([2, 8]), second([10, 100], { curve: 'linear' })],
  });
  expect(positive.internals.domain()).toEqual({ x: [0, 10], y: [0, 8], y2: [0, 100] });
  const negative = windowed({
    y: nice,
    y2: aligned,
    marks: [level([-8, -2]), second([-100, -10], { curve: 'linear' })],
  });
  expect(negative.internals.domain()).toEqual({ x: [0, 10], y: [-8, 0], y2: [-100, 0] });
});

test('align zero widens y too when its zero is on an edge y2 cannot reach, so no data is cut', () => {
  const domains = (y: number[], y2: number[]) => {
    const { internals } = windowed({
      y: nice,
      y2: aligned,
      marks: [level(y), second(y2, { curve: 'linear' })],
    });
    const [a, b] = zeroes(internals);
    expect(b).toBeCloseTo(a);
    return internals.domain();
  };
  expect(domains([0, 10], [-1, 1])).toMatchObject({ y: [-10, 10], y2: [-1, 1] });
  expect(domains([-10, 0], [-1, 1])).toMatchObject({ y: [-10, 10], y2: [-1, 1] });
  expect(domains([-10, -2], [2, 10])).toMatchObject({ y: [-10, 10], y2: [-10, 10] });
  expect(domains([2, 10], [-10, -2])).toMatchObject({ y: [-10, 10], y2: [-10, 10] });
  expect(domains([0, 10], [-1, 3])).toMatchObject({ y: [expect.closeTo(-10 / 3), 10], y2: [-1, 3] });
});

test('align zero is skipped when it would move a fixed end, or while y or y2 has a window of its own', () => {
  const marks = [level([-2, 8]), second([-10, 100], { curve: 'linear' })];
  const of = (y2: Axis['domain'], more: Partial<Options> = {}) =>
    windowed({ y: nice, y2: { ...aligned, domain: y2 }, marks, ...more }).internals;
  expect(of([-5, 100]).domain()).toEqual({ x: [0, 10], y: [-2, 8], y2: [-5, 100] });
  expect(of([5, 100]).domain()).toEqual({ x: [0, 10], y: [-2, 8], y2: [5, 100] });
  expect(of([-5, 'nice']).domain()).toEqual({ x: [0, 10], y: [-2, 8], y2: [-5, 100] });
  const open = of(['nice', 100]).domain().y2!;
  expect(open[0]).toBeCloseTo(-25);
  const fixedY = windowed({ y: { domain: [-2, 8], label: '' }, y2: aligned, marks }).internals;
  expect(fixedY.domain().y2![0]).toBeCloseTo(-25);

  const plainY2 = of('nice', { y2: nice }).view().y2;
  const alignedY2 = of('nice').domain().y2!;
  for (const view of [{ y: [0, 4] }, { y2: [0, 50] }, { y: [0, 4], y2: alignedY2 }] as Options['view'][]) {
    const internals = of('nice', { view });
    const [a, b] = zeroes(internals);
    expect(Math.abs(a - b)).toBeGreaterThan(1);
    expect(internals.view()).toEqual({ x: [0, 10], y: view!.y ?? [-2, 8], y2: view!.y2 ?? plainY2 });
    expect(internals.fit({})).toEqual(internals.view());
  }
  const mixed = {
    marks: [
      line({ x: [0, 5, 10], y: [8, -2, 2], curve: 'linear', color: RED }),
      second([100, -10, 50], { x: [0, 5, 10], curve: 'linear' }),
    ],
  };
  const { y: equalY, y2: equalY2 } = of('nice', mixed).domain();
  const states = (k: 'y' | 'y2', equal: [number, number]) =>
    [
      { name: 'window', view: { [k]: k === 'y' ? [0, 4] : [0, 50] } },
      { name: 'equal', view: { [k]: equal } },
      { name: 'fitted', axis: { [k]: { ...(k === 'y' ? nice : aligned), fit: 'window' } } },
      { name: 'whole' },
    ] as { name: string; view?: Options['view']; axis?: Partial<Options> }[];
  for (const x of [undefined, [5, 10] as [number, number]])
    for (const sy of states('y', equalY))
      for (const sy2 of states('y2', equalY2!)) {
        const view = { ...(x && { x }), ...sy.view, ...sy2.view };
        const internals = of('nice', { ...mixed, ...sy.axis, ...sy2.axis, view });
        const shown = internals.view();
        const at = `x ${x ? 'window' : 'whole'}, y ${sy.name}, y2 ${sy2.name}`;
        if (view.y) expect(shown.y, at).toEqual(view.y);
        if (view.y2) expect(shown.y2, at).toEqual(view.y2);
        expect(internals.fit({ ...(x && { x }) }), at).toEqual(shown);
        if (sy.name !== 'window' && sy2.name !== 'window') {
          const [a, b] = zeroes(internals);
          expect(b, at).toBeCloseTo(a);
        }
      }
  const whole = of('nice');
  const predicted = whole.fit({ y: [0, 4], y2: undefined });
  whole.propose({ y: [0, 4], y2: undefined });
  expect(predicted).toEqual(whole.view());
  expect(whole.view().y2).toEqual(plainY2);
});

test('align zero keeps a window-fitted y or y2 aligned when the view onViewChange reported is fed back', () => {
  for (const k of ['y', 'y2'] as const)
    for (const echoWhole of [false, true]) {
      const at = `${k} fitted, other ${echoWhole ? 'given whole' : 'not given'}`;
      const onViewChange = vi.fn();
      const { chart, internals } = windowed({
        y: k === 'y' ? { ...nice, fit: 'window' } : nice,
        y2: k === 'y2' ? { ...aligned, fit: 'window' } : aligned,
        marks: [
          line({ x: [0, 5, 10], y: [8, -2, 2], curve: 'linear', color: RED }),
          second([100, -10, 50], { x: [0, 5, 10], curve: 'linear' }),
        ],
        onViewChange,
      });
      const other = k === 'y' ? 'y2' : 'y';
      internals.propose({ x: [5, 10], ...(echoWhole && { [other]: internals.domain()[other] }) });
      const shown = internals.view();
      expect(shown[other], at).toEqual(internals.domain()[other]);
      const [a, b] = zeroes(internals);
      expect(b, at).toBeCloseTo(a);
      const [reported] = onViewChange.mock.calls.at(-1)!;
      onViewChange.mockClear();
      chart.update({ view: reported });
      expect(internals.view(), at).toEqual(shown);
      expect(onViewChange, at).not.toHaveBeenCalled();
    }
});

test('align zero holds on a reversed y without moving its fixed ends', () => {
  const marks = [level([-2, 8]), second([-10, 100], { curve: 'linear' })];
  for (const domain of [
    [10, -10],
    [8, -2],
  ] as [number, number][]) {
    const { internals } = windowed({ y: { domain, label: '' }, y2: aligned, marks });
    const [a, b] = zeroes(internals);
    expect(b).toBeCloseTo(a);
    expect(internals.domain().y).toEqual(domain);
  }
});

test('align zero throws on a y or y2 that is not linear, naming the axis', () => {
  const marks = [level([1, 8]), second([1, 100], { curve: 'linear' })];
  const draw = (y: Axis, y2: Axis) => () =>
    plot(host(), { ...frame, y, y2: { ...y2, align: sharedZero }, marks });
  expect(draw(nice, log({ label: '' }))).toThrow(/^y2\.align sharedZero needs a linear y2,/);
  for (const y of [log({ label: '' }), time({ label: '' }), band({ label: '', categories: ['a', 'b'] })])
    expect(draw(y, nice)).toThrow(/^y2\.align sharedZero needs a linear y,/);
  expect(draw(nice, bare('nice'))).not.toThrow();
  const flatOf = (y2: Options['y2']) =>
    windowed({ y: nice, y2, marks: [level([-2, 8]), second([-10, 100], { curve: 'linear' })] });
  const { el, internals: flat } = flatOf({ ...bare('nice'), align: sharedZero });
  const [a, b] = zeroes(flat);
  expect(el.textContent).toBe(flatOf(bare('nice')).el.textContent);
  expect(b).toBeCloseTo(a);
  expect(flat.domain().y2![0]).toBeCloseTo(-25);
  const chart = plot(host(), { ...frame, y: nice, y2: aligned, marks });
  expect(() => chart.update({ y2: { ...log({ label: '' }), align: sharedZero } })).toThrow(/linear y2,/);
});

test("a step on y and on y2 goes with y2.align 'zero': zero sits at one height and each axis keeps its step", () => {
  const { layout } = laidOut({
    height: 300,
    y: ticked(nice, { step: 3 }),
    y2: { ...ticked(nice, { step: 40 }), align: sharedZero },
    marks: [level([-2, 8]), second([-10, 100], { curve: 'linear' })],
  });
  const { y, y2, yPx } = layout();
  expect(yPx!(0, 'y2')).toBeCloseTo(yPx!(0));
  expect([y!.domain, y!.ticks.map(t => t.label)]).toEqual([
    [-3, 9],
    ['-3', '0', '3', '6', '9'],
  ]);
  expect([y2!.domain, y2!.ticks.map(t => t.label)]).toEqual([
    [-40, 120],
    ['-40', '0', '40', '80', '120'],
  ]);
});

test('align zero holds after the marks change and while the x window moves', () => {
  const { internals, chart } = windowed({
    y: { ...nice, fit: 'window' },
    y2: { ...aligned, fit: 'window' },
    marks: [level([-2, 8]), second([-10, 100], { curve: 'linear' })],
  });
  const same = () => {
    const [a, b] = zeroes(internals);
    expect(b).toBeCloseTo(a);
  };
  same();
  chart.update({ marks: [level([-6, 4]), second([-10, 30], { curve: 'linear' })] });
  expect(internals.domain().y).toEqual([-6, 4]);
  same();
  internals.propose({ x: [5, 10] });
  expect(internals.view().y).toEqual([-1, 4]);
  same();
  internals.propose({ x: [6, 10] });
  same();
});

test('fit predicts the aligned spans shown while the x window moves, so a proposal that changes nothing is dropped', () => {
  for (const y2Fit of ['window', undefined] as const) {
    const onViewChange = vi.fn();
    const { internals } = windowed({
      y: { ...nice, fit: 'window' },
      y2: { ...aligned, fit: y2Fit },
      marks: [level([-6, 4]), second([-10, 30], { curve: 'linear' })],
      onViewChange,
    });
    internals.propose({ x: [5, 10] });
    expect(internals.fit({ x: [5, 10] }), y2Fit).toEqual(internals.view());
    expect(internals.fit({}), y2Fit).toEqual(internals.view());
    onViewChange.mockClear();
    expect(internals.propose({ x: [5, 10] }), y2Fit).toBe(false);
    expect(onViewChange).not.toHaveBeenCalled();
  }
});

test('y2.align as a string or any truthy value without check throws naming sharedZero at build and on update, which keeps the chart; undefined aligns nothing', () => {
  const marks = [level([-2, 8]), second([-10, 100], { curve: 'linear' })];
  const old = (align: string) => ({ ...nice, align }) as never;
  const zero = "plot: y2.align 'zero' is the sharedZero import";
  expect(() => plot(host(), { ...frame, y: nice, y2: old('zero'), marks })).toThrow(zero);
  expect(() => plot(host(), { ...frame, y: nice, y2: old('middle'), marks })).toThrow(
    "plot: y2.align 'middle' is the sharedZero import",
  );
  expect(() => plot(host(), { ...frame, frame: 'blank', y2: old('zero'), marks })).toThrow(zero);
  for (const align of [true, 1, {}])
    expect(() => plot(host(), { ...frame, y: nice, y2: old(align as never), marks })).toThrow(
      /^plot: y2\.align '.*' is the sharedZero import$/,
    );
  expect(windowed({ y: nice, y2: old(null as never), marks }).internals.domain().y2).toEqual([-20, 100]);
  const { chart, internals } = windowed({ y: nice, y2: aligned, marks });
  const shown = internals.view();
  expect(() => chart.update({ y2: old('zero') })).toThrow(zero);
  expect(internals.view()).toEqual(shown);
  const [a, b] = zeroes(internals);
  expect(b).toBeCloseTo(a);
  const unset = windowed({ y: nice, y2: { ...nice, align: undefined }, marks }).internals;
  expect(unset.domain().y2).toEqual([-20, 100]);
});

test('sharedZero set, cleared and set again by update() aligns, parts and aligns zero, with x whole or windowed', () => {
  const marks = [level([-2, 8]), second([-10, 100], { curve: 'linear' })];
  for (const x of [undefined, [5, 10] as [number, number]]) {
    const at = x ? 'x windowed' : 'x whole';
    const axis = { ...nice, fit: 'window' as const };
    const { chart, internals } = windowed({ y: axis, y2: axis, marks, ...(x && { view: { x } }) });
    const apart = () => {
      const [a, b] = zeroes(internals);
      return Math.abs(a - b);
    };
    expect(apart(), at).toBeGreaterThan(1);
    chart.update({ y2: { ...axis, align: sharedZero } });
    expect(apart(), at).toBeLessThan(0.01);
    expect(internals.fit({ ...(x && { x }) }), at).toEqual(internals.view());
    chart.update({ y2: axis });
    expect(apart(), at).toBeGreaterThan(1);
    chart.update({ y2: { ...axis, align: sharedZero } });
    expect(apart(), at).toBeLessThan(0.01);
    chart.update({ view: { ...(x && { x }), y: [0, 4] } });
    expect(internals.fit({ ...(x && { x }), y: [0, 4] }), at).toEqual(internals.view());
  }
});

test('a tooltip, a click and the pointer give a value on its mark’s own axis, and the values at the pointer on both', () => {
  const value = vi.fn((v: number) => String(v));
  const onClick = vi.fn();
  const onPointerChange = vi.fn();
  const { el, internals, chart } = windowed({
    y2,
    marks: [
      line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 4, label: 'first' }),
      second([25, 25]),
      dots({ x: [5], y: [25], r: [3], color: BLUE, label: 'dot', yAxis: 'y2' }),
    ],
    use: [
      onClickOf(onClick),
      onPointerChangeOf(onPointerChange),
      tooltip({ mode: 'x', title: String, value }),
    ],
  });
  hover(el, 50, 40);
  expect(value.mock.calls).toEqual([
    [0.5, 'y', 'first'],
    [25, 'y2', 'second'],
  ]);
  expect(onPointerChange).toHaveBeenLastCalledWith({ x: 5, y: 0.6, y2: 60 });
  click(el, 50, 75);
  const [hit, at] = onClick.mock.calls[0]!;
  expect([hit.mark.label, hit.y, at]).toEqual(['dot', 25, { x: 5, y: 0.25, y2: 25 }]);
  chart.update({ pointer: { x: 5, y2: 25 } });
  expect(internals.pointer()).toEqual({ x: 50, y: 75 });
});

test('bars or areas stacked under one name on the two y axes are two stacks, and dodged bars still share their slots', () => {
  const one = { domain: [0, 1], label: '' } satisfies Axis;
  const bars = host();
  plot(bars, {
    ...frame,
    grid: false,
    y2: one,
    marks: [
      bar({ x: [5], y: [0.5], stack: 's', color: RED }),
      bar({ x: [5], y: [0.25], stack: 's', color: BLUE, yAxis: 'y2' }),
    ],
  });
  expect(pixel(bars, 50, 90)).toEqual(BLUE_PIXEL);
  expect(pixel(bars, 50, 60)).toEqual(RED_PIXEL);
  expect(pixel(bars, 50, 40)[3]).toBe(0);

  const areas = host();
  const level = (y: number, color: string, more: object = {}) =>
    area({ x: [0, 10], y: [y, y], stack: 's', color, alpha: 1, ...more });
  plot(areas, {
    ...frame,
    grid: false,
    y2: one,
    marks: [level(0.5, RED), level(0.25, BLUE, { yAxis: 'y2' })],
  });
  expect(pixel(areas, 50, 90)).toEqual(BLUE_PIXEL);
  expect(pixel(areas, 50, 60)).toEqual(RED_PIXEL);
  expect(pixel(areas, 50, 40)[3]).toBe(0);

  const dodged = host();
  plot(dodged, {
    ...frame,
    y2: one,
    marks: [
      bar({ x: [5], y: [0.5], dodge: 'g', color: RED }),
      bar({ x: [5], y: [0.5], dodge: 'g', color: BLUE, yAxis: 'y2' }),
    ],
  });
  expect(pixel(dodged, 48, 90)).toEqual(RED_PIXEL);
  expect(pixel(dodged, 52, 90)).toEqual(BLUE_PIXEL);
});

test('a brush reports the second axis too, and a y rule may stand on it', () => {
  const onSelect = vi.fn();
  const { el } = windowed({
    y2,
    marks: [flat(0.5), rule({ y: 25, yAxis: 'y2', color: BLUE, width: 2 })],
    use: [brush({ axes: 'xy', onSelect })],
  });
  drag(el, [20, 20], [60, 60]);
  const range = onSelect.mock.calls[0]![0];
  expect(range.y.map((v: number) => +v.toFixed(6))).toEqual([0.4, 0.8]);
  expect(range.y2.map((v: number) => +v.toFixed(6))).toEqual([40, 80]);
  const [ruled] = rulesOf(el);
  expect(ruled!.top + ruled!.height / 2).toBeCloseTo(75, 0);
});

test('a second axis added or taken away by update() refits both axes to their own marks', () => {
  const { internals, chart } = windowed({
    y: { domain: 'data', label: '' },
    marks: [line({ x: [0, 10], y: [0.2, 0.8], color: RED }), second([200, 800], { curve: 'linear' })],
  });
  expect(internals.domain()).toEqual({ x: [0, 10], y: [0.2, 800] });
  chart.update({ y2: { domain: 'data', label: '' } });
  expect(internals.domain()).toEqual({ x: [0, 10], y: [0.2, 0.8], y2: [200, 800] });
  chart.update({ y2: undefined });
  expect(internals.domain()).toEqual({ x: [0, 10], y: [0.2, 800] });
});

test('beside a log y, a value on y2 stays as given in a tooltip, a click, the pointer, a window and a brush', () => {
  const y = log({ label: '', domain: [1, 10000] });
  const text = vi.fn(() => 'tip');
  const value = vi.fn(() => '');
  const onClick = vi.fn();
  const onPointerChange = vi.fn();
  const onViewChange = vi.fn();
  const onSelect = vi.fn();
  const marks = [
    dots({ x: [5], y: [25], r: [3], color: BLUE, label: 'dot', yAxis: 'y2' }),
    second([50, 50]),
    zone({ y1: 0, y2: 10, yAxis: 'y2', color: RED, alpha: 1 }),
  ];
  const options = { y, y2, marks, onViewChange } satisfies Partial<Options>;
  const told = [onClickOf(onClick), onPointerChangeOf(onPointerChange)];
  const near = windowed({ ...options, use: [...told, tooltip({ mode: 'nearest', text })] });
  expect(pixel(near.el, 20, 95)).toEqual(RED_PIXEL);
  expect(pixel(near.el, 20, 85)[3]).toBe(0);
  hover(near.el, 50, 75);
  expect(text).toHaveBeenCalledWith('dot', 5, 25, 0);
  const tip = tipRow(near.el, 'tip')!.getBoundingClientRect();
  const top = near.el.getBoundingClientRect().top;
  expect(Math.min(Math.abs(tip.top - top - 75), Math.abs(tip.bottom - top - 75))).toBeLessThan(24);
  expect(onPointerChange).toHaveBeenLastCalledWith({ x: 5, y: 10, y2: 25 });
  click(near.el, 50, 75);
  const [hit, at] = onClick.mock.calls[0]!;
  expect([hit.y, at.y2]).toEqual([25, 25]);
  near.chart.update({ pointer: { x: 5, y2: 25 } });
  expect(near.internals.pointer()).toEqual({ x: 50, y: 75 });
  near.internals.propose({ y: [1, 3] });
  expect(onViewChange).toHaveBeenLastCalledWith({ x: [0, 10], y: [10, 1000], y2: [25, 75] });

  hover(windowed({ ...options, use: [...told, tooltip({ mode: 'x', title: String, value })] }).el, 50, 40);
  expect(value).toHaveBeenCalledWith(50, 'y2', 'second');

  const brushed = windowed({ ...options, use: [...told, brush({ axes: 'xy', onSelect })] });
  drag(brushed.el, [20, 20], [60, 60]);
  expect(onSelect.mock.calls[0]![0].y2.map((v: number) => +v.toFixed(6))).toEqual([40, 80]);
});

test('dots stay on the canvas below 20,000 points and go to WebGL from there', () => {
  const [below, at] = [host(), host()];
  plot(below, { ...frame, marks: [pile(19_999)] });
  plot(at, { ...frame, marks: [pile(20_000)] });
  expect(below.querySelectorAll('canvas').length).toBe(1);
  expect(at.querySelectorAll('canvas').length).toBe(2);
});
