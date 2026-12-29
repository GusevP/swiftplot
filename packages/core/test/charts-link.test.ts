import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import {
  areaChart,
  barChart,
  lineChart,
  mount,
  mountBare,
  scatterChart,
  type EasyChart as PublicChart,
  type PlotOptions,
} from '../src/charts/index.js';
import { pieChart } from '../src/charts/parts.js';
import { candlestickChart } from '../src/charts/candlestick.js';
import { histogramChart } from '../src/charts/distribution.js';
import { heatmapChart } from '../src/charts/heatmap.js';
import { comboChart } from '../src/charts/combo.js';
import { extentOver, loupe, loupeOf as loupeWith } from '../src/features/loupe.js';
import '../src/loupe.js';
import '../src/syncing.js';
import { nearTexts } from '../src/features/tooltip.js';
import {
  a11y,
  bar,
  dots,
  heatmap,
  line,
  linked,
  type Link,
  nearestOnLine,
  plot,
  sync,
  ticks,
  time,
  tooltip,
  zoom,
} from '../src/index.js';
import type { TooltipSeries } from '../src/features/tooltip.js';
import type { Axis, Feature, Hover, Internals, Layout, Mark, Options, Span } from '../src/types.js';
import { dark } from '../src/theme.js';
import {
  isBold,
  click,
  doubleClick,
  drag,
  host,
  hover,
  loupeBox,
  rangeOf,
  stripOf,
  loupeTexts,
  nextFrame,
  pixel,
  press as pointing,
  tap,
  runOf,
  shows as boxShows,
  tipOf,
  tipBoxOf,
  tipRowsOf,
  wheel,
} from './helpers.js';
import { dataOf, groupOf, keys, said, viewData } from './keyboard.js';
import schema from '../schema.json';
import {
  CHARTS,
  SPECIMENS_15,
  SPECIMENS_16,
  SPECIMENS_17,
  SPECIMENS_24,
  SPECIMENS_18,
  SPECIMENS_18_TEXT,
  SPECIMENS_20,
  PADDING,
  REACH_KINDS,
  answered,
} from './acceptance.js';
import * as swiftplot from '../src/index.js';
import {
  A11Y_BOX,
  AXES,
  BARE,
  BLUE,
  BOX,
  FOCUS_THROWS,
  FOUR,
  GREEN,
  HOVER_KINDS,
  KEPT,
  KG,
  LIT,
  LOCALE_KINDS,
  type Loose,
  METRES,
  PARTS,
  RED,
  ROOMY,
  SPREAD,
  ZERO,
  candles,
  coveredAxes,
  crossAt,
  day,
  errorBars,
  explicit,
  fontedAs,
  heard,
  internalsOf,
  linkedBarsOf,
  linkedLineOf,
  narrower,
  out,
  spans,
  takers,
  throwing,
  tipColors,
  tipRows,
  tipText,
  zoomIn,
} from './charts-support.js';

afterEach(() => {
  vi.restoreAllMocks();
});

test('linked bars whose data is replaced under a linked hover light the bar of that day in its new place', () => {
  const link = sync();
  const a = linkedLineOf(link, FOUR);
  const b = linkedBarsOf(link, FOUR);
  hover(a.el, 36, 50);
  expect(pixel(b.el, 37, 95)).toEqual(LIT);
  b.chart.update({ data: FOUR.toReversed() });
  expect([tipText(b.el), pixel(b.el, 62, 95), pixel(b.el, 37, 95)[3]]).toEqual([
    '2024-01-02 | v: 2',
    LIT,
    77,
  ]);
  b.chart.update({ data: FOUR.filter(r => r.v !== 2) });
  expect(tipText(b.el)).toBeNull();
});

test('sync({ by }) links an hourly line to daily bars: a key of each row by its day, and of two rows of one day the one nearest the x sent', () => {
  const startOfDay = (k: number) => k - (k % 864e5);
  const hourly = Array.from({ length: 13 }, (_, i) => ({ d: new Date(day(1, i * 6)), v: 1 + (i % 4) }));
  const byDay = sync({ by: startOfDay });
  const a = linkedLineOf(byDay, hourly);
  const b = linkedBarsOf(byDay, FOUR);
  // 13 rows over 3 days: row i at i * 100 / 12 px; row 7 is 18:00 on Jan 2.
  hover(a.el, (7 * 100) / 12, 50);
  expect([tipText(b.el), pixel(b.el, 37, 95)]).toEqual(['2024-01-02 | v: 2', LIT]);
  out(a.el);
  hover(b.el, 62, 95);
  expect(crossAt(a.el)).toBe(Math.round((8 * 100) / 12));
  const plain = sync();
  const c = linkedLineOf(plain, hourly);
  const d = linkedBarsOf(plain, FOUR);
  hover(c.el, (7 * 100) / 12, 50);
  expect(tipText(d.el)).toBeNull();
  hover(c.el, (4 * 100) / 12, 50);
  expect([tipText(d.el), pixel(d.el, 37, 95)]).toEqual(['2024-01-02 | v: 2', LIT]);
  const daily = linkedLineOf(byDay, FOUR);
  out(b.el);
  // At 10:00 on Jan 2 the daily line sends that day's key and that x, nearest 12:00 of the hourly rows of the day.
  hover(daily.el, (100 / 3) * (1 + 10 / 24), 50);
  expect(crossAt(a.el)).toBe(Math.round((6 * 100) / 12));
});

const UNSYNCED = [
  'pieChart',
  'funnelChart',
  'radialBarChart',
  'radarChart',
  'sankeyChart',
  'treemapChart',
  'sunburstChart',
];
const SYNC_THROWS = 'sync does not apply, as there is no x axis';
const named = () =>
  (globalThis as Record<symbol, Map<string, unknown> | undefined>)[Symbol.for('swiftplot.sync.1')];

test.each(LOCALE_KINDS as unknown as [string, (el: HTMLElement, p: object) => PublicChart<object>, object][])(
  '%s takes sync made, updated, as a spec and through mount() where it has an x axis, and throws for it where not',
  (name, draw, given) => {
    const key = `every kind: ${name}`;
    const props = { ...given, width: 300, height: 200, animate: false };
    const refused = UNSYNCED.includes(name);
    const expectation = (f: () => unknown) =>
      refused ? expect(f).toThrow(SYNC_THROWS) : expect(f).not.toThrow();
    const made: PublicChart<object>[] = [];
    const keep = (c: PublicChart<object>) => void made.push(c);
    expectation(() => keep(draw(host(), { ...props, sync: key })));
    expectation(() => keep(draw(host(), { ...props, sync: { key: sync(), view: true } })));
    const c = draw(host(), props);
    keep(c);
    expectation(() => c.update({ sync: key }));
    expect(() => c.update({ sync: undefined })).not.toThrow();
    if (name !== 'mount') {
      const { spec } = draw as unknown as { spec: (p: object) => Options };
      expectation(() => spec({ ...given, sync: key }));
      expectation(() => keep(mount(host(), { ...spec(given), sync: key }) as never));
    }
    expect(() => draw(host(), { ...props, sync: 1 })).toThrow(
      'sync takes a string, a link from sync() or { key, view }',
    );
    expect(() => c.update({ sync: { key, by: (k: number) => k } })).toThrow(
      'by is an option of sync(), not of the sync prop',
    );
    for (const m of made) m.destroy();
    expect(named()?.has(key)).not.toBe(true);
  },
);

test.each([
  ['a key', { key: 1 }],
  ['a key and another prop', { key: 'a', at: 1 }],
  ['a view that is not a boolean', { key: 'a', view: 'yes' }],
  ['a list', ['a']],
  ['a number', 0],
  ['true', true],
])('sync throws for %s, made and updated, and keeps the link it had', (_, wrong) => {
  const link = sync();
  const got = heard(link);
  expect(() => linkedLineOf(wrong as never, FOUR)).toThrow(
    'sync takes a string, a link from sync() or { key, view }',
  );
  const line = linkedLineOf(link, FOUR);
  expect(() => line.chart.update({ sync: wrong })).toThrow(
    'sync takes a string, a link from sync() or { key, view }',
  );
  hover(line.el, 36, 50);
  expect(got).toHaveLength(1);
});

test("update({ sync }) to another link leaves the first and joins the other on the same chart, dropping what the first showed; undefined leaves; an equal object or '' changes nothing", () => {
  const [a, b] = [sync(), sync()];
  const sender = linkedLineOf(a, FOUR);
  const line = linkedLineOf(a, FOUR);
  const [gotA, gotB] = [heard(a), heard(b)];
  const drawn = line.chart.chart;
  hover(sender.el, 36, 50);
  expect(crossAt(line.el)).not.toBeNull();
  line.chart.update({ sync: { key: a } });
  line.chart.update({ sync: a });
  expect(crossAt(line.el)).not.toBeNull();
  line.chart.update({ sync: b });
  expect(crossAt(line.el)).toBeNull();
  out(sender.el);
  gotA.length = 0;
  hover(line.el, 62, 50);
  expect([gotA, gotB.map(m => !!m)]).toEqual([[], [true]]);
  expect(crossAt(sender.el)).toBeNull();
  line.chart.update({ sync: undefined });
  expect(gotB.map(m => !!m)).toEqual([true, false]);
  out(line.el);
  hover(line.el, 36, 50);
  out(line.el);
  expect([gotA.length, gotB.length]).toEqual([0, 2]);
  line.chart.update({ sync: { key: a, view: false } });
  hover(line.el, 62, 50);
  expect(crossAt(sender.el)).not.toBeNull();
  expect(line.chart.chart).toBe(drawn);
  out(line.el);
  const empty = linkedLineOf('', FOUR);
  const other = linkedLineOf('', FOUR);
  hover(empty.el, 36, 50);
  expect(crossAt(other.el)).not.toBeNull();
  for (const c of [sender, line, empty, other]) c.chart.destroy();
  expect(named()?.has('')).not.toBe(true);
});

test('sync given by update() to a chart made without it joins with no rebuild, and a remount or a failed update keeps the link', () => {
  const [a, b] = [sync(), sync()];
  const gotB = heard(b);
  const sender = linkedLineOf(a, FOUR);
  const el = host();
  const late = lineChart(el, { ...BARE, data: FOUR, x: 'd', y: 'v' } as never);
  const drawn = late.chart;
  late.update({ sync: a });
  expect(late.chart).toBe(drawn);
  hover(sender.el, 36, 50);
  const shown = crossAt(el);
  expect(shown).not.toBeNull();
  out(sender.el);
  late.update({ zoom: true } as never);
  expect(late.chart).not.toBe(drawn);
  hover(sender.el, 36, 50);
  expect(crossAt(el)).toBe(shown);
  out(sender.el);
  expect(() => late.update({ sync: b, grid: 'z' } as never)).toThrow(
    "grid takes true, false, 'x', 'y' or 'both'",
  );
  hover(sender.el, 36, 50);
  expect(crossAt(el)).toBe(shown);
  out(sender.el);
  hover(el, 36, 50);
  expect(gotB).toEqual([]);
  expect(crossAt(sender.el)).toBe(shown);
});

test("an app's pointer wins over a linked hover where both give an x, and onPointerChange hears the user's own pointer only", () => {
  const link = sync();
  const rows = [0, 1, 2, 3].map(d => ({ d, v: d + 1 }));
  const sender = linkedLineOf(link, rows);
  const alone = linkedLineOf(sync(), rows, { pointer: { x: 3 } });
  const onPointerChange = vi.fn();
  const line = linkedLineOf(link, rows, { pointer: { x: 3 }, onPointerChange });
  hover(sender.el, 36, 50);
  const given = crossAt(line.el);
  line.chart.update({ pointer: null });
  const shown = crossAt(line.el);
  expect([given, shown]).toEqual([crossAt(alone.el), expect.any(Number)]);
  expect(shown).not.toBe(given);
  line.chart.update({ pointer: { x: 3 } });
  expect(crossAt(line.el)).toBe(given);
  out(sender.el);
  expect(onPointerChange).not.toHaveBeenCalled();
  hover(line.el, 36, 50);
  expect(onPointerChange).toHaveBeenCalledTimes(1);
});

test('mount() and mountBare() take sync: a move over one shows the crosshair on the other, and a key a lineChart sends', () => {
  const key = 'mount and bare';
  const marks = [line({ x: [0, 1, 2, 3], y: [1, 2, 3, 4], label: 'a', color: RED })];
  const frame = {
    ...BOX,
    x: { domain: [0, 3] as Span, label: '' },
    y: { domain: [0, 4] as Span, label: '' },
  };
  const plotted = host();
  const bare = host();
  const charts = [
    mount(plotted, { ...frame, animate: false, marks, sync: key }),
    mountBare(bare, {
      ...frame,
      marks,
      sync: key,
      tooltip: { mode: 'x', title: String, value: String },
    }),
  ];
  const got = heard(named()!.get(key) as Link);
  hover(plotted, 70, 50);
  expect(crossAt(bare)).not.toBeNull();
  expect(got).toEqual([{ x: expect.any(Number), key: expect.any(Number) }]);
  out(plotted);
  hover(bare, 70, 50);
  expect(crossAt(plotted)).not.toBeNull();
  out(bare);
  for (const c of charts) c.destroy();
  expect(() => mount(host(), { ...frame, marks, use: [linked('own')], sync: key })).toThrow(
    'linked: one per chart',
  );
  const own = mount(host(), { ...frame, marks, use: [linked('own')] });
  expect(() => own.update({ sync: key })).toThrow('linked: one per chart');
  own.destroy();
});

test("mount() and mountBare() sync in mode 'nearest' sends the row its tooltip's own reach finds past the chart's reach of 0, and none past the tooltip's", () => {
  const marks = [dots({ x: [1], y: [2], r: [2], color: RED })];
  const frame = {
    ...BOX,
    x: { domain: [0, 3] as Span, label: '' },
    y: { domain: [0, 4] as Span, label: '' },
  };
  const tooltip = { mode: 'nearest' as const, text: () => 'here', reach: 30 };
  for (const open of [mount, mountBare] as const) {
    const link = sync();
    const got = heard(link);
    const el = host();
    const c = (open as typeof mountBare)(el, { ...frame, marks, sync: link, reach: 0, tooltip });
    hover(el, 100 / 3 + 10, 50);
    hover(el, 100 / 3 + 40, 50);
    expect(got).toEqual([{ x: 1, key: 1 }, null]);
    c.destroy();
  }
});

const TEN_DAYS = Array.from({ length: 10 }, (_, i) => ({
  d: `2024-01-${String(i + 1).padStart(2, '0')}`,
  v: 1 + (i % 4),
}));
const CATS = 'abcdefghij'.split('').map((d, i) => ({ d, v: 1 + (i % 4) }));
type Zooming = {
  el: HTMLElement;
  c: PublicChart<object>;
  onViewChange: ReturnType<typeof vi.fn>;
  x(): number[] | undefined;
};
const zoomingOf = (
  sync: unknown,
  more: object = {},
  data: object[] = TEN_DAYS,
  chart: (el: HTMLElement, p: never) => PublicChart<object> = lineChart as never,
): Zooming => {
  const el = host();
  const onViewChange = vi.fn();
  const c = chart(el, { ...BARE, data, x: 'd', y: 'v', zoom: true, sync, onViewChange, ...more } as never);
  return {
    el,
    c,
    onViewChange,
    x: () => (onViewChange.mock.lastCall?.[0] as { x: number[] } | undefined)?.x,
  };
};
/** The windows a link shares, as one more member hears them. */
const windows = (link: Link) => {
  const got: unknown[] = [];
  link.join(
    () => {},
    v => got.push(v),
  );
  return got;
};
const quiet = () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  onTestFinished(() => warn.mockRestore());
  return warn;
};

test('sync with view: two line charts zoom, pan and reset together, each through its own onViewChange, and the receiver sends nothing on', async () => {
  const link = sync();
  const got = windows(link);
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: link, view: true });
  await zoomIn(a.el);
  const zoomed = a.x()!;
  narrower(zoomed, [day(1), day(10)]);
  expect(b.x()).toEqual(zoomed);
  drag(a.el, [30, 50], [60, 50]);
  await nextFrame();
  expect(a.x()).not.toEqual(zoomed);
  expect(b.x()).toEqual(a.x());
  doubleClick(b.el, 50, 50);
  await nextFrame();
  expect(a.x()).toEqual(b.x());
  expect(b.x()![1]! - b.x()![0]!).toBeGreaterThan(zoomed[1]! - zoomed[0]!);
  expect(got).toEqual([
    { kind: 'time', x: zoomed },
    { kind: 'time', x: a.onViewChange.mock.calls[1]![0].x },
    { kind: 'time' },
  ]);
  expect([a.onViewChange.mock.calls.length, b.onViewChange.mock.calls.length]).toEqual([3, 3]);
});

