import { expect, onTestFinished, test, vi } from 'vitest';
import { cdp } from 'vitest/browser';

import { create } from '../src/charts/controller.js';
import { barChart, comboChart, lineChart, mount, pieChart } from '../src/charts/index.js';
import { define, type Spec } from '../src/element/index.js';
import { geometry, geometryOf, type Geometry } from '../src/geometry.js';
import { captures } from '../src/chart.js';
import {
  animate,
  arcs,
  bar,
  box,
  candlestick,
  dots,
  errorBars,
  line,
  log,
  noHit,
  onLayout,
  plot,
  sankey,
} from '../src/index.js';
import { laidBars } from '../src/marks/bar.js';
import { standing } from '../src/marks/errorBars.js';
import { quiet } from '../src/marks/noHit.js';
import type { Axis, Feature, Layout, Mark } from '../src/types.js';
import { entriesOf, host, hover, middleOf, pixel, wheel } from './helpers.js';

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
    { values: [1, 2, 3], ...props } as { values: number[]; order?: number[] | null; onGeometry?: never },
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
        ...(order !== null && { rowsOf: () => order ?? [2, 1, 0] }),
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
  const chart = reversed({ order: null });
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

const slotted = { slot: 0, of: 1 };
const fills = (): Record<string, [make: (at: Float64Array, inks: string[]) => Mark, fixed?: true]> => ({
  dots: [at => dots({ x: col(1, 2), y: at, r: col(9, 9), color: 'blue' })],
  'bar()': [at => bar({ x1: col(0.6, 1.6), x2: col(1.4, 2.4), y: at, color: 'blue' })],
  'bar() with colors': [
    (_, colors) => bar({ x1: col(0.6, 1.6), x2: col(1.4, 2.4), y: col(5, 5), color: 'blue', colors }),
    true,
  ],
  'errorBars()': [at => errorBars({ x: col(1, 2), y1: at, y2: col(8, 8), width: 4, color: 'blue' })],
  'error bars laid on bars': [
    x =>
      standing(
        { x, y1: col(2, 2), y2: col(8, 8), width: 4, color: 'blue', share: 0.5 },
        undefined,
        laidBars({ color: 'blue' }, { at: x, ...slotted }),
      ),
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
        for (const left of name === 'dots' ? ['both', 'the wrapped', 'the wrapper'] : ['the wrapper']) {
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
    1,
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
    'lineChart() with a log axis',
    0,
    (el, own) => lineChart(el, { ...bars(), ...size, yAxis: { scale: 'log' }, ...own } as never),
  ],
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
