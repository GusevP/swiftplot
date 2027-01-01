import {
  Component,
  createElement as h,
  createRef,
  Fragment,
  lazy,
  StrictMode,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type FunctionComponent,
  type ReactNode,
  version,
} from 'react';
import { createPortal, version as domVersion } from 'react-dom';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  a11y,
  arcs,
  bar,
  dark,
  dots,
  legend,
  light,
  line,
  hoverFocus,
  monotoneX,
  notes,
  sync,
  ticked,
  toBlob,
  whenSettled,
  zoom,
  type ChartRef,
  type Feature,
  type Hover,
  type Layout,
} from 'swiftplot';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';

import siblingShipped from '../../vue/styles.css?raw';
import shipped from '../styles.css?raw';
import { groupOf, keys, said } from '../../core/test/keyboard.js';
import '../../core/src/endText.js';
import '../../core/src/loupe.js';
import '../../core/src/navigator.js';
import '../../core/src/notes.js';
import '../../core/src/syncing.js';
import { BarePlot } from '../src/bare.js';
import * as components from '../src/index.js';
import { bind } from '../src/bind.js';
import { barChart, comboChart, lineChart, mount as mountChart, mountBare } from 'swiftplot/charts';
import {
  ALL_SPECIMENS,
  AXISLESS,
  CHARTS,
  LOUPE_HOLDS,
  LOUPE_STEPS,
  REACH_KINDS,
  answered,
  answers,
  facesOf,
  heldLoupe,
  specOf,
  spies,
} from '../../core/test/acceptance.js';
import {
  AreaChart,
  BarChart,
  BoxPlotChart,
  CandlestickChart,
  ComboChart,
  FunnelChart,
  HeatmapChart,
  HistogramChart,
  LineChart,
  PieChart,
  Plot,
  RadarChart,
  RadialBarChart,
  SankeyChart,
  ScatterChart,
  SunburstChart,
  TreemapChart,
  above,
  beside as besideOf,
  place,
  type PlotProps,
} from '../src/index.js';
import {
  act,
  callsWith,
  click,
  decode,
  easyDefaults,
  failingOnB,
  fake,
  host,
  hover,
  loupeBox,
  loupeTexts,
  stripOf,
  nextFrame,
  other,
  pixel,
  readDotsIn,
  rectInParent,
  render,
  runOf,
  texts,
  themeIn,
  tipBoxOf,
  tipBoxesOf,
  tipLines,
  tipOf,
  twoFrames,
  varied,
  wheel,
} from './helpers.js';

type Props = {
  data?: unknown;
  label?: string;
  zoom?: boolean;
  width?: number;
  height?: number;
  onClick?: () => void;
};
type Row = { x: number; a: number };

/** The red line covers the pixel at least mostly (its edges are blended with the background). */
const red = (p: number[]) => p[0]! > 200 && p[1]! < 120 && p[2]! < 120;
const ZERO = { top: 0, right: 0, bottom: 0, left: 0 };
const rows = (f: (x: number) => number): Row[] => Array.from({ length: 11 }, (_, x) => ({ x, a: f(x) }));
// Drawn at once: these tests read pixels straight after the chart is made.
const look = {
  colors: ['#ff0000'],
  yAxis: { domain: [0, 1] as [number, number] },
  margin: ZERO,
  animate: false,
};
const canvasOf = (el: HTMLElement) => el.querySelector('canvas')!;
const heightOf = (el: HTMLElement) => [el.clientHeight, canvasOf(el).style.height];

const styles = document.head.appendChild(document.createElement('style'));
styles.textContent =
  '.tall, #detail { height: 450px } .over { height: 450px !important } .padded { padding: 16px 0 }' +
  ' .responsive { max-width: 100%; max-height: 100% }';

const mounted: (() => void)[] = [];
const mount = (node: ReactNode, container?: HTMLElement) => {
  const r = render(node, container);
  mounted.push(r.unmount);
  return r;
};
afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
});

test.runIf(import.meta.env.VITE_PEER)('runs on the react and react-dom the config names', () => {
  expect([version, domVersion]).toEqual([import.meta.env.VITE_PEER, import.meta.env.VITE_PEER]);
});

// renderToString runs in a browser here, where bind's typeof document check picks useLayoutEffect, which
// React 18 warns about; a real server has no document and uses useEffect, and React 19 dropped the warning.
const serverErrors = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.filter(
    ([message]) =>
      !(version.startsWith('18.') && String(message).includes('useLayoutEffect does nothing on the server')),
  );

test('bind(fake) renders one div, creates the chart on it after mount and destroys it on unmount', () => {
  const { mount: chart, calls } = fake<Props>();
  const Chart = bind(chart);
  const props = { data: [1, 2], zoom: true };
  const r = render(h(Chart, props));
  expect([...r.container.children].map(c => c.tagName)).toEqual(['DIV']);
  expect(calls.create).toHaveLength(1);
  expect(calls.create[0]!.el).toBe(r.el);
  expect(calls.create[0]!.props).toStrictEqual(props);
  r.unmount();
  expect(calls.destroy).toBe(1);
  expect(r.container.innerHTML).toBe('');
});

test('update gets only the props that are other objects than last time, and undefined for a dropped one', () => {
  const { mount: chart, calls } = fake<Props>();
  const Chart = bind(chart);
  const props = { data: [1, 2], label: 'a', zoom: true };
  const r = mount(h(Chart, props));
  r.rerender(h(Chart, props));
  r.rerender(h(Chart, { ...props }));
  expect(calls.update).toEqual([]);
  r.rerender(h(Chart, { ...props, label: 'b' }));
  expect(calls.update).toStrictEqual([{ label: 'b' }]);
  r.rerender(h(Chart, { data: props.data, label: 'b' }));
  expect(calls.update).toStrictEqual([{ label: 'b' }, { zoom: undefined }]);
});

test('className, style and id go to the host only; ref and key never reach the chart', () => {
  const { mount: chart, calls } = fake<Props>();
  const Chart = bind(chart);
  const ref = createRef<HTMLDivElement>();
  const props = { data: [1], className: 'a', style: { color: 'red' }, id: 'c', ref, key: 'k' };
  const r = mount(h(Chart, props as Props));
  expect([r.el.className, r.el.style.color, r.el.id]).toEqual(['a', 'red', 'c']);
  expect(calls.create[0]!.props).toStrictEqual({ data: props.data });
  r.rerender(h(Chart, { ...props, className: 'b' } as Props));
  expect(r.el.className).toBe('b');
  expect(calls.update).toEqual([]);
  r.rerender(h(Chart, { ...props, className: 'b', width: 300 } as Props));
  r.rerender(
    h(Chart, { ...props, className: 'b', width: 300, style: { color: 'red', height: '50px' } } as Props),
  );
  r.rerender(
    h(Chart, { ...props, className: 'b', width: 300, style: { color: 'blue', height: '50px' } } as Props),
  );
  expect(calls.update).toStrictEqual([{}, {}]);
});

test('under StrictMode the discarded mount is destroyed and one chart is left', () => {
  const { mount: chart, calls } = fake<Props>();
  const Chart = bind(chart);
  const r = mount(h(StrictMode, null, h(Chart, { label: 'a' })));
  expect(calls.create).toHaveLength(2);
  expect(calls.destroy).toBe(1);
  expect(r.el.querySelectorAll('[data-fake]')).toHaveLength(1);
  r.rerender(h(StrictMode, null, h(Chart, { label: 'b' })));
  expect(r.el.querySelectorAll('[data-fake]')).toHaveLength(1);
  expect(calls.update).toStrictEqual([{ label: 'b' }]);
});

test('bind(lineChart) draws the data, redraws new data, reports and follows the view', async () => {
  const r = mount(h(LineChart<Row[]>, { data: rows(() => 0.5), width: 100, height: 100, ...look }));
  expect(red(pixel(r.el, 50, 50))).toBe(true);
  r.rerender(h(LineChart<Row[]>, { data: rows(() => 0.25), width: 100, height: 100, ...look }));
  expect(red(pixel(r.el, 50, 50))).toBe(false);
  expect(red(pixel(r.el, 50, 75))).toBe(true);

  const onViewChange = vi.fn();
  const zoomed = mount(
    h(LineChart<Row[]>, {
      data: rows(() => 0.5),
      width: 100,
      height: 100,
      margin: ZERO,
      zoom: true,
      onViewChange,
    }),
  );
  wheel(zoomed.el, 50, 50, -300, { ctrlKey: true });
  await twoFrames();
  expect(onViewChange).toHaveBeenCalled();

  const step = rows(x => (x <= 5 ? 0.5 : 0.25));
  const viewed = (x: [number, number]) =>
    h(LineChart<Row[]>, { data: step, width: 100, height: 100, view: { x }, ...look });
  const v = mount(viewed([0, 4]));
  expect(red(pixel(v.el, 50, 50))).toBe(true);
  v.rerender(viewed([6, 10]));
  expect(red(pixel(v.el, 50, 50))).toBe(false);
  expect(red(pixel(v.el, 50, 75))).toBe(true);
});

test('locale reaches the chart, as a LineChart prop and a Plot option, and a change writes the numbers again', () => {
  const nb = (s: string) => s.replaceAll('_', '\u00a0');
  const data = rows(x => 1000 + x * 100);
  const line = (locale?: string) =>
    h(LineChart<Row[]>, { data, width: 300, height: 200, animate: false, locale });
  const r = mount(line('ru-RU'));
  expect(r.el.textContent).toContain(nb('2_000'));
  r.rerender(line());
  expect(r.el.textContent).toContain('2000');
  const p = mount(
    h(Plot, {
      width: 100,
      height: 100,
      frame: 'polar',
      marks: [arcs({ values: [1, 1], colors: ['#ff0000', '#0000ff'], text: true })],
      locale: 'ru-RU',
    }),
  );
  expect(p.el.textContent).toContain(nb('50_%'));
});

test('dates as text in view and xAxis.domain reach a LineChart and a BarChart, at first and on a change', () => {
  const day = (d: number) => Date.UTC(2026, 9, d);
  const data = Array.from({ length: 9 }, (_, i) => ({ d: `2026-10-0${i + 1}`, a: i }));
  const ends = ['2026-10-02', '2026-10-05'] as const;
  let layout: Layout | undefined;
  const shown = { data, x: 'd', y: 'a', width: 200, height: 100, animate: false } as const;
  const onLayout = (l: Layout) => void (layout = l);
  const r = mount(h(LineChart<typeof data>, { ...shown, onLayout, view: { x: ends } }));
  expect(layout!.x!.domain).toEqual([day(2), day(5)]);
  r.rerender(h(LineChart<typeof data>, { ...shown, onLayout, view: {}, xAxis: { domain: ends } }));
  expect(layout!.x!.domain).toEqual([day(2), day(5)]);
  r.rerender(h(BarChart<typeof data>, { ...shown, onLayout, view: { x: ends } }));
  expect(layout!.x!.domain).toEqual([0.5, 4.5]);
});

test('follow reaches a LineChart: as data arrives a view held at the end moves to the new end', async () => {
  const onViewChange = vi.fn();
  const chart = (last: number) =>
    h(LineChart<Row[]>, {
      data: Array.from({ length: last + 1 }, (_, x) => ({ x, a: 0.5 })),
      width: 100,
      height: 100,
      ...look,
      zoom: true,
      follow: true,
      view: { x: [5, 10] },
      onViewChange,
    });
  const r = mount(chart(10));
  r.rerender(chart(12));
  await nextFrame();
  expect(onViewChange.mock.calls.map(([v]) => v.x)).toEqual([[7, 12]]);
});

test('focused reaches the chart as a LineChart prop and a Plot option, and null clears it', () => {
  const data = Array.from({ length: 11 }, (_, x) => ({ x, a: x / 10, b: 1 - x / 10 }));
  const chart = (focused?: string | null) =>
    h(LineChart<typeof data>, { data, y: ['a', 'b'], width: 300, height: 200, animate: false, focused });
  const shot = (el: HTMLElement) => canvasOf(el).toDataURL();
  const plain = shot(mount(chart()).el);
  const r = mount(chart('a'));
  expect(shot(r.el)).not.toBe(plain);
  r.rerender(chart(null));
  expect(shot(r.el)).toBe(plain);
  const marks = [
    dots({ x: [0.4, 0.5], y: [0.5, 0.5], r: [4, 4], color: '#ff0000', label: 'a' }),
    dots({ x: [0.6, 0.5], y: [0.5, 0.5], r: [4, 4], color: '#0000ff', label: 'b' }),
  ];
  const plot = (focused?: string) =>
    h(Plot, { width: 100, height: 100, animate: false, dim: 0.3, marks, focused });
  expect(shot(mount(plot('a')).el)).not.toBe(shot(mount(plot()).el));
});

test('Plot with an explicit line() draws it 1.5 px and straight, as on 0.18.1, with none of the easy defaults', () => {
  const shot = (o: Partial<Parameters<typeof line>[0]> = {}) => {
    const marks = [line({ x: [0, 5, 10], y: [1, 3, 1], color: '#ff0000', ...o })];
    return canvasOf(mount(h(Plot, { width: 100, height: 100, animate: false, marks })).el).toDataURL();
  };
  const given = shot();
  expect(given).toBe(shot({ curve: 'linear', width: 1.5 }));
  expect(given).not.toBe(shot({ curve: monotoneX }));
  expect(given).not.toBe(shot({ width: 2 }));
});

test('Plot with an explicit bar() draws it square, as on 0.18.1, not with the easy 4 px radius', () => {
  const shot = (o: { radius?: number } = {}) => {
    const marks = [bar({ x1: [2], x2: [8], y: [3], color: '#ff0000', ...o })];
    return canvasOf(mount(h(Plot, { width: 100, height: 100, animate: false, marks })).el).toDataURL();
  };
  const given = shot();
  expect(given).toBe(shot({ radius: 0 }));
  expect(given).not.toBe(shot({ radius: 4 }));
});

test('the default tooltip of Plot reads the step under the pointer, and the nearest row once a line is straight', () => {
  const marks = (curve: 'step' | 'linear') => [
    line({ x: [0, 1, 2, 3, 4], y: [10, 20, 35, 90, 40], curve, color: '#ff0000', label: 'v' }),
  ];
  const box = {
    width: 400,
    height: 200,
    animate: false,
    margin: ZERO,
    x: { domain: [0, 4] as [number, number], label: '' },
  };
  const r = mount(h(Plot, { ...box, marks: marks('step') }));
  hover(r.el, 270, 100);
  expect(tipLines(r.el)).toEqual(['2', 'v: 35']);
  r.rerender(h(Plot, { ...box, marks: marks('linear') }));
  expect(tipLines(r.el)).toEqual(['3', 'v: 90']);
});

test("Plot and BarePlot with an explicit line take the theme and the tooltip's box, and have no read dot and a crosshair at the pointer", () => {
  const marks = [line({ key: 'a', label: 'a', x: [0, 5, 10], y: [0.2, 0.8, 0.4], color: '#ff0000' })];
  const frame = {
    width: 300,
    height: 200,
    animate: false,
    margin: ZERO,
    axes: 'none' as const,
    x: { domain: [0, 10] as [number, number], label: '' },
  };
  const tip = { mode: 'x', title: String, value: String } as const;
  for (const [C, theme] of [
    [Plot, light],
    [Plot, dark],
    [BarePlot, dark],
  ] as const) {
    const r = mount(h(C, { ...frame, marks, theme, tooltip: tip }));
    hover(r.el, 111, 100);
    const box = tipBoxOf(r.el)!;
    const cross = [...r.el.querySelectorAll<HTMLElement>('div')].find(
      d => d.style.borderLeftStyle === 'dashed',
    )!;
    const probe = r.el.appendChild(document.createElement('i'));
    probe.style.color = theme.border;
    expect([
      tipOf(r.el)(),
      box.style.borderRadius,
      box.style.borderColor,
      Math.round(parseFloat(cross.style.left)),
      readDotsIn(r.el),
    ]).toEqual([true, '8px', probe.style.color, 111, []]);
  }
});