test('a wheel on the receiver of a pan zooms the window it shows and is sent back, and the pan goes on from where its drag began', async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: link, view: true });
  await zoomIn(a.el);
  pointing(a.el, 'pointerdown', 30, 50);
  pointing(a.el, 'pointermove', 50, 50);
  await nextFrame();
  const panned = a.x()!;
  expect(b.x()).toEqual(panned);
  await zoomIn(b.el);
  narrower(b.x()!, panned);
  expect(a.x()).toEqual(b.x());
  pointing(a.el, 'pointermove', 60, 50);
  await nextFrame();
  expect(a.x()![1]! - a.x()![0]!).toBeCloseTo(panned[1]! - panned[0]!, 0);
  expect(b.x()).toEqual(a.x());
  pointing(a.el, 'pointerup', 60, 50);
});

const shownX = (c: { chart: object }) => {
  const i = internalsOf(c);
  return i.view().x.map(v => i.real('x', v));
};

test('a chart made later takes the last window and sends nothing, unless it has a view of its own, which keeps it through a remount and is told the window; view off neither takes nor sends, and turned on takes it', async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  await zoomIn(a.el);
  const got = windows(link);
  got.length = 0;
  const late = zoomingOf({ key: link, view: true });
  expect(late.x()).toEqual(a.x());
  const own = zoomingOf({ key: link, view: true }, { view: { x: [day(2), day(4)] } });
  const drawn = own.c.chart;
  own.c.update({ tooltip: false } as never);
  expect(own.c.chart).not.toBe(drawn);
  const off = zoomingOf({ key: link });
  expect(own.onViewChange.mock.calls).toEqual([[{ x: a.x() }], [{ x: a.x() }]]);
  expect([shownX(own.c), off.onViewChange.mock.calls.length]).toEqual([[day(2), day(4)], 0]);
  await zoomIn(off.el);
  expect([got, a.onViewChange.mock.calls.length]).toEqual([[], 1]);
  await zoomIn(a.el);
  expect(off.onViewChange).toHaveBeenCalledTimes(1);
  expect(got).toHaveLength(1);
  off.c.update({ sync: { key: link, view: true } });
  expect(off.x()).toEqual(a.x());
  await zoomIn(off.el);
  expect(a.x()).toEqual(off.x());
  expect(got).toHaveLength(2);
});

test.each([
  ['a string', () => 'the only chart'],
  ['a link', () => sync()],
])(
  'the only chart of %s hands its window to one made later, also once an update made it again or was refused',
  async (_, made) => {
    const shared = { key: made(), view: true };
    const el = host();
    const onViewChange = vi.fn();
    const a = mount(el, { ...explicit(), sync: shared, onViewChange, use: [zoom()] });
    const whole = shownX(a);
    await zoomIn(el);
    const zoomed = onViewChange.mock.lastCall![0].x;
    narrower(zoomed, whole);
    const remade = (change: () => void) => {
      const drawn = a.chart;
      change();
      expect(a.chart).not.toBe(drawn);
      const b = mount(host(), { ...explicit(), sync: shared });
      expect([shownX(b), shownX(a)]).toEqual([zoomed, zoomed]);
      b.destroy();
    };
    const refused = (more: object) =>
      remade(() => expect(() => a.update({ marks: [throwing], ...more })).toThrow('boom'));
    remade(() => a.update({ tooltip: false }));
    refused({});
    refused({ tooltip: true });
    refused({ tooltip: true, sync: { key: 'refused', view: true } });
    expect(named()?.has('refused')).not.toBe(true);
    expect(onViewChange).toHaveBeenCalledTimes(1);
  },
);

test('a string lets go of its window with its last chart, re-keyed, unlinked or destroyed, also by an update of its own', async () => {
  const key = 'let go';
  const shared = { key, view: true };
  const zoomed = async () => {
    const z = zoomingOf(shared);
    expect(shownX(z.c)).toEqual([day(1), day(10)]);
    await zoomIn(z.el);
    return z;
  };
  const gone = () => expect([key, 'moved to'].map(k => !!named()?.has(k))).toEqual([false, false]);
  for (const more of [{}, { tooltip: false }]) {
    for (const sync of [{ key: 'moved to', view: true }, undefined]) {
      const z = await zoomed();
      z.c.update({ ...more, sync } as never);
      expect([key, 'moved to'].map(k => !!named()?.has(k))).toEqual([false, !!sync]);
      z.c.destroy();
      gone();
    }
    const z = await zoomed();
    z.c.update(more as never);
    z.c.destroy();
    gone();
  }
  let leaves = () => {};
  const leaving: Feature = () => (leaves(), { destroy() {} });
  const m = mount(host(), { ...explicit(), sync: shared, use: [leaving] });
  leaves = vi.fn(() => m.destroy());
  m.update({ tooltip: false });
  expect(leaves).toHaveBeenCalledTimes(1);
  gone();
  expect(shownX(zoomingOf(shared).c)).toEqual([day(1), day(10)]);
});

test('a chart with a view of its own is told each window received, live, re-keyed and as view turns on, and shows one only when its app gives it back', async () => {
  const [link, other] = [sync(), sync()];
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: other, view: true });
  await zoomIn(b.el);
  const own = zoomingOf({ key: link, view: true }, { view: { x: [day(2), day(4)] } });
  await zoomIn(a.el);
  expect([own.x(), shownX(own.c)]).toEqual([a.x(), [day(2), day(4)]]);
  own.c.update({ view: { x: [day(2), day(4)] } });
  expect(shownX(own.c)).toEqual([day(2), day(4)]);
  own.c.update({ sync: { key: other, view: true } });
  expect([own.x(), shownX(own.c)]).toEqual([b.x(), [day(2), day(4)]]);
  own.c.update({ tooltip: false, sync: { key: link, view: true } } as never);
  expect([own.x(), shownX(own.c)]).toEqual([a.x(), [day(2), day(4)]]);
  own.c.update({ tooltip: true, sync: { key: other, view: true } } as never);
  expect([own.x(), shownX(own.c)]).toEqual([b.x(), [day(2), day(4)]]);
  own.c.update({ sync: { key: link } });
  own.c.update({ sync: { key: link, view: true } });
  expect([own.x(), shownX(own.c)]).toEqual([a.x(), [day(2), day(4)]]);
  expect(own.onViewChange).toHaveBeenCalledTimes(5);
  own.onViewChange.mockImplementation(v => own.c.update({ view: v }));
  await zoomIn(a.el);
  expect([own.x(), shownX(own.c)]).toEqual([a.x(), a.x()]);
  doubleClick(a.el, 50, 50);
  await nextFrame();
  expect([own.x(), shownX(own.c)]).toEqual([
    [day(1), day(10)],
    [day(1), day(10)],
  ]);
  expect(own.onViewChange).toHaveBeenCalledTimes(7);
});

test('spec() given sync with view and a view of its own tells its onViewChange the window received and keeps its view', async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  const onViewChange = vi.fn();
  const chart = plot(
    host(),
    lineChart.spec({
      ...BARE,
      data: TEN_DAYS,
      x: 'd',
      y: 'v',
      view: { x: [day(2), day(4)] },
      onViewChange,
      sync: { key: link, view: true },
    }),
  );
  await zoomIn(a.el);
  expect([onViewChange.mock.lastCall?.[0].x, shownX({ chart })]).toEqual([a.x(), [day(2), day(4)]]);
});

test('a chart that an update gives sync with view takes the window shown and each one moved after', async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  await zoomIn(a.el);
  const b = zoomingOf(undefined);
  b.c.update({ sync: { key: link, view: true } });
  expect(b.x()).toEqual(a.x());
  await zoomIn(a.el);
  expect(b.x()).toEqual(a.x());
});

test('a first sync with view given in one update with a new onViewChange tells the window to the new one alone', async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  await zoomIn(a.el);
  for (const more of [{}, { tooltip: false }]) {
    const b = zoomingOf(undefined);
    const fresh = vi.fn();
    b.c.update({ sync: { key: link, view: true }, onViewChange: fresh, ...more } as never);
    expect(fresh.mock.calls.map(([v]) => (v as { x: number[] }).x)).toEqual([a.x()]);
    expect(b.onViewChange).not.toHaveBeenCalled();
  }
});

test('one update that turns an x of numbers into dates and joins a zoomed link of dates shows its window and tells the new onViewChange', async () => {
  const warn = quiet();
  const [numbers, dates] = [sync(), sync()];
  const a = zoomingOf({ key: dates, view: true });
  await zoomIn(a.el);
  const b = zoomingOf(
    { key: numbers, view: true },
    {},
    TEN_DAYS.map((r, i) => ({ ...r, d: i })),
  );
  const fresh = vi.fn();
  b.c.update({ data: TEN_DAYS, sync: { key: dates, view: true }, onViewChange: fresh } as never);
  expect([fresh.mock.lastCall?.[0].x, shownX(b.c)]).toEqual([a.x(), a.x()]);
  expect([b.onViewChange.mock.calls.length, warn.mock.calls.length]).toEqual([0, 0]);
});

test("a chart zoomed on its own that turns view on shows the shared window, keeps it through a remount, and takes another link's as a remount switches to it", async () => {
  const [link, other] = [sync(), sync()];
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: link });
  const c = zoomingOf({ key: other, view: true });
  await zoomIn(b.el);
  await zoomIn(a.el);
  await zoomIn(a.el);
  for (let i = 0; i < 3; i++) await zoomIn(c.el);
  b.c.update({ sync: { key: link, view: true } });
  expect([b.x(), shownX(b.c)]).toEqual([a.x(), a.x()]);
  b.c.update({ tooltip: false } as never);
  expect(shownX(b.c)).toEqual(a.x());
  b.c.update({ tooltip: true, sync: { key: other, view: true } } as never);
  expect([b.x(), shownX(b.c)]).toEqual([c.x(), c.x()]);
});

test.each([
  ['view turned off', (link: Link) => ({ key: link })],
  ['another link', () => ({ key: sync(), view: true })],
])('a window a chart with no room received is dropped by %s before it has room', async (_, next) => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: link, view: true }, { width: 0 });
  await zoomIn(a.el);
  b.c.update({ sync: next(link) });
  b.c.update({ width: 100 } as never);
  await nextFrame();
  expect(b.onViewChange).not.toHaveBeenCalled();
  expect(shownX(b.c)).toEqual([day(1), day(10)]);
});

test('a link given in sync with view must show windows', () => {
  const bare = { join: () => () => {}, send() {} };
  expect(() =>
    lineChart(host(), { ...BARE, data: TEN_DAYS, x: 'd', y: 'v', sync: { key: bare, view: true } } as never),
  ).toThrow(new TypeError('lineChart: sync takes a string, a link from sync() or { key, view }'));
  lineChart(host(), { ...BARE, data: TEN_DAYS, x: 'd', y: 'v', sync: { key: bare } } as never).destroy();
});

test('receivers whose app writes each window back as their view send nothing on', async () => {
  const link = sync();
  const got = windows(link);
  const echoing = () => {
    const z = zoomingOf({ key: link, view: true });
    z.onViewChange.mockImplementation(v => z.c.update({ view: v }));
    return z;
  };
  const [a, b] = [echoing(), echoing()];
  await zoomIn(a.el);
  expect(b.x()).toEqual(a.x());
  expect([a.onViewChange.mock.calls.length, b.onViewChange.mock.calls.length, got.length]).toEqual([1, 1, 1]);
});

test.each([
  ['re-keys', (z: Zooming, other: Link) => z.c.update({ sync: { key: other, view: true } })],
  ['remounts', (z: Zooming) => z.c.update({ tooltip: false } as never)],
  [
    'remounts on another link',
    (z: Zooming, other: Link) => z.c.update({ tooltip: false, sync: { key: other, view: true } } as never),
  ],
])(
  'a sender whose onViewChange %s shares the gesture with the link it was made on and no other',
  async (_, change) => {
    const [link, other] = [sync(), sync()];
    const [got, elsewhere] = [windows(link), windows(other)];
    const a = zoomingOf({ key: link, view: true });
    const b = zoomingOf({ key: link, view: true });
    const c = zoomingOf({ key: other, view: true });
    a.onViewChange.mockImplementationOnce(() => change(a, other));
    await zoomIn(a.el);
    const zoomed = a.onViewChange.mock.calls[0]![0].x;
    narrower(zoomed, [day(1), day(10)]);
    expect([b.x(), got, elsewhere, c.onViewChange.mock.calls.length]).toEqual([
      zoomed,
      [{ kind: 'time', x: zoomed }],
      [],
      0,
    ]);
  },
);

const TWENTY_DAYS = Array.from({ length: 20 }, (_, i) => ({
  d: `2024-01-${String(i + 1).padStart(2, '0')}`,
  v: 1 + (i % 4),
}));

test('a reset that the sender echoes back as its view resets live and late peers of a wider domain to their own', async () => {
  const link = sync();
  const got = windows(link);
  const a = zoomingOf({ key: link, view: true });
  a.onViewChange.mockImplementation(v => a.c.update({ view: v }));
  const b = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
  await zoomIn(a.el);
  expect(b.x()).toEqual(a.x());
  doubleClick(a.el, 50, 50);
  await nextFrame();
  const late = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
  expect([a.x(), b.x(), shownX(b.c), shownX(late.c), got.at(-1)]).toEqual([
    [day(1), day(10)],
    [day(1), day(20)],
    [day(1), day(20)],
    [day(1), day(20)],
    { kind: 'time' },
  ]);
});

test.each([
  [
    'a window received that its domain clamps',
    async (a: Zooming) => {
      await zoomIn(a.el);
      await zoomIn(a.el);
      wheel(a.el, 50, 50, 300, { ctrlKey: true });
      await nextFrame();
    },
  ],
  [
    'a view of its app equal to its domain',
    async (a: Zooming, b: Zooming) => {
      await zoomIn(a.el);
      b.c.update({ view: { x: [day(6), day(15)] } });
    },
  ],
])(
  'a y zoom and pan on a chart whose x is held at its domain by %s send nothing, and a late peer takes the zoom kept',
  async (_, hold) => {
    const link = sync();
    const got = windows(link);
    const a = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
    const b = zoomingOf({ key: link, view: true }, { zoom: { axes: 'y' } }, TWENTY_DAYS.slice(5, 15));
    await hold(a, b);
    const [zoomed, sent] = [shownX(a.c), got.length];
    narrower(zoomed, [day(1), day(20)]);
    expect([shownX(b.c), internalsOf(b.c).windowed('x')]).toEqual([[day(6), day(15)], true]);
    const told = b.onViewChange.mock.calls.length;
    await zoomIn(b.el);
    drag(b.el, [50, 30], [50, 60]);
    await nextFrame();
    const late = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
    expect(b.onViewChange.mock.calls.length).toBe(told + 2);
    expect([shownX(b.c), shownX(a.c), got.length, shownX(late.c)]).toEqual([
      [day(6), day(15)],
      zoomed,
      sent,
      zoomed,
    ]);
  },
);

test('a wheel zoom out to the whole domain of the sender shows that span on wider peers, live and late', async () => {
  const link = sync();
  const got = windows(link);
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
  await zoomIn(a.el);
  wheel(a.el, 50, 50, 3000, { ctrlKey: true });
  await nextFrame();
  const late = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
  expect([shownX(a.c), shownX(b.c), shownX(late.c), got.at(-1)]).toEqual([
    [day(1), day(10)],
    [day(1), day(10)],
    [day(1), day(10)],
    { kind: 'time', x: [day(1), day(10)] },
  ]);
  expect(internalsOf(a.c).windowed('x')).toBe(true);
  doubleClick(a.el, 50, 50);
  await nextFrame();
  const sent = got.length;
  const later = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
  expect([internalsOf(a.c).windowed('x'), shownX(b.c), shownX(late.c), shownX(later.c), got.at(-1)]).toEqual([
    false,
    [day(1), day(20)],
    [day(1), day(20)],
    [day(1), day(20)],
    { kind: 'time' },
  ]);
  doubleClick(a.el, 50, 50);
  await nextFrame();
  expect(got.length).toBe(sent);
  a.c.update({ data: TWENTY_DAYS } as never);
  expect(shownX(a.c)).toEqual([day(1), day(20)]);
});

test('a reset heard by a chart whose x is held at its domain by a window received lets that window go', async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS);
  const b = zoomingOf({ key: link, view: true }, {}, TWENTY_DAYS.slice(5, 15));
  await zoomIn(a.el);
  await zoomIn(a.el);
  wheel(a.el, 50, 50, 300, { ctrlKey: true });
  await nextFrame();
  expect([shownX(b.c), internalsOf(b.c).windowed('x')]).toEqual([[day(6), day(15)], true]);
  doubleClick(a.el, 50, 50);
  await nextFrame();
  expect([shownX(a.c), shownX(b.c), internalsOf(b.c).windowed('x')]).toEqual([
    [day(1), day(20)],
    [day(6), day(15)],
    false,
  ]);
});

