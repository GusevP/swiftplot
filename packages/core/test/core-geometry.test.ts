import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import {
  animate,
  annotate,
  arcs,
  area,
  band,
  bare,
  gradient,
  bar,
  box,
  candlestick,
  dots,
  errorBars,
  fonts,
  heatmap,
  hoverFocus,
  lastDot,
  legend,
  light,
  line,
  log,
  loupe,
  monotoneX,
  nearestOnLine,
  noHit,
  onClick as onClickOf,
  onHover as onHoverOf,
  onLayout as onLayoutOf,
  plot,
  radar,
  rule,
  sequential,
  table,
  ticks,
  time,
  toBlob,
  tooltip,
  treemap,
  whenSettled,
  zone,
} from '../src/index.js';
import type {
  ArcsOptions,
  Axis,
  BarOptions,
  Chart,
  Col,
  Feature,
  Font,
  FontOptions,
  HeatmapOptions,
  Hover,
  Internals,
  Label,
  Layout,
  Mark,
  Options,
} from '../src/index.js';
import type { DotShape } from '../src/types.js';
import { geometry, geometryOf, type Geometry, type GeometryItem } from '../src/geometry.js';
import { estimated, fontOf } from '../src/text.js';
import { barChart, pieChart } from '../src/charts/index.js';
import {
  host,
  pixel,
  snapshot,
  hover,
  click,
  nextFrame,
  tipOf,
  shows,
  decode,
  tipRowsOf,
  reddish,
  bluish,
  loupeBox as loupeOf,
  loupeBits,
} from './helpers.js';
import {
  BLUE,
  BLUE_PIXEL,
  GREEN,
  NUMBERS,
  RED,
  RED_PIXEL,
  UI,
  X_TIP,
  atDensity,
  barLabels,
  boxIn,
  drift,
  fakeClock,
  flat,
  frame,
  grab,
  inBox,
  inFace,
  inFamily,
  inky,
  labelsOf,
  lastLaid,
  leftOf,
  lineA,
  losing,
  magnified,
  padded,
  pairOf,
  pie,
  pile,
  sameImage,
  sidesOf,
  textLeaves,
  twigs,
  wide,
  wideLabel,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

test('fonts(): a role that resets the chart-wide font is drawn and measured at its own, and takes the base again when set() drops it', () => {
  const el = inFamily(UI);
  const onLayout = vi.fn();
  const f = fonts({
    weight: 700,
    size: 16,
    style: 'italic',
    tick: { weight: 400, size: 12, style: 'normal' },
  });
  plot(el, { ...NUMBERS, y: { domain: [0, 1000], label: 'up' }, use: [f, onLayoutOf(onLayout)] });
  const styleOf = (t: string) => {
    const s = getComputedStyle(textLeaves(el).find(e => e.textContent === t)!);
    return [s.fontWeight, s.fontSize, s.fontStyle];
  };
  expect(styleOf('1000')).toEqual(['400', '12px', 'normal']);
  expect(styleOf('up')).toEqual(['700', '16px', 'italic']);
  const s = 16 / 12;
  expect(leftOf(onLayout)).toBeCloseTo(14 * s + Math.ceil(4 * 7) + 16 * s + 4 * s, 6);
  f.set({ weight: 700, size: 16, style: 'italic' });
  expect(styleOf('1000')).toEqual(['700', '16px', 'italic']);
  expect(leftOf(onLayout)).toBeCloseTo(
    14 * s + Math.ceil(inFace('italic 700 ', '1000', 16)) + 16 * s + 4 * s,
    6,
  );
});

test("fonts(): 'bold' ticks under a chart-wide 700 leave the tick slot empty and are measured in the bold base", () => {
  let internals!: Internals;
  const el = inFamily(UI);
  const onLayout = vi.fn();
  plot(el, {
    ...NUMBERS,
    y: { domain: [0, 200_000_000_000], label: '' },
    use: [fonts({ weight: 700, tick: { weight: 'bold' } }), onLayoutOf(onLayout), grab(c => (internals = c))],
  });
  expect(internals.font('tick')).toBe(internals.font());
  expect(internals.font().exact).toBe(true);
  const labels = sidesOf(el, lastLaid(onLayout)).left.map(e => e.textContent!);
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(Math.max(...labels.map(s => inFace('700 ', s)))));
});

test.each([
  ['weight 400', { weight: 400 }],
  ["'normal' on the chart and the ticks", { weight: 'normal', style: 'normal', tick: { weight: 'normal' } }],
  ['a tick size alone', { tick: { size: 10 } }],
  ['a chart-wide size alone', { size: 14 }],
] as const)('fonts() with %s keeps the estimate: plain numbers measure nothing', (_, options) => {
  const measure = vi.spyOn(CanvasRenderingContext2D.prototype, 'measureText');
  onTestFinished(() => measure.mockRestore());
  plot(inFamily(UI), {
    ...NUMBERS,
    y: { domain: [0, 1000], label: '' },
    use: [fonts(options as FontOptions)],
  });
  expect(measure).not.toHaveBeenCalled();
});

test('fonts(): a time axis with no format measures in a tick font that says so, and bold month names do not overlap', () => {
  const axis = time({ label: '', domain: [Date.UTC(2024, 0, 1), Date.UTC(2024, 11, 1)] });
  const wide = (exact: boolean): Font => ({
    family: UI,
    size: 12,
    css: '',
    exact,
    width: () => 290,
    in: () => wide(exact),
  });
  const ticks = (exact: boolean) =>
    axis.scale!(axis, () => [0, 1], { length: 600, horizontal: true, font: wide(exact) }).ticks.length;
  expect(ticks(true)).toBeLessThan(ticks(false));

  const el = inFamily(UI);
  const onLayout = vi.fn();
  plot(el, {
    ...NUMBERS,
    width: 360,
    x: axis,
    y: { domain: [0, 1], label: '' },
    use: [fonts({ tick: { weight: 900, size: 16 } }), onLayoutOf(onLayout)],
  });
  const below = sidesOf(el, lastLaid(onLayout)).below;
  expect(below.length).toBeGreaterThan(1);
  expect(below.map(e => getComputedStyle(e).fontWeight)).toEqual(below.map(() => '900'));
  expect(below.map(e => e.textContent)).toContain('Apr');
  const boxes = below.map(e => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
  for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.left).toBeGreaterThanOrEqual(boxes[i - 1]!.right);
});

test('fonts(): a rotated x tick in a bold font takes the room its bold width needs and stays inside the chart', () => {
  const el = inFamily(UI);
  const onLayout = vi.fn();
  const categories = ['a long category', 'b'];
  let internals!: Internals;
  plot(el, {
    ...NUMBERS,
    x: { ...band({ label: '', categories }), rotate: 45 },
    y: { domain: [0, 1], label: '' },
    use: [fonts({ tick: { weight: 700, size: 16 } }), onLayoutOf(onLayout), grab(c => (internals = c))],
  });
  const { margin } = lastLaid(onLayout);
  const line = (16 * 16) / 12;
  const wide = Math.max(...categories.map(c => inFace('700 ', c, 16)));
  expect(margin.bottom).toBeCloseTo(
    10 + Math.max(line, Math.ceil(wide * Math.SQRT1_2 + line * Math.SQRT1_2)),
    6,
  );
  const at = el.firstElementChild!.getBoundingClientRect();
  const label = textLeaves(el).find(e => e.textContent === categories[0])!;
  expect(getComputedStyle(label).fontWeight).toBe('700');
  expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(at.bottom + 0.5);
  const { offsetLeft, offsetWidth: w } = label;
  const start = new DOMMatrix(getComputedStyle(label).transform).transformPoint({ x: -w / 2, y: 0 });
  const anchor = label.offsetParent!.getBoundingClientRect().left + offsetLeft + w / 2 + start.x;
  expect(anchor - at.left).toBeCloseTo(internals.xPx(0), 0);
});

test('fonts(): the top margin keeps a large upper y tick inside the chart, and an explicit one is kept', () => {
  const laid = (options: Partial<Options>) => {
    const el = inFamily(UI);
    const onLayout = vi.fn();
    plot(el, {
      ...NUMBERS,
      y: { domain: [0, 1], label: '' },
      ...options,
      use: [fonts({ tick: { size: 36 } }), onLayoutOf(onLayout)],
    });
    const at = el.firstElementChild!.getBoundingClientRect();
    const one = sidesOf(el, lastLaid(onLayout)).left.find(e => e.textContent === '1');
    return { top: lastLaid(onLayout).margin.top, room: one && one.getBoundingClientRect().top - at.top };
  };
  const shown = laid({});
  expect(shown.top).toBe(24);
  expect(shown.room).toBeGreaterThanOrEqual(-0.5);
  expect(laid({ margin: { top: 5 } as Options['margin'] }).top).toBe(5);
  expect(laid({ y: { domain: [0, 1], label: '' }, y2: { domain: [0, 1], label: '' } }).top).toBe(24);
});

test('fonts(): the room an upright bar label takes above the plot follows its own size, not the ticks', () => {
  const top = (size: number, text?: () => string) => {
    const onLayout = vi.fn();
    plot(inFamily(UI), {
      ...NUMBERS,
      x: frame.x,
      y: { domain: [0, 1], label: '' },
      marks: [bar({ x1: [4], x2: [6], y: [1], color: RED, text })],
      use: [fonts({ tick: { size } }), onLayoutOf(onLayout)],
    });
    return lastLaid(onLayout).margin.top;
  };
  for (const size of [12, 36]) expect(top(size, () => '10') - top(size)).toBe(16);
  expect(top(12)).toBe(12);
  expect(top(36)).toBe(24);
});

test.each([
  ['a log y', { y: log({ domain: [1, 1_000_000], label: '' }) }, 'left'],
  ['a band y', { y: band({ label: '', categories: ['apple crumble', 'pear'] }) }, 'left'],
  ['a y2', { y: { domain: [0, 1], label: '' }, y2: { domain: [0, 200_000_000_000], label: '' } }, 'right'],
] as const)('fonts(): bold ticks on %s are written and measured in bold', (_, axes, side) => {
  const el = inFamily(UI);
  const onLayout = vi.fn();
  plot(el, { ...NUMBERS, ...axes, use: [fonts({ tick: { weight: 700 } }), onLayoutOf(onLayout)] } as Options);
  const layout = lastLaid(onLayout);
  const ticks = sidesOf(el, layout)[side];
  expect(ticks.length).toBeGreaterThan(1);
  for (const e of ticks) expect(getComputedStyle(e).fontWeight).toBe('700');
  expect(layout.margin[side]).toBe(
    14 + Math.ceil(Math.max(...ticks.map(e => inFace('700 ', e.textContent!)))),
  );
});

test('fonts(): a chart of no size takes its fonts, an update of its theme and set() without throwing', () => {
  const f = fonts({ tick: { weight: 700 } });
  const el = inFamily(UI);
  const chart = plot(el, { ...NUMBERS, width: 0, height: 0, y: { domain: [0, 1], label: '' }, use: [f] });
  expect(() => {
    chart.update({ theme: { ...light } });
    f.set({ weight: 600, axisTitle: { size: 20 } });
    chart.update({ width: 300, height: 200 });
  }).not.toThrow();
  expect(getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!).fontWeight).toBe('600');
});

test('fonts() checks its options when called and in set(), which keeps the fonts it had when it throws', () => {
  const wrong: [FontOptions, string][] = [
    [{ weight: 0 }, "fonts: weight takes a number from 1 to 1000, 'normal' or 'bold'"],
    [{ weight: 1001 }, "fonts: weight takes a number from 1 to 1000, 'normal' or 'bold'"],
    [{ weight: NaN }, "fonts: weight takes a number from 1 to 1000, 'normal' or 'bold'"],
    [{ weight: 'bolder' as never }, "fonts: weight takes a number from 1 to 1000, 'normal' or 'bold'"],
    [{ size: 0 }, 'fonts: size takes a positive number of px'],
    [{ size: Infinity }, 'fonts: size takes a positive number of px'],
    [{ size: '12px' as never }, 'fonts: size takes a positive number of px'],
    [{ style: 'oblique' as never }, "fonts: style takes 'normal' or 'italic'"],
    [{ tick: { size: -1 } }, 'fonts: tick.size takes a positive number of px'],
    [{ legend: 'bold' as never }, 'fonts: legend takes an object of weight, size and style'],
    [{ annotation: null as never }, 'fonts: annotation takes an object of weight, size and style'],
    [{ family: 'serif' } as never, 'fonts: family is not an option'],
    [{ dataLabel: { family: 'serif' } } as never, 'fonts: dataLabel.family is not an option'],
    [{ tick: { tick: {} } } as never, 'fonts: tick.tick is not an option'],
  ];
  for (const [options, message] of wrong) expect(() => fonts(options)).toThrow(message);
  expect(() => fonts({ weight: 1, size: 0.5, style: 'italic', tick: { weight: 1000 } })).not.toThrow();

  const f = fonts({ tick: { weight: 700 } });
  const el = inFamily(UI);
  plot(el, { ...NUMBERS, y: { domain: [0, 1], label: '' }, use: [f] });
  expect(() => f.set({ tick: { style: 'oblique' as never } })).toThrow(
    "fonts: tick.style takes 'normal' or 'italic'",
  );
  const tick = getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!);
  expect(tick.fontWeight).toBe('700');
  for (const none of [null, undefined]) {
    f.set({ tick: { weight: 700 } });
    f.set(none as never);
    expect(getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!).fontWeight).toBe('400');
  }
  expect(() => fonts(null as never)).not.toThrow();
});

test('fonts(): one feature in two charts is set in both, and set() after one is destroyed reaches the other', () => {
  const f = fonts();
  const [a, b] = [inFamily(UI), inFamily(UI)];
  const options: Options = { ...NUMBERS, y: { domain: [0, 1], label: '' }, use: [f] };
  const first = plot(a, options);
  plot(b, options);
  const weight = (el: HTMLElement) =>
    getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!).fontWeight;
  f.set({ tick: { weight: 700 } });
  expect([weight(a), weight(b)]).toEqual(['700', '700']);
  first.destroy();
  f.set({ tick: { weight: 300 } });
  expect(weight(b)).toBe('300');
});

/** The element written with this text, and its computed font. */
const written = (el: HTMLElement, text: string) => textLeaves(el).find(e => e.textContent === text)!;
const faceOfText = (el: HTMLElement, text: string) => {
  const s = getComputedStyle(written(el, text));
  return [s.fontWeight, s.fontSize, s.fontStyle];
};

test('fonts(): a bold 11 px value label is measured in its font, centred on its bar and inside the chart', () => {
  const el = inFamily(UI);
  plot(el, {
    ...frame,
    marks: [bar({ x1: [3], x2: [7], y: [0.5], color: RED, text: () => 'Wide label' })],
    use: [fonts({ dataLabel: { weight: 'bold', size: 11 } })],
  });
  expect(faceOfText(el, 'Wide label')).toEqual(['700', '11px', 'normal']);
  const [label] = barLabels(el);
  expect(label!.mid).toBe(50);
  const d = written(el, 'Wide label');
  expect(parseFloat(d.style.width)).toBeCloseTo(inFace('700 ', 'Wide label', 11), 3);
  expect(parseFloat(d.style.lineHeight)).toBeCloseTo((16 * 11) / 12, 3);
  const [box, at] = [d, el].map(e => e.getBoundingClientRect());
  expect(box!.left).toBeGreaterThanOrEqual(at!.left);
  expect(box!.right).toBeLessThanOrEqual(at!.right);
});

test("fonts(): a stack's total is written in the data label font", () => {
  const el = inFamily(UI);
  const member = (label: string, y: number) =>
    bar({ x: [5], y: [y], width: 4, stack: 's', color: RED, label, text: () => 'total' });
  plot(el, {
    ...frame,
    marks: [member('A', 0.3), member('B', 0.3)],
    use: [fonts({ dataLabel: { weight: 800 } })],
  });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['total']);
  expect(faceOfText(el, 'total')).toEqual(['800', '12px', 'normal']);
});

test('fonts(): rule and zone text is in the annotation font, measured in it', () => {
  const el = inFamily(UI);
  plot(el, {
    ...frame,
    width: 300,
    marks: [rule({ y: 0.5, color: RED, text: 'goal' }), zone({ x1: 1, x2: 4, color: BLUE, text: 'band' })],
    use: [fonts({ annotation: { style: 'italic', size: 14 } })],
  });
  for (const t of ['goal', 'band']) {
    expect(faceOfText(el, t)).toEqual(['400', '14px', 'italic']);
    expect(parseFloat(written(el, t).style.width)).toBeCloseTo(inFace('italic ', t, 14), 3);
  }
});

test('fonts(): the legend at 14 px is written in it and wraps where its measured width says', () => {
  const names = ['alpha one', 'beta two', 'gamma three'];
  const total = (size: number) =>
    names.reduce((sum, n) => sum + 16 + inFace('', n, size), 0) + 14 * (names.length - 1);
  const width = Math.round((total(12) + total(14)) / 2);
  expect(total(14) - total(12)).toBeGreaterThan(4);
  const rows = (options?: FontOptions) => {
    const el = inFamily(UI);
    plot(el, {
      ...frame,
      width,
      height: 200,
      margin: { left: 0, right: 0, bottom: 0 } as Options['margin'],
      marks: names.map((label, i) => line({ x: [0, 10], y: [i / 4, i / 4], color: RED, label })),
      use: [legend(), fonts(options)],
    });
    const items = names.map(n => written(el, n));
    return [
      new Set(items.map(e => e.getBoundingClientRect().top)).size,
      getComputedStyle(items[0]!).fontSize,
    ];
  };
  expect(rows()).toEqual([1, '12px']);
  expect(rows({ legend: { size: 14 } })).toEqual([2, '14px']);
});

test('fonts(): slices, treemap nodes, radar names and ring values are written in their roles', () => {
  const use = [fonts({ dataLabel: { weight: 700 }, tick: { style: 'italic' } })];
  const pieEl = inFamily(UI);
  plot(pieEl, { ...pie, marks: [arcs({ values: [1, 1], colors: [RED, BLUE], text: true })], use });
  expect(faceOfText(pieEl, '50%')).toEqual(['700', '12px', 'normal']);
  const treeEl = inFamily(UI);
  plot(treeEl, {
    ...pie,
    frame: 'blank',
    width: 200,
    height: 200,
    marks: [treemap({ ...twigs, colors: [RED, BLUE] })],
    use,
  });
  expect(faceOfText(treeEl, 'B')).toEqual(['700', '12px', 'normal']);
  const radarEl = inFamily(UI);
  plot(radarEl, {
    ...pie,
    width: 200,
    height: 200,
    marks: radar({ axes: ['A', 'B', 'C', 'D'], max: 1, series: [{ values: [1, 1, 1, 1], color: RED }] }),
    use,
  });
  expect(faceOfText(radarEl, 'A')).toEqual(['400', '12px', 'italic']);
  expect(faceOfText(radarEl, '1')).toEqual(['400', '12px', 'italic']);
});

const centred = (center: ArcsOptions['center'], css = '', use?: Options['use']) => {
  const el = inFamily(UI, css);
  plot(el, {
    ...pie,
    width: 300,
    height: 300,
    marks: [arcs({ values: [1, 1], colors: [RED, BLUE], inner: 0.6, center })],
    use,
  });
  return labelsOf(el).map(d => {
    const s = getComputedStyle(d);
    return [d.textContent, s.fontWeight, s.fontSize, s.fontStyle];
  });
};

test("a donut centre with no size of its own is 18 px over 12, an explicit size is the value's and two thirds of it the caption's", () => {
  const caption = { value: '7', caption: 'users' };
  expect(centred(caption)).toEqual([
    ['7', '400', '18px', 'normal'],
    ['users', '400', '12px', 'normal'],
  ]);
  expect(centred({ value: '7' })).toEqual([['7', '400', '12px', 'normal']]);
  expect(centred({ ...caption, font: { size: 30 } })).toEqual([
    ['7', '400', '30px', 'normal'],
    ['users', '400', '20px', 'normal'],
  ]);
  expect(centred({ value: '7', font: { size: 30 } })).toEqual([['7', '400', '30px', 'normal']]);
  const sized = '--swiftplot-pie-center-font-size: 12px';
  expect(centred(caption, sized, [fonts()])).toEqual([
    ['7', '400', '12px', 'normal'],
    ['users', '400', '8px', 'normal'],
  ]);
  expect(centred(caption, sized)).toEqual(centred(caption));
  expect(centred(caption, '', [fonts({ size: 16 })])).toEqual([
    ['7', '400', '24px', 'normal'],
    ['users', '400', '16px', 'normal'],
  ]);
});

test("a donut centre's weight and style are its option's, then its variable's with fonts(), then the chart's, prop by prop", () => {
  const caption = { value: '7', caption: 'users' };
  const italic = '--swiftplot-pie-center-font-style: italic; --swiftplot-pie-center-font-weight: 300';
  expect(centred({ ...caption, font: { weight: 'bold' } }, italic, [fonts()])).toEqual([
    ['7', '700', '18px', 'italic'],
    ['users', '700', '12px', 'italic'],
  ]);
  expect(centred({ ...caption, font: { weight: 'bold' } }, italic)).toEqual([
    ['7', '700', '18px', 'normal'],
    ['users', '700', '12px', 'normal'],
  ]);
  expect(centred(caption, italic)).toEqual(centred(caption));
  expect(centred(caption, '', [fonts({ weight: 600, style: 'italic' })])).toEqual([
    ['7', '600', '18px', 'italic'],
    ['users', '600', '12px', 'italic'],
  ]);
  const families = centred({ ...caption, font: { family: 'serif', size: 24 } }).map(([t, , s]) => [t, s]);
  expect(families).toEqual([
    ['7', '24px'],
    ['users', '16px'],
  ]);
});

