import { expect, onTestFinished, test, vi } from 'vitest';
import { cdp } from 'vitest/browser';

import { create } from '../src/charts/controller.js';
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
  pieChart,
  scatterChart,
} from '../src/charts/index.js';
import { define, type Spec } from '../src/element/index.js';
import { geometry, geometryOf, type Geometry, type GeometryItem } from '../src/geometry.js';
import { captures } from '../src/chart.js';
import {
  animate,
  arcs,
  area,
  bar,
  box,
  candlestick,
  dots,
  errorBars,
  heatmap,
  line,
  log,
  noHit,
  onLayout,
  plot,
  rule,
  sankey,
  sequential,
  ticks,
  time,
  zone,
} from '../src/index.js';
import { footing } from '../src/marks/bar.js';
import { standing } from '../src/marks/errorBars.js';
import { quiet } from '../src/marks/noHit.js';
import type { Axis, Feature, Internals, Layout, Mark } from '../src/types.js';
import { CHARTS, expectPlaced, PLACED } from './acceptance.js';
import {
  bluish,
  entriesOf,
  host,
  hover,
  middleOf,
  pixel,
  reddish,
  rulesOf,
  snapshot,
  wheel,
} from './helpers.js';

const frame = { margin: { top: 10, right: 10, bottom: 20, left: 30 }, animate: false } as const;
const size = { width: 300, height: 200 };
const rowsOf = (...values: number[]) => values.map((v, i) => ({ k: 'abcdef'[i]!, v }));
const bars = (own: object = {}) => ({
  data: rowsOf(2, 8, 5),
  x: 'k',
  y: 'v',
  yAxis: { domain: [0, 10] as [number, number] },
  ...frame,
  ...own,
});
/** The same bars on mount(), whose rows are the mark's own. */
const marked = ({ data = rowsOf(2, 8, 5), ...own }: { data?: { v: number }[] } = {}) => ({
  x: { domain: [-0.5, 2.5] as [number, number], label: '' },
  y: { domain: [0, 10] as [number, number], label: '' },
  marks: [bar({ key: 'v', label: 'v', x: data.map((_, i) => i), y: data.map(d => d.v), color: 'red' })],
  ...frame,
  ...own,
});
const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
};

type Heard = ['layout', Layout] | ['geometry', Geometry | undefined];
const listening = () => {
  const heard: Heard[] = [];
  return {
    heard,
    names: () => heard.splice(0).map(([name]) => name),
    on: {
      onLayout: (l: Layout) => void heard.push(['layout', l]),
      onGeometry: (g: Geometry | undefined) => void heard.push(['geometry', g]),
    },
  };
};

define({ bar: barChart, pie: pieChart });
/** Each easy surface as one update of all its props; `now` is the snapshot to be read, where there is a handle. */
const surfaces = {
  barChart: (el: HTMLElement) => {
    let chart: ReturnType<typeof barChart> | undefined;
    return {
      show: (own: object) => {
        if (chart) chart.update(bars(own) as never);
        else chart = barChart(el, bars(own) as never) as never;
      },
      now: () => geometryOf(chart!),
    };
  },
  'mount()': (el: HTMLElement) => {
    let chart: ReturnType<typeof mount> | undefined;
    return {
      show: (own: object) => void (chart ? chart.update(marked(own)) : (chart = mount(el, marked(own)))),
      now: () => geometryOf(chart!),
    };
  },
  '<swift-plot>': (el: HTMLElement) => {
    const plotted = el.appendChild(document.createElement('swift-plot'));
    plotted.style.height = '100%';
    return {
      show: (own: object) => void (plotted.spec = { chart: 'bar', props: bars(own) }),
      now: undefined,
    };
  },
};
const sized = () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  return el;
};

test.each(Object.entries(surfaces))(
  '%s reports geometry after the layout, on the first draw and each change that moves a bar, and for nothing else',
  async (_, surface) => {
    const el = sized();
    const { show, now } = surface(el);
    const { heard, names, on } = listening();
    show(on);
    const first = heard.at(-1)![1] as Geometry;
    expect(names()).toEqual(['layout', 'geometry']);
    if (now) expect(now()).toBe(first);
    expect(first.items().map(i => [i.kind, i.row, i.value])).toEqual([
      ['bar', 0, 2],
      ['bar', 1, 8],
      ['bar', 2, 5],
    ]);
    await frames();
    show(on);
    const canvas = el.querySelector('canvas') ?? el.firstElementChild!.shadowRoot!.querySelector('canvas');
    hover(canvas!.closest('div')!.parentElement!, 60, 150);
    await frames();
    show({ ...on, focused: 'v' });
    expect(names()).toEqual([]);

    show({ ...on, focused: 'v', data: rowsOf(3, 8, 5) });
    expect((heard[0]![1] as Geometry).items()[0]!.value).toBe(3);
    expect(names()).toEqual(['geometry']);
    if (now) expect(now()).not.toBe(first);

    el.style.width = '400px';
    await expect.poll(() => heard.length).toBe(2);
    expect((heard[1]![1] as Geometry).plot.x2).toBe(390);
    expect(names()).toEqual(['layout', 'geometry']);

    const last = { ...on, focused: 'v', data: rowsOf(3, 8, 5) };
    el.style.height = '0px';
    await expect.poll(() => heard.length).toBe(1);
    expect(heard[0]).toEqual(['geometry', undefined]);
    if (now) expect(now()).toBeUndefined();
    show(last);
    expect(names()).toEqual(['geometry']);
    el.style.height = '200px';
    await expect.poll(() => heard.length).toBe(2);
    expect((heard[1]![1] as Geometry).items()).toHaveLength(3);
    expect(names()).toEqual(['layout', 'geometry']);
  },
);

test.each(Object.entries(surfaces))(
  '%s tells an onGeometry set where there was none at once, and one in its place only of the next change',
  (_, surface) => {
    const { show } = surface(sized());
    const [first, second] = [vi.fn(), vi.fn()];
    show({});
    for (const onGeometry of [first, undefined, first]) show({ onGeometry });
    expect(first).toHaveBeenCalledTimes(2);
    expect(first.mock.calls[0]).toEqual([first.mock.calls[1]![0]]);
    show({ onGeometry: second });
    expect(second).not.toHaveBeenCalled();
    show({ onGeometry: second, data: rowsOf(4) });
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).toHaveBeenCalledTimes(2);
  },
);

test('geometryOf() read in onLayout is of the same draw, after a zoom, an update and a resize', async () => {
  const el = sized();
  const read: [number, number][] = [];
  const chart = barChart(el, { ...bars(), xAxis: {}, zoom: { axes: 'y' } } as never);
  chart.update({
    onLayout: (l: Layout) => {
      const made = geometryOf(chart)!;
      read.push([l.width - l.margin.right - made.plot.x2, l.yPx!(8) - made.items()[1]!.box.y1]);
    },
  } as never);
  wheel(el, 150, 100, -100, { ctrlKey: true });
  await expect.poll(() => read.length).toBe(2);
  chart.update({ margin: { ...frame.margin, right: 40 } } as never);
  el.style.width = '400px';
  await expect.poll(() => read.length).toBe(4);
  for (const [right, top] of read) {
    expect(right).toBe(0);
    expect(Math.abs(top)).toBeLessThanOrEqual(0.5);
  }
});

test('a legend click hides the items of a series and shows them again', () => {
  const el = host();
  const got: (Geometry | undefined)[] = [];
  barChart(el, {
    data: [
      { k: 'a', p: 1, q: 2 },
      { k: 'b', p: 3, q: 4 },
    ],
    x: 'k',
    y: ['p', 'q'],
    ...size,
    ...frame,
    onGeometry: g => got.push(g),
  });
  const ids = () =>
    got
      .at(-1)!
      .items()
      .map(i => `${i.seriesId}${i.row}`);
  expect(ids()).toEqual(['p0', 'p1', 'q0', 'q1']);
  const entry = entriesOf(el)[0]!;
  entry.click();
  expect(ids()).toEqual(['q0', 'q1']);
  entry.click();
  expect(ids()).toEqual(['p0', 'p1', 'q0', 'q1']);
  expect(got).toHaveLength(3);
});

const NONE = Number.NaN;
const numbered = (...xs: number[]) => xs.map(x => ({ x, v: Number.isNaN(x) ? 9 : x }));

test('a bar is found by the row of the data, past rows that draw none, and again once rows move under equal bars', () => {
  const got: (Geometry | undefined)[] = [];
  const props = (data: object[]) => ({
    ...bars({ data }),
    x: 'x',
    ...size,
    onGeometry: (g?: Geometry) => got.push(g),
  });
  const chart = barChart(host(), props(numbered(NONE, 1, 2)) as never);
  const drew = (g: Geometry) =>
    [0, 1, 2, 3].map(row => g.keysOf(row).map(k => [...(g.rowsOf(k) as number[])]));
  const first = got[0]!;
  expect(first.items().map(i => [i.row, i.value])).toEqual([
    [1, 1],
    [2, 2],
  ]);
  expect(drew(first)).toEqual([[], [[1]], [[2]], []]);
  expect(first.box('v', 1)).toEqual(first.items()[0]!.box);
  for (const row of [0, 3, -1, 0.5, NONE]) expect(first.box('v', row)).toBeUndefined();

  chart.update(props(numbered(1, NONE, 2)) as never);
  expect(got).toHaveLength(2);
  expect(drew(got[1]!)).toEqual([[[0]], [], [[2]], []]);
  expect(got[1]!.box('v', 0)).toEqual(first.box('v', 1));
  chart.update({ ...props(numbered(1, 2, NONE)), focused: 'v' } as never);
  expect(got).toHaveLength(3);
  expect(drew(got[2]!)).toEqual([[[0]], [[1]], [], []]);
  chart.update({ ...props(numbered(1, 2, NONE)), focused: 'v' } as never);
  expect(got).toHaveLength(3);
  expect(geometryOf(chart)).toBe(got[2]);
  expect(drew(first)).toEqual([[], [[1]], [[2]], []]);
});

/** An easy chart whose mark draws the rows of the data the other way round. */
const reversed = (props: object, seen = { boxes: 0 }, use: Feature[] = []) =>
  create(
    host(),
    { values: [1, 2, 3], ...props } as { values: number[]; order?: number[] | false; onGeometry?: never },
    ({ values, order }, { theme }) => {
      const y = [...values].reverse();
      const made = bar({ key: 'v', label: 'v', x: y.map((_, i) => i), y, color: 'red' });
      const mark: Mark = { ...made, boxes: (...given) => (seen.boxes++, made.boxes!(...given)) };
      return {
        options: {
          x: { domain: [-0.5, 2.5], label: '' },
          y: { domain: [0, 10], label: '' },
          ...size,
          margin: frame.margin,
          theme,
          marks: [mark],
        },
        features: false,
        use: () => use,
        ...(order !== false && { rowsOf: () => ({ rows: order ?? [2, 1, 0] }) }),
      };
    },
  );

test("a build's rows are read both ways, and no box is laid out before one is asked for", () => {
  const seen = { boxes: 0 };
  const got: Geometry[] = [];
  const chart = reversed({ onGeometry: (g: Geometry) => got.push(g) }, seen);
  chart.update({ values: [1, 2, 4] });
  chart.update({ values: [1, 2, 4] });
  expect([got.length, seen.boxes]).toEqual([2, 0]);
  const [before, after] = got as [Geometry, Geometry];
  expect(before.items().map(i => [i.row, i.value])).toEqual([
    [2, 3],
    [1, 2],
    [0, 1],
  ]);
  expect(seen.boxes).toBe(1);
  expect(after.items()[0]!.value).toBe(4);
  for (const row of [0, 1, 2]) {
    const [key] = after.keysOf(row);
    expect(after.rowsOf(key!)).toEqual([row]);
    expect(after.box(key!)).toEqual(after.box('v', row));
    expect(before.box(key!)).toBeUndefined();
    expect(before.rowsOf(key!)).toBeUndefined();
  }
  expect(after.box('v', 0)!.x1).toBeGreaterThanOrEqual(after.box('v', 2)!.x2);

  chart.update({ order: [0, 1, 2] });
  expect(got).toHaveLength(3);
  expect(got[2]!.items().map(i => i.row)).toEqual([0, 1, 2]);
});

test('a chart that names no rows has items with none', () => {
  const chart = reversed({ order: false });
  const made = geometryOf(chart)!;
  expect(made.items().map(i => ['row' in i, i.value])).toEqual([
    [false, 3],
    [false, 2],
    [false, 1],
  ]);
  expect(made.keysOf(0)).toEqual([]);
  expect(made.rowsOf(made.items()[0]!.key)).toBeUndefined();
});

test('plot() of a spec has the rows of the data and calls onGeometry, also with a geometry() of the app beside it', () => {
  const { heard, on } = listening();
  const props = { ...bars({ data: numbered(NONE, 1, 2) }), x: 'x', ...size, ...on };
  const chart = plot(host(), barChart.spec(props as never));
  expect(heard.map(([name]) => name)).toEqual(['layout', 'geometry']);
  expect(heard[1]![1]).toBe(geometryOf(chart));
  expect(
    geometryOf(chart)!
      .items()
      .map(i => i.row),
  ).toEqual([1, 2]);
  const own = vi.fn();
  const spec = barChart.spec({ ...props, onGeometry: undefined } as never);
  plot(host(), { ...spec, use: [geometry(own), ...spec.use!] });
  expect(own.mock.calls[0]![0].items().map((i: { row: number }) => i.row)).toEqual([1, 2]);
  plot(host(), { ...spec, use: [...spec.use!, geometry(own)] });
  expect(own.mock.calls[1]![0].items().map((i: { row: number }) => i.row)).toEqual([1, 2]);
  expect('onGeometry' in barChart.spec(props as never)).toBe(false);
});

test('an update() of plot() with another spec keeps the rows of the first, where the chart itself has those of the new data', () => {
  const props = (...xs: number[]) => ({ ...bars({ data: numbered(...xs) }), x: 'x', ...size }) as never;
  const rows = (chart: Parameters<typeof geometryOf>[0]) =>
    geometryOf(chart)!
      .items()
      .map(i => [i.value, i.row]);
  const plotted = plot(host(), lineChart.spec(props(3, 1, 2)));
  const chart = lineChart(host(), props(3, 1, 2));
  const first = [
    [1, 1],
    [2, 2],
    [3, 0],
  ];
  expect([rows(plotted), rows(chart)]).toEqual([first, first]);
  plotted.update(lineChart.spec(props(1, 2, 3)));
  chart.update(props(1, 2, 3));
  expect(rows(plotted)).toEqual(first);
  expect(rows(chart)).toEqual([
    [1, 0],
    [2, 1],
    [3, 2],
  ]);
});

test('mount() gives a geometry() in use the snapshot that onGeometry and geometryOf() give, after an update and a rebuild', () => {
  const [used, told, read] = [[], [], []] as (Geometry | undefined)[][];
  let made: ReturnType<typeof mount> | undefined;
  const chart = mount(host(), {
    ...marked(),
    ...size,
    use: [geometry(g => used!.push(g)), onLayout(() => void (made && read!.push(geometryOf(made))))],
    onGeometry: g => told!.push(g),
  });
  made = chart;
  chart.update({ ...marked({ data: rowsOf(1, 2, 3) }) });
  chart.update({ y: { domain: [0, 20], label: '' } });
  expect(told).toHaveLength(3);
  expect(used).toEqual(told);
  used!.forEach((g, i) => expect(g).toBe(told![i]));
  expect(read!.at(-1)).toBe(told![2]);
  chart.update({ a11y: false });
  expect(told).toHaveLength(3);
  expect(geometryOf(chart)).toBe(told![2]);
  expect(used!.at(-1)).toBe(told![2]);
});

test("a spec's onGeometry on mount() is called once a change, with the snapshot of geometryOf() and the mark's own rows", () => {
  for (const data of [rowsOf(2, 8, 5), numbered(NONE, 1, 2)]) {
    const onGeometry = vi.fn();
    const x = 'x' in data[0]! ? 'x' : 'k';
    const chart = mount(host(), barChart.spec({ ...bars({ data }), x, ...size, onGeometry } as never));
    const got = onGeometry.mock.calls[0]![0] as Geometry;
    expect(geometryOf(chart)).toBe(got);
    expect(got.items().map(i => i.row)).toEqual(got.items().map((_, i) => i));
    chart.update({ focused: 'v' });
    chart.update({ focused: null });
    expect(onGeometry).toHaveBeenCalledTimes(1);
    chart.update({ y: { domain: [0, 20], label: '' } });
    expect(onGeometry).toHaveBeenCalledTimes(2);
    expect(geometryOf(chart)).toBe(onGeometry.mock.lastCall![0]);
  }
});