test('focused takes a list and { ids, pin } on LineChart, Plot and BarePlot, and an onHover that pins an arm keeps it lit until a rerender leaves pin out', () => {
  const data = Array.from({ length: 11 }, (_, x) => ({ x, a: 1, b: 2, c: 3 }));
  const props = {
    data,
    y: ['a', 'b', 'c'] as const,
    width: 300,
    height: 200,
    animate: false,
    crosshair: false,
    legend: false,
    yAxis: { domain: [0, 4] as [number, number] },
  };
  const shot = (el: HTMLElement) => canvasOf(el).toDataURL();
  const lineShot = (focused?: PlotProps['focused']) =>
    shot(mount(h(LineChart<typeof data>, { ...props, focused })).el);
  expect(lineShot(['a'])).toBe(lineShot('a'));
  expect(lineShot({ ids: ['a', 'b'] })).not.toBe(lineShot());
  const marks = [
    line({ x: [0, 1], y: [0, 1], color: '#ff0000', width: 4, label: 'a' }),
    line({ x: [0, 1], y: [1, 0], color: '#0000ff', width: 4, label: 'b' }),
  ];
  for (const [, Door] of DOORS) {
    const plot = (focused?: PlotProps['focused']) =>
      shot(mount(h(Door, { width: 100, height: 100, dim: 0.3, marks, focused })).el);
    expect(plot(['a'])).toBe(plot('a'));
    expect(plot({ ids: ['a'], pin: true })).not.toBe(plot());
  }

  let layout: Layout | undefined;
  const Arm = ({ pin }: { pin: boolean }) => {
    const [arm, setArm] = useState<string[]>();
    return h(LineChart<typeof data>, {
      ...props,
      onLayout: l => (layout = l),
      onHover: hovered => hovered && setArm(['a', 'b']),
      focused: arm && (pin ? { ids: arm, pin: true } : { ids: arm }),
    });
  };
  const r = mount(h(Arm, { pin: true }));
  point(r.el, layout!.xPx!(5), layout!.yPx!(1));
  expect(shot(r.el)).toBe(lineShot({ ids: ['a', 'b'], pin: true }));
  r.rerender(h(Arm, { pin: false }));
  expect(shot(r.el)).toBe(lineShot('a'));

  const bare = {
    width: 300,
    height: 200,
    dim: 0.3,
    x: { domain: [0, 10] as [number, number], label: '' },
    y: { domain: [0, 4] as [number, number], label: '' },
    marks: (['a', 'b', 'c'] as const).map((k, i) =>
      line({
        x: data.map(r => r.x),
        y: data.map(r => r[k]),
        label: k,
        color: ['#ff0000', '#0000ff', '#00ff00'][i]!,
      }),
    ),
  };
  const bareShot = (focused?: PlotProps['focused']) => shot(mount(h(BarePlot, { ...bare, focused })).el);
  const use = [hoverFocus()];
  const BareArm = ({ pin }: { pin: boolean }) => {
    const [arm, setArm] = useState<string[]>();
    return h(BarePlot, {
      ...bare,
      use,
      onLayout: l => (layout = l),
      onHover: hovered => hovered && setArm(['a', 'b']),
      focused: arm && (pin ? { ids: arm, pin: true } : { ids: arm }),
    });
  };
  const b = mount(h(BareArm, { pin: true }));
  point(b.el, layout!.xPx!(5), layout!.yPx!(1));
  expect(shot(b.el)).toBe(bareShot({ ids: ['a', 'b'], pin: true }));
  expect(shot(b.el)).not.toBe(bareShot('a'));
  b.rerender(h(BareArm, { pin: false }));
  expect(shot(b.el)).toBe(bareShot('a'));
});

test('CSS variables set on an ancestor reach a LineChart, and a Plot takes them into its theme and its export', async () => {
  const inside = varied();
  const r = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5), width: 100, height: 100, animate: false }),
    inside(),
  );
  expect(texts(r.el)).toContain('rgb(16, 32, 48)');
  const plotted = ref();
  const plot = (container?: HTMLElement) =>
    mount(
      h(Plot, {
        ref: plotted,
        width: 100,
        height: 100,
        marks: [dots({ x: [1], y: [1], r: [4], color: '#ff0000' })],
      }),
      container,
    );
  const p = plot(inside());
  expect(texts(p.el)).toContain('rgb(16, 32, 48)');
  expect(themeIn(p.el)).toEqual({ ...light, text: '#102030', surface: '#fedcba', border: '#abcdef' });
  expect((await decode(await toBlob(plotted.current, { scale: 1 }))).at(1, 1)).toEqual([254, 220, 186, 255]);
  expect(themeIn(plot().el)).toBe(light);
});

test('crosshair reaches the chart as a LineChart prop, and tooltip={false} keeps the line and the dim', () => {
  const data = rows(() => 0.5).map(r => ({ ...r, b: 0.2 }));
  const node = (props: object) =>
    h(LineChart<typeof data>, {
      data,
      width: 100,
      height: 100,
      ...look,
      colors: ['#ff0000', '#0000ff'],
      ...props,
    });
  const r = mount(node({ tooltip: false }));
  const line = () => [...r.el.querySelectorAll('div')].find(d => d.style.borderLeftStyle === 'dashed');
  const rest = canvasOf(r.el).toDataURL();
  act(() => void hover(r.el, 50, 50));
  expect(line()!.style.display).toBe('');
  expect(canvasOf(r.el).toDataURL()).not.toBe(rest);
  r.rerender(node({ tooltip: false, crosshair: false }));
  expect(line()).toBeUndefined();
  r.rerender(node({}));
  expect(line()).toBeDefined();
});

test('navigator reaches the chart as a LineChart and a Plot prop, takes a new height on a rerender and is gone once left out', () => {
  const data = rows(x => x / 10);
  const box = { width: 400, height: 300, animate: false };
  const marks = [line({ x: data.map(d => d.x), y: data.map(d => d.a), color: '#ff0000' })];
  for (const node of [
    (props: object) => h(LineChart<typeof data>, { ...box, data, ...props }),
    (props: object) => h(Plot, { ...box, marks, ...props }),
  ]) {
    const r = mount(node({ navigator: true }));
    const height = () => stripOf(r.el)?.style.height;
    expect(height()).toBe('40px');
    r.rerender(node({ navigator: { height: 24 } }));
    expect(height()).toBe('24px');
    r.rerender(node({}));
    expect(height()).toBeUndefined();
  }
});

test('text writes the names at the ends of a LineChart and an AreaChart, takes a new inline format on a rerender in the same chart, and is gone once left out', () => {
  const data = [1950, 1986, 2022].map((x, i) => ({ x, a: 1 + i, b: 9 - i }));
  const box = { data, x: 'x', y: ['a', 'b'], width: 600, height: 300, animate: false };
  for (const C of [LineChart, components.AreaChart] as FunctionComponent<object>[]) {
    const node = (props: object) => h(C, { ...box, ...props });
    const r = mount(node({ text: true }));
    const names = () => [...r.el.querySelectorAll('[role=button]')].map(e => e.textContent);
    expect(names()).toEqual(['a 3', 'b 7']);
    const canvas = r.el.querySelector('canvas');
    for (const mark of ['x', 'y']) {
      r.rerender(node({ text: { format: (v: number) => mark + v } }));
      expect(names()).toEqual([`a ${mark}3`, `b ${mark}7`]);
    }
    expect(r.el.querySelector('canvas')).toBe(canvas);
    r.rerender(node({}));
    expect(names()).toEqual(['a', 'b']);
  }
});

test('text writes the names inside the layers of a stacked AreaChart, keeps the legend whole, and goes to the right end and away on a rerender', () => {
  const data = [1950, 1986, 2022].map(x => ({ x, a: 9, b: 9 }));
  const box = { data, x: 'x', y: ['a', 'b'], stack: true, width: 600, height: 300, animate: false };
  const node = (props: object) => h(components.AreaChart as FunctionComponent<object>, { ...box, ...props });
  const r = mount(node({ text: { at: 'inside' } }));
  const seen = () => [
    [...r.el.querySelectorAll<HTMLElement>('[aria-hidden=true] > div')]
      .filter(e => e.style.textAlign === 'center')
      .map(e => e.textContent)
      .join(),
    [...r.el.querySelectorAll('[role=button]')].map(e => e.textContent).join(),
  ];
  expect(seen()).toEqual(['a,b', 'a,b']);
  const canvas = r.el.querySelector('canvas');
  r.rerender(node({ text: { show: ['name'], at: 'inside' } }));
  expect(seen()).toEqual(['a,b', 'a,b']);
  expect(r.el.querySelector('canvas')).toBe(canvas);
  r.rerender(node({ text: true }));
  expect(seen()).toEqual(['', 'a 9,b 9']);
  r.rerender(node({}));
  expect(seen()).toEqual(['', 'a,b']);
});

test('loupe reaches the chart as a LineChart and a Plot prop, takes new options on a rerender and is gone once left out', () => {
  const data = rows(x => x / 10);
  const corner = { size: [60, 40], place: 'top-left' } as const;
  const easy = (props: object) =>
    h(LineChart<typeof data>, { data, width: 400, height: 300, animate: false, ...props });
  const plot = (props: object) =>
    h(Plot, {
      width: 400,
      height: 300,
      animate: false,
      marks: [line({ x: data.map(d => d.x), y: data.map(d => d.a), color: '#ff0000' })],
      ...props,
    });
  for (const node of [easy, plot]) {
    const r = mount(node({ loupe: true }));
    const width = () => {
      act(() => void hover(r.el, 60, 150));
      return loupeBox(r.el)?.querySelector('canvas')!.style.width;
    };
    expect(width()).toBe('200px');
    r.rerender(node({ loupe: corner }));
    expect(width()).toBe('60px');
    r.rerender(node({ loupe: { ...corner } }));
    expect(width()).toBe('60px');
    r.rerender(node({ loupe: { size: [70, 40], place: () => ({ left: 5, top: 6 }) } }));
    expect(width()).toBe('70px');
    expect(loupeBox(r.el)!.parentElement!.style.transform).toBe('translate(5px, 6px)');
    r.rerender(node({}));
    expect(width()).toBeUndefined();
  }
});

test.each(LOUPE_HOLDS)(
  "a loupe's functions and place change at each render under a point held by %s, on the same chart and with nothing to onHover",
  async (_, by, tooltip) => {
    const data = rows(x => x / 10);
    const onHover = vi.fn();
    const box = { width: 400, height: 300, animate: false, onHover, tooltip };
    const easy = (loupe: unknown) => h(LineChart<typeof data>, { ...box, data, loupe } as never);
    const marks = [line({ x: data.map(d => d.x), y: data.map(d => d.a), color: '#ff0000', label: 'a' })];
    const plot = (loupe: unknown) => h(Plot, { ...box, marks, loupe } as never);
    for (const node of [easy, plot]) {
      const r = mount(node(true));
      const { el } = r;
      if (by === 'pin')
        act(() => {
          hover(el, 60, 150);
          click(el, 60, 150);
        });
      else {
        groupOf(el).focus();
        await keys('{Home}');
      }
      const check = heldLoupe(el, by, tooltip !== false);
      onHover.mockClear();
      for (const [i, [loupe]] of LOUPE_STEPS.entries()) {
        r.rerender(node(loupe));
        check(i);
      }
      expect(onHover).not.toHaveBeenCalled();
    }
  },
);

test("a Plot with x: { format } writes the formatted x as the tooltip's title, and as the loupe's caption with tooltip={false}", () => {
  let layout!: Layout;
  const node = (tooltip?: false) =>
    h(Plot, {
      width: 400,
      height: 300,
      animate: false,
      x: { label: '', domain: [0, 1], format: (v: number) => `day ${v.toFixed(1)}` },
      y: { label: '', domain: [0, 2] },
      marks: [dots({ label: 'a', x: [0.1 + 0.2], y: [1], r: [4], color: '#ff0000' })],
      tooltip,
      loupe: true,
      onLayout: (l: Layout) => (layout = l),
    });
  const shown = (tooltip?: false) => {
    const r = mount(node(tooltip));
    act(() => void hover(r.el, layout.xPx!(0.1 + 0.2), layout.yPx!(1)));
    return r.el;
  };
  const on = shown();
  expect(tipBoxOf(on)!.textContent).toBe('day 0.3 · a: 1');
  expect(loupeTexts(on)).toEqual(['day 0.3', '1']);
  const off = shown(false);
  expect(tipBoxOf(off)).toBeFalsy();
  expect(loupeTexts(off)).toEqual(['day 0.3', '1']);
});

const group = (el: HTMLElement) => el.querySelector('[role=group]');

test('a11y reaches the chart as a LineChart prop', () => {
  const line = (on?: boolean) =>
    h(LineChart<Row[]>, { data: rows(() => 0.5), width: 100, height: 100, animate: false, a11y: on });
  const r = mount(line(false));
  expect(group(r.el)).toBeNull();
  r.rerender(line());
  expect(group(r.el)).not.toBeNull();
});

const DOORS = [
  ['Plot', Plot, mountChart],
  ['BarePlot', BarePlot, mountBare],
] as const;

const nameOf = (component: string) => component[0]!.toLowerCase() + component.slice(1);

test.each(Object.entries(REACH_KINDS))(
  '%s takes reach, rerendered and removed, and sends a wrong one to onError',
  (name, props) => {
    const C = (components as unknown as Record<string, FunctionComponent<object>>)[name]!;
    const onError = vi.fn();
    const node = (own: object) =>
      h(C, { width: 100, height: 100, animate: false, ...props, onError, ...own } as object);
    const r = mount(node({ reach: 40 }));
    r.rerender(node({ reach: Infinity }));
    r.rerender(node({ reach: -1 }));
    r.rerender(node({}));
    expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
      `${nameOf(name)}: reach takes 0 or more`,
    ]);
  },
);

test.each(Object.entries(REACH_KINDS))(
  '%s takes sync, rerendered as an equal object and removed, or sends it to onError where it has no x axis',
  (name, props) => {
    const C = (components as unknown as Record<string, FunctionComponent<object>>)[name]!;
    const onError = vi.fn();
    const node = (own: object) =>
      h(C, { width: 100, height: 100, animate: false, ...props, onError, ...own } as object);
    const r = mount(h(StrictMode, null, node({ sync: 'react kinds' })));
    r.rerender(h(StrictMode, null, node({ sync: { key: 'react kinds' } })));
    r.rerender(h(StrictMode, null, node({})));
    expect([...new Set(onError.mock.calls.map(([e]) => (e as Error).message))]).toEqual(
      AXISLESS.includes(name) ? [`${nameOf(name)}: sync does not apply, as there is no x axis`] : [],
    );
    r.unmount();
    expect(named()?.has('react kinds')).not.toBe(true);
  },
);

const named = () =>
  (globalThis as Record<symbol, Map<string, unknown> | undefined>)[Symbol.for('swiftplot.sync.1')];
const dashed = (el: Element) => {
  const cross = [...el.querySelectorAll('div')].find(d => d.style.borderLeftStyle === 'dashed');
  return !!cross && cross.style.display !== 'none';
};
const days = [1, 2, 3, 4].map(v => ({ d: `2024-01-0${v}`, v }));

test("a LineChart above a BarChart with one sync under StrictMode: the bars show the tip of the line's day and the line its crosshair at a bar, with no app state", () => {
  const tree = (sync: string | { key: string }) =>
    h(
      StrictMode,
      null,
      h(LineChart<typeof days>, {
        data: days,
        x: 'd',
        y: 'v',
        width: 200,
        height: 100,
        animate: false,
        sync,
      }),
      h(BarChart<typeof days>, { data: days, x: 'd', y: 'v', width: 200, height: 100, animate: false, sync }),
    );
  const r = mount(tree('react pair'));
  const [lineHost, barHost] = [...r.container.children] as HTMLElement[];
  point(lineHost!, 100, 50);
  expect(tipOf(barHost!)()).toBe(true);
  r.rerender(tree({ key: 'react pair' }));
  expect(tipOf(barHost!)()).toBe(true);
  leave(lineHost!);
  expect(tipOf(barHost!)()).toBe(false);
  point(barHost!, 100, 50);
  expect(dashed(lineHost!)).toBe(true);
  leave(barHost!);
  expect(dashed(lineHost!)).toBe(false);
  r.unmount();
  expect(named()?.has('react pair')).not.toBe(true);
});

test.each(DOORS)('a %s takes sync, rerendered and removed', (_, Plot) => {
  const marks = [line({ x: [0, 5, 10], y: [0.2, 0.5, 0.8], label: 'a', color: '#ff0000' })];
  const node = (sync?: string) =>
    h(Plot, { ...plotted, marks, sync, tooltip: { mode: 'x', title: String, value: String } });
  const sender = mount(node('doors'));
  const r = mount(node('doors'));
  point(sender.el, 100, 50);
  expect(dashed(r.el)).toBe(true);
  leave(sender.el);
  r.rerender(node());
  point(sender.el, 100, 50);
  expect(dashed(r.el)).toBe(false);
  leave(sender.el);
});

test('a LineChart given sync with view takes the window another zooms to and tells its onViewChange', async () => {
  const key = sync();
  const [sent, heard] = [vi.fn(), vi.fn()];
  const props = {
    data: rows(() => 0.5),
    width: 100,
    height: 100,
    ...look,
    zoom: true,
    sync: { key, view: true },
  };
  const sender = mount(h(LineChart<Row[]>, { ...props, onViewChange: sent }));
  mount(h(LineChart<Row[]>, { ...props, onViewChange: heard }));
  wheel(sender.el, 50, 50, -300, { ctrlKey: true });
  await twoFrames();
  const x = heard.mock.lastCall?.[0].x as number[];
  expect(x[1]! - x[0]!).toBeLessThan(10);
  expect(x).toEqual(sent.mock.lastCall?.[0].x);
});

test('a LineChart with a view of its own is told the window another zooms to and shows it only once its app sets it', async () => {
  const key = sync();
  const props = {
    data: rows(() => 0.5),
    width: 100,
    height: 100,
    ...look,
    zoom: true,
    sync: { key, view: true },
  };
  const sender = mount(h(LineChart<Row[]>, props));
  const layouts: Record<string, Layout> = {};
  const told = { echo: vi.fn(), keep: vi.fn() };
  const App = ({ echo }: { echo: boolean }) => {
    const [view, setView] = useState({ x: [2, 4] as [number, number] });
    const name = echo ? 'echo' : 'keep';
    return h(LineChart<Row[]>, {
      ...props,
      view,
      onLayout: l => (layouts[name] = l),
      onViewChange: v => {
        told[name](v);
        if (echo) setView(v);
      },
    });
  };
  mount(h(App, { echo: true }));
  mount(h(App, { echo: false }));
  wheel(sender.el, 50, 50, -300, { ctrlKey: true });
  await twoFrames();
  const x = told.echo.mock.lastCall?.[0].x as [number, number];
  expect(x[1] - x[0]).toBeLessThan(10);
  expect(told.keep.mock.lastCall?.[0].x).toEqual(x);
  const ends = (l: Layout, [lo, hi]: number[]) => [l.xPx!(lo!), l.xPx!(hi!)].map(Math.round);
  expect([ends(layouts.echo!, x), ends(layouts.keep!, [2, 4])]).toEqual([
    [0, 100],
    [0, 100],
  ]);
});

