import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  a11y,
  animate,
  annotate,
  arcs,
  area,
  band,
  dark,
  gradient,
  bar,
  box,
  candlestick,
  crosshair,
  dots,
  errorBars,
  focusing,
  fonts,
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
  nearestOnLine,
  noHit,
  onClick as onClickOf,
  onHover as onHoverOf,
  onLayout as onLayoutOf,
  place,
  plot,
  rule,
  sequential,
  sync,
  table,
  ticks,
  time,
  toBlob,
  tooltip,
  whenSettled,
  zone,
  zoom,
} from '../src/index.js';
import type {
  Axis,
  BarOptions,
  Col,
  Feature,
  Font,
  FontOptions,
  Hover,
  Internals,
  LoupeAt,
  LoupeOptions,
  Mark,
  Options,
  TooltipOptions,
  TooltipSeries,
} from '../src/index.js';
import type { Prepared, View } from '../src/types.js';
import { captures } from '../src/chart.js';
import { glLayer } from '../src/gl.js';
import { footing, laidBars } from '../src/marks/bar.js';
import { standing } from '../src/marks/errorBars.js';
import { categoryAt } from '../src/features/describe.js';
import { kindsOf } from '../src/features/kinds.js';
import { extentOver, loupeOf as loupeWith } from '../src/features/loupe.js';
import { loupes } from '../src/features/pointing.js';
import { grouped as groupedTip, grouping } from '../src/features/tooltip.js';
import { GAP } from '../src/place.js';
import { comboChart } from '../src/charts/combo.js';
import { barChart, mount } from '../src/charts/index.js';
import {
  host,
  uiHost,
  pixel,
  hover,
  press,
  clickUnder,
  click,
  entriesOf,
  middleOf,
  nextFrame,
  shows,
  decode,
  twoFrames,
  swatchOf,
  tipRow,
  tipRowsOf,
  tipLines,
  tipBoxOf,
  tipBoxesOf,
  shadowAlphas,
  DARK_SHADOW,
  LIGHT_SHADOW,
  loupeBox,
  loupeDrawn,
  loupeTexts,
  boldRows,
  isBold,
  reddish,
  bluish,
  runOf,
  other,
  loupeBox as loupeOf,
  loupeBits,
  shownText,
  ruleCanvas,
  rulesOf,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import {
  ABC,
  BLUE,
  BLUE_PIXEL,
  BOTH,
  DAY,
  FIRST,
  GREEN,
  GREEN_PIXEL,
  INK,
  NAVY,
  NUMBERS,
  PALE,
  RED,
  RED_PIXEL,
  SPOTS,
  UI,
  WHITE,
  WHITE_TEXT,
  X_TIP,
  barLabels,
  crossesOf,
  dayOn,
  daysOf,
  eased,
  fakeClock,
  fitY,
  flat,
  frame,
  grab,
  imageOf,
  inFace,
  inFamily,
  labelsOf,
  lastLaid,
  leave,
  leftOf,
  lineA,
  linesAt,
  loupeNth,
  measured,
  pairOf,
  partway,
  pile,
  rgb,
  sameImage,
  series,
  seriesAB,
  settling,
  sidesOf,
  spots,
  textLeaves,
  twoLines,
  warnings,
  wide,
  wideCentre,
  windowed,
  xText,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

test('crosshair() spans the plot between its margins, at its edges too, in the colour the theme has now, and is gone with the chart', () => {
  const el = host();
  const margin = { top: 5, right: 20, bottom: 15, left: 10 };
  const chart = plot(el, { ...frame, margin, marks: twoLines(), use: [crosshair()] });
  const shown: [number, number, string[]][] = [
    [10, 50, ['10px']],
    [9.5, 50, []],
    [80, 50, ['80px']],
    [80.5, 50, []],
    [50, 5, ['50px']],
    [50, 4.5, []],
    [50, 85, ['50px']],
    [50, 85.5, []],
  ];
  for (const [x, y, lines] of shown) {
    hover(el, x, y);
    expect(linesAt(el), `${x}, ${y}`).toEqual(lines);
  }
  hover(el, 50, 50);
  const [cross] = crossesOf(el);
  expect([cross!.style.top, cross!.style.height]).toEqual(['5px', '80px']);
  chart.update({ theme: { ...light, muted: '#123456' } });
  expect(cross!.style.borderLeftColor).toBe('rgb(18, 52, 86)');
  expect(linesAt(el)).toEqual(['50px']);
  chart.update({ margin: { ...margin, top: 25 } });
  expect([cross!.style.top, cross!.style.height]).toEqual(['25px', '60px']);
  chart.destroy();
  expect(cross!.isConnected).toBe(false);
});

test("crosshair() takes a click's pin, the app's pointer with no y, and gives way to a legend entry", () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: twoLines(), use: [legend({ toggle: false }), crosshair()] });
  const entry = entriesOf(el)[0]!;
  hover(el, 30, 80);
  expect(linesAt(el)).toEqual(['30px']);
  entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
  expect(linesAt(el)).toEqual([]);
  hover(el, 30, 80);
  click(el, 30, 80);
  hover(el, 70, 80);
  leave(el);
  expect(linesAt(el)).toEqual(['30px']);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(linesAt(el)).toEqual([]);
  chart.update({ pointer: { x: 4 } });
  expect(linesAt(el)).toEqual(['40px']);
  chart.update({ pointer: null });
  expect(linesAt(el)).toEqual([]);
});

test('hover() with a snap between samples keeps the line at the pointer and reads the value at the sample', () => {
  const el = host();
  const ramp = line({ x: [0, 10], y: [0, 1], color: RED, label: 'r' });
  const snap = (x: number) => Math.round(x / 5) * 5;
  plot(el, {
    ...frame,
    marks: [ramp],
    use: [hoverOf({ ...X_TIP, snap } as TooltipOptions)],
  });
  hover(el, 63, 50);
  expect(tipLines(el)).toEqual(['x=5', 'r: 0.50']);
  expect(linesAt(el)).toEqual(['63px']);
});

test.each([false, true])('what hover() installs is not installed again beside it (hover last: %s)', last => {
  const near: TooltipOptions = { mode: 'nearest', text: label => label };
  const installed = (...use: Feature[]) => {
    const el = host();
    plot(el, { ...frame, marks: twoLines(), use: last ? use.toReversed() : use });
    const boxes = tipBoxesOf(el);
    return [boxes.length, crossesOf(el).length];
  };
  expect(installed(hoverOf(X_TIP))).toEqual([1, 1]);
  expect(installed(hoverOf(X_TIP), crosshair())).toEqual([1, 1]);
  expect(installed(hoverOf(X_TIP), tooltip(X_TIP), hoverFocus())).toEqual([1, 1]);
  expect(installed(hoverOf(X_TIP), hoverOf(X_TIP))).toEqual([1, 1]);
  expect(installed(hoverOf(near))).toEqual([1, 0]);
  expect(installed(hoverOf(near), crosshair())).toEqual([1, 1]);
  expect(installed(crosshair({ mode: 'nearest' }))).toEqual([0, 0]);
  expect(installed(crosshair({ mode: 'nearest' }), crosshair())).toEqual([0, 1]);
  // A preset's line is drawn unless a nearest crosshair() or preset comes before it.
  expect(installed(hoverOf(near), hoverOf(X_TIP))).toEqual([1, last ? 1 : 0]);
  expect(installed(hoverOf(X_TIP), crosshair({ mode: 'nearest' }))).toEqual([1, last ? 0 : 1]);
  // Two an app lists itself are both its wish.
  expect(installed(tooltip(X_TIP), tooltip(X_TIP), crosshair(), crosshair())).toEqual([2, 2]);

  const feature = hoverOf(X_TIP);
  expect(installed(feature)).toEqual([1, 1]);
  expect(installed(feature)).toEqual([1, 1]);
  expect(kindsOf(feature).toSorted()).toEqual(['crosshair', 'hoverFocus', 'tooltip']);
  expect(kindsOf(hoverOf(near)).toSorted()).toEqual(['crosshair', 'hoverFocus', 'tooltip']);
  expect(kindsOf(zoom())).toEqual([]);
});

test("mount()'s tooltip lights what it names in the mode it has now, and once it is gone only a dim given lights", () => {
  const el = host();
  const tip = { mode: 'nearest', text: (label: string) => label } as const;
  const chart = mount(el, {
    ...frame,
    defaults: false,
    theme: 'light',
    grid: false,
    dim: 0.3,
    marks: spots(),
    tooltip: tip,
  });
  const lit = () => SPOTS.at.map(([x, y]) => pixel(el, x, y)[3] === 255);
  hover(el, 30, 50);
  expect(lit()).toEqual(FIRST);
  chart.update({ tooltip: { mode: 'x', title: String, value: String } });
  hover(el, 30, 50);
  expect(lit()).toEqual(BOTH);
  hover(el, 20, 50);
  expect(lit()).toEqual(FIRST);
  chart.update({ tooltip: undefined });
  hover(el, 30, 50);
  expect(lit()).toEqual(FIRST);
  chart.update({ dim: undefined });
  hover(el, 30, 50);
  expect(lit()).toEqual(BOTH);
});

test('what was lit last is let go once the dim is back, and kept through a picture taken on the way', () => {
  const el = host();
  let internals!: Internals;
  let paint!: () => void;
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    ...ABC,
    use: [
      c => {
        internals = c;
        c.onPaint(draw => (paint = draw)());
        return { destroy() {} };
      },
    ],
  });
  const other = () => pixel(el, 50, internals.yPx(0.55))[3]!;
  internals.focus('A');
  internals.shade(0.5);
  internals.focus(null);
  const partial = other();
  expect(partial).toBeLessThan(255);
  captures.get(chart)!();
  expect(other()).toBe(255);
  paint();
  expect(other()).toBe(partial);

  internals.shade();
  paint();
  internals.shade(0.5);
  paint();
  expect(other()).toBe(255);
});

const nearestFocus = () => hoverFocus({ mode: 'nearest' });
/** `n` bars of each id, two of them in the plot, hovered at (across, up) from the start of the category axis and from zero. */
const hoverable = (
  o: Partial<Options>,
  lying: boolean,
  ids: string[],
  n: number,
  more: Partial<BarOptions> = { dodge: 'd' },
) => {
  const [at, one] = [Float64Array.from({ length: n }, (_, i) => i), new Float64Array(n).fill(1)];
  const marks = ids.map((id, i) =>
    bar({
      ...(lying ? { x: one, y: at, horizontal: true } : { x: at, y: one }),
      color: [RED, BLUE][i]!,
      label: id,
      hoverColor: GREEN,
      ...more,
    } as BarOptions),
  );
  const [cats, values]: Axis[] = [
    { domain: [-0.5, 1.5], label: '' },
    { domain: [0, 4], label: '' },
  ];
  const made = windowed({
    grid: false,
    x: lying ? values : cats,
    y: lying ? cats : values,
    marks,
    ...o,
    use: [nearestFocus(), ...(o.use ?? [])],
  });
  const nth = n > 2 ? 1 : 0;
  expect(made.el.querySelectorAll('canvas')).toHaveLength(nth + 1);
  const spot = (across: number, up: number) =>
    lying ? ([up, 100 - across] as const) : ([across, 100 - up] as const);
  return {
    ...made,
    to: (across: number, up: number) => hover(made.el, ...spot(across, up)),
    seen: (across: number, up: number) => pixel(made.el, ...spot(across, up), nth),
  };
};

test.each([
  ['canvas', false, 2],
  ['canvas', true, 2],
  ['WebGL', false, 10_000],
  ['WebGL', true, 10_000],
] as const)(
  'hoverColor fills the one bar under the pointer, dodged, stacked or alone, at any dim, on %s, lying: %s',
  (_, lying, n) => {
    for (const dim of [0.3, 1]) {
      const faded = (p: number[]) => (dim === 1 ? expect(p[3]).toBe(255) : expect(p[3]).toBeLessThan(100));
      const dodged = hoverable({ dim }, lying, ['A', 'B'], n);
      const of = () => [15, 35, 65, 85].map(u => dodged.seen(u, 10));
      const rest = [RED_PIXEL, BLUE_PIXEL, RED_PIXEL, BLUE_PIXEL];
      expect(of()).toEqual(rest);
      dodged.to(35, 10);
      expect([of()[1], of()[3]]).toEqual([GREEN_PIXEL, BLUE_PIXEL]);
      faded(of()[0]!);
      dodged.to(85, 10);
      expect([of()[1], of()[3]]).toEqual([BLUE_PIXEL, GREEN_PIXEL]);
      dodged.to(50, 80);
      expect(of()).toEqual(rest);

      const stacked = hoverable({ dim }, lying, ['A', 'B'], n, { stack: 's' });
      stacked.to(25, 40);
      expect([stacked.seen(25, 40), stacked.seen(75, 40)]).toEqual([GREEN_PIXEL, BLUE_PIXEL]);
      faded(stacked.seen(25, 10));

      const alone = hoverable({ dim }, lying, ['A'], n);
      alone.to(25, 10);
      expect(alone.seen(25, 10)).toEqual(GREEN_PIXEL);
      faded(alone.seen(75, 10));
    }
  },
);

test.each([
  ['canvas', 2],
  ['WebGL', 10_000],
])('hoverColor wins over colors, a fill and a gradient, rounded or not, on %s', (_, n) => {
  for (const o of [
    { colors: Array(n).fill(BLUE) },
    { fill: BLUE },
    { fill: gradient(RED, BLUE) },
    { radius: 4 },
    { hoverColor: 'rgb(0 255 0)' },
  ]) {
    const { to, seen } = hoverable({}, false, ['A'], n, { dodge: 'd', ...o });
    const was = seen(75, 10);
    to(25, 10);
    expect(seen(25, 10), JSON.stringify(o)).toEqual(GREEN_PIXEL);
    expect(seen(75, 10), JSON.stringify(o)).toEqual(was);
  }
});

test('hoverColor draws nothing without hoverFocus(), and the bar hovered by it alone is redrawn once', () => {
  const none = windowed({
    x: { domain: [0, 2], label: '' },
    marks: [bar({ x: [0.5], y: [0.5], dodge: 'd', color: RED, hoverColor: GREEN })],
    use: [tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  hover(none.el, 25, 90);
  expect(pixel(none.el, 25, 90)).toEqual(RED_PIXEL);

  const { to, seen } = hoverable({ dim: 0.3 }, false, ['A', 'B'], 2);
  to(35, 10);
  const fill = vi.spyOn(CanvasRenderingContext2D.prototype, 'clearRect');
  onTestFinished(() => fill.mockRestore());
  to(36, 10);
  expect(fill).not.toHaveBeenCalled();
  to(85, 10);
  expect(fill).toHaveBeenCalledTimes(1);
  expect(seen(85, 10)).toEqual(GREEN_PIXEL);
});

test.each([
  ['canvas', 2],
  ['WebGL', 10_000],
])('toBlob prints the hovered bar in its own colour, and leaves it lit on %s', async (_, n) => {
  const { chart, to, seen } = hoverable({ dim: 0.3 }, false, ['A'], n);
  to(25, 10);
  const printed = toBlob(chart, { scale: 1 });
  expect(seen(25, 10)).toEqual(GREEN_PIXEL);
  const png = await decode(await printed);
  expect(png.at(25, 90)).toEqual(RED_PIXEL);
  expect(png.at(75, 90)).not.toEqual(RED_PIXEL);
});

test.each(['move', 'cross-fade', 'reveal', 'fade'] as const)(
  'toBlob partway through a %s prints the hovered bar in its own colour, and leaves the frame on screen',
  async kind => {
    fakeClock();
    const el = host();
    const entrance = kind === 'reveal' || kind === 'fade';
    const marks = (...y: number[]) => [
      bar({
        x1: y.map((_, i) => 1 + 4 * i),
        x2: y.map((_, i) => 3 + 4 * i),
        y,
        color: RED,
        hoverColor: GREEN,
      }),
    ];
    const chart = plot(el, {
      ...frame,
      marks: marks(0.2, 0.2),
      use: [nearestFocus(), animate({ duration: 600, enter: kind === 'fade' ? kind : 'reveal' })],
    });
    if (!entrance) vi.advanceTimersByTime(700);
    else vi.advanceTimersByTime(100);
    hover(el, 20, 85);
    if (!entrance) {
      chart.update({ marks: kind === 'move' ? marks(0.8, 0.8) : marks(0.8, 0.8, 0.8) });
      vi.advanceTimersByTime(100);
    }
    const before = imageOf(el);
    expect(pixel(el, 20, 85)[1]).toBeGreaterThan(0);
    const png = await decode(await toBlob(chart, { scale: 1 }));
    expect([png.at(20, 85), png.at(60, 85)]).toEqual([RED_PIXEL, RED_PIXEL]);
    expect(png.at(20, 25)).toEqual(kind === 'cross-fade' ? RED_PIXEL : WHITE);
    expect(sameImage(imageOf(el), before)).toBe(true);
    vi.advanceTimersByTime(700);
    expect(pixel(el, 20, 85)).toEqual(GREEN_PIXEL);
  },
);

test('toBlob partway through an entrance prints the hovered WebGL bar in its own colour, and leaves the layer uncovered so far', async () => {
  fakeClock();
  const el = host();
  const x = Array.from({ length: 10_000 }, (_, i) => i);
  const chart = plot(el, {
    ...frame,
    x: { domain: [-0.5, 1.5], label: '' },
    marks: [bar({ x, y: x.map(() => 0.5), dodge: 'd', color: RED, hoverColor: GREEN })],
    use: [nearestFocus(), animate({ duration: 600 })],
  });
  vi.advanceTimersByTime(100);
  hover(el, 25, 90);
  const layer = el.querySelectorAll('canvas')[1]!.style;
  const clip = layer.clipPath;
  expect(clip).toContain('polygon');
  const printed = toBlob(chart, { scale: 1 });
  expect([pixel(el, 25, 90, 1), layer.clipPath]).toEqual([GREEN_PIXEL, clip]);
  const png = await decode(await printed);
  expect([png.at(25, 90), png.at(75, 90)]).toEqual([RED_PIXEL, RED_PIXEL]);
});

test.each([
  ['canvas', 2],
  ['WebGL', 10_000],
])('a hover hides the outline of a selected bar, the hovered one too, until it ends, on %s', (_, n) => {
  const { el, to, seen } = hoverable({ dim: 0.3, selected: [{ id: 'A', rows: [1] }] }, false, ['A'], n);
  expect([seen(75, 10), seen(55, 10)]).toEqual([RED_PIXEL, INK]);
  to(75, 10);
  expect([seen(75, 10), seen(55, 10)]).toEqual([GREEN_PIXEL, GREEN_PIXEL]);
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  expect([seen(75, 10), seen(55, 10)]).toEqual([RED_PIXEL, INK]);
});

test('the hovered bar keeps its colour through a move of the data under a resting pointer and as the pointer crosses bars, and neither cuts the move short', () => {
  fakeClock();
  const el = host();
  const pair = (y2: number, hoverColor?: string) =>
    bar({ x1: [1, 5], x2: [3, 7], y1: [0, 0], y2: [y2, y2], color: RED, label: 'a', hoverColor });
  const other = bar({ x1: [8], x2: [10], y1: [0], y2: [0.5], color: RED, label: 'b' });
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: [pair(0.2, GREEN), other],
    use: [nearestFocus(), animate({ duration: 600 })],
  });
  vi.advanceTimersByTime(700);
  hover(el, 20, 85);
  expect(pixel(el, 20, 85)).toEqual(GREEN_PIXEL);
  chart.update({ marks: [pair(0.8, BLUE), other] });
  vi.advanceTimersByTime(150);
  expect([pixel(el, 20, 85), pixel(el, 20, 35)[3]]).toEqual([BLUE_PIXEL, 0]);
  hover(el, 60, 85);
  vi.advanceTimersByTime(20);
  expect([pixel(el, 20, 85), pixel(el, 60, 85), pixel(el, 60, 35)[3]]).toEqual([RED_PIXEL, BLUE_PIXEL, 0]);
  vi.advanceTimersByTime(700);
  chart.update({ marks: [pair(0.2), other] });
  vi.advanceTimersByTime(20);
  expect([pixel(el, 60, 85), pixel(el, 60, 40)]).toEqual([RED_PIXEL, RED_PIXEL]);
});

test('a hover during an entrance or a cross-fade stays once it is over', () => {
  fakeClock();
  const el = host();
  const marks = (...y: number[]) => [
    bar({ x1: y.map((_, i) => 1 + 4 * i), x2: y.map((_, i) => 3 + 4 * i), y, color: RED, hoverColor: GREEN }),
  ];
  const chart = plot(el, { ...frame, marks: marks(0.5), use: [nearestFocus(), animate({ duration: 600 })] });
  vi.advanceTimersByTime(300);
  hover(el, 20, 85);
  vi.advanceTimersByTime(700);
  expect(pixel(el, 20, 85)).toEqual(GREEN_PIXEL);
  chart.update({ marks: marks(0.5, 0.5) });
  vi.advanceTimersByTime(150);
  hover(el, 60, 85);
  vi.advanceTimersByTime(700);
  expect([pixel(el, 20, 85), pixel(el, 60, 85)]).toEqual([RED_PIXEL, GREEN_PIXEL]);
});

test('a hovered bar loses its colour when the pointer is on the legend, its series is hidden or its row goes', () => {
  const { el, chart, internals } = windowed({
    height: 140,
    x: { domain: [0, 10], label: '' },
    marks: [
      bar({ x1: [1, 5], x2: [3, 7], y: [0.5, 0.5], color: RED, hoverColor: GREEN, label: 'a' }),
      bar({ x1: [8], x2: [9], y: [0.5], color: BLUE, label: 'b' }),
    ],
    use: [nearestFocus(), legend()],
  });
  const y = internals.yPx(0.25);
  const seen = () => pixel(el, 60, y);
  hover(el, 60, y);
  expect(seen()).toEqual(GREEN_PIXEL);
  const entry = entriesOf(el)[1]!;
  entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
  expect(seen()).toEqual(RED_PIXEL);
  hover(el, 60, y);
  expect(seen()).toEqual(GREEN_PIXEL);
  chart.update({ hidden: ['a'] });
  chart.update({ hidden: [] });
  expect(seen()).toEqual(GREEN_PIXEL);
  chart.update({
    marks: [bar({ x1: [1], x2: [3], y: [0.5], color: RED, hoverColor: GREEN, label: 'a' })],
  });
  expect([pixel(el, 20, y), seen()[3]]).toEqual([RED_PIXEL, 0]);
});

test("in mode 'x' a bar takes its hoverColor under the pointer, but not while a line near it is lit", () => {
  const { el } = windowed({
    grid: false,
    marks: [
      bar({ x1: [1, 5], x2: [4, 8], y: [0.8, 0.8], color: BLUE, hoverColor: GREEN, label: 'Bars' }),
      line({ x: [0, 10], y: [0.9, 0.9], color: RED, label: 'Line' }),
    ],
    dim: 0.3,
    use: [hoverFocus()],
  });
  hover(el, 25, 60);
  expect([pixel(el, 25, 60), pixel(el, 65, 60)]).toEqual([GREEN_PIXEL, BLUE_PIXEL]);
  hover(el, 25, 25);
  expect([pixel(el, 25, 60)[1], pixel(el, 25, 60)[3]]).toEqual([0, 77]);
  hover(el, 45, 60);
  expect(pixel(el, 25, 60)).toEqual(BLUE_PIXEL);
});

test("tooltip({ mode: 'x' }) over bar() lists a row per bar series at the category that holds x, padding included, and none at a missing one", () => {
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [-0.5, 3.5], label: '' },
    marks: [
      bar({ x: [0, 1, 2, 3], y: [0.1, 0.2, 0.3, 0.4], dodge: 'd', color: RED, label: 'a' }),
      bar({ x: [0, 2, 3], y: [0.5, 0.6, NaN], dodge: 'd', color: BLUE, label: 'b' }),
    ],
    use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(2)}`, value: y => y.toFixed(1) })],
  });
  // 25 px a category: x = px / 25 - 0.5, and each category's bars take 0.8 of it.
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  expect(at(23.75)).toEqual(['x=0.45', 'a: 0.1', 'b: 0.5']);
  expect(at(26.25)).toEqual(['x=0.55', 'a: 0.2']);
  expect(at(37.5)).toEqual(['x=1.00', 'a: 0.2']);
  expect(at(62.5)).toEqual(['x=2.00', 'a: 0.3', 'b: 0.6']);
  expect(at(87.5)).toEqual(['x=3.00', 'a: 0.4']);
});

/** What a mark read by intervals shows at x on a chart whose category is `pitch` wide. */
const readAt = (k: Mark, pitch?: number) => (v: number) => {
  const i = k.rows!.holding!(v, pitch);
  return i < 0 ? undefined : k.rows!.at(i);
};

test('bar() reads by x the row whose interval holds it: a bin from end to end, the later of two at a shared end, a laid bar its category', () => {
  const bins = bar({ x1: [2, 0, 2], x2: [3, 1, 1], y: [0.6, 0.2, 0.4], color: RED, label: 'n' });
  const read = (v: number) => bins.sampleAtX!(v);
  expect([-0.01, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.01, NaN].map(read)).toEqual([
    undefined,
    0.2,
    0.2,
    0.4,
    0.4,
    0.6,
    0.6,
    0.6,
    undefined,
    undefined,
  ]);
  expect(Array.from(bins.rows!.x)).toEqual([0.5, 1.5, 2.5]);
  expect([0, 1, 2].map(i => bins.rows!.row!(i))).toEqual([1, 2, 0]);
  expect(bins.rows!.holding!(2.5)).toBe(2);
  const laid = bar({ x: [2, 0], y: [0.3, NaN], dodge: 'd', color: RED, label: 'a' });
  // With no chart to give its category, a laid bar reads its own width: it guesses none from its rows.
  expect([0, 1.59, 1.6, 2.4, 2.41].map(v => laid.sampleAtX!(v))).toEqual([
    undefined,
    undefined,
    0.3,
    0.3,
    undefined,
  ]);
  for (const pitch of [NaN, -1, 0]) expect([1.59, 1.6].map(readAt(laid, pitch))).toEqual([undefined, 0.3]);
  expect([-1.01, -0.5, 0.5, 1, 1.5, 2.5, 3, 3.01].map(readAt(laid, 2))).toEqual([
    undefined,
    undefined,
    undefined,
    0.3,
    0.3,
    0.3,
    0.3,
    undefined,
  ]);
  expect(Array.from(laid.rows!.x)).toEqual([0, 2]);
  expect(laid.rows!.holding!(0)).toBe(0);
  const stacked = bar({ x: [0], y: [0.2], stack: 's', color: RED });
  expect(stacked.sampleAtX!(0)).toBe(0.2);
  expect(bar({ x1: [NaN, 0], x2: [1, 1], y: [1, 2], color: RED }).rows!.x).toEqual(Float64Array.of(0.5));
  expect(bar({ x1: [], x2: [], y: [], color: RED }).sampleAtX!(0)).toBeUndefined();
  for (const lying of [
    bar({ x: [0.5], y: [0], dodge: 'd', horizontal: true, color: RED }),
    bar({ x: [1], y1: [0], y2: [1], color: RED }),
  ])
    for (const key of ['sampleAtX', 'rows']) expect(lying).not.toHaveProperty(key);
});

test('bar() reads by x where intervals nest or overlap, from the centres ascending, a laid bar over its width where that is wider than its category, and bounds near the largest double', () => {
  const nested = bar({ x1: [0, 2], x2: [10, 3], y: [1, 2], color: RED });
  expect([0, 1.9, 2, 2.5, 3, 3.1, 5, 10, 10.1].map(v => nested.sampleAtX!(v))).toEqual([
    1,
    1,
    2,
    2,
    2,
    1,
    1,
    1,
    undefined,
  ]);
  expect(Array.from(nested.rows!.x)).toEqual([2.5, 5]);
  expect([0, 1].map(i => nested.rows!.row!(i))).toEqual([1, 0]);
  expect(nested.rows!.holding!(5)).toBe(1);
  const fromZero = bar({ x: [3, 2, 1], y: [0.3, 0.2, 0.1], color: RED });
  expect([-0.1, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map(v => fromZero.sampleAtX!(v))).toEqual([
    undefined,
    0.1,
    0.1,
    0.1,
    0.2,
    0.2,
    0.3,
    0.3,
    undefined,
  ]);
  expect(Array.from(fromZero.rows!.x)).toEqual([0.5, 1, 1.5]);
  const day = 86_400_000;
  const daily = bar({ x: [0, day], y: [1, 2], stack: 's', width: day * 0.8, color: RED });
  expect([0.39, 0.4, 0.41].map(v => daily.sampleAtX!(v * day))).toEqual([1, 1, undefined]);
  expect([-0.51, -0.5, 0, 0.45, 0.5, 1.5, 1.51].map(v => readAt(daily, day)(v * day))).toEqual([
    undefined,
    1,
    1,
    1,
    2,
    2,
    undefined,
  ]);
  const wide = bar({ x: [0, 3], y: [1, 2], dodge: 'd', width: 2, color: RED });
  expect([-1.51, -1.5, 0.9, 1.5, 2, 4.5, 4.51].map(readAt(wide, 3))).toEqual([
    undefined,
    1,
    1,
    2,
    2,
    2,
    undefined,
  ]);
  const close = bar({ x: [0, 0.5, 1], y: [1, 2, 3], stack: 's', width: 0.4, color: RED });
  expect([-0.26, -0.25, 0.1, 0.2, 0.25, 0.3, 1.25, 1.26].map(readAt(close, 0.5))).toEqual([
    undefined,
    1,
    1,
    1,
    2,
    2,
    3,
    undefined,
  ]);
  const crowded = bar({ x: [0, 0.5], y: [1, 2], dodge: 'd', color: RED });
  expect([-0.4, 0.05, 0.1, 0.9, 0.91].map(readAt(crowded, 0.5))).toEqual([1, 1, 2, 2, undefined]);
  const lone = bar({ x: [NaN, Infinity, 4], y: [1, 2, 3], dodge: 'd', color: RED });
  expect([3.49, 3.5, 4.5, 4.51].map(readAt(lone, 1))).toEqual([undefined, 3, 3, undefined]);
  expect(Array.from(lone.rows!.x)).toEqual([4]);
  const far = bar({ x: [1.7e308, 1e308], y: [1, 2], dodge: 'd', color: RED });
  expect([1.79e308, 1.3e308, 0.66e308, 0.64e308].map(readAt(far, 0.7e308))).toEqual([1, 2, 2, undefined]);
  const huge = bar({ x1: [1e308, -Infinity], x2: [1.1e308, 0], y: [1, 2], color: RED });
  expect(huge.sampleAtX!(1.05e308)).toBe(1);
  expect(Array.from(huge.rows!.x)).toEqual([1e308 / 2 + 1.1e308 / 2]);
});

test('bar() reads by x no value where either end of a floating bar is missing, a zero kept, and a laid bar by the category it is given', () => {
  const floating = bar({
    x1: [0, 2, 4, 6],
    x2: [1, 3, 5, 7],
    y1: [NaN, 0, 0, -1],
    y2: [5, NaN, 0, 0],
    color: RED,
  });
  expect([0.5, 2.5, 4.5, 6.5].map(v => floating.sampleAtX!(v))).toEqual([undefined, undefined, 0, 0]);
  expect(Array.from(floating.rows!.x)).toEqual([0.5, 2.5, 4.5, 6.5]);
  const a = bar({ x: [0, 1, 2], y: [0.1, 0.2, 0.3], dodge: 'd', color: RED });
  const b = bar({ x: [2, 0], y: [0.6, 0.5], dodge: 'd', color: BLUE });
  expect(b.sampleAtX!(1)).toBeUndefined();
  const [, together] = a.arrange!.lay([a, b]);
  expect([-0.5, 0.49, 0.51, 1, 1.49, 1.5, 2.5, 2.51].map(readAt(together!, 1))).toEqual([
    0.5,
    0.5,
    undefined,
    undefined,
    undefined,
    0.6,
    0.6,
    undefined,
  ]);
  const low = bar({ x: [0, 1], y: [NaN, 0], stack: 's', color: RED });
  const high = bar({ x: [0, 1], y: [2, 3], stack: 's', color: BLUE });
  const [under, over] = low.arrange!.lay([low, high]);
  expect([0, 1].map(v => under!.sampleAtX!(v))).toEqual([undefined, 0]);
  expect([0, 1].map(v => over!.sampleAtX!(v))).toEqual([2, 3]);
});

test("tooltip({ mode: 'x' }) and hoverFocus() read no bar at a band category no bar has", () => {
  const el = host();
  plot(el, {
    ...frame,
    x: band({ label: '', categories: ['A', 'B', 'C'] }),
    marks: [bar({ x: [0, 2], y: [0.5, 0.7], dodge: 'd', color: BLUE, hoverColor: GREEN, label: 'a' })],
    use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(2)}`, value: y => y.toFixed(1) }), hoverFocus()],
  });
  // 100/3 px a category, B's centred at 50; C's bar takes 70 to 96.7 of C's 66.7 to 100.
  const at = (px: number) => (hover(el, px, 80), tipLines(el));
  expect(at(50)).toEqual(['x=1.00']);
  expect(pixel(el, 85, 80)).toEqual(BLUE_PIXEL);
  expect(at(65)).toEqual(['x=1.00']);
  expect(at(68)).toEqual(['x=2.00', 'a: 0.7']);
  expect(pixel(el, 85, 80)).toEqual(GREEN_PIXEL);
});

