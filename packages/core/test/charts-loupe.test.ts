import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import {
  areaChart,
  barChart,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type BarChartProps,
  type LineChartProps,
  type PlotOptions,
} from '../src/charts/index.js';
import { sankeyChart, sunburstChart, treemapChart } from '../src/charts/flow.js';
import { funnelChart, pieChart, radialBarChart } from '../src/charts/parts.js';
import { candlestickChart } from '../src/charts/candlestick.js';
import { boxPlotChart, histogramChart } from '../src/charts/distribution.js';
import { heatmapChart } from '../src/charts/heatmap.js';
import { comboChart } from '../src/charts/combo.js';
import { radarChart } from '../src/charts/radar.js';
import { kindsOf } from '../src/features/kinds.js';
import { unprinted } from '../src/features/unprinted.js';
import { GAP } from '../src/place.js';
import { loupe } from '../src/features/loupe.js';
import '../src/loupe.js';
import '../src/syncing.js';
import { grouped as groupedTip, grouping } from '../src/features/tooltip.js';
import {
  area,
  band,
  bar,
  box,
  candlestick,
  crosshair,
  dots,
  errorBars,
  fonts,
  heatmap,
  hover as hoverOf,
  hoverFocus,
  legend,
  line,
  type Link,
  linked,
  log,
  type LoupeAt,
  monotoneX,
  onHover as onHoverOf,
  plot,
  rule,
  sync,
  type SyncMessage,
  ticks,
  tooltip,
  zone,
} from '../src/index.js';
import type { Axis, Hover, Internals, Layout, Mark, Options, Span } from '../src/types.js';
import { palette } from '../src/paint.js';
import {
  boldRows,
  click,
  entriesOf,
  host,
  hover,
  loupeBits,
  loupeBox,
  loupeDrawn,
  loupeTexts,
  middleOf,
  nextFrame,
  pixel,
  shows as boxShows,
  tipOf,
  tipBoxOf,
  tipBoxesOf,
  readDotsIn,
  tipRowsOf,
  twoFrames,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import { REACH_KINDS } from './acceptance.js';
import {
  A11Y_BOX,
  BARE,
  BLUE,
  BOX,
  COMPARED,
  DAY,
  DOMAINS,
  GAPPED,
  GROWN,
  HOVER,
  HOVERED,
  KG,
  LIT,
  LOCALE_KINDS,
  type Loose,
  METRES,
  PARTS,
  RED,
  ROOMY,
  ROWS,
  SIZE,
  SPREAD,
  XS,
  asStyled,
  builds_,
  crossAt,
  crossIn,
  dayOf,
  days,
  explicit,
  fontedAs,
  heard,
  hoverBar,
  internalsOf,
  lastHit,
  loads,
  optionsOf,
  out,
  sheeted,
  solid,
  spans,
  tipFrom,
  tipRows,
  typeset,
} from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

test('loupe() hands badge() the full hit in real units, with the value its hit declares and the axis carrying it', () => {
  const seen: Record<string, unknown>[] = [];
  let hovered: Hover['hit'] = null;
  const marks = [
    bar({ label: 'a', x: [3], y: [5], horizontal: true, stack: 's', color: RED }),
    bar({ label: 'b', x: [4], y: [5], horizontal: true, stack: 's', color: RED }),
  ];
  const el = host();
  let chart!: Internals;
  plot(el, {
    width: 400,
    height: 300,
    x: { ...KG, from: (v: number) => v * 10 } as Axis,
    y: METRES as Axis,
    marks,
    use: [
      loupe({ mode: 'nearest', badge: r => (seen.push(r), `${r.label} ${r.value} ${r.y}`) }),
      onHoverOf(h => (hovered = h?.hit ?? null)),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  hover(el, chart.xPx(6), chart.yPx(5));
  expect(loupeTexts(el)[1]).toBe('b 40 5');
  expect(seen.at(-1)).toMatchObject({
    x: 70,
    y: 5,
    value: 40,
    valueAxis: 'x',
    row: 0,
    label: 'b',
    mark: marks[1],
  });
  // onHover's hit carries the same value, on x.
  expect(hovered).toMatchObject({ x: 70, value: 40, valueAxis: 'x' });
  el.remove();
  // A heatmap cell declares no value: badge() is still called, with none.
  const cells = host();
  plot(cells, {
    width: 400,
    height: 300,
    x: KG as Axis,
    y: METRES as Axis,
    marks: [heatmap({ values: [1, 2], columns: 2, x: [0, 10], y: [0, 10] })],
    use: [
      loupe({ mode: 'nearest', badge: r => (seen.push(r), `${r.x} ${r.y}`) }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  hover(cells, chart.xPx(7.5), chart.yPx(5));
  expect(loupeTexts(cells)[1]).toBe('7.5 5');
  expect(seen.at(-1)).toMatchObject({ valueAxis: null, value: undefined, row: 1 });
});

test("the loupe on a barChart reads the focus' bar from a key step and with the pointer above a short bar", async () => {
  const el = host();
  let chart!: Internals;
  const spec = barChart.spec({
    data: [
      { c: 'a', v: 2 },
      { c: 'b', v: 8 },
    ],
    x: 'c',
    y: 'v',
    ...BOX,
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ size: [80, 60], place: 'top-left' }), c => ((chart = c), { destroy() {} })],
  });
  const dotShown = () => {
    const box = [...el.querySelectorAll('div')].find(d => d.style.zIndex === '99')!;
    const dot = ([...box.children] as HTMLElement[]).find(k => k.style.borderRadius === '50%')!;
    return dot.style.display !== 'none';
  };
  hover(el, chart.xPx(0), chart.yPx(6));
  expect(loupeTexts(el)).toEqual(['a', '2']);
  await loupeDrawn(el);
  expect(dotShown()).toBe(true);
  groupOf(el).focus();
  await keys('{End}');
  expect(loupeTexts(el)).toEqual(['b', '8']);
  await nextFrame();
  expect(dotShown()).toBe(true);
  const stacked = host();
  const rows = [
    { c: 'a', v: 4, s: 'p' },
    { c: 'a', v: 7, s: 'q' },
  ];
  const two = barChart.spec({ data: rows, x: 'c', y: 'v', series: 's', stack: true, ...BOX });
  plot(stacked, { ...two, use: [...two.use!, loupe()] });
  groupOf(stacked).focus();
  await keys('{Home}');
  // The key names p's bar of the stack, which no pointer is in.
  expect(loupeTexts(stacked)).toEqual(['a', '4']);
});

test("the loupe's caption of a heatmapChart's cell by the nearest point is its column's name, as its tooltip writes it", async () => {
  const el = host();
  let chart!: Internals;
  const spec = heatmapChart.spec({ data: loads(), x: 'hour', y: 'day', ...BOX, height: 200 });
  plot(el, {
    ...spec,
    use: [
      ...spec.use!,
      loupe({ mode: 'nearest', size: [80, 60], place: 'top-left' }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  hover(el, chart.xPx(1), chart.yPx(1));
  const [caption, badge] = loupeTexts(el);
  expect(caption).toBe('01');
  expect(tipBoxOf(el)!.textContent).toContain('01');
  expect(badge).toBeNull();
  await loupeDrawn(el);
  const box = [...el.querySelectorAll('div')].find(d => d.style.zIndex === '99')!;
  const dot = ([...box.children] as HTMLElement[]).find(k => k.style.borderRadius === '50%')!;
  // On the cell hit, which the box centres.
  expect(dot.style.display).toBe('');
  expect([parseFloat(dot.style.left), parseFloat(dot.style.top)]).toEqual([
    expect.closeTo(40, 0),
    expect.closeTo(30, 0),
  ]);
});

const CORNER = { size: [60, 40], place: 'top-left' } as const;
const LOUPED = {
  lineChart: [lineChart, REACH_KINDS.LineChart],
  areaChart: [areaChart, REACH_KINDS.AreaChart],
  barChart: [barChart, REACH_KINDS.BarChart],
  scatterChart: [scatterChart, REACH_KINDS.ScatterChart],
  comboChart: [comboChart, REACH_KINDS.ComboChart],
  histogramChart: [histogramChart, REACH_KINDS.HistogramChart],
  boxPlotChart: [boxPlotChart, REACH_KINDS.BoxPlotChart],
  candlestickChart: [candlestickChart, REACH_KINDS.CandlestickChart],
  heatmapChart: [heatmapChart, REACH_KINDS.HeatmapChart],
} as const;
const UNLOUPED = {
  pieChart: [pieChart, REACH_KINDS.PieChart],
  funnelChart: [funnelChart, REACH_KINDS.FunnelChart],
  radialBarChart: [radialBarChart, REACH_KINDS.RadialBarChart],
  radarChart: [radarChart, REACH_KINDS.RadarChart],
  sankeyChart: [sankeyChart, REACH_KINDS.SankeyChart],
  treemapChart: [treemapChart, REACH_KINDS.TreemapChart],
  sunburstChart: [sunburstChart, REACH_KINDS.SunburstChart],
} as const;

test.each(Object.entries(LOUPED))(
  '%s shows a loupe from loupe: true with the keys, takes new options and none after loupe: false',
  async (_, [chart, props]) => {
    const el = host();
    const c = (chart as unknown as Loose)(el, { ...props, ...ROOMY, loupe: true });
    groupOf(el).focus();
    await keys('{Home}');
    expect(boxShows(loupeBox(el))).toBe(true);
    expect(loupeBox(el)!.querySelector('canvas')!.style.width).toBe('200px');
    c.update({ loupe: CORNER });
    groupOf(el).focus();
    await keys('{End}');
    expect(boxShows(loupeBox(el))).toBe(true);
    expect(loupeBox(el)!.querySelector('canvas')!.style.width).toBe('60px');
    c.update({ loupe: false });
    await keys('{End}');
    expect(loupeBox(el)).toBeUndefined();
  },
);

test.each(Object.entries(LOUPED))(
  '%s without loupe makes no loupe box and no canvas of its own',
  async (_, [chart, props]) => {
    const el = host();
    (chart as unknown as Loose)(el, { ...props, ...ROOMY });
    const canvases = el.querySelectorAll('canvas').length;
    groupOf(el).focus();
    await keys('{Home}');
    expect(loupeBox(el)).toBeUndefined();
    expect(el.querySelectorAll('canvas').length).toBe(canvases);
  },
);

/**
 * Each kind's row of the loupe's table: whether its badge has a value, and whether its tooltip reads by x, so that the
 * loupe has a focus, its row bold under the pointer. Boxes are named, as a box of bare numbers has no x to caption.
 */
const LOUPE_ROWS: Record<keyof typeof LOUPED, { badge: boolean; focus: boolean; props?: object }> = {
  lineChart: { badge: true, focus: true },
  areaChart: { badge: true, focus: true },
  comboChart: { badge: true, focus: true },
  barChart: { badge: true, focus: true },
  histogramChart: { badge: true, focus: false },
  scatterChart: { badge: true, focus: false },
  boxPlotChart: {
    badge: false,
    focus: false,
    props: { data: [1, 2, 3].map(v => ({ g: 'p', v })), x: 'g', y: 'v' },
  },
  candlestickChart: { badge: false, focus: false },
  heatmapChart: { badge: false, focus: false },
};

test.each(Object.entries(LOUPED))(
  'acceptance: %s with loupe: true shows the parts of its row of the table beside the tooltip, and the same in a corner',
  async (name, [chart, props]) => {
    const row = LOUPE_ROWS[name as keyof typeof LOUPED];
    let layout: Layout | undefined;
    const el = host();
    const c = (chart as unknown as Loose)(el, {
      ...props,
      ...row.props,
      ...ROOMY,
      loupe: true,
      onLayout: (l: Layout) => (layout = l),
    });
    for (const place of ['beside', 'bottom-right'] as const) {
      // By x, the pointer low in the middle of the plot, inside the middle bar; by the nearest point, the keys.
      if (row.focus) {
        const { width, margin, y, yPx } = layout!;
        const [lo, hi] = y!.domain;
        hover(el, (margin.left + width - margin.right) / 2, yPx!(lo + (hi - lo) / 5));
        await loupeDrawn(el);
      } else {
        groupOf(el).focus();
        await keys('{Home}');
        await nextFrame();
      }
      const box = loupeBox(el)!;
      expect(boxShows(box), place).toBe(true);
      const [caption, badge] = loupeTexts(el);
      expect([caption !== null, badge !== null], place).toEqual([true, row.badge]);
      expect(boldRows(el).length > 0, place).toBe(row.focus);
      const kids = [...box.children] as HTMLElement[];
      expect(
        kids.some(k => k.style.width === '1px'),
        `${place}: line`,
      ).toBe(true);
      expect(
        kids.some(k => k.style.borderRadius === '50%' && k.style.display !== 'none'),
        `${place}: dot`,
      ).toBe(true);
      const canvas = box.querySelector('canvas')!;
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      expect(
        data.some((v, i) => i % 4 === 3 && v > 0),
        `${place}: drawn`,
      ).toBe(true);
      if (place === 'beside') {
        c.update({ loupe: { place: 'bottom-right', size: [100, 60] } });
        continue;
      }
      const o = el.firstElementChild!.getBoundingClientRect();
      const r = box.getBoundingClientRect();
      const { width, height, margin } = layout!;
      expect(width - (r.right - o.left)).toBeCloseTo(margin.right + GAP, 0);
      expect(height - (r.bottom - o.top)).toBeCloseTo(margin.bottom + GAP, 0);
    }
  },
);

test.each(Object.entries(UNLOUPED))(
  '%s refuses loupe at build and at update(), and draws on with its old props',
  (name, [chart, props]) => {
    const message = `${name}: loupe does not apply, as there are no axes`;
    expect(() => (chart as unknown as Loose)(host(), { ...props, ...ROOMY, loupe: true })).toThrow(message);
    const el = host();
    const c = (chart as unknown as Loose)(el, { ...props, ...ROOMY });
    const before = el.querySelector('canvas')!.toDataURL();
    expect(() => c.update({ loupe: {} })).toThrow(message);
    expect(el.querySelector('canvas')!.toDataURL()).toBe(before);
    // loupe: false is no loupe, refused all the same, as zoom: false is.
    expect(() => c.update({ loupe: false })).toThrow(message);
  },
);

test("a horizontal barChart with loupe writes the bar's value in xAxis' valueFormat as its tooltip does, at build and once update() lays bars down", () => {
  const data = [
    { c: 'a', v: 3 },
    { c: 'b', v: 7 },
  ];
  const props = { data, x: 'c', y: 'v', xAxis: { valueFormat: (v: number) => `${v} kg` }, ...ROOMY };
  for (const lay of [false, true]) {
    let layout!: Layout;
    const el = host();
    const onLayout = (l: Layout) => (layout = l);
    const c = barChart(el, { ...props, horizontal: !lay, loupe: true, onLayout } as never);
    if (lay) c.update({ ...props, horizontal: true, loupe: true, onLayout } as never);
    hover(el, layout.xPx!(5), layout.yPx!(1));
    const [caption, badge] = loupeTexts(el);
    expect(caption, String(lay)).toBe('b');
    expect(badge, String(lay)).toBe('7 kg');
    expect(tipBoxOf(el)!.textContent).toContain(badge);
    expect(boxShows(loupeBox(el))).toBe(true);
    el.remove();
  }
});

test.each([
  ['a string', 'x', 'lineChart: loupe takes true, false or an object'],
  ['a list', [], 'lineChart: loupe takes true, false or an object'],
  ['a mode', { mode: 'nearest' }, "lineChart: loupe: mode does not apply, as the tooltip's text gives it"],
  ['a zoom below 1', { zoom: 0.5 }, 'lineChart: loupe: zoom takes a number of 1 or more'],
  ['a size of zero', { size: [0, 40] }, 'lineChart: loupe: size takes two positive numbers'],
  [
    'a place',
    { place: 'left' },
    "lineChart: loupe: place takes 'beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right' or a function",
  ],
])('a lineChart refuses a loupe of %s at build and at update()', (_, loupe, message) => {
  const props = { ...REACH_KINDS.LineChart, ...ROOMY };
  expect(() => lineChart(host(), { ...props, loupe } as never)).toThrow(message);
  const c = lineChart(host(), { ...props, loupe: CORNER } as never);
  expect(() => c.update({ loupe } as never)).toThrow(message);
});

test('with a loupe the live region and the table read as without one', async () => {
  const read = async (loupe: boolean) => {
    const el = host();
    lineChart(el, { data: days(5, i => ({ api: i / 4, web: 0.25 })), ...ROOMY, table: true, loupe });
    hover(el, 200, 150);
    expect(boxShows(loupeBox(el))).toBe(loupe);
    groupOf(el).focus();
    await keys('{Home}');
    const spoken = said(el);
    viewData(el).click();
    return [spoken, dataOf(el)!.body];
  };
  expect(await read(true)).toEqual(await read(false));
});

test('a lineChart with tooltip: false and loupe: true writes the caption and badge the tooltip would', async () => {
  const el = host();
  const data = [
    { x: 'a', v: 2 },
    { x: 'b', v: 8 },
  ];
  lineChart(el, { data, x: 'x', y: 'v', ...ROOMY, tooltip: false, loupe: true });
  groupOf(el).focus();
  await keys('{End}');
  expect(tipBoxOf(el)).toBeUndefined();
  expect(boxShows(loupeBox(el))).toBe(true);
  expect(loupeTexts(el)).toEqual(['b', '8']);
});

const formatted = {
  width: 400,
  height: 300,
  x: { label: '', domain: [0, 1] as [number, number], format: (v: number) => `day ${v.toFixed(1)}` },
  y: { label: '', domain: [0, 2] as [number, number] },
  marks: [dots({ label: 'a', x: [0.1 + 0.2], y: [1], r: [4], color: RED })],
};

test("with x: { format }, mount's default title is the formatted x, and its loupe's caption the same with the tooltip off", () => {
  const shown = (tooltip: boolean) => {
    const el = host();
    let chart!: Internals;
    const off = tooltip ? {} : { tooltip: false as const };
    mount(el, { ...formatted, ...off, loupe: true, use: [c => ((chart = c), { destroy() {} })] });
    hover(el, chart.xPx(0.1 + 0.2), chart.yPx(1));
    return el;
  };
  const on = shown(true);
  expect(tipBoxOf(on)!.textContent).toBe('day 0.3 · a: 1');
  expect(loupeTexts(on)).toEqual(['day 0.3', '1']);
  const off = shown(false);
  expect(tipBoxOf(off)).toBeFalsy();
  expect(loupeTexts(off)).toEqual(['day 0.3', '1']);
});

test("a bare plot() with loupe() and x: { format } has no tooltip and writes the formatted x as the loupe's caption", () => {
  const el = host();
  let chart!: Internals;
  plot(el, { ...formatted, use: [loupe(), c => ((chart = c), { destroy() {} })] });
  hover(el, chart.xPx(0.1 + 0.2), chart.yPx(1));
  expect(tipBoxOf(el)).toBeFalsy();
  expect(loupeTexts(el)[0]).toBe('day 0.3');
});

const LOUPE_MAKERS = [
  [
    'lineChart',
    (el: HTMLElement, loupe: unknown, more: object = {}) =>
      lineChart(el, { ...REACH_KINDS.LineChart, ...ROOMY, loupe, ...more } as never),
    { tooltip: 7 },
  ],
  [
    'mount',
    (el: HTMLElement, loupe: unknown, more: object = {}) =>
      mount(el, { ...explicit(), width: 400, height: 300, loupe, ...more } as never),
    { frame: 'polar' },
  ],
] as const;

test.each(LOUPE_MAKERS)(
  '%s refuses a loupe of 1 at build and at update() and keeps its loupe, and null takes it away',
  (name, make) => {
    const message = `${name}: loupe takes true, false or an object`;
    expect(() => make(host(), 1)).toThrow(message);
    const el = host();
    const c = make(el, true);
    expect(() => c.update({ loupe: 1 } as never)).toThrow(message);
    hover(el, 200, 150);
    expect(boxShows(loupeBox(el))).toBe(true);
    c.update({ loupe: null } as never);
    hover(el, 210, 150);
    expect(loupeBox(el)).toBeFalsy();
  },
);

test('a barChart checks loupe before its own props: a string loupe is told before group without stack', () => {
  expect(() =>
    barChart(host(), { ...REACH_KINDS.BarChart, ...ROOMY, group: 'g', loupe: 'x' } as never),
  ).toThrow('barChart: loupe takes true, false or an object');
});

test.each(LOUPE_MAKERS)(
  '%s shows a new caption and badge from update() in the same loupe box at once, held by pointer or keyboard',
  async (_, make, bad) => {
    for (const held of ['pointer', 'keyboard'] as const) {
      const el = host();
      const c = make(el, { badge: () => 'b1', caption: () => 'c1' });
      const hold = async () => {
        if (held === 'pointer') hover(el, 200, 150);
        else {
          groupOf(el).focus();
          await keys('{Home}');
        }
      };
      await hold();
      const box = loupeBox(el);
      expect(loupeTexts(el)).toEqual(['c1', 'b1']);
      c.update({ loupe: { badge: () => 'b2', caption: () => 'c2' } } as never);
      expect(loupeBox(el)).toBe(box);
      expect(boxShows(box)).toBe(true);
      expect(loupeTexts(el)).toEqual(['c2', 'b2']);
      expect(() =>
        c.update({ loupe: { badge: () => 'bx', caption: () => 'cx' }, ...bad } as never),
      ).toThrow();
      expect(loupeTexts(el)).toEqual(['c2', 'b2']);
      c.update({ loupe: { caption: () => 'c3' } } as never);
      expect(loupeBox(el)).toBe(box);
      expect(boxShows(box)).toBe(true);
      expect(loupeTexts(el)[0]).toBe('c3');
      expect(loupeTexts(el)[1]).not.toBe('b2');
    }
  },
);

const UNIT = {
  caption(this: { unit: string }) {
    return `in ${this.unit}`;
  },
  badge(this: { unit: string }) {
    return this.unit;
  },
  place(this: { unit: string }) {
    return { left: this.unit.length, top: 9 };
  },
};
class Private {
  #unit: string;
  constructor(unit: string) {
    this.#unit = unit;
  }
  caption() {
    return UNIT.caption.call({ unit: this.#unit });
  }
  badge() {
    return this.#unit;
  }
  place() {
    return UNIT.place.call({ unit: this.#unit });
  }
}
const units = new WeakMap<object, string>();
class Getter {
  constructor(unit: string) {
    units.set(this, unit);
  }
  get unit() {
    return units.get(this)!;
  }
}
Object.assign(Getter.prototype, UNIT);
/** Each makes a loupe that says its unit; what tells one unit from another is only where the name says. */
const UNIT_KEPT: [string, (unit: string) => object][] = [
  ['a field of a literal', unit => ({ unit, ...UNIT })],
  ['a field of an object with no prototype', unit => Object.assign(Object.create(null), { unit, ...UNIT })],
  ['a private field', unit => new Private(unit)],
  ['a getter of the class', unit => new Getter(unit)],
  ['an inherited value', unit => Object.create({ unit, ...UNIT })],
];

test.each(
  LOUPE_MAKERS.flatMap(([name, make, bad]) =>
    UNIT_KEPT.map(([where, given]) => [name, where, make, given, bad] as const),
  ),
)(
  '%s reads a held loupe again at once when only %s changed, and keeps it past a refused update',
  (_, _where, make, given, bad) => {
    const el = host();
    const c = make(el, given('kg'));
    hover(el, 200, 150);
    const canvas = el.querySelector('canvas');
    const now = () => [...loupeTexts(el), loupeBox(el)!.parentElement!.style.transform];
    expect(now()).toEqual(['in kg', 'kg', 'translate(2px, 9px)']);
    c.update({ loupe: given('stone') } as never);
    const stone = ['in stone', 'stone', 'translate(5px, 9px)'];
    expect(now()).toEqual(stone);
    expect(() => c.update({ loupe: given('lb'), ...bad } as never)).toThrow();
    hover(el, 201, 150);
    expect(now()).toEqual(stone);
    expect(el.querySelector('canvas')).toBe(canvas);
  },
);

test.each(LOUPE_MAKERS)(
  '%s reads a held loupe again when a build finds a new function or field written to the same object',
  (_, make) => {
    const el = host();
    const loupe = {
      unit: 'kg',
      badge: () => 'b1',
      caption(this: { unit: string }) {
        return this.unit;
      },
    };
    const equalLine = () => ({ crosshair: { color: RED } });
    const c = make(el, loupe, equalLine());
    hover(el, 200, 150);
    expect(loupeTexts(el)).toEqual(['kg', 'b1']);
    loupe.badge = () => 'b2';
    c.update({ loupe, ...equalLine() } as never);
    expect(loupeTexts(el)).toEqual(['kg', 'b2']);
    loupe.unit = 'lb';
    c.update({ loupe, ...equalLine() } as never);
    expect(loupeTexts(el)).toEqual(['lb', 'b2']);
  },
);

test.each(LOUPE_MAKERS)(
  '%s says at the next move what a caption and badge written to the same object say, with nothing else in the update',
  (_, make, bad) => {
    const el = host();
    const loupe: Record<string, unknown> = { unit: 'kg', caption: () => 'c1', badge: () => 'b1' };
    const c = make(el, loupe);
    const canvas = el.querySelector('canvas');
    let x = 200;
    const said = () => (hover(el, x++, 150), loupeTexts(el));
    expect(said()).toEqual(['c1', 'b1']);
    Object.assign(loupe, UNIT, { place: 'beside' });
    c.update({ loupe } as never);
    expect(said()).toEqual(['in kg', 'kg']);
    Object.assign(loupe, { caption: 'c', badge: 7 });
    c.update({ loupe } as never);
    expect(said()).toEqual(['in kg', 'kg']);
    expect(() => c.update({ loupe, ...bad } as never)).toThrow();
    expect(said()).toEqual(['in kg', 'kg']);
    loupe.caption = null;
    delete loupe.badge;
    c.update({ loupe } as never);
    const own = host();
    make(own, true);
    hover(own, x, 150);
    expect(said()).toEqual(loupeTexts(own));
    Object.assign(loupe, { caption: () => 'c3', badge: () => null });
    c.update({ loupe } as never);
    expect(said()).toEqual(['c3', null]);
    expect(el.querySelector('canvas')).toBe(canvas);
  },
);

test.each(
  LOUPE_MAKERS.flatMap(([name, make, bad]) =>
    [null, false, 0, '', 'c', {}].map(wrong => [name, JSON.stringify(wrong), make, wrong, bad] as const),
  ),
)(
  '%s keeps the last caption and badge when %s is written to the held object, the update skipped or refused',
  (_, _wrong, make, wrong, bad) => {
    for (const k of ['caption', 'badge'] as const)
      // An update takes a null in a plain object as left out, and one in an instance of a class as it is.
      for (const proto of [Object.prototype, {}]) {
        const el = host();
        const loupe = Object.create(proto) as Record<string, unknown>;
        Object.assign(loupe, { caption: () => 'c1', badge: () => 'b1' });
        const c = make(el, loupe);
        let x = 200;
        const said = () => (hover(el, x++, 150), loupeTexts(el));
        expect(said()).toEqual(['c1', 'b1']);
        loupe[k] = wrong;
        expect(said()).toEqual(['c1', 'b1']);
        expect(() => c.update({ crosshair: { color: RED } } as never)).toThrow(
          `loupe: ${k} takes a function`,
        );
        expect(said()).toEqual(['c1', 'b1']);
        const refused = () => expect(() => c.update({ loupe, ...bad } as never)).toThrow();
        refused();
        expect(said()).toEqual(['c1', 'b1']);
        if (wrong !== null || proto !== Object.prototype) {
          c.update({ loupe } as never);
          expect(said()).toEqual(['c1', 'b1']);
        }
        for (const update of [refused, () => c.update({ loupe } as never)]) {
          loupe[k] = () => 'new';
          update();
          expect(said()).toEqual(k === 'caption' ? ['new', 'b1'] : ['c1', 'new']);
          loupe[k] = undefined;
          update();
          const left = said();
          expect(left[k === 'caption' ? 0 : 1]).toBeTruthy();
          expect(left).not.toContain('new');
        }
      }
  },
);

test.each(LOUPE_MAKERS)('%s does not read a held loupe again for an equal literal', (_, make) => {
  const el = host();
  const badge = vi.fn(() => 'b');
  const c = make(el, { zoom: 4, badge });
  hover(el, 200, 150);
  expect(loupeTexts(el)[1]).toBe('b');
  badge.mockClear();
  c.update({ loupe: { zoom: 4, badge } } as never);
  expect(badge).not.toHaveBeenCalled();
  c.update({ loupe: { zoom: 4, badge, unit: 'kg' } } as never);
  expect(badge).toHaveBeenCalled();
});

test.each(LOUPE_MAKERS)(
  '%s puts its loupe where a place function says, takes another from update(), and refuses a wrong place with the last kept',
  (_, make) => {
    const el = host();
    const put = vi.fn((_at: LoupeAt) => ({ left: 7, top: 9 }));
    const c = make(el, { place: put });
    const corner = () => {
      hover(el, 200, 150);
      const [o, r] = [el.firstElementChild!, loupeBox(el)!].map(e => e.getBoundingClientRect());
      return [Math.round(r!.left - o!.left), Math.round(r!.top - o!.top)];
    };
    expect(corner()).toEqual([7, 9]);
    expect(put.mock.lastCall![0]).toMatchObject({ width: 400, height: 300 });
    const next = vi.fn(() => ({ left: 11, top: 13 }));
    c.update({ loupe: { place: next } } as never);
    put.mockClear();
    expect(corner()).toEqual([11, 13]);
    expect(put).not.toHaveBeenCalled();
    expect(() => c.update({ loupe: { place: 'left' } } as never)).toThrow(
      "loupe: place takes 'beside', 'top-left', 'top-right', 'bottom-left', 'bottom-right' or a function",
    );
    expect(corner()).toEqual([11, 13]);
  },
);

const holdPoint = async (el: HTMLElement, by: 'pin' | 'keys') => {
  if (by === 'pin') {
    hover(el, 200, 150);
    return click(el, 200, 150);
  }
  groupOf(el).focus();
  await keys('{Home}');
};
/** What each tooltip and the loupe show, where, and what holds the box: the chart itself or the loupe's wrapper. */
const standing = (el: HTMLElement) => {
  const root = el.firstElementChild!;
  const o = root.getBoundingClientRect();
  return [...tipBoxesOf(el), loupeBox(el)].map(e => {
    if (!e || !boxShows(e)) return undefined;
    const r = e.getBoundingClientRect();
    return {
      in: e.parentElement === root ? 'chart' : e.parentElement!.style.zIndex,
      at: [r.left - o.left, r.top - o.top, r.width, r.height].map(v => expect.closeTo(v, 1) as number),
      text: e.textContent,
    };
  });
};
const PUT = { left: 7, top: 9 };
const [TOP, PUTS] = [{ place: 'top-left' }, { place: () => PUT }];
/** Each option added, replaced and removed, `place` from each of a name, a corner, none and a function to each other. */
const LIVE_LOUPES: [string, unknown][] = [
  ['true', true],
  ['an object', {}],
  ['a caption', { caption: () => 'c1' }],
  ['another caption', { caption: () => 'c2' }],
  ['a badge for it', { badge: () => 'b1' }],
  ['another badge', { badge: () => 'b2' }],
  ['neither, and true', true],
  ['all three', { caption: () => 'c', badge: () => null, place: () => ({ left: 30, top: 20 }) }],
  ['beside', { place: 'beside' }],
  ['a corner', TOP],
  ['beside again', { place: 'beside' }],
  ['no place', {}],
  ['a name for none', { place: 'beside' }],
  ['a function for a name', PUTS],
  ['a corner for a function', TOP],
  ['none for a corner', {}],
  ['a corner for none', TOP],
  ['a function for a corner', PUTS],
  ['another function', { place: () => ({ left: 11, top: 13 }) }],
  ['none for a function', {}],
  ['a function for none', PUTS],
  ['a name for a function', { place: 'beside' }],
];

test.each(LOUPE_MAKERS)(
  "%s adds, changes and removes its loupe's functions and place under a held point on the same chart",
  async (_, make) => {
    for (const by of ['pin', 'keys'] as const)
      for (const tooltip of [undefined, false]) {
        const onHover = vi.fn();
        const more = { tooltip, onHover, legend: false };
        const el = host();
        const c = make(el, true, more);
        await holdPoint(el, by);
        const canvas = el.querySelector('canvas');
        onHover.mockClear();
        const seen = LIVE_LOUPES.map(([, loupe]) => {
          c.update({ loupe } as never);
          return standing(el);
        });
        expect(el.querySelector('canvas'), `${by} ${tooltip}`).toBe(canvas);
        expect(onHover).not.toHaveBeenCalled();
        for (const [i, [name, loupe]] of LIVE_LOUPES.entries()) {
          const fresh = host();
          make(fresh, loupe, more);
          await holdPoint(fresh, by);
          const want = standing(fresh);
          expect(want.at(-1), name).toBeDefined();
          expect(seen[i], `${by} ${tooltip} ${name}`).toEqual(want);
          fresh.remove();
        }
        c.update({ loupe: { ...PUTS, size: [60, 40] } } as never);
        expect(el.querySelector('canvas')).not.toBe(canvas);
        el.remove();
      }
  },
);

test.each(LOUPE_MAKERS)(
  '%s hides a held loupe where a new place function answers null, and shows it where the next one puts it',
  async (_, make) => {
    for (const more of [{}, { animate: { duration: 600 } }]) {
      const el = host();
      const c = make(el, true, more);
      await holdPoint(el, 'pin');
      c.update({ loupe: { place: () => null } } as never);
      expect([tipBoxOf(el), loupeBox(el)].map(boxShows)).toEqual([true, false]);
      expect(loupeBox(el)!.getBoundingClientRect().width).toBe(0);
      c.update({ loupe: { place: () => PUT } } as never);
      expect([tipBoxOf(el), loupeBox(el)].map(boxShows)).toEqual([true, true]);
      expect(loupeBox(el)!.parentElement!.style.transform).toBe('translate(7px, 9px)');
      c.update({ loupe: { place: () => null } } as never);
      c.update({ loupe: true } as never);
      expect([tipBoxOf(el), loupeBox(el)].map(boxShows)).toEqual([true, true]);
      expect(tipBoxOf(el)!.parentElement).toBe(loupeBox(el)!.parentElement);
      el.remove();
    }
  },
);

test('mount() with two tooltips in use takes both out of its pair with a live loupe and back into it, in their order', async () => {
  const texts = ['a', 'b'].map(text => ({ ...grouping({ mode: 'nearest', text: () => text }), reach: 20 }));
  const made = (loupe: unknown) => {
    const el = host();
    const use = texts.map(t => groupedTip(t));
    const marks = [dots({ x: [XS[5]!], y: [0.5], r: [3], color: RED, label: 'd' })];
    const c = mount(el, { ...explicit(), marks, width: 400, height: 300, loupe, use } as never);
    // An overlay the app has asked for stays the last child.
    return { el, c, root: el.firstElementChild!, overlay: c.overlay };
  };
  const { el, c, root, overlay } = made(true);
  await holdPoint(el, 'pin');
  const steps = [
    ['out', TOP],
    ['back', true],
    ['out to a function', PUTS],
    ['back again', {}],
  ] as const;
  // All before a fresh chart's click, which lets this pin go.
  const seen = steps.map(([name, loupe]) => {
    c.update({ loupe } as never);
    expect(root.lastElementChild, name).toBe(overlay);
    return standing(el);
  });
  for (const [i, [name, loupe]] of steps.entries()) {
    const fresh = made(loupe);
    await holdPoint(fresh.el, 'pin');
    expect(seen[i], name).toEqual(standing(fresh.el));
    expect(seen[i], name).not.toContain(undefined);
    fresh.el.remove();
  }
  // The one that held the anchor, then the other, loses its hit in the placement that parts them.
  for (const lost of [1, 0]) {
    const one = made(true);
    hover(one.el, 200, 140);
    expect(standing(one.el)).not.toContain(undefined);
    texts[lost]!.reach = 5;
    one.c.update({ loupe: TOP } as never);
    const boxes = tipBoxesOf(one.el);
    expect(boxes.map(b => b.textContent)).toEqual(['a', 'b']);
    expect(boxes.map(boxShows)).toEqual([lost !== 0, lost !== 1]);
    expect(boxes.map(b => b.parentElement)).toEqual([one.root, one.root]);
    texts[lost]!.reach = 20;
    hover(one.el, 201, 140);
    expect(boxes.map(boxShows)).toEqual([true, true]);
    one.el.remove();
  }
});

test.each(LOUPE_MAKERS)(
  '%s moves its tooltip in and out of the pair during a fade with nothing of the fade left on it',
  async (_, make) => {
    const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
    const leave = (el: HTMLElement) =>
      el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    const fades = { animate: { duration: 600 } };
    const faded = (e: HTMLElement) => [e.style.opacity, e.style.visibility, e.style.transition];
    // Into it while the tooltip alone fades in, and while it fades out.
    for (const fading of ['in', 'out']) {
      const el = host();
      const c = make(el, TOP, fades);
      hover(el, 200, 150);
      const tip = tipBoxOf(el)!;
      expect(tip.style.opacity).toBe('0');
      if (fading === 'out') {
        await twoFrames();
        leave(el);
        expect(boxShows(tip)).toBe(false);
        expect(tip.style.display).not.toBe('none');
      }
      c.update({ loupe: { place: 'beside' } } as never);
      if (fading === 'out') hover(el, 201, 150);
      expect(tip.parentElement).toBe(loupeBox(el)!.parentElement);
      expect([...faded(tip), tip.style.transform], fading).toEqual(['', '', '', '']);
      await wait(260);
      expect([...faded(tip), tip.style.transform], fading).toEqual(['', '', '', '']);
      expect([tip, loupeBox(el)].map(boxShows), fading).toEqual([true, true]);
      el.remove();
    }
    // Out of it while the pair fades out: the tooltip fades in anew, and the pair's own fade ends.
    const el = host();
    const c = make(el, true, fades);
    hover(el, 200, 150);
    await twoFrames();
    leave(el);
    const [tip, wrap] = [tipBoxOf(el)!, loupeBox(el)!.parentElement!];
    expect([wrap.style.visibility, tip.parentElement]).toEqual(['hidden', wrap]);
    c.update({ loupe: { place: () => PUT } } as never);
    hover(el, 201, 150);
    expect([tip.parentElement, tip.style.opacity]).toEqual([el.firstElementChild, '0']);
    await wait(260);
    expect([tip, loupeBox(el)].map(boxShows)).toEqual([true, true]);
    // The fade starts two frames after the hover, which a busy machine draws later than the wait.
    await expect.poll(() => [tip.style.opacity, wrap.style.opacity]).toEqual(['1', '1']);
  },
);

test.each([
  [
    'scatterChart',
    // The pointer at y 5 is as far from either dot, a tie the one the legend lights wins.
    (el: HTMLElement, props: object) =>
      scatterChart(el, {
        data: [3, 7].flatMap(x => [
          { x, v: 5.5, s: 'a' },
          { x, v: 4.5, s: 'b' },
        ]),
        x: 'x',
        y: 'v',
        series: 's',
        xAxis: { domain: [0, 10] },
        yAxis: { domain: [0, 10] },
        ...props,
      } as never),
  ],
  [
    'mount',
    (el: HTMLElement, props: object) =>
      mount(el, {
        x: { domain: [0, 10], label: '' },
        y: { domain: [0, 10], label: '' },
        marks: [5.5, 4.5].map((v, i) =>
          bar({
            x1: [2, 6],
            x2: [4, 8],
            y1: [0, 0],
            y2: [v, v],
            color: [RED, BLUE][i]!,
            label: 'ab'[i],
            group: 'ab'[i],
          }),
        ),
        use: [legend()],
        ...props,
      } as never),
  ],
] as const)(
  "%s keeps a pin's at.hit only between placements by a function, and picks anew under a legend's focus after a name",
  (name, make) => {
    const el = host();
    const place = vi.fn((_at: LoupeAt) => PUT);
    let layout!: Layout;
    // With the legend's 24 px a plot 200 px high, so that y 5 is a whole pixel halfway from 4.5 to 5.5.
    const margin = { top: 26, right: 0, bottom: 50, left: 0 };
    const c = make(el, { ...ROOMY, margin, loupe: TOP, onLayout: (l: Layout) => (layout = l) });
    const y = layout.yPx!(name === 'mount' ? 2 : 5);
    const given = (loupe: object) => {
      place.mockClear();
      c.update({ loupe } as never);
      return place.mock.lastCall?.[0].hit;
    };
    const point = (x: number, y: number) => ({
      px: expect.closeTo(layout.xPx!(x), 3) as number,
      py: expect.closeTo(layout.yPx!(y), 3) as number,
    });
    const onLegend = () => {
      const entry = entriesOf(el)[0]!;
      entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    };
    const pinAt = (x: number) => {
      hover(el, layout.xPx!(x), y);
      click(el, layout.xPx!(x), y);
    };
    pinAt(3);
    onLegend();
    // Never sampled under this pin: the series the legend lights is hit first.
    expect(given({ place })).toEqual(point(3, 5.5));
    pinAt(3);
    expect(place.mock.lastCall![0].hit).toEqual(point(3, 4.5));
    onLegend();
    expect(given({ place, caption: () => 'c' })).toEqual(point(3, 4.5));
    expect(given(TOP)).toBeUndefined();
    expect(given({ place })).toEqual(point(3, 5.5));
    // Sampled for one pin, then a name while the pin moves to another row.
    pinAt(3);
    given(TOP);
    pinAt(7);
    onLegend();
    expect(given({ place })).toEqual(point(7, 5.5));
  },
);

test("a loupe's place function on an easy chart is given the hit onHover reports at the chart's reach, the tooltip off", () => {
  const data = days(5, i => ({ api: i / 4 }));
  const points = [0, 1, 2, 3, 4].map(x => ({ x, y: x }));
  for (const [name, make, props] of [
    ['line', lineChart, { data }],
    ['scatter', scatterChart, { data: points, x: 'x', y: 'y' }],
  ] as [string, typeof lineChart, object][])
    for (const reach of [undefined, 0, 60]) {
      const el = host();
      const place = vi.fn((_at: LoupeAt) => ({ left: 0, top: 0 }));
      const onHover = vi.fn<(h: Hover | null) => void>();
      let layout!: Layout;
      const onLayout = (l: Layout) => (layout = l);
      make(el, { ...props, ...ROOMY, tooltip: false, loupe: { place }, reach, onHover, onLayout } as never);
      const m = layout.margin;
      const [cx, cy] = [(m.left + layout.width - m.right) / 2, (m.top + layout.height - m.bottom) / 2];
      const seen = [0, 15, 45].map(off => {
        hover(el, cx, cy + off);
        const h = onHover.mock.lastCall![0]!.hit;
        // By the nearest point a loupe with nothing in reach is not placed.
        if (name === 'line' || h)
          expect(place.mock.lastCall![0].hit, `${name} ${reach} ${off}`).toEqual(h && { px: h.px, py: h.py });
        return !!h;
      });
      expect(seen, `${name} ${reach}`).toEqual([true, reach !== 0, reach === 60]);
      el.remove();
    }
});

test("mount() with loupe: true and loupe() in use shows the use's loupe alone", () => {
  const el = host();
  mount(el, { ...explicit(), width: 400, height: 300, loupe: true, use: [loupe(CORNER)] } as never);
  hover(el, 200, 150);
  const boxes = [...el.querySelectorAll('div')].filter(
    d => d.style.zIndex === '99' && d.firstElementChild?.tagName === 'CANVAS',
  );
  expect(boxes).toHaveLength(1);
  expect(boxShows(boxes[0])).toBe(true);
  expect(boxes[0]!.querySelector('canvas')!.style.width).toBe('60px');
});

test('mount() refuses a loupe on a frame without axes at build and at update(), with its old props kept', () => {
  const message = "mount: loupe: needs frame 'axes'";
  for (const frame of ['polar', 'blank'] as const)
    expect(() =>
      mount(host(), { ...explicit(), width: 400, height: 300, frame, loupe: true } as never),
    ).toThrow(message);
  const el = host();
  const c = mount(el, { ...explicit(), width: 400, height: 300, loupe: true } as never);
  expect(() => c.update({ frame: 'polar' } as never)).toThrow(message);
  hover(el, 200, 150);
  expect(boxShows(loupeBox(el))).toBe(true);
  mount(host(), { ...explicit(), width: 400, height: 300, frame: 'polar', loupe: false } as never);
});

test('mount() with defaults: false, tooltip: false and loupe shows the loupe alone; mountBare() takes loupe() in use', async () => {
  for (const [door, options] of [
    [mount, { defaults: false, tooltip: false, loupe: true }],
    [mountBare, { use: [loupe(CORNER)] }],
  ] as const) {
    const el = host();
    door(el, { ...explicit(), width: 400, height: 300, ...options } as never);
    hover(el, 200, 150);
    expect(boxShows(loupeBox(el))).toBe(true);
    expect(boxShows(tipBoxOf(el))).toBe(false);
  }
});
const FONT_18 = { weight: 700, tick: { size: 10 }, dataLabel: { style: 'italic' } } as const;
const fontKinds = LOCALE_KINDS.map(([name, chart, given]) => {
  const p = name === 'barChart' ? { ...given, text: true } : given;
  return [name, chart as unknown as Loose, { ...p, width: 300, height: 200, animate: false }] as const;
});

test.each(fontKinds)('font reaches each role %s has, and no text is cut', (name, chart, given) => {
  const el = host();
  chart(el, { ...given, font: FONT_18 });
  fontedAs(el, name);
  if (name !== 'mount') return;
  const bare = { ...given, defaults: undefined, use: [fonts(FONT_18)] };
  const bareEl = host();
  mountBare(bareEl, bare as never);
  fontedAs(bareEl, name);
  const plotEl = host();
  plot(plotEl, bare as never);
  fontedAs(plotEl, name);
});

test('a font role the kind has no text of is ignored, and a sparkline with a font draws and throws nothing', () => {
  expect(() =>
    (pieChart as unknown as Loose)(host(), {
      ...PARTS,
      animate: false,
      font: { tick: { size: 30 }, axisTitle: { weight: 900 } },
    }),
  ).not.toThrow();
  const el = host();
  lineChart(el, { data: ROWS, width: 300, height: 60, sparkline: true, font: FONT_18 });
  expect(typeset(el)).toEqual([]);
});

test('font is checked at build and at update() with the chart name, on empty data too, and a refused one keeps the font drawn', () => {
  for (const data of [ROWS, []])
    expect(() => lineChart(host(), { data, font: { tick: { size: 0 } } })).toThrow(
      'lineChart: font: tick.size takes a positive number of px',
    );
  expect(() => lineChart(host(), { data: ROWS, font: 'bold' as never })).toThrow(
    'lineChart: font takes an object of weight, size and style, and one for each role',
  );
  expect(() => mount(host(), { marks: [], font: { title: {} } as never })).toThrow(
    'mount: font: title is not an option',
  );
  const el = host();
  const c = lineChart(el, { data: ROWS, width: 300, height: 200, animate: false, font: { weight: 700 } });
  const faces = () => new Set(typeset(el).map(t => t.face));
  expect(faces()).toEqual(new Set(['700 12px normal']));
  expect(() => c.update({ font: { weight: 'heavy' as never } })).toThrow(
    "lineChart: font: weight takes a number from 1 to 1000, 'normal' or 'bold'",
  );
  expect(() => c.update({ data: [], font: { style: 'oblique' as never } })).toThrow(
    "lineChart: font: style takes 'normal' or 'italic'",
  );
  expect(faces()).toEqual(new Set(['700 12px normal']));
  const chart = c.chart;
  c.update({ font: { size: 14 } });
  expect(faces()).toEqual(new Set(['400 14px normal']));
  c.update({ font: {} });
  expect(faces()).toEqual(new Set(['400 12px normal']));
  c.update({ font: { weight: 'bold' } });
  c.update({ font: undefined });
  expect(faces()).toEqual(new Set(['400 12px normal']));
  expect(c.chart).toBe(chart);
});

test('a font is kept, and one fonts() installed, when an update makes the chart again', () => {
  const el = host();
  const c = lineChart(el, { data: ROWS, width: 300, height: 200, animate: false, font: { weight: 700 } });
  const chart = c.chart;
  c.update({ tooltip: false, font: { weight: 600 } });
  expect(c.chart).not.toBe(chart);
  expect(new Set(typeset(el).map(t => t.face))).toEqual(new Set(['600 12px normal']));
  const m = mount(host(), { marks: [line({ x: [0, 1], y: [0, 1], color: RED })], font: { size: 13 } });
  expect(() => m.update({ tooltip: false })).not.toThrow();
  expect(new Set(typeset(m.overlay.parentElement!).map(t => t.face))).toEqual(new Set(['400 13px normal']));
});

test("an easy chart's spec carries its font as one fonts() in use, which mount(), mountBare() and plot() draw as the chart; mount()'s font replaces it whole, follows a change and gives it back when removed", () => {
  const props = {
    ...fontKinds.find(([n]) => n === 'barChart')![2],
    font: { weight: 700 },
  } as BarChartProps<never>;
  const spec = barChart.spec(props);
  expect(spec).not.toHaveProperty('font');
  expect(spec.use!.filter(f => kindsOf(f).includes('fonts'))).toHaveLength(1);
  const drawn = (draw: (el: HTMLElement) => unknown) => {
    const el = host();
    draw(el);
    return typeset(el).map(t => [t.text, t.face]);
  };
  const own = drawn(el => barChart(el, props));
  expect(new Set(own.map(([, f]) => f))).toEqual(new Set(['700 12px normal']));
  expect(drawn(el => mount(el, { ...spec, animate: false }))).toEqual(own);
  expect(drawn(el => mountBare(el, spec))).toEqual(own);
  expect(drawn(el => plot(el, spec))).toEqual(own);
  const el = host();
  const c = mount(el, { ...spec, animate: false, font: { size: 14 } });
  const faces = () => new Set(typeset(el).map(t => t.face));
  expect(faces()).toEqual(new Set(['400 14px normal']));
  const chart = c.chart;
  c.update({ font: { size: 16, dataLabel: { style: 'italic' } } });
  expect(faces()).toEqual(new Set(['400 16px normal', '400 16px italic']));
  c.update({ font: undefined });
  expect(faces()).toEqual(new Set(['700 12px normal']));
  expect(c.chart).toBe(chart);
  expect(() => mount(host(), { ...spec, use: [...spec.use!, fonts()] })).toThrow('fonts: one per chart');
  expect(() => mountBare(host(), { ...spec, use: [...spec.use!, fonts()] })).toThrow('fonts: one per chart');
});

test("mount()'s font over a spec's fonts() is that chart's alone: a chart beside it, one made again and ones after it is destroyed keep the spec's", () => {
  const props = {
    ...fontKinds.find(([n]) => n === 'barChart')![2],
    font: { weight: 700 },
  } as BarChartProps<never>;
  const spec = barChart.spec(props);
  const faces = (el: HTMLElement) => new Set(typeset(el).map(t => t.face));
  const own = new Set(['700 12px normal']);
  const fonted = host();
  const c = mount(fonted, { ...spec, animate: false, font: { size: 14 } });
  const beside = host();
  const b = mount(beside, { ...spec, animate: false });
  const bare = host();
  mountBare(bare, spec);
  expect(faces(fonted)).toEqual(new Set(['400 14px normal']));
  expect(faces(beside)).toEqual(own);
  expect(faces(bare)).toEqual(own);
  const chart = c.chart;
  c.update({ tooltip: false, font: { size: 16 } });
  expect(c.chart).not.toBe(chart);
  expect(faces(fonted)).toEqual(new Set(['400 16px normal']));
  b.update({ font: { style: 'italic' } });
  expect(faces(beside)).toEqual(new Set(['400 12px italic']));
  expect(faces(fonted)).toEqual(new Set(['400 16px normal']));
  expect(faces(bare)).toEqual(own);
  b.update({ font: undefined });
  expect(faces(beside)).toEqual(own);
  c.destroy();
  expect(faces(beside)).toEqual(own);
  const after = host();
  mount(after, { ...spec, animate: false });
  expect(faces(after)).toEqual(own);
  const plotted = host();
  plot(plotted, spec);
  expect(faces(plotted)).toEqual(own);
});

test("mount()'s update of its font, tooltip and marks together reads the new tooltip against the new marks only", () => {
  const el = host();
  const m = mount(el, { ...explicit(), defaults: false, tooltip: tipFrom('p') });
  hover(el, 100, 50);
  expect(tipRows(el)).toEqual([`p${5 * DAY}`, 'a: p0.5']);
  const x = [0, DAY];
  const title = (at: number) => {
    if (at > DAY) throw new Error(`no row at ${at}`);
    return `q${at}`;
  };
  m.update({
    marks: [line({ key: 'a', label: 'a', x, y: [0.5, 0.5], color: RED, width: 4 })],
    tooltip: { ...tipFrom('q'), title },
    font: { weight: 700 },
  });
  expect(tipRows(el)?.[0]).toMatch(/^q/);
  expect(new Set(typeset(el).map(t => t.face))).toContain('700 12px normal');
});

test("font: { weight: 700 } makes the empty text, the tooltip's rows, the loupe's caption and the table bold, and the empty text is measured bold", () => {
  const el = host();
  lineChart(el, { data: [], width: 300, height: 200, empty: 'Nothing here', font: { weight: 700 } });
  const empty = typeset(el).find(t => t.text === 'Nothing here')!;
  expect(empty.face).toBe('700 12px normal');
  const node = [...el.querySelectorAll<HTMLElement>('div')].find(
    d => d.textContent === 'Nothing here' && !d.children.length,
  )!;
  const pen = document.createElement('canvas').getContext('2d')!;
  const width = (face: string) => {
    pen.font = `${face}12px ${getComputedStyle(node).fontFamily}`;
    return pen.measureText('Nothing here').width;
  };
  expect(width('700 ')).toBeGreaterThan(width('') + 1);
  expect(parseFloat(node.style.width)).toBeCloseTo(width('700 '), 0);
  const shown = host();
  lineChart(shown, {
    data: ROWS,
    y: ['a', 'b'],
    width: 300,
    height: 200,
    animate: false,
    table: true,
    loupe: { caption: () => 'near' },
    font: { weight: 700 },
  });
  hover(shown, 150, 100);
  const rows = tipRowsOf(shown).filter(r => r.style.display === 'contents');
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows) expect(getComputedStyle(r.children[1]!).fontWeight).toBe('700');
  const caption = loupeBits(shown).caption!;
  expect(caption.textContent).toBe('near');
  expect(getComputedStyle(caption).fontWeight).toBe('700');
  viewData(shown).click();
  expect(shown.querySelectorAll('td').length).toBeGreaterThan(0);
  const cells = [...shown.querySelectorAll('td, th, button')];
  for (const cell of cells) expect(Number(getComputedStyle(cell).fontWeight)).toBeGreaterThanOrEqual(700);
});

test('a class on the root that changes --swiftplot-tick-font-weight restyles the ticks and lays the chart out again, once', async () => {
  sheeted('html.heavy-ticks { --swiftplot-tick-font-weight: 700 }');
  onTestFinished(() => document.documentElement.classList.remove('heavy-ticks'));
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
  const el = host();
  mount(el, {
    width: 300,
    height: 200,
    defaults: false,
    x: { domain: [0, 1000], label: '' },
    y: { domain: [0, 1000], label: '' },
    marks: [counted],
  });
  const weights = () => new Set(typeset(el).map(t => t.face));
  expect(weights()).toEqual(new Set(['400 12px normal']));
  const was = prepares;
  document.documentElement.classList.add('heavy-ticks');
  await twoFrames();
  expect(weights()).toEqual(new Set(['700 12px normal']));
  expect(prepares).toBe(was + 1);
});

test('a lineChart of whole numbers reads the nearest row between two days, not a fraction', () => {
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    data: days(3, i => ({ v: [1, 4, 2][i]! })),
    x: 'date',
    y: 'v',
    legend: false,
  });
  const at = (day: number) => (
    hover(el, internalsOf(c).xPx(Date.UTC(2024, 0, 1) + (day - 1) * 864e5), 50),
    tipRows(el)
  );
  expect(at(1.4)).toEqual(['Jan 1, 2024', 'v: 1']);
  expect(at(1.6)).toEqual(['Jan 2, 2024', 'v: 4']);
});

const WHOLE = [1, 4, 2].map((v, t) => ({ t, v }));
const ROW_KINDS = [
  ['lineChart', lineChart, { y: 'v' }],
  ['areaChart', areaChart, { y: 'v' }],
  ['comboChart', comboChart, { lines: 'v' }],
] as const;
const rowChart = (kind: readonly [string, unknown, object], more: object = {}) => {
  const el = host();
  const c = (kind[1] as unknown as Loose)(el, {
    ...BOX,
    legend: false,
    data: WHOLE,
    x: 't',
    ...kind[2],
    ...more,
  });
  return { el, c, chart: internalsOf(c) };
};

test.each(ROW_KINDS)(
  '%s reads the nearest row in the box, the crosshair, onHover and onClick, with the pointer reported as it is',
  (...kind) => {
    const onHover = vi.fn();
    const onClick = vi.fn();
    const { el, chart } = rowChart(kind, { onHover, onClick });
    const px = chart.xPx(0.6);
    hover(el, px, 50);
    expect([tipRows(el), crossAt(el)]).toEqual([['1', 'v: 4'], Math.round(chart.xPx(1))]);
    expect(onHover.mock.lastCall![0]).toMatchObject({ px, py: 50, rows: [{ label: 'v', y: 4 }] });
    hover(el, chart.xPx(0.4), 50);
    expect([tipRows(el), crossAt(el)]).toEqual([['0', 'v: 1'], Math.round(chart.xPx(0))]);
    hover(el, chart.xPx(0.5), 50);
    expect(tipRows(el)![0]).toBe('0');
    click(el, px, 50);
    expect(onClick.mock.lastCall![1]).toMatchObject({
      x: expect.closeTo(0.6, 9),
      rows: [{ label: 'v', y: 4 }],
    });
  },
);

test.each(ROW_KINDS)('%s with a snap of its own reads at it, the crosshair too', (...kind) => {
  const { el, chart } = rowChart(kind, { tooltip: { snap: (x: number) => x } });
  hover(el, chart.xPx(0.5), 50);
  expect([tipRows(el)![0], crossAt(el)]).toEqual(['0.5', Math.round(chart.xPx(0.5))]);
});

test.each(ROW_KINDS)('%s with tooltip: false keeps the crosshair and onHover on the row', (...kind) => {
  const onHover = vi.fn();
  const { el, chart } = rowChart(kind, { tooltip: false, onHover });
  hover(el, chart.xPx(1.3), 50);
  expect([!!tipBoxOf(el), crossAt(el)]).toEqual([false, Math.round(chart.xPx(1))]);
  expect(onHover.mock.lastCall![0]).toMatchObject({ rows: [{ label: 'v', y: 4 }] });
});

test.each(ROW_KINDS)('%s with a finite reach shows neither the box nor the crosshair past it', (...kind) => {
  const { el, chart } = rowChart(kind, { tooltip: { reach: 5 } });
  hover(el, chart.xPx(0.6), 50);
  expect([tipOf(el)(), crossAt(el)]).toEqual([false, null]);
  hover(el, chart.xPx(0.95), 50);
  expect([tipRows(el), crossAt(el)]).toEqual([['1', 'v: 4'], Math.round(chart.xPx(1))]);
});

test.each(ROW_KINDS)(
  '%s under a pointer that does not move reads the row again after update()',
  (...kind) => {
    const { el, c, chart } = rowChart(kind);
    hover(el, chart.xPx(0.6), 50);
    c.update({ data: [1, 7, 2].map((v, t) => ({ t, v })) });
    expect([tipRows(el), crossAt(el)]).toEqual([['1', 'v: 7'], Math.round(chart.xPx(1))]);
    c.update({ data: [0, 0.5, 2].map((t, i) => ({ t, v: i })) });
    expect([tipRows(el), crossAt(el)]).toEqual([['0.5', 'v: 1'], Math.round(chart.xPx(0.5))]);
  },
);

test.each(ROW_KINDS)('%s keys stand the crosshair on the row they choose', async (...kind) => {
  const { el, chart } = rowChart(kind, { width: 300, height: 200 });
  groupOf(el).focus();
  await keys('{Home}', '{ArrowRight}');
  expect(crossAt(el)).toBe(Math.round(chart.xPx(1)));
});

test('a line hides its crosshair where the row read is outside the view, and with no rows reads at the pointer', () => {
  const { el, chart } = rowChart(ROW_KINDS[0], { view: { x: [0.8, 1.9] } });
  hover(el, chart.xPx(1.1), 50);
  expect(crossAt(el)).toBe(Math.round(chart.xPx(1)));
  hover(el, chart.xPx(1.8), 50);
  expect([tipRows(el), crossAt(el)]).toEqual([['2', 'v: 2'], null]);
  const empty = host();
  lineChart(empty, { ...BOX, data: [] as { t: number; v: number }[], x: 't', y: 'v' });
  hover(empty, 50, 50);
  expect([tipRows(empty), crossAt(empty)]).toEqual([['0.5'], 50]);
});

test("a line's crosshair stands on a row at either edge of the plot that the scale puts an ulp past it", () => {
  const el = host();
  const c = lineChart(el, {
    ...BOX,
    legend: false,
    data: [0, 11].map(t => ({ t, v: t })),
    x: 't',
    y: 'v',
    xAxis: { domain: [0, 11] },
  });
  expect(internalsOf(c).xPx(11)).toBeGreaterThan(100);
  hover(el, 90, 50);
  expect([tipRows(el)![0], crossIn(el)!.style.left]).toEqual(['11', '100px']);
  hover(el, 5, 50);
  expect([tipRows(el)![0], crossIn(el)!.style.left]).toEqual(['0', '0px']);
});

test('a hidden series leaves the box at the same rows; series on rows of their own are each read at every row', () => {
  const wide = host();
  const two = lineChart(wide, {
    ...BOX,
    legend: false,
    data: WHOLE.map(r => ({ ...r, w: r.v * 10 })),
    x: 't',
    y: ['v', 'w'],
    hidden: ['w'],
  });
  hover(wide, internalsOf(two).xPx(0.6), 50);
  expect(tipRows(wide)).toEqual(['1', 'v: 4']);
  const el = host();
  const data = [
    { t: 0, s: 'a', v: 1 },
    { t: 2, s: 'a', v: 3 },
    { t: 1, s: 'b', v: 5 },
  ];
  const c = lineChart(el, { ...BOX, legend: false, data, x: 't', y: 'v', series: 's', hidden: ['b'] });
  hover(el, internalsOf(c).xPx(0.8), 50);
  expect(tipRows(el)).toEqual(['1', 'a: 2']);
});
const dotAt = (chart: Internals, x: number, y: number, color: string, axis?: 'y2') => [
  Math.round(chart.xPx(x)),
  Math.round(chart.yPx(y, axis)),
  asStyled(color),
];

test.each(ROW_KINDS)(
  '%s puts a dot in its colour, ringed in the surface, on the line at the row read, with the keys and without the box',
  async (...kind) => {
    const { el, chart } = rowChart(kind, { colors: [RED], width: 300, height: 200 });
    hover(el, chart.xPx(0.6), 50);
    expect(readDotsIn(el)).toEqual([dotAt(chart, 1, 4, RED)]);
    const dot = [...el.firstElementChild!.querySelectorAll<HTMLElement>('div > div')].find(
      d => d.style.borderRadius === '50%' && d.style.width === '10px',
    )!;
    expect(dot.style.borderColor).toBe(asStyled(chart.theme().surface));
    expect(unprinted.has(dot.parentElement!)).toBe(true);
    out(el);
    expect(readDotsIn(el)).toEqual([]);
    groupOf(el).focus();
    await keys('{Home}', '{ArrowRight}', '{ArrowRight}');
    expect(readDotsIn(el)).toEqual([dotAt(chart, 2, 2, RED)]);
    const quiet = rowChart(kind, { colors: [RED], tooltip: false });
    hover(quiet.el, quiet.chart.xPx(1.3), 50);
    expect(readDotsIn(quiet.el)).toEqual([dotAt(quiet.chart, 1, 4, RED)]);
    const none = rowChart(kind, { crosshair: false });
    hover(none.el, none.chart.xPx(1), 50);
    expect([tipRows(none.el), readDotsIn(none.el)]).toEqual([['1', 'v: 4'], []]);
  },
);

test('a step line has its dot on the level its row starts', () => {
  const { el, chart } = rowChart(ROW_KINDS[0], { colors: [RED], curve: 'step' });
  hover(el, chart.xPx(0.9), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 0, 1, RED)]);
});

const STEPS = [10, 20, 35, 90, 40].map((v, t) => ({ t, v }));
const stepChart = (kind: Parameters<typeof rowChart>[0], more: object = {}) =>
  rowChart(kind, { data: STEPS, curve: 'step', colors: [RED], ...more });

test.each(ROW_KINDS)(
  '%s of steps reads the step under the pointer in the box, the crosshair, the dot, the live region, the loupe and onHover',
  async (...kind) => {
    const onHover = vi.fn();
    const { el, chart } = stepChart(kind, { width: 300, height: 200, loupe: true, onHover });
    const foot = chart.size().height - chart.margin().bottom - 2;
    for (const [x, row] of [
      [2.7, 2],
      [3, 3],
      [2.999, 2],
      [3.001, 3],
      [0, 0],
      [4, 4],
    ] as const) {
      const { v } = STEPS[row]!;
      hover(el, chart.xPx(x), foot);
      expect([tipRows(el), crossAt(el)], String(x)).toEqual([
        [String(row), `v: ${v}`],
        Math.round(chart.xPx(row)),
      ]);
      expect(readDotsIn(el)[0]).toEqual(dotAt(chart, row, v, RED));
      expect(loupeTexts(el)).toEqual([String(row), String(v)]);
      expect(onHover.mock.lastCall![0].rows).toMatchObject([{ label: 'v', y: v }]);
    }
    out(el);
    groupOf(el).focus();
    await keys('{Home}', '{ArrowRight}', '{ArrowRight}', '{ArrowRight}');
    expect([tipRows(el), said(el)]).toEqual([
      ['3', 'v: 90'],
      ['3', 'v: 90'],
    ]);
    expect(crossAt(el)).toBe(Math.round(chart.xPx(3)));
  },
);

test('steps read the first row before it, the last after it, a gap as one, and nothing past a finite reach', () => {
  const xAxis = { domain: [-2, 6] };
  const { el, c, chart } = stepChart(ROW_KINDS[0], { xAxis });
  const at = (x: number) => (hover(el, chart.xPx(x), 50), tipRows(el));
  expect([at(-1.5), at(5.8)]).toEqual([
    ['0', 'v: 10'],
    ['4', 'v: 40'],
  ]);
  c.update({ data: STEPS.map(r => (r.t === 2 ? { t: 2, v: null } : r)) });
  expect([at(1.9), at(2.7)]).toEqual([
    ['1', 'v: 20'],
    ['2', 'v: –'],
  ]);
  c.update({ data: STEPS, tooltip: { reach: 5 } });
  hover(el, chart.xPx(2.9), 50);
  expect([tipOf(el)(), crossAt(el)]).toEqual([false, null]);
  expect(at(3.1)).toEqual(['3', 'v: 90']);
  c.update({ data: [{ t: 0, v: 7 }], tooltip: true });
  expect([at(-1), at(0), at(3)]).toEqual([
    ['0', 'v: 7'],
    ['0', 'v: 7'],
    ['0', 'v: 7'],
  ]);
});

test('steps on a turned x axis, a time axis and a band read the row at or before the pointer', () => {
  const turned = stepChart(ROW_KINDS[0], { xAxis: { domain: [4, 0] } });
  expect(turned.chart.xPx(4)).toBeLessThan(turned.chart.xPx(0));
  hover(turned.el, turned.chart.xPx(2.7), 50);
  expect(tipRows(turned.el)).toEqual(['2', 'v: 35']);
  const dated = stepChart(ROW_KINDS[0], { data: days(4, i => ({ v: i })), x: 'date' });
  const day = (n: number) => (
    hover(dated.el, dated.chart.xPx(dayOf('2024-01-01') + (n - 1) * DAY), 50),
    tipRows(dated.el)
  );
  expect([day(1.9), day(2), day(3)]).toEqual([
    ['Jan 1, 2024', 'v: 0'],
    ['Jan 2, 2024', 'v: 1'],
    ['Jan 3, 2024', 'v: 2'],
  ]);
  const band = stepChart(ROW_KINDS[0], { data: ['p', 'q', 'r'].map((t, v) => ({ t, v })) });
  hover(band.el, band.chart.xPx(1.8), 50);
  expect(tipRows(band.el)).toEqual(['q', 'v: 1']);
});

const run = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
const T0 = Date.UTC(2026, 0, 1);
/** The rows of each series, and the windows on them that a pointer reads. */
const STEP_ROWS: [string, rows: number[][], windows: [from: number, to: number][]][] = [
  ['tenths', [run(12, i => i * 0.1)], [[0, 1.1]]],
  ['numbers from below zero', [run(12, i => i - 3)], [[-3, 8]]],
  ['rows that share a pixel', [[0, 0.5, 0.5 + 1e-12, 1]], [[0, 1]]],
  ['a row far outside the view', [[0, 1, 2, 1e12]], [[0, 2]]],
  ['a view deep in one long step', [[0, 1e12]], [[1e12 - 10, 1e12 + 10]]],
  ['a series of one row', [[-20, 0.9, 1.1, 40], [1]], [[-20, 40]]],
  ['a series of one row off the tens', [[-100, 4.9, 5.1, 100], [5]], [[-100, 100]]],
  ['one row and a far one', [[-10, 0.2, 0.4, 10, 1e12], [0.3]], [[-10, 10]]],
  ['numbers at 1e15', [run(17, i => 1e15 + i)], [[1e15, 1e15 + 16]]],
  ['numbers at 1e15, and one row', [run(17, i => 1e15 + 2 * i), [1e15 + 5]], [[1e15, 1e15 + 32]]],
  [
    'dates 1 ms apart',
    [run(5000, i => T0 + i)],
    [
      [T0, T0 + 4999],
      [T0 + 990, T0 + 1010],
    ],
  ],
  ['dates a day apart', [run(12, i => T0 + i * DAY)], [[T0, T0 + 11 * DAY]]],
];

test.each(
  STEP_ROWS.flatMap(([name, rows, windows]) =>
    windows.flatMap(([from, to]) => [
      [name, from, to, rows] as const,
      [`${name}, turned`, to, from, rows] as const,
    ]),
  ),
)('steps read the row the pointer is on or past, and send its key: %s, %s to %s', (_name, from, to, rows) => {
  const [lo, hi] = [Math.min(from, to), Math.max(from, to)];
  const all = [...new Set(rows.flat())].sort((a, b) => a - b);
  const shown = all.filter(x => x >= lo && x <= hi);
  // A few of many rows: the ends and some between.
  const asked = shown.filter((_, i) => i < 9 || i > shown.length - 4 || i % 611 === 0);
  const data = rows.flatMap((xs, s) => xs.map(t => ({ t, s: 'ab'[s], v: 1 })));
  for (const [width, left] of [
    [512, 0],
    [97, 0],
    [233, 7.3],
    [451, 60],
  ] as const) {
    const link = sync();
    const got: { key?: unknown }[] = [];
    link.join(m => m && got.push(m));
    const { el, c, chart } = stepChart(ROW_KINDS[0], {
      data,
      y: 'v',
      series: 's',
      colors: undefined,
      width,
      margin: { left, right: 0, top: 0, bottom: 0 },
      xAxis: { domain: [from, to].map(x => (lo >= T0 && lo < 1e15 ? new Date(x) : x)) },
      tooltip: { title: String },
      sync: link,
    });
    const what = (x: number) => `${x} at ${width} from ${left}`;
    const read = () => tipRows(el)![0];
    const [least, most] = [chart.margin().left, chart.size().width];
    // A row on the edge of the plot can land a rounding outside it, where nothing is read: at 1e15 by pixels.
    const px = (x: number) => Math.min(Math.max(chart.xPx(x), least), most);
    const inside = asked.filter(x => px(x) === chart.xPx(x));
    for (const x of asked.filter(x => Math.abs(px(x) - chart.xPx(x)) <= 1e-6)) {
      hover(el, px(x), 50);
      expect([read(), got.at(-1)!.key], what(x)).toEqual([String(x), x]);
      const next = all[all.indexOf(x) + 1] ?? hi;
      const within = Math.min(next, hi);
      if (Math.abs(px(within) - px(x)) < 8) continue;
      // Past the row by a pixel or a few, midway, and a pixel short of the next.
      const way = Math.sign(px(within) - px(x));
      const past = [1, 2, 3].map(n => px(x) + n * way);
      for (const p of [...past, (px(x) + px(within)) / 2, px(within) - way]) {
        hover(el, p, 50);
        expect([read(), got.at(-1)!.key], `${what(x)}, pixel ${p}`).toEqual([String(x), x]);
      }
    }
    out(el);
    for (const x of inside) {
      c.update({ pointer: { x } });
      expect(read(), `the app's ${what(x)}`).toBe(String(x));
    }
    c.update({ pointer: null });
    for (const x of inside) {
      link.send(() => {}, { x });
      expect(read(), `a link's ${what(x)}`).toBe(String(x));
    }
  }
});

test('a pointer a rounding short of the pixel of a row is on it, and one a hundredth short is not', () => {
  for (const domain of [
    [0, 4],
    [4, 0],
  ]) {
    const { el, chart } = stepChart(ROW_KINDS[0], { xAxis: { domain } });
    const way = Math.sign(chart.xPx(1) - chart.xPx(0));
    const at = (off: number) => (hover(el, chart.xPx(3) - way * off, 50), tipRows(el)![0]);
    expect([at(1e-9), at(0.01)]).toEqual(['3', '2']);
  }
});

test.each([
  [
    'forward',
    [1e15, 1e15 + 16],
    [
      [31, 0],
      [32, 1],
      [511, 15],
      [512, 16],
    ],
  ],
  [
    'turned',
    [1e15 + 16, 1e15],
    [
      [481, 0],
      [480, 1],
      [1, 15],
      [0, 16],
    ],
  ],
] as const)(
  'a pointer a pixel short of a step at 1e15 is not on it, here or over a link: %s',
  (_way, domain, reads) => {
    const link = sync();
    const got: { key?: unknown }[] = [];
    link.join(m => m && got.push(m));
    const [here, there] = [0, 1].map(() =>
      stepChart(ROW_KINDS[0], {
        data: run(17, i => ({ t: 1e15 + i, v: i })),
        width: 512,
        margin: { left: 0, right: 0, top: 0, bottom: 0 },
        xAxis: { domain },
        tooltip: { title: String },
        sync: link,
      }),
    );
    for (const [p, row] of reads) {
      hover(here!.el, p, 50);
      const x = 1e15 + row;
      expect([tipRows(here!.el)![0], got.at(-1)!.key, tipRows(there!.el)![0]], `pixel ${p}`).toEqual([
        String(x),
        x,
        String(x),
      ]);
    }
  },
);

/** The row read by the rule alone: the last whose pixel is reached, of those that share it the nearest, else the first. */
const steppedTo = (xs: number[], px: number, chart: Internals, way: number) => {
  const reached = xs.filter(x => (chart.xPx(x) - px) * way <= 1e-6);
  const last = chart.xPx(reached.at(-1)!);
  const off = (x: number) => Math.abs(x - chart.xValue(px));
  const shared = reached.filter(x => Math.abs(chart.xPx(x) - last) <= 1e-6);
  return shared.length ? shared.reduce((best, x) => (off(x) <= off(best) ? x : best)) : xs[0]!;
};

test.each([1, 1.25, 2, 3])('steps read the last row whose pixel the pointer has reached, at dpr %s', dpr => {
  const was = devicePixelRatio;
  Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
  onTestFinished(() => {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  });
  for (const from of [0, 1e9, 1.79e12, 1e15, 1.8e15])
    for (const wide of [4, 16, 1e12])
      for (const way of [1, -1]) {
        const xs = run(17, i => from + (i * wide) / 16);
        const far = from + wide + 1e12;
        const data = [...xs, far].map((t, i) => ({ t, s: way > 0 || i % 3 ? 'a' : 'b', v: 1 }));
        const left = way > 0 ? 0 : 7.3;
        const { el, chart } = stepChart(ROW_KINDS[0], {
          data,
          y: 'v',
          series: 's',
          colors: undefined,
          width: 233,
          margin: { left, right: 0, top: 0, bottom: 0 },
          xAxis: { domain: way > 0 ? [from, from + wide] : [from + wide, from] },
          tooltip: { title: String },
        });
        const on = xs.map(x => chart.xPx(x)).filter(p => p >= left && p <= 233);
        for (const p of [...run(45, i => 8 + i * 5), ...run(9, i => 10.5 + i * 24), ...on]) {
          hover(el, p, 50);
          const what = `${wide} from ${from}, way ${way}, pixel ${p}`;
          expect(tipRows(el)![0], what).toBe(String(steppedTo([...xs, far], p, chart, way)));
        }
      }
});

test('one spec of steps on two charts at once reads each by its own window, and after either is destroyed', () => {
  const data = [0, 0.001, 0.002, 1e12].map((t, v) => ({ t, v }));
  const reads = (at: { el: HTMLElement; chart: Internals }, xs: number[]) =>
    xs.map(x => (hover(at.el, at.chart.xPx(x), 50), tipRows(at.el)![0]));
  const zoomed = (at: { el: HTMLElement; chart: Internals }) =>
    expect(reads(at, [0, 0.0005, 0.001, 0.0019, 0.002])).toEqual(['0', '0', '0.001', '0.001', '0.002']);
  const whole = (at: { el: HTMLElement; chart: Internals }) =>
    expect(reads(at, [5e11, 1e12])).toEqual(['0.002', String(1e12)]);
  for (const gone of [0, 1]) {
    const link = sync();
    const keys: unknown[] = [];
    link.join(m => m && keys.push(m.key));
    const spec = lineChart.spec({
      ...BOX,
      data,
      x: 't',
      y: 'v',
      curve: 'step',
      tooltip: { title: String },
      sync: link,
    });
    const made = [[0, 0.002] as [number, number], 'data' as const].map(domain => {
      const el = host();
      let chart!: Internals;
      const c = plot(el, {
        ...spec,
        x: { ...spec.x, domain } as Axis,
        use: [...spec.use!, i => ((chart = i), { destroy() {} })],
      });
      return { el, chart, c };
    });
    const checks = [zoomed, whole];
    checks.forEach((check, i) => check(made[i]!));
    zoomed(made[0]!);
    expect(keys.slice(-5)).toEqual([0, 0, 0.001, 0.001, 0.002]);
    made[gone]!.c.destroy();
    checks[1 - gone]!(made[1 - gone]!);
  }
});

test('a spec of steps with its tooltip alone reads the step under the pointer', () => {
  const spec = lineChart.spec({ ...BOX, data: STEPS, x: 't', y: 'v', curve: 'step' });
  const el = host();
  let chart!: Internals;
  const alone = spec.use!.filter(f => kindsOf(f).includes('tooltip'));
  plot(el, { ...spec, use: [...alone, c => ((chart = c), { destroy() {} })] });
  const at = (x: number) => (hover(el, chart.xPx(x), 50), tipRows(el));
  expect([at(2.7), at(3)]).toEqual([
    ['2', 'v: 35'],
    ['3', 'v: 90'],
  ]);
});

test("an app's snap is given the x alone, by an easy chart, a mount and each feature of plot()", () => {
  const snap = vi.fn((x: number) => Math.round(x));
  const link = sync();
  const easy = stepChart(ROW_KINDS[0], { tooltip: { snap }, sync: link });
  const text = { mode: 'x', title: String, value: String, snap } as const;
  const marks = [line({ label: 'v', x: [0, 1, 2], y: [1, 2, 3], color: RED })];
  const mounted = host();
  mount(mounted, { ...BOX, marks, tooltip: text, sync: link });
  const plain = [tooltip(text), hoverFocus({ snap }), hoverOf(text), linked(link, { snap })].map(f => {
    const el = host();
    plot(el, { width: 200, height: 100, marks, use: [f] });
    return el;
  });
  for (const el of [easy.el, mounted, ...plain]) {
    snap.mockClear();
    hover(el, 60, 50);
    expect(snap).toHaveBeenCalled();
    for (const given of snap.mock.calls) expect(given).toEqual([expect.any(Number)]);
    out(el);
  }
});

test('steps of series on rows of their own read at the last row of any at or before the pointer', () => {
  const data = [
    { t: 1, s: 'a', v: 1 },
    { t: 4, s: 'a', v: 3 },
    { t: 0, s: 'b', v: 5 },
    { t: 3, s: 'b', v: 6 },
  ];
  const { el, chart } = stepChart(ROW_KINDS[0], { data, y: 'v', series: 's', xAxis: { domain: [-1, 5] } });
  const title = (x: number) => (hover(el, chart.xPx(x), 50), tipRows(el));
  expect([-0.5, 0.9, 2.9, 3.9, 4.5].map(x => title(x)![0])).toEqual(['0', '0', '1', '3', '4']);
  expect(title(3.9)).toEqual(['3', 'a: 1', 'b: 6']);
});

test('a combo of steps with any bar, or of bars alone, keeps the nearest row, and update() turns the reading', () => {
  const data = STEPS.map(r => ({ ...r, b: r.v, c: r.v }));
  const kind = (fields: object) => ['comboChart', comboChart, fields] as const;
  const read = (fields: object) => {
    const { el, chart } = stepChart(kind(fields), { data, colors: undefined });
    hover(el, chart.xPx(2.7), 50);
    return tipRows(el)![0];
  };
  expect(read({ lines: ['v', 'b'] })).toBe('2');
  expect(read({ lines: 'v', y2Lines: 'b' })).toBe('2');
  expect(read({ lines: 'v', bars: 'b' })).toBe('3');
  expect(read({ lines: 'v', y2Bars: 'b' })).toBe('3');
  expect(read({ bars: ['b', 'c'] })).toBe('3');
  const { el, c, chart } = stepChart(ROW_KINDS[0]);
  hover(el, chart.xPx(2.7), 50);
  const titles = (['linear', 'step', 'smooth'] as const).map(curve => (c.update({ curve }), tipRows(el)![0]));
  expect(titles).toEqual(['3', '2', '3']);
});

test('steps in a link send the x of the pointer and the key of the row picked, and leave a snap and a key heard alone', () => {
  const link = sync();
  const got: unknown[] = [];
  link.join(m => got.push(m));
  const sender = stepChart(ROW_KINDS[0], { sync: link });
  const other = stepChart(ROW_KINDS[0], { sync: link });
  hover(sender.el, sender.chart.xPx(2.7), 50);
  expect(got).toEqual([{ x: expect.closeTo(2.7, 9), key: 2 }]);
  expect([tipRows(sender.el)![0], tipRows(other.el)![0]]).toEqual(['2', '2']);
  sender.c.update({ curve: 'linear' });
  hover(sender.el, sender.chart.xPx(1.7), 50);
  expect(got.at(-1)).toEqual({ x: expect.closeTo(1.7, 9), key: 2 });
  expect(tipRows(other.el)![0]).toBe('2');
  const own = stepChart(ROW_KINDS[0], { tooltip: { snap: Math.ceil } });
  hover(own.el, own.chart.xPx(2.2), 50);
  expect(tipRows(own.el)![0]).toBe('3');
});

type At = { el: HTMLElement; chart: Internals };
/** STEPS as mount() is given them: a line of steps, on the same window as stepChart()'s. */
const STEP_LINE = {
  label: 'v',
  x: STEPS.map(r => r.t),
  y: STEPS.map(r => r.v as number | null) as number[],
  curve: 'step',
  color: RED,
} as const;
const stepMount = (more: Partial<PlotOptions> = {}) => {
  const el = host();
  const marks = [line(STEP_LINE)];
  const c = mount(el, { ...BOX, x: { domain: [0, 4], label: '' }, marks, ...more });
  const chart = internalsOf(c);
  const at = (x: number) => (hover(el, chart.xPx(x), 50), tipRows(el));
  return { el, c, chart, at };
};

/** The box's title and rows, or null while it is hidden. */
const shownRows = (el: HTMLElement) => (tipOf(el)() ? tipRows(el) : null);
type Alike = { sync: Link; curve: 'step' | 'linear'; domain: Span };
const TWO_SERIES = [
  ...[0.5, 1.2, 2.6, 3.4].map(t => ({ t, v: 10 * t, s: 'v' })),
  ...[0, 1.6, 2.2, 3.9].map(t => ({ t, v: 9 * t, s: 'w' })),
];
const ALIKE: [string, (given: Alike) => At][] = [
  ...ROW_KINDS.map((kind): (typeof ALIKE)[number] => [
    kind[0],
    ({ domain, ...given }) => stepChart(kind, { ...given, xAxis: { domain } }),
  ]),
  [
    'lineChart, two series on rows of their own',
    ({ domain, ...given }) =>
      stepChart(ROW_KINDS[0], {
        ...given,
        xAxis: { domain },
        data: TWO_SERIES,
        series: 's',
        colors: undefined,
      }),
  ],
  [
    'mount',
    ({ domain, curve, ...given }) =>
      stepMount({ ...given, x: { domain, label: '' }, marks: [line({ ...STEP_LINE, curve })] }),
  ],
];

test.each(ALIKE)(
  'two charts alike show one row in a link whose by gives several rows one key, on steps and on straight lines: %s',
  (_, make) => {
    for (const curve of ['step', 'linear'] as const)
      for (const domain of [
        [0, 4],
        [4, 0],
        [1, 3.5],
      ] as Span[]) {
        const given = { sync: sync({ by: k => Math.floor(k / 2) }), curve, domain };
        const [one, other] = [make(given), make(given)];
        const { left, right } = one.chart.margin();
        const end = one.chart.size().width - right;
        const read = new Set<string>();
        for (let i = 0; i <= 40; i++) {
          hover(one.el, left + ((end - left) * i) / 40, 50);
          const own = shownRows(one.el)!;
          read.add(own[0]!);
          // A row out of view is shown on the chart pointed at alone.
          if (+own[0]! >= Math.min(...domain) && +own[0]! <= Math.max(...domain))
            expect(shownRows(other.el), `${curve} ${domain.join()} ${i}`).toEqual(own);
        }
        expect(read.size).toBeGreaterThan(2);
      }
  },
);

test('steps in a link show the nearest row of a key where the step at the x sent is of another, and a row of it where that x is out of view or missing', () => {
  const link = sync({ by: k => Math.floor(k / 2) });
  const { el } = stepChart(ROW_KINDS[0], { sync: link });
  const narrow = stepChart(ROW_KINDS[0], { sync: link, xAxis: { domain: [2.5, 4] } });
  const from = () => {};
  const shown = (message: SyncMessage) => (
    link.send(from, message),
    [el, narrow.el].map(e => shownRows(e)?.[0])
  );
  expect(shown({ key: 1, x: 1.9 })).toEqual(['2', undefined]);
  expect(shown({ key: 1, x: 2.4 })).toEqual(['2', undefined]);
  expect(shown({ key: 1, x: 2.9 })[0]).toBe('2');
  expect(shown({ key: 1, x: 3 })).toEqual(['3', '3']);
  expect(shown({ key: 1, x: 9 })).toEqual(['3', '3']);
  expect(shown({ key: 1 })[0]).toBe('2');
  expect(shown({ key: 1, x: NaN })[0]).toBe('2');
  expect(shown({ key: 7, x: 3 })).toEqual([undefined, undefined]);
});

test.each([
  ['a line', line(STEP_LINE)],
  ['an area', area(STEP_LINE)],
  ['a band', area({ ...STEP_LINE, y1: STEP_LINE.x.map(() => 0), y2: STEP_LINE.y })],
] as const)(
  'the default tooltip of mount() over %s of steps reads the step under the pointer, with the loupe, onHover and the keys, and its line at the pointer',
  async (_name, mark) => {
    const onHover = vi.fn();
    const { el, chart } = stepMount({ width: 300, height: 200, marks: [mark], loupe: true, onHover });
    for (const [x, row] of [
      [2.7, 2],
      [3, 3],
      [2.999, 2],
      [3.001, 3],
      [0, 0],
      [4, 4],
    ] as const) {
      const { v } = STEPS[row]!;
      hover(el, chart.xPx(x), 180);
      expect([tipRows(el), crossAt(el)], String(x)).toEqual([
        [String(row), `v: ${v}`],
        Math.round(chart.xPx(x)),
      ]);
      expect(loupeTexts(el)).toEqual([String(row), String(v)]);
      expect(onHover.mock.lastCall![0].rows).toMatchObject([{ label: 'v', y: v }]);
    }
    out(el);
    groupOf(el).focus();
    await keys('{Home}', '{ArrowRight}', '{ArrowRight}', '{ArrowRight}');
    expect([tipRows(el), said(el)]).toEqual([
      ['3', 'v: 90'],
      ['3', 'v: 90'],
    ]);
  },
);

test.each([
  ['a turned axis', [4, 0], {}, {}],
  ['a zoomed view', [0, 4], { view: { x: [1.5, 3.5] } }, {}],
  ['room before the first row and after the last', [-2, 6], {}, {}],
  ['a null y', [0, 4], {}, { 2: null }],
  ['a hidden line on rows of its own', [0, 4], { hidden: ['w'] }, {}],
  ['two lines on rows of their own', [0, 4], {}, {}],
] as const)(
  'steps on mount() read as on lineChart: %s',
  (_name, domain, more, gaps: Record<number, null>) => {
    const v = STEPS.map(r => ({ ...r, s: 'v', v: r.t in gaps ? null : r.v }));
    const w = [0.5, 2.5, 3.5].map((t, i) => ({ t, s: 'w', v: 5 + i }));
    const of = (label: string, rows: { t: number; v: number | null }[]) =>
      line({ ...STEP_LINE, label, x: rows.map(r => r.t), y: rows.map(r => r.v) });
    const lone = 'hidden' in more || _name.startsWith('two') ? [] : ['v'];
    const link = [sync(), sync()];
    const sent = link.map(l => heard(l));
    const mounted = stepMount({
      ...(more as object),
      x: { domain: [...domain], label: '' },
      marks: lone.length ? [of('v', v)] : [of('v', v), of('w', w)],
      sync: link[0],
    });
    const easy = stepChart(ROW_KINDS[0], {
      ...more,
      data: lone.length ? v : [...v, ...w],
      y: 'v',
      series: 's',
      colors: undefined,
      xAxis: { domain: [...domain] },
      sync: link[1],
    });
    const reads = ({ el, chart }: { el: HTMLElement; chart: Internals }) => {
      const [a, b] = [chart.margin().left, chart.size().width - chart.margin().right];
      return run(41, i => (hover(el, a + ((b - a) * (i + 0.5)) / 41, 50), tipRows(el)));
    };
    const read = reads(mounted);
    expect(new Set(read.map(r => r![0])).size).toBeGreaterThan(2);
    expect(read).toEqual(reads(easy));
    const keysOf = (got: unknown[]) => got.map(m => (m as { key?: unknown } | null)?.key);
    expect(keysOf(sent[0]!)).toEqual(expect.arrayContaining([...new Set(keysOf(sent[1]!))]));
  },
);

test('steps on mount() skip an empty line, read none without a label, and take a band, a log axis and one row', () => {
  const none = line({ ...STEP_LINE, label: 'w', x: [], y: [] });
  expect(stepMount({ marks: [none, line(STEP_LINE)] }).at(2.7)).toEqual(['2', 'w: –', 'v: 35']);
  expect(stepMount({ marks: [none] }).at(2)).toEqual(['2', 'w: –']);
  const got = sync();
  const sent = heard(got);
  stepMount({ marks: [line({ ...STEP_LINE, label: undefined })], sync: got }).at(2.7);
  expect(sent).toEqual([{ x: expect.closeTo(2.7, 9) }]);
  const lone = stepMount({ marks: [line({ ...STEP_LINE, x: [2], y: [7] })] });
  expect([lone.at(0.5), lone.at(3.5)]).toEqual([
    ['2', 'v: 7'],
    ['2', 'v: 7'],
  ]);
  const named = stepMount({
    x: band({ label: '', categories: ['p', 'q', 'r'] }),
    marks: [line({ ...STEP_LINE, x: [0, 1, 2], y: [0, 1, 2] })],
  });
  expect(named.at(1.8)).toEqual(['q', 'v: 1']);
  const x = log({ label: '', domain: [1, 1000] });
  const logged = stepMount({
    x,
    marks: [line({ ...STEP_LINE, x: x.col([1, 10, 100, 1000]), y: [1, 2, 3, 4] })],
  });
  expect([logged.at(1.9), logged.at(2)].map(r => r![1])).toEqual(['v: 2', 'v: 3']);
});

test('beside its steps, mount() reads the step with rules, zones, error bars, dots and ticks, and the nearest row with a line of another curve, a bar, a box, a candle or a heatmap', () => {
  const own = { x: STEP_LINE.x, color: BLUE };
  const [low, high] = [STEP_LINE.y.map(v => v - 5), STEP_LINE.y.map(v => v + 5)];
  const beside: [string, Mark, string][] = [
    ['rule', rule({ y: 50, color: BLUE }), '2'],
    ['zone', zone({ x1: 1, x2: 2, color: BLUE }), '2'],
    ['errorBars', errorBars({ ...own, y1: low, y2: high }), '2'],
    ['dots', dots({ ...own, y: STEP_LINE.y, r: STEP_LINE.x.map(() => 3) }), '2'],
    ['ticks', ticks({ ...own, y: STEP_LINE.y, size: 4 }), '2'],
    ['a smooth line', line({ ...own, y: low, curve: monotoneX }), '3'],
    ['a straight line', line({ ...own, y: low }), '3'],
    ['a straight area', area({ ...own, y: low }), '3'],
    ['bar', bar({ ...own, y: low }), '3'],
    ['box', box({ ...own, min: low, q1: low, median: STEP_LINE.y, q3: high, max: high }), '3'],
    ['candlestick', candlestick({ ...own, open: low, close: high, low, high }), '3'],
    ['heatmap', heatmap({ columns: 5, values: STEP_LINE.x, x: [0, 4], y: [0, 100] }), '3'],
  ];
  for (const [name, mark, row] of beside) {
    const { c, at } = stepMount();
    expect(at(2.7)![0], name).toBe('2');
    c.update({ marks: [line(STEP_LINE), mark] });
    expect(at(2.7)![0], `${name} added`).toBe(row);
    c.update({ marks: [line(STEP_LINE)] });
    expect(at(2.7)![0], `${name} gone`).toBe('2');
  }
});

test('mount() and its update leave the rows of a bar unread until the pointer asks for them, alone or beside a line', () => {
  const read = vi.fn();
  const watched = () => {
    const mark = bar({ x: [2, 0, 1], y: [3, 1, 2], color: BLUE, label: 'b' });
    const { rows } = mark;
    return Object.defineProperty(mark, 'rows', {
      value: Object.defineProperty({ ...rows, x: [] }, 'x', { get: () => (read(), rows!.x) }),
    });
  };
  for (const defaults of [true, false])
    for (const beside of [[], [line(STEP_LINE)], [line({ ...STEP_LINE, curve: 'linear' })]]) {
      const { c } = stepMount({ defaults, marks: [...beside, watched()] });
      c.update({ marks: [...beside, watched()] });
      expect(read).not.toHaveBeenCalled();
    }
  const { c, at } = stepMount();
  c.update({ marks: [line(STEP_LINE), watched()] });
  expect(read).not.toHaveBeenCalled();
  expect(at(1.7)![0]).toBe('2');
  expect(read).toHaveBeenCalled();
});

test('an update of the curve on mount() turns the reading on the same chart, its link and its onHover rows, also with tooltip: false', () => {
  const link = sync();
  const got = heard(link);
  const onHover = vi.fn();
  const { el, c, chart, at } = stepMount({ sync: link, onHover });
  const straight = [line({ ...STEP_LINE, curve: 'linear' })];
  expect(at(2.7)).toEqual(['2', 'v: 35']);
  c.update({ marks: straight });
  expect([tipRows(el), got.at(-1)]).toEqual([['3', 'v: 90'], { x: expect.closeTo(2.7, 9), key: 3 }]);
  c.update({ marks: [line(STEP_LINE)] });
  expect([tipRows(el), got.at(-1)]).toEqual([['2', 'v: 35'], { x: expect.closeTo(2.7, 9), key: 2 }]);
  expect(internalsOf(c)).toBe(chart);
  const quiet = stepMount({ tooltip: false, onHover });
  quiet.at(2.7);
  expect(onHover.mock.lastCall![0].rows).toMatchObject([{ label: 'v', y: 35 }]);
});

test('a tooltip of the app over steps on mount(), in the prop, in use or on mountBare() and plot(), reads by its own snap or at the pointer', () => {
  const tip = { mode: 'x', title: (x: number) => x.toFixed(1), value: String } as const;
  const snapped = { ...tip, snap: vi.fn(Math.ceil) };
  const doors = [
    (t: typeof tip) => stepMount({ tooltip: t }),
    (t: typeof tip) => stepMount({ use: [tooltip(t)] }),
    (t: typeof tip) => {
      const el = host();
      const c = mountBare(el, {
        ...BOX,
        x: { domain: [0, 4], label: '' },
        marks: [line(STEP_LINE)],
        tooltip: t,
      });
      return { el, chart: internalsOf(c) };
    },
    (t: typeof tip) => {
      const el = host();
      let chart!: Internals;
      const use = [tooltip(t), (i: Internals) => ((chart = i), { destroy() {} })];
      plot(el, { ...SIZE, x: { domain: [0, 4], label: '' }, marks: [line(STEP_LINE)], use });
      return { el, chart };
    },
  ];
  for (const door of doors)
    for (const [t, title] of [
      [tip, '2.2'],
      [snapped, '3.0'],
    ] as const) {
      const { el, chart } = door(t);
      hover(el, chart.xPx(2.2), 50);
      expect(tipRows(el)![0]).toBe(title);
    }
  for (const given of snapped.snap.mock.calls) expect(given).toEqual([expect.any(Number)]);
});

test('compared steps read by the rows of the current period alone', () => {
  const { el, chart } = stepChart(ROW_KINDS[0], { ...COMPARED, data: GROWN.filter((_, i) => i !== 45) });
  hover(el, chart.xPx(dayOf('2024-02-15') + 0.9 * DAY), 50);
  expect(tipRows(el)).toEqual(['Feb 14, 2024', 'v: 127', 'Previous: 100 (Jan 15, 2024, +27%)']);
});

test('stacked areas have a dot at the top of each layer, none on a missing row though a zero has one', () => {
  const el = host();
  const data = [
    { t: 0, a: 1, b: 1 },
    { t: 1, a: 2, b: null },
    { t: 2, a: 3, b: 0 },
  ];
  const c = areaChart(el, {
    ...BOX,
    legend: false,
    data,
    x: 't',
    y: ['a', 'b'],
    stack: true,
    colors: [RED, BLUE],
  });
  const chart = internalsOf(c);
  hover(el, chart.xPx(0), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 0, 1, RED), dotAt(chart, 0, 2, BLUE)]);
  hover(el, chart.xPx(1), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 1, 2, RED)]);
  hover(el, chart.xPx(2), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 2, 3, RED), dotAt(chart, 2, 3, BLUE)]);
  c.update({ hidden: ['a'] });
  expect(readDotsIn(el)).toEqual([dotAt(chart, 2, 0, BLUE)]);
  hover(el, chart.xPx(1), 50);
  expect(readDotsIn(el)).toEqual([]);
});

test('a line on y2 has its dot on its own axis, and a gap or a value off the plot has none', () => {
  const el = host();
  const data = [
    { t: 0, a: 1, b: 100 },
    { t: 1, a: null, b: 300 },
    { t: 2, a: 9, b: 200 },
  ];
  const c = lineChart(el, {
    ...BOX,
    legend: false,
    data,
    x: 't',
    y: 'a',
    y2: 'b',
    colors: [RED, BLUE],
    yAxis: { domain: [0, 5] },
  });
  const chart = internalsOf(c);
  hover(el, chart.xPx(0), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 0, 1, RED), dotAt(chart, 0, 100, BLUE, 'y2')]);
  hover(el, chart.xPx(1), 50);
  expect([tipRows(el), readDotsIn(el)]).toEqual([
    ['1', 'a: –', 'b: 300'],
    [dotAt(chart, 1, 300, BLUE, 'y2')],
  ]);
  hover(el, chart.xPx(2), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 2, 200, BLUE, 'y2')]);
});