test("a peer's reset tells an app holding a view at the whole domain that span, as the chart's own reset does", async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: link, view: true }, { view: { x: [day(1), day(10)] } });
  await zoomIn(a.el);
  b.onViewChange.mockClear();
  doubleClick(a.el, 50, 50);
  await nextFrame();
  expect(b.onViewChange.mock.calls).toEqual([[{ x: [day(1), day(10)] }]]);
});

test('a chart with no room given room, its own view and a new onViewChange in one update keeps that view and tells the new callback the window it received', async () => {
  const link = sync();
  const a = zoomingOf({ key: link, view: true });
  const b = zoomingOf({ key: link, view: true }, { width: 0 });
  await zoomIn(a.el);
  const fresh = vi.fn();
  b.c.update({ width: 100, view: { x: [day(2), day(4)] }, onViewChange: fresh } as never);
  await nextFrame();
  expect([shownX(b.c), fresh.mock.calls, b.onViewChange.mock.calls]).toEqual([
    [day(2), day(4)],
    [[{ x: a.x() }]],
    [],
  ]);
});

test('a line and bars of the same days share the pointer and not the window, which warns once on each', async () => {
  const warn = quiet();
  const link = sync();
  const a = zoomingOf({ key: link, view: true }, {}, FOUR);
  const b = zoomingOf({ key: link, view: true }, { colors: [RED] }, FOUR, barChart as never);
  hover(a.el, 36, 50);
  expect(tipText(b.el)).not.toBeNull();
  out(a.el);
  await zoomIn(a.el);
  await zoomIn(a.el);
  expect(b.onViewChange).not.toHaveBeenCalled();
  await zoomIn(b.el);
  expect(a.onViewChange).toHaveBeenCalledTimes(2);
  expect(warn.mock.calls.map(c => c[0])).toEqual([
    'swiftplot: linked() shows no window of a time x axis on a band one',
    'swiftplot: linked() shows no window of a band x axis on a time one',
  ]);
});

test('spec() given sync with view shares the window through plot()', async () => {
  const link = sync();
  const b = zoomingOf({ key: link, view: true });
  const el = host();
  plot(
    el,
    lineChart.spec({ ...BARE, data: TEN_DAYS, x: 'd', y: 'v', zoom: true, sync: { key: link, view: true } }),
  );
  await zoomIn(el);
  narrower(b.x()!, [day(1), day(10)]);
});

test.each([
  ['the same keys in the same order', true, CATS.map(r => ({ ...r, v: 5 - r.v }))],
  ['the keys reordered', false, CATS.toReversed()],
  ['keys that partly overlap', false, [...CATS.slice(2), { d: 'k', v: 1 }, { d: 'l', v: 2 }]],
  ['as many keys of other values', false, CATS.map(r => ({ ...r, d: r.d.toUpperCase() }))],
] as const)('two band charts with %s: the window shared, %s', async (_, shared, data) => {
  const warn = quiet();
  const link = sync();
  const a = zoomingOf({ key: link, view: true }, {}, CATS, barChart as never);
  const b = zoomingOf({ key: link, view: true }, {}, [...data], barChart as never);
  await zoomIn(a.el);
  expect(b.x()).toEqual(shared ? a.x() : undefined);
  expect(warn.mock.calls.map(c => c[0])).toEqual(
    shared ? [] : ['swiftplot: linked() shows no window of a band x axis on a band one of other keys'],
  );
});

const LAID = { xAxis: { domain: [0, 4] as Span }, yAxis: false as const, horizontal: true };

test('horizontal bars link with a line of the same days both ways, by the category up y: with dates, yAxis.reverse, through spec() and update()', () => {
  const link = sync();
  const got = heard(link);
  const a = linkedLineOf(link, FOUR);
  const b = linkedBarsOf(link, FOUR, LAID);
  const dated = linkedBarsOf(
    link,
    FOUR.map(r => ({ ...r, d: new Date(day(r.v)) })),
    LAID,
  );
  const turned = linkedBarsOf(link, FOUR, { ...LAID, yAxis: { reverse: true } });
  const el = host();
  const spec = mount(el, {
    ...barChart.spec({ ...BARE, ...LAID, data: FOUR, x: 'd', y: 'v' } as never),
    animate: false,
    sync: link,
  });
  hover(a.el, 36, 50);
  for (const c of [b.el, dated.el, turned.el, el]) expect(tipText(c)).toContain('2024-01-02');
  expect([pixel(b.el, 10, 37), pixel(b.el, 10, 12)[3]]).toEqual([LIT, 77]);
  out(a.el);
  got.length = 0;
  hover(b.el, 10, 62);
  expect([got, crossAt(a.el)]).toEqual([[{ key: day(3) }], 67]);
  out(b.el);
  hover(turned.el, 10, 62);
  expect(crossAt(a.el)).toBe(33);
  out(turned.el);
  hover(el, 10, 87);
  expect(crossAt(a.el)).toBe(100);
  out(el);
  const dodged = linkedBarsOf(
    link,
    FOUR.map(r => ({ ...r, w: r.v })),
    { ...LAID, y: ['v', 'w'] },
  );
  hover(a.el, 36, 50);
  expect(tipText(dodged.el)).toContain('2024-01-02');
  out(a.el);
  for (const y of [59, 66]) {
    got.length = 0;
    hover(dodged.el, 10, y);
    expect([got, crossAt(a.el)]).toEqual([[{ key: day(3) }], 67]);
    out(dodged.el);
  }
  b.chart.update({ horizontal: false, xAxis: false, yAxis: BARE.yAxis });
  hover(a.el, 36, 50);
  expect(pixel(b.el, 37, 90)).toEqual(LIT);
  out(a.el);
  b.chart.update(LAID);
  hover(a.el, 70, 50);
  expect(pixel(b.el, 10, 62)).toEqual(LIT);
  spec.destroy();
});

const CELLS = ['a', 'b'].flatMap((c, i) => ['p', 'q'].map((r, j) => ({ c, r, v: 1 + i + 2 * j })));
const linkedGrid = (link: Link, data: object[]) => {
  const el = host();
  heatmapChart(el, { ...BOX, legend: false, data, x: 'c', y: 'r', value: 'v', sync: link } as never);
  return el;
};

test('heatmaps of eleven columns link column 7, whose place is an ulp off its category', () => {
  const link = sync();
  const data = Array.from({ length: 11 }, (_, i) => ({ c: `c${i}`, r: 'p', v: i }));
  const [a, b] = [linkedGrid(link, data), linkedGrid(link, data)];
  hover(a, 68, 50);
  expect(tipText(b)).toBe('c7 · p · v: 7');
});

test('heatmaps link by their columns both ways, showing the first drawn cell of the column; a date column meets a line', () => {
  const link = sync();
  const full = linkedGrid(link, CELLS);
  const holed = linkedGrid(
    link,
    CELLS.filter(r => !(r.c === 'b' && r.r === 'p')),
  );
  hover(full, 75, 25);
  expect(tipText(holed)).toBe('b · q · v: 4');
  out(full);
  hover(holed, 25, 75);
  expect(tipText(full)).toBe('a · p · v: 1');
  out(holed);
  const days = sync();
  const line = linkedLineOf(days, FOUR);
  const dated = linkedGrid(
    days,
    FOUR.map(r => ({ c: r.d, r: 'p', v: r.v })),
  );
  hover(line.el, 36, 50);
  expect(tipText(dated)).toContain('v: 2');
  out(line.el);
  hover(dated, 62, 50);
  expect(crossAt(line.el)).toBe(67);
});

test("mount() and mountBare() sync reads the tooltip's snap of each update: none sends no key, a new one keys at once", () => {
  const marks = [line({ x: [0, 1, 2, 3], y: [1, 2, 3, 4], label: 'a', color: RED })];
  const frame = {
    ...BOX,
    x: { domain: [0, 3] as Span, label: '' },
    y: { domain: [0, 4] as Span, label: '' },
  };
  const tip = { mode: 'x' as const, title: String, value: String };
  for (const open of [mount, mountBare] as const) {
    const link = sync();
    const got = heard(link);
    const el = host();
    const c = (open as typeof mountBare)(el, { ...frame, marks, sync: link, tooltip: tip });
    hover(el, 50, 50);
    c.update({ tooltip: { ...tip, snap: Math.floor } });
    c.update({ tooltip: { ...tip, snap: Math.ceil } });
    expect(got).toEqual([{ x: 1.5 }, { x: 1.5, key: 1 }, { x: 1.5, key: 2 }]);
    c.destroy();
  }
});

test('a default mount() over an unlabelled line sends no key, by or none, and one like it shows the x sent; on a band, the category', () => {
  const marks = [line({ x: [0, 1], y: [0, 1], color: RED })];
  const frame = {
    ...BOX,
    x: { domain: [0, 1] as Span, label: '' },
    y: { domain: [0, 1] as Span, label: '' },
  };
  for (const link of [sync(), sync({ by: () => 0 })]) {
    const got = heard(link);
    const [a, b] = [host(), host()];
    mount(a, { ...frame, marks, sync: link });
    mount(b, { ...frame, marks, sync: link });
    hover(a, 40, 50);
    expect([got, crossAt(b)]).toEqual([[{ x: 0.4 }], 40]);
  }
  const link = sync();
  const got = heard(link);
  const banded = host();
  mount(banded, {
    ...frame,
    x: swiftplot.band({ label: '', categories: ['a', 'b'] }),
    marks,
    sync: link,
  });
  hover(banded, 70, 50);
  expect(got).toEqual([{ key: 'b' }]);
});

test('a receiver that destroys the sender as it leaves its link ends the key change: no throw, no chart made again', () => {
  for (const more of [{}, { zoom: true }]) {
    const [link, other] = [sync(), sync()];
    const a = linkedLineOf(link, FOUR);
    linkedLineOf(link, FOUR, { onHover: (h: unknown) => h || a.chart.destroy() });
    const got = heard(other);
    hover(a.el, 36, 50);
    expect(() => a.chart.update({ sync: other, ...more } as never)).not.toThrow();
    expect(a.el.querySelector('canvas')).toBeNull();
    hover(linkedLineOf(other, FOUR).el, 36, 50);
    expect([got.length, a.el.querySelector('canvas')]).toEqual([1, null]);
  }
});

test('after an update the sender follows the committed sync, whatever a receiver does to it while it leaves', () => {
  for (const act of ['update', 'destroy', 'throw'] as const)
    for (const to of ['removed', 'switched'] as const)
      for (const more of [{}, { zoom: true }]) {
        const [link, other] = [sync(), sync()];
        let armed = true;
        const a = linkedLineOf(link, FOUR);
        const b = linkedLineOf(link, FOUR, {
          onHover: (h: unknown) => {
            if (h || !armed) return;
            if (act === 'update') a.chart.update({ focused: null } as never);
            else if (act === 'destroy') a.chart.destroy();
            else throw new Error('boom');
          },
        });
        const got = heard(other);
        const next = { sync: to === 'removed' ? undefined : other, ...more } as never;
        hover(a.el, 36, 50);
        const update = () => a.chart.update(next);
        if (act === 'throw') {
          expect(update).toThrow('boom');
          hover(a.el, 70, 50);
          expect([crossAt(b.el), got.length]).toEqual([67, 0]);
          armed = false;
          update();
        } else expect(update).not.toThrow();
        if (act === 'destroy') {
          expect([a.el.querySelector('canvas'), got.length]).toEqual([null, 0]);
          continue;
        }
        out(b.el);
        hover(a.el, 36, 50);
        expect([crossAt(b.el), got.length]).toEqual([null, to === 'removed' ? 0 : 1]);
      }
});

test('an update, refresh or destroy made on a chart while it updates waits for that update, on every path out of a link', () => {
  for (const act of ['update', 'resync', 'refresh', 'order', 'destroy', 'throw'] as const)
    for (const to of ['removed', 'switched'] as const)
      for (const more of [{}, { zoom: true }]) {
        const [link, other] = [sync(), sync()];
        let armed = true;
        const laid = vi.fn();
        const told = vi.fn();
        const heights: number[] = [];
        let reorder = false;
        const a = linkedLineOf(link, FOUR, {
          theme: 'auto',
          onHover: told,
          ...(act !== 'update' && {
            onLayout: ({ height }: Layout) => {
              heights.push(height);
              if (act === 'order' && reorder && !(reorder = false)) a.chart.update({ height: 130 } as never);
            },
          }),
        });
        a.el.style.colorScheme = 'light';
        const b = linkedLineOf(link, FOUR, {
          onHover: (h: unknown) => {
            if (h || !armed) return;
            armed = act === 'throw';
            if (act === 'update') a.chart.update({ focused: null, onLayout: laid } as never);
            else if (act === 'resync') a.chart.update({ sync: link } as never);
            else if (act === 'refresh') {
              a.el.style.colorScheme = 'dark';
              a.chart.refresh();
            } else if (act === 'order') a.chart.update({ height: 120 } as never);
            else if (act === 'destroy') {
              a.chart.destroy();
              a.chart.update({ height: 120 } as never);
              a.chart.refresh();
            } else throw new Error('boom');
          },
        });
        const got = heard(other);
        expect(a.el.children.length).toBe(1);
        hover(a.el, 36, 50);
        const update = () => a.chart.update({ sync: to === 'removed' ? undefined : other, ...more } as never);
        if (act === 'throw') {
          expect(update).toThrow('boom');
          expect(a.el.children.length).toBe(1);
          armed = false;
        }
        [told, laid].forEach(f => f.mockClear());
        heights.length = 0;
        reorder = true;
        update();
        if (act === 'destroy') {
          expect([a.el.children.length, got.length, told.mock.calls, heights]).toEqual([0, 0, [], []]);
          continue;
        }
        expect(a.el.children.length).toBe(1);
        if (act === 'update') expect(laid).toHaveBeenCalled();
        if (act === 'refresh') expect(internalsOf(a.chart).theme()).toBe(dark);
        if (act === 'order') expect(heights.at(-1)).toBe(130);
        out(b.el);
        hover(a.el, 36, 50);
        const joined = act === 'resync' ? 'link' : to === 'removed' ? 'none' : 'other';
        expect([crossAt(b.el) !== null, got.length]).toEqual([joined === 'link', joined === 'other' ? 1 : 0]);
        a.chart.destroy();
        expect(a.el.children.length).toBe(0);
      }
});

test('a remount whose leave throws in another chart still syncs once recovered', () => {
  const link = sync();
  let boom = true;
  const a = linkedLineOf(link, FOUR);
  const b = linkedLineOf(link, FOUR, {
    onHover: (h: unknown) => {
      if (!h && boom) throw new Error('boom');
    },
  });
  hover(a.el, 36, 50);
  expect(crossAt(b.el)).toBe(33);
  expect(() => a.chart.update({ zoom: true } as never)).toThrow('boom');
  boom = false;
  hover(a.el, 70, 50);
  expect(crossAt(b.el)).toBe(67);
});

test('sync with a new frame in one update is checked against that frame, for mount() and mountBare()', () => {
  const marks = [line({ x: [0, 1, 2, 3], y: [1, 2, 3, 4], label: 'a', color: RED })];
  const frame = {
    ...BOX,
    x: { domain: [0, 3] as Span, label: '' },
    y: { domain: [0, 4] as Span, label: '' },
  };
  const tooltip = { mode: 'x' as const, title: String, value: String };
  for (const open of [mount, mountBare] as const) {
    const link = sync();
    const sender = host();
    mount(sender, { ...frame, marks, sync: link });
    const el = host();
    const c = (open as typeof mountBare)(el, { ...frame, marks, tooltip, frame: 'blank' });
    expect(() => c.update({ frame: 'axes', sync: link })).not.toThrow();
    hover(sender, 70, 50);
    expect(crossAt(el)).not.toBeNull();
    out(sender);
    expect(() => c.update({ frame: 'blank' })).toThrow('sync does not apply, as there is no x axis');
    hover(sender, 70, 50);
    expect(crossAt(el)).not.toBeNull();
    out(sender);
  }
});

test("mountBare reads the mode of a tooltip given in use: a nearest one shows the dot of another's key", () => {
  const link = sync();
  const marks = [dots({ x: [1, 2, 3], y: [5, 5, 5], r: [3, 3, 3], color: RED, label: 'a' })];
  const frame = {
    ...BOX,
    x: { domain: [0, 4] as Span, label: '' },
    y: { domain: [0, 10] as Span, label: '' },
  };
  const use = () => [tooltip({ mode: 'nearest', text: (_: string, x: number) => `at ${x}` })];
  const [a, b] = [host(), host()];
  mountBare(a, { ...frame, marks, sync: link, use: use() });
  mountBare(b, { ...frame, marks, sync: link, use: use() });
  hover(a, 75, 50);
  expect(tipText(b)).toBe('at 3');
});