test('categoryAt() gives the index of the category x is in, kept to the categories, and that category', () => {
  const c = ['A', 'B', 'C', 'D'];
  expect([-5, -0.5, 0.49, 1.4, 1.5, 3.4, 9].map(x => categoryAt(c, x))).toEqual([
    [0, 'A'],
    [0, 'A'],
    [0, 'A'],
    [1, 'B'],
    [2, 'C'],
    [3, 'D'],
    [3, 'D'],
  ]);
  expect(Object.is(categoryAt(c, -0.5)[0], 0)).toBe(true);
});

test("mode 'x' gives a band axis' title its column's index and category in the box, the live region and the table, and a line reads between columns", async () => {
  const el = host();
  const t = {
    mode: 'x',
    title: (x: number, c?: string) => `${x} ${c}`,
    value: (y: number) => y.toFixed(2),
  } as const;
  plot(el, {
    ...frame,
    x: band({ label: '', categories: ['A', 'B', 'C', 'D'] }),
    marks: [line({ x: [0, 1, 2, 3], y: [0.2, 0.4, 0.8, 0.6], color: BLUE, label: 'l' })],
    use: [tooltip(t), a11y(t), table(t)],
  });
  // 25 px a category, A's centred at 12.5.
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  expect(at(47.5)).toEqual(['1 B', 'l: 0.56']);
  expect(at(50)).toEqual(['2 C', 'l: 0.60']);
  expect(at(1)[0]).toBe('0 A');
  expect(at(99)[0]).toBe('3 D');
  groupOf(el).focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  expect(said(el)).toEqual(['1 B', 'l: 0.40']);
  viewData(el).focus();
  await userEvent.keyboard('{Enter}');
  expect(dataOf(el)!.body.map(r => r[0])).toEqual(['0 A', '1 B', '2 C', '3 D']);
});

test("mode 'x' calls the title with x alone on a band axis of no categories, in the box and the table", async () => {
  const given: unknown[][] = [];
  const t = { mode: 'x', title: (...args: unknown[]) => (given.push(args), 'x'), value: String } as const;
  const el = host();
  plot(el, {
    ...frame,
    x: band({ label: '', categories: [] }),
    marks: [line({ x: [0], y: [0.5], color: BLUE, label: 'l' })],
    use: [tooltip(t), table(t)],
  });
  hover(el, 50, 50);
  viewData(el).focus();
  await userEvent.keyboard('{Enter}');
  expect(dataOf(el)!.body.length).toBe(1);
  expect(given.length).toBeGreaterThanOrEqual(2);
  expect(given.every(a => a.length === 1 && a[0] === 0)).toBe(true);
});

test("mode 'x' calls the title with x alone on a continuous axis, through tooltip() and mount()", () => {
  const given: unknown[][] = [];
  const title = (...args: unknown[]) => (given.push(args), 'x');
  const marks = [line({ x: [0, 10], y: [0.2, 0.4], color: BLUE, label: 'l' })];
  const el = host();
  plot(el, { ...frame, marks, use: [tooltip({ mode: 'x', title, value: String })] });
  hover(el, 50, 50);
  const other = host();
  mount(other, { ...frame, marks, tooltip: { mode: 'x', title, value: String } });
  hover(other, 50, 50);
  expect(given.length).toBeGreaterThanOrEqual(2);
  expect(given.every(a => a.length === 1 && a[0] === 5)).toBe(true);
});

test("mount()'s tooltip in mode 'x' gives a band axis' title its category, and the next title after update()", () => {
  const el = host();
  const options = {
    ...frame,
    x: band({ label: '', categories: ['A', 'B', 'C', 'D'] }),
    marks: [line({ x: [0, 1, 2, 3], y: [0.2, 0.4, 0.8, 0.6], color: BLUE, label: 'l' })],
  };
  const chart = mount(el, { ...options, tooltip: { mode: 'x', title: (_x, c) => c!, value: String } });
  hover(el, 47.5, 50);
  expect(tipLines(el)[0]).toBe('B');
  chart.update({ ...options, tooltip: { mode: 'x', title: (x, c) => `${c} at ${x}`, value: String } });
  hover(el, 50, 50);
  expect(tipLines(el)[0]).toBe('C at 2');
});

test("mode 'x' leaves a row whose value is null out of the box and the live region, and the table and the keys' passed over still write it", async () => {
  const el = host();
  const t = {
    mode: 'x',
    title: (x: number) => `x=${x}`,
    value: (y: number) => (y === 0 ? null : y.toFixed(2)),
  } as const;
  const marks = [
    line({ x: [0, 0.5, 1, 10], y: [0.5, 0, 0.6, 0.6], color: RED, label: 'a' }),
    line({ x: [0, 0.5, 1, 10], y: [0.2, 0.3, 0, 0.4], color: BLUE, label: 'b' }),
  ];
  plot(el, { ...frame, marks, use: [tooltip(t), a11y(t), table(t)] });
  hover(el, 5, 50);
  expect(tipLines(el)).toEqual(['x=0.5', 'b: 0.30']);
  groupOf(el).focus();
  await keys('{ArrowRight}', '{ArrowRight}');
  expect(said(el)).toEqual(['x=0.5', 'b: 0.30']);
  await keys('{Home}', '{PageUp}');
  expect(said(el)).toEqual(['x=1', 'a: 0.60', 'a, passed over: 0 to 0']);
  viewData(el).focus();
  await userEvent.keyboard('{Enter}');
  expect(dataOf(el)!.body).toEqual([
    ['x=0', '0.50', '0.20'],
    ['x=0.5', '0', '0.30'],
    ['x=1', '0.60', '0'],
    ['x=10', '0.60', '0.40'],
  ]);
});

test("mode 'x' writes a gap as missing or leaves it out with null, adds after()'s rows with no swatch, and gives after() every shown series read, on y and y2", () => {
  const el = host();
  const seen: [number, TooltipSeries[]][] = [];
  const t = (missing?: string | null): TooltipOptions => ({
    mode: 'x',
    title: x => `x=${x}`,
    value: y => (y === 0 ? null : y.toFixed(1)),
    ...(missing !== undefined && { missing }),
    after: (x, series) => {
      seen.push([x, series]);
      return [{ label: 'sum', value: series.reduce((s, r) => s + (r.y ?? 0), 0).toFixed(1) }];
    },
  });
  const marks = [
    line({ x: [0, 10], y: [0, 0], color: RED, label: 'a' }),
    line({ x: [6, 10], y: [0.5, 0.5], color: BLUE, label: 'b' }),
    line({ x: [0, 10], y: [0.2, 0.2], color: GREEN, label: 'c', yAxis: 'y2' }),
  ];
  const draw = (tip: TooltipOptions) =>
    plot(el, { ...frame, y2: { domain: [0, 1], label: '' }, marks, use: [tooltip(tip)] });
  let chart = draw(t());
  const again = (tip: TooltipOptions) => {
    chart.destroy();
    chart = draw(tip);
  };
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  expect(at(50)).toEqual(['x=5', 'b: –', 'c: 0.2', 'sum: 0.2']);
  expect(swatchOf(tipRow(el, 'sum: 0.2'))).toBeFalsy();
  expect(swatchOf(tipRow(el, 'c: 0.2'))).toBeTruthy();
  expect(seen.at(-1)).toEqual([
    5,
    [
      { label: 'a', y: 0, axis: 'y', visible: false },
      { label: 'b', y: null, axis: 'y', visible: true },
      { label: 'c', y: 0.2, axis: 'y2', visible: true },
    ],
  ]);
  again(t('n/a'));
  expect(at(40)).toEqual(['x=4', 'b: n/a', 'c: 0.2', 'sum: 0.2']);
  again(t(''));
  expect(at(50)).toEqual(['x=5', 'b: ', 'c: 0.2', 'sum: 0.2']);
  again(t(null));
  expect(at(40)).toEqual(['x=4', 'c: 0.2', 'sum: 0.2']);
  expect(seen.at(-1)![1].map(s => s.visible)).toEqual([false, false, true]);
  chart.update({ hidden: ['c'] });
  expect(at(50)).toEqual(['x=5', 'sum: 0.0']);
  expect(seen.at(-1)![1].map(s => s.label)).toEqual(['a', 'b']);
  again({ mode: 'x', title: x => `x=${x}`, value: () => null, missing: null });
  expect(at(40)).toEqual(['x=4']);
});

test("after() is given a band axis' column as x and no bar with no interval at x, which still writes no row", () => {
  const el = host();
  const seen: [number, TooltipSeries[]][] = [];
  plot(el, {
    ...frame,
    x: band({ label: '', categories: ['A', 'B', 'C'] }),
    marks: [bar({ x: [0, 2], y: [0.5, 0.7], dodge: 'd', color: BLUE, label: 'a' })],
    use: [
      tooltip({
        mode: 'x',
        title: x => `x=${x}`,
        value: y => y.toFixed(1),
        after: (x, series) => (seen.push([x, series]), 'none' as never),
      }),
    ],
  });
  const at = (px: number) => (hover(el, px, 80), tipLines(el));
  expect(at(50)).toEqual(['x=1']);
  expect(seen.at(-1)).toEqual([1, []]);
  expect(at(85)).toEqual(['x=2', 'a: 0.7']);
  expect(seen.at(-1)).toEqual([2, [{ label: 'a', y: 0.7, axis: 'y', visible: true }]]);
});

test('tooltip(), a11y(), table(), mount() and its update() throw on a missing not a string or null and an after not a function', () => {
  const base = { mode: 'x', title: String, value: String } as const;
  const missing = 'tooltip: missing takes a string or null';
  const after = 'tooltip: after takes a function';
  expect(() => tooltip({ ...base, missing: 0 as never })).toThrow(missing);
  expect(() => tooltip({ mode: 'nearest', text: String, missing: false as never })).toThrow(missing);
  expect(() => a11y({ ...base, missing: {} as never })).toThrow(missing);
  expect(() => table({ ...base, after: 'sum' as never })).toThrow(after);
  expect(() => tooltip({ ...base, after: [] as never })).toThrow(after);
  expect(() => tooltip({ ...base, after: null as never })).toThrow(after);
  for (const ok of ['', null, undefined])
    expect(() => tooltip({ ...base, missing: ok, after: undefined })).not.toThrow();
  const marks = [line({ x: [0, 10], y: [0.2, 0.4], color: BLUE, label: 'l' })];
  expect(() => mount(host(), { ...frame, marks, tooltip: { ...base, after: 1 as never } })).toThrow(after);
  expect(() => mount(host(), { ...frame, marks, table: { ...base, after: 'sum' as never } })).toThrow(after);
  const chart = mount(host(), { ...frame, marks, tooltip: base });
  expect(() => chart.update({ ...frame, marks, tooltip: { ...base, missing: 0 as never } })).toThrow(missing);
  expect(() => chart.update({ ...frame, marks, table: { ...base, after: {} as never } })).toThrow(after);
  expect(() => chart.update({ ...frame, marks, a11y: { ...base, missing: 1 as never } })).toThrow(missing);
  expect(() => chart.update({ ...frame, marks, tooltip: { ...base, after: [] as never } })).toThrow(after);
  for (const given of [{ missing: null }, { after: null as never }])
    expect(() => chart.update({ ...frame, marks, table: { ...base, ...given } })).not.toThrow();
});

test("mount()'s tooltip and table take a value of null, missing and after, and the next ones after update()", async () => {
  const el = host();
  const t = (missing: string | null, sum: string): TooltipOptions => ({
    mode: 'x',
    title: x => `x=${x}`,
    value: y => (y === 0 ? null : y.toFixed(1)),
    missing,
    after: () => [{ label: 'sum', value: sum }],
  });
  const options = {
    ...frame,
    marks: [
      line({ x: [0, 10], y: [0, 0], color: RED, label: 'a' }),
      line({ x: [6, 10], y: [0.5, 0.5], color: BLUE, label: 'b' }),
      line({ x: [0, 6, 10], y: [0.3, NaN, 0.3], color: GREEN, label: 'c' }),
    ],
  };
  const chart = mount(el, { ...options, tooltip: t('n/a', '1'), table: t('n/a', '1') });
  hover(el, 50, 50);
  expect(tipLines(el)).toEqual(['x=5', 'b: n/a', 'c: n/a', 'sum: 1']);
  const body = async () => {
    viewData(el).focus();
    await userEvent.keyboard('{Enter}');
    const rows = dataOf(el)!.body;
    await userEvent.keyboard('{Escape}');
    return rows;
  };
  expect(await body()).toEqual([
    ['x=0', '0', '', '0.3'],
    ['x=6', '', '0.5', ''],
    ['x=10', '0', '0.5', '0.3'],
  ]);
  chart.update({ ...options, tooltip: t(null, '2'), table: t(null, '2') });
  hover(el, 40, 50);
  expect(tipLines(el)).toEqual(['x=4', 'sum: 2']);
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['x=0', 'c: 0.3', 'sum: 2']);
  expect(await body()).toEqual([
    ['x=0', '0', '', '0.3'],
    ['x=6', '', '0.5', ''],
    ['x=10', '0', '0.5', '0.3'],
  ]);
});

test("tooltip({ mode: 'x' }) reads stacked bars by the categories of every mark on the chart: none at an x only a line has", () => {
  const el = host();
  const bars = [
    bar({ x: [0, 2], y: [0.1, 0.2], stack: 's', color: RED, label: 'a' }),
    bar({ x: [0, 2], y: [0.3, 0.3], stack: 's', color: BLUE, label: 'b' }),
  ];
  const chart = plot(el, {
    ...frame,
    x: { domain: [-0.5, 2.5], label: '' },
    marks: bars,
    use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(2)}`, value: y => y.toFixed(1) })],
  });
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  // Alone, the bars' categories are 2 wide.
  expect([at(49), at(51)]).toEqual([
    ['x=0.97', 'a: 0.1', 'b: 0.3'],
    ['x=1.03', 'a: 0.2', 'b: 0.3'],
  ]);
  chart.update({ marks: [line({ x: [0, 1, 2], y: [0.5, 0.6, 0.7], color: GREEN, label: 'l' }), ...bars] });
  expect([at(49), at(51)]).toEqual([
    ['x=0.97', 'l: 0.6'],
    ['x=1.03', 'l: 0.6'],
  ]);
  expect(at(63)).toEqual(['x=1.39', 'l: 0.6']);
  expect(at(70)).toEqual(['x=1.60', 'l: 0.7', 'a: 0.2', 'b: 0.3']);
  expect(at(30)).toEqual(['x=0.40', 'l: 0.5', 'a: 0.1', 'b: 0.3']);
});

test("tooltip({ mode: 'x' }) reads dodged bars by the categories of a heatmap's places too, whatever its point count", () => {
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [-0.5, 2.5], label: '' },
    marks: [
      heatmap({ values: [1, 2, 3], columns: 1, x: [0.5, 1.5] }),
      bar({ x: [0, 2], y: [0.5, 0.7], dodge: 'd', color: BLUE, label: 'a' }),
    ],
    use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(2)}`, value: y => y.toFixed(1) })],
  });
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  expect(at(50)).toEqual(['x=1.00']);
  expect(at(30)).toEqual(['x=0.40', 'a: 0.5']);
  expect(at(70)).toEqual(['x=1.60', 'a: 0.7']);
});

test.each([[[1, 2, 3]], [[1, 2, 3, 4, 5, 6]]])(
  "tooltip({ mode: 'x' }) reads dodged bars by every column centre of a heatmap of %j",
  values => {
    const el = host();
    plot(el, {
      ...frame,
      x: { domain: [-0.5, 2.5], label: '' },
      marks: [
        heatmap({ values, columns: 3 }),
        bar({ x: [0, 2], y: [0.5, 0.7], dodge: 'd', color: BLUE, label: 'a' }),
      ],
      use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(2)}`, value: y => y.toFixed(1) })],
    });
    const at = (px: number) => (hover(el, px, 50), tipLines(el));
    expect(at(50)).toEqual(['x=1.00']);
    expect(at(33)).toEqual(['x=0.49', 'a: 0.5']);
    expect(at(35)).toEqual(['x=0.55']);
    expect(at(65)).toEqual(['x=1.45']);
    expect(at(67)).toEqual(['x=1.51', 'a: 0.7']);
  },
);

test('a heatmap stands at each column centre that holds a cell, however many columns it is given', () => {
  expect(Array.from(heatmap({ values: [1, 2, 3], columns: 3, x: [3, 0] }).places![0]!)).toEqual([
    2.5, 1.5, 0.5,
  ]);
  expect(Array.from(heatmap({ values: [1, 2], columns: 1e9 }).places![0]!)).toEqual([0, 1]);
  expect(heatmap({ values: [], columns: 3 }).places![0]!.length).toBe(0);
});

test.each([
  ['comboChart', 1, () => comboChart.spec({ data: { d: [0], a: [0.5] }, x: 'd', bars: ['a'] })],
  [
    'comboChart on a time x',
    86_400_000,
    () => comboChart.spec({ data: { d: [new Date(0)], a: [0.5] }, x: 'd', bars: ['a'] }),
  ],
] as const)(
  'a lone bar of %s reads the whole axis alone, and its own width while another mark gives the chart a category',
  (_, unit, make) => {
    const spec = make();
    const el = host();
    const tip = tooltip({ mode: 'x', title: () => 't', value: y => y.toFixed(1) });
    const x = { ...spec.x, domain: [-unit / 2, unit / 2] as [number, number], label: '' };
    const chart = plot(el, { ...spec, ...frame, x, y: spec.y, use: [tip] });
    const at = (px: number) => (hover(el, px, 50), tipLines(el));
    expect(at(95)).toEqual(['t', 'a: 0.5']);
    const other = line({ x: [0, unit / 4], y: [0.5, 0.6], color: GREEN });
    chart.update({ marks: [...spec.marks, other] });
    expect([at(95), at(79), at(81)]).toEqual([['t'], ['t', 'a: 0.5'], ['t']]);
    chart.update({ marks: spec.marks });
    expect(at(95)).toEqual(['t', 'a: 0.5']);
  },
);

test("comboChart's numeric bars composed with another mark read by x their group's width or the chart's category, after they are laid", () => {
  const spec = comboChart.spec({
    data: { d: [0, 2], a: [0.5, 0.7], b: [0.1, 0.2] },
    x: 'd',
    bars: ['a', 'b'],
  });
  const el = host();
  const tip = tooltip({ mode: 'x', title: x => `x=${x.toFixed(2)}`, value: y => y.toFixed(1) });
  const chart = plot(el, { ...spec, ...frame, x: { domain: [-0.5, 2.5], label: '' }, y: spec.y, use: [tip] });
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  // Alone, the bars' categories are 2 wide.
  expect([at(49), at(51)]).toEqual([
    ['x=0.97', 'a: 0.5', 'b: 0.1'],
    ['x=1.03', 'a: 0.7', 'b: 0.2'],
  ]);
  chart.update({ marks: [...spec.marks, line({ x: [0, 1, 2], y: [0.5, 0.6, 0.7], color: GREEN })] });
  expect(at(50)).toEqual(['x=1.00']);
  // The group is 1.2 wide: wider than the chart's category of 1.
  expect(at(36)).toEqual(['x=0.58', 'a: 0.5', 'b: 0.1']);
  expect(at(37)).toEqual(['x=0.61']);
  expect(at(63)).toEqual(['x=1.39']);
  expect(at(64)).toEqual(['x=1.42', 'a: 0.7', 'b: 0.2']);
});

test("tooltip({ mode: 'x' }) over daily bars on a time x with a day missing reads no bar on that day beside a daily line", () => {
  const day = 86_400_000;
  const el = host();
  plot(el, {
    ...frame,
    x: time({ label: '', domain: [-day / 2, (day * 7) / 2] }),
    marks: [
      line({ x: [0, day, 2 * day, 3 * day], y: [0.5, 0.6, 0.7, 0.8], color: GREEN, label: 'l' }),
      bar({ x: [0, 2 * day], y: [0.1, 0.2], stack: 's', width: day * 0.8, color: RED, label: 'a' }),
    ],
    use: [tooltip({ mode: 'x', title: () => 't', value: y => y.toFixed(1) })],
  });
  // 25 px a day, day 1 centred at 37.5.
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  expect(at(37.5)).toEqual(['t', 'l: 0.6']);
  expect(at(49)).toEqual(['t', 'l: 0.6']);
  expect(at(51)).toEqual(['t', 'l: 0.7', 'a: 0.2']);
  expect(at(24)).toEqual(['t', 'l: 0.5', 'a: 0.1']);
});

test("tooltip({ mode: 'x' }) over bars stacked on a time x lists them across their whole day, padding included", () => {
  const day = 86_400_000;
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [-day / 2, (day * 3) / 2], label: '' },
    marks: [
      bar({ x: [0, day], y: [0.1, 0.2], stack: 's', width: day * 0.8, color: RED, label: 'a' }),
      bar({ x: [0, day], y: [0.3, 0.4], stack: 's', width: day * 0.8, color: BLUE, label: 'b' }),
    ],
    use: [tooltip({ mode: 'x', title: () => 't', value: y => y.toFixed(1) })],
  });
  // 50 px a day: the bars take 40 of it about its centre.
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  expect(at(10)).toEqual(['t', 'a: 0.1', 'b: 0.3']);
  expect(at(48)).toEqual(['t', 'a: 0.1', 'b: 0.3']);
  expect(at(52)).toEqual(['t', 'a: 0.2', 'b: 0.4']);
  expect(at(90)).toEqual(['t', 'a: 0.2', 'b: 0.4']);
});

test("hoverFocus() in mode 'x' lights a bar by the column of the pointer's own x, not the x its snap reads", () => {
  const { el } = windowed({
    grid: false,
    marks: [bar({ x1: [0.5], x2: [1.5], y: [0.5], color: BLUE, hoverColor: GREEN, label: 'a' })],
    dim: 0.3,
    use: [hoverFocus({ snap: () => 1 })],
  });
  hover(el, 35, 10);
  expect(pixel(el, 10, 80)).toEqual(BLUE_PIXEL);
  hover(el, 10, 10);
  expect(pixel(el, 10, 80)).toEqual(GREEN_PIXEL);
});

test("tooltip({ mode: 'x' }) over bins reads nothing outside the first and last", () => {
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [-1, 4], label: '' },
    marks: [bar({ x1: [0, 1, 2], x2: [1, 2, 3], y: [0.2, 0.4, 0.6], color: RED, label: 'n' })],
    use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(2)}`, value: y => y.toFixed(1) })],
  });
  const at = (px: number) => (hover(el, px, 50), tipLines(el));
  expect(at(19)).toEqual(['x=-0.05']);
  expect(at(21)).toEqual(['x=0.05', 'n: 0.2']);
  expect(at(79)).toEqual(['x=2.95', 'n: 0.6']);
  expect(at(81)).toEqual(['x=3.05']);
});

test("hoverFocus() in mode 'x' lights the bar whose column the pointer is in with its hoverColor: a dodge's own, a stack's nearest end", () => {
  const { el } = windowed({
    grid: false,
    x: { domain: [-0.5, 1.5], label: '' },
    marks: [
      bar({ x: [0, 1], y: [0.1, 0.9], dodge: 'd', color: RED, hoverColor: GREEN, label: 'a' }),
      bar({ x: [0, 1], y: [0.9, 0.1], dodge: 'd', color: BLUE, hoverColor: GREEN, label: 'b' }),
    ],
    dim: 0.3,
    use: [hoverFocus()],
  });
  // 50 px a category: a is drawn over 5 to 25 px of the first, b over 25 to 45.
  hover(el, 15, 20);
  expect([pixel(el, 15, 95), pixel(el, 35, 50)[3]]).toEqual([GREEN_PIXEL, 77]);
  hover(el, 35, 5);
  expect([pixel(el, 35, 50), pixel(el, 15, 95)[3]]).toEqual([GREEN_PIXEL, 77]);
  hover(el, 3, 50);
  expect(pixel(el, 15, 95)).toEqual(GREEN_PIXEL);
  const stacked = windowed({
    grid: false,
    x: { domain: [-0.5, 1.5], label: '' },
    marks: [
      bar({ x: [0], y: [0.2], stack: 's', color: RED, hoverColor: GREEN, label: 'a' }),
      bar({ x: [0], y: [0.3], stack: 's', color: BLUE, hoverColor: GREEN, label: 'b' }),
    ],
    dim: 0.3,
    use: [hoverFocus()],
  }).el;
  hover(stacked, 25, 10);
  expect([pixel(stacked, 25, 60), pixel(stacked, 25, 90)[3]]).toEqual([GREEN_PIXEL, 77]);
  hover(stacked, 75, 10);
  expect([pixel(stacked, 25, 60), pixel(stacked, 25, 90)]).toEqual([BLUE_PIXEL, RED_PIXEL]);
});

test("table() and a11y() in mode 'x' read bar() by its categories, a missing row empty", async () => {
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [-0.5, 2.5], label: '' },
    marks: [
      bar({ x: [0, 1, 2], y: [0.1, 0.2, 0.3], dodge: 'd', color: RED, label: 'a' }),
      bar({ x: [2, 0], y: [0.6, 0.5], dodge: 'd', color: BLUE, label: 'b' }),
    ],
    use: [table(xText), a11y(xText)],
  });
  viewData(el).focus();
  await userEvent.keyboard('{Enter}');
  expect(dataOf(el)!.body).toEqual([
    ['x=0', '0.10', '0.50'],
    ['x=1', '0.20', ''],
    ['x=2', '0.30', '0.60'],
  ]);
  groupOf(el).focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(said(el)).toEqual(['x=0', 'a: 0.10', 'b: 0.50']);
  await userEvent.keyboard('{ArrowRight}');
  expect(said(el)).toEqual(['x=1', 'a: 0.20']);
});

test("fit: 'window' fits y to bars, laid or not, as before bars were read by x", () => {
  const at = [0, 2, 4, 6, 8];
  const y = (marks: Mark[]) => windowed({ y: fitY, view: { x: [2.5, 6.5] }, marks }).internals.view().y;
  expect([
    y([bar({ x1: at, x2: at.map(v => v + 1), y: [9, 1, 2, 3, 7], color: RED })]),
    y([
      bar({ x: at, y: [9, 1, 2, 3, 7], dodge: 'd', color: RED }),
      bar({ x: at, y: [1, 1, 5, -1, 1], dodge: 'd', color: BLUE }),
    ]),
    y([
      bar({ x: at, y: [9, 1, 2, 3, 7], stack: 's', color: RED }),
      bar({ x: at, y: [1, 1, 5, -1, 1], stack: 's', color: BLUE }),
    ]),
  ]).toEqual([
    [0, 3],
    [-1, 5],
    [-1, 7],
  ]);
});

test('bar() takes a string as hoverColor or none, and throws for anything else', () => {
  const made = (hoverColor: unknown) => () => bar({ x: [0], y: [1], color: RED, hoverColor } as never);
  for (const c of [1, true, null, {}, [RED]]) expect(made(c)).toThrow(/^bar: hoverColor takes a colour$/);
  for (const c of [undefined, GREEN, 'var(--accent)']) expect(made(c)).not.toThrow();
});

const FOUR = () => [series('A', 0.25), series('B', 0.45, BLUE), series('C', 0.65, GREEN), series('D', 0.85)];
/** The alpha of the four series of FOUR(), off the grid lines. */
const fourAlphas = (el: HTMLElement, internals: Internals) =>
  [0.25, 0.45, 0.65, 0.85].map(y => pixel(el, internals.xPx(1.5), internals.yPx(y))[3]);
const fourLit = (lit: Feature, options: Partial<Options> = {}, use: Feature[] = []) => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: FOUR(),
    ...options,
    use: [...use, lit, grab(c => (internals = c))],
  });
  return { el, chart, internals, alphas: () => fourAlphas(el, internals) };
};

test('focusing() lights two series of four, keeps their ids, and dims all for a list that names no shown series, where an unknown focused string dims none', () => {
  const lit = focusing(['A', 'C']);
  const { chart, internals, alphas } = fourLit(lit);
  expect(alphas()).toEqual([255, 77, 255, 77]);
  expect(internals.marks().map(k => [k.group, k.label])).toEqual(['A', 'B', 'C', 'D'].map(id => [id, id]));
  chart.update({ hidden: ['A'] });
  expect([internals.hidden(), alphas()]).toEqual([['A'], [0, 77, 255, 77]]);
  chart.update({ hidden: ['A', 'C'] });
  expect(alphas()).toEqual([0, 77, 0, 77]);
  chart.update({ hidden: [] });
  expect(alphas()).toEqual([255, 77, 255, 77]);
  for (const ids of [['x'], []]) {
    lit.set(ids);
    expect(alphas(), String(ids)).toEqual([77, 77, 77, 77]);
  }
  lit.set(null);
  expect(alphas()).toEqual([255, 255, 255, 255]);
  chart.update({ focused: 'x' });
  expect(alphas()).toEqual([255, 255, 255, 255]);
  chart.update({ focused: 'B' });
  expect(alphas()).toEqual([77, 255, 77, 77]);
  lit.set(['D']);
  expect(alphas()).toEqual([77, 77, 77, 255]);
  chart.update({ dim: 1 });
  expect(alphas()).toEqual([255, 255, 255, 255]);
});

test('an unpinned set yields to the pointer and the legend and comes back when they leave; a pinned one stays over both', () => {
  const lit = focusing(['A']);
  const { el, internals, alphas } = fourLit(lit, { width: 300, height: 200 }, [hoverFocus(), legend()]);
  const entry = (name: string) => [...el.querySelectorAll('span')].find(s => s.textContent === name)!;
  const point = (name: string) =>
    entry(name).dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(alphas()).toEqual([255, 77, 77, 77]);
  hover(el, internals.xPx(1.5), internals.yPx(0.65));
  expect(alphas()).toEqual([77, 77, 255, 77]);
  lit.set(['B']);
  expect(alphas()).toEqual([77, 77, 255, 77]);
  leave(el);
  expect(alphas()).toEqual([77, 255, 77, 77]);
  point('D');
  expect(alphas()).toEqual([77, 77, 77, 255]);
  leave(el);
  expect(alphas()).toEqual([77, 255, 77, 77]);

  lit.set(['A', 'B'], { pin: true });
  hover(el, internals.xPx(1.5), internals.yPx(0.65));
  expect(alphas()).toEqual([255, 255, 77, 77]);
  leave(el);
  point('D');
  expect(alphas()).toEqual([255, 255, 77, 77]);
  lit.set(['A', 'B']);
  expect(alphas()).toEqual([77, 77, 77, 255]);
  leave(el);
  lit.set([], { pin: true });
  hover(el, internals.xPx(1.5), internals.yPx(0.65));
  expect(alphas()).toEqual([77, 77, 77, 77]);
  lit.set(null);
  expect(alphas()).toEqual([77, 77, 255, 77]);
});

test("with focusing() the legend's leave gives the focus back to the app's pointer it covered", () => {
  const { el, alphas } = fourLit(focusing(), { width: 300, height: 200, pointer: { x: 1.5, y: 0.45 } }, [
    hoverFocus(),
    legend(),
  ]);
  expect(alphas()).toEqual([77, 255, 77, 77]);
  const entry = [...el.querySelectorAll('span')].find(s => s.textContent === 'D')!;
  entry.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(alphas()).toEqual([77, 77, 77, 255]);
  document.body.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', bubbles: true }));
  expect(alphas()).toEqual([77, 255, 77, 77]);
});

test('the pinned sets of two focusing() in one use are lit together, over the unpinned ones', () => {
  const [a, c, d] = [focusing(['A'], { pin: true }), focusing(['C'], { pin: true }), focusing(['D'])];
  const { alphas } = fourLit(a, {}, [c, d]);
  expect(alphas()).toEqual([255, 77, 255, 77]);
  a.set(null);
  expect(alphas()).toEqual([77, 77, 255, 77]);
  c.set(['C']);
  expect(alphas()).toEqual([77, 77, 255, 255]);
});

test.each([
  ['the canvas', 1, 0],
  ['WebGL', 15_000, 1],
])(
  'on %s a set lights its dots, a pinned [] dims all, and selected rows stay strong beside either',
  (_, n, nth) => {
    const el = host();
    const lit = focusing(['A'], { pin: true });
    const chart = plot(el, { ...frame, dim: 0.3, marks: seriesAB('label', n), use: [lit] });
    const [a, b] = [() => pixel(el, 20, 45, nth), () => pixel(el, 80, 45, nth)[3]];
    expect(a()).toEqual(RED_PIXEL);
    expect(b()).toBeCloseTo(77, -0.5);
    chart.update({ selected: [{ id: 'B', rows: [0] }] });
    expect(b()).toBe(255);
    lit.set([], { pin: true });
    expect(a()[3]).toBeCloseTo(77, -0.5);
    expect(b()).toBe(255);
    chart.update({ selected: null });
    expect(b()).toBeCloseTo(77, -0.5);
  },
);

test('a row the pointer focuses under a pinned set changes nothing, and is drawn once the set is unpinned', () => {
  const el = host();
  const lit = focusing(['only'], { pin: true });
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [bar({ x1: [0, 4, 8], x2: [2, 6, 10], y: [1, 1, 1], color: RED, label: 'only' })],
    use: [hoverFocus({ mode: 'nearest' }), lit],
  });
  const alphas = () => [15, 45, 85].map(x => pixel(el, x, 75)[3]);
  hover(el, 45, 75);
  expect(alphas()).toEqual([255, 255, 255]);
  lit.set(['only']);
  expect(alphas()).toEqual([77, 255, 77]);
});