test("a combo has a dot on its line and none on its bars, a rule, a zone or a line's error bar", () => {
  const el = host();
  const data = WHOLE.map(r => ({ ...r, w: r.v * 2, lo: r.v - 1, hi: r.v + 1 }));
  const c = comboChart(el, {
    ...BOX,
    legend: false,
    data,
    x: 't',
    bars: 'w',
    lines: 'v',
    colors: [RED, BLUE],
    rules: [{ y: 3 }],
    zones: [{ x: [0, 2] }],
  });
  const chart = internalsOf(c);
  hover(el, chart.xPx(1), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 1, 4, RED)]);
  const spread = host();
  const line = lineChart(spread, {
    ...BOX,
    legend: false,
    data,
    x: 't',
    y: 'v',
    errorBars: { low: 'lo', high: 'hi' },
    colors: [RED],
  });
  hover(spread, internalsOf(line).xPx(1), 50);
  expect([tipRows(spread), readDotsIn(spread)]).toEqual([
    ['1', 'v: 4 (3 – 5)'],
    [dotAt(internalsOf(line), 1, 4, RED)],
  ]);
});

test('a series hidden by update() under a pointer that does not move loses its dot, and gets it back', () => {
  const el = host();
  const p = {
    ...BOX,
    legend: false,
    data: WHOLE.map(r => ({ ...r, w: r.v * 2 })),
    x: 't' as const,
    y: ['v' as const, 'w' as const],
    colors: [RED, BLUE],
  };
  const c = lineChart(el, p);
  const chart = internalsOf(c);
  hover(el, chart.xPx(1), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 1, 4, RED), dotAt(chart, 1, 8, BLUE)]);
  c.update({ ...p, hidden: ['w'] });
  expect(readDotsIn(el)).toEqual([dotAt(chart, 1, 4, RED)]);
  c.update({ ...p, hidden: [] });
  expect(readDotsIn(el)).toEqual([dotAt(chart, 1, 4, RED), dotAt(chart, 1, 8, BLUE)]);
});