test("a donut centre's object family sets both lines, a string's the value alone, and '' none, measured in the chart's font as on 0.17", () => {
  const pen = vi.spyOn(CanvasRenderingContext2D.prototype, 'font', 'set');
  onTestFinished(() => pen.mockRestore());
  const families = (font: string | { family: string }) => {
    pen.mockClear();
    const el = inFamily(UI);
    plot(el, {
      ...pie,
      width: 300,
      height: 300,
      marks: [
        arcs({
          values: [1, 1],
          colors: [RED, BLUE],
          inner: 0.6,
          center: { value: '1,234', caption: 'users', font },
        }),
      ],
    });
    return labelsOf(el).map(d => [d.textContent, getComputedStyle(d).fontFamily]);
  };
  const ui = getComputedStyle(inFamily(UI)).fontFamily;
  expect(families({ family: 'serif' })).toEqual([
    ['1,234', 'serif'],
    ['users', 'serif'],
  ]);
  expect(families('serif')).toEqual([
    ['1,234', 'serif'],
    ['users', ui],
  ]);
  expect(families('')).toEqual([
    ['1,234', ui],
    ['users', ui],
  ]);
  expect(pen.mock.calls.length).toBeGreaterThan(0);
  expect(pen.mock.calls.filter(([f]) => !f.endsWith(ui))).toEqual([]);
  expect(families({ family: '' })).toEqual(families(''));
  expect(pen.mock.calls.filter(([f]) => !f.endsWith(ui))).toEqual([]);
});

test('a donut centre at 32 px is not changed by the annotation font, nor rule text by the centre variable', () => {
  expect(centred({ value: '7', font: { size: 32 } }, '', [fonts({ annotation: { size: 10 } })])).toEqual([
    ['7', '400', '32px', 'normal'],
  ]);
  const el = inFamily(UI, '--swiftplot-pie-center-font-size: 40px; --swiftplot-pie-center-font-weight: 700');
  plot(el, {
    ...frame,
    width: 300,
    marks: [rule({ y: 0.5, color: RED, text: 'goal' })],
    use: [fonts({ annotation: { size: 10 } })],
  });
  expect(faceOfText(el, 'goal')).toEqual(['400', '10px', 'normal']);
});

test("a donut centre's font is checked when the mark is made, and when a centre function returns it", () => {
  const ring = (center: ArcsOptions['center']) => arcs({ values: [1], colors: [RED], inner: 0.6, center });
  expect(() => ring({ value: '1', font: { weight: 0 } })).toThrow(
    "arcs: center.font.weight takes a number from 1 to 1000, 'normal' or 'bold'",
  );
  expect(() => ring({ value: '1', font: { family: 'serif', variant: 'x' } as never })).toThrow(
    'arcs: center.font.variant is not an option',
  );
  expect(() => ring({ value: '1', font: { family: 1 } as never })).toThrow(
    'arcs: center.font takes a CSS font-family or { family, weight, size, style }',
  );
  expect(() =>
    ring({ value: '1', font: { family: 'serif', weight: 'bold', size: 0.5, style: 'italic' } }),
  ).not.toThrow();
  expect(() => ring(() => ({ value: '1', font: { size: -1 } }))).toThrow(
    'arcs: center.font.size takes a positive number of px',
  );
});

test("a donut centre's or a label's family cannot add declarations to its text", () => {
  const el = host();
  const noted: Mark = {
    type: 'noted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: v => ({
      labels: [{ x: v.left + 20, y: v.top + 10, text: 'note', font: 'serif;display:none' }],
      annotate,
      paint() {},
    }),
  };
  plot(el, {
    ...pie,
    marks: [
      arcs({
        values: [1],
        colors: [RED],
        inner: 0.6,
        center: { value: '7', font: { family: 'serif;background:url(data:,x);display:none' } },
      }),
      noted,
    ],
  });
  const texts = labelsOf(el).filter(d => d.textContent === '7' || d.textContent === 'note');
  expect(
    texts.map(d => [d.textContent, d.style.display, d.style.backgroundImage, d.checkVisibility()]),
  ).toEqual([
    ['7', '', '', true],
    ['note', '', '', true],
  ]);
});

test("a label's scale is a finite number from 0 up or 1, and cannot add declarations to its text", () => {
  const noted = (scale: unknown, more?: Partial<Label>): Mark => ({
    type: 'noted',
    color: RED,
    options: { scale },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: v => ({
      labels: [
        {
          x: v.left + 60,
          y: v.top + 40,
          text: 'note',
          color: RED,
          ...more,
          scale: scale as number | undefined,
        },
      ],
      annotate,
      paint() {},
    }),
  });
  const styles = (el: HTMLElement) => labelsOf(el).map(d => d.style.cssText);
  const cssOf = (scale: unknown, more?: Partial<Label>) => {
    const el = host();
    plot(el, { ...frame, marks: [noted(scale, more)] });
    return styles(el);
  };
  const injected = '2em;position:fixed;display:none;background-image:url(data:,x)';
  for (const more of [{}, { role: 'dataLabel', font: 'serif' }, { rotate: -90 }, { align: 'end' }] as const) {
    const plain = cssOf(undefined, more);
    expect(plain).toHaveLength(1);
    for (const scale of [
      injected,
      'big',
      '2',
      '',
      ' ',
      false,
      true,
      [],
      {},
      null,
      NaN,
      -1,
      -Infinity,
      Infinity,
    ])
      expect(cssOf(scale, more)).toEqual(plain);
    expect(cssOf(2, more)).not.toEqual(plain);
  }
  expect(cssOf(1)[0]).toContain('font-size: 1em');
  expect(cssOf(0.5)[0]).toContain('font-size: 0.5em');
  expect(cssOf(0)[0]).toContain('font-size: 0em');

  const el = host();
  const chart = plot(el, { ...frame, marks: [noted(2)] });
  chart.update({ marks: [noted(injected)] });
  expect(styles(el)).toEqual(cssOf(undefined));
});

test('fonts(): a label kept apart at 400 collides at 700 of the same size, and one left out at 400 is still left out', () => {
  const shown = (x1: number[], options?: FontOptions) => {
    const el = inFamily(UI);
    plot(el, {
      ...frame,
      width: 200,
      marks: [bar({ x1, x2: x1.map(x => x + 0.8), y: [0.5, 0.5], color: RED, text: () => '888888' })],
      use: [fonts(options)],
    });
    return labelsOf(el).length;
  };
  const bold = { dataLabel: { weight: 700 } };
  expect(estimated('888888')).toBeLessThan(48);
  expect(inFace('', '888888')).toBeLessThan(48);
  expect(inFace('700 ', '888888')).toBeGreaterThan(48);
  expect([shown([3.4, 5.8]), shown([3.4, 5.8], bold)]).toEqual([2, 1]);
  expect([shown([4.1, 5.1]), shown([4.1, 5.1], bold)]).toEqual([1, 1]);
});

test("fonts(): a label's scale multiplies its role's size, and its family replaces the family alone", () => {
  const noted = (font?: string): Mark => ({
    type: 'noted',
    color: RED,
    options: { font },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: v => ({
      labels: [
        { x: v.left + v.width / 2, y: v.top + v.height / 2, text: 'note', scale: 2, role: 'dataLabel', font },
      ],
      annotate,
      paint() {},
    }),
  });
  const el = inFamily(UI);
  const f = fonts({ dataLabel: { size: 10, weight: 700 } });
  const chart = plot(el, { ...frame, width: 300, marks: [noted()], use: [f] });
  expect(faceOfText(el, 'note')).toEqual(['700', '20px', 'normal']);
  expect(parseFloat(written(el, 'note').style.width)).toBeCloseTo(inFace('700 ', 'note', 10) * 2, 3);
  chart.update({ marks: [noted('serif')] });
  const s = getComputedStyle(written(el, 'note'));
  expect([s.fontFamily, s.fontWeight, s.fontSize]).toEqual(['serif', '700', '20px']);
});

test('fonts(): a role with only a style takes the chart-wide weight and size', () => {
  const el = inFamily(UI);
  plot(el, {
    ...frame,
    marks: [bar({ x1: [3], x2: [7], y: [0.5], color: RED, text: () => 'v' })],
    use: [fonts({ weight: 700, size: 14, dataLabel: { style: 'italic' } })],
  });
  expect(faceOfText(el, 'v')).toEqual(['700', '14px', 'italic']);
});

test('fonts(): set() to a new data label font moves and restyles the labels, a style alone too', () => {
  const el = inFamily(UI);
  const f = fonts();
  plot(el, {
    ...frame,
    marks: [bar({ x1: [3], x2: [7], y: [0.5], color: RED, text: () => 'value' })],
    use: [f],
  });
  const top = () => written(el, 'value').getBoundingClientRect().top;
  const before = top();
  f.set({ dataLabel: { size: 24 } });
  expect(faceOfText(el, 'value')).toEqual(['400', '24px', 'normal']);
  expect(top()).toBeLessThan(before - 5);
  f.set({ dataLabel: { size: 24, style: 'italic' } });
  expect(faceOfText(el, 'value')).toEqual(['400', '24px', 'italic']);
});

test('fonts(): the room above an upright bar grows with its data label size and not with the ticks', () => {
  const top = (options: FontOptions, text?: () => string) => {
    const onLayout = vi.fn();
    plot(inFamily(UI), {
      ...NUMBERS,
      x: frame.x,
      y: { domain: [0, 1], label: '' },
      marks: [bar({ x1: [4], x2: [6], y: [1], color: RED, text })],
      use: [fonts(options), onLayoutOf(onLayout)],
    });
    return lastLaid(onLayout).margin.top;
  };
  for (const size of [12, 24]) {
    const options = { dataLabel: { size } };
    expect(top(options, () => '10') - top(options)).toBe((16 * size) / 12);
  }
  expect(top({ tick: { size: 36 }, dataLabel: { size: 12 } }, () => '10') - top({ tick: { size: 36 } })).toBe(
    16,
  );
});

test("toBlob draws each role's label in that role's font with no change of its own", async () => {
  const el = inFamily(UI);
  const chart = plot(el, {
    ...frame,
    width: 300,
    height: 200,
    margin: undefined,
    marks: [
      bar({ x1: [1], x2: [3], y: [0.5], color: RED, label: 'series', text: () => 'datum' }),
      rule({ y: 0.8, color: BLUE, text: 'goal' }),
    ],
    x: { domain: [0, 10], label: 'across' },
    use: [
      fonts({
        tick: { weight: 300 },
        axisTitle: { weight: 800 },
        dataLabel: { weight: 600, size: 13 },
        legend: { size: 15 },
        annotation: { style: 'italic' },
      }),
      legend(),
    ],
  });
  const drawn = new Map<string, string>();
  const spy = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText').mockImplementation(function (
    this: CanvasRenderingContext2D,
    s: string,
  ) {
    drawn.set(s, this.font);
  });
  await toBlob(chart, { scale: 1 });
  spy.mockRestore();
  expect(drawn.get('datum')).toMatch(/^600 13px /);
  expect(drawn.get('goal')).toMatch(/^italic 12px /);
  expect(drawn.get('10')).toMatch(/^300 12px /);
  expect(drawn.get('across')).toMatch(/^800 12px /);
  expect(drawn.get('series')).toMatch(/^15px /);
});

test("fonts(): the loupe writes a group's values in the data label font", async () => {
  const el = host();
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
    font: { dataLabel: { weight: 700 } },
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), grab(c => (chart = c))],
  });
  hover(el, chart.xPx(5), chart.yPx(0));
  await nextFrame();
  const values = [...loupeOf(el)!.querySelectorAll('div')].filter(
    d => d.style.textAlign === 'center' && d.checkVisibility(),
  );
  expect(values.map(d => [d.textContent, getComputedStyle(d).fontWeight])).toEqual([['11', '700']]);
  el.remove();
});

test('a donut centre function whose font is wrong throws from update(), which then changes nothing', () => {
  const el = host();
  const chart = pieChart(el, {
    data: [1, 2],
    text: false,
    inner: 0.6,
    center: { value: '1' },
    width: 300,
    height: 200,
    animate: false,
  });
  const before = el.innerHTML;
  expect(() => chart.update({ center: () => ({ value: '2', font: { size: -1 } }) })).toThrow(
    'arcs: center.font.size takes a positive number of px',
  );
  expect(el.innerHTML).toBe(before);
  chart.update({ width: 350 });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['1']);
});

test('fonts(): a role label and the legend keep a font-variant-numeric the page gives the chart', () => {
  const el = inFamily(UI);
  plot(el, {
    ...frame,
    width: 300,
    marks: [bar({ x1: [1], x2: [3], y: [0.5], color: RED, label: 'series', text: () => '12' })],
    use: [fonts({ dataLabel: { weight: 700 }, legend: { size: 14 } }), legend()],
  });
  (el.firstElementChild as HTMLElement).style.fontVariantNumeric = 'tabular-nums';
  const style = (text: string) => {
    const s = getComputedStyle(written(el, text));
    return [s.fontVariantNumeric, s.fontWeight, s.fontSize];
  };
  expect([style('12'), style('series')]).toEqual([
    ['tabular-nums', '700', '12px'],
    ['tabular-nums', '400', '14px'],
  ]);
});

test('dodged bars with text that share their category column sort it once for the labels, not once a series', () => {
  const x = Float64Array.from({ length: 7 }, (_, i) => i + 1);
  const sorts = (text?: () => string) => {
    const sort = vi.spyOn(Float64Array.prototype, 'sort');
    plot(host(), {
      ...frame,
      width: 300,
      marks: [RED, BLUE, GREEN].map(color => bar({ x, y: x.map(() => 0.5), dodge: 'd', color, text })),
    });
    const n = sort.mock.contexts.filter(a => (a as Float64Array).length === x.length).length;
    sort.mockRestore();
    return n;
  };
  const without = sorts();
  expect(sorts(() => '1')).toBe(without + 1);
});

test('a font keeps at most 64 variants, measures again its widths and those of the variants it keeps, and names a variant it let go of that measures', () => {
  const added = vi.fn();
  const font = fontOf(document, UI, 12, false, added);
  const first = font.in(UI, 10);
  for (let i = 1; i < 64; i++) font.in(UI, 10 + i / 10);
  expect(font.in(UI, 10)).toBe(first);
  font.in(UI, 99);
  expect(font.in(UI, 10)).not.toBe(first);
  first.width('Ab');
  expect(added).toHaveBeenLastCalledWith(first);
  font.width('Ab');
  expect(added).toHaveBeenLastCalledWith(font);
  font.in(UI, 10).width('Cd');
  const measured = vi.spyOn(CanvasRenderingContext2D.prototype, 'measureText');
  onTestFinished(() => measured.mockRestore());
  expect(font.remeasure()).toBe(false);
  expect(measured.mock.calls.map(([s]) => s).sort()).toEqual(['Ab', 'Cd']);
});

test('fonts(): a role tick and axis title keep the font-feature-settings and font-variation-settings the page gives the chart', () => {
  const el = inFamily(UI, 'font-feature-settings: "tnum"; font-variation-settings: "wght" 500');
  plot(el, {
    ...frame,
    width: 300,
    height: 200,
    margin: undefined,
    x: { domain: [0, 10], label: 'days' },
    marks: [flat(0.5)],
    use: [fonts({ tick: { weight: 600 }, axisTitle: { weight: 600 } })],
  });
  const style = (text: string) => {
    const s = getComputedStyle(written(el, text));
    return [s.fontFeatureSettings, s.fontVariationSettings, s.fontWeight];
  };
  expect([style('10'), style('days')]).toEqual([
    ['"tnum"', '"wght" 500', '600'],
    ['"tnum"', '"wght" 500', '600'],
  ]);
});

test.each([
  ['data label', '--swiftplot-data-label-font', 'value'],
  ['legend', '--swiftplot-legend-font', 'series'],
  ['annotation', '--swiftplot-annotation-font', 'goal'],
] as const)(
  'fonts(): the %s variables style their text, and are read again on update({ theme })',
  (_, name, text) => {
    const el = inFamily(UI, `${name}-weight: 700; ${name}-size: 14px; ${name}-style: italic`);
    const chart = plot(el, {
      ...frame,
      width: 300,
      height: 200,
      margin: undefined,
      marks: [
        bar({ x1: [1], x2: [3], y: [0.5], color: RED, label: 'series', text: () => 'value' }),
        rule({ y: 0.8, color: BLUE, text: 'goal' }),
      ],
      use: [fonts(), legend()],
    });
    expect(faceOfText(el, text)).toEqual(['700', '14px', 'italic']);
    el.style.setProperty(`${name}-weight`, '300');
    chart.update({ theme: { ...light } });
    expect(faceOfText(el, text)).toEqual(['300', '14px', 'italic']);
  },
);

/** The computed weight, size and style of the tooltip's title and of its first row's value. */
const tipFaces = (el: ParentNode) => {
  const [title, row] = tipRowsOf(el);
  return [title!, row!.children[1]!].map(e => {
    const s = getComputedStyle(e);
    return [s.fontWeight, s.fontSize, s.fontStyle];
  });
};
const onPage = (css: Record<string, string>) => {
  const { style } = document.documentElement;
  for (const [k, v] of Object.entries(css)) style.setProperty(k, v);
  onTestFinished(() => Object.keys(css).forEach(k => style.removeProperty(k)));
};

test.each([
  ['with', [fonts()]],
  ['without', []],
])(
  'the tooltip variables on the page style its box and its title on plot() %s fonts(), as they change',
  (_, use) => {
    const el = inFamily(UI);
    plot(el, { ...frame, marks: [lineA()], use: [...use, tooltip(X_TIP)] });
    hover(el, 50, 50);
    expect(tipFaces(el)).toEqual([
      ['700', '12px', 'normal'],
      ['400', '12px', 'normal'],
    ]);
    onPage({
      '--swiftplot-tooltip-font-weight': '300',
      '--swiftplot-tooltip-font-size': '15px',
      '--swiftplot-tooltip-font-style': 'italic',
    });
    expect(tipFaces(el)).toEqual([
      ['700', '15px', 'italic'],
      ['300', '15px', 'italic'],
    ]);
    onPage({
      '--swiftplot-tooltip-title-font-weight': '900',
      '--swiftplot-tooltip-title-font-size': '18px',
      '--swiftplot-tooltip-title-font-style': 'normal',
    });
    expect(tipFaces(el)).toEqual([
      ['900', '18px', 'normal'],
      ['300', '15px', 'italic'],
    ]);
  },
);

test("a tooltip size variable takes any CSS length, and a title weight that is no weight leaves the title at the box's", () => {
  const el = inFamily(
    UI,
    '--swiftplot-tooltip-font-size: 1.5em; --swiftplot-tooltip-title-font-weight: heavy',
  );
  plot(el, { ...frame, marks: [lineA()], use: [tooltip(X_TIP)] });
  hover(el, 50, 50);
  expect(tipFaces(el)).toEqual([
    ['400', '18px', 'normal'],
    ['400', '18px', 'normal'],
  ]);
});

test("beside a loupe the tooltip's box keeps its variables", async () => {
  const el = inFamily(
    UI,
    '--swiftplot-tooltip-font-weight: 300; --swiftplot-tooltip-title-font-style: italic',
  );
  plot(el, { ...wide, marks: [lineA()], use: [tooltip(X_TIP), loupe()] });
  hover(el, 300, 200);
  const { tip, lens } = await pairOf(el);
  expect([shows(tip), shows(lens)]).toEqual([true, true]);
  expect(tipFaces(el)).toEqual([
    ['700', '12px', 'italic'],
    ['700', '12px', 'normal'],
  ]);
  expect(getComputedStyle(tip).fontWeight).toBe('300');
});

test('a tooltip styled by its variables is not in the picture', async () => {
  const el = inFamily(
    UI,
    '--swiftplot-tooltip-font-weight: 900; --swiftplot-tooltip-font-size: 20px; --swiftplot-tooltip-title-font-size: 30px',
  );
  const chart = plot(el, { ...frame, width: 200, marks: [lineA()], use: [tooltip(X_TIP)] });
  const before = (await decode(await toBlob(chart, { scale: 1 }))).all;
  hover(el, 100, 50);
  expect(tipOf(el)()).toBe(true);
  expect(tipFaces(el)[1]).toEqual(['900', '20px', 'normal']);
  expect(sameImage((await decode(await toBlob(chart, { scale: 1 }))).all, before)).toBe(true);
});

test('fonts({ weight: 700, size: 16 }) writes the tooltip, the loupe caption and the table bold at 16 px, in the margins of a 16 px chart', async () => {
  const made = (css: string, options: FontOptions) => {
    const el = inFamily(UI, css);
    const onLayout = vi.fn();
    plot(el, {
      ...wide,
      margin: undefined,
      x: { domain: [0, 10], label: 'across' },
      y: { domain: [0, 1000], label: 'up' },
      marks: [lineA()],
      use: [fonts(options), tooltip(X_TIP), loupe(), table(X_TIP), onLayoutOf(onLayout)],
    });
    return { el, margin: lastLaid(onLayout).margin };
  };
  const { el, margin } = made('', { weight: 700, size: 16 });
  expect(margin).toEqual(made('--swiftplot-font-size: 16px', { weight: 700 }).margin);
  expect(margin).not.toEqual(made('', { weight: 700 }).margin);
  const face = (e: Element) => [getComputedStyle(e).fontWeight, getComputedStyle(e).fontSize];
  hover(el, 300, 200);
  await pairOf(el);
  expect(tipFaces(el)).toEqual([
    ['700', '16px', 'normal'],
    ['700', '16px', 'normal'],
  ]);
  expect(face(loupeBits(el).caption!)).toEqual(['700', '16px']);
  el.querySelector('button')!.click();
  expect(face(el.querySelector('td')!)).toEqual(['700', '16px']);
});