test.each([
  ['nearest', 0.3],
  ['x', 1],
] as const)(
  'in mode %s at dim %s a pinned set keeps the bar under the pointer out of its hoverColor, and letting go gives it back',
  (mode, dim) => {
    const el = host();
    const lit = focusing(['only'], { pin: true });
    plot(el, {
      ...frame,
      dim,
      marks: [
        bar({ x1: [0, 4, 8], x2: [2, 6, 10], y: [1, 1, 1], color: RED, hoverColor: GREEN, label: 'only' }),
      ],
      use: [hoverFocus({ mode }), lit],
    });
    const at = () => pixel(el, 45, 75);
    hover(el, 45, 75);
    expect(at()).toEqual(RED_PIXEL);
    lit.set(['only']);
    expect(at()).toEqual(GREEN_PIXEL);
    lit.set(['only'], { pin: true });
    expect(at()).toEqual(RED_PIXEL);
    hover(el, 46, 75);
    expect(at()).toEqual(RED_PIXEL);
    lit.set(null);
    expect(at()).toEqual(GREEN_PIXEL);
  },
);

test('a row object given to focus() again with another row lights that row, through focusing() too', () => {
  for (const through of [false, true]) {
    const el = host();
    let internals!: Internals;
    plot(el, {
      ...frame,
      dim: 0.3,
      marks: [bar({ x1: [0, 4, 8], x2: [2, 6, 10], y: [1, 1, 1], color: RED, label: 'only' })],
      use: [...(through ? [focusing()] : []), grab(c => (internals = c))],
    });
    const focus: Internals['focus'] = (group, row) =>
      through ? internals.focusBy!.pointer(group, row) : internals.focus(group, row);
    const alphas = () => [15, 45, 85].map(x => pixel(el, x, 75)[3]);
    const target = { mark: internals.marks()[0]!, row: 0 };
    focus(null, target);
    expect(alphas(), String(through)).toEqual([255, 77, 77]);
    target.row = 1;
    focus(null, target);
    expect(alphas(), String(through)).toEqual([77, 255, 77]);
  }
});

test.each([
  ['the canvas', 1, 0],
  ['WebGL', 15_000, 1],
])(
  'on %s a pinned set keeps the ids hidden uses, holds over a hover of another series, and is what whenSettled and toBlob give',
  async (_, n, nth) => {
    const el = host();
    let internals!: Internals;
    const lit = focusing(['A'], { pin: true });
    const chart = plot(el, {
      ...frame,
      dim: 0.3,
      marks: seriesAB('label', n),
      use: [hoverFocus({ mode: 'nearest' }), lit, grab(c => (internals = c))],
    });
    const [a, b] = [() => pixel(el, 20, 45, nth), () => pixel(el, 80, 45, nth)[3]];
    expect(internals.marks().map(k => [k.group, k.label])).toEqual([
      ['A', 'A'],
      ['B', 'B'],
    ]);
    hover(el, 80, 45);
    expect([a(), b()]).toEqual([RED_PIXEL, expect.closeTo(77, -0.5)]);
    lit.set(['A']);
    expect([a()[3], b()]).toEqual([expect.closeTo(77, -0.5), 255]);
    lit.set(['A'], { pin: true });
    chart.update({ hidden: ['B'] });
    expect([internals.hidden(), a(), b()]).toEqual([['B'], RED_PIXEL, 0]);
    chart.update({ hidden: [] });
    expect([a(), b()]).toEqual([RED_PIXEL, expect.closeTo(77, -0.5)]);
    await whenSettled(chart);
    const png = await decode(await toBlob(chart, { scale: 1 }));
    expect(png.at(20, 45)).toEqual(RED_PIXEL);
    const [r, g, blue] = png.at(80, 45);
    expect([r! > 150, g! > 150, blue]).toEqual([true, true, 255]);
  },
);

test('the dim eases into a set and back, a second set is lit at once, and toBlob and whenSettled take the set', async () => {
  const lit = focusing();
  const { chart, alpha } = eased({ marks: [series('A', 0.25), series('B', 0.55, BLUE)] }, [lit]);
  lit.set(['A']);
  const into = settling(chart);
  vi.advanceTimersByTime(60);
  expect([alpha(0.25), partway(alpha(0.55))]).toEqual([255, true]);
  await vi.advanceTimersByTimeAsync(120);
  expect([into.settled, alpha(0.55)]).toEqual([true, 77]);
  lit.set(['B']);
  expect([alpha(0.25), alpha(0.55)]).toEqual([77, 255]);
  vi.useRealTimers();
  const png = await decode(await toBlob(chart, { scale: 1 }));
  expect(png.at(50, 45)).toEqual(BLUE_PIXEL);
  expect(png.at(50, 75)).not.toEqual(RED_PIXEL);
});

const ROWS_TIP: TooltipOptions = {
  mode: 'x',
  title: x => `x=${x}`,
  value: y => y.toFixed(2),
  snap: Math.round,
};
const rowsPlot = (...use: Feature[]) => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    margin: { top: 0, right: 0, bottom: 0, left: 10 },
    width: 110,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [
      line({ x: [0, 4, 5, 10], y: [0.2, 0.6, NaN, 0.6], color: RED, label: 'L' }),
      line({ x: [0, 10], y: [0, 1], color: BLUE, label: 'M' }),
    ],
    use,
  });
  return { el, chart };
};
const row = (label: string, y: number | null, visible = true) => ({ label, y, axis: 'y', visible });

test("onHover and onClick with mode 'x' get the rows read at the pointer's own x without a tooltip, at its snap with one, a gap as y null; a margin hovers null and left out there are none", () => {
  const [hovered, clicked, plain] = [vi.fn(), vi.fn(), vi.fn()];
  const bare = rowsPlot(
    onHoverOf(hovered, { mode: 'x' }),
    onClickOf(clicked, { mode: 'x' }),
    onHoverOf(plain),
  );
  hover(bare.el, 43, 50);
  expect(hovered.mock.lastCall![0].rows).toEqual([
    row('L', expect.closeTo(0.53)),
    row('M', expect.closeTo(0.33)),
  ]);
  expect(plain.mock.lastCall![0]).not.toHaveProperty('rows');
  hover(bare.el, 60, 50);
  expect(hovered.mock.lastCall![0].rows).toEqual([row('L', null), row('M', 0.5)]);
  click(bare.el, 60, 50);
  expect(clicked.mock.lastCall![1]).toEqual({ x: 5, y: 0.5, rows: [row('L', null), row('M', 0.5)] });
  hover(bare.el, 5, 50);
  expect(hovered.mock.lastCall![0]).toBeNull();
  const snapped = vi.fn();
  const tipped = rowsPlot(tooltip({ ...ROWS_TIP, missing: null }), onHoverOf(snapped, { mode: 'x' }));
  hover(tipped.el, 57, 50);
  expect(tipLines(tipped.el)).toEqual(['x=5', 'M: 0.50']);
  expect(snapped.mock.lastCall![0].rows).toEqual([row('L', null, false), row('M', 0.5)]);
  expect(() => onHoverOf(() => {}, { mode: 'y' as never })).toThrow("onHover: mode takes 'x' or 'nearest'");
  expect(() => onClickOf(() => {}, { mode: 1 as never })).toThrow("onClick: mode takes 'x' or 'nearest'");
  expect(() => onHoverOf(() => {}, { mode: 'nearest' })).not.toThrow();
});

test("onHover with mode 'x' reports again when its rows change under a resting pointer, by content, and follows the pointer while the box is pinned", () => {
  const onHover = vi.fn();
  const { el, chart } = rowsPlot(tooltip(ROWS_TIP), onHoverOf(onHover, { mode: 'x' }));
  hover(el, 40, 50);
  expect(onHover.mock.lastCall![0].rows).toEqual([
    row('L', expect.closeTo(0.5)),
    row('M', expect.closeTo(0.3)),
  ]);
  const calls = onHover.mock.calls.length;
  chart.update({ hidden: ['L'] });
  expect(onHover.mock.calls.length).toBe(calls + 1);
  expect(onHover.mock.lastCall![0]).toEqual({
    px: 40,
    py: 50,
    hit: null,
    rows: [row('M', expect.closeTo(0.3))],
  });
  chart.update({ dim: 0.5 });
  chart.update({ hidden: ['L'] });
  expect(onHover.mock.calls.length).toBe(calls + 1);
  chart.update({ hidden: [] });
  click(el, 40, 50);
  hover(el, 30, 50);
  expect(tipLines(el)[0]).toBe('x=3');
  expect(onHover.mock.lastCall![0].rows).toEqual([
    row('L', expect.closeTo(0.4)),
    row('M', expect.closeTo(0.2)),
  ]);
});

test("a linked receiver's onHover with mode 'x' carries the rows of the row its box shows", () => {
  const link = sync();
  const onHover = vi.fn();
  const sloped = (...use: Feature[]) => {
    const el = host();
    plot(el, {
      ...daysOf(link, ...use),
      marks: [line({ x: [0, 10 * DAY], y: [0, 1], color: RED, label: 'aa' })],
    });
    return el;
  };
  const a = sloped();
  const b = sloped(onHoverOf(onHover, { mode: 'x' }));
  hover(a, 30, 50);
  expect(dayOn(b)).toBe('day 3');
  expect(onHover.mock.lastCall![0]).toEqual({
    px: 30,
    py: NaN,
    hit: null,
    synced: true,
    rows: [row('aa', 0.3)],
  });
  leave(a);
  expect(onHover.mock.lastCall![0]).toBeNull();
});

test("onHover with mode 'x' beside a tooltip in mode 'x' reads the bars' samples and values no more than the tooltip alone, once per distinct x", () => {
  const reads = (...use: Feature[]) => {
    const value = vi.fn((y: number) => `${y}`);
    const bars = bar({
      x1: [0.6, 1.6, 2.6],
      x2: [1.4, 2.4, 3.4],
      y1: [0, 0, 0],
      y2: [3, 1, 2],
      color: RED,
      label: 'B',
    });
    const at = vi.spyOn(bars.rows!, 'at');
    const el = host();
    const x: Axis = { domain: [0.5, 3.5], label: '' };
    const tip = tooltip({ ...ROWS_TIP, value });
    plot(el, { ...frame, x, y: { domain: [0, 4], label: '' }, marks: [bars], use: [tip, ...use] });
    for (const px of [20, 22, 50]) hover(el, px, 50);
    return [at.mock.calls.length, value.mock.calls.length];
  };
  const onHover = vi.fn();
  const alone = reads();
  expect(alone[0]).toBeGreaterThan(0);
  expect(reads(onHoverOf(onHover, { mode: 'x' }))).toEqual(alone);
  expect(onHover.mock.calls.map(([h]) => h.rows)).toEqual([[row('B', 3)], [row('B', 3)], [row('B', 1)]]);
});

test("onClick with mode 'x' reads the rows afresh at each click, with a snap changed since the pointer last moved there", () => {
  let to = 2;
  const clicked = vi.fn();
  const { el } = rowsPlot(tooltip({ ...ROWS_TIP, snap: () => to }), onClickOf(clicked, { mode: 'x' }));
  hover(el, 40, 50);
  press(el, 'pointerdown', 40, 50);
  press(el, 'pointerup', 40, 50);
  to = 7;
  clickUnder(el, 40, 50);
  expect(clicked.mock.lastCall![1].rows).toEqual([row('L', null), row('M', expect.closeTo(0.7))]);
});

test("the rows of onHover and onClick with mode 'x' are each report's own: an after or a listener that changes its list changes no other", () => {
  const after = (_: number, series: TooltipSeries[]) => {
    series.pop()!.y = 9;
    return [];
  };
  const seen: unknown[] = [];
  const mutate = (h: Hover | null) => {
    seen.push(structuredClone(h?.rows));
    h!.rows!.pop();
    h!.rows![0]!.y = 9;
  };
  const clicked = vi.fn();
  const { el } = rowsPlot(
    tooltip({ ...ROWS_TIP, after }),
    onHoverOf(mutate, { mode: 'x' }),
    onHoverOf(h => seen.push(h?.rows), { mode: 'x' }),
    onClickOf(clicked, { mode: 'x' }),
  );
  hover(el, 40, 50);
  const both = [row('L', expect.closeTo(0.5)), row('M', expect.closeTo(0.3))];
  expect(seen).toEqual([both, both]);
  expect(tipLines(el)).toEqual(['x=3', 'L: 0.50', 'M: 0.30']);
  click(el, 40, 50);
  expect(clicked.mock.lastCall![1].rows).toEqual(both);
});

test("two onHover with mode 'x' on a plot with no tooltip read a bar's rows no more than one", () => {
  const reads = (n: number) => {
    const bars = bar({ x1: [0.6, 1.6], x2: [1.4, 2.4], y1: [0, 0], y2: [3, 1], color: RED, label: 'B' });
    const at = vi.spyOn(bars.rows!, 'at');
    const cbs = Array.from({ length: n }, () => vi.fn());
    const el = host();
    const x: Axis = { domain: [0.5, 2.5], label: '' };
    const use = cbs.map(cb => onHoverOf(cb, { mode: 'x' }));
    plot(el, { ...frame, x, y: { domain: [0, 4], label: '' }, marks: [bars], use });
    hover(el, 20, 50);
    for (const cb of cbs) expect(cb.mock.lastCall![0].rows).toEqual([row('B', 3)]);
    return at.mock.calls.length;
  };
  const one = reads(1);
  expect(one).toBeGreaterThan(0);
  expect(reads(2)).toBe(one);
});

test("onHover with mode 'x' reads a line and bars at one x, a row each", () => {
  const onHover = vi.fn();
  const el = host();
  plot(el, {
    ...frame,
    margin: { top: 0, right: 0, bottom: 0, left: 10 },
    width: 110,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [
      bar({ x1: [3], x2: [5], y1: [0], y2: [0.8], color: RED, label: 'B' }),
      line({ x: [0, 10], y: [0, 1], color: BLUE, label: 'L' }),
    ],
    use: [onHoverOf(onHover, { mode: 'x' })],
  });
  hover(el, 50, 50);
  expect(onHover.mock.lastCall![0].rows).toEqual([row('B', 0.8), row('L', expect.closeTo(0.4))]);
});

test("a listener that zooms leaves the next onHover and onClick with mode 'x' the rows at the new x, with a tooltip or none", () => {
  const zoom = () => {
    let done = false;
    let chart: ReturnType<typeof plot> | undefined;
    return {
      at: (c: ReturnType<typeof plot>) => (chart = c),
      run: () => {
        if (done) return;
        done = true;
        chart!.update({ x: { domain: [0, 20], label: '' } });
      },
    };
  };
  const zoomed = [row('L', null), row('M', expect.closeTo(0.6))];
  for (const tip of [[], [tooltip(ROWS_TIP)]]) {
    const z = zoom();
    const next = vi.fn();
    const { el, chart } = rowsPlot(...tip, onHoverOf(z.run, { mode: 'x' }), onHoverOf(next, { mode: 'x' }));
    z.at(chart);
    hover(el, 40, 50);
    expect(next.mock.lastCall![0].rows).toEqual(zoomed);
  }
  const z = zoom();
  const clicked = vi.fn();
  const { el, chart } = rowsPlot(onClickOf(z.run, { mode: 'x' }), onClickOf(clicked, { mode: 'x' }));
  z.at(chart);
  click(el, 40, 50);
  expect(clicked.mock.lastCall![1]).toEqual({ x: expect.closeTo(6), y: 0.5, rows: zoomed });
});

/** f with room right of and under its plot for the loupe's box, the plot where it was. */
const roomy = <F extends typeof frame>(f: F, w = 400, h = 200): F => ({
  ...f,
  width: f.width + w,
  height: f.height + h,
  margin: { ...f.margin, right: f.margin.right + w, bottom: f.margin.bottom + h },
});
/** A mark that counts the views it is prepared in aside. */
const asideCounted = (k: Mark) => {
  const seen = { aside: 0 };
  return {
    seen,
    mark: { ...k, prepare: (v: View, p?: Mark) => (v.aside && seen.aside++, k.prepare(v, p)) } as Mark,
  };
};
const rising = () => line({ x: [0, 10], y: [0, 1], color: RED, width: 2 });

test('loupe() draws the marks again at 8 times the x scale round the x read, y fitted to them where none has a group', async () => {
  const el = host();
  plot(el, { ...roomy(frame), marks: [rising()], use: [loupe({ size: [80, 100] })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  const nth = loupeNth(el);
  // x 4.5 to 5.5 over 80 px, y 0.4375 to 0.5625: the stroke climbs 80 px across the box.
  expect([
    reddish(pixel(el, 1, 89, nth)),
    reddish(pixel(el, 40, 50, nth)),
    reddish(pixel(el, 78, 11, nth)),
  ]).toEqual([true, true, true]);
  expect([reddish(pixel(el, 1, 50, nth)), reddish(pixel(el, 78, 50, nth))]).toEqual([false, false]);
});

const logX = log({ label: '', domain: [1, 1e10] });
test.each([
  ['linear', { domain: [0, 10], label: '' } as Axis, [0, 6]],
  ['log', logX as Axis, [...logX.col([1, 1e6])]],
  ['time', time({ label: '', domain: [0, 10] }) as Axis, [0, 6]],
  ['band', band({ label: '', categories: ['a', 'b', 'c', 'd', 'e'] }) as Axis, [0, 2]],
] as [string, Axis, [number, number]][])(
  'loupe() maps the x of a %s axis as the chart does',
  async (_, x, [a, b]) => {
    const el = host();
    let internals!: Internals;
    plot(el, {
      ...frame,
      x,
      marks: [line({ x: [a, b], y: [0.5, 0.5], color: RED, width: 4 })],
      use: [loupe({ size: [80, 40] }), grab(c => (internals = c))],
    });
    hover(el, internals.xPx(b) - 3, 50);
    await loupeDrawn(el);
    const nth = loupeNth(el);
    // The line ends 3 chart pixels right of the x read, 24 in the loupe.
    expect([reddish(pixel(el, 40 + 20, 20, nth)), reddish(pixel(el, 40 + 28, 20, nth))]).toEqual([
      true,
      false,
    ]);
  },
);

test("loupe()'s window stops at the edge of the plot, and is the whole plot where the plot is narrower", async () => {
  const el = host();
  const chart = plot(el, { ...roomy(frame), marks: [flat(0.5)], use: [loupe({ size: [80, 40] })] });
  hover(el, 1, 50);
  await loupeDrawn(el);
  expect(reddish(pixel(el, 2, 20, loupeNth(el)))).toBe(true);
  hover(el, 99, 50);
  await loupeDrawn(el);
  expect(reddish(pixel(el, 78, 20, loupeNth(el)))).toBe(true);
  chart.destroy();

  const wide = host();
  plot(wide, {
    ...roomy(frame, 1000),
    marks: [line({ x: [2, 8], y: [0.5, 0.5], color: RED, width: 4 })],
    use: [loupe({ size: [1000, 40] })],
  });
  hover(wide, 50, 50);
  await loupeDrawn(wide);
  // 1000 / 8 is wider than the plot's 100 px, so the loupe shows 0 to 10 at 10 times.
  const read = (x: number) => reddish(pixel(wide, x, 20, loupeNth(wide)));
  expect([180, 220, 780, 820].map(read)).toEqual([false, true, true, false]);
});

test.each([
  ['light', light, LIGHT_SHADOW],
  ['dark', dark, DARK_SHADOW],
] as const)(
  "plot()'s tooltip() and loupe() boxes on the %s theme have 8 px corners, a hairline in its border and its shadow",
  (_, theme, want) => {
    const el = host();
    plot(el, {
      ...frame,
      theme,
      marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'a' })],
      use: [tooltip({ mode: 'x', title: String, value: String }), loupe({ size: [80, 40] })],
    });
    hover(el, 50, 50);
    const boxes = [tipBoxOf(el)!, loupeBox(el)!].map(e => {
      const s = getComputedStyle(e);
      return [s.borderTopLeftRadius, s.borderTopColor, s.padding, shadowAlphas(e)];
    });
    expect(boxes).toEqual([
      ['8px', rgb(theme.border), '8px 11px', want],
      ['8px', rgb(theme.border), '0px', want],
    ]);
  },
);

test("loupe() resolves a mark's CSS variable colour as the chart does", async () => {
  const el = host();
  el.style.setProperty('--loupe-red', RED);
  plot(el, {
    ...frame,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: 'var(--loupe-red)', width: 4 })],
    use: [loupe({ size: [80, 40] })],
  });
  hover(el, 50, 50);
  await loupeDrawn(el);
  expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
});