test("a line synced to another has a dot at the other's row; the dots go with the easy crosshair; mount() draws none", () => {
  const link = sync();
  const [a, b] = [host(), host()];
  const p = {
    ...BOX,
    legend: false,
    data: WHOLE,
    x: 't' as const,
    y: 'v' as const,
    colors: [RED],
    sync: link,
  };
  const one = internalsOf(lineChart(a, p));
  const other = internalsOf(lineChart(b, p));
  hover(a, one.xPx(0.9), 50);
  expect(readDotsIn(b)).toEqual([dotAt(other, 1, 4, RED)]);
  const el = host();
  mount(el, { ...explicit(), tooltip: tipFrom('p') });
  hover(el, 100, 50);
  expect([crossAt(el), readDotsIn(el)]).toEqual([100, []]);
  const nearest = rowChart(ROW_KINDS[0], { colors: [RED], use: [crosshair({ mode: 'nearest' })] });
  hover(nearest.el, nearest.chart.xPx(1), 50);
  expect([crossAt(nearest.el), readDotsIn(nearest.el)]).toEqual([
    Math.round(nearest.chart.xPx(1)),
    [dotAt(nearest.chart, 1, 4, RED)],
  ]);
});

test('compare: the Previous dot is where the Previous row is, faded as its line, and none where the earlier day is missing', () => {
  const data = GROWN.filter((_, i) => i !== 10 && i !== 11);
  const el = host();
  const c = lineChart(el, { ...BOX, legend: false, data: [...data].reverse(), ...COMPARED, join: true });
  const chart = internalsOf(c);
  for (const iso of ['2024-02-10', '2024-02-11']) {
    hover(el, chart.xPx(dayOf(iso)), 50);
    expect(readDotsIn(el)).toEqual([dotAt(chart, dayOf(iso), 127, palette[0]!)]);
  }
  hover(el, chart.xPx(dayOf('2024-02-13')), 50);
  expect(readDotsIn(el)).toEqual([
    dotAt(chart, dayOf('2024-02-13'), 127, palette[0]!),
    dotAt(chart, dayOf('2024-02-13'), 100, palette[0]!),
  ]);
  const shown = [...el.firstElementChild!.querySelectorAll<HTMLElement>('div > div')].filter(
    d => d.style.borderRadius === '50%' && d.style.width === '10px' && d.style.display !== 'none',
  );
  expect(shown.map(d => d.style.opacity)).toEqual(['', '0.5']);
});