test('update() with a null onGeometry ends its calls, where one set again is called', () => {
  const [first, second] = [vi.fn(), vi.fn()];
  const chart = barChart(host(), { ...bars(), ...size, onGeometry: first } as never);
  chart.update({ onGeometry: null } as never);
  chart.update({ data: rowsOf(3, 4, 5) });
  expect(first).toHaveBeenCalledTimes(1);
  chart.update({ onGeometry: second });
  expect(second).toHaveBeenCalledTimes(1);
});

test('a chart made again in its place, or put back after an update that fails, keeps its snapshot and tells nothing', () => {
  const el = host();
  const onGeometry = vi.fn();
  const chart = barChart(el, { ...bars(), ...size, onGeometry } as never);
  const kept = geometryOf(chart);
  const canvas = el.querySelector('canvas');
  chart.update({ a11y: false } as never);
  expect(el.querySelector('canvas')).not.toBe(canvas);
  expect(geometryOf(chart)).toBe(kept);
  const broken = {
    data: rowsOf(1),
    a11y: true,
    yAxis: {
      domain: [0, 10],
      format: () => {
        throw new Error('boom');
      },
    },
  };
  expect(() => chart.update(broken as never)).toThrow('boom');
  expect(geometryOf(chart)).toBe(kept);
  expect(onGeometry).toHaveBeenCalledTimes(1);
  chart.update({ data: rowsOf(1) } as never);
  expect(onGeometry).toHaveBeenCalledTimes(2);
  chart.destroy();
  expect(geometryOf(chart)).toBeUndefined();
  expect(onGeometry).toHaveBeenCalledTimes(2);
});

test('numbers written in place are reported with a new dataVersion, also where onGeometry comes later', () => {
  const data = { k: ['a', 'b'], v: new Float64Array([2, 8]) };
  for (const late of [false, true]) {
    data.v[0] = 2;
    const values: (number | null)[] = [];
    const onGeometry = (g?: Geometry) => values.push(g!.items()[0]!.value);
    const chart = barChart(host(), { ...bars({ data }), ...size, ...(!late && { onGeometry }) } as never);
    if (late) chart.update({ onGeometry } as never);
    data.v[0] = 5;
    chart.update({ dataVersion: 1 } as never);
    expect(values).toEqual([2, 5]);
  }
});

test('an update or a destroy made from onLayout or onGeometry drops the snapshot it supersedes', () => {
  const values: number[] = [];
  const top = (g?: Geometry) => values.push(g!.items()[0]!.value!);
  const chart = barChart(host(), { ...bars(), ...size, onGeometry: top } as never);
  chart.update({
    data: rowsOf(3),
    yAxis: { domain: [0, 20] },
    onLayout: () => chart.update({ data: rowsOf(4), onLayout: undefined } as never),
  } as never);
  expect(values).toEqual([2, 4]);
  chart.update({
    data: rowsOf(5),
    onGeometry: (g?: Geometry) => {
      top(g);
      if (values.at(-1) === 5) chart.update({ data: rowsOf(6) } as never);
    },
  } as never);
  expect(values).toEqual([2, 4, 5, 6]);
  chart.update({ data: rowsOf(7), yAxis: { domain: [0, 30] }, onLayout: () => chart.destroy() } as never);
  expect(values).toEqual([2, 4, 5, 6]);
});

test('a throw from onGeometry fails the first draw, as one from onLayout does, and keeps an update', () => {
  const boom = () => {
    throw new Error('boom');
  };
  for (const name of ['onLayout', 'onGeometry']) {
    const el = host();
    expect(() => barChart(el, { ...bars(), ...size, [name]: boom } as never)).toThrow('boom');
    expect(el.childElementCount).toBe(0);
    const chart = barChart(el, { ...bars(), ...size } as never);
    const moved = { data: rowsOf(3), yAxis: { domain: [0, 20] } };
    expect(() => chart.update({ ...moved, [name]: boom } as never)).toThrow('boom');
    expect(geometryOf(chart)!.items()[0]!.value).toBe(3);
  }
  const heard = vi.fn();
  const chart = barChart(host(), { ...bars(), ...size, onGeometry: heard } as never);
  expect(() => chart.update({ yAxis: { domain: [0, 20] }, onLayout: boom } as never)).toThrow('boom');
  expect(heard).toHaveBeenCalledTimes(2);
});

test('mount() turned polar tells undefined once, and a snapshot again on the way back; a pie never has one', () => {
  const got: (Geometry | undefined)[] = [];
  const upright = marked();
  const chart = mount(host(), { ...upright, ...size, onGeometry: g => got.push(g) });
  const polar = { frame: 'polar' as const, marks: [arcs({ values: [1, 2], colors: ['red', 'blue'] })] };
  chart.update(polar);
  chart.update({ marks: [arcs({ values: [2, 2], colors: ['red', 'blue'] })] });
  expect(got.slice(1)).toEqual([undefined]);
  expect(geometryOf(chart)).toBeUndefined();
  chart.update({ frame: 'axes', marks: upright.marks });
  expect(got).toHaveLength(3);
  expect(got[2]).toBe(geometryOf(chart));
  const onGeometry = vi.fn();
  const pie = pieChart(host(), { data: [1, 2], ...size, onGeometry });
  pie.update({ data: [2, 1] });
  expect([geometryOf(pie), onGeometry.mock.calls.length]).toEqual([undefined, 0]);
});

const elementOf = () => {
  const el = sized().appendChild(document.createElement('swift-plot'));
  el.style.height = '100%';
  return el;
};
const barSpec = (own: object): Spec => ({ chart: 'bar', props: bars(own) });
const pieSpec = (own: object): Spec => ({ chart: 'pie', props: { data: [1, 2], animate: false, ...own } });

test('the element tells undefined once as its bars become a pie, and nothing for a pie that is refused', () => {
  const el = elementOf();
  const got: (Geometry | undefined)[] = [];
  const onGeometry = (g?: Geometry) => void got.push(g);
  el.spec = pieSpec({ onGeometry });
  expect(got).toEqual([]);
  el.spec = barSpec({ onGeometry });
  expect(got).toHaveLength(1);
  el.spec = pieSpec({ onGeometry, zoom: true });
  expect(el.spec.chart).toBe('bar');
  expect(got).toHaveLength(1);
  el.spec = pieSpec({ onGeometry });
  el.spec = pieSpec({ onGeometry, data: [2, 3] });
  expect(got.slice(1)).toEqual([undefined]);
  el.spec = barSpec({ onGeometry });
  expect(got).toHaveLength(3);
  expect(got[2]!.items()).toHaveLength(3);
  el.spec = pieSpec({});
  el.spec = pieSpec({ onGeometry });
  expect(got).toHaveLength(3);
});

test('a spec set from the undefined of a change of kind is the one shown, and a throw from it keeps the new kind', () => {
  const el = elementOf();
  const errors = vi.fn();
  el.addEventListener('swift-plot-error', errors);
  const back = barSpec({ data: rowsOf(1) });
  el.spec = barSpec({ onGeometry() {} });
  el.spec = pieSpec({ onGeometry: () => (el.spec = back) });
  expect(el.spec).toBe(back);
  expect(errors).not.toHaveBeenCalled();
  el.spec = barSpec({ onGeometry() {} });
  const pie = pieSpec({
    onGeometry() {
      throw new Error('boom');
    },
  });
  el.spec = pie;
  expect(errors).toHaveBeenCalledTimes(1);
  expect(el.spec).toBe(pie);
});

test('a bar whose onLayout or onGeometry sets another spec tells the element only what the one shown has', () => {
  for (const before of [undefined, pieSpec({}), barSpec({})]) {
    const el = elementOf();
    const got: (Geometry | undefined)[] = [];
    const onGeometry = (g?: Geometry) => void got.push(g);
    if (before) el.spec = before;
    const pie = pieSpec({ onGeometry });
    el.spec = barSpec({ onGeometry, yAxis: { domain: [0, 20] }, onLayout: () => (el.spec = pie) });
    expect(el.spec).toBe(pie);
    expect(got).toEqual([]);
    el.spec = barSpec({
      onGeometry: (g?: Geometry) => {
        got.push(g);
        el.spec = pie;
      },
    });
    expect(el.spec).toBe(pie);
    expect(got.map(g => !!g)).toEqual([true, false]);
    el.spec = barSpec({ onGeometry });
    expect(got).toHaveLength(3);
  }
});

test('the element tells nothing of a bar whose first onLayout throws, and keeps one whose onGeometry throws in place of another chart', () => {
  const boom = () => {
    throw new Error('boom');
  };
  define({ other: ((el: HTMLElement, props: never) => barChart(el, props)) as typeof barChart });
  const el = elementOf();
  const errors = vi.fn();
  el.addEventListener('swift-plot-error', errors);
  const onGeometry = vi.fn();
  const thrower = vi.fn(boom);
  el.spec = barSpec({ onGeometry, onLayout: boom });
  expect(el.spec).toBeUndefined();
  el.spec = barSpec({ onGeometry: thrower });
  expect(el.spec).toBeUndefined();
  expect(el.shadowRoot!.querySelector('canvas')).toBeNull();
  expect([onGeometry.mock.calls.length, thrower.mock.calls.length, errors.mock.calls.length]).toEqual([
    0, 1, 2,
  ]);
  el.spec = pieSpec({ onGeometry });
  expect(onGeometry).not.toHaveBeenCalled();

  const shown = barSpec({ onGeometry });
  el.spec = shown;
  expect(onGeometry).toHaveBeenCalledTimes(1);
  el.spec = { chart: 'other', props: bars({ onGeometry, data: rowsOf(1), onLayout: boom }) };
  expect(el.spec).toBe(shown);
  expect(onGeometry).toHaveBeenCalledTimes(1);
  const kept = { chart: 'other', props: bars({ onGeometry: thrower }) };
  el.spec = kept;
  expect(el.spec).toBe(kept);
  expect([thrower.mock.calls.length, errors.mock.calls.length]).toEqual([2, 4]);
  expect(el.shadowRoot!.querySelectorAll('canvas').length).toBeGreaterThan(0);
  el.spec = pieSpec({ onGeometry });
  expect(onGeometry.mock.calls.slice(1)).toEqual([[undefined]]);
});

test.each<[string, number, (el: ReturnType<typeof elementOf>, boom: () => never) => void]>([
  [
    'whose onGeometry removed the element and threw',
    0,
    (el, boom) => {
      el.spec = barSpec({
        onGeometry() {
          el.remove();
          boom();
        },
      });
    },
  ],
  [
    'whose onGeometry set a refused spec and threw',
    0,
    (el, boom) => {
      el.spec = barSpec({
        onGeometry() {
          el.spec = pieSpec({ zoom: true });
          boom();
        },
      });
    },
  ],
  [
    'whose onGeometry set another bar, which stays, and threw',
    1,
    (el, boom) => {
      const next = barSpec({ onGeometry() {} });
      el.spec = barSpec({
        onGeometry() {
          el.spec = next;
          boom();
        },
      });
      expect(el.spec).toBe(next);
    },
  ],
  [
    'updated to one with no onGeometry whose onLayout threw',
    0,
    (el, boom) => {
      el.spec = barSpec({ onGeometry() {} });
      const next = barSpec({ onLayout: boom });
      el.spec = next;
      expect(el.spec).toBe(next);
    },
  ],
])('a pie after a bar %s hears undefined %i times', (_name, times, act) => {
  const el = elementOf();
  const parent = el.parentElement!;
  const errors = vi.fn();
  el.addEventListener('swift-plot-error', errors);
  act(el, () => {
    throw new Error('boom');
  });
  expect(errors).toHaveBeenCalled();
  const onGeometry = vi.fn();
  el.spec = pieSpec({ onGeometry });
  if (!el.isConnected) parent.append(el);
  expect(el.shadowRoot!.querySelector('canvas')).not.toBeNull();
  expect(onGeometry.mock.calls).toEqual(Array(times).fill([undefined]));
});

test("a wrapper's onOverlayGeometry is told before the layout, with whether one follows, apart from onGeometry", () => {
  const heard: unknown[][] = [];
  const own = {
    onOverlayGeometry: (g: unknown, laying: boolean) => heard.push(['overlay', !!g, laying]),
    onLayout: () => heard.push(['layout']),
    onGeometry: (...given: unknown[]) => heard.push(['geometry', given.length]),
  };
  const chart = barChart(host(), { ...bars(), ...size, ...own } as never);
  expect(heard.splice(0)).toEqual([['overlay', true, true], ['layout'], ['geometry', 1]]);
  chart.update({ data: rowsOf(3, 8, 5) } as never);
  expect(heard.splice(0)).toEqual([
    ['overlay', true, false],
    ['geometry', 1],
  ]);
  chart.update({ onGeometry: undefined } as never);
  chart.update({ onGeometry: own.onGeometry } as never);
  expect(heard.splice(0)).toEqual([['geometry', 1]]);
});

const TIMED = { duration: 600, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' };
const fakeClock = () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  onTestFinished(() => void vi.useRealTimers());
};

test.each(Object.entries(surfaces))('%s gives the timing of its animation to onGeometry', (_, surface) => {
  fakeClock();
  const { show, now } = surface(sized());
  const got: (Geometry | undefined)[] = [];
  const animate = { duration: 600 };
  const onGeometry = (g?: Geometry) => got.push(g);
  show({ animate, onGeometry });
  vi.advanceTimersByTime(700);
  show({ animate, onGeometry, data: rowsOf(3, 8, 5) });
  vi.advanceTimersByTime(700);
  show({ animate, onGeometry, data: rowsOf(3, 8, 5, 6) });
  if (now) expect(now()).toBe(got[2]);
  show({ animate, onGeometry, data: rowsOf(3, 8, 5, 7) });
  expect(got.map(g => g!.transition)).toEqual([null, TIMED, TIMED, null]);
});

test('an easy chart animates over 300 ms by default, and its lines cross-fade over that', () => {
  fakeClock();
  const got: (Geometry | undefined)[] = [];
  const props = (...v: number[]) => ({
    data: v.map((y, x) => ({ x, y })),
    x: 'x',
    y: 'y',
    ...size,
    onGeometry: (g?: Geometry) => got.push(g),
  });
  const chart = lineChart(host(), props(1, 2) as never);
  vi.advanceTimersByTime(400);
  chart.update(props(1, 40) as never);
  vi.advanceTimersByTime(400);
  chart.update({ ...props(1, 90), animate: false } as never);
  expect(got.map(g => g!.transition)).toEqual([null, { ...TIMED, duration: 300 }, null]);
});

test('mount() gives no timing for bars that change on WebGL, with a geometry() in use too', () => {
  fakeClock();
  const column = (v: number) => new Float64Array(10_000).fill(NaN).fill(v, 0, 1);
  const own: (Geometry | undefined)[] = [];
  const got: (Geometry | undefined)[] = [];
  const props = (v: number) => ({
    ...marked(),
    ...size,
    animate: { duration: 600 },
    marks: [bar({ key: 'v', label: 'v', x: column(1), y: column(v), color: 'red' })],
    onGeometry: (g?: Geometry) => got.push(g),
  });
  const chart = mount(host(), { ...props(2), use: [geometry(g => own.push(g))] });
  vi.advanceTimersByTime(700);
  chart.update(props(8));
  expect(got.map(g => g!.transition)).toEqual([null, null]);
  expect(own).toEqual(got);
});

/** The mark on WebGL however few its points. */
const small = (m: Mark): Mark => ({ ...m, group: 'cloud', gl: { ...m.gl!, from: 1 } });
const col = (...v: number[]) => new Float64Array(v);
const cloudOf = (y: Float64Array) =>
  small(dots({ key: 'cloud', x: col(1, 1), y, r: col(3, 3), color: 'blue' }));
const beside = (v: number) => [
  ...marked({ data: rowsOf(v) }).marks,
  line({ key: 'lid', x: [0, 1], y: [9, 9], color: 'red' }),
  cloudOf(col(8, 8)),
];