test('loupe() sizes its canvas by the device pixel ratio of its window, and again on an update that finds another', async () => {
  const was = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
  onTestFinished(() => {
    if (was) Object.defineProperty(window, 'devicePixelRatio', was);
    else delete (window as { devicePixelRatio?: number }).devicePixelRatio;
  });
  const ratio = (dpr: number) =>
    Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
  ratio(1);
  const el = host();
  const marks = [flat(0.5)];
  const chart = plot(el, { ...frame, marks, use: [loupe({ size: [80, 40] })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  const canvas = () => loupeOf(el)!.querySelector('canvas')!;
  expect([canvas().width, canvas().height, canvas().style.width]).toEqual([80, 40, '80px']);
  expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
  ratio(2);
  chart.update({ marks: [flat(0.5)] });
  await nextFrame();
  expect([canvas().width, canvas().height, canvas().style.width]).toEqual([160, 80, '80px']);
  expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
});

test("loupe() draws in the chart's own window, sized by its device pixel ratio", async () => {
  const { view, el } = await other();
  plot(el, { ...frame, marks: [flat(0.5)], use: [loupe({ size: [80, 40] })] });
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  root.dispatchEvent(new view.PointerEvent('pointermove', { clientX: box.left + 50, clientY: box.top + 50 }));
  await loupeDrawn(el);
  const canvas = loupeOf(el)!.querySelector('canvas')!;
  expect(canvas.ownerDocument).toBe(el.ownerDocument);
  expect(canvas.width).toBe(Math.round(80 * view.devicePixelRatio));
  const copy = document.createElement('canvas').getContext('2d')!;
  copy.drawImage(canvas, 40 * view.devicePixelRatio, 20 * view.devicePixelRatio, 1, 1, 0, 0, 1, 1);
  expect(reddish([...copy.getImageData(0, 0, 1, 1).data])).toBe(true);
});

test("a loupe frame leaves a capped dodge's error bars standing where they stood, for stand() and a key step", async () => {
  const el = host();
  const spec = barChart.spec({
    data: [
      { q: 'one', s: 'a', v: 4, low: 2, high: 8 },
      { q: 'one', s: 'b', v: 4, low: 2, high: 8 },
    ],
    x: 'q',
    y: 'v',
    series: 's',
    errorBars: { low: 'low', high: 'high' },
    maxBarWidth: 10,
  });
  let internals!: Internals;
  plot(el, { ...spec, ...roomy(frame), x: spec.x, use: [loupe(), grab(c => (internals = c))] });
  const bars = internals.marks().filter(k => k.type === 'errorBars');
  expect(bars).toHaveLength(2);
  const read = () => bars.map(k => [k.stand!(0), internals.row(k, 0)?.x]);
  const before = read();
  hover(el, 50, 50);
  await loupeDrawn(el);
  expect(read()).toEqual(before);
});

test.each([false, true])(
  "percent-capped error bars on WebGL build their bars' boxes for stand(), not for a pan, a zoom or a hit, lying: %s",
  async lying => {
    const n = 10_000;
    const at = Float64Array.from({ length: n }, (_, i) => i);
    const [lo, hi] = [new Float64Array(n).fill(0.2), new Float64Array(n).fill(0.8)];
    const laid = laidBars({ color: RED, horizontal: lying }, { at, slot: 1, of: 2 });
    let built = 0;
    const bars = { ...laid, boxes: (v: Parameters<typeof laid.boxes>[0]) => (built++, laid.boxes(v)) };
    const ends = lying ? { y: at, x1: lo, x2: hi } : { x: at, y1: lo, y2: hi };
    const k = standing({ ...ends, color: RED, share: 0.5 }, { place: () => 0, bars });
    let onGl = 0;
    const mark: Mark = { ...k, gl: { ...k.gl!, prepare: (v, gl) => (onGl++, k.gl!.prepare(v, gl)) } };
    const [along, across] = lying ? (['x', 'y'] as const) : (['y', 'x'] as const);
    let internals!: Internals;
    plot(host(), {
      ...frame,
      [along]: { domain: [0, 1], label: '' },
      [across]: { domain: [-0.5, n - 0.5], label: '' },
      view: { [across]: [99.5, 119.5] },
      marks: [mark],
      use: [grab(c => (internals = c))],
    });
    for (const w of [
      [109.5, 129.5],
      [200.5, 210.5],
    ] as const) {
      internals.propose({ [across]: w });
      await nextFrame();
    }
    expect(onGl).toBeGreaterThanOrEqual(3);
    const stem = (i: number) => (laid.ends[0]![i]! + laid.ends[1]![i]!) / 2;
    expect(stem(205)).not.toBeCloseTo(205, 1);
    const hitAt = (v: number) =>
      lying ? internals.hit(50, internals.yPx(v), 4) : internals.hit(internals.xPx(v), 50, 4);
    expect(hitAt(stem(205))?.row).toBe(205);
    expect(built).toBe(0);
    expect(mark.stand!(205)).toBeCloseTo(stem(205), 1);
    expect(mark.stand!(206)).toBeCloseTo(stem(206), 1);
    expect(built).toBe(1);
    const drawn = onGl;
    internals.propose({ [across]: [300.5, 310.5] });
    await nextFrame();
    expect(onGl).toBeGreaterThan(drawn);
    expect(built).toBe(1);
    expect(hitAt(stem(305))?.row).toBe(305);
    expect(built).toBe(1);
  },
);

/** Ten categories 20 device pixels apart, from 10 px into a plot 200 px wide and high at 20 px from the canvas' edges. */
const onTen = (lying: boolean, k = 20, first = 0): View => {
  const o = (k > 0 ? 30 : 210) - first * k;
  return {
    ...(lying ? { ox: 20, kx: 200, oy: o, ky: -k } : { ox: o, kx: k, oy: 220, ky: 200 }),
    left: 20,
    top: 20,
    width: 200,
    height: 200,
    dpr: 1.5,
    size: [240, 240],
    ctx: document.createElement('canvas').getContext('2d')!,
    theme: light,
  } as unknown as View;
};
const TEN = Float64Array.from({ length: 10 }, (_, i) => i);
const ON_BARS: [
  string,
  { at?: Col; slot?: number; of?: number; band?: number; share?: number; maxWidth?: number; k?: number },
][] = [
  ['alone', {}],
  ['alone with a cap as wide as the bar, snapped outwards', { share: 1, k: 19.3 }],
  ['alone under a cap', { maxWidth: 5 }],
  ['the first of a dodge', { slot: 0, of: 2 }],
  ['the last of a dodge under a cap', { slot: 2, of: 3, maxWidth: 2.3 }],
  ['a dodge under a cap no bar reaches', { slot: 1, of: 2, maxWidth: 100 }],
  ['a cap of 0', { slot: 1, of: 2, maxWidth: 0 }],
  ['a band of no width', { band: 0, maxWidth: 5 }],
  ['a band wider than its category', { slot: 1, of: 2, band: 3 }],
  ['an axis the other way', { slot: 1, of: 2, maxWidth: 4, k: -20 }],
  [
    'categories so far from zero that a place is rounded by pixels',
    { at: TEN.map(i => 1e15 + i), band: 0.9, share: 1, k: 190 },
  ],
  ['the same under a cap', { at: TEN.map(i => 1e15 + i), slot: 1, of: 2, maxWidth: 40, k: 190 }],
  ['categories missing', { at: TEN.map(i => (i === 3 ? NaN : i === 5 ? Infinity : i)), maxWidth: 5 }],
  ['none', { at: [] }],
];

test.each(ON_BARS.flatMap(([name, o]) => [false, true].map(lying => [name, lying, o] as const)))(
  "a percent-capped error bar's hit on WebGL is the one the canvas gives from its bars' boxes: %s, lying: %s",
  (_, lying, { at = TEN, slot = 0, of = 1, band, share = 0.5, maxWidth, k = 20 }) => {
    const view = onTen(lying, k, Number.isFinite(at[0]) ? at[0] : 0);
    const n = at.length;
    const [lo, hi] = [new Float64Array(n).fill(0.2), new Float64Array(n).fill(0.8)];
    if (n) hi[7] = NaN;
    const ends = lying ? { y: at, x1: lo, x2: hi } : { x: at, y1: lo, y2: hi };
    const o = { ...ends, color: RED, maxWidth, slot, of, band, share };
    const on = footing(o, at);
    const box = on.bars!.boxes(view);
    const edges = on.bars!.edges(view)(0, Infinity);
    for (let i = 0; i < n; i++)
      expect(edges(i), `row ${i}`).toEqual([box[i * 4 + +lying], box[i * 4 + 2 + +lying]]);
    const mark = standing(o, on);
    const layer = glLayer(document.createElement('canvas'))!;
    onTestFinished(() => (mark.release!(layer), layer.destroy()));
    const painted = mark.prepare(view);
    const onGl = mark.gl!.prepare(view, layer);
    const rows = new Set<number>();
    // From 10 px before the plot to 10 px past it across, at an end, the middle and off the plot along.
    for (let v = 10; v <= 230; v += 0.5)
      for (const u of [100, 60, 57, 10])
        for (const reach of [0, 2, 20]) {
          const [px, py] = (lying ? [240 - u, v] : [v, u]).map(p => p / 1.5) as [number, number];
          const hit = painted.hit!(px, py, reach);
          expect(onGl.hit!(px, py, reach), `${v} ${u} ${reach}`).toEqual(hit);
          if (hit) rows.add(hit.row!);
        }
    const seen = [...TEN.keys()].filter(i => i < n && Number.isFinite(at[i]) && i !== 7);
    // A band of 3 hides rows behind their neighbours, and at 190 px a category most are off the plot.
    if (band === 3 || k === 190) expect(rows.size).toBeGreaterThan(0);
    else expect(rows).toEqual(new Set(seen));
  },
);

test.each([undefined, 6])(
  'error bars stand on the edges a stack beside a dodge draws, capped at %s',
  maxWidth => {
    const view = onTen(false);
    const own = { x: TEN, y: TEN.map(() => 0.3), color: RED, dodge: 'd', maxWidth };
    const [a, b, c] = [bar({ ...own }), bar({ ...own, stack: 's' }), bar({ ...own, stack: 's' })];
    const drawn = a.arrange!.lay([a, b, c]);
    const edges = laidBars({ color: RED, maxWidth }, { at: TEN, slot: 1, of: 2 }).edges(view)(0, Infinity);
    for (const k of drawn.slice(1)) {
      const [from, to] = k.drawnX!(view);
      for (const i of TEN) {
        expect(view.ox + from![i]! * view.kx - 0.5).toBeCloseTo(edges(i)![0], 6);
        expect(view.ox + to![i]! * view.kx + 0.5).toBeCloseTo(edges(i)![1], 6);
      }
    }
  },
);

test("a loupe frame leaves the strength a stack's total is inked at, which every member last drew at on the chart", async () => {
  const el = uiHost();
  const member = (label: string, color: string, y: number) =>
    bar({ x: [5], y: [y], width: 4, stack: 's', color, label, text: () => 'ab' });
  let internals!: Internals;
  plot(el, {
    ...roomy(frame),
    y: { domain: [-1, 1], label: '' },
    theme: dark,
    dim: 0.3,
    focused: 'B',
    marks: [member('A', PALE, 1), member('B', NAVY, -0.4)],
    use: [loupe(), grab(c => (internals = c))],
  });
  expect(barLabels(el)[0]!.color).toBe(WHITE_TEXT);
  const dpr = devicePixelRatio;
  const [w, h] = [100 * dpr, 100 * dpr];
  const view: View = {
    kx: w / 10,
    ox: 0,
    ky: h / 2,
    oy: h / 2,
    left: 0,
    top: 0,
    width: w,
    height: h,
    dpr,
    ctx: document.createElement('canvas').getContext('2d')!,
    theme: dark,
    font: internals.font(),
    fontFor: k => internals.font(k),
    size: [w, h],
  };
  // The inks the members' labels would be written in now, each read from the strength the others last drew at.
  const inks = () => internals.marks().flatMap(k => (k.prepare(view).labels ?? []).map(l => l.color));
  const before = inks();
  hover(el, 50, 50);
  await loupeDrawn(el);
  expect(inks()).toEqual(before);
  expect(barLabels(el)[0]!.color).toBe(WHITE_TEXT);
});
test('loupe() throws when installed on a chart without axes, and hides on an update to one', async () => {
  expect(() =>
    plot(host(), {
      ...roomy(frame),
      frame: 'polar',
      marks: [arcs({ values: [1, 2], colors: [RED, BLUE] })],
      use: [loupe()],
    }),
  ).toThrow("loupe: needs frame 'axes'");
  const el = host();
  const { seen, mark } = asideCounted(flat(0.5));
  const chart = plot(el, { ...roomy(frame), marks: [mark], use: [loupe()] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  expect([seen.aside, shows(loupeOf(el))]).toEqual([1, true]);
  chart.update({ frame: 'polar', marks: [arcs({ values: [1, 2], colors: [RED, BLUE] })] });
  hover(el, 50, 50);
  await nextFrame();
  expect([seen.aside, shows(loupeOf(el))]).toEqual([1, false]);
});

test('loupe() checks its options when called', () => {
  for (const zoom of [0.5, 0, -1, Number.NaN, Infinity, '8'])
    expect(() => loupe({ zoom: zoom as number })).toThrow('loupe: zoom takes a number of 1 or more');
  for (const size of [
    [200],
    [200, 0],
    [-1, 10],
    [Number.NaN, 10],
    [Infinity, 10],
    [200, 140, 1],
    Object.assign([], { length: 2 }),
    Object.assign([], { 1: 10 }),
    [Symbol(), 10],
    [10, Symbol()],
    [10n, 10],
    [{ valueOf: () => 10 }, 10],
    ['200', 140],
    Array.from({ length: 1e6 }).fill(10),
    '200',
    Symbol(),
  ])
    expect(() => loupe({ size: size as never })).toThrow('loupe: size takes two positive numbers');
  expect(() => loupe({ mode: 'y' as never })).toThrow("loupe: mode takes 'x' or 'nearest'");
  for (const place of ['left', 'top', 'Top-left', '', null, 1, ['top-left']])
    expect(() => loupe({ place: place as never })).toThrow(
      "loupe: place takes 'beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right' or a function",
    );
  for (const place of ['beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right', undefined] as const)
    expect(() => loupe({ place })).not.toThrow();
  expect(() => loupe({ place: () => null })).not.toThrow();
  expect(() => loupe({ zoom: 1, size: [0.5, 0.5], mode: 'nearest' })).not.toThrow();
  const parts = "loupe: parts takes a list of 'line', 'dot', 'grid', 'caption', 'badge' and 'window'";
  // Holes, which every() skips: one alone, and one between two parts.
  const [hole, holed]: [string[], string[]] = [[], ['line']];
  hole.length = 1;
  holed[2] = 'dot';
  for (const given of ['line', null, {}, ['line', 'lens'], [undefined], hole, holed])
    expect(() => loupe({ parts: given as never })).toThrow(parts);
  expect(() => loupe({ parts: [] })).not.toThrow();
  expect(() => loupe({ parts: ['dot', 'dot', 'window'] })).not.toThrow();
  for (const given of ['x', null, 1]) {
    expect(() => loupe({ caption: given as never })).toThrow('loupe: caption takes a function');
    expect(() => loupe({ badge: given as never })).toThrow('loupe: badge takes a function');
  }
});

test('a hide and a destroy before the frame leave no frame drawn', async () => {
  const el = host();
  const { seen, mark } = asideCounted(flat(0.5));
  const chart = plot(el, { ...frame, marks: [mark], use: [loupe()] });
  hover(el, 50, 50);
  leave(el);
  await nextFrame();
  expect([seen.aside, shows(loupeOf(el))]).toEqual([0, false]);
  hover(el, 50, 50);
  chart.destroy();
  await nextFrame();
  expect([seen.aside, loupeOf(el)]).toEqual([0, undefined]);
});

test('during a morph the loupe draws the marks the chart moves to, not the shape between', async () => {
  const el = host();
  const given: [aside: boolean, previous: boolean][] = [];
  const spied = (k: Mark) =>
    ({ ...k, prepare: (v: View, p?: Mark) => (given.push([!!v.aside, !!p]), k.prepare(v, p)) }) as Mark;
  const chart = plot(el, {
    ...roomy(frame),
    marks: [line({ x: [0, 10], y: [0.2, 0.2], color: RED, label: 'A' })],
    use: [loupe(), animate({ duration: 10_000 })],
  });
  chart.update({ marks: [spied(line({ x: [0, 10], y: [0.8, 0.8], color: RED, label: 'A' }))] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  expect(given.filter(([aside]) => !aside).some(([, previous]) => previous)).toBe(true);
  expect(given.filter(([aside]) => aside)).toEqual([[true, false]]);
});

test("over a WebGL layer the loupe draws the mark's 2D painter on its own canvas and opens no WebGL context", async () => {
  const asked = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
  const kinds = (of?: HTMLCanvasElement) =>
    new Set(asked.mock.calls.filter((_, i) => !of || asked.mock.contexts[i] === of).map(([t]) => t));
  const el = host();
  const { seen, mark } = asideCounted(pile(30_000));
  plot(el, { ...roomy(frame), marks: [mark], use: [loupe({ mode: 'nearest' })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  const lens = loupeOf(el)!.querySelector('canvas')!;
  const layer = el.querySelectorAll('canvas')[1]!;
  const webgl = asked.mock.calls.findIndex(
    ([t], i) => t.startsWith('webgl') && asked.mock.contexts[i] === layer,
  );
  expect(asked.mock.results[webgl]?.value).toBeTruthy();
  expect(layer.style.display).not.toBe('none');
  expect([seen.aside, [...kinds(lens)]]).toEqual([1, ['2d']]);
  expect(reddish(pixel(el, 100, 70, loupeNth(el)))).toBe(true);
});

test("a mark's labels and rule lines stay on the chart and are not in the loupe", async () => {
  const box = async (extra: Partial<Prepared>) => {
    const el = host();
    const k = line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'A' });
    const written = { ...k, prepare: (v: View, p?: Mark) => ({ ...k.prepare(v, p), ...extra }) } as Mark;
    plot(el, { ...roomy(frame), marks: [written], use: [loupe()] });
    hover(el, 50, 50);
    await loupeDrawn(el);
    return { el, lens: loupeOf(el)! };
  };
  const plain = await box({});
  const { el, lens } = await box({
    annotate,
    labels: [{ x: 50, y: 20, text: 'note' }],
    rules: [{ x: 50, color: BLUE, width: 1 }],
  });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['note']);
  expect([rulesOf(el).length, rulesOf(plain.el).length]).toEqual([1, 0]);
  expect(lens.contains(ruleCanvas(el)!)).toBe(false);
  expect(lens.querySelector('canvas')!.toDataURL()).toBe(plain.lens.querySelector('canvas')!.toDataURL());
  expect([lens.children.length, lens.textContent]).toEqual([
    plain.lens.children.length,
    plain.lens.textContent,
  ]);
});

test('a chart with no size shows no loupe, and shows one once it has a size', async () => {
  const el = host();
  const { seen, mark } = asideCounted(flat(0.5));
  const chart = plot(el, {
    ...roomy(frame),
    width: 0,
    height: 0,
    marks: [mark],
    pointer: { x: 5, y: 0.5 },
    use: [loupe()],
  });
  await nextFrame();
  expect([seen.aside, shows(loupeOf(el))]).toEqual([0, false]);
  chart.update(roomy(frame));
  await nextFrame();
  expect([seen.aside, shows(loupeOf(el))]).toEqual([1, true]);
});

/** Per frame of the loupe, each mark it painted, by label, and the strength it painted it at. */
const loupePaints = () => {
  const seen: [string, number][] = [];
  const traced = (k: Mark, name = k.label!) =>
    ({
      ...k,
      prepare: (v: View, p?: Mark) => {
        const r = k.prepare(v, p);
        if (!v.aside) return r;
        return {
          ...r,
          paint: ((a: number, ...more: never[]) => (
            seen.push([name, a]),
            r.paint(a, ...more)
          )) as Prepared['paint'],
        };
      },
    }) as Mark;
  return { seen, traced };
};
/** Three level lines, A at the top, B in the middle and C at the bottom: 20, 50 and 80 CSS px down. */
const levels = (traced: (k: Mark) => Mark, labels = ['A', 'B', 'C']) =>
  [0.8, 0.5, 0.2].map((y, i) =>
    traced(line({ x: [0, 10], y: [y, y], color: [RED, BLUE, '#00aa00'][i]!, width: 2, label: labels[i] })),
  );
const countedTip = () => {
  const calls = { snap: 0, title: 0, value: 0 };
  const t: TooltipOptions = {
    mode: 'x',
    snap: x => (calls.snap++, Math.round(x)),
    title: x => (calls.title++, String(x)),
    value: (y, _, label) => (calls.value++, label === 'C' ? null : y.toFixed(1)),
    reach: 3,
  };
  return { calls, t };
};

test.each([
  ['loupe() before tooltip()', (t: TooltipOptions) => [loupe(), tooltip(t)]],
  ['tooltip() before loupe()', (t: TooltipOptions) => [tooltip(t), loupe()]],
])(
  '%s: one bold row and one strong line on the first move, each formatter called once a place',
  async (_, use) => {
    const el = host();
    const { seen, traced } = loupePaints();
    const { calls, t } = countedTip();
    plot(el, { ...roomy(frame), marks: levels(traced), use: use(t) });
    hover(el, 52, 47);
    expect(boldRows(el)).toEqual(['B']);
    await loupeDrawn(el);
    expect(seen).toEqual([
      ['A', 0.3],
      ['B', 1],
      ['C', 0.3],
    ]);
    // C's value is null: its row is left out, and it is called once a place as the others.
    expect(calls).toEqual({ snap: 1, title: 1, value: 3 });
    hover(el, 61, 76);
    // C has no row to make bold, and is the loupe's focus.
    expect(boldRows(el)).toEqual([]);
    expect(calls).toEqual({ snap: 2, title: 2, value: 6 });
    seen.length = 0;
    await loupeDrawn(el);
    expect(seen).toEqual([
      ['A', 0.3],
      ['B', 0.3],
      ['C', 1],
    ]);
    // Past the reach of the x read, neither shows.
    hover(el, 65, 50);
    expect([shows(tipBoxOf(el)), shows(loupeOf(el))]).toEqual([false, false]);
  },
);

test("the loupe's internal entry reads the snap the tooltip of its text reads, once a place", () => {
  const el = host();
  const { calls, t } = countedTip();
  const tip = grouping(t);
  const box = { ...tip, reach: 3 };
  plot(el, {
    ...frame,
    marks: levels(k => k),
    use: [hoverFocus(tip), groupedTip(box, tip), loupeWith({}, box, tip)],
  });
  hover(el, 52, 47);
  expect([calls.snap, calls.title, boldRows(el)]).toEqual([1, 1, ['B']]);
});

test('with hoverFocus the loupe follows the group it lights, and the line nearest where it lights none', () => {
  const el = host();
  let lit: string | null = null;
  const watch = grab(c => {
    const focus = c.focus.bind(c);
    c.focus = (group, ...rest) => ((lit = group), focus(group, ...rest));
  });
  plot(el, {
    ...frame,
    marks: levels(k => k),
    use: [watch, hoverFocus({ reach: 10 }), tooltip(X_TIP), loupe()],
  });
  const seenWhere: string[] = [];
  for (let py = 2; py < 100; py += 4) {
    hover(el, 50, py);
    const [bold] = boldRows(el);
    if (lit !== null) expect([py, bold]).toEqual([py, lit]);
    else seenWhere.push(bold!);
  }
  // Out of the reach of 10, the loupe still follows a line.
  expect(seenWhere.length).toBeGreaterThan(0);
  expect(seenWhere.every(b => ['A', 'B', 'C'].includes(b))).toBe(true);
});

test('without hoverFocus the focus is held until another line is 6 px nearer: 2 px past the middle keeps it, 4 px leaves it', () => {
  const el = host();
  const marks = [0.7, 0.3].map((y, i) => line({ x: [0, 10], y: [y, y], color: RED, label: 'AB'[i] }));
  plot(el, { ...frame, marks, use: [loupe(), tooltip(X_TIP)] });
  const at = (py: number) => (hover(el, 50, py), boldRows(el)[0]);
  // The lines are 30 and 70 px down; the middle is 50.
  expect([at(30), at(52), at(54), at(48), at(46), at(30)]).toEqual(['A', 'A', 'B', 'B', 'A', 'A']);
});

test('the loupe follows no line wrapped in noHit(), the nearest that answers instead, and none where none answers', () => {
  const lines = () => [0.7, 0.3].map((y, i) => line({ x: [0, 10], y: [y, y], color: RED, label: 'AB'[i] }));
  const bold = (marks: Mark[]) => {
    const el = host();
    plot(el, { ...frame, marks, use: [loupe(), tooltip(X_TIP)] });
    hover(el, 50, 30);
    return boldRows(el);
  };
  const [a, b] = lines();
  expect(bold([a!, b!])).toEqual(['A']);
  expect(bold([noHit(a!), b!])).toEqual(['B']);
  expect(bold(lines().map(noHit))).toEqual([]);
});

test('no pointer path focuses a noHit() line: a group hoverFocus lights, a held line, a link with no y; the keys still may', async () => {
  // A at 0.7 (30 px down) silenced, B at 0.6, 10 px under it, both of group g.
  const pair = () => [
    noHit(line({ x: [0, 10], y: [0.7, 0.7], color: RED, label: 'A', group: 'g' })),
    line({ x: [0, 10], y: [0.6, 0.6], color: RED, label: 'B', group: 'g' }),
  ];
  for (const use of [[hoverFocus()], [hoverFocus({ reach: 0 })], []]) {
    const el = host();
    plot(el, { ...frame, marks: pair(), use: [...use, loupe(), tooltip(X_TIP)] });
    hover(el, 50, 30);
    expect(boldRows(el)).toEqual(['B']);
  }
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: pair(),
    use: [hoverFocus(), loupe(), tooltip(X_TIP), a11y(X_TIP)],
  });
  groupOf(el).focus();
  await keys('{Home}');
  expect(boldRows(el)).toEqual(['A']);
  await keys('{Escape}');
  chart.update({ pointer: { x: 5 } });
  expect(boldRows(el)).toEqual(['B']);
  await keys('{Home}');
  hover(el, 50, 30);
  expect(boldRows(el)).toEqual(['B']);
});

test('the keys on a mark the loupe leaves out, one with no group or outside the pinned set, put no noHit() line in its place', async () => {
  // C at 0.75 (25 px down), where the keys stand; A at 0.7 silenced, 5 px from it; B at 0.3.
  const marks = (c: Mark) => [
    c,
    noHit(line({ x: [0, 10], y: [0.7, 0.7], color: RED, label: 'A' })),
    line({ x: [0, 10], y: [0.3, 0.3], color: RED, label: 'B' }),
  ];
  const c = { x: [0, 10], y: [0.75, 0.75], color: RED };
  for (const [name, c0, use] of [
    ['no group', { ...line({ ...c, label: 'C' }), group: undefined }, []],
    ['unpinned', line({ ...c, label: 'C' }), [focusing(['A', 'B'], { pin: true })]],
  ] as const) {
    const el = host();
    plot(el, { ...frame, marks: marks(c0), use: [loupe(), tooltip(X_TIP), a11y(X_TIP), ...use] });
    groupOf(el).focus();
    await keys('{Home}');
    expect(boldRows(el), name).toEqual(['B']);
  }
});

/** Lines at 0.7 (A, 30 px down) and 0.3 (B, 70 px down), and Z at 0.9 (10 px down) before them when asked. */
const held = (o: { keys?: string[]; group?: string; z?: boolean; color?: string } = {}) =>
  [...(o.z ? [['Z', 0.9]] : []), ['A', 0.7], ['B', 0.3]].map(([label, y], i) =>
    line({
      x: [0, 10],
      y: [y as number, y as number],
      color: label === 'B' ? (o.color ?? RED) : RED,
      label: label as string,
      key: o.keys?.[i],
      group: o.group,
    }),
  );
// Each case: the marks first shown, then steps: a pointer y to hover at, 'leave', or an update; each pointer y and each
// update with a pointer reads the series the loupe's badge holds.
test.each<[string, Options['marks'], Options['hidden'], (number | 'leave' | Partial<Options>)[], string[]]>([
  // An equal line is kept as the same object: B is 4 px nearer, under the 6 the focus asks for.
  [
    'an unkeyed line replaced by an equal one',
    held(),
    [],
    [30, 52, { marks: held() }, 52, 54],
    ['A', 'A', 'A', 'B'],
  ],
  [
    'keyed lines reversed',
    held({ keys: ['a', 'b'] }),
    [],
    [30, 52, { marks: held({ keys: ['a', 'b'] }).reverse() }, 52, 54],
    ['A', 'A', 'A', 'B'],
  ],
  // update() pairs unkeyed marks by place, so the line now first, B, is the one held.
  ['unkeyed lines reversed', held(), [], [30, 52, { marks: held().reverse() }, 48, 46], ['A', 'A', 'B', 'A']],
  [
    'a line before the held one hidden',
    held({ z: true }),
    [],
    [30, 52, { hidden: ['Z'] }, 52, 54],
    ['A', 'A', 'A', 'B'],
  ],
  [
    'a line before the held one shown',
    held({ z: true }),
    ['Z'],
    [30, 52, { hidden: [] }, 52, 54],
    ['A', 'A', 'A', 'B'],
  ],
  [
    'no pointer y, whatever is hidden before the held line',
    held({ z: true }),
    [],
    [
      30,
      'leave',
      { pointer: { x: 5 } },
      { hidden: ['Z'], pointer: { x: 5 } },
      { hidden: [], pointer: { x: 5 } },
    ],
    ['A', 'A', 'A', 'A'],
  ],
  [
    'the held line hidden and shown while the pointer is away, then an app pointer with no y',
    held(),
    [],
    [70, 'leave', { hidden: ['B'] }, { hidden: [] }, { pointer: { x: 5 } }],
    ['B', 'A'],
  ],
  [
    'of two unkeyed lines in one group, only the held one changed',
    held({ group: 'g' }),
    [],
    [70, 48, { marks: held({ group: 'g', color: BLUE }) }, 48, 46],
    ['B', 'B', 'B', 'A'],
  ],
])('the focus held names the series update() pairs: %s', (_, marks, hidden, steps, expected) => {
  const el = host();
  const chart = plot(el, { ...frame, marks, hidden, use: [loupe(), tooltip(X_TIP)] });
  const named: Record<string, string> = { '0.90': 'Z', '0.70': 'A', '0.30': 'B' };
  const now = () => named[shownText(loupeBits(el).badge) ?? ''] ?? 'none';
  const seen: string[] = [];
  for (const s of steps)
    if (s === 'leave') leave(el);
    else if (typeof s === 'number') seen.push((hover(el, 50, s), now()));
    else {
      chart.update(s);
      if (s.pointer) seen.push(now());
    }
  expect(seen).toEqual(expected);
  el.remove();
});

test('a held series hidden from the legend is let go, and a pinned set is all the focus may be', () => {
  const el = host();
  const marks = [0.7, 0.3, 0.1].map((y, i) => line({ x: [0, 10], y: [y, y], color: RED, label: 'ABC'[i] }));
  const pin = focusing(['C'], { pin: true });
  const chart = plot(el, { ...frame, marks, use: [loupe(), tooltip(X_TIP)] });
  hover(el, 50, 30);
  hover(el, 50, 52);
  expect(boldRows(el)).toEqual(['A']);
  chart.update({ hidden: ['A'] });
  hover(el, 50, 52);
  expect(boldRows(el)).toEqual(['B']);
  const pinned = host();
  plot(pinned, { ...frame, marks, use: [loupe(), tooltip(X_TIP), pin] });
  hover(pinned, 50, 30);
  expect(boldRows(pinned)).toEqual(['C']);
});

test('a pinned set that names no series leaves no focus: no bold row and every line faint', async () => {
  const el = host();
  const { seen, traced } = loupePaints();
  const bare = traced(line({ x: [0, 10], y: [0.4, 0.4], color: BLUE }), 'bare');
  plot(el, {
    ...roomy(frame),
    marks: [...levels(traced), bare],
    use: [loupe(), tooltip(X_TIP), focusing([], { pin: true })],
  });
  hover(el, 50, 50);
  expect(boldRows(el)).toEqual([]);
  await loupeDrawn(el);
  expect(seen).toEqual([
    ['A', 0.3],
    ['B', 0.3],
    ['C', 0.3],
    ['bare', 0.3],
  ]);
});

test('of two series with one label, only the one followed is bold', () => {
  const el = host();
  const marks = [0.7, 0.3].map(y =>
    line({ x: [0, 10], y: [y, y], color: RED, label: 'A', group: String(y) }),
  );
  plot(el, { ...frame, marks, use: [loupe(), tooltip(X_TIP)] });
  hover(el, 50, 68);
  const rows = tipRowsOf(el).slice(1);
  expect(rows.map(isBold)).toEqual([false, true]);
});

test('an unlabelled line is faint and never the focus, and where no mark has a group all are strong', async () => {
  const el = host();
  const { seen, traced } = loupePaints();
  const bare = traced(line({ x: [0, 10], y: [0.3, 0.3], color: BLUE }), 'bare');
  plot(el, {
    ...roomy(frame),
    marks: [traced(line({ x: [0, 10], y: [0.7, 0.7], color: RED, label: 'A' })), bare],
    use: [loupe()],
  });
  hover(el, 50, 70);
  await loupeDrawn(el);
  expect(seen).toEqual([
    ['A', 1],
    ['bare', 0.3],
  ]);
  const other = host();
  const { seen: all, traced: t2 } = loupePaints();
  plot(other, {
    ...roomy(frame),
    marks: [0.7, 0.3].map((y, i) => t2(line({ x: [0, 10], y: [y, y], color: RED }), String(i))),
    use: [loupe(), tooltip(X_TIP)],
  });
  hover(other, 50, 70);
  await loupeDrawn(other);
  expect(all).toEqual([
    ['0', 1],
    ['1', 1],
  ]);
});

test('the loupe paints a backdrop first and at full strength, and a stack as one focus', async () => {
  const el = host();
  const { seen, traced } = loupePaints();
  const band = traced(zone({ y1: 0, y2: 0.1, color: BLUE }), 'zone');
  plot(el, { ...roomy(frame), marks: [...levels(traced), band], use: [loupe()] });
  hover(el, 50, 20);
  await loupeDrawn(el);
  expect(seen).toEqual([
    ['zone', 1],
    ['A', 1],
    ['B', 0.3],
    ['C', 0.3],
  ]);
  const stacked = host();
  const areas = ['A', 'B'].map((label, i) =>
    area({ x: [0, 10], y: [0.4, 0.4], stack: 's', color: [RED, BLUE][i]!, label }),
  );
  const { seen: lined, traced: tracing } = loupePaints();
  const line_ = tracing(line({ x: [0, 10], y: [0.95, 0.95], color: '#00aa00', label: 'L', width: 2 }));
  plot(stacked, {
    ...roomy(frame),
    marks: [...areas, line_],
    use: [hoverFocus({ reach: 0 }), loupe({ size: [80, 100] }), tooltip(X_TIP)],
  });
  // Inside B, the upper of the stack, far from L: hoverFocus lights B.
  hover(stacked, 50, 30);
  expect(boldRows(stacked)).toEqual(['B']);
  await loupeDrawn(stacked);
  const nth = loupeNth(stacked);
  const alpha = (y: number) => pixel(stacked, 40, y, nth)[3]!;
  // A and B are drawn at one strength, filling the box as the stack is fitted whole; L at the dim, above it.
  expect(alpha(80)).toBe(alpha(30));
  expect(alpha(2)).toBe(alpha(30));
  expect(lined).toEqual([['L', 0.3]]);
});

/** The middle of the run of ink `is` picks down column x of the loupe's canvas, 100 CSS px tall. */
const inkAt = (el: HTMLElement, x: number, is: (p: number[]) => boolean = reddish) => {
  const [p, q] = runOf(el, x, loupeNth(el), is, true) as [number, number];
  return p < 0 ? undefined : (p + q - 1) / 2;
};
const redInk = (p: number[]) => p[0]! > p[2]! && p[3]! > 0;
const blueInk = (p: number[]) => p[2]! - p[0]! > 32 && p[3]! > 0;
const nearRow = (got: number | undefined, want: number, by = 1.5) => {
  expect(got).toBeDefined();
  expect(Math.abs(got! - want), `${got} for ${want}`).toBeLessThanOrEqual(by);
};

test("loupe() centres y on the focused line's value read, magnified no more than x, the lines far off out of the box", async () => {
  const el = host();
  const x = Array.from({ length: 11 }, (_, i) => i);
  const marks = [
    line({ x: [0, 10], y: [0.9, 0.9], color: BLUE, width: 2, label: 'A' }),
    line({ x, y: x.map(v => v / 10), color: RED, width: 2, label: 'B' }),
    line({ x: [0, 10], y: [0.1, 0.1], color: BLUE, width: 2, label: 'C' }),
  ];
  plot(el, { ...roomy(frame), marks, use: [loupe({ size: [80, 100] })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  // x 4.5 to 5.5 and y 0.4375 to 0.5625: B climbs at the chart's slope, across the box.
  nearRow(inkAt(el, 40), 50, 1);
  nearRow(inkAt(el, 2), 88, 2);
  nearRow(inkAt(el, 78), 12, 2);
  expect(inkAt(el, 40, blueInk)).toBeUndefined();
});

test('loupe() shows two lines that cross inside its window, the faint one too', async () => {
  const el = host();
  const marks = [
    line({ x: [0, 10], y: [0, 1], color: RED, width: 2, label: 'A' }),
    line({ x: [0, 10], y: [1, 0], color: BLUE, width: 2, label: 'B' }),
  ];
  plot(el, { ...roomy(frame), marks, use: [loupe({ size: [80, 100] })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  nearRow(inkAt(el, 10, redInk), 80, 2);
  nearRow(inkAt(el, 10, blueInk), 20, 2);
});

// At 1000 px wide the window is the whole plot, 100 px, so x is magnified 10 times; y still no more than zoom.
test.each([80, 1000])(
  'loupe() %i px wide magnifies a flat line no more than zoom: a line 0.05 above it is 40 px higher',
  async width => {
    const el = host();
    const marks = [
      line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 2, label: 'B' }),
      line({ x: [0, 10], y: [0.55, 0.55], color: BLUE, width: 2, label: 'A' }),
    ];
    plot(el, { ...roomy(frame, 1000), marks, use: [loupe({ size: [width, 100] })] });
    hover(el, 50, 52);
    await loupeDrawn(el);
    nearRow(inkAt(el, 40), 50, 1);
    nearRow(inkAt(el, 40, blueInk), 10);
  },
);

test('loupe() with an empty pinned set fits y to all the lines, the extent on the middle row', async () => {
  const el = host();
  const marks = [
    line({ x: [0, 10], y: [0.45, 0.45], color: RED, width: 2, label: 'A' }),
    line({ x: [0, 10], y: [0.55, 0.55], color: BLUE, width: 2, label: 'B' }),
  ];
  plot(el, { ...roomy(frame), marks, use: [loupe({ size: [80, 100] }), focusing([], { pin: true })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  // y 0.4375 to 0.5625, as zoom allows.
  nearRow(inkAt(el, 40, redInk), 90);
  nearRow(inkAt(el, 40, blueInk), 10);
});

// The fit's invariant: every line it counts, each on its own axis, stays inside the box, y magnified no more than zoom.
test.each([false, true])(
  'loupe() with an empty pinned set fits a line on y and one on y2 together, both in the box (y2 first: %s)',
  async flip => {
    const el = host();
    const low = line({ x: [0, 10], y: [0.2, 0.2], color: RED, width: 2, label: 'A' });
    const high = line({ x: [0, 10], y: [80, 80], color: BLUE, width: 2, label: 'B', yAxis: 'y2' });
    plot(el, {
      ...roomy(frame),
      y2: { domain: [0, 100], label: '' },
      marks: flip ? [high, low] : [low, high],
      use: [loupe({ size: [80, 100] }), focusing([], { pin: true })],
    });
    hover(el, 50, 50);
    await loupeDrawn(el);
    // Shares 0.2 and 0.8 round 0.5, held inside the 1 px overhang.
    nearRow(inkAt(el, 40, redInk), 98, 2);
    nearRow(inkAt(el, 40, blueInk), 2, 2);
  },
);

test('loupe() on an unstacked area holds its fill down to the baseline', async () => {
  const el = host();
  plot(el, {
    ...roomy(frame),
    y: { domain: [0, 2], label: '' },
    marks: [area({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'A' })],
    use: [loupe({ size: [80, 100] })],
  });
  hover(el, 50, 75);
  await loupeDrawn(el);
  // y 0 to 1: the top, read, on the middle row, and the fill under it to the bottom.
  const nth = loupeNth(el);
  expect([
    reddish(pixel(el, 40, 53, nth)),
    reddish(pixel(el, 40, 98, nth)),
    reddish(pixel(el, 40, 47, nth)),
  ]).toEqual([true, true, false]);
});

test('loupe() widens y to hold a spike in its window, inside the stroke', async () => {
  const el = host();
  const spike = line({
    x: [0, 4.9, 5, 5.1, 10],
    y: [0.5, 0.5, 0.9, 0.5, 0.5],
    color: RED,
    width: 8,
    label: 'S',
  });
  const level = line({ x: [0, 10], y: [0.9, 0.9], color: BLUE, width: 2, label: 'L' });
  plot(el, { ...roomy(frame), marks: [spike, level], use: [loupe({ size: [80, 100] })] });
  hover(el, 48, 50);
  await loupeDrawn(el);
  // x 4.3 to 5.3: the read 0.5 on the middle row, the peak at x 5, and so 0.9, half the stroke under the top.
  nearRow(inkAt(el, 40), 50, 1);
  nearRow(inkAt(el, 20, blueInk), 4, 1);
  expect(reddish(pixel(el, 56, 4, loupeNth(el)))).toBe(true);
});

test("loupe() holds a smooth line's straight value at its window's edge where the loupe draws its run straight", async () => {
  const el = host();
  const dense = line({
    x: [0, 0.0001, 1, 2],
    y: [0, 0, 10, 0],
    curve: monotoneX,
    color: RED,
    width: 2,
    label: 'D',
  });
  expect(dense.sampleAtX!(0.245, true)).toBeGreaterThan(0.5 + (dense.sampleAtX!(0.245) as number));
  plot(el, {
    ...roomy(frame),
    x: { domain: [0, 2], label: '' },
    y: { domain: [0, 10], label: '' },
    marks: [dense],
    use: [loupe({ size: [80, 100] })],
  });
  // The window is x 0.05 to 0.25, with no row in it; at its right edge the straight run is at 2.5, the top of y.
  hover(el, 7.5, 90);
  await loupeDrawn(el);
  const [top] = runOf(el, 78, loupeNth(el), reddish, true);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThanOrEqual(4);
});

test("loupe() counts two rows exactly on its window's lower edge", async () => {
  const el = host();
  const upright = line({ x: [0, 4.5, 4.5, 10], y: [0.5, 0.1, 0.95, 0.5], color: RED, width: 2, label: 'U' });
  plot(el, { ...roomy(frame), marks: [upright], use: [loupe({ size: [80, 100] })] });
  // x 4.5 to 5.5: y holds 0.1, so the line falls 0.04 of its half range of about 0.83 across the box.
  hover(el, 50, 9);
  await loupeDrawn(el);
  nearRow(inkAt(el, 40), 50, 1);
  nearRow(inkAt(el, 78), 52.5, 2);
});

test('loupe() draws the segment of a sparse line with no row in its window', async () => {
  const el = host();
  plot(el, {
    ...roomy(frame),
    marks: [line({ x: [0, 10], y: [0.2, 0.8], color: RED, width: 2, label: 'S' })],
    use: [loupe({ size: [80, 100] })],
  });
  hover(el, 50, 50);
  await loupeDrawn(el);
  nearRow(inkAt(el, 40), 50, 1);
  nearRow(inkAt(el, 2), 72.8, 2);
});

test('loupe() at a gap in the only line has no focus: it centres y on the extent in its window and draws the line up to the gap', async () => {
  const el = host();
  const gapped = line({
    x: [0, 4, 4.9, 5.1, 6, 10],
    y: [0.16, 0.16, 0.25, NaN, 0.6, 1],
    color: RED,
    width: 2,
    label: 'G',
  });
  plot(el, { ...roomy(frame), marks: [gapped], use: [loupe({ size: [80, 100] })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  // The extent over x 4.5 to 5.5 is 0.21 to 0.25, so y is 0.1675 to 0.2925: the line, faint, is at 0.2225 at x 4.625.
  nearRow(inkAt(el, 10, redInk), 56, 1.5);
  nearRow(inkAt(el, 32, redInk), 34, 2);
  expect(inkAt(el, 60, redInk)).toBeUndefined();
});

test('loupe() fits a line on y2 on y2, and a faint line on y through y at the same magnification', async () => {
  const el = host();
  const marks = [
    line({ x: [0, 10], y: [0, 100], color: RED, width: 2, label: 'R', yAxis: 'y2' }),
    line({ x: [0, 10], y: [0.53, 0.53], color: BLUE, width: 2, label: 'F' }),
  ];
  plot(el, {
    ...roomy(frame),
    y2: { domain: [0, 100], label: '' },
    marks,
    use: [loupe({ size: [80, 100] })],
  });
  hover(el, 50, 50);
  await loupeDrawn(el);
  // y2 43.75 to 56.25 and so y 0.4375 to 0.5625.
  nearRow(inkAt(el, 40), 50, 1);
  nearRow(inkAt(el, 40, blueInk), 26);
});

test("loupe() centres y on a log axis in the marks' space", async () => {
  const el = host();
  const logY = log({ label: '', domain: [1, 1e4] });
  plot(el, {
    ...roomy(frame),
    y: logY,
    marks: [line({ x: [0, 10], y: [...logY.col([10, 1000])], color: RED, width: 2, label: 'L' })],
    use: [loupe({ size: [80, 100] })],
  });
  hover(el, 50, 50);
  await loupeDrawn(el);
  // 1 to 3 over the 4 decades of the axis; the loupe shows half a decade, the slope as on the chart.
  nearRow(inkAt(el, 40), 50, 1);
  nearRow(inkAt(el, 2), 69, 2);
});

test("loupe() on a chart zoomed in on y magnifies from the chart's own window", async () => {
  const el = host();
  const marks = [
    line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 2, label: 'B' }),
    line({ x: [0, 10], y: [0.51, 0.51], color: BLUE, width: 2, label: 'A' }),
  ];
  plot(el, { ...roomy(frame), view: { y: [0.4, 0.6] }, marks, use: [loupe({ size: [80, 100] })] });
  hover(el, 50, 52);
  await loupeDrawn(el);
  // The chart shows 0.2 over 100 px: the loupe at most 8 times that, 0.025, so A is 40 px above B.
  nearRow(inkAt(el, 40), 50, 1);
  nearRow(inkAt(el, 40, blueInk), 10);
});

test("the tooltip's box keeps its width whichever series the loupe follows", () => {
  const el = host();
  const marks = [0.8, 0.5, 0.2].map((y, i) =>
    line({ x: [0, 10], y: [y, y], color: RED, label: ['A very long label', 'B', 'Cc'][i] }),
  );
  plot(el, { ...frame, width: 400, marks, use: [loupe(), tooltip(X_TIP)] });
  const widths = [20, 50, 80].map(py => {
    hover(el, 200, py);
    return tipBoxOf(el)!.getBoundingClientRect().width;
  });
  expect(new Set(widths).size).toBe(1);
  expect(boldRows(el)).toEqual(['Cc']);
});

test('without a loupe the tooltip writes no bold row and no twin, and asks for no frame', () => {
  const el = host();
  const frames = vi.spyOn(window, 'requestAnimationFrame');
  const chart = { current: undefined as Internals | undefined };
  plot(el, { ...frame, marks: levels(k => k), use: [tooltip(X_TIP), grab(c => (chart.current = c))] });
  hover(el, 50, 50);
  expect(boldRows(el)).toEqual([]);
  expect(
    tipRowsOf(el)
      .slice(1)
      .map(r => r.children.length),
  ).toEqual([2, 2, 2]);
  expect(loupes.has(chart.current!)).toBe(false);
  expect(frames).not.toHaveBeenCalled();
});

test('without hoverFocus a bar is not a line: the loupe follows the bar the pointer is in, as the bold row, or its column', async () => {
  const followedOn = (c: Internals) => {
    const f = loupes.get(c)!;
    loupes.set(c, at => {
      const k = f(at);
      followed.label = k?.label;
      return k;
    });
  };
  const followed = { label: undefined as string | undefined };
  const el = host();
  const { seen, traced } = loupePaints();
  const two = [0.8, 0.4].map((y, i) =>
    traced(bar({ x: [5], y: [y], color: [RED, BLUE][i]!, label: 'AB'[i] })),
  );
  let chart!: Internals;
  plot(el, {
    ...roomy(frame),
    marks: two,
    use: [loupe(), tooltip(X_TIP), grab(c => (followedOn(c), (chart = c)))],
  });
  // 45 px down, inside the taller bar only, and nearer the shorter bar's top at 60 px than the taller's at 20.
  const { px } = chart.row(chart.marks()[0]!, 0)!;
  hover(el, px, 45);
  expect([followed.label, boldRows(el)]).toEqual(['A', ['A']]);
  await loupeDrawn(el);
  expect(seen).toEqual([
    ['A', 1],
    ['B', 0.3],
  ]);
  const dodged = host();
  const pair = [0.8, 0.4].map((y, i) =>
    bar({ x: [5], y: [y], dodge: 'd', color: [RED, BLUE][i]!, label: 'AB'[i] }),
  );
  plot(dodged, { ...roomy(frame), marks: pair, use: [loupe(), tooltip(X_TIP), grab(followedOn)] });
  // B's column, at 52 px, with the pointer at the height of A's top, then inside B.
  hover(dodged, 53, 22);
  expect([followed.label, boldRows(dodged)]).toEqual(['B', []]);
  hover(dodged, 53, 70);
  expect([followed.label, boldRows(dodged)]).toEqual(['B', ['B']]);
});

test("with a loupe a bar's row is bold only if the bar is of the focus: not under a followed line, nor in an empty pinned set", () => {
  const marks = [
    line({ x: [0, 10], y: [0.9, 0.9], color: RED, label: 'L' }),
    bar({ x: [5], y: [0.4], color: BLUE, label: 'B' }),
  ];
  const boldAt = (use: Feature[]) => {
    const el = host();
    let chart!: Internals;
    plot(el, { ...frame, marks, use: [...use, grab(c => (chart = c))] });
    // Inside the bar, at 0.2.
    hover(el, chart.row(chart.marks()[1]!, 0)!.px, 80);
    return boldRows(el);
  };
  expect(boldAt([loupe(), tooltip(X_TIP)])).toEqual(['L']);
  expect(boldAt([tooltip(X_TIP), loupe()])).toEqual(['L']);
  expect(boldAt([loupe(), tooltip(X_TIP), focusing([], { pin: true })])).toEqual([]);
  expect(boldAt([loupe(), tooltip(X_TIP), focusing(['B'], { pin: true })])).toEqual(['B']);
  expect(boldAt([tooltip(X_TIP)])).toEqual(['B']);
  expect(boldAt([tooltip(X_TIP), focusing([], { pin: true })])).toEqual(['B']);
});

test('a held line with no sample where the pointer is is let go: back between two lines, the nearer wins', () => {
  const el = host();
  const marks = [0.7, 0.3].map((y, i) => line({ x: [0, 5], y: [y, y], color: RED, label: 'AB'[i] }));
  plot(el, { ...frame, marks, use: [loupe(), tooltip(X_TIP)] });
  const at = (px: number, py: number) => (hover(el, px, py), boldRows(el)[0]);
  expect([at(30, 30), at(30, 52)]).toEqual(['A', 'A']);
  expect(at(80, 50)).toBeUndefined();
  expect(at(30, 52)).toBe('B');
});

/** The marks a chart of these lays and shows, which the loupe reads. */
const laidOf = (marks: Mark[], more: Partial<Options> = {}) => {
  let chart!: Internals;
  plot(host(), { ...frame, marks, ...more, use: [grab(c => (chart = c))] });
  return chart.marks();
};
/** The extent over a to b in a loupe 100 device pixels a unit whose window starts at a. */
const over = (marks: readonly Mark[], [a, b]: [number, number]) =>
  extentOver(marks, [a, b], { ox: -a * 100, kx: 100, dpr: 1 });

test("the loupe's extent holds a stack whole: 4 and 7 from 0 to 11, a negative one from its bottom to the baseline", () => {
  const stacked = (ys: number[]) =>
    laidOf(ys.map((y, i) => bar({ x: [5], y: [y], stack: 's', color: RED, label: 'AB'[i] })));
  expect(over(stacked([4, 7]), [4.9, 5.1])).toEqual([0, 11]);
  expect(over(stacked([-4, -7]), [4.9, 5.1])).toEqual([-11, 0]);
});

test("the loupe's extent counts a bar where it is drawn: capped, past its centre, and not in its category's gap", () => {
  // A hidden, so B and C take half of the 0.8 each, capped to 4 px together about x 5: B 4.98 to 5, C 5 to 5.02.
  const dodged = laidOf(
    [0.9, 0.3, 0.6].map((y, i) =>
      bar({ x: [5], y: [y], dodge: 'd', maxWidth: 2, color: RED, label: 'ABC'[i] }),
    ),
    { hidden: ['A'] },
  );
  expect(dodged.map(k => k.label)).toEqual(['B', 'C']);
  expect(over(dodged, [4, 6])).toEqual([0, 0.6]);
  expect(over(dodged, [5.005, 5.01])).toEqual([0, 0.6]);
  expect(over(dodged, [4.985, 4.99])).toEqual([0, 0.3]);
  // Inside C's slot of 5 to 5.4, past what it draws.
  expect(over(dodged, [5.05, 5.3])).toBeUndefined();
  const two = laidOf([bar({ x: [2, 5], y: [0.5, 0.7], dodge: 'd', color: RED, label: 'A' })]);
  expect(over(two, [5.2, 5.3])).toEqual([0, 0.7]);
  expect(over(two, [3, 4])).toBeUndefined();
});

test("the loupe's extent counts a candle or a box where its body is, and none that draws nothing", () => {
  const candles = (n: number, open = [0.4, 0.5, 0.5]) =>
    laidOf([
      candlestick({
        x: [1, 2, 3].slice(0, n),
        open: open.slice(0, n),
        close: [0.6, 0.7, 0.7].slice(0, n),
        low: [0.1, 0.2, 0.2].slice(0, n),
        high: [0.9, 0.8, 0.8].slice(0, n),
        color: RED,
        label: 'K',
      }),
    ]);
  // Past the first candle's centre, in its body, which runs 0.7 to 1.3.
  for (const n of [2, 3]) {
    expect(over(candles(n), [1.1, 1.2])).toEqual([0.1, 0.9]);
    expect(over(candles(n), [1.2, 1.2])).toEqual([0.1, 0.9]);
    expect(over(candles(n), [1.4, 1.6])).toBeUndefined();
  }
  expect(over(candles(2, [NaN, 0.5]), [0.5, 2.5])).toEqual([0.2, 0.8]);
  const boxes = laidOf([
    box({
      x: [1, 2],
      min: [0.1, 0.2],
      q1: [0.3, 0.3],
      median: [NaN, 0.5],
      q3: [0.7, 0.6],
      max: [0.9, 0.8],
      color: RED,
      label: 'B',
    }),
  ]);
  expect(over(boxes, [0.5, 2.5])).toEqual([0.2, 0.8]);
  expect(over(boxes, [2.1, 2.2])).toEqual([0.2, 0.8]);
  expect(over(boxes, [1.1, 1.2])).toBeUndefined();
});

test("the loupe's extent counts a bar up to where its gap starts", () => {
  // Paint ends at x 0.9, 10 px of gap short of 1.
  const gapped = laidOf([bar({ x1: [0], x2: [1], y: [7], gap: 10, color: RED, label: 'G' })]);
  expect(over(gapped, [0.85, 0.89])).toEqual([0, 7]);
  expect(over(gapped, [0.89, 0.95])).toEqual([0, 7]);
  expect(over(gapped, [0.9, 0.95])).toBeUndefined();
  expect(over(gapped, [0.95, 1.05])).toBeUndefined();
});

test("the loupe's extent counts a candle or a box by the pixels it paints, kept to one past its width", () => {
  const thin = { x: [0.998], width: 0.002, color: RED, label: 'T' };
  const marks = laidOf([
    candlestick({ ...thin, open: [0.4], close: [0.6], low: [0.1], high: [0.9] }),
    box({ ...thin, label: 'U', min: [0.2], q1: [0.3], median: [0.5], q3: [0.7], max: [0.8] }),
  ]);
  for (const k of marks) {
    // Its body ends 0.1 px left of x 1, and is rounded up to the window's first column.
    expect(over([k], [1, 1.1])).toEqual(k.type === 'box' ? [0.2, 0.8] : [0.1, 0.9]);
    // A box's outline is stroked 0.75 px past its body, into the next column.
    expect(over([k], [1.003, 1.1])).toEqual(k.type === 'box' ? [0.2, 0.8] : undefined);
    expect(over([k], [1.02, 1.1])).toBeUndefined();
  }
});

test("the loupe's extent counts a box by its centre as well, with its whiskers hidden or not", () => {
  // The second box's left rounds to 101, past the window's end, and its centre is at 100.6.
  for (const whiskers of [undefined, 0.5, 0]) {
    const two = box({
      x: [50, 100.6],
      width: 0.1,
      min: [1, 50],
      q1: [1.5, 60],
      median: [2, 70],
      q3: [2.5, 80],
      max: [3, 90],
      whiskers,
      color: RED,
    });
    for (const [end, extent] of [
      [99.4, [1, 3]],
      [99.5, [1, 90]],
      [100, [1, 90]],
    ] as const)
      expect(extentOver([two], [0, end], { ox: 0, kx: 1, dpr: 1 })).toEqual(extent);
  }
});

test.each([
  [1, 154, -1, [50.5, 29.5], [49.5, 30.5]],
  [1, 0, 1, [29.5, 50.5], [30.5, 49.5]],
  [2, 308, -2, [50.75, 29.25], [49.75, 30.25]],
])(
  'a box and a candle fill as many columns on a reversed x, none with a number missing (density %s, x from %s by %s)',
  (dpr, ox, kx, boxed, candled) => {
    const shared = { x: [40, 60, NaN], width: 20, color: RED };
    const [min, q1, q3, max] = [1, 2, 4, 5].map(v => [v, v, v]) as [number[], number[], number[], number[]];
    const median = [3, NaN, 3];
    for (const [k, ends] of [
      [box({ ...shared, min, q1, median, q3, max }), boxed],
      [box({ ...shared, min, q1, median, q3, max, whiskers: 0 }), boxed],
      [candlestick({ ...shared, low: min, open: q1, close: median, high: max }), candled],
    ] as const)
      expect(k.drawnX!({ ox, kx, dpr }).map(c => [...(c as Float64Array)])).toEqual(
        ends.map(v => [v, NaN, NaN]),
      );
  },
);

test("a lying bar's loupe keeps the chart's y window", async () => {
  const el = host();
  const views: [number, number][] = [];
  const lying = bar({ x: [8], y1: [0.4], y2: [0.6], horizontal: true, color: RED, label: 'L' });
  const spied = {
    ...lying,
    prepare: (v: View, p?: Mark) => (v.aside && views.push([v.ky, v.oy]), lying.prepare(v, p)),
  };
  plot(el, { ...roomy(frame), marks: [spied as Mark], use: [loupe({ size: [80, 100] })] });
  hover(el, 40, 50);
  await loupeDrawn(el);
  expect(views).toEqual([[100, 100]]);
});

test("the loupe's extent counts a capped dodge's error bar where it is drawn, not at its slot's middle", () => {
  const spec = barChart.spec({
    data: [
      { q: 'one', s: 'a', v: 4, low: 2, high: 8 },
      { q: 'one', s: 'b', v: 5, low: 1, high: 9 },
    ],
    x: 'q',
    y: 'v',
    series: 's',
    errorBars: { low: 'low', high: 'high' },
    maxBarWidth: 10,
  });
  let chart!: Internals;
  plot(host(), { ...spec, ...frame, x: spec.x, use: [grab(c => (chart = c))] });
  const marks = chart.marks();
  // At 100 px a unit the bars are capped to x -0.1 to 0 and 0 to 0.1, their slots' middles at -0.2 and 0.2.
  expect(over(marks, [-0.08, -0.06])).toEqual([0, 8]);
  expect(over(marks, [0.06, 0.08])).toEqual([0, 9]);
  expect(over(marks, [-0.25, -0.15])).toBeUndefined();
});

test.each(['marks', 'barChart'])(
  'loupe() with an empty pinned set fits y to a bar and its error bar, the upper cap in the box (%s)',
  async kind => {
    const el = host();
    const use = [loupe({ size: [80, 100], parts: [] }), focusing([], { pin: true })];
    const y = { domain: [0, 10] as [number, number], label: '' };
    if (kind === 'marks')
      plot(el, {
        ...roomy(frame),
        y,
        marks: [
          bar({ x: [5], y: [4], color: RED, label: 'A' }),
          errorBars({ x: [5], y1: [2], y2: [8], color: BLUE, width: 2 }),
        ],
        use,
      });
    else {
      const spec = barChart.spec({
        data: [{ q: 'one', v: 4, low: 2, high: 8 }],
        x: 'q',
        y: 'v',
        errorBars: { low: 'low', high: 'high' },
      });
      plot(el, { ...spec, ...roomy(frame), x: spec.x, y, use });
    }
    hover(el, 50, 50);
    await loupeDrawn(el);
    // Fitted to the bar alone, 0 to 4, the bar would fill the box and the cap at 8 be cut off.
    const [top] = runOf(el, 10, loupeNth(el), p => p[3]! > 0, true);
    nearRow(top, 50, 3);
  },
);

// The fit's invariant: a mark counts in y exactly where its ink is in the window, wick, outline and whisker included.
test.each([1, 2, 3])(
  'loupe() at %i device pixels a CSS pixel fits y to a mark just when its ink reaches the window',
  async dpr => {
    const was = devicePixelRatio;
    Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
    try {
      // The window runs x 4.5 to 5.5 over 80 CSS px; at is the device pixel from its left edge, body the width in them.
      const k = 80 * dpr;
      const x = (at: number) => 4.5 + at / k;
      const makes = {
        bar: (at: number, body: number) =>
          bar({ x1: [x(at - body / 2)], x2: [x(at + body / 2)], y: [0.7], color: RED }),
        candlestick: (at: number, body: number) =>
          candlestick({
            x: [x(at)],
            width: body / k,
            open: [0.4],
            close: [0.6],
            low: [0.1],
            high: [0.9],
            color: RED,
          }),
        box: (at: number, body: number) =>
          box({
            x: [x(at)],
            width: body / k,
            min: [0.1],
            q1: [0.3],
            median: [0.5],
            q3: [0.7],
            max: [0.9],
            color: RED,
          }),
        errorBars: (at: number) =>
          errorBars({ x: [x(at)], y1: [0.2], y2: [0.8], color: RED, width: 1, cap: 1 }),
      };
      const seen: string[] = [];
      for (const [type, make] of Object.entries(makes))
        for (const body of [0.5, 1.2, 3])
          for (const at of [-4.6, -3.4, -2.6, -2.1, -1.5, -0.9, -0.4, 0.3].flatMap(a => [a, k - a])) {
            const el = host();
            const mark = make(at, body);
            const views: number[] = [];
            const spied = {
              ...mark,
              prepare: (v: View, p?: Mark) => (v.aside && views.push(v.ky), mark.prepare(v, p)),
            };
            plot(el, {
              ...roomy(frame),
              marks: [spied as Mark],
              use: [loupe({ size: [80, 100], parts: [] })],
            });
            hover(el, 50, 50);
            await nextFrame();
            await expect.poll(() => views.length).toBeGreaterThan(0);
            const canvas = loupeOf(el)!.querySelector('canvas')!;
            const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
            const inked = data.some((v, i) => i % 4 === 3 && v > 0);
            const fitted = views.at(-1) !== 100 * dpr;
            if (inked !== fitted) seen.push(`${type} ${body} at ${at}: inked ${inked}, fitted ${fitted}`);
            el.remove();
          }
      expect(seen).toEqual([]);
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
    }
  },
);

test('loupe() draws a focused stack whole, from its top to the baseline', async () => {
  const el = host();
  const marks = [4, 7].map((y, i) =>
    bar({ x: [5], y: [y], stack: 's', color: [RED, BLUE][i]!, label: 'AB'[i] }),
  );
  plot(el, { ...roomy(frame), y: { domain: [0, 20], label: '' }, marks, use: [loupe({ size: [80, 100] })] });
  // Inside B, which runs from 4 to 11.
  hover(el, 50, 60);
  await loupeDrawn(el);
  const nth = loupeNth(el);
  const [top, mid] = runOf(el, 40, nth, blueInk, true);
  const [, bottom] = runOf(el, 40, nth, redInk, true);
  nearRow(top, 0, 1);
  nearRow(mid, 64, 1.5);
  nearRow(bottom, 100, 1);
});

test('pinning, re-pinning and letting go of a set reads a still pointer again: the bold row and the loupe follow', async () => {
  const el = host();
  const { seen, traced } = loupePaints();
  const pin = focusing(null);
  plot(el, { ...roomy(frame), marks: levels(traced), use: [loupe(), tooltip(X_TIP), pin] });
  hover(el, 50, 20);
  pin.set(['B'], { pin: true });
  expect(boldRows(el)).toEqual(['B']);
  seen.length = 0;
  await loupeDrawn(el);
  expect(seen).toEqual([
    ['A', 0.3],
    ['B', 1],
    ['C', 0.3],
  ]);
  pin.set([], { pin: true });
  expect(boldRows(el)).toEqual([]);
  pin.set(null);
  expect(boldRows(el)).toEqual(['A']);
  seen.length = 0;
  await nextFrame();
  expect(seen).toEqual([
    ['A', 1],
    ['B', 0.3],
    ['C', 0.3],
  ]);
});

/** The dots' hit, counted on the chart's own views. */
const hitCounted = (k: Mark) => {
  const seen = { hits: 0 };
  return {
    seen,
    mark: {
      ...k,
      prepare: (v: View, p?: Mark) => {
        const r = k.prepare(v, p);
        return v.aside
          ? r
          : {
              ...r,
              hit: ((...a: Parameters<NonNullable<Prepared['hit']>>) => (
                seen.hits++,
                r.hit!(...a)
              )) as Prepared['hit'],
            };
      },
    } as Mark,
  };
};
const NEAR_TIP: TooltipOptions = { mode: 'nearest', text: label => label, reach: 5 };

test('loupe() by the nearest point magnifies a scatter zoom times on both axes round the hit, every mark at full strength', async () => {
  const el = host();
  const { seen, traced } = loupePaints();
  const marks = [
    traced(dots({ x: [5], y: [0.5], r: [2], color: RED, label: 'A' })),
    traced(dots({ x: [5.25], y: [0.525], r: [2], color: BLUE, label: 'B' })),
  ];
  plot(el, { ...roomy(frame), marks, use: [loupe({ mode: 'nearest', size: [80, 80] })] });
  hover(el, 50, 50);
  await loupeDrawn(el);
  const nth = loupeNth(el);
  // B is 2.5 CSS px right of A and 2.5 up on the chart, 20 and 20 in the loupe.
  expect([
    reddish(pixel(el, 40, 40, nth)),
    bluish(pixel(el, 60, 20, nth)),
    bluish(pixel(el, 50, 30, nth)),
  ]).toEqual([true, true, false]);
  expect(seen).toEqual([
    ['A', 1],
    ['B', 1],
  ]);
});

test("loupe() by the nearest point makes a heatmap's cell zoom times as wide and as high", async () => {
  const el = host();
  const values = Array.from({ length: 100 }, (_, i) => (i + Math.floor(i / 10)) % 2);
  const color = sequential({ stops: [RED, BLUE] });
  plot(el, {
    ...roomy(frame),
    marks: [heatmap({ values, columns: 10, x: [0, 10], y: [0, 1], color })],
    use: [loupe({ mode: 'nearest', size: [200, 200] })],
  });
  // The cell of column 5, row 4: 10 CSS px square, centred at (55, 55).
  hover(el, 55, 55);
  await loupeDrawn(el);
  const nth = loupeNth(el);
  const [l, r] = runOf(el, 100, nth, bluish, false, 200);
  const [t, b] = runOf(el, 100, nth, bluish, true, 200);
  nearRow(l, 60, 2);
  nearRow(r, 140, 2);
  nearRow(t, 60, 2);
  nearRow(b, 140, 2);
});

test('loupe() by the nearest point keeps both windows inside the plot at its corner, and inside a plot smaller than them', async () => {
  const el = host();
  plot(el, {
    ...roomy(frame),
    marks: [dots({ x: [0], y: [0], r: [3], color: RED })],
    use: [loupe({ mode: 'nearest', size: [80, 80] })],
  });
  hover(el, 1, 99);
  await loupeDrawn(el);
  const nth = loupeNth(el);
  // x 0 to 1 and y 0 to 0.1: the dot at the loupe's bottom left.
  expect([reddish(pixel(el, 1, 78, nth)), reddish(pixel(el, 40, 40, nth))]).toEqual([true, false]);
  const tall = host();
  plot(tall, {
    ...roomy(frame, 400, 1600),
    marks: [dots({ x: [5], y: [0.25], r: [3], color: RED })],
    use: [loupe({ mode: 'nearest', size: [80, 1600] })],
  });
  hover(tall, 50, 75);
  await loupeDrawn(tall);
  // 1600 / 8 is taller than the plot's 100 px: the loupe shows y 0 to 1 at 16 times.
  expect([
    reddish(pixel(tall, 40, 1200, loupeNth(tall))),
    reddish(pixel(tall, 40, 800, loupeNth(tall))),
  ]).toEqual([true, false]);
});

test('loupe() by the nearest point shows while there is a hit and hides with it, and on an update that takes the mark away', async () => {
  const el = host();
  const chart = plot(el, {
    ...roomy(frame),
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED })],
    use: [loupe({ mode: 'nearest' })],
  });
  hover(el, 90, 10);
  expect(loupeOf(el)).toBeUndefined();
  hover(el, 52, 50);
  expect(shows(loupeOf(el))).toBe(true);
  hover(el, 90, 10);
  expect(shows(loupeOf(el))).toBe(false);
  hover(el, 52, 50);
  chart.update({ marks: [] });
  await nextFrame();
  expect(shows(loupeOf(el))).toBe(false);
});

test('loupe() by the nearest point: a line that wins the hit is fitted as a focused line round the hit, a dot that wins it on both axes', async () => {
  const el = host();
  const x = Array.from({ length: 11 }, (_, i) => i);
  plot(el, {
    ...roomy(frame),
    marks: [
      line({ x, y: x.map(v => v / 10), color: RED, width: 2, hit: nearestOnLine }),
      dots({ x: [2], y: [0.8], r: [3], color: BLUE }),
    ],
    use: [loupe({ mode: 'nearest', size: [80, 100] })],
  });
  // 4 px above the line at x 5: the hit is on the line, at the loupe's middle row, at the chart's slope.
  hover(el, 50, 46);
  await loupeDrawn(el);
  nearRow(inkAt(el, 40), 50, 3);
  nearRow(inkAt(el, 2) ?? inkAt(el, 3), 88, 4);
  // On the dot: magnified on both axes round it, the line far off.
  hover(el, 20, 20);
  await loupeDrawn(el);
  expect([bluish(pixel(el, 40, 50, loupeNth(el))), inkAt(el, 40)]).toEqual([true, undefined]);
});

test('loupe() by the nearest point fits an ungrouped line that wins the hit by itself, not with the other ungrouped marks in the window', async () => {
  const el = host();
  const x = Array.from({ length: 11 }, (_, i) => i);
  plot(el, {
    ...roomy(frame),
    marks: [
      line({ x, y: x.map(v => v / 10), color: RED, width: 2, hit: nearestOnLine }),
      dots({ x: [5], y: [0.9], r: [3], color: BLUE }),
    ],
    use: [loupe({ mode: 'nearest', size: [80, 100] })],
  });
  hover(el, 50, 46);
  await loupeDrawn(el);
  nearRow(inkAt(el, 40), 50, 3);
  nearRow(inkAt(el, 2) ?? inkAt(el, 3), 88, 4);
  const two = host();
  plot(two, {
    ...roomy(frame),
    marks: [
      line({ x: [0, 10], y: [0.1, 0.1], color: RED, width: 2, hit: nearestOnLine }),
      line({ x: [0, 10], y: [0.9, 0.9], color: BLUE, width: 2, hit: nearestOnLine }),
    ],
    use: [loupe({ mode: 'nearest', size: [80, 100] })],
  });
  hover(two, 50, 88);
  await loupeDrawn(two);
  expect(inkAt(two, 40, blueInk)).toBeUndefined();
  nearRow(inkAt(two, 40), 50, 3);
});

test.each([
  ['a box reach under the focus reach, loupe() after', 5, undefined, false, false],
  ['a box reach under the focus reach, loupe() first', 5, undefined, false, true],
  ['a box reach over the focus reach, loupe() after', undefined, 5, true, false],
  ['a box reach over the focus reach, loupe() first', undefined, 5, true, true],
] as const)(
  "%s: a nearest loupe reads the tooltip box's reach, not its focus'",
  (_, box, focus, shown, first) => {
    const el = host();
    const both = hitCounted(dots({ x: [5], y: [0.5], r: [2], color: RED, label: 'A' }));
    const tip = groupedTip(grouping({ mode: 'nearest', text: label => label, ...(box && { reach: box }) }), {
      mode: 'nearest',
      ...(focus && { reach: focus }),
    });
    const lens = loupe({ mode: 'nearest' });
    plot(el, { ...roomy(frame), marks: [both.mark], use: first ? [lens, tip] : [tip, lens] });
    both.seen.hits = 0;
    // 8 px off: within the default 20, past 5.
    hover(el, 58, 50);
    const seen = (box?: HTMLElement) => (box?.style.display ?? 'none') !== 'none';
    expect([seen(tipBoxOf(el)), seen(loupeOf(el))]).toEqual([shown, shown]);
    expect(both.seen.hits).toBe(1);
  },
);

test.each([
  ['tooltip() then loupe()', () => [tooltip(NEAR_TIP), loupe({ mode: 'nearest' })]],
  ['loupe() then tooltip()', () => [loupe({ mode: 'nearest' }), tooltip(NEAR_TIP)]],
  [
    "the internal entry of a nearest tooltip's text",
    () => {
      const t = grouping(NEAR_TIP);
      return [groupedTip(t), loupeWith({}, t)];
    },
  ],
] as [string, () => Feature[]][])(
  "%s: a nearest tooltip and a loupe read one hit, at the tooltip's reach",
  async (_, use) => {
    const el = host();
    const both = hitCounted(dots({ x: [5], y: [0.5], r: [2], color: RED, label: 'A' }));
    plot(el, { ...roomy(frame), marks: [both.mark], use: use() });
    // 8 px off: within the default 20, past the tooltip's 5.
    hover(el, 58, 50);
    expect([tipBoxOf(el)?.style.display ?? 'none', loupeOf(el)?.style.display ?? 'none']).toEqual([
      'none',
      'none',
    ]);
    both.seen.hits = 0;
    hover(el, 52, 50);
    expect([tipBoxOf(el)!.style.display, loupeOf(el)!.style.display]).not.toContain('none');
    await loupeDrawn(el);
    expect(reddish(pixel(el, 100, 70, loupeNth(el)))).toBe(true);
    const solo = host();
    const alone = hitCounted(dots({ x: [5], y: [0.5], r: [2], color: RED, label: 'A' }));
    plot(solo, { ...roomy(frame), marks: [alone.mark], use: [tooltip(NEAR_TIP)] });
    alone.seen.hits = 0;
    hover(solo, 52, 50);
    expect(both.seen.hits).toBe(alone.seen.hits);
  },
);

const gridGrey = (p: number[]) => p[3]! > 0 && Math.abs(p[0]! - p[2]!) < 8 && p[0]! > 150 && p[0]! < 245;

test.each(['line', 'dot', 'grid', 'caption', 'badge'] as const)(
  'loupe() shows every part by default, and no %s where parts leaves it out',
  async left => {
    for (const parts of [
      undefined,
      (['line', 'dot', 'grid', 'caption', 'badge', 'window'] as const).filter(p => p !== left),
    ]) {
      const el = host();
      const marks = [line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 2, label: 'A', group: 'A' })];
      plot(el, { ...roomy(frame), marks, use: [loupe({ size: [80, 100], parts }), tooltip(X_TIP)] });
      hover(el, 50, 50);
      await loupeDrawn(el);
      const bits = loupeBits(el);
      const made = {
        line: !!bits.rule,
        dot: !!bits.dot && bits.dot.style.display !== 'none',
        caption: shownText(bits.caption) !== null,
        badge: shownText(bits.badge) !== null,
        // A grid line of the window 4.5 to 5.5 stands at 5, in the middle, under the line's stroke only at its middle row.
        grid: runOf(el, 20, loupeNth(el), gridGrey, true)[0]! >= 0,
      };
      expect(made).toEqual({
        line: true,
        dot: true,
        caption: true,
        badge: true,
        grid: true,
        ...(parts && { [left]: false }),
      });
      el.remove();
    }
  },
);

test('loupe() writes the tooltip row of its focus as the badge and the title as the caption, in both orders of use', async () => {
  for (const order of [0, 1]) {
    const el = host();
    const { traced } = loupePaints();
    const { t } = countedTip();
    const use = [loupe({ size: [80, 100] }), tooltip(t)];
    plot(el, { ...frame, marks: levels(traced), use: order ? use.reverse() : use });
    hover(el, 52, 47);
    const { caption, badge, rule } = loupeBits(el);
    expect([shownText(caption), shownText(badge)]).toEqual(['5', '0.5']);
    expect(rule!.style.left).toBe('40px');
    // C's value is null: no badge, and the caption still.
    hover(el, 61, 76);
    expect([shownText(caption), shownText(badge)]).toEqual(['6', null]);
    el.remove();
  }
});

test('loupe() with no text on the chart writes the caption and the badge through the axes, else as numbers in its locale', async () => {
  const marks = [line({ x: [0, 10], y: [0.25, 0.75], color: RED, width: 2, label: 'A', group: 'A' })];
  const el = host();
  plot(el, {
    ...frame,
    x: { ...frame.x, format: v => `x ${v}` },
    y: { ...frame.y, format: v => `${v} u` },
    marks,
    use: [loupe()],
  });
  hover(el, 50, 50);
  expect([shownText(loupeBits(el).caption), shownText(loupeBits(el).badge)]).toEqual(['x 5', '0.5 u']);
  const plain = host();
  plot(plain, { ...frame, locale: 'de-DE', marks, use: [loupe()] });
  hover(plain, 30, 50);
  expect([shownText(loupeBits(plain).caption), shownText(loupeBits(plain).badge)]).toEqual(['3', '0,4']);
});

test("loupe()'s badge function along x gets where the point read stands as y, a band's thickness as value, and the row the keys chose or the one at x", async () => {
  const marks = [
    area({ x: [0, 5, 10], y1: [0.25, 0.25, 0.25], y2: [0.5, 0.75, 0.5], color: RED, label: 'A', group: 'A' }),
  ];
  const seen: Record<string, unknown>[] = [];
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...roomy(frame),
    marks,
    use: [
      loupe({ size: [80, 100], badge: p => (seen.push(p), 'b') }),
      tooltip(X_TIP),
      a11y(X_TIP),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  groupOf(el).focus();
  await keys('{Home}');
  await keys('{ArrowRight}');
  const read = { mark: marks[0], label: 'A' };
  expect(seen.at(-1)).toEqual({ ...read, x: 5, y: 0.75, value: 0.5, row: 1 });
  hover(el, chart.xPx(0), chart.yPx(0.4));
  expect(seen.at(-1)).toEqual({ ...read, x: 0, y: 0.5, value: 0.25, row: 0 });
  // Between rows no row stands at the x read.
  hover(el, chart.xPx(2.5), chart.yPx(0.4));
  expect(seen.at(-1)).toMatchObject({ ...read, x: 2.5 });
  expect(seen.at(-1)).not.toHaveProperty('row');
});

test("loupe()'s badge function along a joined line gets no row where the row at the x read has no value of its own", async () => {
  for (const [xs, at] of [
    [[2, 4, 8], 4],
    [[2, 2, 8], 2],
  ] as const) {
    const mark = line({ x: [...xs], y: [0.2, NaN, 0.5], join: true, color: RED, label: 'A', group: 'A' });
    const seen: Record<string, unknown>[] = [];
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...roomy(frame),
      x: { domain: [0, 10], label: '' },
      marks: [mark],
      use: [
        loupe({ size: [80, 100], badge: p => (seen.push(p), 'b') }),
        tooltip(X_TIP),
        c => ((chart = c), { destroy() {} }),
      ],
    });
    hover(el, chart.xPx(at), chart.yPx(0.4));
    expect(seen.at(-1), String(xs)).toMatchObject({ x: at, mark });
    expect(seen.at(-1), String(xs)).not.toHaveProperty('row');
    hover(el, chart.xPx(8), chart.yPx(0.4));
    expect(seen.at(-1), String(xs)).toMatchObject({ x: 8, value: 0.5, row: 2 });
    el.remove();
  }
});

test("loupe()'s badge function along a joined area or band gets no row where the row at the x read lacks a value", () => {
  for (const [name, mark] of [
    ['area', area({ x: [2, 4, 8], y: [0.2, NaN, 0.5], join: true, color: RED, label: 'A', group: 'A' })],
    [
      'band',
      area({
        x: [2, 4, 8],
        y1: [0.1, NaN, 0.2],
        y2: [0.2, 0.3, 0.5],
        join: true,
        color: RED,
        label: 'A',
        group: 'A',
      }),
    ],
  ] as const) {
    const seen: Record<string, unknown>[] = [];
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...roomy(frame),
      x: { domain: [0, 10], label: '' },
      marks: [mark],
      use: [
        loupe({ size: [80, 100], badge: p => (seen.push(p), 'b') }),
        tooltip(X_TIP),
        c => ((chart = c), { destroy() {} }),
      ],
    });
    hover(el, chart.xPx(4), chart.yPx(0.25));
    expect(seen.at(-1), name).toMatchObject({ x: 4, mark });
    expect(seen.at(-1), name).not.toHaveProperty('row');
    hover(el, chart.xPx(8), chart.yPx(0.4));
    expect(seen.at(-1), name).toMatchObject({ x: 8, row: 2 });
    el.remove();
  }
});

test("a nearest tooltip's text gets a lying bar's place on y, stacked or not, and its hit the value on x", () => {
  const text = vi.fn((label: string) => label);
  const el = host();
  const marks = [
    bar({ label: 'a', x: [3], y: [5], horizontal: true, stack: 's', color: RED }),
    bar({ label: 'b', x: [4], y: [5], horizontal: true, stack: 's', color: RED }),
  ];
  let chart!: Internals;
  plot(el, {
    ...frame,
    y: { domain: [0, 10], label: '' },
    marks,
    use: [tooltip({ mode: 'nearest', text }), c => ((chart = c), { destroy() {} })],
  });
  hover(el, chart.xPx(6), chart.yPx(5));
  expect(text.mock.lastCall!.slice(0, 4)).toEqual(['b', 7, 5, 0]);
  hover(el, chart.xPx(2), chart.yPx(5));
  expect(text.mock.lastCall!.slice(0, 4)).toEqual(['a', 3, 5, 0]);
});

test("loupe()'s functions replace the caption and the badge, and null from either hides it", async () => {
  const marks = [line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 2, label: 'A', group: 'A' })];
  const seen: unknown[] = [];
  for (const none of [false, true]) {
    const el = host();
    plot(el, {
      ...frame,
      marks,
      use: [
        tooltip(X_TIP),
        loupe({
          caption: x => (seen.push(x), none ? null : `<b>${x}</b>`),
          badge: p => (seen.push(p), none ? null : `${p.label} ${p.y}`),
        }),
      ],
    });
    hover(el, 50, 50);
    const { caption, badge } = loupeBits(el);
    expect([shownText(caption), shownText(badge)]).toEqual(none ? [null, null] : ['<b>5</b>', 'A 0.5']);
    // App text is a text node.
    expect(caption!.children).toHaveLength(0);
  }
  expect(seen.slice(0, 2)).toEqual([5, { x: 5, y: 0.5, value: 0.5, mark: marks[0], label: 'A' }]);
});

test("loupe() puts its dot on the read sample of a dense line, on the rule, which stops off the middle at the plot's edge", async () => {
  const el = host();
  const x = Array.from({ length: 2001 }, (_, i) => i / 200);
  const marks = [
    line({ x, y: x.map(v => 0.5 + 0.3 * Math.sin(v * 7)), color: RED, width: 2, label: 'A', group: 'A' }),
  ];
  plot(el, {
    ...roomy(frame),
    marks,
    use: [
      loupe({ size: [80, 100], parts: ['line', 'dot'] }),
      tooltip({ ...X_TIP, snap: v => Math.round(v * 200) / 200 }),
    ],
  });
  hover(el, 2, 50);
  await loupeDrawn(el);
  const { rule, dot } = loupeBits(el);
  const left = parseFloat(rule!.style.left);
  // The window is 0 to 1, so x 0.2 is 16 px in, not the middle.
  expect(left).toBe(16);
  expect(Math.abs(parseFloat(dot!.style.left) - left)).toBeLessThan(1);
  const ink = inkAt(el, left);
  nearRow(ink, parseFloat(dot!.style.top), 2);
});

test('loupe() draws its grid at ticks of a time and a log axis, and none for a hidden y axis', async () => {
  const lines = async (x: Axis, y: Axis) => {
    const el = host();
    plot(el, { ...roomy(frame), x, y, marks: [], use: [loupe({ size: [80, 100], parts: ['grid'] })] });
    hover(el, 50, 50);
    await loupeDrawn(el);
    const across = Array.from({ length: 80 }, (_, i) => gridGrey(pixel(el, i, 3, loupeNth(el))));
    const down = Array.from({ length: 100 }, (_, i) => gridGrey(pixel(el, 1, i, loupeNth(el))));
    el.remove();
    return [across.filter(Boolean).length, down.filter(Boolean).length];
  };
  const [timeV, timeH] = await lines(time({ label: '', domain: [0, 10 * 36e5] }) as Axis, frame.y);
  expect(timeV).toBeGreaterThan(0);
  expect(timeH).toBeGreaterThan(0);
  const [logV] = await lines(logX as Axis, frame.y);
  expect(logV).toBeGreaterThan(0);
  const [, hiddenH] = await lines(frame.x, { ...frame.y, hidden: true });
  expect(hiddenH).toBe(0);
});

test("loupe() by the nearest point writes no badge on a candle, a box and a heatmap cell, and a dot's y", async () => {
  const read = async (marks: Mark[], x: Axis = frame.x) => {
    const el = host();
    plot(el, { ...frame, x, marks, use: [loupe({ mode: 'nearest' })] });
    hover(el, 50, 50);
    const { caption, badge } = loupeBits(el);
    const said = [shownText(caption), shownText(badge)];
    el.remove();
    return said;
  };
  expect(
    await read([candlestick({ x: [5], open: [0.4], close: [0.6], low: [0.1], high: [0.9], color: RED })]),
  ).toEqual(['5', null]);
  expect(
    await read([box({ x: [5], min: [0.1], q1: [0.3], median: [0.5], q3: [0.7], max: [0.9], color: RED })]),
  ).toEqual(['5', null]);
  const cells = heatmap({ values: [1, 2, 3], columns: 3, y: [0, 1] });
  expect(await read([cells], band({ label: '', categories: ['mon', 'tue', 'wed'] }) as Axis)).toEqual([
    'tue',
    null,
  ]);
  expect(await read([dots({ x: [5], y: [0.5], r: [4], color: RED })])).toEqual(['5', '0.5']);
});

test("loupe() by the nearest point names a band y's category in its badge, and magnifies a tick on both axes as a dot", async () => {
  const el = host();
  plot(el, {
    ...frame,
    y: band({ label: '', categories: ['lo', 'mid', 'hi'] }) as Axis,
    marks: [dots({ x: [5], y: [1], r: [4], color: RED })],
    use: [loupe({ mode: 'nearest' })],
  });
  hover(el, 50, 50);
  expect(shownText(loupeBits(el).badge)).toBe('mid');
  for (const mark of [
    dots({ x: [5], y: [0.5], r: [2], color: RED }),
    ticks({ x: [5], y: [0.5], size: 2, color: RED }),
  ]) {
    const near = host();
    let n!: Internals;
    plot(near, {
      ...margined,
      marks: [mark],
      use: [loupe({ mode: 'nearest', size: [80, 80] }), grab(c => (n = c))],
    });
    hover(near, 70, 60);
    await loupeDrawn(near);
    edgesNear(outlineOf(near)!.window, [n.xPx(4.5), n.yPx(0.55), n.xPx(5.5), n.yPx(0.45)]);
    near.remove();
  }
});

test("loupe() reads the keys' own row where two rows of a line share an x: its badge, the badge function's y and the fit", async () => {
  for (const custom of [false, true]) {
    const el = host();
    const marks = [line({ x: [2, 2, 8], y: [0.2, 0.8, 0.5], color: RED, width: 2, label: 'A', group: 'A' })];
    const badge = custom ? (p: { y: number }) => `y ${p.y}` : undefined;
    plot(el, {
      ...roomy(frame),
      marks,
      use: [loupe({ size: [80, 100], badge }), tooltip(X_TIP), a11y(X_TIP)],
    });
    groupOf(el).focus();
    await keys('{Home}');
    await nextFrame();
    const { badge: said, dot } = loupeBits(el);
    expect(shownText(said)).toBe(custom ? 'y 0.2' : '0.20');
    // The box is centred on the row read, 0.2, so the stroke up to 0.8 at the same x runs from the middle to the top.
    expect(parseFloat(dot!.style.top)).toBeCloseTo(50, 0);
    nearRow(inkAt(el, parseFloat(dot!.style.left)), 25, 2);
    el.remove();
  }
});

test("loupe() reads the keys' own row where rows of a line share an x and one of them is a gap, first, between or last: its focus, badge, dot and fit", async () => {
  const cases: [number[], number[]][] = [
    [
      [2, 2, 8],
      [0.2, NaN, 0.5],
    ],
    [
      [2, 2, 8],
      [NaN, 0.8, 0.5],
    ],
    [
      [2, 2, 2, 8],
      [NaN, 0.3, 0.7, 0.5],
    ],
    [
      [2, 2, 2, 8],
      [0.3, NaN, 0.7, 0.5],
    ],
    [
      [2, 2, 2, 8],
      [0.3, 0.7, NaN, 0.5],
    ],
  ];
  for (const [x, y] of cases) {
    const el = host();
    const link = sync();
    const marks = [line({ x, y, color: RED, width: 2, label: 'A', group: 'A' })];
    const sender = host();
    plot(sender, { ...roomy(frame), marks: [flat(0.5)], use: [linked(link)] });
    plot(el, {
      ...roomy(frame),
      marks,
      use: [linked(link), loupe({ size: [80, 100] }), tooltip(X_TIP), a11y(X_TIP)],
    });
    // The pointer and a link read the sample at x 2, which the tooltip writes too; the dot shows where the badge does.
    for (const on of [el, sender]) {
      hover(on, 20, 50);
      await loupeDrawn(el);
      const { badge, dot } = loupeBits(el);
      const value = /x=2A(\d\.\d\d)/.exec(tipBoxOf(el)?.textContent ?? '')?.[1] ?? null;
      const where = `${on === el ? 'pointer' : 'link'} on ${y.join()}`;
      const last = y[x.lastIndexOf(2)]!;
      expect(value, where).toBe(Number.isFinite(last) ? last.toFixed(2) : null);
      expect(shownText(badge), where).toBe(value);
      expect(dot!.style.display === '', where).toBe(value !== null);
      leave(on);
    }
    groupOf(el).focus();
    // Home steps to the first row at x 2 with a value, which the sample at x 2 is not where a later row there is a gap.
    for (const [step, want] of [
      ['{Home}', y.find(Number.isFinite)!.toFixed(2)],
      ['{End}', '0.50'],
    ] as const) {
      await keys(step);
      await nextFrame();
      const { badge, dot } = loupeBits(el);
      const where = `${step} on ${y.join()}`;
      expect(tipBoxOf(el)!.textContent, where).toContain(`A${want}`);
      expect(shownText(badge), where).toBe(want);
      expect(dot!.style.display, where).toBe('');
      // The box is centred on the row read.
      expect(parseFloat(dot!.style.top), where).toBeCloseTo(50, 0);
    }
    el.remove();
    sender.remove();
  }
});

test('loupe() by the nearest point shows its dot on the dot hit at each corner of the plot, the box kept to the plot', async () => {
  const corners: [number, number][] = [
    [0, 0],
    [10, 0],
    [0, 1],
    [10, 1],
  ];
  const el = host();
  let chart!: Internals;
  const [x, y] = [corners.map(c => c[0]), corners.map(c => c[1])];
  plot(el, {
    ...roomy(frame),
    marks: [dots({ x, y, r: x.map(() => 4), color: RED })],
    use: [loupe({ size: [80, 100], mode: 'nearest', parts: ['dot'] }), grab(c => (chart = c))],
  });
  for (const [cx, cy] of corners) {
    hover(el, chart.xPx(cx) + (cx ? -0.5 : 0.5), chart.yPx(cy) + (cy ? 0.5 : -0.5));
    await loupeDrawn(el);
    const { dot } = loupeBits(el);
    const where = `at ${cx}, ${cy}`;
    expect(dot!.style.display, where).toBe('');
    expect(parseFloat(dot!.style.left), where).toBeCloseTo(cx ? 80 : 0, 0);
    expect(parseFloat(dot!.style.top), where).toBeCloseTo(cy ? 0 : 100, 0);
  }
});

test("loupe()'s line keeps to the box's last column at the plot's right end, read along x or by the nearest point", async () => {
  for (const mode of ['x', 'nearest'] as const) {
    const el = host();
    const marks =
      mode === 'x'
        ? [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'A', group: 'A' })]
        : [dots({ x: [10], y: [0.5], r: [4], color: RED })];
    plot(el, { ...frame, marks, use: [loupe({ size: [80, 100], mode, parts: ['line'] })] });
    hover(el, 99.95, 50);
    expect(loupeBits(el).rule!.style.left).toBe('79px');
    hover(el, 99.5, 50);
    expect(loupeBits(el).rule!.style.left).toBe(mode === 'x' ? '76px' : '79px');
    el.remove();
  }
});

/** Of the loupe's canvas in el, the middle and the top of the run of ink `is` picks along the row y, 80 CSS px wide. */
const barInk = (el: HTMLElement, y: number, is: (p: number[]) => boolean) => {
  const xs = Array.from({ length: 80 }, (_, x) => x).filter(x => is(pixel(el, x, y, loupeNth(el))));
  if (!xs.length) return undefined;
  const mid = (xs[0]! + xs.at(-1)! + 1) / 2;
  return { mid, top: runOf(el, Math.floor(mid), loupeNth(el), is, true)[0] as number };
};

test('loupe() puts its dot on the middle of the dodged bar read as the loupe paints it, capped, set apart by a gap or neither, by the pointer, the keys, the nearest point or a link', async () => {
  for (const [maxWidth, gap] of [
    [undefined, 0],
    [4, 0],
    [undefined, 6],
  ])
    for (const from of ['pointer', 'keys', 'nearest', 'link'] as const) {
      const el = host();
      let chart!: Internals;
      const link = sync();
      const pair = [0.8, 0.4].map((y, i) =>
        bar({ x: [5], y: [y], dodge: 'd', color: [RED, BLUE][i]!, label: 'AB'[i], maxWidth, gap }),
      );
      const mode = from === 'nearest' ? 'nearest' : 'x';
      plot(el, {
        ...roomy(frame),
        marks: pair,
        use: [
          linked(link),
          loupe({ size: [80, 100], mode, parts: ['line', 'dot', 'badge'] }),
          tooltip(mode === 'x' ? { ...X_TIP, snap: () => 5 } : { mode, text: () => 'hit' }),
          a11y(X_TIP),
          grab(c => (chart = c)),
        ],
      });
      const sender = host();
      plot(sender, { ...roomy(frame), marks: [flat(0.5)], use: [linked(link)] });
      const { px, py } = chart.row(chart.marks()[1]!, 0)!;
      if (from === 'keys') {
        groupOf(el).focus();
        await keys('{End}');
        await nextFrame();
      } else {
        hover(from === 'link' ? sender : el, px, py);
        await loupeDrawn(el);
      }
      expect(shows(loupeOf(el))).toBe(true);
      const { rule, dot, badge } = loupeBits(el);
      const said = shownText(badge);
      if (from === 'pointer' || from === 'keys') expect(rule!.style.left).toBe('40px');
      const at = { left: parseFloat(dot!.style.left), top: parseFloat(dot!.style.top) };
      const where = `${from}, maxWidth ${String(maxWidth)}, gap ${gap}`;
      if (from === 'link') {
        // A link names no bar of the two, so neither part shows.
        expect([said, dot!.style.display], where).toEqual([null, 'none']);
      } else {
        expect(said, where).toBe({ pointer: '0.40', keys: '0.80', nearest: '0.4' }[from]);
        const ink = said === '0.80' ? redInk : blueInk;
        const drawn = barInk(el, at.top + 3, ink)!;
        expect(drawn, where).toBeDefined();
        expect(Math.abs(at.left - drawn.mid), `${where}: ${at.left} for ${drawn.mid}`).toBeLessThanOrEqual(1);
        nearRow(drawn.top, at.top, 1.5);
      }
      el.remove();
      sender.remove();
    }
});

test('loupe() puts its dot on the ink it paints for the row read, across at its painted middle and along at its value, at every density', async () => {
  const was = devicePixelRatio;
  // 'top' and 'end': the value end of an upright and a lying bar; 'across': x alone; a number: x where the bar runs so
  // many CSS px from its first column, cut by the box's right edge.
  type Case = {
    name: string;
    marks: Mark[];
    read: [number, number];
    check: 'top' | 'end' | 'middle' | 'across' | number;
    at?: [number, number];
    mode?: 'x';
  };
  const bins = (label?: string) => bar({ x1: [4, 5], x2: [5, 6], y: [0.5, 0.7], gap: 4, color: RED, label });
  const cases: Case[] = [
    {
      name: 'a gap off a capped bar',
      marks: [bar({ x1: [4.6], x2: [5.4], y: [0.6], maxWidth: 12, gap: 10, color: RED })],
      read: [0, 0],
      check: 'top',
      at: [46.5, 70],
    },
    {
      name: 'a capped dodge with a gap',
      marks: [0.8, 0.4].map((y, i) =>
        bar({ x: [5], y: [y], dodge: 'd', color: [RED, BLUE][i]!, maxWidth: 8, gap: 4 }),
      ),
      read: [1, 0],
      check: 'top',
    },
    {
      name: 'a stack with a gap',
      marks: [0.3, 0.4].map((y, i) => bar({ x: [5], y: [y], stack: 's', color: [RED, BLUE][i]!, gap: 3 })),
      read: [1, 0],
      check: 'top',
    },
    { name: 'histogram bins', marks: [bins()], read: [0, 1], check: 'top' },
    {
      name: 'a histogram bin cut by the box, along x',
      marks: [bins('A')],
      read: [0, 1],
      check: 76,
      at: [52, 70],
      mode: 'x',
    },
    {
      name: 'a lying bar with a gap',
      marks: [bar({ x: [6], y1: [0.4], y2: [0.6], gap: 10, color: RED })],
      read: [0, 0],
      check: 'end',
    },
    {
      name: 'a candle',
      marks: [candlestick({ x: [5], open: [0.4], close: [0.6], low: [0.1], high: [0.9], color: RED })],
      read: [0, 0],
      check: 'top',
    },
    {
      name: 'a box',
      marks: [box({ x: [5], min: [0.1], q1: [0.3], median: [0.5], q3: [0.7], max: [0.9], color: RED })],
      read: [0, 0],
      check: 'across',
    },
    {
      name: "a heatmap's corner cell",
      marks: [
        heatmap({
          values: Array.from({ length: 100 }, (_, i) => (i + Math.floor(i / 10)) % 2),
          columns: 10,
          x: [0, 10],
          y: [0, 1],
          color: sequential({ stops: [RED, BLUE] }),
        }),
      ],
      read: [0, 0],
      check: 'middle',
      at: [5, 95],
    },
  ];
  try {
    for (const dpr of [1, 2, 3])
      for (const {
        name,
        marks,
        read: [k, i],
        check,
        at,
        mode = 'nearest',
      } of cases) {
        Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
        const el = host();
        let chart!: Internals;
        plot(el, {
          ...roomy(frame),
          marks,
          use: [
            loupe({ size: [80, 100], mode, parts: ['dot'] }),
            tooltip(mode === 'x' ? { ...X_TIP, snap: x => x } : { mode, text: () => 'hit' }),
            grab(c => (chart = c)),
          ],
        });
        const row = chart.row(chart.marks()[k]!, i)!;
        hover(el, ...(at ?? [row.px, row.py]));
        await loupeDrawn(el);
        const { dot } = loupeBits(el);
        const where = `${name} at dpr ${dpr}`;
        expect(dot!.style.display, where).toBe('');
        const [left, top] = [parseFloat(dot!.style.left), parseFloat(dot!.style.top)];
        const on = loupeNth(el);
        // The second mark of a pair is the blue one.
        const ink = k ? blueInk : redInk;
        const near = (got: number, want: number, what: string) =>
          expect(Math.abs(got - want), `${where}: ${what} ${got} for ${want}`).toBeLessThanOrEqual(1);
        const [l, r] = runOf(el, Math.round(check === 'end' ? top : top + 3), on, ink, false, 80) as [
          number,
          number,
        ];
        const [t, b] = runOf(el, Math.floor(check === 'end' ? left - 3 : l + 1), on, ink, true, 100) as [
          number,
          number,
        ];
        if (check === 'end') {
          near(left, r, 'x');
          near(top, (t + b) / 2, 'y');
        } else {
          near(left, typeof check === 'number' ? l + check / 2 : (l + r) / 2, 'x');
          if (check === 'top' || typeof check === 'number') near(top, t, 'y');
          if (check === 'middle') near(top, (t + b) / 2, 'y');
        }
        el.remove();
      }
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test("loupe() writes a time axis' x as a date as its ticks do, with the time where the data has one, in its zone and locale, by the nearest point or along x, with an app's tooltip or none", () => {
  const start = Date.UTC(2026, 10, 3);
  const cases = [
    [864e5, undefined, undefined, 'Nov 4, 2026'],
    [36e5, 'Asia/Kolkata', undefined, 'Nov 3, 2026 06:30'],
    [864e5, undefined, 'de-DE', '4. Nov. 2026'],
  ] as const;
  for (const [step, timeZone, locale, want] of cases)
    for (const mode of ['nearest', 'x'] as const)
      for (const tip of mode === 'x' ? [false] : [false, true]) {
        const el = host();
        let chart!: Internals;
        const x = [0, 1, 2].map(i => start + i * step);
        const marks =
          mode === 'nearest'
            ? [dots({ x, y: [0.2, 0.5, 0.8], r: [4, 4, 4], color: RED })]
            : [line({ x, y: [0.2, 0.5, 0.8], color: RED })];
        plot(el, {
          ...frame,
          locale,
          x: time({ label: '', ...(timeZone && { timeZone }) }),
          marks,
          use: [
            ...(tip ? [tooltip({ mode: 'nearest', text: () => 'hit' })] : []),
            loupe({ mode, parts: ['caption'] }),
            grab(c => (chart = c)),
          ],
        });
        hover(el, chart.xPx(x[1]!) + 0.2, chart.yPx(0.5));
        expect(shownText(loupeBits(el).caption)).toBe(want);
        el.remove();
      }
});

test("loupe()'s time caption reads a bounded number of a long series' rows, and still writes the time where the rows have one", () => {
  const start = Date.UTC(2026, 0, 1);
  const n = 512 * 400;
  const date = /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/;
  const timed = /^[A-Z][a-z]{2} \d{1,2}, \d{4} \d\d:\d\d$/;
  const cases = [
    [864e5, date],
    [36e5, timed],
    // Every other row at noon, or on the half minute: a stride of an even number of rows sees none of them.
    [432e5, timed],
    [3e4, /^[A-Z][a-z]{2} \d{1,2}, \d{4} \d\d:\d\d:\d\d$/],
  ] as const;
  for (const [step, want] of cases) {
    const el = host();
    let chart!: Internals;
    const x = Float64Array.from({ length: n }, (_, i) => start + i * step);
    plot(el, {
      ...frame,
      x: time({ label: '' }),
      marks: [line({ x, y: Float64Array.from(x, (_, i) => i % 7), color: RED })],
      use: [loupe({ parts: ['caption'] }), grab(c => (chart = c))],
    });
    const read = vi.spyOn(Date.prototype, 'getUTCMilliseconds');
    hover(el, chart.xPx(x[1]!) + 0.01, chart.yPx(1));
    const calls = read.mock.calls.length;
    read.mockRestore();
    expect(shownText(loupeBits(el).caption)).toMatch(want);
    expect(calls).toBeLessThan(5000);
    el.remove();
  }
});

test("loupe()'s time caption reads every column on its own: a short timed mark after a long daily one, and a change of cadence in one column", () => {
  const start = Date.UTC(2026, 0, 1);
  const timed = /^[A-Z][a-z]{2} \d{1,2}, \d{4} \d\d:\d\d$/;
  const days = (n: number) => Float64Array.from({ length: n }, (_, i) => start + i * 864e5);
  const caption = (marks: Mark[]) => {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...frame,
      x: time({ label: '' }),
      marks,
      use: [loupe({ parts: ['caption'] }), grab(c => (chart = c))],
    });
    hover(el, chart.xPx(start) + 0.01, chart.yPx(1));
    const said = shownText(loupeBits(el).caption);
    el.remove();
    return said;
  };
  const daily = (n: number) => line({ x: days(n), y: new Float64Array(n), color: RED });
  // Events at 14:30, and hourly rows: one stride over all rows jumped past each short column.
  const events = Float64Array.from({ length: 20 }, (_, i) => start + i * 864e5 + 522e5);
  const hourly = Float64Array.from({ length: 10 }, (_, i) => start + i * 36e5);
  for (const [n, x] of [
    [512 * 400, events],
    [10_240, hourly],
  ] as const)
    expect(caption([daily(n), dots({ x, y: new Float64Array(x.length), r: [2], color: BLUE })])).toMatch(
      timed,
    );
  // 512 daily rows, then half days from midnight: a stride of 4 reads midnights alone, an adjacent pair the noon.
  const cadence = Float64Array.from({ length: 2048 }, (_, i) =>
    i < 512 ? start + i * 864e5 : start + 512 * 864e5 + (i - 512) * 432e5,
  );
  expect(caption([line({ x: cadence, y: new Float64Array(2048), color: RED })])).toMatch(timed);
  // Shorter than LOOKS, LOOKS and one past it, and an empty mark beside them: all read, none past its end.
  for (const n of [1, 511, 512, 513]) expect(caption([daily(0), daily(n)])).toMatch(/^Jan 1, 2026$/);
});

/** The loupe's outline on the chart, and the plot it is cut to, each as [left, top, right, bottom] from the chart's corner. */
const outlineOf = (el: HTMLElement) => {
  const plotted = [...el.querySelectorAll('div')].find(d => d.style.overflow === 'hidden' && !d.style.zIndex);
  if (!plotted) return undefined;
  const o = el.firstElementChild!.getBoundingClientRect();
  const edges = (e: Element) => {
    const r = e.getBoundingClientRect();
    return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top];
  };
  return { plotted, plot: edges(plotted), window: edges(plotted.firstElementChild!) };
};
const edgesNear = (got: number[], want: number[]) =>
  expect(got.map(v => +v.toFixed(1))).toEqual(want.map(v => +v.toFixed(1)));
const margined = { ...frame, width: 120, height: 120, margin: { top: 10, right: 0, bottom: 10, left: 20 } };

test("loupe()'s window outlines on the chart the x and y it shows, in the theme's muted, under both boxes and cut to the plot", async () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...roomy(margined),
    marks: [rising()],
    use: [tooltip(X_TIP), loupe({ size: [80, 100] }), grab(c => (chart = c))],
  });
  hover(el, 70, 60);
  await loupeDrawn(el);
  const { plotted, plot: cut, window } = outlineOf(el)!;
  // x 4.5 to 5.5 and y 0.4375 to 0.5625, as the loupe draws them.
  edgesNear(window, [chart.xPx(4.5), chart.yPx(0.5625), chart.xPx(5.5), chart.yPx(0.4375)]);
  edgesNear(cut, [20, 10, 120, 110]);
  const outline = plotted.firstElementChild as HTMLElement;
  expect(outline.style.outlineColor).toBe('rgb(136, 136, 136)');
  expect([plotted.style.pointerEvents, getComputedStyle(plotted).zIndex]).toEqual(['none', 'auto']);
  const later = [...el.firstElementChild!.children];
  expect(later.indexOf(plotted)).toBeLessThan(later.indexOf(loupeOf(el)!.parentElement!));
  // At the plot's left edge the window stops there; near its top a line's y window runs past it, and is cut.
  const high = host();
  let top!: Internals;
  plot(high, {
    ...roomy(margined),
    marks: [flat(0.98)],
    use: [loupe({ size: [80, 100] }), grab(c => (top = c))],
  });
  hover(high, 20, 12);
  await loupeDrawn(high);
  const { plot: plotHigh, window: windowHigh } = outlineOf(high)!;
  edgesNear(windowHigh, [20, top.yPx(1.0425), top.xPx(1), top.yPx(0.9175)]);
  expect(windowHigh[1]).toBeLessThan(10);
  edgesNear(plotHigh, [20, 10, 120, 110]);
});