test('a running total has no dot on a row with no value of its own, though the tooltip writes its total', () => {
  const el = host();
  const data = [
    { t: 0, v: 1 },
    { t: 1, v: null },
    { t: 2, v: 2 },
  ];
  const c = lineChart(el, { ...BOX, legend: false, data, x: 't', y: 'v', cumulative: true, colors: [RED] });
  const chart = internalsOf(c);
  hover(el, chart.xPx(1), 50);
  expect(readDotsIn(el)).toEqual([]);
  hover(el, chart.xPx(2), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 2, 3, RED)]);
});

test('a read dot needs a value of its own on its row that its axis can plot, joined across or not', () => {
  const el = host();
  const data = [
    { t: 0, a: 1, b: 10 },
    { t: 1, a: 0, b: -5 },
    { t: 2, a: 100, b: 1000 },
  ];
  const c = lineChart(el, {
    ...BOX,
    legend: false,
    data,
    x: 't',
    y: 'a',
    y2: 'b',
    join: true,
    colors: [RED, BLUE],
    yAxis: { scale: 'log' },
    y2Axis: { scale: 'log' },
  });
  const chart = internalsOf(c);
  hover(el, chart.xPx(1), 50);
  expect(readDotsIn(el)).toEqual([]);
  hover(el, chart.xPx(2), 50);
  expect(readDotsIn(el)).toEqual([dotAt(chart, 2, 2, RED), dotAt(chart, 2, 3, BLUE, 'y2')]);
  const totalled = host();
  const sum = lineChart(totalled, {
    ...BOX,
    legend: false,
    data: [
      { t: 0, v: 0 },
      { t: 1, v: null },
      { t: 2, v: 2 },
    ],
    x: 't',
    y: 'v',
    cumulative: true,
    join: true,
    colors: [RED],
    yAxis: { scale: 'log' },
  });
  const summed = internalsOf(sum);
  for (const x of [0, 1]) {
    hover(totalled, summed.xPx(x), 50);
    expect(readDotsIn(totalled)).toEqual([]);
  }
  hover(totalled, summed.xPx(2), 50);
  expect(readDotsIn(totalled)).toEqual([dotAt(summed, 2, Math.log10(2), RED)]);
});