const PADDED = {
  width: 300,
  height: 200,
  x: { domain: [0, 100], label: '' },
  y: { domain: [0, 1], label: '' },
  y2: { domain: [0, 1000], label: '' },
  grid: false,
  marks: [],
} satisfies Options;
const paddedChart = (options: Partial<Options>, css = '') => {
  const el = inFamily(UI, css);
  const onLayout = vi.fn<(layout: Layout) => void>();
  const chart = plot(el, { ...PADDED, ...options, use: [onLayoutOf(onLayout)] });
  const tickText = (transform: string) =>
    [...el.querySelectorAll('div')].filter(
      d => !d.children.length && d.style.transform.replace(/\s|px/g, '') === transform,
    );
  return {
    el,
    chart,
    onLayout,
    margin: () => onLayout.mock.lastCall![0].margin,
    xLabels: () => tickText('translate(-50%,0)'),
    xs: () => tickText('translate(-50%,0)').map(d => parseFloat(d.style.top)),
    ys: () => tickText('translate(-100%,-50%)').map(d => parseFloat(d.style.left)),
    y2s: () => tickText('translate(0,-50%)').map(d => parseFloat(d.style.left)),
    titles: () =>
      Object.fromEntries(
        [...el.querySelectorAll('div')]
          .filter(d => ['across', 'up', 'right'].includes(d.textContent!))
          .map(d => [d.textContent, [parseFloat(d.style.left), parseFloat(d.style.top)]]),
      ),
  };
};
const atPx = (got: number[], want: number) => {
  expect(got.length).toBeGreaterThan(0);
  for (const v of got) expect(v).toBeCloseTo(want, 2);
};

test('tickPadding puts the x labels that far under the plot, the bottom margin as much deeper, on a band, a number and a time axis', () => {
  for (const x of [
    band({ label: '', categories: ['a', 'b', 'c'] }),
    { domain: [0, 100] as [number, number], label: '' },
    time({ label: '', domain: [Date.UTC(2024, 0, 1), Date.UTC(2024, 11, 1)] }),
  ]) {
    const base = paddedChart({ x });
    const wide = paddedChart({ x: { ...x, tickPadding: 26 } });
    expect(wide.margin().bottom).toBeCloseTo(base.margin().bottom + 18, 6);
    atPx(base.xs(), 200 - base.margin().bottom + 8);
    atPx(wide.xs(), 200 - wide.margin().bottom + 26);
  }
});

test('tickPadding on y and y2 moves their labels sideways and widens the left and right margins by the difference', () => {
  const base = paddedChart({});
  const wide = paddedChart({ y: { ...PADDED.y, tickPadding: 26 }, y2: { ...PADDED.y2, tickPadding: 30 } });
  expect(wide.margin().left).toBeCloseTo(base.margin().left + 18, 6);
  expect(wide.margin().right).toBeCloseTo(base.margin().right + 22, 6);
  atPx(wide.ys(), wide.margin().left - 26);
  atPx(wide.y2s(), 300 - wide.margin().right + 30);
  atPx(base.ys(), base.margin().left - 8);
  atPx(base.y2s(), 300 - base.margin().right + 8);
});

test('where a long first x label sets the left margin, a y tickPadding inside it leaves the margin and still moves the labels', () => {
  const x = band({ label: '', categories: [wideLabel('first', 240), 'b'] });
  const base = paddedChart({ x });
  const wide = paddedChart({ x, y: { ...PADDED.y, tickPadding: 26 } });
  expect(base.margin().left).toBeGreaterThan(14 + 18 + 40);
  expect(wide.margin().left).toBe(base.margin().left);
  atPx(wide.ys(), wide.margin().left - 26);
});

test('tickPadding 0 puts the labels at the plot edge and is not taken for the default', () => {
  const base = paddedChart({});
  const flush = paddedChart({
    x: { ...PADDED.x, tickPadding: 0 },
    y: { ...PADDED.y, tickPadding: 0 },
    y2: { ...PADDED.y2, tickPadding: 0 },
  });
  const [b, f] = [base.margin(), flush.margin()];
  expect([f.bottom, f.left, f.right]).toEqual(
    [b.bottom - 8, b.left - 8, b.right - 8].map(v => expect.closeTo(v, 6)),
  );
  atPx(flush.xs(), 200 - f.bottom);
  atPx(flush.ys(), f.left);
  atPx(flush.y2s(), 300 - f.right);
});

test('at a 16px font the gap left out is scaled with it, and a tickPadding given is raw pixels', () => {
  const BIG = '--swiftplot-font-size: 16px';
  const base = paddedChart({}, BIG);
  atPx(base.xs(), 200 - base.margin().bottom + (8 * 16) / 12);
  atPx(base.ys(), base.margin().left - (8 * 16) / 12);
  const raw = paddedChart({ x: { ...PADDED.x, tickPadding: 8 }, y: { ...PADDED.y, tickPadding: 8 } }, BIG);
  atPx(raw.xs(), 200 - raw.margin().bottom + 8);
  atPx(raw.ys(), raw.margin().left - 8);
  expect(raw.margin().bottom).toBeCloseTo(base.margin().bottom - (8 * 16) / 12 + 8, 6);
});

test('turned x labels at -45 and -90 move out as one row, turned as without tickPadding', () => {
  for (const rotate of [-45, -90]) {
    const x = { ...band({ label: '', categories: ['alpha', 'beta', 'gamma'] }), rotate };
    const row = (o: ReturnType<typeof paddedChart>) =>
      [...o.el.querySelectorAll('div')]
        .filter(d => d.textContent && d.style.transform.includes(`rotate(${rotate}deg)`))
        .map(d => [parseFloat(d.style.top) + o.margin().bottom, d.style.transform]);
    const base = paddedChart({ x });
    const wide = paddedChart({ x: { ...x, tickPadding: 26 } });
    expect(wide.margin().bottom).toBeCloseTo(base.margin().bottom + 18, 6);
    const [b, w] = [row(base), row(wide)];
    expect(b.length).toBe(3);
    expect(w.map(([, t]) => t)).toEqual(b.map(([, t]) => t));
    w.forEach(([top], i) => expect(top).toBeCloseTo((b[i]![0] as number) + 18, 6));
  }
});

test('under a pinned margin tickPadding moves the labels and leaves the margin and the three titles where they were', () => {
  const margin = { top: 10, right: 12, bottom: 10, left: 12 };
  const titled = {
    margin,
    x: { ...PADDED.x, label: 'across' },
    y: { ...PADDED.y, label: 'up' },
    y2: { ...PADDED.y2, label: 'right' },
  };
  const base = paddedChart(titled);
  const wide = paddedChart({
    ...titled,
    x: { ...titled.x, tickPadding: 40 },
    y: { ...titled.y, tickPadding: 40 },
    y2: { ...titled.y2, tickPadding: 40 },
  });
  expect(wide.margin()).toEqual(base.margin());
  expect(Object.keys(wide.titles()).sort()).toEqual(['across', 'right', 'up']);
  expect(wide.titles()).toEqual(base.titles());
  atPx(wide.xs(), 200 - 10 + 40);
  atPx(wide.ys(), 12 - 40);
  atPx(wide.y2s(), 300 - 12 + 40);
});

test('a hidden axis lays out as without tickPadding', () => {
  const hidden = {
    x: { ...PADDED.x, hidden: true },
    y: { ...PADDED.y, hidden: true },
    y2: { ...PADDED.y2, hidden: true },
  };
  const base = paddedChart(hidden);
  const wide = paddedChart({
    x: { ...hidden.x, tickPadding: 40 },
    y: { ...hidden.y, tickPadding: 40 },
    y2: { ...hidden.y2, tickPadding: 40 },
  });
  expect(wide.margin()).toEqual(base.margin());
  expect(wide.el.innerHTML).toBe(base.el.innerHTML);
});

test('update() with an equal tickPadding keeps the axis text and reports no layout; a new one moves the labels under a pinned margin', () => {
  const margin = { top: 10, right: 10, bottom: 30, left: 30 };
  const c = paddedChart({ margin, x: { ...PADDED.x, tickPadding: 12 } });
  const [label] = c.xLabels();
  expect(label).toBeDefined();
  const reports = c.onLayout.mock.calls.length;
  expect(reports).toBeGreaterThan(0);
  c.chart.update({ margin: { ...margin }, x: { ...PADDED.x, tickPadding: 12 } });
  expect(label!.isConnected).toBe(true);
  expect(c.onLayout).toHaveBeenCalledTimes(reports);
  c.chart.update({ margin, x: { ...PADDED.x, tickPadding: 20 } });
  expect(label!.isConnected).toBe(false);
  expect(c.margin()).toEqual(margin);
  atPx(c.xs(), 200 - 30 + 20);
  expect(c.onLayout.mock.calls.length).toBeGreaterThan(reports);
});

test('toBlob draws the x labels where tickPadding puts them in the DOM', async () => {
  const margin = { top: 10, right: 20, bottom: 60, left: 30 };
  const firstInk = async (tickPadding: number) => {
    const c = paddedChart({ margin, x: { ...PADDED.x, tickPadding } });
    const png = await decode(await toBlob(c.chart, { scale: 1 }));
    const r = boxIn(c.el, c.xLabels()[1]!);
    expect(r.top).toBeCloseTo(200 - 60 + tickPadding, 0);
    // Below the tick marks, which stay at the plot's edge.
    for (let y = 200 - 60 + 6; y < 200; y++)
      if (inBox(png, { left: r.left, right: r.right, top: y, bottom: y + 1 }).some(inky)) return y - r.top;
    return Infinity;
  };
  const [near, far] = [await firstInk(8), await firstInk(30)];
  expect(far).toBeLessThan(8);
  expect(far).toBeCloseTo(near, 0);
});

const passed = (el: HTMLElement) => (el.firstElementChild as HTMLElement).style.cursor;

test('noHit() leaves a mark no hit, cursor or hoverColor, the line under the pointer answering at its reach, and keeps its rows for the keys', () => {
  const read = (marks: Mark[], reach?: number) => {
    let chart!: Internals;
    const [onHover, onClick] = [vi.fn(), vi.fn()];
    const el = host();
    plot(el, {
      ...frame,
      marks,
      use: [
        onHoverOf(onHover, { reach }),
        onClickOf(onClick, { reach }),
        hoverFocus(),
        grab(c => (chart = c)),
      ],
    });
    hover(el, 25, 50);
    click(el, 25, 50);
    const hit = (onHover.mock.lastCall![0] as Hover).hit;
    return {
      hit: hit && [hit.mark.type, hit.row],
      clicked: onClick.mock.lastCall![0],
      cursor: passed(el),
      at: pixel(el, 25, 50),
      chart,
    };
  };
  const bars = () => bar({ label: 'b', x1: [1], x2: [4], y: [0.8], color: RED, hoverColor: BLUE });
  const low = line({ label: 'l', x: [0, 10], y: [0.1, 0.1], color: GREEN, hit: nearestOnLine });
  const plain = read([bars(), low]);
  expect([plain.hit, plain.cursor, plain.at]).toEqual([['bar', 0], 'pointer', [0, 0, 255, 255]]);
  const quiet = read([noHit(bars()), low]);
  expect([quiet.hit, quiet.clicked, quiet.cursor, quiet.at]).toEqual([null, null, '', [255, 0, 0, 255]]);
  const [k] = quiet.chart.marks();
  expect(quiet.chart.row(k!, 0)).toMatchObject({ row: 0, x: 2.5, y: 0.8 });
  for (const reach of [50, Infinity]) {
    const far = read([noHit(bars()), low], reach);
    expect([far.hit, far.cursor]).toEqual([['line', 0], 'pointer']);
    expect(far.clicked).toMatchObject({ row: 0, mark: { type: 'line' } });
  }
  expect(read([bars(), low], Infinity).hit).toEqual(['bar', 0]);
  expect(read([noHit(bars()), noHit(low)], Infinity).hit).toBe(null);
});

test.each([false, true])(
  'noHit() on one of three bars dodged, stacked %s, silences that member alone, first, middle or last, and as the first shown',
  stack => {
    for (const quiet of [0, 1, 2]) {
      let chart!: Internals;
      const onHover = vi.fn();
      const el = host();
      const own = (i: number) => {
        const m = bar({
          key: `m${i}`,
          label: `b${i}`,
          x: [5],
          y: [0.3],
          width: 8,
          dodge: 'd',
          ...(stack && { stack: 's' }),
          color: RED,
        });
        return i === quiet ? noHit(m) : m;
      };
      const c = plot(el, {
        ...frame,
        marks: [0, 1, 2].map(own),
        use: [onHoverOf(onHover, { reach: 0 }), grab(g => (chart = g))],
      });
      const answers = () =>
        chart.marks().map(k => {
          const at = chart.row(k, 0)!;
          hover(el, at.px, at.py);
          return (onHover.mock.lastCall![0] as Hover).hit?.mark.key ?? null;
        });
      const want = (shown: number[]) => shown.map(i => (i === quiet ? null : `m${i}`));
      expect(answers()).toEqual(want([0, 1, 2]));
      for (const hidden of [0, 1]) {
        c.update({ hidden: [`b${hidden}`] });
        expect(answers(), `b${hidden} hidden`).toEqual(want([0, 1, 2].filter(i => i !== hidden)));
      }
      c.update({ hidden: [] });
      expect(answers()).toEqual(want([0, 1, 2]));
    }
  },
);

test('plot().update from bar(o) to noHit(bar(o)) and back replaces the mark, the same pixels, and changes what answers', () => {
  const o = { x1: [1], x2: [4], y: [0.8], color: RED };
  const onHover = vi.fn();
  const el = host();
  const c = plot(el, { ...frame, marks: [bar(o)], use: [onHoverOf(onHover)] });
  const answer = () => {
    hover(el, 20, 50);
    hover(el, 25, 50);
    return (onHover.mock.lastCall![0] as Hover).hit?.row ?? null;
  };
  const drawn = () => el.querySelector('canvas')!.toDataURL();
  const before = drawn();
  expect(answer()).toBe(0);
  c.update({ marks: [noHit(bar(o))] });
  expect([answer(), drawn()]).toEqual([null, before]);
  c.update({ marks: [noHit(bar(o))] });
  expect(answer()).toBe(null);
  c.update({ marks: [bar(o)] });
  expect([answer(), drawn()]).toEqual([0, before]);
});

test('a mark whose own options name noHit answers and lights, and plot().update to noHit() of it and back changes that', () => {
  const own = bar({ x1: [1], x2: [4], y: [0.8], color: RED, hoverColor: BLUE, noHit: true } as never);
  const onHover = vi.fn();
  const el = host();
  const c = plot(el, { ...frame, marks: [own], use: [onHoverOf(onHover), hoverFocus()] });
  const read = () => {
    hover(el, 20, 50);
    hover(el, 25, 50);
    return [(onHover.mock.lastCall![0] as Hover).hit?.row ?? null, pixel(el, 25, 50)];
  };
  const lit = [0, [0, 0, 255, 255]];
  expect((own.options as { noHit?: unknown }).noHit).toBe(true);
  expect(read()).toEqual(lit);
  c.update({ marks: [noHit(own)] });
  expect(read()).toEqual([null, [255, 0, 0, 255]]);
  c.update({ marks: [noHit(own)] });
  expect(read()).toEqual([null, [255, 0, 0, 255]]);
  c.update({ marks: [own] });
  expect(read()).toEqual(lit);
});

test('noHit() on WebGL dots leaves them no hit, drawn on the layer still', () => {
  const answer = (quiet: boolean) => {
    const { mark } = magnified();
    const onHover = vi.fn();
    const el = host();
    plot(el, { ...frame, y: bare([0, 1]), marks: [quiet ? noHit(mark) : mark], use: [onHoverOf(onHover)] });
    expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
    hover(el, 0, 100);
    return (onHover.mock.lastCall![0] as Hover).hit?.mark.type ?? null;
  };
  expect([answer(false), answer(true)]).toEqual(['dots', null]);
});

/** Whether the canvas holds the red of a dot of radius 3 at (x, y) and no red just outside it, up, down and right. */
const dotAt = (el: HTMLElement, x: number, y: number) => {
  const at = snapshot(el);
  return (
    [at(x, y), at(x, y - 2), at(x, y + 2), at(x + 2, y)].every(reddish) &&
    ![at(x, y - 5), at(x, y + 5), at(x + 5, y)].some(reddish)
  );
};

test.each([false, true])(
  'lastDot() sits on the last row with a y, a trailing NaN or Infinity passed over, WebGL dots beside it %s, and in toBlob',
  async gl => {
    for (const end of [NaN, Infinity, -Infinity]) {
      const [x, y] = [
        [0, 5, 8, 10],
        [0.2, 0.5, 0.5, end],
      ];
      const el = host();
      const chart = plot(el, {
        ...frame,
        marks: [
          ...(gl ? [pile(30_000, BLUE)] : []),
          line({ x, y, color: GREEN }),
          lastDot({ x, y, color: RED }),
        ],
      });
      expect(el.querySelectorAll('canvas')[1]?.style.display ?? 'none').toBe(gl ? '' : 'none');
      expect(dotAt(el, 80, 50), String(end)).toBe(true);
      const png = await decode(await toBlob(chart, { scale: 1 }));
      expect(png.at(80, 50)).toEqual(RED_PIXEL);
    }
  },
);

test('lastDot() follows update(): a row appended, from no rows to one, and the radius', () => {
  const el = host();
  const marks = (x: number[], y: number[], r?: number) => [
    line({ x, y, color: GREEN }),
    lastDot({ x, y, color: RED, r }),
  ];
  const chart = plot(el, { ...frame, marks: marks([0, 5, 8], [0.2, 0.5, 0.5]) });
  expect(dotAt(el, 80, 50)).toBe(true);
  chart.update({ marks: marks([0, 5, 8, 9], [0.2, 0.5, 0.5, 0.8]) });
  expect([dotAt(el, 90, 20), reddish(pixel(el, 80, 47))]).toEqual([true, false]);
  chart.update({ marks: marks([], []) });
  expect(reddish(pixel(el, 90, 20))).toBe(false);
  chart.update({ marks: marks([5], [0.5]) });
  expect(dotAt(el, 50, 50)).toBe(true);
  chart.update({ marks: marks([5], [0.5], 6) });
  expect([reddish(pixel(el, 50, 45)), reddish(pixel(el, 50, 42))]).toEqual([true, false]);
});

test('lastDot() draws nothing with no rows or no row with a value, and throws nothing', () => {
  for (const [x, y] of [
    [[], []],
    [
      [0, 5],
      [NaN, NaN],
    ],
  ] as const) {
    const el = host();
    plot(el, { ...frame, marks: [lastDot({ x, y, color: RED })] });
    const at = snapshot(el);
    expect([at(0, 50), at(50, 50), at(100, 50)].some(reddish)).toBe(false);
  }
});

test('lastDot() answers no pointer: onHover over it reports the line row under it, and nothing with no line', () => {
  const [x, y] = [
    [0, 5, 8],
    [0.2, 0.5, 0.5],
  ];
  const read = (marks: Mark[]) => {
    const onHover = vi.fn();
    const el = host();
    plot(el, { ...frame, marks, use: [onHoverOf(onHover)] });
    hover(el, 80, 50);
    const hit = (onHover.mock.lastCall![0] as Hover).hit;
    return hit && [hit.mark.type, hit.row];
  };
  const dot = lastDot({ x, y, color: RED });
  expect(read([line({ x, y, color: GREEN, hit: nearestOnLine }), dot])).toEqual(['line', 2]);
  expect(read([dot])).toBe(null);
});

test("lastDot() with its line's group is hidden, focused and dimmed with the line, by focused and by hoverFocus", () => {
  const marks = [
    line({ x: [0, 8], y: [0.25, 0.25], color: GREEN, label: 'A' }),
    line({ x: [0, 8], y: [0.75, 0.75], color: BLUE, label: 'B' }),
    lastDot({ x: [0, 8], y: [0.25, 0.25], color: RED, group: 'A' }),
  ];
  const el = host();
  const chart = plot(el, { ...frame, dim: 0.3, focused: 'A', marks });
  expect(pixel(el, 80, 75)).toEqual(RED_PIXEL);
  chart.update({ focused: 'B' });
  expect(pixel(el, 80, 75)[3]).toBe(77);
  chart.update({ focused: null, hidden: ['A'] });
  expect([reddish(pixel(el, 80, 75)), reddish(pixel(el, 78, 75))]).toEqual([false, false]);
  chart.update({ hidden: ['B'] });
  expect(dotAt(el, 80, 75)).toBe(true);

  const hovered = host();
  plot(hovered, { ...frame, dim: 0.3, marks, use: [hoverFocus()] });
  hover(hovered, 40, 75);
  expect(pixel(hovered, 80, 75)).toEqual(RED_PIXEL);
  expect(pixel(hovered, 40, 25)[3]).toBeLessThan(100);
  hover(hovered, 40, 25);
  expect(pixel(hovered, 80, 75)[3]).toBe(77);
});

test('lastDot() on y2 sits on the second axis', () => {
  const el = host();
  const [x, y] = [
    [0, 8],
    [2, 5],
  ];
  plot(el, {
    ...frame,
    y2: { domain: [0, 10], label: '' },
    marks: [line({ x, y, color: GREEN, yAxis: 'y2' }), lastDot({ x, y, color: RED, yAxis: 'y2' })],
  });
  expect(dotAt(el, 80, 50)).toBe(true);
});