test("loupe()'s window on a focus on y2 is placed by y2, and by the nearest point round the hit on both axes", async () => {
  const el = host();
  let chart!: Internals;
  const marks = [
    line({ x: [0, 10], y: [0, 100], color: RED, width: 2, label: 'R', yAxis: 'y2' }),
    line({ x: [0, 10], y: [0.53, 0.53], color: BLUE, width: 2, label: 'F' }),
  ];
  plot(el, {
    ...roomy(margined),
    y2: { domain: [-100, 300], label: '' },
    marks,
    use: [loupe({ size: [80, 100] }), grab(c => (chart = c))],
  });
  // On R, y2 50: the loupe shows 50 of y2's 400 at 8 times.
  hover(el, 70, 72.5);
  await loupeDrawn(el);
  edgesNear(outlineOf(el)!.window, [
    chart.xPx(4.5),
    chart.yPx(75, 'y2'),
    chart.xPx(5.5),
    chart.yPx(25, 'y2'),
  ]);
  const near = host();
  let n!: Internals;
  plot(near, {
    ...margined,
    marks: [dots({ x: [5], y: [0.5], r: [2], color: RED })],
    use: [loupe({ mode: 'nearest', size: [80, 80] }), grab(c => (n = c))],
  });
  hover(near, 70, 60);
  await loupeDrawn(near);
  edgesNear(outlineOf(near)!.window, [n.xPx(4.5), n.yPx(0.55), n.xPx(5.5), n.yPx(0.45)]);
  // At zoom 160 the window is under a pixel each way, which a border would widen to two.
  const fine = host();
  let f!: Internals;
  plot(fine, {
    ...roomy(margined),
    marks: [dots({ x: [5], y: [0.5], r: [2], color: RED })],
    use: [loupe({ mode: 'nearest', size: [80, 100], zoom: 160 }), grab(c => (f = c))],
  });
  hover(fine, 70, 60);
  await loupeDrawn(fine);
  const [l, t, r, b] = outlineOf(fine)!.window as [number, number, number, number];
  expect([r - l, b - t].map(v => +v.toFixed(3))).toEqual([0.5, 0.625]);
  edgesNear([l, t], [f.xPx(5) - 0.25, f.yPx(0.5) - 0.3125]);
});