test('React re-exports sync', () => {
  expect(components.sync).toBe(sync);
});

test.each(DOORS)('a %s hands reach to onHover, rerendered and removed', (_, Plot) => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const node = (own: object) => h(Plot, { ...plotted, width: 100, marks: dot(), onHover, ...own });
  // The dot is at (50, 50).
  const r = mount(node({ reach: 40 }));
  const row = (y: number) => (point(r.el, 50, y), onHover.mock.lastCall?.[0]?.hit?.row);
  expect(row(81)).toBe(0);
  r.rerender(node({ reach: 10 }));
  expect(row(80)).toBeUndefined();
  r.rerender(node({}));
  expect([row(65), row(79)]).toEqual([0, undefined]);
});

test.each(DOORS)('a %s takes a11y() in use', (_, Plot) => {
  const p = mount(
    h(Plot, {
      width: 100,
      height: 100,
      marks: [dots({ x: [1], y: [1], r: [4], color: '#ff0000' })],
      use: [a11y({ mode: 'x', title: String, value: String })],
    }),
  );
  expect(group(p.el)).not.toBeNull();
});

test.each(DOORS)(
  'a %s rerendered with new inline a11y and table tips keeps its chart and zoom, and reads the new text',
  async (_, Plot) => {
    let made = 0;
    const count: Feature = () => (made++, { destroy() {} });
    const onViewChange = vi.fn();
    const marks = [line({ label: 'a', x: [0, 0.5, 1], y: [2, 3, 4], color: '#ff0000' })];
    const view = (p: string) => {
      const tip = { mode: 'x', title: (x: number) => `${p}${x}`, value: (y: number) => `${p}${y}` } as const;
      return h(Plot, {
        width: 100,
        height: 100,
        margin: ZERO,
        marks,
        use: [zoom(), count],
        onViewChange,
        a11y: tip,
        table: { tip, label: 'Rows' },
      });
    };
    const r = mount(view('p'));
    wheel(r.el, 50, 50, -300, { ctrlKey: true });
    await twoFrames();
    const zoomed = onViewChange.mock.calls.length;
    expect(zoomed).toBeGreaterThan(0);
    r.el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    r.rerender(view('q'));
    await twoFrames();
    expect([made, onViewChange.mock.calls.length]).toEqual([1, zoomed]);
    expect(r.el.querySelector('tbody td')!.textContent).toMatch(/^q/);
    r.el
      .querySelector('[role=group]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(said(r.el)).toEqual([expect.stringMatching(/^q/), expect.stringMatching(/^a: q/)]);
  },
);

test.each(DOORS)(
  'a %s rerendered with new data and a new inline tooltip writes the new text on the same chart',
  (_, Plot) => {
    const view = (p: string, last: number) =>
      h(Plot, {
        width: 100,
        height: 100,
        margin: ZERO,
        x: { domain: [0, 1], label: '' },
        y: { domain: [0, 10], label: '' },
        marks: [line({ label: 'a', x: [0, 0.5, 1], y: [2, 3, last], color: '#ff0000' })],
        tooltip: {
          mode: 'x',
          title: x => `${p}${x}`,
          value: y => `${p}${y}`,
          snap: x => Math.round(x * 2) / 2,
        },
      });
    const r = mount(view('p', 4));
    const canvas = canvasOf(r.el);
    hover(r.el, 99, 50);
    expect(tipLines(r.el)).toEqual(['p1', 'a: p4']);
    r.rerender(view('q', 5));
    expect(canvasOf(r.el)).toBe(canvas);
    expect(tipLines(r.el)).toEqual(['q1', 'a: q5']);
    hover(r.el, 50, 50);
    expect(tipLines(r.el)).toEqual(['q0.5', 'a: q3']);
  },
);

test('table reaches the chart as a LineChart prop', () => {
  const line = (on?: boolean) =>
    h(LineChart<Row[]>, { data: rows(() => 0.5), width: 100, height: 100, animate: false, table: on });
  const r = mount(line(true));
  expect(r.el.querySelector('button[aria-expanded]')).not.toBeNull();
  r.rerender(line());
  expect(r.el.querySelector('button[aria-expanded]')).toBeNull();
});

test('horizontal reaches the chart as a BarChart prop, and false stands the bars up again', () => {
  const data = [{ c: 'a', v: 3 }];
  const help = 'Up and down arrows step through the rows.';
  const bars = (horizontal?: boolean) =>
    h(BarChart<typeof data>, { data, x: 'c', y: 'v', width: 300, height: 200, animate: false, horizontal });
  const r = mount(bars(true));
  expect(r.el.textContent).toContain(help);
  r.rerender(bars(false));
  expect(r.el.textContent).not.toContain(help);
});

test('radius reaches BarChart and ComboChart, and leaving it out again gives the default corners', () => {
  const data = [
    { c: 'a', v: 3 },
    { c: 'b', v: 1 },
  ];
  const box = { data, x: 'c' as const, width: 100, height: 100, legend: false, ...look };
  for (const chart of [
    (radius?: number) => h(BarChart<typeof data>, { ...box, y: 'v', radius }),
    (radius?: number) => h(ComboChart<typeof data>, { ...box, bars: 'v', radius }),
  ]) {
    const plain = canvasOf(mount(chart()).el).toDataURL();
    const r = mount(chart(0));
    expect(canvasOf(r.el).toDataURL()).not.toBe(plain);
    r.rerender(chart());
    expect(canvasOf(r.el).toDataURL()).toBe(plain);
  }
});

test('LineChart and BarChart with no options draw the easy defaults, and the tooltip and a dot per line read the nearest row', () => {
  const { data, bars, box, one, two, bar, cases, draw } = easyDefaults();
  const nodes = [
    h(LineChart<typeof data>, { ...box, ...one }),
    h(LineChart<typeof data>, { ...box, ...two }),
    h(BarChart<typeof bars>, { ...box, ...bar }),
  ];
  for (const [i, [chart, spelled, offs]] of cases.entries()) {
    const want = draw(chart, spelled);
    expect(canvasOf(mount(nodes[i]!).el).toDataURL()).toBe(want);
    for (const off of offs) expect(draw(chart, { ...spelled, ...off }), JSON.stringify(off)).not.toBe(want);
  }
  const r = mount(h(LineChart<typeof data>, { ...box, ...two }));
  hover(r.el, 140, 100);
  expect(tipLines(r.el)[0]).toBe('1');
  expect(readDotsIn(r.el).map(([x]) => x)).toEqual([100, 100]);
});

test('text reaches the chart as a BarChart prop, true or a function', () => {
  const data = [{ c: 'a', v: 3 }];
  const bars = (text?: boolean | ((v: number) => string)) =>
    h(BarChart<typeof data>, {
      data,
      x: 'c',
      y: 'v',
      width: 300,
      height: 200,
      animate: false,
      legend: false,
      xAxis: false,
      yAxis: false,
      text,
    });
  const r = mount(bars(v => `n=${v}`));
  expect(r.el.textContent).toContain('n=3');
  r.rerender(bars(true));
  expect(r.el.textContent).toContain('3');
  expect(r.el.textContent).not.toContain('n=3');
  r.rerender(bars());
  expect(r.el.textContent).not.toContain('3');
});

test("an axis label reaches the chart, and false hides the title a series' label gives", () => {
  const data = [
    { x: 0, a: 1 },
    { x: 1, a: 2 },
  ];
  const chart = (yAxis?: { label: string | false }) =>
    h(LineChart<typeof data>, {
      data,
      x: 'x',
      y: { field: 'a', label: 'Apples' },
      width: 300,
      height: 200,
      animate: false,
      yAxis,
    });
  const r = mount(chart());
  expect(r.el.textContent).toContain('Apples');
  r.rerender(chart({ label: false }));
  expect(r.el.textContent).not.toContain('Apples');
  r.rerender(chart({ label: 'Up' }));
  expect(r.el.textContent).toContain('Up');
});

test('a LineChart follows the class dark on the root with no prop change', async () => {
  const r = mount(h(LineChart<Row[]>, { data: rows(() => 0.5), width: 100, height: 100 }));
  const ink = () => [...r.el.querySelectorAll('div')].find(d => d.ariaHidden === 'true')!.style.color;
  const probe = document.createElement('i');
  probe.style.color = dark.text;
  expect(ink()).not.toBe(probe.style.color);
  document.documentElement.classList.add('dark');
  onTestFinished(() => document.documentElement.classList.remove('dark'));
  await twoFrames();
  expect(ink()).toBe(probe.style.color);
});

test('bind(pieChart) draws its parts, redraws new data and follows a prop of its own', () => {
  const parts = (a: number, b: number) => [
    { page: 'one', visits: a },
    { page: 'two', visits: b },
  ];
  const props = {
    width: 100,
    height: 100,
    margin: ZERO,
    colors: ['#ff0000', '#0000ff'],
    legend: false,
    animate: false,
  };
  const pie = (data: ReturnType<typeof parts>, inner?: number) =>
    h(PieChart<ReturnType<typeof parts>>, { ...props, data, text: false, inner });
  const redAt = (el: HTMLElement) => [red(pixel(el, 60, 40)), red(pixel(el, 78, 78)), red(pixel(el, 30, 50))];
  const r = mount(pie(parts(1, 1)));
  expect(redAt(r.el)).toEqual([true, true, false]);
  const next = parts(1, 3);
  r.rerender(pie(next));
  expect(redAt(r.el)).toEqual([true, false, false]);
  r.rerender(pie(next, 0.6));
  expect(red(pixel(r.el, 60, 40))).toBe(false);
  expect(red(pixel(r.el, 78, 22))).toBe(true);
  r.rerender(
    h(PieChart<ReturnType<typeof parts>>, {
      ...props,
      data: next,
      text: false,
      inner: 0.6,
      center: { value: '4', caption: 'in all', color: '#0000ff', font: 'serif' },
    }),
  );
  const value = [...r.el.querySelectorAll('div')].find(d => d.textContent === '4')!;
  expect([value.style.color, value.style.fontFamily]).toEqual(['rgb(0, 0, 255)', 'serif']);
});

test('PieChart, FunnelChart and RadialBarChart take color, and a centre its total, and follow both', () => {
  const data = [
    { ink: '#ff0000', page: 'one', visits: 1000 },
    { ink: '#ff0000', page: 'two', visits: 500 },
  ];
  const props = { data, width: 300, height: 300, legend: false, animate: false, colors: '#0000ff' };
  const reds = (el: HTMLElement) => {
    const canvas = canvasOf(el);
    const { data: d } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return d.some((v, i) => i % 4 === 0 && v === 255 && !d[i + 1] && !d[i + 2] && d[i + 3] === 255);
  };
  for (const chart of [PieChart, FunnelChart, RadialBarChart] as const) {
    const r = mount(h(chart as typeof PieChart<typeof data>, { ...props, color: 'ink' }));
    expect(reds(r.el)).toBe(true);
    r.rerender(h(chart as typeof PieChart<typeof data>, { ...props, label: 'page' }));
    expect(reds(r.el)).toBe(false);
  }
  const pie = mount(
    h(PieChart<typeof data>, { ...props, color: 'ink', inner: 0.6, center: { caption: 'visits' } }),
  );
  expect(pie.el.textContent).toContain('1,500');
  pie.rerender(
    h(PieChart<typeof data>, {
      ...props,
      data: data.slice(1),
      color: 'ink',
      inner: 0.6,
      center: { caption: 'visits' },
    }),
  );
  expect(pie.el.textContent).not.toContain('1,500');
  expect(pie.el.textContent).toContain('500');
});

test('onClick reaches the chart only while given: the cursor over a point is a pointer with it, not without', () => {
  const props = { data: rows(() => 0.5), width: 100, height: 100, ...look };
  const r = mount(h(ScatterChart<Row[]>, { ...props, onClick: () => {} }));
  const cursorAt = () => hover(r.el, 50, 50).style.cursor;
  expect(cursorAt()).toBe('pointer');
  r.rerender(h(ScatterChart<Row[]>, props));
  expect(cursorAt()).toBe('');
});

test('width and height size the host and the chart; a height from style wins over the prop, from a class over the fallback', async () => {
  const data = rows(() => 0.5);
  const sized = mount(h(LineChart<Row[]>, { data, width: 400, height: 200 }));
  expect([sized.el.style.width, sized.el.style.height]).toEqual(['400px', '200px']);
  expect([canvasOf(sized.el).style.width, canvasOf(sized.el).style.height]).toEqual(['400px', '200px']);

  expect(heightOf(mount(h(LineChart<Row[]>, { data, style: { height: 400 } })).el)).toEqual([400, '400px']);
  expect(heightOf(mount(h(LineChart<Row[]>, { data, className: 'tall' })).el)).toEqual([450, '450px']);

  const both = mount(h(LineChart<Row[]>, { data, height: 200, style: { height: 400 } }));
  expect(heightOf(both.el)).toEqual([400, '400px']);
  both.rerender(h(LineChart<Row[]>, { data, height: 250, style: { height: 400 } }));
  await twoFrames();
  expect(heightOf(both.el)).toEqual([400, '400px']);
  both.rerender(h(LineChart<Row[]>, { data, height: 250, style: { height: 350 } }));
  await twoFrames();
  expect(heightOf(both.el)).toEqual([350, '350px']);
  both.rerender(h(LineChart<Row[]>, { data, height: 250 }));
  await twoFrames();
  expect(heightOf(both.el)).toEqual([250, '250px']);
});

test('a class height that beats the height prop sizes host and canvas alike, and the prop returns when it goes', async () => {
  const data = rows(() => 0.5);
  const r = mount(h(LineChart<Row[]>, { data, height: 200 }));
  expect(heightOf(r.el)).toEqual([200, '200px']);
  r.rerender(h(LineChart<Row[]>, { data, height: 200, className: 'over' }));
  await twoFrames();
  expect(heightOf(r.el)).toEqual([450, '450px']);
  r.rerender(h(LineChart<Row[]>, { data, height: 200 }));
  await twoFrames();
  expect(heightOf(r.el)).toEqual([200, '200px']);
  expect(heightOf(mount(h(LineChart<Row[]>, { data, height: 200, className: 'over' })).el)).toEqual([
    450,
    '450px',
  ]);
});

test('a parent resize alone that CSS passes to the host resizes the canvas on both axes', async () => {
  const sizeOf = (el: HTMLElement) => [
    el.clientWidth,
    el.clientHeight,
    canvasOf(el).style.width,
    canvasOf(el).style.height,
  ];
  const parent = host();
  parent.style.cssText = 'width: 500px; height: 300px';
  const r = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5), width: 400, height: 200, className: 'responsive' }),
    parent,
  );
  expect(sizeOf(r.el)).toEqual([400, 200, '400px', '200px']);
  parent.style.cssText = 'width: 250px; height: 100px';
  await twoFrames();
  expect(sizeOf(r.el)).toEqual([250, 100, '250px', '100px']);
});

test('with no height anywhere the host fills a parent that has one, else is 300 px, before the chart is created', () => {
  const parent = host();
  parent.style.height = '240px';
  const filled = mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), parent);
  expect(heightOf(filled.el)).toEqual([240, '240px']);

  const bare = mount(h(LineChart<Row[]>, { data: rows(() => 0.5), ...look }));
  expect(heightOf(bare.el)).toEqual([300, '300px']);
  expect(red(pixel(bare.el, 50, 150))).toBe(true);
  expect(heightOf(mount(h(LineChart<Row[]>, { data: rows(() => 0.5), className: 'padded' })).el)).toEqual([
    332,
    '300px',
  ]);

  const { mount: chart, calls } = fake<Props>();
  const sized = host();
  sized.style.height = '240px';
  mount(h(bind(chart), {}), sized);
  mount(h(bind(chart), {}));
  expect(calls.create.map(c => c.height)).toEqual([240, 300]);
});

test('a host mounted under a hidden parent fills that parent once shown', async () => {
  const parent = host();
  parent.style.cssText = 'height: 240px; display: none';
  const onLayout = vi.fn();
  const r = mount(h(LineChart<Row[]>, { data: rows(() => 0.5), onLayout }), parent);
  parent.style.display = '';
  await settle();
  expect(heightOf(r.el)).toEqual([240, '240px']);
  expect(onLayout.mock.lastCall![0]).toMatchObject({ height: 240 });
});

test('the fallback gives way to a class or id added later, comes back when the id goes and when the height prop goes', async () => {
  const data = rows(() => 0.5);
  const r = mount(h(LineChart<Row[]>, { data }));
  expect(heightOf(r.el)).toEqual([300, '300px']);
  r.rerender(h(LineChart<Row[]>, { data, className: 'tall' }));
  await twoFrames();
  expect(heightOf(r.el)).toEqual([450, '450px']);

  const byId = mount(h(LineChart<Row[]>, { data }));
  byId.rerender(h(LineChart<Row[]>, { data, id: 'detail' }));
  await twoFrames();
  expect(heightOf(byId.el)).toEqual([450, '450px']);
  byId.rerender(h(LineChart<Row[]>, { data }));
  await twoFrames();
  expect(heightOf(byId.el)).toEqual([300, '300px']);

  const prop = mount(h(LineChart<Row[]>, { data, height: 200 }));
  expect(heightOf(prop.el)).toEqual([200, '200px']);
  prop.rerender(h(LineChart<Row[]>, { data }));
  await twoFrames();
  expect(heightOf(prop.el)).toEqual([300, '300px']);
});

test('the fallback gives way to a height a media query gives later with no prop change, and comes back when it goes', async () => {
  const later = document.head.appendChild(document.createElement('style'));
  const r = mount(h(LineChart<Row[]>, { data: rows(() => 0.5), className: 'later' }));
  expect(heightOf(r.el)).toEqual([300, '300px']);
  later.textContent = '@media (min-width: 0px) { .later { height: 450px } }';
  await twoFrames();
  expect(heightOf(r.el)).toEqual([450, '450px']);
  later.remove();
  await twoFrames();
  expect(heightOf(r.el)).toEqual([300, '300px']);
});