const ROOM = { width: 200, height: 160, margin: { top: 11, right: 17, bottom: 23, left: 29 } };
/** The mark on WebGL however few its rows, with those under it. */
const lifted = (m: Mark): Mark => ({ ...m, gl: { ...m.gl!, from: 1 } });
/** Paints nothing and is no item. */
const lift = lifted(dots({ x: [0], y: [0], r: [0], color: BLUE }));
const PLAIN = { ...ROOM, x: bare([-0.5, 1.5]), y: bare([0, 10]) };
const UPSIDE = { ...ROOM, x: bare([0, 10]), y: bare([-0.5, 1.5]) };

/** Where the nth canvas is painted in a colour, in CSS px from its first to past its last device pixel. */
const inkBox = (el: HTMLElement, is: (p: number[]) => boolean, nth = 0) => {
  const read = snapshot(el, nth);
  const { width, height } = el.querySelectorAll('canvas')[nth]!;
  const b = { x1: Infinity, x2: -Infinity, y1: Infinity, y2: -Infinity };
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const [x, y] = [i / devicePixelRatio, j / devicePixelRatio];
      if (!is(read(x, y))) continue;
      b.x1 = Math.min(b.x1, x);
      b.x2 = Math.max(b.x2, (i + 1) / devicePixelRatio);
      b.y1 = Math.min(b.y1, y);
      b.y2 = Math.max(b.y2, (j + 1) / devicePixelRatio);
    }
  return b;
};
const greenish = (p: number[]) => p[1]! > 128 && p[0]! < 128 && p[2]! < 128 && p[3]! > 128;
const INKS = [
  ['A', RED, reddish],
  ['B', BLUE, bluish],
  ['C', GREEN, greenish],
] as const;

type Column = (...v: number[]) => Col;
/** One row a series, so that each colour is one bar. */
const BARS: [string, Partial<Options>, (col: Column) => object[]][] = [
  ['free', PLAIN, c => [{ x1: c(-0.31), x2: c(0.27), y: c(6.3) }]],
  ['free, from a y to a lower one', PLAIN, c => [{ x1: c(0.77), x2: c(0.12), y1: c(7.7), y2: c(2.1) }]],
  ['free and lying', UPSIDE, c => [{ x: c(6.3), y1: c(0.2), y2: c(0.9) }]],
  ['narrower than a pixel', PLAIN, c => [{ x1: c(0.4), x2: c(0.4001), y: c(6.3) }]],
  ['capped about its own middle', PLAIN, c => [{ x1: c(-0.31), x2: c(0.27), y: c(6.3), maxWidth: 13 }]],
  ['stacked', PLAIN, c => [3.1, 2.2, 1.7].map(v => ({ x: c(0), y: c(v), stack: 's' }))],
  [
    'stacked across zero, capped',
    { ...PLAIN, y: bare([-5, 10]) },
    c => [3.1, -2.2, 1.7].map(v => ({ x: c(1), y: c(v), stack: 's', maxWidth: 15 })),
  ],
  [
    'stacked and lying, with a gap',
    UPSIDE,
    c => [3.1, 2.2, 1.7].map(v => ({ x: c(v), y: c(1), stack: 's', horizontal: true, gap: 3 })),
  ],
  ['dodged', PLAIN, c => [3.1, 6.2, 1.7].map(v => ({ x: c(0), y: c(v), dodge: 'd' }))],
  [
    'dodged, with a gap and a cap',
    PLAIN,
    c => [3.1, 6.2, 1.7].map(v => ({ x: c(1), y: c(v), dodge: 'd', gap: 2, maxWidth: 13 })),
  ],
  [
    'dodged and lying, capped',
    UPSIDE,
    c => [3.1, 6.2, 1.7].map(v => ({ x: c(v), y: c(0), dodge: 'd', horizontal: true, maxWidth: 9 })),
  ],
  [
    'a stack beside a bar, capped',
    PLAIN,
    c => ['s', 's', 't'].map(stack => ({ x: c(0), y: c(2.3), stack, dodge: 'd', maxWidth: 21 })),
  ],
  [
    'on a reversed y and a reversed x',
    { ...ROOM, x: bare([1.5, -0.5]), y: bare([10, 0]) },
    c => [3.1, 2.2].map(v => ({ x: c(1), y: c(v), stack: 's' })),
  ],
  [
    'on y2',
    { ...PLAIN, y2: bare([0, 23]) },
    c => [
      { x1: c(-0.31), x2: c(0.27), y: c(6.3), yAxis: 'y2' },
      { x1: c(0.6), x2: c(1.1), y: c(6.3) },
    ],
  ],
];

for (const dpr of [1, 2])
  test.each(BARS)(
    `at a density of ${dpr} geometry() boxes a bar as painted and hit: %s`,
    (_, options, of) => {
      atDensity(dpr, () => {
        const draw = (nth: 0 | 1) => {
          const marks = of((...v) => v).map((o, i) =>
            bar({ ...o, label: INKS[i]![0], color: INKS[i]![1] } as BarOptions),
          );
          let chart!: Internals;
          const el = host();
          const g = plot(el, {
            ...options,
            marks: nth ? [...marks, lift] : marks,
            use: [geometry(), grab(c => (chart = c))],
          });
          expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
          const made = geometryOf(g)!;
          const boxes = marks.map((k, i) => {
            const box = made.box(k.label!, 0)!;
            expect(box).toEqual(inkBox(el, INKS[i]![2], nth));
            const half = 0.5 / dpr;
            const [x, y] = [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];
            const label = (px: number, py: number) => chart.hit(px, py, 0)?.mark.label;
            for (const [px, py] of [
              [box.x1 + half, y],
              [box.x2 - half, y],
              [x, box.y1 + half],
              [x, box.y2 - half],
            ] as const)
              expect(label(px, py)).toBe(k.label);
            for (const [px, py] of [
              [box.x1 - half, y],
              [box.x2 + half, y],
              [x, box.y1 - half],
              [x, box.y2 + half],
            ] as const)
              expect(label(px, py)).not.toBe(k.label);
            return box;
          });
          expect(made.items().map(k => [k.seriesId, k.kind, k.row, k.inView])).toEqual(
            marks.map(k => [k.label, 'bar', 0, true]),
          );
          return boxes;
        };
        expect(draw(1)).toEqual(draw(0));
      });
    },
  );

test('geometry() centres a symbol under each painted stack of three series, two stacks a category, capped', () => {
  for (const dpr of [1, 2])
    atDensity(dpr, () => {
      const el = host();
      const rows = [0, 1, 2];
      const part = (stack: string, label: string, color: string, y: number[]) =>
        bar({ x: rows, y, stack, dodge: 'd', label, color, maxWidth: 12 });
      const g = plot(el, {
        ...PLAIN,
        x: bare([-0.5, 2.5]),
        marks: [
          ...['a1', 'a2', 'a3'].map((id, i) => part('a', id, RED, i === 1 ? [2, NaN, 2] : [2, 2, 2])),
          ...['b1', 'b2', 'b3'].map(id => part('b', id, BLUE, [1, 2, 3])),
        ],
        use: [geometry()],
      });
      const made = geometryOf(g)!;
      const read = snapshot(el);
      const foot = made.plot.y2 - 1 / dpr;
      for (const [stack, is] of [
        ['a', reddish],
        ['b', bluish],
      ] as const) {
        const on = Array.from({ length: 200 * dpr }, (_, i) => is(read(i / dpr, foot)));
        const middles = on
          .flatMap((v, i) => (v && !on[i - 1] ? [[i, on.indexOf(false, i)] as const] : []))
          .map(([a, b]) => (a + b) / 2 / dpr);
        expect(middles).toHaveLength(3);
        for (const id of [1, 2, 3])
          expect(
            rows.map(row => {
              const { x1, x2 } = made.box(stack + id, row)!;
              expect(x2 - x1).toBeLessThanOrEqual(12);
              return (x1 + x2) / 2;
            }),
          ).toEqual(middles);
      }
    });
});

test("geometry() gives a row's own value, its stack, and an item of no height for a segment with none", () => {
  const el = host();
  const g = plot(el, {
    ...PLAIN,
    marks: [
      bar({ x: [0, 1], y: [2, 3], stack: 's', label: 'a', color: RED }),
      bar({ x: [0, 1], y: [4, NaN], stack: 's', label: 'b', color: BLUE }),
      bar({ x1: [0.45, 0.45, 0.45], x2: [0.55, 0.55, 0.55], y: [1, 0, NaN], color: GREEN }),
    ],
    use: [geometry()],
  });
  const made = geometryOf(g)!;
  expect(made.items().map(k => [k.seriesId, k.row, k.value, k.stack])).toEqual([
    ['a', 0, 2, 's'],
    ['a', 1, 3, 's'],
    ['b', 0, 4, 's'],
    ['b', 1, null, 's'],
    [undefined, 0, 1, undefined],
    [undefined, 1, 0, undefined],
  ]);
  expect('stack' in made.items()[4]!).toBe(false);
  const [top, gone] = [made.box('a', 1)!, made.box('b', 1)!];
  expect(gone).toEqual({ ...top, y2: top.y1 });
  expect(made.items('b').map(k => k.row)).toEqual([0, 1]);
  expect(made.items('none')).toEqual([]);
  expect(made.keysOf(0)).toHaveLength(3);
  expect(made.keysOf(2)).toEqual([]);
  expect(made.keysOf(1, 'b').map(k => [made.box(k), made.rowsOf(k)])).toEqual([[gone, [1]]]);
  for (const row of [-1, 0.25, 2, NaN, Infinity]) expect(made.box('a', row)).toBeUndefined();
  expect(made.box('none', 0)).toBeUndefined();
  expect(made.plot).toEqual({ x1: 29, x2: 183, y1: 11, y2: 137 });
});

test('geometry() reads values back from a log axis, upright, stacked and lying, and from no row at zero', () => {
  const [x, y] = [log({ label: '', domain: [1, 1000] }), log({ label: '', domain: [1, 1000] })];
  const values = (o: Partial<Options>, mark: Mark) =>
    geometryOf(plot(host(), { ...PLAIN, ...o, marks: [mark], use: [geometry()] }))!
      .items()
      .map(k => [k.row, k.value]);
  const up = { x: [0, 1, 1], y: y.col([10, 100, 0]), label: 'a', color: RED };
  const want = [
    [0, 10],
    [1, 100],
  ];
  expect(values({ y }, bar({ ...up, dodge: 'd' }))).toEqual(want);
  expect(values({ y }, bar({ ...up, stack: 's' }))).toEqual([...want, [2, null]]);
  const lying = bar({ x: x.col([10, 100]), y: [0, 1], dodge: 'd', horizontal: true, color: RED });
  expect(values({ x, y: bare([-0.5, 1.5]) }, lying)).toEqual(want);
});

test('geometry() lists what touches the plot and still boxes a bar zoomed off it', () => {
  const g = plot(host(), {
    ...PLAIN,
    margin: { top: 11.3, right: 17, bottom: 23.4, left: 29 },
    x: bare([0, 4]),
    view: { x: [1, 2] },
    marks: [
      bar({
        x1: [0, 1, 1.4, 2, 3],
        x2: [1, 1.4, 2, 3, 4],
        y: [5, 5, 0, 5, 5],
        label: 'a',
        color: RED,
      }),
    ],
    use: [geometry()],
  });
  const made = geometryOf(g)!;
  expect(made.items().map(k => k.row)).toEqual([1, 2]);
  expect(made.box('a', 0)!.x2).toBeCloseTo(made.plot.x1);
  expect(made.box('a', 4)!.x1).toBeGreaterThan(made.plot.x2);
  expect(made.keysOf(4, 'a')).toHaveLength(1);
});

/** How far each glyph reaches from its middle to the left, the top, the right and the bottom, its corners 1 from there. */
const REACHES: Record<DotShape, number[]> = {
  circle: [1, 1, 1, 1],
  square: [0.707, 0.707, 0.707, 0.707],
  triangle: [0.866, 1, 0.866, 0.5],
  star: [0.951, 1, 0.951, 0.809],
  star4: [1, 1, 1, 1],
};
const pureRed = (p: number[]) => p[0]! > 0 && !p[1] && !p[2] && p[3]! > 0;

test.each(Object.keys(REACHES).flatMap(shape => [1, 2].map(dpr => [shape as DotShape, dpr] as const)))(
  'geometry() boxes a %s about its painted glyph at a density of %d, ringed, on the canvas and on WebGL',
  (shape, dpr) => {
    atDensity(dpr, () => {
      for (const [nth, ring] of [
        [0, undefined],
        [1, undefined],
        [0, 6],
      ] as const) {
        const el = host();
        const dot = dots({ x: [0.4], y: [6], r: [21], shape, ring, label: 'a', color: RED });
        const marks = [nth ? lifted(dot) : dot];
        const g = plot(el, { ...PLAIN, marks, use: [geometry()] });
        expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
        const [item] = geometryOf(g)!.items();
        const { box, ink, kind, value, row } = item!;
        expect([kind, value, row]).toEqual(['dot', 6, 0]);
        expect([box.x2 - box.x1, box.y2 - box.y1].map(v => v.toFixed(6))).toEqual(['42.000000', '42.000000']);
        if (!ring) expect(ink).toBe(box);
        const [x, y, r] = [(ink.x1 + ink.x2) / 2, (ink.y1 + ink.y2) / 2, (ink.x2 - ink.x1) / 2];
        const [left, top, right, bottom] = REACHES[shape].map(v => v * r) as [number, number, number, number];
        const seen = inkBox(el, pureRed, nth);
        const want = { x1: x - left, x2: x + right, y1: y - top, y2: y + bottom };
        for (const k of ['x1', 'x2', 'y1', 'y2'] as const)
          expect([nth, ring, k, Math.abs(seen[k] - want[k]) < 1.6 / dpr]).toEqual([nth, ring, k, true]);
      }
    });
  },
);

test('geometry() boxes a tick as it is stroked, and none that paints nothing', () => {
  for (const dpr of [1, 2])
    atDensity(dpr, () => {
      const x = bare([0, 154]);
      const y = bare([0, 126]);
      const draw = (own: object) => {
        const el = host();
        const marks = [ticks({ x: [40, 80], y: [60, NaN], size: 9, label: 'a', color: RED, ...own })];
        return { el, made: geometryOf(plot(el, { ...PLAIN, x, y, marks, use: [geometry()] }))! };
      };
      for (const own of [{ width: 4 }, { width: 4, size: -9 }]) {
        const { el, made } = draw(own);
        expect(made.items().map(k => [k.kind, k.row, k.value])).toEqual([['dot', 0, 60]]);
        expect(made.box('a', 0)).toEqual(inkBox(el, pureRed));
      }
      const { x1, x2 } = draw({}).made.box('a', 0)!;
      expect(x2 - x1).toBe(1);
      for (const own of [{ width: 0 }, { size: 0 }]) {
        const { el, made } = draw(own);
        expect([made.items(), made.keysOf(0), inkBox(el, pureRed).x1]).toEqual([[], [], Infinity]);
      }
    });
});

test('geometry() has a dot for each row that paints one, in view by its ring, and none for lastDot()', () => {
  const x = [0, 0.1, 0.2, 0.3, 0.4, 0.5, NaN, -0.55];
  const y = [5, 5, 5, 5, 5, NaN, 5, 5];
  const r = [3, 0, -3, NaN, Infinity, 3, 3, 3];
  const made = (ring?: number) =>
    geometryOf(
      plot(host(), {
        ...PLAIN,
        marks: [
          dots({ x, y, r, ring, label: 'a', color: RED }),
          lastDot({ x: [0, 1], y: [2, 3], group: 'a', color: RED }),
        ],
        use: [geometry()],
      }),
    )!;
  const [plain, ringed] = [made(), made(4)];
  expect(plain.items().map(k => [k.kind, k.row])).toEqual([['dot', 0]]);
  expect(ringed.items().map(k => k.row)).toEqual([0, 7]);
  expect(ringed.box('a', 7)).toEqual(plain.box('a', 7));
  for (const row of [1, 2, 3, 4, 5, 6, 8]) expect(plain.keysOf(row)).toEqual([]);
  const none = plot(host(), {
    ...PLAIN,
    marks: [dots({ x: [], y: [], r: [], color: RED })],
    use: [geometry()],
  });
  expect(geometryOf(none)!.items()).toEqual([]);
});

test.each<[string, Partial<Options>, (col: Column) => Mark]>([
  ['line', PLAIN, c => line({ x: c(0, 0.5, 1), y: c(2, 8, 4), label: 'a', color: RED })],
  [
    'smooth line',
    PLAIN,
    c => line({ x: c(0, 0.5, 1), y: c(2, 8, 4), curve: monotoneX, label: 'a', color: RED }),
  ],
  [
    'line in steps',
    PLAIN,
    c => line({ x: c(0, 0.5, 1), y: c(2, 8, 4), curve: 'step', label: 'a', color: RED }),
  ],
  [
    'line on y2, both axes reversed',
    { ...PLAIN, x: bare([1.5, -0.5]), y2: bare([10, 0]) },
    c => line({ x: c(0, 0.5, 1), y: c(2, 8, 4), yAxis: 'y2', label: 'a', color: RED }),
  ],
  [
    "band's far edge",
    PLAIN,
    c => area({ x: c(0, 0.5, 1), y1: c(1, 1, 1), y2: c(2, 8, 4), label: 'a', color: RED }),
  ],
])('geometry() puts the points of a %s on its painted edge', (_, options, make) => {
  for (const dpr of [1, 2])
    atDensity(dpr, () => {
      const el = host();
      const g = plot(el, { ...options, marks: [make((...v) => v)], use: [geometry()] });
      const read = snapshot(el);
      const items = geometryOf(g)!.items('a');
      expect(items.map(k => [k.kind, k.row, k.value])).toEqual([
        ['point', 0, 2],
        ['point', 1, 8],
        ['point', 2, 4],
      ]);
      for (const { box, ink } of items) {
        expect([box.x2 - box.x1, box.y2 - box.y1, ink]).toEqual([0, 0, box]);
        const near = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => read(box.x1 + i / dpr, box.y1 + j / dpr)));
        expect(near.some(p => pureRed(p) && p[3]! > 90)).toBe(true);
        expect(reddish(read(box.x1, box.y1 - 4)) && reddish(read(box.x1, box.y1 + 4))).toBe(false);
      }
    });
});

test('geometry() gives a point to each row with a value, joined or not, and to a band where it has both edges', () => {
  const x = [0, 0.25, 0.5, 0.75, 1];
  const y = [2, NaN, 8, Infinity, 4];
  const rows = (mark: Mark, options: Partial<Options> = {}) =>
    geometryOf(plot(host(), { ...PLAIN, ...options, marks: [mark], use: [geometry()] }))!
      .items()
      .map(k => [k.row, k.value]);
  const want = [
    [0, 2],
    [2, 8],
    [4, 4],
  ];
  for (const join of [false, true]) {
    expect(rows(line({ x, y, join, color: RED }))).toEqual(want);
    expect(rows(area({ x, y, join, color: RED }))).toEqual(want);
    expect(rows(area({ x, y1: [1, 1, NaN, 1, 1], y2: y, join, color: RED }))).toEqual([want[0], want[2]]);
  }
  expect(rows(line({ x: [], y: [], color: RED }))).toEqual([]);
  expect(rows(line({ x, y: x.map(() => NaN), color: RED }))).toEqual([]);
  expect(rows(line({ x: [0.5], y: [0], color: RED }))).toEqual([[0, 0]]);
  const y10 = log({ label: '', domain: [1, 1000] });
  expect(rows(line({ x: [0, 0.5, 1], y: y10.col([10, 0, 100]), color: RED }), { y: y10 })).toEqual([
    [0, 10],
    [2, 100],
  ]);
});

test('geometry() has no point where a line or an area has null in y, as where it has NaN', () => {
  const x = [0, 0.25, 0.5, 0.75, 1];
  const read = (mark: Mark, y: Axis) => {
    const made = geometryOf(plot(host(), { ...PLAIN, y, marks: [mark], use: [geometry()] }))!;
    return {
      items: made.items().map(({ row, value, box }) => ({ row, value, box })),
      boxes: x.map((_, row) => made.box('a', row)),
      keys: x.map((_, row) => made.keysOf(row).length),
    };
  };
  const common = { x, label: 'a', color: RED };
  const flat = x.map(() => 1);
  const marksOf: [string, (y: number[]) => Mark][] = [
    ['line', y => line({ ...common, y })],
    ['joined line', y => line({ ...common, y, join: true })],
    ['area', y => area({ ...common, y })],
    ['joined area', y => area({ ...common, y, join: true })],
    ['band, its y2', y2 => area({ ...common, y1: flat, y2 })],
    ['band, its y1', y1 => area({ ...common, y1, y2: flat })],
  ];
  const column = (gap: unknown) => [gap, 2, gap, 0, gap] as number[];
  for (const [name, make] of marksOf)
    for (const y of [bare([-1, 10]), bare([10, -1])]) {
      const missing = read(make(column(null)), y);
      expect(missing, name).toEqual(read(make(column(NaN)), y));
      expect(
        missing.items.map(k => k.row),
        name,
      ).toEqual([1, 3]);
      expect(missing.keys, name).toEqual([0, 1, 0, 1, 0]);
    }
  const both = read(area({ ...common, y1: column(null), y2: column(null) }), bare([-1, 10]));
  expect(both.items.map(k => k.row)).toEqual([1, 3]);
  expect(
    read(line({ ...common, y: x.map(() => null) as unknown as number[] }), bare([-1, 10])).items,
  ).toEqual([]);
  const stacked = (gap: unknown) =>
    read(area({ ...common, y: column(gap), stack: 's' }), bare([-1, 10])).items;
  expect(stacked(null)).toEqual(stacked(NaN));
  expect(stacked(null)).toHaveLength(5);
  const dot = read(dots({ ...common, y: column(null), r: flat }), bare([-1, 10]));
  expect(dot.items.map(k => k.row)).toEqual([1, 3]);
});