test("loupe()'s window is not in toBlob's picture, hides with the loupe, is gone on destroy, and is not made when parts leave it out", async () => {
  const el = host();
  const chart = plot(el, { ...roomy(margined), marks: [rising()], use: [loupe()] });
  const before = (await decode(await toBlob(chart, { scale: 1 }))).all;
  const root = hover(el, 70, 60);
  await loupeDrawn(el);
  const { plotted } = outlineOf(el)!;
  expect(plotted.style.display).toBe('');
  expect(sameImage((await decode(await toBlob(chart, { scale: 1 }))).all, before)).toBe(true);
  root.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  expect([plotted.style.display, shows(loupeOf(el))]).toEqual(['none', false]);
  hover(el, 70, 60);
  await loupeDrawn(el);
  expect(plotted.style.display).toBe('');
  chart.update({ frame: 'blank' });
  expect(plotted.style.display).toBe('none');
  chart.destroy();
  expect(plotted.isConnected).toBe(false);
  const bare = host();
  plot(bare, { ...roomy(margined), marks: [rising()], use: [loupe({ parts: ['line', 'dot'] })] });
  hover(bare, 70, 60);
  await loupeDrawn(bare);
  expect([shows(loupeOf(bare)), outlineOf(bare)]).toEqual([true, undefined]);
});