test('mount() made again with the same picture times the next change beside WebGL dots, told or read late', () => {
  fakeClock();
  for (const told of [true, false])
    for (const moved of [true, false]) {
      const got: (Geometry | undefined)[] = [];
      const props = (v: number, a11y: boolean) => ({
        ...marked(),
        ...size,
        animate: { duration: 600 },
        marks: beside(v),
        a11y,
        ...(told && { onGeometry: (g?: Geometry) => got.push(g) }),
      });
      const el = host();
      const chart = mount(el, props(2, true) as never);
      vi.advanceTimersByTime(700);
      if (moved) chart.update(props(4, true) as never);
      vi.advanceTimersByTime(700);
      const was = chart.chart;
      const v = moved ? 4 : 2;
      chart.update(props(v, false) as never);
      expect(chart.chart).not.toBe(was);
      if (moved) expect(geometryOf(chart)!.transition).toEqual(TIMED);
      vi.advanceTimersByTime(700);
      chart.update(props(v + 1, false) as never);
      const last = geometryOf(chart)!;
      expect([told, moved, last.transition]).toEqual([told, moved, TIMED]);
      if (told) expect(got.map(g => g!.transition)).toEqual([null, ...(moved ? [TIMED] : []), TIMED]);
      chart.destroy();
    }
});

/** An axis whose conversion reads its own format. */
const tenfold = (from = (v: number, a: Axis) => Number(a.format!(v)) * 10): Axis => ({
  domain: [0, 10],
  label: '',
  format: String,
  to: v => v / 10,
  from,
});

test("an axis's own conversion is given that axis, with and without a report, as onLayout() gives it", () => {
  const offsets = new WeakMap<Axis, number>();
  const keyed = tenfold((v, a) => v * 10 + offsets.get(a)!);
  offsets.set(keyed, 1);
  for (const [y, values] of [
    [tenfold(), [20, 80, 50]],
    [keyed, [21, 81, 51]],
  ] as const)
    for (const report of [undefined, () => {}]) {
      let laid: Layout | undefined;
      const use = [geometry(report), onLayout(l => (laid = l))];
      const chart = plot(host(), { ...marked(), ...size, animate: undefined, y, use } as never);
      expect(
        geometryOf(chart)!
          .items()
          .map(k => k.value),
      ).toEqual(values);
      expect((laid as unknown as { yValue(px: number): number }).yValue(180)).toBeCloseTo(
        y === keyed ? 1 : 0,
      );
    }
});

test('mount() made again draws what was written over its marks, in its boxes and in the timing beside WebGL dots', () => {
  fakeClock();
  for (const next of [5, 7]) {
    const got: (Geometry | undefined)[] = [];
    const [height, cloud] = [col(2), col(5, 5)];
    const props = (y: Float64Array, over: Float64Array, a11y: boolean) => ({
      ...marked(),
      ...size,
      animate: { duration: 600 },
      marks: [
        bar({ key: 'v', label: 'v', x: [0], y, color: 'red' }),
        line({ key: 'lid', x: [0, 1], y: [9, 9], color: 'red' }),
        cloudOf(over),
      ],
      a11y,
      onGeometry: (g?: Geometry) => got.push(g),
    });
    const chart = mount(host(), props(height, cloud, true) as never);
    vi.advanceTimersByTime(700);
    height[0] = 3;
    cloud.fill(7);
    const was = chart.chart;
    chart.update({ a11y: false } as never);
    expect(chart.chart).not.toBe(was);
    expect(got.map(g => g!.items()[0]!.value)).toEqual([2, 3]);
    vi.advanceTimersByTime(700);
    chart.update(props(col(4), col(next, next), false) as never);
    expect([next, got[2]!.transition]).toEqual([next, next === 7 ? TIMED : null]);
    chart.destroy();
  }
});

const onBar = { color: 'blue', share: 0.5, slot: 0, of: 1 };
const fills = (): Record<string, [make: (at: Float64Array, inks: string[]) => Mark, fixed?: true]> => ({
  dots: [at => dots({ x: col(1, 2), y: at, r: col(9, 9), color: 'blue' })],
  'bar()': [at => bar({ x1: col(0.6, 1.6), x2: col(1.4, 2.4), y: at, color: 'blue' })],
  'bar() with colors': [
    (_, colors) => bar({ x1: col(0.6, 1.6), x2: col(1.4, 2.4), y: col(5, 5), color: 'blue', colors }),
    true,
  ],
  'errorBars()': [at => errorBars({ x: col(1, 2), y1: at, y2: col(8, 8), width: 4, color: 'blue' })],
  'error bars laid on bars': [
    x => standing({ x, y1: col(2, 2), y2: col(8, 8), width: 4, ...onBar }, footing(onBar, x)),
    true,
  ],
  'box()': [
    at =>
      box({
        x: col(1, 2),
        min: col(1, 1),
        q1: col(3, 3),
        median: at,
        q3: col(8, 8),
        max: col(9, 9),
        color: 'blue',
      }),
  ],
  'candlestick()': [
    at =>
      candlestick({
        x: col(1, 2),
        open: col(3, 3),
        high: col(9, 9),
        low: col(1, 1),
        close: at,
        color: 'blue',
      }),
  ],
});
const wraps: Record<string, (m: Mark) => Mark> = { itself: m => m, 'noHit()': noHit, 'quiet()': quiet };
/** Every mark is wrapped alike, so one stands for all in what depends on the wrapper. */
const wrapsOf = (name: string) => (name === 'dots' ? Object.keys(wraps) : ['noHit()']);
/** Laid error bars stand at 0.3, or at 1.7 once moved; the rest reach to 5, or to 7. */
const written = (name: string) =>
  (name === 'error bars laid on bars' ? [0.3, 1.7] : [5, 7]) as [number, number];

/** What the WebGL layer shows, read in the frame that drew it. */
const layerOf = (el: HTMLElement) => {
  const from = el.querySelectorAll('canvas')[1]!;
  const ctx = new OffscreenCanvas(from.width, from.height).getContext('2d')!;
  ctx.drawImage(from, 0, 0);
  return new Uint32Array(ctx.getImageData(0, 0, from.width, from.height).data.buffer);
};
const sameInk = (a: Uint32Array, b: Uint32Array) => a.every((v, i) => v === b[i]);

const besideFew = (el: HTMLElement, marks: Mark[], hidden: string[] = []) => {
  const got: (Geometry | undefined)[] = [];
  const own = (v: number, over: Mark[]) => [
    bar({ x: [0], y: [v], color: 'red' }),
    line({ x: [0, 1], y: [9, 9], color: 'red' }),
    ...over,
  ];
  let first = own(1, marks);
  const chart = plot(el, {
    ...marked(),
    ...size,
    marks: first,
    hidden,
    animate: undefined,
    use: [animate({ duration: 20 }), geometry(g => got.push(g))],
  } as never);
  const settle = () => vi.advanceTimersByTime(50);
  settle();
  return {
    /** The marks that stay, and those of `more` listed after them. */
    list(more: Mark[], keep = first.length) {
      first = [...first.slice(0, keep), ...more];
      chart.update({ marks: first });
      settle();
    },
    show() {
      chart.update({ hidden: [] });
      settle();
    },
    /** Whether an update to these beside a changed bar is timed, and whether WebGL shows what it did. */
    change(marks: Mark[]) {
      const was = layerOf(el);
      expect(was.some(v => v)).toBe(true);
      chart.update({ marks: own(2, marks) });
      const same = sameInk(was, layerOf(el));
      const { transition } = got.at(-1)!;
      chart.destroy();
      return [transition !== null, same];
    },
  };
};

test.each(Object.keys(fills()))(
  'WebGL %s written over once drawn times a change by what its buffers hold, also through a mark that shares them',
  name => {
    fakeClock();
    const [make] = fills()[name]!;
    const [was, now] = written(name);
    const fresh = (v: number) => small(make(col(v, v), [v === was ? 'blue' : 'red', 'green']));
    for (const by of wrapsOf(name))
      for (const next of [was, now])
        for (const left of by !== 'itself' && name === 'dots'
          ? ['both', 'the wrapped', 'the wrapper']
          : ['the wrapper']) {
          const wrap = wraps[by]!;
          const [at, inks] = [col(was, was), ['blue', 'green']];
          const mark = small(make(at, inks));
          const wrapped = wrap(mark);
          const run = besideFew(host(), [mark]);
          at.fill(now);
          inks[0] = 'red';
          run.list([wrapped]);
          if (left === 'the wrapped') run.list([], 3);
          if (left === 'the wrapper') run.list([wrapped], 2);
          const made = left === 'both' ? [fresh(next), wrap(fresh(next))] : [fresh(next)];
          expect([by, left, next, ...run.change(made)]).toEqual([by, left, next, next === was, next === was]);
        }
  },
);

test.each(Object.keys(fills()))(
  'WebGL %s written over before it is first shown times a change by what it was made or filled from',
  name => {
    fakeClock();
    const [make, fixed] = fills()[name]!;
    const [was, now] = written(name);
    const fresh = (v: number) => small(make(col(v, v), [v === was ? 'blue' : 'red', 'green']));
    for (const by of wrapsOf(name))
      for (const next of [was, now]) {
        const wrap = wraps[by]!;
        const [at, inks] = [col(was, was), ['blue', 'green']];
        const run = besideFew(host(), [wrap(small(make(at, inks)))], ['cloud']);
        at.fill(now);
        inks[0] = 'red';
        run.show();
        const kept = next === (fixed ? was : now);
        expect([by, next, ...run.change([wrap(fresh(next))])]).toEqual([by, next, kept, kept]);
      }
  },
);

test('WebGL dots that share channels alone keep buffers of their own, released with each, and the timing of their own', () => {
  fakeClock();
  const [made, freed] = (['createBuffer', 'deleteBuffer'] as const).map(name =>
    vi.spyOn(WebGL2RenderingContext.prototype, name),
  );
  onTestFinished(() => {
    for (const spy of [made, freed]) spy!.mockRestore();
  });
  const live = () => made!.mock.calls.length - freed!.mock.calls.filter(([b]) => b).length;
  const released: string[] = [];
  const cloud = (name: string, r: number, channels?: Mark['channels']): Mark => {
    const m = small(dots({ x: col(1, 2), y: col(5, 5), r: col(r, r), color: 'blue' }));
    return {
      ...m,
      channels: channels ?? m.channels,
      release: layer => (released.push(name), m.release!(layer)),
    };
  };
  const a = cloud('a', 9);
  const b = (name: string) => cloud(name, 4, a.channels);
  const run = besideFew(host(), [a]);
  const [one, two] = [b('b1'), b('b2')];
  run.list([one]);
  expect(live()).toBe(2);
  run.list([two], 3);
  expect([live(), released]).toEqual([2, ['b1']]);
  const over = noHit(two);
  run.list([over]);
  run.list([over], 3);
  expect([live(), released]).toEqual([2, ['b1']]);
  expect(run.change([a, noHit(b('b3'))])).toEqual([true, true]);
  expect(live()).toBe(0);
  expect(released.sort()).toEqual(['a', 'b1', 'b2', 'b3']);
});

const edgeless = { frame: 'blank', margin: { top: 0, right: 0, bottom: 0, left: 0 }, ...size } as const;
const flow = (colors: string[]) =>
  sankey({ nodes: ['a', 'b'], source: [0], target: [1], value: [1], colors, text: false });

test('a sankey is drawn in the colors its list holds at each draw, on the canvas and on WebGL', () => {
  for (const wrap of [(m: Mark) => m, small]) {
    const el = host();
    const inks = ['blue', 'green'];
    const mark = wrap(flow(inks));
    const node = () => pixel(el, 2, 100, +(wrap === small));
    inks[0] = 'red';
    const chart = plot(el, { ...edgeless, marks: [mark] });
    expect(node()).toEqual([255, 0, 0, 255]);
    inks[0] = 'blue';
    chart.update({ width: 280 });
    expect(node()).toEqual([0, 0, 255, 255]);
  }
});

test('a sankey on WebGL takes the timing away, as it is filled anew at each draw, and one on the canvas does not', () => {
  fakeClock();
  const inks = ['blue', 'green'];
  expect(besideFew(host(), [small(flow(inks))]).change([small(flow(inks))])).toEqual([false, true]);
  const got: (Geometry | undefined)[] = [];
  const marks = (v: number) => [...marked({ data: rowsOf(v) }).marks, flow(inks)];
  const use = [animate({ duration: 20 }), geometry(g => got.push(g))];
  const chart = plot(host(), { ...marked(), ...size, animate: undefined, marks: marks(1), use } as never);
  vi.advanceTimersByTime(50);
  chart.update({ marks: marks(2) });
  expect(got.at(-1)!.transition).toEqual({ ...TIMED, duration: 20 });
});

test('a sankey on WebGL and its noHit() listed after it are both drawn, and the one left once the other is gone', () => {
  const drawn = (...steps: ((m: Mark, over: Mark) => Mark[])[]) => {
    const el = host();
    const mark = small(flow(['blue', 'green']));
    const over = noHit(mark);
    const [first, ...more] = steps.map(step => step(mark, over));
    const chart = plot(el, { ...edgeless, marks: first! });
    for (const marks of more) chart.update({ marks });
    return layerOf(el);
  };
  const [one, both] = [drawn(m => [m]), drawn((m, over) => [m, over])];
  expect(sameInk(one, both)).toBe(false);
  expect(
    sameInk(
      drawn(
        m => [m],
        (m, over) => [m, over],
      ),
      both,
    ),
  ).toBe(true);
  expect(
    sameInk(
      drawn(
        (m, over) => [m, over],
        (_, over) => [over],
      ),
      one,
    ),
  ).toBe(true);
});

type Made = { chart?: unknown; destroy(): void; update(p: never): void };
test.each<[string, number, (el: HTMLElement, own: { onGeometry?: (g?: Geometry) => void }) => Made]>([
  [
    'plot()',
    3,
    (el, { onGeometry }) =>
      plot(el, { ...marked(), ...size, animate: undefined, use: [geometry(onGeometry)] } as never),
  ],
  [
    'mount() with WebGL dots, animated',
    5,
    (el, own) => mount(el, { ...marked(), ...size, animate: true, marks: beside(2), ...own } as never),
  ],
  [
    'mount() with a log axis',
    3,
    (el, own) =>
      mount(el, { ...marked(), ...size, y: log({ label: '', format: v => `${v}` }), ...own } as never),
  ],
  [
    'mount() with a transformed axis of its own',
    3,
    (el, own) => mount(el, { ...marked(), ...size, y: tenfold(), ...own } as never),
  ],
  [
    'barChart() with text and an axis format',
    3,
    (el, own) =>
      barChart(el, {
        ...bars(),
        ...size,
        text: true,
        maxBarWidth: 20,
        yAxis: { domain: [0, 10], valueFormat: (v: number) => `${v}` },
        ...own,
      } as never),
  ],
  [
    'a stacked barChart()',
    2,
    (el, own) =>
      barChart(el, {
        ...bars({ data: [{ k: 'a', p: 1, q: 2 }], y: ['p', 'q'], stack: true, text: true }),
        ...size,
        ...own,
      } as never),
  ],
  [
    'a cumulative comboChart() with a row left out',
    3,
    (el, own) =>
      comboChart(el, {
        ...bars({ data: [...rowsOf(2, 8, 5), { k: null, v: 1 }], y: undefined, bars: 'v' }),
        ...size,
        cumulative: true,
        ...own,
      } as never),
  ],
  [
    'histogramChart()',
    2,
    (el, own) => histogramChart(el, { ...frame, ...size, data: [1, 2, 4], bins: 2, ...own } as never),
  ],
  [
    'lineChart() with a log axis',
    3,
    (el, own) => lineChart(el, { ...bars(), ...size, yAxis: { scale: 'log' }, ...own } as never),
  ],
  [
    'a stacked areaChart() with points',
    4,
    (el, own) =>
      areaChart(el, {
        ...bars({
          data: [
            { k: 1, p: 1, q: 2 },
            { k: 2, p: 2, q: 1 },
          ],
          y: ['p', 'q'],
          stack: true,
          points: true,
        }),
        ...size,
        ...own,
      } as never),
  ],
  ['scatterChart()', 3, (el, own) => scatterChart(el, { ...bars(), ...size, ring: 2, ...own } as never)],
])('a geometry of %s held past the chart keeps nothing of it alive, read or not', async (_, items, make) => {
  const run = (told: boolean, reading: boolean) => {
    const got: (Geometry | undefined)[] = [];
    const chart = make(host(), told ? { onGeometry: g => got.push(g) } : {});
    chart.update({ width: 280 } as never);
    const held = geometryOf(chart as never)!;
    if (told) expect(got.at(-1)).toBe(held);
    if (reading) held.items();
    const core = captures.get((chart.chart ?? chart) as never)!(true) as object;
    chart.destroy();
    return { held, core: new WeakRef(core) };
  };
  const devtools = cdp() as unknown as { send(method: string): Promise<unknown> };
  for (const told of [true, false])
    for (const reading of [true, false]) {
      const made = [1, 2, 3].map(() => run(told, reading));
      const gone = () => made.filter(k => !k.core.deref()).length;
      for (let i = 0; i < 10 && gone() < 2; i++) {
        await frames(1);
        await devtools.send('HeapProfiler.collectGarbage');
      }
      // V8 itself can keep one chart, by the shape of the last object that a literal made.
      expect([told, reading, gone() >= 2]).toEqual([told, reading, true]);
      expect(made.map(k => k.held.items().length)).toEqual([items, items, items]);
    }
});