test("a series' colour sets only the dot's fill", () => {
  const { el, chart } = rowChart(ROW_KINDS[0], { colors: ['red;width:50px'] });
  hover(el, chart.xPx(1), 50);
  const dot = [...el.firstElementChild!.querySelectorAll<HTMLElement>('div > div')].find(
    d => d.style.borderRadius === '50%' && d.style.height === '10px',
  )!;
  expect([dot.style.width, dot.style.display]).toEqual(['10px', '']);
});

test("a line's loupe reads the row the box reads", () => {
  const { el, chart } = rowChart(ROW_KINDS[0], { loupe: true, width: 300, height: 200 });
  hover(el, chart.xPx(0.6), chart.yPx(3));
  expect(loupeTexts(el)[1]).toBe('4');
});

test("a crosshair() of its own, and mount()'s, follow the pointer", () => {
  const marks = [line({ x: [0, 1, 2], y: [1, 4, 2], color: RED })];
  for (const make of [
    (el: HTMLElement) => plot(el, { ...BOX, marks, use: [crosshair()] }),
    (el: HTMLElement) => mount(el, { ...BOX, marks }),
  ]) {
    const el = host();
    make(el);
    hover(el, 33, 50);
    expect(crossAt(el)).toBe(33);
  }
});

test('the easy axes hand tickPadding to their axes: xAxis, yAxis and y2Axis, lying bars, a heatmap and a box plot', () => {
  const data = [0, 1, 2].map(t => ({ t, v: t, w: t * 10 }));
  const named = [0, 1, 2].map(t => ({ c: `c${t}`, v: t }));
  const pads = (o: Options) => [o.x?.tickPadding, o.y?.tickPadding, o.y2?.tickPadding];
  expect(
    pads(
      lineChart.spec({
        data,
        x: 't',
        y: 'v',
        y2: 'w',
        xAxis: { tickPadding: 0 },
        yAxis: { tickPadding: 12.5 },
        y2Axis: { tickPadding: 30 },
      }),
    ),
  ).toEqual([0, 12.5, 30]);
  expect(pads(lineChart.spec({ data, x: 't', y: 'v' }))).toEqual([undefined, undefined, undefined]);
  const lying = barChart.spec({
    data: named,
    x: 'c',
    y: 'v',
    horizontal: true,
    xAxis: { tickPadding: 4 },
    yAxis: { tickPadding: 6 },
  });
  expect('categories' in lying.y!).toBe(true);
  expect(pads(lying)).toEqual([4, 6, undefined]);
  expect(
    pads(
      heatmapChart.spec({
        data: named,
        x: 'c',
        y: 'c',
        value: 'v',
        xAxis: { tickPadding: 3 },
        yAxis: { tickPadding: 0 },
      }),
    ),
  ).toEqual([3, 0, undefined]);
  expect(
    pads(boxPlotChart.spec({ data: [1, 2, 3, 9], xAxis: { tickPadding: 2 }, yAxis: { tickPadding: 5 } })),
  ).toEqual([2, 5, undefined]);
});