/** e's edges from the chart's top left corner, in CSS px. */
const rectIn = (el: HTMLElement, e: Element) => {
  const o = el.firstElementChild!.getBoundingClientRect();
  const r = e.getBoundingClientRect();
  return { left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top };
};
type Edges = ReturnType<typeof rectIn>;
const within = (r: Edges, w: number, h: number) =>
  r.left >= -0.5 && r.top >= -0.5 && r.right <= w + 0.5 && r.bottom <= h + 0.5;
const apart = (a: Edges, b: Edges) =>
  a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;

test.each(['ltr', 'rtl'] as const)(
  'beside a tooltip the loupe is beyond it from the pointer, in a row, both in the chart and apart at its edges and corners, in %s',
  async dir => {
    const el = host();
    el.dir = dir;
    plot(el, { ...wide, marks: [lineA()], use: [tooltip(X_TIP), loupe()] });
    for (const [px, py] of [
      [2, 2],
      [598, 2],
      [2, 398],
      [598, 398],
      [300, 2],
      [300, 398],
      [2, 200],
      [598, 200],
    ] as const) {
      hover(el, px, py);
      const { tip, lens } = await pairOf(el);
      const [t, l] = [rectIn(el, tip), rectIn(el, lens)];
      const where = `at ${px}, ${py}`;
      expect([shows(tip), shows(lens)], where).toEqual([true, true]);
      expect([within(t, 600, 400), within(l, 600, 400), apart(t, l)], where).toEqual([true, true, true]);
      // One row at the top margin, GAP apart, the tooltip on the pointer's side.
      expect([t.top, l.top], where).toEqual([12, 12]);
      expect(px > 300 ? t.left - l.right : l.left - t.right, where).toBeCloseTo(GAP, 0);
      expect(getComputedStyle(tip).direction).toBe(dir);
    }
  },
);

test('beside a tooltip the pair goes to the side of the point where it fits inside the plot, else the other side, else into the chart as before', async () => {
  const pairAt = async (margin: Partial<Options['margin']>, size: [number, number], px: number) => {
    const el = host();
    plot(el, {
      ...wide,
      margin: { ...frame.margin, ...margin },
      marks: [lineA()],
      use: [tooltip(X_TIP), loupe({ size })],
    });
    hover(el, px, 2);
    const { tip, lens } = await pairOf(el);
    const [t, l] = [rectIn(el, tip), rectIn(el, lens)];
    el.remove();
    return { t, l };
  };
  // Past the middle the pair would go left, into the 150 px margin: it goes right of the point instead.
  const right = await pairAt({ left: 150 }, [100, 60], 310);
  expect(right.t.left).toBeCloseTo(310 + GAP, 0);
  expect(right.l.left - right.t.right).toBeCloseTo(GAP, 0);
  // Without the margin it goes left as before.
  const left = await pairAt({}, [100, 60], 310);
  expect(left.t.right).toBeCloseTo(310 - GAP, 0);
  // Too wide for either side of the plot, it goes left, kept inside the chart over the margin, as before.
  const neither = await pairAt({ left: 150 }, [300, 60], 330);
  expect([neither.l.left, neither.t.left - neither.l.right]).toEqual([
    expect.closeTo(0, 0),
    expect.closeTo(GAP, 0),
  ]);
});

test('beside a tooltip by the nearest point the pair goes above the point where below would run past the plot into its margin', async () => {
  // The dot stands 150 px down either way: in a plot 200 px high over a 200 px margin, or 400 px high with none.
  for (const [bottom, y] of [
    [200, 0.25],
    [0, 0.625],
  ] as const) {
    const el = host();
    plot(el, {
      ...wide,
      margin: { ...frame.margin, bottom },
      marks: [dots({ x: [5], y: [y], r: [3], color: RED, label: 'A' })],
      use: [tooltip(NEAR_TIP), loupe({ mode: 'nearest', size: [100, 60] })],
    });
    hover(el, 300, 150);
    const { tip, lens } = await pairOf(el);
    const [t, l] = [rectIn(el, tip), rectIn(el, lens)];
    const where = `bottom ${bottom}`;
    if (bottom) expect(Math.max(t.bottom, l.bottom), where).toBeCloseTo(150 - GAP, 0);
    else expect(Math.min(t.top, l.top), where).toBeCloseTo(150 + GAP, 0);
    el.remove();
  }
});

test('beside a loupe two tooltips on one chart both show', async () => {
  const el = host();
  plot(el, {
    ...wide,
    marks: [lineA()],
    use: [tooltip(X_TIP), tooltip({ ...X_TIP, title: x => `at ${x.toFixed(0)}` }), loupe()],
  });
  for (const [px, py] of [
    [300, 200],
    [120, 100],
  ] as const) {
    hover(el, px, py);
    await nextFrame();
    const tips = tipBoxesOf(el);
    expect(tips.map(shows), `at ${px}, ${py}`).toEqual([true, true]);
    expect(shows(loupeOf(el))).toBe(true);
  }
});

test('beside a loupe every tooltip shown counts in whether the boxes fit a row, else a column, else the loupe is left out', async () => {
  const long = (title: string) => tooltip({ ...X_TIP, title: () => title });
  for (const [width, height] of [
    [400, 400],
    [400, 250],
  ] as const) {
    const el = host();
    plot(el, {
      ...frame,
      width,
      height,
      marks: [lineA()],
      use: [long('A title some 130 px wide'), long('Another one as wide too'), loupe()],
    });
    hover(el, 200, 100);
    await nextFrame();
    const boxes = [...tipBoxesOf(el), loupeOf(el)!].filter(shows);
    expect(boxes.length, `${width}×${height}`).toBeGreaterThan(1);
    for (const b of boxes) expect(within(rectIn(el, b), width, height), `${width}×${height}`).toBe(true);
    el.remove();
  }
});

test('beside a loupe each tooltip that loses its hit hides its own box, whichever of two held the anchor last', async () => {
  for (const [a, b] of [
    [0, 20],
    [20, 0],
  ]) {
    const el = host();
    const texts = [a, b].map((reach, i) => grouping({ mode: 'nearest', reach, text: () => 'ab'[i]! }));
    plot(el, {
      ...wide,
      marks: [dots({ x: [5], y: [0.5], r: [2], color: RED, label: 'A' })],
      use: [...texts.map(t => groupedTip(t)), loupe({ mode: 'nearest' })],
    });
    const shown = async (px: number) => {
      hover(el, px, 200);
      await nextFrame();
      return tipBoxesOf(el)
        .filter(shows)
        .map(t => t.textContent)
        .sort();
    };
    expect(await shown(300)).toEqual(['a', 'b']);
    // 10 px off the dot only the tooltip of reach 20 has a hit.
    expect(await shown(310)).toEqual([a ? 'a' : 'b']);
    // In one move the tooltip that held the anchor loses its hit and the other gains one.
    [texts[0]!.reach, texts[1]!.reach] = [b, a];
    expect(await shown(311)).toEqual([a ? 'b' : 'a']);
    el.remove();
  }
});

test.each(['ltr', 'rtl'] as const)(
  'in %s a column lines both boxes up on the side of the point',
  async dir => {
    const el = host();
    el.dir = dir;
    plot(el, { ...wide, width: 260, marks: [lineA()], use: [tooltip(X_TIP), loupe()] });
    for (const px of [78, 182]) {
      hover(el, px, 40);
      const { tip, lens } = await pairOf(el);
      const [t, l] = [rectIn(el, tip), rectIn(el, lens)];
      expect([shows(tip), shows(lens)], `at ${px}`).toEqual([true, true]);
      expect(px > 130 ? l.right - t.right : l.left - t.left, `at ${px}`).toBeCloseTo(0, 0);
    }
  },
);

test('a tooltip whose title grows past the room for a row puts the loupe under it, and back in a row as it shrinks', async () => {
  const el = host();
  let title = 'short';
  const tip: TooltipOptions = { ...X_TIP, title: () => title };
  plot(el, { ...wide, width: 360, marks: [lineA()], use: [loupe(), tooltip(tip)] });
  const read = async () => {
    hover(el, 50, 200);
    const { tip, lens } = await pairOf(el);
    return [rectIn(el, tip), rectIn(el, lens)] as const;
  };
  let [t, l] = await read();
  expect([l.top, l.left - t.right]).toEqual([t.top, expect.closeTo(GAP, 0)]);
  title = 'a title that is far too long to leave room for the loupe beside it';
  [t, l] = await read();
  expect([l.top - t.bottom, l.left, within(t, 360, 400), within(l, 360, 400)]).toEqual([
    expect.closeTo(GAP, 0),
    t.left,
    true,
    true,
  ]);
  title = 'short';
  [t, l] = await read();
  expect(l.top).toBe(t.top);
});

test.each(['x', 'nearest'] as const)(
  'in mode %s a chart narrower than the pair has them in a column, the tooltip next to the point',
  async mode => {
    const el = host();
    const marks = [
      mode === 'x' ? lineA() : dots({ x: [3, 7], y: [0.9, 0.1], r: [3], color: RED, label: 'A' }),
    ];
    const text = mode === 'x' ? X_TIP : { ...NEAR_TIP, text: () => 'a dot of the series A' };
    plot(el, { ...wide, width: 260, marks, use: [tooltip(text), loupe({ mode })] });
    for (const [px, py] of [
      [78, 40],
      [182, 360],
    ] as const) {
      hover(el, px, py);
      const { tip, lens } = await pairOf(el);
      const [t, l] = [rectIn(el, tip), rectIn(el, lens)];
      const where = `at ${px}, ${py}`;
      expect([shows(tip), shows(lens), within(t, 260, 400), within(l, 260, 400)], where).toEqual([
        true,
        true,
        true,
        true,
      ]);
      // In mode x the tooltip is at the top margin with the loupe under it; by the nearest point the loupe is away from it.
      const under = mode === 'x' || py < 200;
      expect(under ? l.top - t.bottom : t.top - l.bottom, where).toBeCloseTo(GAP, 0);
    }
  },
);

test('a chart shorter than the column shows the tooltip alone, and no window on the chart', async () => {
  const el = host();
  plot(el, { ...wide, width: 260, height: 200, marks: [lineA()], use: [tooltip(X_TIP), loupe()] });
  hover(el, 100, 100);
  const { tip, lens } = await pairOf(el);
  expect([shows(tip), shows(lens), within(rectIn(el, tip), 260, 200)]).toEqual([true, false, true]);
  expect(outlineOf(el)!.plotted.style.display).toBe('none');
  // A chart tall enough takes the loupe back at the next move.
  const tall = host();
  plot(tall, { ...wide, width: 260, marks: [lineA()], use: [tooltip(X_TIP), loupe()] });
  hover(tall, 100, 100);
  await loupeDrawn(tall);
  expect([shows(tipBoxOf(tall)), shows(loupeOf(tall)), outlineOf(tall)!.plotted.style.display]).toEqual([
    true,
    true,
    '',
  ]);
});

test('beside a tooltip the boxes take a row, a column or leave the tooltip alone by their fractional sums', async () => {
  const text: TooltipOptions = { ...X_TIP, title: () => 'x', value: () => '0.50' };
  const pairAt = async (width: number, size: [number, number]) => {
    const el = host();
    plot(el, { ...wide, width, marks: [lineA()], use: [tooltip(text), loupe({ size })] });
    hover(el, 50, 50);
    if (shows(loupeOf(el))) await loupeDrawn(el);
    const { tip, lens } = await pairOf(el);
    const got = {
      t: rectIn(el, tip),
      l: rectIn(el, lens),
      shown: shows(lens),
      outline: outlineOf(el)!.plotted.style.display,
    };
    el.remove();
    return got;
  };
  // The tooltip's box, and what the loupe's adds to its canvas: the border, and the caption under it.
  const { t, l } = await pairAt(600, [100, 100]);
  const [tw, th, bw, bh] = [
    t.right - t.left,
    t.bottom - t.top,
    l.right - l.left - 100,
    l.bottom - l.top - 100,
  ];
  const across = 400 - tw - GAP - bw;
  for (const [w, row] of [
    [across - 0.375, true],
    [across, true],
    [across + 0.375, false],
  ] as const) {
    const r = await pairAt(400, [w, 100]);
    expect([r.shown, r.l.top === r.t.top, r.l.top >= r.t.bottom], String(w)).toEqual([true, row, !row]);
  }
  // Too narrow for the row at any size of the tooltip.
  const narrow = Math.ceil(Math.max(tw, 100 + bw)) + GAP;
  const down = 400 - th - GAP - bh;
  for (const [h, shown] of [
    [down, true],
    [down + 0.375, false],
  ] as const) {
    const r = await pairAt(narrow, [100, h]);
    expect([r.shown, r.outline, within(r.t, narrow, 400)], String(h)).toEqual([
      shown,
      shown ? '' : 'none',
      true,
    ]);
    if (shown)
      expect([within(r.l, narrow, 400), r.l.top - r.t.bottom]).toEqual([true, expect.closeTo(GAP, 3)]);
  }
});

test('a chart wide enough for the row but shorter than the loupe with its caption shows the tooltip alone', async () => {
  const el = host();
  plot(el, { ...wide, height: 150, marks: [lineA()], use: [tooltip(X_TIP), loupe()] });
  hover(el, 100, 75);
  const { tip, lens } = await pairOf(el);
  expect([shows(tip), shows(lens), within(rectIn(el, tip), 600, 150)]).toEqual([true, false, true]);
  expect(outlineOf(el)!.plotted.style.display).toBe('none');
});

test.each([
  ['beside', undefined],
  ['in a corner', 'top-right'],
] as const)(
  'a host smaller than the box shows no loupe %s, and one it fits does, all in it',
  async (_, corner) => {
    // A box is its canvas, a caption under it and a border; in a corner GAP from the plot's edges there. Its fractional
    // size counts: 98.375 and two borders are 100.375, past the chart, which offsetWidth rounds to 100.
    const bare = ['line', 'window'] as const;
    for (const [size, beside, inCorner, parts] of [
      [[101, 40], false, false],
      [[40, 101], false, false],
      [[99, 40], false, false],
      [[60, 90], false, false],
      [[95, 40], true, false],
      [[60, 70], true, false],
      [[80, 60], true, true],
      [[98.375, 40], false, false],
      [[97.875, 40], true, false],
      [[86.375, 40], true, false],
      [[85.875, 40], true, true],
      [[40, 98.375], false, false, bare],
      [[40, 98], true, false, bare],
      [[40, 86.375], true, false, bare],
      [[40, 86], true, true, bare],
    ] as const) {
      const el = host();
      plot(el, { ...frame, marks: [lineA()], use: [loupe({ size, place: corner, parts })] });
      hover(el, 50, 50);
      const shown = corner ? inCorner : beside;
      await (shown ? loupeDrawn(el) : nextFrame());
      expect([shows(loupeOf(el)), outlineOf(el)!.plotted.style.display], String(size)).toEqual([
        shown,
        shown ? '' : 'none',
      ]);
      const [left, top, right, bottom] = outlineOf(el)!.window as [number, number, number, number];
      if (shown)
        expect(
          [within(rectIn(el, loupeOf(el)!), 100, 100), within({ left, top, right, bottom }, 100, 100)],
          String(size),
        ).toEqual([true, true]);
      el.remove();
    }
  },
);

test.each(['x', 'nearest'] as const)(
  'with no tooltip a loupe in mode %s goes where place() puts a tooltip, GAP from its point',
  async mode => {
    const el = host();
    const marks = [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })];
    plot(el, { ...wide, marks, use: [loupe({ mode })] });
    hover(el, 302, 202);
    await nextFrame();
    const r = rectIn(el, loupeOf(el)!);
    const box = loupeOf(el)!;
    // In mode x a tooltip's point is the pointer's x at the top margin; by the nearest point, the point hit.
    const [x, y] = mode === 'x' ? [302, 0] : [300, 200];
    expect([r.left, r.top]).toEqual([
      expect.closeTo(place(x, y, box.offsetWidth, box.offsetHeight, wide).left, 0),
      expect.closeTo(place(x, y, box.offsetWidth, box.offsetHeight, wide).top, 0),
    ]);
  },
);

test.each(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const)(
  'a loupe in the %s corner stays GAP inside it with the pointer under it, takes no pointer events, and leaves the tooltip as it is alone',
  async corner => {
    const margin = { top: 10, right: 20, bottom: 30, left: 40 };
    const make = (use: Feature[]) => {
      const el = host();
      plot(el, { ...wide, margin, marks: [lineA()], use: [tooltip(X_TIP), ...use] });
      return el;
    };
    const el = make([loupe({ place: corner, size: [100, 60] })]);
    const alone = make([]);
    const [left, top] = [corner.endsWith('left'), corner.startsWith('top')];
    for (const [px, py] of [
      [left ? 60 : 540, top ? 30 : 350],
      [300, 200],
    ] as const) {
      hover(el, px, py);
      hover(alone, px, py);
      await nextFrame();
      const box = loupeOf(el)!;
      const r = rectIn(el, box);
      const where = `at ${px}, ${py}`;
      expect(shows(box), where).toBe(true);
      expect(left ? r.left : 600 - r.right, where).toBeCloseTo((left ? margin.left : margin.right) + GAP, 0);
      expect(top ? r.top : 400 - r.bottom, where).toBeCloseTo((top ? margin.top : margin.bottom) + GAP, 0);
      expect(getComputedStyle(box).pointerEvents, where).toBe('none');
      const tip = tipBoxOf(el)!;
      expect([tip.parentElement, tip.style.transform], where).toEqual([
        el.firstElementChild,
        tipBoxOf(alone)!.style.transform,
      ]);
    }
  },
);

/** A chart whose loupe a function places, what it was last given, and what onHover last reported. */
const placedBy = (
  put: (at: LoupeAt) => unknown,
  { marks = [lineA()], use = [], ...options }: Partial<Options> = {},
  given: LoupeOptions = {},
) => {
  const el = host();
  const place = vi.fn(put as (at: LoupeAt) => { left: number; top: number });
  const onHover = vi.fn<(hover: Hover | null) => void>();
  let internals!: Internals;
  const chart = plot(el, {
    ...wide,
    marks,
    ...options,
    use: [
      ...use,
      loupe({ size: [100, 60], ...given, place }),
      onHoverOf(onHover),
      grab(c => (internals = c)),
    ],
  });
  const at = () => place.mock.lastCall![0];
  const hit = () => {
    const h = onHover.mock.lastCall?.[0]?.hit;
    return h ? { px: h.px, py: h.py } : null;
  };
  return { el, chart, internals, place, at, hit };
};
const MARGIN = { top: 10, right: 20, bottom: 30, left: 40 };
const CORNER_AT = { left: 0, top: 0 };

test.each([
  ['x', 1],
  ['nearest', 1],
  ['x', 2],
  ['nearest', 2],
] as const)(
  "a loupe's place function in mode %s at %ix is given its point, the hit, the box and the chart, and the box goes where it says, the tooltip as alone",
  async (mode, dpr) => {
    const was = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    onTestFinished(() => {
      if (was) Object.defineProperty(window, 'devicePixelRatio', was);
      else delete (window as { devicePixelRatio?: number }).devicePixelRatio;
    });
    Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
    const tip = () =>
      mode === 'x'
        ? tooltip({ ...X_TIP, snap: x => Math.round(x) } as TooltipOptions)
        : tooltip({ mode, text: String });
    const marks = [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })];
    const { el, at, internals } = placedBy(
      () => ({ left: 33.5, top: 21 }),
      { margin: MARGIN, marks, use: [tip()] },
      { mode },
    );
    const alone = host();
    plot(alone, { ...wide, margin: MARGIN, marks, use: [tip()] });
    const [px, py] = [internals.xPx(5), internals.yPx(0.5)];
    hover(el, px + 6, py + 3);
    hover(alone, px + 6, py + 3);
    await nextFrame();
    const box = rectIn(el, loupeOf(el)!);
    expect(at()).toEqual({
      x: expect.closeTo(mode === 'x' ? px + 6 : px, 3),
      y: expect.closeTo(mode === 'x' ? MARGIN.top : py, 3),
      hit: { px, py },
      w: expect.closeTo(box.right - box.left, 1),
      h: expect.closeTo(box.bottom - box.top, 1),
      width: 600,
      height: 400,
      margin: MARGIN,
    });
    expect(at().h).toBeGreaterThan(60);
    expect([box.left, box.top]).toEqual([expect.closeTo(33.5, 1), expect.closeTo(21, 1)]);
    expect([tipBoxOf(el)!.parentElement, tipBoxOf(el)!.style.transform]).toEqual([
      el.firstElementChild,
      tipBoxOf(alone)!.style.transform,
    ]);
  },
);

test("a loupe's place function is given the hit onHover reports, on lines, dots, a mark on y2 and nothing", () => {
  const answering = (options: Partial<Parameters<typeof line>[0]> = {}) =>
    line({ x: [0, 10], y: [0, 1], color: RED, hit: nearestOnLine, ...options });
  const y2 = { domain: [0, 100] as [number, number], label: '' };
  const cases: [string, Partial<Options>, 'x' | 'nearest', [number, number][], boolean][] = [
    ['a line', { marks: [answering()] }, 'x', [[300, 205]], true],
    ['a line that answers no pointer', { marks: [lineA()] }, 'x', [[300, 200]], false],
    ['off the line', { marks: [answering()] }, 'x', [[300, 300]], false],
    ['dots by x', { marks: [dots({ x: [5], y: [0.5], r: [3], color: RED })] }, 'x', [[310, 205]], true],
    [
      'y2',
      { y2, marks: [dots({ x: [5], y: [25], r: [3], color: RED, yAxis: 'y2' })] },
      'nearest',
      [[304, 303]],
      true,
    ],
    ['y2 by x', { y2, marks: [answering({ y: [25, 25], yAxis: 'y2' })] }, 'x', [[304, 303]], true],
    // By the nearest point a loupe answers a pointer in the margin, where onHover has no hit.
    [
      'in the margin',
      { margin: MARGIN, marks: [dots({ x: [0], y: [0.5], r: [3], color: RED })] },
      'nearest',
      [[36, 190]],
      false,
    ],
  ];
  for (const [name, options, mode, points, some] of cases) {
    const { el, at, hit } = placedBy(() => CORNER_AT, options, { mode });
    for (const [px, py] of points) {
      hover(el, px, py);
      expect(at().hit, name).toEqual(hit());
      expect(!!at().hit, name).toBe(some);
    }
    el.remove();
  }
});

test("a loupe's place function is given the keys' hit, and none for a linked chart's pointer, keyed or not, or the app's", async () => {
  const answering = line({ x: [0, 10], y: [0, 1], color: RED, label: 'A', hit: nearestOnLine });
  const keyed = placedBy(() => CORNER_AT, { marks: [answering], use: [a11y(X_TIP)] });
  groupOf(keyed.el).focus();
  await keys('{End}');
  expect(keyed.at().hit).toEqual({ px: 600, py: 0 });
  expect(keyed.at().hit).toEqual(keyed.hit());

  const dot = () => dots({ x: [5], y: [0.5], r: [3], color: RED, key: 'd' });
  for (const mode of ['x', 'nearest'] as const) {
    const link = sync();
    const sender = host();
    plot(sender, { ...wide, marks: [dot()], use: [linked(link, { mode })] });
    const heard = placedBy(() => CORNER_AT, { marks: [dot()], use: [linked(link, { mode })] }, { mode });
    hover(sender, 302, 202);
    expect(heard.place, mode).toHaveBeenCalled();
    expect(heard.at().hit, mode).toBeNull();
    const app = placedBy(() => CORNER_AT, { marks: [dot()], pointer: { x: 5, y: 0.5 } }, { mode });
    expect(app.at(), mode).toMatchObject({ x: 300, hit: null });
  }
});

test.each([
  ['shown', CORNER_AT],
  ['not shown', null],
])(
  "a pinned loupe that is %s keeps the pin's hit as the pointer moves on, and as an update comes with the pointer on another series' legend entry",
  (_, answer) => {
    const block = (y: number, label: string) =>
      bar({ x1: [4], x2: [6], y1: [0], y2: [y], color: RED, label, group: label });
    const { el, chart, internals, at, hit, place } = placedBy(() => answer, {
      dim: 0.3,
      marks: [block(0.9, 'A'), block(0.6, 'B')],
      margin: { ...MARGIN, top: 60 },
      use: [legend()],
    });
    const [px, py] = [internals.xPx(5), internals.yPx(0.3)];
    hover(el, px, py);
    click(el, px, py);
    const pinned = { px, py: internals.yPx(0.6) };
    expect(at().hit).toEqual(pinned);
    hover(el, 100, 100);
    expect([at().hit, hit()]).toEqual([pinned, null]);
    const entry = entriesOf(el)[0]!;
    entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    expect(internals.hit(px, py, 0)!.mark.label).toBe('A');
    place.mockClear();
    chart.update({ onViewChange: vi.fn() });
    chart.update({ pointer: null });
    expect(place).toHaveBeenCalledTimes(2);
    expect(at().hit).toEqual(pinned);
    // The pointer back on the plot, the pin is picked again.
    hover(el, 100, 100);
    expect(at().hit).toEqual(pinned);
  },
);

test("a place function's box is shown at each edge of the chart and not a pixel past it, nor for null, undefined or no position, warned of once", async () => {
  const warn = warnings();
  let put: (at: LoupeAt) => unknown = () => CORNER_AT;
  const { el } = placedBy(at => put(at));
  const far = (dx: number, dy: number) => (a: LoupeAt) => ({
    left: a.width - a.w + dx,
    top: a.height - a.h + dy,
  });
  const tried = async (f: typeof put) => {
    put = f;
    hover(el, 300, 200);
    await (shows(loupeOf(el)) ? loupeDrawn(el) : nextFrame());
    const seen = shows(loupeOf(el));
    expect(outlineOf(el)!.plotted.style.display).toBe(seen ? '' : 'none');
    return seen;
  };
  expect(await tried(() => CORNER_AT)).toBe(true);
  expect(await tried(far(0, 0))).toBe(true);
  const r = rectIn(el, loupeOf(el)!);
  expect([r.right, r.bottom]).toEqual([expect.closeTo(600, 1), expect.closeTo(400, 1)]);
  const out = [
    () => ({ left: -1, top: 0 }),
    () => ({ left: 0, top: -1 }),
    far(1, 0),
    far(0, 1),
    () => null,
    () => undefined,
  ];
  for (const f of out) {
    expect(await tried(f), String(f)).toBe(false);
    expect(await tried(() => CORNER_AT)).toBe(true);
  }
  expect(warn).not.toHaveBeenCalled();
  for (const wrong of [
    'top-left',
    0,
    false,
    {},
    { left: NaN, top: 0 },
    { left: 0, top: Infinity },
    { left: '0', top: 0 },
  ])
    expect(await tried(() => wrong), JSON.stringify(wrong)).toBe(false);
  expect(warn.mock.calls).toEqual([
    ['swiftplot: loupe: place gave no finite left and top; the loupe is not shown'],
  ]);
  expect(await tried(() => CORNER_AT)).toBe(true);
});

test('a place function shows a box the chart holds and a corner has no room for, and never one larger than the chart', async () => {
  const small = { ...wide, width: 110, height: 100, marks: [lineA()] };
  const size = [100, 60] as const;
  const corner = host();
  plot(corner, { ...small, use: [loupe({ size, place: 'top-left' })] });
  hover(corner, 50, 50);
  expect(shows(loupeOf(corner))).toBe(false);
  const { el } = placedBy(() => CORNER_AT, small);
  hover(el, 50, 50);
  expect(shows(loupeOf(el))).toBe(true);
  const over = placedBy(() => CORNER_AT, { ...small, width: 90 });
  hover(over.el, 50, 50);
  expect(shows(loupeOf(over.el))).toBe(false);
});

test('a place function that puts a box of a fractional size at the far corner of a scaled chart shows it', () => {
  const { el, at } = placedBy(
    a => ({ left: a.width - a.w, top: a.height - a.h }),
    {},
    { size: [100 + 1 / 7, 60 + 1 / 9] },
  );
  el.style.cssText = 'transform:scale(0.7);transform-origin:0 0';
  hover(el, 200, 140);
  expect(shows(loupeOf(el))).toBe(true);
  // In the chart's own pixels, not the page's.
  expect(at().w).toBeCloseTo(102.1, 0);
});

test('loupe() keeps the options of its call, whatever is written to the object after it', () => {
  const given: LoupeOptions = { caption: () => 'c1', badge: () => 'b1', place: () => CORNER_AT };
  const el = host();
  plot(el, { ...wide, marks: [lineA()], use: [loupe(given)] });
  hover(el, 300, 200);
  const read = () => [...loupeTexts(el), loupeOf(el)!.parentElement!.style.transform];
  const first = read();
  expect(first.slice(0, 2)).toEqual(['c1', 'b1']);
  Object.assign(given, { caption: () => 'c2', badge: () => 'b2', place: 'bottom-right' });
  hover(el, 301, 200);
  expect(read()).toEqual(first);
});

test('loupe() reads options that are inherited or not enumerable, and takes no null', () => {
  class Given {
    get size() {
      return [60, 40] as const;
    }
    caption() {
      return 'mine';
    }
    badge() {
      return 'ours';
    }
    place() {
      return CORNER_AT;
    }
  }
  const unlisted = (o: object) =>
    Object.defineProperties(
      {},
      Object.fromEntries(Object.entries(o).map(([name, value]) => [name, { value }])),
    );
  for (const given of [
    new Given(),
    unlisted({ size: [60, 40], caption: () => 'mine', badge: () => 'ours', place: () => CORNER_AT }),
  ]) {
    const el = host();
    plot(el, { ...wide, marks: [lineA()], use: [loupe(given)] });
    hover(el, 300, 200);
    expect(loupeTexts(el)).toEqual(['mine', 'ours']);
    expect(loupeOf(el)!.querySelector('canvas')!.style.width).toBe('60px');
    expect(loupeOf(el)!.parentElement!.style.transform).toBe(
      `translate(${CORNER_AT.left}px, ${CORNER_AT.top}px)`,
    );
  }
  for (const name of ['zoom', 'size', 'mode', 'parts', 'caption', 'badge', 'place'])
    for (const wrong of [Object.create({ [name]: 0 }), unlisted({ [name]: 0 })])
      expect(() => loupe(wrong as LoupeOptions)).toThrow(`loupe: ${name} takes`);
  expect(() => loupe(null as never)).toThrow(TypeError);
  expect(() => loupe(undefined)).not.toThrow();
});

test('of two loupes on one chart the one beside the tooltip keeps it, listed before one in a corner or after it', () => {
  const [beside, corner] = [{ size: [80, 60] }, { size: [60, 40], place: 'top-left' }] as LoupeOptions[];
  for (const order of [
    [beside, corner],
    [corner, beside],
  ]) {
    const el = host();
    plot(el, { ...wide, marks: [lineA()], use: [tooltip(X_TIP), ...order.map(o => loupe(o))] });
    hover(el, 300, 200);
    const wrap = tipBoxOf(el)!.parentElement!;
    expect(wrap.style.zIndex).toBe('98');
    expect(wrap.querySelector('canvas')!.style.width).toBe('80px');
    el.remove();
  }
});

test('a place function that refuses the box cancels the paint its move scheduled', async () => {
  const { seen, traced } = loupePaints();
  let answer: typeof CORNER_AT | null = null;
  const { el } = placedBy(() => answer, { marks: [traced(lineA())] });
  hover(el, 300, 200);
  await twoFrames();
  expect(seen).toHaveLength(0);
  answer = CORNER_AT;
  hover(el, 301, 200);
  await expect.poll(() => seen.length).toBeGreaterThan(0);
});

test('under animate() a loupe its place function refuses at every move is not displayed after the first', async () => {
  let answer: typeof CORNER_AT | null = CORNER_AT;
  const { el } = placedBy(() => answer, { use: [animate({ duration: 600 })] });
  hover(el, 300, 200);
  await twoFrames();
  expect(shows(loupeOf(el))).toBe(true);
  answer = null;
  for (let i = 0; i < 4; i++) {
    hover(el, 301 + i, 200);
    expect(loupeOf(el)!.getBoundingClientRect().width).toBe(0);
    await nextFrame();
  }
});