test('mount() and a combo time the bars on the canvas beside equal WebGL dots made anew', () => {
  fakeClock();
  const got: (Geometry | undefined)[] = [];
  const onGeometry = (g?: Geometry) => got.push(g);
  const n = 30_000;
  const shared = { ...frame, ...size, animate: { duration: 600 }, onGeometry };
  const column = (v: number) => new Float64Array(n).fill(v);
  const mounted = (v: number, at = 8) => ({
    ...marked({ data: rowsOf(v) }),
    ...shared,
    marks: [
      ...marked({ data: rowsOf(v) }).marks,
      line({ key: 'lid', x: [0, 1], y: [9, 9], color: 'red' }),
      dots({ key: 'cloud', x: column(1), y: column(at), r: column(3), color: 'blue' }),
    ],
  });
  const combo = (v: number, at = 8) => ({
    ...shared,
    data: Array.from({ length: n }, (_, i) => ({ k: i, a: i ? 1 : v, b: at })),
    x: 'k',
    bars: 'a',
    lines: 'b',
    points: true,
    yAxis: { domain: [0, 10] },
  });
  const run = <P>(el: HTMLElement, chart: { update(p: P): void }, props: (v: number, at?: number) => P) => {
    vi.advanceTimersByTime(700);
    expect(el.querySelectorAll('canvas')[1]!.style.display).toBe('');
    chart.update(props(4));
    vi.advanceTimersByTime(700);
    chart.update(props(5, 7));
    return got.splice(0).map(g => g!.transition);
  };
  const [a, b] = [host(), host()];
  expect(run(a, mount(a, mounted(2)), mounted as never)).toEqual([null, TIMED, null]);
  expect(run(b, comboChart(b, combo(2) as never), combo as never)).toEqual([null, TIMED, null]);
});

test('rows that move under equal bars have no timing while the bars still move, and leave WebGL bars theirs', () => {
  fakeClock();
  const got: (Geometry | undefined)[] = [];
  const onGeometry = (g?: Geometry) => got.push(g);
  const rows = (n: number, from: number) => Array.from({ length: n }, (_, i) => (i + from) % n);
  const run = (n: number) => {
    const values = (v: number) => [...Array<number>(n - 1).fill(1), v];
    const chart = reversed({ values: values(2), order: rows(n, 0), onGeometry }, undefined, [
      animate({ duration: 600 }),
    ]);
    vi.advanceTimersByTime(700);
    chart.update({ values: values(5), order: rows(n, 1) });
    vi.advanceTimersByTime(100);
    chart.update({ order: rows(n, 2) });
    return got.splice(0).map(g => g!.transition);
  };
  expect(run(3)).toEqual([null, TIMED, null]);
  expect(run(10_000)).toEqual([null, null, null]);
});

test.each<[string, (el: HTMLElement, chart: { update(props: never): void }) => void]>([
  ['the pointer over a bar', el => void hover(el, 60, 170)],
  [
    'the pointer over a legend entry',
    el => {
      const entry = entriesOf(el)[1]!;
      entry.dispatchEvent(new PointerEvent('pointermove', middleOf(entry)));
    },
  ],
  ['focused', (_, chart) => chart.update({ focused: 'q' } as never)],
])('a move that %s ends at once sends no geometry and leaves the timing given', (_, act) => {
  fakeClock();
  const el = host();
  const got: (Geometry | undefined)[] = [];
  const props = (p: number) => ({
    data: [
      { k: 'a', p, q: 2 },
      { k: 'b', p: 3, q: 4 },
    ],
    x: 'k',
    y: ['p', 'q'],
    yAxis: { domain: [0, 10] },
    ...size,
    animate: { duration: 600 },
    grid: false,
    onGeometry: (g?: Geometry) => got.push(g),
  });
  const chart = barChart(el, props(2) as never);
  vi.advanceTimersByTime(700);
  chart.update(props(9) as never);
  vi.advanceTimersByTime(50);
  const { x1, x2, y1 } = got[1]!.box('p', 0)!;
  const top = () => pixel(el, (x1 + x2) / 2, y1 + 4)[3]!;
  expect(top()).toBe(0);
  act(el, chart as never);
  expect(top()).toBeGreaterThan(0);
  expect(got).toHaveLength(2);
  expect(geometryOf(chart)).toBe(got[1]);
  expect(got[1]!.transition).toEqual(TIMED);
});

/** The start of the device pixel that a place in CSS px is in. */
const pixelAt = (v: number) => Math.floor(v * devicePixelRatio) / devicePixelRatio;

/**
 * Each bar with a size by its own pixels and by the hit test with no reach: a pixel inside each edge is its, one outside is not.
 * `slotOf` says which row of its mark the item must be, from the fixture and not from what was hit.
 */
const exact = (
  el: HTMLElement,
  chart: Parameters<typeof geometryOf>[0],
  inks: Record<string, Ink>,
  slotOf: (item: GeometryItem, i: number) => number | undefined,
) => {
  const internals = captures.get('chart' in chart ? chart.chart : chart)!(true) as Internals;
  const read = snapshot(el);
  const half = 0.5 / devicePixelRatio;
  const items = geometryOf(chart)!.items();
  for (const [i, item] of items.entries()) {
    const { box, seriesId, row } = item;
    const [x, y] = [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];
    if (box.x1 === box.x2 || box.y1 === box.y2) continue;
    const at = (px: number, py: number) => {
      const hit = internals.hit(px, py, 0);
      return {
        ink: inks[seriesId!]!(read(pixelAt(px), pixelAt(py))),
        hit: hit && `${hit.mark.group ?? hit.mark.label}:${hit.row}`,
      };
    };
    const own = at(x, y);
    expect([seriesId, row, own]).toEqual([
      seriesId,
      row,
      { ink: true, hit: `${seriesId}:${slotOf(item, i)}` },
    ]);
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const edge = (off: number) =>
        at(dx ? (dx < 0 ? box.x1 : box.x2) + dx * off : x, dy ? (dy < 0 ? box.y1 : box.y2) + dy * off : y);
      expect([seriesId, row, dx, dy, edge(-half)]).toEqual([seriesId, row, dx, dy, own]);
      expect([seriesId, row, dx, dy, edge(half).ink]).toEqual([seriesId, row, dx, dy, false]);
      expect(edge(half).hit).not.toBe(own.hit);
    }
  }
};
type Ink = (p: number[]) => boolean;
const PAINT: Record<string, Ink> = { p: reddish, q: bluish };
const densities = (run: () => void) => {
  const ratio = vi.spyOn(window, 'devicePixelRatio', 'get');
  onTestFinished(() => ratio.mockRestore());
  for (const dpr of [1, 2]) {
    ratio.mockReturnValue(dpr);
    run();
  }
};

const wide = [
  { k: 'a', p: 3, q: 5 },
  { k: null, p: 9, q: 9 },
  { k: 'b', p: -2, q: null },
  { k: 'c', p: 0, q: 4 },
];
/** Row 0 is written over by row 3, and 'c' has no row of q. */
const long = [
  { k: 'a', s: 'p', v: 9 },
  { k: 'b', s: 'q', v: 4 },
  { k: null, s: 'q', v: 9 },
  { k: 'a', s: 'p', v: 3 },
  { k: 'c', s: 'p', v: -2 },
  { k: 'a', s: 'q', v: 5 },
];
const timed = [
  { k: 3, p: 3, q: 1 },
  { k: null, p: 9, q: 9 },
  { k: 1, p: 2, q: null },
  { k: 2, p: -1, q: 4 },
];
const pair = { data: wide, y: ['p', 'q'] };
const lengthwise = { data: long, y: 'v', series: 's' };
const combined = { y: undefined, bars: ['p', 'q'] };
type Drew = [id: string, row: number | undefined, value: number | null];
/** The bar of its series that a row is, where the chart leaves out rows or lays them by their category. */
const WIDE_SLOTS = { p: { 0: 0, 2: 1, 3: 2 }, q: { 0: 0, 2: 1, 3: 2 } };
const LONG_SLOTS = { p: { 3: 0, 4: 2 }, q: { 1: 1, 5: 0 } };
/** The category that a series of long data has no row of. */
const LONG_GAPS = { p: 1, q: 2 };
const texts = (rows: unknown[][]) => rows.map(r => r.join(' ')).sort();
const WIDE: Drew[] = [
  ['p', 0, 3],
  ['p', 2, -2],
  ['p', 3, 0],
  ['q', 0, 5],
  ['q', 3, 4],
];
const STACKED: Drew[] = [...WIDE.slice(0, 4), ['q', 2, null], WIDE[4]!];
const LONG: Drew[] = [
  ['p', 3, 3],
  ['p', 4, -2],
  ['q', 5, 5],
  ['q', 1, 4],
];
const RUNNING: Drew[] = [
  ['p', 3, 3],
  ['p', undefined, null],
  ['p', 4, -2],
  ['q', 5, 5],
  ['q', 1, 4],
  ['q', undefined, null],
];
const TIMED_ROWS: Drew[] = [
  ['p', 0, 3],
  ['p', 2, 2],
  ['p', 3, -1],
  ['q', 0, 1],
  ['q', 3, 4],
];
const gapped = (rows: Drew[]): Drew[] => [...rows.slice(0, 4), ['q', 2, null], rows[4]!];

test.each<[string, object, Drew[], stacks?: string[]]>([
  ['grouped', pair, WIDE],
  ['grouped and capped', { ...pair, maxBarWidth: 9 }, WIDE],
  ['stacked', { ...pair, stack: true }, STACKED, ['stack', 'stack']],
  ['in two stacks', { ...pair, stack: true, group: { p: 'm' } }, STACKED, ['group:m', 'series:q']],
  ['lying', { ...pair, horizontal: true }, WIDE],
  [
    'lying, stacked and capped',
    { ...pair, horizontal: true, stack: true, maxBarWidth: 9 },
    STACKED,
    ['stack', 'stack'],
  ],
  ['of one series', { data: wide, y: 'p' }, WIDE.slice(0, 3)],
  ['of one series, capped', { data: wide, y: 'p', maxBarWidth: 15 }, WIDE.slice(0, 3)],
  [
    'of one series, under a cap that does not bite',
    { data: wide, y: 'p', maxBarWidth: 150 },
    WIDE.slice(0, 3),
  ],
  ['of long data', lengthwise, LONG],
  [
    'of long data, stacked',
    { ...lengthwise, stack: true },
    [LONG[0]!, ['p', undefined, null], ...LONG.slice(1), ['q', undefined, null]],
    ['stack', 'stack'],
  ],
  ['cumulative', { ...pair, cumulative: true }, STACKED],
  ['of long data, cumulative', { ...lengthwise, cumulative: true }, RUNNING],
  ['of a combo with text on x', { ...combined, data: wide }, WIDE],
  [
    'of a combo with text on x, stacked',
    { ...combined, data: wide, stack: true },
    STACKED,
    ['stack', 'stack'],
  ],
  ['of a combo with numbers on x', { ...combined, data: timed, bars: 'p' }, TIMED_ROWS.slice(0, 3)],
  [
    'of a combo with numbers on x, stacked',
    { ...combined, data: timed, stack: true },
    gapped(TIMED_ROWS),
    ['stack', 'stack'],
  ],
  [
    'of a combo, cumulative',
    { ...combined, data: timed, bars: 'p', cumulative: true },
    TIMED_ROWS.slice(0, 3),
  ],
  [
    'of a combo, cumulative and stacked',
    { ...combined, data: timed, cumulative: true, stack: true },
    gapped(TIMED_ROWS),
    ['stack', 'stack'],
  ],
])('the bars %s are found by the row of the data, where they are painted and hit', (_, own, want, stacks) => {
  const lying = 'horizontal' in own;
  const values = { domain: [-10, 20] as [number, number] };
  const props = {
    x: 'k',
    ...own,
    ...frame,
    width: 200,
    height: 150,
    colors: { p: 'red', q: 'blue' },
    radius: 0,
    grid: false,
    legend: false,
    [lying ? 'xAxis' : 'yAxis']: values,
  };
  const draw = 'bars' in own ? comboChart : barChart;
  densities(() => {
    const el = host();
    const chart = draw(el, props as never);
    const made = geometryOf(chart)!;
    const items = made.items();
    expect(texts(items.map(i => [i.seriesId, i.row, i.value]))).toEqual(texts(want));
    for (const i of items) {
      expect([i.kind, i.stack]).toEqual(['bar', stacks?.['pq'.indexOf(i.seriesId!)]]);
      if (i.row === undefined) continue;
      expect(made.box(i.seriesId!, i.row)).toEqual(i.box);
      expect(made.keysOf(i.row, i.seriesId)).toEqual([i.key]);
      expect(made.rowsOf(i.key)).toEqual([i.row]);
    }
    const { length } = (own as { data: object[] }).data;
    for (const id of ['p', 'q'])
      for (let row = -1; row <= length; row++)
        if (!want.some(w => w[0] === id && w[1] === row)) expect(made.keysOf(row, id)).toEqual([]);
    exact(el, chart, PAINT, ({ seriesId, row }) => {
      const id = seriesId as 'p' | 'q';
      if (row === undefined) return LONG_GAPS[id];
      const slots: Record<number, number> = ('series' in own ? LONG_SLOTS : WIDE_SLOTS)[id];
      return 'bars' in own ? row : slots[row];
    });
  });
});

test('a running total is reported again where a missing value becomes a zero, which draws the same bars', () => {
  const values: unknown[] = [];
  const props = (v: number | null) => ({
    ...bars({ data: [...rowsOf(2), { k: 'z', v }] }),
    ...size,
    cumulative: true,
    onGeometry: (g?: Geometry) => values.push(g!.items().map(i => i.value)),
  });
  const chart = barChart(host(), props(null) as never);
  chart.update(props(null) as never);
  chart.update(props(0) as never);
  chart.update(props(0) as never);
  expect(values).toEqual([
    [2, null],
    [2, 0],
  ]);
});

const NUMBERS = [0, 1, 1.5, NONE, 2, 5, 7.9, 8, -3, 20, Infinity];
const EDGES = [0, 1, 2, 4, 5, 8];
test.each<[string, object, (number | null)[]]>([
  ['counts', {}, [1, 2, 1, 0, 3]],
  ['running counts', { cumulative: true }, [1, 3, 4, 4, 7]],
  ['running shares', { cumulative: 'share' }, [1 / 7, 3 / 7, 4 / 7, 4 / 7, 1]],
])(
  'a histogram of %s has a bin for each bar, where it is painted and hit, with the rows it counts',
  (_, own, want) => {
    densities(() => {
      const el = host();
      const data = NUMBERS.map(v => ({ v }));
      const props = { data, x: 'v', bins: EDGES, ...own, ...frame, ...size, colors: ['red'], grid: false };
      const chart = histogramChart(el, props as never);
      const made = geometryOf(chart)!;
      const items = made.items('count');
      expect(items).toEqual(made.items());
      expect(items.map(i => [i.kind, i.x0, i.x1, i.value, 'row' in i])).toEqual(
        want.map((v, i) => ['bin', EDGES[i], EDGES[i + 1], v, false]),
      );
      expect(items.map(i => [...(made.rowsOf(i.key) as Uint32Array)])).toEqual([
        [0],
        [1, 2],
        [4],
        [],
        [5, 6, 7],
      ]);
      items.forEach((i, n) => n && expect(i.box.x1 - items[n - 1]!.box.x2).toBe(1));
      const bin = [0, 1, 1, NONE, 2, 4, 4, 4];
      for (let row = -1; row <= data.length; row++) {
        const of = items[bin[row] ?? -1];
        expect([row, made.keysOf(row)]).toEqual([row, of ? [of.key] : []]);
        expect(made.box('count', row)).toEqual(of?.box);
      }
      expect(made.keysOf(0.5)).toEqual([]);
      exact(el, chart, { count: reddish }, (_item, i) => i);
    });
  },
);

