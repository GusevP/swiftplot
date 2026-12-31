import { arcs, bar, type Layout } from 'swiftplot';
import type { Geometry } from 'swiftplot/geometry';
import { afterEach, expect, test, vi, type Mock } from 'vitest';
import { defineComponent, nextTick, ref, shallowRef, type Component } from 'vue';

import '../../core/src/geometry.js';
import { CHARTS, expectPlaced, PLACED } from '../../core/test/acceptance.js';
import * as components from '../src/index.js';
import { h, host, render } from './helpers.js';

const { BarChart, LineChart, Plot } = components;

const mounted: (() => void)[] = [];
const mount = (view: Parameters<typeof render>[0], container?: HTMLElement) => {
  const r = render(view, container);
  mounted.push(r.unmount);
  return r;
};
afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
});

const rowsOf = (...values: number[]) => values.map((v, i) => ({ k: 'abcdef'[i]!, v }));
const props = (own: object = {}) => ({
  data: rowsOf(2, 8, 5),
  x: 'k' as const,
  y: 'v' as const,
  yAxis: { domain: [0, 10] as [number, number] },
  margin: { top: 10, right: 10, bottom: 20, left: 30 },
  animate: false,
  ...own,
});
type Scope = { layout: Layout; geometry: Geometry | undefined };
const nodes = (seen: Scope[]) => (scope: Scope) => {
  seen.push(scope);
  return scope.geometry?.items().map(({ seriesId, row, box }) =>
    h('b', {
      key: `${seriesId} ${row}`,
      id: `${seriesId}-${row}`,
      style: { left: `${box.x1}px`, top: `${box.y1}px` },
    }),
  );
};
const show = (C: unknown, own: object, slot?: ReturnType<typeof nodes>) =>
  h(C as Component, own, (slot && { default: slot }) as never);

test('a slot places a node on each bar from the geometry, the same nodes after an update, never beside another layout', async () => {
  const seen: Scope[] = [];
  const slot = nodes(seen);
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const own = ref<object>({});
  const r = mount(() => show(BarChart, props(own.value), slot), el);
  await nextTick();
  const first = [...r.el.querySelectorAll('b')];
  expect(first.map(b => b.id)).toEqual(['v-0', 'v-1', 'v-2']);
  await new Promise(requestAnimationFrame);
  const top = first[0]!.style.top;
  own.value = { data: rowsOf(4, 8, 5) };
  await nextTick();
  expect([...r.el.querySelectorAll('b')]).toEqual(first);
  expect(parseFloat(first[0]!.style.top)).toBeLessThan(parseFloat(top));

  const count = seen.length;
  el.style.width = '400px';
  await expect.poll(() => seen.length).toBeGreaterThan(count);
  await nextTick();
  expect(seen.length).toBe(count + 1);
  expect(seen.at(-1)!.layout.width).toBe(400);
  own.value = { ...own.value, margin: { top: 10, right: 50, bottom: 20, left: 30 } };
  await nextTick();
  for (const { layout, geometry } of seen)
    expect(geometry!.plot).toEqual({
      x1: layout.margin.left,
      x2: layout.width - layout.margin.right,
      y1: layout.margin.top,
      y2: layout.height - layout.margin.bottom,
    });
});

test('state set from @geometry beside inline data, an inline axis and an inline text function settles', async () => {
  const told = vi.fn();
  const values = ref([2, 8, 5]);
  let renders = 0;
  const App = defineComponent(() => {
    const geometry = shallowRef<Geometry>();
    return () => {
      renders++;
      return show(
        BarChart,
        {
          ...props(),
          data: values.value.map((v, i) => ({ k: 'abc'[i]!, v })),
          yAxis: { domain: [0, 10] },
          text: (v: number) => String(v),
          width: 300,
          height: 200,
          count: geometry.value?.items().length,
          onGeometry: (g: Geometry) => {
            told(g);
            geometry.value = g;
          },
        },
        nodes([]),
      );
    };
  });
  mount(() => h(App));
  for (let i = 0; i < 5; i++) await nextTick();
  expect([told.mock.calls.length, renders]).toEqual([1, 2]);
  values.value = [1, 2, 3];
  for (let i = 0; i < 5; i++) await nextTick();
  expect([told.mock.calls.length, renders]).toEqual([2, 4]);
});

