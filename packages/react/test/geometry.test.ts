import { createElement as h, useState, type FunctionComponent, type ReactNode } from 'react';
import type { Hover, Layout } from 'swiftplot';
import type { Geometry } from 'swiftplot/geometry';
import { afterEach, expect, test, vi } from 'vitest';

import '../../core/src/geometry.js';
import { arcs, bar } from 'swiftplot';
import { barChart } from 'swiftplot/charts';
import { CHARTS, expectPlaced, PLACED } from '../../core/test/acceptance.js';
import * as components from '../src/index.js';
import { act, host, render } from './helpers.js';

const { BarChart, LineChart, Plot } = components;

const mounted: (() => void)[] = [];
const mount = (node: ReactNode, container?: HTMLElement) => {
  const r = render(node, container);
  mounted.push(r.unmount);
  return r;
};
afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
});

const rowsOf = (...values: number[]) => values.map((v, i) => ({ k: 'abcdef'[i]!, v }));
type Row = { k: string; v: number };
const props = (own: object = {}) => ({
  data: rowsOf(2, 8, 5),
  x: 'k' as const,
  y: 'v' as const,
  yAxis: { domain: [0, 10] as [number, number] },
  margin: { top: 10, right: 10, bottom: 20, left: 30 },
  animate: false,
  ...own,
});
type Drawn = [Layout, Geometry | undefined];
const nodes = (seen: Drawn[]) => (layout: Layout, _: Hover | null, geometry: Geometry | undefined) => {
  seen.push([layout, geometry]);
  return geometry
    ?.items()
    .map(({ seriesId, row, box }) =>
      h('b', { key: `${seriesId} ${row}`, id: `${seriesId}-${row}`, style: { left: box.x1, top: box.y1 } }),
    );
};
const node = (own: object, children?: ReturnType<typeof nodes>) =>
  h(BarChart<Row[]>, { ...props(own), ...(children && { children }) });

test('children place a node on each bar from the geometry, the same nodes after an update, never beside another layout', async () => {
  const seen: Drawn[] = [];
  const children = nodes(seen);
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const onLayout = vi.fn();
  const r = mount(node({ onLayout }, children), el);
  const first = [...r.el.querySelectorAll('b')];
  expect(first.map(b => b.id)).toEqual(['v-0', 'v-1', 'v-2']);
  await act(() => new Promise(requestAnimationFrame));
  const top = first[0]!.style.top;
  let count = seen.length;
  r.rerender(node({ onLayout, data: rowsOf(4, 8, 5) }, children));
  expect(seen.length).toBe(count + 1);
  expect([...r.el.querySelectorAll('b')]).toEqual(first);
  expect(parseFloat(first[0]!.style.top)).toBeLessThan(parseFloat(top));

  count = seen.length;
  const laid = onLayout.mock.calls.length;
  el.style.width = '400px';
  // React 18 holds the render until act() ends, so what is awaited inside it is the chart's own report.
  await act(() => expect.poll(() => onLayout.mock.calls.length).toBeGreaterThan(laid));
  expect(seen.length).toBe(count + 1);
  expect(seen.at(-1)![0].width).toBe(400);
  r.rerender(
    node({ onLayout, data: rowsOf(4, 8, 5), margin: { top: 10, right: 50, bottom: 20, left: 30 } }, children),
  );
  for (const [{ width, height, margin }, geometry] of seen)
    expect(geometry!.plot).toEqual({
      x1: margin.left,
      x2: width - margin.right,
      y1: margin.top,
      y2: height - margin.bottom,
    });
});

test("a Plot of a chart's spec calls its onGeometry once a change, with what its children get", () => {
  const seen: Drawn[] = [];
  const children = nodes(seen);
  const onGeometry = vi.fn();
  const spec = barChart.spec({ ...props(), width: 300, height: 200, onGeometry });
  const r = mount(h(Plot, { ...spec, children }));
  r.rerender(h(Plot, { ...spec, focused: 'v', children }));
  expect(onGeometry).toHaveBeenCalledTimes(1);
  expect(onGeometry.mock.calls[0]![0]).toBe(seen.at(-1)![1]);
});

test('state set from onGeometry beside inline data, an inline axis and an inline text function settles', () => {
  const onGeometry = vi.fn();
  const values = [2, 8, 5];
  let set!: (v: number[]) => void;
  let renders = 0;
  function App() {
    const [geometry, setGeometry] = useState<Geometry>();
    const [now, setNow] = useState(values);
    set = setNow;
    renders++;
    return h(BarChart<Row[]>, {
      ...props(),
      data: now.map((v, i) => ({ k: 'abc'[i]!, v })),
      yAxis: { domain: [0, 10] },
      text: v => String(v),
      width: 300,
      height: 200,
      onGeometry: g => {
        onGeometry(g);
        setGeometry(g);
      },
      children: () => h('i', null, geometry?.items().length),
    });
  }
  const r = mount(h(App));
  expect([onGeometry.mock.calls.length, renders]).toEqual([1, 2]);
  expect(r.el.querySelector('i')!.textContent).toBe('3');
  act(() => set([1, 2, 3]));
  expect([onGeometry.mock.calls.length, renders]).toEqual([2, 4]);
});