test('the bins of a histogram hold every finite row once, whatever its rows', () => {
  const spread = Array.from({ length: 500 }, (_, i) => Math.sin(i) * 100);
  for (const data of [[], [NONE, NONE], [4], [4, 4, NONE], spread, new Float32Array(spread)])
    for (const cumulative of [false, true]) {
      const made = geometryOf(histogramChart(host(), { data, cumulative, ...frame, ...size } as never))!;
      const rows = made.items().flatMap(i => [...(made.rowsOf(i.key) as Uint32Array)]);
      expect(rows.sort((a, b) => a - b)).toEqual(
        Array.from(data).flatMap((v, i) => (Number.isFinite(v) ? [i] : [])),
      );
      expect(made.items().length > 0).toBe(data.length > 0);
    }
});

test('a histogram of one edge or none has no bin, and no row is in one', () => {
  for (const bins of [[], [4]]) {
    const made = geometryOf(histogramChart(host(), { data: [4, 5], bins, ...frame, ...size }))!;
    expect([made.items(), made.keysOf(0), made.box('count', 0)]).toEqual([[], [], undefined]);
  }
});

test('the rows of 200,000 behind the bins are listed at the first rowsOf(), once for the chart', () => {
  const N = 200_000;
  const lists: number[] = [];
  const Real = Uint32Array;
  vi.stubGlobal(
    'Uint32Array',
    new Proxy(Real, {
      construct(of, given: [number]) {
        if (given[0] >= N) lists.push(given[0]);
        return Reflect.construct(of, given);
      },
    }),
  );
  onTestFinished(() => void vi.unstubAllGlobals());
  const data = Float64Array.from({ length: N }, (_, i) => i % 100);
  const made = geometryOf(histogramChart(host(), { data, bins: 10, ...frame, ...size }))!;
  const items = made.items();
  expect(items.map(i => i.value)).toEqual(Array(10).fill(N / 10));
  expect(made.keysOf(N - 1)).toEqual([items[9]!.key]);
  expect(made.box('count', 0)).toEqual(items[0]!.box);
  expect(lists).toEqual([]);
  expect(items.map(i => made.rowsOf(i.key)!.length)).toEqual(Array(10).fill(N / 10));
  expect(lists).toHaveLength(1);
});

test('a histogram is reported again for rows that change bins under equal bars, and each snapshot keeps its own rows', () => {
  const got: Geometry[] = [];
  const onGeometry = (g?: Geometry) => got.push(g!);
  const rows = (g: Geometry) => g.items().map(i => [...(g.rowsOf(i.key) as Uint32Array)]);
  const props = { bins: [0, 5, 10], ...frame, ...size, onGeometry };
  const data = new Float64Array([1, 7, 2]);
  const chart = histogramChart(host(), { data, ...props });
  chart.update({ data: data.slice() } as never);
  chart.update({ data: data.subarray(0), xAxis: {} } as never);
  expect(got).toHaveLength(1);
  data.set([7, 1, 2]);
  chart.update({ dataVersion: 1 } as never);
  expect(got).toHaveLength(2);
  expect(got.map(g => g.items().map(i => i.value))).toEqual([
    [2, 1],
    [2, 1],
  ]);
  data.fill(9);
  chart.destroy();
  const first = got[0]!.items()[0]!.key;
  expect([got[1]!.rowsOf(first), got[1]!.box(first)]).toEqual([undefined, undefined]);
  expect(got.map(rows)).toEqual([
    [[0, 2], [1]],
    [[1, 2], [0]],
  ]);
});

test("a list that rowsOf() gave is the app's own: editing or moving it changes no later answer", () => {
  const made = geometryOf(histogramChart(host(), { data: [1, 7, 2], bins: [0, 5, 10], ...frame, ...size }))!;
  const [low, high] = made.items().map(i => i.key);
  const read = (key: typeof low) => made.rowsOf(key!) as Uint32Array<ArrayBuffer>;
  read(low).reverse();
  expect([...read(low)]).toEqual([0, 2]);
  const { buffer } = read(low);
  structuredClone(buffer, { transfer: [buffer] });
  expect([[...read(low)], [...read(high)]]).toEqual([[0, 2], [1]]);
});

test('numbers written over in place under equal bars make a new snapshot with no report, also of one never read', () => {
  const shared = { ...frame, ...size };
  const numbers = new Float64Array([1, 7, 2]);
  const histogram = histogramChart(host(), { data: numbers, bins: [0, 5, 10], ...shared });
  const v = new Float64Array([2, NONE]);
  const running = barChart(host(), {
    data: { k: ['a', 'b'], v },
    x: 'k',
    y: 'v',
    cumulative: true,
    ...shared,
  });
  for (const [chart, write] of [
    [histogram, () => numbers.set([7, 1, 2])],
    [running, () => v.set([2, 0])],
  ] as const) {
    const first = geometryOf(chart)!;
    chart.update({ xAxis: {} } as never);
    expect(geometryOf(chart)).toBe(first);
    write();
    chart.update({ dataVersion: 1 } as never);
    expect(geometryOf(chart)).not.toBe(first);
  }
  const bins = geometryOf(histogram)!;
  expect(bins.items().map(i => [...(bins.rowsOf(i.key) as Uint32Array)])).toEqual([[1, 2], [0]]);
  expect(
    geometryOf(running)!
      .items()
      .map(i => i.value),
  ).toEqual([2, 0]);
});

test('the rows behind the bars of a combo with a row left out are listed once for its data, not at each draw', () => {
  const N = 1234;
  let lists = 0;
  const Real = Float64Array;
  vi.stubGlobal(
    'Float64Array',
    new Proxy(Real, {
      construct(of, given: [number]) {
        if (given[0] === N) lists++;
        return Reflect.construct(of, given);
      },
    }),
  );
  onTestFinished(() => void vi.unstubAllGlobals());
  const rows = (v: number) => Array.from({ length: N }, (_, k) => ({ k: k ? k : null, v }));
  const props = { data: rows(1), x: 'k', bars: 'v', cumulative: true, ...frame, ...size };
  const chart = comboChart(host(), props as never);
  lists = 0;
  chart.update({ width: 280 } as never);
  chart.update({ width: 260 } as never);
  expect(lists).toBe(0);
  chart.update({ data: rows(2) } as never);
  const made = geometryOf(chart)!;
  const last = made.items().at(-1)!;
  expect([made.keysOf(0), last.row, last.value]).toEqual([[], N - 1, 2]);
});

test("plot() of a histogram's spec has its bins, and a bar of the app beside them stays a bar", () => {
  const spec = histogramChart.spec({ data: [1, 2, 7], bins: [0, 5, 10], ...frame, ...size });
  const beside = bar({ x1: [6], x2: [7], y: [1], label: 'own', color: 'blue' });
  const made = geometryOf(plot(host(), { ...spec, marks: [...spec.marks!, beside] }))!;
  expect(made.items().map(i => [i.kind, i.seriesId, i.value])).toEqual([
    ['bin', 'count', 2],
    ['bin', 'count', 1],
    ['bar', 'own', 1],
  ]);
  expect(made.keysOf(1).map(k => [...(made.rowsOf(k) as Uint32Array)])).toEqual([[0, 1]]);
});

const three = [3, 8, 5].map(v => ({ v, w: v + 4, lo: v - 1, hi: v + 1 }));
const xyz = { data: three.map((d, x) => ({ ...d, x })), x: 'x', y: 'v', ...frame, ...size };
const inK = { ...xyz, data: three.map((d, i) => ({ ...d, k: 'abc'[i]! })), x: 'k' };
const whiskered = { errorBars: { low: 'lo', high: 'hi' } };
const DAY = 86400000;
/** The spec() of each chart whose items have rows, by the keys of its marks. */
const ROWED: [string, string[], { marks: Mark[] }][] = [
  ['a line', ['series:v'], lineChart.spec(xyz as never)],
  ['a line of running totals', ['series:v'], lineChart.spec({ ...xyz, cumulative: true } as never)],
  ['a line with error bars', ['errorBars:v', 'series:v'], lineChart.spec({ ...xyz, ...whiskered } as never)],
  [
    'a line compared',
    ['series:v', 'series:previous'],
    lineChart.spec({
      ...xyz,
      data: xyz.data.map(d => ({ ...d, x: new Date(d.x * DAY) })),
      compare: { days: 1 },
    } as never),
  ],
  ['an area', ['series:v'], areaChart.spec(xyz as never)],
  [
    'stacked areas',
    ['series:v', 'series:w'],
    areaChart.spec({ ...xyz, y: ['v', 'w'], stack: true } as never),
  ],
  [
    'areas of running totals',
    ['series:v', 'series:w'],
    areaChart.spec({ ...xyz, y: ['v', 'w'], cumulative: true } as never),
  ],
  ['bars', ['series:v'], barChart.spec(inK as never)],
  ['bars of running totals', ['series:v'], barChart.spec({ ...inK, cumulative: true } as never)],
  ['bars with error bars', ['series:v', 'errorBars:v'], barChart.spec({ ...inK, ...whiskered } as never)],
  ['a scatter', ['series:v'], scatterChart.spec(xyz as never)],
  ['a scatter of ticks', ['series:v'], scatterChart.spec({ ...xyz, shape: 'tick' } as never)],
  [
    'a scatter with error bars',
    ['errorBars:v', 'series:v'],
    scatterChart.spec({ ...xyz, ...whiskered } as never),
  ],
  [
    'a combo of running totals',
    ['series:v', 'series:w'],
    comboChart.spec({ ...inK, y: undefined, bars: 'v', lines: 'w', cumulative: true } as never),
  ],
  [
    'a combo with a row left out',
    ['series:v', 'series:w'],
    comboChart.spec({
      ...inK,
      data: [{ k: null, v: 1, w: 1 }, ...inK.data],
      y: undefined,
      bars: 'v',
      lines: 'w',
    } as never),
  ],
  [
    'a histogram',
    ['histogram'],
    histogramChart.spec({ data: [1, 2, 7], bins: [0, 5, 10], ...frame, ...size }),
  ],
  ['a box plot', ['box'], boxPlotChart.spec({ data: [1, 2, 3, 4, 9], ...frame, ...size })],
  [
    'a candlestick',
    ['candlestick'],
    candlestickChart.spec({
      ...xyz,
      y: undefined,
      open: 'v',
      high: 'hi',
      low: 'lo',
      close: 'v',
    } as never),
  ],
  [
    'a heatmap',
    ['heatmap'],
    heatmapChart.spec({ ...inK, data: inK.data.map(d => ({ ...d, y: 'a' })), y: 'y', value: 'v' } as never),
  ],
];
const MAKERS = { area, bar, box, candlestick, dots, errorBars, heatmap, line, ticks } as unknown as {
  [type: string]: (o: object) => Mark;
};
/** The same mark in another colour; the `fill` and the `dash` in a line's options are the chart's props, no paints, and a heatmap's `color` a scale. */
const remade = ({ type, key, options }: Mark) =>
  MAKERS[type]!({
    ...options,
    key,
    ...(type === 'line' && { fill: undefined, dash: undefined }),
    ...(type === 'heatmap' ? { alpha: 0.5 } : { color: 'red' }),
  });
const replaced = (spec: { marks: Mark[] }, key: string, by: (m: Mark) => Mark) =>
  geometryOf(plot(host(), { ...spec, marks: spec.marks.map(m => (m.key === key ? by(m) : m)) } as never))!;

test.each(ROWED.flatMap(([name, keys, spec]) => keys.map(key => [name, key, keys, spec] as const)))(
  "plot() of a spec, %s: a mark of the app's under %s has the chart's rows and values only where it is of the same type",
  (_, key, keys, spec) => {
    expect(new Set(spec.marks.map(m => m.key))).toEqual(new Set(keys));
    const listedOf = (g: Geometry) =>
      g
        .items()
        .map(({ key: k, box: _b, ink: _i, ...item }) => ({ ...item, rows: [...(g.rowsOf(k) as number[])] }));
    const made = listedOf(geometryOf(plot(host(), spec as never))!);
    expect(made.length).toBeGreaterThan(0);
    expect(made.flatMap(i => i.rows).length).toBeGreaterThan(0);
    const same = replaced(spec, key, remade);
    expect(listedOf(same)).toEqual(made);

    const values = key === 'heatmap' ? [0, 0, 0] : [2, 4, 6];
    const own = { key, x: [0, 0, 0], y: values, label: 'own', color: 'blue' };
    const other = replaced(spec, key, m =>
      m.type === 'dots' ? ticks({ ...own, size: 4 }) : dots({ ...own, r: [4, 4, 4] }),
    );
    expect(other.items('own').map(i => [i.kind, i.value, i.row, other.rowsOf(i.key)])).toEqual(
      values.map(v => ['dot', v, undefined, undefined]),
    );
  },
);

test('plot() of a spec whose own list of marks the app wrote to gives no rows to a mark of another type under a key of it', () => {
  const spec = lineChart.spec({ ...xyz, cumulative: true } as never) as { marks: Mark[] };
  spec.marks[0] = dots({ key: 'series:v', x: [0, 1], y: [2, 4], r: [4, 4], label: 'own', color: 'blue' });
  const made = geometryOf(plot(host(), spec as never))!;
  expect(made.items().map(i => [i.value, i.row])).toEqual([
    [2, undefined],
    [4, undefined],
  ]);
});

test("plot() of a histogram's spec gives no bins to a bar with none of its own under its key", () => {
  const spec = histogramChart.spec({ data: [1, 2, 7], bins: [0, 5, 10], ...frame, ...size });
  const lying = { x: [0, 1, 2], y1: [0, 1, 2], y2: [1, 2, 3], horizontal: true } as const;
  const made = replaced(spec, 'histogram', () =>
    bar({ key: 'histogram', ...lying, label: 'own', color: 'blue' }),
  );
  expect(made.items().map(i => [i.kind, i.row, made.rowsOf(i.key)])).toEqual(
    [0, 1, 2].map(() => ['bar', undefined, undefined]),
  );
});

/** Rows out of order in x, one with no x and one with no q. */
const shuffled = [
  { k: 3, p: 3, q: 1 },
  { k: null, p: 9, q: 9 },
  { k: 1, p: 6, q: null },
  { k: 2, p: 1, q: 4 },
];
const POINTS: Drew[] = [
  ['p', 0, 3],
  ['p', 2, 6],
  ['p', 3, 1],
  ['q', 0, 1],
  ['q', 3, 4],
];
const apart = [
  { k: 2, s: 'p', v: 3 },
  { k: 1, s: 'q', v: 4 },
  { k: 1, s: 'p', v: 6 },
  { k: 3, s: 'q', v: 1 },
];
const APART: Drew[] = [
  ['p', 0, 3],
  ['p', 2, 6],
  ['q', 1, 4],
  ['q', 3, 1],
];
/** Where a value and an x are on the chart, by the app's own numbers. */
const placeOf = ({ x1, x2, y1, y2 }: Geometry['plot'], k: number, v: number) => [
  x1 + ((x2 - x1) * k) / 4,
  y2 - ((y2 - y1) * v) / 20,
];
const spotOf = ({ box }: GeometryItem) => [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];