test('an easy chart with tickPadding puts its labels that far from the plot and deepens the bottom margin by the difference', () => {
  const data = [0, 1, 2].map(t => ({ t, v: t, w: t * 10 }));
  const laid = (props: Partial<LineChartProps<typeof data>>) => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    lineChart(el, {
      data,
      x: 't',
      y: 'v',
      y2: 'w',
      width: 300,
      height: 200,
      animate: false,
      onLayout,
      ...props,
    });
    const { margin } = onLayout.mock.lastCall![0];
    const at = (transform: string, read: (d: HTMLElement) => number) =>
      [...el.querySelectorAll('div')]
        .filter(
          d => !d.children.length && d.textContent && d.style.transform.replace(/\s|px/g, '') === transform,
        )
        .map(read);
    return {
      margin,
      x: at('translate(-50%,0)', d => parseFloat(d.style.top) - (200 - margin.bottom)),
      y: at('translate(-100%,-50%)', d => margin.left - parseFloat(d.style.left)),
      y2: at('translate(0,-50%)', d => parseFloat(d.style.left) - (300 - margin.right)),
    };
  };
  const base = laid({});
  const wide = laid({ xAxis: { tickPadding: 26 }, yAxis: { tickPadding: 26 }, y2Axis: { tickPadding: 0 } });
  expect(wide.margin.bottom).toBeCloseTo(base.margin.bottom + 18, 6);
  for (const [o, want] of [
    [base, [8, 8, 8]],
    [wide, [26, 26, 0]],
  ] as const)
    (['x', 'y', 'y2'] as const).forEach((k, i) => {
      expect(o[k].length).toBeGreaterThan(0);
      for (const v of o[k]) expect(v).toBeCloseTo(want[i]!, 2);
    });
});