test('acceptance: sync of one key links each pair of a time, a linear and a band axis, each an easy chart, at the same key or not at all, and a chart with no x axis refuses it', () => {
  const iso = (n: number) => `2024-01-0${n}`;
  const X_KINDS = {
    time: [lineChart, iso, 'Jan 2, 2024 | v: 2'],
    linear: [scatterChart, (n: number) => day(n), 'v: 1,704,153,600,000, 2'],
    band: [barChart, iso, '2024-01-02 | v: 2'],
  } as const;
  const drawn = (chart: Loose, x: (n: number) => unknown, days: number[], more: object) => {
    const el = host();
    const c = chart(el, { ...KEPT, data: days.map(n => ({ d: x(n), v: n })), x: 'd', y: 'v', ...more });
    return { el, c };
  };
  for (const [from, [sender, sentX]] of Object.entries(X_KINDS))
    for (const [to, [receiver, x, shown]] of Object.entries(X_KINDS)) {
      const key = `pairs: ${from} to ${to}`;
      let layout!: Layout;
      const s = drawn(sender as Loose, sentX, [1, 2, 3, 4], {
        sync: key,
        onLayout: (l: Layout) => (layout = l),
      });
      const full = drawn(receiver as Loose, x, [1, 2, 3, 4], { sync: key });
      const lacking = drawn(receiver as Loose, x, [1, 3, 4], { sync: key });
      const at = from === 'band' ? [layout.xPx!(1), layout.yPx!(1)] : [layout.xPx!(day(2)), layout.yPx!(2)];
      hover(s.el, at[0]!, at[1]!);
      expect([tipText(full.el), tipText(lacking.el), crossAt(lacking.el)], key).toEqual([shown, null, null]);
      out(s.el);
      expect(tipText(full.el), key).toBeNull();
      for (const { c } of [s, full, lacking]) c.destroy();
      expect(named()?.has(key), key).not.toBe(true);
    }
  const key = 'pairs: no x axis';
  const [sender, receiver] = [1, 2].map(() => drawn(lineChart as Loose, iso, [1, 2, 3, 4], { sync: key }));
  expect(() => pieChart(host(), { ...KEPT, ...PARTS, sync: key } as never)).toThrow(
    `pieChart: ${SYNC_THROWS}`,
  );
  hover(sender!.el, 150, 100);
  expect(tipText(receiver!.el)).not.toBeNull();
  out(sender!.el);
  for (const { c } of [sender!, receiver!]) c.destroy();
  expect(named()?.has(key)).not.toBe(true);
});

/** The easy kinds whose marks follow reach: dots, lines, bars, ticks and a radar's corners. */
const REACHED = ['lineChart', 'barChart', 'scatterChart', 'comboChart', 'histogramChart', 'radarChart'];
/** Cells at p u, p w and r u: none at r w. */
const HOLED = {
  data: [
    ['p', 'u'],
    ['p', 'w'],
    ['r', 'u'],
  ].map(([d, h], v) => ({ d, h, v })),
};

test.each(HOVER_KINDS)(
  'acceptance: %s answers anywhere in the plot at reach Infinity and only on a mark at 0 where its marks follow reach, else inside a shape alone at either, and an area nowhere',
  (name, chart, kind) => {
    const given = name === 'heatmapChart' ? { ...kind, ...HOLED } : kind;
    const said = (hit: Hover['hit']) => hit && `${hit.mark.label} ${hit.row}`;
    const answering = (reach?: number, probes: (readonly [number, number])[] = []) => {
      const onHover = vi.fn<(h: Hover | null) => void>();
      let layout!: Layout;
      const el = host();
      chart(el, { ...KEPT, ...given, reach, onHover, onLayout: (l: Layout) => (layout = l) });
      const last = () => onHover.mock.lastCall![0]?.hit ?? null;
      const { left, right, top, bottom } = layout.margin;
      const spots = new Map<string, Hover['hit']>();
      for (let x = left + 2; x < layout.width - right - 1; x += 6)
        for (let y = top + 2; y < layout.height - bottom - 1; y += 6) {
          hover(el, x, y);
          spots.set(`${x},${y}`, last());
        }
      const probed = probes.map(([x, y]) => (hover(el, x, y), said(last())));
      hover(el, left / 2, (top + layout.height - bottom) / 2);
      return { spots, probed, outside: last(), left };
    };
    const where = (spots: Map<string, Hover['hit']>) =>
      [...spots].flatMap(([at, hit]) => (hit ? [`${at} ${hit.mark.label} ${hit.row}`] : []));
    const plain = answering();
    const hits = [...plain.spots].flatMap(([at, hit]) => (hit ? [[at, hit] as const] : []));
    const reached = REACHED.includes(name);
    // On each mark that answers by default: at its anchor, 1 px below the middle of a bar's top; and in a heatmap's gap.
    const known = new Map<string, string | null>();
    for (const [, hit] of hits)
      known.set(`${hit.px},${hit.py + (hit.mark.type === 'bar' ? 1 : 0)}`, said(hit));
    if (name === 'heatmapChart') {
      const [xs, ys] = [new Set(hits.map(([, h]) => h.px)), new Set(hits.map(([, h]) => h.py))];
      const gaps = [...xs].flatMap(x => [...ys].flatMap(y => (known.has(`${x},${y}`) ? [] : [`${x},${y}`])));
      expect(gaps).toHaveLength(1);
      known.set(gaps[0]!, null);
    }
    if (name === 'areaChart') expect(hits).toEqual([]);
    else expect([...known.values()].filter(Boolean)).not.toHaveLength(0);
    const probes = [...known.keys()].map(at => at.split(',').map(Number) as [number, number]);
    const [far, none] = [Infinity, 0].map(reach => answering(reach, probes)) as [typeof plain, typeof plain];
    expect(none.probed).toEqual([...known.values()]);
    expect(far.probed).toEqual([...known.values()]);
    if (!reached) {
      if (name !== 'treemapChart' && name !== 'areaChart') expect(hits.length).toBeLessThan(plain.spots.size);
      expect(where(far.spots)).toEqual(where(plain.spots));
      expect(where(none.spots)).toEqual(where(plain.spots));
      return;
    }
    expect(where(far.spots)).toHaveLength(far.spots.size);
    expect(far.left).toBeGreaterThan(0);
    expect(far.outside).toBeNull();
    const hitAt = (spots: Map<string, Hover['hit']>) => [...spots.keys()].filter(at => spots.get(at));
    const touched = hitAt(none.spots);
    expect(touched.length).toBeLessThan(hitAt(plain.spots).length);
    expect(hitAt(plain.spots)).toEqual(expect.arrayContaining(touched));
    for (const hit of none.spots.values())
      if (hit) expect(hit.distance).toBeLessThanOrEqual({ dots: 4, radar: 2 }[hit.mark.type as string] ?? 0);
  },
);

test('acceptance: the specimens of 0.15 give sync and a focused list to each kind the schema gives them, and reach to each whose marks follow it; every other kind refuses sync and focused', () => {
  const given = (option: string) =>
    SPECIMENS_15.filter(([, name]) => name.endsWith(` ${option}`))
      .map(([kind]) => kind)
      .sort();
  expect(given('sync')).toEqual(takers('sync').sort());
  expect(given('focused')).toEqual(takers('focused').sort());
  expect(given('reach')).toEqual(REACHED.map(name => name.replace(/Chart$/, '')).sort());
  for (const [kind, name, props] of SPECIMENS_15.filter(([, name]) => name.endsWith(' sync'))) {
    const { seen } = answered((el, calls) => (CHARTS[kind] as unknown as Loose)(el, { ...props, ...calls }));
    expect(seen.sent.filter(Boolean), name).not.toHaveLength(0);
  }
  for (const [name, chart, props] of LOCALE_KINDS) {
    const kind = name.replace(/Chart$/, '');
    if (name === 'mount') continue;
    for (const [option, value, refused] of [
      ['sync', 'specimens refused', SYNC_THROWS],
      ['focused', ['a'], FOCUS_THROWS],
    ] as const) {
      const make = () => (chart as unknown as Loose)(host(), { ...props, [option]: value }).destroy();
      if (takers(option).includes(kind)) expect(make, `${name} ${option}`).not.toThrow();
      else expect(make, `${name} ${option}`).toThrow(refused);
    }
  }
});

const shownRows = (el: HTMLElement) => tipRowsOf(el).filter(r => r.style.display === 'contents');
const boldOf = (el: HTMLElement) => shownRows(el).map(isBold);
const COLUMN = [
  { c: 'a', p: 0, q: -2 },
  { c: 'b', p: 3, q: null },
];

test('an upright barChart reads its whole column: a zero bar, a missing one, negative values, a lone series and maxBarWidth', () => {
  const el = host();
  barChart(el, {
    ...BOX,
    legend: false,
    data: COLUMN,
    x: 'c',
    y: ['p', 'q'],
    yAxis: { domain: [-4, 4] },
    maxBarWidth: 10,
  });
  hover(el, 3, 3);
  expect(tipRows(el)).toEqual(['a', 'p: 0', 'q: -2']);
  hover(el, 97, 97);
  expect(tipRows(el)).toEqual(['b', 'p: 3']);
  // The padding either side of a column's capped bars reads that column.
  hover(el, 49, 50);
  expect(tipRows(el)).toEqual(['a', 'p: 0', 'q: -2']);
  hover(el, 51, 50);
  expect(tipRows(el)).toEqual(['b', 'p: 3']);
  const lone = host();
  barChart(lone, { ...BOX, data: [2, 3], yAxis: { domain: [0, 4] } });
  hover(lone, 25, 5);
  expect(tipRows(lone)).toEqual(['0', 'value: 2']);
  const unnamed = host();
  barChart(unnamed, {
    ...BOX,
    data: [{ c: 'a', v: 2 }],
    x: 'c',
    y: { field: 'v', label: '' },
    yAxis: { domain: [0, 4] },
  });
  hover(unnamed, 50, 5);
  expect(shownRows(unnamed).map(r => [...r.children].map(c => c.textContent))).toEqual([['', '2', '', '2']]);
});

test('an upright barChart writes the bar under the pointer in bold, with no row bold above the bars, and keeps its box the same size', () => {
  const el = host();
  barChart(el, {
    ...BOX,
    legend: false,
    data: [{ c: 'a', p: 1, q: 2 }],
    x: 'c',
    y: ['p', 'q'],
    stack: true,
    yAxis: { domain: [0, 4] },
  });
  const width = () => tipBoxOf(el)!.getBoundingClientRect().width;
  hover(el, 40, 90);
  expect(boldOf(el)).toEqual([true, false]);
  const first = width();
  hover(el, 40, 60);
  expect(boldOf(el)).toEqual([false, true]);
  expect(width()).toBe(first);
  hover(el, 60, 60);
  expect([boldOf(el), width()]).toEqual([[false, true], first]);
  hover(el, 40, 10);
  expect([boldOf(el), width()]).toEqual([[false, false], first]);
  expect(tipRows(el)).toEqual(['a', 'p: 1', 'q: 2']);
  // Each row's bold twin is hidden, in the same cells, and read by no one.
  const twins = [...tipBoxOf(el)!.querySelectorAll<HTMLElement>('[aria-hidden="true"]')].filter(
    e => e.tagName === 'DIV',
  );
  expect(twins.map(t => [t.style.visibility, t.style.fontWeight, t.style.gridRow])).toEqual([
    ['hidden', 'bold', '2'],
    ['hidden', 'bold', '2'],
    ['hidden', 'bold', '3'],
    ['hidden', 'bold', '3'],
  ]);
  const line = host();
  lineChart(line, { ...BOX, data: [1, 2] });
  hover(line, 50, 50);
  expect(tipBoxOf(line)!.querySelectorAll('[style*="hidden"]')).toHaveLength(0);
});

test.each(['300', '900'])(
  'under a tooltip weight of %s the bar under the pointer is written bold and the box keeps its size',
  weight => {
    const el = host();
    el.style.cssText = `font-family: system-ui, sans-serif; --swiftplot-tooltip-font-weight: ${weight}`;
    barChart(el, {
      ...BOX,
      width: 400,
      legend: false,
      data: [{ c: 'a', wider: 1, q: 2 }],
      x: 'c',
      y: ['wider', 'q'],
      stack: true,
      yAxis: { domain: [0, 4] },
    });
    const width = () => tipBoxOf(el)!.getBoundingClientRect().width;
    const weights = () => shownRows(el).map(r => getComputedStyle(r.children[0]!).fontWeight);
    hover(el, 40, 10);
    expect(weights()).toEqual([weight, weight]);
    const first = width();
    hover(el, 40, 90);
    expect([weights(), width()]).toEqual([['700', weight], first]);
    hover(el, 40, 60);
    expect([weights(), width()]).toEqual([[weight, '700'], first]);
  },
);

test("the tooltip's box is as wide as its widest row, so no name breaks inside a word", () => {
  // The lines of a cell's text, by the tops of the boxes a range over it gives.
  const lines = (cell: Element) => {
    const range = document.createRange();
    range.selectNodeContents(cell.lastChild!);
    return new Set([...range.getClientRects()].map(r => Math.round(r.top))).size;
  };
  const oneLine = (el: HTMLElement) => {
    const cells = shownRows(el).flatMap(r => [...r.children]);
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.map(lines)).toEqual(cells.map(() => 1));
  };
  const bars = host();
  barChart(bars, {
    width: 300,
    height: 200,
    animate: false,
    data: [{ q: 'Q1', north: 120.5, south: 98.25, west: 1040.75 }],
    x: 'q',
    y: ['north', 'south', 'west'],
  });
  hover(bars, 150, 100);
  oneLine(bars);
  const line = host();
  lineChart(line, {
    width: 300,
    height: 200,
    animate: false,
    data: [
      { x: 0, south: 1.5, celsius: -12.25 },
      { x: 1, south: 2, celsius: 3 },
    ],
    x: 'x',
    y: ['south', 'celsius'],
    tooltip: { value: (v: number) => `${v} mm` },
  });
  hover(line, 50, 100);
  oneLine(line);
  const near = host();
  plot(near, {
    width: 300,
    height: 200,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [dots({ x: [5], y: [0.5], r: [3], color: 'red', label: 'A' })],
    use: [
      tooltip({
        mode: 'nearest',
        text: () => ({
          title: 'A',
          rows: [
            { label: 'Height', value: '180.25 cm' },
            { label: 'Weight', value: '72 kg' },
          ],
        }),
      }),
    ],
  });
  hover(near, 150, 100);
  oneLine(near);
});

test('one containment query per placement serves the bold row and the lit bar, with the tooltip and the focus both on', () => {
  const el = host();
  const c = barChart(el, {
    ...BOX,
    legend: false,
    data: [{ c: 'a', p: 1, q: 2 }],
    x: 'c',
    y: ['p', 'q'],
    stack: true,
    yAxis: { domain: [0, 4] },
    colors: [RED, BLUE],
    hoverColor: GREEN,
  });
  const spy = vi.spyOn(internalsOf(c), 'hit');
  hover(el, 50, 90);
  expect(spy).toHaveBeenCalledTimes(1);
  expect([boldOf(el), pixel(el, 50, 90), pixel(el, 50, 60)[3]]).toEqual([[true, false], LIT, 77]);
  hover(el, 50, 10);
  expect(spy).toHaveBeenCalledTimes(2);
  const off = host();
  const o = barChart(off, {
    ...BOX,
    legend: false,
    data: [1],
    yAxis: { domain: [0, 4] },
    hoverColor: GREEN,
    tooltip: false,
  });
  const once = vi.spyOn(internalsOf(o), 'hit');
  hover(off, 50, 90);
  expect([once.mock.calls.length, pixel(off, 50, 90)]).toEqual([1, LIT]);
});

test('a tooltip that reads by x over no bar asks for no containment', () => {
  const el = host();
  const c = plot(el, {
    width: 100,
    height: 100,
    margin: ZERO,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [line({ label: 'l', x: [0, 1], y: [0.5, 0.5], color: BLUE })],
    use: [tooltip({ mode: 'x', title: String, value: String })],
  });
  const spy = vi.spyOn(internalsOf({ chart: c }), 'hit');
  hover(el, 40, 50);
  hover(el, 60, 20);
  expect([tipText(el) !== '', spy.mock.calls.length]).toEqual([true, 0]);
});

const SPARSE = [
  { c: 'a', s: 'A', v: 1 },
  { c: 'b', s: 'B', v: 2 },
  { c: 'c', s: 'A', v: 3 },
];