test('a host in a shadow root, or mounted detached and attached later to the page or a shadow root, falls back to 300 px', async () => {
  const shadow = () => host().attachShadow({ mode: 'open' });
  const inShadow = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5) }),
    shadow().appendChild(document.createElement('div')),
  );
  expect(heightOf(inShadow.el)).toEqual([300, '300px']);
  const containers = [document.createElement('div'), document.createElement('div')];
  const detached = containers.map(c => mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), c));
  expect(detached.map(d => canvases(d.el))).toEqual([1, 1]);
  document.body.append(containers[0]!);
  shadow().append(containers[1]!);
  await twoFrames();
  for (const d of detached) expect(heightOf(d.el)).toEqual([300, '300px']);
});

const LAYERED = 'style[data-swiftplot-fallback-layer]';

test("a chart in a portal to another window's document mounts there and falls back through that window", async () => {
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const { view, doc, el } = await other();
  const styles = document.querySelectorAll(LAYERED).length;
  const [ourStyle, theirStyle] = [vi.spyOn(view, 'getComputedStyle'), vi.spyOn(window, 'getComputedStyle')];
  const ourWatch = vi.spyOn(view.MutationObserver.prototype, 'observe');
  const theirWatch = vi.spyOn(window.MutationObserver.prototype, 'observe');
  const r = render(createPortal(h(LineChart<Row[]>, { data: rows(() => 0.5) }), el));
  const chart = el.firstElementChild as HTMLElement;
  expect([chart.ownerDocument, canvases(chart)]).toEqual([doc, 1]);
  expect(heightOf(chart)).toEqual([100, '100px']);
  expect(doc.head.querySelectorAll(LAYERED)).toHaveLength(1);
  expect([callsWith(ourStyle, chart) > 0, callsWith(theirStyle, chart)]).toEqual([true, 0]);
  expect([callsWith(ourWatch, doc.head) > 0, callsWith(theirWatch, doc.head)]).toEqual([true, 0]);
  r.unmount();
  expect([el.children.length, r.container.children.length]).toEqual([0, 0]);
  expect(document.querySelectorAll(LAYERED)).toHaveLength(styles);
});

test('a detached host in this window and one in another each fall back once attached, through an observer of its own window', async () => {
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const { view, doc } = await other();
  const ours = vi.spyOn(view.ResizeObserver.prototype, 'observe');
  const theirs = vi.spyOn(window.ResizeObserver.prototype, 'observe');
  const Chart = bind(fake<Props>().mount);
  const [here, there] = [document.createElement('div'), doc.createElement('div')];
  const [a, b] = [mount(h(Chart), here).el, mount(h(Chart), there).el];
  expect([callsWith(theirs, a), callsWith(ours, a), callsWith(ours, b), callsWith(theirs, b)]).toEqual([
    1, 0, 1, 0,
  ]);
  document.body.append(here);
  doc.body.append(there);
  await twoFrames();
  expect([a.clientHeight, b.clientHeight]).toEqual([300, 300]);
  here.remove();
});

const TAILWIND = '@layer theme, base, components, utilities;';
const UTILITY = ' @layer utilities { .layered { height: 450px } }';

test('the fallback gives way to a height from a cascade layer the app declared before the first chart, as Tailwind does', async () => {
  const root = host().attachShadow({ mode: 'open' });
  const app = root.appendChild(document.createElement('style'));
  app.textContent = TAILWIND;
  const r = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5), className: 'layered' }),
    root.appendChild(document.createElement('div')),
  );
  expect(heightOf(r.el)).toEqual([300, '300px']);
  app.textContent = TAILWIND + UTILITY;
  await twoFrames();
  expect(heightOf(r.el)).toEqual([450, '450px']);
});

test('the fallback gives way to a layered height from a sheet put first after the chart mounted', async () => {
  const root = host().attachShadow({ mode: 'open' });
  const r = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5), className: 'layered' }),
    root.appendChild(document.createElement('div')),
  );
  expect(heightOf(r.el)).toEqual([300, '300px']);
  root.prepend(Object.assign(document.createElement('style'), { textContent: TAILWIND + UTILITY }));
  await twoFrames();
  expect(heightOf(r.el)).toEqual([450, '450px']);
});

test('two copies of the wrapper share one fallback style and a script keeping its own sheet first does not spin', async () => {
  const copy = '../src/bind.js?copy';
  const other = ((await import(/* @vite-ignore */ copy)) as typeof import('../src/bind.js')).bind;
  expect(other).not.toBe(bind);
  const root = host().attachShadow({ mode: 'open' });
  const a = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5) }),
    root.appendChild(document.createElement('div')),
  );
  const b = mount(h(other(fake<Props>().mount)), root.appendChild(document.createElement('div')));
  expect(root.querySelectorAll('style[data-swiftplot-fallback-layer]')).toHaveLength(1);
  expect(root.firstChild).toBe(root.querySelector('style[data-swiftplot-fallback-layer]'));
  expect([a.el.clientHeight, b.el.clientHeight]).toEqual([300, 300]);
  const rival = document.createElement('style');
  new MutationObserver(() => root.firstChild !== rival && root.prepend(rival)).observe(root, {
    childList: true,
  });
  root.prepend(rival);
  await twoFrames();
  expect(root.firstChild).toBe(rival);
});

const nonced = (doc: Document, tag: string, nonce: string, attrs: Record<string, string> = {}) => {
  const e = doc.head.appendChild(doc.createElement(tag));
  for (const [k, v] of Object.entries({ ...attrs, nonce })) e.setAttribute(k, v);
};
const layered = (root: ParentNode) => root.querySelector<HTMLStyleElement>(LAYERED);

test('the fallback style holds the rule of the shipped styles.css, which both wrappers ship alike', () => {
  const root = host().attachShadow({ mode: 'open' });
  mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), root.appendChild(document.createElement('div')));
  expect(layered(root)!.textContent).toBe(shipped);
  expect(siblingShipped).toBe(shipped);
});

test("the fallback style takes the nonce of the first nonced style or stylesheet link, never a script's", async () => {
  const styled = await other();
  nonced(styled.doc, 'script', 'script');
  nonced(styled.doc, 'link', 'icon', { rel: 'icon' });
  nonced(styled.doc, 'style', 'style');
  nonced(styled.doc, 'link', 'link', { rel: 'stylesheet', href: 'data:text/css,' });
  mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), styled.el);
  const shadow = styled.doc.body.appendChild(styled.doc.createElement('div')).attachShadow({ mode: 'open' });
  mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), shadow.appendChild(styled.doc.createElement('div')));
  const linked = await other();
  nonced(linked.doc, 'link', 'link', { rel: 'stylesheet', href: 'data:text/css,' });
  nonced(linked.doc, 'style', 'style');
  mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), linked.el);
  const scripted = await other();
  nonced(scripted.doc, 'script', 'script');
  mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), scripted.el);
  expect([styled.doc.head, shadow, linked.doc.head, scripted.doc.head].map(r => layered(r)?.nonce)).toEqual([
    'style',
    'style',
    'link',
    '',
  ]);
});

test('with the shipped styles.css in its root a fresh host falls back on its first mount and adds no element', async () => {
  const root = host().attachShadow({ mode: 'open' });
  root.appendChild(document.createElement('style')).textContent = `${shipped}\ndiv { counter-reset: figure }`;
  const r = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5) }),
    root.appendChild(document.createElement('div')),
  );
  expect(heightOf(r.el)).toEqual([300, '300px']);
  expect(root.querySelectorAll('style')).toHaveLength(1);
  const { doc, el } = await other();
  doc.head.appendChild(doc.createElement('style')).textContent = shipped;
  const filled = mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), el);
  expect(filled.el.clientHeight).toBe(100);
  expect(layered(doc)).toBeNull();
});

test('the shipped styles.css in the document does not reach a shadow root, whose chart still adds its element', async () => {
  const { doc } = await other();
  doc.head.appendChild(doc.createElement('style')).textContent = shipped;
  const [bare, own] = [0, 1].map(() =>
    doc.body.appendChild(doc.createElement('div')).attachShadow({ mode: 'open' }),
  );
  own!.appendChild(doc.createElement('style')).textContent = shipped;
  const charts = [bare!, own!].map(
    root =>
      mount(h(LineChart<Row[]>, { data: rows(() => 0.5) }), root.appendChild(doc.createElement('div'))).el
        .clientHeight,
  );
  expect(charts).toEqual([300, 300]);
  expect([layered(doc), layered(own!), bare!.firstChild]).toEqual([null, null, layered(bare!)]);
});

test('a chart given a height by CSS inserts no fallback style', () => {
  const root = host().attachShadow({ mode: 'open' });
  root.appendChild(document.createElement('style')).textContent = '.sized { height: 200px }';
  const r = mount(
    h(LineChart<Row[]>, { data: rows(() => 0.5), className: 'sized' }),
    root.appendChild(document.createElement('div')),
  );
  expect(heightOf(r.el)).toEqual([200, '200px']);
  expect(root.querySelectorAll('style')).toHaveLength(1);
});

const unguessable = (): Row[] => [{ name: 'a' }, { name: 'b' }] as unknown as Row[];
const canvases = (el: Element) => el.querySelectorAll('canvas').length;

class Boundary extends Component<{ children: ReactNode }, { error?: unknown }> {
  override state: { error?: unknown } = {};
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override render() {
    return this.state.error ? h('p', null, 'failed') : this.props.children;
  }
}

test('an update that throws goes to onError, the previous chart stays drawn, and the next good props draw', () => {
  const onError = vi.fn();
  const props = { width: 100, height: 100, onError, ...look };
  const r = mount(h(LineChart<Row[]>, { data: rows(() => 0.5), ...props }));
  r.rerender(h(LineChart<Row[]>, { data: unguessable(), ...props }));
  expect(onError).toHaveBeenCalledOnce();
  expect(onError.mock.calls[0]![0]).toBeInstanceOf(Error);
  expect(red(pixel(r.el, 50, 50))).toBe(true);
  r.rerender(h(LineChart<Row[]>, { data: rows(() => 0.25), ...props }));
  expect(red(pixel(r.el, 50, 75))).toBe(true);
});

test('with no onError the nearest error boundary catches the error and no chart root is left', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const r = mount(h(Boundary, null, h(LineChart<Row[]>, { data: rows(() => 0.5) })));
  expect(canvases(r.container)).toBe(1);
  r.rerender(h(Boundary, null, h(LineChart<Row[]>, { data: unguessable() })));
  expect(r.container.innerHTML).toBe('<p>failed</p>');
  errors.mockRestore();
});

test('a failure already reported to onError reaches the boundary once onError is removed', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const onError = vi.fn();
  const data = unguessable();
  const x = (r: Row) => r.x;
  const r = mount(h(Boundary, null, h(LineChart<Row[]>, { data, x, onError })));
  expect(onError).toHaveBeenCalledOnce();
  r.rerender(h(Boundary, null, h(LineChart<Row[]>, { data, x })));
  expect(r.container.innerHTML).toBe('<p>failed</p>');
  errors.mockRestore();
});

test('a first mount that throws goes to onError with an empty host, and the next prop change creates the chart', () => {
  const onError = vi.fn();
  const r = mount(h(LineChart<Row[]>, { data: unguessable(), onError }));
  expect(onError).toHaveBeenCalledOnce();
  expect(r.el.children).toHaveLength(0);
  r.rerender(h(LineChart<Row[]>, { data: rows(() => 0.5), onError }));
  expect(canvases(r.el)).toBe(1);
});

test('onError is called once per failed attempt, not on later renders with the same props', () => {
  const onError = vi.fn();
  const data = unguessable();
  const r = mount(h(LineChart<Row[]>, { data, onError }));
  r.rerender(h(LineChart<Row[]>, { data, onError }));
  r.rerender(h(LineChart<Row[]>, { data, onError: (e: unknown) => onError(e) }));
  expect(onError).toHaveBeenCalledOnce();
  r.rerender(h(LineChart<Row[]>, { data: [...unguessable(), ...unguessable()], onError }));
  expect(onError).toHaveBeenCalledTimes(2);
});

test('no loop: inline props and an onError that sets state report a failure once; other fields report again', () => {
  const onError = vi.fn();
  const data = [{ x: 1, c: 1 }] as unknown as Row[];
  let renders = 0;
  function App({ y }: { y: string[] }) {
    const [, setFailures] = useState(0);
    renders++;
    return h(LineChart<Row[]>, {
      data,
      x: (r: Row) => r.x,
      y: [...y] as never,
      xAxis: { format: (v: unknown) => String(v) },
      onClick: () => {},
      onError: (e: unknown) => {
        onError(e);
        setFailures(n => n + 1);
      },
    });
  }
  const r = mount(h(App, { y: ['a', 'b'] }));
  expect(onError).toHaveBeenCalledOnce();
  const settled = renders;
  r.rerender(h(App, { y: ['a', 'b'] }));
  expect(onError).toHaveBeenCalledOnce();
  expect(renders - settled).toBeLessThanOrEqual(2);
  r.rerender(h(App, { y: ['d', 'e'] }));
  expect(onError).toHaveBeenCalledTimes(2);
});

test('no loop: data and typed arrays rebuilt from the same rows on every render report once; new rows report again', () => {
  const onError = vi.fn();
  const Chart = bind<Props & { column?: Float64Array }>(() => {
    throw new Error('bad');
  });
  let renders = 0;
  function App({ source }: { source: object[] }) {
    const [, setFailures] = useState(0);
    renders++;
    return h(Chart, {
      data: source.filter(() => true),
      column: new Float64Array([1, 2]),
      onError: (e: unknown) => {
        onError(e);
        setFailures(n => n + 1);
      },
    });
  }
  const source = [{ x: 1 }];
  const r = mount(h(App, { source }));
  expect(onError).toHaveBeenCalledOnce();
  const settled = renders;
  r.rerender(h(App, { source }));
  expect(onError).toHaveBeenCalledOnce();
  expect(renders - settled).toBeLessThanOrEqual(2);
  r.rerender(h(App, { source: [{ x: 1 }, { x: 2 }] }));
  expect(onError).toHaveBeenCalledTimes(2);
});

/** A column the core reads by its length, not an array or a typed array. */
class Column {
  length: number;
  constructor(length: number) {
    this.length = length;
  }
}

/** Renders data(n) into a chart that always throws, with an onError that sets state. */
function reportsOf(data: (n: number) => unknown) {
  const onError = vi.fn();
  const Chart = bind<Props>(() => {
    throw new Error('bad');
  });
  let renders = 0;
  function App({ n }: { n: number }) {
    const [, setFailures] = useState(0);
    renders++;
    return h(Chart, {
      data: data(n),
      onError: (e: unknown) => {
        onError(e);
        setFailures(f => f + 1);
      },
    });
  }
  const r = mount(h(App, { n: 2 }));
  const settled = renders;
  r.rerender(h(App, { n: 2 }));
  const calls = [onError.mock.calls.length, renders - settled <= 2];
  r.rerender(h(App, { n: 1 }));
  return [...calls, onError.mock.calls.length];
}

test('no loop: an object of columns, copied rows and pairs rebuilt on every render report once; a new length reports again', () => {
  const xs = [1, 2];
  expect(reportsOf(n => ({ x: xs.slice(0, n), y: xs.slice(0, n) }))).toEqual([1, true, 2]);
  expect(reportsOf(n => xs.slice(0, n).map(x => ({ x })))).toEqual([1, true, 2]);
  expect(reportsOf(n => xs.slice(0, n).map(x => [x, x]))).toEqual([1, true, 2]);
  expect(reportsOf(n => ({ x: new Column(n) }))).toEqual([1, true, 2]);
});

test('a replaced accessor that throws another error is reported again; one that throws the same error is not', () => {
  const onError = vi.fn();
  const data = rows(() => 0.5);
  const thrower = (message: string) => () => {
    throw new Error(message);
  };
  const r = mount(h(LineChart<Row[]>, { data: data.filter(() => true), y: thrower('first'), onError }));
  r.rerender(h(LineChart<Row[]>, { data: data.filter(() => true), y: thrower('first'), onError }));
  expect(onError).toHaveBeenCalledOnce();
  r.rerender(h(LineChart<Row[]>, { data: data.filter(() => true), y: thrower('second'), onError }));
  expect(onError).toHaveBeenCalledTimes(2);
  expect(String(onError.mock.calls[1]![0])).toContain('second');
});

test('replacing a throwing accessor or formatter alone recovers the chart', () => {
  const onError = vi.fn();
  const data = rows(() => 0.5);
  const props = { data, width: 100, height: 100, onError, ...look };
  const bad = () => {
    throw new Error('bad');
  };
  const byY = mount(h(LineChart<Row[]>, { ...props, y: bad }));
  expect(onError).toHaveBeenCalledTimes(1);
  byY.rerender(h(LineChart<Row[]>, { ...props, y: (r: Row) => r.a }));
  expect(red(pixel(byY.el, 50, 50))).toBe(true);

  const byFormat = mount(h(LineChart<Row[]>, { ...props, xAxis: { format: bad } }));
  expect(onError).toHaveBeenCalledTimes(2);
  byFormat.rerender(h(LineChart<Row[]>, { ...props, xAxis: { format: String } }));
  expect(red(pixel(byFormat.el, 50, 50))).toBe(true);
});