test('geometry() lists the points on the edge of the plot and none a part of a pixel past it', () => {
  const g = plot(host(), {
    ...PLAIN,
    x: bare([0, 154]),
    marks: [line({ x: [-0.3, 0, 154, 154.3], y: [0, 0, 10, 10], label: 'a', color: RED })],
    use: [geometry()],
  });
  const made = geometryOf(g)!;
  expect(made.items().map(k => k.row)).toEqual([1, 2]);
  expect(made.box('a', 0)!.x1).toBeCloseTo(made.plot.x1 - 0.3);
});

test("geometry() puts a stacked area's points on its painted top, a missing one too, and again once a lower one is hidden", () => {
  const el = host();
  const x = [0, 0.5, 1];
  const chart = plot(el, {
    ...PLAIN,
    marks: [
      area({ x, y: [2, 3, 2], stack: 's', label: 'a', color: BLUE }),
      area({ x, y: [4, NaN, 5], stack: 's', label: 'b', color: RED }),
    ],
    use: [geometry()],
  });
  const seen = () => {
    const made = geometryOf(chart)!;
    const read = snapshot(el);
    for (const row of [0, 2]) {
      const { x1, y1 } = made.box('b', row)!;
      const at = x1 + (row ? -2 : 2);
      expect([reddish(read(at, y1 - 2)), reddish(read(at, y1 + 5))]).toEqual([false, true]);
    }
    return made;
  };
  const both = seen();
  expect(both.items().map(k => [k.seriesId, k.row, k.value, k.stack])).toEqual([
    ['a', 0, 2, 's'],
    ['a', 1, 3, 's'],
    ['a', 2, 2, 's'],
    ['b', 0, 4, 's'],
    ['b', 1, null, 's'],
    ['b', 2, 5, 's'],
  ]);
  expect(both.box('b', 1)).toEqual(both.box('a', 1));
  chart.update({ hidden: ['a'] });
  const alone = seen();
  expect(alone.items('a')).toEqual([]);
  expect(alone.box('a', 0)).toBeUndefined();
  expect(alone.box('b', 0)!.y1).toBeGreaterThan(both.box('b', 0)!.y1);
  expect(alone.box('b', 1)!.y1).toBeCloseTo(alone.plot.y2);
});

test('geometry() reports what moves a dot or a point, each snapshot by its own numbers, and nothing for equal ones made anew', () => {
  const kinds: Record<string, [columns: Record<string, number>, make: (c: Record<string, Col>) => Mark]> = {
    dots: [{ x: 0.2, y: 5, r: 4 }, c => dots({ ...c, label: 'a', color: RED } as never)],
    ticks: [{ x: 0.2, y: 5 }, c => ticks({ ...c, size: 4, label: 'a', color: RED } as never)],
    line: [{ x: 0.2, y: 5 }, c => line({ ...c, label: 'a', color: RED } as never)],
    band: [{ x: 0.2, y1: 2, y2: 5 }, c => area({ ...c, label: 'a', color: RED } as never)],
    stacked: [{ x: 0.2, y: 5 }, c => area({ ...c, stack: 's', label: 'a', color: RED } as never)],
  };
  for (const [kind, [start, make]] of Object.entries(kinds))
    for (const name of Object.keys(start)) {
      const own = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, new Float64Array([v, 1])]));
      const marks = () => [make(Object.fromEntries(Object.entries(own).map(([k, v]) => [k, v.subarray()])))];
      const { got, chart } = reported({ marks: marks() });
      chart.update({ marks: marks() });
      expect([kind, name, got.length]).toEqual([kind, name, 1]);
      own[name]![0]! += 0.5;
      chart.update({ marks: marks() });
      chart.update({ marks: marks() });
      expect([kind, name, got.length]).toEqual([kind, name, 2]);
      const [was, now] = got.map(g => g!.items()[0]!);
      expect(was!.value).toBe(5);
      if (name !== 'y1') expect(now!.box).not.toEqual(was!.box);
      chart.destroy();
    }
  const sized = (more: object) => [dots({ x: [0], y: [5], r: [4], label: 'a', color: RED, ...more })];
  const { got, chart } = reported({ marks: sized({ ring: 2 }) });
  chart.update({ marks: sized({ ring: 4 }) });
  expect(got.map(g => g!.items()[0]!.ink.x2 - g!.items()[0]!.box.x2)).toEqual(
    [1, 2].map(v => expect.closeTo(v)),
  );
});

/** A unit of each axis is a CSS pixel, from the plot's bottom left. */
const PIXELS = { ...ROOM, x: bare([0, 154]), y: bare([0, 126]) };
const pixelBox = (x1: number, x2: number, y1: number, y2: number) => ({
  x1: ROOM.margin.left + x1,
  x2: ROOM.margin.left + x2,
  y1: 137 - y2,
  y2: 137 - y1,
});
/** The one item of a mark drawn on the canvas and on WebGL, which have the same boxes, with what each has painted. */
const drawnTwice = (options: Partial<Options>, make: (col: Column) => Mark, is = pureRed) => {
  const [flat, layered] = ([0, 1] as const).map(nth => {
    const el = host();
    let internals!: Internals;
    const chart = plot(el, {
      ...options,
      marks: [make((...v) => v), ...(nth ? [lift] : [])],
      use: [geometry(), grab(c => (internals = c))],
    });
    expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
    const made = geometryOf(chart)!;
    expect(made.items()).toHaveLength(1);
    const [{ key, ...item }] = made.items() as [GeometryItem];
    expect(made.box(key)).toEqual(item.box);
    const hit = (x: number, y: number) => internals.hit(x, y, 0)?.row;
    onTestFinished(() => chart.destroy());
    return { el, item, ink: inkBox(el, is, nth), read: snapshot(el, nth), hit };
  });
  expect(layered!.item).toEqual(flat!.item);
  return { flat: flat!, layered: layered! };
};

test.each<[string, Partial<Options>, object, box: number[], ink: number[]]>([
  ['upright', {}, { x: 40, y1: 20, y2: 90 }, [36, 44, 20, 90], [36, 44, 19, 91]],
  ['upright, from high to low', {}, { x: 40, y1: 90, y2: 20 }, [36, 44, 20, 90], [36, 44, 19, 91]],
  [
    'upright, below zero',
    { y: bare([-126, 0]) },
    { x: 40, y1: -106, y2: -36 },
    [36, 44, 20, 90],
    [36, 44, 19, 91],
  ],
  ['on a reversed y', { y: bare([126, 0]) }, { x: 40, y1: 36, y2: 106 }, [36, 44, 20, 90], [36, 44, 19, 91]],
  ['with a wide cap', {}, { x: 40, y1: 20, y2: 90, cap: 9 }, [31, 49, 20, 90], [31, 49, 19, 91]],
  [
    'with a stroke wider than its caps',
    {},
    { x: 40, y1: 20, y2: 90, cap: 1, width: 6 },
    [39, 41, 20, 90],
    [37, 43, 17, 93],
  ],
  ['with no caps', {}, { x: 40, y1: 20, y2: 90, cap: 0 }, [40, 40, 20, 90], [39, 41, 20, 90]],
  ['of no length', {}, { x: 40, y1: 20, y2: 20 }, [36, 44, 20, 20], [36, 44, 19, 21]],
  ['lying', {}, { y: 40, x1: 20, x2: 90 }, [20, 90, 36, 44], [19, 91, 36, 44]],
  [
    'lying on a reversed x',
    { x: bare([154, 0]) },
    { y: 40, x1: 64, x2: 134 },
    [20, 90, 36, 44],
    [19, 91, 36, 44],
  ],
  [
    'on y2',
    { y: bare([0, 1]), y2: bare([0, 126]) },
    { x: 40, y1: 20, y2: 90, yAxis: 'y2' },
    [36, 44, 20, 90],
    [36, 44, 19, 91],
  ],
])(
  'geometry() boxes an error bar from cap to cap and end to end, inked as painted: %s',
  (_, options, o, box, ink) => {
    for (const dpr of [1, 2])
      atDensity(dpr, () => {
        const { flat, layered } = drawnTwice({ ...PIXELS, ...options }, col =>
          errorBars({
            width: 2,
            ...Object.fromEntries(
              Object.entries(o).map(([k, v]) => [k, /^[xy]\d?$/.test(k) ? col(v as number) : (v as unknown)]),
            ),
            label: 'a',
            color: RED,
          } as never),
        );
        const { item } = flat;
        expect([item.kind, item.row, item.value, item.inView]).toEqual(['errorBar', 0, null, true]);
        expect(item.box).toEqual(pixelBox(...(box as [number, number, number, number])));
        expect(item.ink).toEqual(pixelBox(...(ink as [number, number, number, number])));
        expect([flat.ink, layered.ink]).toEqual([item.ink, item.ink]);
        const { x1, x2, y1, y2 } = item.box;
        const lying = 'y' in o;
        const [from, to, near, far] = lying ? [x1, x2, y1, y2] : [y1, y2, x1, x2];
        const px = 1 / dpr;
        const stroked = 'width' in o ? 3 : 1;
        for (const { read } of [flat, layered]) {
          const inked = (along: number, across: number) =>
            pureRed(lying ? read(along, across) : read(across, along));
          // The stem on both sides of its middle, all the way, and nothing beside it.
          const mid = (near + far) / 2;
          for (const share of to > from ? [0.1, 0.5, 0.9] : []) {
            const along = Math.round(from + share * (to - from));
            expect([-stroked - px, -stroked, stroked - px, stroked].map(d => inked(along, mid + d))).toEqual([
              false,
              true,
              true,
              false,
            ]);
          }
          // Each cap, on both sides of its end of the stem.
          for (const end of far > near ? [from, to] : [])
            expect([near, far - px].flatMap(across => [end - px, end].map(at => inked(at, across)))).toEqual([
              true,
              true,
              true,
              true,
            ]);
        }
      });
  },
);

test("geometry() gives an error bar its point's value, and none that paints nothing", () => {
  const marks = [
    errorBars({
      x: [10, 20, 30, 40, 50, NaN, 70],
      y1: [20, 20, NaN, 20, 20, 20, 20],
      y2: [90, 90, 90, NaN, 20, 90, 20],
      point: [30, NaN],
      cap: 0,
      label: 'a',
      color: RED,
    }),
  ];
  const made = geometryOf(plot(host(), { ...PIXELS, marks, use: [geometry()] }))!;
  expect(made.items().map(k => [k.row, k.value])).toEqual([
    [0, 30],
    [1, null],
  ]);
  for (const row of [2, 3, 4, 5, 6, 7, -1]) expect(made.keysOf(row)).toEqual([]);
  const none = [errorBars({ x: [], y1: [], y2: [], color: RED })];
  expect(geometryOf(plot(host(), { ...PIXELS, marks: none, use: [geometry()] }))!.items()).toEqual([]);
});

test('keysOf() lists an error bar after what it stands on, whatever the order of the marks, and box() of a row is never its own', () => {
  const x = [40, 80];
  const over = (group?: string) => errorBars({ x, y1: [20, 20], y2: [90, 90], group, color: RED });
  const under = (group: string, y: number[]) => dots({ x, y, r: [4, 4], group, color: BLUE });
  const marks = [over('a'), over('b'), over('c'), over(), under('a', [50, NaN]), under('b', [60, 60])];
  const made = geometryOf(plot(host(), { ...PIXELS, marks, use: [geometry()] }))!;
  const items = made.items();
  const said = (row: number, of?: string) =>
    made.keysOf(row, of).map(key => {
      const { kind, seriesId } = items.find(k => k.key === key)!;
      return `${kind} ${seriesId}`;
    });
  const rest = ['errorBar c', 'errorBar undefined'];
  expect(said(0)).toEqual([...rest, 'dot a', 'errorBar a', 'dot b', 'errorBar b']);
  expect(said(0, 'a')).toEqual(['dot a', 'errorBar a']);
  expect(said(1, 'a')).toEqual(['errorBar a']);
  expect(made.box('a', 0)).toEqual(items.find(k => k.kind === 'dot' && k.seriesId === 'a')!.box);
  expect([made.box('a', 1), made.box('c', 0)]).toEqual([undefined, undefined]);
});

test.each<
  [
    string,
    Partial<Options>,
    open: number,
    high: number,
    low: number,
    close: number,
    body: number[],
    ink: number[],
  ]
>([
  ['rising', {}, 40, 90, 20, 70, [30, 50, 40, 70], [30, 50, 20, 90]],
  ['falling', {}, 70, 90, 20, 40, [30, 50, 40, 70], [30, 50, 20, 90]],
  ['with no wick', {}, 40, 70, 40, 70, [30, 50, 40, 70], [30, 50, 40, 70]],
  ['below zero', { y: bare([-126, 0]) }, -86, -36, -106, -56, [30, 50, 40, 70], [30, 50, 20, 90]],
  ['whose body passes its wick', {}, 40, 60, 50, 70, [30, 50, 40, 70], [30, 50, 40, 70]],
  ['rising on a reversed y', { y: bare([126, 0]) }, 56, 106, 36, 86, [30, 50, 40, 70], [30, 50, 20, 90]],
  ['falling on a reversed y', { y: bare([126, 0]) }, 86, 106, 36, 56, [30, 50, 40, 70], [30, 50, 20, 90]],
  ['on a reversed x', { x: bare([154, 0]) }, 40, 90, 20, 70, [104, 124, 40, 70], [104, 124, 20, 90]],
  [
    'on a reversed x and y',
    { x: bare([154, 0]), y: bare([126, 0]) },
    56,
    106,
    36,
    86,
    [104, 124, 40, 70],
    [104, 124, 20, 90],
  ],
])(
  'geometry() boxes the body of a candle and inks it with its wick, as painted: %s',
  (_, options, open, high, low, close, body, ink) => {
    for (const dpr of [1, 2])
      atDensity(dpr, () => {
        const { flat, layered } = drawnTwice({ ...PIXELS, ...options }, col =>
          candlestick({
            x: col(40),
            open: col(open),
            high: col(high),
            low: col(low),
            close: col(close),
            width: 20,
            label: 'a',
            color: RED,
          }),
        );
        const { item } = flat;
        expect([item.kind, item.row, item.value]).toEqual(['candle', 0, close]);
        expect(item.box).toEqual(pixelBox(...(body as [number, number, number, number])));
        expect(item.ink).toEqual(pixelBox(...(ink as [number, number, number, number])));
        for (const { ink: seen, read, hit } of [flat, layered]) {
          expect(seen).toEqual(item.ink);
          const { x1, x2, y1, y2 } = item.box;
          const half = 0.5 / dpr;
          // A candle answers beside its wick alone.
          if (Math.abs(high - low) >= Math.abs(close - open))
            for (const x of [x1 + half, x2 - half])
              expect([y1 + half, y2 - half].map(y => hit(x, y))).toEqual([0, 0]);
          const at = (x: number, y: number) => pureRed(read(x - half, y - half));
          for (const y of [y1 + half, y2 - half])
            expect([x1 - half, x1 + half, x2 - half, x2 + half].map(x => at(x, y))).toEqual([
              false,
              true,
              true,
              false,
            ]);
          for (const y of [y1 - half, y2 + half]) expect(at(x1 + half, y)).toBe(false);
        }
      });
  },
);

test('geometry() keeps a device pixel of a candle that closes where it opens, and of one narrower than that', () => {
  for (const dpr of [1, 2])
    atDensity(dpr, () => {
      const el = host();
      const one = (o: object) =>
        candlestick({
          x: [40],
          open: [40],
          high: [40],
          low: [40],
          close: [40],
          width: 20,
          label: 'a',
          color: RED,
          ...o,
        });
      const made = geometryOf(plot(el, { ...PIXELS, marks: [one({})], use: [geometry()] }))!;
      const [{ box, ink }] = made.items() as [GeometryItem];
      expect([box.y2 - box.y1, box.x2 - box.x1]).toEqual([1 / dpr, 20]);
      expect([box, ink]).toEqual([inkBox(el, pureRed), inkBox(el, pureRed)]);
      const down = host();
      const upside = { ...PIXELS, x: bare([154, 0]), y: bare([126, 0]), marks: [one({})] };
      const flipped = geometryOf(plot(down, { ...upside, use: [geometry()] }))!.items()[0]!;
      expect([flipped.box.y2 - flipped.box.y1, flipped.box.x2 - flipped.box.x1]).toEqual([1 / dpr, 20]);
      expect(flipped.ink).toEqual(inkBox(down, pureRed));
      const thin = host();
      const wick = { width: 0.1, high: [90], low: [20] };
      const narrow = geometryOf(
        plot(thin, { ...PIXELS, marks: [one(wick)], use: [geometry()] }),
      )!.items()[0]!;
      expect(narrow.box.x2 - narrow.box.x1).toBe(1 / dpr);
      expect(narrow.ink).toEqual(inkBox(thin, pureRed));
    });
});

const HEAT = sequential({ stops: [BLUE, RED], domain: [0, 1] });
const boxed = (options: Partial<Options>, o: HeatmapOptions) =>
  geometryOf(plot(host(), { ...PIXELS, ...options, marks: [heatmap(o)], use: [geometry()] }))!;

test.each([
  [1, 7, 7],
  [1, 8, 8],
  [1, 9, 7],
  [1.5, 7, 9],
  [1.5, 8, 9],
  [2, 7, 7],
  [2, 8, 9],
])(
  'geometry() boxes a cell of a heatmap as painted, without its gap: at a density of %d, %d by %d px',
  (dpr, w, h) => {
    const gap = Math.min(w, h) < 8 ? 0 : Math.round(dpr) / dpr;
    atDensity(dpr, () => {
      for (const flip of [false, true])
        for (const back of [false, true])
          for (const row of [0, 4]) {
            const el = host();
            const x: [number, number] = back ? [10 + 3 * w, 10] : [10, 10 + 3 * w];
            const y: [number, number] = back ? [20 + 2 * h, 20] : [20, 20 + 2 * h];
            const values = Array.from({ length: 6 }, (_, i) => +(i === row));
            const made = geometryOf(
              plot(el, {
                ...PIXELS,
                ...(flip && { x: bare([154, 0]), y: bare([126, 0]) }),
                marks: [heatmap({ values, columns: 3, x, y, label: 'a', color: HEAT })],
                use: [geometry()],
              }),
            )!;
            const { kind, value, box, ink } = made.items('a')[row]!;
            expect([kind, value, made.box('a', row), ink]).toEqual(['cell', 1, box, box]);
            // Column 0 has an edge of the grid, and half its gap at the other; column 1 a half at each.
            const wide = row ? w - gap : w - gap / 2;
            expect(Math.abs(box.x2 - box.x1 - wide)).toBeLessThanOrEqual(0.5 / dpr);
            expect(Math.abs(box.y2 - box.y1 - (h - gap / 2))).toBeLessThanOrEqual(0.5 / dpr);
            const seen = inkBox(el, pureRed);
            for (const side of ['x1', 'x2', 'y1', 'y2'] as const)
              if (dpr === 1.5) expect(Math.abs(seen[side] - box[side])).toBeLessThanOrEqual(0.5 / dpr + 1e-9);
              else expect(seen[side]).toBeCloseTo(box[side], 9);
          }
    });
  },
);

test('geometry() boxes each finite cell of a heatmap, off the plot too, at its value on any axis, and nothing of an empty one', () => {
  const values = [1, NaN, Infinity, -4, 0];
  const y = { ...log({ label: '' }), domain: [0, 2] as [number, number] };
  const made = boxed({ x: bare([-0.5, 1.5]), y }, { values, columns: 3.9, label: 'a', y: [0, 2] });
  expect(made.items().map(k => [k.kind, k.row, k.value])).toEqual([
    ['cell', 0, 1],
    ['cell', 3, -4],
    ['cell', 4, 0],
  ]);
  for (const row of [1, 2, 5, -1, 0.5, NaN]) expect([row, made.keysOf(row)]).toEqual([row, []]);
  const [first, off] = [
    boxed({ x: bare([5, 9]) }, { values, columns: 3 }),
    boxed({ x: bare([1.5, 9]) }, { values: [1, 2, 3], columns: 3 }),
  ];
  expect([first.items(), first.keysOf(0)]).toEqual([[], [expect.any(String)]]);
  expect(first.box(first.keysOf(0)[0]!)!.x2).toBeLessThan(first.plot.x1);
  expect(off.items().map(k => k.row)).toEqual([2]);
  for (const columns of [NaN, 0, Infinity])
    expect(boxed({}, { values: [1, 2], columns }).keysOf(1)).toHaveLength(1);
  for (const o of [{ values: [] }, { values: [1], x: [5, 5] }, { values: [1], y: [5, 5] }, { values: [NaN] }])
    expect(boxed({}, { columns: 1, ...o } as HeatmapOptions).keysOf(0)).toEqual([]);
});