test.each<[string, typeof lineChart, object, Drew[], tops?: Record<string, number>]>([
  ['lineChart()', lineChart, { data: shuffled, y: ['p', 'q'] }, POINTS],
  ['a joined lineChart()', lineChart, { data: shuffled, y: ['p', 'q'], join: true }, POINTS],
  ['a lineChart() of long data', lineChart, { data: apart, y: 'v', series: 's' }, APART],
  ['an areaChart()', areaChart as never, { data: shuffled, y: ['p', 'q'] }, POINTS],
  [
    'a stacked areaChart()',
    areaChart as never,
    { data: shuffled, y: ['p', 'q'], stack: true },
    [...POINTS, ['q', 2, null]],
    { 'q 0': 4, 'q 3': 5, 'q 2': 6 },
  ],
  [
    'a stacked areaChart() of long data',
    areaChart as never,
    { data: apart, y: 'v', series: 's', stack: true },
    [...APART, ['p', undefined, null], ['q', undefined, null]],
    { 'q 1': 10, 'q 3': 1 },
  ],
  [
    'a cumulative lineChart()',
    lineChart,
    { data: shuffled, y: ['p', 'q'], cumulative: true },
    [...POINTS, ['q', 2, null]],
    { 'p 2': 6, 'p 3': 7, 'p 0': 10, 'q 2': 0, 'q 3': 4, 'q 0': 5 },
  ],
  ['a comboChart()', comboChart as never, { data: shuffled, lines: ['p', 'q'] }, POINTS],
])(
  'the points of %s are found by the row of the data, with a marker where one is drawn',
  (_, chart, own, want, tops = {}) => {
    const { data } = own as { data: { k: number | null }[] };
    densities(() => {
      for (const points of [false, { r: 5, shape: 'square' }]) {
        const el = host();
        const made = geometryOf(
          chart(el, {
            x: 'k',
            xAxis: { domain: [0, 4] },
            yAxis: { domain: [0, 20] },
            ...own,
            ...frame,
            ...size,
            points,
            legend: false,
          } as never),
        )!;
        const items = made.items();
        expect(texts(items.map(i => [i.seriesId, i.row, i.value]))).toEqual(texts(want));
        for (const i of items) {
          expect(i.kind).toBe('point');
          const side = points && i.value !== null ? 10 : 0;
          expect([i.box.x2 - i.box.x1, i.box.y2 - i.box.y1]).toEqual(
            [side, side].map(v => expect.closeTo(v)),
          );
          if (i.row === undefined) continue;
          const top = tops[`${i.seriesId} ${i.row}`] ?? i.value!;
          const place = placeOf(made.plot, data[i.row]!.k!, top);
          expect(spotOf(i)).toEqual(place.map(v => expect.closeTo(v)));
          expect(made.box(i.seriesId!, i.row)).toEqual(i.box);
          expect(made.keysOf(i.row, i.seriesId)).toEqual([i.key]);
          expect(made.rowsOf(i.key)).toEqual([i.row]);
        }
        for (const id of ['p', 'q'])
          for (let row = -1; row <= data.length; row++)
            if (!want.some(w => w[0] === id && w[1] === row)) expect(made.keysOf(row, id)).toEqual([]);
      }
    });
  },
);

test('the marker of a lineChart() is painted in the box of its point, and a new radius is reported', () => {
  densities(() => {
    const el = host();
    const got: Geometry[] = [];
    const props = (r: number) => ({
      data: [{ k: 2, v: 5 }],
      x: 'k',
      y: 'v',
      xAxis: { domain: [0, 4] },
      yAxis: { domain: [0, 10] },
      ...frame,
      ...size,
      grid: false,
      colors: ['red'],
      points: { r },
      onGeometry: (g?: Geometry) => got.push(g!),
    });
    const chart = lineChart(el, props(8) as never);
    chart.update(props(8) as never);
    chart.update(props(12) as never);
    expect(got.map(g => g.items().map(i => Math.round(i.box.x2 - i.box.x1)))).toEqual([[16], [24]]);
    const { box } = got[1]!.items()[0]!;
    const read = snapshot(el);
    const [x, y] = [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];
    for (const [from, dx, dy] of [
      [box.x1, 1, 0],
      [box.x2, -1, 0],
    ] as const) {
      expect(reddish(read(from + 1.5 * dx, y + dy))).toBe(true);
      expect(reddish(read(from - 1.5 * dx, y + dy))).toBe(false);
    }
    expect([reddish(read(x, box.y1 + 1.5)), reddish(read(x, box.y1 - 1.5))]).toEqual([true, false]);
  });
});

const sidesOf = (g: Geometry, series?: string) =>
  g.items(series).map(({ box }) => Math.round((box.x2 - box.x1) * 100) / 100);

test.each([
  ['plot()', plot],
  ['mount()', mount],
] as const)(
  'the markers in the marks of a spec on %s give its points their size, and no other line',
  (_, make) => {
    const data = [
      { k: 1, p: 1, q: 2 },
      { k: 2, p: null, q: 3 },
      { k: 3, p: 2, q: 1 },
    ];
    const spec = (chart: typeof lineChart, r: number, own: object = {}) =>
      chart.spec({ data, x: 'k', y: ['p', 'q'], points: { r }, ...frame, ...size, ...own } as never);
    const draw = (o: object) => {
      const got: (Geometry | undefined)[] = [];
      const chart = make(host(), {
        ...o,
        use: [geometry(g => got.push(g)), ...((o as { use?: Feature[] }).use ?? [])],
      } as never);
      return { got, chart };
    };
    const { marks, ...rest } = spec(lineChart, 5);
    const of = (id: string) => marks!.find(m => m.key === `series:${id}`)!;
    const { x, y } = of('q').options as { x: number[]; y: number[] };
    const extra = [
      line({ x: [1, 2], y: [1, 2], label: 'extra', color: 'red' }),
      line({ x, y, label: 'over', color: 'red' }),
      line({ x, y: [1, 1, 1], key: 'beside', group: 'q', color: 'red' }),
    ];
    const { got, chart } = draw({ ...rest, marks: [...marks!, ...extra] });
    const made = got[0]!;
    expect(sidesOf(made, 'p')).toEqual([10, 10]);
    expect(sidesOf(made, 'q')).toEqual([10, 10, 10, 0, 0, 0]);
    expect(sidesOf(made, 'extra')).toEqual([0, 0]);
    expect(sidesOf(made, 'over')).toEqual([0, 0, 0]);

    const lines = marks!.filter(m => m.type === 'line');
    const dotted = (r: number) => spec(lineChart, r).marks!.filter(m => m.type === 'dots');
    const again = (more: Mark[]) => chart.update({ marks: [...lines, ...more] } as never);
    const seen = () => [got.length, sidesOf(got.at(-1)!, 'q')];
    again(dotted(5));
    const before = got.length;
    expect(seen()).toEqual([before, [10, 10, 10]]);
    again(dotted(5));
    expect(seen()).toEqual([before, [10, 10, 10]]);
    again(dotted(8));
    expect(seen()).toEqual([before + 1, [16, 16, 16]]);
    again([]);
    expect(seen()).toEqual([before + 2, [0, 0, 0]]);
    again(dotted(0));
    expect(sidesOf(got.at(-1)!, 'q')).toEqual([0, 0, 0]);

    const running = draw(spec(lineChart, 5, { cumulative: true })).got[0]!;
    expect(sidesOf(running, 'q')).toEqual([10, 10, 10]);
    expect(sidesOf(running, 'p')).toEqual([10, 0, 10]);

    const area = spec(areaChart as never, 5, { stack: true });
    const stacked = draw(area).got[0]!;
    expect(sidesOf(stacked, 'p')).toEqual([10, 0, 10]);
    expect(sidesOf(stacked, 'q')).toEqual([10, 10, 10]);
    // With no markers of p under them, those of q are drawn at q's own values, off the top of its layer.
    const apart = draw({ ...area, marks: area.marks!.filter(m => !(m.type === 'dots' && m.group === 'p')) })
      .got[0]!;
    expect(sidesOf(apart)).toEqual([0, 0, 0, 0, 0, 0]);

    const combo = draw(
      comboChart.spec({ data, x: 'k', bars: 'q', lines: 'p', points: { r: 4 }, ...frame, ...size } as never),
    ).got[0]!;
    expect(sidesOf(combo, 'p')).toEqual([8, 8]);
    const last = { data: [{ k: 1, v: 1 }], y: 'v', points: false, sparkline: { last: true } };
    expect(sidesOf(draw(spec(lineChart, 5, last)).got[0]!)).toEqual([0]);
  },
);

test('the first and the last point of a window of times are listed, however short it is, and one past it is not', () => {
  densities(() => {
    for (const span of [1, 10, 100, 1000, 10_000, 60_000])
      for (let i = 0; i < 40; i++) {
        const lo = 1.797e12 + i * 7919;
        const hi = lo + span;
        const past = span / 1000;
        const made = geometryOf(
          plot(host(), {
            width: 600,
            height: 100,
            margin: { top: 10.3, right: 10.7 + i / 41, bottom: 20.1, left: 30.3 + i / 37 },
            x: { domain: [lo, hi], label: '' },
            y: { domain: [0, 10], label: '' },
            marks: [line({ x: [lo - past, lo, hi, hi + past], y: [5, 0, 10, 5], label: 'a', color: 'red' })],
            use: [geometry()],
          }),
        )!;
        expect([span, i, made.items().map(k => k.row)]).toEqual([span, i, [1, 2]]);
      }
  });
});

test('a point with no marker is listed by its values: on both ends of each axis, whatever the scale, and not past them', () => {
  densities(() => {
    const lo = 1.797e12;
    const rows = (own: object, x: ArrayLike<number>, y: ArrayLike<number>, mark: object = {}) =>
      geometryOf(
        plot(host(), {
          width: 1200,
          height: 700,
          margin: { top: 10.3, right: 10.8, bottom: 20.1, left: 30.2 },
          x: { domain: [0, 10], label: '' },
          y: { domain: [0, 10], label: '' },
          marks: [line({ x, y, label: 'a', color: 'red', ...mark } as never)],
          use: [geometry()],
          ...own,
        } as never),
      )!
        .items()
        .map(k => k.row);
    const axis = (from: number, to: number) => ({ domain: [from, to], label: '' });
    const ends = [lo - 0.01, lo, lo + 10, lo + 10.01];
    const mid = [5, 5, 5, 5];
    for (const [from, to] of [
      [lo, lo + 10],
      [lo + 10, lo],
    ] as const) {
      expect(rows({ x: axis(from, to) }, ends, mid)).toEqual([1, 2]);
      expect(rows({ y: axis(from, to) }, mid, ends)).toEqual([1, 2]);
      expect(rows({ y2: axis(from, to) }, mid, ends, { yAxis: 'y2' })).toEqual([1, 2]);
    }
    const y = log({ label: '', domain: [1, 1000] });
    expect(rows({ y }, mid, y.col([0.99, 1, 1000, 1010]))).toEqual([1, 2]);
    expect(rows({ y: axis(0, 0.7) }, mid, new Float32Array([-0.001, 0, 0.7, 0.701]))).toEqual([1, 2]);
    expect(rows({ y: axis(0, 0.3) }, mid, [-0.001, 0, 0.1 + 0.2, 0.301])).toEqual([1, 2]);
    expect(rows({}, [], [])).toEqual([]);
  });
});

test('a point past the edge is listed while its marker reaches the plot, and one on the edge with any marker', () => {
  const lo = 1.797e12;
  const listed = (r: number, past: number) =>
    geometryOf(
      mount(host(), {
        ...lineChart.spec({
          data: [lo - past, lo, lo + 10].map(at => ({ at, v: 5 })),
          x: 'at',
          y: 'v',
          points: { r },
          animate: false,
        }),
        width: 1200,
        height: 100,
        margin: { top: 10, right: 10.8, bottom: 20, left: 30.2 },
        x: { domain: [lo, lo + 10], label: '' },
        y: { domain: [0, 10], label: '' },
      } as never),
    )!
      .items()
      .map(k => k.row);
  // 0.02 ms are 2.3 px.
  expect(listed(4, 0.02)).toEqual([0, 1, 2]);
  expect(listed(1, 0.02)).toEqual([1, 2]);
  expect(listed(0.001, 0.02)).toEqual([1, 2]);
});

test('an earlier period and a last-value dot: points of each series by its own rows, and no item for the dot', () => {
  const data = [1, 2, 3, 4].map(d => ({ at: `2026-03-0${d}`, v: d }));
  const made = geometryOf(
    lineChart(host(), { data, x: 'at', y: 'v', compare: { days: 2 }, ...frame, ...size } as never),
  )!;
  expect(made.items().map(i => [i.kind, i.seriesId, i.row, i.value])).toEqual([
    ['point', 'v', 2, 3],
    ['point', 'v', 3, 4],
    ['point', 'previous', 0, 1],
    ['point', 'previous', 1, 2],
  ]);
  expect(made.box('previous', 0)!.x1).toBe(made.box('v', 2)!.x1);
  for (const chart of [lineChart, areaChart])
    for (const stack of chart === areaChart ? [false, true] : [false]) {
      const props = { data: rowsOf(2, 8, 5), x: 'k', y: 'v', stack, sparkline: { last: true }, ...size };
      const own = geometryOf((chart as typeof lineChart)(host(), props as never))!;
      expect(own.items().map(i => [i.kind, i.row])).toEqual([0, 1, 2].map(row => ['point', row]));
    }
});

test('the dots of a scatterChart() are found by the row of the data, by field, shape and ring, as ticks and on a log axis', () => {
  const data = [
    { k: 3, v: 4, n: 6 },
    { k: null, v: 9, n: 6 },
    { k: 1, v: 1, n: 0 },
    { k: 2, v: 10, n: 9 },
    { k: 2, v: null, n: 9 },
  ];
  const draw = (own: object) =>
    geometryOf(
      scatterChart(host(), {
        data,
        x: 'k',
        y: 'v',
        xAxis: { domain: [0, 4] },
        yAxis: { domain: [0, 20] },
        ...frame,
        ...size,
        ...own,
      } as never),
    )!;
  const all = [
    [0, 4, 8, 8],
    [2, 1, 8, 8],
    [3, 10, 8, 8],
  ];
  const seen = (made: Geometry, side: 'box' | 'ink' = 'box') =>
    made.items('v').map(i => {
      expect(i.kind).toBe('dot');
      expect(made.box('v', i.row!)).toEqual(i.box);
      const b = i[side];
      return [i.row, i.value, ...[b.x2 - b.x1, b.y2 - b.y1].map(v => Math.round(v * 10) / 10)];
    });
  expect(seen(draw({}))).toEqual(all);
  for (const { row, box } of draw({}).items()) {
    const { k, v } = data[row!]!;
    expect(spotOf({ box } as GeometryItem)).toEqual(
      placeOf(draw({}).plot, k!, v!).map(n => expect.closeTo(n)),
    );
  }
  expect(seen(draw({ shape: 'star' }))).toEqual(all);
  expect(
    seen(draw({ yAxis: { scale: 'log' } })).map(([row, v]) => [row, Math.round((v as number) * 1e9) / 1e9]),
  ).toEqual(all.map(([row, v]) => [row, v]));
  const ringed = draw({ ring: 3 });
  expect([seen(ringed), seen(ringed, 'ink')]).toEqual([all, all.map(([row, v]) => [row, v, 11, 11])]);
  expect(seen(draw({ r: 'n' }))).toEqual([
    [0, 4, 12, 12],
    [3, 10, 18, 18],
  ]);
  expect(seen(draw({ shape: 'tick', tickWidth: 2 }))).toEqual(all.map(([row, v]) => [row, v, 2, 8]));
});

test("plot() of a lineChart's spec has its points with their markers, by the row of the data", () => {
  const spec = lineChart.spec({ data: shuffled, x: 'k', y: 'p', points: true, ...frame, ...size } as never);
  const made = geometryOf(plot(host(), spec))!;
  expect(made.items().map(i => [i.kind, i.row, Math.round(i.box.x2 - i.box.x1)])).toEqual([
    ['point', 2, 6],
    ['point', 3, 6],
    ['point', 0, 6],
  ]);
});

const spread = [
  { k: 'a', s: 'p', v: 9, lo: 1, hi: 19 },
  { k: 'b', s: 'q', v: 4, lo: 2, hi: 7 },
  { k: 'a', s: 'p', v: 3, lo: 1, hi: 8 },
  { k: 'c', s: 'p', v: null, lo: 2, hi: 6 },
  { k: 'c', s: 'q', v: 5, lo: null, hi: 9 },
  { k: 'b', s: 'p', v: -4, lo: -6, hi: -2 },
  { k: 'a', s: 'q', v: 6, lo: 5, hi: 5 },
  { k: null, s: 'q', v: 6, lo: 5, hi: 8 },
];
/** Row 0 is written over by row 2, row 4 has no low end, and row 3 no value. */
const SPREAD: Drew[] = [
  ['p', 2, 3],
  ['p', 3, null],
  ['p', 5, -4],
  ['q', 1, 4],
  ['q', 6, 6],
];
const greenish = (p: number[]) => p[1]! > 100 && p[0]! < 100 && p[2]! < 100 && p[3]! > 100;
const errors = { low: 'lo', high: 'hi' };