test('after a failure a render that changes only a callback makes no attempt and sends the callback alone', () => {
  const { chart, calls } = failingOnB<Props>();
  const Chart = bind(chart);
  const onError = vi.fn();
  const r = mount(h(Chart, { label: 'A', onError }));
  r.rerender(h(Chart, { label: 'B', onError }));
  expect([calls.update.length, onError.mock.calls.length]).toEqual([1, 1]);
  const onClick = () => {};
  r.rerender(h(Chart, { label: 'B', onError, onClick }));
  r.rerender(h(Chart, { label: 'B', onError, onClick }));
  expect(calls.update).toStrictEqual([{ label: 'B' }, { onClick }]);
});

test('a callback replaced in an update that fails reaches the last good chart', () => {
  const { chart, calls } = failingOnB<Props>();
  const Chart = bind(chart);
  const onError = vi.fn();
  const onClick = () => {};
  const r = mount(h(Chart, { label: 'A', onError, onClick: () => {} }));
  r.rerender(h(Chart, { label: 'B', onError, onClick }));
  expect(calls.update).toStrictEqual([{ label: 'B', onClick }, { onClick }]);
});

test('going back to the last drawn props after a failed update sends one empty update so the chart is restored, resized or not', () => {
  const { chart, calls } = failingOnB<Props>();
  const Chart = bind(chart);
  const onError = vi.fn();
  const r = mount(h(Chart, { label: 'A', width: 100, onError }));
  r.rerender(h(Chart, { label: 'B', width: 100, onError }));
  r.rerender(h(Chart, { label: 'A', width: 200, onError }));
  expect(calls.update).toStrictEqual([{ label: 'B' }, {}]);
  expect(onError).toHaveBeenCalledOnce();
});

const clicked = () => {};
test.each([
  ['a first mount', [{ label: 'A', width: 100 }], []],
  [
    'an unchanged rerender',
    [
      { label: 'A', width: 100 },
      { label: 'A', width: 100 },
    ],
    [],
  ],
  [
    'a resize alone',
    [
      { label: 'A', width: 100 },
      { label: 'A', width: 200 },
    ],
    [{}],
  ],
  [
    'a height resize alone',
    [
      { label: 'A', height: 100 },
      { label: 'A', height: 50 },
    ],
    [{}],
  ],
  [
    'a prop update',
    [
      { label: 'A', width: 100 },
      { label: 'C', width: 100 },
    ],
    [{ label: 'C' }],
  ],
  [
    'a prop update with a resize',
    [
      { label: 'A', width: 100 },
      { label: 'C', width: 200 },
    ],
    [{ label: 'C' }, {}],
  ],
  [
    'a failing prop update with a resize',
    [
      { label: 'A', width: 100 },
      { label: 'B', width: 200 },
    ],
    [{ label: 'B' }, {}],
  ],
  [
    'a callback alone with a resize',
    [
      { label: 'A', width: 100 },
      { label: 'A', width: 200, onClick: clicked },
    ],
    [{ onClick: clicked }, {}],
  ],
  [
    'a held render with a resize',
    [
      { label: 'A', width: 100 },
      { label: 'B', width: 100 },
      { label: 'B', width: 200, onClick: clicked },
    ],
    [{ label: 'B' }, { onClick: clicked }, {}],
  ],
  [
    'a return to the last good props',
    [
      { label: 'A', width: 100 },
      { label: 'B', width: 100 },
      { label: 'A', width: 100 },
    ],
    [{ label: 'B' }, {}],
  ],
  [
    'a return to the last good props with a resize',
    [
      { label: 'A', height: 100 },
      { label: 'B', height: 100 },
      { label: 'A', height: 50 },
    ],
    [{ label: 'B' }, {}],
  ],
] as const)('%s sends an empty update at most once', (_, renders, updates) => {
  const { chart, calls } = failingOnB<Props>();
  const Chart = bind(chart);
  const onError = vi.fn();
  const r = mount(h(Chart, { ...renders[0], onError }));
  for (const props of renders.slice(1)) r.rerender(h(Chart, { ...props, onError }));
  expect(calls.update).toStrictEqual(updates);
});

test('a return to the last good props with a resize whose empty update throws is tried once and goes to onError', () => {
  const { chart, calls } = failingOnB<Props>();
  const sized = new Error('size');
  const Chart = bind((el: HTMLElement, props: Props) => {
    const c = chart(el, props);
    return {
      ...c,
      update(partial: Partial<Props>) {
        c.update(partial);
        if (!Object.keys(partial).length) throw sized;
      },
    };
  });
  const onError = vi.fn();
  const r = mount(h(Chart, { label: 'A', width: 100, onError }));
  r.rerender(h(Chart, { label: 'B', width: 100, onError }));
  r.rerender(h(Chart, { label: 'A', width: 200, onError }));
  r.rerender(h(Chart, { label: 'A', width: 200, onError }));
  expect(calls.update).toStrictEqual([{ label: 'B' }, {}]);
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual(['B', 'size']);
});

test('bad B, good A, bad B reports both failures', () => {
  const { chart } = failingOnB<Props>();
  const Chart = bind(chart);
  const onError = vi.fn();
  const r = mount(h(Chart, { label: 'A', onError }));
  r.rerender(h(Chart, { label: 'B', onError }));
  r.rerender(h(Chart, { label: 'A', onError }));
  r.rerender(h(Chart, { label: 'B', onError }));
  expect(onError).toHaveBeenCalledTimes(2);
});

test('a resize whose update throws is tried once and goes to onError, after a failed prop update too', () => {
  const { chart, calls } = failingOnB<Props>();
  const sized = new Error('size');
  const Chart = bind((el: HTMLElement, props: Props) => {
    const c = chart(el, props);
    return {
      ...c,
      update(partial: Partial<Props>) {
        c.update(partial);
        if (!Object.keys(partial).length) throw sized;
      },
    };
  });
  const onError = vi.fn();
  const r = mount(h(Chart, { label: 'a', width: 100, onError }));
  r.rerender(h(Chart, { label: 'b', width: 200, onError }));
  r.rerender(h(Chart, { label: 'b', width: 200, onError }));
  expect(calls.update).toStrictEqual([{ label: 'b' }, {}]);
  expect(onError.mock.calls).toStrictEqual([[sized]]);
  r.rerender(h(Chart, { label: 'B', width: 300, onError }));
  expect(calls.update).toStrictEqual([{ label: 'b' }, {}, { label: 'B' }, {}]);
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual(['size', 'B', 'size']);
});

test('under StrictMode a failing first mount calls onError once', () => {
  const onError = vi.fn();
  mount(h(StrictMode, null, h(LineChart<Row[]>, { data: unguessable(), onError })));
  expect(onError).toHaveBeenCalledOnce();
});

test('the error key never walks data: rows with a cycle or a throwing getter are reported, not thrown', () => {
  const onError = vi.fn();
  const cyclic = () => {
    const row: Record<string, unknown> = { name: 'a' };
    row.self = row;
    const data: unknown[] = [row, row];
    data.push(data);
    return data as Row[];
  };
  const throwing = {
    get a(): number {
      throw new Error('getter');
    },
  } as unknown as Row;
  const r = mount(h(LineChart<Row[]>, { data: cyclic(), onError }));
  r.rerender(h(LineChart<Row[]>, { data: cyclic(), onError }));
  r.rerender(h(LineChart<Row[]>, { data: [throwing], onError }));
  r.rerender(h(LineChart<Row[]>, { data: [throwing], onError }));
  expect(onError).toHaveBeenCalledTimes(2);
});

test('a throwing getter in a non-data prop reaches onError as the original error', () => {
  const onError = vi.fn();
  const error = new Error('format');
  const xAxis = {
    get format(): (v: unknown) => string {
      throw error;
    },
  };
  mount(h(LineChart<Row[]>, { data: rows(() => 0.5), xAxis, onError }));
  expect(onError).toHaveBeenCalledExactlyOnceWith(error);
});

test('Plot draws a pie and its legend; new, equal mark objects send the core nothing', () => {
  let made = 0;
  const letGo = vi.fn();
  const counted: Feature = () => (made++, { letGo, destroy() {} });
  const slices = (values: number[]) =>
    arcs({ values, colors: ['#ff0000', '#0000ff'], labels: ['one', 'two'] });
  const pie = (mark: ReturnType<typeof slices>) =>
    h(Plot, {
      width: 100,
      height: 124,
      defaults: false,
      margin: ZERO,
      frame: 'polar',
      marks: [mark],
      use: [legend(), counted],
    });
  const r = mount(pie(slices([1, 1])));
  expect(r.el.textContent).toBe('onetwo');
  const middle = (canvasOf(r.el).height / devicePixelRatio + 24) / 2;
  expect(red(pixel(r.el, 70, middle))).toBe(true);
  expect(red(pixel(r.el, 30, middle))).toBe(false);

  const same = slices([1, 1]);
  const prepared = vi.spyOn(same, 'prepare');
  r.rerender(pie(same));
  expect(prepared).not.toHaveBeenCalled();
  expect(letGo).not.toHaveBeenCalled();
  const other = slices([1, 3]);
  const changed = vi.spyOn(other, 'prepare');
  r.rerender(pie(other));
  expect(changed).toHaveBeenCalled();
  expect(letGo).toHaveBeenCalled();
  expect(made).toBe(1);
});

test('server markup is one sized, empty div that hydrates without a warning and then draws', () => {
  const data = rows(() => 0.5);
  const cases = [
    {
      node: h(LineChart<Row[]>, { data, width: 400, height: 200 }),
      html: '<div style="width:400px;height:200px"></div>',
      height: 200,
    },
    { node: h(LineChart<Row[]>, { data }), html: '<div></div>', height: 300 },
  ];
  const errors = vi.spyOn(console, 'error');
  const warnings = vi.spyOn(console, 'warn');
  onTestFinished(() => {
    errors.mockRestore();
    warnings.mockRestore();
  });
  const onRecoverableError = vi.fn();
  for (const { node, html, height } of cases) {
    expect(renderToString(node)).toBe(html);
    const container = host();
    container.innerHTML = html;
    const served = container.firstElementChild;
    let root!: Root;
    act(() => void (root = hydrateRoot(container, node, { onRecoverableError })));
    mounted.push(() => act(() => root.unmount()));
    expect(container.firstElementChild).toBe(served);
    expect(canvasOf(served as HTMLElement)).not.toBeNull();
    expect(served!.clientHeight).toBe(height);
  }
  expect([serverErrors(errors), warnings.mock.calls, onRecoverableError.mock.calls]).toEqual([[], [], []]);
});

const dot = () => [dots({ x: [5], y: [0.5], r: [4], color: '#ff0000' })];
const span = (hi: number) => ({ label: '', domain: [0, hi] as [number, number] });
const axes = { x: span(10), y: span(1) };
const plotted = { width: 200, height: 100, margin: ZERO, ...axes };
const marked = (layout: Layout, hover: Hover | null) =>
  h(
    Fragment,
    null,
    h('b', { style: { position: 'absolute', left: layout.xPx!(5), top: layout.yPx!(0.5) } }),
    hover?.hit && h('i', { style: { position: 'absolute', left: hover.hit.px, top: hover.hit.py } }),
    hover && h('u', null, JSON.stringify([hover.px, hover.py, !!hover.hit])),
  );