test('geometry() gives cells that share a pixel their own extents, and lists those in the window by their values', () => {
  const row = (n: number) => new Float64Array(n).fill(1);
  const shared = boxed({}, { values: row(616), columns: 616, x: [0, 154], label: 'a' });
  const { x1, x2 } = shared.box('a', 5)!;
  expect([x1 - shared.plot.x1, x2 - x1]).toEqual([expect.closeTo(1.25), expect.closeTo(0.25)]);
  const half = boxed({ x: bare([0, 10_000]) }, { values: row(20_000), columns: 20_000, x: [0, 20_000] });
  expect(half.items()).toHaveLength(10_000);
  const lo = 1.797e12;
  for (const dpr of [1, 2])
    atDensity(dpr, () => {
      for (const domain of [
        [lo, lo + 1],
        [lo + 1, lo],
      ] as [number, number][])
        for (const o of [{ width: 1234.5 }, { width: 200, height: 20 }]) {
          const margin = { top: 1.3, right: 10.8, bottom: 2.1, left: 30.2 };
          const across = { values: row(3), columns: 3, x: [lo - 1, lo + 2] as [number, number] };
          const up = { values: row(3), columns: 1, y: [lo - 1, lo + 2] as [number, number] };
          for (const made of [
            boxed({ ...o, margin, x: bare(domain), y: bare([-0.5, 0.5]) }, across),
            boxed({ ...o, margin, y: bare(domain), x: bare([-0.5, 0.5]) }, up),
          ])
            expect([dpr, domain, made.items().map(k => k.row)]).toEqual([dpr, domain, [1]]);
        }
    });
});

test.each([
  [0, 1, 8192],
  [0.5, 1, 4096],
  [0, 0.25, 2048],
])(
  'geometry() lists every cell far smaller than a pixel between %d and %d of a grid one ms wide, either way along either axis',
  (from, to, count) => {
    const t = 1.797e12;
    const values = new Float64Array(8192).fill(1);
    const shown = [t + from, t + to] as [number, number];
    for (const dpr of [1, 2])
      atDensity(dpr, () => {
        for (const domain of [shown, shown.toReversed() as [number, number]])
          for (const ends of [
            [t, t + 1],
            [t + 1, t],
          ] as [number, number][])
            for (const made of [
              boxed({ x: bare(domain), y: bare([-0.5, 0.5]) }, { values, columns: 8192, x: ends }),
              boxed({ y: bare(domain), x: bare([-0.5, 0.5]) }, { values, columns: 1, y: ends }),
            ]) {
              const rows = made.items().map(k => k.row!);
              const first = ends[0] === t ? from * 8192 : 8192 - to * 8192;
              expect([dpr, domain, ends, rows.length, rows[0]]).toEqual([dpr, domain, ends, count, first]);
            }
      });
  },
);

test('geometry() lists no cell of a heatmap with only its gap in the window, and the same cell where it has no gap', () => {
  const cells = { values: [1, 1, 1], columns: 3, x: [-19.8, 40.2] as [number, number] };
  const rows = (height: number) =>
    boxed({}, { ...cells, y: [0, height] })
      .items()
      .map(k => k.row);
  expect([rows(20), rows(4)]).toEqual([
    [1, 2],
    [0, 1, 2],
  ]);
});

test('geometry() reports a heatmap for a new grid or new values, not for equal ones, and each snapshot keeps its own', () => {
  const values = new Float64Array([1, 2]);
  const x: [number, number] = [0, 80];
  const marks = (o: Partial<HeatmapOptions> = {}) => [
    heatmap({ values: values.subarray(), columns: 2, x, y: [0, 100], label: 'a', ...o }),
  ];
  const { got, chart } = reported({ ...PIXELS, marks: marks() });
  chart.update({ marks: marks({ x: [0, 80] }) });
  chart.update({ marks: marks({ color: HEAT }) });
  chart.update({ focused: 'a' });
  expect(got).toHaveLength(1);
  chart.update({ marks: marks({ x: [0, 40] }) });
  chart.update({ marks: marks({ x: [0, 40], columns: 1 }) });
  values[0] = 5;
  chart.update({ marks: marks({ x: [0, 40], columns: 1 }) });
  values.fill(9);
  x.fill(0);
  chart.destroy();
  const seen = got.slice(0, 4).map(g => {
    const { box, value } = g!.items()[0]!;
    return [Math.round(box.x2 - box.x1), value];
  });
  expect(seen).toEqual([
    [40, 1],
    [20, 1],
    [40, 1],
    [40, 5],
  ]);
});

const tinted = (p: number[]) => p[3]! > 0;
for (const dpr of [1, 2])
  test.each<[string, Partial<Options>, object, box: number[], ink: number[]]>([
    ['with whiskers', {}, {}, [30, 50, 40, 70], [29.25, 50.75, 19.25, 90.75]],
    [
      'with a wide median on its edge',
      {},
      { median: 70, max: 70, medianWidth: 6 },
      [30, 50, 40, 70],
      [29.25, 50.75, 19.25, 73],
    ],
    [
      'of one value',
      {},
      { min: 40, q1: 40, median: 40, q3: 40, max: 40 },
      [30, 50, 40, 40],
      [29.25, 50.75, 39.25, 40.75],
    ],
    [
      'on a reversed y',
      { y: bare([126, 0]) },
      { min: 36, q1: 56, median: 66, q3: 86, max: 106 },
      [30, 50, 40, 70],
      [29.25, 50.75, 19.25, 90.75],
    ],
    ['on a reversed x', { x: bare([154, 0]) }, {}, [104, 124, 40, 70], [103.25, 124.75, 19.25, 90.75]],
    ['with hidden whiskers', {}, { whiskers: 0 }, [30, 50, 40, 70], [29.25, 50.75, 39.25, 70.75]],
    ['with faint whiskers', {}, { whiskers: 0.3 }, [30, 50, 40, 70], [29.25, 50.75, 19.25, 90.75]],
  ])(
    `at a density of ${dpr} geometry() boxes a box from q1 to q3 and inks it with its whiskers and strokes: %s`,
    (_, options, o, body, ink) => {
      atDensity(dpr, () => {
        const row = { x: 40, min: 20, q1: 40, median: 60, q3: 70, max: 90, ...o };
        const { flat, layered } = drawnTwice(
          { ...PIXELS, ...options },
          col => {
            const { x, min, q1, median, q3, max, ...more } = Object.fromEntries(
              Object.entries(row).map(([k, v]) => [k, /^(medianWidth|whiskers)$/.test(k) ? v : col(v)]),
            ) as Record<string, Col>;
            return box({
              x: x!,
              min: min!,
              q1: q1!,
              median: median!,
              q3: q3!,
              max: max!,
              width: 20,
              label: 'a',
              color: RED,
              fill: 'rgb(0,0,255)',
              ...more,
            });
          },
          tinted,
        );
        const { item } = flat;
        expect([item.kind, item.row, item.value]).toEqual(['box', 0, row.median]);
        const { x1, x2, y1, y2 } = item.box;
        for (const { read, hit } of y2 > y1 ? [flat, layered] : []) {
          // The fill alone, 3 px off the bottom and 6 off the top, clear of the outline and of the widest median.
          for (const x of [x1 + 2, x2 - 3])
            expect([y1 + 6, y2 - 4].map(y => read(x, y))).toEqual([
              [0, 0, 255, 64],
              [0, 0, 255, 64],
            ]);
          for (const x of [x1 + 2, x2 - 3]) expect([y1 - 5, y2 + 2].map(y => read(x, y)[3])).toEqual([0, 0]);
          for (const x of [x1, x2 - 1 / dpr]) expect(read(x, y2 - 4)[0]).toBeGreaterThan(100);
          const half = 0.5 / dpr;
          for (const x of [x1 + half, x2 - half])
            expect([y1 - half, y1 + half, y2 - half, y2 + half].map(y => hit(x, y))).toEqual([
              undefined,
              0,
              0,
              undefined,
            ]);
        }
        expect(item.box).toEqual(pixelBox(...(body as [number, number, number, number])));
        expect(item.ink).toEqual(pixelBox(...(ink as [number, number, number, number])));
        for (const { ink: seen } of [flat, layered])
          for (const k of ['x1', 'x2', 'y1', 'y2'] as const)
            // The canvas gives the outline of a box of no height no sides.
            expect([
              k,
              Math.abs(seen[k] - item.ink[k]) < 1.01 / dpr + (body[2] === body[3] ? 0.75 : 0),
            ]).toEqual([k, true]);
      });
    },
  );

test('a box off the plot is no item in view for whiskers that are hidden, and keeps its box', () => {
  const one = (whiskers?: number) =>
    box({ x: [1], min: [5], q1: [20], median: [21], q3: [22], max: [30], whiskers, label: 'a', color: RED });
  for (const [whiskers, listed] of [
    [undefined, 1],
    [0, 0],
  ] as const) {
    const el = host();
    const o = { ...ROOM, x: bare([0, 2]), y: bare([0, 10]), marks: [one(whiskers)], use: [geometry()] };
    const made = geometryOf(plot(el, o))!;
    expect(made.items()).toHaveLength(listed);
    expect(Number.isFinite(inkBox(el, tinted).x1)).toBe(listed > 0);
    expect(made.keysOf(0)).toHaveLength(1);
    expect(made.box('a', 0)!.y2).toBeLessThan(made.plot.y1);
  }
});

test('candles and boxes on reversed axes are painted as their mirror image on axes that are not', () => {
  const at = [0.2, 0.45, 0.7];
  // Values v and 1 - v, off the ties of rounding, where a mirror image can be a pixel off.
  const five = [
    [0.113, 0.313, 0.473, 0.713, 0.913],
    [0.213, 0.413, 0.613, 0.653, 0.813],
    [0.113, 0.213, 0.413, 0.873, 0.933],
  ];
  const column = (i: number) => five.map(row => row[i]!);
  const flip = (v: number[]) => v.map(k => 1 - k);
  const kinds: Record<string, (col: Column, x: number[], down: boolean) => Mark> = {
    candle: (col, x, down) => {
      const [low, open, , close, high] = [0, 1, 2, 3, 4].map(i =>
        col(...(down ? flip(column(i)) : column(i))),
      );
      const ends = down ? { low: high!, high: low! } : { low: low!, high: high! };
      return candlestick({ x: col(...x), open: open!, close: close!, ...ends, width: 0.131, color: RED });
    },
    box: (col, x, down) => {
      const v = [0, 1, 2, 3, 4].map(i => col(...(down ? flip(column(i)) : column(i))));
      const [min, q1, median, q3, max] = down ? v.reverse() : v;
      return box({
        x: col(...x),
        min: min!,
        q1: q1!,
        median: median!,
        q3: q3!,
        max: max!,
        width: 0.131,
        radius: 5,
        fill: gradient(0.9, 0.1),
        color: RED,
      });
    },
  };
  for (const [kind, make] of Object.entries(kinds))
    for (const nth of [0, 1]) {
      const drawn = (across: boolean, down: boolean) => {
        const el = host();
        const mark = make((...v) => v, across ? flip(at) : at, down);
        const chart = plot(el, {
          ...ROOM,
          grid: false,
          x: bare(across ? [1, 0] : [0, 1]),
          y: bare(down ? [1, 0] : [0, 1]),
          marks: [nth ? lifted(mark) : mark],
        });
        const copy = new OffscreenCanvas(ROOM.width, ROOM.height).getContext('2d')!;
        copy.drawImage(el.querySelectorAll('canvas')[nth]!, 0, 0);
        chart.destroy();
        return copy.getImageData(0, 0, ROOM.width, ROOM.height).data;
      };
      const upright = drawn(false, false);
      expect(upright.some(v => v)).toBe(true);
      for (const [across, down] of [
        [true, false],
        [false, true],
        [true, true],
      ] as const)
        expect([kind, nth, across, down, drift(upright, drawn(across, down)) <= 3]).toEqual([
          kind,
          nth,
          across,
          down,
          true,
        ]);
    }
});

test('a candle and a box with a number missing are no item, and one scrolled off keeps its box', () => {
  const x = [20, 40, 60, 140];
  const kinds: Record<string, (gap: number) => Mark> = {
    candle: gap =>
      candlestick({
        x,
        open: [40, 40, 40, 40],
        high: [90, gap, 90, 90],
        low: [20, 20, 20, 20],
        close: [70, 70, gap, 70],
        width: 9,
        label: 'a',
        color: RED,
      }),
    box: gap =>
      box({
        x,
        min: [20, 20, 20, 20],
        q1: [40, gap, 40, 40],
        median: [60, 60, gap, 60],
        q3: [70, 70, 70, 70],
        max: [90, 90, 90, 90],
        width: 9,
        label: 'a',
        color: RED,
      }),
  };
  for (const make of Object.values(kinds))
    for (const gap of [NaN, Infinity]) {
      const made = geometryOf(
        plot(host(), { ...PIXELS, view: { x: [0, 77] }, marks: [make(gap)], use: [geometry()] }),
      )!;
      expect(made.items().map(k => k.row)).toEqual([0]);
      expect([1, 2, 4].map(row => made.keysOf(row))).toEqual([[], [], []]);
      expect(made.box('a', 3)!.x1).toBeGreaterThan(made.plot.x2);
    }
});

test('geometry() reads the values of candles, boxes and error bars back from a log axis', () => {
  const y = log({ domain: [1, 100], label: '' });
  const lg = (v: number) => [Math.log10(v)];
  const marks = [
    candlestick({
      x: [0],
      open: lg(2),
      high: lg(20),
      low: lg(1),
      close: lg(10),
      group: 'candle',
      color: RED,
    }),
    box({ x: [0], min: lg(1), q1: lg(2), median: lg(5), q3: lg(10), max: lg(20), group: 'box', color: RED }),
    errorBars({ x: [0], y1: lg(2), y2: lg(20), point: lg(4), group: 'errorBar', color: RED }),
  ];
  const made = geometryOf(plot(host(), { ...PLAIN, y, marks, use: [geometry()] }))!;
  expect(made.items().map(k => [k.kind, k.value])).toEqual([
    ['candle', expect.closeTo(10)],
    ['box', expect.closeTo(5)],
    ['errorBar', expect.closeTo(4)],
  ]);
});

test('geometry() reports what moves an error bar, a candle or a box, each snapshot by its own numbers, and nothing for equal ones', () => {
  const kinds: Record<string, [columns: Record<string, number>, make: (c: Record<string, Col>) => Mark]> = {
    errorBars: [
      { x: 0.2, y1: 2, y2: 8, point: 5 },
      c => errorBars({ ...c, label: 'a', color: RED } as never),
    ],
    'lying errorBars': [
      { y: 5, x1: 0.2, x2: 0.7 },
      c => errorBars({ ...c, label: 'a', color: RED } as never),
    ],
    candle: [
      { x: 0.2, open: 3, high: 8, low: 2, close: 5 },
      c => candlestick({ ...c, label: 'a', color: RED } as never),
    ],
    box: [
      { x: 0.2, min: 1, q1: 3, median: 5, q3: 7, max: 9 },
      c => box({ ...c, label: 'a', color: RED } as never),
    ],
  };
  for (const [kind, [start, make]] of Object.entries(kinds))
    for (const name of Object.keys(start)) {
      const own = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, new Float64Array([v, NaN])]));
      const marks = () => [make(Object.fromEntries(Object.entries(own).map(([k, v]) => [k, v.subarray()])))];
      const { got, chart } = reported({ marks: marks() });
      chart.update({ marks: marks() });
      expect([kind, name, got.length]).toEqual([kind, name, 1]);
      own[name]![0]! += 0.5;
      chart.update({ marks: marks() });
      chart.update({ marks: marks() });
      expect([kind, name, got.length]).toEqual([kind, name, 2]);
      for (const v of Object.values(own)) v.fill(9);
      chart.destroy();
      const [was, now] = got.map(g => g!.items()[0]!);
      const value = start.point ?? start.close ?? start.median ?? null;
      expect([was!.value, now!.value]).toEqual([
        value,
        value !== null && ['point', 'close', 'median'].includes(name) ? value + 0.5 : value,
      ]);
      if (name !== 'point' && name !== 'median')
        expect([now!.box, now!.ink]).not.toEqual([was!.box, was!.ink]);
    }
  for (const [first, then] of [
    [{ cap: 4 }, { cap: 6 }],
    [{ width: 1 }, { width: 3 }],
  ]) {
    const bars = (o: object) => [errorBars({ x: [0], y1: [2], y2: [8], label: 'a', color: RED, ...o })];
    const { got, chart } = reported({ marks: bars(first!) });
    chart.update({ marks: bars(then!) });
    expect(got).toHaveLength(2);
    expect(got[1]!.items()[0]!.ink).not.toEqual(got[0]!.items()[0]!.ink);
  }
});

test('an error bar on each end of a window of times one millisecond long is listed, and one well past it is not', () => {
  const from = Date.UTC(2026, 11, 23);
  const x = [from - 1, from, from + 1, from + 2];
  const marks = [errorBars({ x, y1: [2, 2, 2, 2], y2: [8, 8, 8, 8], label: 'a', color: RED })];
  const o = { ...PLAIN, x: bare([from, from + 1]) };
  const made = geometryOf(plot(host(), { ...o, marks, use: [geometry()] }))!;
  expect(made.items().map(k => k.row)).toEqual([1, 2]);
});

test('box() of one row among 100,000 points makes no item of the others', () => {
  const x = Float64Array.from({ length: 100_000 }, (_, i) => i);
  const g = plot(host(), {
    ...PLAIN,
    x: bare([0, 99_999]),
    marks: [line({ x, y: x.map(v => v % 10), label: 'a', color: RED })],
    use: [geometry()],
  });
  const freeze = vi.spyOn(Object, 'freeze');
  onTestFinished(() => freeze.mockRestore());
  const made = geometryOf(g)!;
  const { x1 } = made.box('a', 50_000)!;
  expect(freeze.mock.calls.length).toBeLessThan(10);
  expect(x1).toBeCloseTo((made.plot.x1 + made.plot.x2) / 2, 1);
});

/** A chart whose reports are kept, with what each update adds to them. */
const reported = (options: Partial<Options> = {}, ...use: Feature[]) => {
  const got: (Geometry | undefined)[] = [];
  const el = host();
  const chart = plot(el, {
    ...PLAIN,
    marks: [bar({ x1: [0], x2: [0.5], y: [5], label: 'a', color: RED })],
    ...options,
    use: [geometry(g => got.push(g)), ...use],
  });
  return { got, el, chart };
};

test('geometry() reports after the first draw and each change that moves a bar, by value, and not for a hover or a focus', () => {
  const make = (y = 5, more: Partial<BarOptions> = {}) =>
    [
      bar({
        x: new Float64Array([0, 1]),
        y: [y, 2],
        stack: 's',
        label: 'a',
        color: RED,
        text: () => '',
        ...more,
      } as BarOptions),
      bar({ x: [0, 1], y: [1, 1], stack: 's', label: 'b', color: BLUE }),
    ] as Mark[];
  const { got, el, chart } = reported({ marks: make(), dim: 0.3 }, hoverFocus());
  expect(got).toHaveLength(1);
  expect(geometryOf(chart)).toBe(got[0]);
  expect(pixel(el, 60, 68)).toEqual(BLUE_PIXEL);
  hover(el, 60, 120);
  expect(pixel(el, 60, 68)).not.toEqual(BLUE_PIXEL);
  chart.update({ focused: 'b' });
  chart.update({ marks: make() });
  chart.update({ marks: make(), x: bare([-0.5, 1.5]) });
  chart.update({});
  expect(got).toHaveLength(1);
  expect(geometryOf(chart)).toBe(got[0]);
  const steps: (() => void)[] = [
    () => chart.update({ marks: make(6) }),
    () => chart.update({ marks: make(6, { maxWidth: 9 }) }),
    () => chart.update({ y: bare([0, 20]) }),
    () => chart.update({ view: { x: [0, 1] } }),
    () => chart.update({ width: 220 }),
    () => chart.update({ hidden: ['b'] }),
    () => chart.update({ hidden: [] }),
  ];
  steps.forEach((step, i) => {
    step();
    expect(got).toHaveLength(i + 2);
    expect(geometryOf(chart)).toBe(got.at(-1));
  });
  expect(got.at(-2)!.items('b')).toEqual([]);
  chart.destroy();
  expect(got).toHaveLength(steps.length + 1);
  expect(geometryOf(chart)).toBeUndefined();
});

test('geometry() reports a typed array written in place and passed as a new view, and an axis read in another base', () => {
  const y = new Float64Array([5]);
  const marks = () => [bar({ x1: [0], x2: [0.5], y: y.subarray(), label: 'a', color: RED })];
  const { got, chart } = reported({ marks: marks() });
  const before = got[0]!.box('a', 0)!;
  y[0] = 7;
  chart.update({ marks: marks() });
  expect(got).toHaveLength(2);
  expect(got[1]!.box('a', 0)!.y1).toBeLessThan(before.y1);

  const powers = (base: number) => ({ ...log({ label: '', base }), domain: [0, 10] as [number, number] });
  const based = reported({ y: powers(10) });
  expect(based.got[0]!.items()[0]!.value).toBe(1e5);
  based.chart.update({ y: powers(10) });
  expect(based.got).toHaveLength(1);
  based.chart.update({ y: powers(2) });
  expect(based.got.map(g => g!.items()[0]!.value)).toEqual([1e5, 32]);
});