test('a sparkline given an x axis with tickPadding moves its labels; one without an x axis draws as before', () => {
  const data = [3, 1, 4, 1, 5];
  const bottomOf = (props: Partial<LineChartProps<number[]>>) => {
    const el = host();
    const onLayout = vi.fn<(layout: Layout) => void>();
    lineChart(el, { data, sparkline: true, width: 200, height: 80, animate: false, onLayout, ...props });
    const labels = [...el.querySelectorAll('div')].filter(
      d =>
        !d.children.length &&
        d.textContent &&
        d.style.transform.replace(/\s|px/g, '') === 'translate(-50%,0)',
    );
    const { margin } = onLayout.mock.lastCall![0];
    return { margin, tops: labels.map(d => parseFloat(d.style.top) - (80 - margin.bottom)) };
  };
  const plain = bottomOf({ xAxis: {} });
  const padded = bottomOf({ xAxis: { tickPadding: 20 } });
  expect(plain.tops.length).toBeGreaterThan(0);
  for (const t of plain.tops) expect(t).toBeCloseTo(8, 2);
  expect(padded.tops.length).toBe(plain.tops.length);
  for (const t of padded.tops) expect(t).toBeCloseTo(20, 2);
  expect(padded.margin.bottom).toBeCloseTo(plain.margin.bottom + 12, 6);
  expect(bottomOf({}).tops).toEqual([]);
});

test.each(['xAxis', 'yAxis', 'y2Axis'] as const)(
  'a %s.tickPadding that is negative, NaN, infinite or not a number throws at build and in update(), the chart left as it was',
  k => {
    const data = [0, 1, 2].map(t => ({ t, v: t, w: t * 10 }));
    const props = { data, x: 't', y: 'v', y2: 'w', width: 300, height: 200, animate: false } as const;
    const message = `lineChart: ${k}.tickPadding takes a number of pixels from 0 up`;
    const el = host();
    const chart = lineChart(el, { ...props, [k]: { tickPadding: 4 } });
    const before = el.innerHTML;
    for (const tickPadding of [-1, -0.001, NaN, Infinity, -Infinity, '8' as never]) {
      expect(() => lineChart.spec({ ...props, [k]: { tickPadding } })).toThrow(message);
      expect(() => chart.update({ [k]: { tickPadding } })).toThrow(message);
      expect(el.innerHTML).toBe(before);
    }
    chart.update({ [k]: { tickPadding: 0 } });
    expect(el.innerHTML).not.toBe(before);
  },
);

const QUIET = [
  { x: 2, a: 9, b: 4 },
  { x: 8, a: 1, b: 4 },
];
/** What the pointer inside comboChart's first bar gives: onHover's hit, onClick's, the cursor and the x tooltip. */
const insideBar = (props: object) => {
  const [onHover, onClick] = [vi.fn(), vi.fn()];
  const el = host();
  comboChart(el, {
    data: QUIET,
    x: 'x',
    lines: 'a',
    bars: { field: 'b', label: 'B', hit: false },
    ...BOX,
    ...DOMAINS,
    onHover,
    onClick,
    ...props,
  });
  hover(el, 20, 95);
  click(el, 20, 95);
  const cursor = (el.firstElementChild as HTMLElement).style.cursor;
  return { el, hit: lastHit(onHover) ?? null, clicked: onClick.mock.lastCall![0], cursor, tip: tipRows(el) };
};

test("comboChart bars with hit: false let the line's nearest row answer within reach, anywhere with reach: Infinity", () => {
  const quiet = insideBar({});
  expect([quiet.hit, quiet.clicked, quiet.cursor]).toEqual([null, null, '']);
  expect(quiet.tip).toEqual(insideBar({ bars: 'b' }).tip!.map(r => r.replace('b:', 'B:')));
  expect(entriesOf(quiet.el).map(e => e.textContent)).toEqual(['B', 'a']);
  for (const reach of [60, Infinity]) {
    const far = insideBar({ reach });
    expect(far.hit).toMatchObject({ row: 1, source: 1, mark: { type: 'line' } });
    expect([far.clicked?.row, far.cursor]).toEqual([1, 'pointer']);
  }
  expect(insideBar({ reach: 40 }).hit).toBe(null);
  expect(insideBar({ bars: 'b', reach: Infinity }).hit).toMatchObject({ mark: { type: 'bar' }, distance: 0 });
  expect(insideBar({ hit: false, reach: Infinity }).hit).toBe(null);
  const own = insideBar({ hit: false, lines: { field: 'a', label: 'a', hit: true }, reach: Infinity });
  expect(own.hit).toMatchObject({ mark: { type: 'line' } });
});

test.each([false, true])(
  'barChart with stack %s silences the series whose entry has hit: false, first, middle or last, and as the first shown',
  stack => {
    const data = [{ c: 'a', p: 1, q: 2, r: 3 }];
    for (const quiet of ['p', 'q', 'r']) {
      const onHover = vi.fn();
      const el = host();
      const y = ['p', 'q', 'r'].map(f => (f === quiet ? { field: f, label: f, hit: false } : f));
      const c = barChart(el, {
        ...A11Y_BOX,
        ...BARE,
        width: 300,
        height: 200,
        yAxis: { domain: [0, 6] },
        data,
        x: 'c',
        y: y as never,
        stack,
        onHover,
        reach: 0,
      });
      const i = internalsOf(c);
      const answers = () =>
        i
          .marks()
          .filter(k => k.type === 'bar')
          .map(k => {
            const at = i.row(k, 0)!;
            hover(el, at.px, at.py);
            return [k.key, lastHit(onHover)?.mark.key ?? null];
          });
      const want = (ids: string[]) => ids.map(f => [`series:${f}`, f === quiet ? null : `series:${f}`]);
      expect(answers()).toEqual(want(['p', 'q', 'r']));
      for (const hidden of ['p', 'q']) {
        c.update({ hidden: [hidden] });
        expect(answers(), `${hidden} hidden`).toEqual(want(['p', 'q', 'r'].filter(f => f !== hidden)));
      }
      c.update({ hidden: [] });
      expect(answers()).toEqual(want(['p', 'q', 'r']));
    }
  },
);

test('stacked areas with hit: false on one entry light nothing inside that layer, the other layer as before', () => {
  const data = [
    { t: 0, a: 2, b: 2 },
    { t: 2, a: 2, b: 2 },
  ];
  const alphas = (y: unknown[], at?: number) => {
    const el = host();
    const c = areaChart(el, { ...BARE, xAxis: { domain: [0, 2] }, data, x: 't', y, stack: true } as never);
    const i = internalsOf(c);
    if (at !== undefined) hover(el, i.xPx(1), i.yPx(at));
    return [pixel(el, 50, Math.round(i.yPx(1)))[3], pixel(el, 50, Math.round(i.yPx(3)))[3]];
  };
  const quiet = ['a', { field: 'b', label: 'b', hit: false }];
  const [low, high] = [alphas(['a', 'b'], 1), alphas(['a', 'b'], 3)];
  expect(low[0]).toBeGreaterThan(low[1]!);
  expect(high[1]).toBeGreaterThan(high[0]!);
  expect(alphas(quiet, 1)).toEqual(low);
  expect(alphas(quiet, 3)).toEqual(alphas(quiet));
});