const spot = (el: Element, tag: string) => {
  const e = el.querySelector<HTMLElement>(tag);
  return e && [parseFloat(e.style.left), parseFloat(e.style.top)];
};
const near = (got: number[] | null, want: number[]) => {
  expect(got).toHaveLength(2);
  want.forEach((v, i) => expect(got![i]).toBeCloseTo(v, 1));
};
const settle = () => act(twoFrames);
const point = (el: HTMLElement, x: number, y: number) => act(() => void hover(el, x, y));
const leave = (el: HTMLElement) =>
  act(() => void el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave')));

test('children render inside the overlay of a Plot and follow a resize and a zoom', async () => {
  const marks = dot();
  const use = [zoom()];
  const node = (width: number) => h(Plot, { ...plotted, width, marks, use, children: marked });
  const r = mount(node(200));
  const marker = r.el.querySelector('b')!;
  const overlay = marker.parentElement!;
  expect(overlay.parentElement).toBe(r.el.firstElementChild);
  expect(overlay.style.pointerEvents).toBe('none');
  near(spot(r.el, 'b'), [100, 50]);
  r.rerender(node(400));
  await settle();
  near(spot(r.el, 'b'), [200, 50]);
  await act(async () => {
    wheel(r.el, 0, 50, -100, { ctrlKey: true });
    await twoFrames();
  });
  expect(spot(r.el, 'b')![0]).toBeGreaterThan(210);
  expect(r.el.querySelector('b')).toBe(marker);
});

test('a marker moves in the frame in which a zoom moves its dot', async () => {
  const r = mount(h(Plot, { ...plotted, marks: dot(), use: [zoom()], children: marked }));
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
  try {
    wheel(r.el, 0, 50, -100, { ctrlKey: true });
    await nextFrame();
    expect(spot(r.el, 'b')![0]).toBeGreaterThan(110);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('a hovered dot shows the overlay tooltip at its anchor until the pointer leaves; a line with hit: false hovers with none', () => {
  const plotNode = mount(h(Plot, { ...plotted, marks: dot(), children: marked }));
  const scatter = mount(
    h(ScatterChart<Row[]>, { data: rows(() => 0.5), width: 200, height: 100, ...look, children: marked }),
  );
  for (const { el } of [plotNode, scatter]) {
    near(spot(el, 'b'), [100, 50]);
    point(el, 103, 52);
    near(spot(el, 'i'), [100, 50]);
    expect(el.querySelector('u')!.textContent).toBe('[103,52,true]');
    leave(el);
    expect([spot(el, 'i'), spot(el, 'u')]).toEqual([null, null]);
  }
  const line = mount(
    h(LineChart<Row[]>, {
      data: rows(() => 0.5),
      hit: false,
      width: 200,
      height: 100,
      ...look,
      children: marked,
    }),
  );
  point(line.el, 103, 52);
  expect(line.el.querySelector('u')!.textContent).toBe('[103,52,false]');
});

test('a LineChart and a ComboChart give children the row of their line under the pointer, unless hit is false', () => {
  const props = { data: rows(() => 0.5), width: 200, height: 100, ...look, children: marked };
  const line = (hit?: boolean) => h(LineChart<Row[]>, { ...props, hit });
  const combo = (hit?: boolean) => h(ComboChart<Row[]>, { ...props, x: 'x', lines: 'a', hit });
  for (const chart of [line, combo]) {
    const r = mount(chart());
    const told = () => (point(r.el, 103, 52), r.el.querySelector('u')!.textContent);
    expect(told()).toBe('[103,52,true]');
    r.rerender(chart(false));
    expect(told()).toBe('[103,52,false]');
    r.rerender(chart());
    expect(told()).toBe('[103,52,true]');
  }
});

test('a LineChart and a ComboChart report the row of their line to onHover, onClick and a nearest tooltip, with no hit given', () => {
  const data = [{ x: Number.NaN, a: 0.5 }, ...rows(x => x / 10)];
  const props = { data, width: 200, height: 100, ...look };
  const combined = { ...props, x: 'x', lines: 'a' } as const;
  const text = (_: string, x: number, y: number) => `${x} ${y}`;
  for (const own of [{}, { hit: false }]) {
    const { onHover, onClick } = spies();
    const told = { ...own, onHover, onClick };
    for (const [chart, spec] of [
      [h(LineChart<Row[]>, { ...props, ...told }), lineChart.spec({ ...props, ...own, tooltip: false })],
      [
        h(ComboChart<Row[]>, { ...combined, ...told }),
        comboChart.spec({ ...combined, ...own, tooltip: false }),
      ],
    ] as const) {
      const { el } = mount(chart);
      for (const spy of [onHover, onClick]) spy.mockClear();
      point(el, 138, 32);
      act(() => click(el, 138, 32));
      const reported = [onHover.mock.lastCall![0].hit, onClick.mock.lastCall![0]];
      const hit = { row: 7, source: 8, x: 7, y: 0.7 };
      if ('hit' in own) expect(reported).toEqual([null, null]);
      else expect(reported).toMatchObject([hit, hit]);

      const bare = mount(h(Plot, { ...spec, tooltip: { mode: 'nearest', text } }));
      const shown = tipOf(bare.el);
      point(bare.el, 138, 32);
      expect(shown()).toBe(!('hit' in own));
      if (shown()) expect(bare.el.textContent).toContain('7 0.7');
    }
  }
});

test('a hit given to children names its row in data, counted with a row the chart drops', () => {
  const data = [{ x: Number.NaN, a: 0.5 }, ...rows(() => 0.5)];
  const r = mount(
    h(ScatterChart<Row[]>, {
      data,
      width: 200,
      height: 100,
      ...look,
      children: (_: Layout, hover: Hover | null) => h('s', null, String(hover?.hit?.source)),
    }),
  );
  point(r.el, 103, 52);
  expect(r.el.querySelector('s')!.textContent).toBe('6');
});

test('a card measured in a layout effect follows the hover where place() puts it', () => {
  type At = { hit: NonNullable<Hover['hit']>; layout: Layout };
  const sizes: number[][] = [];
  const Card: FunctionComponent<At> = ({ hit, layout }) => {
    const ref = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
      const card = ref.current!;
      sizes.push([hit.px, hit.py, card.offsetWidth, card.offsetHeight]);
      const { left, top } = place(hit.px, hit.py, card.offsetWidth, card.offsetHeight, layout);
      card.style.translate = `${left}px ${top}px`;
    });
    return h(
      'i',
      { ref, style: { position: 'absolute', left: 0, top: 0, width: 'max-content' } },
      'wide '.repeat(hit.row! + 1),
    );
  };
  const r = mount(
    h(ScatterChart<Row[]>, {
      data: rows(x => x / 10),
      width: 300,
      height: 200,
      ...look,
      tooltip: false,
      children: (layout: Layout, hover: Hover | null) => hover?.hit && h(Card, { hit: hover.hit, layout }),
    }),
  );
  const box = r.el.getBoundingClientRect();
  for (const row of [1, 4, 6, 9]) {
    point(r.el, 30 * row, 200 - 20 * row);
    const card = r.el.querySelector('i')!.getBoundingClientRect();
    const [px, py, w, high] = sizes.at(-1)! as [number, number, number, number];
    expect(w).toBeGreaterThan(20 * row);
    const { left, top } = place(px, py, w, high, { width: 300, height: 200 });
    near([card.left - box.left, card.top - box.top], [left, top]);
  }
  expect(new Set(sizes.map(([px]) => px)).size).toBe(4);
});

test.each([
  ['beside', besideOf, (px, py, w, high) => place(px, py, w, high, { width: 300, height: 200 })],
  [
    'above',
    above,
    (px, py, w, high) => ({
      left: Math.max(0, Math.min(px - w / 2, 300 - w)),
      top: py > 100 ? py - 12 - high : py + 12,
    }),
  ],
] as [string, typeof besideOf, (...at: [number, number, number, number]) => { left: number; top: number }][])(
  'a card under %s() is in its place on its first commit, with nothing measured',
  (_, by, want) => {
    const first: ReturnType<typeof rectInParent>[] = [];
    const seen = (card: HTMLElement | null) => {
      if (card) first.push(rectInParent(card));
    };
    const r = mount(
      h(ScatterChart<Row[]>, {
        data: rows(x => x / 10),
        width: 300,
        height: 200,
        ...look,
        tooltip: false,
        children: (layout: Layout, hover: Hover | null) =>
          hover?.hit &&
          h(
            'i',
            {
              key: hover.hit.row,
              ref: seen,
              style: {
                position: 'absolute',
                left: 0,
                top: 0,
                width: 'max-content',
                transform: by(hover.hit.px, hover.hit.py, layout),
              },
            },
            'wide '.repeat(hover.hit.row! + 1),
          ),
      }),
    );
    for (const [i, row] of [1, 4, 6, 9].entries()) {
      point(r.el, 30 * row, 200 - 20 * row);
      expect(first).toHaveLength(i + 1);
      const [left, top, w, high] = first[i]!;
      const at = want(30 * row, 200 - 20 * row, w, high);
      near([left, top], [at.left, at.top]);
    }
  },
);

test('onLayout taken away and given back reports the unchanged layout at once, each time, on Plot and an easy chart', () => {
  const data = rows(() => 0.5);
  const marks = dot();
  for (const node of [
    (own: object) => h(Plot, { ...plotted, marks, ...own }),
    (own: object) => h(LineChart<Row[]>, { data, ...own }),
  ]) {
    const onLayout = vi.fn();
    const r = mount(node({ onLayout }));
    for (const own of [{}, { onLayout }, {}, { onLayout }]) r.rerender(node(own));
    expect(onLayout).toHaveBeenCalledTimes(3);
    expect(new Set(onLayout.mock.calls.map(([l]) => JSON.stringify(l))).size).toBe(1);
  }
});

test('onHover taken away and given back reports what a resting pointer is over at once, each time, on Plot and an easy chart', () => {
  const data = rows(() => 0.5);
  const marks = dot();
  for (const node of [
    (own: object) => h(Plot, { ...plotted, marks, ...own }),
    (own: object) => h(LineChart<Row[]>, { data, ...own }),
  ]) {
    const onHover = vi.fn();
    const r = mount(node({ onHover }));
    point(r.el, 103, 52);
    for (const own of [{}, { onHover }, {}, { onHover }]) r.rerender(node(own));
    expect(onHover).toHaveBeenCalledTimes(3);
    expect(new Set(onHover.mock.calls.map(([h]) => JSON.stringify(h))).size).toBe(1);
  }
});

const half = rows(() => 0.5);
const scattered = (own: object = {}) =>
  h(ScatterChart<Row[]>, { data: half, width: 100, height: 100, ...look, onError() {}, ...own });
const cursorOf = (el: HTMLElement) => (el.firstElementChild as HTMLElement).style.cursor;
const broken = {
  xAxis: {
    format: () => {
      throw new Error('boom');
    },
  },
};

test('onClick given and taken away sets the cursor under a resting pointer at once, each time', () => {
  const r = mount(scattered());
  point(r.el, 50, 50);
  expect(cursorOf(r.el)).toBe('');
  for (const given of [true, false, true, false]) {
    r.rerender(scattered(given ? { onClick() {} } : {}));
    expect(cursorOf(r.el)).toBe(given ? 'pointer' : '');
  }
});

test('callbacks given in an update that makes the chart again report the new chart, and taken in one are not called', () => {
  const { onLayout, onHover, onClick } = spies();
  const r = mount(scattered());
  const canvas = canvasOf(r.el);
  r.rerender(scattered({ zoom: true, yAxis: { domain: [0, 2] }, onLayout, onHover, onClick }));
  expect(canvasOf(r.el)).not.toBe(canvas);
  expect(onLayout).toHaveBeenCalledOnce();
  expect(onLayout.mock.lastCall![0].y.domain).toEqual([0, 2]);
  point(r.el, 50, 75);
  expect(onHover.mock.lastCall![0].hit).toMatchObject({ row: 5 });
  expect(cursorOf(r.el)).toBe('pointer');
  act(() => click(r.el, 50, 75));
  expect(onClick.mock.lastCall![0]).toMatchObject({ row: 5 });

  const counts = [onLayout, onHover, onClick].map(f => f.mock.calls.length);
  const zoomed = canvasOf(r.el);
  r.rerender(scattered());
  expect(canvasOf(r.el)).not.toBe(zoomed);
  point(r.el, 50, 50);
  expect(cursorOf(r.el)).toBe('');
  act(() => click(r.el, 50, 50));
  expect([onLayout, onHover, onClick].map(f => f.mock.calls.length)).toEqual(counts);
});

test('callbacks given in an update that fails reach the restored chart at once, and taken in one leave it', () => {
  const { onLayout, onHover, onClick } = spies();
  const onError = vi.fn();
  const r = mount(scattered({ onError }));
  const canvas = canvasOf(r.el);
  r.rerender(scattered({ ...broken, onError, onLayout, onHover, onClick }));
  expect(onError).toHaveBeenCalledOnce();
  expect(canvasOf(r.el)).not.toBe(canvas);
  expect(onLayout).toHaveBeenCalledOnce();
  point(r.el, 50, 50);
  expect(onHover.mock.lastCall![0].hit).toMatchObject({ row: 5 });
  expect(cursorOf(r.el)).toBe('pointer');
  act(() => click(r.el, 50, 50));
  expect(onClick.mock.lastCall![0]).toMatchObject({ row: 5 });

  const counts = [onLayout, onHover, onClick].map(f => f.mock.calls.length);
  r.rerender(scattered({ ...broken, onError }));
  expect(cursorOf(r.el)).toBe('');
  point(r.el, 50, 52);
  act(() => click(r.el, 50, 52));
  expect([onLayout, onHover, onClick].map(f => f.mock.calls.length)).toEqual(counts);

  r.rerender(scattered({ onError, onLayout, onHover, onClick }));
  expect(onLayout).toHaveBeenCalledTimes(counts[0]! + 1);
  expect(onHover).toHaveBeenCalledTimes(counts[1]! + 1);
  expect(onHover.mock.lastCall![0]).toMatchObject({ px: 50, py: 52, hit: { row: 5 } });
  expect(cursorOf(r.el)).toBe('pointer');
  expect(onError).toHaveBeenCalledOnce();

  const clicks = onClick.mock.calls.length;
  const restored = canvasOf(r.el);
  r.rerender(scattered({ xAxis: { ...broken.xAxis }, onError }));
  expect(onError).toHaveBeenCalledTimes(2);
  expect(canvasOf(r.el)).not.toBe(restored);
  expect(cursorOf(r.el)).toBe('');
  const kept = [onLayout, onHover, onClick].map(f => f.mock.calls.length);
  point(r.el, 50, 50);
  act(() => click(r.el, 50, 50));
  expect([onLayout, onHover, onClick].map(f => f.mock.calls.length)).toEqual(kept);
  expect(onClick).toHaveBeenCalledTimes(clicks);
});

test('with children the app still gets its own onLayout and onHover, the latest ones', () => {
  const [first, second] = [0, 1].map(() => ({ onLayout: vi.fn(), onHover: vi.fn() }));
  const marks = dot();
  const node = (own: object) => h(Plot, { ...plotted, marks, ...own, children: marked });
  const r = mount(node(first!));
  expect(first!.onLayout).toHaveBeenCalledOnce();
  point(r.el, 103, 52);
  expect(first!.onHover).toHaveBeenCalledOnce();
  r.rerender(node(second!));
  leave(r.el);
  expect(first!.onHover).toHaveBeenCalledOnce();
  expect(second!.onHover.mock.calls).toEqual([[null]]);
  expect(second!.onLayout).not.toHaveBeenCalled();
});

test('the host is the same with and without children, and children that come and go recreate nothing', () => {
  let made = 0;
  const counted: Feature = () => (made++, { destroy() {} });
  const props = { ...plotted, marks: dot(), use: [counted], className: 'c' };
  const shell = (el: Element) => (el.cloneNode(false) as Element).outerHTML;
  for (const own of [{}, { onLayout: () => {}, onHover: () => {} }]) {
    made = 0;
    const r = mount(h(Plot, { ...props, ...own }));
    const { el } = r;
    const [canvas, html] = [canvasOf(el), shell(el)];
    expect(spot(el, 'b')).toBeNull();
    point(el, 103, 52);
    r.rerender(h(Plot, { ...props, ...own, children: marked }));
    near(spot(el, 'b'), [100, 50]);
    near(spot(el, 'i'), [100, 50]);
    expect(shell(el)).toBe(html);
    r.rerender(h(Plot, { ...props, ...own }));
    expect(spot(el, 'b')).toBeNull();
    leave(el);
    r.rerender(h(Plot, { ...props, ...own, children: marked }));
    near(spot(el, 'b'), [100, 50]);
    expect(spot(el, 'i')).toBeNull();
    expect([r.container.children.length, r.el, canvasOf(el), made]).toEqual([1, el, canvas, 1]);
  }
});

test('children that come back after a resize are first called with the layout as it is now', async () => {
  const marks = dot();
  const seen: number[] = [];
  const children = (layout: Layout) => (seen.push(layout.width), null);
  const node = (width: number, with_: boolean) =>
    h(Plot, { ...plotted, width, marks, ...(with_ && { children }) });
  const r = mount(node(200, true));
  r.rerender(node(200, false));
  r.rerender(node(400, false));
  await settle();
  r.rerender(node(400, true));
  expect([...new Set(seen)]).toEqual([200, 400]);
});

test('overlay nodes survive a feature change that makes the chart again, and the tooltip of the old chart goes', () => {
  const data = rows(() => 0.5);
  const node = (withZoom: boolean) =>
    h(ScatterChart<Row[]>, {
      data,
      width: 200,
      height: 100,
      ...look,
      zoom: withZoom,
      tooltip: false,
      children: marked,
    });
  const r = mount(node(false));
  const [canvas, marker] = [canvasOf(r.el), r.el.querySelector('b')!];
  point(r.el, 103, 52);
  expect(spot(r.el, 'i')).not.toBeNull();
  r.rerender(node(true));
  expect(canvasOf(r.el)).not.toBe(canvas);
  expect(r.el.querySelector('b')).toBe(marker);
  expect(marker.isConnected).toBe(true);
  expect(spot(r.el, 'i')).toBeNull();
});

const naming = (data: Row[]) => (layout: Layout, hover: Hover | null) =>
  h('i', null, `${layout.width} ${hover?.hit ? data[hover.hit.row!]!.x : 'none'}`);

test('children that index the app rows by the hovered row never meet rows or a frame the chart has not taken', () => {
  const few = [{ x: 0, a: 0.5 }];
  const many = rows(() => 0.5);
  const scatter = (data: Row[]) =>
    h(ScatterChart<Row[]>, { data, width: 200, height: 100, ...look, children: naming(data) });
  const plain = (data: Row[]) =>
    h(Plot, {
      ...plotted,
      marks: [dots({ x: data.map(d => d.x), y: data.map(d => d.a), r: data.map(() => 4), color: '#ff0000' })],
      children: naming(data),
    });
  const pressed = (data: Row[]) =>
    h(ScatterChart<Row[]>, {
      data,
      width: 200,
      height: 100,
      ...look,
      children: (l, hover) =>
        h('b', { style: { position: 'absolute', pointerEvents: 'auto' } }, naming(data)(l, hover)),
    });
  for (const node of [scatter, plain, pressed]) {
    const r = mount(node(many));
    point(r.el, 198, 50);
    expect(r.el.querySelector('i')!.textContent).toBe('200 10');
    const press = (type: string) =>
      act(
        () =>
          void r.el.querySelector('b')!.dispatchEvent(new PointerEvent(type, { bubbles: true, buttons: 1 })),
      );
    if (node === pressed) press('pointerdown');
    r.rerender(node(few));
    expect(r.el.querySelector('i')!.textContent).toBe('200 none');
    if (node === pressed) continue;
    r.rerender(node(many));
    expect(r.el.querySelector('i')!.textContent).toBe('200 10');
  }

  const pie = mount(
    h(Plot, {
      width: 200,
      height: 100,
      marks: [arcs({ values: [1, 2], colors: ['#ff0000', '#0000ff'] })],
      frame: 'polar',
      children: (l: Layout) => h('i', null, String('xPx' in l)),
    }),
  );
  pie.rerender(h(Plot, { ...plotted, marks: dot(), children: marked }));
  near(spot(pie.el, 'b'), [100, 50]);
});

test('while an update fails the overlay stays with the chart still drawn', () => {
  const onError = vi.fn();
  const node = (data: Row[]) =>
    h(ScatterChart<Row[]>, { data, width: 200, height: 100, ...look, onError, children: naming(data) });
  const r = mount(node(rows(() => 0.5)));
  point(r.el, 198, 50);
  for (let n = 0; n < 2; n++) {
    r.rerender(node(unguessable()));
    expect(onError).toHaveBeenCalledOnce();
    expect(r.el.querySelector('i')!.textContent).toBe('200 10');
  }
  r.rerender(node([{ x: 0, a: 0.5 }]));
  expect(r.el.querySelector('i')!.textContent).toBe('200 none');
});

test('a new children function is called once for each render of the app, and a hover calls it once', () => {
  const children = vi.fn(() => null);
  const props = { ...plotted, marks: dot() };
  const r = mount(h(Plot, { ...props, children }));
  children.mockClear();
  point(r.el, 103, 52);
  expect(children).toHaveBeenCalledOnce();
  const next = vi.fn(() => null);
  r.rerender(h(Plot, { ...props, children: next }));
  expect([children.mock.calls.length, next.mock.calls.length]).toEqual([1, 1]);
});

test('the server renders the host alone with children, it hydrates, and StrictMode shows one overlay', () => {
  const node = h(Plot, { ...plotted, marks: dot(), children: marked });
  const html = '<div style="width:200px;height:100px"></div>';
  const errors = vi.spyOn(console, 'error');
  onTestFinished(() => errors.mockRestore());
  expect(renderToString(node)).toBe(html);
  const container = host();
  container.innerHTML = html;
  let root!: Root;
  act(() => void (root = hydrateRoot(container, node)));
  mounted.push(() => act(() => root.unmount()));
  near(spot(container, 'b'), [100, 50]);

  const strict = mount(h(StrictMode, null, node));
  expect(strict.el.querySelectorAll('b')).toHaveLength(1);
  near(spot(strict.el, 'b'), [100, 50]);
  point(strict.el, 103, 52);
  near(spot(strict.el, 'i'), [100, 50]);
  strict.unmount();
  expect(serverErrors(errors)).toEqual([]);
});

test('children given while the chart has no room or failed to mount show once it draws', async () => {
  const hidden = host();
  hidden.style.display = 'none';
  const r = mount(h(Plot, { marks: dot(), ...axes, margin: ZERO, children: marked }), hidden);
  expect(spot(r.el, 'b')).toBeNull();
  hidden.style.display = '';
  await settle();
  expect(spot(r.el, 'b')![1]).toBeGreaterThan(0);

  const props = { width: 200, height: 100, ...look, onError: () => {}, children: marked };
  const failed = mount(h(LineChart<Row[]>, { ...props, data: unguessable() }));
  expect(spot(failed.el, 'b')).toBeNull();
  failed.rerender(h(LineChart<Row[]>, { ...props, data: rows(() => 0.5) }));
  near(spot(failed.el, 'b'), [100, 50]);
});

test('without a 2D context a hidden chart with a numeric size waits for its parent to show', async () => {
  const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  onTestFinished(() => spy.mockRestore());
  const hidden = host();
  hidden.style.display = 'none';
  const onLayout = vi.fn();
  const data = [{ name: 'a', visits: 1 }];
  const r = mount(
    h(BarChart<typeof data>, { data, x: 'name', y: 'visits', width: 400, height: 200, onLayout }),
    hidden,
  );
  await settle();
  expect(onLayout).not.toHaveBeenCalled();
  hidden.style.display = '';
  await settle();
  expect(onLayout.mock.lastCall![0]).toMatchObject({ width: 400, height: 200 });
  expect(canvasOf(r.el).style.width).toBe('400px');
});

test('children for another frame, given as the chart loses its room, wait for the layout of that frame', async () => {
  const round = {
    marks: [arcs({ values: [1, 2], colors: ['#ff0000', '#0000ff'] })],
    frame: 'polar' as const,
    children: (l: Layout) => h('i', null, l.frame),
  };
  // Failing on a layout it was not written for, at any call.
  const strict = (l: Layout) => {
    expect(l.frame).toBe('axes');
    return marked(l, null);
  };
  const flat = { frame: 'axes' as const, marks: dot(), ...axes, margin: ZERO, children: strict };
  const size = { width: 200, height: 100 };
  const gone = { ...size, style: { display: 'none' } };
  const r = mount(h(Plot, { ...size, ...round }));
  expect(r.el.querySelector('i')!.textContent).toBe('polar');
  r.rerender(h(Plot, { ...gone, ...flat }));
  expect(r.el.querySelector('b')).toBeNull();
  await settle();
  expect(r.el.querySelector('b')).toBeNull();
  r.rerender(h(Plot, { ...gone, ...flat, children: l => (strict(l), h('s', null, l.width)) }));
  expect(r.el.querySelector('s')).toBeNull();
  // Shown by a resize alone, with no render to bring the children.
  r.el.style.display = '';
  await settle();
  expect(r.el.querySelector('s')!.textContent).toBe('200');
  expect(r.el.querySelector('i')).toBeNull();

  const again = mount(h(Plot, { ...size, ...round }));
  again.rerender(h(Plot, { ...gone, ...flat }));
  await settle();
  again.rerender(h(Plot, { ...size, ...flat }));
  await settle();
  near(spot(again.el, 'b'), [100, 50]);
});

test('children taken away while the chart has no room stay away when it draws', async () => {
  const marks = dot();
  const own = { ...plotted, marks, onLayout: () => {} };
  const gone = { style: { display: 'none' } };
  const r = mount(h(Plot, { ...own, children: marked }));
  r.rerender(h(Plot, { ...own, ...gone, children: marked }));
  await settle();
  r.rerender(h(Plot, { ...own, ...gone }));
  r.rerender(h(Plot, own));
  await settle();
  expect(spot(r.el, 'b')).toBeNull();
});

test('no loop: inline children, listeners that set state, data and axis conversions rebuilt in every render', () => {
  let [renders, draws] = [0, 0];
  function App() {
    const [, setLayout] = useState<Layout>();
    const [, setHover] = useState<Hover | null>(null);
    renders++;
    return h(Plot, {
      ...plotted,
      marks: dot(),
      onLayout: l => setLayout(l),
      onHover: v => setHover(v),
      children: (layout, at) => (draws++, marked(layout, at)),
    });
  }
  const r = mount(h(App));
  const settled = renders;
  point(r.el, 103, 52);
  near(spot(r.el, 'i'), [100, 50]);
  expect(renders - settled).toBeLessThanOrEqual(2);
  expect(draws).toBeLessThan(12);

  draws = 0;
  const inline = () =>
    h(Plot, {
      ...plotted,
      marks: dot(),
      x: { ...span(10), to: v => v, from: v => v },
      children: (layout, at) => (draws++, marked(layout, at)),
    });
  const own = mount(inline());
  const before = draws;
  own.rerender(inline());
  near(spot(own.el, 'b'), [100, 50]);
  expect(draws - before).toBeLessThanOrEqual(2);
});

const counting = () => {
  const n = { made: 0, paints: 0, gone: 0 };
  const use: Feature[] = [
    chart => {
      n.made++;
      chart.onPaint(draw => (n.paints++, draw()));
      return { destroy: () => void n.gone++ };
    },
  ];
  return { n, use };
};
function suspending() {
  let done = false;
  let resolve!: () => void;
  const promise = new Promise<void>(r => (resolve = r)).then(() => void (done = true));
  const Wait = () => {
    if (!done) throw promise;
    return null;
  };
  return { Wait, promise, resolve: () => act(async () => (resolve(), promise)) };
}
const logged = () => {
  const errors = vi.spyOn(console, 'error');
  const warnings = vi.spyOn(console, 'warn');
  onTestFinished(() => {
    errors.mockRestore();
    warnings.mockRestore();
  });
  return () => [...errors.mock.calls, ...warnings.mock.calls];
};
const unsized = { width: 200, margin: ZERO, ...axes, marks: dot() };
const waiting = h('p', null, 'waiting');
const beside = (use: Feature[], Wait: () => null) => (wait: boolean) =>
  h(Suspense, { fallback: waiting }, h(Plot, { ...unsized, use }), wait && h(Wait));
const sizeOf = (el: HTMLElement) => [...heightOf(el), el.clientWidth, canvasOf(el).style.width];

test('a sibling that suspends hides the chart, which React 18.3 and 19 both destroy while hidden: no paints, no fallback writes', async () => {
  const messages = logged();
  const { n, use } = counting();
  const { Wait } = suspending();
  const app = beside(use, Wait);
  const r = mount(app(false));
  await settle();
  const el = r.el;
  expect(n.paints).toBeGreaterThan(0);
  r.rerender(app(true));
  expect([r.el, el.style.display, r.container.querySelector('p')?.textContent]).toEqual([
    el,
    'none',
    'waiting',
  ]);
  const writes: MutationRecord[] = [];
  const watch = new MutationObserver(records => writes.push(...records));
  watch.observe(el, { attributes: true });
  watch.observe(document.head, { childList: true });
  const paints = n.paints;
  for (let i = 0; i < 3; i++) await settle();
  writes.push(...watch.takeRecords());
  watch.disconnect();
  expect([n.made, n.gone, n.paints - paints, writes.length, messages()]).toEqual([1, 1, 0, 0, []]);
});

test('the sibling resolving shows the same host at its size, with exactly one destroy and one creation on React 18.3 and 19', async () => {
  const messages = logged();
  const { n, use } = counting();
  const { Wait, resolve } = suspending();
  const app = beside(use, Wait);
  const r = mount(app(false));
  await settle();
  const el = r.el;
  const size = sizeOf(el);
  r.rerender(app(true));
  await resolve();
  await settle();
  expect([r.el, el.style.display, r.container.querySelector('p')]).toEqual([el, '', null]);
  expect(sizeOf(el)).toEqual(size);
  expect(el.querySelectorAll('canvas')).toHaveLength(1);
  expect([n.made, n.gone, messages()]).toEqual([2, 1, []]);
});

test('a boundary unmounted while suspended destroys the chart once and leaves no observer or listener', async () => {
  const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
  const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
  const add = vi.spyOn(MediaQueryList.prototype, 'addEventListener');
  const remove = vi.spyOn(MediaQueryList.prototype, 'removeEventListener');
  onTestFinished(() => [observe, disconnect, add, remove].forEach(s => s.mockRestore()));
  const messages = logged();
  const { n, use } = counting();
  const { Wait } = suspending();
  const app = beside(use, Wait);
  const r = render(app(false));
  await settle();
  r.rerender(app(true));
  r.unmount();
  expect(observe.mock.contexts.length).toBeGreaterThan(0);
  expect(observe.mock.contexts.every(o => disconnect.mock.contexts.includes(o))).toBe(true);
  const calls = (s: typeof add) => s.mock.calls.map(([type, f], i) => [s.mock.contexts[i], type, f]);
  const [added, removed] = [calls(add), calls(remove)];
  expect(added.length).toBeGreaterThan(0);
  expect(removed).toHaveLength(added.length);
  expect(added.every(a => removed.some(b => a.every((v, i) => v === b[i])))).toBe(true);
  expect([n.made, n.gone, r.container.innerHTML, messages()]).toEqual([1, 1, '', []]);
});

test('a chart whose own component comes through lazy() mounts once when it resolves', async () => {
  const messages = logged();
  const { n, use } = counting();
  const { promise, resolve } = suspending();
  const Lazy = lazy(() =>
    promise.then(() => ({ default: Plot as FunctionComponent<Record<string, unknown>> })),
  );
  const r = mount(h(Suspense, { fallback: waiting }, h(Lazy, { ...unsized, use })));
  expect([r.container.textContent, n.made]).toEqual(['waiting', 0]);
  await resolve();
  await settle();
  expect([r.container.querySelector('p'), r.el.querySelectorAll('canvas').length]).toEqual([null, 1]);
  expect([n.made, n.gone, messages()]).toEqual([1, 0, []]);
  expect(n.paints).toBeGreaterThan(0);
});

const ref = () => createRef<ChartRef>();
const two = [
  { x: 0, a: 0.2, b: 0.8 },
  { x: 10, a: 0.2, b: 0.8 },
];
const swatchAt = (el: HTMLElement, png: Awaited<ReturnType<typeof decode>>) => {
  const swatch = [...el.querySelectorAll('span')].find(s => s.style.backgroundColor)!;
  const [o, r] = [el.firstElementChild!.getBoundingClientRect(), swatch.getBoundingClientRect()];
  return png.at(r.left - o.left + r.width / 2, r.top - o.top + r.height / 2);
};

test('a ref on LineChart and on Plot gives an object toBlob exports a PNG of the chart from', async () => {
  const line = ref();
  mount(
    h(LineChart<Row[]>, {
      ref: line,
      data: rows(() => 0.5),
      x: 'x',
      y: 'a',
      width: 100,
      height: 100,
      ...look,
    }),
  );
  expect(red((await decode(await toBlob(line.current, { scale: 1 }))).at(50, 50))).toBe(true);
  const plotted = ref();
  mount(
    h(Plot, {
      ref: plotted,
      animate: false,
      width: 100,
      height: 100,
      margin: ZERO,
      marks: [dots({ x: [0], y: [0], r: [50], color: '#0000ff' })],
    }),
  );
  expect((await decode(await toBlob(plotted.current, { scale: 1 }))).at(50, 50)).toEqual([0, 0, 255, 255]);
});

test('a Plot given a new key gives a new ref, and the object of the old one rejects', async () => {
  const at = ref();
  const view = (key: number) => h(Plot, { key, ref: at, width: 100, height: 100, marks: [] });
  const r = mount(view(1));
  const first = at.current!;
  r.rerender(view(2));
  expect(at.current).not.toBe(first);
  await expect(toBlob(at.current, { scale: 1 })).resolves.toBeInstanceOf(Blob);
  await expect(toBlob(first)).rejects.toThrow(/^toBlob: no chart is mounted$/);
});

test("an easy chart's ref stays one object across a data update and a legend toggle, and exports the chart rebuilt", async () => {
  const at = ref();
  const view = (data: typeof two, legend: boolean) =>
    h(LineChart<typeof two>, {
      ref: at,
      data,
      x: 'x',
      y: ['a', 'b'],
      width: 300,
      height: 200,
      colors: ['#ff0000', '#0000ff'],
      legend,
      animate: false,
    });
  const r = mount(view(two, false));
  const first = at.current;
  r.rerender(view([...two], false));
  expect(at.current).toBe(first);
  const before = toBlob(at.current, { scale: 1 });
  r.rerender(view(two, true));
  expect(at.current).toBe(first);
  const png = await decode(await toBlob(at.current, { scale: 1 }));
  expect(swatchAt(r.el, png)).toEqual([255, 0, 0, 255]);
  expect(swatchAt(r.el, await decode(await before))).not.toEqual([255, 0, 0, 255]);
});

test('a callback ref that exports the moment it gets the object exports the committed props, at mount and as a new callback on update', async () => {
  let made: Promise<Blob> | undefined;
  const view = (color: string) =>
    h(LineChart<Row[]>, {
      ref: (at: ChartRef | null) => {
        if (at) made = toBlob(at, { scale: 1 });
      },
      data: rows(() => 0.5),
      x: 'x',
      y: 'a',
      width: 100,
      height: 100,
      ...look,
      colors: [color],
    });
  const r = mount(view('#ff0000'));
  expect(red((await decode(await made!)).at(50, 50))).toBe(true);
  r.rerender(view('#0000ff'));
  const [R, G, B] = (await decode(await made!)).at(50, 50);
  expect([R! < 120, G! < 120, B! > 200]).toEqual([true, true, true]);
});

test('the ref holds one symbol and refresh, and its function returns the host element, nothing with destroy', () => {
  const at = ref();
  const r = mount(
    h(LineChart<Row[]>, { ref: at, data: rows(() => 0.5), x: 'x', y: 'a', width: 100, height: 100 }),
  );
  const object = at.current!;
  expect(Object.keys(object)).toEqual(['refresh']);
  const symbols = Object.getOwnPropertySymbols(object);
  expect(symbols).toEqual([Symbol.for('swiftplot.chart')]);
  const found = (object as unknown as Record<symbol, () => unknown>)[symbols[0]!]!();
  expect(found).toBe(r.el);
  expect(found).not.toHaveProperty('destroy');
});

test("ref.refresh() on a LineChart and on a Plot reads an ancestor's variables again, and does nothing once unmounted", () => {
  for (const [C, props] of [
    [LineChart<Row[]>, { data: rows(() => 0.5), x: 'x', y: 'a' }],
    [Plot, { marks: [] }],
  ] as const) {
    const outer = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => outer.remove());
    const at = ref();
    const r = mount(
      h(C as typeof Plot, { ref: at, width: 100, height: 100, ...props } as never),
      outer.appendChild(document.createElement('div')),
    );
    outer.style.setProperty('--swiftplot-surface', '#fedcba');
    expect(themeIn(r.el)).toBe(light);
    at.current!.refresh();
    expect(themeIn(r.el)).toEqual({ ...light, surface: '#fedcba' });
    const kept = at.current!;
    r.unmount();
    expect(() => kept.refresh()).not.toThrow();
  }
});

test("whenSettled of an easy chart's ref waits on the chart a legend toggle rebuilds meanwhile, and rejects with none mounted", async () => {
  const at = ref();
  await expect(whenSettled(at.current)).rejects.toThrow(/^whenSettled: no chart is mounted$/);
  const view = (legend: boolean) =>
    h(LineChart<typeof two>, {
      ref: at,
      data: two,
      x: 'x',
      y: ['a', 'b'],
      width: 300,
      height: 200,
      colors: ['#ff0000', '#0000ff'],
      legend,
    });
  const r = mount(view(false));
  const picture = () => {
    const canvas = r.el.querySelector('canvas')!;
    return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.join();
  };
  const waiting = whenSettled(at.current);
  r.rerender(view(true));
  const entering = picture();
  await waiting;
  const settled = picture();
  expect(settled).not.toBe(entering);
  await new Promise(done => setTimeout(done, 400));
  expect(picture()).toBe(settled);
  const kept = at.current;
  r.unmount();
  await expect(whenSettled(kept)).rejects.toThrow(/^whenSettled: no chart is mounted$/);
});

test('with no chart mounted toBlob rejects by name: before mount, after unmount, and for an object kept past unmount', async () => {
  const at = ref();
  await expect(toBlob(at.current)).rejects.toThrow(/^toBlob: no chart is mounted$/);
  const r = render(
    h(LineChart<Row[]>, { ref: at, data: rows(() => 0.5), x: 'x', y: 'a', width: 100, height: 100 }),
  );
  const kept = at.current;
  r.unmount();
  expect(at.current).toBeNull();
  await expect(toBlob(at.current)).rejects.toThrow(/^toBlob: no chart is mounted$/);
  await expect(toBlob(kept)).rejects.toThrow(/^toBlob: no chart is mounted$/);
  expect(() =>
    renderToString(h(LineChart<Row[]>, { ref: at, data: rows(() => 0.5), x: 'x', y: 'a' })),
  ).not.toThrow();
});

test('a first mount that fails into onError leaves a ref that rejects as not mounted; props that work then export', async () => {
  const at = ref();
  const onError = vi.fn();
  const view = (y: string) =>
    h(LineChart<Row[]>, {
      ref: at,
      data: rows(() => 0.5),
      x: 'x',
      y: y as 'a',
      width: 100,
      height: 100,
      onError,
      ...look,
    });
  const r = mount(view('nope'));
  expect(onError).toHaveBeenCalledOnce();
  const first = at.current;
  await expect(toBlob(first)).rejects.toThrow(/^toBlob: no chart is mounted$/);
  r.rerender(view('a'));
  expect(at.current).toBe(first);
  expect(red((await decode(await toBlob(first, { scale: 1 }))).at(50, 50))).toBe(true);
});

test('children of a pie receive the centre and radius of its circle, and a Plot with axes none', () => {
  const circle = (l: Layout) => h('i', null, [l.cx, l.cy, l.r].join(' '));
  const size = { width: 200, height: 101, legend: false, animate: false } as const;
  const pie = mount(h(PieChart<number[]>, { ...size, data: [1, 2], children: circle }));
  expect(pie.el.querySelector('i')!.textContent).toBe('100 50.5 42.5');
  pie.rerender(h(PieChart<number[]>, { ...size, data: [1, 2], margin: { left: 30 }, children: circle }));
  expect(pie.el.querySelector('i')!.textContent).toBe('111 50.5 42.5');
  const flat = mount(h(Plot, { ...plotted, marks: dot(), children: circle }));
  expect(flat.el.querySelector('i')!.textContent).toBe('  ');
});

test.each(DOORS)('a %s takes a ticked() axis and a bar() with maxWidth, and draws them', (name, Plot) => {
  const p = mount(
    h(Plot, {
      ...(name === 'Plot' && { animate: false }),
      width: 100,
      height: 100,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      x: ticked({ domain: [-0.5, 0.5], label: '' }, [-0.25, 0.25]),
      y: { domain: [0, 1], label: '', hidden: true },
      marks: [bar({ x1: [-0.4], x2: [0.4], y: [1], color: '#ff0000', maxWidth: 40 })],
    }),
  );
  expect(runOf(p.el, 25)).toEqual([30, 70]);
  expect(labelsIn(p.el)).toEqual(expect.arrayContaining(['-0.25', '0.25']));
  expect(labelsIn(p.el)).not.toContain('0');
});

const labelsIn = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(d => !d.children.length).map(d => d.textContent);

const SPECIMEN_COMPONENTS = {
  line: LineChart,
  area: AreaChart,
  bar: BarChart,
  scatter: ScatterChart,
  combo: ComboChart,
  histogram: HistogramChart,
  boxPlot: BoxPlotChart,
  candlestick: CandlestickChart,
  heatmap: HeatmapChart,
  radar: RadarChart,
  pie: PieChart,
  funnel: FunnelChart,
  radialBar: RadialBarChart,
  sankey: SankeyChart,
  treemap: TreemapChart,
  sunburst: SunburstChart,
} as const;
/** What the core draws and answers for these props: the chart function's, or mount()'s. */
const answersOf = (draw: (el: HTMLElement, props: object) => unknown, props: object) =>
  answered((el, calls) => draw(el, { ...props, ...calls })).seen;

test('acceptance: each component given its specimens draws and answers as the chart function', () => {
  for (const [kind, name, props] of ALL_SPECIMENS) {
    const calls = spies();
    const r = mount(h(SPECIMEN_COMPONENTS[kind] as FunctionComponent<object>, { ...props, ...calls }));
    const chart = CHARTS[kind] as unknown as (el: HTMLElement, props: object) => unknown;
    expect(answers(r.el, calls), name).toEqual(answersOf(chart, props));
  }
});

test.each(DOORS)(
  'acceptance: %s given each specimen as its spec, with the new values in marks and the callbacks as props, draws and answers as mount()',
  (title, Plot, door) => {
    for (const [kind, name, props] of ALL_SPECIMENS) {
      const spec = {
        ...specOf(kind, props),
        ...(title === 'Plot' && { animate: false }),
      };
      const calls = spies();
      const r = mount(h(Plot as FunctionComponent<PlotProps>, { ...(spec as PlotProps), ...calls }));
      expect(answers(r.el, calls), name).toEqual(answersOf(door as never, spec));
    }
  },
);

const plotLines = [
  line({ label: 'a', x: [0, 5, 10], y: [2, 2, 2], color: '#ff0000', width: 4 }),
  line({ label: 'b', x: [0, 5, 10], y: [1, 1, 1], color: '#0000ff', width: 4 }),
];
const plotLined = {
  width: 100,
  height: 100,
  margin: ZERO,
  x: { domain: [0, 10] as [number, number], label: '' },
  y: { domain: [0, 4] as [number, number], label: '' },
  marks: plotLines,
};
const plotParts = (el: HTMLElement) => {
  const divs = [...el.querySelectorAll('div')];
  return [
    tipBoxesOf(el).length,
    divs.filter(d => d.style.borderLeftStyle === 'dashed').length,
    el.querySelectorAll('[role=group]').length,
    red(pixel(el, 50, 50)),
  ];
};

test.each([
  ['', {}, [1, 1, 1, false]],
  ['tooltip off', { tooltip: false }, [0, 1, 1, false]],
  ['crosshair off', { crosshair: false }, [1, 0, 1, false]],
  ['a11y off', { a11y: false }, [1, 1, 0, false]],
  ['animate off', { animate: false }, [1, 1, 1, true]],
  ['defaults off', { defaults: false }, [0, 0, 0, true]],
] as const)('Plot has the defaults, %s', (_, props, parts) => {
  expect(plotParts(mount(h(Plot, { ...plotLined, ...props })).el)).toEqual(parts);
});

test("Plot's entrance honours reduced motion", () => {
  const real = window.matchMedia.bind(window);
  const spy = vi
    .spyOn(window, 'matchMedia')
    .mockImplementation(q => (q.includes('reduced-motion') ? real('all') : real(q)));
  onTestFinished(() => spy.mockRestore());
  expect(plotParts(mount(h(Plot, plotLined)).el)).toEqual([1, 1, 1, true]);
});

test('a Plot rerendered with defaults: false drops them, and takes them again without it', () => {
  const r = mount(h(Plot, { ...plotLined, animate: false }));
  r.rerender(h(Plot, { ...plotLined, animate: false, defaults: false }));
  expect(plotParts(r.el)).toEqual([0, 0, 0, true]);
  r.rerender(h(Plot, { ...plotLined, animate: false }));
  expect(plotParts(r.el)).toEqual([1, 1, 1, true]);
});

test("a LineChart's onHover and onClick get the rows its tooltip reads by x, and an app setting state from them renders once a move", () => {
  let renders = 0;
  const onClick = vi.fn();
  function App() {
    const [rowsAt, setRows] = useState<Hover['rows']>();
    renders++;
    return h(LineChart<Row[]>, {
      ...look,
      data: rows(x => x / 10),
      x: 'x',
      y: 'a',
      width: 100,
      height: 100,
      id: String(rowsAt?.[0]?.y),
      onHover: v => setRows(v?.rows),
      onClick,
    });
  }
  const r = mount(h(App));
  const settled = renders;
  point(r.el, 30, 50);
  expect(renders - settled).toBe(1);
  point(r.el, 60, 50);
  expect(renders - settled).toBe(2);
  act(() => click(r.el, 60, 50));
  expect(onClick.mock.lastCall![1].rows).toEqual([
    { label: 'a', y: expect.closeTo(0.6), axis: 'y', visible: true },
  ]);
});

test('LineChart and ScatterChart take the tooltip as an object with functions: a prefix, value and after by x, a text of a title and rows nearest', () => {
  const data = [
    { x: 0, a: 1 },
    { x: 1, a: 2 },
  ];
  const box = {
    data,
    x: 'x',
    y: 'a',
    width: 100,
    height: 100,
    margin: ZERO,
    animate: false,
    legend: false,
  } as const;
  const after = () => [{ label: 'sum', value: 's' }];
  const lined = mount(
    h(LineChart<typeof data>, {
      ...box,
      tooltip: { title: { prefix: 'N: ' }, value: v => `${v} u`, snap: Math.round, after },
    }),
  );
  hover(lined.el, 99, 50);
  expect(tipLines(lined.el)).toEqual(['N: 1', 'a: 2 u', 'sum: s']);
  const text = () => ({ title: 'T', rows: [{ label: 'L', value: 'V' }] });
  const dotted = mount(h(ScatterChart<typeof data>, { ...box, tooltip: { text, reach: Infinity } }));
  hover(dotted.el, 50, 50);
  expect(tipLines(dotted.el)).toEqual(['T', 'L: V']);
});

test("a barChart spec with font draws the chart's fonts through Plot and BarePlot with one fonts(); Plot's font replaces it whole, follows a change and gives it back when removed", () => {
  const props = {
    data: [
      { c: 'p', a: 1 },
      { c: 'q', a: 2 },
    ],
    x: 'c',
    y: 'a',
    text: true,
    width: 300,
    height: 200,
    animate: false,
    font: { weight: 700 },
  };
  const spec = barChart.spec(props as never);
  const onError = vi.fn();
  const want = facesOf(render(h(components.BarChart, props as never)).el);
  expect(want).toEqual(new Set(['700 12px normal']));
  const bare = render(h(BarePlot, { ...spec, onError })).el;
  expect(facesOf(bare)).toEqual(want);
  const plotted = (font?: object) =>
    h(components.Plot, { ...spec, animate: false, onError, ...(font && { font }) });
  const r = render(plotted());
  expect(facesOf(r.el)).toEqual(want);
  r.rerender(plotted({ size: 14 }));
  expect(facesOf(r.el)).toEqual(new Set(['400 14px normal']));
  expect(facesOf(bare)).toEqual(want);
  r.rerender(plotted({ size: 16 }));
  expect(facesOf(r.el)).toEqual(new Set(['400 16px normal']));
  r.rerender(plotted());
  expect(facesOf(r.el)).toEqual(want);
  r.rerender(plotted({ size: 14 }));
  r.unmount();
  expect(facesOf(render(plotted()).el)).toEqual(want);
  expect(onError).not.toHaveBeenCalled();
});

test("children without swiftplot/geometry get undefined for it, where the app's onGeometry goes to onError and leaves the other callbacks to the chart", () => {
  const children = vi.fn(() => null);
  const onError = vi.fn();
  const data = rows(() => 0.5);
  const [first, second] = [vi.fn(), vi.fn()];
  const node = (own: object) => h(LineChart<Row[]>, { data, children, onError, ...own });
  const r = mount(node({ onClick: first }));
  expect(children.mock.lastCall).toEqual([expect.objectContaining({ frame: 'axes' }), null, undefined]);
  expect(onError).not.toHaveBeenCalled();
  const canvas = r.el.querySelector('canvas');
  for (let i = 0; i < 2; i++) r.rerender(node({ onClick: second, onGeometry() {} }));
  r.rerender(node({ onClick: second, onGeometry() {}, lineWidth: -1 }));
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
    expect.stringContaining("onGeometry needs import 'swiftplot/geometry'"),
    expect.stringContaining('lineWidth takes'),
  ]);
  expect(r.el.querySelector('canvas')).toBe(canvas);
  act(() => click(r.el, 100, 50));
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
  r.rerender(node({ lineWidth: 4 }));
  expect(onError).toHaveBeenCalledTimes(2);
});