test.each<[string, typeof barChart, object, cap: number | string]>([
  ['grouped bars', barChart, {}, 4],
  ['grouped bars, capped', barChart, { maxBarWidth: 9 }, 4],
  ['grouped bars, by a percent', barChart, {}, '50%'],
  ['grouped bars, capped, by a percent', barChart, { maxBarWidth: 9 }, '50%'],
  ['lying bars', barChart, { horizontal: true }, 3],
  ['lying bars, capped', barChart, { horizontal: true, maxBarWidth: 9 }, 3],
  ['lying bars, capped, by a percent', barChart, { horizontal: true, maxBarWidth: 9 }, '100%'],
  ['one series of bars, by a percent', barChart, { data: spread.filter(d => d.s === 'p') }, '50%'],
  [
    'one series of bars, capped, by a percent',
    barChart,
    { data: spread.filter(d => d.s === 'p'), maxBarWidth: 9 },
    '50%',
  ],
  ['lines, which draw every row', lineChart as never, {}, 4],
])(
  'the error bars of %s are found by the row of the data, where they are painted, after the bar or point they stand on',
  (_, draw, own, cap) => {
    const lying = 'horizontal' in own;
    const data = 'data' in own ? (own.data as typeof spread) : spread;
    const all: Drew[] = draw === barChart ? SPREAD : [...SPREAD, ['p', 0, 9]];
    const want = all
      .filter(([, row]) => data === spread || spread[row!]!.s === 'p')
      .map(([id, row, v]): Drew => [id, data.indexOf(spread[row!]!), v]);
    densities(() => {
      const el = host();
      const chart = draw(el, {
        x: 'k',
        y: 'v',
        series: 's',
        errorBars: { ...errors, cap, width: 2, color: '#0f0' },
        ...own,
        data,
        ...frame,
        ...size,
        colors: { p: 'red', q: 'blue' },
        grid: false,
        legend: false,
        [lying ? 'xAxis' : 'yAxis']: { domain: [-10, 20] },
      } as never);
      const made = geometryOf(chart)!;
      const items = made.items();
      const bars = items.filter(i => i.kind === 'errorBar');
      expect(texts(bars.map(i => [i.seriesId, i.row, i.value]))).toEqual(texts(want));
      const read = snapshot(el);
      for (const { seriesId, row, box, ink, key } of bars) {
        const main = items.find(i => i.kind !== 'errorBar' && i.seriesId === seriesId && i.row === row);
        expect(made.keysOf(row!, seriesId)).toEqual([...(main ? [main.key] : []), key]);
        expect(made.box(seriesId!, row!)).toEqual(main?.box);
        expect(made.rowsOf(key)).toEqual([row]);
        const [a, b] = lying ? (['y1', 'y2'] as const) : (['x1', 'x2'] as const);
        const wide = main && main.box[b] - main.box[a];
        // On the middle of its bar before the bar is snapped, or by a percent once it is.
        const off = main ? Math.abs(box[a] + box[b] - main.box[a] - main.box[b]) : 0;
        expect(off).toBeLessThan(typeof cap === 'string' ? 1e-6 : 1.001 / devicePixelRatio);
        const side = typeof cap === 'number' ? 2 * cap : wide && (parseFloat(cap) / 100) * wide;
        if (side !== undefined) expect(box[b] - box[a]).toBeCloseTo(side);
        // Along the axis of the values: from the fixture, on the scale the plot has.
        const { lo, hi } = data[row!]!;
        const { plot } = made;
        const along = (v: number) =>
          lying
            ? plot.x1 + ((v + 10) / 30) * (plot.x2 - plot.x1)
            : plot.y2 - ((v + 10) / 30) * (plot.y2 - plot.y1);
        const [from, to] = lying ? [box.x1, box.x2] : [box.y2, box.y1];
        expect([from, to]).toEqual([lo!, hi!].map(v => expect.closeTo(along(v))));
        // The four ends of the caps, painted within a device pixel of the ink and not a pixel past it.
        const px = 1 / devicePixelRatio;
        const at = (x: number, y: number) => greenish(read(Math.floor(x / px) * px, Math.floor(y / px) * px));
        const [cx, cy] = [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];
        const ends = lying
          ? [
              [from, ink.y1, 0, 1],
              [to, ink.y2, 0, -1],
            ]
          : [
              [ink.x1, from, 1, 0],
              [ink.x2, to, -1, 0],
            ];
        for (const [x, y, dx, dy] of ends as [number, number, number, number][]) {
          expect(at(x + dx * px, y + dy * px)).toBe(true);
          expect(at(x - dx * 1.01 * px, y - dy * 1.01 * px)).toBe(false);
        }
        // A line is drawn over the stem.
        if (draw === barChart) expect(at(cx, cy)).toBe(true);
      }
      for (const id of ['p', 'q'])
        for (let row = -1; row <= data.length; row++)
          if (!want.some(w => w[0] === id && w[1] === row))
            for (const key of made.keysOf(row, id)) expect(bars.map(i => i.key)).not.toContain(key);
    });
  },
);

test('the error bars of a scatterChart() stand on their dots, along either axis and on a log axis, also with a plot() of its spec', () => {
  const data = [
    { k: 2, v: 10, lo: 5, hi: 20 },
    { k: null, v: 10, lo: 5, hi: 20 },
    { k: 1, v: 0, lo: 2, hi: 20 },
    { k: 3, v: 40, lo: null, hi: 60 },
  ];
  const props = (own: object) =>
    ({ data, x: 'k', y: 'v', errorBars: errors, ...frame, ...size, ...own }) as never;
  const seen = (g?: Geometry) =>
    g!
      .items()
      .filter(i => i.kind === 'errorBar')
      .map(({ row, value, seriesId, box }) => [
        seriesId,
        row,
        value,
        g!.keysOf(row!).length,
        Math.round(box.x2 - box.x1),
      ]);
  const log = { yAxis: { scale: 'log', domain: [1, 100] } };
  expect(seen(geometryOf(scatterChart(host(), props({}))))).toEqual([
    ['v', 0, 10, 2, 8],
    ['v', 2, 0, 2, 8],
  ]);
  expect(seen(geometryOf(scatterChart(host(), props(log))))).toEqual([
    ['v', 0, 10, 2, 8],
    ['v', 2, 0, 1, 8],
  ]);
  expect(seen(geometryOf(plot(host(), scatterChart.spec(props(log)))))).toEqual([
    ['v', 0, 10, 2, 8],
    ['v', 2, 0, 1, 8],
  ]);
  const level = scatterChart(
    host(),
    props({ x: 'v', y: 'k', xAxis: { domain: [0, 100] }, errorBars: { ...errors, axis: 'x' } }),
  );
  const { plot: room } = geometryOf(level)!;
  const wide = (v: number) => Math.round((v / 100) * (room.x2 - room.x1));
  expect(seen(geometryOf(level))).toEqual([
    ['k', 0, 10, 2, wide(15)],
    ['k', 2, 0, 2, wide(18)],
  ]);
});

test('error bars are items through noHit() and none through quiet()', () => {
  const mark = errorBars({ x: [0, 1], y1: [2, 2], y2: [8, 8], label: 'v', color: 'red' });
  const count = (m: Mark) =>
    geometryOf(plot(host(), { ...marked(), ...size, marks: [m], use: [geometry()] } as never))!.items()
      .length;
  expect([mark, noHit(mark), quiet(mark)].map(count)).toEqual([2, 2, 0]);
});

test('no box of an error bar is laid out by a draw or a hover while onGeometry listens', () => {
  const got: Geometry[] = [];
  const el = host();
  const mark = errorBars({ x: [0, 1], y1: [2, 2], y2: [8, 8], label: 'v', color: 'red' });
  let laid = 0;
  const counted: Mark = { ...mark, boxes: (_, { at }) => (laid++, [new Float64Array(at!.length * 4)]) };
  mount(el, {
    ...marked(),
    ...size,
    marks: [counted],
    tooltip: true,
    onGeometry: (g?: Geometry) => got.push(g!),
  } as never);
  hover(el, 100, 100);
  hover(el, 120, 100);
  expect([got.length, laid]).toEqual([1, 0]);
  got[0]!.items();
  got[0]!.items();
  expect(laid).toBe(1);
});

test('percent caps under a new maxBarWidth, and dodged ones beside a hidden series, are reported where they are drawn', () => {
  const got: Geometry[] = [];
  const el = host();
  const props = (own: object) =>
    ({
      data: spread,
      x: 'k',
      y: 'v',
      series: 's',
      errorBars: { ...errors, cap: '50%' },
      ...frame,
      ...size,
      onGeometry: (g?: Geometry) => got.push(g!),
      ...own,
    }) as never;
  const chart = barChart(el, props({}));
  chart.update(props({ maxBarWidth: 9 }));
  chart.update(props({ maxBarWidth: 9 }));
  chart.update(props({ maxBarWidth: 9, hidden: ['p'] }));
  chart.destroy();
  expect(got.slice(0, 3)).toHaveLength(3);
  const pairs = got.filter(Boolean).map(g => {
    const [bar, error] = g.keysOf(1, 'q').map(key => g.box(key)!);
    expect(error!.x1 + error!.x2).toBeCloseTo(bar!.x1 + bar!.x2);
    expect(2 * (error!.x2 - error!.x1)).toBeCloseTo(bar!.x2 - bar!.x1);
    return bar!.x2 - bar!.x1;
  });
  expect(pairs[0]).toBeGreaterThan(9);
  expect(pairs.slice(1)).toEqual([9, 9]);
  expect(got[2]!.items('p')).toEqual([]);
});

test('the candles of a candlestickChart() are found by the row of the data, on dates, text and numbers', () => {
  const day = (d: number) => new Date(Date.UTC(2026, 0, d));
  const price = { open: 4, high: 9, low: 2, close: 7 };
  for (const x of [day, (d: number) => 'abcdef'[d]!, (d: number) => d]) {
    const data = [
      { x: x(3), ...price },
      { x: null, ...price },
      { x: x(1), ...price, close: 3 },
      { x: x(2), ...price, open: null },
    ];
    const chart = candlestickChart(host(), { data, x: 'x', ...frame, ...size } as never);
    for (const made of [
      geometryOf(chart)!,
      geometryOf(plot(host(), candlestickChart.spec({ data, x: 'x', ...frame, ...size } as never)))!,
    ]) {
      const items = made.items('price');
      expect(items.map(i => [i.kind, i.row, i.value])).toEqual([
        ['candle', 0, 7],
        ['candle', 2, 3],
      ]);
      for (const i of items) {
        expect([made.box('price', i.row!), made.keysOf(i.row!), made.rowsOf(i.key)]).toEqual([
          i.box,
          [i.key],
          [i.row],
        ]);
        const tall = (side: 'box' | 'ink') => i[side].y2 - i[side].y1;
        expect(tall('ink') / tall('box')).toBeCloseTo(7 / Math.abs(i.value! - 4), 0);
      }
      expect([1, 3, 4, -1].map(row => made.keysOf(row))).toEqual([[], [], [], []]);
    }
  }
});

const GROUPS = [
  { k: 'b', v: 5 },
  { k: 'a', v: 1 },
  { k: 'b', v: null },
  { k: null, v: 3 },
  { k: 'a', v: 9 },
  { k: 'c', v: null },
  { k: 'b', v: 7 },
  { k: 'a', v: 2 },
];
const listed = (g: Geometry) => g.items().map(i => [i.value, [...(g.rowsOf(i.key) as Uint32Array)]]);

test.each<[string, object, want: [median: number, rows: number[]][]]>([
  [
    'text',
    { x: 'k' },
    [
      [6, [0, 6]],
      [2, [1, 4, 7]],
    ],
  ],
  [
    'numbers',
    { x: 'n' },
    [
      [6, [0, 6]],
      [2, [1, 4, 7]],
    ],
  ],
  ['nothing', { x: null }, [[4, [0, 1, 3, 4, 6, 7]]]],
])('each row a boxPlotChart() grouped by %s keeps is behind one box', (_, own, want) => {
  const data = GROUPS.map(d => ({ ...d, n: d.k === null ? null : 10 - 'abc'.indexOf(d.k) }));
  const props = { data, y: 'v', ...own, ...frame, ...size } as never;
  for (const chart of [boxPlotChart(host(), props), plot(host(), boxPlotChart.spec(props))]) {
    const made = geometryOf(chart)!;
    const items = made.items('v');
    expect(listed(made)).toEqual(want);
    expect(items.map(i => [i.kind, 'row' in i])).toEqual(want.map(() => ['box', false]));
    for (let row = -1; row <= data.length; row++) {
      const of = items[want.findIndex(([, rows]) => rows.includes(row))];
      expect([row, made.keysOf(row)]).toEqual([row, of ? [of.key] : []]);
      expect(made.box('v', row)).toEqual(of?.box);
    }
    expect(made.keysOf(0.5)).toEqual([]);
  }
});

test('a boxPlotChart() of one row, of rows with no value and of none has a box for each value alone', () => {
  const made = (data: unknown[]) =>
    listed(geometryOf(boxPlotChart(host(), { data, x: null, ...frame, ...size } as never))!);
  expect([made([4]), made([NONE, NONE]), made([])]).toEqual([[[4, [0]]], [], []]);
});

test('a mark the app adds to the spec of a box plot, of candles, of a heatmap or of a histogram stands for no row of the data', () => {
  const own = { ...frame, ...size };
  const candle = { x: 'a', open: 4, high: 9, low: 2, close: 7 };
  const kinds: [string, (some: boolean) => object, count: number][] = [
    ['box', some => boxPlotChart.spec({ data: some ? [1, 2, 3] : [], ...own } as never), 1],
    ['candlestick', some => candlestickChart.spec({ data: some ? [candle] : [], ...own } as never), 1],
    [
      'heatmap',
      some => heatmapChart.spec({ data: some ? [{ x: 'a', y: 'b', v: 3 }] : [], ...own } as never),
      1,
    ],
    ['histogram', some => histogramChart.spec({ data: some ? [1, 2, 3] : [], bins: [0, 5], ...own }), 1],
  ];
  for (const [key, spec, count] of kinds)
    for (const some of [true, false])
      // With no data the chart has no mark of its own, whose key the app's can then have.
      for (const named of some ? [undefined] : [undefined, key]) {
        const { marks, ...rest } = spec(some) as { marks: Mark[] };
        const extra = dots({ key: named, x: [0], y: [2], r: [4], label: 'extra', color: 'blue' });
        const x: Axis = { domain: [-1, 5], label: '' };
        const all = { ...rest, x, y: { domain: [0, 10], label: '' }, marks: [...marks, extra] };
        const made = geometryOf(plot(host(), all as never))!;
        const [dot] = made.items('extra');
        expect([key, some, made.items().length]).toEqual([key, some, some ? count + 1 : 1]);
        expect([dot!.kind, dot!.value, 'row' in dot!]).toEqual(['dot', 2, false]);
        expect(made.rowsOf(dot!.key)).toBeUndefined();
        for (const row of [0, 2]) expect(made.keysOf(row, 'extra')).toEqual([]);
        if (some) expect(made.keysOf(0)).toHaveLength(1);
      }
});

test('a boxPlotChart() is reported again for rows that change boxes under equal ones, and each snapshot keeps its own rows', () => {
  const got: Geometry[] = [];
  const props = (...k: string[]) =>
    ({
      data: k.map((g, i) => ({ k: g, v: [1, 2, 2, 1][i] })),
      x: 'k',
      y: 'v',
      ...frame,
      ...size,
      onGeometry: (g?: Geometry) => got.push(g!),
    }) as never;
  const chart = boxPlotChart(host(), props('a', 'a', 'b', 'b'));
  chart.update(props('a', 'a', 'b', 'b'));
  expect(got).toHaveLength(1);
  chart.update(props('a', 'b', 'a', 'b'));
  expect(got.slice(0, 2).map(g => g.items().map(i => i.box))).toEqual([
    got[0]!.items().map(i => i.box),
    got[0]!.items().map(i => i.box),
  ]);
  chart.destroy();
  expect(got.slice(0, 2).map(g => listed(g).map(([, rows]) => rows))).toEqual([
    [
      [0, 1],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 3],
    ],
  ]);
});

