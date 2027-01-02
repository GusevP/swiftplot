import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import {
  a11y,
  above,
  animate,
  annotate,
  arcs,
  area,
  arranger,
  band,
  bands,
  bare,
  beside,
  dashed,
  gradient,
  bar,
  bin,
  cumulate,
  box,
  dots,
  errorBars,
  fiveNumbers,
  fromLinks,
  fromTree,
  funnel,
  heatmap,
  hover as hoverOf,
  hoverFocus,
  legend,
  light,
  line,
  log,
  loupe,
  monotoneX,
  nearestOnLine,
  onHover as onHoverOf,
  onLayout as onLayoutOf,
  place,
  plot,
  radar,
  radialBars,
  sankey,
  sequential,
  sharedZero,
  stack,
  sunburst,
  table,
  ticked,
  ticks,
  time,
  toBlob,
  tooltip,
  treemap,
  webgl,
  zoom,
} from '../src/index.js';
import type {
  ArcsOptions,
  Axis,
  BarOptions,
  Feature,
  HeatmapOptions,
  Hover,
  Internals,
  Layout,
  Mark,
  Options,
} from '../src/index.js';
import type { GlLayer, Margin, NullableCol, Room, Span, View } from '../src/types.js';
import { captures } from '../src/chart.js';
import { columns, hull, turnAt, type Curve } from '../src/marks/common.js';
import { glLayer } from '../src/gl.js';
import { most } from '../src/marks/reach.js';
import { geometry } from '../src/geometry.js';
import { scale } from '../src/scale.js';
import { calendar } from '../src/zone.js';
import { textWidth } from '../src/text.js';
import { entriesIn } from '../src/features/entries.js';
import { legendOf } from '../src/features/legend.js';
import { navigator } from '../src/features/navigator.js';
import { keepRoom } from '../src/features/room.js';
import { lead } from '../src/labels.js';
import { scatterChart } from '../src/charts/index.js';
import {
  host,
  uiHost,
  other as framed,
  pixel,
  hover,
  touch,
  wheel,
  drag,
  tap,
  entriesOf,
  middleOf,
  nextFrame,
  tipOf,
  shows,
  decode,
  twoFrames,
  leaderRuns,
  swatchOf,
  tipRow,
  tipLines,
  tipBoxOf,
  loupeBox as loupeOf,
  shownText,
  placesOf,
  reversed,
} from './helpers.js';
import { dataOf, viewData } from './keyboard.js';
import {
  BLUE,
  BLUE_PIXEL,
  FIGTREE,
  GREEN,
  GREEN_PIXEL,
  RED,
  RED_PIXEL,
  WHITE,
  ab,
  atDensity,
  blank,
  brushed,
  clear,
  column,
  cornered,
  curved,
  drift,
  fakeClock,
  fitted,
  flat,
  frame,
  grab,
  isRed,
  labelled,
  labelsOf,
  lastLaid,
  losing,
  magnified,
  measured,
  moreOf,
  outerEdges,
  padded,
  pie,
  pile,
  pixels,
  ringed,
  sameImage,
  seriesAB,
  stepped,
  textLeaves,
  textOf,
  tickValues,
  twigs,
  unsized,
  wideCentre,
  windowed,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

test('columns keeps the min, max and last y of each pixel column', () => {
  const c = columns([0, 0.1, 0.2, 5], [1, 9, 4, 2], 0, 1, 10, 1);
  expect(c.n).toBe(2);
  expect([...c.col.subarray(0, 2)]).toEqual([0, 5]);
  expect([...c.lo.subarray(0, 2)]).toEqual([1, 8]);
  expect([...c.hi.subarray(0, 2)]).toEqual([9, 8]);
  expect([...c.last.subarray(0, 2)]).toEqual([6, 8]);
  expect([...columns([0, 0.1, 0.2, 5], [1, 9, 4, 2], 0, 1, 10, 1, true).first.subarray(0, 2)]).toEqual([
    9, 8,
  ]);
});

test('columns ends a run at a value that is not finite, splitting the pixel column it falls in', () => {
  const x = [0, 0.1, 0.2, 1, 1.1, 1.2, 2, 2.1, 3, 3.1, 4];
  const y = [NaN, 9, 4, 5, NaN, 7, 3, NaN, Infinity, NaN, 2];
  const c = columns(x, y, 0, 1, 10, 1, true);
  expect(c.n).toBe(5);
  expect(c.runs).toEqual([
    [0, 2, 3, false],
    [2, 4, 2, false],
    [4, 5, 1, false],
  ]);
  expect([...c.col.subarray(0, 5)]).toEqual([0, 1, 1, 2, 4]);
  expect([...c.lo.subarray(0, 5)]).toEqual([1, 5, 3, 7, 8]);
  expect([...c.hi.subarray(0, 5)]).toEqual([6, 5, 3, 7, 8]);
  expect([...c.first.subarray(0, 5)]).toEqual([1, 5, 3, 7, 8]);
  expect([...c.last.subarray(0, 5)]).toEqual([6, 5, 3, 7, 8]);
  expect(columns([0, 1, 2], [1, 1, 1], 0, 1, 10, 1, false, [0, NaN, 0]).runs).toEqual([
    [0, 1, 1, false],
    [1, 2, 1, false],
  ]);
  expect(
    columns([0, 1, 2, 3], [1, 1, NaN, 1], 0, 1, 10, 1, false, undefined, undefined, new Set([0])).runs,
  ).toEqual([
    [0, 1, 1, false],
    [1, 2, 1, true],
    [2, 3, 1, false],
  ]);
  expect(columns([0, 1], [NaN, NaN], 0, 1, 10, 1)).toMatchObject({ n: 0, runs: [] });
});

test('a nice domain widens to whole steps and an explicit one is kept', () => {
  expect(scale('nice', [3, 97])).toEqual({
    lo: 0,
    hi: 100,
    ticks: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
  });
  expect(scale([0, 1], [5, 50])).toEqual({
    lo: 0,
    hi: 1,
    ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
  });
});

test('a domain with one end fixed rounds or keeps only the open end, which follows the data', () => {
  expect(scale([0, 'nice'], [13, 47])).toMatchObject({ lo: 0, hi: 50 });
  expect(scale(['nice', 100], [13, 47])).toMatchObject({ lo: 10, hi: 100 });
  expect(scale([0, 'data'], [13, 47])).toMatchObject({ lo: 0, hi: 47 });
  expect(scale(['data', 100], [13, 47])).toMatchObject({ lo: 13, hi: 100 });
  expect(scale('nice', [13, 47])).toMatchObject({ lo: 10, hi: 50 });
  expect(scale('data', [13, 47])).toMatchObject({ lo: 13, hi: 47 });
  expect(scale([0, 100], [13, 47])).toMatchObject({ lo: 0, hi: 100 });
  // @ts-expect-error one end at least is a number
  const open: Axis['domain'] = ['nice', 'data'];
  expect(open).toHaveLength(2);

  let internals!: Internals;
  const marks = (top: number) => [line({ x: [2.5, 7], y: [3, top], color: RED })];
  const chart = plot(host(), {
    ...frame,
    x: { domain: ['nice', 10], label: '' },
    y: { domain: [0, 'nice'], label: '' },
    marks: marks(47),
    use: [c => ((internals = c), { destroy() {} })],
  });
  expect(internals.domain()).toEqual({ x: [2, 10], y: [0, 50] });
  chart.update({ marks: marks(83) });
  expect(internals.domain()).toEqual({ x: [2, 10], y: [0, 90] });
  chart.update({ y: { domain: [5, 'nice'], label: '' } });
  expect(internals.domain().y).toEqual([5, 90]);
});

test.each([
  [
    [0, 'nice'],
    [0, 0],
  ],
  [
    [0, 'nice'],
    [-5, -1],
  ],
  [
    [0, 'data'],
    [-5, -1],
  ],
  [
    ['nice', 0],
    [0, 0],
  ],
  [
    ['nice', 0],
    [1, 5],
  ],
  [
    ['data', 0],
    [1, 5],
  ],
] as [Axis['domain'], [number, number]][])(
  'the fixed end of %j holds when the data %j meet or pass it, and the open end moves away',
  (domain, of) => {
    const { lo, hi } = scale(domain, of);
    expect(lo).toBeLessThan(hi);
    expect(typeof (domain as unknown[])[0] === 'number' ? lo : hi).toBe(0);
  },
);

test("['nice', 0] keeps data below zero, ending the axis at zero", () => {
  expect(scale(['nice', 0], [-47, -13])).toMatchObject({ lo: -50, hi: 0 });
});

test('a fixed end that is not finite beside an open one takes the end of the data', () => {
  expect(scale([Infinity, 'nice'], [13, 47])).toMatchObject({ lo: 13, hi: 50 });
  expect(scale([NaN, 'data'], [13, 47])).toMatchObject({ lo: 13, hi: 47 });
  let internals!: Internals;
  plot(host(), {
    ...frame,
    x: { domain: [0, 10], label: '' },
    y: { domain: [Infinity, 'nice'], label: '' },
    marks: [line({ x: [2, 7], y: [13, 47], color: RED })],
    use: [c => ((internals = c), { destroy() {} })],
  });
  expect(internals.domain().y).toEqual([13, 50]);
});

test('a half-open domain whose fixed end is not finite takes that end from the data, or spans a unit without data', () => {
  expect(scale([NaN, 'nice'], [13, 47])).toMatchObject({ lo: 13, hi: 50 });
  expect(scale(['data', Infinity], [13, 47])).toMatchObject({ lo: 13, hi: 47 });
  for (const domain of [
    [NaN, 'nice'],
    ['data', Infinity],
  ] as Axis['domain'][]) {
    const on = (marks: Mark[]) => windowed({ y: { domain, label: '' }, marks }).internals.domain().y;
    expect(on([line({ x: [2, 7], y: [13, 47], color: RED })]), String(domain)).toEqual([
      13,
      domain[0] === 'data' ? 47 : 50,
    ]);
    for (const marks of [[], [flat(5)]]) {
      const [lo, hi] = on(marks);
      expect([Number.isFinite(lo), Number.isFinite(hi), lo < hi], String(domain)).toEqual([true, true, true]);
    }
  }
});

test('the open end stays finite when padding past a fixed end would overflow', () => {
  const M = Number.MAX_VALUE;
  for (const [domain, of, lo, hi] of [
    [[1.5e308, 'data'], [0, 1], 1.5e308, M],
    [['data', -1.5e308], [0, 1], -M, -1.5e308],
    [[M, 'data'], [0, 1], M / 2, M],
    [['data', -M], [0, 1], -M, -M / 2],
  ] as [Axis['domain'], [number, number], number, number][]) {
    const s = scale(domain, of);
    expect([s.lo, s.hi]).toEqual([lo, hi]);
    expect(s.ticks.length).toBeGreaterThan(0);
  }
});

test('a log, time or band axis given a domain with one open end throws, naming the axis', () => {
  for (const domain of [
    [1, 'nice'],
    ['nice', 1],
  ] as never[]) {
    expect(() => log({ label: '', domain })).toThrow(
      'log() domain with one open end does not apply to a log scale',
    );
    const draw = (x: Axis) => plot(host(), { ...frame, x, marks: [flat(0.5)] });
    expect(() => draw(time({ label: '', domain }))).toThrow(
      'time() domain with one open end does not apply to dates',
    );
    expect(() => draw({ ...band({ label: '', categories: ['a', 'b'] }), domain })).toThrow(
      'band() domain with one open end does not apply to categories',
    );
  }
});

test('update() with a domain of one open end on time() or band() throws and leaves the chart as it was', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const letGo = vi.fn();
  const chart = plot(el, {
    ...unsized,
    x: time({ label: '', domain: [0, 10] }),
    marks: [flat(0.5)],
    use: [() => ({ letGo, destroy() {} })],
  });
  const drawn = el.textContent;
  for (const axis of [time({ label: '' }), band({ label: '', categories: ['a', 'b'] })])
    expect(() => chart.update({ x: { ...axis, domain: [0, 'nice'] } })).toThrow(
      'with one open end does not apply to',
    );
  expect(el.textContent).toBe(drawn);
  expect(letGo).not.toHaveBeenCalled();
  const errors: unknown[] = [];
  const caught = (e: ErrorEvent) => errors.push(e.error);
  window.addEventListener('error', caught);
  el.style.cssText = 'width:400px;height:300px';
  await expect.poll(() => pixel(el, 350, 150)).toEqual([255, 0, 0, 255]);
  window.removeEventListener('error', caught);
  expect(errors).toEqual([]);
  expect(el.textContent!.startsWith('00:00:00')).toBe(true);
});

test('a step line holds the previous sample and has none before the first', () => {
  const mark = line({ x: [1, 2, 3], y: [10, 20, 30], curve: 'step', color: RED });
  expect(mark.sampleAtX!(0.5)).toBeUndefined();
  expect(mark.sampleAtX!(2.5)).toBe(20);
  expect(mark.sampleAtX!(3)).toBe(30);
});

test('a line is drawn where the scales put it, and moves when the domain changes', () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [flat(0.5)],
  });
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 25)[3]).toBe(0);

  chart.update({ y: { domain: [0, 2], label: '' } });
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 50)).not.toEqual([255, 0, 0, 255]);

  chart.destroy();
  expect(el.childElementCount).toBe(0);
});

test('a chart without a size fills its container and follows it', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  plot(el, { ...unsized, marks: [flat(0.5)] });
  expect(pixel(el, 150, 100)).toEqual([255, 0, 0, 255]);

  el.style.cssText = 'width:400px;height:300px';
  await expect.poll(() => pixel(el, 350, 150)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 150, 100)[3]).toBe(0);
});

/** Mounts a chart with no size in `inner`, placed in `outer` when given, and returns its canvas size on three frames. */
async function framesOf(outerCss: string | undefined, innerCss: string) {
  const outer = host();
  const el = outerCss === undefined ? outer : outer.appendChild(document.createElement('div'));
  if (outerCss !== undefined) outer.style.cssText = outerCss;
  el.style.cssText = innerCss;
  plot(el, { ...unsized, marks: [flat(0.5)] });
  const canvas = el.querySelector('canvas')!;
  const sizes: string[] = [];
  for (let i = 0; i < 3; i++) {
    await new Promise(requestAnimationFrame);
    sizes.push(`${canvas.style.width}x${canvas.style.height}`);
  }
  return { outer, el, canvas, sizes };
}

test('a chart without a size keeps the size of a flex item, a grid cell or a percent height', async () => {
  const flexed = await framesOf('display:flex;width:300px;height:200px', 'flex:1');
  expect(flexed.sizes).toEqual(['300pxx200px', '300pxx200px', '300pxx200px']);
  const grid = await framesOf('display:grid;grid-template-rows:1fr;width:300px;height:200px', '');
  expect(grid.sizes).toEqual(['300pxx200px', '300pxx200px', '300pxx200px']);
  const percent = await framesOf('width:300px;height:200px', 'height:50%');
  expect(percent.sizes).toEqual(['300pxx100px', '300pxx100px', '300pxx100px']);
});

test('a chart without a size shrinks with a flex or grid container', async () => {
  for (const css of ['display:flex;', 'display:grid;grid-template-rows:1fr;']) {
    const { outer, canvas } = await framesOf(`${css}width:300px;height:200px`, 'flex:1');
    outer.style.cssText = `${css}width:150px;height:80px`;
    await expect.poll(() => `${canvas.style.width}x${canvas.style.height}`).toBe('150pxx80px');
    await new Promise(requestAnimationFrame);
    expect(`${canvas.style.width}x${canvas.style.height}`).toBe('150pxx80px');
  }
});

test('a chart in a container with no height stays empty, and draws once the container has one', async () => {
  const { el, canvas, sizes } = await framesOf(undefined, 'width:300px');
  expect(sizes).toEqual(['300pxx0px', '300pxx0px', '300pxx0px']);
  expect(canvas.height).toBe(0);
  el.style.height = '200px';
  await expect.poll(() => canvas.height).toBeGreaterThan(0);
  expect(pixel(el, 150, 100)).toEqual([255, 0, 0, 255]);
});

test.each([
  ['a display: none host in an iframe of width 0', 'width:0', '', 'display:none;'],
  ['a display: none host in an iframe of 0 by 0', 'width:0;height:0', '', 'display:none;'],
  ['a host in a document whose root is display: none', '', 'display:none', ''],
])('%s takes no size from its inline style', async (_, frame, html, host) => {
  const { iframe, doc, el } = await framed();
  iframe.style.cssText += `;${frame}`;
  doc.documentElement.style.cssText = html;
  el.style.cssText = `${host}width:400px;height:200px`;
  const onLayout = vi.fn<(layout: Layout) => void>();
  plot(el, { ...unsized, marks: [flat(0.5)], use: [onLayoutOf(onLayout)] });
  expect(onLayout).not.toHaveBeenCalled();
});

test('a chart created inside display: none draws once its container is shown', async () => {
  const el = host();
  el.style.cssText = 'display:none;width:300px;height:200px';
  let chart!: Internals;
  plot(el, {
    ...unsized,
    margin: undefined,
    marks: [flat(0.5)],
    use: [c => ((chart = c), { destroy() {} })],
  });
  const root = el.firstElementChild as HTMLElement;
  expect(el.querySelector('canvas')!.width).toBe(0);
  expect(root.style.visibility).toBe('hidden');
  el.style.display = '';
  await expect.poll(() => root.style.visibility).toBe('');
  expect(pixel(el, Math.round(chart.xPx(5)), Math.round(chart.yPx(0.5)))).toEqual([255, 0, 0, 255]);
  expect([...root.children[1]!.children].map(d => d.textContent)).toContain('10');
});

test('a chart hidden and shown again keeps its marks, labels and tooltip', async () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  let chart!: Internals;
  plot(el, {
    ...unsized,
    margin: undefined,
    marks: [flat(0.25), dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [tooltip({ mode: 'nearest', text: label => `tip ${label}` }), c => ((chart = c), { destroy() {} })],
  });
  const canvas = el.querySelector('canvas')!;
  const ticks = el.firstElementChild!.children[1]!;
  const labels = () => [...ticks.children].map(d => [d.textContent, (d as HTMLElement).style.cssText]);
  const [x, line, dot] = [chart.xPx(5), chart.yPx(0.25), chart.yPx(0.5)].map(Math.round) as [
    number,
    number,
    number,
  ];
  const before = labels();
  expect(before.map(([text]) => text)).toContain('10');
  expect(pixel(el, x, line)).toEqual([255, 0, 0, 255]);

  el.style.display = 'none';
  await expect.poll(() => canvas.width).toBe(0);
  el.style.display = '';
  await expect.poll(() => canvas.width).toBeGreaterThan(0);
  expect(pixel(el, x, line)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, x, dot)).toEqual([255, 0, 0, 255]);
  expect(labels()).toEqual(before);
  expect(hover(el, x, dot).innerText).toContain('tip A');
});

test('a chart with no room for its tick labels is hidden and draws nothing, and draws once enlarged', () => {
  const long = 'a very long tick label';
  const el = host();
  let chart!: Internals;
  const c = plot(el, {
    ...frame,
    width: 40,
    height: 40,
    margin: undefined,
    marks: [flat(0.5)],
    y: { domain: [0, 1], label: '', scale: () => ({ lo: 0, hi: 1, ticks: [{ value: 0.5, label: long }] }) },
    use: [c => ((chart = c), { destroy() {} })],
  });
  const root = el.firstElementChild as HTMLElement;
  const canvas = el.querySelector('canvas')!;
  expect(chart.margin().left + chart.margin().right).toBeGreaterThanOrEqual(40);
  expect(root.style.visibility).toBe('hidden');
  expect(
    canvas
      .getContext('2d')!
      .getImageData(0, 0, canvas.width, canvas.height)
      .data.every(v => v === 0),
  ).toBe(true);

  c.update({ width: 400, height: 300 });
  expect(root.style.visibility).toBe('');
  expect(pixel(el, Math.round(chart.xPx(5)), Math.round(chart.yPx(0.5)))).toEqual([255, 0, 0, 255]);
});

// A mark whose reach() counts its calls and whose prepare() keeps the numbers of the view it was last given.
const watched = (k: Mark) => {
  const seen = { reach: 0, view: undefined as Omit<View, 'ctx' | 'theme' | 'font' | 'fontFor'> | undefined };
  const keep = ({ ctx: _c, theme: _t, font: _f, ...v }: View) => {
    delete (v as Partial<View>).fontFor;
    seen.view = v;
  };
  const mark: Mark = {
    ...k,
    reach: (x, y) => (seen.reach++, k.reach!(x, y)),
    prepare: (v, was) => (keep(v), k.prepare(v, was)),
    ...(k.gl && { gl: { ...k.gl, prepare: (v, gl) => (keep(v), k.gl!.prepare(v, gl)) } }),
  };
  return { mark, seen };
};
const SIZES = {
  'no width': 'width:0;height:200px',
  'no height': 'width:300px;height:0',
  'no width or height': 'width:0;height:0',
};
// Every pixel of every canvas, drawn now, so that a WebGL canvas is read in the task that drew it.
const drawn = (el: HTMLElement) => {
  captures.get(el.firstElementChild as HTMLElement)!();
  return [...el.querySelectorAll('canvas')].map(c => {
    const copy = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
    copy.getContext('2d')!.drawImage(c, 0, 0);
    return copy.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.join();
  });
};
const spread = (n: number) =>
  dots({
    x: Float64Array.from({ length: n }, (_, i) => (10 * i) / (n - 1)),
    y: Float64Array.from({ length: n }, (_, i) => (i % 7) / 6),
    r: new Float64Array(n).fill(6),
    color: RED,
  });
// A fresh chart of the given size, and what it lays out and draws, to hold a chart that grew back against.
const freshAt = (css: string, k: Mark, more: Partial<Options> = {}) => {
  const el = host();
  el.style.cssText = css;
  const { mark, seen } = watched(k);
  let c!: Internals;
  plot(el, {
    ...unsized,
    margin: undefined,
    ...more,
    marks: [mark],
    use: [x => ((c = x), { destroy() {} })],
  });
  return { view: seen.view, margin: c.margin(), pixels: drawn(el) };
};
const shrunk = async (n: number, css: string) => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const { mark, seen } = watched(spread(n));
  let c!: Internals;
  const reported = vi.fn();
  const chart = plot(el, {
    ...unsized,
    margin: undefined,
    marks: [mark],
    use: [x => ((c = x), x.onReport(reported), { destroy() {} })],
  });
  const root = el.firstElementChild as HTMLElement;
  expect(root.style.visibility).toBe('');
  const reached = seen.reach;
  el.style.cssText = css;
  await expect.poll(() => root.style.visibility).toBe('hidden');
  await twoFrames();
  return { el, root, chart, c, seen, reached, reported };
};

test.each(
  Object.entries(SIZES).flatMap(([name, css]) => [
    [`${name}, on the canvas`, 40, css],
    [`${name}, with a WebGL mark`, 30_000, css],
  ]),
)('a chart resized to %s lays nothing out', async (_, n, css) => {
  const { seen, reached } = await shrunk(n as number, css as string);
  expect(seen.reach).toBe(reached);
});

test.each([
  ['to the size it had, on the canvas', 40, 'width:300px;height:200px'],
  ['to another size, on the canvas', 40, 'width:360px;height:240px'],
  ['to the size it had, with a WebGL mark', 30_000, 'width:300px;height:200px'],
  ['to another size, with a WebGL mark', 30_000, 'width:360px;height:240px'],
] as const)(
  'a chart with no size grown back %s lays out, prepares and draws as a fresh chart',
  async (_, n, css) => {
    const { el, root, c, seen, reported } = await shrunk(n, 'width:0;height:0');
    reported.mockClear();
    el.style.cssText = css;
    await expect.poll(() => root.style.visibility).toBe('');
    await twoFrames();
    expect(reported).toHaveBeenCalledTimes(1);
    const fresh = freshAt(css, spread(n));
    expect(seen.view).toEqual(fresh.view);
    expect(c.margin()).toEqual(fresh.margin);
    expect(drawn(el)).toEqual(fresh.pixels);
  },
);

test.each([
  ['on the canvas', 40],
  ['with a WebGL mark', 30_000],
] as const)(
  'an update to a chart with no size lays nothing out, and the chart shows it once it has a size, %s',
  async (_, n) => {
    const { el, root, chart, c, seen, reached } = await shrunk(n, 'width:0;height:0');
    const { mark: next, seen: nextSeen } = watched(spread(n + 1));
    chart.update({ marks: [next], x: { domain: [0, 20], label: '' } });
    expect(seen.reach).toBe(reached);
    expect(nextSeen.reach).toBe(0);
    expect(root.style.visibility).toBe('hidden');
    el.style.cssText = 'width:300px;height:200px';
    await expect.poll(() => root.style.visibility).toBe('');
    const fresh = freshAt('width:300px;height:200px', spread(n + 1), { x: { domain: [0, 20], label: '' } });
    expect(nextSeen.view).toEqual(fresh.view);
    expect(c.margin()).toEqual(fresh.margin);
    expect(drawn(el)).toEqual(fresh.pixels);
  },
);

test('a chart with no size is hidden as before: no layout to give, nothing to capture, its labels cleared and its moves finished', () => {
  fakeClock();
  const el = host();
  const morphed: number[] = [];
  const noted = (key: string): Mark => ({
    type: 'noted',
    key: 'n',
    color: RED,
    options: { key },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: ({ dpr }) => ({
      paint() {},
      morph: t => void morphed.push(t),
      labels: [{ x: 50 * dpr, y: 50 * dpr, text: key }],
      annotate,
    }),
  });
  let c!: Internals;
  const chart = plot(el, {
    ...frame,
    marks: [noted('a')],
    use: [animate({ duration: 600 }), x => ((c = x), { destroy() {} })],
  });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [noted('b')] });
  vi.advanceTimersByTime(150);
  expect(morphed.at(-1)).toBeLessThan(1);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['b']);
  chart.update({ width: 0 });
  expect((el.firstElementChild as HTMLElement).style.visibility).toBe('hidden');
  expect(morphed.at(-1)).toBe(1);
  expect(labelsOf(el)).toHaveLength(0);
  expect(c.laid()).toBe(false);
  expect(captures.get(el.firstElementChild as HTMLElement)!()).toBe(false);
});

test.each([
  {
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    next: { width: 0, margin: { top: 0, right: -10, bottom: 0, left: -10 } },
  },
  { margin: { top: 0, right: -10, bottom: 0, left: -10 }, next: { width: 0 } },
])(
  'a chart with no width is hidden however far its given side margins are below zero: %j',
  ({ margin, next }) => {
    const el = host();
    const chart = plot(el, { ...frame, margin, marks: [line({ x: [0, 10], y: [0, 1], color: RED })] });
    chart.update(next);
    const root = el.firstElementChild as HTMLElement;
    expect(root.style.visibility).toBe('hidden');
    expect(captures.get(root)!()).toBe(false);
  },
);

test.each([{ width: 0 }, { height: 0 }, { width: 0, height: 0 }])(
  'a chart that had a size and has none (%o) answers for its options as given: a second axis taken away, a window proposed',
  size => {
    const calls: unknown[] = [];
    const { chart, internals } = windowed({
      y2: { domain: [0, 100], label: '' },
      onViewChange: v => calls.push(v),
    });
    chart.update({ ...size, y2: undefined });
    expect(internals.view()).toEqual({ x: [0, 10], y: [0, 1] });
    expect(internals.domain()).toEqual({ x: [0, 10], y: [0, 1] });
    expect(internals.fit({})).toEqual({ x: [0, 10], y: [0, 1] });
    expect(internals.propose({ x: [2, 4] })).toBe(true);
    expect(calls).toEqual([{ x: [2, 4], y: [0, 1] }]);
    expect(internals.view().x).toEqual([2, 4]);
  },
);

test('a chart mounted into a host with no size lays out once, is hidden, and draws as a fresh chart once it has a size', async () => {
  const el = host();
  el.style.cssText = 'width:0;height:0';
  const { mark, seen } = watched(spread(40));
  let c!: Internals;
  plot(el, { ...unsized, margin: undefined, marks: [mark], use: [x => ((c = x), { destroy() {} })] });
  const root = el.firstElementChild as HTMLElement;
  expect(root.style.visibility).toBe('hidden');
  expect(seen.reach).toBeGreaterThan(0);
  el.style.cssText = 'width:300px;height:200px';
  await expect.poll(() => root.style.visibility).toBe('');
  const fresh = freshAt('width:300px;height:200px', spread(40));
  expect(seen.view).toEqual(fresh.view);
  expect(c.margin()).toEqual(fresh.margin);
  expect(drawn(el)).toEqual(fresh.pixels);
});

test('at a fractional pixel density the canvas is rounded, not truncated, to whole device pixels', () => {
  const was = devicePixelRatio;
  try {
    for (const [dpr, width] of [
      [0.9, 101],
      [1.1, 107],
    ] as const) {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      const el = host();
      const row = 50;
      const v = 1 - (row + 0.5) / (101 * dpr);
      plot(el, {
        ...frame,
        width,
        height: 101,
        marks: [line({ x: [0, 10], y: [v, v], curve: 'step', color: RED, width: 1 / dpr })],
      });
      const canvas = el.querySelector('canvas')!;
      expect(canvas.width).toBe(Math.round(width * dpr));
      expect(canvas.height).toBe(Math.round(101 * dpr));
      expect([...canvas.getContext('2d')!.getImageData(40, row - 1, 1, 3).data]).toEqual([
        0, 0, 0, 0, 255, 0, 0, 255, 0, 0, 0, 0,
      ]);
    }
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('update repaints after a resize that leaves the plot area unchanged', () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [flat(0.5)],
  });
  chart.update({ width: 120, margin: { top: 0, right: 20, bottom: 0, left: 0 } });
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
});

test('update prepares a mark again only when its options or the view change', () => {
  let prepares = 0;
  const mark = (color: string, type = 'counted', options: object = { color }): Mark => ({
    type,
    color,
    options,
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => (prepares++, { paint() {} }),
  });
  const chart = plot(host(), { ...frame, marks: [mark('red')] });
  expect(prepares).toBe(1);
  chart.update({ marks: [mark('red')] });
  chart.update({ dim: 0.5 });
  expect(prepares).toBe(1);
  chart.update({ marks: [mark('blue')] });
  expect(prepares).toBe(2);
  chart.update({ width: 200 });
  expect(prepares).toBe(3);
  chart.update({ marks: [mark('blue', 'other')] });
  expect(prepares).toBe(4);
  chart.update({ marks: [mark('blue', 'other', { a: undefined })] });
  chart.update({ marks: [mark('blue', 'other', { b: undefined })] });
  expect(prepares).toBe(6);
});

test('the nearest tooltip names the point under the pointer and hides away from it', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
    use: [tooltip({ mode: 'nearest', text: (label, x, y) => `${label} at ${x}, ${y}` })],
  });
  const root = hover(el, 55, 52);
  expect(root.innerText).toContain('A at 5, 0.5');
  hover(el, 10, 10);
  expect(root.innerText).not.toContain('A at 5, 0.5');
});

test('a tapped tooltip stays after the finger lifts, until the touch is cancelled, the page is tapped elsewhere or the chart updates', () => {
  const cases = [
    {
      marks: [dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' })],
      tip: tooltip({ mode: 'nearest', text: (label, x, y) => `${label} at ${x}, ${y}` }),
      at: [55, 52],
      text: 'A at 5, 0.5',
    },
    {
      marks: [line({ x: [0, 5], y: [0.2, 0.8], curve: 'step', color: RED, label: 'S' })],
      tip: tooltip({ mode: 'x', title: x => `x=${x.toFixed(0)}`, value: y => y.toFixed(1) }),
      at: [70, 50],
      text: 'x=7',
    },
  ];
  for (const { marks, tip, at, text } of cases) {
    const el = host();
    const chart = plot(el, { ...frame, marks, use: [tip] });
    const root = el.firstElementChild as HTMLElement;
    const box = root.getBoundingClientRect();
    const tap = () => touch(root, box.left + at[0]!, box.top + at[1]!);
    tap();
    expect(root.innerText).toContain(text);
    root.dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'touch' }));
    expect(root.innerText).not.toContain(text);
    tap();
    expect(root.innerText).toContain(text);
    chart.update({ dim: 0.5 });
    expect(root.innerText).not.toContain(text);
    tap();
    expect(root.innerText).toContain(text);
    const control = host();
    control.addEventListener('pointerdown', e => e.stopPropagation());
    control.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    expect(root.innerText).not.toContain(text);
    tap();
    expect(root.innerText).toContain(text);
    chart.update({ width: 200 });
    expect(root.innerText).not.toContain(text);
  }
});

test('a tapped x tooltip lets go of the line it focused when the y domain changes', () => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: [
      line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'aa' }),
      line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, label: 'bb' }),
    ],
    use: [
      hoverFocus(),
      tooltip({ mode: 'x', title: x => `x=${x.toFixed(0)}`, value: y => y.toFixed(1) }),
      c => ((internals = c), { destroy() {} }),
    ],
  });
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  touch(root, box.left + 30, box.top + internals.yPx(0.75));
  expect(pixel(el, 50, internals.yPx(0.25))[3]).toBeLessThan(100);
  chart.update({ y: { domain: [0, 2], label: '' } });
  expect(root.innerText).not.toContain('x=3');
  expect(pixel(el, 50, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
});

test('dots on WebGL land on the same pixels as on canvas, also after a resize', () => {
  const el = host();
  const n = 30_000;
  const chart = plot(el, {
    ...frame,
    marks: [
      dots({
        x: new Float64Array(n).fill(5),
        y: new Float64Array(n).fill(0.5),
        r: new Float64Array(n).fill(3),
        color: RED,
      }),
    ],
  });
  expect(el.querySelectorAll('canvas')).toHaveLength(2);
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);

  chart.update({ width: 200 });
  expect(pixel(el, 100, 50, 1)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 50, 1)[3]).toBe(0);
});

test('a flat series gets a domain with room around it', () => {
  expect(scale('nice', [5, 5])).toEqual({
    lo: 2.5,
    hi: 7.5,
    ticks: [2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5],
  });
});

test('a fixed domain that is empty spans one unit, and an end that is not finite takes the other end', () => {
  expect(scale([0, 0], [0, 0])).toMatchObject({ lo: 0, hi: 1 });
  expect(scale([5, 5], [5, 5])).toMatchObject({ lo: 5, hi: 6 });
  expect(scale([0, -Infinity], [0, -Infinity])).toMatchObject({ lo: 0, hi: 1 });
  expect(scale([3, 1], [3, 1])).toMatchObject({ lo: 3, hi: 1 });
  const { lo, hi } = scale([NaN, 5], [NaN, 5]);
  expect([Number.isFinite(lo), Number.isFinite(hi), hi - lo]).toEqual([true, true, 1]);
  for (const domain of [
    [1e300, 1e300],
    [Number.MAX_VALUE, Number.MAX_VALUE],
    [-Number.MAX_VALUE, NaN],
    [-Infinity, -Number.MAX_VALUE],
  ] as [number, number][]) {
    const { lo, hi } = scale(domain, domain);
    expect([Number.isFinite(lo), Number.isFinite(hi), lo !== hi], String(domain)).toEqual([true, true, true]);
  }
});

test('a chart on an empty or all-zero fixed domain shows zero to one and draws a bar of 0 on the baseline', () => {
  const rects = vi.spyOn(Path2D.prototype, 'rect');
  const dpr = devicePixelRatio;
  for (const y of [bare([0, 0]), { domain: [0, 0] as [number, number], label: '' }]) {
    rects.mockClear();
    const { internals } = windowed({ y, marks: [bar({ x1: [1], x2: [4], y: [0], color: RED })] });
    expect(internals.domain().y).toEqual([0, 1]);
    expect(internals.yPx(0)).toBe(100);
    expect(rects.mock.calls).toEqual([[10 * dpr, 100 * dpr, 30 * dpr, 0]]);
  }
  for (const domain of [
    [0, Math.max(...([] as number[]))],
    [NaN, 5],
  ] as [number, number][]) {
    const { internals } = windowed({ y: { domain, label: '' }, marks: [flat(0.5)] });
    expect(internals.domain().y.every(Number.isFinite), String(domain)).toBe(true);
    expect(internals.domain().y[1] - internals.domain().y[0], String(domain)).toBe(1);
  }
});

test('a domain from data keeps its padding, and log() takes a fixed empty domain', () => {
  expect(windowed({ y: bare() }).internals.domain().y).toEqual([0, 1]);
  expect(windowed({ y: bare(), marks: [flat(0.5)] }).internals.domain().y).toEqual([0.25, 0.75]);
  expect(scale('data', [5, 5])).toMatchObject({ lo: 2.5, hi: 7.5 });
  expect(() => windowed({ y: log({ label: '', domain: [10, 10] }), marks: [flat(0.5)] })).not.toThrow();
});

test('marks replaced while the chart is too small to draw appear when it grows back', () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [flat(0.55)] });
  chart.update({ width: 0, marks: [flat(0.25)] });
  chart.update({ width: 100 });
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 45)[3]).toBe(0);
});

test('every mark a chart has held is released once, also those replaced while it was too small to draw', () => {
  const released: string[] = [];
  const mark = (name: string): Mark => ({
    type: 'tracked',
    color: RED,
    options: { name },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint() {} }),
    release: () => released.push(name),
  });
  const chart = plot(host(), { ...frame, marks: [mark('a')] });
  chart.update({ width: 0, marks: [mark('b')] });
  chart.update({ marks: [mark('c')] });
  expect(released).toEqual(['a', 'b']);
  chart.destroy();
  expect(released).toEqual(['a', 'b', 'c']);
});

test('axis labels move with the domain even when the ticks stay the same', () => {
  const el = host();
  const chart = plot(el, { ...frame, width: 700, x: { domain: [0.1, 9.9], label: '' }, marks: [] });
  const left = () => [...el.querySelectorAll('div')].find(e => e.textContent === '2')!.style.left;
  const before = left();
  chart.update({ x: { domain: [0.2, 9.8], label: '' } });
  expect(left()).not.toBe(before);
});

test('focus dims the other groups and does not outlive its group or a dim of 1', () => {
  const el = host();
  const dot = (x: number, label: string) => dots({ x: [x], y: [0.55], r: [3], color: RED, label });
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: [dot(2, 'A'), dot(8, 'B')],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: label => label })],
  });
  const root = hover(el, 20, 45);
  expect(pixel(el, 20, 45)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 80, 45)[3]).toBeLessThan(100);

  chart.update({ marks: [dot(8, 'B')] });
  expect(pixel(el, 80, 45)).toEqual([255, 0, 0, 255]);
  expect(root.innerText).not.toContain('A');

  chart.update({ marks: [dot(2, 'A'), dot(8, 'B')] });
  hover(el, 20, 45);
  chart.update({ dim: 1 });
  root.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  chart.update({ dim: 0.3 });
  expect(pixel(el, 80, 45)).toEqual([255, 0, 0, 255]);
});

test('hovering a dot of the only group dims its other dots, and leaves the ungrouped marks', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [
      dots({ x: [2, 6], y: [0.55, 0.55], r: [3, 3], color: RED, label: 'A' }),
      line({ x: [0, 10], y: [0.2, 0.2], color: RED }),
    ],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: label => label })],
  });
  const before = pixel(el, 80, 80)[3]!;
  hover(el, 20, 45);
  expect(pixel(el, 20, 45)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 60, 45)[3]).toBe(77);
  expect(pixel(el, 80, 80)[3]).toBe(before);
});

test('focused draws its series on top at full strength and the others at dim, by group or by label', () => {
  for (const id of ['group', 'label'] as const) {
    const el = host();
    const chart = plot(el, { ...frame, dim: 0.3, focused: 'A', marks: seriesAB(id) });
    expect([pixel(el, 20, 45), pixel(el, 50, 45)], id).toEqual([RED_PIXEL, RED_PIXEL]);
    expect(pixel(el, 80, 45)[3], id).toBe(77);
    for (const focused of [null, undefined, 'C', '']) {
      chart.update({ focused });
      expect([pixel(el, 20, 45), pixel(el, 80, 45), pixel(el, 50, 45)], String(focused)).toEqual([
        RED_PIXEL,
        BLUE_PIXEL,
        BLUE_PIXEL,
      ]);
    }
    chart.update({ focused: 'B' });
    expect(pixel(el, 20, 45)[3]).toBe(77);
    expect([pixel(el, 80, 45), pixel(el, 50, 45)]).toEqual([BLUE_PIXEL, BLUE_PIXEL]);
    chart.update({ hidden: ['B'] });
    expect(pixel(el, 20, 45)).toEqual(RED_PIXEL);
    chart.update({ hidden: [], focused: 'A', dim: 1 });
    expect([pixel(el, 20, 45), pixel(el, 80, 45), pixel(el, 50, 45)]).toEqual([
      RED_PIXEL,
      BLUE_PIXEL,
      BLUE_PIXEL,
    ]);
  }
});

test('focused draws its series on top at full strength on the WebGL layer too', () => {
  const el = host();
  const chart = plot(el, { ...frame, dim: 0.3, focused: 'A', marks: seriesAB('label', 10_000) });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  expect([pixel(el, 20, 45, 1), pixel(el, 50, 45, 1)]).toEqual([RED_PIXEL, RED_PIXEL]);
  expect(pixel(el, 80, 45, 1)[3]).toBeLessThan(100);
  chart.update({ focused: null });
  expect([pixel(el, 20, 45, 1), pixel(el, 80, 45, 1), pixel(el, 50, 45, 1)]).toEqual([
    RED_PIXEL,
    BLUE_PIXEL,
    BLUE_PIXEL,
  ]);
});

test('of two marks with only a label under the pointer, the focused one answers though listed lower', () => {
  const { chart, internals } = windowed({ dim: 0.3, focused: 'A', marks: seriesAB('label') });
  expect(internals.hit(50, 45, 20)?.mark.label).toBe('A');
  chart.update({ focused: null });
  expect(internals.hit(50, 45, 20)?.mark.label).toBe('B');
});

test('the pointer or a legend entry on another series lights it instead, and focused shows again once it leaves', () => {
  for (const by of ['pointer', 'legend'] as const) {
    const { el, internals } = windowed({
      height: 140,
      dim: 0.3,
      focused: 'A',
      marks: seriesAB('both'),
      use:
        by === 'pointer'
          ? [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: label => label })]
          : [legend({ toggle: false })],
    });
    const [y, a, b] = [internals.yPx(0.55), internals.xPx(2), internals.xPx(8)];
    const lit = () => [pixel(el, a, y)[3], pixel(el, b, y)[3]];
    expect(lit(), by).toEqual([255, 77]);
    const entry = entriesOf(el)[1]!;
    if (by === 'legend') entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    else hover(el, b, y);
    expect(lit(), by).toEqual([77, 255]);
    if (by === 'legend') hover(el, a, y);
    else el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    expect(lit(), by).toEqual([255, 77]);
  }
});

test('an x tooltip on marks with a label and no group dims nothing, as without focused', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: seriesAB('label'),
    use: [hoverFocus(), tooltip({ mode: 'x', title: String, value: String })],
  });
  hover(el, 65, 45);
  expect([pixel(el, 20, 45), pixel(el, 80, 45)]).toEqual([RED_PIXEL, BLUE_PIXEL]);
});

test('an update of focused alone keeps a tip held by a tap and a shown brush', async () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: seriesAB('group'),
    use: [tooltip({ mode: 'nearest', text: (_, x) => `${x} held` })],
  });
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  touch(root, box.left + 20, box.top + 45);
  chart.update({ focused: 'B' });
  expect(root.innerText).toContain('2 held');

  const made = brushed({ dim: 0.3, marks: seriesAB('group') });
  drag(made.el, [30, 50], [70, 50]);
  made.onSelect.mockClear();
  made.chart.update({ focused: 'B' });
  await nextFrame();
  expect(made.onSelect).not.toHaveBeenCalled();
  expect(made.shade()).not.toBe(null);
});

test('a selection beside focused keeps its rows at full strength', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.3,
    focused: 'A',
    selected: [{ id: 'B', rows: [0] }],
    marks: seriesAB('group'),
  });
  expect([pixel(el, 20, 45), pixel(el, 80, 45)]).toEqual([RED_PIXEL, BLUE_PIXEL]);
});

test('toBlob exports focused, the other series dimmed', async () => {
  const el = host();
  const chart = plot(el, { ...frame, dim: 0.3, focused: 'A', marks: seriesAB('group') });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  expect([png.at(20, 45), png.at(50, 45)]).toEqual([RED_PIXEL, RED_PIXEL]);
  const [r, g, b] = png.at(80, 45);
  expect([r! > 150, g! > 150, b]).toEqual([true, true, 255]);
});

test('with an x tooltip a bar under the pointer is focused, as a line near it is', () => {
  const el = host();
  plot(el, {
    ...frame,
    grid: false,
    dim: 0.3,
    marks: [
      bar({ x1: [1], x2: [4], y: [0.8], color: BLUE, label: 'Bars' }),
      line({ x: [0, 10], y: [0.9, 0.9], color: RED, label: 'Line' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: () => 'at', value: String })],
  });
  hover(el, 25, 60);
  expect(pixel(el, 25, 60)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 80, 10)[3]).toBeLessThan(100);
});

test('the x tooltip calls the methods of a class instance on it', () => {
  class Tip {
    mode = 'x' as const;
    unit = 'u';
    title(x: number) {
      return `x=${x.toFixed(0)}${this.unit}`;
    }
    value(y: number) {
      return `${y.toFixed(1)}${this.unit}`;
    }
    snap() {
      return 5;
    }
  }
  const el = host();
  plot(el, {
    ...frame,
    marks: [line({ x: [0, 5], y: [0.2, 0.8], curve: 'step', color: RED, label: 'S' })],
    use: [tooltip(new Tip())],
  });
  const root = hover(el, 70, 50);
  expect(root.innerText).toContain('x=5u');
  expect(tipLines(el)).toContain('S: 0.8u');
});

test('the x tooltip lists the sample of each line at the pointer', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [line({ x: [0, 5], y: [0.2, 0.8], curve: 'step', color: RED, label: 'S' })],
    use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(0)}`, value: y => y.toFixed(1) })],
  });
  const root = hover(el, 70, 50);
  expect(root.innerText).toContain('x=7');
  expect(tipLines(el)).toContain('S: 0.8');
  root.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  expect(root.innerText).not.toContain('x=7');
});

test("tooltip() and table() leave out an app's interval, an easy chart's option they do not take", () => {
  const el = host();
  const tip = {
    mode: 'x',
    title: (x: number) => `x=${x}`,
    value: (y: number) => y.toFixed(1),
    interval: { to: ' to ' },
  } as never;
  plot(el, { ...frame, marks: ab(), use: [tooltip(tip), table(tip)] });
  hover(el, 70, 50);
  expect(tipLines(el)).toEqual(['x=7', 'a: 0.6', 'b: 0.3']);
  viewData(el).click();
  expect(dataOf(el)!.head).toEqual(['', 'a', 'b']);
});

test('a mode-x tooltip reads snap on every hover, so one removed or added after mount applies', () => {
  const el = host();
  const tip: Parameters<typeof tooltip>[0] & { mode: 'x' } = {
    mode: 'x',
    title: x => `x=${x.toFixed(0)}`,
    value: y => y.toFixed(1),
    snap: () => 2,
  };
  plot(el, {
    ...frame,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'S' })],
    use: [tooltip(tip)],
  });
  expect(hover(el, 70, 50).innerText).toContain('x=2');
  delete tip.snap;
  expect(hover(el, 60, 50).innerText).toContain('x=6');
  tip.snap = () => 4;
  expect(hover(el, 30, 50).innerText).toContain('x=4');
});

test('a dots mark shared by two WebGL charts survives the destruction of one', () => {
  const mark = pile(30_000);
  const first = plot(host(), { ...frame, marks: [mark] });
  const el = host();
  const second = plot(el, { ...frame, marks: [mark] });
  first.destroy();
  second.update({ dim: 0.5 });
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
});

test('a chart whose WebGL context is lost draws its marks on the canvas', async () => {
  const el = host();
  plot(el, { ...frame, marks: [pile(30_000)] });
  const { layer, lost, lose } = losing(el);
  expect(pixel(el, 50, 50)).not.toEqual([255, 0, 0, 255]);
  lose();
  await lost;
  expect(layer.style.display).toBe('none');
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
});

test('a lost WebGL context releases only the marks that were on it, each once', async () => {
  const released: string[] = [];
  const kept: Mark = {
    type: 'kept',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint() {} }),
    release: () => released.push('kept'),
  };
  const piled = pile(30_000);
  const free = piled.release!.bind(piled);
  piled.release = layer => (released.push('piled'), free(layer));
  const el = host();
  const chart = plot(el, { ...frame, marks: [piled, kept] });
  const { lost, lose } = losing(el);
  lose();
  await lost;
  expect(released).toEqual(['piled']);
  chart.destroy();
  expect(released).toEqual(['piled', 'piled', 'kept']);
});

test('a lost WebGL context releases the marks that hold buffers on it, also when they are not drawn there', async () => {
  for (const hidden of [true, false]) {
    const released: string[] = [];
    const piled = pile(30_000);
    const free = piled.release!.bind(piled);
    piled.release = layer => (released.push(layer ? 'layer' : 'none'), free(layer));
    const el = host();
    const chart = plot(el, { ...frame, marks: [piled] });
    const { lost, lose } = losing(el);
    if (hidden) chart.update({ width: 0 });
    lose();
    if (!hidden) chart.update({ marks: [] });
    await lost;
    expect(released).toEqual(['layer']);
  }
});

test('a paint after a WebGL context is lost and before the event arrives draws on the canvas', async () => {
  for (const [change, x] of [
    [{ dim: 0.5 }, 50],
    [{ width: 120 }, 60],
  ] as const) {
    const el = host();
    const chart = plot(el, { ...frame, marks: [pile(30_000)] });
    const { lost, lose } = losing(el);
    lose();
    chart.update(change);
    expect(pixel(el, x, 50)).toEqual([255, 0, 0, 255]);
    await lost;
    expect(pixel(el, x, 50)).toEqual([255, 0, 0, 255]);
  }
});

test('a destroyed chart does not repaint when destroy() loses its WebGL context', async () => {
  let paints = 0;
  const counted: Mark = {
    type: 'counted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint: () => paints++ }),
  };
  const el = host();
  const chart = plot(el, { ...frame, marks: [pile(30_000), counted] });
  const { lost } = losing(el);
  paints = 0;
  chart.destroy();
  await lost;
  expect(paints).toBe(0);
});

/** A WebGL dots mark whose layer is made by `wrap` from the usual one, and whose GPU prepare rejects a lost context. */
function wrapped(wrap: (layer: GlLayer) => GlLayer, base = pile(30_000)): Mark {
  const gl = base.gl!;
  return {
    ...base,
    gl: {
      ...gl,
      layer: canvas => wrap(gl.layer(canvas)!),
      prepare: (view, layer) => {
        if (layer.gl.isContextLost()) throw new Error('prepared on a lost context');
        return gl.prepare(view, layer);
      },
    },
  };
}

test('a chart whose WebGL layer comes with its context lost draws its marks on the canvas', () => {
  const el = host();
  const mark = wrapped(layer => {
    layer.gl.getExtension('WEBGL_lose_context')!.loseContext();
    return layer;
  });
  plot(el, { ...frame, marks: [mark] });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('none');
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
});

test('a WebGL layer whose context is lost is destroyed once', async () => {
  let destroyed = 0;
  const mark = wrapped(layer => ({
    ...layer,
    destroy() {
      destroyed++;
      layer.destroy();
    },
  }));
  const el = host();
  const chart = plot(el, { ...frame, marks: [mark] });
  const { lost, lose } = losing(el);
  lose();
  await lost;
  chart.destroy();
  expect(destroyed).toBe(1);
});

test('every one of many WebGL charts shows its marks, and charts destroyed make room for as many new ones', async ({
  skip,
}) => {
  const task = () => new Promise(resolve => setTimeout(resolve));
  const make = (onLost: () => void) => {
    const el = host();
    const dot = pile(1);
    const chart = plot(el, { ...frame, marks: [{ ...dot, gl: { ...dot.gl!, from: 1 } }] });
    const layer = el.querySelectorAll('canvas')[1]!;
    layer.addEventListener('webglcontextlost', onLost);
    return { el, chart, layer };
  };
  let lost = 0;
  const charts: ReturnType<typeof make>[] = [];
  while (!lost && charts.length < 40) {
    charts.push(make(() => lost++));
    await task();
  }
  if (!lost) {
    for (const { chart } of charts) chart.destroy();
    skip(
      'no WebGL context was lost after 40 charts, so the limit was not reached; the context-lost tests above cover the fallback',
    );
  }
  for (const { el, chart } of charts) {
    const layer = el.querySelectorAll('canvas')[1]!;
    if (layer.style.display === 'none') {
      expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
      continue;
    }
    chart.update({ dim: 0.5 });
    expect(pixel(el, 50, 50, layer.style.display === 'none' ? 0 : 1)).toEqual([255, 0, 0, 255]);
  }

  const fitted = charts.length - lost;
  for (const { chart } of charts) chart.destroy();
  for (const { layer } of charts) expect(layer.getContext('webgl2')!.isContextLost()).toBe(true);
  let lostAgain = 0;
  const again: ReturnType<typeof make>[] = [];
  while (again.length < fitted) {
    again.push(make(() => lostAgain++));
    await task();
  }
  expect(lostAgain).toBe(0);
  for (const { layer } of again) {
    expect(layer.style.display).toBe('');
    expect(layer.getContext('webgl2')!.isContextLost()).toBe(false);
  }
  for (const { chart } of again) chart.destroy();
});

test('WebGL dots honour a colour with alpha', () => {
  const el = host();
  const n = 30_000;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  x[0] = 5;
  y[0] = 0.5;
  plot(el, {
    ...frame,
    marks: [dots({ x, y, r: new Float64Array(n).fill(3), color: 'rgba(255, 0, 0, 0.5)' })],
  });
  const [red, , , alpha] = pixel(el, 50, 50, 1);
  expect(red).toBeGreaterThan(250);
  expect(alpha).toBeGreaterThan(120);
  expect(alpha).toBeLessThan(136);

  const other = host();
  plot(other, { ...frame, marks: [pile(30_000, 'color(srgb 1 0 0)')] });
  expect(pixel(other, 50, 50, 1)).toEqual([255, 0, 0, 255]);
});

test('WebGL dots with a missing first y still draw the later points', () => {
  const el = host();
  const n = 30_000;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  y[0] = NaN;
  [x[1], y[1]] = [5, 0.5];
  plot(el, { ...frame, marks: [dots({ x, y, r: new Float64Array(n).fill(3), color: RED })] });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
});

test.each([
  ['on the canvas', 3],
  ['on WebGL', 30_000],
])(
  'dots %s with a NaN radius draw the others, and with every radius NaN draw none and leave the clip',
  (_, n) => {
    const layer = n > 3 ? 1 : 0;
    const el = host();
    const [x, y, r] = [
      new Float64Array(n).fill(2),
      new Float64Array(n).fill(0.5),
      new Float64Array(n).fill(NaN),
    ];
    [x[0], r[0]] = [5, 3];
    plot(el, { ...frame, marks: [dots({ x, y, r, color: RED })] });
    expect(el.querySelectorAll('canvas')[layer]!.style.display).toBe('');
    expect(pixel(el, 50, 50, layer)).toEqual([255, 0, 0, 255]);
    expect(pixel(el, 20, 50, layer)).not.toEqual([255, 0, 0, 255]);

    const none = host();
    const marks = [dots({ x, y, r: new Float64Array(n).fill(NaN), color: RED }), flat(0.25)];
    const hidden = (domain: Span) => ({ domain, label: '', hidden: true });
    plot(none, { width: 100, height: 100, compact: true, x: hidden([0, 10]), y: hidden([0, 1]), marks });
    expect(pixel(none, 50, 50, layer)).not.toEqual([255, 0, 0, 255]);
    expect(pixel(none, 20, 50, layer)).not.toEqual([255, 0, 0, 255]);
    expect(pixel(none, 50, 75)).toEqual([255, 0, 0, 255]);
  },
);

test('WebGL dots give the GPU no size for a radius that is NaN, infinite or negative', () => {
  const n = 30_000;
  const r = new Float64Array(n).fill(3);
  r.set([NaN, Infinity, -1, 0]);
  const sizes: number[][] = [];
  const mark = wrapped(
    layer => {
      const send = layer.gl.bufferData.bind(layer.gl) as (...a: unknown[]) => void;
      vi.spyOn(layer.gl, 'bufferData').mockImplementation((...a: unknown[]) => {
        const data = a[1] as Float32Array;
        sizes.push([2, 5, 8, 11, 14].map(i => data[i]!));
        send(...a);
      });
      return layer;
    },
    dots({ x: new Float64Array(n).fill(5), y: new Float64Array(n).fill(0.5), r, color: RED }),
  );
  const el = host();
  plot(el, { ...frame, marks: [mark] });
  expect(sizes).toEqual([[0, 0, 0, 0, 3]]);
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
});

test('dots move between canvas and WebGL as their number crosses the threshold', () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [pile(30_000)] });
  const glCanvas = el.querySelectorAll('canvas')[1]!;
  chart.update({ marks: [pile(1)] });
  expect(glCanvas.style.display).toBe('none');
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  chart.update({ marks: [pile(30_000)] });
  expect(glCanvas.style.display).toBe('');
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 48)[3]).toBe(0);
});

test('WebGL dots under a window magnified 1000 times are drawn where they belong', () => {
  const el = host();
  const { mark, at } = magnified();
  plot(el, { ...frame, y: bare([0, 1]), view: at(1000), marks: [mark] });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 46, 50, 1)[3]).toBe(0);
  expect(pixel(el, 54, 50, 1)[3]).toBe(0);
  expect(pixel(el, 50, 46, 1)[3]).toBe(0);
  expect(pixel(el, 50, 54, 1)[3]).toBe(0);
});

test('dots under a window magnified 100,000 times leave WebGL for the canvas, and come back without a release', () => {
  const el = host();
  const { mark, at } = magnified();
  let released = 0;
  const free = mark.release!.bind(mark);
  mark.release = layer => (released++, free(layer));
  const chart = plot(el, { ...frame, y: bare([0, 1]), view: at(1000), marks: [mark] });
  const glCanvas = el.querySelectorAll('canvas')[1]!;
  chart.update({ view: at(100_000) });
  expect(glCanvas.style.display).toBe('none');
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 46, 50)[3]).toBe(0);
  expect(pixel(el, 54, 50)[3]).toBe(0);
  expect(pixel(el, 50, 46)[3]).toBe(0);
  expect(pixel(el, 50, 54)[3]).toBe(0);
  chart.update({ view: at(1000) });
  expect(glCanvas.style.display).toBe('');
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
  expect(released).toBe(0);
});

test('a mark with another WebGL layer than the chart uses stays on canvas', () => {
  const calls: string[] = [];
  const other: Mark = {
    type: 'other',
    color: RED,
    options: {},
    points: 30_000,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => (calls.push('canvas'), { paint() {} }),
    gl: { webgl, layer: () => null, prepare: () => (calls.push('gl'), { paint() {} }) },
  };
  plot(host(), { ...frame, marks: [pile(30_000), other] });
  expect(calls).toEqual(['canvas']);

  const el = host();
  plot(el, { ...frame, marks: [pile(1), other] });
  expect(el.querySelectorAll('canvas')).toHaveLength(1);
});

test('the WebGL coordinator and its factory come from the first gl mark until a layer is asked for, then stay', () => {
  const calls: string[] = [];
  const other = (name: string, made: (canvas: HTMLCanvasElement) => GlLayer | null): Mark => {
    const base = pile(30_000);
    return {
      ...base,
      prepare: v => (calls.push(name + ' canvas'), base.prepare(v)),
      gl: {
        ...base.gl!,
        webgl(...a) {
          calls.push(name + ' webgl');
          return webgl.apply(this, a);
        },
        layer: canvas => (calls.push(name + ' layer'), made(canvas)),
      },
    };
  };

  const el = host();
  const chart = plot(el, { ...frame, marks: [pile(1)] });
  chart.update({ marks: [other('b', glLayer)] });
  expect(calls).toEqual(['b webgl', 'b layer']);
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
  chart.update({ marks: [other('c', glLayer)] });
  expect(calls).toEqual(['b webgl', 'b layer', 'c canvas']);

  calls.length = 0;
  const nulled = plot(host(), { ...frame, marks: [other('a', () => null)] });
  nulled.update({ marks: [other('b', glLayer)] });
  expect(calls).toEqual(['a webgl', 'a layer', 'a canvas', 'b canvas']);
});

test('a WebGL layer whose factory gives null is asked once, and its marks draw on the canvas through updates', () => {
  let asked = 0;
  const base = pile(30_000);
  const mark: Mark = { ...base, gl: { ...base.gl!, layer: () => (asked++, null) } };
  const el = host();
  const chart = plot(el, { ...frame, marks: [mark] });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('none');
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  chart.update({ marks: [{ ...mark }] });
  chart.update({ width: 120 });
  expect(asked).toBe(1);
  expect(pixel(el, 60, 50)).toEqual([255, 0, 0, 255]);
});

test('a WebGL context lost and then restored leaves the marks on the canvas, and no layer is made again', async () => {
  let made = 0;
  const mark = wrapped(layer => (made++, layer));
  const el = host();
  const chart = plot(el, { ...frame, marks: [mark] });
  const { layer, lost, lose } = losing(el);
  const context = layer.getContext('webgl2')!;
  const ext = context.getExtension('WEBGL_lose_context')!;
  // Without preventDefault on the loss, restoreContext() does nothing.
  layer.addEventListener('webglcontextlost', e => e.preventDefault(), { once: true });
  const restored = new Promise(resolve =>
    layer.addEventListener('webglcontextrestored', resolve, { once: true }),
  );
  lose();
  await lost;
  // The loss is cancelled only once its dispatch ends, after the microtasks that `await lost` resumes in.
  await new Promise(resolve => setTimeout(resolve));
  ext.restoreContext();
  await restored;
  expect(context.isContextLost()).toBe(false);
  chart.update({ marks: [{ ...mark }] });
  chart.update({ width: 120 });
  expect(made).toBe(1);
  expect(layer.style.display).toBe('none');
  expect(el.querySelectorAll('canvas')).toHaveLength(2);
  expect(pixel(el, 60, 50)).toEqual([255, 0, 0, 255]);
});

test('a WebGL mark listed twice goes where its first listing puts it, under a canvas mark or on the layer', () => {
  const base = pile(30_000, BLUE);
  const under: Mark = { ...base, gl: { ...base.gl!, under: true } };
  const el = host();
  plot(el, { ...frame, marks: [under, flat(0.5), under] });
  expect(el.querySelectorAll('canvas')).toHaveLength(1);
  expect(pixel(el, 50, 50)).toEqual(BLUE_PIXEL);

  const on = host();
  plot(on, { ...frame, marks: [flat(0.5), under, under] });
  expect(on.querySelectorAll('canvas')[1]!.style.display).toBe('');
  expect(pixel(on, 50, 50, 1)).toEqual(BLUE_PIXEL);

  const none = host();
  plot(none, { ...frame, marks: [flat(0.5)] });
  expect(none.querySelectorAll('canvas')).toHaveLength(1);
});

test('a mark on the WebGL layer answers a hit before a canvas mark listed after it, as it is drawn over it', () => {
  let internals!: Internals;
  const n = 30_000;
  const el = host();
  const fill = new Float64Array(n);
  plot(el, {
    ...frame,
    marks: [
      dots({
        x: fill.map(() => 5),
        y: fill.map(() => 0.5),
        r: fill.map(() => 3),
        color: RED,
        label: 'layer',
      }),
      {
        type: 'everywhere',
        label: 'canvas',
        color: BLUE,
        options: {},
        points: 1,
        channels: { x: [], y: [] },
        places: [],
        prepare: () => ({ paint() {}, hit: (x, y) => ({ x, y, distance: 0, inside: true }) }),
      },
    ],
    use: [c => ((internals = c), { destroy() {} })],
  });
  expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
  expect(pixel(el, 50, 50, 1)).toEqual([255, 0, 0, 255]);
  expect(internals.hit(50, 50, 20)?.mark.label).toBe('layer');
  expect(internals.hit(20, 50, 20)?.mark.label).toBe('canvas');
});

test('a mark with gl but no gl.webgl, as written for 0.12, throws naming it, at mount and in update() before it changes the chart', () => {
  const old = (n: number, label?: string) => {
    const base = pile(n);
    return { ...base, label, gl: { layer: base.gl!.layer, prepare: base.gl!.prepare } } as never as Mark;
  };
  for (const n of [1, 30_000]) {
    expect(() => plot(host(), { ...frame, marks: [old(n)] })).toThrow('Mark.gl needs webgl');
    const el = host();
    const chart = plot(el, { ...frame, marks: [flat(0.5)] });
    expect(() => chart.update({ marks: [old(n)] })).toThrow('Mark.gl needs webgl');
    chart.update({ y: { domain: [0, 2], label: '' } });
    expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
    chart.update({ marks: [flat(1.8)] });
    expect([pixel(el, 50, 10), pixel(el, 50, 75)]).toEqual([
      [255, 0, 0, 255],
      [0, 0, 0, 0],
    ]);
    let internals!: Internals;
    const hidden = plot(host(), {
      ...frame,
      hidden: ['old'],
      marks: [flat(0.5), old(n, 'old')],
      use: [c => ((internals = c), { destroy() {} })],
    });
    expect(() => internals.hide([])).toThrow('Mark.gl needs webgl');
    expect(internals.hidden()).toEqual(['old']);
    expect(() => hidden.update({ hidden: [] })).toThrow('Mark.gl needs webgl');
    expect(() => hidden.update({ y: { domain: [0, 2], label: '' } })).not.toThrow();
    expect(() => hidden.update({ hidden: undefined })).toThrow('Mark.gl needs webgl');
  }
});

test('a mark whose lay() returns a gl mark without gl.webgl throws naming it, at mount, in update() and on showing it, and a valid update() draws after', () => {
  const old = (n: number) => {
    const base = pile(n);
    return { ...base, gl: { layer: base.gl!.layer, prepare: base.gl!.prepare } } as never as Mark;
  };
  const custom = (n: number, label: string): Mark => ({
    ...flat(1.8),
    label,
    arrange: { key: 'k', arranger, lay: members => members.map(() => old(n)) },
  });
  for (const n of [1, 30_000]) {
    expect(() => plot(host(), { ...frame, marks: [custom(n, 'A')] })).toThrow('Mark.gl needs webgl');
    const el = host();
    const chart = plot(el, { ...frame, marks: [flat(0.5)] });
    expect(() => chart.update({ marks: [custom(n, 'A')] })).toThrow('Mark.gl needs webgl');
    chart.update({ y: { domain: [0, 2], label: '' }, marks: [flat(1.8)] });
    expect([pixel(el, 50, 10), pixel(el, 50, 75)]).toEqual([
      [255, 0, 0, 255],
      [0, 0, 0, 0],
    ]);
    let internals!: Internals;
    const hidden = plot(host(), {
      ...frame,
      hidden: ['A'],
      marks: [flat(0.5), custom(n, 'A')],
      use: [c => ((internals = c), { destroy() {} })],
    });
    expect(() => internals.hide([])).toThrow('Mark.gl needs webgl');
    expect(() => hidden.update({ hidden: ['A'] })).not.toThrow();
    expect(() => hidden.update({ hidden: [] })).toThrow('Mark.gl needs webgl');
  }
});

test('a point outside the plot area is not offered by the nearest tooltip', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [dots({ x: [-0.5], y: [0.55], r: [3], color: RED, label: 'Out' })],
    use: [tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(hover(el, 5, 45).innerText).not.toContain('Out');
});

test('with dim at 1 a focused group is not drawn over the marks after it', () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [
      line({ x: [0, 10], y: [0.55, 0.55], curve: 'step', color: RED, width: 4, label: 'first' }),
      line({ x: [0, 10], y: [0.55, 0.55], curve: 'step', color: '#0000ff', width: 4, label: 'second' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: String, value: String })],
  });
  hover(el, 50, 45);
  chart.update({ width: 120 });
  expect(pixel(el, 50, 45)).toEqual([0, 0, 255, 255]);
});

test('the tooltip follows the pointer when an update moves the chart under it', () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    marks: [flat(0.5)],
    use: [hoverOf({ mode: 'x', title: String, value: String })],
  });
  const root = hover(el, 70, 50);
  const cross = [...root.querySelectorAll('div')].find(e => e.style.borderLeftStyle === 'dashed')!;
  expect(cross.style.left).toBe('70px');
  el.style.marginLeft = '20px';
  chart.update({ dim: 0.9 });
  expect(cross.style.left).toBe('50px');
});

test('a mark listed twice is released once', () => {
  let released = 0;
  const mark: Mark = {
    type: 'twice',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint() {} }),
    release: () => released++,
  };
  plot(host(), { ...frame, marks: [mark, mark] }).destroy();
  expect(released).toBe(1);
});

test('a chart too small to draw paints nothing when a feature changes the focus', () => {
  let paints = 0;
  let internals!: Internals;
  const mark = (name: string): Mark => ({
    type: 'painted',
    color: RED,
    group: name,
    options: { name },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint: () => paints++ }),
  });
  const chart = plot(host(), {
    ...frame,
    dim: 0.3,
    marks: [mark('a')],
    use: [chart => ((internals = chart), { destroy() {} })],
  });
  chart.update({ width: 0, marks: [mark('b')] });
  paints = 0;
  internals.focus('b');
  expect(paints).toBe(0);
});

test('a line is straight between its points unless it is a step', () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [line({ x: [0, 10], y: [0, 1], color: RED, width: 4 })] });
  expect(pixel(el, 50, 50)).toEqual([255, 0, 0, 255]);
  chart.update({ marks: [line({ x: [0, 10], y: [0, 1], curve: 'step', color: RED, width: 4 })] });
  expect(pixel(el, 50, 50)).not.toEqual([255, 0, 0, 255]);
});

test('a straight line keeps a spike that falls inside one pixel column', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [line({ x: [0, 5, 5.001, 5.002, 10], y: [0.55, 0.55, 0.9, 0.55, 0.55], color: RED, width: 4 })],
  });
  expect(pixel(el, 50, 15)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 40, 15)[3]).toBe(0);
});

test('an explicit area keeps its edge cut to the plot at the end of its domain, as on 0.18', () => {
  const el = host();
  plot(el, {
    ...frame,
    margin: { ...frame.margin, top: 10 },
    marks: [area({ x: [0, 10], y: [1, 1], color: '#0000ff', stroke: RED, strokeWidth: 2 })],
  });
  const c = el.querySelector('canvas')!;
  const d = c.getContext('2d')!.getImageData(Math.round(50 * devicePixelRatio), 0, 1, c.height).data;
  const red = Array.from({ length: c.height }, (_, i) => d.subarray(i * 4, i * 4 + 4).join()).filter(
    p => p === '255,0,0,255',
  );
  expect(red.length / devicePixelRatio).toBe(1);
});

test('a straight line is interpolated between its samples and has no value outside them', () => {
  const mark = line({ x: [1, 3], y: [10, 30], color: RED });
  expect(mark.sampleAtX!(2)).toBe(20);
  expect(mark.sampleAtX!(3)).toBe(30);
  expect(mark.sampleAtX!(0.5)).toBeUndefined();
  expect(mark.sampleAtX!(3.5)).toBeUndefined();
});

test('an area fills from zero to y, or between y1 and y2 along straight edges', () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [area({ x: [0, 10], y: [0.5, 0.5], color: RED })] });
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 25)[3]).toBe(0);

  chart.update({ marks: [area({ x: [0, 10], y1: [0, 0.5], y2: [0.5, 1], color: RED })] });
  expect(pixel(el, 50, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 12)[3]).toBe(0);
  expect(pixel(el, 50, 88)[3]).toBe(0);
});

test('a bar covers its bounds in either order and nothing else', () => {
  const el = host();
  plot(el, {
    ...frame,
    y: { domain: [-1, 1], label: '' },
    marks: [bar({ x1: [2, 6], x2: [4, 8], y1: [0, 0], y2: [0.5, -0.5], color: RED })],
  });
  expect(pixel(el, 30, 35)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 30, 65)[3]).toBe(0);
  expect(pixel(el, 70, 65)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 70, 35)[3]).toBe(0);
  expect(pixel(el, 50, 35)[3]).toBe(0);
});

test('the nearest tooltip finds a bar under the pointer or within 20 px of it, and a dot on the bar wins over it', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      bar({ x1: [2], x2: [8], y1: [0], y2: [0.8], color: RED, label: 'bar' }),
      dots({ x: [5], y: [0.45], r: [3], color: '#0000ff', label: 'dot' }),
    ],
    use: [tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(hover(el, 30, 75).innerText).toContain('bar');
  expect(hover(el, 52, 57).innerText).toContain('dot');
  expect(hover(el, 90, 75).innerText).toContain('bar');
});

test("a 'data' domain keeps the exact extent and ticks inside it", () => {
  expect(scale('data', [3, 97])).toEqual({ lo: 3, hi: 97, ticks: [10, 20, 30, 40, 50, 60, 70, 80, 90] });
});

test('time ticks fall on calendar boundaries and name the day at midnight', () => {
  const axis = time({ label: '' });
  const hours = axis.scale!(axis, () => [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)]);
  expect(hours.ticks.map(t => t.label)).toEqual([
    'Jan 1',
    '03:00',
    '06:00',
    '09:00',
    '12:00',
    '15:00',
    '18:00',
    '21:00',
    'Jan 2',
  ]);

  const months = axis.scale!(axis, () => [Date.UTC(2025, 10, 15), Date.UTC(2026, 3, 15)]);
  expect(months.ticks.map(t => t.label)).toEqual(['Dec', '2026', 'Feb', 'Mar', 'Apr']);
  expect(months.ticks.map(t => t.value)).toEqual([11, 12, 13, 14, 15].map(m => Date.UTC(2025, m, 1)));

  const years = axis.scale!(axis, () => [Date.UTC(2023, 5, 1), Date.UTC(2029, 5, 1)]);
  expect(years.ticks.map(t => t.label)).toEqual(['2024', '2025', '2026', '2027', '2028', '2029']);
  expect(years.ticks.map(t => t.value)).toEqual(
    [2024, 2025, 2026, 2027, 2028, 2029].map(y => Date.UTC(y, 0, 1)),
  );

  const leap = axis.scale!(axis, () => [Date.UTC(2024, 1, 20), Date.UTC(2024, 2, 5)]);
  expect(leap.ticks.map(t => t.label)).toEqual([
    'Feb 21',
    'Feb 23',
    'Feb 25',
    'Feb 27',
    'Mar 1',
    'Mar 3',
    'Mar 5',
  ]);

  const early = new Date(0);
  early.setUTCFullYear(50, 0, 1);
  early.setUTCDate(15);
  const year50 = axis.scale!(axis, () => [early.getTime(), early.getTime() + 90 * 864e5]);
  expect(year50.ticks.map(t => t.label)).toEqual(['Feb', 'Mar', 'Apr']);
  expect(new Date(year50.ticks[0]!.value).getUTCFullYear()).toBe(50);

  const weeks = axis.scale!(axis, () => [Date.UTC(2026, 0, 20), Date.UTC(2026, 1, 20)]);
  expect(weeks.ticks.map(t => t.label)).toEqual(['Jan 26', 'Feb 2', 'Feb 9', 'Feb 16']);
});

// The test browser runs in America/New_York (vitest.config.ts), where clocks went back on 2024-11-03 at 06:00 UTC.
test('local time ticks keep both occurrences of the hour a clock change repeats', () => {
  const axis = time({ label: '', utc: false });
  const { ticks } = axis.scale!(axis, () => [Date.UTC(2024, 10, 3, 5, 10), Date.UTC(2024, 10, 3, 6, 40)]);
  expect(ticks.map(t => t.label)).toEqual(['01:15', '01:30', '01:45', '01:00', '01:15', '01:30']);
});

test('fixed steps across a repeated and a skipped hour move on, and tick every aligned wall time once', () => {
  const ny = calendar('America/New_York');
  // Clocks went back at 06:00 UTC on 2026-11-01 (01:00 to 02:00 twice) and forward at 07:00 UTC on 2026-03-08.
  // Domains start before the change, inside the first and the second 01:00 to 02:00, and where 02:00 was skipped.
  const starts = [
    ...[0, 240, 330, 340, 390, 400].map(m => Date.UTC(2026, 10, 1) + m * 6e4),
    ...[0, 300, 410, 420].map(m => Date.UTC(2026, 2, 8) + m * 6e4),
  ];
  const units = [
    ['minute', 45],
    ['minute', 25],
    ['hour', 1],
    ['hour', 2],
    ['hour', 3],
  ] as const;
  // A day before clocks go back and right at the change, short and long domains keep every tick.
  const eve = Date.UTC(2026, 9, 31, 12);
  const first = Date.UTC(2026, 10, 1, 5, 59, 55);
  const cases = [
    ...units.flatMap(([unit, every]) =>
      starts.map(lo => [unit, every, lo, lo + (unit === 'minute' ? 4 : 24) * 36e5] as const),
    ),
    ...[eve, first].flatMap(lo => [
      ['second', 1, lo, lo + 8e3] as const,
      ['second', 5, lo, lo + 36e5] as const,
      ['minute', 1, lo, lo + 980 * 6e4] as const,
    ]),
  ];
  for (const [unit, every, lo, hi] of cases) {
    const wanted = [];
    for (let t = lo; t <= hi; t += unit === 'hour' ? 6e4 : 1e3) {
      const [, , , h, m, s] = ny.fields(t);
      const [v, below] = unit === 'second' ? [s!, 0] : unit === 'minute' ? [m!, s] : [h!, m! + s!];
      if (v % every === 0 && !below) wanted.push(t);
    }
    // The test browser's own zone is America/New_York too (vitest.config.ts).
    for (const axis of [
      time({ label: '', timeZone: 'America/New_York', unit, every }),
      time({ label: '', utc: false, unit, every }),
    ])
      expect(axis.scale!(axis, () => [lo, hi]).ticks.map(t => t.value)).toEqual(wanted);
  }
  for (const axis of [time({ label: '', timeZone: 'America/New_York' }), time({ label: '', utc: false })])
    expect(axis.scale!(axis, () => [eve, eve + 8e3]).ticks).toHaveLength(9);
  const utc = time({ label: '', unit: 'minute', every: 120 });
  const jan = Date.UTC(2026, 0, 1);
  expect(utc.scale!(utc, () => [jan, jan + 6 * 36e5]).ticks.map(t => (t.value - jan) / 36e5)).toEqual([
    0, 2, 4, 6,
  ]);
});

test('a fixed step near a clock change outside the domain walks only the ticks it shows', () => {
  // Clocks go back in New York at 06:00 UTC on 2026-11-01; Apia skipped 30 December 2011 at 10:00 UTC.
  const apia = Date.UTC(2011, 11, 30, 10) - 4e3;
  const samoa = time({ label: '', timeZone: 'Pacific/Apia', unit: 'second' });
  const cases: [ReturnType<typeof time>, number][] = [[samoa, apia]];
  for (const lo of [Date.UTC(2026, 9, 31, 12), Date.UTC(2026, 10, 1, 12)])
    for (const axis of [
      time({ label: '', utc: false, unit: 'second' }),
      time({ label: '', timeZone: 'America/New_York', unit: 'second' }),
    ])
      cases.push([axis, lo]);
  for (const [axis, lo] of cases) {
    const calls = vi.spyOn(Date.prototype, 'setUTCFullYear');
    const { ticks } = axis.scale!(axis, () => [lo, lo + 8e3]);
    expect(calls.mock.calls.length).toBeLessThan(30);
    calls.mockRestore();
    expect(ticks.map(t => t.value)).toEqual(Array.from({ length: 9 }, (_, i) => lo + i * 1e3));
  }
  expect(samoa.scale!(samoa, () => [apia, apia + 8e3]).ticks.map(t => t.label)).toEqual([
    '23:59:56',
    '23:59:57',
    '23:59:58',
    '23:59:59',
    '00:00:00',
    '00:00:01',
    '00:00:02',
    '00:00:03',
    '00:00:04',
  ]);
});

test('a step of whole days in hours ticks both occurrences of a repeated midnight, however far the domain runs on', () => {
  // Havana went back from 01:00 to 00:00 at 05:00 UTC on 2024-11-03, so its midnight came at 04:00 and 05:00 UTC.
  const axis = time({ label: '', timeZone: 'America/Havana', unit: 'hour', every: 8760 });
  const values = (lo: number, hi: number) => axis.scale!(axis, () => [lo, hi]).ticks.map(t => t.value);
  const [four, five, june] = [Date.UTC(2024, 10, 3, 4), Date.UTC(2024, 10, 3, 5), Date.UTC(2025, 5, 1)];
  expect(values(four, june)).toEqual([four, five]);
  expect(values(four, five)).toEqual([four, five]);
  expect(values(four + 18e5, june)).toEqual([five]);
  expect(values(five + 1, june)).toEqual([]);
});

test('local time ticks sit on local clock hours', () => {
  const axis = time({ label: '', utc: false });
  const { ticks } = axis.scale!(axis, () => [Date.UTC(2026, 0, 1, 1, 20), Date.UTC(2026, 0, 2, 1, 20)]);
  expect(ticks.length).toBeGreaterThan(6);
  for (const t of ticks) {
    const d = new Date(t.value);
    expect([d.getHours() % 3, d.getMinutes()]).toEqual([0, 0]);
  }
});

test('a named zone gives the fields of an instant and the instant of wall fields, to the millisecond', () => {
  const berlin = calendar('Europe/Berlin');
  // Clocks went forward at 01:00 UTC on 2026-03-29 and back at 01:00 UTC on 2026-10-25.
  expect(berlin.fields(Date.UTC(2026, 2, 29, 0, 59, 59, 999))).toEqual([2026, 2, 29, 1, 59, 59, 999]);
  expect(berlin.fields(Date.UTC(2026, 2, 29, 1))).toEqual([2026, 2, 29, 3, 0, 0, 0]);
  expect(berlin.fields(Date.UTC(2026, 9, 25, 0, 30))).toEqual([2026, 9, 25, 2, 30, 0, 0]);
  expect(berlin.fields(Date.UTC(2026, 9, 25, 1, 30))).toEqual([2026, 9, 25, 2, 30, 0, 0]);
  expect(berlin.instant([2026, 0, 15, 12, 0, 0, 250])).toBe(Date.UTC(2026, 0, 15, 11, 0, 0, 250));
  expect(berlin.instant([2026, 6, 15, 12, 0, 0, 250])).toBe(Date.UTC(2026, 6, 15, 10, 0, 0, 250));
  // A skipped wall time moves forward by the gap, a repeated one is the earlier, as Date does in the system's zone.
  expect(berlin.instant([2026, 2, 29, 2, 30])).toBe(Date.UTC(2026, 2, 29, 1, 30));
  expect(berlin.instant([2026, 9, 25, 2, 30])).toBe(Date.UTC(2026, 9, 25, 0, 30));
  expect(new Date(2026, 2, 8, 2, 30).getTime()).toBe(Date.UTC(2026, 2, 8, 7, 30));
  expect(new Date(2026, 10, 1, 1, 30).getTime()).toBe(Date.UTC(2026, 10, 1, 5, 30));
  // Fields overflow as Date's setters do.
  expect(berlin.instant([2026, 12, 0])).toBe(berlin.instant([2026, 11, 31]));

  const kathmandu = calendar('Asia/Kathmandu');
  expect(kathmandu.fields(Date.UTC(2026, 0, 1, 0, 0, 0, 1))).toEqual([2026, 0, 1, 5, 45, 0, 1]);
  expect(kathmandu.instant([2026, 0, 1, 5, 45, 0, 1])).toBe(Date.UTC(2026, 0, 1, 0, 0, 0, 1));
  expect(kathmandu.offset(0)).toBe(5.5 * 36e5);

  const plus3 = calendar('Etc/GMT-3');
  const wall = new Date(0).setUTCFullYear(-100, 5, 15) + 45_015_500;
  expect(plus3.instant([-100, 5, 15, 12, 30, 15, 500])).toBe(wall - 3 * 36e5);
  expect(plus3.fields(wall - 3 * 36e5)).toEqual([-100, 5, 15, 12, 30, 15, 500]);
  expect(plus3.fields(new Date(0).setUTCFullYear(0, 11, 31) + 22 * 36e5)).toEqual([1, 0, 1, 1, 0, 0, 0]);
  expect(plus3.fields(Number.NaN)[0]).toBeNaN();
  expect(plus3.instant([Number.NaN])).toBeNaN();
});

test('a zone that changes inside a UTC hour answers both sides of it, whichever is asked first', () => {
  // Lord Howe goes from +10:30 to +11 at 15:30 UTC, St John's from -3:30 to -2:30 at 05:30 UTC.
  const cases = [
    [
      'Australia/Lord_Howe',
      Date.UTC(2026, 9, 3, 15, 30),
      [2026, 9, 4, 1, 59, 59, 999],
      [2026, 9, 4, 2, 30, 0, 0],
    ],
    [
      'Australia/Lord_Howe',
      Date.UTC(2027, 9, 2, 15, 30),
      [2027, 9, 3, 1, 59, 59, 999],
      [2027, 9, 3, 2, 30, 0, 0],
    ],
    ['America/St_Johns', Date.UTC(2026, 2, 8, 5, 30), [2026, 2, 8, 1, 59, 59, 999], [2026, 2, 8, 3, 0, 0, 0]],
    [
      'America/St_Johns',
      Date.UTC(2027, 2, 14, 5, 30),
      [2027, 2, 14, 1, 59, 59, 999],
      [2027, 2, 14, 3, 0, 0, 0],
    ],
  ] as const;
  cases.forEach(([zone, change, before, after], i) => {
    const c = calendar(zone);
    const asked: [number, readonly number[]][] = [
      [change - 1, before],
      [change, after],
    ];
    for (const [t, fields] of i % 2 ? asked.toReversed() : asked)
      expect(c.fields(t), `${zone} ${t}`).toEqual(fields);
    expect(c.instant(after)).toBe(change);
    expect(c.instant(before)).toBe(change - 1);
  });
});

test('a named zone asks Intl at most twice per UTC hour of ordinary rows; UTC and the system zone never', () => {
  const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
  onTestFinished(() => spy.mockRestore());
  const from = Date.UTC(2026, 5, 1);
  const rows = Array.from({ length: 200_000 }, (_, i) => from + i * 18_000);
  const hours = Math.floor(rows.at(-1)! / 36e5) - Math.floor(from / 36e5) + 1;
  const madrid = calendar('Europe/Madrid');
  const walls = rows.map(t => madrid.fields(t));
  expect(spy.mock.calls.length).toBeGreaterThan(0);
  expect(spy.mock.calls.length).toBeLessThanOrEqual(2 * hours);
  spy.mockClear();
  const lisbon = calendar('Europe/Lisbon');
  for (const w of walls) lisbon.instant(w);
  // An instant reads the offsets a day either side of its wall time as well.
  expect(spy.mock.calls.length).toBeLessThanOrEqual(2 * (hours + 48));
  spy.mockClear();
  for (const c of [calendar(true), calendar('UTC'), calendar(false)])
    for (const t of rows.slice(0, 1000)) c.instant(c.fields(t));
  expect(spy).not.toHaveBeenCalled();
});

test('time({ timeZone }) puts ticks on the midnights, month starts and hours of the zone across its clock changes', () => {
  const berlin = calendar('Europe/Berlin');
  const axis = (unit?: 'month' | 'hour') =>
    time({ label: '', timeZone: 'Europe/Berlin', ...(unit && { unit }) });
  const ticks = (a: ReturnType<typeof axis>, domain: [number, number], locale?: string) =>
    a.scale!(a, () => domain, undefined, undefined, locale).ticks;
  const days = ticks(axis(), [Date.UTC(2026, 2, 26, 12), Date.UTC(2026, 3, 1, 12)]);
  expect(days.map(t => t.label)).toEqual(['Mar 27', 'Mar 28', 'Mar 29', 'Mar 30', 'Mar 31', 'Apr 1']);
  expect(days.map(t => t.value)).toEqual([27, 28, 29, 30, 31, 32].map(d => berlin.instant([2026, 2, d])));
  const months = ticks(axis('month'), [Date.UTC(2026, 0, 15), Date.UTC(2026, 10, 15)]);
  expect(months.map(t => t.value)).toEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(m => berlin.instant([2026, m, 1])),
  );
  const back = ticks(axis('hour'), [Date.UTC(2026, 9, 24, 23, 10), Date.UTC(2026, 9, 25, 2, 50)]);
  expect(back.map(t => [t.label, t.value])).toEqual([
    ['02:00', Date.UTC(2026, 9, 25, 0)],
    ['02:00', Date.UTC(2026, 9, 25, 1)],
    ['03:00', Date.UTC(2026, 9, 25, 2)],
  ]);
  const forward = ticks(axis('hour'), [Date.UTC(2026, 2, 29, 0, 10), Date.UTC(2026, 2, 29, 2, 50)]);
  expect(forward.map(t => [t.label, t.value])).toEqual([
    ['03:00', Date.UTC(2026, 2, 29, 1)],
    ['04:00', Date.UTC(2026, 2, 29, 2)],
  ]);
  // Santiago's clocks skip midnight on 2026-09-06: that day starts at 01:00 and the next at midnight again.
  const santiago = calendar('America/Santiago');
  const skipped = time({ label: '', timeZone: 'America/Santiago', unit: 'day' });
  const around = ticks(skipped, [santiago.instant([2026, 8, 4, 12]), santiago.instant([2026, 8, 8, 12])]);
  expect(around.map(t => t.label)).toEqual(['Sep 5', 'Sep 6', 'Sep 7', 'Sep 8']);
  expect(around.map(t => santiago.fields(t.value)[3])).toEqual([0, 1, 0, 0]);
});

test('time({ timeZone }) writes its labels in the zone, with and without a locale', () => {
  const tokyo = time({ label: '', timeZone: 'Asia/Tokyo' });
  const evening: [number, number] = [Date.UTC(2026, 0, 1, 12), Date.UTC(2026, 0, 1, 18)];
  const labels = (a: typeof tokyo, domain: [number, number], locale?: string) =>
    a.scale!(a, () => domain, undefined, undefined, locale).ticks.map(t => t.label);
  expect(labels(tokyo, evening)).toEqual(['21:00', '22:00', '23:00', 'Jan 2', '01:00', '02:00', '03:00']);
  expect(labels(tokyo, evening, 'en-US')).toEqual(expect.arrayContaining(['9:00 PM', 'Jan 2', '3:00 AM']));
  // The era goes by the zone's year: 1 CE starts there three hours before it does in UTC.
  const plus3 = calendar('Etc/GMT-3');
  const years = time({ label: '', timeZone: 'Etc/GMT-3', unit: 'year' });
  const around = (y: number): [number, number] => [
    plus3.instant([y, 0, 1]) - 864e5,
    plus3.instant([y, 0, 1]) + 864e5,
  ];
  expect(labels(years, around(1), 'en-US')).toEqual(['1']);
  expect(labels(years, around(0), 'en-US')).toEqual(['1 BC']);
  expect(labels(years, around(1))).toEqual(['1']);
});

test("time() with utc true is timeZone 'UTC', and with utc false the system's zone, tick for tick", () => {
  const domains: [number, number][] = [
    [Date.UTC(2024, 10, 3, 5, 10), Date.UTC(2024, 10, 3, 6, 40)],
    [Date.UTC(2024, 10, 1), Date.UTC(2024, 10, 8)],
    [Date.UTC(2024, 0, 15), Date.UTC(2024, 11, 15)],
    [Date.UTC(1990, 0, 1), Date.UTC(2030, 0, 1)],
  ];
  const ticks = (a: ReturnType<typeof time>, domain: [number, number], locale?: string) =>
    a.scale!(a, () => domain, undefined, undefined, locale).ticks;
  for (const domain of domains)
    for (const locale of [undefined, 'en-US']) {
      expect(ticks(time({ label: '', timeZone: 'UTC' }), domain, locale)).toEqual(
        ticks(time({ label: '' }), domain, locale),
      );
      // The test browser runs in America/New_York (vitest.config.ts).
      expect(ticks(time({ label: '', timeZone: 'America/New_York' }), domain, locale)).toEqual(
        ticks(time({ label: '', utc: false }), domain, locale),
      );
    }
});

test('time() throws for utc with timeZone, and for a zone the browser does not know', () => {
  for (const utc of [true, false])
    expect(() => time({ label: '', utc, timeZone: 'Europe/Paris' })).toThrow(
      'time(): utc and timeZone do not go together',
    );
  for (const timeZone of ['Mars/Base', '', 'Europe/Pariss', 5, null])
    expect(() => time({ label: '', timeZone: timeZone as string })).toThrow(
      `time(): timeZone ${JSON.stringify(timeZone)} is not a time zone`,
    );
  expect(time({ label: '', utc: undefined, timeZone: 'europe/paris' }).timeZone).toBe('Europe/Paris');
  expect(time({ label: '' })).not.toHaveProperty('timeZone');
});

const dayTicks = (from: string, to: string, length: number, utc = true) => {
  const axis = time({ label: '', utc });
  return axis.scale!(axis, () => [Date.parse(`${from}T00:00Z`), Date.parse(`${to}T00:00Z`)], {
    length,
    horizontal: true,
  });
};
const gaps = (ticks: { value: number }[]) =>
  ticks.slice(1).map((t, i) => Math.round((t.value - ticks[i]!.value) / 864e5));

test('weekly ticks fall every 7 days on Mondays, across month starts, with no label pair overlapping', () => {
  for (const [from, to, length] of [
    ['2026-06-23', '2026-08-03', 530],
    ['2026-05-01', '2026-06-10', 530],
    ['2026-01-20', '2026-03-08', 600],
  ] as const) {
    const { lo, hi, ticks } = dayTicks(from, to, length);
    expect(ticks.length, from).toBeGreaterThan(3);
    expect(new Set(gaps(ticks)), from).toEqual(new Set([7]));
    for (const t of ticks) expect(new Date(t.value).getUTCDay(), t.label).toBe(1);
    const px = length / (hi - lo);
    for (let i = 1; i < ticks.length; i++) {
      const width = Math.max(ticks[i]!.label.length, ticks[i - 1]!.label.length) * 7;
      expect((ticks[i]!.value - ticks[i - 1]!.value) * px, ticks[i]!.label).toBeGreaterThanOrEqual(width);
    }
  }
});

test('local weekly ticks fall on local Mondays at midnight across a clock change', () => {
  const { ticks } = dayTicks('2026-02-20', '2026-03-31', 530, false);
  expect(ticks.length).toBeGreaterThan(3);
  for (const t of ticks) {
    const d = new Date(t.value);
    expect([d.getDay(), d.getHours(), d.getMinutes()], t.label).toEqual([1, 0, 0]);
  }
});

test("2-day ticks stay on odd days and drop a month's last day, a day before the next month's first", () => {
  const { ticks } = dayTicks('2026-07-21', '2026-08-05', 530);
  expect(ticks.map(t => t.label)).toEqual([
    'Jul 21',
    'Jul 23',
    'Jul 25',
    'Jul 27',
    'Jul 29',
    'Aug 1',
    'Aug 3',
    'Aug 5',
  ]);
  expect(gaps(ticks)).not.toContain(1);
});

test('every 20- to 60-day window ticks every Monday or every month start, with no shorter gap', () => {
  const start = Date.UTC(2026, 4, 1);
  for (let s = 0; s + 20 <= 180; s++) {
    for (let len = 20; len <= 60 && s + len <= 180; len++) {
      const [from, to] = [s, s + len].map(d => new Date(start + d * 864e5).toISOString().slice(0, 10));
      const { ticks } = dayTicks(from!, to!, 530);
      const where = `${from}..${to}`;
      expect(ticks.length, where).toBeGreaterThan(0);
      if (len <= 56) {
        expect(ticks.length, where).toBeGreaterThan(1);
        expect(new Set(gaps(ticks)), where).toEqual(new Set([7]));
        for (const t of ticks) expect(new Date(t.value).getUTCDay(), where).toBe(1);
      } else {
        for (const t of ticks) expect(new Date(t.value).getUTCDate(), where).toBe(1);
        const months = ticks.map(t => new Date(t.value).getUTCMonth());
        expect(months, where).toEqual(months.map((_, i) => months[0]! + i));
      }
    }
  }
});

test('a step axis formats only the ticks it draws, not those of the domain check', () => {
  const names = ['a', 'b', 'c'];
  const format = (v: number) => names[v - 1]!.toUpperCase();
  const x = ticked({ domain: ['data', 3], label: '', format }, { step: 1 });
  const el = host();
  const chart = plot(el, {
    ...frame,
    margin: { top: 0, right: 10, bottom: 20, left: 10 },
    x,
    marks: [line({ x: [1, 2, 3], y: [0, 1, 0], color: RED })],
  });
  expect(el.textContent).toContain('ABC');
  expect(() => chart.update({ x: { ...x, domain: [1, 'data'] } })).not.toThrow();
});

test('a step puts ticks on its multiples, rounds a nice domain to them and thins to every k-th', () => {
  expect(stepped([0, 10], [0, 1], undefined, 2.5).ticks).toEqual([0, 2.5, 5, 7.5, 10]);
  expect(stepped('nice', [3, 9], undefined, 2.5)).toEqual({
    lo: 2.5,
    hi: 10,
    ticks: [2.5, 5, 7.5, 10],
  });
  expect(stepped([0, 1], [0, 1], undefined, 0.1).ticks).toEqual([
    0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1,
  ]);
  expect(stepped([0, 0.3], [0, 1], undefined, 0.1).ticks).toEqual([0, 0.1, 0.2, 0.3]);
  expect(stepped([2.1, 3], [0, 1], undefined, 0.3).ticks).toEqual([2.1, 2.4, 2.7, 3]);
  expect(stepped('nice', [0.3, 0.6], undefined, 0.1)).toEqual({
    lo: 0.3,
    hi: 0.6,
    ticks: [0.3, 0.4, 0.5, 0.6],
  });
  expect(stepped('nice', [0.07, 0.09], undefined, 0.01)).toEqual({
    lo: 0.07,
    hi: 0.09,
    ticks: [0.07, 0.08, 0.09],
  });
  expect(stepped('nice', [0.01, 0.07], undefined, 0.01)).toMatchObject({ lo: 0.01, hi: 0.07 });
  const wide = stepped('nice', [1e15 + 0.75, 1e15 + 4.25], undefined, 1);
  expect(wide).toMatchObject({ lo: 1e15, hi: 1e15 + 5 });
  expect(wide.lo).toBeLessThanOrEqual(1e15 + 0.75);
  expect(wide.hi).toBeGreaterThanOrEqual(1e15 + 4.25);
  for (const [a, b, step] of [
    [1e15 - 0.5, 1e15 + 0.75, 0.3],
    [1e15 + 0.25, 1e15 + 2.5, 0.7],
    [-1e15 - 0.75, -1e15 + 0.5, 0.3],
    [3e15 + 0.5, 3e15 + 3, 1],
  ] as const) {
    const { lo, hi } = stepped('nice', [a, b], undefined, step);
    expect(lo).toBeLessThanOrEqual(a);
    expect(hi).toBeGreaterThanOrEqual(b);
    expect(a - lo).toBeLessThan(step);
    expect(hi - b).toBeLessThan(step);
  }
  expect(stepped([1e15 + 1, 1e15 + 4], [0, 1], undefined, 1)).toEqual({
    lo: 1e15 + 1,
    hi: 1e15 + 4,
    ticks: [1e15 + 1, 1e15 + 2, 1e15 + 3, 1e15 + 4],
  });
  for (const step of [0, -2, NaN, Infinity]) {
    expect(stepped('nice', [3, 97], { length: 300, horizontal: true }, step)).toEqual(
      scale('nice', [3, 97], { length: 300, horizontal: true }),
    );
  }

  const el = host();
  plot(el, {
    ...frame,
    width: 150,
    x: ticked({ domain: [0, 10], label: '' }, { step: 2.5 }),
    y: { domain: [0, 1], label: '', scale: () => ({ lo: 0, hi: 1, ticks: [] }) },
    marks: [],
  });
  expect(['0', '2.5', '5', '7.5', '10'].map(s => !!textOf(el, s))).toEqual([true, false, true, false, true]);
});

test('a format labels the ticks, and the left margin is sized from what it gives', () => {
  const el = host();
  let chart!: Internals;
  const options = {
    ...frame,
    width: 400,
    height: 300,
    margin: undefined,
    y: { domain: [0, 100], label: '' },
    marks: [],
    use: [(c: Internals) => ((chart = c), { destroy() {} })],
  } satisfies Options;
  plot(host(), options);
  const plain = chart.margin().left;
  plot(el, { ...options, y: { ...options.y, format: v => v.toFixed(1) + '%' } });
  expect(textOf(el, '50.0%')).toBeDefined();
  expect(textOf(el, '50')).toBeUndefined();
  expect(plain).toBe(14 + 3 * 7);
  expect(chart.margin().left).toBe(14 + 6 * 7);
});

test('time ticks every so many of a unit fall on its boundaries and take the format', () => {
  const quarters = time({ label: '', every: 3, unit: 'month' });
  const two = quarters.scale!(quarters, () => [Date.UTC(2026, 0, 1), Date.UTC(2028, 0, 1)]);
  expect(two.ticks.map(t => t.value)).toEqual(
    [0, 3, 6, 9, 12, 15, 18, 21, 24].map(m => Date.UTC(2026, m, 1)),
  );
  expect(two.ticks.map(t => t.label).slice(0, 5)).toEqual(['2026', 'Apr', 'Jul', 'Oct', '2027']);

  const iso = (v: number) => new Date(v).toISOString().slice(0, 7);
  const named = time({ label: '', every: 3, unit: 'month', format: iso });
  const labels = named.scale!(named, () => [Date.UTC(2026, 0, 1), Date.UTC(2026, 6, 1)]).ticks.map(
    t => t.label,
  );
  expect(labels).toEqual(['2026-01', '2026-04', '2026-07']);

  // Counted from the start of each year, so a pan does not move them.
  const fives = time({ label: '', every: 5, unit: 'month' });
  const from = (lo: number) =>
    fives.scale!(fives, () => [lo, Date.UTC(2027, 11, 31)]).ticks.map(t => iso(t.value));
  expect(from(Date.UTC(2026, 0, 1)).slice(3)).toEqual(['2027-01', '2027-06', '2027-11']);
  expect(from(Date.UTC(2027, 0, 1))).toEqual(['2027-01', '2027-06', '2027-11']);

  const lo = Date.UTC(2026, 0, 1);
  const cases = [
    ['year', Date.UTC(2031, 0, 1), 6],
    ['month', Date.UTC(2027, 0, 1), 13],
    ['day', lo + 10 * 864e5, 11],
    ['hour', lo + 10 * 36e5, 11],
    ['minute', lo + 10 * 6e4, 11],
    ['second', lo + 10 * 1e3, 11],
  ] as const;
  for (const [unit, hi, count] of cases) {
    const axis = time({ label: '', unit });
    const { ticks } = axis.scale!(axis, () => [lo, hi]);
    expect(
      ticks.map(t => t.value),
      unit,
    ).toEqual(
      ticks.map((_, i) =>
        unit === 'year'
          ? Date.UTC(2026 + i, 0, 1)
          : unit === 'month'
            ? Date.UTC(2026, i, 1)
            : lo + ((hi - lo) / 10) * i,
      ),
    );
    expect(ticks, unit).toHaveLength(count);
  }
});

test('with a window, stepped ticks are the multiples of the step inside it', () => {
  const el = host();
  plot(el, {
    ...frame,
    height: 300,
    x: { domain: [0, 10], label: '', scale: () => ({ lo: 0, hi: 10, ticks: [] }) },
    y: ticked({ domain: [0, 100], label: '' }, { step: 7 }),
    view: { y: [20, 50] },
    marks: [],
  });
  expect(['14', '21', '28', '35', '42', '49', '56'].map(s => !!textOf(el, s))).toEqual([
    false,
    true,
    true,
    true,
    true,
    true,
    false,
  ]);
});

test('a pan keeps the same stepped ticks where the windows overlap', () => {
  const room = { length: 80, horizontal: false };
  expect(stepped([20, 50], [0, 1], room, 7).ticks).toEqual([28, 42]);
  expect(stepped([21.5, 51.5], [0, 1], room, 7).ticks).toEqual([28, 42]);

  const days = time({ label: '', every: 1, unit: 'day' });
  const shown = (from: number) =>
    days.scale!(days, () => [Date.UTC(2026, 0, from), Date.UTC(2026, 0, from + 10)], {
      length: 400,
      horizontal: true,
    }).ticks.map(t => new Date(t.value).getUTCDate());
  expect(shown(2)).toEqual([3, 5, 7, 9, 11]);
  expect(shown(3)).toEqual([3, 5, 7, 9, 11, 13]);
});

test('time steps of days of a week or more still start each month on its first', () => {
  const dates = (every: number, hi: number) => {
    const axis = time({ label: '', every, unit: 'day' });
    return axis.scale!(axis, () => [Date.UTC(2026, 0, 1), hi]).ticks.map(t =>
      new Date(t.value).toISOString().slice(5, 10),
    );
  };
  expect(dates(7, Date.UTC(2026, 1, 1))).toEqual(['01-01', '01-08', '01-15', '01-22', '02-01']);
  const firsts = Array.from({ length: 12 }, (_, m) => `${String(m + 1).padStart(2, '0')}-01`);
  expect(dates(40, Date.UTC(2026, 11, 31))).toEqual(firsts);
  expect(dates(30, Date.UTC(2026, 11, 31))).toEqual(firsts);
  expect(dates(365, Date.UTC(2026, 3, 1))).toEqual(['01-01', '02-01', '03-01', '04-01']);
});

test('thinned time ticks keep at least the thinning step apart where the step restarts', () => {
  const gaps = (unit: 'month' | 'day' | 'hour' | 'minute', lo: number, hi: number, length: number) => {
    const axis = time({ label: '', every: 1, unit });
    const ticks = axis.scale!(axis, () => [lo, hi], { length, horizontal: true }).ticks.map(t => t.value);
    return ticks.slice(1).map((t, i) => t - ticks[i]!);
  };
  const H = 36e5;
  const D = 24 * H;
  expect(Math.min(...gaps('day', Date.UTC(2026, 0, 1), Date.UTC(2026, 2, 1), 600))).toBe(6 * D);
  expect(Math.min(...gaps('hour', Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 3), 600))).toBe(5 * H);
  expect(Math.min(...gaps('minute', Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1, 2), 1000))).toBe(7 * 6e4);
  expect(Math.min(...gaps('month', Date.UTC(2026, 0, 1), Date.UTC(2029, 0, 1), 400))).toBeGreaterThanOrEqual(
    5 * 28 * D,
  );

  const cases = [
    ['day', 3, Date.UTC(2026, 0, 1), Date.UTC(2026, 3, 1), 870, D, 2],
    ['day', 3, Date.UTC(2026, 0, 1), Date.UTC(2026, 11, 31), 700, D, 10],
    ['hour', 7, Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 4), 400, H, 2],
    ['hour', 7, Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 11), 640, H, 4],
  ] as const;
  for (const [unit, every, lo, hi, length, ms, k] of cases) {
    const axis = time({ label: '', every, unit });
    const all = axis.scale!(axis, () => [lo, hi]).ticks;
    const widest = Math.max(...all.map(t => t.label.length));
    expect(Math.ceil(all.length / k) * (widest * 7 + 16) <= length, `${every} ${unit}`).toBe(true);
    expect(Math.ceil(all.length / (k - 1)) * (widest * 7 + 16) > length, `${every} ${unit}`).toBe(true);
    const ticks = axis.scale!(axis, () => [lo, hi], { length, horizontal: true }).ticks.map(t => t.value);
    expect(ticks.length, `${every} ${unit}`).toBeGreaterThan(1);
    expect(
      Math.min(...ticks.slice(1).map((t, i) => t - ticks[i]!)),
      `${every} ${unit}`,
    ).toBeGreaterThanOrEqual(k * every * ms);
  }
});

test('thinned time ticks over long domains keep some ticks, at least the thinning step apart and still under a pan', () => {
  const H = 36e5;
  const D = 24 * H;
  const cases = [
    ['day', Date.UTC(2024, 0, 1), Date.UTC(2026, 0, 1), 500, D],
    ['hour', Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 31), 600, H],
    ['minute', Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1, 12), 600, 6e4],
    ['month', Date.UTC(2014, 0, 1), Date.UTC(2026, 0, 1), 600, 28 * D],
  ] as const;
  for (const [unit, lo, hi, length, shortest] of cases) {
    const axis = time({ label: '', every: 1, unit });
    const shown = (shift: number) =>
      axis.scale!(axis, () => [lo + shift, hi + shift], { length, horizontal: true }).ticks.map(t => t.value);
    const all = axis.scale!(axis, () => [lo, hi]).ticks;
    const widest = Math.max(...all.map(t => t.label.length));
    let k = 1;
    while (Math.ceil(all.length / k) * (widest * 7 + 16) > length) k++;
    const ticks = shown(0);
    expect(ticks.length, unit).toBeGreaterThan(1);
    expect(Math.min(...ticks.slice(1).map((t, i) => t - ticks[i]!)), unit).toBeGreaterThanOrEqual(
      k * shortest,
    );
    const later = shown((hi - lo) / 4);
    const overlap = (ts: number[]) => ts.filter(t => t >= lo + (hi - lo) / 4 && t <= hi);
    expect(overlap(later), unit).toEqual(overlap(ticks));
  }
});

test('an update with a new axis of the same step and format, or a new equal time axis, prepares and paints nothing', () => {
  let prepares = 0;
  let paints = 0;
  const mark: Mark = {
    type: 'counted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => (prepares++, { paint: () => paints++ }),
  };
  const format = (v: number) => v + '%';
  const y = (step = 0.25, f = format) => ticked({ domain: [0, 1], label: '', format: f }, { step });
  const x = () => time({ label: '', domain: [0, 1e10], every: 3, unit: 'month' });
  const chart = plot(host(), { ...frame, x: x(), y: y(), marks: [mark] });
  [prepares, paints] = [0, 0];
  chart.update({ x: x(), y: y() });
  expect([prepares, paints]).toEqual([0, 0]);
  chart.update({ y: y(0.5) });
  expect(paints).toBe(1);
  chart.update({ y: y(0.5, v => v + '%') });
  expect(paints).toBe(2);
  chart.update({ x: time({ label: '', domain: [0, 1e10], every: 2, unit: 'month' }) });
  expect(paints).toBe(3);
});

test('a band axis labels each category at its index and bars sit on them', () => {
  const el = host();
  plot(el, {
    ...frame,
    x: band({ label: '', categories: ['a', 'b', 'c'] }),
    marks: [bar({ x1: [0.6], x2: [1.4], y1: [0], y2: [0.5], color: RED })],
  });
  const label = (s: string) => [...el.querySelectorAll('div')].find(e => e.textContent === s)!.style.left;
  expect([label('a'), label('b'), label('c')].map(parseFloat).map(Math.round)).toEqual([17, 50, 83]);
  expect(pixel(el, 50, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 30, 75)[3]).toBe(0);
});

test('update with an equal axis keeps the geometry and a changed one redraws', () => {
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
  const categories = ['a', 'b'];
  const chart = plot(host(), { ...frame, x: band({ label: '', categories }), marks: [mark] });
  chart.update({ x: band({ label: 'renamed', categories }) });
  expect(prepares).toBe(1);
  chart.update({ x: band({ label: '', categories: ['a', 'b', 'c'] }) });
  expect(prepares).toBe(2);
});

test('a bar too narrow for a pixel is drawn the same in either order, and one of no width is not', () => {
  const el = host();
  const onHover = vi.fn<(h: Hover | null) => void>();
  plot(el, {
    ...frame,
    marks: [bar({ x1: [3.11, 7.12, 5], x2: [3.12, 7.11, 5], y1: [0, 0, 0], y2: [1, 1, 1], color: RED })],
    use: [onHoverOf(onHover)],
  });
  expect(pixel(el, 31, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 71, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 55)[3]).toBe(0);
  hover(el, 50, 55);
  expect(onHover.mock.lastCall![0]?.hit).toMatchObject({ row: 0, distance: 18 });
});

test('the part of a bar outside the plot area is not offered by the nearest tooltip', () => {
  const el = host();
  plot(el, {
    ...frame,
    margin: { top: 0, right: 0, bottom: 0, left: 20 },
    marks: [bar({ x1: [-2], x2: [5], y1: [0], y2: [1], color: RED, label: 'bar' })],
    use: [tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(hover(el, 40, 55).innerText).toContain('bar');
  expect(hover(el, 10, 55).innerText).not.toContain('bar');
});

test('a step line starts at the value it holds, not at the lowest of its first pixel column', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [line({ x: [5, 5.001, 10], y: [0.15, 0.75, 0.75], curve: 'step', color: RED, width: 4 })],
  });
  expect(pixel(el, 80, 25)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 65)).toEqual([255, 0, 0, 255]);
});

test('where two bars overlap the pointer gets the one drawn on top, also while one is focused', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [
      bar({ x1: [2], x2: [6], y1: [0], y2: [0.8], color: RED, label: 'under' }),
      bar({ x1: [4], x2: [8], y1: [0], y2: [0.8], color: '#0000ff', label: 'over' }),
    ],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(hover(el, 50, 75).innerText).toContain('over');
  hover(el, 90, 75);
  expect(hover(el, 30, 75).innerText).toContain('under');
  expect(hover(el, 50, 75).innerText).toContain('under');
});

test('a custom scale reads its axis and is resolved again when the axis label changes', () => {
  const el = host();
  const scale: Axis['scale'] = axis => ({
    lo: 0,
    hi: 1,
    ticks: [{ value: 0.5, label: `tick of ${axis.label}` }],
  });
  const x = (label: string): Axis => ({ domain: [0, 1], label, scale });
  const chart = plot(el, { ...frame, x: x('one'), marks: [] });
  expect(el.innerText).toContain('tick of one');
  chart.update({ x: x('two') });
  expect(el.innerText).toContain('tick of two');
});

const plain = (o: Record<string, ArrayLike<number>>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.from(v)]));

test('bin counts values into equal bins, the largest value included', () => {
  expect(plain(bin([0, 1, 2, 3, 4, 5, 6, 7, 8, 10], 2))).toEqual({
    x1: [0, 5],
    x2: [5, 10],
    y1: [0, 0],
    y2: [5, 5],
  });
  expect([...bin([0, 1, 2, 3, 10], 2.4).y2]).toEqual([4, 1]);
  expect([...bin([0, 1, 2, 3, 10], 0).y2]).toEqual([5]);
});

const edgesOf = ({ x1, x2 }: ReturnType<typeof bin>) => [...x1.subarray(0, 1), ...x2];

test('bin with the number of bins it had up to 0.26 has equal parts from the least value to the greatest', () => {
  const old = (values: number[]) => {
    const n = values.filter(Number.isFinite).length;
    return bin(values, Math.ceil(Math.log2(n || 1)) + 1);
  };
  const bins = old([1, 2, 2, 3, NaN, 9, 5, Infinity]);
  expect(edgesOf(bins)).toEqual([1, 3, 5, 7, 9]);
  expect([...bins.y2]).toEqual([3, 1, 1, 1]);
  expect(edgesOf(old([4, 4.5]))).toEqual([4, 4.25, 4.5]);
  expect(edgesOf(old([3]))).toEqual([1.5, 4.5]);
  expect(edgesOf(old([]))).toEqual([0, 1]);
});
const multiplesOf = (step: number, n: number) => Array.from({ length: n + 1 }, (_, i) => i * step);
const from = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

test('bin with no bins given puts its edges at round values', () => {
  const tenths = from(1, 7).map(v => v / 10);
  for (const [values, edges, counts] of [
    [
      [1, 2, 2, 3],
      [1, 2, 3, 4],
      [1, 2, 1],
    ],
    [from(0, 50), [0, 20, 40, 60], [20, 20, 11]],
    [from(1, 101), [0, 50, 100, 150], [49, 50, 2]],
    [from(1, 1000), multiplesOf(100, 11), [99, ...Array<number>(9).fill(100), 1]],
    [tenths, [0, 0.5, 1], [4, 3]],
    [from(-50, -3).map(v => v / 10), [-6, -4, -2, 0], [10, 20, 18]],
    [from(1, 100).map(v => (v % 5 ? 0 : v)), [0, 20, 40, 60, 80, 100, 120], [83, 4, 4, 4, 4, 1]],
    [
      [1e-20, 2e-20, 3e-20],
      [0, 2e-20, 4e-20],
      [1, 2],
    ],
    [
      [1e300, 2e300, 3e300],
      [0, 2e300, 4e300],
      [1, 2],
    ],
    // Twice the spread between the quartiles is over the largest number.
    [
      Array.from({ length: 1000 }, (_, i) => (i % 2) * 1e308),
      [0, 2e307, 4e307, 6e307, 8e307, 1e308, 1.2e308],
      [500, 0, 0, 0, 0, 500],
    ],
    [[5, 5, 5], [5, 6], [3]],
    [[-0], [0, 1], [1]],
    [
      [1, NaN, 2, null, 2, Infinity, 3],
      [1, 2, 3, 4],
      [1, 2, 1],
    ],
  ] as [NullableCol, number[], number[]][]) {
    const bins = bin(values);
    expect(edgesOf(bins)).toEqual(edges);
    expect([...bins.y2]).toEqual(counts);
  }
  // 0.3 / 0.05 is under 6 in floats, and 0.05 * 7 is over 0.35.
  const fine = bin(Array.from({ length: 4001 }, (_, i) => 0.3 + (i % 401) / 1000));
  expect(edgesOf(fine)).toEqual([0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7]);
});

test('bin with no bins given has 50 at most, however far one value is out, and loses none', () => {
  const far = bin([...from(0, 99), 100_000]);
  expect(edgesOf(far)).toEqual(multiplesOf(5000, 21));
  expect([far.y2[0], far.y2[20]]).toEqual([100, 1]);
  const even = bin(Float64Array.from({ length: 200_000 }, (_, i) => i % 51));
  expect(edgesOf(even)).toEqual(multiplesOf(2, 26));
  const filled = bin(Float64Array.from({ length: 200_000 }, (_, i) => i % 50));
  expect(edgesOf(filled)).toEqual(from(0, 50));
});

test('bin falls back to equal parts where no round step can be added, and counts every value', () => {
  for (const values of [
    [1e16, 1e16 + 2],
    [0, Number.MAX_VALUE],
    [-Number.MAX_VALUE, Number.MAX_VALUE],
    [5e-324, 1e-323],
    [1, 1 + Number.EPSILON],
  ]) {
    const bins = bin(values);
    expect(bins).toEqual(bin(values, 2));
    expect(bins.y2[0]! + bins.y2[1]!).toBe(2);
  }
  expect(bin([2.5, 2.5])).toEqual(bin([2.5, 2.5], 2));
  expect(bin([1e16])).toEqual(bin([1e16], 1));
  for (const none of [[], [NaN, null]])
    expect(plain(bin(none))).toEqual({ x1: [0], x2: [1], y1: [0], y2: [0] });
});

test('bin with no bins given reads the same quartiles in any order of the rows', () => {
  const sorted = Float64Array.from({ length: 20_001 }, (_, i) => Math.tan(((i + 0.5) / 20_001 - 0.5) * 3));
  const shuffled = sorted.map((_, i) => sorted[(i * 7919) % sorted.length]!);
  const halves = Float64Array.from({ length: 20_000 }, (_, i) => (i % 2) * 100);
  const { q1, q3 } = fiveNumbers([sorted]);
  const width = (2 * (q3[0]! - q1[0]!)) / Math.cbrt(sorted.length);
  const binned = bin(sorted);
  const [a, b] = edgesOf(binned) as [number, number];
  expect(b - a).toBeGreaterThanOrEqual(width);
  for (const values of [shuffled, sorted.toReversed(), Array.from(shuffled).flatMap(v => [v, null])])
    expect(bin(values)).toEqual(binned);
  expect(bin(halves)).toEqual(bin(halves.toSorted()));
});

test('bin ignores NaN and infinite values, and copes with a constant or a huge extent', () => {
  expect([...bin([0, 1, NaN, Infinity, -Infinity]).y2]).toEqual([1, 1]);
  expect(plain(bin([3, 3, 3], 2))).toEqual({ x1: [1.5, 3], x2: [3, 4.5], y1: [0, 0], y2: [0, 3] });
  expect([...bin([-1e308, 0, 1e308], 2).y2]).toEqual([1, 2]);
  expect([...bin([-Infinity, 0, 1, Infinity], [-Infinity, 0, Infinity]).y2]).toEqual([0, 2]);
  expect([...bin([0, 1, 2], Infinity).y2]).toEqual([3]);
  for (const v of [Number.MAX_VALUE, -Number.MAX_VALUE]) {
    const top = bin([v], 2);
    expect(Array.from(top.x1).concat(top.x2[1]!).every(Number.isFinite)).toBe(true);
    expect(top.y2[0]! + top.y2[1]!).toBe(1);
  }
  const huge = bin([1e16, 1e16], 2);
  expect(huge.x2[0]).toBeGreaterThan(huge.x1[0]!);
  expect([...huge.y2]).toEqual([0, 2]);
});

test('bin with edges puts a value on an edge in the bin above and drops what is outside', () => {
  expect(plain(bin([0, 0.5, 1, 5, 10, 11, -1, NaN], [0, 1, 10]))).toEqual({
    x1: [0, 1],
    x2: [1, 10],
    y1: [0, 0],
    y2: [2, 3],
  });
});

test('stack layers series row by row, negatives downwards', () => {
  expect(
    stack([
      [1, -1, 2],
      [3, -2, NaN],
      [1, 1, 1],
    ]).map(plain),
  ).toEqual([
    { y1: [0, 0, 0], y2: [1, -1, 2] },
    { y1: [1, -1, 2], y2: [4, -3, 2] },
    { y1: [4, 0, 2], y2: [5, 1, 3] },
  ]);
});

test('cumulate adds up in array order, NaN and missing as zero, and fills out when it is long enough', () => {
  expect(Array.from(cumulate([1, 2, Number.NaN, -4, 5]))).toEqual([1, 3, 3, -1, 4]);
  expect(Array.from(cumulate([1, null, undefined, 2] as unknown as number[]))).toEqual([1, 1, 1, 3]);
  expect(cumulate([])).toEqual(new Float64Array(0));
  const out = new Float64Array([9, 9, 9, 9]);
  expect(cumulate([1, 2, 3], out)).toBe(out);
  expect(Array.from(out)).toEqual([1, 3, 6, 9]);
  const short = new Float64Array(2);
  const grown = cumulate([1, 2, 3], short);
  expect(grown).not.toBe(short);
  expect(Array.from(grown)).toEqual([1, 3, 6]);
});

test('cumulate over a million values', () => {
  const values = Float64Array.from({ length: 1_000_000 }, (_, i) => i % 7);
  const out = new Float64Array(values.length);
  cumulate(values, out);
  const start = performance.now();
  cumulate(values, out);
  console.info(`cumulate over 1,000,000 values: ${(performance.now() - start).toFixed(2)} ms`);
  expect(out.at(-1)).toBe(2_999_997);
});

test('a histogram is the bins handed to the bar mark', () => {
  const el = host();
  plot(el, {
    ...frame,
    y: { domain: [0, 4], label: '' },
    marks: [bar({ ...bin([1, 1, 1, 1, 9], [0, 5, 10]), color: RED })],
  });
  expect(pixel(el, 25, 15)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 75, 85)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 75, 65)[3]).toBe(0);
});

const CURVES = ['linear', 'step', 'smooth'] as const;
const GAP_X = [0, 2, 4, 5, 6, 8, 10];
const gapped = (v: number, missing = NaN) => [v, v, v, missing, v, v, v];

test('a value that is not finite leaves a gap in a line, whatever its curve', () => {
  for (const curve of CURVES) {
    for (const missing of [NaN, Infinity, -Infinity]) {
      const el = host();
      plot(el, {
        ...clear,
        marks: [line({ x: GAP_X, y: gapped(0.5, missing), curve: curved(curve), color: RED, width: 4 })],
      });
      expect(pixel(el, 20, 50), curve).toEqual(RED_PIXEL);
      expect(pixel(el, 80, 50), curve).toEqual(RED_PIXEL);
      expect(pixel(el, 50, 50)[3], `${curve} ${missing}`).toBe(0);
    }

    const ends = host();
    plot(ends, {
      ...clear,
      marks: [
        line({ x: [0, 2, 8, 10], y: [NaN, 0.5, 0.5, NaN], curve: curved(curve), color: RED, width: 4 }),
      ],
    });
    expect(pixel(ends, 50, 50), curve).toEqual(RED_PIXEL);

    const lone = host();
    plot(lone, {
      ...clear,
      marks: [
        line({
          x: [0, 2, 5, 8, 10],
          y: [0.5, NaN, 0.5, NaN, 0.5],
          curve: curved(curve),
          color: RED,
          width: 4,
        }),
      ],
    });
    for (const at of [1, 30, 50, 70, 99]) expect(pixel(lone, at, 50)[3], `${curve} ${at}`).toBe(0);
  }
});

test('a smooth line curves each run between gaps on its own', () => {
  const el = host();
  plot(el, {
    ...clear,
    width: 400,
    marks: [line({ x: GAP_X, y: [0, 1, 0, NaN, 0, 1, 0], curve: monotoneX, color: RED, width: 4 })],
  });
  for (const at of [40, 120, 280, 360]) {
    expect(pixel(el, at, 50), `straight at ${at}`).toEqual([0, 0, 0, 0]);
    expect(pixel(el, at, 38), `curved at ${at}`).toEqual(RED_PIXEL);
  }
  expect(pixel(el, 200, 99)[3]).toBe(0);

  const dense = host();
  plot(dense, {
    ...clear,
    width: 400,
    marks: [
      line({
        x: [0, 0.01, 1, 2, 4, 6, 8],
        y: [0, 1, 0, NaN, 0, 1, 0],
        curve: monotoneX,
        color: RED,
        width: 4,
      }),
    ],
  });
  expect(pixel(dense, 200, 50), 'straight after a run sharing a pixel').toEqual([0, 0, 0, 0]);
  expect(pixel(dense, 200, 38), 'curved after a run sharing a pixel').toEqual(RED_PIXEL);
});

const inked = (el: HTMLElement, from: number, to: number, y = 50) =>
  Array.from({ length: to - from }, (_, i) => pixel(el, from + i, y)[3]! > 0);
const dashedLine = (o: Partial<Parameters<typeof line>[0]>, more: Partial<Options> = {}) => {
  const el = host();
  plot(el, {
    ...clear,
    ...more,
    marks: [line({ x: [0, 5, 10], y: [0.5, 0.5, 0.5], color: RED, width: 2, ...o })],
  });
  return el;
};

test('dash leaves gaps along a straight, a step and a smooth line, at dpr 1 and 2', () => {
  const was = devicePixelRatio;
  try {
    for (const dpr of [1, 2]) {
      Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
      for (const curve of CURVES) {
        // [4, 4] at width 2: a dash inks 8k - 1 to 8k + 5 with its round caps, leaving 8k + 5 to 8k + 7.
        const el = dashedLine({ curve: curved(curve), dash: dashed([4, 4]) });
        const at = `${curve} at dpr ${dpr}`;
        expect([pixel(el, 2, 50), pixel(el, 10, 50), pixel(el, 42, 50)], at).toEqual([
          RED_PIXEL,
          RED_PIXEL,
          RED_PIXEL,
        ]);
        expect([pixel(el, 5, 50)[3], pixel(el, 13, 50)[3], pixel(el, 45, 50)[3]], at).toEqual([0, 0, 0]);
      }
    }
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('dash [0, 6] at width 3 draws round dots', () => {
  const el = dashedLine({ dash: dashed([0, 6]), width: 3 });
  expect([6, 12, 48].map(x => pixel(el, x, 50)[3]! > 0)).toEqual([true, true, true]);
  expect([3, 9, 45].map(x => pixel(el, x, 50)[3])).toEqual([0, 0, 0]);
});

test('without dash a line ends square at its last point, unbroken, beside a dashed one', () => {
  const el = host();
  plot(el, {
    ...clear,
    marks: [
      line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 2, dash: dashed([4, 4]) }),
      line({ x: [2, 8], y: [0.25, 0.25], color: RED, width: 4 }),
    ],
  });
  expect(inked(el, 20, 80, 75).every(Boolean)).toBe(true);
  expect([pixel(el, 19, 75)[3], pixel(el, 80, 75)[3]]).toEqual([0, 0]);
});

test('dashFrom draws solid before its x and dashed after it, in dash or else a default', () => {
  for (const dash of [[4, 4], undefined]) {
    const el = dashedLine({ dash: dashed(dash, { fromX: 5 }) });
    expect(inked(el, 0, 50).every(Boolean), String(dash)).toBe(true);
    expect(
      inked(el, 50, 100).some(on => !on),
      String(dash),
    ).toBe(true);
    expect(inked(el, 50, 100).some(Boolean), String(dash)).toBe(true);
  }
});

test('dashFrom dashes where x is above it, on a reversed axis too', () => {
  const el = dashedLine({ dash: dashed(undefined, { fromX: 5 }) }, { x: bare([10, 0]) });
  expect(inked(el, 50, 100).every(Boolean)).toBe(true);
  expect(inked(el, 0, 50).some(on => !on)).toBe(true);
  expect(inked(el, 0, 50).some(Boolean)).toBe(true);
});

test('a dashFrom far past either end of the axis draws the line all solid or all dashed', () => {
  for (const domain of [
    [0, 10],
    [10, 0],
  ] satisfies [number, number][]) {
    const more = { x: bare(domain) };
    const solid = pixels(dashedLine({}, more));
    const dashes = pixels(dashedLine({ dash: dashed([6, 6]) }, more));
    expect(solid).not.toEqual(dashes);
    for (const [dashFrom, like] of [
      [Number.MAX_VALUE, solid],
      [-Number.MAX_VALUE, dashes],
      [1e6, solid],
      [-1e6, dashes],
    ] as const)
      expect(
        pixels(dashedLine({ dash: dashed(undefined, { fromX: dashFrom }) }, more)),
        `${dashFrom} on [${domain.join(', ')}]`,
      ).toEqual(like);
  }
});

test('dashFrom holds across a gap in the data and moves with a zoom', () => {
  const el = host();
  plot(el, {
    ...clear,
    marks: [line({ x: GAP_X, y: gapped(0.5), color: RED, width: 2, dash: dashed([4, 4], { fromX: 3 }) })],
  });
  expect(inked(el, 0, 30).every(Boolean)).toBe(true);
  expect(inked(el, 30, 40).some(on => !on)).toBe(true);
  expect(inked(el, 42, 59).some(Boolean)).toBe(false);
  expect(inked(el, 60, 100).some(on => !on)).toBe(true);
  expect(inked(el, 60, 100).some(Boolean)).toBe(true);

  const zoomed = dashedLine({ dash: dashed([4, 4], { fromX: 7.5 }) }, { view: { x: [5, 10] } });
  expect(inked(zoomed, 0, 50).every(Boolean)).toBe(true);
  expect(inked(zoomed, 50, 100).some(on => !on)).toBe(true);
});

test.each([[], [-1, 4], [NaN, 4], [Infinity, 4], [0], [0, 0]].map(d => [`[${d.join(', ')}]`, d] as const))(
  'dashed(%s) throws',
  (_, dash) => {
    expect(() => dashed(dash)).toThrow('dash takes lengths of 0 or more, not all 0');
  },
);

test.each([4, '4', 0, {}])('dashed(%j), not a list, throws', dash => {
  expect(() => dashed(dash as never)).toThrow('dash takes lengths of 0 or more, not all 0');
});

test.each([NaN, Infinity, -Infinity])('dashed(list, { fromX: %s }) throws', fromX => {
  expect(() => dashed([4, 4], { fromX })).toThrow('dashFrom takes a finite x');
});

test('the legend swatch of a dashed line is a dashed line, dotted for dots, and solid with dashFrom', () => {
  const swatch = (o: Partial<Parameters<typeof line>[0]>) => {
    const el = host();
    plot(el, {
      ...frame,
      marks: [line({ x: [0, 10], y: [0, 1], color: RED, label: 'a', ...o })],
      use: [legend()],
    });
    const s = el.querySelector<HTMLElement>('span > span')!;
    return [s.style.borderBottom, s.style.backgroundColor, getComputedStyle(s).width];
  };
  expect(swatch({ dash: dashed([4, 4]) })).toEqual(['2px dashed rgb(255, 0, 0)', '', '10px']);
  expect(swatch({ dash: dashed([4]) })).toEqual(['2px dashed rgb(255, 0, 0)', '', '10px']);
  expect(swatch({ dash: dashed([0, 6]) })).toEqual(['2px dotted rgb(255, 0, 0)', '', '10px']);
  expect(swatch({ dash: dashed([0, 6, 0]) })).toEqual(['2px dashed rgb(255, 0, 0)', '', '10px']);
  for (const o of [{}, { dash: dashed(undefined, { fromX: 5 }) }, { dash: dashed([4, 4], { fromX: 5 }) }])
    expect(swatch(o)).toEqual(['', 'rgb(255, 0, 0)', '10px']);
});

test.each([[[4, 4]], [4], ['4'], [0], [{}], [[]], [true]])(
  'line({ dash: %j }) throws, naming dashed()',
  dash => {
    expect(() => line({ x: [0], y: [0], color: RED, dash: dash as never })).toThrow(
      'line: dash takes dashed()',
    );
  },
);

test.each([5, 0, NaN, null])('line({ dashFrom: %s }) throws, naming dashed(list, { fromX })', dashFrom => {
  expect(() => line({ x: [0], y: [0], color: RED, dash: dashed([4, 4]), dashFrom } as never)).toThrow(
    'line: dashFrom is dashed(list, { fromX })',
  );
});

test('line() takes dash null or undefined, and a dashFrom of undefined, as no dash', () => {
  const plain = pixels(dashedLine({}));
  for (const o of [{ dash: null }, { dash: undefined }, { dashFrom: undefined }])
    expect(pixels(dashedLine(o as never)), JSON.stringify(o)).toEqual(plain);
});

test('dashed() is [6, 6] when left out, and takes a fromX of undefined as none, with the swatch', () => {
  expect(pixels(dashedLine({ dash: dashed() }))).toEqual(pixels(dashedLine({ dash: dashed([6, 6]) })));
  expect(dashed([4, 4], { fromX: undefined }).swatch).toEqual({ dash: [4, 4] });
  expect(dashed([4, 4], { fromX: 0 }).swatch).toBeUndefined();
  expect(() => dashed([4, 4], { fromX: null as never })).toThrow('dashFrom takes a finite x');
});

test('each dashed() has its own list, so changing one leaves the others', () => {
  const list = [4, 4];
  const given = dashed(list);
  const [a, b] = [dashed(), dashed(undefined, { fromX: 5 })];
  a.dash.fill(0);
  a.swatch!.dash!.fill(0);
  list.fill(0);
  expect([given.dash, b.dash, dashed().dash, dashed().swatch!.dash]).toEqual([
    [4, 4],
    [6, 6],
    [6, 6],
    [6, 6],
  ]);
});

test('a value missing from an area, or from either of its bounds, leaves it empty there', () => {
  for (const curve of CURVES) {
    for (const o of [
      { y: gapped(0.5) },
      { y1: gapped(0.2), y2: gapped(0.8, 0.8) },
      { y1: gapped(0.2, 0.2), y2: gapped(0.8) },
      { y1: gapped(0.2, Number.MAX_VALUE), y2: gapped(0.8, 0.8) },
    ]) {
      const el = host();
      plot(el, { ...clear, marks: [area({ x: GAP_X, ...o, curve: curved(curve), color: RED })] });
      expect(pixel(el, 20, 60), curve).toEqual(RED_PIXEL);
      expect(pixel(el, 80, 60), curve).toEqual(RED_PIXEL);
      expect(pixel(el, 50, 60)[3], `${curve} ${Object.keys(o).join()}`).toBe(0);
    }
  }
});

test('a shade under a line and a blended area close one shape per run around a gap', () => {
  const shaded = host();
  plot(shaded, {
    ...clear,
    marks: [line({ x: GAP_X, y: gapped(0.8), color: RED, width: 2, fill: gradient(0.18, 0) })],
  });
  expect(pixel(shaded, 20, 60)[3]).toBeGreaterThan(0);
  expect(pixel(shaded, 80, 60)[3]).toBeGreaterThan(0);
  expect(pixel(shaded, 50, 60)[3]).toBe(0);

  const blended = host();
  plot(blended, {
    ...clear,
    marks: [area({ x: GAP_X, y: gapped(0.8), color: RED, fill: gradient(0.4, 0) })],
  });
  expect(pixel(blended, 20, 30)[3]).toBeGreaterThan(0);
  expect(pixel(blended, 80, 30)[3]).toBeGreaterThan(0);
  expect(pixel(blended, 50, 30)[3]).toBe(0);

  const missing = host();
  plot(missing, {
    ...clear,
    marks: [area({ x: [0, 10], y1: [NaN, NaN], y2: [NaN, NaN], color: RED, fill: gradient(0.4, 0) })],
  });
  expect(pixel(missing, 50, 50)[3]).toBe(0);
});

test('with more points than pixels, a pixel inside a run of missing values is empty', () => {
  const x = Float64Array.from({ length: 10_000 }, (_, i) => i / 1000);
  const y = Float64Array.from(x, v => ((v >= 4 && v < 6) || (v >= 7 && v < 8) ? NaN : 0.5));
  const el = host();
  plot(el, { ...clear, marks: [line({ x, y, color: RED, width: 4 })] });
  expect(pixel(el, 20, 50)).toEqual(RED_PIXEL);
  expect(pixel(el, 65, 50)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 50)[3]).toBe(0);
  expect(pixel(el, 75, 50)[3]).toBe(0);
});

test('a stacked layer with a missing value has no thickness there, and the layer above still sits on it', () => {
  const x = [0, 5, 10];
  const [bottom, top] = stack([
    [0.3, NaN, 0.3],
    [0.4, 0.4, 0.4],
  ]);
  expect(bottom!.y2[1]).toBe(bottom!.y1[1]);
  expect(top!.y1[1]).toBe(bottom!.y2[1]);
  const el = host();
  plot(el, {
    ...clear,
    marks: [area({ x, ...bottom!, color: RED }), area({ x, ...top!, color: BLUE })],
  });
  expect(pixel(el, 50, 80)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 2, 85)).toEqual(RED_PIXEL);
  expect(pixel(el, 2, 50)).toEqual([0, 0, 255, 255]);
});

test('ticks({ width }) draws each tick that wide and one on the edge of the plot whole; 0 draws none', () => {
  const drawn = (width?: number) => {
    const el = host();
    plot(el, {
      ...clear,
      width: 120,
      margin: { top: 0, right: 10, bottom: 0, left: 10 },
      marks: [ticks({ x: [5, 10], y: [0.5, 0.5], size: 10, color: RED, width })],
    });
    return (x: number) => pixel(el, x, 50);
  };
  const wide = drawn(2);
  expect([wide(58)[3], wide(59), wide(60), wide(61)[3]]).toEqual([0, RED_PIXEL, RED_PIXEL, 0]);
  expect([wide(109), wide(110)]).toEqual([RED_PIXEL, RED_PIXEL]);
  const odd = drawn(3);
  expect([odd(59), odd(60)]).toEqual([RED_PIXEL, RED_PIXEL]);
  expect([odd(58), odd(61)].every(half)).toBe(true);
  expect([odd(57)[3], odd(62)[3]]).toEqual([0, 0]);
  const fine = drawn();
  expect([fine(59), fine(60), fine(109)].every(half)).toBe(true);
  expect(fine(110)[3]).toBe(0);
  const none = drawn(0);
  expect([none(59)[3], none(60)[3], none(109)[3]]).toEqual([0, 0, 0]);
});

test.each([-1, NaN, Infinity, '1' as unknown as number, null as unknown as number])(
  'ticks({ width: %s }) throws',
  width => {
    expect(() => ticks({ x: [1], y: [1], size: 3, color: RED, width })).toThrow('width takes 0 or more');
  },
);

const raised = { ...frame, x: bare([0, 10]), y: bare([-1, 1]) };
const half = (p: number[]) => p[3]! > 100 && p[3]! < 160;

test.each(['linear', 'step', 'smooth'] as const)(
  'area({ stroke }) draws the top edge of a %s area, not its sides or its baseline',
  curve => {
    const el = host();
    plot(el, {
      ...raised,
      marks: [
        area({ x: [2, 8], y: [0.5, 0.5], curve: curved(curve), color: RED, stroke: BLUE, strokeWidth: 2 }),
      ],
    });
    expect([pixel(el, 50, 23)[3], pixel(el, 50, 24), pixel(el, 50, 25), pixel(el, 50, 26)]).toEqual([
      0,
      BLUE_PIXEL,
      BLUE_PIXEL,
      RED_PIXEL,
    ]);
    expect([pixel(el, 50, 49), pixel(el, 50, 50)[3]]).toEqual([RED_PIXEL, 0]);
    expect([pixel(el, 19, 40)[3], pixel(el, 20, 40), pixel(el, 79, 40), pixel(el, 80, 40)[3]]).toEqual([
      0,
      RED_PIXEL,
      RED_PIXEL,
      0,
    ]);
  },
);

test('area({ stroke }) draws both edges of a band and neither side; strokeWidth 0 draws none', () => {
  const el = host();
  const between = (strokeWidth?: number) =>
    area({ x: [2, 8], y1: [-0.5, -0.5], y2: [0.5, 0.5], color: RED, stroke: BLUE, strokeWidth });
  plot(el, { ...raised, marks: [between(2)] });
  expect([pixel(el, 50, 24), pixel(el, 50, 25), pixel(el, 50, 50)]).toEqual([
    BLUE_PIXEL,
    BLUE_PIXEL,
    RED_PIXEL,
  ]);
  expect([pixel(el, 50, 74), pixel(el, 50, 75), pixel(el, 50, 76)[3]]).toEqual([BLUE_PIXEL, BLUE_PIXEL, 0]);
  expect([pixel(el, 19, 50)[3], pixel(el, 80, 50)[3]]).toEqual([0, 0]);
  const fine = host();
  plot(fine, { ...raised, marks: [between(undefined)] });
  expect([pixel(fine, 50, 24), pixel(fine, 50, 75)].every(half)).toBe(true);
  expect([pixel(fine, 50, 23)[3], pixel(fine, 50, 76)[3]]).toEqual([0, 0]);
  const none = host();
  plot(none, { ...raised, marks: [between(0)] });
  expect([pixel(none, 50, 24)[3], pixel(none, 50, 25), pixel(none, 50, 74), pixel(none, 50, 75)[3]]).toEqual([
    0,
    RED_PIXEL,
    RED_PIXEL,
    0,
  ]);
});

test('area({ stroke }) starts each edge afresh across a gap, so no side is drawn there', () => {
  const el = host();
  const y2 = [0.5, 0.5, NaN, 0.5, 0.5];
  plot(el, {
    ...raised,
    marks: [
      area({
        x: [1, 3, 5, 7, 9],
        y1: [-0.5, -0.5, -0.5, -0.5, -0.5],
        y2,
        color: RED,
        stroke: BLUE,
        strokeWidth: 2,
      }),
    ],
  });
  expect([pixel(el, 20, 24), pixel(el, 80, 75)]).toEqual([BLUE_PIXEL, BLUE_PIXEL]);
  const unstroked = [
    [50, 24],
    [50, 75],
    [30, 50],
    [69, 50],
    [9, 50],
    [90, 50],
  ] as const;
  expect(unstroked.map(([x, y]) => pixel(el, x, y)[3])).toEqual([0, 0, 0, 0, 0, 0]);
});

test('a stacked area strokes its top edge only: not the baseline, nor the edge it shares with the layer below', () => {
  const el = host();
  const layer = (color: string) =>
    area({ x: [2, 8], y: [0.4, 0.4], stack: 's', color, stroke: BLUE, strokeWidth: 2 });
  plot(el, { ...raised, marks: [layer(RED), layer(GREEN)] });
  expect([pixel(el, 50, 9), pixel(el, 50, 10), pixel(el, 50, 11)]).toEqual([
    BLUE_PIXEL,
    BLUE_PIXEL,
    GREEN_PIXEL,
  ]);
  expect([pixel(el, 50, 29), pixel(el, 50, 30), pixel(el, 50, 31)]).toEqual([
    GREEN_PIXEL,
    BLUE_PIXEL,
    RED_PIXEL,
  ]);
  expect([pixel(el, 50, 49), pixel(el, 50, 50)[3]]).toEqual([RED_PIXEL, 0]);
  expect([pixel(el, 19, 40)[3], pixel(el, 80, 20)[3]]).toEqual([0, 0]);
});

test.each([-1, NaN, Infinity, '1' as unknown as number, null as unknown as number])(
  'area({ strokeWidth: %s }) throws, stacked too',
  strokeWidth => {
    expect(() => area({ x: [1], y: [1], color: RED, strokeWidth })).toThrow('strokeWidth takes 0 or more');
    expect(() => area({ x: [1], y: [1], stack: 's', color: RED, strokeWidth })).toThrow(
      'strokeWidth takes 0 or more',
    );
  },
);

test('the x tooltip shows a dash for a line or an area at a gap', () => {
  const el = host();
  const x = [0, 4, 5, 6, 10];
  plot(el, {
    ...frame,
    marks: [
      line({ x, y: [0.5, 0.5, NaN, 0.5, 0.5], color: RED, label: 'L' }),
      area({ x, y: [0.3, 0.3, NaN, 0.3, 0.3], color: RED, label: 'A' }),
      area({ x, y1: [0, 0, NaN, 0, 0], y2: [0.2, 0.2, 0.2, 0.2, 0.2], color: RED, label: 'B' }),
    ],
    use: [tooltip({ mode: 'x', title: () => 'at', value: String })],
  });
  hover(el, 45, 50);
  for (const label of ['L', 'A', 'B']) expect(tipLines(el)).toContain(`${label}: –`);
  hover(el, 20, 50);
  expect(tipLines(el)).toContain('L: 0.5');
  expect(tipLines(el)).toContain('B: 0.2');
});

test('a joined line or area is drawn straight across a gap, whatever its curve, and not past its ends', () => {
  for (const curve of CURVES) {
    const el = host();
    plot(el, {
      ...clear,
      marks: [line({ x: GAP_X, y: gapped(0.5), curve: curved(curve), join: true, color: RED, width: 4 })],
    });
    expect(pixel(el, 50, 50), curve).toEqual(RED_PIXEL);

    for (const o of [
      { y: gapped(0.5) },
      { y1: gapped(0.2), y2: gapped(0.8, 0.8) },
      { y1: gapped(0.2, 0.2), y2: gapped(0.8) },
    ]) {
      const filled = host();
      plot(filled, {
        ...clear,
        marks: [area({ x: GAP_X, ...o, curve: curved(curve), join: true, color: RED })],
      });
      expect(pixel(filled, 50, 60), `${curve} ${Object.keys(o).join()}`).toEqual(RED_PIXEL);
    }

    const ends = host();
    plot(ends, {
      ...clear,
      marks: [
        line({
          x: [0, 2, 5, 8, 10],
          y: [NaN, 0.5, NaN, 0.5, NaN],
          curve: curved(curve),
          join: true,
          color: RED,
          width: 4,
        }),
      ],
    });
    expect(pixel(ends, 50, 50), curve).toEqual(RED_PIXEL);
    for (const at of [5, 95]) expect(pixel(ends, at, 50)[3], `${curve} ${at}`).toBe(0);

    const none = host();
    plot(none, {
      ...clear,
      marks: [line({ x: [0, 10], y: [NaN, NaN], curve: curved(curve), join: true, color: RED, width: 4 })],
    });
    for (const at of [1, 50, 99]) expect(pixel(none, at, 50)[3], `${curve} ${at}`).toBe(0);
  }
});

test('a joined line or area is drawn straight across a sloped gap, and with its curve beside it', () => {
  const x = [0, 2, 5, 8, 10];
  const y = [0.2, 0.2, NaN, 0.8, 1];
  for (const curve of CURVES) {
    const el = host();
    plot(el, { ...clear, marks: [line({ x, y, curve: curved(curve), join: true, color: RED, width: 4 })] });
    expect(pixel(el, 50, 50), curve).toEqual(RED_PIXEL);
    expect(pixel(el, 90, 20)[3], curve).toBe(curve === 'step' ? 255 : 0);

    const filled = host();
    plot(filled, { ...clear, marks: [area({ x, y, curve: curved(curve), join: true, color: RED })] });
    expect(pixel(filled, 50, 55), curve).toEqual(RED_PIXEL);
    expect(pixel(filled, 50, 45)[3], curve).toBe(0);

    const band = host();
    const y1 = [0, 0, NaN, 0.6, 0.8];
    plot(band, { ...clear, marks: [area({ x, y1, y2: y, curve: curved(curve), join: true, color: RED })] });
    expect(pixel(band, 50, 60), curve).toEqual(RED_PIXEL);
    for (const at of [45, 75]) expect(pixel(band, 50, at)[3], `${curve} ${at}`).toBe(0);
  }
});

test('a joined line or area bridges a gap from and to its actual end points when they share a pixel', () => {
  const x = [0, 2, 5, 8, 8.001, 10];
  const row = (v: number) => 100 - v * 100;
  for (const curve of CURVES) {
    const mark = line({
      x,
      y: [0.2, 0.2, NaN, 0.8, 0.2, 0.2],
      curve: curved(curve),
      join: true,
      color: RED,
      width: 4,
    });
    const el = host();
    plot(el, { ...clear, marks: [mark] });
    expect(pixel(el, 50, row(mark.sampleAtX!(5) as number)), curve).toEqual(RED_PIXEL);

    const under = area({
      x,
      y: [0.2, 0.2, NaN, 0.2, 0.8, 0.8],
      curve: curved(curve),
      join: true,
      color: RED,
    });
    const filled = host();
    plot(filled, { ...clear, marks: [under] });
    const top = row((under.sampleAtX!(5) as { y2: number }).y2);
    expect(pixel(filled, 50, top + 5), curve).toEqual(RED_PIXEL);
    expect(pixel(filled, 50, top - 5)[3], curve).toBe(0);

    const y1 = [0.6, 0.6, NaN, 0.6, 0, 0];
    const between = area({
      x,
      y1,
      y2: x.map((_, i) => (i === 2 ? NaN : 0.9)),
      curve: curved(curve),
      join: true,
      color: RED,
    });
    const band = host();
    plot(band, { ...clear, marks: [between] });
    const bottom = row((between.sampleAtX!(5) as { y1: number }).y1);
    expect(pixel(band, 50, bottom - 5), curve).toEqual(RED_PIXEL);
    expect(pixel(band, 50, bottom + 5)[3], curve).toBe(0);
  }
});

test('a joined line or area still breaks where a finite value overflows once projected', () => {
  const x = [0, 5, 10];
  const y = [0.2, Number.MAX_VALUE, 0.8];
  for (const curve of CURVES) {
    const el = host();
    plot(el, { ...clear, marks: [line({ x, y, curve: curved(curve), join: true, color: RED, width: 4 })] });
    expect(pixel(el, 50, 50)[3], curve).toBe(0);

    const filled = host();
    plot(filled, { ...clear, marks: [area({ x, y, curve: curved(curve), join: true, color: RED })] });
    expect(pixel(filled, 50, 90)[3], curve).toBe(0);
  }
});

test('a joined line or area is sampled across a gap as it is drawn, and not past its ends', () => {
  const x = [0, 2, 4, 6, 8];
  const y = [1, 3, NaN, 8, 9];
  const joined = (curve: Curve) => line({ x, y, curve, join: true, color: RED });
  expect([3, 4, 5].map(v => joined('linear').sampleAtX!(v))).toEqual([4.25, 5.5, 6.75]);
  for (const curve of CURVES) {
    expect(
      [3, 4, 5].map(v => joined(curved(curve)).sampleAtX!(v)),
      curve,
    ).toEqual([4.25, 5.5, 6.75]);
    expect(area({ x, y, curve: curved(curve), join: true, color: RED }).sampleAtX!(4), curve).toEqual({
      y1: 0,
      y2: 5.5,
      band: false,
    });
  }
  expect(joined('step').sampleAtX!(7)).toBe(8);
  const long = { x: [0, 2, 4, 6, 8, 10], y: [1, 3, NaN, 8, 9, 9.5], curve: monotoneX, color: RED };
  const run = line({ x: [6, 8, 10], y: [8, 9, 9.5], curve: monotoneX, color: RED });
  expect(line({ ...long, join: true }).sampleAtX!(7)).toBe(run.sampleAtX!(7));
  expect(run.sampleAtX!(7)).not.toBe(8.5);
  expect(
    area({ x, y1: [0, 0, NaN, 0, 0], y2: [2, 2, 2, 2, 2], join: true, color: RED }).sampleAtX!(4),
  ).toEqual({ y1: 0, y2: 2, band: true });

  const open = [NaN, 3, NaN, 8, NaN];
  for (const curve of CURVES) {
    const mark = line({ x, y: open, curve: curved(curve), join: true, color: RED });
    expect(mark.sampleAtX!(4), curve).toBeDefined();
    for (const v of [1, 7, 9]) expect(mark.sampleAtX!(v), `${curve} ${v}`).toBeUndefined();
    const filled = area({ x, y: open, curve: curved(curve), join: true, color: RED });
    for (const v of [1, 7, 9]) expect(filled.sampleAtX!(v), `area ${curve} ${v}`).toBeUndefined();
    expect(
      line({ x, y: x.map(() => NaN), curve: curved(curve), join: true, color: RED }).sampleAtX!(4),
    ).toBeUndefined();
  }
});

test("curve: monotoneX traces and samples as 'smooth' did on 0.12, across a gap and past either end", () => {
  const traced = (xs: number[], ys: number[], back?: boolean) => {
    const out: number[][] = [];
    monotoneX.trace({ bezierCurveTo: (...a) => out.push(a) }, xs, ys, xs.length, back);
    return out;
  };
  const near = (rows: number[][]) => rows.map(r => r.map(v => expect.closeTo(v, 12)));
  const third = 1 / 3;
  expect(traced([0, 1, 3, 4], [0, 2, 2, 5])).toEqual(
    near([
      [third, 2 * third, 2 / 3, 2, 1, 2],
      [5 / 3, 2, 7 / 3, 2, 3, 2],
      [10 / 3, 2, 11 / 3, 4, 4, 5],
    ]),
  );
  expect(traced([0, 1, 3, 4], [0, 2, 2, 5], true)).toEqual(
    near([
      [11 / 3, 4, 10 / 3, 2, 3, 2],
      [7 / 3, 2, 5 / 3, 2, 1, 2],
      [2 / 3, 2, third, 2 * third, 0, 0],
    ]),
  );
  expect(traced([0, 0, 2], [1, 3, 0])).toEqual(
    near([
      [0, 1, 0, 3, 0, 3],
      [2 / 3, 3, 4 / 3, 1, 2, 0],
    ]),
  );
  expect(traced([0, 2], [1, 3])).toEqual(near([[2 / 3, 5 / 3, 4 / 3, 7 / 3, 2, 3]]));
  expect(traced([0], [1])).toEqual([]);

  const x = [0, 1, 2, 3, 4, 5, 6];
  const y = [0, 2, 1, NaN, 3, 5, 4];
  const at = [-1, 0, 0.5, 1, 1.5, 2, 2.5, 3.5, 4, 4.5, 5.5, 6, 6.5];
  const was = [undefined, 0, 1.25, 2, 1.625, 1, undefined, undefined, 3, 4.25, 4.625, 4, undefined];
  expect(at.map(v => line({ x, y, curve: monotoneX, color: RED }).sampleAtX!(v))).toEqual(was);
  expect(
    at.map(
      v => (area({ x, y, curve: monotoneX, color: RED }).sampleAtX!(v) as { y2: number } | undefined)?.y2,
    ),
  ).toEqual(was);
  expect(line({ x, y, curve: monotoneX, color: RED }).sampleAtX!(0.5, true)).toBe(1);
});

test.each([
  [
    'line',
    (curve: unknown) =>
      line({ x: [0, 5, 10], y: [0.2, 0.8, 0.2], curve: curve as Curve, color: RED, width: 4 }),
  ],
  [
    'area',
    (curve: unknown) => area({ x: [0, 5, 10], y: [0.2, 0.8, 0.2], curve: curve as Curve, color: RED }),
  ],
  [
    'stacked area',
    (curve: unknown) =>
      area({ x: [0, 5, 10], y: [0.2, 0.8, 0.2], curve: curve as Curve, color: RED, stack: 's' }),
  ],
] as const)(
  "%s() throws on curve: 'smooth', naming monotoneX, and draws null or another string straight",
  (kind, make) => {
    expect(() => make('smooth')).toThrow(`${kind.split(' ').at(-1)}: curve 'smooth' is the monotoneX import`);
    const drawn = (curve: unknown) => {
      const el = host();
      plot(el, { ...clear, marks: [make(curve), make(curve)] });
      return pixels(el);
    };
    const straight = drawn('linear');
    for (const curve of [undefined, null, 'curly']) expect(drawn(curve), String(curve)).toEqual(straight);
    expect(drawn(monotoneX)).not.toEqual(straight);
    expect(make(null).sampleAtX!(2.5)).toEqual(make('linear').sampleAtX!(2.5));
  },
);

test("with enter: 'fade' marks appear together, over a grid that is there from the start", () => {
  fakeClock();
  const el = host();
  plot(el, { ...frame, marks: [flat(0.55)], use: [animate({ duration: 600, enter: 'fade' })] });
  expect(pixel(el, 10, 45)[3]).toBe(0);
  expect(pixel(el, 50, 50)[3]).toBe(255);

  vi.advanceTimersByTime(100);
  const left = pixel(el, 10, 45)[3]!;
  expect(left).toBeGreaterThan(0);
  expect(left).toBeLessThan(255);
  expect(pixel(el, 97, 45)[3]).toBe(left);

  vi.advanceTimersByTime(600);
  expect(pixel(el, 97, 45)).toEqual(RED_PIXEL);
});

test('marks are revealed from the left on the first paint', () => {
  fakeClock();
  const el = host();
  plot(el, { ...frame, marks: [flat(0.55)], use: [animate({ duration: 600 })] });
  expect(pixel(el, 10, 45)[3]).toBe(0);
  expect(pixel(el, 50, 50)[3]).toBe(255);

  vi.advanceTimersByTime(100);
  expect(pixel(el, 10, 45)).toEqual(RED_PIXEL);
  expect(pixel(el, 97, 45)[3]).toBe(0);

  vi.advanceTimersByTime(600);
  expect(pixel(el, 97, 45)).toEqual(RED_PIXEL);
});

test('a data change cross-fades, leaves unchanged pixels alone, and a second update skips the fade', () => {
  fakeClock();
  const el = host();
  const chart = plot(el, { ...frame, marks: [flat(0.55)], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);
  const grid = pixel(el, 50, 50);

  chart.update({ marks: [flat(0.25)] });
  expect(pixel(el, 50, 45)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 75)[3]).toBe(0);

  vi.advanceTimersByTime(150);
  const going = pixel(el, 50, 45)[3]!;
  const coming = pixel(el, 50, 75)[3]!;
  expect(going).toBeGreaterThan(0);
  expect(going).toBeLessThan(255);
  expect(coming).toBeGreaterThan(0);
  expect(coming).toBeLessThan(255);
  pixel(el, 50, 50).forEach((v, i) => expect(Math.abs(v - grid[i]!)).toBeLessThanOrEqual(1));

  chart.update({ marks: [flat(0.85)] });
  expect(pixel(el, 50, 15)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 75)[3]).toBe(0);

  vi.advanceTimersByTime(700);
  chart.update({ marks: [flat(0.25)] });
  expect(pixel(el, 50, 15)).toEqual(RED_PIXEL);
  vi.advanceTimersByTime(700);
  expect(pixel(el, 50, 75)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 15)[3]).toBe(0);
});

test('nothing animates with a duration of zero, or once the chart is resized', () => {
  fakeClock();
  const still = host();
  plot(still, { ...frame, marks: [flat(0.55)], use: [animate({ duration: 0 })] });
  expect(pixel(still, 97, 45)).toEqual(RED_PIXEL);
  const endless = host();
  plot(endless, { ...frame, marks: [flat(0.55)], use: [animate({ duration: Infinity })] });
  expect(pixel(endless, 97, 45)).toEqual(RED_PIXEL);

  const el = host();
  const chart = plot(el, { ...frame, marks: [flat(0.55)], use: [animate({ duration: 600 })] });
  expect(pixel(el, 97, 45)[3]).toBe(0);
  chart.update({ width: 120 });
  expect(pixel(el, 115, 45)).toEqual(RED_PIXEL);
  vi.advanceTimersByTime(100);
  expect(pixel(el, 115, 45)).toEqual(RED_PIXEL);
});

test('the WebGL layer takes part in the entrance and an update in between does not undo it', () => {
  fakeClock();
  const fading = host();
  const chart = plot(fading, {
    ...frame,
    marks: [pile(30_000)],
    use: [animate({ duration: 300, enter: 'fade' })],
  });
  const layer = fading.querySelectorAll('canvas')[1]!;
  expect(layer.style.opacity).toBe('0');
  chart.update({});
  expect(layer.style.opacity).toBe('0');
  vi.advanceTimersByTime(400);
  expect(layer.style.opacity).toBe('');

  const el = host();
  const revealed = plot(el, {
    ...frame,
    marks: [pile(30_000)],
    use: [animate({ duration: 300 })],
  });
  const clip = el.querySelectorAll('canvas')[1]!.style;
  const outline = () => (clip.clipPath.match(/-?[\d.e-]+px/g) ?? []).map(parseFloat);
  expect(outline()).toEqual([0, 0, 0, 0, 0, 100, 0, 100]);
  revealed.update({});
  expect(outline()).toEqual([0, 0, 0, 0, 0, 100, 0, 100]);
  vi.advanceTimersByTime(400);
  expect(clip.clipPath).toBe('inset(0px)');
});

test('a chart first drawn by a resize cross-fades its next data change and does not replay the entrance', () => {
  fakeClock();
  const el = host();
  const chart = plot(el, { ...frame, width: 0, marks: [flat(0.55)], use: [animate({ duration: 600 })] });
  chart.update({ width: 100 });
  expect(pixel(el, 97, 45)).toEqual(RED_PIXEL);
  vi.advanceTimersByTime(700);
  chart.update({ marks: [flat(0.25)] });
  expect(pixel(el, 97, 45)).toEqual(RED_PIXEL);
});

test('a bar grows to its new value: between the two heights it is solid or absent, never faint', () => {
  fakeClock();
  const el = host();
  const chart = plot(el, { ...frame, marks: [column(0.2)], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);

  chart.update({ marks: [column(0.8)] });
  expect(pixel(el, 30, 85)).toEqual(RED_PIXEL);
  expect(pixel(el, 30, 55)[3]).toBe(0);

  vi.advanceTimersByTime(150);
  expect(pixel(el, 30, 55)).toEqual(RED_PIXEL);
  expect(pixel(el, 30, 35)[3]).toBe(0);

  chart.update({ dim: 0.5 });
  expect(pixel(el, 30, 35)).toEqual(RED_PIXEL);
});

test('bars cross-fade when their number changes, and jump without animate', () => {
  fakeClock();
  const el = host();
  const chart = plot(el, { ...frame, marks: [column(0.2)], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [bar({ x1: [2, 6], x2: [4, 8], y1: [0, 0], y2: [0.8, 0.8], color: RED })] });
  vi.advanceTimersByTime(150);
  const faint = pixel(el, 30, 35)[3]!;
  expect(faint).toBeGreaterThan(0);
  expect(faint).toBeLessThan(255);

  const plain = host();
  const still = plot(plain, { ...frame, marks: [column(0.2)] });
  still.update({ marks: [column(0.8)] });
  expect(pixel(plain, 30, 35)).toEqual(RED_PIXEL);
});

test('a bar part-way through its move is finished when another update leaves it unchanged', () => {
  fakeClock();
  const el = host();
  const at = (x: number, y2: number, key: string) =>
    bar({ x1: [x], x2: [x + 2], y1: [0], y2: [y2], color: RED, key });
  const low = at(6, 0.2, 'b');
  const chart = plot(el, { ...frame, marks: [at(2, 0.2, 'a'), low], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);
  const tall = at(2, 0.8, 'a');
  chart.update({ marks: [tall, low] });
  vi.advanceTimersByTime(150);
  expect(pixel(el, 30, 35)[3]).toBe(0);

  chart.update({ marks: [tall, at(6, 0.8, 'b')] });
  expect(pixel(el, 30, 35)).toEqual(RED_PIXEL);
  expect(pixel(el, 70, 35)).toEqual(RED_PIXEL);
});

test('a bar far outside the domain does not wrap round into view', () => {
  const el = host();
  plot(el, { ...frame, marks: [bar({ x1: [429496731], x2: [429496733], y1: [0], y2: [1], color: RED })] });
  expect(pixel(el, 24, 55)[3]).toBe(0);
});

test('a chart too slow to move its bars cross-fades from the picture it had', () => {
  fakeClock();
  const el = host();
  const slow: Mark = {
    type: 'slow',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint: () => vi.advanceTimersByTime(10) }),
  };
  const chart = plot(el, { ...frame, marks: [slow, column(0.2)], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);
  chart.update({
    marks: [slow, bar({ x1: [2], x2: [4], y1: [0], y2: [0.8], color: '#0000ff' })],
  });
  expect(pixel(el, 30, 85)).toEqual(RED_PIXEL);
  expect(pixel(el, 30, 35)[3]).toBe(0);
});

test('a mark that can always morph is still cross-faded when it replaces an unrelated mark', () => {
  fakeClock();
  const el = host();
  const square = (key: string): Mark => ({
    type: 'square',
    key,
    color: RED,
    options: { key },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare({ ctx, dpr }) {
      let t = 1;
      return {
        paint() {
          if (t < 1) return;
          ctx.fillStyle = RED;
          ctx.fillRect(25 * dpr, 41 * dpr, 10 * dpr, 8 * dpr);
        },
        morph: v => void (t = v),
      };
    },
  });
  const chart = plot(el, { ...frame, marks: [square('a')], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [square('b')] });
  vi.advanceTimersByTime(150);
  expect(pixel(el, 30, 45)).toEqual(RED_PIXEL);
});

test('a mark removed while moving is finished before it is released', () => {
  fakeClock();
  const order: string[] = [];
  const mover = (name: string): Mark => ({
    type: 'mover',
    key: 'm',
    color: RED,
    options: { name },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: () => ({ paint() {}, morph: t => void (t === 1 && order.push(`${name} settled`)) }),
    release: () => order.push(`${name} released`),
  });
  const chart = plot(host(), { ...frame, marks: [mover('one')], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [mover('two')] });
  vi.advanceTimersByTime(150);
  order.length = 0;
  chart.update({ marks: [] });
  expect(order).toEqual(['two settled', 'two released']);
});

test('removing one of two listings of the same mark cross-fades the update', () => {
  fakeClock();
  const el = host();
  const at = (x: number, y2: number, key: string) =>
    bar({ x1: [x], x2: [x + 2], y1: [0], y2: [y2], color: RED, key });
  const twice = at(2, 0.2, 'a');
  const chart = plot(el, {
    ...frame,
    marks: [twice, twice, at(6, 0.2, 'b')],
    use: [animate({ duration: 600 })],
  });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [twice, at(6, 0.8, 'b')] });
  vi.advanceTimersByTime(150);
  const faint = pixel(el, 70, 35)[3]!;
  expect(faint).toBeGreaterThan(0);
  expect(faint).toBeLessThan(255);
});

test('a listing dropped and another added in one update cross-fade it, though the count is the same', () => {
  fakeClock();
  const el = host();
  const at = (x: number, y2: number, key: string) =>
    bar({ x1: [x], x2: [x + 1], y1: [0], y2: [y2], color: RED, key });
  const a = at(1, 0.2, 'a');
  const b = at(3, 0.2, 'b');
  const chart = plot(el, { ...frame, marks: [a, a, b, at(6, 0.2, 'c')], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(700);
  chart.update({ marks: [a, b, b, at(6, 0.8, 'c')] });
  vi.advanceTimersByTime(150);
  const faint = pixel(el, 65, 35)[3]!;
  expect(faint).toBeGreaterThan(0);
  expect(faint).toBeLessThan(255);
});

test('the x tooltip gives each stacked area its own value and focuses the one under the pointer', () => {
  const el = host();
  const x = [0, 10];
  const [bottom, top] = stack([
    [0.3, 0.3],
    [0.4, 0.4],
  ]);
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [
      area({ x, ...bottom!, color: RED, label: 'Bottom' }),
      area({ x, ...top!, color: RED, label: 'Top' }),
      area({ x, y1: [0.9, 0.9], y2: [0.95, 0.95], color: RED, group: 'unlabelled' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: () => 'at', value: y => y.toFixed(1) })],
  });
  hover(el, 50, 45);
  expect(tipLines(el).slice(1)).toEqual(['Bottom: 0.3', 'Top: 0.4']);
  expect(pixel(el, 50, 45)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 85)[3]).toBeLessThan(100);

  hover(el, 50, 85);
  expect(pixel(el, 50, 85)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 45)[3]).toBeLessThan(100);
});

test('of two areas that overlap, the pointer focuses the lower one where it is inside both', () => {
  const el = host();
  const x = [0, 10];
  plot(el, {
    ...frame,
    grid: false,
    dim: 0.3,
    marks: [
      area({ x, y: [0.3, 0.3], color: BLUE, label: 'Low' }),
      area({ x, y: [0.8, 0.8], color: RED, label: 'Tall' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: () => 'at', value: String })],
  });
  hover(el, 50, 85);
  expect(pixel(el, 50, 40)[3]).toBeLessThan(100);
  hover(el, 50, 40);
  expect(pixel(el, 50, 40)).toEqual([255, 0, 0, 255]);
});

test('a line within reach of the pointer is focused before the area it lies on', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [
      area({ x: [0, 10], y: [0.8, 0.8], color: RED, label: 'fill' }),
      line({ x: [0, 10], y: [0.55, 0.55], color: '#0000ff', width: 4, label: 'line' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: () => 'at', value: String })],
  });
  hover(el, 50, 48);
  expect(pixel(el, 50, 85)[3]).toBeLessThan(100);
  hover(el, 50, 85);
  expect(pixel(el, 50, 85)).toEqual([255, 0, 0, 255]);
});

test('area focus follows what is drawn: below zero, never where it is flat or has ended', () => {
  const el = host();
  const x = [0, 10];
  const use = () => [
    hoverFocus(),
    tooltip({ mode: 'x' as const, title: () => 'at', value: (y: number) => y.toFixed(1) }),
  ];
  const base = { ...frame, dim: 0.3, y: { domain: [-1, 1] as [number, number], label: '' } };

  plot(el, {
    ...base,
    marks: [
      area({ x, y: [-0.6, -0.6], color: RED, label: 'below' }),
      area({ x, y: [0.6, 0.6], color: RED, label: 'above' }),
    ],
    use: use(),
  });
  expect((hover(el, 50, 65), tipLines(el))).toContain('below: -0.6');
  expect(pixel(el, 50, 35)[3]).toBeLessThan(100);

  const flat = host();
  plot(flat, {
    ...base,
    marks: [
      area({ x, y: [0.9, 0.9], color: RED, label: 'fill' }),
      area({ x, y1: [0, 0], y2: [0, 0], color: RED, label: 'flat' }),
    ],
    use: use(),
  });
  hover(flat, 50, 35);
  expect(pixel(flat, 50, 15)).toEqual([255, 0, 0, 255]);

  const ended = host();
  plot(ended, {
    ...base,
    marks: [
      area({ x: [0, 5], y: [0.6, 0.6], curve: 'step', color: RED, label: 'short' }),
      area({ x, y: [-0.6, -0.6], color: RED, label: 'other' }),
    ],
    use: use(),
  });
  expect((hover(ended, 80, 35), tipLines(ended))).toContain('short: –');
  expect(pixel(ended, 50, 65)).toEqual([255, 0, 0, 255]);
});

test('a line 29 px from the pointer still wins over the area the pointer is in', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [
      line({ x: [0, 10], y: [0.55, 0.55], color: '#0000ff', width: 2, label: 'line' }),
      area({ x: [0, 10], y: [0.8, 0.8], color: RED, label: 'fill' }),
    ],
    use: [hoverFocus(), tooltip({ mode: 'x', title: () => 'at', value: String })],
  });
  hover(el, 50, 74);
  expect(pixel(el, 50, 85)[3]).toBeLessThan(100);
});

test('with one series the hovered bar is picked out; with two the hovered series is', () => {
  const pair = (y2: number, color: string, label?: string) =>
    bar({ x1: [1, 5], x2: [3, 7], y1: [0, 0], y2: [y2, y2], color, label });
  const use = () => [
    hoverFocus({ mode: 'nearest' }),
    tooltip({ mode: 'nearest' as const, text: () => 'tip' }),
  ];

  const one = host();
  plot(one, { ...frame, dim: 0.3, marks: [pair(0.8, RED), flat(0.95)], use: use() });
  hover(one, 20, 55);
  expect(pixel(one, 20, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(one, 60, 55)[3]).toBeLessThan(100);
  expect(pixel(one, 85, 5)).toEqual([255, 0, 0, 255]);
  hover(one, 60, 55);
  expect(pixel(one, 60, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(one, 20, 55)[3]).toBeLessThan(100);
  hover(one, 90, 55);
  expect(pixel(one, 20, 55)).toEqual([255, 0, 0, 255]);

  const two = host();
  plot(two, {
    ...frame,
    dim: 0.3,
    marks: [pair(0.8, RED, 'a'), bar({ x1: [8], x2: [10], y1: [0], y2: [0.8], color: RED, label: 'b' })],
    use: use(),
  });
  hover(two, 20, 55);
  expect(pixel(two, 60, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(two, 90, 55)[3]).toBeLessThan(100);
});

test('a pointer given at creation on a bar of a fixed-size chart does not skip the entrance', () => {
  fakeClock();
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.3,
    marks: [column(0.8)],
    pointer: { x: 3, y: 0.4 },
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
      animate({ duration: 600 }),
    ],
  });
  expect((el.firstElementChild as HTMLElement).innerText).toContain('tip');
  expect(pixel(el, 35, 55)[3]).toBe(0);
  vi.advanceTimersByTime(700);
  expect(pixel(el, 35, 55)).toEqual(RED_PIXEL);
});

test('an update of the focus and the layout during the entrance leaves the picture of the new layout', () => {
  fakeClock();
  const options = {
    ...frame,
    x: { domain: [0, 10], label: '' },
    marks: [column(0.8)],
  } satisfies Partial<Options>;
  const moved = { margin: { top: 0, right: 0, bottom: 60, left: 0 }, dim: 0.3 };
  const el = host();
  const chart = plot(el, {
    ...options,
    margin: { top: 0, right: 0, bottom: 20, left: 0 },
    use: [animate({ duration: 600 })],
  });
  vi.advanceTimersByTime(100);
  chart.update(moved);
  vi.advanceTimersByTime(700);
  const still = host();
  plot(still, { ...options, ...moved });
  expect(drift(pixels(el), pixels(still))).toBeLessThanOrEqual(6);
});

test('a pointer at rest on a bar does not cut the bar short when its data changes', () => {
  fakeClock();
  const el = host();
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: [column(0.2)],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
      animate({ duration: 600 }),
    ],
  });
  vi.advanceTimersByTime(700);
  hover(el, 30, 85);
  chart.update({ marks: [column(0.8)] });
  vi.advanceTimersByTime(150);
  expect(pixel(el, 30, 55)).toEqual(RED_PIXEL);
  expect(pixel(el, 30, 35)[3]).toBe(0);
});

test('a tapped bar lets go of its focus without cutting the bar short when its data changes', () => {
  fakeClock();
  const el = host();
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: [column(0.2)],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
      animate({ duration: 600 }),
    ],
  });
  vi.advanceTimersByTime(700);
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  touch(root, box.left + 30, box.top + 85);
  expect(root.innerText).toContain('tip');
  chart.update({ marks: [column(0.8)] });
  expect(root.innerText).not.toContain('tip');
  vi.advanceTimersByTime(150);
  expect(pixel(el, 30, 55)).toEqual(RED_PIXEL);
  expect(pixel(el, 30, 35)[3]).toBe(0);
});

test('moving between bars of the focused series does not cut their move short', () => {
  fakeClock();
  const el = host();
  const pair = (y2: number) =>
    bar({ x1: [1, 5], x2: [3, 7], y1: [0, 0], y2: [y2, y2], color: RED, label: 'a' });
  const other = bar({ x1: [8], x2: [10], y1: [0], y2: [0.5], color: RED, label: 'b' });
  const chart = plot(el, {
    ...frame,
    dim: 0.3,
    marks: [pair(0.2), other],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
      animate({ duration: 600 }),
    ],
  });
  vi.advanceTimersByTime(700);
  hover(el, 20, 85);
  chart.update({ marks: [pair(0.8), other] });
  vi.advanceTimersByTime(150);
  hover(el, 60, 85);
  expect(pixel(el, 60, 55)).toEqual(RED_PIXEL);
  expect(pixel(el, 60, 35)[3]).toBe(0);
});

test('a margin left out is sized from the labels, and a side that is given is kept', () => {
  const left = (options: Partial<Options>) => {
    let chart!: Internals;
    plot(host(), { ...frame, marks: [], ...options, use: [c => ((chart = c), { destroy() {} })] });
    return chart.margin();
  };
  const small = left({ margin: undefined });
  const wide = left({ margin: undefined, y: { domain: [0, 1_000_000], label: '' } });
  const titled = left({ margin: undefined, y: { domain: [0, 1], label: 'Value' } });
  expect(wide.left).toBeGreaterThan(small.left);
  expect(titled.left).toBeGreaterThan(small.left);
  expect(left({ margin: { left: 5 } })).toEqual({ ...small, left: 5 });
});

test('bands gives each category its bar, and each slot of a group its share of it', () => {
  const round = (pair: Float64Array[]) => pair.map(c => Array.from(c, v => +v.toFixed(3)));
  expect(round(bands(3))).toEqual([
    [-0.4, 0.6, 1.6],
    [0.4, 1.4, 2.4],
  ]);
  expect(round(bands([2, 5], { slot: 1, of: 2 }))).toEqual([
    [2, 5],
    [2.4, 5.4],
  ]);
  expect(round(bands(1, { width: 1 }))).toEqual([[-0.5], [0.5]]);
});

test('a bar given a single y or x starts at zero', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      bar({ x1: [1], x2: [3], y: [0.5], color: RED }),
      bar({ x: [8], y1: [0.72], y2: [0.88], color: RED }),
    ],
  });
  expect(pixel(el, 20, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 20, 35)[3]).toBe(0);
  expect(pixel(el, 5, 21)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 75, 21)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 85, 21)[3]).toBe(0);
});

test('the legend lists each labelled group once, makes room above the plot and focuses on hover', () => {
  const el = host();
  let chart!: Internals;
  const marks = [
    line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'first' }),
    area({ x: [0, 10], y1: [0.2, 0.2], y2: [0.3, 0.3], color: RED, group: 'first' }),
    line({ x: [0, 10], y: [0.75, 0.75], color: '#0000ff', width: 4, label: 'second' }),
    line({ x: [0, 10], y: [0.5, 0.5], color: RED }),
  ];
  plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    marks,
    use: [
      legend(),
      hoverFocus(),
      tooltip({ mode: 'x', title: () => '', value: String }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  const items = [...el.querySelectorAll('span')].filter(s => s.children.length);
  expect(items.map(s => s.textContent)).toEqual(['first', 'second']);
  expect(chart.margin().top).toBe(24);

  const second = chart.yPx(0.75);
  items[0]!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(pixel(el, 150, second)[3]).toBeLessThan(100);
  items[0]!.firstElementChild!.dispatchEvent(
    new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }),
  );
  expect(pixel(el, 150, second)[3]).toBeLessThan(100);
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse' }));
  expect(pixel(el, 150, second)).toEqual([0, 0, 255, 255]);
});

test('the legend wraps onto as many rows as its entries need and reserves them all', () => {
  let chart!: Internals;
  const named = (label: string) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label });
  const el = host();
  plot(el, {
    ...frame,
    height: 300,
    marks: [named('a rather long name'), named('another long name'), named('third')],
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  expect(chart.margin().top).toBe(64);
  expect(el.querySelectorAll('span > span')).toHaveLength(3);
});

const footed = (options: Partial<Options>, before: Feature[] = [], after: Feature[] = []) => {
  let tall = 0;
  let above = 0;
  const asked = vi.fn((margin: Margin) => {
    above = margin.top;
    return { room: tall, commit() {} };
  });
  const told = vi.fn();
  const foot: Feature = c => {
    keepRoom(c, 'bottom', asked);
    return { update: told, letGo: told, destroy() {} };
  };
  const got = fitted({ ...options, use: [...before, foot, ...after] });
  const titleEnd = () => parseFloat(textOf(got.el, 'title').style.top);
  return {
    ...got,
    asked,
    told,
    seen: () => above,
    titleEnd,
    stand: (h: number) => ((tall = h), got.c.relay()),
  };
};

test('room kept below the plot adds to the bottom margin alone, whatever else the chart leaves there', () => {
  const marks = [line({ x: [0, 10], y: [0, 1], color: RED, label: 'named' })];
  const cases: [string, Partial<Options>, Feature[]?, Feature[]?][] = [
    ['no title', {}],
    ['a title', { x: { domain: [0, 10], label: 'title' } }],
    ['turned labels', { x: { domain: [0, 10], label: 'title', rotate: -45 } }],
    ['a given bottom', { margin: { bottom: 30 } }],
    ['compact', { compact: true }],
    ['a legend before', {}, [legend()]],
    ['a legend after', {}, [], [legend()]],
    ['a legend on a wrapper', {}, [c => legend()(Object.create(c) as Internals)]],
  ];
  for (const [name, options, before, after] of cases) {
    const { c, seen, stand } = footed({ marks, ...options }, before, after);
    const was = { ...c.margin() };
    if (before ?? after) expect(was.top, name).toBeGreaterThanOrEqual(24);
    stand(48);
    expect(c.margin(), name).toEqual({ ...was, bottom: was.bottom + 48 });
    expect(seen(), name).toBe(was.top);
    stand(0);
    expect(c.margin(), name).toEqual(was);
  }
});

test('the x title stands on the room kept below, also where a large dot needs more than both', () => {
  for (const r of [2, 100]) {
    const { c, stand, titleEnd } = footed({
      x: { domain: [0, 10], label: 'title' },
      y: bare([0, 1]),
      marks: [dots({ x: [5], y: [0], r: [r], color: RED })],
    });
    const [was, bottom] = [titleEnd(), c.margin().bottom];
    stand(40);
    expect(titleEnd(), `r ${r}`).toBe(was - 40);
    expect(c.margin().bottom, `r ${r}`).toBeCloseTo(r === 2 ? bottom + 40 : bottom, 6);
    stand(0);
    expect(titleEnd(), `r ${r}`).toBe(was);
  }
});

test('relay() draws the chart in its new room and back to the same pixels, and the app hears nothing', () => {
  const n = 20_000;
  const many = dots({
    x: Float64Array.from({ length: n }, (_, i) => (i % 100) / 10),
    y: Float64Array.from({ length: n }, (_, i) => i / n),
    r: new Float64Array(n).fill(2),
    color: RED,
  });
  for (const mark of [many, bar({ x1: [2], x2: [4], y: [0.5], color: RED })]) {
    const heard = vi.fn();
    const { el, chart, c, asked, told, stand } = footed(
      { marks: [mark], view: { x: [1, 9] }, onViewChange: heard, onHiddenChange: heard },
      [
        onLayoutOf(heard),
        onHoverOf(heard),
        geometry(heard),
        tooltip({ mode: 'x', title: String, value: String }),
      ],
    );
    hover(el, 150, 150);
    for (const spy of [heard, told]) spy.mockClear();
    const tip = shownText(tipBoxOf(el));
    expect(tip).toBeTruthy();
    const all = () =>
      [...el.querySelectorAll('canvas')].map(layer => {
        const flat = document.createElement('canvas');
        [flat.width, flat.height] = [layer.width, layer.height];
        const ctx = flat.getContext('2d')!;
        if (layer.width) ctx.drawImage(layer, 0, 0);
        return layer.width ? ctx.getImageData(0, 0, flat.width, flat.height).data.join() : '';
      });
    stand(0);
    const at = [c.xPx(3), c.yPx(0.25)] as const;
    const [was, hit] = [all(), c.hit(...at, 20)];
    expect(hit).toBeTruthy();
    expect(was.some(p => /[1-9]/.test(p))).toBe(true);
    stand(48);
    expect(all()).not.toEqual(was);
    expect(c.hit(c.xPx(3), c.yPx(0.25), 20)?.row).toBe(hit!.row);
    stand(0);
    expect(all()).toEqual(was);
    expect(c.hit(...at, 20)).toEqual(hit);
    expect(shownText(tipBoxOf(el))).toBe(tip);
    expect(heard).not.toHaveBeenCalled();
    expect(told).not.toHaveBeenCalled();
    chart.destroy();
    asked.mockClear();
    stand(48);
    expect(asked).not.toHaveBeenCalled();
  }
});

/** Names on the right of the plot without their looks, in the first column of these widths that `fits`. */
const namesOf = (widths: number[], fits: (margin: Margin) => boolean = () => true) => {
  const committed = vi.fn();
  let box!: HTMLElement;
  let tried: Margin[] = [];
  const names: Feature = c => {
    box = c.layer('div', 'top:0;right:0');
    const list = entriesIn(c, box, true);
    const settle = keepRoom(c, 'right', {
      candidates(margin) {
        tried = [];
        return widths.map(w => ({
          widen: m => void (m.right = margin.right + w),
          fits: m => (tried.push({ ...m }), fits(m)),
          commit() {
            committed(w);
            list.fill(() =>
              c.listed().map(k => {
                const item = document.createElement('b');
                item.style.cssText = 'display:block;pointer-events:auto';
                item.textContent = k.label!;
                list.add(item, { id: k.group, group: k.group });
                return item;
              }),
            );
            list.mark();
          },
        }));
      },
      clear() {
        committed(0);
        list.clear();
      },
    });
    return {
      update() {
        settle();
        list.update();
      },
      letGo: list.letGo,
      destroy: list.destroy,
    };
  };
  const items = () => [...box.querySelectorAll('b')];
  return { names, committed, items, tried: () => tried, last: () => committed.mock.lastCall?.[0] as number };
};
const said = (list: Element[]) => list.map(e => e.textContent);

test('names on the right take the first width that fits, and the legend that gives way to them comes back where none does', () => {
  let least = 0;
  for (const after of [false, true]) {
    const right = namesOf([90, 60], m => 300 - m.left - m.right >= least);
    const use = [right.names, legendOf({}, true)];
    const { el, c, chart } = fitted({ marks: three(), use: after ? use.reverse() : use });
    const own = fitted({ marks: three() }).c.margin();
    for (const [need, width] of [
      [0, 90],
      [300 - own.left - own.right - 60, 60],
      [300, 0],
      [0, 90],
    ] as const) {
      least = need;
      chart.update({});
      expect(right.last()).toBe(width);
      expect(c.margin()).toEqual({
        ...own,
        right: own.right + width,
        top: own.top + (width ? 0 : 24),
      });
      expect(said(right.items())).toEqual(width ? ['A', 'B', 'C'] : []);
      expect(said(entriesOf(el))).toEqual(width ? [] : ['A', 'B', 'C']);
    }
  }
});

test('a width that is refused leaves the page, the focus and the margins as they were, though the legend would wrap in it', () => {
  const right = namesOf([200, 150], () => false);
  const { el, c } = fitted({ marks: three(), use: [legend(), navigator(), right.names] });
  const without = fitted({ marks: three(), use: [legend(), navigator()] });
  expect(c.margin()).toEqual(without.c.margin());
  expect(right.tried()).toHaveLength(2);
  expect(right.tried()[0]!.top).toBeGreaterThan(c.margin().top);
  const b = entriesOf(el)[1]!;
  b.focus();
  const seen = new MutationObserver(() => {});
  seen.observe(el, { childList: true, attributes: true, characterData: true, subtree: true });
  right.committed.mockClear();
  const margin = { ...c.margin() };
  c.relay();
  expect(c.margin()).toEqual(margin);
  expect(right.committed).not.toHaveBeenCalled();
  const boxes = [b.parentElement!.parentElement!, ...el.querySelectorAll('[role=slider]')];
  expect(boxes).toHaveLength(4);
  expect(seen.takeRecords().filter(r => boxes.some(k => k.contains(r.target)))).toEqual([]);
  seen.disconnect();
  c.hide(['A']);
  expect(right.last()).toBe(0);
  expect(entriesOf(el)[1]).toBe(b);
  expect(document.activeElement).toBe(b);
});

test("a legend measured beside a refused width puts nothing on the page for its colours' variables, and resolves them once it stands", () => {
  const el = host();
  const vars = { fill: '#010203', edge: '#040506', part: '#070809', rim: '#0a0b0c', far: '#0d0e0f' };
  for (const [name, color] of Object.entries(vars)) el.style.setProperty(`--${name}`, color);
  const [a, b, c] = three();
  const marks: Mark[] = [
    { ...a!, swatch: { fill: 'var(--fill)', outline: 'var(--edge)' } },
    { ...b!, entries: [{ label: 'part', color: 'var(--part)', swatch: { outline: 'var(--rim)' } }] },
    {
      ...c!,
      ramp(ctx) {
        ctx!.fillStyle = 'var(--far)';
        const [red, green, blue] = [1, 3, 5].map(i =>
          parseInt((ctx!.fillStyle as string).slice(i, i + 2), 16),
        );
        const pixel = 0xff000000 + (blue! << 16) + (green! << 8) + red!;
        return { table: new Uint32Array(256).fill(pixel), lo: 0, hi: 1 };
      },
    },
  ];
  const seen = new MutationObserver(() => {});
  seen.observe(el, { childList: true, subtree: true });
  const writes: MutationRecord[][] = [];
  const refused: Feature = chart => ({
    update: keepRoom(chart, 'right', {
      candidates: () => {
        seen.takeRecords();
        return [
          {
            widen: m => void (m.right += 90),
            fits: () => (writes.push(seen.takeRecords()), false),
            commit: () => {},
          },
        ];
      },
      clear() {},
    }),
    destroy() {},
  });
  plot(el, { ...frame, width: 300, height: 300, margin: undefined, marks, use: [refused, legend()] });
  seen.disconnect();
  expect(writes.length).toBeGreaterThan(0);
  expect(writes.flat()).toEqual([]);
  const looks = entriesOf(el).map(e => {
    const { backgroundColor, borderColor } = (e.firstElementChild as HTMLElement).style;
    return [backgroundColor, borderColor];
  });
  expect(looks).toEqual([
    ['rgb(1, 2, 3)', 'rgb(4, 5, 6)'],
    ['rgb(7, 8, 9)', 'rgb(10, 11, 12)'],
  ]);
  const strip = [...el.querySelectorAll('span')].find(s => s.style.backgroundImage)!;
  expect(strip.style.backgroundImage).toContain('rgb(13, 14, 15)');
});

test('a legend beside names is measured at the width they leave: one pixel less wraps it', () => {
  const marks = three();
  const own = fitted({ marks }).c;
  const needs = ['A', 'B', 'C'].reduce((sum, name) => sum + 16 + own.font('legend').width(name), 2 * 14);
  for (const [spare, rows] of [
    [0, 1],
    [-1, 2],
  ] as const) {
    const right = namesOf([300 - own.margin().left - own.margin().right - needs - spare]);
    const { el, c } = fitted({ marks, use: [legend(), right.names] });
    expect(right.last()).toBeGreaterThan(0);
    expect(new Set(entriesOf(el).map(e => e.parentElement)).size).toBe(rows);
    expect(c.margin().top).toBe(own.margin().top + rows * 20 + 4);
  }
});

test('of a layout that runs twice and chooses otherwise, only the last choice is put on the page', () => {
  // The room is guessed first and known after, and these ticks tell the two apart.
  const y: Axis = {
    domain: [0, 1],
    label: '',
    scale: (_axis, _extent, room) => ({ lo: 0, hi: 1, ticks: [{ value: 0, label: String(room!.length) }] }),
  };
  for (const names of [true, false]) {
    let asked = 0;
    const right = namesOf([90], () => ++asked % 2 === (names ? 0 : 1));
    const { el, chart, c } = fitted({
      x: { domain: [0, 10], label: 'x' },
      y,
      marks: three(),
      use: [right.names, legendOf({}, true), navigator()],
    });
    const check = (layouts: number) => {
      expect(asked).toBe(2 * layouts);
      expect(right.committed.mock.calls).toEqual(Array(layouts).fill([names ? 90 : 0]));
      expect(said(right.items())).toEqual(names ? ['A', 'B', 'C'] : []);
      expect(said(entriesOf(el))).toEqual(names ? [] : ['A', 'B', 'C']);
      expect(c.margin().right).toBe(names ? 106 : 16);
    };
    check(1);
    (names ? right.items() : entriesOf(el))[0]!.focus();
    chart.update({ height: 280 });
    check(2);
    expect(document.activeElement!.textContent).toBe('A');
  }
});

test('a keyboard focus goes with its series from the names to the legend and back, else to the plot, and none is taken', () => {
  let fits = true;
  const right = namesOf([60], () => fits);
  const keys = a11y({ mode: 'x', title: String, value: String });
  const { el, chart } = fitted({ marks: three(), use: [right.names, legendOf({}, true), keys] });
  const turn = (to: boolean) => {
    fits = to;
    chart.update({});
  };
  right.items()[1]!.focus();
  turn(false);
  expect(document.activeElement).toBe(entriesOf(el)[1]);
  turn(true);
  expect(document.activeElement).toBe(right.items()[1]);

  chart.update({
    marks: Array.from({ length: 60 }, (_, i) =>
      line({ x: [0, 10], y: [0, 1], color: RED, label: `series ${i}` }),
    ),
  });
  right.items()[59]!.focus();
  expect(document.activeElement).toBe(right.items()[59]);
  turn(false);
  expect(moreOf(el)).toBeTruthy();
  expect(document.activeElement!.getAttribute('aria-roledescription')).toBe('chart');
  turn(true);
  expect(document.activeElement!.getAttribute('aria-roledescription')).toBe('chart');

  const field = host().appendChild(document.createElement('input'));
  field.focus();
  turn(false);
  turn(true);
  expect(document.activeElement).toBe(field);
});

test('without a11y() the keyboard focus of a series that the legend leaves out stays on the chart, which is no tab stop', () => {
  let fits = true;
  const right = namesOf([60], () => fits);
  const marks = Array.from({ length: 60 }, (_, i) =>
    line({ x: [0, 10], y: [0, 1], color: RED, label: `series ${i}` }),
  );
  const { el, c, chart } = fitted({ marks, use: [right.names, legendOf({}, true)] });
  const turn = (to: boolean) => {
    fits = to;
    chart.update({});
  };
  right.items()[0]!.focus();
  turn(false);
  expect(document.activeElement).toBe(entriesOf(el)[0]);
  turn(true);
  expect(c.root.hasAttribute('tabindex')).toBe(false);
  right.items()[59]!.focus();
  turn(false);
  expect(moreOf(el)).toBeTruthy();
  expect(document.activeElement).toBe(c.root);
  expect(c.root.tabIndex).toBe(-1);
  turn(true);
  expect(document.activeElement).toBe(c.root);
});

test('names and a legend share one hover: it goes from one to the other, and ends with what it was on', () => {
  let fits = true;
  const right = namesOf([60], () => fits);
  const { el, c, chart } = fitted({ dim: 0.3, marks: three(), use: [right.names, legend()] });
  const lit = () => ['A', 'B', 'C'].filter((_, i) => isRed(pixel(el, 100, c.yPx([0.25, 0.5, 0.75][i]!))));
  const over = (e: Element) => e.dispatchEvent(new PointerEvent('pointermove', middleOf(e)));
  over(right.items()[0]!);
  expect(lit()).toEqual(['A']);
  over(entriesOf(el)[1]!);
  expect(lit()).toEqual(['B']);
  const focus = vi.spyOn(c, 'focus');
  over(right.items()[1]!);
  chart.update({ dim: 0.2 });
  expect(focus).not.toHaveBeenCalled();
  expect(lit()).toEqual(['B']);
  right.items()[1]!.click();
  expect(c.hidden()).toEqual(['B']);
  for (const e of [right.items()[1]!, entriesOf(el)[1]!]) {
    expect(e.getAttribute('aria-pressed')).toBe('false');
    expect(e.style.opacity).toBe('0.4');
  }
  entriesOf(el)[1]!.click();
  expect(c.hidden()).toEqual([]);
  over(right.items()[2]!);
  expect(lit()).toEqual(['C']);
  fits = false;
  chart.update({});
  expect(lit()).toEqual(['A', 'B', 'C']);
});

test('the legend in a PNG follows the plot that takes the room of the navigator, and goes back after', async () => {
  // A higher plot, as without the strip, has the wider tick text.
  const y: Axis = {
    domain: [0, 1],
    label: '',
    scale: (_axis, _extent, room) => ({
      lo: 0,
      hi: 1,
      ticks: [{ value: 0, label: room!.length > 220 ? '1000000' : '1' }],
    }),
  };
  const { el, chart, c } = fitted({ y, marks: three(), use: [legend(), navigator()] });
  const plain = fitted({ y, marks: three(), use: [legend()] });
  const left = () => entriesOf(el)[0]!.parentElement!.parentElement!.style.left;
  const was = left();
  expect(plain.c.margin().left).toBeGreaterThan(c.margin().left);
  const [got, want] = await Promise.all(
    [chart, plain.chart].map(async k => (await decode(await toBlob(k, { scale: 1 }))).all),
  );
  expect(got!.every((v, i) => v === want![i])).toBe(true);
  expect(left()).toBe(was);
});

test('twelve legend entries stay inside a 400 px chart, on as many rows as they take', () => {
  const el = host();
  let chart!: Internals;
  const named = (label: string) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label });
  plot(el, {
    ...frame,
    width: 400,
    height: 300,
    marks: Array.from({ length: 12 }, (_, i) => named(`entry ${String.fromCharCode(97 + i)}xxx`)),
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  const root = el.firstElementChild!.getBoundingClientRect();
  expect(root.width).toBe(400);
  const items = [...el.querySelectorAll('span')].filter(s => s.children.length);
  expect(items).toHaveLength(12);
  for (const item of items) {
    const box = item.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(root.left);
    expect(box.right).toBeLessThanOrEqual(root.left + 400);
  }
  const tops = [...new Set(items.map(i => i.getBoundingClientRect().top))].sort((a, b) => a - b);
  expect(tops.slice(1).map((t, i) => t - tops[i]!)).toEqual([20, 20]);
  const first = items[0]!.parentElement!.getBoundingClientRect();
  const last = items.at(-1)!.parentElement!.getBoundingClientRect();
  expect(chart.margin().top).toBe(last.bottom - first.top + 4);
});

test('thirty legend entries in a chart 120 px tall take a third of it, the last row ending in "+N more" titled with the rest', async () => {
  const el = host();
  let chart!: Internals;
  const onHiddenChange = vi.fn();
  const names = Array.from({ length: 30 }, (_, i) => `series ${i}`);
  plot(el, {
    ...frame,
    width: 300,
    height: 120,
    marks: names.map(label => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label })),
    onHiddenChange,
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  expect(chart.margin().top).toBeLessThanOrEqual(40);
  const shown = entriesOf(el).map(s => s.textContent);
  expect(shown).toEqual(names.slice(0, shown.length));
  await nextFrame();
  await nextFrame();
  const more = moreOf(el)!;
  expect(more.textContent).toBe(`+${30 - shown.length} more`);
  expect(more.title).toBe(names.slice(shown.length).join(', '));
  expect(more.parentElement).toBe(entriesOf(el).at(-1)!.parentElement);
  expect(more.getAttribute('role')).toBeNull();
  expect(more.tabIndex).toBe(-1);
  const root = el.firstElementChild!.getBoundingClientRect();
  expect(more.getBoundingClientRect().right).toBeLessThanOrEqual(root.left + 300);
  more.dispatchEvent(new MouseEvent('click', middleOf(more)));
  expect(onHiddenChange).not.toHaveBeenCalled();
});

test('legend({ rows: 2 }) caps the legend at two rows', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...frame,
    width: 300,
    height: 600,
    marks: Array.from({ length: 30 }, (_, i) =>
      line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: `series ${i}` }),
    ),
    use: [legend({ rows: 2 }), c => ((chart = c), { destroy() {} })],
  });
  expect(chart.margin().top).toBe(44);
  expect(new Set(entriesOf(el).map(s => s.parentElement)).size).toBe(2);
  expect(moreOf(el)).toBeDefined();
});

test('legend({ rows: 1 }) with one long label on a narrow chart keeps "+N more" in sight', () => {
  const el = host();
  plot(el, {
    ...frame,
    width: 200,
    marks: ['a very long series label indeed', 'b', 'c'].map(label =>
      line({ x: [0, 10], y: [0.5, 0.5], color: RED, label }),
    ),
    use: [legend({ rows: 1 })],
  });
  const more = moreOf(el)!;
  expect(more.textContent).toBe('+2 more');
  const row = more.parentElement!.getBoundingClientRect();
  expect(more.getBoundingClientRect().right).toBeLessThanOrEqual(row.right);
  expect(entriesOf(el)[0]!.getBoundingClientRect().right).toBeLessThanOrEqual(
    more.getBoundingClientRect().left,
  );
});

/** A legend on one row, whose second entry has the keyboard focus and stands behind "+1 more" at 80 px. */
const cutLegend = (el = host()) => {
  const marks = ['alpha', 'beta'].map(label => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label }));
  const chart = plot(el, { ...frame, width: 400, marks, use: [legend({ rows: 1 })] });
  const entry = () => entriesOf(el).find(e => e.textContent === 'beta');
  entry()!.focus();
  const box = entry()!.parentElement!.parentElement!;
  const active = () => (el.getRootNode() as Document | ShadowRoot).activeElement;
  expect(active()).toBe(entry());
  const held = () => active()!.parentElement === box && !active()!.textContent;
  return { el, chart, marks, entry, box, active, held };
};

test.each([
  ['on the page', () => host()],
  [
    'in a shadow root',
    () => host().attachShadow({ mode: 'open' }).appendChild(document.createElement('div')),
  ],
])('a legend %s keeps the keyboard focus of an entry it cuts or loses, for when it is back', (_, made) => {
  const { el, chart, marks, entry, box, active, held } = cutLegend(made());
  for (const width of [80, 70]) {
    chart.update({ width });
    expect([entry(), moreOf(el)!.textContent]).toEqual([undefined, '+1 more']);
    expect(held()).toBe(true);
    expect(active()!.getBoundingClientRect()).toEqual(box.getBoundingClientRect());
    // As where the window loses the focus: the element keeps it.
    active()!.dispatchEvent(new FocusEvent('blur'));
  }
  chart.update({ width: 400 });
  expect(active()).toBe(entry());
  expect(box.children).toHaveLength(1);
  chart.update({ marks: [marks[0]!] });
  expect(held()).toBe(true);
  chart.update({ marks: [] });
  expect(held()).toBe(true);
  chart.update({ marks });
  expect(active()).toBe(entry());
});

test('a legend whose focused entry was cut takes no focus that went elsewhere since', () => {
  const button = host().appendChild(document.createElement('button'));
  for (const leave of [() => button.focus(), () => (document.activeElement as HTMLElement).blur()]) {
    const { el, chart, entry, held } = cutLegend();
    chart.update({ width: 80 });
    expect(entry()).toBeUndefined();
    leave();
    const now = document.activeElement;
    expect(held()).toBe(false);
    // A click focuses the nearest element that takes it.
    expect(moreOf(el)!.closest('[tabindex]')).toBeNull();
    const spot = middleOf(moreOf(el)!);
    expect(document.elementFromPoint(spot.clientX, spot.clientY)).toBe(moreOf(el));
    chart.update({ width: 400 });
    expect(entry()).toBeDefined();
    expect(document.activeElement).toBe(now);
    expect(el.contains(now)).toBe(false);
  }
});

test('legend({ rows: 1.5 }) caps the legend at one row', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...frame,
    width: 300,
    height: 600,
    marks: Array.from({ length: 30 }, (_, i) =>
      line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: `series ${i}` }),
    ),
    use: [legend({ rows: 1.5 }), c => ((chart = c), { destroy() {} })],
  });
  expect(chart.margin().top).toBe(24);
  expect(moreOf(el)).toBeDefined();
});

test('heatmap strips share the third of the height with the entries, those left out behind "+N more"', () => {
  const heatmaps = () =>
    ['Load', 'Heat', 'Wind'].map(label =>
      heatmap({ values: [0, 1], columns: 2, label, color: sequential({ stops: ['#ff0000', '#0000ff'] }) }),
    );
  const series = () =>
    Array.from({ length: 30 }, (_, i) =>
      line({ x: [0, 1], y: [0.5, 0.5], color: RED, label: `series ${i}` }),
    );
  const strips = (el: HTMLElement) => [...el.querySelectorAll('span')].filter(s => s.style.backgroundImage);
  const draw = (height: number, marks: Mark[]) => {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...frame,
      width: 300,
      height,
      x: { domain: 'data', label: '' },
      y: { domain: 'data', label: '' },
      marks,
      use: [legend(), c => ((chart = c), { destroy() {} })],
    });
    return { el, top: chart.margin().top };
  };
  const mixed = draw(120, [...heatmaps(), ...series()]);
  expect(mixed.top).toBeLessThanOrEqual(40);
  expect(strips(mixed.el)).toHaveLength(0);
  const shown = entriesOf(mixed.el).length;
  expect(moreOf(mixed.el)!.textContent).toBe(`+${30 - shown + 3} more`);
  expect(moreOf(mixed.el)!.title).toMatch(/, Load, Heat, Wind$/);
  const only = draw(120, heatmaps());
  expect(only.top).toBeLessThanOrEqual(40);
  expect(moreOf(only.el)!.textContent).toBe('+3 more');
  const roomy = draw(180, [...heatmaps(), ...series()]);
  expect(roomy.top).toBeLessThanOrEqual(60);
  expect(strips(roomy.el)).toHaveLength(1);
  expect(moreOf(roomy.el)!.title).toMatch(/, Heat, Wind$/);
});

test('a series behind "+N more" is still hidden and shown with hidden', () => {
  const el = host();
  let chart!: Internals;
  const marks = [
    ...Array.from({ length: 29 }, (_, i) =>
      line({ x: [0, 10], y: [0.2, 0.2], color: '#0000ff', label: `series ${i}` }),
    ),
    line({ x: [0, 10], y: [0.8, 0.8], color: RED, width: 4, label: 'last' }),
  ];
  const options = { ...frame, width: 300, height: 120, marks, use: [legend(), grab(c => (chart = c))] };
  const c = plot(el, { ...options, hidden: ['last'] });
  expect(entriesOf(el).map(s => s.textContent)).not.toContain('last');
  expect(pixel(el, 150, chart.yPx(0.8))).not.toEqual([255, 0, 0, 255]);
  c.update({ hidden: [] });
  expect(pixel(el, 150, chart.yPx(0.8))).toEqual([255, 0, 0, 255]);
});

test('the left margin holds the y tick labels: 7 px a character for plain numbers, as measured for text', () => {
  for (const [labels, plain] of [
    [['100000000000', '100000000001'], true],
    [['WWWWWWWWWWW0', 'WWWWWWWWWWW1'], false],
  ] as const) {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...frame,
      width: 400,
      height: 300,
      margin: undefined,
      marks: [],
      y: {
        domain: [0, 1],
        label: '',
        scale: () => ({ lo: 0, hi: 1, ticks: labels.map((label, value) => ({ value, label })) }),
      },
      use: [c => ((chart = c), { destroy() {} })],
    });
    if (plain) expect(chart.margin().left).toBe(14 + 12 * 7);
    else expect(chart.margin().left).toBeGreaterThan(14 + 12 * 7);
    if (plain) continue;
    const root = el.firstElementChild!.getBoundingClientRect();
    for (const label of labels)
      expect(textOf(el, label).getBoundingClientRect().left).toBeGreaterThanOrEqual(root.left);
  }
});

test('band tick labels of wide names thin until they clear each other', () => {
  const el = host();
  const categories = Array.from({ length: 6 }, (_, i) => `WWWWWWWWW${i}`);
  plot(el, {
    ...frame,
    width: 600,
    height: 300,
    margin: undefined,
    marks: [],
    x: band({ label: '', categories }),
  });
  const boxes = categories.flatMap(c => {
    const e = [...el.querySelectorAll('div')].find(d => d.textContent === c && !d.children.length);
    return e ? [e.getBoundingClientRect()] : [];
  });
  expect(boxes.length).toBeGreaterThan(1);
  expect(boxes.length).toBeLessThan(6);
  boxes.forEach((b, i) => i && expect(b.left).toBeGreaterThanOrEqual(boxes[i - 1]!.right));
});

test('the last x tick label ends inside the right edge on a linear, a time and a band axis', () => {
  const cases: [Axis, string, number][] = [
    [{ domain: [0, 1_000_000], label: '' }, '1000000', 1_000_000],
    [
      time({ label: '', domain: [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1, 12)] }),
      '12:00',
      Date.UTC(2026, 0, 1, 12),
    ],
    [band({ label: '', categories: ['a', 'b', 'c'].map(c => c + 'x'.repeat(21)) }), 'c' + 'x'.repeat(21), 2],
  ];
  for (const [x, last, value] of cases) {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...frame,
      width: 400,
      height: 300,
      margin: undefined,
      x,
      marks: [],
      use: [c => ((chart = c), { destroy() {} })],
    });
    expect(chart.xPx(value) + measured(getComputedStyle(el).fontFamily, last) / 2).toBeLessThanOrEqual(400);
    const root = el.firstElementChild!.getBoundingClientRect();
    expect(root.width).toBe(400);
    expect(textOf(el, last).getBoundingClientRect().right).toBeLessThanOrEqual(root.left + 400);
  }
});

test('a legend label longer than the plot ends in an ellipsis on one row and is titled, one that fits is not', async () => {
  const el = host();
  let chart!: Internals;
  const long = 'x'.repeat(80);
  const named = (label: string) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label });
  const laid = async () => {
    await nextFrame();
    await nextFrame();
    return [...el.querySelectorAll('span')].find(s => s.children.length)!;
  };
  const c = plot(el, {
    ...frame,
    width: 400,
    height: 300,
    marks: [named(long)],
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  expect(chart.margin().top).toBe(24);
  const root = el.firstElementChild!.getBoundingClientRect();
  const item = await laid();
  const row = item.parentElement!;
  expect(item.getBoundingClientRect().right).toBeLessThanOrEqual(root.left + 400);
  expect(item.getBoundingClientRect().width).toBe(row.getBoundingClientRect().width);
  expect(getComputedStyle(item).textOverflow).toBe('ellipsis');
  expect(item.scrollWidth).toBeGreaterThan(item.clientWidth);
  expect(item.title).toBe(long);

  c.update({ width: 1000 });
  expect((await laid()).hasAttribute('title')).toBe(false);

  c.update({ width: 400, marks: [named('short')] });
  const fits = await laid();
  expect(fits.hasAttribute('title')).toBe(false);
  expect(fits.scrollWidth).toBe(fits.clientWidth);
});

test('a legend title follows the rendered glyphs, not the width a label is estimated at', async () => {
  const el = host();
  const named = (label: string) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label });
  const laid = async () => {
    await nextFrame();
    await nextFrame();
    return [...el.querySelectorAll('span')].find(s => s.children.length)!;
  };
  // At 7 px a character 22 W fit in 200 px and 30 i do not; in the chart's proportional font it is the other way.
  const wide = 'W'.repeat(22);
  const c = plot(el, { ...frame, width: 200, height: 300, marks: [named(wide)], use: [legend()] });
  const cut = await laid();
  expect(cut.scrollWidth).toBeGreaterThan(cut.clientWidth);
  expect(cut.title).toBe(wide);

  c.update({ marks: [named('i'.repeat(30))] });
  const fits = await laid();
  expect(fits.scrollWidth).toBe(fits.clientWidth);
  expect(fits.hasAttribute('title')).toBe(false);

  c.update({ width: 60 });
  expect((await laid()).title).toBe('i'.repeat(30));
});

test('only the legend entries take the pointer, and the legend follows an update', () => {
  const el = host();
  let internals!: Internals;
  const named = (label: string) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label });
  const chart = plot(el, {
    ...frame,
    width: 300,
    marks: [named('one')],
    use: [legend(), c => ((internals = c), { destroy() {} })],
  });
  const root = el.firstElementChild!;
  const box = root.getBoundingClientRect();
  const item = [...el.querySelectorAll('span')].find(s => s.children.length)!;
  const spot = item.getBoundingClientRect();
  expect(document.elementFromPoint(spot.left + 2, spot.top + spot.height / 2)).toBe(item.firstElementChild);
  expect(document.elementFromPoint(box.left + 250, box.top + 12)).toBe(root);

  chart.update({ marks: [named('one'), named('two')] });
  expect([...el.querySelectorAll('span')].filter(s => s.children.length).map(s => s.textContent)).toEqual([
    'one',
    'two',
  ]);
  chart.update({ marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED })] });
  expect(el.querySelectorAll('span')).toHaveLength(0);
  expect(internals.margin().top).toBe(0);
});

test('an automatic margin survives an undefined side and makes room for a long first x tick', () => {
  const margin = (options: Partial<Options>) => {
    let chart!: Internals;
    plot(host(), { ...frame, marks: [], ...options, use: [c => ((chart = c), { destroy() {} })] });
    return chart.margin();
  };
  const auto = margin({ margin: undefined });
  expect(margin({ margin: { left: undefined } })).toEqual(auto);

  const long = 'a tick label of 26 letters';
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...frame,
    width: 190,
    margin: undefined,
    marks: [],
    x: { domain: [0, 1], label: '', scale: () => ({ lo: 0, hi: 1, ticks: [{ value: 0, label: long }] }) },
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(chart.margin().left).toBeGreaterThanOrEqual(measured(getComputedStyle(el).fontFamily, long) / 2);
  expect(chart.margin().right).toBe(16);
  expect((el.firstElementChild as HTMLElement).style.visibility).toBe('');
});

test('the legend lets go of its focus when the hovered entry is taken away, and sets a colour only as a colour', () => {
  const el = host();
  const named = (label?: string) =>
    line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label, group: 'a' });
  const other = line({
    x: [0, 10],
    y: [0.75, 0.75],
    color: 'red;background-image:url(x)',
    width: 4,
    label: 'b',
  });
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    marks: [named('a'), other],
    use: [legend(), c => ((internals = c), { destroy() {} })],
  });
  const items = [...el.querySelectorAll('span')].filter(s => s.children.length);
  expect((items[1]!.firstElementChild as HTMLElement).style.backgroundImage).toBe('');

  const y = internals.yPx(0.25);
  expect(pixel(el, 150, y)).toEqual([255, 0, 0, 255]);
  items[1]!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(pixel(el, 150, y)[3]).toBeLessThan(100);
  chart.update({
    marks: [named('a'), line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, group: 'b' })],
  });
  expect(pixel(el, 150, y)).toEqual([255, 0, 0, 255]);
});

test('a tapped legend entry keeps its series highlighted after the finger lifts, until the page is tapped elsewhere or the chart updates', () => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    marks: [
      line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'aa' }),
      line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, label: 'bb' }),
    ],
    use: [legend({ toggle: false }), c => ((internals = c), { destroy() {} })],
  });
  const first = [...el.querySelectorAll('span')].find(s => s.children.length)!;
  const spot = first.getBoundingClientRect();
  touch(first, spot.left + spot.width / 2, spot.top + spot.height / 2);
  expect(pixel(el, 150, internals.yPx(0.75))[3]).toBeLessThan(100);
  expect(pixel(el, 150, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
  chart.update({ dim: 0.2 });
  expect(pixel(el, 150, internals.yPx(0.75))).toEqual([255, 0, 0, 255]);
  touch(first, spot.left + spot.width / 2, spot.top + spot.height / 2);
  expect(pixel(el, 150, internals.yPx(0.75))[3]).toBeLessThan(100);
  const control = host();
  control.addEventListener('pointerdown', e => e.stopPropagation());
  control.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
  expect(pixel(el, 150, internals.yPx(0.75))).toEqual([255, 0, 0, 255]);
});

test('a pen lifted off the chart leaves no tooltip or legend highlight behind', () => {
  const el = host();
  let internals!: Internals;
  plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    marks: [
      line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'aa' }),
      line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, label: 'bb' }),
    ],
    use: [
      legend(),
      hoverFocus(),
      tooltip({ mode: 'x', title: x => `x=${x.toFixed(0)}`, value: y => y.toFixed(1) }),
      c => ((internals = c), { destroy() {} }),
    ],
  });
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  touch(root, box.left + 210, box.top + internals.yPx(0.5), 'pen');
  expect(root.innerText).not.toContain('x=7');
  const first = [...el.querySelectorAll('span')].find(s => s.children.length)!;
  const spot = first.getBoundingClientRect();
  touch(first, spot.left + spot.width / 2, spot.top + spot.height / 2, 'pen');
  expect(pixel(el, 150, internals.yPx(0.75))).toEqual([255, 0, 0, 255]);
});

test('a tap on the plot does not let a pen that came straight onto a legend entry lose its highlight on an update', () => {
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    marks: [
      line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'aa' }),
      line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, label: 'bb' }),
    ],
    use: [
      legend(),
      hoverFocus(),
      tooltip({ mode: 'x', title: x => `x=${x.toFixed(0)}`, value: y => y.toFixed(1) }),
      c => ((internals = c), { destroy() {} }),
    ],
  });
  const root = el.firstElementChild as HTMLElement;
  const box = root.getBoundingClientRect();
  touch(root, box.left + 210, box.top + internals.yPx(0.5));
  expect(root.innerText).toContain('x=7');
  const first = [...el.querySelectorAll('span')].find(s => s.children.length)!;
  const spot = first.getBoundingClientRect();
  const init = {
    bubbles: true,
    pointerType: 'pen',
    clientX: spot.left + spot.width / 2,
    clientY: spot.top + spot.height / 2,
  };
  first.dispatchEvent(new PointerEvent('pointermove', init));
  expect(pixel(el, 150, internals.yPx(0.75))[3]).toBeLessThan(100);
  chart.update({ dim: 0.2 });
  expect(pixel(el, 150, internals.yPx(0.75))[3]).toBeLessThan(100);
  expect(pixel(el, 150, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
});

test('a chart taken out of the page after a legend entry is tapped still updates', () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    width: 300,
    marks: [line({ x: [0, 10], y: [0.25, 0.25], color: RED, label: 'aa' })],
    use: [legend()],
  });
  const first = [...el.querySelectorAll('span')].find(s => s.children.length)!;
  const spot = first.getBoundingClientRect();
  touch(first, spot.left + spot.width / 2, spot.top + spot.height / 2);
  el.remove();
  expect(() => chart.update({ height: 120 })).not.toThrow();
});

test.each(['open', 'closed'] as const)(
  'in a %s shadow root a tapped tooltip and legend entry stay after the finger lifts and are let go on a resize',
  mode => {
    const el = host().attachShadow({ mode }).appendChild(document.createElement('div'));
    let internals!: Internals;
    const chart = plot(el, {
      ...frame,
      width: 300,
      dim: 0.3,
      marks: [
        dots({ x: [5], y: [0.5], r: [3], color: RED, label: 'A' }),
        line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'bb' }),
      ],
      use: [
        legend({ toggle: false }),
        hoverFocus({ mode: 'nearest' }),
        tooltip({ mode: 'nearest', text: label => `tip ${label}` }),
        c => ((internals = c), { destroy() {} }),
      ],
    });
    const root = el.firstElementChild as HTMLElement;
    const box = root.getBoundingClientRect();
    touch(root, box.left + internals.xPx(5), box.top + internals.yPx(0.5));
    expect(root.innerText).toContain('tip A');
    const entry = [...el.querySelectorAll('span')].find(s => s.children.length)!;
    const spot = entry.getBoundingClientRect();
    touch(entry, spot.left + spot.width / 2, spot.top + spot.height / 2);
    expect(pixel(el, 150, internals.yPx(0.25))[3]).toBeLessThan(100);
    chart.update({ height: 120 });
    expect(pixel(el, 150, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
  },
);

const three = () => [
  line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'A' }),
  line({ x: [0, 10], y: [0.5, 0.5], color: RED, width: 4, label: 'B' }),
  line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, label: 'C' }),
];

test('the legend lists a hidden series dimmed and not pressed, and pointing at it focuses nothing', () => {
  const el = host();
  let internals!: Internals;
  plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    hidden: ['B'],
    marks: three(),
    use: [legend(), grab(c => (internals = c))],
  });
  const [a, b] = entriesOf(el);
  expect(entriesOf(el).map(s => s.textContent)).toEqual(['A', 'B', 'C']);
  expect(b!.style.opacity).toBe('0.4');
  expect(a!.style.opacity).toBe('');
  expect(b!.getAttribute('aria-pressed')).toBe('false');
  expect(a!.getAttribute('aria-pressed')).toBe('true');
  b!.dispatchEvent(new PointerEvent('pointermove', middleOf(b!)));
  expect(pixel(el, 150, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
  a!.dispatchEvent(new PointerEvent('pointermove', middleOf(a!)));
  expect(pixel(el, 150, internals.yPx(0.75))[3]).toBeLessThan(100);
});

test('a click on a legend entry hides its series and a second shows it, each reported once, and the resting mouse dims nothing', () => {
  const el = host();
  let internals!: Internals;
  const onHiddenChange = vi.fn();
  plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    marks: three(),
    onHiddenChange,
    use: [legend(), grab(c => (internals = c))],
  });
  const b = entriesOf(el)[1]!;
  expect(b.getAttribute('role')).toBe('button');
  expect(b.tabIndex).toBe(0);
  b.dispatchEvent(new PointerEvent('pointermove', middleOf(b)));
  expect(pixel(el, 150, internals.yPx(0.25))[3]).toBeLessThan(100);

  b.dispatchEvent(new MouseEvent('click', middleOf(b)));
  expect(onHiddenChange.mock.calls).toEqual([[['B']]]);
  expect(pixel(el, 150, internals.yPx(0.5))).not.toEqual([255, 0, 0, 255]);
  expect(pixel(el, 150, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
  expect(b.getAttribute('aria-pressed')).toBe('false');

  entriesOf(el)[1]!.dispatchEvent(new MouseEvent('click', middleOf(b)));
  expect(onHiddenChange.mock.calls).toEqual([[['B']], [[]]]);
  for (const y of [0.25, 0.5, 0.75]) expect(pixel(el, 150, internals.yPx(y))).toEqual([255, 0, 0, 255]);
});

test('a legend entry can be focused with the keyboard, and Enter and Space toggle it', () => {
  const el = host();
  let internals!: Internals;
  plot(el, { ...frame, width: 300, marks: three(), use: [legend(), grab(c => (internals = c))] });
  const b = entriesOf(el)[1]!;
  b.focus();
  expect(document.activeElement).toBe(b);
  const key = (k: string) => {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(e);
    return e;
  };
  key('Enter');
  expect(internals.hidden()).toEqual(['B']);
  expect(document.activeElement).toBe(b);
  expect(key(' ').defaultPrevented).toBe(true);
  expect(internals.hidden()).toEqual([]);
  expect(key('a').defaultPrevented).toBe(false);
  expect(internals.hidden()).toEqual([]);
});

test('a legend entry keeps the keyboard focus when hiding its series narrows the y tick labels', () => {
  const el = host();
  plot(el, {
    width: 300,
    height: 300,
    x: { domain: [0, 10], label: '' },
    marks: [
      line({ x: [0, 10], y: [0, 1], color: RED, label: 'A' }),
      line({ x: [0, 10], y: [0, 1000], color: RED, label: 'B' }),
    ],
    use: [legend()],
  });
  const b = entriesOf(el)[1]!;
  const box = b.parentElement!.parentElement!;
  const before = box.style.left;
  b.focus();
  b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  expect(box.style.left).not.toBe(before);
  expect(document.activeElement).toBe(b);
  b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  expect(box.style.left).toBe(before);
  expect(document.activeElement).toBe(b);
});

test('a legend entry keeps the keyboard focus when hiding its series moves the other entry onto its row', () => {
  const el = host();
  plot(el, {
    width: 300,
    height: 300,
    x: { domain: [0, 10], label: '' },
    marks: [
      line({ x: [0, 10], y: [0, 1], color: RED, label: '1'.repeat(13) }),
      line({ x: [0, 10], y: [0, 1e6], color: RED, label: '2'.repeat(14) }),
    ],
    use: [legend()],
  });
  const rows = () => entriesOf(el)[0]!.parentElement!.parentElement!.children.length;
  expect(rows()).toBe(2);
  entriesOf(el)[1]!.focus();
  const key = () =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
    );
  key();
  expect(rows()).toBe(1);
  expect(document.activeElement).toBe(entriesOf(el)[1]);
  key();
  expect(rows()).toBe(2);
  expect(document.activeElement).toBe(entriesOf(el)[1]);
});

test('a tap on a legend entry hides its series and holds no highlight after the finger lifts, while a mouse hover still highlights', () => {
  const el = host();
  let internals!: Internals;
  plot(el, { ...frame, width: 300, dim: 0.3, marks: three(), use: [legend(), grab(c => (internals = c))] });
  const [a, b] = entriesOf(el);
  const { clientX, clientY } = middleOf(b!);
  touch(b!, clientX, clientY);
  expect(pixel(el, 150, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
  const box = el.firstElementChild!.getBoundingClientRect();
  tap(el, clientX - box.left, clientY - box.top);
  expect(internals.hidden()).toEqual(['B']);
  for (const y of [0.25, 0.75]) expect(pixel(el, 150, internals.yPx(y))).toEqual([255, 0, 0, 255]);
  a!.dispatchEvent(new PointerEvent('pointermove', middleOf(a!)));
  expect(pixel(el, 150, internals.yPx(0.75))[3]).toBeLessThan(100);
});

test('with legend({ toggle: false }) a click on an entry changes nothing and an entry is no button', () => {
  const el = host();
  let internals!: Internals;
  const onHiddenChange = vi.fn();
  plot(el, {
    ...frame,
    width: 300,
    marks: three(),
    onHiddenChange,
    use: [legend({ toggle: false }), grab(c => (internals = c))],
  });
  const b = entriesOf(el)[1]!;
  b.dispatchEvent(new MouseEvent('click', middleOf(b)));
  b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  expect(internals.hidden()).toEqual([]);
  expect(onHiddenChange).not.toHaveBeenCalled();
  expect(['role', 'tabindex', 'aria-pressed'].map(n => b.getAttribute(n))).toEqual([null, null, null]);
});

test("a slice's legend entry does not toggle and still picks its slice out", () => {
  const el = host();
  let internals!: Internals;
  plot(el, {
    ...pie,
    width: 300,
    height: 320,
    dim: 0.2,
    marks: [arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['one', 'two'] })],
    use: [legend(), grab(c => (internals = c))],
  });
  const two = entriesOf(el)[1]!;
  expect(two.getAttribute('role')).toBeNull();
  two.dispatchEvent(new MouseEvent('click', middleOf(two)));
  expect(internals.hidden()).toEqual([]);
  const middle = (el.querySelector('canvas')!.height / devicePixelRatio + 24) / 2;
  two.dispatchEvent(new PointerEvent('pointermove', middleOf(two)));
  expect(pixel(el, 80, middle)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 220, middle)[3]).toBeLessThan(100);
});

test('destroying a chart removes the document listeners its tooltip and legend added', () => {
  const add = vi.spyOn(document, 'addEventListener');
  const remove = vi.spyOn(document, 'removeEventListener');
  const chart = plot(host(), {
    ...frame,
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: 'a' })],
    use: [legend(), tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(add.mock.calls).toHaveLength(3);
  chart.destroy();
  expect(remove.mock.calls).toEqual(expect.arrayContaining(add.mock.calls));
});

test('the legend follows its entries when they move under a pointer at rest', () => {
  const el = host();
  let internals!: Internals;
  const a = line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'aa' });
  const b = line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, label: 'bb' });
  const chart = plot(el, {
    ...frame,
    width: 300,
    dim: 0.3,
    marks: [a, b],
    use: [legend(), c => ((internals = c), { destroy() {} })],
  });
  const first = [...el.querySelectorAll('span')].find(s => s.children.length)!;
  const spot = first.getBoundingClientRect();
  const [x, y] = [spot.left + spot.width / 2, spot.top + spot.height / 2];
  first.dispatchEvent(
    new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true, clientX: x, clientY: y }),
  );
  expect(pixel(el, 150, internals.yPx(0.75))[3]).toBeLessThan(100);

  chart.update({ marks: [b, a] });
  expect(pixel(el, 150, internals.yPx(0.75))).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 150, internals.yPx(0.25))[3]).toBeLessThan(100);

  chart.update({ marks: [line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4 })] });
  expect(pixel(el, 150, internals.yPx(0.25))).toEqual([255, 0, 0, 255]);
});

test('a long label on a tick part-way along the axis is kept inside the chart, and no further', () => {
  let chart!: Internals;
  const long = 'x'.repeat(40);
  const el = host();
  plot(el, {
    ...frame,
    width: 300,
    margin: undefined,
    marks: [],
    x: {
      domain: [0, 1],
      label: '',
      scale: () => ({
        lo: 0,
        hi: 1,
        ticks: [
          { value: 0.2, label: long },
          { value: 0.5, label: 'm' },
        ],
      }),
    },
    use: [c => ((chart = c), { destroy() {} })],
  });
  const leftEdge = chart.xPx(0.2) - (measured(getComputedStyle(el).fontFamily, long) / 2 + 4);
  expect(leftEdge).toBeGreaterThanOrEqual(-0.01);
  expect(leftEdge).toBeLessThan(1);
  expect(chart.margin().right).toBe(16);
});

test('two long labels close together on the axis are both kept inside the chart', () => {
  let chart!: Internals;
  const long = 'x'.repeat(140);
  const el = host();
  const half = measured(getComputedStyle(el).fontFamily, long) / 2 + 4;
  plot(el, {
    ...frame,
    width: 1000,
    margin: undefined,
    marks: [],
    x: {
      domain: [0, 1],
      label: '',
      scale: () => ({
        lo: 0,
        hi: 1,
        ticks: [
          { value: 0.4, label: long },
          { value: 0.45, label: long },
        ],
      }),
    },
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(chart.xPx(0.4) - half).toBeGreaterThanOrEqual(-0.01);
  expect(chart.xPx(0.45) + half).toBeLessThanOrEqual(1000.01);
  expect((el.firstElementChild as HTMLElement).style.visibility).toBe('');
});

test('ticks thin out to fit the axis while the rounded bounds hold still', () => {
  const wide = scale('nice', [3, 97], { length: 800, horizontal: true });
  const narrow = scale('nice', [3, 97], { length: 120, horizontal: true });
  const short = scale('nice', [3, 97], { length: 70, horizontal: false });
  expect(wide.ticks).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  expect(narrow).toEqual({ lo: 0, hi: 100, ticks: [0, 50, 100], lines: wide.ticks });
  expect(short.ticks).toEqual([0, 50, 100]);
  expect(scale('nice', [0, 5_000_000], { length: 300, horizontal: true }).ticks).toEqual([
    0, 2_500_000, 5_000_000,
  ]);

  const days = time({ label: '' });
  const span: [number, number] = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 11)];
  expect(days.scale!(days, () => span, { length: 900, horizontal: true }).ticks).toHaveLength(11);
  const fortnight: [number, number] = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 15)];
  expect(
    days.scale!(days, () => fortnight, { length: 200, horizontal: true }).ticks.map(t => t.label),
  ).toEqual(['Jan 5', 'Jan 12']);

  const names = band({ label: '', categories: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] });
  expect(names.scale!(names, () => [0, 1], { length: 600, horizontal: true }).ticks).toHaveLength(5);
  expect(
    names.scale!(names, () => [0, 1], { length: 200, horizontal: true }).ticks.map(t => t.label),
  ).toEqual(['Monday', 'Thursday']);
});

test('a short axis labels both its ends in even steps, or even steps from a zero inside it, and its ends hold still', () => {
  const each = (a: number, b: number, step: number) =>
    Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(3));
  const at = (domain: Axis['domain'], of: Span, labels: number) =>
    scale(domain, of, { length: 22 * labels + 5, horizontal: false });
  for (const [a, b, lo, hi, step, three, five] of [
    [0, 3, 0, 3, 0.5, [0, 1.5, 3], [0, 1, 2, 3]],
    [0, 7, 0, 7, 1, [0, 3, 7], [0, 2, 4, 7]],
    [0, 12, 0, 12, 2, [0, 6, 12], [0, 4, 8, 12]],
    [0, 99, 0, 100, 10, [0, 50, 100], [0, 50, 100]],
    [0, 101, 0, 120, 20, [0, 60, 120], [0, 40, 80, 120]],
    [0, 140, 0, 140, 20, [0, 60, 140], [0, 40, 80, 140]],
    [0, 175, 0, 180, 20, [0, 80, 180], [0, 60, 120, 180]],
    [0, 201, 0, 250, 50, [0, 100, 250], [0, 100, 250]],
    [0, 990, 0, 1000, 100, [0, 500, 1000], [0, 500, 1000]],
    [0, 1001, 0, 1200, 200, [0, 600, 1200], [0, 400, 800, 1200]],
    [0, 0.04, 0, 0.04, 0.005, [0, 0.02, 0.04], [0, 0.01, 0.02, 0.03, 0.04]],
    [-140, 0, -140, 0, 20, [-140, -80, 0], [-140, -100, -60, 0]],
    [-40, 60, -40, 60, 10, [-40, 0, 40], [-30, 0, 30, 60]],
    [-10, 90, -10, 90, 10, [0, 40, 80], [0, 20, 40, 60, 80]],
    [-20, 90, -20, 100, 20, [0, 40, 80], [0, 40, 80]],
    [-40, 80, -40, 80, 20, [0, 80], [-40, 0, 40, 80]],
    [-50, 50, -50, 50, 10, [-50, 0, 50], [-40, -20, 0, 20, 40]],
    [5, 5, 2.5, 7.5, 0.5, [2.5, 5, 7.5], [2.5, 5, 7.5]],
    [0, 0, -0.5, 0.5, 0.1, [-0.5, 0, 0.5], [-0.4, -0.2, 0, 0.2, 0.4]],
  ] as [number, number, number, number, number, number[], number[]][]) {
    const name = `${a}…${b}`;
    const lines = each(lo, hi, step);
    expect(at('nice', [a, b], 3), name).toEqual({ lo, hi, ticks: three, lines });
    expect(at('nice', [a, b], 5), name).toEqual({ lo, hi, ticks: five, lines });
    expect(at('nice', [a, b], 12), name).toEqual({ lo, hi, ticks: lines });
  }
  const two = (a: number, b: number, labels: number) => at('nice', [a, b], labels).ticks;
  expect([two(0, 140, 2), two(0, 140, 1), two(0, 140, 0)]).toEqual([[0, 140], [0], [0]]);
  expect([two(-10, 90, 2), two(-10, 90, 1), two(-50, 50, 2)]).toEqual([[0, 90], [0], [0]]);
  expect(at([0, 0.1 + 0.2], [0, 1], 3).ticks).toEqual([0, 0.15, 0.3]);
});

test('an axis with an end off a tick labels every k-th of its grid lines, counted from zero', () => {
  const each = (a: number, b: number, step: number) =>
    Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(3));
  const at = (domain: Axis['domain'], of: Span, labels: number) => {
    const room = { length: labels && 22 * labels + 5, horizontal: false };
    const plain = scale(domain, of, room);
    expect(stepped(domain, of, room, 0)).toEqual(plain);
    return plain;
  };
  for (const [lo, hi, lines, one, two, three, five] of [
    [0, 170, each(0, 160, 20), [0], [0, 100], [0, 60, 120], [0, 40, 80, 120, 160]],
    [-5, 165, each(0, 160, 20), [0], [0, 100], [0, 60, 120], [0, 40, 80, 120, 160]],
    [-35, 95, each(-20, 80, 20), [0], [0, 60], [0, 40, 80], [0, 40, 80]],
    [-170, 0, each(-160, 0, 20), [0], [-100, 0], [-120, -60, 0], [-160, -120, -80, -40, 0]],
    [35, 165, each(40, 160, 20), [100], [60, 120], [60, 120], [40, 80, 120, 160]],
    [-165, -35, each(-160, -40, 20), [-100], [-120, -60], [-120, -60], [-160, -120, -80, -40]],
    [35, 120, each(40, 120, 10), [70], [60, 120], [60, 90, 120], [40, 60, 80, 100, 120]],
    [-50, 35, each(-50, 30, 10), [0], [-50, 0], [-30, 0, 30], [-40, -20, 0, 20]],
    [0.25, 0.95, each(0.3, 0.9, 0.1), [0.5], [0.4, 0.8], [0.4, 0.6, 0.8], [0.4, 0.6, 0.8]],
  ] as [number, number, number[], number[], number[], number[], number[]][]) {
    const name = `${lo}…${hi}`;
    expect(at([lo, hi], [0, 1], 0), name).toEqual({ lo, hi, ticks: one, lines });
    expect(at([lo, hi], [0, 1], 1), name).toEqual({ lo, hi, ticks: one, lines });
    expect(at([lo, hi], [0, 1], 2), name).toEqual({ lo, hi, ticks: two, lines });
    expect(at([lo, hi], [0, 1], 3), name).toEqual({ lo, hi, ticks: three, lines });
    expect(at([lo, hi], [0, 1], 5), name).toEqual({ lo, hi, ticks: five, lines });
    expect(at('data', [lo, hi], 5), name).toEqual({ lo, hi, ticks: five, lines });
    expect(at([lo, hi], [0, 1], 12), name).toEqual({ lo, hi, ticks: lines });
  }
  // An end off its tick by no more than float error counts as on it.
  expect(at([-1e-12, 10], [0, 1], 3).ticks).toEqual([0, 4, 10]);
  expect(at([0, 'data'], [-5, 175], 5).ticks).toEqual([0, 40, 80, 120, 160]);
  const off = { lo: 0, hi: 170, ticks: each(0, 160, 20) };
  expect(scale([0, 170], [0, 1], { length: 93, horizontal: false }, String, () => 20)).toEqual(off);
  expect(stepped([0, 170], [0, 1], { length: 93, horizontal: false }, 20)).toEqual({
    ...off,
    ticks: [0, 60, 120],
  });
});

test('a domain from high to low has the ticks and grid lines of the ascending one in the axis order, for any room', () => {
  const linear: Axis = { domain: 'nice', label: '' };
  const D = 864e5;
  const numbers: Span[] = [
    [0, 100],
    [0, 170],
    [-35, 95],
    [-165, -35],
    [0.25, 0.95],
    [-0.3, 0.1 + 0.2],
    [0, 3],
    [0, 1e-300],
    [1e15, 1e15 + 4],
    [-Number.MAX_VALUE, Number.MAX_VALUE],
  ];
  const dates: Span[] = [
    [0, 10 * D],
    [-400 * D, 35 * D],
    [Date.UTC(2026, 0, 30, 5), Date.UTC(2026, 2, 3, 7)],
    [0.5, 5e3],
    [0, 60 * 365 * D],
  ];
  const plain = (axis: Axis, _: unknown, room?: Room) => {
    const { lo, hi, ticks, lines } = scale(axis.domain, [0, 1], room);
    const tick = (value: number) => ({ value, label: String(value) });
    return { lo, hi, ticks: ticks.map(tick), lines: lines?.map(tick) };
  };
  const kinds: [string, Axis, Span[]][] = [
    ['plain', { ...linear, scale: plain }, numbers],
    ['step 7', ticked(linear, { step: 7 }), numbers],
    ['step 0.05', ticked(linear, { step: 0.05 }), numbers],
    ['step 0', ticked(linear, { step: 0 }), numbers],
    ['integer', ticked(linear, { integer: true }), numbers],
    ['maxTicks 2', ticked(linear, { maxTicks: 2 }), numbers],
    ['maxTicks 6 of step 3', ticked(linear, { maxTicks: 6, step: 3 }), numbers],
    ['time', time({ label: '' }), dates],
    ['every 2 days', time({ label: '', unit: 'day', every: 2 }), dates],
    ['months in Paris', time({ label: '', unit: 'month', timeZone: 'Europe/Paris' }), dates],
    ['a unit too fine', time({ label: '', unit: 'second' }), dates],
  ];
  for (const [name, axis, domains] of kinds)
    for (const domain of domains)
      for (const length of [undefined, 0, 22, 49, 120, 300, 900])
        for (const horizontal of [true, false]) {
          const at = (d: Span) =>
            axis.scale!(
              { ...axis, domain: d },
              () => [0, 1],
              length === undefined ? undefined : { length, horizontal },
            );
          const up = at(domain);
          const down = at(reversed(domain));
          expect(down, `${name}, ${domain.join('…')} in ${length}`).toEqual({
            ...up,
            lo: up.hi,
            hi: up.lo,
            ticks: [...up.ticks].reverse(),
          });
        }
  expect(scale([100, 0], [0, 1], { length: 71, horizontal: false })).toMatchObject({
    lo: 100,
    hi: 0,
    ticks: [100, 50, 0],
  });
  expect(stepped([10, -10], [0, 1], undefined, 4).ticks).toEqual([8, 4, 0, -4, -8]);
  const days = time({ label: '', domain: [3 * D, 0], unit: 'day' });
  expect(days.scale!(days, () => [0, 1]).ticks.map(t => t.label)).toEqual([
    'Jan 4',
    'Jan 3',
    'Jan 2',
    'Jan 1',
  ]);
});

test('a domain with an end that is not finite is ticked as before, whichever end it is', () => {
  for (const [domain, lo, hi] of [
    [[5, -Infinity], 5, 6],
    [[Infinity, 5], 5, 6],
    [[-Infinity, 5], 5, 6],
    [[NaN, 5], 5, 6],
  ] as [Span, number, number][]) {
    expect(scale(domain, [0, 1])).toMatchObject({ lo, hi });
    expect(stepped(domain, [0, 1], undefined, 0.5)).toMatchObject({ lo, hi, ticks: [5, 5.5, 6] });
  }
  const dates = time({ label: '', domain: [Infinity, 0] });
  expect(dates.scale!(dates, () => [0, 1])).toMatchObject({ lo: Infinity, hi: 0, ticks: [] });
});

test('plot() writes the ticks of a turned axis mirrored in the plot, with their grid lines, whole and under a window', () => {
  const margin = { top: 20, right: 40, bottom: 30, left: 50 };
  const [width, height] = [450, 250];
  const D = 864e5;
  const axes: [string, Axis, Axis, Options['view']?][] = [
    ['whole', { domain: [0, 100], label: '' }, { domain: [-20, 35], label: '' }],
    [
      'zoomed',
      { domain: [0, 100], label: '' },
      { domain: [-20, 35], label: '' },
      { x: [12, 48], y: [-3, 9] },
    ],
    [
      'panned, stepped',
      ticked({ domain: [0, 100], label: '' }, { step: 6 }),
      ticked({ domain: [0, 9], label: '' }, { integer: true, maxTicks: 4 }),
      { x: [50, 100], y: [2, 7] },
    ],
    ['dates', time({ label: '', domain: [0, 20 * D] }), { domain: [0, 1], label: '' }, { x: [2 * D, 9 * D] }],
  ];
  for (const [name, x, y, view] of axes) {
    const drawn = (turn: boolean) => {
      const turned = (a: Axis): Axis => (turn ? { ...a, domain: reversed(a.domain as Span) } : a);
      const { el } = windowed({
        width,
        height,
        margin,
        x: turned(x),
        y: turned(y),
        grid: 'both',
        view: view && (turn ? { x: reversed(view.x!), ...(view.y && { y: reversed(view.y) }) } : view),
      });
      return el;
    };
    const [up, down] = [drawn(false), drawn(true)];
    const [forward, back] = [placesOf(up), placesOf(down)];
    expect(forward.length, name).toBeGreaterThan(5);
    const isX = (p: { y: number }) => p.y > height - margin.bottom;
    const [across, along] = [back.filter(isX), back.filter(p => !isX(p))].map(ps => ps.reverse());
    expect(
      [...across!, ...along!].map(p => p.text),
      name,
    ).toEqual(forward.map(p => p.text));
    [...across!, ...along!].forEach((p, i) => {
      const want = forward[i]!;
      const at = isX(want)
        ? [margin.left + width - margin.right - want.x, want.y]
        : [want.x, margin.top + height - margin.bottom - want.y];
      expect(Math.abs(p.x - at[0]!), `${name} ${p.text}`).toBeLessThanOrEqual(1);
      expect(Math.abs(p.y - at[1]!), `${name} ${p.text}`).toBeLessThanOrEqual(1);
      const line = (el: HTMLElement, q: { x: number; y: number }) =>
        [-1, 0, 1].some(
          d =>
            pixel(el, ...((isX(want) ? [q.x + d, margin.top + 3] : [margin.left + 3, q.y + d]) as Span))[3]! >
            0,
        );
      expect([line(up, want), line(down, p)], `${name} ${p.text}`).toEqual([true, true]);
    });
  }
});

test('a turned y2 has its labels at their values, and the grid stays that of y', () => {
  const margin = { top: 10, right: 50, bottom: 10, left: 0 };
  const drawn = (y2: Span) =>
    windowed({
      height: 220,
      margin,
      x: bare([0, 10]),
      y: ticked({ domain: [0, 3], label: '' }, { step: 1 }),
      y2: { domain: y2, label: '' },
      marks: [line({ x: [0, 10], y: [0, 0], color: RED, yAxis: 'y2' })],
    });
  const [up, down] = [drawn([0, 100]), drawn([100, 0])];
  const labels = (el: HTMLElement) => placesOf(el).filter(p => p.x > 50);
  const right = labels(down.el);
  expect(right.map(p => p.text)).toEqual(
    labels(up.el)
      .map(p => p.text)
      .reverse(),
  );
  expect(right.length).toBeGreaterThan(5);
  for (const p of right)
    expect(Math.abs(p.y - down.internals.yPx(+p.text, 'y2')), p.text).toBeLessThanOrEqual(1);
  expect(down.internals.yPx(100, 'y2')).toBeCloseTo(210);
  const grid = (el: HTMLElement) =>
    Array.from({ length: 190 }, (_, i) => i + 12).filter(y => pixel(el, 25, y)[3]! > 0);
  expect(grid(down.el)).toEqual(grid(up.el));
  expect(grid(up.el)).toHaveLength(2);
});

test('a turned x axis keeps a long label at either end inside the chart, and onLayout gives its ticks in its order', () => {
  const long = 'a label much wider than the margin';
  for (const at of [0, 100]) {
    const x: Axis = { domain: [100, 0], label: '', format: v => (v === at ? long : String(v)) };
    const laid = (axis: Axis) => {
      const onLayout = vi.fn();
      const el = uiHost();
      const y: Axis = { domain: [1, 0], label: '' };
      plot(el, { width: 1000, height: 200, x: axis, y, marks: [], use: [onLayoutOf(onLayout)] });
      return { el, layout: lastLaid(onLayout) };
    };
    const { el, layout } = laid(x);
    for (const axis of [layout.x!, layout.y!]) {
      const values = axis.ticks.map(t => t.value);
      expect(values.length).toBeGreaterThan(1);
      expect(values).toEqual([...values].sort((a, b) => b - a));
      expect([values[0], values.at(-1)]).toEqual(axis.domain);
    }
    const chart = el.firstElementChild!.getBoundingClientRect();
    const label = textLeaves(el)
      .find(e => e.textContent === long)!
      .getBoundingClientRect();
    expect(label.left).toBeGreaterThanOrEqual(chart.left - 0.5);
    expect(label.right).toBeLessThanOrEqual(chart.right + 0.5);
    const { margin } = layout;
    expect(margin).toEqual(laid(ticked(x, [0, 50, 100])).layout.margin);
    const [beside, across] = at ? [margin.left, margin.right] : [margin.right, margin.left];
    expect(beside).toBeGreaterThan(80);
    expect(across).toBeLessThan(60);
  }
});

test('null and undefined in a column leave the extent of plot() alone, on x and on y, as NaN does', () => {
  const extents = (x: unknown[], y: unknown[]) => {
    const { internals } = windowed({
      x: { domain: 'data', label: '' },
      y: { domain: 'data', label: '' },
      marks: [dots({ x: x as number[], y: y as number[], r: x.map(() => 0), color: RED })],
    });
    return internals.domain();
  };
  for (const gap of [null, undefined, NaN, Infinity, -Infinity]) {
    expect(extents([50, gap, 60], [-60, -55, gap]), String(gap)).toEqual({ x: [50, 60], y: [-60, -55] });
    expect(extents([gap, gap], [gap, gap]), String(gap)).toEqual(extents([], []));
  }
  expect(extents([0, null, 5], [-5, 0, null])).toEqual({ x: [0, 5], y: [-5, 0] });
});

test('null in a line or an area breaks it as NaN does, whatever the curve, and is no row of it', () => {
  const x = [0, 2, 4, 6, 8, 10];
  const ends: Axis = { domain: [-1, 1], label: '' };
  const columnsOf: [string, (gap: unknown) => unknown[]][] = [
    ['inside', gap => [0.4, 0.6, gap, 0.5, 0.8, 0.7]],
    ['at the ends', gap => [gap, 0.6, 0.4, 0.5, 0.8, gap]],
    ['everywhere', gap => x.map(() => gap)],
  ];
  const base = x.map(() => -0.5);
  for (const curve of ['linear', 'step', 'smooth'] as const) {
    const curves = { x, color: RED, curve: curved(curve) };
    const marksOf: [string, (y: number[]) => Mark][] = [
      ['line', y => line({ ...curves, y })],
      ['filled line', y => line({ ...curves, y, fill: gradient(0.5, 0) })],
      ['joined line', y => line({ ...curves, y, join: true })],
      ['area', y => area({ ...curves, y })],
      ['joined area', y => area({ ...curves, y, join: true })],
      ['stacked area', y => area({ ...curves, y, stack: 's' })],
      ['band, its y2', y2 => area({ ...curves, y1: base, y2, stroke: BLUE })],
      ['band, its y1', y1 => area({ ...curves, y1, y2: base, stroke: BLUE })],
    ];
    for (const [mark, make] of marksOf)
      for (const [where, column] of columnsOf)
        for (const y of [ends, { ...ends, domain: [1, -1] as Span }]) {
          const name = `${curve} ${mark} ${where}`;
          const drawn = (gap: unknown) => {
            const { el, internals } = windowed({ y, marks: [make(column(gap) as number[])] });
            const [k] = internals.marks();
            return { ink: pixels(el), samples: [1, 2, 3, 4, 5, 9].map(v => k!.sampleAtX!(v)) };
          };
          const [missing, none] = [drawn(null), drawn(NaN)];
          expect(drift(missing.ink, none.ink), name).toBe(0);
          expect(missing.samples, name).toEqual(none.samples);
          if (where === 'inside' && !mark.startsWith('stacked') && !mark.startsWith('joined'))
            expect(drift(missing.ink, drawn(0).ink), name).toBeGreaterThan(100);
        }
  }
  for (const y1 of [undefined, [0.1, 0.1, 0.1], [0.1, null, 0.1]]) {
    const y2 = [0.5, y1?.[1] === null ? 0.5 : null, 0.6];
    const k = area({ x: [0, 5, 10], ...(y1 ? { y1, y2 } : { y: y2 }), color: RED } as never);
    const row = k.rows!.at(1) as { y1: number; y2: number };
    expect(row.y2 - row.y1).toBeNaN();
  }
});

test('a gradient under a line or in an area runs as far with a null beside a value too large to draw as with NaN', () => {
  const x = [0, 2, 4, 6, 8, 10];
  const fill = gradient(1, 0);
  const far = x.map(() => -0.8);
  const marksOf: [string, (y: (number | null)[]) => Mark][] = [
    ['line', y => line({ x, y, fill, color: RED })],
    ['area', y => area({ x, y, fill, color: RED })],
    ['band, its y2', y2 => area({ x, y1: far, y2, fill, color: RED })],
    ['band, its y1', y1 => area({ x, y1, y2: far, fill, color: RED })],
  ];
  for (const huge of [Number.MAX_VALUE, -Number.MAX_VALUE])
    for (const domain of [
      [-1, 1],
      [1, -1],
    ] as Span[])
      for (const [name, make] of marksOf) {
        const drawn = (gap: number | null) =>
          pixels(
            windowed({
              y: { domain, label: '' },
              marks: [make([-0.4, -0.6, gap, huge, -0.4, -0.6])],
            }).el,
          );
        const ink = drawn(null);
        expect(drift(ink, drawn(NaN)), `${name} ${huge} ${domain.join()}`).toBe(0);
        if (name !== 'area' && domain[0] < 0)
          expect(drift(ink, drawn(0)), `${name} ${huge}`).toBeGreaterThan(100);
      }
});

test('nearestOnLine never answers with a row whose y is null, also in the pixel column of one that has a value', () => {
  const { internals } = windowed({
    y: { domain: [-1, 1], label: '' },
    marks: [line({ x: [0, 5, 5.001, 10], y: [0.5, 0.5, null, 0.5], color: RED, hit: nearestOnLine })],
  });
  const [k] = internals.marks();
  expect(internals.hit(50, 25, 20)).toMatchObject({ row: 1, y: 0.5 });
  expect(internals.row(k!, 1)).toMatchObject({ y: 0.5 });
  expect(internals.row(k!, 2)).toBeNull();
  const step = windowed({
    y: { domain: [-1, 1], label: '' },
    marks: [
      line({
        x: [0, 5, 5.001, 10],
        y: [-0.5, 0.5, null, 0.5],
        curve: 'step',
        color: RED,
        hit: nearestOnLine,
      }),
    ],
  });
  expect(step.internals.hit(51, 40, 20)).toMatchObject({ row: 1, y: 0.5 });
});

test('Date objects in a column of plot() set the axis and are drawn as their milliseconds, an invalid one as NaN', () => {
  const D = 864e5;
  const from = Date.UTC(2026, 0, 1);
  const days = [0, 1, 2, 4, 5].map(d => from + d * D);
  const values = [3, 1, 4, 2, 5];
  const withGap = days.map((d, i) => (i === 2 ? NaN : d));
  const dates = (c: number[]) => c.map(d => new Date(d)) as unknown as number[];
  const axis = () => time({ label: '' });
  const plain = (): Axis => ({ domain: 'nice', label: '' });
  const drawn = (x: Axis, y: Axis, marks: Mark[]) => {
    const { el, internals } = windowed({ width: 400, height: 200, x, y, marks });
    const { x: xs, y: ys } = internals.domain();
    return { ink: pixels(el), text: placesOf(el), domain: [...xs, ...ys!].map(Number) };
  };
  const same = (
    name: string,
    cast: () => ReturnType<typeof drawn>,
    plainly: () => ReturnType<typeof drawn>,
  ) => {
    const [got, want] = [cast(), plainly()];
    expect(got.domain, name).toEqual(want.domain);
    expect(got.text, name).toEqual(want.text);
    expect(drift(got.ink, want.ink), name).toBe(0);
  };
  for (const make of [line, area] as const) {
    const onX = (x: number[]) => drawn(axis(), plain(), [make({ x, y: values, color: RED })]);
    same(
      `${make.name} x`,
      () => onX(dates(days)),
      () => onX(days),
    );
    expect(onX(dates(days)).domain.slice(0, 2)).toEqual([days[0], days.at(-1)]);
    const onY = (y: number[]) =>
      drawn(plain(), axis(), [make({ x: values.map((_, i) => i), y, color: RED })]);
    same(
      `${make.name} y`,
      () => onY(dates(days)),
      () => onY(days),
    );
    same(
      `${make.name} y with a gap`,
      () => onY(dates(withGap)),
      () => onY(withGap),
    );
  }
  const band = (y2: number[]) =>
    drawn(plain(), axis(), [area({ x: values.map((_, i) => i), y1: days.map(d => d - D), y2, color: RED })]);
  same(
    'band',
    () => band(dates(withGap)),
    () => band(withGap),
  );
  const across = (x: number[]) => drawn(axis(), plain(), [dots({ x, y: values, r: values, color: RED })]);
  same(
    'dots with an invalid x',
    () => across(dates(withGap)),
    () => across(withGap),
  );
});

test('a short axis keeps a grid line at every step, zoomed, or hidden where compact keeps the grid', () => {
  const drawn = (y: Axis, more: Partial<Options> = {}) => {
    const { el, chart } = windowed({
      margin: { top: 10, right: 0, bottom: 10, left: 0 },
      x: bare([0, 10]),
      y,
      ...more,
    });
    const lines = Array.from({ length: 100 }, (_, i) => i).filter(i => pixel(el, 33, i)[3]! > 0);
    return { lines, labels: tickValues(el), chart };
  };
  const y: Axis = { domain: [0, 1], label: '' };
  const all = [10, 18, 26, 34, 42, 50, 58, 66, 74, 82, 90];
  expect(drawn(y)).toMatchObject({ lines: all, labels: [0, 0.5, 1] });
  expect(drawn(y, { view: { y: [0.2, 0.7] } })).toMatchObject({ lines: all, labels: [0.2, 0.45, 0.7] });
  const between = all.slice(0, -1).map(at => at + 4);
  expect(drawn(y, { view: { y: [0.225, 0.725] } })).toMatchObject({
    lines: between,
    labels: [0.3, 0.45, 0.6],
  });
  expect(drawn(ticked(y, { step: 0 }))).toMatchObject({ lines: all, labels: [0, 0.5, 1] });
  expect(drawn(ticked(y, { step: 0 }), { view: { y: [0.225, 0.725] } }).lines).toEqual(between);
  expect(drawn({ ...y, hidden: true })).toMatchObject({ lines: [], labels: [] });
  expect(drawn({ ...y, hidden: true }, { compact: true })).toMatchObject({ lines: all, labels: [] });
  expect(drawn({ ...y, hidden: true }, { compact: true, view: { y: [0.2, 0.7] } }).lines).toEqual(all);
});

test('a short axis labels its end again as its data changes, on y2, beside sharedZero and along x', () => {
  const to = (a: number, b: number) => [line({ x: [0, 10], y: [a, b], color: RED })];
  const nice: Axis = { domain: 'nice', label: '' };
  const margin = { top: 10, right: 0, bottom: 10, left: 0 };
  const { el, chart, internals } = windowed({
    height: 120,
    margin,
    x: bare([0, 10]),
    y: nice,
    marks: to(0, 175),
  });
  expect(tickValues(el)).toEqual([0, 60, 120, 180]);
  chart.update({ marks: to(0, 99) });
  expect(tickValues(el)).toEqual([0, 50, 100]);
  chart.update({ marks: to(-40, 60) });
  expect(tickValues(el)).toEqual([-30, 0, 30, 60]);
  chart.update({ height: 800 });
  expect(internals.view().y).toEqual([-40, 60]);
  expect(tickValues(el)).toHaveLength(11);

  const none = bare([0, 1]);
  const right = windowed({
    height: 120,
    margin,
    x: bare([0, 10]),
    y: none,
    y2: nice,
    marks: [line({ x: [0, 10], y: [0, 175], color: RED, yAxis: 'y2' })],
  });
  expect(tickValues(right.el)).toEqual([0, 60, 120, 180]);

  const aligned = windowed({
    height: 120,
    margin,
    x: bare([0, 10]),
    y: nice,
    y2: { ...nice, align: sharedZero },
    marks: [...to(-40, 60), line({ x: [0, 10], y: [0, 100], color: BLUE, yAxis: 'y2' })],
  });
  expect(aligned.internals.yPx(0)).toBeCloseTo(aligned.internals.yPx(0, 'y2'));
  expect(tickValues(aligned.el)).toEqual([-30, 0, 30, 60, -40, 0, 40, 80]);

  const x = windowed({
    x: nice,
    y: none,
    width: 160,
    marks: [dots({ x: [0, 175], y: [0.5, 0.5], r: [2, 2], color: RED })],
  });
  expect(tickValues(x.el)).toEqual([0, 60, 120, 180]);
});

test('a chart ticks its axes again when it is resized', () => {
  const el = host();
  const chart = plot(el, { ...frame, width: 600, x: { domain: [0, 100], label: '' }, marks: [] });
  const labels = () =>
    [...el.querySelectorAll('div')].filter(d => !d.children.length && d.textContent).length;
  const many = labels();
  chart.update({ width: 120 });
  expect(labels()).toBeLessThan(many);
  chart.update({ width: 600 });
  expect(labels()).toBe(many);
});

test('a chart redraws at the new density when the screen density changes', () => {
  const was = devicePixelRatio;
  let changed!: () => void;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    () =>
      ({
        addEventListener: (_: string, f: () => void) => void (changed = f),
        removeEventListener() {},
      }) as never,
  );
  const el = host();
  plot(el, { ...frame, marks: [flat(0.55)] });
  const canvas = el.querySelector('canvas')!;
  expect(canvas.width).toBe(100 * was);
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: was * 2, configurable: true });
    changed();
    expect(canvas.width).toBe(200 * was);
    expect(canvas.style.width).toBe('100px');
    expect(pixel(el, 50, 45)).toEqual([255, 0, 0, 255]);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('a horizontal bar reports its value end, and the tooltip is told the row', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [bar({ x: [4, 8], y1: [0.1, 0.6], y2: [0.4, 0.9], color: RED })],
    use: [tooltip({ mode: 'nearest', text: (_, x, y, row) => `x ${x} y ${y.toFixed(2)} row ${row}` })],
  });
  expect(hover(el, 20, 25).innerText).toContain('x 8 y 0.75 row 1');
  expect(hover(el, 20, 75).innerText).toContain('x 4 y 0.25 row 0');
});

test.each([
  ['canvas', 0],
  ['WebGL', 1],
])('a bar from a single x and a single y reports the middle of its x and its whole y on the %s', (_, gl) => {
  const col = (...v: number[]) => (gl ? padded(...v) : v);
  const report = (o: object) => {
    const { el, internals } = windowed({
      y: { domain: [-1, 1], label: '' },
      marks: [bar({ x: col(8, 4, 2), y: col(-0.4, 0.9, 0), color: RED, ...o } as BarOptions)],
      use: [tooltip({ mode: 'nearest', text: (_, x, y, row) => `x ${x} y ${y} row ${row}` })],
    });
    const row = (i: number) => internals.row(internals.marks()[0]!, i);
    return [hover(el, 20, 30).innerText, hover(el, 60, 60).innerText, row(0), row(1), row(2)];
  };
  const [tall, sunk] = [
    { x: 2, y: 0.9, row: 1 },
    { x: 4, y: -0.4, row: 0 },
  ];
  for (const o of [{}, { horizontal: false }, { stack: undefined, dodge: undefined }])
    expect(report(o)).toEqual([
      expect.stringContaining('x 2 y 0.9 row 1'),
      expect.stringContaining('x 4 y -0.4 row 0'),
      expect.objectContaining(sunk),
      expect.objectContaining(tall),
      null,
    ]);
  expect(report({ horizontal: true })[3]).toMatchObject({ x: 4, y: 0.45, row: 1 });
});

test('the chart is an image with a label that follows updates, and its tick labels are hidden from readers', () => {
  const el = host();
  const named = (label?: string) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label });
  const chart = plot(el, { ...frame, marks: [named()] });
  const canvas = el.querySelector('canvas')!;
  expect(canvas.getAttribute('role')).toBe('img');
  expect(canvas.ariaLabel).toBe('Chart');
  expect(el.querySelector('[aria-hidden="true"]')!.textContent).toContain('0');

  chart.update({
    x: { domain: [0, 10], label: 'Day' },
    y: { domain: [0, 1], label: 'Orders' },
    marks: [named('2025'), named('2026')],
  });
  expect(canvas.ariaLabel).toBe('Orders by Day: 2025, 2026');
  chart.update({ description: 'Orders fell in March' });
  expect(canvas.ariaLabel).toBe('Orders fell in March');
});

test('ticks end where numbers run out of precision, and drop to one when two would collide', () => {
  const huge = scale([1e16, 1e16 + 2], [0, 1]);
  expect(huge.ticks.length).toBeLessThan(20);
  expect(new Set(huge.ticks).size).toBe(huge.ticks.length);
  expect(scale([1_000_000, 1_000_010], [0, 1], { length: 20, horizontal: true }).ticks).toHaveLength(1);
  expect(scale([1, 4], [1, 4], { length: 10, horizontal: true }).ticks).toHaveLength(1);

  const axis = time({ label: '' });
  const day: [number, number] = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)];
  expect(axis.scale!(axis, () => day, { length: 30, horizontal: true }).ticks).toHaveLength(1);
});

test('ticks are chosen for the room the margins and the legend really leave', () => {
  const el = host();
  const labels = () => [...el.querySelectorAll('[aria-hidden] div')].length;
  const chart = plot(el, { ...frame, width: 600, x: { domain: [0, 100], label: '' }, marks: [] });
  const many = labels();
  chart.update({ margin: { ...frame.margin, right: 500 } });
  expect(labels()).toBeLessThan(many);

  const tall = host();
  const named = (i: number) =>
    line({ x: [0, 10], y: [0.5, 0.5], color: RED, label: `a series with a long name ${i}` });
  const count = (use: Options['use']) => {
    tall.replaceChildren();
    plot(tall, { ...frame, width: 200, height: 330, marks: [0, 1, 2, 3, 4].map(named), use });
    return [...tall.querySelectorAll('[aria-hidden] div')].length;
  };
  expect(count([legend()])).toBeLessThan(count([]));
});

test('columns are scanned for an extent only when an axis needs one', () => {
  let reads = 0;
  const counted = new Proxy([0, 10], { get: (a, k) => (k === '0' && reads++, Reflect.get(a, k)) });
  const mark: Mark = {
    type: 'counted',
    color: RED,
    options: {},
    points: 2,
    channels: { x: [counted], y: [counted] },
    places: [],
    prepare: () => ({ paint() {} }),
  };
  const chart = plot(host(), { ...frame, marks: [mark] });
  chart.update({ x: { domain: [0, 5], label: 'renamed' } });
  expect(reads).toBe(0);
  chart.update({ x: { domain: 'nice', label: '' } });
  chart.update({ x: { domain: 'nice', label: 'renamed' } });
  chart.update({ marks: [mark] });
  expect(reads).toBe(1);
});

test('a custom scale whose bounds depend on the room is drawn with the bounds it was last asked for', () => {
  let chart!: Internals;
  let asked = 0;
  plot(host(), {
    ...frame,
    width: 400,
    margin: undefined,
    marks: [],
    x: {
      domain: 'data',
      label: '',
      scale: (_axis, _extent, room) => ({
        lo: 0,
        hi: (asked = room!.length),
        ticks: [{ value: 0, label: '0' }],
      }),
    },
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(asked).toBe(400 - chart.margin().left - chart.margin().right);
  expect(chart.xPx(asked)).toBeCloseTo(400 - chart.margin().right);
});

test('error bars draw a stem between their ends and a cap across each, upright or lying', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      errorBars({ x: [2], y1: [0.25], y2: [0.75], color: RED, width: 2, cap: 10 }),
      errorBars({ y: [0.45], x1: [5], x2: [9], color: RED, width: 2, cap: 10 }),
    ],
  });
  expect(pixel(el, 20, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 13, 25)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 27, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 13, 55)[3]).toBe(0);
  expect(pixel(el, 70, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 50, 62)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 90, 48)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 70, 62)[3]).toBe(0);
});

test('fiveNumbers gives the quartiles of each group, interpolated, without what is not a number', () => {
  const stats = fiveNumbers([[5, 1, 3, 2, 4, NaN, Infinity], [10, 20], []]);
  expect(plain(stats)).toEqual({
    min: [1, 10, NaN],
    q1: [2, 12.5, NaN],
    median: [3, 15, NaN],
    q3: [4, 17.5, NaN],
    max: [5, 20, NaN],
  });
});

test('fiveNumbers leaves out a null and an undefined of each group, as NaN', () => {
  const groups = [
    [null, 50, 60],
    [-5, undefined, -3, null],
    [null, null],
    [0, null],
  ];
  const gaps = groups.map(g => g.map(v => v ?? NaN));
  expect(plain(fiveNumbers(groups))).toEqual(plain(fiveNumbers(gaps)));
  expect(plain(fiveNumbers(groups))).toEqual({
    min: [50, -5, NaN, 0],
    q1: [52.5, -4.5, NaN, 0],
    median: [55, -4, NaN, 0],
    q3: [57.5, -3.5, NaN, 0],
    max: [60, -3, NaN, 0],
  });
});

test('fiveNumbers reads each group by its finite numbers alone, whatever holds them, and leaves the group as it was', () => {
  const gapped = [null, 7, NaN, -0.5, undefined, 0, -Infinity, 3, Infinity, null];
  const typed = new Float64Array([NaN, 3, 0, 7, -0.5, Infinity]);
  const dates = [new Date(3), new Date(1)] as unknown as number[];
  const before = [[...gapped], [...typed]];
  // A group of few numbers after a longer one keeps nothing of it.
  expect(plain(fiveNumbers([gapped, typed, [2, null], new Float32Array(0), dates]))).toEqual({
    min: [-0.5, -0.5, 2, NaN, 1],
    q1: [-0.125, -0.125, 2, NaN, 1.5],
    median: [1.5, 1.5, 2, NaN, 2],
    q3: [4, 4, 2, NaN, 2.5],
    max: [7, 7, 2, NaN, 3],
  });
  expect([gapped, [...typed]]).toEqual(before);
});

test('a box spans its quartiles with whiskers to the extremes and answers the tooltip with its median', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      box({ x: [5], min: [0.1], q1: [0.35], median: [0.55], q3: [0.75], max: [0.95], color: RED, width: 4 }),
    ],
    use: [tooltip({ mode: 'nearest', text: (_, x, y, row) => `median ${y} of row ${row}` })],
  });
  expect(pixel(el, 40, 35)[3]).toBeGreaterThan(40);
  expect(pixel(el, 40, 35)[3]).toBeLessThan(90);
  expect(pixel(el, 40, 35)).toEqual(pixel(el, 60, 58));
  expect(pixel(el, 50, 15)[3]).toBeGreaterThan(150);
  expect(pixel(el, 50, 80)[3]).toBeGreaterThan(150);
  expect(pixel(el, 40, 15)[3]).toBe(0);
  expect(pixel(el, 40, 45)[3]).toBeGreaterThan(200);
  expect(hover(el, 60, 62).innerText).toContain('median 0.55 of row 0');
  expect(hover(el, 60, 15).innerText).not.toContain('median');
});

test('rows with a number missing draw nothing and join nothing', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      errorBars({ x: [2, 8], y1: [0.25, NaN], y2: [0.45, 0.85], color: RED, width: 3, cap: 10 }),
      box({ x: [5], min: [0.05], q1: [NaN], median: [0.5], q3: [0.7], max: [0.95], color: RED, width: 2 }),
    ],
  });
  expect(pixel(el, 20, 65)).toEqual([255, 0, 0, 255]);
  for (const [x, y] of [
    [55, 35],
    [80, 25],
    [50, 85],
    [50, 15],
  ] as const)
    expect(pixel(el, x, y)[3]).toBe(0);
});

test('an automatic domain leaves out where and between what an incomplete error bar would stand', () => {
  const limits = (mark: Mark) => {
    let chart!: Internals;
    plot(host(), {
      ...frame,
      x: { domain: 'data', label: '' },
      y: { domain: 'data', label: '' },
      marks: [mark],
      use: [c => ((chart = c), { destroy() {} })],
    });
    return chart.domain();
  };
  const at = [0, 1e6, 10];
  for (const [from, to] of [
    [
      [1, NaN, 2],
      [2, 3, 4],
    ],
    [
      [1, 1, 2],
      [2, Infinity, 4],
    ],
  ] as const) {
    expect(limits(errorBars({ x: at, y1: from, y2: to, color: RED }))).toEqual({ x: [0, 10], y: [1, 4] });
    expect(limits(errorBars({ y: at, x1: from, x2: to, color: RED }))).toEqual({ x: [1, 4], y: [0, 10] });
  }
});

test('errorBars reads no more than the first row when made, and keeps the columns it is given when every row is whole or empty', () => {
  let reads = 0;
  const counted = (c: number[]) =>
    new Proxy(c, {
      get(t, k) {
        if (Number(k) > 0) reads++;
        return Reflect.get(t, k) as unknown;
      },
    });
  const at = counted([0, NaN, 10]);
  const from = counted([1, NaN, 2]);
  const to = counted([2, NaN, 4]);
  const upright = errorBars({ x: at, y1: from, y2: to, color: RED });
  const level = errorBars({ y: at, x1: from, x2: to, color: RED });
  expect(reads).toBe(0);
  expect(upright.channels.x[0]).toBe(at);
  expect(upright.channels.y[0]).toBe(from);
  expect(upright.channels.y[1]).toBe(to);
  expect(level.channels.y[0]).toBe(at);
});

test('an automatic x domain makes room for whole boxes, and hovering one dims the other', () => {
  const el = host();
  let chart!: Internals;
  const five = (v: number) => ({
    min: [v - 0.3, v - 0.3],
    q1: [v - 0.1, v - 0.1],
    median: [v, v],
    q3: [v + 0.1, v + 0.1],
    max: [v + 0.3, v + 0.3],
  });
  plot(el, {
    ...frame,
    width: 300,
    dim: 0.2,
    x: { domain: 'data', label: '' },
    marks: [box({ x: [1, 2], ...five(0.55), color: RED, width: 0.6 })],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  expect(chart.xPx(0.7)).toBeCloseTo(0);
  expect(chart.xPx(2.3)).toBeCloseTo(300);
  const [one, two] = [chart.xPx(1), chart.xPx(2)];
  expect(pixel(el, two - 20, 45)[3]).toBeGreaterThan(200);
  hover(el, one + 20, 40);
  expect(pixel(el, one - 20, 45)[3]).toBeGreaterThan(200);
  expect(pixel(el, two - 20, 45)[3]).toBeLessThan(100);
});

test('fiveNumbers interpolates between huge values of opposite sign', () => {
  expect(fiveNumbers([[-1e308, 1e308]]).median[0]).toBe(0);
});

test('two boxes at the same x are told apart on hover', () => {
  const el = host();
  plot(el, {
    ...frame,
    dim: 0.2,
    marks: [
      box({
        x: [5, 5],
        min: [0.05, 0.6],
        q1: [0.1, 0.65],
        median: [0.25, 0.75],
        q3: [0.35, 0.85],
        max: [0.4, 0.95],
        color: RED,
        width: 4,
      }),
    ],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  hover(el, 60, 22);
  expect(pixel(el, 40, 25)[3]).toBeGreaterThan(200);
  expect(pixel(el, 40, 75)[3]).toBeLessThan(100);
});

test('values that are not finite do not reach an automatic axis, and huge finite ones are drawn', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...frame,
    x: { domain: 'data', label: '' },
    y: { domain: [0, 1.1e308], label: '' },
    marks: [
      errorBars({
        x: [1, Infinity, 3],
        y1: [9e307, 9e307, 9e307],
        y2: [1e308, 1e308, 1e308],
        color: RED,
        width: 4,
      }),
    ],
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(Number.isFinite(chart.xPx(1))).toBe(true);
  expect(chart.xPx(3)).toBeCloseTo(100);
  expect(pixel(el, chart.xPx(1) + 1, chart.yPx(9.5e307))).toEqual([255, 0, 0, 255]);
});

test('a colour scale runs from its first stop to its last', () => {
  const { table } = sequential({ stops: ['#f00', '#00ff00', '#0000ff'] });
  const bytes = (i: number) => [...new Uint8Array(new Uint32Array([table[i]!]).buffer)];
  expect(bytes(0)).toEqual([255, 0, 0, 255]);
  expect(bytes(255)).toEqual([0, 0, 255, 255]);
  expect(bytes(128)[1]).toBeGreaterThan(250);
});

test('a heatmap colours each cell by its value, leaves a missing one empty and answers for the cell hit', () => {
  const el = host();
  const auto = { domain: 'data' as const, label: '' };
  plot(el, {
    ...frame,
    grid: false,
    x: auto,
    y: auto,
    marks: [
      heatmap({ values: [0, 10, NaN, 5], columns: 2, color: sequential({ stops: ['#ff0000', '#0000ff'] }) }),
    ],
    use: [tooltip({ mode: 'nearest', text: (_, x, y, row) => `cell ${row} at ${x}, ${y}` })],
  });
  expect(pixel(el, 25, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 75, 75)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 25, 35)[3]).toBe(0);
  const half = pixel(el, 75, 25);
  expect(half[0]).toBeGreaterThan(100);
  expect(half[2]).toBeGreaterThan(100);
  expect(pixel(el, 52, 75)).toEqual([0, 0, 255, 255]);

  expect(hover(el, 75, 25).innerText).toContain('cell 3 at 1, 1');
  expect(hover(el, 25, 75).innerText).toContain('cell 0 at 0, 0');
  expect(hover(el, 25, 25).innerText).not.toContain('cell');
});

test('a heatmap can be given the outer edges of its grid and a fixed colour domain', () => {
  const el = host();
  plot(el, {
    ...frame,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [
      heatmap({
        values: [5, 5],
        columns: 2,
        x: [0, 5],
        y: [0, 0.5],
        color: sequential({ stops: ['#ff0000', '#0000ff'], domain: [5, 6] }),
      }),
    ],
  });
  expect(pixel(el, 20, 75)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 75, 75)[3]).toBe(0);
  expect(pixel(el, 25, 25)[3]).toBe(0);
});

test('a heatmap leaves alone an explicit scale that carries an on of its own', () => {
  const called: unknown[] = [];
  const red = sequential({ stops: ['#ff0000', '#ff0000'] });
  for (const color of [
    { ...red, on: true },
    { ...red, on: (...a: unknown[]) => void called.push(a) },
  ]) {
    const el = host();
    const auto = { domain: 'data' as const, label: '' };
    const marks = [heatmap({ values: [1], columns: 1, color })];
    expect(() => plot(el, { ...frame, x: auto, y: auto, marks, use: [legend()] })).not.toThrow();
    expect(pixel(el, 50, 55)).toEqual([255, 0, 0, 255]);
  }
  expect(called).toEqual([]);
});

test('a heatmap squeezed below a pixel a cell still shows a single hot column, and survives a bad column count', () => {
  const el = host();
  const auto = { domain: 'data' as const, label: '' };
  const values = new Float64Array(400);
  values[200] = 1;
  plot(el, {
    ...frame,
    x: auto,
    y: auto,
    marks: [heatmap({ values, columns: 400, color: sequential({ stops: ['#000000', '#ff0000'] }) })],
  });
  expect(pixel(el, 50, 55)[0]).toBeGreaterThan(20);
  expect(pixel(el, 20, 55)[0]).toBe(0);

  for (const columns of [0, 1.5, NaN]) {
    expect(() => plot(host(), { ...frame, marks: [heatmap({ values: [1, 2], columns })] })).not.toThrow();
  }
});

test('hover and paint agree on which cell a point belongs to', () => {
  const el = host();
  const auto = { domain: 'data' as const, label: '' };
  plot(el, {
    ...frame,
    x: auto,
    y: auto,
    marks: [heatmap({ values: [0, 1, 0], columns: 3, color: sequential({ stops: ['#ff0000', '#0000ff'] }) })],
    use: [tooltip({ mode: 'nearest', text: (_, x, y, row) => `cell ${row}` })],
  });
  expect(pixel(el, 32, 55)).toEqual([255, 0, 0, 255]);
  expect(hover(el, 32, 55).innerText).toContain('cell 0');
  expect(pixel(el, 34, 55)).toEqual([0, 0, 255, 255]);
  expect(hover(el, 34, 55).innerText).toContain('cell 1');
});

test('a heatmap draws only what is in view, however large or sparse the grid', () => {
  const el = host();
  const one = sequential({ stops: ['#ff0000', '#ff0000'] });
  expect(() =>
    plot(el, {
      ...frame,
      x: { domain: [0, 1], label: '' },
      marks: [heatmap({ values: [1], columns: 1e9, color: one })],
    }),
  ).not.toThrow();
  const wide = host();
  const values = new Float64Array(1_000_000).fill(1);
  plot(wide, {
    ...frame,
    x: { domain: [499_995, 500_005], label: '' },
    y: { domain: [-0.5, 0.5], label: '' },
    marks: [heatmap({ values, columns: 1_000_000, color: one })],
  });
  expect(pixel(wide, 50, 55)).toEqual([255, 0, 0, 255]);
  for (const columns of [Infinity, -3]) {
    expect(() => plot(host(), { ...frame, marks: [heatmap({ values: [1, 2], columns })] })).not.toThrow();
  }
  expect(sequential({ stops: [] }).table).toHaveLength(256);
});

test('a heatmap answers for the cell a pixel shows, and for its grid given backwards', () => {
  const auto = { domain: 'data' as const, label: '' };
  const use = () => [
    tooltip({
      mode: 'nearest' as const,
      text: (_: string, x: number, y: number, row?: number) => `cell ${row}`,
    }),
  ];
  const shared = host();
  const values = new Float64Array(400);
  values.set([NaN, 1, 0, 0]);
  plot(shared, {
    ...frame,
    x: auto,
    y: auto,
    marks: [heatmap({ values, columns: 400, color: sequential({ stops: ['#000000', '#ff0000'] }) })],
    use: use(),
  });
  expect(pixel(shared, 0, 55)).toEqual([255, 0, 0, 255]);
  expect(hover(shared, 0, 55).innerText).toContain('cell 1');

  const back = host();
  plot(back, {
    ...frame,
    x: { domain: [0, 2], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [
      heatmap({
        values: [0, 1],
        columns: 2,
        x: [2, 0],
        y: [0, 1],
        color: sequential({ stops: ['#ff0000', '#0000ff'] }),
      }),
    ],
    use: use(),
  });
  expect(pixel(back, 25, 55)).toEqual([0, 0, 255, 255]);
  expect(hover(back, 25, 55).innerText).toContain('cell 1');
  expect(pixel(back, 75, 55)).toEqual([255, 0, 0, 255]);
  expect(hover(back, 75, 55).innerText).toContain('cell 0');
  expect(hover(back, 75, 0).innerText).toContain('cell 0');
  expect(hover(back, 75, 100).innerText).toContain('cell 0');
});

test('hovering a heatmap cell dims the others, and colours span even the widest domain', () => {
  const el = host();
  const auto = { domain: 'data' as const, label: '' };
  plot(el, {
    ...frame,
    dim: 0.2,
    x: auto,
    y: auto,
    marks: [heatmap({ values: [1, 1], columns: 2, color: sequential({ stops: ['#ff0000', '#ff0000'] }) })],
    use: [hoverFocus({ mode: 'nearest' }), tooltip({ mode: 'nearest', text: () => 'tip' })],
  });
  hover(el, 25, 55);
  expect(pixel(el, 25, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 75, 55)[3]).toBeLessThan(100);

  const huge = host();
  plot(huge, {
    ...frame,
    x: auto,
    y: auto,
    marks: [
      heatmap({
        values: [-1e308, 0, 1e308],
        columns: 3,
        color: sequential({ stops: ['#ff0000', '#00ff00', '#0000ff'], domain: [-1e308, 1e308] }),
      }),
    ],
  });
  expect(pixel(huge, 15, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(huge, 50, 55)[1]).toBeGreaterThan(250);
  expect(pixel(huge, 85, 55)).toEqual([0, 0, 255, 255]);
});

/** A 2 by 2 heatmap of red cells `size` CSS px square, at the bottom left of the frame. */
const squares = (size: number, o: Partial<HeatmapOptions> = {}) =>
  heatmap({
    values: [1, 1, 1, 1],
    columns: 2,
    x: [0, (2 * size) / 10],
    y: [0, (2 * size) / 100],
    color: sequential({ stops: [RED, RED] }),
    ...o,
  });
/** The device pixels left clear across the bottom row of cells and up the first column, and whether the grid's own edges are painted. */
const gapsOf = (el: HTMLElement, size: number) => {
  const c = el.querySelector('canvas')!;
  const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  const [n, mid] = [Math.round(2 * size * devicePixelRatio), Math.floor((size / 2) * devicePixelRatio)];
  const alpha = (x: number, y: number) => data[(y * c.width + x) * 4 + 3]!;
  const across = Array.from({ length: n }, (_, i) => alpha(i, c.height - 1 - mid));
  const up = Array.from({ length: n }, (_, i) => alpha(mid, c.height - 1 - i));
  const clear = (run: number[]) => run.flatMap((a, i) => (a ? [] : [i]));
  return { across: clear(across), up: clear(up), edges: [across[0], across.at(-1), up[0], up.at(-1)] };
};

test.each([
  [1, 7, []],
  [1, 8, [8]],
  [1, 9, [9]],
  [1.5, 7, []],
  [1.5, 8, [11, 12]],
  [2, 8, [15, 16]],
])(
  'at a density of %d a heatmap of %d px cells leaves clear %j between them, its own edges painted',
  (dpr, size, clear) => {
    atDensity(dpr, () => {
      for (const o of [
        {},
        { x: [(2 * size) / 10, 0] as [number, number], y: [(2 * size) / 100, 0] as [number, number] },
      ]) {
        const el = host();
        plot(el, { ...frame, grid: false, marks: [squares(size, o)] });
        const { across, up, edges } = gapsOf(el, size);
        expect(across).toEqual(clear);
        expect(up).toHaveLength(clear.length);
        expect(edges).toEqual([255, 255, 255, 255]);
      }
    });
  },
);

test('a heatmap gap shows what is drawn under it, and a hit there still answers for a cell', () => {
  const el = host();
  plot(el, {
    ...frame,
    grid: false,
    marks: [bar({ x1: [0], x2: [10], y: [1], color: BLUE }), squares(10)],
    use: [tooltip({ mode: 'nearest', text: (_, _x, _y, row) => `cell ${row}` })],
  });
  expect(pixel(el, 10, 95)).toEqual(BLUE_PIXEL);
  expect(pixel(el, 5, 95)).toEqual(RED_PIXEL);
  expect(hover(el, 10.5, 95).innerText).toContain('cell 1');
});

test('a heatmap gap comes once its cells reach 8 px both ways after a resize, and toBlob() exports it', async () => {
  const el = host();
  const chart = plot(el, { ...frame, grid: false, marks: [squares(7.5)] });
  expect(gapsOf(el, 7.5).across).toEqual([]);
  chart.update({ width: 120 });
  expect(gapsOf(el, 9).across).toEqual([]);
  chart.update({ width: 120, height: 120 });
  expect(gapsOf(el, 9).across).toHaveLength(1);
  const png = await decode(await toBlob(chart, { scale: 1 }));
  expect(png.at(4, 115)).toEqual(RED_PIXEL);
  expect(png.at(9, 115)).not.toEqual(RED_PIXEL);
});

test('heatmap() keeps its blue ramp when given no colours, and has the gap', () => {
  const el = host();
  plot(el, { ...frame, grid: false, marks: [squares(10, { values: [0, 1, 1, 1], color: undefined })] });
  expect(pixel(el, 5, 95)).toEqual([247, 251, 255, 255]);
  expect(pixel(el, 15, 95)).toEqual([8, 48, 107, 255]);
  expect(gapsOf(el, 10).across).toEqual([10]);
});

test('slices start at twelve and run clockwise, each as wide as its share', () => {
  const el = host();
  plot(el, { ...pie, marks: [arcs({ values: [1, 1, 2], colors: [RED, BLUE, GREEN] })] });
  expect(pixel(el, 70, 30)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 70, 70)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 25, 50)).toEqual([0, 255, 0, 255]);
  expect(pixel(el, 3, 3)[3]).toBe(0);
  expect(el.querySelectorAll('[aria-hidden] div')).toHaveLength(2);
  expect(el.querySelector('[aria-hidden]')!.textContent).toBe('');
});

test('a frame without axes centres the pie with the same margin all round', () => {
  let chart!: Internals;
  plot(host(), {
    width: 200,
    height: 120,
    frame: 'polar',
    marks: [arcs({ values: [1], colors: [RED] })],
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(chart.margin()).toEqual({ top: 8, right: 8, bottom: 8, left: 8 });
});

test('one slice fills the pie or the ring; slices worth nothing draw nothing', () => {
  const whole = host();
  plot(whole, { ...pie, marks: [arcs({ values: [0, 5, -2, NaN], colors: [BLUE, RED, GREEN, GREEN] })] });
  for (const [x, y] of [
    [50, 50],
    [50, 10],
    [10, 50],
    [50, 90],
    [90, 50],
  ] as const) {
    expect(pixel(whole, x, y)).toEqual([255, 0, 0, 255]);
  }
  const ring = host();
  plot(ring, { ...pie, marks: [arcs({ values: [3], colors: [RED], inner: 0.5 })] });
  expect(pixel(ring, 50, 50)[3]).toBe(0);
  expect(pixel(ring, 50, 10)).toEqual([255, 0, 0, 255]);
  expect(pixel(ring, 50, 90)).toEqual([255, 0, 0, 255]);

  const none = host();
  expect(() =>
    plot(none, {
      ...pie,
      marks: [arcs({ values: [0, 0], colors: [RED] }), arcs({ values: [], colors: [] })],
    }),
  ).not.toThrow();
  expect(pixel(none, 50, 30)[3]).toBe(0);
});

test('arcs({ stroke, strokeWidth }) outlines each slice, its rim whole past the plot; strokeWidth 0 outlines none', () => {
  const drawn = (o: Partial<ArcsOptions>) => {
    const el = host();
    plot(el, { ...ringed, marks: [arcs({ values: [1, 1], colors: [RED, BLUE], ...o })] });
    return el;
  };
  const el = drawn({ stroke: GREEN, strokeWidth: 2 });
  expect([pixel(el, 88, 50), pixel(el, 89, 50), pixel(el, 90, 50), pixel(el, 91, 50)[3]]).toEqual([
    RED_PIXEL,
    GREEN_PIXEL,
    GREEN_PIXEL,
    0,
  ]);
  expect([pixel(el, 9, 50), pixel(el, 10, 50), pixel(el, 30, 50)]).toEqual([
    GREEN_PIXEL,
    GREEN_PIXEL,
    BLUE_PIXEL,
  ]);
  expect([pixel(el, 50, 30), pixel(el, 50, 70)]).toEqual([GREEN_PIXEL, GREEN_PIXEL]);
  for (const o of [{}, { stroke: GREEN, strokeWidth: 0 }]) {
    const plain = drawn(o);
    expect([pixel(plain, 89, 50), pixel(plain, 90, 50)[3], pixel(plain, 9, 50)[3]]).toEqual([
      RED_PIXEL,
      0,
      0,
    ]);
  }
});

test.each([0, 0.5])('one slice outlined, with inner %s, is drawn without a side at twelve', inner => {
  const el = host();
  plot(el, {
    ...ringed,
    marks: [arcs({ values: [0, 1, 0], colors: ['none'], stroke: GREEN, strokeWidth: 2, inner })],
  });
  const rim = [pixel(el, 50, 9), pixel(el, 50, 89), pixel(el, 9, 50)];
  expect(rim.every(([r, g, b, a]) => r === 0 && g === 255 && b === 0 && a! > 200)).toBe(true);
  expect([pixel(el, 50, 20)[3], pixel(el, 50, 50)[3]]).toEqual([0, 0]);
  expect(pixel(el, 50, 29)[3]! > 200).toBe(inner > 0);
});

test('arcs({ stroke }) outlines slices too thin to draw alone, gathered as one', () => {
  const values = [1, ...Array<number>(200).fill(0.005)];
  const rim = (stroke?: string) => {
    const el = host();
    plot(el, { ...ringed, marks: [arcs({ values, colors: [RED, BLUE], stroke })] });
    return pixel(el, 9, 50);
  };
  expect(rim()[3]).toBe(0);
  const [red, green, blue, alpha] = rim(GREEN);
  expect([red, green, blue, alpha! > 0]).toEqual([0, 255, 0, true]);
});

test("a mark's own swatch outlines its legend entry, in a variable's colour", () => {
  const el = host();
  el.style.setProperty('--edge', '#00ff00');
  const drawn = line({ x: [0, 10], y: [0, 1], color: RED, label: 'a' });
  plot(el, { ...frame, marks: [{ ...drawn, swatch: { outline: 'var(--edge)' } }], use: [legend()] });
  const swatch = el.querySelector<HTMLElement>('span > span')!;
  expect([swatch.style.border, getComputedStyle(swatch).width]).toEqual(['1px solid rgb(0, 255, 0)', '10px']);
});

test.each([-1, NaN, Infinity, '1' as unknown as number, null as unknown as number])(
  'arcs({ strokeWidth: %s }) throws',
  strokeWidth => {
    expect(() => arcs({ values: [1], colors: [RED], strokeWidth })).toThrow('strokeWidth takes 0 or more');
  },
);

test("a slice coloured 'none' is not filled, sweep or not, still answers the pointer, and its legend swatch is an outline", () => {
  const slices = (o: Partial<ArcsOptions>) =>
    arcs({ values: [1, 1], colors: ['none', BLUE], labels: ['a', 'b'], stroke: GREEN, strokeWidth: 2, ...o });
  for (const sweep of [undefined, 0.2]) {
    const el = host();
    plot(el, {
      ...ringed,
      marks: [slices({ sweep })],
      use: [tooltip({ mode: 'nearest', text: (_, x, y, row) => `slice ${row}` })],
    });
    expect([pixel(el, 70, 50)[3], pixel(el, 89, 50)]).toEqual([0, GREEN_PIXEL]);
    expect(pixel(el, 30, 50)[2]).toBe(255);
    expect(hover(el, 70, 50).innerText).toContain('slice 0');
    const listed = host();
    plot(listed, { ...ringed, marks: [slices({ sweep })], use: [legend()] });
    const [none, blue] = [...listed.querySelectorAll<HTMLElement>('span > span')];
    expect([none!.style.border, none!.style.backgroundColor]).toEqual(['1px solid rgb(0, 255, 0)', '']);
    expect([blue!.style.border, blue!.style.backgroundColor]).toEqual(['', 'rgb(0, 0, 255)']);
  }
  const bare = host();
  plot(bare, { ...ringed, marks: [slices({ stroke: undefined })] });
  expect([pixel(bare, 70, 50)[3], pixel(bare, 89, 50)[3], pixel(bare, 30, 50)]).toEqual([0, 0, BLUE_PIXEL]);
  for (const o of [{ stroke: undefined }, { strokeWidth: 0 }]) {
    const listed = host();
    plot(listed, { ...ringed, marks: [slices(o)], use: [legend()] });
    expect(listed.querySelector<HTMLElement>('span > span')!.style.border).toBe('');
  }
});

test('a slice answers the tooltip from its own area, not from the hole, and holds its starting edge', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...pie,
    marks: [arcs({ values: [1, 1, 2], colors: [RED, BLUE, GREEN], inner: 0.4 })],
    use: [
      tooltip({ mode: 'nearest', text: (_, x, y, row) => `slice ${row}` }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  expect(hover(el, 70, 30).innerText).toContain('slice 0');
  expect(hover(el, 70, 70).innerText).toContain('slice 1');
  expect(hover(el, 20, 50).innerText).toContain('slice 2');
  expect(hover(el, 50, 50).innerText).not.toContain('slice');
  expect(hover(el, 2, 2).innerText).not.toContain('slice');
  expect(chart.hit(90, 50, 20)!.row).toBe(1);
  expect(chart.hit(50, 5, 20)!.row).toBe(0);

  const first = chart.hit(70, 30, 20)!;
  const [x, y] = [chart.xPx(first.x), chart.yPx(first.y)];
  expect(x).toBeCloseTo(50 + Math.SQRT1_2 * 35);
  expect(y).toBeCloseTo(50 - Math.SQRT1_2 * 35);
});

test('the legend lists the slices and pointing at one picks it out, also after new values', () => {
  const el = host();
  const slices = (values: number[]) => arcs({ values, colors: [RED, BLUE], labels: ['one', 'two'] });
  const chart = plot(el, {
    ...pie,
    width: 300,
    height: 320,
    dim: 0.2,
    marks: [slices([1, 1])],
    use: [legend()],
  });
  const items = () => [...el.querySelectorAll('span')].filter(s => s.children.length);
  expect(items().map(s => s.textContent)).toEqual(['one', 'two']);

  const canvas = el.querySelector('canvas')!;
  const middle = (canvas.height / devicePixelRatio + 24) / 2;
  items()[1]!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(pixel(el, 80, middle)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 220, middle)[3]).toBeLessThan(100);

  el.firstElementChild!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse' }));
  chart.update({ marks: [slices([3, 1])] });
  items()[0]!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(pixel(el, 220, middle)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 80, 60)[3]).toBeLessThan(100);
});

test('the tooltip names and colours the slice that was hit', () => {
  const el = host();
  plot(el, {
    ...pie,
    marks: [arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['right', 'left'] })],
    use: [tooltip({ mode: 'nearest', text: label => label })],
  });
  expect(hover(el, 25, 50).innerText).toContain('left');
  expect(swatchOf(tipRow(el, 'left'))!.style.backgroundColor).toBe('rgb(0, 0, 255)');
});

test.each(['none', 'scale(0.5)'])(
  'a tooltip wider than half the chart stays inside it wherever the pointer is, transform %s',
  transform => {
    const el = host();
    el.style.transform = transform;
    el.style.transformOrigin = '0 0';
    const scale = transform === 'none' ? 1 : 0.5;
    const text = (x: number) => `a tooltip of twenty at ${x}`;
    const at = [0.1, 4.5, 5.5, 9.9];
    plot(el, {
      ...frame,
      width: 200,
      marks: [dots({ x: at, y: at.map(() => 0.5), r: at.map(() => 3), color: RED, label: 'A' })],
      use: [tooltip({ mode: 'nearest', text: (_, x) => text(x) })],
    });
    for (const x of at) {
      const root = hover(el, x * 20 * scale, 50 * scale);
      const box = root.getBoundingClientRect();
      const tip = tipRow(el, text(x))!.parentElement!.getBoundingClientRect();
      expect(tip.width).toBeGreaterThan(box.width / 2);
      expect(tip.width).toBeLessThan(box.width);
      expect(tip.left).toBeGreaterThanOrEqual(box.left);
      expect(tip.right).toBeLessThanOrEqual(box.right);
    }
  },
);

test.each([
  ['beside the point', 50, 30, 20, 10, 62, 42],
  ['exactly at both middles', 100, 50, 20, 10, 112, 62],
  ['just past both middles', 100.5, 50.5, 20, 10, 68.5, 28.5],
  ['at the left edge', 0, 30, 20, 10, 12, 42],
  ['at the right edge', 200, 30, 20, 10, 168, 42],
  ['at the top edge', 50, 0, 20, 10, 62, 12],
  ['at the bottom edge', 50, 100, 20, 10, 62, 78],
  ['in the top left corner', 0, 0, 20, 10, 12, 12],
  ['in the top right corner', 200, 0, 20, 10, 168, 12],
  ['in the bottom left corner', 0, 100, 20, 10, 12, 78],
  ['in the bottom right corner', 200, 100, 20, 10, 168, 78],
  ['past the top left', -40, -40, 20, 10, 0, 0],
  ['past the bottom right', 240, 140, 20, 10, 180, 90],
  ['too long to fit on its own side, right of the point', 90, 30, 120, 10, 80, 42],
  ['too long to fit on its own side, left of the point', 110, 30, 120, 10, 0, 42],
  ['as large as the bounds', 50, 70, 200, 100, 0, 0],
  ['wider than the bounds', 150, 30, 300, 10, 0, 42],
  ['higher than the bounds', 50, 70, 20, 150, 62, 0],
  ['larger both ways', 50, 30, 300, 150, 0, 0],
  ['of a fractional size', 180.25, 80.5, 33.3, 17.7, 134.95, 50.8],
  ['of no size', 50, 30, 0, 0, 62, 42],
])('place() of a box %s', (_, px, py, w, h, left, top) => {
  const at = place(px, py, w, h, { width: 200, height: 100 });
  expect(at).toEqual({ left: expect.closeTo(left, 9), top: expect.closeTo(top, 9) });
});

test('place() in bounds of no size puts the box at 0', () => {
  expect(place(0, 0, 20, 10, { width: 0, height: 0 })).toEqual({ left: 0, top: 0 });
});

/** A box w by h under a transform, in a box of these bounds. */
const carded = (transform: string, w: number, h: number, bounds = { width: 200, height: 100 }) => {
  const room = document.body.appendChild(document.createElement('div'));
  room.style.cssText = `position:relative;width:${bounds.width}px;height:${bounds.height}px`;
  const card = room.appendChild(document.createElement('div'));
  card.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px`;
  card.style.transform = transform;
  expect(card.style.transform).not.toBe('');
  const at = () => {
    const [r, c] = [room.getBoundingClientRect(), card.getBoundingClientRect()];
    return [c.left - r.left, c.top - r.top];
  };
  return { room, card, at };
};
const corner = (...want: number[]) => want.map(v => expect.closeTo(v, 1));

test.each([
  ['in the upper left', 50, 30, 20, 10],
  ['in the upper right', 150, 30, 20, 10],
  ['in the lower left', 50, 80, 20, 10],
  ['in the lower right', 150, 80, 20, 10],
  ['at both middles', 100, 50, 20, 10],
  ['just past both middles', 100.5, 50.5, 20, 10],
  ['at the near corner', 0, 0, 20, 10],
  ['at the far corner', 200, 100, 20, 10],
  ['past the near corner', -40, -40, 20, 10],
  ['past the far corner', 240, 140, 20, 10],
  ['of a card wider than the chart', 150, 30, 300, 10],
  ['of a card higher than the chart', 50, 70, 20, 150],
  ['of a card larger both ways', 150, 70, 300, 150],
  ['at a fraction of a pixel', 60.25, 30.1, 33.5, 17.5],
  ['with no y', 50, NaN, 20, 10],
  ['with no x', NaN, 30, 20, 10],
  ['at no finite place', Infinity, -Infinity, 20, 10],
])('beside() puts a card where place() does for a point %s', (_, px, py, w, h) => {
  const bounds = { width: 200, height: 100 };
  const [x, y] = [px, py].map(p => (Number.isFinite(p) ? p : 0)) as [number, number];
  const { left, top } = place(x, y, w, h, bounds);
  expect(carded(beside(px, py, bounds), w, h).at()).toEqual(corner(left, top));
});

test.each([
  ['in the upper left', 50, 30, 20, 10, 40, 42],
  ['in the upper right', 150, 30, 20, 10, 140, 42],
  ['in the lower left', 50, 80, 20, 10, 40, 58],
  ['in the lower right', 150, 80, 20, 10, 140, 58],
  ['at both middles', 100, 50, 20, 10, 90, 62],
  ['just past both middles', 100.5, 50.5, 20, 10, 90.5, 28.5],
  ['at the near corner', 0, 0, 20, 10, 0, 12],
  ['at the far corner', 200, 100, 20, 10, 180, 78],
  ['past the near corner', -40, -40, 20, 10, 0, 0],
  ['past the far corner', 240, 140, 20, 10, 180, 90],
  ['of a card wider than the chart', 150, 30, 300, 10, 0, 42],
  ['of a card higher than the chart', 50, 70, 20, 150, 40, 0],
  ['of a card larger both ways', 150, 70, 300, 150, 0, 0],
  ['of a card higher than the room over it', 50, 60, 20, 70, 40, 0],
  ['of a card higher than the room under it', 50, 45, 20, 70, 40, 30],
  ['at a fraction of a pixel', 60.25, 30.1, 33.5, 17.5, 43.5, 42.1],
  ['with no y', 50, NaN, 20, 10, 40, 12],
  ['with no x', NaN, 30, 20, 10, 0, 42],
  ['at no finite place', -Infinity, Infinity, 20, 10, 0, 12],
])('above() centres a card over a point %s, or under it in the upper half', (_, px, py, w, h, left, top) => {
  expect(carded(above(px, py, { width: 200, height: 100 }), w, h).at()).toEqual(corner(left, top));
});

test('beside() gives the transform the built-in tooltip had on 0.21.0, and above() one of the same form', () => {
  const bounds = { width: 200, height: 100 };
  expect([
    beside(50, 30, bounds),
    beside(100.5, 50.5, bounds),
    beside(100, 50, bounds),
    beside(-40, 140, bounds),
    beside(60.25, 30.1, bounds),
    beside(50, NaN, bounds),
    above(50, 30, bounds),
    above(100.5, 50.5, bounds),
    above(NaN, NaN, bounds),
  ]).toEqual([
    'translate(clamp(0px, 62px, 200px - 100%), clamp(0px, 42px, 100px - 100%))',
    'translate(clamp(0px, 88.5px - 100%, 200px - 100%), clamp(0px, 38.5px - 100%, 100px - 100%))',
    'translate(clamp(0px, 112px, 200px - 100%), clamp(0px, 62px, 100px - 100%))',
    'translate(clamp(0px, -28px, 200px - 100%), clamp(0px, 128px - 100%, 100px - 100%))',
    'translate(clamp(0px, 72.25px, 200px - 100%), clamp(0px, 42.1px, 100px - 100%))',
    'translate(clamp(0px, 62px, 200px - 100%), clamp(0px, 12px, 100px - 100%))',
    'translate(clamp(0px, 50px - 50%, 200px - 100%), clamp(0px, 42px, 100px - 100%))',
    'translate(clamp(0px, 100.5px - 50%, 200px - 100%), clamp(0px, 38.5px - 100%, 100px - 100%))',
    'translate(clamp(0px, 0px - 50%, 200px - 100%), clamp(0px, 12px, 100px - 100%))',
  ]);
});

test.each([
  ['beside', beside, [62, 42], [118, 58], [88, 28]],
  ['above', above, [40, 42], [140, 58], [125, 28]],
] as const)(
  '%s() puts a card at 0 in a chart of no size, and keeps one placed as it grows, in rtl and under a scale',
  (_, by, start, end, grown) => {
    const none = { width: 0, height: 0 };
    for (const p of [0, 30]) expect(carded(by(p, p, none), 20, 10, none).at()).toEqual(corner(0, 0));
    const bounds = { width: 200, height: 100 };
    const { room, card, at } = carded(by(150, 80, bounds), 20, 10);
    expect(at()).toEqual(corner(...end));
    Object.assign(card.style, { width: '50px', height: '40px' });
    expect(at()).toEqual(corner(...grown));
    room.style.transform = 'scale(0.5)';
    expect(at()).toEqual(corner(...grown.map(v => v / 2)));
    const rtl = carded(by(50, 30, bounds), 20, 10);
    rtl.room.dir = 'rtl';
    expect(rtl.at()).toEqual(corner(...start));
  },
);

/** The transform as the browser writes it back. */
const asCss = (transform: string) => {
  const probe = document.createElement('div');
  probe.style.transform = transform;
  return probe.style.transform;
};

test("the built-in tooltip's transform is the one of 0.21.0, on plot(), beside a loupe with no room and on an easy chart", () => {
  const sized = { ...frame, width: 200 };
  const marks = [dots({ x: [2, 8], y: [0.7, 0.2], r: [3, 3], color: RED, label: 'A' })];
  const tip = tooltip({ mode: 'nearest', text: label => label });
  const alone = host();
  plot(alone, { ...sized, marks, use: [tip] });
  const beyond = host();
  plot(beyond, { ...sized, marks, use: [tip, loupe({ mode: 'nearest', size: [700, 500] })] });
  const easy = host();
  scatterChart(easy, {
    data: [
      { x: 2, y: 0.7 },
      { x: 8, y: 0.2 },
    ],
    x: 'x',
    y: 'y',
    width: 200,
    height: 100,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    xAxis: { domain: [0, 10] },
    yAxis: { domain: [0, 1] },
    animate: false,
  });
  for (const [el, at] of [
    [alone, () => tipBoxOf(alone)!],
    [beyond, () => tipBoxOf(beyond)!.parentElement!],
    [easy, () => tipBoxOf(easy)!],
  ] as const) {
    hover(el, 40, 30);
    expect(shows(tipBoxOf(el))).toBe(true);
    expect(at().style.transform).toBe(
      asCss('translate(clamp(0px, 52px, 200px - 100%), clamp(0px, 42px, 100px - 100%))'),
    );
    hover(el, 160, 80);
    expect(at().style.transform).toBe(
      asCss('translate(clamp(0px, 148px - 100%, 200px - 100%), clamp(0px, 68px - 100%, 100px - 100%))'),
    );
  }
  expect(shows(loupeOf(beyond))).toBe(false);
});

test.each([NaN, Infinity])(
  'a tooltip whose snap gives %s stays where it was, alone and beside a loupe with no room, as on 0.21.0',
  bad => {
    for (const use of [[], [loupe({ size: [700, 500] })]]) {
      let wrong = true;
      const el = host();
      plot(el, {
        ...frame,
        width: 200,
        marks: [line({ x: [0, 10], y: [0, 1], color: RED, label: 'A' })],
        use: [tooltip({ mode: 'x', title: String, value: String, snap: v => (wrong ? bad : v) }), ...use],
      });
      const placed = () => {
        const tip = tipBoxOf(el)!;
        expect(shows(tip)).toBe(true);
        return (use.length ? tip.parentElement! : tip).style.transform;
      };
      hover(el, 50, 50);
      expect(placed()).toBe('');
      wrong = false;
      hover(el, 60, 50);
      const good = asCss('translate(clamp(0px, 72px, 200px - 100%), clamp(0px, 12px, 100px - 100%))');
      expect(placed()).toBe(good);
      wrong = true;
      hover(el, 150, 50);
      expect(placed()).toBe(good);
    }
  },
);

test('the built-in tooltip stands where place() puts a box of its size', () => {
  const el = host();
  const layouts: Layout[] = [];
  const at = [0.1, 2, 5, 5.5, 9.9];
  const ys = [0.95, 0.6, 0.5, 0.4, 0.05];
  plot(el, {
    ...frame,
    width: 200,
    marks: [dots({ x: at, y: ys, r: at.map(() => 3), color: RED, label: 'A' })],
    use: [
      tooltip({ mode: 'nearest', text: (_, x) => `tip at ${x}` }),
      onLayoutOf(layout => layouts.push(layout)),
    ],
  });
  for (const [i, x] of at.entries()) {
    const [px, py] = [x * 20, (1 - ys[i]!) * 100];
    const box = hover(el, px, py).getBoundingClientRect();
    const tip = tipRow(el, `tip at ${x}`)!.parentElement!.getBoundingClientRect();
    const { left, top } = place(px, py, tip.width, tip.height, layouts.at(-1)!);
    expect(tip.left - box.left).toBeCloseTo(left, 1);
    expect(tip.top - box.top).toBeCloseTo(top, 1);
  }
});

test('a tooltip with text wider than the chart wraps inside it at either edge, even under nowrap', () => {
  const el = host();
  el.style.whiteSpace = 'nowrap';
  const text = 'a tooltip whose text is far wider than this narrow chart';
  plot(el, {
    ...frame,
    marks: [dots({ x: [0.1, 9.9], y: [0.5, 0.5], r: [3, 3], color: RED, label: 'A' })],
    use: [tooltip({ mode: 'nearest', text: () => text })],
  });
  for (const px of [1, 99]) {
    const box = hover(el, px, 50).getBoundingClientRect();
    const row = tipRow(el, text)!;
    const tip = row.parentElement!.getBoundingClientRect();
    expect(tip.left).toBeGreaterThanOrEqual(box.left);
    expect(tip.right).toBeLessThanOrEqual(box.right);
    expect(tip.top).toBeGreaterThanOrEqual(box.top);
    expect(tip.bottom).toBeLessThanOrEqual(box.bottom);
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  }
});

test('a tooltip taller than the chart is cut off at its bottom', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: Array.from({ length: 12 }, (_, i) =>
      line({ x: [0, 10], y: [i / 12, i / 12], color: RED, label: `series ${i}` }),
    ),
    use: [tooltip({ mode: 'x', title: x => `x=${x.toFixed(0)}`, value: y => y.toFixed(1) })],
  });
  const box = hover(el, 50, 50).getBoundingClientRect();
  const tip = textOf(el, 'x=5').parentElement!.getBoundingClientRect();
  expect(tip.top).toBeGreaterThanOrEqual(box.top);
  expect(tip.bottom).toBeLessThanOrEqual(box.bottom);
});

test('the x tooltip samples each line at its own x, and gives a dash where a line has no sample', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      line({ x: [0, 10], y: [0, 1], color: RED, label: 'A' }),
      line({ x: [2, 3, 6], y: [1, 0.9, 0.1], color: RED, label: 'B' }),
    ],
    use: [tooltip({ mode: 'x', title: () => 'at', value: y => y.toFixed(1) })],
  });
  hover(el, 40, 50);
  expect(tipLines(el)).toContain('A: 0.4');
  expect(tipLines(el)).toContain('B: 0.6');
  for (const px of [10, 80]) {
    hover(el, px, 50);
    expect(tipLines(el)).toContain(`A: ${(px / 100).toFixed(1)}`);
    expect(tipLines(el)).toContain('B: –');
  }
});

test('two points at the same place give one tooltip, the one drawn on top', () => {
  const at = (label: string, color: string) => dots({ x: [5], y: [0.5], r: [3], color, label });
  for (const [below, above] of [
    [at('A', RED), at('B', BLUE)],
    [at('B', BLUE), at('A', RED)],
  ]) {
    const el = host();
    plot(el, {
      ...frame,
      marks: [below!, above!],
      use: [tooltip({ mode: 'nearest', text: label => label })],
    });
    hover(el, 50, 50);
    expect(el.querySelectorAll('canvas')).toHaveLength(1);
    expect(tipOf(el)()).toBe(true);
    expect(tipLines(el)).toEqual([above!.label]);
    expect(swatchOf(tipRow(el, above!.label!))!.style.backgroundColor).toBe(
      above!.color === RED ? 'rgb(255, 0, 0)' : 'rgb(0, 0, 255)',
    );
  }
});

test('a heatmap squeezed to a fraction of a pixel a cell still shows its peak', () => {
  const el = host();
  plot(el, {
    ...frame,
    y: { domain: [0, 1], label: '' },
    marks: [
      heatmap({
        values: [0, 1, 0, 0],
        columns: 4,
        x: [0, 0.22 / devicePixelRatio],
        y: [0, 1],
        color: sequential({ stops: ['#000000', '#ff0000'] }),
      }),
    ],
  });
  const reds = [0, 1, 2].map(px => pixel(el, px / devicePixelRatio, 55)[0]!);
  expect(Math.max(...reds)).toBe(255);
});

test('a colour domain of the smallest possible width still spans the colours', () => {
  const el = host();
  const auto = { domain: 'data' as const, label: '' };
  plot(el, {
    ...frame,
    x: auto,
    y: auto,
    marks: [
      heatmap({
        values: [0, Number.MIN_VALUE],
        columns: 2,
        color: sequential({ stops: ['#ff0000', '#0000ff'] }),
      }),
    ],
  });
  expect(pixel(el, 25, 55)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 75, 55)).toEqual([0, 0, 255, 255]);
});

test('slices of enormous values still share the pie, and labels beyond the slices are dropped', () => {
  const el = host();
  const mark = arcs({ values: [1e308, 1e308], colors: [RED, BLUE], labels: ['a', 'b', 'c'] });
  plot(el, { ...pie, marks: [mark] });
  expect(pixel(el, 75, 50)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 25, 50)).toEqual([0, 0, 255, 255]);
  expect(mark.entries).toHaveLength(2);
});

test('pointing at a slice in the legend picks it out among other series too', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...pie,
    width: 300,
    height: 324,
    dim: 0.2,
    marks: [
      bar({ x1: [0.4], x2: [0.6], y1: [0.4], y2: [0.6], color: GREEN, label: 'core' }),
      arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['right', 'left'], group: '0/0', inner: 0.5 }),
      line({ x: [0, 1], y: [0.02, 0.02], color: GREEN, label: 'other', group: '1/0' }),
    ],
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  const items = [...el.querySelectorAll('span')].filter(s => s.children.length);
  expect(items.map(s => s.textContent)).toEqual(['core', 'right', 'left', 'other']);
  const y = chart.yPx(0.5);
  const [right, left, centre] = [chart.xPx(0.9), chart.xPx(0.1), chart.xPx(0.5)];

  items[1]!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(pixel(el, right, y)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, left, y)[3]).toBeLessThan(100);
  expect(pixel(el, centre, y)[3]).toBeLessThan(100);

  items[0]!.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  expect(pixel(el, centre, y)).toEqual([0, 255, 0, 255]);
  expect(pixel(el, right, y)[3]).toBeLessThan(100);
});

test('a pie is revealed by a sweep from twelve round the clock', () => {
  fakeClock();
  const el = host();
  plot(el, { ...pie, marks: [arcs({ values: [1], colors: [RED] })], use: [animate({ duration: 600 })] });
  expect(pixel(el, 70, 30)[3]).toBe(0);
  vi.advanceTimersByTime(150);
  expect(pixel(el, 70, 30)).toEqual(RED_PIXEL);
  expect(pixel(el, 30, 70)[3]).toBe(0);
  expect(pixel(el, 30, 30)[3]).toBe(0);
  vi.advanceTimersByTime(600);
  expect(pixel(el, 30, 30)).toEqual(RED_PIXEL);
});

test('the WebGL layer dims with the rest when a slice is picked out, and is swept in a frame without axes', () => {
  fakeClock();
  const el = host();
  const n = 30_000;
  const centre = dots({
    x: new Float64Array(n).fill(0.5),
    y: new Float64Array(n).fill(0.5),
    r: new Float64Array(n).fill(4),
    color: GREEN,
    label: 'cloud',
  });
  let chart!: Internals;
  plot(el, {
    ...pie,
    width: 300,
    height: 324,
    dim: 0.2,
    marks: [
      arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['right', 'left'], group: 'pie', inner: 0.5 }),
      centre,
    ],
    use: [legend(), animate({ duration: 400 }), c => ((chart = c), { destroy() {} })],
  });
  const layer = el.querySelectorAll('canvas')[1]!;
  expect(layer.style.clipPath).toContain('polygon');
  vi.advanceTimersByTime(100);
  expect(layer.style.clipPath).toContain('polygon');
  vi.advanceTimersByTime(400);
  expect(layer.style.clipPath).toBe('inset(20px 0px 0px)');

  const [x, y] = [chart.xPx(0.5), chart.yPx(0.5)];
  expect(pixel(el, x, y, 1)).toEqual([0, 255, 0, 255]);
  const right = [...el.querySelectorAll('span')].find(s => s.textContent === 'right')!;
  right.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
  vi.advanceTimersByTime(200);
  expect(pixel(el, x, y, 1)[3]).toBeLessThan(100);
});

test('the sweep over the WebGL layer takes in each corner of a wide plot as it passes it', () => {
  const el = host();
  const n = 30_000;
  let chart!: Internals;
  plot(el, {
    ...pie,
    width: 1000,
    marks: [
      dots({
        x: new Float64Array(n).fill(0.5),
        y: new Float64Array(n).fill(0.5),
        r: new Float64Array(n).fill(2),
        color: RED,
      }),
    ],
    use: [c => ((chart = c), { destroy() {} })],
  });
  const layer = el.querySelectorAll('canvas')[1]!;
  const points = () => (layer.style.clipPath.match(/-?[\d.e-]+px/g) ?? []).map(parseFloat).map(Math.round);
  chart.reveal(0.25);
  expect(points()).toEqual([500, 50, 500, 0, 1000, 0, 1000, 50]);
  chart.reveal(0.6);
  expect(points()).toEqual([500, 50, 500, 0, 1000, 0, 1000, 100, 464, 100]);
  chart.reveal(1);
  expect(layer.style.clipPath).toBe('inset(0px)');
});
const leadersOf = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(d => d.style.transform.startsWith('rotate'));
// A leader's two ends, and a label's box, in CSS pixels.
const endsOf = (d: HTMLElement) => {
  const [l, t, w] = [d.style.left, d.style.top, d.style.width].map(parseFloat) as [number, number, number];
  const a = parseFloat(d.style.transform.slice('rotate('.length));
  const [dx, dy] = [(Math.cos(a) * w) / 2, (Math.sin(a) * w) / 2];
  return [l + w / 2 - dx, t - dy, l + w / 2 + dx, t + dy] as const;
};
const textBox = (d: HTMLElement) => {
  const [l, t, w, h] = [d.style.left, d.style.top, d.style.width, d.style.lineHeight].map(
    parseFloat,
  ) as number[];
  return { l: l!, t: t!, r: l! + w!, b: t! + h! };
};
const labelNamed = (el: HTMLElement, text: string) => labelsOf(el).find(d => d.textContent === text)!;

test('slices carry their share where it fits, and outside where it does not', () => {
  const el = host();
  plot(el, {
    ...pie,
    width: 300,
    height: 300,
    marks: [arcs({ values: [70, 28, 2], colors: [RED, BLUE, GREEN], text: true })],
  });
  const labels = labelsOf(el);
  expect(labels.map(d => d.textContent)).toEqual(['70%', '28%', '2%']);
  expect(leadersOf(el)).toHaveLength(1);
  const big = labels[0]!;
  expect(big.style.color).toBe('rgb(255, 255, 255)');
  expect(parseFloat(big.style.left) + parseFloat(big.style.width) / 2).toBeGreaterThan(150);

  const own = host();
  plot(own, {
    ...pie,
    width: 300,
    height: 300,
    marks: [
      arcs({
        values: [1, 1],
        colors: [RED, BLUE],
        text: row => ['left', 'a far longer name than fits in here at all'][1 - row]!,
      }),
    ],
  });
  expect(labelsOf(own).map(d => d.textContent)).toEqual(['left']);
});

test("a mark's labels are placed in CSS pixels whatever the density, dropped where they collide or leave the chart, and follow updates", () => {
  const noted = (labels: { x: number; y: number; text: string; priority?: number }[]): Mark => ({
    type: 'noted',
    color: RED,
    options: { labels },
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: ({ dpr }) => ({
      paint() {},
      labels: labels.map(l => ({ ...l, x: l.x * dpr, y: l.y * dpr })),
      annotate,
    }),
  });
  const el = host();
  const chart = plot(el, {
    ...frame,
    width: 300,
    marks: [
      noted([
        { x: 100, y: 50, text: 'first' },
        { x: 110, y: 52, text: 'second', priority: 1 },
        { x: 295, y: 50, text: 'off the edge' },
        { x: 200, y: 20, text: 'third' },
      ]),
    ],
  });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['second', 'third']);
  const left = () => labelsOf(el).map(d => d.style.left);
  const before = left();

  const was = devicePixelRatio;
  let changed!: () => void;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    () =>
      ({
        addEventListener: (_: string, f: () => void) => void (changed = f),
        removeEventListener() {},
      }) as never,
  );
  const dense = host();
  plot(dense, { ...frame, width: 300, marks: [noted([{ x: 200, y: 20, text: 'third' }])] });
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: was * 2, configurable: true });
    changed();
    expect(labelsOf(dense).map(d => d.style.left)).toEqual([before[1]]);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }

  chart.update({ marks: [noted([{ x: 100, y: 50, text: 'only' }])] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['only']);
  chart.update({ marks: [] });
  expect(labelsOf(el)).toHaveLength(0);
});

test('a label appears when the reveal has uncovered all of it, as the pixel under it does', () => {
  fakeClock();
  const el = host();
  const noted: Mark = {
    type: 'noted',
    color: RED,
    options: {},
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    prepare: ({ ctx, dpr }) => ({
      paint() {
        ctx.fillStyle = RED;
        ctx.fillRect(140 * dpr, 40 * dpr, 20 * dpr, 20 * dpr);
      },
      labels: [{ x: 150 * dpr, y: 50 * dpr, text: 'here' }],
      annotate,
    }),
  };
  const chart = plot(el, { ...frame, width: 300, marks: [noted], use: [animate({ duration: 600 })] });
  const label = labelsOf(el)[0]!;
  expect(label.style.visibility).toBe('hidden');
  vi.advanceTimersByTime(60);
  expect(pixel(el, 150, 45)[3]).toBe(0);
  expect(label.style.visibility).toBe('hidden');
  chart.update({});
  expect(label.style.visibility).toBe('hidden');
  vi.advanceTimersByTime(600);
  expect(pixel(el, 150, 45)).toEqual(RED_PIXEL);
  expect(label.style.visibility).toBe('');
});

test('a chart drawn part revealed is uncovered the same way on the canvas as for its labels', () => {
  const el = host();
  plot(el, {
    ...blank,
    marks: [
      labelled(
        [
          { x: 50, y: 20, text: 'top' },
          { x: 50, y: 80, text: 'low' },
        ],
        { reveal: 'down' },
      ),
    ],
    use: [chart => (chart.onPaint(draw => draw(0.5)), { destroy() {} })],
  });
  expect(pixel(el, 80, 25)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 20, 75)[3]).toBe(0);
  expect(labelsOf(el).map(d => [d.textContent, d.style.visibility])).toEqual([
    ['top', ''],
    ['low', 'hidden'],
  ]);
});

test('a label waits for the last wedge of a sweep to pass, and one at the edge of the plot is not kept waiting', () => {
  let chart!: Internals;
  const capture = (c: Internals) => ((chart = c), { destroy() {} });
  const round = host();
  plot(round, { ...pie, marks: [labelled([{ x: 50, y: 30, text: 'wide' }])], use: [capture] });
  chart.reveal(0.98);
  expect(labelsOf(round)[0]!.style.visibility).toBe('hidden');
  chart.reveal(1);
  expect(labelsOf(round)[0]!.style.visibility).toBe('');

  const across = host();
  plot(across, { ...blank, marks: [labelled([{ x: 20, y: 92, text: 'ab' }])], use: [capture] });
  chart.reveal(0.5);
  expect(labelsOf(across)[0]!.style.visibility).toBe('');
  chart.reveal(0.2);
  expect(labelsOf(across)[0]!.style.visibility).toBe('hidden');
});

test('a ring too thin to hold its label writes it outside', () => {
  const el = host();
  let layout!: Layout;
  plot(el, {
    ...pie,
    width: 300,
    height: 300,
    marks: [arcs({ values: [1], colors: [RED], inner: 0.99, text: true })],
    use: [onLayoutOf(l => (layout = l))],
  });
  const [thin] = labelsOf(el);
  expect(thin!.textContent).toBe('100%');
  expect(textBox(thin!).r).toBeLessThan(layout.cx! - layout.r!);
  const thick = host();
  plot(thick, {
    ...pie,
    width: 300,
    height: 300,
    marks: [arcs({ values: [1], colors: [RED], inner: 0.5, text: true })],
  });
  expect(labelsOf(thick).map(d => d.textContent)).toEqual(['100%']);
});

const circleOf = (l: Layout) => [l.cx!, l.cy!, l.r!] as const;
const laidPie = (mark: Mark, o: Partial<Options> = {}) => {
  const el = uiHost();
  let layout!: Layout;
  let chart!: Internals;
  const ref = plot(el, {
    ...pie,
    width: 300,
    height: 300,
    marks: [mark],
    use: [onLayoutOf(l => (layout = l)), c => ((chart = c), { destroy() {} })],
    ...o,
  });
  return { el, ref, chart, circle: () => circleOf(layout), layout: () => layout };
};

test('a share with no room is written outside its slice on its side, at the end of a leader from the rim', () => {
  const { el, circle } = laidPie(arcs({ values: [2, 96, 2], colors: [RED, BLUE, GREEN], text: true }));
  const [cx, cy, r] = circle();
  expect(r).toBeLessThan(150);
  const [big, right, left] = labelsOf(el);
  expect([big, right, left].map(d => d!.textContent)).toEqual(['96%', '2%', '2%']);
  const inside = textBox(big!);
  expect(Math.hypot((inside.l + inside.r) / 2 - cx, (inside.t + inside.b) / 2 - cy)).toBeLessThan(r);
  expect(textBox(right!).l).toBeGreaterThan(cx + r);
  expect(textBox(left!).r).toBeLessThan(cx - r);
  const leaders = leadersOf(el).map(endsOf);
  expect(leaders).toHaveLength(2);
  for (const [[x1, y1, x2, y2], label] of [
    [leaders[0]!, textBox(right!)],
    [leaders[1]!, textBox(left!)],
  ] as const) {
    expect(Math.hypot(x1 - cx, y1 - cy)).toBeCloseTo(r, 0);
    expect(y1).toBeLessThan(cy);
    expect(y2).toBeCloseTo((label.t + label.b) / 2, 0);
    expect(Math.min(Math.abs(x2 - label.l), Math.abs(x2 - label.r))).toBeLessThan(5);
  }
});

test('thin neighbours written outside stack on their side in slice order, none over another', () => {
  for (const [values, rows, side] of [
    [[1, 1, 1, 1, 96], [0, 1, 2, 3], 1],
    [[96, 1, 1, 1, 1], [4, 3, 2, 1], -1],
  ] as const) {
    const { el, circle } = laidPie(
      arcs({ values: [...values], colors: [RED, BLUE], text: row => `s${row}` }),
    );
    const [cx, , r] = circle();
    const boxes = rows.map(row => textBox(labelNamed(el, `s${row}`)));
    for (const [i, b] of boxes.entries()) {
      expect(side > 0 ? b.l > cx + r : b.r < cx - r).toBe(true);
      // Style values are written to six significant digits, so labels that touch can read 1e-5 px apart either way.
      if (i) expect(b.t).toBeGreaterThanOrEqual(boxes[i - 1]!.b - 0.001);
    }
    expect(leaderRuns(el)).toHaveLength(4);
  }
});

test('a label packed far from its slice leaves the rim level first, so no leader crosses the circle', () => {
  const names = 'abcdefghijk'.split('');
  const small: number[] = Array(10).fill(1);
  for (const values of [
    [...small, 90],
    [90, ...small],
  ]) {
    const { el, circle } = laidPie(arcs({ values, colors: [RED, BLUE], labels: names, outside: true }), {
      width: 320,
      height: 200,
    });
    const [cx, cy, r] = circle();
    const leaders = leadersOf(el).map(endsOf);
    const shown = names.filter(n => labelsOf(el).some(d => d.textContent === n));
    expect(shown.length).toBeGreaterThan(4);
    for (const [x1, y1, x2, y2] of leaders) {
      const [dx, dy] = [x2 - x1, y2 - y1];
      const u = Math.min(1, Math.max(0, ((cx - x1) * dx + (cy - y1) * dy) / (dx * dx + dy * dy)));
      expect(Math.hypot(x1 + u * dx - cx, y1 + u * dy - cy)).toBeGreaterThan(r - 0.5);
    }
    expect(leaderRuns(el)).toHaveLength(shown.length);
    expect(leaders.length).toBeGreaterThan(shown.length);
  }
});

test('arcs({ outside }) writes every name outside, a 50/50 pie too, the shares staying inside or dropped', () => {
  const { el, circle } = laidPie(
    arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['Yes', 'No'], text: true, outside: true }),
  );
  const [cx, cy, r] = circle();
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['50%', '50%', 'Yes', 'No']);
  for (const share of labelsOf(el).slice(0, 2)) {
    const b = textBox(share);
    expect(Math.hypot((b.l + b.r) / 2 - cx, (b.t + b.b) / 2 - cy)).toBeLessThan(r);
  }
  expect(textBox(labelNamed(el, 'Yes')).l).toBeGreaterThan(cx + r);
  expect(textBox(labelNamed(el, 'No')).r).toBeLessThan(cx - r);
  expect(leadersOf(el)).toHaveLength(2);

  const thin = laidPie(
    arcs({ values: [99, 1], colors: [RED, BLUE], labels: ['a', 'b'], text: true, outside: true }),
  );
  expect(labelsOf(thin.el).map(d => d.textContent)).toEqual(['99%', 'a', 'b']);
  expect(leadersOf(thin.el)).toHaveLength(2);
});

test('a label outside that leaves the chart is dropped with its leader, and the margin given is kept', () => {
  const margin = { top: -150, right: 0, bottom: 0, left: 0 };
  const { el, layout } = laidPie(
    arcs({ values: [1, 98, 1], colors: [RED, BLUE], labels: ['first', 'most', 'last'], outside: true }),
    { margin },
  );
  expect(layout().margin).toEqual(margin);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['most']);
  const [leader] = leaderRuns(el);
  expect(leaderRuns(el)).toHaveLength(1);
  expect(endsOf(leader!.at(-1)!)[3]).toBeCloseTo(
    (textBox(labelNamed(el, 'most')).t + textBox(labelNamed(el, 'most')).b) / 2,
    0,
  );
});

test("a leader is in the theme's muted colour, not cut at the plot's edge, and stays whole through a focus", () => {
  const { el } = laidPie(
    arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['Yes', 'No'], outside: true }),
    { margin: { top: 40, right: 40, bottom: 40, left: 40 }, dim: 0.2 },
  );
  const [leader] = leadersOf(el);
  expect(getComputedStyle(leader!).borderTopColor).toBe('rgb(136, 136, 136)');
  expect(getComputedStyle(leader!.parentElement!).clipPath).toBe('none');
  hover(el, 200, 150);
  for (const d of leadersOf(el)) {
    expect(getComputedStyle(d).visibility).toBe('visible');
    expect(getComputedStyle(d.parentElement!).opacity).toBe('1');
  }
  expect(leadersOf(el)).toHaveLength(2);
});

test('a label outside wider than a third of the plot is dropped, and the circle keeps its size', () => {
  const long = 'a name far wider than a third of this plot';
  const { el, circle } = laidPie(
    arcs({ values: [2, 98], colors: [RED, BLUE], text: row => (row ? 'x' : long) }),
  );
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['x']);
  expect(leadersOf(el)).toHaveLength(0);
  expect(circle()).toEqual([150, 150, 150]);
});

test('a name outside up to a third of the plot wide is kept, the circle giving up its leader too', () => {
  const name = 'abcdefghijklmno';
  const { el, circle } = laidPie(
    arcs({ values: [1, 1], colors: [RED, BLUE], labels: [name, 'b'], outside: true }),
  );
  const [cx, , r] = circle();
  const box = textBox(labelNamed(el, name));
  expect(box.r - box.l).toBeGreaterThan(100 - 18);
  expect(box.r - box.l).toBeLessThanOrEqual(100);
  expect(leadersOf(el)).toHaveLength(2);
  expect(box.l).toBeGreaterThanOrEqual(cx + r + 15);
  expect(box.r).toBeLessThanOrEqual(300.5);
});

test.each(['a', 'ab', 'abc', 'abcd', 'abcdef', 'abcdefgh'])(
  'names %s outside a pie 100 px wide leave its circle at least two leaders across',
  name => {
    const { circle } = laidPie(
      arcs({ values: [1, 1], colors: [RED, BLUE], labels: [name, name], outside: true }),
      { width: 100, height: 100 },
    );
    expect(circle()[2]).toBeGreaterThanOrEqual(18);
  },
);

test('one name outside a pie 100 px wide is kept with its leader, the circle giving up only its own room', () => {
  const { el, circle } = laidPie(
    arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['abcd', ''], outside: true }),
    { width: 100, height: 100 },
  );
  const [cx, , r] = circle();
  const box = textBox(labelNamed(el, 'abcd'));
  expect(box.r - box.l).toBeGreaterThan(20);
  expect(leadersOf(el)).toHaveLength(1);
  expect(r).toBeGreaterThanOrEqual(18);
  expect(box.l).toBeGreaterThanOrEqual(cx + r + 15);
  expect(box.r).toBeLessThanOrEqual(100.5);

  const both = laidPie(
    arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['abcd', 'efgh'], outside: true }),
    { width: 100, height: 100 },
  );
  expect(labelsOf(both.el).map(d => d.textContent)).toEqual(['abcd']);
  expect(leadersOf(both.el)).toHaveLength(1);
});

test('a text callback is asked once per slice, so the string measured is the one written', () => {
  const asked: number[] = [];
  const { el } = laidPie(
    arcs({
      values: [1, 1],
      colors: [RED, BLUE],
      text: row => (asked.push(row), asked.length > 2 ? 'x'.repeat(400) : String(row)),
    }),
  );
  expect(asked).toEqual([0, 1]);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['0', '1']);
});

test("a donut's leaders start at its outer rim, and a slice coloured 'none' is named outside too", () => {
  const { el, circle } = laidPie(
    arcs({
      values: [1, 3],
      colors: ['none', BLUE],
      stroke: GREEN,
      labels: ['Yes', 'No'],
      inner: 0.6,
      outside: true,
    }),
  );
  const [cx, cy, r] = circle();
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['No', 'Yes']);
  for (const [x1, y1] of leadersOf(el).map(endsOf)) expect(Math.hypot(x1 - cx, y1 - cy)).toBeCloseTo(r, 0);
  expect(leadersOf(el)).toHaveLength(2);
});

test('one arcs() in two charts of different sizes gives each its own circle and leaders', () => {
  const mark = arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['Yes', 'No'], outside: true });
  const square = laidPie(mark);
  const wide = laidPie(mark, { width: 400, height: 200 });
  expect(square.circle()).not.toEqual(wide.circle());
  for (const { el, circle } of [square, wide]) {
    const [cx, cy, r] = circle();
    for (const [x1, y1] of leadersOf(el).map(endsOf)) expect(Math.hypot(x1 - cx, y1 - cy)).toBeCloseTo(r, 0);
  }
});

test('a pie under radial bars keeps its circle and writes nothing outside, and gets them back when alone', () => {
  const mark = arcs({ values: [2, 96, 2], colors: [RED, BLUE], text: true });
  const bars = radialBars({ values: [1], max: 1, colors: [GREEN], inner: 0.2 });
  const { el, ref, circle } = laidPie(mark, { marks: [mark, bars] });
  expect(circle()).toEqual([150, 150, 150]);
  expect(leadersOf(el)).toHaveLength(0);
  ref.update({ marks: [mark] });
  expect(circle()[2]).toBeLessThan(150);
  expect(leadersOf(el)).toHaveLength(2);
  ref.update({ marks: [mark, bars] });
  expect(circle()).toEqual([150, 150, 150]);
  expect(leadersOf(el)).toHaveLength(0);
  ref.update({ marks: [mark] });
  expect(circle()[2]).toBeLessThan(150);
});

test('hits and the layout are those of the circle drawn, at a fractional density with labels on one side', () => {
  const was = devicePixelRatio;
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: 1.5, configurable: true });
    const { el, chart, circle } = laidPie(
      arcs({ values: [1, 1, 1, 1, 96], colors: [RED], text: row => `s${row}` }),
    );
    const [cx, cy, r] = circle();
    expect(cx).toBeLessThan(150);
    expect(cy).toBe(150);
    const [x, y] = [Math.floor(cx), Math.floor(cy)];
    expect(pixel(el, Math.ceil(cx + r) - 3, y)).toEqual(RED_PIXEL);
    expect(pixel(el, Math.ceil(cx + r) + 1, y)[3]).toBe(0);
    expect(pixel(el, Math.floor(cx - r) + 2, y)).toEqual(RED_PIXEL);
    expect(pixel(el, Math.floor(cx - r) - 2, y)[3]).toBe(0);
    expect(pixel(el, x, Math.ceil(cy + r) + 1)[3]).toBe(0);
    expect(chart.hit(cx + r - 2, cy, 0)).toMatchObject({ row: 4 });
    expect(chart.hit(cx + r + 2, cy, 0)).toBeNull();
    expect(chart.hit(cx - r + 2, cy, 0)).toMatchObject({ row: 4 });
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
});

test('the entrance shows a leader with its label, and turns about the circle drawn up to its far side', () => {
  const { el, chart, circle } = laidPie(
    arcs({ values: [1, 3], colors: [RED, BLUE], labels: ['Yes', 'No'], outside: true }),
  );
  const [cx, cy] = circle();
  const label = textBox(labelNamed(el, 'Yes'));
  const leader = leadersOf(el).find(d => Math.abs(endsOf(d)[3] - (label.t + label.b) / 2) < 1)!;
  const [x1, y1, x2, y2] = endsOf(leader);
  const led = Math.max(turnAt(x1 - cx, y1 - cy), turnAt(x2 - cx, y2 - cy));
  const named = Math.max(
    ...[
      [label.l, label.t],
      [label.r, label.t],
      [label.r, label.b],
      [label.l, label.b],
    ].map(([x, y]) => turnAt(x! - cx, y! - cy)),
  );
  expect(named - led).toBeGreaterThan(0.01);
  chart.reveal((led + named) / 2);
  expect([leader.style.visibility, labelNamed(el, 'Yes').style.visibility]).toEqual(['hidden', 'hidden']);
  chart.reveal(named + 0.01);
  expect([leader.style.visibility, labelNamed(el, 'Yes').style.visibility]).toEqual(['', '']);
  expect(chart.revealed(0.5)[0]).toEqual([cx, cy]);
  chart.reveal(1);

  fakeClock();
  const drawn = uiHost();
  let layout!: Layout;
  plot(drawn, {
    ...pie,
    width: 300,
    height: 300,
    marks: [arcs({ values: [1, 1, 1, 1, 96], colors: [RED], text: row => `s${row}` })],
    use: [onLayoutOf(l => (layout = l)), animate({ duration: 600 })],
  });
  const [ox, oy, or] = circleOf(layout);
  const rim = (turn: number) =>
    [ox + Math.sin(turn * 2 * Math.PI) * (or - 6), oy - Math.cos(turn * 2 * Math.PI) * (or - 6)] as const;
  vi.advanceTimersByTime(150);
  expect(pixel(drawn, ...rim(0.5))).toEqual(RED_PIXEL);
  expect(pixel(drawn, ...rim(0.66))[3]).toBe(0);
  vi.advanceTimersByTime(250);
  expect(pixel(drawn, ...rim(0.92))).toEqual(RED_PIXEL);
  expect(pixel(drawn, ...rim(0.995))[3]).toBe(0);
});

test('the entrance shows a label that comes before its slice in the sweep only when the sweep reaches the slice', () => {
  const { el, chart, circle } = laidPie(
    arcs({
      values: [4, 2, 5, 1],
      colors: [RED, BLUE],
      labels: ['A', 'Lower right', 'C', 'Upper left'],
      outside: true,
    }),
  );
  const [cx, cy] = circle();
  for (const name of ['Lower right', 'Upper left']) {
    const label = labelNamed(el, name);
    const box = textBox(label);
    const leader = leadersOf(el).find(d => Math.abs(endsOf(d)[3] - (box.t + box.b) / 2) < 1)!;
    const [x1, y1] = endsOf(leader);
    const rim = turnAt(x1 - cx, y1 - cy);
    const named = Math.max(
      ...[
        [box.l, box.t],
        [box.r, box.t],
        [box.r, box.b],
        [box.l, box.b],
      ].map(([x, y]) => turnAt(x! - cx, y! - cy)),
    );
    expect(rim - named).toBeGreaterThan(0.02);
    for (const before of [(named + rim) / 2, rim - 1e-4]) {
      chart.reveal(before);
      expect([leader.style.visibility, label.style.visibility]).toEqual(['hidden', 'hidden']);
    }
    chart.reveal(rim + 1e-4);
    expect([leader.style.visibility, label.style.visibility]).toEqual(['', '']);
  }
  chart.reveal(1);
});

test('the entrance shows a label whose rim is on the edge of the plot', () => {
  const { el, chart } = laidPie(
    arcs({ values: [1, 2, 1], colors: [RED, BLUE], labels: ['A', 'Down', 'C'], outside: true }),
    { width: 400, height: 200 },
  );
  const label = labelNamed(el, 'Down');
  const box = textBox(label);
  const [, y1] = endsOf(leadersOf(el).find(d => Math.abs(endsOf(d)[3] - (box.t + box.b) / 2) < 1)!);
  expect(y1).toBeCloseTo(200, 3);
  chart.reveal(0.49);
  expect(label.style.visibility).toBe('hidden');
  chart.reveal(0.99);
  expect(label.style.visibility).toBe('');
  chart.reveal(1);
});

test('a leader runs from one point to the other whichever way it goes, solid or dashed, and moves in place', () => {
  const div = document.createElement('div');
  for (const ends of [
    [10, 20, 60, 20],
    [60, 90, 10, 20],
    [10, 90, 10, 20],
    [5, 5, 5, 5],
  ] as const) {
    lead(div, ends, RED, 'dashed');
    endsOf(div).forEach((v, i) => expect(v).toBeCloseTo(ends[i]!, 3));
    expect(div.style.borderTopStyle).toBe('dashed');
  }
  lead(div, [0, 0, 1, 0], RED);
  expect(div.style.borderTopStyle).toBe('solid');
});

test('toBlob prints each leader once, with its label', async () => {
  const { ref, el, circle } = laidPie(
    arcs({ values: [1, 1], colors: [RED, BLUE], labels: ['Yes', 'No'], outside: true }),
  );
  const [cx, cy, r] = circle();
  const png = await decode(await toBlob(ref, { scale: 1 }));
  const at = Math.round(cx + r + 8);
  const column = [-1, 0, 1].map(dy => png.at(at, Math.floor(cy) + dy));
  expect(column.some(([red, green, blue]) => red === green && green === blue && red! < 230)).toBe(true);
  expect(png.at(at, Math.floor(cy) - 6)).toEqual(WHITE);
  expect(leadersOf(el)).toHaveLength(2);
});

test('a donut holds its own text or one of its total in the centre, and redraws it on update', () => {
  const el = host();
  const ring = (values: number[], center: string | ((total: number) => string)) =>
    arcs({ values, colors: [RED, BLUE], inner: 0.6, center });
  const chart = plot(el, { ...pie, width: 300, height: 300, marks: [ring([1, 1], 'Total')] });
  const [label] = labelsOf(el);
  expect(label!.textContent).toBe('Total');
  expect(parseFloat(label!.style.left) + parseFloat(label!.style.width) / 2).toBeCloseTo(150, 0);
  expect(parseFloat(label!.style.top) + 8).toBeCloseTo(150, 0);
  expect(label!.style.color).toBe('');
  const totals: number[] = [];
  const total = (n: number) => (totals.push(n), `${n} in all`);
  chart.update({ marks: [ring([0, 5, -2, NaN], total)] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['5 in all']);
  chart.update({ marks: [ring([0, 0], total)] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['0 in all']);
  expect(new Set(totals)).toEqual(new Set([5, 0]));
  chart.update({ marks: [ring([1], () => '')] });
  expect(labelsOf(el)).toHaveLength(0);
});

test('the centre text outranks a slice label it would cover, and is drawn over a pie with no hole', () => {
  const marks = (center?: string) => [arcs({ values: [1, 1], colors: [RED, BLUE], text: true, center })];
  const plain = uiHost();
  plot(plain, { ...pie, width: 300, height: 300, marks: marks() });
  expect(labelsOf(plain).map(d => d.textContent)).toEqual(['50%', '50%']);
  const short = uiHost();
  plot(short, { ...pie, width: 300, height: 300, marks: marks('All') });
  expect(labelsOf(short).map(d => d.textContent)).toEqual(['All', '50%', '50%']);
  const wide = uiHost();
  plot(wide, { ...pie, width: 300, height: 300, marks: marks('wide enough to cover both') });
  expect(labelsOf(wide).map(d => d.textContent)).toEqual(['wide enough to cover both']);
});

type Centre = Parameters<typeof arcs>[0]['center'];
const fontSize = (d: HTMLElement) => parseFloat(getComputedStyle(d).fontSize);

test('a donut centre with a caption draws its value over it in a larger font, and redraws on update', () => {
  const el = host();
  const ring = (center: Centre) => arcs({ values: [1, 1], colors: [RED, BLUE], inner: 0.6, center });
  const chart = plot(el, {
    ...pie,
    width: 300,
    height: 300,
    marks: [ring({ value: '1 240', caption: 'users' })],
  });
  const [value, caption] = labelsOf(el);
  expect([value!.textContent, caption!.textContent]).toEqual(['1 240', 'users']);
  expect(fontSize(value!)).toBeGreaterThan(fontSize(caption!));
  expect(fontSize(caption!)).toBe(12);
  const [v, c, at] = [value!, caption!, el].map(d => d.getBoundingClientRect());
  expect(v!.bottom).toBeLessThanOrEqual(c!.top);
  expect((v!.top + c!.bottom) / 2 - at!.top).toBeCloseTo(150, 0);
  expect((v!.left + v!.right) / 2 - at!.left).toBeCloseTo(150, 0);
  expect((c!.left + c!.right) / 2 - at!.left).toBeCloseTo(150, 0);
  chart.update({ marks: [ring(total => ({ value: `${total}`, caption: 'in all' }))] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['2', 'in all']);
  chart.update({ marks: [ring({ value: '2', caption: 'total' })] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['2', 'total']);
  chart.update({ marks: [ring(() => 'All')] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['All']);
});

test('a donut centre with a caption alone is the one with the total of the values drawn over it, in the PNG too', async () => {
  const draw = (values: number[], center: Centre, locale?: string) => {
    const el = host();
    const chart = plot(el, {
      ...pie,
      width: 300,
      height: 300,
      locale,
      marks: [arcs({ values, colors: [RED, BLUE], inner: 0.6, center })],
    });
    return { chart, texts: labelsOf(el).map(d => d.outerHTML) };
  };
  for (const [values, value, locale] of [
    [[1200, 34.567, -5, NaN], '1,234.57'],
    [[1200, 34.567], '1.234,57', 'de-DE'],
    [[0.1, 0.2], '0.3'],
    [[0, 0], '0'],
  ] as [number[], string, string?][]) {
    const want = draw(values, { value, caption: 'users' }, locale);
    expect(want.texts).toHaveLength(2);
    const own = draw(values, { caption: 'users' }, locale);
    expect(own.texts).toEqual(want.texts);
    expect(draw(values, () => ({ caption: 'users' }), locale).texts).toEqual(want.texts);
    const [a, b] = await Promise.all(
      [own, want].map(async k => (await decode(await toBlob(k.chart, { scale: 1 }))).all),
    );
    expect(sameImage(a!, b!)).toBe(true);
  }
  expect(() => arcs({ values: [1], colors: [RED], center: {} as never })).toThrow(
    'arcs: center takes a value, a caption or both',
  );
  expect(draw([1], { value: '', caption: 'users' }).texts).toEqual([]);
});

test('a donut centre that is a class instance keeps what its getters give, and its total where they give no value', () => {
  class Visits {
    constructor(readonly value?: string) {}
    get caption() {
      return 'visits';
    }
    get color() {
      return RED;
    }
    get font() {
      return { size: 20 };
    }
  }
  const draw = (center: Centre) => {
    const el = host();
    plot(el, {
      ...pie,
      width: 300,
      height: 300,
      marks: [arcs({ values: [1200, 34], colors: [RED, BLUE], inner: 0.6, center })],
    });
    return labelsOf(el).map(d => d.outerHTML);
  };
  const own = { caption: 'visits', color: RED, font: { size: 20 } };
  const given = draw({ value: '42', ...own });
  expect(given).toHaveLength(2);
  expect(draw(() => new Visits('42'))).toEqual(given);
  expect(draw(new Visits())).toEqual(draw({ value: '1,234', ...own }));
});

test('a donut centre whose value is too wide for a narrow chart leaves out its caption too', () => {
  const el = host();
  const center = { value: '1 240 000 users', caption: 'total' };
  plot(el, { ...pie, marks: [arcs({ values: [1, 1], colors: [RED, BLUE], inner: 0.6, center })] });
  expect(labelsOf(el)).toHaveLength(0);
});

test('a donut centre without a caption is the string form, over a pie with no hole too', () => {
  const html = (center: Centre, inner: number) => {
    const el = host();
    plot(el, {
      ...pie,
      width: 300,
      height: 300,
      marks: [arcs({ values: [1, 1], colors: [RED, BLUE], inner, center })],
    });
    return labelsOf(el).map(d => d.outerHTML);
  };
  for (const inner of [0, 0.6]) {
    expect(html({ value: 'All' }, inner)).toHaveLength(1);
    expect(html({ value: 'All' }, inner)).toEqual(html('All', inner));
    expect(html(() => ({ value: 'All' }), inner)).toEqual(html('All', inner));
  }
});

test('a donut centre with a caption drops a share either line covers, and is left out of a hole too short for it', () => {
  const texts = (center: Centre, inner = 0.4) => {
    const el = host();
    plot(el, {
      ...pie,
      width: 300,
      height: 300,
      marks: [arcs({ values: [1, 1], colors: [RED, BLUE], text: true, inner, center })],
    });
    return labelsOf(el).map(d => d.textContent);
  };
  // The shares sit 105 px either side of the centre and a line wider than the 300 px chart is left
  // out, so a line that covers them is sized by the host's font, inside that window.
  const spanning = (px: number) => {
    let s = 'wide';
    while (textWidth(s) < px) s += ' wide';
    return s;
  };
  const [value, caption] = [spanning(145), spanning(220)];
  expect(texts({ value: '7', caption: 'users' })).toEqual(['7', 'users', '50%', '50%']);
  expect(texts({ value, caption: 'users' })).toEqual([value, 'users']);
  expect(texts({ value: '7', caption })).toEqual(['7', caption]);
  expect(texts({ value: '7', caption: 'users' }, 0.1)).toEqual(['50%', '50%']);
  expect(texts({ value: '7', caption: 'users' }, 0)).toEqual(['50%', '50%']);
  expect(texts('7', 0.1)).toEqual(['7', '50%', '50%']);
  expect(texts({ value: '7' }, 0)).toEqual(['7', '50%', '50%']);
});

test("a donut centre's caption is in the theme's muted colour and its value in its own colour, following update", () => {
  const el = host();
  const ring = (center: Centre) => arcs({ values: [1, 1], colors: [RED, BLUE], inner: 0.6, center });
  const muted = { ...light, muted: '#123456' };
  const chart = plot(el, {
    ...pie,
    width: 300,
    height: 300,
    theme: muted,
    marks: [ring({ value: '7', caption: 'users' })],
  });
  const colours = () => labelsOf(el).map(d => [d.textContent, d.style.color]);
  expect(colours()).toEqual([
    ['7', ''],
    ['users', 'rgb(18, 52, 86)'],
  ]);
  chart.update({
    theme: { ...light, muted: '#654321' },
    marks: [ring({ value: '7', caption: 'users', color: RED })],
  });
  expect(colours()).toEqual([
    ['7', 'rgb(255, 0, 0)'],
    ['users', 'rgb(101, 67, 33)'],
  ]);
  chart.update({ marks: [ring({ value: '7', color: BLUE })] });
  expect(colours()).toEqual([['7', 'rgb(0, 0, 255)']]);
});

test("a donut centre's font sets the value's family, the caption keeping the chart's", () => {
  const el = uiHost();
  const ring = (center: Centre) => arcs({ values: [1, 1], colors: [RED, BLUE], inner: 0.6, center });
  const chart = plot(el, {
    ...pie,
    width: 300,
    height: 300,
    marks: [ring({ value: '7', caption: 'users', font: 'serif' })],
  });
  const families = () => labelsOf(el).map(d => [d.textContent, getComputedStyle(d).fontFamily]);
  const own = getComputedStyle(el).fontFamily;
  expect(families()).toEqual([
    ['7', 'serif'],
    ['users', own],
  ]);
  chart.update({ marks: [ring({ value: '7', font: 'serif' })] });
  expect(families()).toEqual([['7', 'serif']]);
  chart.update({ marks: [ring({ value: '7', caption: 'users' })] });
  expect(families()).toEqual([
    ['7', own],
    ['users', own],
  ]);
});

test("a donut centre's value is fitted in its own font, digits measured too, against the chart", ({
  skip,
}) => {
  // The chart's font estimates digits at 7 px; a family whose digits measure a glyph away from that decides the fit.
  const digits = '1234567890'.repeat(3);
  const est = (digits.length * 7 * 18) / 12;
  const family = ['monospace', 'serif', 'cursive'].find(f => Math.abs(measured(f, digits, 18) - est) >= 11);
  if (!family) return skip('no generic family measures digits a glyph away from the estimate here');
  const own = measured(family, digits, 18);
  const width = Math.round((own + est) / 2);
  const shown = (font?: string) => {
    const el = uiHost();
    plot(el, {
      ...pie,
      width,
      height: 300,
      marks: [
        arcs({
          values: [1, 1],
          colors: [RED, BLUE],
          inner: 0.6,
          center: { value: digits, caption: 'users', font },
        }),
      ],
    });
    return labelsOf(el).map(d => d.textContent);
  };
  const both = [digits, 'users'];
  expect([shown(), shown(family)]).toEqual(own > est ? [both, []] : [[], both]);
});

test('a donut centre with a caption fits against the chart, past the plot, with the margin on either side', () => {
  const ring = (value: string) =>
    arcs({ values: [1, 1], colors: [RED, BLUE], inner: 0.6, center: { value, caption: 'users' } });
  const sized = (px: number) => {
    let s = 'w';
    while (textWidth(s) * 1.5 < px) s += 'w';
    return s;
  };
  const texts = (value: string, margin: { left: number; right: number }) => {
    const el = uiHost();
    plot(el, {
      ...pie,
      width: 300,
      height: 300,
      margin: { top: 0, bottom: 0, ...margin },
      marks: [ring(value)],
    });
    return labelsOf(el).map(d => d.textContent);
  };
  // The plot is 220 wide and its centre 130 from one edge of the chart, 170 from the other.
  const [fits, over] = [sized(240), sized(265)];
  for (const margin of [
    { left: 60, right: 20 },
    { left: 20, right: 60 },
  ]) {
    expect(texts(fits, margin), JSON.stringify(margin)).toEqual([fits, 'users']);
    expect(texts(over, margin), JSON.stringify(margin)).toEqual([]);
  }
  const even = sized(270);
  expect(texts(even, { left: 30, right: 30 })).toEqual([even, 'users']);
});

test("a scaled label's box is as tall as its text, so a label under it is dropped", () => {
  const texts = (scale: number) => {
    const el = host();
    plot(el, {
      ...pie,
      width: 300,
      height: 300,
      marks: [
        labelled([
          { x: 150, y: 100, text: 'big', scale },
          { x: 150, y: 120, text: 'under' },
        ]),
      ],
    });
    return labelsOf(el).map(d => [d.textContent, parseFloat(d.style.top), parseFloat(d.style.lineHeight)]);
  };
  expect(texts(1)).toEqual([
    ['big', 92, 16],
    ['under', 112, 16],
  ]);
  expect(texts(3)).toEqual([['big', 76, 48]]);

  // A share whose box sits in the band only the scaled value's box covers, 27 px above the centre.
  const outer = 150;
  const far = (0.2 * outer + outer) / 2;
  const share = Math.acos(27 / far) / Math.PI;
  const wide = (() => {
    let s = 'w';
    while (textWidth(s) * 1.5 < 2 * far * Math.sin(share * Math.PI) + 40) s += 'w';
    return s;
  })();
  const donut = (value: string) => {
    const el = uiHost();
    plot(el, {
      ...pie,
      width: 300,
      height: 300,
      marks: [
        arcs({
          values: [share, 1 - share],
          colors: [RED, BLUE],
          inner: 0.2,
          text: () => 'it',
          center: { value, caption: 'users' },
        }),
      ],
    });
    return labelsOf(el).map(d => d.textContent);
  };
  expect(donut('7')).toEqual(['7', 'users', 'it', 'it']);
  expect(donut(wide)).toEqual([wide, 'users', 'it']);
});

test("once a web font set as the centre value's own has loaded, the centre is fitted again in it", async () => {
  const value = 'eight chars';
  const { name, face, width } = await wideCentre(value);

  const el = uiHost();
  plot(el, {
    ...pie,
    width,
    height: 300,
    marks: [
      arcs({
        values: [1, 1],
        colors: [RED, BLUE],
        inner: 0.6,
        center: { value, caption: 'c', font: `${name}, monospace` },
      }),
    ],
  });
  expect(labelsOf(el).map(d => d.textContent)).toEqual([value, 'c']);
  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(labelsOf(el).map(d => d.textContent)).toEqual([]);
});

test('a web font the centre value first asks for in update() fits the centre again once it has loaded', async () => {
  const value = 'eight chars';
  const { name, face, width } = await wideCentre(value);

  const donut = (font?: string) =>
    arcs({
      values: [1, 1],
      colors: [RED, BLUE],
      inner: 0.6,
      center: { value, caption: 'c', ...(font && { font }) },
    });
  const el = uiHost();
  const chart = plot(el, {
    ...pie,
    width: width,
    height: 300,
    marks: [donut('monospace')],
  });
  await document.fonts.ready;
  expect(labelsOf(el).map(d => d.textContent)).toEqual([value, 'c']);

  chart.update({ marks: [donut(`${name}, monospace`)] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual([value, 'c']);
  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(labelsOf(el).map(d => d.textContent)).toEqual([]);
});

test('a centre value measured before its face starts loading is fitted again when it loads, though only the caption measured meanwhile', async () => {
  const value = 'eight chars';
  const { name, face, width } = await wideCentre(value);
  document.fonts.delete(face);
  await document.fonts.ready;
  expect(document.fonts.status).toBe('loaded');
  const donut = (caption: string) =>
    arcs({
      values: [1, 1],
      colors: [RED, BLUE],
      inner: 0.6,
      center: { value, caption, font: `${name}, monospace` },
    });
  const el = uiHost();
  const chart = plot(el, { ...pie, width, height: 300, marks: [donut('c')] });
  await Promise.resolve();
  document.fonts.add(face);
  const loading = face.load();
  expect(document.fonts.status).toBe('loading');
  chart.update({ marks: [donut('cc')] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual([value, 'cc']);
  await loading;
  await document.fonts.ready;
  await nextFrame();
  expect(labelsOf(el).map(d => d.textContent)).toEqual([]);
});

test('a value in another subset of the same family fits the centre again once that subset has loaded', async () => {
  const name = `Subset${Math.random().toString(36).slice(2)}`;
  const upper = new FontFace(name, `url(${FIGTREE})`, { unicodeRange: 'U+0000-0060' });
  const lower = new FontFace(name, `url(${FIGTREE})`, {
    unicodeRange: 'U+0061-007A',
    sizeAdjust: '200%',
  } as FontFaceDescriptors);
  for (const face of [upper, lower]) {
    document.fonts.add(face);
    onTestFinished(() => void document.fonts.delete(face));
  }
  const probe = new FontFace(`${name}Probe`, await (await fetch(FIGTREE)).arrayBuffer(), {
    sizeAdjust: '200%',
  } as FontFaceDescriptors);
  document.fonts.add(probe);
  onTestFinished(() => void document.fonts.delete(probe));
  await probe.load();
  const value = 'eight chars';
  const [late, fallback] = [measured(`${name}Probe`, value, 18), measured('monospace', value, 18)];
  expect(late).toBeGreaterThan(fallback + 10);

  const donut = (v: string) =>
    arcs({
      values: [1, 1],
      colors: [RED, BLUE],
      inner: 0.6,
      center: { value: v, caption: 'c', font: `${name}, monospace` },
    });
  const el = uiHost();
  const chart = plot(el, {
    ...pie,
    width: Math.round((late + fallback) / 2),
    height: 300,
    marks: [donut('EIGHT')],
  });
  await upper.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['EIGHT', 'c']);
  expect(lower.status).toBe('unloaded');

  chart.update({ marks: [donut(value)] });
  expect(labelsOf(el).map(d => d.textContent)).toEqual([value, 'c']);
  await lower.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(labelsOf(el).map(d => d.textContent)).toEqual([]);
});

test('a funnel narrows stage by stage, names its stages and answers for the one under the pointer', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...blank,
    width: 300,
    height: 300,
    dim: 0.2,
    marks: [
      funnel({
        values: [100, 50, -5, NaN],
        colors: [RED, BLUE, GREEN],
        labels: ['Visits', 'Carts', 'Orders', 'Paid', 'extra'],
        text: true,
      }),
    ],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: label => `tip ${label}` }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  expect(pixel(el, 10, 5)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 290, 5)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 150, 100)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 30, 100)[3]).toBe(0);
  expect(pixel(el, 150, 200)[3]).toBe(0);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['Visits 100%', 'Carts 50%', 'Orders 0%', 'Paid 0%']);
  expect(chart.marks()[0]!.entries).toHaveLength(4);
  expect(chart.marks()[0]!.reveal).toBe('down');

  expect(hover(el, 150, 100).innerText).toContain('tip Carts');
  expect(pixel(el, 150, 100)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 150, 20)[3]).toBeLessThan(100);
  expect(hover(el, 20, 110).innerText).not.toContain('tip');

  for (const values of [[], [0, 0], [1e308, 1e308]]) {
    expect(() =>
      plot(host(), { ...blank, marks: [funnel({ values, colors: [RED], text: true })] }),
    ).not.toThrow();
  }
});

test('a sankey lays nodes out in columns, joins them with ribbons as wide as the flow, and names them', () => {
  const el = host();
  let chart!: Internals;
  const flows = fromLinks([
    { source: 'A', target: 'B', value: 3 },
    { source: 'A', target: 'C', value: 1 },
    { source: 'B', target: 'D', value: 3 },
  ]);
  expect(flows).toEqual({
    nodes: ['A', 'B', 'C', 'D'],
    source: [0, 0, 1],
    target: [1, 2, 3],
    value: [3, 1, 3],
  });
  plot(el, {
    ...blank,
    width: 312,
    height: 200,
    dim: 0.2,
    marks: [sankey({ ...flows, colors: [RED, BLUE, GREEN, BLUE] })],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: (_, x, y, row) => `row ${row}` }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  expect(pixel(el, 5, 100)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 155, 60)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 305, 60)).toEqual([0, 0, 255, 255]);
  const ribbon = pixel(el, 80, 60);
  expect(ribbon[3]).toBeGreaterThan(90);
  expect(ribbon[3]).toBeLessThan(140);
  expect(pixel(el, 155, 147)[3]).toBe(0);
  expect(
    labelsOf(el)
      .map(d => d.textContent)
      .sort(),
  ).toEqual(['A', 'B', 'C', 'D']);

  const c = Array.from({ length: 200 }, (_, y) => y).find(y => pixel(el, 155, y)[1] === 255)!;
  expect(pixel(el, 155, c + 1)).toEqual([0, 255, 0, 255]);
  expect(hover(el, 5, 100).innerText).toContain('row 0');
  expect(hover(el, 80, 60).innerText).toContain('row 4');
  expect(hover(el, 230, 60).innerText).toContain('row 6');
  expect(pixel(el, 230, 60)[3]).toBeGreaterThan(90);
  expect(pixel(el, 80, 60)[3]).toBeGreaterThan(90);
  expect(pixel(el, 5, 100)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 155, c + 1)[3]).toBeLessThan(60);
  expect(hover(el, 155, 147).innerText).not.toContain('row');
  expect(chart.marks()[0]!.points).toBe(7);

  expect(pixel(el, 155, c + 1)).toEqual([0, 255, 0, 255]);
  expect(hover(el, 305, 60).innerText).toContain('row 3');
  expect(pixel(el, 5, 100)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, 155, 60)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 80, 60)[3]).toBeGreaterThan(90);
  expect(pixel(el, 230, 60)[3]).toBeGreaterThan(90);
  expect(pixel(el, 155, c + 1)[3]).toBeLessThan(60);
});

test('a sankey refuses links it cannot place, and copes with empty and enormous flows', () => {
  const make = (source: number[], target: number[], value = source.map(() => 1)) =>
    sankey({ nodes: ['A', 'B', 'C'], source, target, value, colors: [RED] });
  expect(() => make([0, 1, 2], [1, 2, 0])).toThrow(/circle through (A, B, C|B, C, A|C, A, B)$/);
  expect(() => make([0, 1, 1], [1, 0, 2])).toThrow(/circle through (A, B|B, A)$/);
  expect(() => make([0], [0])).toThrow(/A links to itself/);
  expect(() => make([0], [7])).toThrow(/names node 7/);
  expect(() => make([0], [1.5])).toThrow(/names node 1.5/);
  for (const mark of [
    make([], []),
    make([0, 0], [1, 2], [1e308, 1e308]),
    make([0], [1], [NaN]),
    make([0], [1], [-4]),
  ]) {
    expect(() => plot(host(), { ...blank, marks: [mark] })).not.toThrow();
  }
  const el = host();
  plot(el, { ...blank, width: 300, height: 200, marks: [make([0, 0], [1, 2], [1e308, 1e308])] });
  expect(pixel(el, 5, 100)).toEqual([255, 0, 0, 255]);
});

test('a sankey writes the strings it is given on its nodes, on the canvas and on WebGL, and refuses a list of another length', () => {
  const flows = { nodes: ['A', 'B', 'C'], source: [0, 0], target: [1, 2], value: [1, 1], colors: [RED] };
  const el = host();
  plot(el, { ...blank, width: 300, height: 200, marks: [sankey({ ...flows, text: ['one', '', 'three'] })] });
  expect(
    labelsOf(el)
      .map(label => label.textContent)
      .sort(),
  ).toEqual(['one', 'three']);
  const gl = host();
  const spare = Array.from({ length: 2000 }, () => 0);
  plot(gl, {
    ...blank,
    marks: [
      sankey({
        ...flows,
        source: [0, 0, ...spare],
        target: [1, 2, ...spare.map(() => 1)],
        value: [1, 1, ...spare],
        text: ['a1', 'b1', 'c1'],
      }),
    ],
  });
  expect(pixel(gl, 5, 50, 1)).toEqual(RED_PIXEL);
  expect(labelsOf(gl).map(label => label.textContent)).toContain('b1');
  expect(() => sankey({ ...flows, text: ['one'] })).toThrow(
    'sankey: text has 1 strings, and there are 3 nodes',
  );
  expect(() => sankey({ ...flows, text: ['a', 'b', 'c', 'd'] })).toThrow(
    'text has 4 strings, and there are 3',
  );
  const none = { nodes: [], source: [], target: [], value: [], colors: [RED] };
  expect(() => plot(host(), { ...blank, marks: [sankey({ ...none, text: [] })] })).not.toThrow();
  expect(() => sankey({ ...none, text: ['a'] })).toThrow('text has 1 strings, and there are 0 nodes');
});

test('a sankey puts the nodes order names at the top of their columns, on the canvas and on WebGL, and refuses another order', () => {
  const flows = {
    nodes: ['In', 'B', 'C', 'D'],
    source: [0, 0, 0],
    target: [1, 2, 3],
    value: [1, 1, 1],
    colors: [RED, BLUE, GREEN, BLUE],
  };
  const topDown = (el: HTMLElement) =>
    labelsOf(el)
      .map(d => ({ text: d.textContent, top: d.getBoundingClientRect().top }))
      .sort((a, b) => a.top - b.top)
      .map(d => d.text)
      .filter(t => t !== 'In');
  const laid = (o: object) => {
    const el = host();
    plot(el, { ...blank, width: 300, height: 300, marks: [sankey({ ...flows, ...o })] });
    return el;
  };
  expect(topDown(laid({}))).toEqual(['B', 'C', 'D']);
  const ordered = laid({ order: ['D', 'B'] });
  expect(topDown(ordered)).toEqual(['D', 'B', 'C']);
  expect(pixel(ordered, 295, 20)).toEqual([0, 0, 255, 255]);
  expect(pixel(ordered, 295, 280)).toEqual([0, 255, 0, 255]);
  // Two nodes of one name are both pinned, in their own order.
  expect(topDown(laid({ nodes: ['In', 'B', 'D', 'D'], order: ['D'] }))).toEqual(['D', 'D', 'B']);

  const spare = Array.from({ length: 2000 }, () => 0);
  const gl = laid({
    source: [0, 0, 0, ...spare],
    target: [1, 2, 3, ...spare.map(() => 1)],
    value: [1, 1, 1, ...spare],
    order: ['D', 'B'],
  });
  expect(topDown(gl)).toEqual(['D', 'B', 'C']);
  expect(pixel(gl, 295, 20, 1)).toEqual(BLUE_PIXEL);
  expect(pixel(gl, 295, 280, 1)).toEqual(GREEN_PIXEL);

  for (const order of ['D', [3], Object.assign([], { 1: 'D' }), {}])
    expect(() => sankey({ ...flows, order: order as string[] })).toThrow(
      'sankey: order takes a list of node names',
    );
});

test("the legend shows a heatmap's colours as a strip between the ends of its domain", () => {
  const el = host();
  let chart!: Internals;
  const auto = { domain: 'data' as const, label: '' };
  plot(el, {
    ...frame,
    width: 300,
    x: auto,
    y: auto,
    marks: [
      heatmap({
        values: [2, 7.123456, NaN, 4],
        columns: 2,
        label: 'Load',
        color: sequential({ stops: ['#ff0000', '#0000ff'] }),
      }),
    ],
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  const strip = [...el.querySelectorAll('span')].find(s => s.style.backgroundImage)!;
  expect(strip.style.backgroundImage).toMatch(
    /^linear-gradient\(to right, rgb\(255, 0, 0\).*rgb\(0, 0, 255\)\)$/,
  );
  expect(strip.parentElement!.textContent).toBe('Load 27.12');
  expect(chart.margin().top).toBe(24);
});

test('a crowded sankey keeps its flows and its nodes inside the plot', () => {
  const many = host();
  const fan = fromLinks(
    Array.from({ length: 12 }, (_, i) => ({ source: 'in', target: `out ${i}`, value: 1 })),
  );
  plot(many, { ...blank, marks: [sankey({ ...fan, colors: [RED], text: false })] });
  const across = Array.from({ length: 20 }, (_, i) => pixel(many, 50, 40 + i)[3]!);
  expect(Math.max(...across)).toBeGreaterThan(90);
  expect(Math.min(...across)).toBeLessThan(40);
  expect(pixel(many, 97, 1)[3]).toBe(255);
  expect(pixel(many, 97, 98)[3]).toBe(255);

  const long = host();
  let chart!: Internals;
  const chain = fromLinks(
    Array.from({ length: 11 }, (_, i) => ({ source: `n${i}`, target: `n${i + 1}`, value: 1 })),
  );
  plot(long, {
    ...blank,
    marks: [sankey({ ...chain, colors: [RED], text: false })],
    use: [c => ((chart = c), { destroy() {} })],
  });
  const rows = [2, 6.5, 98].map(x => chart.hit(x, 50, 5)?.row);
  expect(rows).toEqual([0, 12, 11]);
  expect(
    fromLinks([
      { source: 'A', target: 'B', value: 1 },
      { source: 'C', target: 'D', value: 1 },
    ]).nodes,
  ).toEqual(['A', 'B', 'C', 'D']);
  expect(() =>
    sankey({
      ...fromLinks(
        Array.from({ length: 10_000 }, (_, i) => ({ source: `${i}`, target: `${i + 1}`, value: 1 })),
      ),
      colors: [RED],
    }),
  ).not.toThrow();
});

test('a funnel is hit where it is painted, and keeps text off its sloping sides', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...blank,
    marks: [funnel({ values: [1, 1], colors: [RED] })],
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(chart.hit(50, 49.5, 5)).toBeNull();
  expect(chart.hit(50, 48, 5)!.row).toBe(0);
  expect(chart.hit(50, 50, 5)!.row).toBe(1);

  const curved = host();
  plot(curved, {
    ...blank,
    marks: [funnel({ values: [1, 0.2], colors: [RED] })],
    use: [c => ((chart = c), { destroy() {} })],
  });
  // Half-widths of 50 and 10: a quarter of the way down a straight side is 40 out and the curve
  // 35.6; three quarters down they are 20 and 13.3.
  expect(chart.hit(82, 12, 5)!.row).toBe(0);
  expect(pixel(curved, 82, 12)).toEqual(RED_PIXEL);
  expect(chart.hit(88, 12, 5)).toBeNull();
  expect(pixel(curved, 88, 12)).not.toEqual(RED_PIXEL);
  expect(chart.hit(62, 37, 5)!.row).toBe(0);
  expect(chart.hit(66, 37, 5)).toBeNull();
  expect(pixel(curved, 66, 37)).not.toEqual(RED_PIXEL);

  const steep = host();
  plot(steep, {
    ...blank,
    width: 300,
    height: 120,
    marks: [funnel({ values: [1, 0.3, 0.05], colors: [RED], text: row => (row === 1 ? 'Carts step' : '') })],
  });
  const beside = labelsOf(steep);
  expect(beside.map(d => [d.textContent, d.style.color])).toEqual([['Carts step', '']]);
  // The second stage runs from y = 40 to 79 and from a half-width of 45 down to 7.5; the text is
  // 16 px tall about its middle, and must start to the right of the stage's edge at its top.
  // The half-widths are 150, 45 and 7.5, so the side leans by the harmonic mean of -105 and
  // -37.5 where the stage starts and is upright where it ends; a straight side would be 5 px out.
  const u = (59.5 - 8 - 40) / 39;
  const lean = (2 * 105 * 37.5) / -(105 + 37.5);
  const edgeAtTop =
    150 + 45 * (1 + 2 * u) * (1 - u) ** 2 + lean * u * (1 - u) ** 2 + 7.5 * u * u * (3 - 2 * u);
  expect(parseFloat(beside[0]!.style.left)).toBeGreaterThan(edgeAtTop + 7);
  expect(parseFloat(beside[0]!.style.left)).toBeLessThan(edgeAtTop + 9);

  const cramped = host();
  plot(cramped, {
    ...blank,
    width: 300,
    height: 40,
    marks: [funnel({ values: [1, 0], colors: [RED], text: row => (row ? '' : 'Stage') })],
  });
  expect(labelsOf(cramped)).toHaveLength(0);
});

test('the ends of a colour strip are told apart however close they are', () => {
  const el = host();
  const auto = { domain: 'data' as const, label: '' };
  plot(el, {
    ...frame,
    width: 300,
    x: auto,
    y: auto,
    marks: [heatmap({ values: [1000, 1001], columns: 2 })],
    use: [legend()],
  });
  const strip = [...el.querySelectorAll('span')].find(s => s.style.backgroundImage)!;
  expect(strip.parentElement!.textContent).toBe('10001001');
});

test('a radar draws rings and spokes once, a shape per series, and answers at its corners', () => {
  const el = host();
  let chart!: Internals;
  const axes = ['A', 'B', 'C', 'D'];
  const spy: Options['use'] = [c => ((chart = c), { destroy() {} })];
  plot(el, {
    ...pie,
    marks: radar({ axes, max: 1, series: [{ values: [1, 1, 1, 1], color: RED, label: 'a' }] }),
    use: spy,
  });
  // Names take 19 px at the sides and 22 px above and below, so the rim is 28 px out.
  expect(pixel(el, 50, 22)).toEqual(RED_PIXEL);
  const filled = pixel(el, 57, 56);
  expect(filled[0]).toBeGreaterThan(200);
  expect(filled[3]).toBeGreaterThan(20);
  expect(filled[3]).toBeLessThan(60);
  expect(pixel(el, 70, 30)[3]).toBe(0);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(expect.arrayContaining([...axes, '1']));
  expect(chart.hit(78, 50, 5)).toMatchObject({ row: 1, mark: { label: 'a' } });
  expect(chart.hit(60, 60, 5)).toBeNull();

  const empty = host();
  plot(empty, { ...pie, marks: radar({ axes: [], series: [{ values: [], color: RED }] }) });
  expect(labelsOf(empty)).toHaveLength(0);
  expect(() =>
    plot(host(), {
      ...pie,
      marks: radar({ axes, series: [{ values: [NaN, -1, Infinity, 1e308], color: RED }] }),
    }),
  ).not.toThrow();
});

test('at reach 0 a radar answers on a drawn corner dot, the nearer of two overlapping, and not on spokes thinned out of the drawing', () => {
  let chart!: Internals;
  const spy: Options['use'] = [c => ((chart = c), { destroy() {} })];
  const axes = ['A', 'B', 'C', 'D'];
  const marks = radar({
    axes,
    max: 28,
    series: [
      { values: [27, 1, 1, 1], color: BLUE, label: 'low' },
      { values: [28, 1, 1, 1], color: RED, label: 'top' },
    ],
  });
  const [, low, top] = marks;
  plot(host(), { ...pie, marks, use: spy });
  const [a, b] = [chart.row(low!, 0)!, chart.row(top!, 0)!];
  expect(a.py - b.py).toBeCloseTo(1);
  expect(chart.hit(a.px, a.py + 0.5, 0)).toMatchObject({ mark: { label: 'low' }, row: 0, distance: 0.5 });
  expect(chart.hit(b.px, b.py - 0.5, 0)).toMatchObject({ mark: { label: 'top' }, row: 0, distance: 0.5 });
  expect(chart.hit(a.px, a.py + 2.5, 0)).toBeNull();

  const many = 1000;
  const values = Float64Array.from({ length: many }, (_, i) => (i % 2 ? 0 : 1));
  const thick = radar({
    axes: Array.from({ length: many }, () => ''),
    max: 1,
    series: [{ values, color: RED }],
  });
  plot(host(), { ...pie, marks: thick, use: spy });
  const dense = thick[1];
  const rim = chart.row(dense!, 0)!;
  expect(chart.hit(rim.px, rim.py + 1, 0)).toMatchObject({ row: 0, distance: 1 });
  expect(chart.hit(51, 50, 0)).toBeNull();
  expect(chart.hit(51, 50, 2)).toMatchObject({ distance: 1 });

  plot(host(), {
    ...pie,
    marks: radar({ axes, max: 1, series: [{ values: [0, 0, 0, 0], color: RED }] }),
    use: spy,
  });
  expect(chart.hit(51, 50, 0)).toMatchObject({ distance: 1 });
});

test('a radar keeps its grid while a series is dimmed, and moves every series when the rim changes', () => {
  const el = host();
  let chart!: Internals;
  const axes = ['A', 'B', 'C', 'D'];
  const a = { values: [0.5, 0.5, 0.5, 0.5], color: RED, label: 'a' };
  const b = { values: [0.25, 0.25, 0.25, 0.25], color: BLUE, label: 'b' };
  const drawn = plot(el, {
    ...pie,
    dim: 0.2,
    marks: radar({ axes, max: 1, series: [a, b] }),
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: (label, _x, _y, row) => `${label} ${row}` }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  const spoke = pixel(el, 50, 30);
  expect(spoke[3]).toBeGreaterThan(0);
  expect(pixel(el, 57, 50)).toEqual([0, 0, 255, 255]);
  expect(hover(el, 64, 50).innerText).toContain('a 1');
  expect(pixel(el, 50, 30)).toEqual(spoke);
  expect(pixel(el, 57, 50)).not.toEqual([0, 0, 255, 255]);

  drawn.update({ marks: radar({ axes, series: [a, { ...b, values: [2, 2, 2, 2] }] }) });
  expect(chart.hit(64, 50, 3)).toBeNull();
  expect(chart.hit(57, 50, 3)).toMatchObject({ row: 1, mark: { label: 'a' } });
  expect(chart.hit(78, 50, 3)).toMatchObject({ row: 1, mark: { label: 'b' } });
});

test('radial bars bend each value round its own ring and leave the last quarter for names', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...pie,
    width: 200,
    height: 200,
    dim: 0.2,
    marks: [radialBars({ values: [1, 0.5], max: 1, colors: [RED, BLUE], labels: ['x', 'y'] })],
    use: [
      hoverFocus({ mode: 'nearest' }),
      tooltip({ mode: 'nearest', text: (label, _x, _y, row) => `${label} ${row}` }),
      c => ((chart = c), { destroy() {} }),
    ],
  });
  // Rings of 67 to 100 px and 32 to 65 px from the centre.
  expect(pixel(el, 183, 100)).toEqual(RED_PIXEL);
  expect(pixel(el, 100, 183)).toEqual(RED_PIXEL);
  expect(pixel(el, 40, 40)[3]).toBe(0);
  expect(pixel(el, 148, 100)).toEqual([0, 0, 255, 255]);
  const track = pixel(el, 100, 148);
  expect(track[3]).toBeGreaterThan(0);
  expect(track[3]).toBeLessThan(40);
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['x', 'y']);
  expect(chart.hit(100, 148, 5)).toBeNull();
  expect(chart.hit(40, 40, 5)).toBeNull();
  expect(hover(el, 183, 100).innerText).toContain('x 0');
  expect(pixel(el, 183, 100)).toEqual(RED_PIXEL);
  expect(pixel(el, 148, 100)[3]).toBeLessThan(80);

  expect(() => plot(host(), { ...pie, marks: [radialBars({ values: [], colors: [] })] })).not.toThrow();
  expect(() =>
    plot(host(), { ...pie, marks: [radialBars({ values: [NaN, -1, Infinity, 1e308, 0], colors: [RED] })] }),
  ).not.toThrow();
});

test('a radar and radial bars put the largest and the smallest numbers there are on the rim', () => {
  for (const v of [1.79e308, 1e-110, Number.MIN_VALUE]) {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...pie,
      marks: radar({ axes: ['A', 'B', 'C', 'D'], series: [{ values: [v, v, v, v], color: RED }] }),
      use: [c => ((chart = c), { destroy() {} })],
    });
    expect(pixel(el, 50, 22)).toEqual(RED_PIXEL);
    expect(chart.hit(50, 22, 3)!.row).toBe(0);

    // The bar ends within 2 degrees of three quarters of a turn: there at 265 degrees, gone at 272.
    const bars = host();
    plot(bars, {
      ...pie,
      width: 200,
      height: 200,
      marks: [radialBars({ values: [v], colors: [RED] })],
      use: [c => ((chart = c), { destroy() {} })],
    });
    const round = (degrees: number) => {
      const angle = ((degrees - 90) * Math.PI) / 180;
      return [Math.round(100 + 83 * Math.cos(angle)), Math.round(100 + 83 * Math.sin(angle))] as const;
    };
    expect(pixel(bars, ...round(265))).toEqual(RED_PIXEL);
    expect(chart.hit(...round(265), 3)!.row).toBe(0);
    expect(pixel(bars, ...round(272))[3]).toBe(0);
    expect(chart.hit(...round(272), 3)).toBeNull();
  }
});

test('a radar with one long name keeps its shape, and is hit where its corner is painted', () => {
  for (const axes of [['Thirteen chars'], ['Thirteen chars', 'Another long one']]) {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...pie,
      width: 200,
      height: 200,
      marks: radar({ axes, max: 1, series: [{ values: [1, 1], color: RED }] }),
      use: [c => ((chart = c), { destroy() {} })],
    });
    // Upright spokes need 22 px above and below, whatever the length of their names.
    expect(pixel(el, 100, 22)).toEqual(RED_PIXEL);
    expect(chart.hit(100, 22, 3)!.row).toBe(0);
    expect(labelsOf(el).map(d => d.textContent)).toEqual(expect.arrayContaining(axes));
  }
});

test('a backdrop that could go on WebGL stays on the canvas and is not dimmed', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...frame,
    grid: false,
    dim: 0.2,
    marks: [
      { ...pile(30_000), backdrop: true },
      { ...flat(0.2), group: 'a' },
      { ...flat(0.8), group: 'b' },
    ],
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(el.querySelectorAll('canvas')).toHaveLength(1);
  expect(pixel(el, 50, 50)).toEqual(RED_PIXEL);
  const line = pixel(el, 30, 20);
  chart.focus('a');
  expect(pixel(el, 50, 50)).toEqual(RED_PIXEL);
  expect(pixel(el, 30, 20)[3]).toBeLessThan(line[3]!);
});

test('a sankey path does not pass through a link that carries nothing', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...blank,
    width: 300,
    height: 100,
    dim: 0.2,
    marks: [
      sankey({
        nodes: ['A', 'B', 'C', 'D'],
        source: [0, 1, 2],
        target: [1, 2, 3],
        value: [1, 0, 1],
        colors: [RED],
        text: false,
      }),
    ],
    use: [c => ((chart = c), { destroy() {} })],
  });
  const find = (row: number) => {
    for (let y = 1; y < 100; y += 2)
      for (let x = 1; x < 300; x += 2) if (chart.hit(x, y, 0)?.row === row) return [x, y] as const;
    throw new Error(`row ${row} is nowhere`);
  };
  const [first, last, start] = [find(4), find(6), find(0)];
  const before = [pixel(el, ...first)[3]!, pixel(el, ...last)[3]!];
  chart.focus(null, { mark: chart.marks()[0]!, row: chart.hit(...start, 0)!.row! });
  expect(pixel(el, ...first)[3]).toBe(before[0]);
  expect(pixel(el, ...last)[3]).toBeLessThan(before[1]!);
});
const rowOf = tooltip({ mode: 'nearest', text: (_l, _x, _y, row) => `row ${row}` });

test('a tree is given in columns, keeps nodes of one name apart and refuses what is not a tree', () => {
  expect(twigs).toEqual({ nodes: ['A', 'a1', 'a2', 'B'], parent: [-1, 0, 0, -1], value: [99, 2, 2, 4] });
  const others = fromTree({
    name: 'All',
    children: ['X', 'Y'].map(name => ({ name, children: [{ name: 'Other', value: 1 }] })),
  });
  expect(others.nodes).toEqual(['All', 'X', 'Other', 'Y', 'Other']);
  expect(others.parent).toEqual([-1, 0, 1, 0, 3]);

  const nodes = ['A', 'B', 'C'];
  for (const mark of [treemap, sunburst]) {
    expect(() => mark({ nodes, parent: [-1, 5, 0], value: [1, 1, 1], colors: [RED] })).toThrow(
      /B has parent 5/,
    );
    expect(() => mark({ nodes, parent: [-1, 0.5, 0], value: [1, 1, 1], colors: [RED] })).toThrow(
      /B has parent 0.5/,
    );
    expect(() => mark({ nodes, parent: [-1, 1, 0], value: [1, 1, 1], colors: [RED] })).toThrow(
      /B is its own parent/,
    );
    expect(() => mark({ nodes, parent: [-1, 2, 1], value: [1, 1, 1], colors: [RED] })).toThrow(
      /circle through (B, C|C, B)$/,
    );
    for (const frameOf of [blank, pie]) {
      expect(() =>
        plot(host(), { ...frameOf, marks: [mark({ nodes: [], parent: [], value: [], colors: [] })] }),
      ).not.toThrow();
      expect(() =>
        plot(host(), {
          ...frameOf,
          marks: [mark({ nodes, parent: [-1, 0, 0], value: [1, NaN, -Infinity], colors: [RED] })],
        }),
      ).not.toThrow();
    }
    // A chain 10,000 deep: nothing may recurse per level.
    const deep = Array.from({ length: 10_000 }, (_, i) => i);
    const chain = {
      nodes: deep.map(String),
      parent: deep.map(i => i - 1),
      value: deep.map(() => 1),
      colors: [RED],
    };
    expect(() => plot(host(), { ...blank, marks: [mark(chain)] })).not.toThrow();
  }
});

test('a treemap packs leaves inside their parents, by value, and is hit where it is painted', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...blank,
    dim: 0.2,
    marks: [treemap({ ...twigs, colors: [RED, BLUE] })],
    use: [hoverFocus({ mode: 'nearest' }), rowOf, c => ((chart = c), { destroy() {} })],
  });
  // A's own 99 is ignored, so A and B are halves: A above with a pixel round its two leaves,
  // which meet at x = 50, and B below from y = 50. Every leaf loses half a pixel all round.
  expect(pixel(el, 25, 25)).toEqual(RED_PIXEL);
  expect(pixel(el, 75, 25)).toEqual(RED_PIXEL);
  expect(pixel(el, 50, 75)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 25, 49)[3]).toBe(0);
  expect(pixel(el, 25, 0)[3]).toBe(0);
  expect(pixel(el, 25, 2)).toEqual(RED_PIXEL);
  expect(pixel(el, 25, 47)).toEqual(RED_PIXEL);
  expect(pixel(el, 25, 51)).toEqual([0, 0, 255, 255]);
  expect(chart.hit(48, 25, 0)!.row).toBe(1);
  expect(chart.hit(50, 25, 0)).toBeNull();
  expect(chart.hit(52, 25, 0)!.row).toBe(2);
  expect(chart.hit(25, 48, 0)!.row).toBe(1);
  expect(chart.hit(25, 49.5, 0)).toBeNull();
  expect(chart.hit(25, 51, 0)!.row).toBe(3);
  expect(
    labelsOf(el)
      .map(d => d.textContent)
      .sort(),
  ).toEqual(['B', 'a1', 'a2']);

  expect(hover(el, 25, 25).innerText).toContain('row 1');
  expect(pixel(el, 25, 25)).toEqual(RED_PIXEL);
  expect(pixel(el, 75, 25)[3]).toBeLessThan(80);
  expect(pixel(el, 50, 75)[3]).toBeLessThan(80);

  // Four equal leaves in a square are its four quarters.
  const four = host();
  plot(four, {
    ...blank,
    marks: [
      treemap({
        nodes: ['a', 'b', 'c', 'd'],
        parent: [-1, -1, -1, -1],
        value: [1, 1, 1, 1],
        colors: [RED, BLUE],
      }),
    ],
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(
    [
      chart.hit(25, 25, 0)!.row,
      chart.hit(25, 75, 0)!.row,
      chart.hit(75, 25, 0)!.row,
      chart.hit(75, 75, 0)!.row,
    ].sort((a, b) => a! - b!),
  ).toEqual([0, 1, 2, 3]);
});

test('a sunburst rings children round their parents, and is hit where it is painted', () => {
  const el = host();
  let chart!: Internals;
  plot(el, {
    ...pie,
    width: 200,
    height: 200,
    dim: 0.2,
    marks: [sunburst({ ...twigs, colors: [RED, BLUE] })],
    use: [hoverFocus({ mode: 'nearest' }), rowOf, c => ((chart = c), { destroy() {} })],
  });
  // Two rings of 50 px. A is the right half of the inner one and B the left; a1 and a2 are the
  // upper and lower right quarters of the outer one, and nothing is outside B.
  expect(pixel(el, 125, 100)).toEqual(RED_PIXEL);
  expect(pixel(el, 75, 100)).toEqual([0, 0, 255, 255]);
  const outer = pixel(el, 153, 47);
  expect(outer[0]).toBe(255);
  expect(outer[3]).toBeGreaterThan(150);
  expect(outer[3]).toBeLessThan(210);
  expect(pixel(el, 25, 100)[3]).toBe(0);
  expect(chart.hit(125, 100, 0)!.row).toBe(0);
  expect(chart.hit(75, 100, 0)!.row).toBe(3);
  expect(chart.hit(25, 100, 0)).toBeNull();
  expect(chart.hit(5, 5, 0)).toBeNull();
  expect(chart.hit(175, 98, 0)!.row).toBe(1);
  expect(chart.hit(175, 100, 0)).toBeNull();
  expect(chart.hit(175, 102, 0)!.row).toBe(2);
  // Either side of the 50 px ring edge, 45 degrees round: 48 px out and 54 px out.
  expect(chart.hit(134, 66, 0)!.row).toBe(0);
  expect(chart.hit(138, 62, 0)!.row).toBe(1);
  expect(
    labelsOf(el)
      .map(d => d.textContent)
      .sort(),
  ).toEqual(['A', 'B', 'a1', 'a2']);

  // The node pointed at stays whole, the one it sits under fades half-way, the rest all the way.
  expect(hover(el, 153, 47).innerText).toContain('row 1');
  expect(pixel(el, 153, 47)).toEqual(outer);
  const under = pixel(el, 125, 100)[3]!;
  expect(under).toBeGreaterThan(120);
  expect(under).toBeLessThan(200);
  expect(pixel(el, 75, 100)[3]).toBeLessThan(80);
  expect(pixel(el, 153, 153)[3]).toBeLessThan(80);

  // A single root is a grey disc in the middle with its children round it in their colours.
  const one = host();
  plot(one, {
    ...pie,
    width: 200,
    height: 200,
    marks: [
      sunburst({
        ...fromTree({
          name: 'All',
          children: [
            { name: 'x', value: 1 },
            { name: 'y', value: 1 },
          ],
        }),
        colors: [RED, BLUE],
      }),
    ],
    use: [c => ((chart = c), { destroy() {} })],
  });
  expect(chart.hit(100, 100, 0)!.row).toBe(0);
  expect(chart.hit(100, 80, 0)!.row).toBe(0);
  expect(chart.hit(180, 100, 0)!.row).toBe(1);
  expect(chart.hit(20, 100, 0)!.row).toBe(2);
  expect(pixel(one, 100, 80)[0]).toBe(pixel(one, 100, 80)[2]);
  expect(pixel(one, 180, 100)[0]).toBe(255);
  expect(pixel(one, 20, 100)[2]).toBe(255);
  expect(labelsOf(one).map(d => d.textContent)).toContain('All');
});

test('trees cope with a nested object inside itself, an only child, an empty branch and an empty last child', () => {
  const loop: { name: string; children: unknown[] } = { name: 'L', children: [] };
  loop.children.push(loop);
  expect(() => fromTree(loop as Parameters<typeof fromTree>[0])).toThrow(/L is among its own children/);
  const shared = { name: 's', value: 1 };
  expect(fromTree(['a', 'b'].map(name => ({ name, children: [shared] }))).nodes).toEqual([
    'a',
    's',
    'b',
    's',
  ]);

  // An only child takes all of its parent's room, so the leaf of a long chain fills the plot.
  let chart!: Internals;
  const spy: Options['use'] = [c => ((chart = c), { destroy() {} })];
  const deep = Array.from({ length: 10_000 }, (_, i) => i);
  const chain = {
    nodes: deep.map(String),
    parent: deep.map(i => i - 1),
    value: deep.map(() => 1),
    colors: [RED],
  };
  const el = host();
  plot(el, { ...blank, marks: [treemap(chain)], use: spy });
  expect(pixel(el, 50, 50)).toEqual(RED_PIXEL);
  expect(pixel(el, 2, 2)).toEqual(RED_PIXEL);
  expect(chart.hit(50, 50, 0)!.row).toBe(9999);

  // A branch of no size, however deep, takes no ring: the fixture's outer ring stays 50 px wide.
  const empty = Array.from({ length: 1000 }, (_, i) => i);
  const withEmpty = {
    nodes: [...twigs.nodes, ...empty.map(i => `z${i}`)],
    parent: [...twigs.parent, ...empty.map(i => (i ? 3 + i : -1))],
    value: [...twigs.value, ...empty.map(() => 0)],
  };
  const rings = host();
  plot(rings, {
    ...pie,
    width: 200,
    height: 200,
    marks: [sunburst({ ...withEmpty, colors: [RED, BLUE] })],
    use: spy,
  });
  expect(pixel(rings, 153, 47)[0]).toBe(255);
  expect(pixel(rings, 153, 47)[3]).toBeGreaterThan(150);
  expect(chart.hit(153, 47, 0)!.row).toBe(1);
  expect(chart.hit(125, 100, 0)!.row).toBe(0);

  // Six equal nodes and one of no size: the sixth ends the turn and the seventh is not there.
  const asked: number[] = [];
  const seven = host();
  plot(seven, {
    ...pie,
    width: 200,
    height: 200,
    marks: [
      sunburst({
        nodes: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
        parent: [-1, -1, -1, -1, -1, -1, -1],
        value: [1, 1, 1, 1, 1, 1, 0],
        colors: [RED],
        text: row => (asked.push(row), ''),
      }),
    ],
    use: spy,
  });
  expect(asked.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(chart.hit(98, 20, 0)!.row).toBe(5);
  expect(chart.hit(102, 20, 0)!.row).toBe(0);
});

test('a point on the edge of the plot area is drawn whole, and a bar beside it is still cut there', () => {
  const el = host();
  plot(el, {
    ...frame,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    marks: [
      bar({ x1: [0], x2: [4], y1: [0], y2: [2], color: BLUE }),
      dots({ x: [10], y: [1], r: [4], color: RED }),
    ],
  });
  expect(pixel(el, 92, 8)).toEqual(RED_PIXEL);
  expect(pixel(el, 20, 12)).toEqual([0, 0, 255, 255]);
  expect(pixel(el, 20, 8)).toEqual([0, 0, 0, 0]);
});

test('points drawn by WebGL overhang the plot area as far as on the canvas', () => {
  const el = host();
  plot(el, { ...frame, margin: { top: 10, right: 10, bottom: 10, left: 10 }, marks: [pile(30_000)] });
  expect(el.querySelectorAll('canvas')[1]!.style.clipPath).toBe('inset(7px)');
});

test('the margin a hull of edges needs is the one a walk over every edge finds', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let round = 0; round < 200; round++) {
    const edges = Array.from({ length: 1 + Math.floor(random() * 40) }, () => ({
      u: Math.round(random() * 20) / 20,
      half: random() * 100,
    }));
    const left = (q: number) => (c: { u: number; half: number }) =>
      c.u < 1 ? (c.half - c.u * q) / (1 - c.u) : 0;
    const right = (q: number) => (c: { u: number; half: number }) =>
      c.u > 0 ? (c.half - (1 - c.u) * q) / c.u : 0;
    const ordered = [...edges].sort((p, q) => p.u - q.u || p.half - q.half);
    for (const list of [edges, ordered]) {
      const [us, hs] = [list.map(c => c.u), list.map(c => c.half)];
      const sides = [hull(us, hs, u => u < 1), hull(us, hs, u => u > 0)];
      for (const [i, of] of [left, right].entries())
        for (const q of [-50, 0, 30, 150, 400]) {
          const f = of(q);
          const found = sides[i]!.length ? f(most(sides[i]!, f)!) : 0;
          expect(Math.max(found, 0), `${round} ${q}`).toBeCloseTo(Math.max(0, ...edges.map(f)));
        }
    }
  }
});

test('a dot of radius 32 at each corner of a fitted scatter is drawn whole, filled or ringed', () => {
  for (const ring of [undefined, 4]) {
    const { el, c } = fitted({ marks: [cornered(32, { ring })] });
    for (const [x, y] of outerEdges(c, ring ? 33 : 30))
      expect(isRed(pixel(el, x!, y!)), `${ring} at ${x}, ${y}`).toBe(true);
    const { top, right, bottom, left } = c.margin();
    expect(Math.min(top, right, bottom, left)).toBeGreaterThanOrEqual(32 + (ring ?? 0) / 2 - 1e-9);
  }
});

test('dots drawn by WebGL at the corners of a fitted scatter are drawn whole', () => {
  const n = 20_004;
  const [x, y, r] = [new Float64Array(n).fill(5), new Float64Array(n).fill(0.5), new Float64Array(n).fill(1)];
  x.set([0, 10, 0, 10]);
  y.set([0, 0, 1, 1]);
  r.set([32, 32, 32, 32]);
  const { el, c } = fitted({ marks: [dots({ x, y, r, color: RED })] });
  const layer = el.querySelectorAll('canvas')[1]!;
  for (const [px, py] of outerEdges(c, 30)) {
    expect(isRed(pixel(el, px!, py!, 1)), `${px}, ${py}`).toBe(true);
    expect(pixel(el, px!, py!)[3]).toBe(0);
  }
  const inset = layer.style.clipPath.match(/[\d.]+(?=px)/g)!.map(Number);
  const { top, right, bottom, left } = c.margin();
  for (const [i, side] of [top, right, bottom, left].entries())
    expect(inset[i]).toBeLessThanOrEqual(side - 32 + 1e-3);
});

test('a small dot at a corner and a large one in the middle leave the margins and the domain as they are', () => {
  const middle = (r: number) =>
    fitted({ marks: [dots({ x: [0, 5, 10], y: [0, 0.5, 1], r: [3, r, 3], color: RED })] }).c.margin();
  expect(middle(32)).toEqual(middle(3));
  const nice = (r: number) =>
    fitted({ x: { domain: 'nice', label: '' }, y: { domain: 'nice', label: '' }, marks: [cornered(r)] }).c;
  const [big, small] = [nice(32), nice(3)];
  expect(big.domain()).toEqual(small.domain());
  expect(big.margin()).not.toEqual(small.margin());
});

test('the margins dots take hold still while the view zooms and pans, by update and by gesture', async () => {
  const { el, chart, c } = fitted({ marks: [cornered(32)], use: [zoom()] });
  const margins = new Set([JSON.stringify(c.margin())]);
  for (const x of [
    [0, 5],
    [2, 7],
    [4.5, 5],
    [9, 10],
  ] as const) {
    chart.update({ view: { x: [...x] } });
    margins.add(JSON.stringify(c.margin()));
  }
  chart.update({ view: undefined });
  wheel(el, 150, 150, -300, { ctrlKey: true });
  await nextFrame();
  drag(el, [150, 150], [100, 150]);
  await nextFrame();
  expect(c.view().x).not.toEqual([0, 10]);
  margins.add(JSON.stringify(c.margin()));
  expect(margins.size).toBe(1);
});

test('the margins dots take follow their marks, rings, shown series, domain and frame', () => {
  const plain = fitted({ marks: [cornered(3)] }).c.margin();
  const { chart, c } = fitted({ marks: [cornered(32)] });
  const big = c.margin();
  chart.update({ marks: [cornered(3)] });
  expect(c.margin()).toEqual(plain);
  chart.update({ marks: [cornered(32, { ring: 8 })] });
  expect(c.margin().right).toBeCloseTo(big.right + 4);
  chart.update({
    marks: [dots({ x: [0, 10, 0, 10], y: [0, 0, 1, 1], r: [32, 32, 32, 32], color: RED, label: 'a' })],
  });
  expect(c.margin()).toEqual(big);
  chart.update({ hidden: ['a'] });
  expect(c.margin()).not.toEqual(big);
  chart.update({ hidden: [] });
  expect(c.margin()).toEqual(big);
  chart.update({ x: { domain: [10, 0], label: '' } });
  expect(c.margin()).toEqual(big);
  chart.update({ x: { domain: [0, 20], label: '' } });
  expect(c.margin().right).toBeLessThan(big.right);
  const unit = fitted({
    x: { domain: [0, 1], label: '' },
    marks: [dots({ x: [0, 1], y: [0, 1], r: [32, 32], color: RED })],
  });
  unit.chart.update({ frame: 'blank' });
  expect(unit.c.margin()).toEqual({ top: 8, right: 8, bottom: 8, left: 8 });
});

test('dots on y2 move to y when y2 is left out, and fit its domain', () => {
  const { chart, c } = fitted({
    y2: { domain: [0, 100], label: '' },
    marks: [dots({ x: [5, 5], y: [0, 100], r: [32, 32], color: RED, yAxis: 'y2' })],
  });
  expect(Math.min(c.margin().top, c.margin().bottom)).toBeGreaterThanOrEqual(32);
  const onY = fitted({ marks: [dots({ x: [5, 5], y: [0, 100], r: [32, 32], color: RED })] }).c.margin();
  chart.update({ y2: undefined });
  expect(c.margin()).toEqual(onY);
  expect(onY.top).toBeLessThan(32);
});