test('@geometry taken away and given back beside a slot hears the geometry at once, and a slot that comes late has it', async () => {
  const onGeometry = vi.fn();
  const seen: Scope[] = [];
  const slot = nodes(seen);
  const size = { width: 300, height: 200 };
  const own = ref<object>({ onGeometry });
  const on = ref(false);
  mount(() => show(BarChart, props({ ...size, ...own.value }), on.value ? slot : undefined));
  const next = async (given: object, slotted = true) => {
    own.value = given;
    on.value = slotted;
    await nextTick();
    await nextTick();
  };
  await next({ onGeometry });
  expect(onGeometry).toHaveBeenCalledTimes(1);
  expect(seen.at(-1)!.geometry).toBe(onGeometry.mock.calls[0]![0]);
  await next({});
  await next({ onGeometry });
  expect(onGeometry).toHaveBeenCalledTimes(2);
  await next({ onGeometry, data: rowsOf(1) });
  expect(onGeometry).toHaveBeenCalledTimes(3);
  expect(seen.at(-1)!.geometry).toBe(onGeometry.mock.lastCall![0]);
  await next({ data: rowsOf(1) }, false);
  await next({ data: rowsOf(2) }, false);
  await next({ data: rowsOf(2) });
  expect(seen.at(-1)!.geometry!.items()[0]!.value).toBe(2);
});

test.each([
  ['together with', [{ lineWidth: -1, heard: true }]],
  ['after', [{ lineWidth: -1 }, { lineWidth: -1, heard: true }]],
])(
  'a @geometry added %s a wrong prop hears the last good chart, at once and at a resize while the prop stays wrong',
  async (_, steps) => {
    const onGeometry = vi.fn();
    const onError = vi.fn();
    const el = host();
    el.style.cssText = 'width:300px;height:200px';
    const given = shallowRef<{ heard?: boolean; lineWidth?: number }>({});
    mount(() => {
      const { heard, ...own } = given.value;
      return show(LineChart, { ...props(), onError, ...own, ...(heard && { onGeometry }) });
    }, el);
    const next = async (step: object) => {
      given.value = { ...step };
      await nextTick();
    };
    for (const step of steps) await next(step);
    expect(onGeometry).toHaveBeenCalledTimes(1);
    expect((onGeometry.mock.lastCall![0] as Geometry).items()).toHaveLength(3);
    await next(steps.at(-1)!);
    expect(onGeometry).toHaveBeenCalledTimes(1);
    el.style.width = '400px';
    await expect.poll(() => onGeometry.mock.calls.length).toBe(2);
    expect((onGeometry.mock.lastCall![0] as Geometry).plot.x2).toBe(390);
    expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
      expect.stringContaining('lineWidth takes'),
    ]);
  },
);

type Own = {
  lineWidth?: number;
  margin?: Layout['margin'];
  onLayout?: (layout: Layout) => void;
  onGeometry?: (geometry: Geometry | undefined) => void;
};
const refusal = "lineChart: onGeometry needs import 'swiftplot/geometry' in the app";
const thrower = (message: string) =>
  vi.fn(() => {
    throw new Error(message);
  });