test.each([
  ['short', 1],
  ['long', 5000],
])(
  'geometry() reports a %s typed array only once its numbers change, in a new view or a new array, and does not loop',
  (_, n) => {
    for (const arranged of [{ stack: 's' }, { dodge: 'd' }])
      for (const anew of [(v: Float64Array) => v.subarray(0), (v: Float64Array) => v.slice()]) {
        const y = new Float64Array(n).fill(5);
        const x = Float64Array.from(y, (_v, i) => i / n);
        const marks = (v = anew(y)) =>
          [bar({ x: x.subarray(0), y: v, ...arranged, label: 'a', color: RED })] as Mark[];
        const got: Geometry[] = [];
        let chart: Chart | undefined;
        const report = (g?: Geometry) => {
          got.push(g!);
          if (chart && got.length < 10) chart.update({ marks: marks() });
        };
        chart = plot(host(), { ...PLAIN, marks: marks(), use: [geometry(report)] });
        const row = n >> 1 && (n >> 1) + 1;
        chart.update({ marks: marks() });
        expect(got).toHaveLength(1);
        y[row] = 7;
        chart.update({ marks: marks() });
        expect(got).toHaveLength(2);
        expect(got[1]!.items()[row]!.value).toBe(7);

        const view = anew(y);
        chart.update({ marks: marks(view) });
        view[row] = y[row] = 3;
        chart.update({ focused: 'a' });
        expect(got).toHaveLength(2);
        chart.update({ marks: marks() });
        expect(got).toHaveLength(3);
        expect(geometryOf(chart)).toBe(got[2]);
        expect(got[2]!.items()[row]!.value).toBe(3);
      }
  },
);

type Memory = Float64Array | number[];
const PASSED: [string, () => Memory, (v: Memory) => Memory][] = [
  ['view', () => new Float64Array([5, 3]), v => (v as Float64Array).subarray(0)],
  ['array', () => new Float64Array([5, 3]), v => v.slice()],
  ['list', () => [5, 3], v => v.slice()],
];

test.each(
  ([{}, { dodge: 'd' }, { stack: 's' }] as const).flatMap(arranged =>
    PASSED.map(
      ([name, own, pass]) => [Object.keys(arranged)[0] ?? 'free', name, arranged, own, pass] as const,
    ),
  ),
)(
  'geometry() shows a %s bar as a new chart would, whatever was written in place and read before a new %s',
  (kind, _, arranged, own, pass) => {
    const made = (y: ArrayLike<number>, more = {}) =>
      bar({
        ...(kind === 'free' ? { x1: [0, 1], x2: [0.5, 1.5] } : { x: [0, 1] }),
        y,
        ...arranged,
        label: 'a',
        color: RED,
        ...more,
      } as BarOptions);
    const other = (v: number) => bar({ x1: [0], x2: [0.2], y: [v], label: 'b', color: BLUE });
    const between: Record<string, (a: Mark) => Partial<Options>> = {
      focus: () => ({ focused: 'a' }),
      width: () => ({ width: 220 }),
      domain: () => ({ y: bare([0, 20]) }),
      margin: () => ({ margin: { top: 7, right: 0, bottom: 0, left: 0 } }),
      'another mark': a => ({ marks: [a, other(2)] }),
    };
    const reads: Record<string, (g: Geometry) => unknown> = {
      nothing: () => 0,
      'a box': g => g.box('a', 0),
      'the items': g => g.items(),
    };
    const seen = (g?: Geometry) => g!.items().map(({ value, box }) => ({ value, box }));
    for (const [step, options] of Object.entries(between))
      for (const last of [5, 7]) {
        const marks = (a: Mark) => (step === 'another mark' ? [a, other(2)] : [a]);
        const fresh = plot(host(), {
          ...PLAIN,
          ...options(made([last, 3])),
          marks: marks(made([last, 3])),
          use: [geometry()],
        });
        const want = seen(geometryOf(fresh));
        fresh.destroy();
        for (const [read, reading] of Object.entries(reads))
          for (const listened of [true, false]) {
            const at = [step, read, last, listened];
            const got: Geometry[] = [];
            const y = own();
            const first = made(y);
            const chart = plot(host(), {
              ...PLAIN,
              marks: step === 'another mark' ? [first, other(1)] : [first],
              use: [geometry(listened ? g => got.push(g!) : undefined)],
            });
            reading(geometryOf(chart)!);
            y[0] = 7;
            chart.update(options(first));
            reading(geometryOf(chart)!);
            y[0] = last;
            chart.update({ marks: marks(made(pass(y))) });
            expect([at, seen(geometryOf(chart))]).toEqual([at, want]);
            if (listened) {
              expect(got.at(-1)).toBe(geometryOf(chart));
              const told = got.length;
              chart.update({ marks: marks(made(pass(y))) });
              expect([at, got.length]).toEqual([at, told]);
            }
            chart.destroy();
          }
      }
  },
);

/** The mark, and what a stack or a dodge draws it as, with each boxes() call counted. */
const boxesCounted = (mark: Mark, calls: { n: number }): Mark => {
  const spied = (k: Mark): Mark => ({ ...k, boxes: (...of) => (calls.n++, k.boxes!(...of)) });
  const { arrange } = mark;
  return {
    ...spied(mark),
    ...(arrange && { arrange: { ...arrange, lay: k => arrange.lay(k).map(spied) } }),
  };
};

test.each(BARS)(
  'geometry() lays out no box before one is read, and a snapshot read late shows its own draw: %s',
  (_, options, of) => {
    const calls = { n: 0 };
    const memory: Float64Array[] = [];
    const col: Column = (...v) => {
      const whole = Float64Array.from(v);
      memory.push(whole);
      return whole.subarray(0);
    };
    const made = (column: Column) =>
      of(column).map((o, i) => bar({ ...o, label: INKS[i]![0], color: RED } as BarOptions));
    const marks = () => made(col).map(k => boxesCounted(k, calls));
    const seen = (g?: Geometry) =>
      g!.items().map(({ seriesId, value, box, stack }) => ({ seriesId, value, box, stack }));
    const steps: Partial<Options>[] = [options, { ...options, view: { x: [0, 1] } }];
    const want = steps.map(o =>
      seen(geometryOf(plot(host(), { ...o, marks: made((...v) => v), use: [geometry()] }))),
    );
    const { got, chart } = reported({ ...options, marks: marks() });
    chart.update({ marks: marks() });
    expect(got).toHaveLength(1);
    chart.update({ view: { x: [0, 1] } });
    chart.update({ marks: marks() });
    expect(got).toHaveLength(2);
    expect(geometryOf(chart)).toBe(got[1]);
    expect(calls.n).toBe(0);
    for (const v of memory) v.fill(9);
    expect(got.map(seen)).toEqual(want);
    expect(got.map(seen)).toEqual(want);
    expect(calls.n).toBe(2 * want[0]!.length);
    chart.update({ marks: marks() });
    expect(got).toHaveLength(2);
  },
);

test('geometry() reports a change of less than a pixel in any column a bar is laid by, and none for equal numbers in other memory', () => {
  const kinds: [Partial<Options>, object, Record<string, number>][] = [
    [PLAIN, {}, { x1: 0.2, x2: 0.7, y: 5 }],
    [PLAIN, {}, { x1: 0.2, x2: 0.7, y1: 1, y2: 5 }],
    [UPSIDE, {}, { x: 5, y1: 0.2, y2: 0.7 }],
    [PLAIN, { dodge: 'd', maxWidth: 9 }, { x: 0.2, y: 5 }],
    [PLAIN, { stack: 's' }, { x: 0.2, y: 5 }],
    [UPSIDE, { stack: 's', horizontal: true, maxWidth: 9 }, { x: 5, y: 0.2 }],
  ];
  const ways: [string, (v: number) => Memory, (v: Memory) => Memory][] = [
    ['view', v => new Float64Array([v, NaN]), v => (v as Float64Array).subarray(0)],
    ['list', v => [v, NaN], v => v.slice()],
  ];
  for (const [options, more, start] of kinds)
    for (const [way, own, pass] of ways)
      for (const name of Object.keys(start)) {
        const at = [way, name, more];
        const columns = Object.fromEntries(Object.entries(start).map(([c, v]) => [c, own(v)]));
        const marks = (of: Record<string, Memory>) => [
          bar({
            ...Object.fromEntries(Object.entries(of).map(([c, v]) => [c, pass(v)])),
            ...more,
            label: 'a',
            color: RED,
          } as unknown as BarOptions),
        ];
        const { got, chart } = reported({ ...options, marks: marks(columns) });
        columns[name]![0]! += 0.001;
        chart.update({ marks: marks(columns) });
        expect([at, got.length]).toEqual([at, 2]);
        expect(got[1]!.box('a', 0)).toEqual(got[0]!.box('a', 0));

        const equal = Object.fromEntries(Object.entries(columns).map(([c, v]) => [c, own(v[0]!)]));
        for (const v of Object.values(columns)) v[0] = 9;
        chart.update({ marks: marks(equal) });
        expect([at, got.length]).toEqual([at, 2]);
        chart.update({ marks: marks(columns) });
        expect([at, got.length]).toEqual([at, 3]);
        chart.destroy();
      }
});

test('geometry() holds each unread snapshot of 5, 7 and 5 again to its own numbers, whatever changed between', () => {
  const between: Partial<Options>[] = [
    {},
    { focused: 'a' },
    { width: 220 },
    { y: bare([0, 20]) },
    { marks: [flat(0.5)] },
  ];
  for (const arranged of [
    { x1: [0], x2: [0.5] },
    { x: [0], stack: 's' },
    { x: [0], dodge: 'd' },
  ])
    for (const step of between) {
      const y = new Float64Array([5]);
      const marks = () => [
        bar({ ...arranged, y: y.subarray(), label: 'a', color: RED } as BarOptions),
        ...(step.marks ?? []),
      ];
      const { got, chart } = reported({ marks: marks() });
      y[0] = 7;
      chart.update({ ...step, marks: marks() });
      y[0] = 5;
      chart.update({ marks: marks() });
      chart.update({ marks: marks() });
      y[0] = 1;
      expect([step, got.map(g => g!.items()[0]!.value)]).toEqual([step, [5, 7, 5]]);
      const tops = got.map(g => g!.box('a', 0)!.y1);
      expect(tops[1]).not.toBe(tops[2]);
    }
});

test('geometry() reports rows added to a view, none left, and nothing for a mark beside it that has no geometry', () => {
  const y = new Float64Array([5, 3]);
  const marks = (n: number, beside: number) => [
    bar({ x: new Float64Array([0, 1]).subarray(0, n), y: y.subarray(0, n), dodge: 'd', color: RED }),
    lastDot({ x: [0, 1], y: [beside, 2], color: BLUE }),
  ];
  const { got, chart } = reported({ marks: marks(1, 1) });
  for (const n of [2, 0]) chart.update({ marks: marks(n, 1) });
  chart.update({ marks: marks(0, 4) });
  chart.update({ marks: marks(0, 4), focused: null });
  expect(got.map(g => g!.items().map(k => k.value))).toEqual([[5], [5, 3], []]);
});

test('geometry() copies at the draw, before other features run, and with the options a bar had then', () => {
  const y = new Float64Array([5]);
  const o = { x1: [0], x2: [0.5], y, gap: 0, label: 'a', color: RED };
  const got: Geometry[] = [];
  const chart = plot(host(), {
    ...PLAIN,
    marks: [bar(o)],
    use: [geometry(), onLayoutOf(() => void (y[0] = 7)), geometry(g => got.push(g!))],
  });
  o.gap = 6;
  chart.update({ marks: [bar({ ...o, y: y.subarray() })] });
  expect(got.map(g => g.items()[0]!.value)).toEqual([5, 7]);
  const [was, is] = got.map(g => g.box('a', 0)!);
  expect(was!.x2 - is!.x2).toBe(6);
});

test('geometry() reports numbers put back after a report of others, and not ones put back before it', () => {
  const y = new Float64Array([5]);
  const marks = () => [bar({ x1: [0], x2: [0.5], y: y.subarray(), label: 'a', color: RED })];
  const { got, chart } = reported({ marks: marks() });
  const values = () => got.map(g => g!.items()[0]!.value);
  y[0] = 7;
  chart.update({ focused: 'a' });
  expect(values()).toEqual([5]);
  y[0] = 5;
  chart.update({ marks: marks() });
  expect(values()).toEqual([5]);
  y[0] = 7;
  chart.update({ width: 220 });
  expect(values()).toEqual([5, 7]);
  y[0] = 5;
  chart.update({ marks: marks() });
  expect(values()).toEqual([5, 7, 5]);
  expect(geometryOf(chart)).toBe(got[2]);
});

test('geometry() reports nothing for a new view of no rows, and geometryOf() with no report takes a new view as new data', () => {
  const none = new Float64Array(0);
  const empty = () => [bar({ x1: none.subarray(), x2: none.subarray(), y: none.subarray(), color: RED })];
  const { got, chart } = reported({ marks: empty() });
  chart.update({ marks: empty() });
  expect(got).toHaveLength(1);

  const y = new Float64Array([5]);
  const marks = () => [bar({ x1: [0], x2: [0.5], y: y.subarray(), label: 'a', color: RED })];
  const quiet = plot(host(), { ...PLAIN, marks: marks(), use: [geometry()] });
  const before = geometryOf(quiet)!;
  expect(before.items()[0]!.value).toBe(5);
  y[0] = 7;
  quiet.update({ marks: marks() });
  expect(geometryOf(quiet)).not.toBe(before);
  expect(geometryOf(quiet)!.items()[0]!.value).toBe(7);
});

test('geometry() and geometryOf() read values by a new conversion with the same ends, and keep the snapshot for an equal one', () => {
  const ways = [
    { to: (v: number) => v, from: (v: number) => v },
    { to: Math.sqrt, from: (v: number) => v * v },
  ];
  const sides: [string, (way: number) => Partial<Options>, object][] = [
    [
      'upright',
      way => ({ y: { ...bare([0, 1]), ...ways[way] } }),
      { x1: [0, 0.5], x2: [0.4, 1], y: [0.5, NaN] },
    ],
    [
      'lying',
      way => ({ x: { ...bare([0, 1]), ...ways[way] }, y: bare([-0.5, 1.5]) }),
      { x: [0.5, NaN], y1: [0, 0.5], y2: [0.4, 1] },
    ],
    [
      'on y2',
      way => ({ y2: { ...bare([0, 1]), ...ways[way] } }),
      { x1: [0, 0.5], x2: [0.4, 1], y: [0.5, NaN], yAxis: 'y2' },
    ],
  ];
  for (const [side, axes, columns] of sides) {
    const options = (way: number) => {
      const o = axes(way);
      const again = <A extends object>(a?: A) =>
        a && 'from' in a ? { ...a, from: (v: number) => ways[way]!.from(v) } : a;
      return Object.fromEntries(
        Object.entries(o).map(([k, a]) => [k, again(a as object)]),
      ) as Partial<Options>;
    };
    const calls = { n: 0 };
    const marks = [boxesCounted(bar({ ...columns, label: 'a', color: RED } as BarOptions), calls)];
    const { got, chart } = reported({ ...options(0), marks });
    const quiet = plot(host(), { ...PLAIN, ...options(0), marks, use: [geometry()] });
    const first = geometryOf(quiet)!;
    for (const c of [chart, quiet]) c.update(options(0));
    expect([side, got.length, geometryOf(quiet) === first]).toEqual([side, 1, true]);
    for (const c of [chart, quiet]) c.update(options(1));
    expect([side, got.length, geometryOf(quiet) === first, calls.n]).toEqual([side, 2, false, 0]);
    expect([side, got.map(g => g!.items()[0]!.value)]).toEqual([side, [0.5, 0.25]]);
    expect(geometryOf(chart)).toBe(got[1]);
    expect(geometryOf(quiet)!.items()[0]!.value).toBe(0.25);
    chart.update(options(1));
    expect(got).toHaveLength(2);
  }
});

test('geometry() reports nothing for a ResizeObserver call with the size unchanged', () => {
  const calls: (() => void)[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        calls.push(cb);
      }
      observe() {}
      disconnect() {}
    },
  );
  onTestFinished(() => void vi.unstubAllGlobals());
  const got: (Geometry | undefined)[] = [];
  const el = host();
  const size = (css: string) => {
    el.style.cssText = css;
    for (const call of calls) call();
  };
  el.style.cssText = 'width:200px;height:160px';
  const chart = plot(el, {
    ...PLAIN,
    width: undefined,
    height: undefined,
    marks: [bar({ x1: [0], x2: [0.5], y: [5], label: 'a', color: RED })],
    use: [geometry(g => got.push(g))],
  });
  size('width:200px;height:160px');
  expect(got).toHaveLength(1);
  size('width:0;height:160px');
  size('width:0;height:160px');
  expect(got.slice(1)).toEqual([undefined]);
  expect(geometryOf(chart)).toBeUndefined();
  size('width:200px;height:160px');
  expect(got).toHaveLength(3);
  expect(got[2]).not.toBe(got[0]);
  expect(got[2]!.box('a', 0)).toEqual(got[0]!.box('a', 0));
  expect(got[2]!.box(got[0]!.keysOf(0)[0]!)).toBeUndefined();
});

test('a geometry held unread answers for its own draw after an update, another chart in its place and a destroy', () => {
  const marks = (y: number[]) => [
    bar({ x: [0, 1], y, stack: 's', label: 'a', color: RED }),
    bar({ x: [0, 1], y: [1, 1], stack: 's', label: 'b', color: BLUE }),
  ];
  const read = (g: Geometry) => [g.items().map(k => ({ ...k, key: '' })), g.box('b', 1), g.plot];
  const made = (el: HTMLElement) => plot(el, { ...PLAIN, marks: marks([3, 5]), use: [geometry()] });
  const want = read(geometryOf(made(host()))!);
  const el = host();
  const chart = made(el);
  const held = geometryOf(chart)!;
  expect(geometryOf(chart)).toBe(held);
  chart.update({ focused: 'a' });
  expect(geometryOf(chart)).toBe(held);
  chart.update({ marks: marks([1, 2]), width: 300, margin: { left: 60 }, y: bare([0, 40]) });
  const next = geometryOf(chart)!;
  expect(next).not.toBe(held);
  expect(next.box('b', 1)).not.toEqual(want[1]);
  chart.destroy();
  const other = geometryOf(made(el))!;
  expect(read(held)).toEqual(want);
  const [key] = held.keysOf(1, 'b');
  expect(held.box(key!)).toEqual(want[1]);
  for (const g of [next, other]) {
    expect(g.box(key!)).toBeUndefined();
    expect(g.rowsOf(key!)).toBeUndefined();
  }
});

test('geometry() reports an update made from inside a report once, and drops what it superseded', () => {
  const tall = (y: number) => [bar({ x1: [0], x2: [0.5], y: [y], label: 'a', color: RED })];
  const [first, second]: Geometry[][] = [[], []];
  let chart: Chart | undefined;
  const { chart: made } = reported(
    {},
    geometry(g => {
      first!.push(g!);
      if (chart && first!.length === 2) chart.update({ marks: tall(9) });
    }),
    geometry(g => second!.push(g!)),
  );
  chart = made;
  chart.update({ marks: tall(7) });
  expect(first).toHaveLength(3);
  expect(second).toEqual([first![0], first![2]]);
  expect(geometryOf(chart)).toBe(first![2]);
  expect(first![2]!.items()[0]!.value).toBe(9);
});

test('geometry() put before onLayout() is read in it at the same draw', () => {
  const read: [number, number][] = [];
  let chart: Chart | undefined;
  const { chart: made } = reported(
    {},
    onLayoutOf(l => {
      if (chart) read.push([geometryOf(chart)!.plot.x2, l.width - l.margin.right]);
    }),
  );
  chart = made;
  chart.update({ width: 260 });
  expect(read).toEqual([[243, 243]]);
});