// Home, Right twice, Down to the other series, Left twice: b has no value at x 1.
test.each([
  [
    'barChart',
    barChart,
    { y: ['a', 'b'] },
    ['0 | a: 1 | b: 3', '1 | a: 2', '2 | a: 3 | b: 1', 'b | 2 | a: 3 | b: 1', '1 | a: 2', '0 | a: 1 | b: 3'],
  ],
  [
    'lineChart',
    lineChart,
    { y: ['a', 'b'] },
    [
      '0 | a: 1 | b: 3',
      '1 | a: 2 | b: –',
      '2 | a: 3 | b: 1',
      'b | 2 | a: 3 | b: 1',
      '0 | a: 1 | b: 3',
      '0 | a: 1 | b: 3',
    ],
  ],
  [
    'comboChart',
    comboChart,
    { lines: 'a', bars: 'b' },
    [
      '0 | b: 3 | a: 1',
      '2 | b: 1 | a: 3',
      '2 | b: 1 | a: 3',
      'a | 2 | b: 1 | a: 3',
      '1 | a: 2',
      '0 | b: 3 | a: 1',
    ],
  ],
  [
    'scatterChart',
    scatterChart,
    { y: 'a' },
    ['a: 0, 1', 'a: 1, 2', 'a: 2, 3', 'a: 2, 3', 'a: 1, 2', 'a: 0, 1'],
  ],
] as const)(
  '%s with hit: false keeps its tooltip by x, legend, table and every key stop, read alike',
  async (_, chart, fields, stops) => {
    const read = async (hit?: boolean) => {
      const el = host();
      const c = (chart as unknown as Loose)(el, {
        ...A11Y_BOX,
        table: true,
        data: GAPPED,
        x: 'x',
        ...fields,
        ...(hit !== undefined && { hit }),
      });
      const i = internalsOf(c as never);
      hover(el, i.xPx(1), i.yPx(2));
      const tip = tipRows(el);
      const legend = entriesOf(el).map(e => e.textContent);
      viewData(el).click();
      const table = dataOf(el);
      groupOf(el).focus();
      const steps = [];
      for (const key of [
        '{Home}',
        '{ArrowRight}',
        '{ArrowRight}',
        '{ArrowDown}',
        '{ArrowLeft}',
        '{ArrowLeft}',
      ]) {
        await keys(key);
        steps.push(said(el).join(' | '));
      }
      return { tip, legend, table, steps };
    };
    const plain = await read();
    expect(plain.steps).toEqual(stops);
    const quiet = await read(false);
    // A scatter's tooltip shows what is nearest, which a silenced series no longer is.
    expect(quiet).toEqual(chart === scatterChart ? { ...plain, tip: [] } : plain);
  },
);

test("a lineChart's loupe bolds the line under the pointer, and none where every line has hit: false", () => {
  const bold = (hit?: boolean) => {
    const el = host();
    const c = lineChart(el, {
      ...A11Y_BOX,
      data: GAPPED,
      x: 'x',
      y: ['a', 'b'],
      loupe: true,
      ...(hit !== undefined && { hit }),
    });
    const i = internalsOf(c);
    hover(el, i.xPx(1), i.yPx(2));
    return boldRows(el);
  };
  expect(bold()).toEqual(['a']);
  expect(bold(false)).toEqual([]);
});

test('a silenced bar has no bold row in the box by x, and a silenced line keeps its read dot beside its sibling, none on a row with no value', () => {
  const bold = (hit?: boolean) => {
    const el = host();
    const c = barChart(el, {
      ...A11Y_BOX,
      data: GAPPED,
      x: 'x',
      y: ['a', 'b'],
      ...(hit !== undefined && { hit }),
    });
    const i = internalsOf(c);
    const at = i.row(
      i.marks().find(k => k.key === 'series:a')!,
      2,
    )!;
    hover(el, at.px, at.py);
    return boldRows(el).length;
  };
  expect([bold(), bold(false)]).toEqual([1, 0]);
  const dots = (y: unknown[], x: number) => {
    const el = host();
    const c = lineChart(el, { ...A11Y_BOX, colors: [RED, BLUE], data: GAPPED, x: 'x', y: y as never });
    const i = internalsOf(c);
    hover(el, i.xPx(x), 50);
    return readDotsIn(el);
  };
  for (const x of [0, 1]) {
    const plain = dots(['a', 'b'], x);
    expect(plain).toHaveLength(x ? 1 : 2);
    expect(dots([{ field: 'a', label: 'a', hit: false }, 'b'], x)).toEqual(plain);
    expect(dots(['a', { field: 'b', label: 'b', hit: false }], x)).toEqual(plain);
  }
});

test('a silenced line nearest the pointer is not focused, its answering sibling is', () => {
  const data = [
    { x: 0, a: 1, b: 3 },
    { x: 2, a: 1, b: 3 },
  ];
  const alphas = (y: unknown[], py: number) => {
    const el = host();
    const c = lineChart(el, {
      ...BARE,
      colors: [RED, BLUE],
      xAxis: { domain: [0, 2] },
      data,
      x: 'x',
      y: y as never,
    });
    const i = internalsOf(c);
    hover(el, 50, py);
    return [pixel(el, 50, Math.round(i.yPx(1)) - 1)[3], pixel(el, 50, Math.round(i.yPx(3)) - 1)[3]];
  };
  const [lit, dim] = alphas(['a', 'b'], 76);
  expect(lit).toBeGreaterThan(dim!);
  expect(alphas([{ field: 'a', label: 'a', hit: false }, 'b'], 76)).toEqual([lit, lit]);
  expect(alphas([{ field: 'a', label: 'a', hit: false }, 'b'], 30)).toEqual([dim, lit]);
});

test('a silenced bar takes no hoverColor from the pointer or the keys, and dims with focused as a line does', async () => {
  const one = host();
  hoverBar(one, { ...HOVER, y: 'v', hit: false });
  hover(one, 25, 50);
  expect([pixel(one, 25, 50), pixel(one, 75, 50)]).toEqual([solid(RED), solid(RED)]);
  const picked = (props: object) => {
    const el = host();
    hoverBar(el, { ...HOVER, y: ['w', 'v'], ...props });
    return el;
  };
  const focused = picked({ hit: false, focused: 'w' });
  expect([pixel(focused, 15, 75)[3], pixel(focused, 35, 75)[3]]).toEqual([255, 77]);
  const keyed = async (props: object) => {
    const el = picked(props);
    groupOf(el).focus();
    await keys('{Home}');
    return [pixel(el, 15, 75), pixel(el, 35, 75)];
  };
  const [own, other] = await keyed({ hit: false });
  expect(own).toEqual(solid(RED));
  expect(other![3]).toBe(77);
  expect(await keyed({ hit: false, hoverColor: undefined })).toEqual([own, other]);
  expect((await keyed({}))[0]).toEqual(LIT);
});

test.each([
  ['lineChart', lineChart, { y: 'v' }],
  ['areaChart', areaChart, { y: 'v' }],
  ['barChart', barChart, { y: 'v' }],
  ['scatterChart', scatterChart, { y: 'v' }],
  ['comboChart', comboChart, { bars: 'v' }],
] as const)(
  '%s hit takes true or false, on the chart and on an entry, at build with rows and without and on update',
  (name, chart, fields) => {
    const make = chart as unknown as Loose & { spec(p: object): Options };
    const data = [{ t: 1, v: 2 }];
    const role = Object.keys(fields)[0]!;
    const wrong = new RegExp(`^${name}: hit takes true or false$`);
    for (const hit of ['no', 0, 1, {}]) {
      const entry = { [role]: { field: 'v', label: 'V', hit } };
      expect(() => make.spec({ data, x: 't', ...fields, hit })).toThrow(wrong);
      expect(() => make.spec({ hit })).toThrow(wrong);
      expect(() => make.spec({ data, x: 't', ...entry })).toThrow(wrong);
      expect(() => make.spec(entry)).toThrow(wrong);
      const el = host();
      const c = make(el, { ...BOX, data, x: 't', ...fields }) as unknown as { update(p: object): void };
      const canvas = el.querySelector('canvas');
      expect(() => c.update({ hit })).toThrow(wrong);
      expect(() => c.update(entry)).toThrow(wrong);
      expect(el.querySelector('canvas')).toBe(canvas);
    }
    for (const hit of [true, false, undefined])
      expect(() =>
        make.spec({ data, x: 't', ...fields, [role]: { field: 'v', label: 'V', hit }, hit }),
      ).not.toThrow();
  },
);

test('barChart update() of the chart hit and of one entry changes what answers and keeps the chart', () => {
  const onHover = vi.fn();
  const el = host();
  const c = hoverBar(el, { ...HOVER, y: ['w', 'v'], onHover, reach: 0 });
  const canvas = el.querySelector('canvas');
  const answers = () =>
    [15, 35].map(px => {
      hover(el, px, 2);
      hover(el, px, 75);
      return lastHit(onHover)?.mark.key ?? null;
    });
  expect(answers()).toEqual(['series:w', 'series:v']);
  c.update({ hit: false });
  expect(answers()).toEqual([null, null]);
  c.update({ y: [{ field: 'w', label: 'w', hit: true }, 'v'] });
  expect(answers()).toEqual(['series:w', null]);
  c.update({ hit: undefined, y: ['w', { field: 'v', label: 'v', hit: false }] });
  expect(answers()).toEqual(['series:w', null]);
  c.update({ y: ['w', 'v'] });
  expect(answers()).toEqual(['series:w', 'series:v']);
  expect(el.querySelector('canvas')).toBe(canvas);
});

test('a chart synced to one whose pointer is on a bar focuses no silenced bar, and its loupe still reads it', () => {
  const linkedAlpha = (hit?: boolean) => {
    const [a, b] = [host(), host()];
    hoverBar(a, { ...HOVER, y: ['w', 'v'], sync: 'quiet' });
    hoverBar(b, { ...HOVER, y: ['w', 'v'], sync: 'quiet', ...(hit !== undefined && { hit }) });
    hover(a, 15, 75);
    return [pixel(b, 15, 75)[3], pixel(b, 35, 75)[3]];
  };
  expect(linkedAlpha()).toEqual([255, 77]);
  expect(linkedAlpha(false)).toEqual([255, 255]);
  const louped = (hit?: boolean) => {
    const el = host();
    hoverBar(el, {
      ...A11Y_BOX,
      data: HOVERED,
      x: 'c',
      y: ['w', 'v'],
      loupe: true,
      ...(hit !== undefined && { hit }),
    });
    hover(el, 75, 150);
    return [boxShows(loupeBox(el)), loupeTexts(el)];
  };
  // The loupe magnifies the column still, and writes the value of the bar the pointer lights, which none is.
  expect([louped(), louped(false)]).toEqual([
    [true, ['a', '3']],
    [true, ['a', null]],
  ]);
});

test('a line with hit: false answers through none of its error bars, as a silenced bar or dot does', () => {
  const data = [
    { t: 2, v: 5, lo: 1, hi: 9 },
    { t: 8, v: 5, lo: 1, hi: 9 },
  ];
  const at = (hit?: boolean) => {
    const onHover = vi.fn();
    const el = host();
    lineChart(el, {
      ...BOX,
      ...DOMAINS,
      data,
      x: 't',
      y: 'v',
      errorBars: { low: 'lo', high: 'hi' },
      onHover,
      ...(hit !== undefined && { hit }),
    });
    hover(el, 20, 85);
    return lastHit(onHover)?.mark.type ?? null;
  };
  expect([at(), at(false)]).toEqual(['errorBars', null]);
});

test.each([
  ['an upright bar', barChart, { data: spans, x: 'dose', y: 'mean', errorBars: SPREAD }],
  [
    "an upright bar with cap '50%'",
    barChart,
    { data: spans, x: 'dose', y: 'mean', errorBars: { ...SPREAD, cap: '50%' } },
  ],
  [
    'a dodged bar',
    barChart,
    {
      data: [
        { dose: 'none', g: 'p', mean: 5, low: 4, high: 6 },
        { dose: 'none', g: 'q', mean: 3, low: 2, high: 4 },
      ],
      x: 'dose',
      y: 'mean',
      series: 'g',
      errorBars: SPREAD,
    },
  ],
  ['a lying bar', barChart, { data: spans, x: 'dose', y: 'mean', horizontal: true, errorBars: SPREAD }],
  ['a dot', scatterChart, { data: spans, x: 'dose', y: 'mean', errorBars: SPREAD }],
  [
    'a dot with error bars along x',
    scatterChart,
    { data: [{ x: 5, y: 5, low: 3, high: 7 }], x: 'x', y: 'y', errorBars: { ...SPREAD, axis: 'x' } },
  ],
] as const)('the error bars of %s with hit: false answer no pointer at their end', (_, chart, props) => {
  const at = (hit?: boolean) => {
    const onHover = vi.fn();
    const el = host();
    const c = (chart as unknown as Loose)(el, {
      ...BOX,
      ...props,
      onHover,
      ...(hit !== undefined && { hit }),
    });
    const i = internalsOf(c as never);
    const k = i.marks().find(m => m.key?.startsWith('series:'))!;
    const { px, py } = i.row(k, 0)!;
    const lying = 'horizontal' in props || ('axis' in props.errorBars && props.errorBars.axis === 'x');
    const high = props.data[0]!.high;
    hover(el, lying ? i.xPx(high) : px, lying ? py : i.yPx(high));
    return lastHit(onHover)?.mark.type ?? null;
  };
  expect([at(), at(false)]).toEqual(['errorBars', null]);
});

test("a scatter's ticks with hit: false answer no pointer, and keep their key stops, read alike", async () => {
  const read = async (hit?: boolean) => {
    const onHover = vi.fn();
    const el = host();
    const c = scatterChart(el, {
      ...A11Y_BOX,
      ...DOMAINS,
      data: [
        { x: 2, y: 2 },
        { x: 8, y: 6 },
      ],
      x: 'x',
      y: 'y',
      shape: 'tick',
      onHover,
      ...(hit !== undefined && { hit }),
    });
    const i = internalsOf(c);
    const k = i.marks().find(m => m.type === 'ticks')!;
    const { px, py } = i.row(k, 1)!;
    hover(el, px, py);
    const answer = lastHit(onHover)?.mark.type ?? null;
    groupOf(el).focus();
    const steps = [];
    for (const key of ['{Home}', '{ArrowRight}']) {
      await keys(key);
      steps.push(said(el).join(' | '));
    }
    return { answer, steps };
  };
  const plain = await read();
  expect(plain).toEqual({ answer: 'ticks', steps: ['y: 2, 2', 'y: 8, 6'] });
  expect(await read(false)).toEqual({ ...plain, answer: null });
});

test("compare's earlier series answers as its series does, and a series field takes the chart's hit alone", () => {
  const silenced = (o: Options) =>
    o.marks
      .filter(m => m.key?.startsWith('series:'))
      .map(m => [m.key, (m.options as { noHit?: unknown }).noHit !== undefined]);
  const data = days(4, i => ({ v: i + 1 }));
  const rows = days(4, i => ({ v: i + 1, s: i % 2 ? 'a' : 'b' }));
  const compare = { days: 2 };
  expect(
    silenced(lineChart.spec({ data, x: 'date', y: { field: 'v', label: 'V', hit: false }, compare })),
  ).toEqual([
    ['series:v', true],
    ['series:previous', true],
  ]);
  expect(silenced(lineChart.spec({ data, x: 'date', y: 'v', compare, hit: false }))).toEqual([
    ['series:v', true],
    ['series:previous', true],
  ]);
  expect(silenced(lineChart.spec({ data, x: 'date', y: 'v', compare }))).toEqual([
    ['series:v', false],
    ['series:previous', false],
  ]);
  const long = { data: rows, x: 'date', series: 's', y: { field: 'v', label: 'V', hit: false } } as const;
  expect(silenced(barChart.spec(long as never)).map(([, quiet]) => quiet)).toEqual([false, false]);
  expect(silenced(barChart.spec({ ...long, hit: false } as never)).map(([, quiet]) => quiet)).toEqual([
    true,
    true,
  ]);
});

test("an entry's hit by update() keeps the sorted columns, and lands on its own series past a guessed y", () => {
  const silenced = (o: Options) =>
    o.marks
      .filter(m => m.key?.startsWith('series:'))
      .map(m => [m.key, (m.options as { noHit?: unknown }).noHit !== undefined]);
  const data = days(4, i => ({ v: i + 1, w: 4 - i, z: i })).reverse();
  const [v, w] = [
    { field: 'v', label: 'v' },
    { field: 'w', label: 'w' },
  ];
  const own = builds_({ data, y: [v, w] as never });
  own.c.update({ y: [{ ...v, hit: false }, { ...w }] as never });
  own.c.update({ y: [{ ...v }, { ...w, hit: false }] as never });
  const [a, b, c] = own.seen;
  expect([a, b, c].map(o => silenced(o!))).toEqual([
    [
      ['series:v', false],
      ['series:w', false],
    ],
    [
      ['series:v', true],
      ['series:w', false],
    ],
    [
      ['series:v', false],
      ['series:w', true],
    ],
  ]);
  for (const o of [b, c])
    o!.marks.slice(0, 2).forEach((m, i) => {
      expect(optionsOf(m).x).toBe(optionsOf(a!.marks[i]!).x);
      expect(optionsOf(m).y).toBe(optionsOf(a!.marks[i]!).y);
    });
  const guessed = lineChart.spec({ data, x: 'date', y2: { field: 'z', label: 'z', hit: false } });
  expect(silenced(guessed)).toEqual([
    ['series:v', false],
    ['series:w', false],
    ['series:z', true],
  ]);
});