test.each([
  ['onGeometry', { onGeometry: thrower(refusal) }],
  ['onLayout', { onLayout: thrower(refusal) }],
  ['onLayout and onGeometry', { onLayout: thrower('laid'), onGeometry: thrower(refusal) }],
] as [string, Own][])(
  '%s throwing as it is added beside a wrong prop goes to onError with the prop, and is not called once taken away',
  async (_, added) => {
    const onError = vi.fn();
    const el = host();
    el.style.cssText = 'width:300px;height:200px';
    const given = shallowRef<Own>({});
    mount(() => show(LineChart, { ...props(), onError, ...given.value }), el);
    const next = async (own: Own) => {
      given.value = own;
      await nextTick();
    };
    await next({ lineWidth: -1, ...added });
    const listeners = Object.values(added) as Mock[];
    const thrown = listeners.map(f => (f.mock.results[0]!.value as Error).message);
    const told = () => onError.mock.calls.map(([e]) => (e as Error).message);
    expect(told()).toEqual([...thrown, expect.stringContaining('lineWidth takes')]);
    await next({ lineWidth: -1, ...added });
    expect(onError).toHaveBeenCalledTimes(thrown.length + 1);
    const heard = vi.fn();
    await next({});
    await next({ onLayout: heard });
    const laid = heard.mock.calls.length;
    el.style.width = '400px';
    await expect.poll(() => heard.mock.calls.length).toBeGreaterThan(laid);
    for (const f of listeners) expect(f).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(thrown.length + 1);
  },
);

test('an update the chart took before a listener threw is undone by a return to the props before it', async () => {
  const onError = vi.fn();
  const same = props();
  const lefts: number[] = [];
  const onLayout = ({ margin }: Layout) => {
    lefts.push(margin.left);
    if (margin.left === 50) throw new Error('laid');
  };
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const given = shallowRef<Own>({});
  mount(() => show(LineChart, { ...same, onError, onLayout, ...given.value }), el);
  given.value = { margin: { top: 10, right: 10, bottom: 20, left: 50 } };
  await nextTick();
  expect(onError).toHaveBeenCalledTimes(1);
  given.value = {};
  await nextTick();
  expect(lefts).toEqual([30, 50, 30]);
  expect(onError).toHaveBeenCalledTimes(1);
});

test('a Plot turned polar hands its slot no geometry, and its bars again on the way back', async () => {
  const seen: Scope[] = [];
  const slot = nodes(seen);
  const onGeometry = vi.fn();
  const size = { width: 300, height: 200, onGeometry };
  const bars = { marks: [bar({ label: 'v', x: [0, 1], y: [1, 2], color: 'red' })] };
  const own = shallowRef<object>(bars);
  const r = mount(() => show(Plot, { ...size, ...own.value }, slot));
  await nextTick();
  expect(r.el.querySelectorAll('b')).toHaveLength(2);
  own.value = { frame: 'polar', marks: [arcs({ values: [1], colors: ['red'] })] };
  await nextTick();
  expect(seen.at(-1)!.geometry).toBeUndefined();
  expect(r.el.querySelectorAll('b')).toHaveLength(0);
  own.value = bars;
  await nextTick();
  expect(r.el.querySelectorAll('b')).toHaveLength(2);
  expect(onGeometry.mock.calls.map(([g]) => !!g)).toEqual([true, false, true]);
});

test.each(Object.keys(CHARTS) as (keyof typeof CHARTS)[])(
  'acceptance: %s gives a slot and onGeometry what each row drew, from its component and from Plot given its spec, or nothing',
  async kind => {
    const { props, drew } = PLACED[kind];
    const component = `${kind[0]!.toUpperCase()}${kind.slice(1)}Chart` as keyof typeof components;
    const spec = { ...CHARTS[kind].spec(props as never), animate: false };
    for (const [C, given, own] of [
      [components[component], props, false],
      [Plot, spec, true],
    ] as const) {
      const told = vi.fn();
      const seen: (Geometry | undefined)[] = [];
      const slot = ({ geometry }: Scope) => void seen.push(geometry);
      mount(() => show(C, { ...given, onGeometry: told }, slot as never));
      await nextTick();
      expect([own, told.mock.calls.length]).toEqual([own, drew ? 1 : 0]);
      const got = told.mock.lastCall?.[0] as Geometry | undefined;
      expect(seen.length).toBeGreaterThan(0);
      expect(seen.at(-1)).toBe(got);
      expectPlaced(kind, got, own);
    }
  },
);