test('a LineChart refused for its onGeometry is drawn once that is taken away, with no other prop changed', () => {
  const onError = vi.fn();
  const data = rows(() => 0.5);
  const node = (own: object) => h(LineChart<Row[]>, { data, onError, ...own });
  const r = mount(node({ onGeometry() {} }));
  r.rerender(node({ onGeometry() {} }));
  expect(onError).toHaveBeenCalledTimes(1);
  expect(r.el.querySelector('canvas')).toBeNull();
  r.rerender(node({}));
  expect(r.el.querySelector('canvas')).not.toBeNull();
  expect(onError).toHaveBeenCalledTimes(1);
});

test('a null prop reads as left out on a LineChart, first and on a rerender, a null height taking the fallback', () => {
  const draw = (props: object) =>
    h(LineChart, { data: [1, 3, 2], width: 200, animate: false, ...props } as never);
  const left = render(draw({}));
  const r = render(draw({ lineWidth: null, height: null, theme: null }));
  const shot = (el: HTMLElement) => [el.clientHeight, el.querySelector('canvas')!.toDataURL()];
  expect(shot(r.el)).toEqual(shot(left.el));
  expect(r.el.clientHeight).toBeGreaterThan(0);
  r.rerender(draw({ lineWidth: 6, height: 90, theme: 'dark' }));
  expect(shot(r.el)).not.toEqual(shot(left.el));
  r.rerender(draw({ lineWidth: null, height: null, theme: null }));
  expect(shot(r.el)).toEqual(shot(left.el));
});