test.each([[[]], [[animate({ duration: 600 })]]])(
  'a throw from a place function goes on up and hides the loupe, on a first hover and on one shown',
  use => {
    const thrown: unknown[] = [];
    const caught = (e: ErrorEvent) => (e.preventDefault(), thrown.push(e.error));
    window.addEventListener('error', caught);
    onTestFinished(() => window.removeEventListener('error', caught));
    const error = new Error('no place');
    let throws = true;
    const { el } = placedBy(
      () => {
        if (throws) throw error;
        return CORNER_AT;
      },
      { use },
    );
    const width = () => loupeOf(el)!.getBoundingClientRect().width;
    hover(el, 300, 200);
    expect([thrown, width()]).toEqual([[error], 0]);
    throws = false;
    hover(el, 301, 200);
    expect(width()).toBeGreaterThan(0);
    throws = true;
    hover(el, 302, 200);
    expect([thrown, width()]).toEqual([[error, error], 0]);
  },
);

test('a pin keeps both boxes across update({ focused }); a theme, a resize and new marks let both go, and a move shows both again', async () => {
  for (const change of [
    { theme: dark },
    { width: 500 },
    { marks: [lineA(), flat(0.5)] },
  ] as Partial<Options>[]) {
    const el = host();
    const chart = plot(el, { ...wide, marks: [lineA()], use: [tooltip(X_TIP), loupe()] });
    hover(el, 100, 200);
    click(el, 100, 200);
    el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    const both = async () => {
      const { tip, lens } = await pairOf(el);
      return [shows(tip), shows(lens)];
    };
    const what = Object.keys(change)[0];
    expect(await both(), what).toEqual([true, true]);
    chart.update({ focused: 'A' });
    expect(await both(), what).toEqual([true, true]);
    chart.update(change);
    expect(await both(), what).toEqual([false, false]);
    hover(el, 120, 200);
    expect(await both(), what).toEqual([true, true]);
    el.remove();
  }
});

test('an unpinned pointer at rest over new data shows the new line in the loupe, and the tooltip its row', async () => {
  const el = host();
  const { seen, traced } = loupePaints();
  const chart = plot(el, { ...wide, marks: [traced(lineA())], use: [tooltip(X_TIP), loupe()] });
  hover(el, 300, 200);
  await loupeDrawn(el);
  seen.length = 0;
  chart.update({
    marks: [traced(lineA()), traced(line({ x: [0, 10], y: [0.5, 0.5], color: BLUE, label: 'N' }))],
  });
  await nextFrame();
  expect(seen.map(([label]) => label)).toContain('N');
  expect(tipLines(el)).toContain('N: 0.50');
  expect([shows(tipBoxOf(el)), shows(loupeOf(el))]).toEqual([true, true]);
});

/** A flat red line the loupe prepares ms.at slower, and when the loupe painted it. */
const slowed = (ms: { at: number }, k = line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 4 })) => {
  const painted: number[] = [];
  const mark = {
    ...k,
    prepare: (v: View, p?: Mark) => {
      if (!v.aside) return k.prepare(v, p);
      for (const end = performance.now() + ms.at; performance.now() < end;);
      const r = k.prepare(v, p);
      return {
        ...r,
        paint: ((...a: Parameters<Prepared['paint']>) => (
          painted.push(performance.now()),
          r.paint(...a)
        )) as Prepared['paint'],
      };
    },
  } as Mark;
  return { painted, mark };
};
const rest = (ms: number) => new Promise(r => setTimeout(r, ms));

test('a loupe redraw over a frame blanks the canvas while the pointer moves, keeping the box, and draws 100 ms after the last move', async () => {
  const el = host();
  const ms = { at: 30 };
  const { painted, mark } = slowed(ms);
  plot(el, { ...roomy(frame), marks: [mark], use: [loupe({ size: [80, 40] })] });
  hover(el, 30, 50);
  await nextFrame();
  // The first redraw is in its frame: nothing has been measured yet.
  expect(painted.length).toBe(1);
  expect(outlineOf(el)!.plotted.style.display).toBe('');
  const nth = loupeNth(el);
  const canvas = loupeOf(el)!.querySelector('canvas')!;
  const size = [canvas.width, canvas.height];
  const caption = loupeOf(el)!.textContent;
  expect(reddish(pixel(el, 40, 20, nth))).toBe(true);
  let last = 0;
  for (const x of [40, 50, 60]) {
    hover(el, x, 50);
    last = performance.now();
    expect(reddish(pixel(el, 40, 20, nth))).toBe(false);
    await rest(30);
  }
  expect(painted.length).toBe(1);
  expect([shows(loupeOf(el)), canvas.width, canvas.height]).toEqual([true, ...size]);
  expect(loupeOf(el)!.textContent).not.toBe(caption);
  // The outline on the chart goes with the marks: it would show the window last drawn.
  const { plotted } = outlineOf(el)!;
  expect(plotted.style.display).toBe('none');
  await expect.poll(() => painted.length).toBe(2);
  expect(plotted.style.display).toBe('');
  expect(painted[1]! - last).toBeGreaterThanOrEqual(100);
  expect(reddish(pixel(el, 40, 20, nth))).toBe(true);
  // That redraw was slow too; once one is fast, the next move draws in its frame again.
  ms.at = 0;
  hover(el, 50, 50);
  await expect.poll(() => painted.length).toBe(3);
  hover(el, 40, 50);
  expect(reddish(pixel(el, 40, 20, nth))).toBe(true);
  await nextFrame();
  expect(painted.length).toBe(4);
});

test("a slow loupe over lying bars blanks the group's values with the canvas while the pointer moves to another group, and writes the new group's once it rests", async () => {
  const el = host();
  const ms = { at: 30 };
  let chart!: Internals;
  const spec = barChart.spec({
    data: [
      { c: 'a', v: 11 },
      { c: 'b', v: 22 },
    ],
    x: 'c',
    y: 'v',
    horizontal: true,
    width: 400,
    height: 300,
    xAxis: { domain: [0, 40] },
  });
  // An empty line the loupe prepares slowly makes each of its redraws slow.
  const { painted, mark } = slowed(ms, line({ x: [], y: [], color: RED }));
  plot(el, {
    ...spec,
    marks: [...spec.marks, mark],
    use: [...spec.use!, loupe({ mode: 'nearest' }), grab(c => (chart = c))],
  });
  const shown = () =>
    [...loupeOf(el)!.querySelectorAll('div')]
      .filter(d => d.style.textAlign === 'center' && d.checkVisibility())
      .map(d => d.textContent);
  hover(el, chart.xPx(5), chart.yPx(0));
  await nextFrame();
  expect(shown()).toEqual(['11']);
  for (const x of [5, 6, 7]) {
    hover(el, chart.xPx(x), chart.yPx(1));
    expect(shown()).toEqual([]);
    await rest(30);
  }
  await expect.poll(() => painted.length).toBe(2);
  expect(shown()).toEqual(['22']);
  el.remove();
});

test('a slow loupe keeps its deadline while updates reread a pointer at rest, then draws each update without blanking', async () => {
  const el = host();
  const { painted, mark } = slowed({ at: 30 });
  const chart = plot(el, { ...roomy(frame), marks: [mark], use: [loupe({ size: [80, 40] })] });
  hover(el, 30, 50);
  await nextFrame();
  hover(el, 40, 50);
  const last = performance.now();
  for (let i = 0; i < 5; i++) {
    await rest(50);
    chart.update({ marks: [mark] });
    if (painted.length > 1) expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
  }
  expect(painted[1]! - last).toBeGreaterThanOrEqual(100);
  await nextFrame();
  expect(painted.length).toBeGreaterThan(2);
  expect(outlineOf(el)!.plotted.style.display).toBe('');
  expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
});

const slid = (i: number): Partial<Options> => ({
  x: { domain: [-i / 50, 10 + i / 50], label: '' },
  y: { domain: [0, 1 + i / 10], label: '' },
});
test.each(
  (
    [
      'the mouse at rest',
      'a pinned point',
      'a point the keys chose',
      'a point a link heard',
      "the app's pointer",
    ] as const
  ).flatMap(how => (['x', 'nearest'] as const).map(mode => [how, mode] as const)),
)(
  'a slow loupe on %s in mode %s is blanked only by the mouse moving on the chart, never by the keys, a link, the app or an update',
  async (how, mode) => {
    const el = host();
    // A row at every 10 px, for the nearest to find; the keys step a mark with a label.
    const xs = Array.from({ length: 11 }, (_, i) => i);
    const ys = xs.map(() => 0.5);
    const made = () =>
      mode === 'x'
        ? line({ x: xs, y: ys, color: RED, width: 4, label: 'S' })
        : dots({ x: xs, y: ys, r: xs.map(() => 3), color: RED, label: 'S' });
    const { painted, mark } = slowed({ at: 30 }, made());
    const link = sync();
    const sender = host();
    const heard = how === 'a point a link heard';
    if (heard) plot(sender, { ...frame, marks: [made()], use: [linked(link, { mode })] });
    const chart = plot(el, {
      ...roomy(frame),
      marks: [mark],
      use: [
        loupe({ size: [80, 40], mode }),
        ...(how === 'a point the keys chose' ? [a11y(mode === 'x' ? X_TIP : NEAR_TIP)] : []),
        ...(heard ? [linked(link, { mode })] : []),
      ],
    });
    const red = () => reddish(pixel(el, 40, 20, loupeNth(el)));
    const mouse = how === 'the mouse at rest' || how === 'a pinned point';
    // Rows off the plot's edges, where the window would stop off centre.
    const steps = ['{Home}{ArrowRight}', '{ArrowRight}', '{ArrowRight}'];
    const move = async (x: number) => {
      if (how === 'a point the keys chose') await keys(steps.shift()!);
      else if (how === "the app's pointer") chart.update({ pointer: { x: x / 10, y: 0.5 } });
      else hover(heard ? sender : el, x, 50);
    };
    if (how === 'a point the keys chose') groupOf(el).focus();
    await move(30);
    // The keys draw Home and the step after it.
    await expect.poll(() => painted.length).toBeGreaterThan(0);
    await nextFrame();
    const n = painted.length;
    await move(40);
    expect(red()).toBe(!mouse);
    if (how === 'a pinned point') click(el, 40, 50);
    await expect.poll(() => painted.length).toBe(n + 1);
    for (let i = 1; i <= 5; i++) {
      await rest(50);
      // An update of the view lets a pin go.
      chart.update(how === 'a pinned point' ? { pointer: undefined } : slid(i));
      expect(red()).toBe(true);
      // Not by the clock: another file's tests can stall this page's frames past the next update.
      await expect.poll(() => painted.length).toBe(n + 1 + i);
    }
    await nextFrame();
    expect(painted.length).toBe(n + 6);
    expect(outlineOf(el)!.plotted.style.display).toBe('');
    if (how === 'a pinned point') return;
    await move(60);
    expect(red()).toBe(!mouse);
    await expect.poll(() => painted.length).toBe(n + 7);
    expect(red()).toBe(true);
  },
);

test('a slow loupe under a still mouse is not blanked when an update shifts the chart on the page, and is by the mouse moving', async () => {
  const el = host();
  // Clear of the page's corner: Chromium on Linux sends the real mouse, resting there, a leave when the chart shifts from under it.
  el.style.marginLeft = '10px';
  const { painted, mark } = slowed({ at: 30 });
  const chart = plot(el, { ...roomy(frame), marks: [mark], use: [loupe({ size: [80, 40] })] });
  hover(el, 30, 50);
  await nextFrame();
  const root = hover(el, 40, 50);
  const { left, top } = root.getBoundingClientRect();
  await expect.poll(() => painted.length).toBe(2);
  for (let i = 1; i <= 5; i++) {
    await rest(50);
    el.style.marginLeft = `${10 + (i % 2) * 5}px`;
    chart.update(slid(i));
    expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
    await nextFrame();
    expect(painted.length).toBe(2 + i);
  }
  root.dispatchEvent(
    new PointerEvent('pointermove', { pointerType: 'mouse', clientX: left + 45, clientY: top + 50 }),
  );
  expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(false);
});

test('a slow loupe pinned to a point is not blanked by the pointer moving over the chart', async () => {
  const el = host();
  const { painted, mark } = slowed({ at: 30 });
  plot(el, { ...roomy(frame), marks: [mark], use: [loupe({ size: [80, 40] })] });
  hover(el, 30, 50);
  await nextFrame();
  hover(el, 40, 50);
  click(el, 40, 50);
  await expect.poll(() => painted.length).toBe(2);
  for (const x of [50, 60, 70]) {
    hover(el, x, 50);
    expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
    await nextFrame();
  }
  expect(outlineOf(el)!.plotted.style.display).toBe('');
});

test('a loupe redraw within a frame never blanks the canvas, and a slow one put off is dropped when the loupe hides', async () => {
  const el = host();
  const ms = { at: 0 };
  const { painted, mark } = slowed(ms);
  const chart = plot(el, { ...roomy(frame), marks: [mark], use: [loupe({ size: [80, 40] })] });
  const nth = () => loupeNth(el);
  for (const x of [30, 40, 50]) {
    hover(el, x, 50);
    if (x > 30) expect(reddish(pixel(el, 40, 20, nth()))).toBe(true);
    await nextFrame();
  }
  expect(painted.length).toBe(3);
  ms.at = 30;
  hover(el, 60, 50);
  await nextFrame();
  expect(painted.length).toBe(4);
  hover(el, 40, 50);
  expect(reddish(pixel(el, 40, 20, nth()))).toBe(false);
  hover(el, 300, 50);
  expect(shows(loupeOf(el))).toBe(false);
  await rest(150);
  expect(painted.length).toBe(4);
  // Shown again, the mouse's first point draws in its frame; its next move waits, and destroy() drops that.
  hover(el, 40, 50);
  await nextFrame();
  expect(painted.length).toBe(5);
  expect(reddish(pixel(el, 40, 20, nth()))).toBe(true);
  hover(el, 50, 50);
  expect(reddish(pixel(el, 40, 20, nth()))).toBe(false);
  chart.destroy();
  await rest(150);
  expect(painted.length).toBe(5);
});

const rows = Array.from({ length: 11 }, (_, i) => i);
/** Slow marks made fresh for each update, and how many times the loupe painted any of them. */
const fresh = (make: (i: number) => Mark) => {
  const painted: number[][] = [];
  return {
    made: (i: number) => {
      const s = slowed({ at: 30 }, make(i));
      painted.push(s.painted);
      return s.mark;
    },
    count: () => painted.reduce((n, p) => n + p.length, 0),
  };
};

test('a slow loupe on the app pointer in mode nearest draws each update that replaces its unkeyed dots, never blanking', async () => {
  const el = host();
  const { made, count } = fresh(i =>
    dots({ x: rows, y: rows.map(x => (x === 8 ? i / 10 : 0.5)), r: rows.map(() => 3), color: RED }),
  );
  const chart = plot(el, {
    ...roomy(frame),
    marks: [made(0)],
    pointer: { x: 5, y: 0.5 },
    use: [loupe({ size: [80, 40], mode: 'nearest' })],
  });
  await expect.poll(() => count()).toBe(1);
  for (let i = 1; i <= 5; i++) {
    await rest(50);
    chart.update({ marks: [made(i)] });
    expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
    await nextFrame();
    expect(count()).toBe(i + 1);
  }
  expect(outlineOf(el)!.plotted.style.display).toBe('');
});

test('a slow loupe on a keyed row the keys chose draws each update that moves the row in x, never blanking', async () => {
  const el = host();
  const { made, count } = fresh(i =>
    line({
      key: 'k',
      x: rows.map(x => x + i / 10),
      y: rows.map(() => 0.5),
      color: RED,
      width: 4,
      label: 'S',
    }),
  );
  const chart = plot(el, {
    ...roomy(frame),
    marks: [made(0)],
    use: [loupe({ size: [80, 40] }), a11y(X_TIP)],
  });
  groupOf(el).focus();
  await keys('{Home}{ArrowRight}{ArrowRight}{ArrowRight}');
  await expect.poll(() => count()).toBeGreaterThan(0);
  await nextFrame();
  const n = count();
  for (let i = 1; i <= 5; i++) {
    await rest(50);
    chart.update({ marks: [made(i)] });
    expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
    await nextFrame();
    expect(count()).toBe(n + i);
  }
  expect(outlineOf(el)!.plotted.style.display).toBe('');
});

test('a slow loupe waiting for the mouse to rest draws in the next frame once the keys take over', async () => {
  const el = host();
  const { painted, mark } = slowed(
    { at: 30 },
    line({ x: rows, y: rows.map(() => 0.5), color: RED, width: 4, label: 'S' }),
  );
  plot(el, { ...roomy(frame), marks: [mark], use: [loupe({ size: [80, 40] }), a11y(X_TIP)] });
  hover(el, 30, 50);
  await nextFrame();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  hover(el, 40, 50);
  expect(vi.getTimerCount()).toBe(1);
  expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(false);
  groupOf(el).focus();
  await keys('{Home}{ArrowRight}{ArrowRight}{ArrowRight}');
  expect(vi.getTimerCount()).toBe(0);
  await nextFrame();
  expect(painted.length).toBeGreaterThan(1);
  expect(reddish(pixel(el, 40, 20, loupeNth(el)))).toBe(true);
  expect(outlineOf(el)!.plotted.style.display).toBe('');
});

test('the keys and a linked chart move the tooltip and the loupe together', async () => {
  const el = host();
  plot(el, { ...wide, marks: [lineA()], use: [tooltip(X_TIP), loupe(), a11y(X_TIP)] });
  groupOf(el).focus();
  await keys('{End}');
  let { tip, lens } = await pairOf(el);
  expect([shows(tip), shows(lens), loupeBits(el).caption!.textContent]).toEqual([true, true, 'x=10']);
  const link = sync();
  const sender = host();
  plot(sender, { ...wide, marks: [lineA()], use: [linked(link)] });
  const receiver = host();
  plot(receiver, { ...wide, marks: [lineA()], use: [linked(link), tooltip(X_TIP), loupe()] });
  hover(sender, 300, 200);
  ({ tip, lens } = await pairOf(receiver));
  expect([shows(tip), shows(lens), loupeBits(receiver).caption!.textContent]).toEqual([true, true, 'x=5']);
  sender.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  ({ tip, lens } = await pairOf(receiver));
  expect([shows(tip), shows(lens)]).toEqual([false, false]);
});

test.each([
  ['beside the tooltip', undefined],
  ['in a corner', 'bottom-left'],
] as const)(
  'under animate() the loupe %s fades in and out with the tooltip, and shows and hides at once under reduced motion',
  async (_, corner) => {
    for (const reduced of [false, true]) {
      if (reduced)
        vi.spyOn(window, 'matchMedia').mockImplementation(
          q => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }) as never,
        );
      const el = host();
      plot(el, {
        ...wide,
        marks: [lineA()],
        use: [tooltip(X_TIP), loupe({ place: corner }), animate({ duration: 600 })],
      });
      hover(el, 100, 200);
      const faded = loupeOf(el)!.parentElement!;
      const tip = tipBoxOf(el)!;
      const fading = corner ? [faded, tip] : [faded];
      expect(fading.map(e => e.style.opacity)).toEqual(fading.map(() => (reduced ? '' : '0')));
      await twoFrames();
      expect(fading.map(e => e.style.opacity)).toEqual(fading.map(() => (reduced ? '' : '1')));
      el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
      expect([shows(tip), shows(loupeOf(el))]).toEqual([false, false]);
      if (!reduced) expect(fading.map(e => e.style.display)).not.toContain('none');
      await expect.poll(() => fading.map(e => e.style.display)).toEqual(fading.map(() => 'none'));
      expect(fading.map(e => [e.style.opacity, e.style.visibility])).toEqual(fading.map(() => ['', '']));
      vi.restoreAllMocks();
      el.remove();
    }
  },
);

test("without a loupe the tooltip's box sits in the chart as on 0.16.0, placed by its transform", () => {
  const el = host();
  plot(el, { ...wide, marks: [lineA()], use: [tooltip(X_TIP)] });
  hover(el, 100, 200);
  const tip = tipBoxOf(el)!;
  const probe = document.createElement('div');
  probe.style.transform = 'translate(clamp(0px, 112px, 600px - 100%), clamp(0px, 12px, 400px - 100%))';
  expect([tip.parentElement, tip.style.transform, tip.style.position]).toEqual([
    el.firstElementChild,
    probe.style.transform,
    'absolute',
  ]);
  expect([...el.querySelectorAll('div')].some(d => d.style.zIndex === '98')).toBe(false);
});

test('fonts(): bold twelve-digit y ticks are measured in bold, written in bold, and fit their margin', () => {
  const measure = vi.spyOn(CanvasRenderingContext2D.prototype, 'measureText');
  onTestFinished(() => measure.mockRestore());
  const el = inFamily(UI);
  const onLayout = vi.fn();
  plot(el, {
    ...NUMBERS,
    y: { domain: [0, 200_000_000_000], label: '' },
    use: [fonts({ tick: { weight: 'bold' } }), onLayoutOf(onLayout)],
  });
  const { left } = sidesOf(el, lastLaid(onLayout));
  const labels = left.map(e => e.textContent!);
  expect(labels).toContain('200000000000');
  for (const e of left) expect(getComputedStyle(e).fontWeight).toBe('700');
  expect(measure.mock.calls.some(([s]) => s === '200000000000')).toBe(true);
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(Math.max(...labels.map(s => inFace('700 ', s)))));
});

test('fonts(): a larger tick size grows the bottom margin and the room each x tick takes', () => {
  const laid = (tick?: { size: number }) => {
    const el = inFamily(UI);
    const onLayout = vi.fn();
    plot(el, {
      ...NUMBERS,
      x: { domain: [0, 1000], label: '' },
      y: { domain: [0, 1], label: '' },
      use: [fonts(tick && { tick }), onLayoutOf(onLayout)],
    });
    const layout = lastLaid(onLayout);
    const { below } = sidesOf(el, layout);
    return { bottom: layout.margin.bottom, ticks: below.length, size: getComputedStyle(below[0]!).fontSize };
  };
  const plain = laid();
  const big = laid({ size: 30 });
  expect(plain).toMatchObject({ bottom: 26, size: '12px' });
  expect(big).toMatchObject({ bottom: 10 + Math.ceil((16 * 30) / 12), size: '30px' });
  expect(big.ticks).toBeLessThan(plain.ticks);
});

test('fonts(): an axis title at 500 italic has that style, and its size moves the margins it takes', () => {
  const laid = (axisTitle?: object) => {
    const el = inFamily(UI);
    const onLayout = vi.fn();
    plot(el, {
      ...NUMBERS,
      x: { domain: [0, 1], label: 'across' },
      y: { domain: [0, 1], label: 'up' },
      use: [fonts(axisTitle && { axisTitle }), onLayoutOf(onLayout)],
    });
    const title = textLeaves(el).find(e => e.textContent === 'up')!;
    const { fontWeight, fontStyle, fontSize } = getComputedStyle(title);
    return { margin: lastLaid(onLayout).margin, style: [fontWeight, fontStyle, fontSize] };
  };
  const plain = laid();
  const titled = laid({ weight: 500, style: 'italic', size: 18 });
  expect(plain.style).toEqual(['400', 'normal', '12px']);
  expect(titled.style).toEqual(['500', 'italic', '18px']);
  const grown = (16 * 18) / 12 - 16;
  expect(titled.margin.left).toBeCloseTo(plain.margin.left + grown, 6);
  expect(titled.margin.bottom).toBeCloseTo(plain.margin.bottom + grown, 6);
});

test('fonts(): a web font that loads late measures the tick font again', async () => {
  const value = 'eight chars';
  const { name, face } = await wideCentre(value);
  const el = inFamily(`${name}, monospace`);
  const onLayout = vi.fn();
  plot(el, {
    ...NUMBERS,
    y: band({ label: '', categories: [value] }),
    use: [fonts({ tick: { weight: 700 } }), onLayoutOf(onLayout)],
  });
  const before = leftOf(onLayout);
  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
});

/** A mark with one label 'a' in its own family. */
const labelIn = (font: string): Mark => ({
  type: 'family',
  key: 'f',
  color: RED,
  options: { font },
  points: 0,
  channels: { x: [], y: [] },
  places: [],
  prepare: ({ dpr }) => ({ paint() {}, labels: [{ x: 50 * dpr, y: 50 * dpr, text: 'a', font }], annotate }),
});

test('fonts(): a role font more than 64 variants of the base font old is still measured again once a web font has loaded', async () => {
  const value = 'eight chars';
  const { name, face } = await wideCentre(value);
  const el = inFamily(`${name}, monospace`);
  const onLayout = vi.fn();
  const chart = plot(el, {
    ...NUMBERS,
    y: band({ label: '', categories: [value] }),
    marks: [labelIn('serif')],
    use: [fonts({ tick: { weight: 700 } }), onLayoutOf(onLayout)],
  });
  const before = leftOf(onLayout);
  for (let i = 0; i <= 64; i++) chart.update({ marks: [labelIn(`serif${i}, serif`)] });
  expect(leftOf(onLayout)).toBe(before);
  expect(face.status).toBe('loading');
  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
});

test('fonts(): a tick font measured before a face starts loading, and let go of as a variant, is measured again when it loads, though another font measured meanwhile', async () => {
  const value = 'eight chars';
  const { name, face } = await wideCentre(value);
  document.fonts.delete(face);
  await document.fonts.ready;
  expect(document.fonts.status).toBe('loaded');
  const el = inFamily(`${name}, monospace`);
  const onLayout = vi.fn();
  const chart = plot(el, {
    ...NUMBERS,
    y: band({ label: '', categories: [value] }),
    use: [fonts({ tick: { weight: 700 } }), onLayoutOf(onLayout)],
  });
  const before = leftOf(onLayout);
  expect(before).toBe(14 + Math.ceil(measured('monospace', value, 12, document, '700 ')));
  for (let i = 0; i <= 64; i++) chart.update({ marks: [labelIn(`serif${i}, serif`)] });
  await Promise.resolve();
  document.fonts.add(face);
  const loading = face.load();
  expect(document.fonts.status).toBe('loading');
  chart.update({ marks: [rule({ x: 0.5, color: RED, text: 'note' })] });
  expect(leftOf(onLayout)).toBe(before);
  await loading;
  await document.fonts.ready;
  await nextFrame();
  expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
});

test("a feature's own Font, which cannot measure again, leaves the fonts the chart holds measured again and the chart laid out again once a web font has loaded", async () => {
  const value = 'eight chars';
  const { name, face } = await wideCentre(value);
  const el = inFamily(`${name}, monospace`);
  const onLayout = vi.fn();
  let own: Font | undefined;
  const wrapped: Feature = chart => {
    chart.typeset((_, font) => {
      own = {
        family: font.family,
        size: font.size,
        css: font.css,
        exact: font.exact,
        width: s => font.width(s),
        in: (...a) => font.in(...a),
      };
      return { tick: own };
    });
    return { destroy() {} };
  };
  plot(el, { ...NUMBERS, y: band({ label: '', categories: [value] }), use: [wrapped, onLayoutOf(onLayout)] });
  expect(own && 'remeasure' in own).toBe(false);
  const before = leftOf(onLayout);
  expect(face.status).toBe('loading');
  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
});

test('fonts(): one load measures the widths the chart holds again in one pass, however many updates measured new strings during it', async () => {
  const value = 'eight chars';
  const remeasured = async (texts: string[]) => {
    const { name, face } = await wideCentre(value);
    const el = inFamily(`${name}, monospace`);
    const onLayout = vi.fn();
    const chart = plot(el, {
      ...NUMBERS,
      y: band({ label: '', categories: [value] }),
      use: [fonts({ tick: { weight: 700 } }), onLayoutOf(onLayout)],
    });
    const before = leftOf(onLayout);
    for (const text of texts) {
      chart.update({ marks: [rule({ x: 0.5, color: RED, text })] });
      await Promise.resolve();
    }
    expect(face.status).toBe('loading');
    const measuring = vi.spyOn(CanvasRenderingContext2D.prototype, 'measureText');
    try {
      await face.loaded;
      await document.fonts.ready;
      await nextFrame();
      expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
      return [value, 'three'].map(s => measuring.mock.calls.filter(([m]) => m === s).length);
    } finally {
      measuring.mockRestore();
    }
  };
  const once = await remeasured(['three']);
  expect(once[0]).toBeGreaterThan(0);
  expect(await remeasured(['one', 'two', 'three'])).toEqual(once);
});

test('a face that loads after one load has ended, in the family update() reads while it loads, measures the chart again', async () => {
  const value = 'eight chars';
  const first = await wideCentre(value);
  const el = inFamily(`${first.name}, monospace`);
  const onLayout = vi.fn();
  const chart = plot(el, {
    ...NUMBERS,
    y: band({ label: '', categories: [value] }),
    use: [onLayoutOf(onLayout)],
  });
  const before = leftOf(onLayout);
  await first.face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
  const second = await wideCentre(value);
  el.style.fontFamily = `${second.name}, monospace`;
  chart.update({ theme: { ...light } });
  expect(leftOf(onLayout)).toBe(before);
  expect(second.face.status).toBe('loading');
  await second.face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
});

test("a face update() asks for in an app's own earlier reaction to fonts.ready measures the chart again when it loads", async () => {
  const value = 'eight chars';
  const first = await wideCentre(value);
  const second = await wideCentre(value);
  const el = inFamily(`${first.name}, monospace`);
  const onLayout = vi.fn();
  const chart = plot(el, {
    ...NUMBERS,
    y: band({ label: '', categories: [value] }),
    use: [onLayoutOf(onLayout)],
  });
  const before = leftOf(onLayout);
  expect(first.face.status).toBe('loading');
  const reacted = document.fonts.ready.then(() => {
    el.style.fontFamily = `${second.name}, monospace`;
    chart.update({ theme: { ...light } });
    expect(second.face.status).toBe('loading');
  });
  await reacted;
  await second.face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(leftOf(onLayout)).toBeGreaterThan(before + 10);
});

test('fonts(): the variables alone style the chart, and an option wins over them', () => {
  const css =
    '--swiftplot-tick-font-weight: 700; --swiftplot-axis-title-font-style: italic; --swiftplot-font-weight: 300';
  const styled = (options?: FontOptions) => {
    const el = inFamily(UI, css);
    plot(el, { ...NUMBERS, y: { domain: [0, 1], label: 'up' }, use: [fonts(options)] });
    const tick = getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!);
    const title = getComputedStyle(textLeaves(el).find(e => e.textContent === 'up')!);
    return [
      tick.fontWeight,
      title.fontWeight,
      title.fontStyle,
      getComputedStyle(el.firstElementChild!).fontWeight,
    ];
  };
  expect(styled()).toEqual(['700', '300', 'italic', '300']);
  expect(styled({ weight: 600, tick: { weight: 500 }, axisTitle: { style: 'normal' } })).toEqual([
    '500',
    '600',
    'normal',
    '600',
  ]);
});

test('without fonts() the font variables but --swiftplot-font-size do nothing on plot()', () => {
  const el = inFamily(
    UI,
    '--swiftplot-font-weight: 700; --swiftplot-font-style: italic; --swiftplot-tick-font-weight: 700; --swiftplot-tick-font-size: 20px; --swiftplot-font-size: 14px',
  );
  plot(el, { ...NUMBERS, y: { domain: [0, 1], label: '' } });
  const tick = getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!);
  expect([tick.fontWeight, tick.fontStyle, tick.fontSize]).toEqual(['400', 'normal', '14px']);
});

test('fonts(): a font variable that is not a value its option takes warns once and is ignored', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  onTestFinished(() => warn.mockRestore());
  const css =
    '--swiftplot-tick-font-size: 1.5em; --swiftplot-tick-font-weight: heavy; --swiftplot-tick-font-style: oblique; --swiftplot-font-weight: 0';
  const tick = () => {
    const el = inFamily(UI, css);
    plot(el, { ...NUMBERS, y: { domain: [0, 1], label: '' }, use: [fonts()] });
    const s = getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!);
    return [s.fontSize, s.fontWeight, s.fontStyle];
  };
  expect(tick()).toEqual(['12px', '400', 'normal']);
  expect(tick()).toEqual(['12px', '400', 'normal']);
  expect(warn).toHaveBeenCalledTimes(4);
  expect(warn.mock.calls.map(c => String(c[0]).split('"')[0])).toEqual([
    'swiftplot: --swiftplot-font-weight ',
    'swiftplot: --swiftplot-tick-font-weight ',
    'swiftplot: --swiftplot-tick-font-size ',
    'swiftplot: --swiftplot-tick-font-style ',
  ]);
});

test('fonts(): an equal theme lays out nothing; a role variable alone changed is read again on update({ theme })', () => {
  let prepares = 0;
  const counted: Mark = {
    type: 'counted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => (prepares++, { paint() {} }),
  };
  const el = inFamily(UI);
  const chart = plot(el, {
    ...NUMBERS,
    y: { domain: [0, 1], label: '' },
    marks: [counted],
    use: [fonts({ size: 14 })],
  });
  expect(prepares).toBe(1);
  chart.update({ theme: { ...light } });
  expect(prepares).toBe(1);
  const tick = () => getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!).fontWeight;
  expect(tick()).toBe('400');
  el.style.setProperty('--swiftplot-tick-font-weight', '700');
  chart.update({ theme: { ...light } });
  expect(prepares).toBe(2);
  expect(tick()).toBe('700');
});