test('an upright barChart of sparse series reads, steps and tables each column, a gap of the selected series on the bar that stands there', async () => {
  const el = host();
  barChart(el, {
    ...A11Y_BOX,
    legend: false,
    table: true,
    data: SPARSE,
    x: 'c',
    y: 'v',
    series: 's',
    yAxis: { domain: [0, 4] },
  });
  hover(el, 150, 20);
  expect(tipRows(el)).toEqual(['b', 'B: 2']);
  out(el);
  viewData(el).click();
  expect(dataOf(el)).toMatchObject({
    head: ['c', 'A', 'B'],
    body: [
      ['a', '1', ''],
      ['b', '', '2'],
      ['c', '3', ''],
    ],
  });
  viewData(el).click();
  groupOf(el).focus();
  await keys('{Home}');
  expect([said(el), tipRows(el)]).toEqual([
    ['a', 'A: 1'],
    ['a', 'A: 1'],
  ]);
  await keys('{ArrowRight}');
  expect([said(el), tipRows(el)]).toEqual([
    ['b', 'B: 2'],
    ['b', 'B: 2'],
  ]);
  const ring = [...groupOf(el).children].find(
    e => (e as HTMLElement).style.borderRadius === '50%',
  ) as HTMLElement;
  expect(Math.round(parseFloat(ring.style.left))).toBeGreaterThan(100);
  expect(Math.round(parseFloat(ring.style.left))).toBeLessThan(200);
  // Still on A: the next column is A's own bar, and back again the gap is shown on B's.
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['c', 'A: 3']);
  await keys('{ArrowLeft}');
  expect(said(el)).toEqual(['b', 'B: 2']);
  await keys('{ArrowLeft}');
  expect(said(el)).toEqual(['a', 'A: 1']);
  await keys('{End}');
  expect(said(el)).toEqual(['c', 'A: 3']);
});

test('the keys of an upright barChart step onto a column of zeros, one series or two, its ring on the baseline', async () => {
  const ringOf = (el: HTMLElement) =>
    [...groupOf(el).children].find(e => (e as HTMLElement).style.borderRadius === '50%') as HTMLElement;
  const el = host();
  const c = barChart(el, { ...A11Y_BOX, data: [1, 0, 2], yAxis: { domain: [0, 4] } });
  groupOf(el).focus();
  await keys('{Home}');
  await keys('{ArrowRight}');
  expect([said(el), tipRows(el), ringOf(el).style.display, parseFloat(ringOf(el).style.top)]).toEqual([
    ['1', 'value: 0'],
    ['1', 'value: 0'],
    '',
    internalsOf(c).yPx(0),
  ]);
  await keys('{ArrowRight}');
  expect(said(el)).toEqual(['2', 'value: 2']);
  await keys('{ArrowLeft}');
  expect(said(el)).toEqual(['1', 'value: 0']);
  const two = host();
  barChart(two, {
    ...A11Y_BOX,
    legend: false,
    data: [
      { c: 'a', p: 1, q: 2 },
      { c: 'b', p: 0, q: 0 },
      { c: 'c', p: 0, q: 3 },
    ],
    x: 'c',
    y: ['p', 'q'],
    yAxis: { domain: [0, 4] },
  });
  groupOf(two).focus();
  await keys('{Home}');
  await keys('{ArrowRight}');
  expect(said(two)).toEqual(['b', 'p: 0', 'q: 0']);
  // On p, whose bar has no height, the ring goes to q's.
  await keys('{ArrowRight}');
  const left = parseFloat(ringOf(two).style.left);
  await keys('{ArrowDown}');
  expect([said(two), parseFloat(ringOf(two).style.left)]).toEqual([['q', 'c', 'p: 0', 'q: 3'], left]);
});

test("the tooltip over a coloured bar with no height, zero or clipped, takes that bar's colour on hover and keys", async () => {
  for (const [y, domain] of [
    [0, [0, 4]],
    [0.2, [0.5, 4]],
  ] as const) {
    const el = host();
    plot(el, {
      width: 300,
      height: 100,
      margin: ZERO,
      x: { domain: [0, 3], label: '' },
      y: { domain: [...domain], label: '' },
      marks: [
        bar({
          label: 'b',
          x1: [0, 1, 2],
          x2: [1, 2, 3],
          y: [1, y, 2],
          color: BLUE,
          colors: [BLUE, RED, BLUE],
        }),
      ],
      use: [
        tooltip({ mode: 'x', title: String, value: String }),
        a11y({ mode: 'x', title: String, value: String }),
      ],
    });
    hover(el, 150, 50);
    const red = [undefined, 'rgb(255, 0, 0)'];
    expect(tipColors(el)).toEqual(red);
    // The keys step over a clipped bar, as over any bar not drawn.
    if (y) continue;
    groupOf(el).focus();
    await keys('{Home}');
    await keys('{ArrowRight}');
    expect([said(el), tipColors(el)]).toEqual([['1.5', 'b: 0'], red]);
  }
  const el = host();
  barChart(el, { ...BARE, data: [{ c: 'a', v: 0, ink: RED }], x: 'c', y: 'v', color: 'ink', colors: [BLUE] });
  hover(el, 50, 50);
  expect(tipColors(el)).toContain('rgb(255, 0, 0)');
});

test('the keys of bars that share a middle step onto the one drawn, wherever it is among them', async () => {
  const el = host();
  plot(el, {
    width: 100,
    height: 100,
    margin: ZERO,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 2], label: '' },
    marks: [bar({ label: 'b', x1: [0, 0, 0], x2: [1, 1, 1], y: [NaN, 1, NaN], color: RED })],
    use: [a11y({ mode: 'x', title: String, value: String })],
  });
  groupOf(el).focus();
  await keys('{Home}');
  expect(said(el)).toEqual(['0.5', 'b: 1']);
  await keys('{End}');
  expect(said(el)).toEqual(['0.5', 'b: 1']);
  const both = host();
  plot(both, {
    width: 100,
    height: 100,
    margin: ZERO,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 2], label: '' },
    marks: [bar({ label: 'b', x1: [0, 0], x2: [1, 1], y: [1, 2], color: RED })],
    use: [
      tooltip({ mode: 'x', title: String, value: String }),
      a11y({ mode: 'x', title: String, value: String }),
    ],
  });
  hover(both, 50, 90);
  const hovered = tipRows(both);
  groupOf(both).focus();
  await keys('{Home}');
  expect([said(both), hovered]).toEqual([
    ['0.5', 'b: 2'],
    ['0.5', 'b: 2'],
  ]);
  const two = host();
  plot(two, {
    width: 100,
    height: 100,
    margin: ZERO,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 2], label: '' },
    marks: [
      bar({ label: 'a', x1: [0], x2: [1], y: [0], color: BLUE }),
      bar({ label: 'b', x1: [0, 0], x2: [1, 1], y: [1, 2], color: RED }),
    ],
    use: [
      tooltip({ mode: 'x', title: String, value: String }),
      a11y({ mode: 'x', title: String, value: String }),
    ],
  });
  hover(two, 50, 90);
  const over = tipRows(two);
  groupOf(two).focus();
  await keys('{Home}');
  expect([said(two), over]).toEqual([
    ['0.5', 'a: 0', 'b: 2'],
    ['0.5', 'a: 0', 'b: 2'],
  ]);
});

test(`the keys of an upright barChart read the box's rows and say no "passed over" on a page`, async () => {
  const el = host();
  const data = Array.from({ length: 40 }, (_, i) => ({ c: `c${i}`, p: (i % 7) + 1, q: (i % 3) + 1 }));
  barChart(el, { ...A11Y_BOX, legend: false, data, x: 'c', y: ['p', 'q'] });
  groupOf(el).focus();
  await keys('{Home}');
  expect([said(el), tipRows(el)]).toEqual([
    ['c0', 'p: 1', 'q: 1'],
    ['c0', 'p: 1', 'q: 1'],
  ]);
  await keys('{PageUp}');
  expect(said(el)).toEqual(['c4', 'p: 5', 'q: 2']);
  expect(said(el).join(' ')).not.toContain('passed over');
  await keys('{ArrowDown}');
  expect(said(el)).toEqual(['q', 'c4', 'p: 5', 'q: 2']);
});

const ABCD = ['a', 'b', 'c', 'd'].map((c, i) => ({ c, v: i + 1 }));
const columnBars = (more: object = {}) => {
  const el = host();
  const chart = barChart(el, {
    ...BARE,
    legend: false,
    data: ABCD,
    x: 'c',
    y: 'v',
    colors: [RED],
    hoverColor: GREEN,
    maxBarWidth: 10,
    ...more,
  } as never);
  return { el, chart };
};

test('an upright barChart titles and sends the category on the right of a band boundary, synced or not', () => {
  const link = sync();
  const got = heard(link);
  const a = columnBars({ sync: link });
  const b = columnBars({ sync: link });
  hover(a.el, 25, 50);
  expect([tipRows(a.el), tipRows(b.el), got]).toEqual([['b', 'v: 2'], ['b', 'v: 2'], [{ key: 'b' }]]);
  hover(a.el, 24, 50);
  expect([tipRows(a.el), tipRows(b.el)]).toEqual([
    ['a', 'v: 1'],
    ['a', 'v: 1'],
  ]);
  const free = columnBars();
  hover(free.el, 25, 50);
  expect(tipRows(free.el)).toEqual(['b', 'v: 2']);
});

test('a synced upright barChart with a reach reads, lights and pins its column however far the pointer is from its middle', () => {
  const link = sync();
  const got = heard(link);
  const { el } = columnBars({ sync: link, reach: 10 });
  hover(el, 26, 5);
  expect([tipRows(el), pixel(el, 37, 95), got.at(-1)]).toEqual([['b', 'v: 2'], LIT, { key: 'b' }]);
  tap(el, 48, 5);
  out(el);
  expect(tipRows(el)).toEqual(['b', 'v: 2']);
});

test('an upright barChart lights and pins the bar of the column under the pointer, its focus and keys reading the column with the tooltip off', async () => {
  const { el } = columnBars();
  tap(el, 30, 5);
  expect(tipRows(el)).toEqual(['b', 'v: 2']);
  out(el);
  expect(tipRows(el)).toEqual(['b', 'v: 2']);
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  const off = columnBars({ tooltip: false, a11y: true });
  hover(off.el, 30, 5);
  expect([pixel(off.el, 37, 95), pixel(off.el, 12, 95)[3]]).toEqual([LIT, 77]);
  expect(tipBoxOf(off.el)).toBeFalsy();
  out(off.el);
  groupOf(off.el).focus();
  await keys('{Home}{ArrowRight}');
  expect(said(off.el)).toEqual(['b', 'v: 2']);
});

test('an upright barChart switches between its column and the bar nearest by update(), the box, keys and table following', async () => {
  const { el, chart } = columnBars({
    table: true,
    data: [
      { c: 'a', p: 1, q: 2 },
      { c: 'b', p: 3, q: 1 },
    ],
    y: ['p', 'q'],
    colors: [RED, BLUE],
  });
  const read = async () => {
    const box = [hover(el, 30, 5) && tipRows(el), hover(el, 37, 90) && tipRows(el)];
    out(el);
    groupOf(el).focus();
    await keys('{Home}');
    const keyed = said(el);
    await keys('{Escape}');
    viewData(el).click();
    const table = dataOf(el);
    viewData(el).click();
    return { box, keyed, table };
  };
  const column = await read();
  chart.update({ tooltip: { mode: 'nearest' } } as never);
  expect(column).toMatchObject({
    box: [
      ['a', 'p: 1', 'q: 2'],
      ['a', 'p: 1', 'q: 2'],
    ],
    keyed: ['a', 'p: 1', 'q: 2'],
    table: {
      head: ['c', 'p', 'q'],
      body: [
        ['a', '1', '2'],
        ['b', '3', '1'],
      ],
    },
  });
  const nearest = await read();
  expect(nearest).toEqual({ ...column, box: [[], ['a · q: 2']], keyed: ['a · p: 1'] });
  chart.update({ tooltip: {} } as never);
  expect(await read()).toEqual(column);
});

test('an upright barChart zoomed in reads the column under the pointer', async () => {
  const { el } = columnBars({ zoom: true });
  await zoomIn(el);
  hover(el, 50, 5);
  expect(tipRows(el)?.[0]).toMatch(/^[bc]$/);
});

test.each([
  ['line to bars', 'line'],
  ['bars to line', 'bars'],
] as const)('a linked upright barChart in mode nearest beside a line: %s', (_, from) => {
  const link = sync();
  const a = linkedLineOf(link, FOUR);
  const b = linkedBarsOf(link, FOUR, { tooltip: { mode: 'nearest' } });
  if (from === 'line') {
    hover(a.el, 36, 50);
    expect([tipText(b.el), pixel(b.el, 37, 90)]).toEqual(['2024-01-02 · v: 2', LIT]);
  } else {
    hover(b.el, 62, 90);
    expect([crossAt(a.el), tipText(a.el)]).toEqual([67, 'Jan 3, 2024 | v: 3']);
  }
});

test('a tooltip that reads by x writes in bold the bar the shared hit is, past a line across it, and none under a dot over it', () => {
  const bolded = (el: HTMLElement) =>
    Object.fromEntries(shownRows(el).map(r => [r.firstElementChild!.textContent, isBold(r)]));
  const el = host();
  plot(el, {
    width: 100,
    height: 100,
    margin: ZERO,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [
      bar({ label: 'b', x1: [0.2], x2: [0.8], y: [0.8], color: RED }),
      line({ label: 'l', x: [0, 1], y: [0.5, 0.5], color: BLUE, width: 4 }),
      dots({ label: 'd', x: [0.5], y: [0.2], r: [6], color: GREEN }),
    ],
    use: [tooltip({ mode: 'x', title: String, value: String })],
  });
  hover(el, 40, 50);
  expect(bolded(el)).toMatchObject({ b: true, l: false });
  hover(el, 50, 80);
  expect(bolded(el)).toMatchObject({ b: false, l: false });
  hover(el, 30, 30);
  expect(bolded(el)).toMatchObject({ b: true, l: false });
});

test('an upright barChart brushed reads the column under the pointer once the brush is let go', async () => {
  const onBrush = vi.fn();
  const { el } = columnBars({ brush: true, onBrush });
  drag(el, [5, 50], [45, 50]);
  expect(onBrush).toHaveBeenCalledTimes(1);
  await new Promise(r => setTimeout(r));
  hover(el, 30, 5);
  expect([tipRows(el), pixel(el, 37, 95)]).toEqual([['b', 'v: 2'], LIT]);
  hover(el, 60, 5);
  expect(tipRows(el)).toEqual(['c', 'v: 3']);
});

test('the easy charts, mount(), mountBare() and a spec report rows to onHover and onClick where their tooltip reads by x, also with tooltip: false; a nearest chart reports none', () => {
  const data = [
    { x: 0, a: 0, b: 1 },
    { x: 10, a: 1, b: 0 },
  ];
  const look = { width: 200, height: 100, animate: false, legend: false } as const;
  const spied = () => ({
    onHover: vi.fn<NonNullable<PlotOptions['onHover']>>(),
    onClick: vi.fn<NonNullable<PlotOptions['onClick']>>(),
  });
  const reported = (draw: (el: HTMLElement, own: ReturnType<typeof spied>) => void) => {
    const el = host();
    const own = spied();
    draw(el, own);
    hover(el, 100, 50);
    click(el, 100, 50);
    return [own.onHover.mock.lastCall![0]!.rows, own.onClick.mock.lastCall![1].rows];
  };
  const summed = (rows: TooltipSeries[] | null | undefined) => {
    expect(rows?.map(r => [r.label, r.axis, r.visible])).toEqual([
      ['a', 'y', true],
      ['b', 'y', true],
    ]);
    expect(rows![0]!.y! + rows![1]!.y!).toBeCloseTo(1);
  };
  for (const tooltip of [undefined, false] as const) {
    const lines = reported((el, own) =>
      lineChart(el, { ...look, data, x: 'x', y: ['a', 'b'], tooltip, ...own }),
    );
    for (const rows of lines) summed(rows);
    const spec = reported((el, own) =>
      plot(el, lineChart.spec({ ...look, data, x: 'x', y: ['a', 'b'], tooltip, ...own })),
    );
    for (const rows of spec) summed(rows);
    const marks = [
      line({ x: [0, 10], y: [0, 1], color: 'red', label: 'a' }),
      line({ x: [0, 10], y: [1, 0], color: 'blue', label: 'b' }),
    ];
    const plotted = reported((el, own) =>
      mount(el, { ...look, marks, tooltip: tooltip ?? undefined, ...own }),
    );
    for (const rows of plotted) summed(rows);
    const bars = reported((el, own) =>
      barChart(el, { ...look, data: [{ c: 'p', a: 2, b: 3 }], x: 'c', y: ['a', 'b'], tooltip, ...own }),
    );
    const twoBars = [
      { label: 'a', y: 2, axis: 'y', visible: true },
      { label: 'b', y: 3, axis: 'y', visible: true },
    ];
    expect(bars).toEqual([twoBars, twoBars]);
    const dots = reported((el, own) => scatterChart(el, { ...look, data, x: 'x', y: 'a', tooltip, ...own }));
    expect(dots).toEqual([undefined, undefined]);
  }
  const marks = [line({ x: [0, 10], y: [0, 1], color: 'red', label: 'a' })];
  const tip = { mode: 'x', title: String, value: String, snap: Math.round } as const;
  const [bare] = reported((el, own) => mountBare(el, { ...look, marks, tooltip: tip, ...own }));
  expect(bare).toEqual([{ label: 'a', y: expect.any(Number), axis: 'y', visible: true }]);
  const y = bare![0]!.y!;
  expect(Math.round(y * 10) / 10).toBe(y);
  expect(reported((el, own) => mountBare(el, { ...look, marks, ...own }))).toEqual([undefined, undefined]);
});