const TIMED = { duration: 600, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' };
const single = (y: number) => [bar({ x1: [0], x2: [0.5], y: [y], label: 'a', color: RED })];

test('geometry() gives a move and a cross-fade the timing of animate(), and null for what is put up at once', () => {
  fakeClock();
  const { got, chart } = reported({ marks: single(5) }, animate({ duration: 600 }));
  const step = (change: Partial<Options>, wait = 700) => {
    const n = got.length;
    chart.update(change);
    expect(got).toHaveLength(n + 1);
    vi.advanceTimersByTime(wait);
    return got.at(-1)!.transition;
  };
  expect(got[0]!.transition).toBeNull();
  expect(step({ marks: single(6) }, 100)).toBeNull();
  vi.advanceTimersByTime(700);
  expect(step({ marks: single(7) })).toEqual(TIMED);
  expect(step({ marks: single(6), y: bare([0, 20]) })).toEqual(TIMED);
  expect(step({ marks: [bar({ x: [0, 1], y: [3, 4], label: 'a', color: RED })] }, 599)).toEqual(TIMED);
  const faded = got.at(-1)!;
  expect(step({ marks: single(8) }, 599)).toBeNull();
  expect(step({ marks: single(7) })).toBeNull();
  expect(step({ width: 220 })).toBeNull();
  expect(step({ marks: single(6), width: 240 })).toBeNull();
  expect(step({ view: { x: [0, 1] } })).toBeNull();
  expect(step({ marks: single(5), view: { x: [0, 1.2] } })).toBeNull();
  expect(step({ marks: [] })).toEqual(TIMED);
  expect(step({ marks: single(5) }, 100)).toEqual(TIMED);
  expect(step({ width: 200 })).toBeNull();
  expect(faded.transition).toEqual(TIMED);
});

test('geometry() gives no timing with nothing to animate by, with reduced motion and in a hidden tab', () => {
  fakeClock();
  const timing = (...use: Feature[]) => {
    const { got, chart } = reported({ marks: single(5) }, ...use);
    vi.advanceTimersByTime(700);
    chart.update({ marks: single(6) });
    return got.map(g => g!.transition);
  };
  expect(timing(animate({ duration: 0.5 }))).toEqual([null, { ...TIMED, duration: 0.5 }]);
  expect(timing()).toEqual([null, null]);
  for (const duration of [0, -1, NaN, Infinity]) expect(timing(animate({ duration }))).toEqual([null, null]);
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  onTestFinished(() => void delete (document as { hidden?: boolean }).hidden);
  expect(timing(animate())).toEqual([null, null]);
  delete (document as { hidden?: boolean }).hidden;
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation(q =>
    q.includes('reduced-motion')
      ? ({ matches: true, addEventListener() {}, removeEventListener() {} } as never)
      : real(q),
  );
  expect(timing(animate())).toEqual([null, null]);
});

const few = (y: number, key = 'few') => bar({ key, x: [0], y: [y], color: RED });
const lots = (y: number, key = 'lots') => lifted(bar({ key, x: [1], y: [y], color: BLUE }));
const lid = line({ key: 'lid', x: [0, 1], y: [9, 9], color: RED });
const cloudOf = (y: number, key = 'cloud', last = y) =>
  lifted(
    dots({
      key,
      x: Float64Array.of(1, 1),
      y: Float64Array.of(y, last),
      r: Float64Array.of(3, 3),
      color: BLUE,
    }),
  );
const cloud = cloudOf(8);
const mist = cloudOf(7, 'mist');
const piled = (y: number, key: string) => bar({ key, x: [1], y: [y], stack: 's', color: RED });
const piledLots = bar({ key: 'top', x: [1], y: [2], stack: 's', color: BLUE });
const still = lots(5);
const onLayer = (el: HTMLElement) => {
  const layer = el.querySelectorAll('canvas')[1];
  return !!layer && layer.style.display !== 'none';
};

test.each<[string, Mark[], Mark[], [boolean, boolean], boolean]>([
  ['bars on WebGL', [lots(5)], [lots(6)], [true, true], false],
  ['bars on both', [few(5), lid, lots(5)], [few(6), lid, lots(6)], [true, true], false],
  ['bars on the canvas beside WebGL dots', [few(5), lid, cloud], [few(6), lid, cloud], [true, true], true],
  ['bars beside WebGL dots made anew', [few(5), lid, cloud], [few(6), lid, cloudOf(8)], [true, true], true],
  ['bars beside WebGL bars made anew', [few(5), lid, lots(5)], [few(6), lid, lots(5)], [true, true], true],
  [
    'bars beside WebGL dots in another order',
    [few(5), lid, cloud, mist],
    [few(6), lid, mist, cloud],
    [true, true],
    true,
  ],
  [
    'bars beside a WebGL dot that moved',
    [few(5), lid, cloud],
    [few(6), lid, cloudOf(8, 'cloud', 7)],
    [true, true],
    false,
  ],
  [
    'bars beside WebGL dots listed once less',
    [few(5), lid, cloud, cloud],
    [few(6), lid, cloud],
    [true, true],
    false,
  ],
  [
    'bars beside WebGL dots listed once more',
    [few(5), lid, cloud],
    [few(6), lid, cloud, cloud],
    [true, true],
    false,
  ],
  [
    'bars beside as many WebGL dots, others twice',
    [few(5), lid, cloud, cloud, mist],
    [few(6), lid, cloud, mist, mist],
    [true, true],
    false,
  ],
  [
    'a bar under a WebGL one of its stack',
    [piled(5, 'low'), lid, piledLots, lift],
    [piled(6, 'low'), lid, piledLots, lift],
    [true, true],
    false,
  ],
  ['bars taken from beside WebGL bars', [few(5), lid, still], [lid, still], [true, true], true],
  ['bars that go to WebGL', [few(5, 'a')], [lots(5, 'a')], [false, true], false],
  ['bars that leave WebGL', [lots(5, 'a')], [few(5, 'a')], [true, false], false],
  ['WebGL bars added', [few(5), lid], [few(5), lid, lots(5)], [false, true], false],
  ['WebGL bars removed', [few(5), lid, lots(5)], [few(5), lid], [true, false], false],
  ['WebGL bars put on the canvas by a line over them', [still], [still, lid], [true, false], false],
])('geometry() times %s only where no changed mark is on WebGL', (_, before, after, layered, timed) => {
  fakeClock();
  for (const report of [undefined, () => {}]) {
    const el = host();
    const chart = plot(el, { ...PLAIN, marks: before, use: [geometry(report), animate({ duration: 600 })] });
    vi.advanceTimersByTime(700);
    expect(onLayer(el)).toBe(layered[0]);
    chart.update({ marks: after });
    expect(onLayer(el)).toBe(layered[1]);
    expect(geometryOf(chart)!.transition).toEqual(timed ? TIMED : null);
  }
});

test.each<[string, Partial<Options>, Partial<Options>, boolean]>([
  ['WebGL bars', { marks: [still] }, { y: bare([0, 20]) }, false],
  ['WebGL dots beside canvas bars', { marks: [few(5), lid, cloud] }, { y: bare([0, 20]) }, false],
  [
    'WebGL dots by a bar that grew',
    { marks: [few(5), lid, cloud], y: { domain: 'nice', label: '' } },
    { marks: [few(60), lid, cloud] },
    false,
  ],
  [
    'canvas bars by one that grew',
    { marks: [few(5), lid], y: { domain: 'nice', label: '' } },
    { marks: [few(60), lid] },
    true,
  ],
])('geometry() times a new axis under %s only with nothing on WebGL', (_, before, after, timed) => {
  fakeClock();
  const { got, el, chart } = reported(before, animate({ duration: 600 }));
  vi.advanceTimersByTime(700);
  expect(onLayer(el)).toBe(!timed);
  const top = got[0]!.items()[0]!.box.y1;
  chart.update(after);
  expect(got).toHaveLength(2);
  expect(got[1]!.items()[0]!.box.y1).not.toBe(top);
  expect(got[1]!.transition).toEqual(timed ? TIMED : null);
});

test('geometry() with a report times bars beside another view of the numbers WebGL bars have, until they are written over', () => {
  fakeClock();
  const heights = padded(5);
  const marks = (y: number) => [
    few(y),
    lid,
    bar({ key: 'lots', x: padded(1), y: heights.subarray(), color: BLUE }),
  ];
  const { got, chart } = reported({ marks: marks(5) }, animate({ duration: 600 }));
  const step = (y: number) => {
    vi.advanceTimersByTime(700);
    chart.update({ marks: marks(y) });
    return got.at(-1)!.transition;
  };
  expect(step(6)).toEqual(TIMED);
  expect(step(6)).toEqual(TIMED);
  expect(got).toHaveLength(2);
  expect(step(7)).toEqual(TIMED);
  heights[0] = 4;
  expect(step(8)).toBeNull();
  expect(got).toHaveLength(4);
});

/** Marks of a row by its height, which WebGL draws where `cloud` lies over them, over columns that `own` gives the memory of. */
const RAISED: [string, (y: number, own: (v: Float64Array) => Memory, ink?: string) => Mark[]][] = [
  [
    'bars',
    (y, own, ink = BLUE) => [
      bar({ key: 'up', x: own(Float64Array.of(1)), y: own(Float64Array.of(y)), color: ink }),
    ],
  ],
  [
    'a stack',
    (y, own, ink = BLUE) => [
      bar({
        key: 'up',
        x: own(Float64Array.of(1)),
        y: own(Float64Array.of(y)),
        stack: 's',
        maxWidth: 9,
        color: ink,
      }),
      bar({ key: 'on', x: own(Float64Array.of(1)), y: own(Float64Array.of(1)), stack: 's', color: RED }),
    ],
  ],
  [
    'bars with colors of their own',
    (y, own, ink = BLUE) => [
      bar({
        key: 'up',
        x: own(Float64Array.of(1)),
        y: own(Float64Array.of(y)),
        colors: [ink],
        color: RED,
      }),
    ],
  ],
  [
    'dots',
    (y, own, ink = BLUE) => [
      dots({
        key: 'up',
        x: own(Float64Array.of(1)),
        y: own(Float64Array.of(y)),
        r: own(Float64Array.of(3)),
        color: ink,
      }),
    ],
  ],
  [
    'candles',
    (y, own, ink = BLUE) => [
      candlestick({
        key: 'up',
        x: own(Float64Array.of(1)),
        open: own(Float64Array.of(y)),
        high: own(Float64Array.of(y)),
        low: own(Float64Array.of(1)),
        close: own(Float64Array.of(1)),
        color: ink,
      }),
    ],
  ],
  [
    'box plots',
    (y, own, ink = BLUE) => [
      box({
        key: 'up',
        x: own(Float64Array.of(1)),
        min: own(Float64Array.of(1)),
        q1: own(Float64Array.of(2)),
        median: own(Float64Array.of(3)),
        q3: own(Float64Array.of(y)),
        max: own(Float64Array.of(y)),
        color: ink,
      }),
    ],
  ],
  [
    'error bars',
    (y, own, ink = BLUE) => [
      errorBars({
        key: 'up',
        x: own(Float64Array.of(1)),
        y1: own(Float64Array.of(1)),
        y2: own(Float64Array.of(y)),
        color: ink,
      }),
    ],
  ],
];

test.each(RAISED)(
  'geometry() with a report times a bar by what WebGL drew %s from, whatever was written over their columns since',
  (_, made) => {
    fakeClock();
    let memory: Memory[] = [];
    const own = (v: Float64Array) => (memory.push(v), v);
    const fresh = (y: number, ink?: string) => {
      memory = [];
      return made(y, own, ink);
    };
    const over = (y: number) => {
      for (const v of memory) for (let i = 0; i < v.length; i++) v[i] = y;
    };
    let up = fresh(5);
    const { got, el, chart } = reported({ marks: [few(1), lid, ...up, cloud] }, animate({ duration: 600 }));
    let height = 1;
    const step = (next: Mark[]) => {
      vi.advanceTimersByTime(700);
      chart.update({ marks: [few(++height), lid, ...(up = next), cloud] });
      expect(onLayer(el)).toBe(true);
      return got.at(-1)!.transition;
    };
    over(7);
    expect(step(fresh(5))).toEqual(TIMED);
    over(7);
    expect(step(up)).toEqual(TIMED);
    expect(step(fresh(5))).toEqual(TIMED);
    over(7);
    expect(step(fresh(7))).toBeNull();
    expect(step(made(7, v => Array.from(v)))).toEqual(TIMED);
    expect(step(fresh(7))).toEqual(TIMED);
    chart.update({ marks: [few(height), lid, ...(up = fresh(7, RED)), cloud] });
    expect(step(fresh(7, RED))).toEqual(TIMED);
    expect(step(fresh(7))).toBeNull();
    chart.update({ marks: [few(height), lid, cloud] });
    const old = memory;
    const next = fresh(5);
    old.forEach((v, i) => (v as Float64Array).set(memory[i]!));
    chart.update({ marks: [few(height), lid, ...up, cloud] });
    expect(step(next)).toEqual(TIMED);
  },
);

const DEEP = { x: [0.9999, 1.0001] as [number, number] };
/** What a mark on WebGL goes through, and whether its buffers are then filled anew; `laid` where a stack lays it. */
const HELD: [
  string,
  Partial<Options>,
  (chart: Chart, marks: Mark[], again: (marks: Mark[]) => void) => void,
  (laid: boolean) => boolean,
][] = [
  ['was resized', {}, chart => [240, 200].forEach(width => chart.update({ width })), () => false],
  ['had another theme', {}, chart => chart.update({ theme: { ...light, text: RED } }), () => false],
  ['was hidden and shown', {}, chart => [['up'], []].forEach(hidden => chart.update({ hidden })), l => l],
  ['had its stack laid anew', {}, chart => [['on'], []].forEach(hidden => chart.update({ hidden })), l => l],
  ['had no room', {}, chart => [0, 200].forEach(width => chart.update({ width })), () => false],
  ['was on the canvas', {}, chart => [DEEP, undefined].forEach(view => chart.update({ view })), () => false],
  [
    'was removed and added back',
    {},
    (chart, marks) => [marks.filter(k => !k.group), marks].forEach(some => chart.update({ marks: some })),
    () => true,
  ],
  ['was on the canvas first', { view: DEEP }, chart => chart.update({ view: undefined }), l => !l],
  ['was hidden first', { hidden: ['up', 'on'] }, chart => chart.update({ hidden: [] }), () => true],
  [
    'is drawn by a chart made again',
    {},
    (chart, marks, again) => {
      chart.destroy();
      again(marks);
    },
    () => true,
  ],
];

/** The layer of a chart made anew, by the marks and the height they are drawn from. */
const PICTURES = new Map<string, string>();
test.each(HELD.flatMap(event => RAISED.map(([what, made]) => [what, event[0], made, event] as const)))(
  'geometry() with a report times a bar beside %s by its WebGL buffers once it %s, written over since',
  (what, _event, made, [, options, act, refilled]) => {
    fakeClock();
    let memory: Float64Array[] = [];
    const fresh = (y: number, height: number) => {
      memory = [];
      const up = made(y, v => (memory.push(v), v));
      return [few(height), lid, ...up.map((k, i) => ({ ...k, group: i ? 'on' : 'up' })), cloud];
    };
    for (const next of [5, 7]) {
      const marks = fresh(5, 1);
      const old = memory;
      let { got, el, chart } = reported({ ...options, marks }, animate({ duration: 600 }));
      vi.advanceTimersByTime(700);
      fresh(7, 1);
      old.forEach((v, i) => v.set(memory[i]!));
      act(chart, marks, again => {
        ({ got, el, chart } = reported({ marks: again }, animate({ duration: 600 })));
      });
      vi.advanceTimersByTime(700);
      expect(onLayer(el)).toBe(true);
      const drawn = refilled(!!marks[2]!.arrange) ? 7 : 5;
      const shown = el.querySelectorAll('canvas')[1]!.toDataURL();
      if (!PICTURES.has(what + drawn)) {
        const like = host();
        const other = plot(like, { ...PLAIN, marks: fresh(drawn, 1) });
        PICTURES.set(what + drawn, like.querySelectorAll('canvas')[1]!.toDataURL());
        other.destroy();
      }
      expect(shown === PICTURES.get(what + drawn)).toBe(true);
      chart.update({ marks: fresh(next, 2) });
      expect([next, got.at(-1)!.transition]).toEqual([next, next === drawn ? TIMED : null]);
      chart.destroy();
    }
  },
);

test('geometry() with no report times a bar beside another view of WebGL bars once they were read, and not before', () => {
  fakeClock();
  const run = (reading: boolean) => {
    const heights = padded(5);
    const marks = (y: number) => [
      few(y),
      lid,
      bar({ key: 'lots', x: padded(1), y: heights.subarray(), color: BLUE }),
    ];
    const chart = plot(host(), {
      ...PLAIN,
      marks: marks(5),
      use: [geometry(), animate({ duration: 600 })],
    });
    if (reading) geometryOf(chart)!.items();
    vi.advanceTimersByTime(700);
    chart.update({ marks: marks(6) });
    return geometryOf(chart)!.transition;
  };
  expect([run(false), run(true)]).toEqual([null, TIMED]);
});

test('geometryOf() with no report keeps its snapshot for new colors and for a mark beside it that has no geometry', () => {
  const marks = (color: string, beside: number) => [
    bar({ x1: [0], x2: [0.5], y: [5], colors: [color], label: 'a', color: RED }),
    lastDot({ x: [0, 1], y: [beside, 2], color: BLUE }),
  ];
  const chart = plot(host(), { ...PLAIN, marks: marks(RED, 1), use: [geometry()] });
  const first = geometryOf(chart);
  chart.update({ marks: marks(BLUE, 1) });
  expect(geometryOf(chart)).toBe(first);
  chart.update({ marks: marks(BLUE, 4) });
  expect(geometryOf(chart)).toBe(first);
});

test.each<[string, (() => void) | undefined, boolean]>([
  ['not read before', undefined, false],
  ['read before', undefined, true],
  ['reported', () => {}, false],
])('equal bars made anew leave the timing of a geometry %s', (_, report, early) => {
  fakeClock();
  const run = (marks: Mark[], again: Mark[], wait = 0) => {
    const chart = plot(host(), {
      ...PLAIN,
      marks: single(5),
      use: [geometry(report), animate({ duration: 600 })],
    });
    vi.advanceTimersByTime(700);
    chart.update({ marks });
    if (early) geometryOf(chart);
    vi.advanceTimersByTime(wait);
    chart.update({ marks: again });
    return geometryOf(chart)!.transition;
  };
  expect(run(single(6), single(6))).toEqual(TIMED);
  expect(run(single(6), single(6), 700)).toEqual(TIMED);
  expect(run(single(5), single(5), 700)).toBeNull();
  expect(run(single(6), single(7))).toBeNull();
});

test('geometry() times bars that a lost WebGL context gave back to the canvas', async () => {
  fakeClock();
  const { got, el, chart } = reported({ marks: [lots(5)] }, animate({ duration: 600 }));
  vi.advanceTimersByTime(700);
  chart.update({ marks: [lots(6)] });
  expect(got.at(-1)!.transition).toBeNull();
  vi.advanceTimersByTime(700);
  const { lost, lose } = losing(el);
  lose();
  await lost;
  expect(onLayer(el)).toBe(false);
  chart.update({ marks: [lots(7)] });
  expect(got).toHaveLength(3);
  expect(got[2]!.transition).toEqual(TIMED);
});

test('geometry() times a bar beside marks written over before a lost WebGL context gave them to the canvas', async () => {
  fakeClock();
  for (const next of [5, 7]) {
    const y = padded(5);
    const marks = [few(1), lid, bar({ key: 'lots', x: padded(1), y, color: BLUE })];
    const { got, el, chart } = reported({ marks }, animate({ duration: 600 }));
    vi.advanceTimersByTime(700);
    y[0] = 7;
    const { lost, lose } = losing(el);
    lose();
    await lost;
    chart.update({ marks: [few(2), lid, lots(next)] });
    expect(got.at(-1)!.transition).toEqual(TIMED);
    expect(got.at(-1)!.items().at(-1)!.value).toBe(next);
  }
});

test('geometryOf() read late gives the timing of the draw that moved the bars, and null after one that did not', () => {
  fakeClock();
  const chart = plot(host(), {
    ...PLAIN,
    marks: single(5),
    use: [geometry(), animate({ duration: 600 })],
  });
  vi.advanceTimersByTime(700);
  chart.update({ marks: single(6) });
  chart.update({ focused: 'a' });
  expect(geometryOf(chart)!.transition).toEqual(TIMED);
  vi.advanceTimersByTime(700);
  chart.update({ marks: single(7) });
  chart.update({ width: 220 });
  expect(geometryOf(chart)!.transition).toBeNull();
});

test('a node given the timing of a geometry ends on the painted bar', async () => {
  const el = host();
  const node = document.createElement('div');
  node.style.position = 'absolute';
  const follow = (g?: Geometry) => {
    const { x1, x2, y1, y2 } = g!.items('a')[0]!.box;
    const { transition } = g!;
    node.style.transition = transition ? `all ${transition.duration}ms ${transition.easing}` : '';
    Object.assign(node.style, {
      left: `${x1}px`,
      top: `${y1}px`,
      width: `${x2 - x1}px`,
      height: `${y2 - y1}px`,
    });
  };
  const chart = plot(el, {
    ...PLAIN,
    grid: false,
    marks: single(3),
    use: [geometry(follow), animate({ duration: 80 })],
  });
  chart.overlay.append(node);
  await whenSettled(chart);
  await new Promise(done => setTimeout(done, 100));
  chart.update({ marks: single(8) });
  const running = node.getAnimations();
  expect(running.map(a => (a as CSSTransition).transitionProperty).sort()).toEqual(['height', 'top']);
  expect(running[0]!.effect!.getTiming()).toMatchObject({ duration: 80, easing: TIMED.easing });
  await Promise.all([whenSettled(chart), ...running.map(a => a.finished)]);
  const [at, root] = [node.getBoundingClientRect(), el.firstElementChild!.getBoundingClientRect()];
  const ink = inkBox(el, p => p[0] === 255 && p[3] === 255);
  expect(at.left - root.left).toBeCloseTo(ink.x1);
  expect(at.right - root.left).toBeCloseTo(ink.x2);
  expect(at.top - root.top).toBeCloseTo(ink.y1);
  expect(at.bottom - root.top).toBeCloseTo(ink.y2);
});

test('geometryOf() gives undefined with no room, no axes, no geometry() in use, and again once a chart loses them', () => {
  const marks = [bar({ x1: [0], x2: [0.5], y: [5], label: 'a', color: RED })];
  const { got, chart } = reported({ width: 0 });
  expect([got, geometryOf(chart)]).toEqual([[], undefined]);
  chart.update({ width: 200 });
  expect(got).toEqual([geometryOf(chart)]);
  for (const bareFrame of ['polar', 'blank'] as const) {
    chart.update({ frame: bareFrame });
    expect(got.at(-1)).toBeUndefined();
    expect(geometryOf(chart)).toBeUndefined();
    chart.update({ frame: 'axes' });
    expect(got.at(-1)).toBe(geometryOf(chart));
    expect(got.at(-1)!.items()).toHaveLength(1);
    const never = reported({ frame: bareFrame });
    expect([never.got, geometryOf(never.chart)]).toEqual([[], undefined]);
  }
  expect(got).toHaveLength(5);
  expect(geometryOf(plot(host(), { ...PLAIN, marks }))).toBeUndefined();
  expect(geometryOf({ chart })).toBe(geometryOf(chart));
  const empty = geometryOf(plot(host(), { ...PLAIN, marks: [], use: [geometry()] }))!;
  expect([empty.items(), empty.keysOf(0)]).toEqual([[], []]);
});