/** How far right of its ring the text of the one note stands, in px. */
const noteOff = (el: HTMLElement) => {
  const own = [...el.querySelectorAll('div')];
  const text = own.find(e => e.style.paintOrder === 'stroke')!;
  const ring = own.find(e => e.style.borderRadius === '50%' && e.style.borderWidth === '1.5px')!;
  const middle = (e: Element) => (e.getBoundingClientRect().left + e.getBoundingClientRect().right) / 2;
  return middle(text) - middle(ring);
};
/** Live data that rises, with the notes in a list made anew. The point is too high at first for a text above it. */
const live = (n: number, text = 'High') => ({
  data: Array.from({ length: n }, (_, x) => ({ x, v: x ? 20 + (n - 5) * 10 : 0 })),
  x: 'x',
  y: 'v',
  yAxis: { domain: 'data' as const },
  notes: [{ x: 2, y: 19.5, text, ring: true }],
  width: 400,
  height: 300,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  legend: false,
  animate: false,
});

test('the notes of a LineChart keep their chart and their side over live data, with a list made anew at each render', async () => {
  const onError = vi.fn();
  const node = (own: object) => h(LineChart, { onError, ...own } as never);
  const r = render(node(live(5)));
  onTestFinished(r.unmount);
  const canvas = r.el.querySelector('canvas');
  expect(noteOff(r.el)).toBeGreaterThan(10);
  for (const n of [6, 7]) {
    await nextFrame();
    r.rerender(node(live(n)));
    expect(noteOff(r.el)).toBeGreaterThan(10);
  }
  const fresh = render(node(live(7)));
  onTestFinished(fresh.unmount);
  expect(Math.abs(noteOff(fresh.el))).toBeLessThan(1);
  r.rerender(node(live(7, 'Higher')));
  expect(r.el.textContent).toContain('Higher');
  r.rerender(node({ ...live(7), notes: [{ x: 2, y: 1, text: '' }] }));
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
    'lineChart: notes[0].text takes a string that is not empty',
  ]);
  expect(r.el.textContent).toContain('Higher');
  r.rerender(node({ ...live(7), notes: undefined }));
  expect(r.el.textContent).not.toContain('High');
  expect(r.el.querySelector('canvas')).toBe(canvas);
});

test('notes reach a HistogramChart, a BoxPlotChart, a CandlestickChart and a HeatmapChart, and a rerender without them takes them off', () => {
  for (const [C, own, point] of [
    [HistogramChart, { data: [1, 2, 2, 5] }, { x: 3, y: 1 }],
    [BoxPlotChart, { data: [1, 5, 9] }, { x: 0, y: 5 }],
    [
      CandlestickChart,
      { data: [1, 2, 3].map(x => ({ x, open: 3, high: 9, low: 1, close: 6 })), x: 'x' },
      { x: 2, y: 5 },
    ],
    [
      HeatmapChart,
      { data: ['a', 'b', 'c'].map(x => ({ x, y: x, v: 1 })), x: 'x', y: 'y' },
      { x: 'b', y: 'b' },
    ],
  ] as const) {
    const props = { ...own, width: 400, height: 300, animate: false, notes: [{ ...point, text: 'Here' }] };
    const node = (more: object) => h(C as FunctionComponent<object>, { ...props, ...more });
    const r = render(node({}));
    onTestFinished(r.unmount);
    const canvas = r.el.querySelector('canvas');
    expect(r.el.textContent).toContain('Here');
    r.rerender(node({ notes: undefined }));
    expect(r.el.textContent).not.toContain('Here');
    expect(r.el.querySelector('canvas')).toBe(canvas);
  }
});

/** The texts of the notes written, in order. */
const notesIn = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(e => e.style.paintOrder === 'stroke').map(e => e.textContent);
/** A Plot's options with its marks and axes made anew, as an inline render makes them. */
const inline = (up = 20) => ({
  width: 400,
  height: 300,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  x: { domain: [0, 4] as [number, number], label: '' },
  y: { domain: [0, up] as [number, number], label: '' },
  marks: [line({ key: 'a', x: [0, 4], y: [1, 1], color: '#2563eb', label: 'a' })],
});

test('the notes of a Plot stand in place of those of one notes() in use, on that Plot alone, and give them back; a BarePlot has the ones in use', () => {
  const onError = vi.fn();
  const n = notes([{ x: 2, y: 12, text: 'Own' }]);
  const use = [n];
  const plotted = (own: object = {}) => h(Plot, { ...inline(), animate: false, use, onError, ...own });
  const bare = render(
    h(BarePlot, { ...inline(), use, onError, notes: [{ x: 2, y: 12, text: 'Prop' }] } as never),
  );
  const r = render(plotted());
  onTestFinished(() => [bare, r].forEach(k => k.unmount()));
  const canvas = r.el.querySelector('canvas');
  const both = () => [notesIn(r.el), notesIn(bare.el)];
  expect(both()).toEqual([['Own'], ['Own']]);
  r.rerender(plotted({ notes: [{ x: 2, y: 12, text: 'Prop' }] }));
  expect(both()).toEqual([['Prop'], ['Own']]);
  n.set([{ x: 2, y: 12, text: 'Later' }]);
  expect(both()).toEqual([['Prop'], ['Later']]);
  r.rerender(plotted({ notes: [{ x: 'a', y: 12, text: 'Wrong' }] }));
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual(['mount: notes[0].x takes a number']);
  expect(both()).toEqual([['Prop'], ['Later']]);
  r.rerender(plotted());
  expect(both()).toEqual([['Later'], ['Later']]);
  expect(r.el.querySelector('canvas')).toBe(canvas);
  expect(onError).toHaveBeenCalledTimes(1);
});

test('the notes of a Plot made anew at each render keep the side of one, and the open box, the button and the focus of another', async () => {
  const wide = 'Donaudampfschifffahrtsgesellschaft'.repeat(3);
  const node = (up: number) =>
    h(
      StrictMode,
      null,
      h(Plot, {
        ...inline(up),
        animate: false,
        notes: [
          { x: 2, y: 19.5, text: 'High', ring: true },
          { x: 1, y: 5, text: wide, ring: true },
        ],
      }),
    );
  const r = render(node(20));
  onTestFinished(r.unmount);
  const canvas = r.el.querySelector('canvas');
  expect(noteOff(r.el)).toBeGreaterThan(10);
  const button = r.el.querySelector<HTMLElement>('button[aria-label]')!;
  await nextFrame();
  r.rerender(node(40));
  expect(noteOff(r.el)).toBeGreaterThan(10);
  // The first report of the size observer closes an open box.
  await twoFrames();
  button.focus();
  const open = () =>
    [...r.el.querySelectorAll<HTMLElement>('div[aria-hidden=true]')].some(
      e => e.style.display !== 'none' && e.textContent === wide && e.style.zIndex === '100',
    );
  expect(open()).toBe(true);
  for (let i = 0; i < 2; i++) {
    r.rerender(node(40));
    await nextFrame();
    expect(open()).toBe(true);
    expect(r.el.querySelector('button[aria-label]')).toBe(button);
    expect(document.activeElement).toBe(button);
  }
  expect(r.el.querySelector('canvas')).toBe(canvas);
});