test('acceptance: the specimens of 0.16 give valueFormat to every kind and axis the schema gives it, and each shows what its option does', () => {
  expect(coveredAxes(SPECIMENS_16.filter(([, name]) => name.endsWith(' valueFormat'))).sort()).toEqual(
    takers('valueFormat').sort(),
  );
  for (const [kind, name, props, without] of SPECIMENS_16) {
    const [on, off] = [props, without].map(p =>
      answered((el, calls) => (CHARTS[kind] as unknown as Loose)(el, { ...p, ...calls })),
    ) as [ReturnType<typeof answered>, ReturnType<typeof answered>];
    const lit = (r: typeof on) => r.seen.lit.map(l => l.text).join('|');
    if (name.endsWith('valueFormat')) {
      expect(lit(on), name).toContain('%');
      expect(lit(off), name).not.toContain('%');
      const ticks = [on, off].map(({ calls }) => {
        const layout = calls.onLayout.mock.lastCall![0] as Layout;
        return AXES.map(a => layout[a]?.ticks.map(t => t.label));
      });
      expect(ticks[0], name).toEqual(ticks[1]);
    }
    if (name.endsWith('prefix')) expect(lit(on), name).toContain('N: ');
    if (name.endsWith('reach')) expect(lit(on).length, name).toBeLessThan(lit(off).length);
  }
});

test('acceptance: the specimens of 0.24 give navigator to every kind the schema gives it, and each shows its strip, from its spec() too', () => {
  expect(SPECIMENS_24.map(([kind]) => kind).sort()).toEqual(takers('navigator').sort());
  for (const [kind, name, props] of SPECIMENS_24) {
    const [easy, core] = [host(), host()];
    (CHARTS[kind] as unknown as Loose)(easy, props);
    plot(core, (CHARTS[kind] as unknown as { spec(p: object): Options }).spec(props));
    for (const el of [easy, core]) {
      expect(stripOf(el)?.style.height, name).toBe('32px');
      expect(rangeOf(el), name).toHaveLength(3);
    }
  }
});

test('acceptance: the specimens of 0.17 give loupe to every kind the schema gives it, and each shows its box', () => {
  expect(SPECIMENS_17.map(([kind]) => kind).sort()).toEqual(takers('loupe').sort());
  for (const [kind, name, props] of SPECIMENS_17) {
    const el = host();
    (CHARTS[kind] as unknown as Loose)(el, props);
    hover(el, 150, 100);
    expect(boxShows(loupeBox(el)), name).toBe(true);
  }
});

test('acceptance: the specimens of 0.18 give font to every kind the schema gives it, and each shows it on the roles its kind has, none cut', () => {
  expect(SPECIMENS_18.map(([kind]) => kind).sort()).toEqual(takers('font').sort());
  for (const [kind, , props] of SPECIMENS_18) {
    const el = host();
    (CHARTS[kind] as unknown as Loose)(el, props);
    fontedAs(el, `${kind}Chart`);
  }
});

test("acceptance: the specimens of 0.18 give rules and zones their dash, width, hatch and text object on every kind the schema gives them, the bar its text object, a line's dash: true and a pie centre's font, each shown", () => {
  for (const option of ['rules', 'zones'])
    expect(
      SPECIMENS_18_TEXT.filter(([, name]) => name.endsWith(` ${option}`))
        .map(([kind]) => kind)
        .sort(),
    ).toEqual(takers(option).sort());
  const written = (el: HTMLElement, text: string) =>
    [...el.querySelectorAll('div')].find(d => d.textContent === text && !d.children.length)!;
  for (const [kind, name, props, without] of SPECIMENS_18_TEXT) {
    const el = host();
    (CHARTS[kind] as unknown as Loose)(el, props);
    if (name === 'bar text overlap') {
      const step = (on: HTMLElement) =>
        [...on.querySelectorAll('div')]
          .filter(d => d.textContent!.startsWith('€') && !d.children.length)
          .map(d => d.style.transform || 'level');
      const stepped = host();
      barChart(stepped, without as never);
      expect(step(stepped), name).toEqual(Array.from({ length: 6 }, () => 'rotate(-90deg)'));
      const dropped = step(el);
      expect(dropped.length, name).toBeGreaterThan(0);
      expect(dropped.length, name).toBeLessThan(6);
      expect(new Set(dropped), name).toEqual(new Set(['level']));
      continue;
    }
    if (name === 'bar text') {
      const labels = (on: HTMLElement) =>
        [...on.querySelectorAll('div')]
          .filter(d => /^\d+%$/.test(d.textContent!) && !d.children.length)
          .sort((p, q) => p.textContent!.localeCompare(q.textContent!));
      const atEnd = host();
      barChart(atEnd, { ...props, text: { ...(props as { text: object }).text, at: 'end' } } as never);
      const [capped, ended] = [labels(el), labels(atEnd)];
      expect(capped.map(d => d.textContent)).toEqual(['200%', '300%', '400%']);
      for (const [i, d] of capped.entries()) {
        expect(d.style.transform, name).toContain('rotate(-45deg)');
        expect(d.getBoundingClientRect().bottom, name).toBeLessThan(
          ended[i]!.getBoundingClientRect().bottom - 10,
        );
      }
      continue;
    }
    if (name.endsWith('dash true')) {
      const picture = (p: object) => {
        const on = host();
        (CHARTS[kind] as unknown as Loose)(on, p);
        return on.querySelector('canvas')!.toDataURL();
      };
      expect(el.querySelector('canvas')!.toDataURL(), name).toBe(picture({ ...props, dash: [6, 6] }));
      expect(el.querySelector('canvas')!.toDataURL(), name).not.toBe(picture(without));
      continue;
    }
    if (name === 'pie center font') {
      const centre = (on: HTMLElement) =>
        [...on.querySelectorAll('div')]
          .filter(d => !d.children.length && (d.textContent === '7' || d.textContent === 'users'))
          .map(d => [d.textContent, getComputedStyle(d).fontWeight, getComputedStyle(d).fontSize]);
      const plain = host();
      pieChart(plain, without as never);
      expect(centre(el), name).toEqual([
        ['7', '700', '30px'],
        ['users', '700', '20px'],
      ]);
      expect(centre(plain), name).toEqual([
        ['7', '400', '18px'],
        ['users', '400', '12px'],
      ]);
      continue;
    }
    const text = written(el, name.endsWith('rules') ? 'goal' : 'band');
    expect(getComputedStyle(text).color, name).toBe('rgb(255, 0, 0)');
  }
});

/** Draws each specimen of SPECIMENS_20 that `which` takes with its prop and without, and checks the difference it makes. */
const showsSpecimens = (which: (name: string) => boolean) => {
  const pointed = (p: object, kind: keyof typeof CHARTS, swept: boolean) => {
    const el = host();
    const calls = { onHover: vi.fn(), onLayout: vi.fn() };
    (CHARTS[kind] as unknown as Loose)(el, { ...p, ...calls });
    if (swept) for (let x = 5; x < 300; x += 10) for (let y = 5; y < 200; y += 10) hover(el, x, y);
    const hits = calls.onHover.mock.calls.flatMap(([h]) => (h as Hover | null)?.hit ?? []);
    return { el, layout: calls.onLayout.mock.lastCall![0] as Layout, labels: hits.map(h => h.mark.label) };
  };
  const sides = { x: 'bottom', y: 'left', y2: 'right' } as const;
  for (const [kind, name, props, without] of SPECIMENS_20.filter(([, name]) => which(name))) {
    const [on, off] = [props, without].map(p => pointed(p, kind, name.endsWith(' hit'))) as [
      ReturnType<typeof pointed>,
      ReturnType<typeof pointed>,
    ];
    if (name.endsWith('.tickPadding'))
      for (const a of AXES.filter(a => `${a}Axis` in props))
        expect(on.layout.margin[sides[a]] - off.layout.margin[sides[a]], `${name} ${a}`).toBeCloseTo(
          PADDING - 8,
          6,
        );
    else if (kind === 'area' && name.endsWith(' hit')) {
      // An area answers no pointer either way: what it gives up is the focus where the pointer is.
      expect([on.labels, off.labels], name).toEqual([[], []]);
      const [lit, unlit] = [props, without].map(
        p => answered((el, calls) => areaChart(el, { ...p, ...calls } as never)).seen.lit,
      );
      expect(lit, name).not.toEqual(unlit);
    } else if (name.endsWith(' entry hit')) {
      expect(off.labels, name).toContain('B');
      expect(on.labels, name).not.toContain('B');
      expect(on.labels.length, name).toBeGreaterThan(0);
    } else if (name.endsWith(' hit')) {
      expect(off.labels.length, name).toBeGreaterThan(0);
      expect(on.labels, name).toEqual([]);
    } else {
      const drawn = (r: typeof on) => [...r.el.querySelectorAll('canvas')].map(c => c.toDataURL());
      expect(drawn(on), name).not.toEqual(drawn(off));
    }
  }
};

test('acceptance: the specimens of 0.20 give tickPadding to every kind and axis the schema gives it, errorBars a colour and a percent cap, star4 to every list of shapes and hit to every chart and entry that take them', () => {
  const named = (end: string) => SPECIMENS_20.filter(([, name]) => name.endsWith(end));
  expect(coveredAxes(named('.tickPadding')).sort()).toEqual(takers('tickPadding').sort());
  expect(
    named(' errorBars.color')
      .map(([kind]) => kind)
      .sort(),
  ).toEqual(takers('errorBars').sort());
  expect(
    named(' hit')
      .filter(([, name]) => !name.includes('entry'))
      .map(([kind]) => kind)
      .sort(),
  ).toEqual(takers('hit').sort());
  type Part = {
    properties?: Record<string, Part>;
    anyOf?: Part[];
    items?: Part;
    additionalProperties?: Part | boolean;
    enum?: unknown[];
  };
  const within = (p: Part | undefined, found: (q: Part) => boolean): Part[] =>
    !p
      ? []
      : [
          ...(found(p) ? [p] : []),
          ...[
            ...Object.values(p.properties ?? {}),
            ...(p.anyOf ?? []),
            ...(p.items ? [p.items] : []),
            ...(typeof p.additionalProperties === 'object' ? [p.additionalProperties] : []),
          ].flatMap(q => within(q, found)),
        ];
  const props = (option: (q: Part) => boolean) =>
    Object.entries(schema.$defs as unknown as Record<string, Part>).flatMap(([kind, def]) =>
      [def, ...(def.anyOf ?? [])]
        .flatMap(d => Object.entries(d.properties ?? {}))
        .flatMap(([prop, p]) => within(p, option).map(() => `${kind} ${prop}`)),
    );
  const entries = new Set(props(q => 'field' in (q.properties ?? {}) && 'hit' in (q.properties ?? {})));
  expect(
    named(' entry hit')
      .map(([kind, name]) => `${kind} ${name.split(' ')[1]}`)
      .sort(),
  ).toEqual([...entries].sort());
  expect(
    named(' star4')
      .map(([kind, name]) => `${kind} ${name.split(' ')[1]}`)
      .sort(),
  ).toEqual(props(q => !!q.enum?.includes('star4')).sort());
});

test('acceptance: each specimen of 0.20 that is no hit is shown, tickPadding in the margin it adds and the rest in the pixels', () => {
  showsSpecimens(name => !name.endsWith(' hit'));
});

test('acceptance: each hit specimen of 0.20 takes the series or the chart out of what the pointer answers', () => {
  showsSpecimens(name => name.endsWith(' hit'));
});

const STRUCTURED = { title: 'T', rows: [{ label: 'L', value: 'V' }] };
/** Rows of two series, b with a gap at x 1. */
const HOLED_ROWS = [
  { x: 0, a: 1, b: 2 },
  { x: 1, a: 2, b: null },
  { x: 2, a: 3, b: 4 },
];
const READ_BY_X = [
  ['lineChart', lineChart, { x: 'x', y: ['a', 'b'] }],
  ['areaChart', areaChart, { x: 'x', y: ['a', 'b'] }],
  ['comboChart', comboChart, { x: 'x', lines: ['a', 'b'] }],
  [
    'barChart',
    barChart,
    { data: HOLED_ROWS.map(({ x, ...r }) => ({ c: 'pqr'[x], ...r })), x: 'c', y: ['a', 'b'] },
  ],
] as const;
const summed = (_: number, series: TooltipSeries[]) => [
  { label: 'sum', value: String(series.reduce((s, r) => s + (r.y ?? 0), 0)) },
];

test('acceptance: every easy kind takes the tooltip modes the schema gives it and refuses the other, as the types do', () => {
  type Part = { properties?: Record<string, Part>; anyOf?: Part[]; const?: string };
  const parts = (p: Part | undefined): Part[] => (p ? [p, ...(p.anyOf ?? []).flatMap(parts)] : []);
  for (const [name, chart, props] of LOCALE_KINDS) {
    if (name === 'mount') continue;
    const def = (schema.$defs as unknown as Record<string, Part>)[name.replace(/Chart$/, '')];
    const tip = parts(def).flatMap(p => p.properties?.tooltip ?? []);
    const modes = parts(tip[0]).flatMap(p => p.properties?.mode?.const ?? []);
    expect(modes.length, name).toBeGreaterThan(0);
    for (const mode of ['x', 'nearest']) {
      const make = () =>
        (chart as unknown as Loose)(host(), { ...BOX, ...props, tooltip: { mode } }).destroy();
      if (modes.includes(mode)) expect(make, `${name} ${mode}`).not.toThrow();
      else expect(make, `${name} ${mode}`).toThrow(/does not apply, as the tooltip/);
    }
  }
  const data = [{ c: 'p', v: 1 }];
  expect(() => barChart.spec({ data, horizontal: true, tooltip: { mode: 'x' } })).toThrow(
    'does not apply to horizontal bars',
  );
  // @ts-expect-error a line's tooltip reads by x
  expect(() => lineChart.spec({ data, tooltip: { mode: 'nearest' } })).toThrow('does not apply');
  const dotted = [{ a: 1, b: 2 }];
  // @ts-expect-error a scatter's tooltip shows what is nearest
  expect(() => scatterChart.spec({ data: dotted, tooltip: { mode: 'x' } })).toThrow('does not apply');
  // @ts-expect-error a line's tooltip writes no text
  expect(() => lineChart.spec({ data, tooltip: { text: String } })).toThrow('does not apply');
  for (const mode of ['x', 'nearest'] as const)
    expect(() => barChart.spec({ data, tooltip: { mode } })).not.toThrow();
});

test('acceptance: on every kind that shows what is nearest, a text of a title and rows reaches the box and the live region, and the table stays on the data', async () => {
  const text = () => STRUCTURED;
  for (const [name, chart, props] of LOCALE_KINDS) {
    if (name === 'mount') continue;
    if (
      name !== 'barChart' &&
      !/scatter|pie|funnel|radial|radar|heat|histo|box|candle|sankey|tree|sun/.test(name)
    )
      continue;
    const shown = (tooltip?: object) => {
      const el = host();
      (chart as unknown as Loose)(el, { ...A11Y_BOX, ...props, table: true, tooltip });
      return el;
    };
    const el = shown({ mode: 'nearest', text });
    groupOf(el).focus();
    await keys('{ArrowRight}');
    expect([tipRows(el), said(el).slice(0, 2)], name).toEqual([
      ['T', 'L: V'],
      ['T', 'L: V'],
    ]);
    viewData(el).click();
    const own = shown();
    viewData(own).click();
    expect(dataOf(el), name).toEqual(dataOf(own));
  }
  // mount() gives no cells: the table's one column holds the text written flat.
  const el = host();
  const tip = { mode: 'nearest', text } as const;
  const marks = [dots({ x: [1, 2], y: [1, 2], r: [3, 3], color: RED, label: 'a' })];
  mount(el, { ...A11Y_BOX, defaults: false, marks, a11y: tip, tooltip: tip, table: { tip } });
  groupOf(el).focus();
  await keys('{ArrowRight}');
  expect([tipRows(el), said(el).slice(0, 2)]).toEqual([
    ['T', 'L: V'],
    ['T', 'L: V'],
  ]);
  viewData(el).click();
  expect(dataOf(el)!.body.map(r => r.at(-1))).toEqual(['T\nL: V', 'T\nL: V']);
});