const [AT, LOW, MID, TOP] = [
  [0, 1, 2],
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
] as const;
const inked = { label: 'v', color: 'red' };
test.each<[string, Mark]>([
  ['bar', bar({ x: AT, y: MID, ...inked })],
  ['dot', dots({ x: AT, y: MID, r: [3, 3, 3], ...inked })],
  ['dot', ticks({ x: AT, y: MID, size: 4, ...inked })],
  ['point', line({ x: AT, y: MID, ...inked })],
  ['point', area({ x: AT, y: MID, ...inked })],
  ['errorBar', errorBars({ x: AT, y1: LOW, y2: TOP, ...inked })],
  ['candle', candlestick({ x: AT, open: LOW, high: TOP, low: LOW, close: MID, ...inked })],
  ['box', box({ x: AT, min: LOW, q1: LOW, median: MID, q3: TOP, max: TOP, ...inked })],
  ['cell', heatmap({ values: MID, columns: 3, label: 'v' })],
])('a row below 0, past the last or between two has no %s (%#)', (kind, mark) => {
  const made = geometryOf(plot(host(), { ...marked(), ...size, marks: [mark], use: [geometry()] }))!;
  expect(made.items().map(i => [i.kind, i.row])).toEqual([0, 1, 2].map(row => [kind, row]));
  for (const row of [-1, -2, -3, -4, -1.5, 3, NONE, -Infinity])
    expect([row, made.keysOf(row), made.box('v', row)]).toEqual([row, [], undefined]);
});

test('a row below 0 has no item on the easy charts, whatever stands between their rows and the marks', () => {
  const own = { ...frame, ...size };
  const data = rowsOf(2, 8, 5);
  const candles = data.map(d => ({ k: d.k, open: 1, high: 9, low: 1, close: d.v }));
  for (const chart of [
    barChart(host(), { data, x: 'k', y: 'v', ...own }),
    lineChart(host(), { data: [...data, { k: null, v: 1 }], x: 'k', y: 'v', ...own } as never),
    comboChart(host(), { data: data.map(d => ({ ...d, w: 4 })), x: 'k', bars: ['v'], lines: ['w'], ...own }),
    candlestickChart(host(), { data: candles, x: 'k', ...own } as never),
    boxPlotChart(host(), { data, x: 'k', y: 'v', ...own } as never),
    histogramChart(host(), { data: [1, 2, 3], ...own }),
    heatmapChart(host(), {
      data: data.map(d => ({ ...d, h: 'a' })),
      x: 'k',
      y: 'h',
      value: 'v',
      ...own,
    } as never),
  ]) {
    const made = geometryOf(chart as never)!;
    expect(made.keysOf(1).length).toBeGreaterThan(0);
    for (const row of [-1, -2, -3]) expect([row, made.keysOf(row)]).toEqual([row, []]);
  }
});

const CELLS = [
  { d: 1, h: 'am', v: 1 },
  { d: 2, h: 'am', v: 9 },
  { d: 1, h: 'pm', v: 8 },
  { d: null, h: 'pm', v: 9 },
  { d: 3, h: 'pm', v: 1 },
  { d: 2, h: 'am', v: 0 },
  { d: 1, h: 'pm', v: null },
  { d: 3, h: 'am', v: 10 },
];
/** Row 1 is written over by row 5, and row 2 by row 6, which has no value. */
const SHOWN = new Map([
  [0, 1],
  [4, 1],
  [5, 0],
  [7, 10],
]);
const heat = { x: 'd', y: 'h', value: 'v', ...frame, ...size };

test.each<[string, (d: number) => unknown]>([
  ['text', d => 'wxyz'[d]],
  ['dates', d => new Date(Date.UTC(2026, 0, d))],
  ['numbers', d => d],
])(
  'the cells of a heatmapChart() on %s are found by the row that each shows, where it is painted',
  (_, at) => {
    const data = CELLS.map(c => ({ ...c, d: c.d && at(c.d) }));
    const color = sequential({ stops: ['#ff0000', '#0000ff'], domain: [0, 10] });
    densities(() => {
      for (const own of [{}, { yAxis: { reverse: true } }, { yAxis: { reverse: false } }]) {
        const props = { ...heat, data, color, ...own } as never;
        for (const draw of [
          (el: HTMLElement) => heatmapChart(el, props),
          (el: HTMLElement) => plot(el, heatmapChart.spec(props)),
        ]) {
          const el = host();
          const made = geometryOf(draw(el))!;
          const read = snapshot(el);
          const items = made.items('v');
          expect(new Map(items.map(i => [i.row, i.value]))).toEqual(SHOWN);
          expect(items).toHaveLength(SHOWN.size);
          for (const { kind, key, row, value, box } of items) {
            expect([kind, made.keysOf(row!), made.rowsOf(key)]).toEqual(['cell', [key], [row]]);
            expect(made.box('v', row!)).toEqual(box);
            const ink = read((box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2);
            expect([row, value! > 5 ? bluish(ink) : reddish(ink)]).toEqual([row, true]);
          }
          for (const row of [1, 2, 3, 6, 8, -1, 0.5])
            expect([row, made.keysOf(row), made.box('v', row)]).toEqual([row, [], undefined]);
        }
      }
    });
  },
);

test('a heatmapChart() is reported again for rows in another order under equal cells, and not for equal rows made anew', () => {
  const got: Geometry[] = [];
  const props = (...order: number[]) =>
    ({
      ...heat,
      data: order.map(i => ({ ...CELLS[i]! })),
      onGeometry: (g?: Geometry) => got.push(g!),
    }) as never;
  const chart = heatmapChart(host(), props(0, 5, 4));
  chart.update(props(0, 5, 4));
  expect(got).toHaveLength(1);
  // Every other row stays, so the cells and their values do too.
  chart.update(props(0, 0, 5, 4));
  expect(got).toHaveLength(2);
  chart.destroy();
  expect(got.slice(0, 2).map(g => g.items().map(i => [i.value, i.row]))).toEqual([
    [
      [1, 0],
      [0, 1],
      [1, 2],
    ],
    [
      [1, 1],
      [0, 2],
      [1, 3],
    ],
  ]);
});

test('a heatmapChart() of a million cells boxes a row with no list of items, and goes through its rows once for its data', () => {
  const N = 1000;
  const data = Array.from({ length: N }, (_, i) => ({ d: i, h: i, v: i }));
  const set = vi.spyOn(Map.prototype, 'set');
  const freeze = vi.spyOn(Object, 'freeze');
  const lists: unknown[] = [];
  vi.stubGlobal(
    'Int32Array',
    new Proxy(Int32Array, { construct: (of, args) => (lists.push(args[0]), Reflect.construct(of, args)) }),
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
    set.mockRestore();
    freeze.mockRestore();
  });
  const counted = (run: () => unknown) => {
    set.mockClear();
    freeze.mockClear();
    run();
    return [set.mock.calls.filter(([cell]) => typeof cell === 'number').length, freeze.mock.calls.length < 5];
  };
  const el = host();
  const chart = heatmapChart(el, { ...heat, data } as never);
  const made = geometryOf(chart)!;
  expect(counted(() => expect(made.box('v', 7)!.x2).toBeGreaterThan(made.plot.x1))).toEqual([N, true]);
  expect(counted(() => [made.box('v', 8), made.keysOf(9)])).toEqual([0, true]);
  chart.update({ width: 310 } as never);
  expect(counted(() => geometryOf(chart)!.box('v', 7))).toEqual([0, true]);
  expect(lists.filter(n => n === N)).toHaveLength(1);
});

const MONTH_END = Date.UTC(2026, 1, 1);
/**
 * `off` is how far past each side the paint must end and within it be seen, in CSS px: half a device pixel, as exact()
 * has it, where left out. A circle is blended at its rim and a box's outline runs 0.75 px past its box, so they take 1.5.
 * `along` is where on a side it is read, clear of a wick, a whisker and a median. On WebGL the sides are on whole
 * pixels: the shader rounds the middle of a candle or a box and not its sides, which can paint one a device pixel off.
 */
test.each<[GeometryItem['kind'], (x: number[], step: number) => Mark, off?: number, along?: number]>([
  [
    'bar',
    (x, step) =>
      bar({ x1: x.map(v => v - 0.3 * step), x2: x.map(v => v + 0.3 * step), y1: LOW, y2: MID, ...inked }),
  ],
  ['dot', x => dots({ x, y: MID, r: [9, 9, 9], ...inked }), 1.5],
  [
    'candle',
    (x, step) =>
      candlestick({ x, open: MID, high: TOP, low: [0, 1, 2], close: LOW, width: 0.6 * step, ...inked }),
    undefined,
    0.25,
  ],
  [
    'box',
    (x, step) =>
      box({ x, min: [0, 1, 2], q1: LOW, median: [3, 4, 5], q3: MID, max: TOP, width: 0.6 * step, ...inked }),
    1.5,
    0.25,
  ],
])(
  'each %s on a time axis over the end of a month is boxed where it is painted, on the canvas and on WebGL',
  (kind, make, off, along = 0.5) => {
    densities(() => {
      for (const step of [864e5, 10])
        for (const nth of [0, 1]) {
          const el = host();
          const mark = make(
            [-1.5, -0.2, 1.7].map(n => MONTH_END + n * step),
            step,
          );
          const chart = plot(el, {
            ...frame,
            ...size,
            width: nth ? 290 : 300,
            x: time({ label: '', domain: [MONTH_END - 2.5 * step, MONTH_END + 2.5 * step] }),
            y: { domain: [0, 10], label: '' },
            marks: [nth ? small(mark) : mark],
            grid: false,
            use: [geometry()],
          } as never);
          expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
          const items = geometryOf(chart)!.items();
          expect(items.map(i => [i.kind, i.row])).toEqual([0, 1, 2].map(row => [kind, row]));
          const read = snapshot(el, nth);
          const painted = (x: number, y: number) => read(pixelAt(x), pixelAt(y))[3]! > 0;
          const by = off ?? 0.5 / devicePixelRatio;
          for (const { row, box: b } of items) {
            const [x, y] = [b.x1 + (b.x2 - b.x1) * along, b.y1 + (b.y2 - b.y1) * along];
            const sides = (d: number) => [
              painted(b.x1 + d, y),
              painted(b.x2 - d, y),
              painted(x, b.y1 + d),
              painted(x, b.y2 - d),
            ];
            expect([step, nth, row, sides(by), sides(-by)]).toEqual([
              step,
              nth,
              row,
              [true, true, true, true],
              [false, false, false, false],
            ]);
          }
          if (kind === 'bar' && !nth) exact(el, chart, { v: reddish }, (_item, i) => i);
        }
    });
  },
);

test('rules and zones are drawn and are no items, from the props of a chart, its spec on plot() and marks of the app', () => {
  const data = rowsOf(2, 8, 5).map(d => ({ ...d, open: 1, high: 9, low: 1, close: d.v }));
  const lines = {
    rules: [{ y: 4, text: 'goal' }, { x: 'b' }],
    zones: [
      { y: [3, 6], text: 'range' },
      { x: ['a', 'b'], hatch: true },
    ],
  };
  const own = [
    zone({ x1: 0, x2: 1, color: 'blue', text: 'z' }),
    rule({ y: [2, 4], color: 'blue', text: 'r' }),
    rule({ x: 1, color: 'blue' }),
  ];
  const seen = (draw: (el: HTMLElement) => unknown) => {
    const el = host();
    const made = geometryOf(draw(el) as never)!;
    return {
      items: made.items().map(({ key, ...item }) => ({ ...item, rows: [...(made.rowsOf(key) as number[])] })),
      keys: [-1, 0, 1, 2, 3].map(row => made.keysOf(row).length),
      rules: rulesOf(el).length,
      under: el.querySelector('canvas')!.toDataURL(),
    };
  };
  for (const [name, y, takes] of [
    ['bar', { y: 'v' }, true],
    ['line', { y: 'v' }, true],
    ['candlestick', {}, false],
    ['boxPlot', { y: 'v' }, false],
  ] as const) {
    const chart = CHARTS[name] as typeof barChart;
    const props = (more: object) =>
      ({ data, x: 'k', ...y, yAxis: { domain: [0, 10] }, ...frame, ...size, ...more }) as never;
    const bare = seen(el => chart(el, props({})));
    expect([name, bare.items.length, bare.rules]).toEqual([name, 3, 0]);
    const spec = chart.spec(props({}));
    expect(seen(el => plot(el, spec))).toEqual(bare);
    for (const [door, rules, draw] of [
      ...(takes
        ? [
            ['chart', 2, (el: HTMLElement) => chart(el, props(lines))],
            ['plot()', 2, (el: HTMLElement) => plot(el, chart.spec(props(lines)))],
          ]
        : []),
      ['marks', 3, el => plot(el, { ...spec, marks: [...spec.marks!, ...own] })],
    ] as [string, number, (el: HTMLElement) => unknown][]) {
      const { under, ...made } = seen(draw);
      expect([name, door, made]).toEqual([name, door, { items: bare.items, keys: bare.keys, rules }]);
      expect(under).not.toBe(bare.under);
    }
  }
});

const kinds = Object.keys(CHARTS) as (keyof typeof CHARTS)[];
define(Object.fromEntries(kinds.map(k => [k, CHARTS[k]])));

test.each(kinds)(
  'acceptance: %s gives what each row drew from the chart function, plot() and mount() given its spec, and the element, or nothing anywhere',
  kind => {
    const { props, drew } = PLACED[kind];
    const make = CHARTS[kind] as typeof barChart;
    const doors: [string, (own: object) => unknown, own?: true][] = [
      ['chart', own => make(host(), { ...props, ...own } as never)],
      ['plot()', own => plot(host(), make.spec({ ...props, ...own } as never))],
      ['mount()', own => mount(host(), { ...make.spec(props as never), animate: false, ...own }), true],
      [
        'element',
        own => {
          const el = host().appendChild(document.createElement('swift-plot'));
          el.spec = { chart: kind, props: { ...props, ...own } } as Spec;
        },
      ],
    ];
    for (const [door, draw, own] of doors) {
      const told = vi.fn();
      const chart = draw({ onGeometry: told });
      expect([door, told.mock.calls.length]).toEqual([door, drew ? 1 : 0]);
      const got = told.mock.lastCall?.[0] as Geometry | undefined;
      if (chart) expect(geometryOf(chart as never)).toBe(got);
      expectPlaced(kind, got, own);
    }
  },
);

test('acceptance: plot() of each mark with axes gives what each of its rows drew', () => {
  const [x, y, low, high] = [
    [1, 2, 3],
    [4, 6, 5],
    [2, 3, 1],
    [8, 9, 7],
  ];
  const own = { label: 'a', color: 'red' };
  const marks: Record<string, [GeometryItem['kind'], Mark, values?: (number | null)[]]> = {
    bar: ['bar', bar({ x, y, ...own })],
    line: ['point', line({ x, y, ...own })],
    area: ['point', area({ x, y, ...own })],
    dots: ['dot', dots({ x, y, r: [3, 4, 5], ...own })],
    ticks: ['dot', ticks({ x, y, size: 5, ...own })],
    errorBars: ['errorBar', errorBars({ x, y1: low, y2: high, point: y, ...own })],
    box: ['box', box({ x, min: low, q1: y, median: y, q3: high, max: high, width: 0.6, ...own })],
    candlestick: ['candle', candlestick({ x, open: low, high, low, close: y, width: 0.6, ...own })],
    heatmap: [
      'cell',
      heatmap({
        values: y,
        columns: 3,
        x: [0.5, 3.5],
        y: [0, 10],
        label: 'a',
        color: sequential({ stops: ['red', 'blue'] }),
      }),
    ],
  };
  for (const [name, [kind, mark]] of Object.entries(marks)) {
    const told = vi.fn();
    const axes = { x: { domain: [0, 4], label: '' }, y: { domain: [0, 10], label: '' } } as const;
    const chart = plot(host(), {
      ...axes,
      ...frame,
      ...size,
      animate: undefined,
      marks: [mark],
      use: [geometry(told)],
    } as never);
    const got = geometryOf(chart)!;
    expect(told.mock.calls).toEqual([[got]]);
    expect([name, got.items().map(i => [i.kind, i.row, i.value, i.inView])]).toEqual([
      name,
      y.map((v, row) => [kind, row, v, true]),
    ]);
    for (const i of got.items()) {
      expect(got.keysOf(i.row!, 'a')).toEqual([i.key]);
      expect(got.box('a', i.row!)).toEqual(kind === 'errorBar' ? undefined : i.box);
      const [at, { plot }] = [got.box(i.key)!, got];
      expect([name, at.x1 >= plot.x1, at.x2 <= plot.x2, at.y1 >= plot.y1, at.y2 <= plot.y2]).toEqual([
        name,
        true,
        true,
        true,
        true,
      ]);
    }
  }
});