test('onGeometry taken away and given back beside children hears the geometry at once, and children that come late have it', () => {
  const onGeometry = vi.fn();
  const seen: Drawn[] = [];
  const children = nodes(seen);
  const size = { width: 300, height: 200 };
  const r = mount(node({ ...size, onGeometry }));
  r.rerender(node({ ...size, onGeometry }, children));
  expect(onGeometry).toHaveBeenCalledTimes(1);
  expect(seen.at(-1)![1]).toBe(onGeometry.mock.calls[0]![0]);
  r.rerender(node(size, children));
  r.rerender(node({ ...size, onGeometry }, children));
  expect(onGeometry).toHaveBeenCalledTimes(2);
  r.rerender(node({ ...size, onGeometry, data: rowsOf(1) }, children));
  expect(onGeometry).toHaveBeenCalledTimes(3);
  expect(seen.at(-1)![1]).toBe(onGeometry.mock.lastCall![0]);
  r.rerender(node({ ...size, data: rowsOf(1) }));
  r.rerender(node({ ...size, data: rowsOf(2) }));
  r.rerender(node({ ...size, data: rowsOf(2) }, children));
  expect(seen.at(-1)![1]!.items()[0]!.value).toBe(2);
});

test.each([
  ['together with', [{ lineWidth: -1, heard: true }]],
  ['after', [{ lineWidth: -1 }, { lineWidth: -1, heard: true }]],
])(
  'an onGeometry added %s a wrong prop hears the last good chart, at once and at a resize while the prop stays wrong',
  async (_, steps) => {
    const onGeometry = vi.fn();
    const onError = vi.fn();
    const el = host();
    el.style.cssText = 'width:300px;height:200px';
    const line = ({ heard, ...own }: { heard?: boolean; lineWidth?: number }) =>
      h(LineChart<Row[]>, { ...props(), onError, ...own, ...(heard && { onGeometry }) });
    const r = mount(line({}), el);
    for (const step of steps) r.rerender(line(step));
    expect(onGeometry).toHaveBeenCalledTimes(1);
    expect((onGeometry.mock.lastCall![0] as Geometry).items()).toHaveLength(3);
    r.rerender(line(steps.at(-1)!));
    expect(onGeometry).toHaveBeenCalledTimes(1);
    el.style.width = '400px';
    await expect.poll(() => onGeometry.mock.calls.length).toBe(2);
    expect((onGeometry.mock.lastCall![0] as Geometry).plot.x2).toBe(390);
    expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
      expect.stringContaining('lineWidth takes'),
    ]);
  },
);

test('a Plot turned polar hands its children no geometry, and its bars again on the way back', () => {
  const seen: Drawn[] = [];
  const children = nodes(seen);
  const onGeometry = vi.fn();
  const size = { width: 300, height: 200, onGeometry, children };
  const bars = h(Plot, { ...size, marks: [bar({ label: 'v', x: [0, 1], y: [1, 2], color: 'red' })] });
  const r = mount(bars);
  expect(r.el.querySelectorAll('b')).toHaveLength(2);
  r.rerender(h(Plot, { ...size, frame: 'polar', marks: [arcs({ values: [1], colors: ['red'] })] }));
  expect(seen.at(-1)![1]).toBeUndefined();
  expect(r.el.querySelectorAll('b')).toHaveLength(0);
  r.rerender(bars);
  expect(r.el.querySelectorAll('b')).toHaveLength(2);
  expect(onGeometry.mock.calls.map(([g]) => !!g)).toEqual([true, false, true]);
});

test.each(Object.keys(CHARTS) as (keyof typeof CHARTS)[])(
  'acceptance: %s gives children and onGeometry what each row drew, from its component and from Plot given its spec, or nothing',
  kind => {
    const { props, drew } = PLACED[kind];
    const component = `${kind[0]!.toUpperCase()}${kind.slice(1)}Chart` as keyof typeof components;
    const spec = { ...CHARTS[kind].spec(props as never), animate: false };
    for (const [C, given, own] of [
      [components[component], props, false],
      [Plot, spec, true],
    ] as const) {
      const told = vi.fn();
      const seen: (Geometry | undefined)[] = [];
      const children = (_: Layout, __: Hover | null, geometry: Geometry | undefined) => {
        seen.push(geometry);
        return null;
      };
      mount(h(C as FunctionComponent<object>, { ...given, onGeometry: told, children } as object));
      expect([own, told.mock.calls.length]).toEqual([own, drew ? 1 : 0]);
      const got = told.mock.lastCall?.[0] as Geometry | undefined;
      expect(seen.length).toBeGreaterThan(0);
      expect(seen.at(-1)).toBe(got);
      expectPlaced(kind, got, own);
    }
  },
);