test('acceptance: on every kind that reads by x, missing and after reach the box and the live region', async () => {
  const tooltip = { missing: 'n/a', after: summed };
  for (const [name, chart, props] of READ_BY_X) {
    const el = host();
    const c = (chart as unknown as Loose)(el, {
      ...A11Y_BOX,
      legend: false,
      data: HOLED_ROWS,
      ...props,
      tooltip,
    });
    hover(el, internalsOf(c).xPx(1), 100);
    const box = tipRows(el);
    groupOf(el).focus();
    await keys('{Home}', '{ArrowRight}');
    // A column with no bar of b has no row of b: missing is the text of a line's gap.
    const rows = name === 'barChart' ? ['q', 'a: 2', 'sum: 2'] : ['1', 'a: 2', 'b: n/a', 'sum: 2'];
    expect([box, said(el)], name).toEqual([rows, rows]);
  }
});

test('acceptance: reach given in tooltip reaches the box on every kind whose box reads a distance', () => {
  const counts: Record<string, number[]> = {};
  for (const [name, chart, props] of HOVER_KINDS) {
    counts[name] = [0, undefined, Infinity].map(reach => {
      const el = host();
      chart(el, { ...KEPT, ...props, tooltip: { reach } });
      let n = 0;
      for (let y = 4; y < 200; y += 24)
        for (let x = 4; x < 300; x += 24) {
          hover(el, x, y);
          if (tipOf(el)()) n++;
        }
      return n;
    });
  }
  // A bar column reads at the pointer's x, and the shapes answer inside themselves, at any reach.
  const moved = Object.keys(counts).filter(name => new Set(counts[name]).size > 1);
  expect(moved.sort()).toEqual([
    'areaChart',
    'comboChart',
    'histogramChart',
    'lineChart',
    'radarChart',
    'scatterChart',
  ]);
  for (const [none, given, far] of Object.values(counts))
    expect(none! <= given! && given! <= far!).toBe(true);
});

test("the loupe's extent over an easy chart's laid marks: a stack whole with its baseline, a candle past its centre", () => {
  const laid = (o: Options) => {
    let chart!: Internals;
    plot(host(), { ...o, use: [c => ((chart = c), { destroy() {} })] });
    return chart.marks();
  };
  const over = (marks: readonly Mark[], [a, b]: [number, number]) =>
    extentOver(marks, [a, b], { ox: -a * 100, kx: 100, dpr: 1 });
  const data = [
    { c: 'a', v: 4, s: 'p' },
    { c: 'a', v: 7, s: 'q' },
  ];
  const stack = laid(barChart.spec({ data, x: 'c', y: 'v', series: 's', stack: true, ...BOX }));
  expect(stack).toHaveLength(2);
  expect(over(stack, [-0.1, 0.1])).toEqual([0, 11]);
  const one = { ...candles()[0]!, n: 5 };
  const candle = laid(candlestickChart.spec({ data: [one], x: 'n', ...BOX }));
  // The body runs 4.7 to 5.3.
  expect(over(candle, [5.1, 5.2])).toEqual([10, 90]);
  expect(over(candle, [5.4, 5.5])).toBeUndefined();
});

test("the loupe by the nearest point reads a histogram's bar and a candle from a hit, y fitted to what its window draws", async () => {
  const shown = async (o: Options, at: (chart: Internals) => [number, number]) => {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...o,
      // Room for the loupe's box beside the 100 px plot, whatever the caption's font takes.
      width: 500,
      height: 300,
      margin: { ...ZERO, right: 400, bottom: 200 },
      use: [loupe({ mode: 'nearest', size: [80, 80] }), c => ((chart = c), { destroy() {} })],
    });
    const [px, py] = at(chart);
    hover(el, px, py);
    await nextFrame();
    const box = [...el.querySelectorAll('div')].find(d => d.style.zIndex === '99')!;
    const nth = [...el.querySelectorAll('canvas')].indexOf(box.querySelector('canvas')!);
    return runOf(el, 40, nth, p => p[3]! > 0, true, 80);
  };
  // One bin of 9 in the middle, 10 CSS px of it in the loupe: from its top to the baseline.
  const [top, bottom] = await shown(histogramChart.spec({ data: [1, 3, 5, 5, 5, 7, 9], ...BOX }), c => [
    50,
    c.yPx(1),
  ]);
  expect([top, bottom]).toEqual([expect.toBeOneOf([0, 1, 2, 3, 4, 5, 6, 7, 8]), expect.toBeOneOf([79, 80])]);
  // The middle candle runs from 15 to 85: its wick spans the loupe.
  const data = candles().map((c, i) => ({ ...c, n: [2, 8, 5][i]! }));
  const [high, low] = await shown(candlestickChart.spec({ data, x: 'n', ...BOX }), c => [
    c.xPx(5),
    c.yPx(50),
  ]);
  expect(high).toBeLessThan(12);
  expect(low).toBeGreaterThan(68);
});

test.each([
  ['hourly', (i: number) => `2024-03-10T${String(i).padStart(2, '0')}:00:00Z`, true],
  ['daily', (i: number) => `2024-03-${String(i + 1).padStart(2, '0')}`, false],
] as const)(
  "the loupe's caption is the tooltip's title and its badge the focus' row, unit, locale and zone included (%s)",
  async (_, at, timed) => {
    const el = host();
    let chart!: Internals;
    const data = Array.from({ length: 10 }, (_, i) => ({ t: at(i), v: i * 1000.5, w: 20000 - i }));
    const spec = lineChart.spec({
      data,
      x: 't',
      y: ['v', 'w'],
      locale: 'de-DE',
      xAxis: { timeZone: 'Asia/Kolkata' },
      yAxis: { valueFormat: v => `${v} / day` },
      ...BOX,
    });
    plot(el, { ...spec, use: [...spec.use!, loupe(), c => ((chart = c), { destroy() {} })] });
    const x = chart.marks()[0]!.channels.x[0]![4]!;
    hover(el, chart.xPx(x), chart.yPx(4 * 1000.5));
    const tip = tipBoxOf(el)!;
    const bold = [...tip.children].find(
      r => (r as HTMLElement).style.display === 'contents' && isBold(r as HTMLElement),
    )!;
    const [caption, badge] = loupeTexts(el);
    expect(caption).toBe(tip.children[0]!.textContent);
    expect(badge).toBe(bold.children[1]!.textContent);
    expect(badge).toBe('4002 / day');
    expect(caption!.includes(':')).toBe(timed);
  },
);

test("the loupe by the nearest point writes a stacked bar's own value, not its stack's top", () => {
  const el = host();
  let chart!: Internals;
  const data = [
    { c: 'a', v: 4, s: 'p' },
    { c: 'a', v: 7, s: 'q' },
  ];
  const spec = barChart.spec({ data, x: 'c', y: 'v', series: 's', stack: true, ...BOX });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  hover(el, chart.xPx(0), chart.yPx(9));
  expect(loupeTexts(el)).toEqual(['a', '7']);
});

test("the loupe's caption of a time candle is the row's date, the tooltip's text on or off", () => {
  const data = candles();
  const spec = candlestickChart.spec({ data, x: 'date', ...BOX });
  const shown = (use: Options['use']) => {
    const el = host();
    let chart!: Internals;
    plot(el, { ...spec, use: [...use!, c => ((chart = c), { destroy() {} })] });
    const x = Date.UTC(2026, 10, 5);
    hover(el, chart.xPx(x), chart.yPx(40));
    return { el, chart, said: loupeTexts(el) };
  };
  const on = shown([...spec.use!, loupe({ mode: 'nearest' })]);
  const [caption, badge] = on.said;
  expect(caption).toMatch(/2026/);
  expect(tipBoxOf(on.el)!.textContent!.startsWith(caption!)).toBe(true);
  expect(badge).toBeNull();
  const t = nearTexts.get(on.chart)!;
  expect(shown([loupeWith({ mode: 'nearest' }, t)]).said).toEqual([caption, null]);
});

test("the loupe's caption of a scatter's dot on a time axis is the dot's date, as its tooltip writes it", () => {
  const el = host();
  let chart!: Internals;
  const data = [
    { d: '2026-11-03', v: 1 },
    { d: '2026-11-05', v: 3 },
  ];
  const spec = scatterChart.spec({ data, x: 'd', y: 'v', ...BOX });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  hover(el, chart.xPx(Date.UTC(2026, 10, 5)), chart.yPx(3));
  const [caption, badge] = loupeTexts(el);
  expect(caption).toMatch(/2026/);
  expect(tipBoxOf(el)!.textContent).toContain(caption);
  expect(badge).toBe('3');
});

test("the loupe by the nearest point writes a scatter's y category, a scatter's and a nearest bar's yAxis.valueFormat, and a histogram's bin range and count as its tooltip does", () => {
  const read = (spec: Options, at: (chart: Internals) => [number, number]) => {
    const el = host();
    let chart!: Internals;
    plot(el, {
      ...spec,
      use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
    });
    hover(el, ...at(chart));
    const said = [...loupeTexts(el), tipBoxOf(el)!.textContent];
    el.remove();
    return said;
  };
  const named = [
    { v: 1, c: 'p' },
    { v: 3, c: 'q' },
  ];
  const [, category, tip] = read(scatterChart.spec({ data: named, x: 'v', y: 'c', ...BOX }), c => [
    c.xPx(3),
    c.yPx(1),
  ]);
  expect(category).toBe('q');
  expect(tip).toContain('q');
  const [, unit] = read(
    scatterChart.spec({ data: named, x: 'v', y: 'v', yAxis: { valueFormat: v => `${v} kg` }, ...BOX }),
    c => [c.xPx(3), c.yPx(3)],
  );
  expect(unit).toBe('3 kg');
  // A stacked bar: its own value, not its stack's top.
  const [, bar, barTip] = read(
    barChart.spec({
      data: [
        { c: 'a', v: 4, s: 'p' },
        { c: 'a', v: 7, s: 'q' },
      ],
      x: 'c',
      y: 'v',
      series: 's',
      stack: true,
      tooltip: { mode: 'nearest' },
      yAxis: { valueFormat: v => `${v} kg` },
      ...BOX,
    }),
    c => [c.xPx(0), c.yPx(9)],
  );
  expect(bar).toBe('7 kg');
  expect(barTip).toContain('7 kg');
  for (const [cumulative, count] of [
    [undefined, '3 pages'],
    ['share', '71.43%'],
  ] as const) {
    const [range, said, text] = read(
      histogramChart.spec({
        data: [1, 3, 5, 5, 5, 7, 9],
        cumulative,
        yAxis: cumulative ? undefined : { valueFormat: v => `${v} pages` },
        ...BOX,
      }),
      c => [50, c.yPx(cumulative ? 0.5 : 1)],
    );
    expect(said).toBe(count);
    expect(range).toMatch(/[–≤<]/);
    expect(text!.startsWith(range!)).toBe(true);
    expect(text).toContain(said);
  }
});

const numeric = { label: '', domain: [0, 3] };
const newYear = time({ label: '', domain: [Date.UTC(2025, 11, 31), Date.UTC(2026, 0, 3)] });
test.each([
  ['a y sum off by an ulp', numeric, [1, 2], '1', { label: '', domain: [0, 1] }, [0.1 + 0.2, 1 / 3], '0.3'],
  [
    'a time y axis',
    numeric,
    [1, 2],
    '1',
    newYear,
    [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)],
    '2026-01-01',
  ],
  ['an x sum off by an ulp', { label: '', domain: [0, 1] }, [0.1 + 0.2, 1 / 3], '0.3', numeric, [1, 2], '1'],
  [
    'a time x axis',
    newYear,
    [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)],
    '2026-01-01',
    numeric,
    [1, 2],
    '1',
  ],
  ['dodged bars on a linear x', numeric, [1, 2], '1', numeric, [1, 2], '1', 0.8],
  [
    'dodged bars on a time x',
    newYear,
    [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)],
    '2026-01-01',
    numeric,
    [1, 2],
    '1',
    0.8 * 864e5,
  ],
] as const)(
  "mount's loupe by the nearest point writes its caption and badge as the axes' own tooltip text does: %s",
  (_, x, xs, title, y, ys, said, width?: number) => {
    const el = host();
    let chart!: Internals;
    mount(el, {
      width: 400,
      height: 300,
      x: x as Axis,
      y: y as Axis,
      marks:
        width === undefined
          ? [dots({ label: 'a', x: [...xs], y: [...ys], r: [4], color: RED })]
          : ['a', 'b'].map(label => bar({ label, x: [...xs], y: [...ys], width, dodge: 'd', color: RED })),
      loupe: true,
      use: [c => ((chart = c), { destroy() {} })],
    });
    // A dodged bar's own middle, off its category on the left.
    if (width === undefined) hover(el, chart.xPx(xs[0]), chart.yPx(ys[0]));
    else hover(el, chart.xPx(xs[0] - width / 4), chart.yPx(ys[0] / 2));
    expect(loupeTexts(el)).toEqual([title, said]);
    expect(tipBoxOf(el)!.textContent).toBe(`${title} · a: ${said}`);
  },
);

test("a loupe over lying bars shows all of x and whole category groups up y, moving only with the category hit, and writes that group's values as its tooltip does, in plot() and barChart()", async () => {
  const data = ['Q1', 'Q2', 'Q3', 'Q4'].flatMap((c, i) =>
    ['p', 'q', 'r'].map((s, j) => ({ c, s, v: [40, 2, 25][j]! + i })),
  );
  const props = {
    data,
    x: 'c' as const,
    y: 'v' as const,
    series: 's' as const,
    horizontal: true,
    width: 600,
    height: 400,
    xAxis: { domain: [0, 50] as [number, number], format: (v: number) => `${v} kg` },
  };
  let chart!: Internals;
  const seen = async (el: HTMLElement, points: [number, number][]) => {
    const plotted = () =>
      [...el.querySelectorAll('div')].find(
        d => (d.firstElementChild as HTMLElement | null)?.style.outlineOffset === '-1px',
      )!;
    const o = el.firstElementChild!.getBoundingClientRect();
    const out = [];
    for (const [px, py] of points) {
      hover(el, px, py);
      await nextFrame();
      // A paint slower than a frame, as on a loaded machine, keeps the window hidden until the mouse rests.
      await expect.poll(() => plotted().style.display).not.toBe('none');
      const r = plotted().firstElementChild!.getBoundingClientRect();
      const box = loupeBox(el)!;
      const labels = [...box.querySelectorAll('div')].filter(d => d.style.textAlign === 'center');
      out.push({
        window: [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top].map(v => Math.round(v)),
        labels: labels.map(d => d.textContent).sort(),
        // Where the short bar's label starts in the loupe; its bar ends 3 / 50 of the loupe's 200 px in.
        short: labels.find(d => d.textContent === '3 kg')?.getBoundingClientRect().left,
        from: box.getBoundingClientRect().left,
        badge: loupeTexts(el)[1],
        tip: tipBoxOf(el)!.textContent,
      });
    }
    el.remove();
    return out;
  };
  const el = host();
  const spec = barChart.spec(props);
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  const m = chart.margin();
  const group = (i: number) =>
    [
      m.left,
      Math.min(chart.yPx(i - 0.5), chart.yPx(i + 0.5)),
      600 - m.right,
      Math.max(chart.yPx(i - 0.5), chart.yPx(i + 0.5)),
    ].map(v => Math.round(v));
  // Q2's short middle bar, a long bar of Q2, then one of Q3.
  const points: [number, number][] = [
    [chart.xPx(1), chart.yPx(1)],
    [chart.xPx(20), chart.yPx(1.25)],
    [chart.xPx(20), chart.yPx(2)],
  ];
  const [short, long, next] = await seen(el, points);
  expect([short!.window, long!.window, next!.window]).toEqual([group(1), group(1), group(2)]);
  expect([short!.labels, long!.labels, next!.labels]).toEqual([
    ['26 kg', '3 kg', '41 kg'],
    ['26 kg', '3 kg', '41 kg'],
    ['27 kg', '4 kg', '42 kg'],
  ]);
  expect(short!.badge).toBe('3 kg');
  expect(short!.tip).toContain('3 kg');
  expect(short!.short! - short!.from).toBeGreaterThan(12);
  const easy = host();
  barChart(easy, { ...props, loupe: true });
  expect(await seen(easy, points)).toEqual([short, long, next]);
});

test("a loupe over a lying stack writes every member's value where short members end on one row, each on a row of its own", async () => {
  const stacks: [number[], [number, number]][] = [
    [
      [1, 2, 97],
      [0, 100],
    ],
    [
      [1, 1, 1, 97],
      [0, 100],
    ],
    [
      [-1, -2, -97],
      [-100, 0],
    ],
    [
      [0, 1, 2, 97],
      [0, 100],
    ],
    [
      [97, 1, 2],
      [0, 100],
    ],
    [
      [-97, -1, -2],
      [-100, 0],
    ],
  ];
  for (const [values, domain, dpr] of stacks.flatMap(([v, d]) => [1, 2].map(p => [v, d, p] as const))) {
    Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
    const el = host();
    let chart!: Internals;
    const spec = barChart.spec({
      data: ['a', 'b'].flatMap(c => values.map((v, j) => ({ c, s: `s${j}`, v: c === 'a' ? v : 50 }))),
      x: 'c',
      y: 'v',
      series: 's',
      stack: true,
      horizontal: true,
      width: 400,
      height: 300,
      xAxis: { domain, format: (v: number) => `${v} kg` },
    });
    plot(el, {
      ...spec,
      use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
    });
    hover(el, chart.xPx(values.reduce((a, b) => a + b) / 2), chart.yPx(0));
    await nextFrame();
    const box = loupeBox(el)!;
    const labels = [...box.querySelectorAll('div')].filter(d => d.style.textAlign === 'center');
    const where = `${values.join()} at ${dpr}`;
    expect(labels.map(d => d.textContent).sort(), where).toEqual(
      values
        .filter(v => v !== 0)
        .map(v => `${v} kg`)
        .sort(),
    );
    const rects = labels.map(d => d.getBoundingClientRect());
    for (const [i, a] of rects.entries())
      for (const b of rects.slice(i + 1))
        expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, where).toBe(
          true,
        );
    // Each leader stays clear of every label's text, but for the pixel where it meets its own.
    for (const line of [...box.querySelectorAll('div')].filter(d => d.style.transform.startsWith('rotate'))) {
      const r = line.getBoundingClientRect();
      for (const t of rects)
        expect(
          r.right <= t.left + 1 || t.right <= r.left + 1 || r.bottom <= t.top + 1 || t.bottom <= r.top + 1,
          where,
        ).toBe(true);
    }
    el.remove();
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
  }
});

test('a loupe over lying bars writes their values again after the pointer passes over a whisker, which has none', async () => {
  const el = host();
  let chart!: Internals;
  const spec = barChart.spec({
    data: spans,
    x: 'dose',
    y: 'mean',
    horizontal: true,
    errorBars: SPREAD,
    width: 400,
    height: 300,
    xAxis: { domain: [0, 10] },
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  const shown = () =>
    [...loupeBox(el)!.querySelectorAll('div')]
      .filter(d => d.style.textAlign === 'center' && d.isConnected)
      .map(d => d.textContent);
  // A slow machine puts a redraw off until the pointer rests, so each state is waited for.
  hover(el, chart.xPx(3), chart.yPx(1));
  await expect.poll(shown).toContain('7');
  hover(el, chart.xPx(8), chart.yPx(1));
  await expect.poll(shown).toEqual([]);
  hover(el, chart.xPx(3), chart.yPx(1));
  await expect.poll(shown).toContain('7');
  el.remove();
});

test('a loupe over a dense lying dodge leaves labels that cover one another on other rows to the writer, with no leaders', async () => {
  const el = host();
  let chart!: Internals;
  const spec = barChart.spec({
    data: Array.from({ length: 12 }, (_, j) => ({ c: 'a', s: `s${j}`, v: 30 })),
    x: 'c',
    y: 'v',
    series: 's',
    horizontal: true,
    width: 400,
    height: 300,
    xAxis: { domain: [0, 40] },
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  hover(el, chart.xPx(10), chart.yPx(0));
  await nextFrame();
  const box = loupeBox(el)!;
  const labels = [...box.querySelectorAll('div')].filter(d => d.style.textAlign === 'center');
  expect(labels.length).toBeGreaterThan(0);
  expect(labels.length).toBeLessThan(12);
  expect([...box.querySelectorAll('div')].filter(d => d.style.transform.startsWith('rotate'))).toEqual([]);
  el.remove();
});

test('a loupe moves no turned label of a lying stack off its row, so none gets a leader, at ±45 and ±90, either sign', async () => {
  for (const [rotate, values] of [45, -45, 90, -90].flatMap(r =>
    [
      [97, 1, 2],
      [-97, -1, -2],
    ].map(v => [r, v] as const),
  )) {
    const el = host();
    let chart!: Internals;
    const spec = barChart.spec({
      data: ['a', 'b'].flatMap(c => values.map((v, j) => ({ c, s: `s${j}`, v: c === 'a' ? v : 50 }))),
      x: 'c',
      y: 'v',
      series: 's',
      stack: true,
      horizontal: true,
      width: 400,
      height: 300,
      xAxis: { domain: values[0]! > 0 ? [0, 100] : [-100, 0] },
      text: { rotate },
    });
    plot(el, {
      ...spec,
      use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
    });
    hover(el, chart.xPx(values.reduce((a, b) => a + b) / 2), chart.yPx(0));
    await nextFrame();
    const divs = [...loupeBox(el)!.querySelectorAll('div')];
    const where = `${rotate} ${values.join()}`;
    const labels = divs.filter(d => d.style.textAlign === 'center');
    expect(labels.length, where).toBeGreaterThan(0);
    for (const d of labels) expect(d.style.transform, where).toBe(`rotate(${rotate}deg)`);
    expect(
      divs.filter(d => d.style.borderTop && d.style.transform.startsWith('rotate')),
      where,
    ).toEqual([]);
    el.remove();
  }
});

test('a loupe over a lying bar below zero writes its value beyond its end, on the left, as its badge does', async () => {
  const el = host();
  let chart!: Internals;
  const spec = barChart.spec({
    data: [
      { c: 'a', v: -3 },
      { c: 'b', v: 40 },
    ],
    x: 'c',
    y: 'v',
    horizontal: true,
    width: 400,
    height: 300,
    xAxis: { domain: [-50, 50] },
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest' }), c => ((chart = c), { destroy() {} })],
  });
  hover(el, chart.xPx(-1), chart.yPx(0));
  await nextFrame();
  const box = loupeBox(el)!;
  const labels = [...box.querySelectorAll('div')].filter(d => d.style.textAlign === 'center');
  expect(labels.map(d => d.textContent)).toEqual([loupeTexts(el)[1]]);
  // The bar runs from the middle of the loupe's 200 px to 3 / 100 of them left of it.
  expect(labels[0]!.getBoundingClientRect().right - box.getBoundingClientRect().left).toBeLessThan(94);
  el.remove();
});

test('a loupe over many lying categories adds whole groups round the one hit as many as fit zoom times higher, kept within the categories', async () => {
  const el = host();
  let chart!: Internals;
  const data = Array.from({ length: 20 }, (_, i) => ({ c: `c${i}`, v: 10 + i }));
  const spec = barChart.spec({
    data,
    x: 'c',
    y: 'v',
    horizontal: true,
    width: 400,
    height: 300,
    xAxis: { domain: [0, 40] },
  });
  plot(el, {
    ...spec,
    use: [...spec.use!, loupe({ mode: 'nearest', zoom: 2 }), c => ((chart = c), { destroy() {} })],
  });
  const band = Math.abs(chart.yPx(1) - chart.yPx(0));
  const many = Math.floor(140 / (band * 2));
  expect(many).toBeGreaterThan(1);
  const plotted = () =>
    [...el.querySelectorAll('div')].find(
      d => (d.firstElementChild as HTMLElement | null)?.style.outlineOffset === '-1px',
    )!;
  const spanAt = async (i: number) => {
    hover(el, chart.xPx(5), chart.yPx(i));
    await nextFrame();
    const r = plotted().firstElementChild!.getBoundingClientRect();
    return Math.round(r.height / band);
  };
  for (const i of [0, 10, 19]) expect(await spanAt(i), `at ${i}`).toBe(many);
  const top =
    plotted().firstElementChild!.getBoundingClientRect().top -
    el.firstElementChild!.getBoundingClientRect().top;
  expect(top).toBeCloseTo(Math.min(chart.yPx(19.5), chart.yPx(19.5 - many)), 0);
  const labels = [...loupeBox(el)!.querySelectorAll('div')].filter(d => d.style.textAlign === 'center');
  expect(labels.map(d => d.textContent)).toEqual(['29']);
  el.remove();
});

test("mount's loupe writes a lying bar's badge on x as its tooltip does, and an upright one's on y", () => {
  for (const [mark, at, said] of [
    [bar({ label: 'a', x: [7], y: [0.5], horizontal: true, color: RED }), [7, 0.5], '7 kg'],
    [bar({ label: 'a', x: [0.5], y: [7], color: RED }), [0.5, 7], '7 m'],
  ] as const) {
    const el = host();
    let chart!: Internals;
    mount(el, {
      width: 400,
      height: 300,
      x: { label: '', domain: [0, 10], format: v => `${v} kg` },
      y: { label: '', domain: [0, 10], format: v => `${v} m` },
      marks: [mark],
      loupe: true,
      use: [c => ((chart = c), { destroy() {} })],
    });
    hover(el, chart.xPx(at[0]) - 2, chart.yPx(at[1]));
    expect(loupeTexts(el)[1]).toBe(said);
    expect(tipBoxOf(el)!.textContent).toContain(`a: ${said}`);
    el.remove();
  }
});
test("mount's nearest tooltip and loupe over a level error bar or a stacked lying bar write its place on y, then its value on x", () => {
  for (const [marks, at, title, said] of [
    [
      [
        dots({ x: [5], y: [7], r: [3], color: RED }),
        errorBars({ label: 'a', y: [7], x1: [2], x2: [8], point: [5], color: RED }),
      ],
      [7.5, 7],
      '7 m',
      'a: 5 kg',
    ],
    [
      [
        bar({ label: 'a', x: [3], y: [5], horizontal: true, stack: 's', color: RED }),
        bar({ label: 'b', x: [4], y: [5], horizontal: true, stack: 's', color: RED }),
      ],
      [6, 5],
      '5 m',
      'b: 4 kg',
    ],
  ] as const) {
    const el = host();
    let chart!: Internals;
    mount(el, {
      width: 400,
      height: 300,
      x: { label: '', domain: [0, 10], format: v => `${v} kg` },
      y: { label: '', domain: [0, 10], format: v => `${v} m` },
      marks: [...marks],
      loupe: true,
      use: [c => ((chart = c), { destroy() {} })],
    });
    hover(el, chart.xPx(at[0]), chart.yPx(at[1]));
    expect(tipRows(el)).toEqual([`${title} · ${said}`]);
    expect(loupeTexts(el)).toEqual([title, said.slice(3)]);
    el.remove();
  }
});
test.each<[string, () => Mark[], [number, number], string | null]>([
  ['an upright bar', () => [bar({ label: 'a', x: [5], y: [7], color: RED })], [5, 6], '7 m'],
  ['a lying bar', () => [bar({ label: 'a', x: [7], y: [5], horizontal: true, color: RED })], [6, 5], '7 kg'],
  [
    'a stacked lying bar',
    () => [
      bar({ label: 'a', x: [3], y: [5], horizontal: true, stack: 's', color: RED }),
      bar({ label: 'b', x: [4], y: [5], horizontal: true, stack: 's', color: RED }),
    ],
    [6, 5],
    '4 kg',
  ],
  [
    'a line',
    () => [line({ label: 'a', x: [0, 10], y: [5, 5], color: RED, hit: nearestOnLine })],
    [5, 5],
    '5 m',
  ],
  ['a dot', () => [dots({ label: 'a', x: [5], y: [7], r: [4], color: RED })], [5, 7], '7 m'],
  ['a tick', () => [ticks({ label: 'a', x: [5], y: [7], size: 4, color: RED })], [5, 7], '7 m'],
  [
    'a heatmap cell',
    () => [heatmap({ label: 'a', values: [1, 2], columns: 2, x: [0, 10], y: [0, 10] })],
    [7.5, 5],
    null,
  ],
])(
  "the loupe's badge on %s writes the value its hit declares on that axis: plot() with a tooltip text, without, and mount()",
  (_, marks, at, said) => {
    for (const door of ['text', 'none', 'mount'] as const) {
      const el = host();
      let chart!: Internals;
      const grab = (c: Internals) => ((chart = c), { destroy() {} });
      const base = { width: 400, height: 300, x: KG as Axis, y: METRES as Axis, marks: marks() };
      if (door === 'mount') mount(el, { ...base, loupe: true, use: [grab] });
      else
        plot(el, {
          ...base,
          use: [
            ...(door === 'text' ? [tooltip({ mode: 'nearest', text: (label: string) => label })] : []),
            loupe({ mode: 'nearest' }),
            grab,
          ],
        });
      hover(el, chart.xPx(at[0]), chart.yPx(at[1]));
      expect(boxShows(loupeBox(el)), door).toBe(true);
      expect(loupeTexts(el)[1], door).toBe(said);
      if (door === 'mount' && said) expect(tipBoxOf(el)!.textContent).toContain(said);
      el.remove();
    }
  },
);

test.each<
  [
    string,
    (el: HTMLElement, onLayout: (l: Layout) => void) => unknown,
    (l: Layout) => [number, number],
    string | null,
  ]
>([
  [
    'an upright nearest barChart',
    (el, onLayout) =>
      barChart(el, {
        data: [{ c: 'a', v: 7 }],
        x: 'c',
        y: 'v',
        tooltip: { mode: 'nearest' },
        yAxis: { valueFormat: (v: number) => `${v} kg` },
        ...ROOMY,
        loupe: true,
        onLayout,
      } as never),
    l => [l.xPx!(0), l.yPx!(6)],
    '7 kg',
  ],
  [
    'a stacked horizontal barChart',
    (el, onLayout) =>
      barChart(el, {
        data: [
          { c: 'a', v: 3, s: 'p' },
          { c: 'a', v: 4, s: 'q' },
        ],
        x: 'c',
        y: 'v',
        series: 's',
        stack: true,
        horizontal: true,
        xAxis: { valueFormat: (v: number) => `${v} kg` },
        ...ROOMY,
        loupe: true,
        onLayout,
      } as never),
    l => [l.xPx!(6), l.yPx!(0)],
    '4 kg',
  ],
  [
    'a lineChart',
    (el, onLayout) =>
      lineChart(el, {
        data: [5, 5, 5],
        yAxis: { valueFormat: (v: number) => `${v} m` },
        ...ROOMY,
        loupe: true,
        onLayout,
      } as never),
    l => [l.xPx!(1), l.yPx!(5)],
    '5 m',
  ],
  [
    'a scatterChart',
    (el, onLayout) =>
      scatterChart(el, {
        data: [[5, 7]],
        yAxis: { valueFormat: (v: number) => `${v} m` },
        ...ROOMY,
        loupe: true,
        onLayout,
      } as never),
    l => [l.xPx!(5), l.yPx!(7)],
    '7 m',
  ],
  [
    "a scatterChart of shape 'tick'",
    (el, onLayout) =>
      scatterChart(el, {
        data: [[5, 7]],
        shape: 'tick',
        yAxis: { valueFormat: (v: number) => `${v} m` },
        ...ROOMY,
        loupe: true,
        onLayout,
      } as never),
    l => [l.xPx!(5), l.yPx!(7)],
    '7 m',
  ],
  [
    "a scatterChart's error bar along x",
    (el, onLayout) =>
      scatterChart(el, {
        data: [{ a: 5, b: 7, lo: 2, hi: 8 }],
        x: 'a',
        y: 'b',
        errorBars: { low: 'lo', high: 'hi', axis: 'x' },
        xAxis: { valueFormat: (v: number) => `${v} kg` },
        ...ROOMY,
        loupe: true,
        onLayout,
      } as never),
    l => [l.xPx!(3), l.yPx!(7)],
    '5 kg',
  ],
  [
    'a heatmapChart',
    (el, onLayout) =>
      heatmapChart(el, { ...REACH_KINDS.HeatmapChart, ...ROOMY, loupe: true, onLayout } as never),
    l => [l.xPx!(0), l.yPx!(0)],
    null,
  ],
])("the loupe's badge on %s writes the value as its tooltip does", (_, make, at, said) => {
  let layout!: Layout;
  const el = host();
  make(el, l => (layout = l));
  hover(el, ...at(layout));
  expect(boxShows(loupeBox(el))).toBe(true);
  expect(loupeTexts(el)[1]).toBe(said);
  if (said) expect(tipBoxOf(el)!.textContent).toContain(said);
});
