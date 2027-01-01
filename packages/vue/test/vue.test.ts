import {
  a11y,
  arcs,
  bar,
  dark,
  dots,
  legend,
  light,
  hoverFocus,
  line,
  monotoneX,
  notes,
  sync as coreSync,
  ticked,
  toBlob,
  whenSettled,
  zoom,
  type ChartRef,
  type Feature,
  type Hover,
  type Layout,
} from 'swiftplot';
import {
  createApp,
  createSSRApp,
  defineComponent,
  Fragment,
  h,
  inject,
  nextTick,
  provide,
  ref,
  shallowRef,
  Suspense,
  Teleport,
  version,
  type Component,
} from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';

import { barChart, comboChart, lineChart, mount as mountChart, mountBare } from 'swiftplot/charts';
import shipped from '../styles.css?raw';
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
import { groupOf, keys, said } from '../../core/test/keyboard.js';
import '../../core/src/endText.js';
import '../../core/src/loupe.js';
import '../../core/src/navigator.js';
import '../../core/src/notes.js';
import '../../core/src/syncing.js';
import { BarePlot } from '../src/bare.js';
import * as components from '../src/index.js';
import { bind, type Declared } from '../src/bind.js';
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
  beside,
  place,
} from '../src/index.js';
import {
  callsWith,
  click,
  decode,
  drag,
  easyDefaults,
  entriesOf,
  failingOnB,
  fake,
  host,
  hover,
  loupeBox,
  loupeTexts,
  stripOf,
  middleOf,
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
  zoom?: boolean | { axes: string };
  tooltip?: boolean;
  width?: number;
  height?: number;
};
type Row = { x: number; a: number };

const flag = { type: [Boolean, Object], default: undefined };
const declared = (): Declared<Props> => ({
  data: null,
  label: null,
  zoom: flag,
  tooltip: { type: Boolean, default: undefined },
  width: null,
  height: null,
});
/** The red line covers the pixel at least mostly (its edges are blended with the background). */
const red = (p: number[]) => p[0]! > 200 && p[1]! < 120 && p[2]! < 120;
const ZERO = { top: 0, right: 0, bottom: 0, left: 0 };
const rows = (f: (x: number) => number): Row[] => Array.from({ length: 11 }, (_, x) => ({ x, a: f(x) }));
// Drawn at once: these tests read pixels straight after the chart is made.
const look = { colors: ['#ff0000'], yAxis: { domain: [0, 1] }, margin: ZERO, animate: false };
const canvasOf = (el: HTMLElement) => el.querySelector('canvas')!;
const heightOf = (el: HTMLElement) => [el.clientHeight, canvasOf(el).style.height];

const styles = document.head.appendChild(document.createElement('style'));
styles.textContent =
  '.tall, #detail { height: 450px } .over { height: 450px !important } .padded { padding: 16px 0 }' +
  ' .responsive { max-width: 100%; max-height: 100% }';

const mounted: (() => void)[] = [];
const mount = (C: Component, props: () => Record<string, unknown>, container?: HTMLElement) => {
  const r = render(() => h(C, props()), container);
  mounted.push(r.unmount);
  return r;
};
afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
});

test.runIf(import.meta.env.VITE_PEER)('runs on the vue the config names', () => {
  expect(version).toBe(import.meta.env.VITE_PEER);
});

test('bind(fake) renders one div, creates the chart on it after mount and destroys it on unmount', () => {
  const { mount: chart, calls } = fake<Props>();
  const data = [1, 2];
  const r = render(() => h(bind(chart, declared), { data, zoom: true }));
  expect([...r.container.children].map(c => c.tagName)).toEqual(['DIV']);
  expect(calls.create).toHaveLength(1);
  expect(calls.create[0]!.el).toBe(r.el);
  expect(calls.create[0]!.props).toStrictEqual({ data, zoom: true });
  r.unmount();
  expect(calls.destroy).toBe(1);
  expect(r.container.innerHTML).toBe('');
});

test('changes in one tick give one update; a prop set back to undefined is sent as undefined; no change, no call', async () => {
  const { mount: chart, calls } = fake<Props>();
  const Chart = bind(chart, declared);
  const label = ref('a');
  const zoom = ref<boolean>();
  const tick = ref(0);
  const data = [1];
  mount(Chart, () => (tick.value, { data, label: label.value, zoom: zoom.value }));
  tick.value++;
  await nextTick();
  expect(calls.update).toEqual([]);
  label.value = 'b';
  zoom.value = true;
  await nextTick();
  expect(calls.update).toStrictEqual([{ label: 'b', zoom: true }]);
  zoom.value = undefined;
  await nextTick();
  expect(calls.update).toStrictEqual([{ label: 'b', zoom: true }, { zoom: undefined }]);
});

test('class, style and id go to the host only, and changing them calls no update', async () => {
  const { mount: chart, calls } = fake<Props>();
  const cls = ref('a');
  const data = [1];
  const sized = ref<{ width?: number; style?: object }>({});
  const r = mount(bind(chart, declared), () => ({
    data,
    class: cls.value,
    id: 'c',
    width: sized.value.width,
    style: { color: 'red', ...sized.value.style },
  }));
  expect([r.el.className, r.el.style.color, r.el.id]).toEqual(['a', 'red', 'c']);
  expect(calls.create[0]!.props).toStrictEqual({ data });
  cls.value = 'b';
  await nextTick();
  expect(r.el.className).toBe('b');
  expect(calls.update).toEqual([]);
  for (const s of [
    { width: 300 },
    { width: 300, style: { height: '50px' } },
    { width: 300, style: { color: 'blue', height: '50px' } },
  ]) {
    sized.value = s;
    await nextTick();
  }
  expect(calls.update).toStrictEqual([{}, {}]);
});

test("the chart gets the app's own array, not a proxy, and a re-render with the same ref sends nothing", async () => {
  const { mount: chart, calls } = fake<Props>();
  const made = [{ x: 1, a: 1 }];
  const data = ref(made);
  const tick = ref(0);
  mount(bind(chart, declared), () => (tick.value, { data: data.value }));
  expect(calls.create[0]!.props.data).toBe(made);
  tick.value++;
  await nextTick();
  expect(calls.update).toEqual([]);
});

test('with a shallowRef, replacing the array redraws and changing it in place does not until dataVersion changes', async () => {
  const data = shallowRef(rows(() => 0.5));
  const dataVersion = ref(0);
  const r = mount(LineChart, () => ({
    data: data.value,
    dataVersion: dataVersion.value,
    width: 100,
    height: 100,
    ...look,
  }));
  expect(red(pixel(r.el, 50, 50))).toBe(true);
  data.value = rows(() => 0.25);
  await nextTick();
  expect(red(pixel(r.el, 50, 75))).toBe(true);
  data.value.splice(0, Infinity, ...rows(() => 0.5));
  await nextTick();
  expect(red(pixel(r.el, 50, 75))).toBe(true);
  dataVersion.value++;
  await nextTick();
  expect(red(pixel(r.el, 50, 50))).toBe(true);
});

test('booleans: a bare zoom attribute is true, an absent tooltip is undefined, an object zoom passes as it is', () => {
  const { mount: chart, calls } = fake<Props>();
  const Chart = bind(chart, declared);
  mount(Chart, () => ({ zoom: '' }));
  mount(Chart, () => ({ zoom: { axes: 'xy' } }));
  expect(calls.create.map(c => c.props)).toStrictEqual([{ zoom: true }, { zoom: { axes: 'xy' } }]);
});

test('a bare cumulative attribute draws running totals, and a histogram takes the text share', () => {
  const line = mount(LineChart, () => ({
    data: rows(() => 0.1),
    cumulative: '',
    width: 100,
    height: 100,
    ...look,
  }));
  expect(red(pixel(line.el, 50, 40))).toBe(true);
  const share = mount(HistogramChart, () => ({
    data: [0, 0.1, 0.2, 10],
    bins: [0, 5, 10],
    cumulative: 'share',
    width: 100,
    height: 100,
    ...look,
  }));
  expect([red(pixel(share.el, 25, 10)), red(pixel(share.el, 25, 40)), red(pixel(share.el, 75, 10))]).toEqual([
    false,
    true,
    true,
  ]);
});

test('a bare zoom attribute zooms the real chart and an absent tooltip still shows', async () => {
  const step = rows(x => (x <= 5 ? 0.5 : 0.25));
  const r = mount(LineChart, () => ({ data: step, zoom: '', width: 100, height: 100, ...look }));
  expect(red(pixel(r.el, 50, 50))).toBe(true);
  wheel(r.el, 80, 50, -300, { ctrlKey: true });
  await twoFrames();
  expect(red(pixel(r.el, 50, 75))).toBe(true);

  const tipped = mount(LineChart, () => ({ data: step, width: 100, height: 100, ...look }));
  const shown = tipOf(tipped.el);
  hover(tipped.el, 50, 50);
  expect(shown()).toBe(true);
});

test('crosshair reaches LineChart, AreaChart and ComboChart, absent or bare draws the line, and :tooltip="false" keeps it and the dim', async () => {
  const data = rows(() => 0.5).map(r => ({ ...r, b: 0.2 }));
  const given = ref<Record<string, unknown>>({ tooltip: false });
  const box = {
    data,
    x: 'x',
    width: 100,
    height: 100,
    legend: false,
    ...look,
    colors: ['#ff0000', '#0000ff'],
  };
  const charts = [
    mount(LineChart, () => ({ ...box, y: ['a', 'b'], ...given.value })),
    mount(AreaChart, () => ({ ...box, y: ['a', 'b'], ...given.value })),
    mount(ComboChart, () => ({ ...box, lines: ['a', 'b'], ...given.value })),
  ];
  const lines = () =>
    charts.map(c => [...c.el.querySelectorAll('div')].some(d => d.style.borderLeftStyle === 'dashed'));
  const urls = () => charts.map(c => canvasOf(c.el).toDataURL());
  const rest = urls();
  for (const c of charts) hover(c.el, 50, 50);
  expect(urls().map((u, i) => u !== rest[i])).toEqual([true, true, true]);
  expect(lines()).toEqual([true, true, true]);
  given.value = { crosshair: false };
  await nextTick();
  expect(lines()).toEqual([false, false, false]);
  given.value = { crosshair: '' };
  await nextTick();
  expect(lines()).toEqual([true, true, true]);
  for (const c of charts) expect(c.el.querySelector('[crosshair]')).toBeNull();
});

test('navigator reaches LineChart and Plot, bare or as options, takes a new height and is gone once left out', async () => {
  const data = rows(x => x / 10);
  const given = ref<Record<string, unknown>>({ navigator: '' });
  const box = { width: 400, height: 300, animate: false };
  const marks = [line({ x: data.map(d => d.x), y: data.map(d => d.a), color: '#ff0000' })];
  const charts = [
    mount(LineChart, () => ({ ...box, data, x: 'x', y: 'a', ...given.value })),
    mount(Plot, () => ({ ...box, marks, ...given.value })),
  ];
  const heights = () => charts.map(c => stripOf(c.el)?.style.height);
  expect(heights()).toEqual(['40px', '40px']);
  given.value = { navigator: { height: 24 } };
  await nextTick();
  expect(heights()).toEqual(['24px', '24px']);
  given.value = {};
  await nextTick();
  expect(heights()).toEqual([undefined, undefined]);
});

test('text writes the names at the ends of a LineChart and an AreaChart, bare, as a part or as options, and is gone once left out', async () => {
  const data = [1950, 1986, 2022].map((x, i) => ({ x, a: 1 + i, b: 9 - i }));
  const box = { data, x: 'x', y: ['a', 'b'], width: 600, height: 300, animate: false };
  const given = ref<Record<string, unknown>>({});
  const charts = [LineChart, AreaChart].map(C => mount(C as Component, () => ({ ...box, ...given.value })));
  const names = () =>
    charts.map(c => [...c.el.querySelectorAll('[role=button]')].map(e => e.textContent).join('|'));
  const alone = () => charts.map(c => c.el.querySelectorAll('[role=group][aria-label=a]').length);
  const canvases = () => charts.map(c => c.el.querySelector('canvas'));
  const give = async (props: Record<string, unknown>) => {
    given.value = props;
    await nextTick();
  };
  expect(names()).toEqual(['a|b', 'a|b']);
  await give({ text: '' });
  expect(names()).toEqual(['a 3|b 7', 'a 3|b 7']);
  const was = canvases();
  await give({ text: { format: (v: number) => `x${v}` } });
  expect(names()).toEqual(['a x3|b x7', 'a x3|b x7']);
  await give({ text: { format: (v: number) => `y${v}` } });
  expect(names()).toEqual(['a y3|b y7', 'a y3|b y7']);
  expect(canvases()).toEqual(was);
  await give({ text: ['value'] });
  expect([names(), alone()]).toEqual([
    ['a|b', 'a|b'],
    [1, 1],
  ]);
  await give({});
  expect([names(), alone()]).toEqual([
    ['a|b', 'a|b'],
    [0, 0],
  ]);
});

test('text writes the names inside the layers of a stacked AreaChart, keeps the legend whole, and goes to the right end and away', async () => {
  const data = [1950, 1986, 2022].map(x => ({ x, a: 9, b: 9 }));
  const box = { data, x: 'x', y: ['a', 'b'], stack: true, width: 600, height: 300, animate: false };
  const text = ref<unknown>({ at: 'inside' });
  const { el } = mount(AreaChart as Component, () => ({ ...box, text: text.value }));
  const seen = async (next: unknown) => {
    text.value = next;
    await nextTick();
    return [
      [...el.querySelectorAll<HTMLElement>('[aria-hidden=true] > div')]
        .filter(e => e.style.textAlign === 'center')
        .map(e => e.textContent)
        .join(),
      [...el.querySelectorAll('[role=button]')].map(e => e.textContent).join(),
    ];
  };
  expect(await seen({ show: 'name', at: 'inside' })).toEqual(['a,b', 'a,b']);
  expect(await seen(true)).toEqual(['', 'a 9,b 9']);
  expect(await seen({ at: 'inside' })).toEqual(['a,b', 'a,b']);
  expect(await seen(undefined)).toEqual(['', 'a,b']);
});

test('loupe reaches LineChart and Plot, bare or as options, takes new options and is gone once left out', async () => {
  const data = rows(x => x / 10);
  const given = ref<Record<string, unknown>>({ loupe: '' });
  const box = { width: 400, height: 300, animate: false };
  const charts = [
    mount(LineChart, () => ({ ...box, data, x: 'x', y: 'a', ...given.value })),
    mount(Plot, () => ({
      ...box,
      marks: [line({ x: data.map(d => d.x), y: data.map(d => d.a), color: '#ff0000' })],
      ...given.value,
    })),
  ];
  const widths = () =>
    charts.map(c => {
      hover(c.el, 60, 150);
      return loupeBox(c.el)?.querySelector('canvas')!.style.width;
    });
  expect(widths()).toEqual(['200px', '200px']);
  for (const c of charts) expect(c.el.querySelector('[loupe]')).toBeNull();
  given.value = { loupe: { size: [60, 40], place: 'top-left' } };
  await nextTick();
  expect(widths()).toEqual(['60px', '60px']);
  given.value = { loupe: { size: [70, 40], place: () => ({ left: 5, top: 6 }) } };
  await nextTick();
  expect(widths()).toEqual(['70px', '70px']);
  for (const c of charts) expect(loupeBox(c.el)!.parentElement!.style.transform).toBe('translate(5px, 6px)');
  given.value = {};
  await nextTick();
  expect(widths()).toEqual([undefined, undefined]);
});

test.each(LOUPE_HOLDS)(
  "a loupe's functions and place change at each render under a point held by %s, on the same chart and with nothing to onHover",
  async (_, by, tooltip) => {
    const data = rows(x => x / 10);
    const onHover = vi.fn();
    const box = { width: 400, height: 300, animate: false, onHover, tooltip };
    const marks = [line({ x: data.map(d => d.x), y: data.map(d => d.a), color: '#ff0000', label: 'a' })];
    const given = ref<unknown>(true);
    for (const made of [
      () => mount(LineChart, () => ({ ...box, data, x: 'x', y: 'a', loupe: given.value }) as never),
      () => mount(Plot, () => ({ ...box, marks, loupe: given.value }) as never),
    ]) {
      given.value = true;
      const { el } = made();
      if (by === 'pin') {
        hover(el, 60, 150);
        click(el, 60, 150);
      } else {
        groupOf(el).focus();
        await keys('{Home}');
      }
      const check = heldLoupe(el, by, tooltip !== false);
      onHover.mockClear();
      for (const [i, [loupe]] of LOUPE_STEPS.entries()) {
        given.value = loupe;
        await nextTick();
        check(i);
      }
      expect(onHover).not.toHaveBeenCalled();
    }
  },
);

test('a Plot with x: { format } writes the formatted x as the tooltip\'s title, and as the loupe\'s caption with :tooltip="false"', () => {
  let layout!: Layout;
  const shown = (tooltip?: false) => {
    const r = mount(Plot, () => ({
      width: 400,
      height: 300,
      animate: false,
      x: { label: '', domain: [0, 1], format: (v: number) => `day ${v.toFixed(1)}` },
      y: { label: '', domain: [0, 2] },
      marks: [dots({ label: 'a', x: [0.1 + 0.2], y: [1], r: [4], color: '#ff0000' })],
      tooltip,
      loupe: true,
      onLayout: (l: Layout) => (layout = l),
    }));
    hover(r.el, layout.xPx!(0.1 + 0.2), layout.yPx!(1));
    return r.el;
  };
  const on = shown();
  expect(tipBoxOf(on)!.textContent).toBe('day 0.3 · a: 1');
  expect(loupeTexts(on)).toEqual(['day 0.3', '1']);
  const off = shown(false);
  expect(tipBoxOf(off)).toBeFalsy();
  expect(loupeTexts(off)).toEqual(['day 0.3', '1']);
});

test('a bare sparkline attribute takes a LineChart and an AreaChart to the edges with no text, and an object adds the dot', () => {
  const words = (el: HTMLElement) =>
    [...el.querySelectorAll('div')].filter(d => !d.children.length && !d.hidden && d.textContent);
  const data = rows(x => x / 10);
  const tile = { data, width: 120, height: 32, animate: false, colors: ['#ff0000'], fill: false };
  const line = mount(LineChart, () => ({ ...tile, sparkline: '' }));
  const area = mount(AreaChart, () => ({ ...tile, sparkline: '' }));
  const dotted = mount(LineChart, () => ({ ...tile, sparkline: { last: true } }));
  for (const { el } of [line, area, dotted]) expect(words(el)).toEqual([]);
  expect(red(pixel(line.el, 118, 0))).toBe(true);
  expect(red(pixel(area.el, 100, 31))).toBe(true);
  expect(red(pixel(dotted.el, 117, 3))).toBe(true);
  expect(red(pixel(line.el, 117, 3))).toBe(false);
});

test('the declared props must name every chart prop but the callbacks, and nothing else', () => {
  const { mount: chart } = fake<Props & { onClick?: () => void }>();
  // @ts-expect-error -- label is missing
  bind(chart, () => ({ data: null, zoom: flag, tooltip: flag, width: null, height: null }));
  bind(chart, () => ({
    data: null,
    label: null,
    zoom: flag,
    tooltip: flag,
    width: null,
    height: null,
    // @ts-expect-error -- extra is not a chart prop
    extra: null,
  }));
  const more = { extra: null };
  // @ts-expect-error -- nor when it is spread in
  bind(chart, () => ({ ...declared(), ...more }));
  expect(bind(chart, declared)).toBeTypeOf('object');
});

test('bind(lineChart) draws the data', () => {
  const r = mount(LineChart, () => ({ data: rows(() => 0.5), width: 100, height: 100, ...look }));
  expect(red(pixel(r.el, 50, 50))).toBe(true);
});

test('locale reaches the chart, as a LineChart prop and a Plot option, and a change writes the numbers again', async () => {
  const nb = (s: string) => s.replaceAll('_', '\u00a0');
  const locale = ref<string | undefined>('ru-RU');
  const r = mount(LineChart, () => ({
    data: rows(x => 1000 + x * 100),
    width: 300,
    height: 200,
    animate: false,
    locale: locale.value,
  }));
  expect(r.el.textContent).toContain(nb('2_000'));
  locale.value = undefined;
  await nextTick();
  expect(r.el.textContent).toContain('2000');
  const p = mount(Plot, () => ({
    width: 100,
    height: 100,
    frame: 'polar',
    marks: [arcs({ values: [1, 1], colors: ['#ff0000', '#0000ff'], text: true })],
    locale: 'ru-RU',
  }));
  expect(p.el.textContent).toContain(nb('50_%'));
});

test('follow reaches a LineChart: as data arrives v-model:view moves to the new end', async () => {
  const view = ref<{ x: number[] }>({ x: [5, 10] });
  const last = ref(10);
  mount(LineChart, () => ({
    data: Array.from({ length: last.value + 1 }, (_, x) => ({ x, a: 0.5 })),
    width: 100,
    height: 100,
    ...look,
    zoom: true,
    follow: true,
    view: view.value,
    'onUpdate:view': (v: { x: number[] }) => (view.value = v),
  }));
  last.value = 12;
  await settle();
  expect(view.value.x).toEqual([7, 12]);
});

test('focused reaches the chart as a LineChart prop and a Plot option, and null clears it', async () => {
  const data = Array.from({ length: 11 }, (_, x) => ({ x, a: x / 10, b: 1 - x / 10 }));
  const focused = ref<string | null | undefined>();
  const chart = () => ({
    data,
    y: ['a', 'b'],
    width: 300,
    height: 200,
    animate: false,
    focused: focused.value,
  });
  const shot = (el: HTMLElement) => el.querySelector('canvas')!.toDataURL();
  const plain = shot(mount(LineChart, chart).el);
  focused.value = 'a';
  const r = mount(LineChart, chart);
  expect(shot(r.el)).not.toBe(plain);
  focused.value = null;
  await nextTick();
  expect(shot(r.el)).toBe(plain);
  const marks = [
    line({ x: [0, 1], y: [0, 1], color: '#ff0000', width: 4, label: 'a' }),
    line({ x: [0, 1], y: [1, 0], color: '#0000ff', width: 4, label: 'b' }),
  ];
  const plot = (lit?: string) =>
    mount(Plot, () => ({ width: 100, height: 100, dim: 0.3, marks, focused: lit })).el;
  expect(shot(plot('a'))).not.toBe(shot(plot()));
});

test('Plot with an explicit line() draws it 1.5 px and straight, as on 0.18.1, with none of the easy defaults', () => {
  const shot = (o: Partial<Parameters<typeof line>[0]> = {}) => {
    const marks = [line({ x: [0, 5, 10], y: [1, 3, 1], color: '#ff0000', ...o })];
    return mount(Plot, () => ({ width: 100, height: 100, animate: false, marks }))
      .el.querySelector('canvas')!
      .toDataURL();
  };
  const given = shot();
  expect(given).toBe(shot({ curve: 'linear', width: 1.5 }));
  expect(given).not.toBe(shot({ curve: monotoneX }));
  expect(given).not.toBe(shot({ width: 2 }));
});

test('Plot with an explicit bar() draws it square, as on 0.18.1, not with the easy 4 px radius', () => {
  const shot = (o: { radius?: number } = {}) => {
    const marks = [bar({ x1: [2], x2: [8], y: [3], color: '#ff0000', ...o })];
    return mount(Plot, () => ({ width: 100, height: 100, animate: false, marks }))
      .el.querySelector('canvas')!
      .toDataURL();
  };
  const given = shot();
  expect(given).toBe(shot({ radius: 0 }));
  expect(given).not.toBe(shot({ radius: 4 }));
});

test('the default tooltip of Plot reads the step under the pointer, and the nearest row once a line is straight', async () => {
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
  const curve = ref<'step' | 'linear'>('step');
  const r = mount(Plot, () => ({ ...box, marks: marks(curve.value) }));
  hover(r.el, 270, 100);
  expect(tipLines(r.el)).toEqual(['2', 'v: 35']);
  curve.value = 'linear';
  await nextTick();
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
    const r = mount(C, () => ({ ...frame, marks, theme, tooltip: tip }));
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

test('focused takes a list and { ids, pin } on LineChart, Plot and BarePlot, and an onHover that pins an arm keeps it lit until pin is left out', async () => {
  const data = Array.from({ length: 11 }, (_, x) => ({ x, a: 1, b: 2, c: 3 }));
  const props = {
    data,
    y: ['a', 'b', 'c'],
    width: 300,
    height: 200,
    animate: false,
    crosshair: false,
    legend: false,
    yAxis: { domain: [0, 4] },
  };
  const shot = (el: HTMLElement) => el.querySelector('canvas')!.toDataURL();
  const lineShot = (focused?: unknown) => shot(mount(LineChart, () => ({ ...props, focused })).el);
  expect(lineShot(['a'])).toBe(lineShot('a'));
  expect(lineShot({ ids: ['a', 'b'] })).not.toBe(lineShot());
  const marks = [
    line({ x: [0, 1], y: [0, 1], color: '#ff0000', width: 4, label: 'a' }),
    line({ x: [0, 1], y: [1, 0], color: '#0000ff', width: 4, label: 'b' }),
  ];
  for (const [, Door] of DOORS) {
    const plot = (focused?: unknown) =>
      shot(mount(Door, () => ({ width: 100, height: 100, dim: 0.3, marks, focused })).el);
    expect(plot(['a'])).toBe(plot('a'));
    expect(plot({ ids: ['a'], pin: true })).not.toBe(plot());
  }

  let layout: Layout | undefined;
  const arm = ref<string[]>();
  const pin = ref(true);
  const r = mount(LineChart, () => ({
    ...props,
    onLayout: (l: Layout) => (layout = l),
    onHover: (hovered: Hover | null) => hovered && (arm.value = ['a', 'b']),
    focused: arm.value && (pin.value ? { ids: arm.value, pin: true } : { ids: arm.value }),
  }));
  await point(r.el, layout!.xPx!(5), layout!.yPx!(1));
  await nextTick();
  expect(shot(r.el)).toBe(lineShot({ ids: ['a', 'b'], pin: true }));
  pin.value = false;
  await nextTick();
  expect(shot(r.el)).toBe(lineShot('a'));

  const bare = {
    width: 300,
    height: 200,
    dim: 0.3,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 4], label: '' },
    marks: (['a', 'b', 'c'] as const).map((k, i) =>
      line({
        x: data.map(r => r.x),
        y: data.map(r => r[k]),
        label: k,
        color: ['#ff0000', '#0000ff', '#00ff00'][i]!,
      }),
    ),
  };
  const bareShot = (focused?: unknown) => shot(mount(BarePlot, () => ({ ...bare, focused })).el);
  const use = [hoverFocus()];
  const bareArm = ref<string[]>();
  pin.value = true;
  const b = mount(BarePlot, () => ({
    ...bare,
    use,
    onLayout: (l: Layout) => (layout = l),
    onHover: (hovered: Hover | null) => hovered && (bareArm.value = ['a', 'b']),
    focused: bareArm.value && (pin.value ? { ids: bareArm.value, pin: true } : { ids: bareArm.value }),
  }));
  await point(b.el, layout!.xPx!(5), layout!.yPx!(1));
  await nextTick();
  expect(shot(b.el)).toBe(bareShot({ ids: ['a', 'b'], pin: true }));
  expect(shot(b.el)).not.toBe(bareShot('a'));
  pin.value = false;
  await nextTick();
  expect(shot(b.el)).toBe(bareShot('a'));
});

test('CSS variables set on an ancestor reach a LineChart, and a Plot takes them into its theme and its export', async () => {
  const inside = varied();
  const r = mount(
    LineChart,
    () => ({ data: rows(() => 0.5), width: 100, height: 100, animate: false }),
    inside(),
  );
  expect(texts(r.el)).toContain('rgb(16, 32, 48)');
  const plotted = shallowRef<ChartRef | null>(null);
  const plot = (container?: HTMLElement) =>
    mount(
      Plot,
      () => ({
        ref: plotted,
        width: 100,
        height: 100,
        marks: [dots({ x: [1], y: [1], r: [4], color: '#ff0000' })],
      }),
      container,
    );
  const p = plot(inside());
  await nextTick();
  expect(texts(p.el)).toContain('rgb(16, 32, 48)');
  expect(themeIn(p.el)).toEqual({ ...light, text: '#102030', surface: '#fedcba', border: '#abcdef' });
  expect((await decode(await toBlob(plotted.value, { scale: 1 }))).at(1, 1)).toEqual([254, 220, 186, 255]);
  expect(themeIn(plot().el)).toBe(light);
});

test('grid reaches the chart on every component with axes and Plot, and an absent grid still draws the lines', () => {
  const sized = { width: 100, height: 100, margin: ZERO, animate: false, legend: false };
  const charts: [Component, Record<string, unknown>][] = [
    [LineChart, { data: rows(() => 0.9), yAxis: { domain: [0, 1] } }],
    [HistogramChart, { data: [1, 9, 9, 9, 9, 9, 9, 9] }],
    [BoxPlotChart, { data: [1, 2, 3, 4, 5].map(v => ({ g: 'a', v })), x: 'g', y: 'v' }],
    [
      HeatmapChart,
      {
        data: [
          { x: 'a', y: 'p', v: 1 },
          { x: 'b', y: 'p', v: 2 },
          { x: 'b', y: 'q', v: 3 },
        ],
      },
    ],
    [
      Plot,
      { y: { domain: [0, 1], label: '' }, marks: [line({ x: [0, 1], y: [0.9, 0.9], color: '#ff0000' })] },
    ],
  ];
  const lines = (el: HTMLElement) =>
    Array.from({ length: 100 }, (_, y) => pixel(el, 1, y)).filter(p => String(p) === '238,240,242,255')
      .length;
  for (const [chart, props] of charts) {
    expect(lines(mount(chart, () => ({ ...props, ...sized })).el)).toBeGreaterThan(0);
    expect(lines(mount(chart, () => ({ ...props, ...sized, grid: false })).el)).toBe(0);
  }
});

test('compact reaches a Plot: a hidden axis keeps its grid lines, and a change takes them away', async () => {
  const compact = ref<boolean | undefined>(true);
  const r = mount(Plot, () => ({
    width: 100,
    height: 100,
    margin: ZERO,
    y: { domain: [0, 1], label: '', hidden: true },
    marks: [line({ x: [0, 1], y: [0.9, 0.9], color: '#ff0000' })],
    compact: compact.value,
  }));
  const lines = () =>
    Array.from({ length: 100 }, (_, y) => pixel(r.el, 1, y)).filter(p => String(p) === '238,240,242,255')
      .length;
  expect(lines()).toBeGreaterThan(0);
  compact.value = undefined;
  await nextTick();
  expect(lines()).toBe(0);
  compact.value = true;
  await nextTick();
  expect(lines()).toBeGreaterThan(0);
});

test("grid='x' reaches every component with axes and Plot as a string, and a bare grid is true", () => {
  const sized = { width: 100, height: 100, margin: ZERO, animate: false, legend: false };
  const charts: [Component, Record<string, unknown>][] = [
    [LineChart, { data: rows(() => 0.9), yAxis: { domain: [0, 1] } }],
    [HistogramChart, { data: [1, 9, 9, 9, 9, 9, 9, 9] }],
    [
      BoxPlotChart,
      {
        data: [1, 2, 3, 4, 5].flatMap(v => [
          { g: 'a', v },
          { g: 'b', v: v / 2 },
        ]),
        x: 'g',
        y: 'v',
      },
    ],
    [
      HeatmapChart,
      {
        data: [
          { x: 'a', y: 1, v: 1 },
          { x: 'b', y: 1, v: 2 },
          { x: 'b', y: 2, v: 3 },
        ],
        x: 'x',
        y: 'y',
        value: 'v',
      },
    ],
    [
      Plot,
      { y: { domain: [0, 1], label: '' }, marks: [line({ x: [0, 1], y: [0.9, 0.9], color: '#ff0000' })] },
    ],
  ];
  const isGrid = (p: number[]) => String(p) === '238,240,242,255';
  const down = (el: HTMLElement) =>
    Array.from({ length: 100 }, (_, y) => pixel(el, 1, y)).filter(isGrid).length;
  const across = (el: HTMLElement) =>
    Array.from({ length: 100 }, (_, x) => pixel(el, x, 1)).filter(isGrid).length;
  const warnings = vi.spyOn(console, 'warn');
  onTestFinished(() => warnings.mockRestore());
  for (const [chart, props] of charts) {
    const x = mount(chart, () => ({ ...props, ...sized, grid: 'x' })).el;
    expect(across(x)).toBeGreaterThan(0);
    const bare = mount(chart, () => ({ ...props, ...sized, grid: '' })).el;
    expect([across(bare), down(bare) > 0]).toEqual([0, true]);
  }
  expect(warnings).not.toHaveBeenCalled();
});

const group = (el: HTMLElement) => el.querySelector('[role=group]');

test('a11y reaches the chart as a LineChart prop', async () => {
  const on = ref<boolean | undefined>(false);
  const r = mount(LineChart, () => ({
    data: rows(() => 0.5),
    width: 100,
    height: 100,
    animate: false,
    a11y: on.value,
  }));
  expect(group(r.el)).toBeNull();
  on.value = undefined;
  await nextTick();
  expect(group(r.el)).not.toBeNull();
});

const DOORS = [
  ['Plot', Plot, mountChart],
  ['BarePlot', BarePlot, mountBare],
] as const;

const nameOf = (component: string) => component[0]!.toLowerCase() + component.slice(1);

test.each(Object.entries(REACH_KINDS))(
  '%s takes reach, changed and removed, and sends a wrong one to @error',
  async (name, props) => {
    const C = (components as unknown as Record<string, Component>)[name]!;
    const onError = vi.fn();
    const reach = ref<unknown>(40);
    mount(C, () => ({ width: 100, height: 100, animate: false, ...props, onError, reach: reach.value }));
    for (const next of [Infinity, -1, undefined]) {
      reach.value = next;
      await settle();
    }
    expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
      `${nameOf(name)}: reach takes 0 or more`,
    ]);
  },
);

const named = () =>
  (globalThis as Record<symbol, Map<string, unknown> | undefined>)[Symbol.for('swiftplot.sync.1')];

test.each(Object.entries(REACH_KINDS))(
  '%s takes sync as a prop, changed to an equal object and removed, where it has an x axis, and sends it to @error where not',
  async (name, props) => {
    const C = (components as unknown as Record<string, Component>)[name]!;
    const onError = vi.fn();
    const key = `vue kinds: ${name}`;
    const sync = ref<unknown>(key);
    const refused = AXISLESS.includes(name);
    mount(C, () => ({ width: 100, height: 100, animate: false, ...props, onError, sync: sync.value }));
    expect(named()?.has(key) ?? false).toBe(!refused);
    sync.value = { key };
    await settle();
    expect(named()?.has(key) ?? false).toBe(!refused);
    sync.value = undefined;
    await settle();
    expect(named()?.has(key) ?? false).toBe(false);
    expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual(
      refused ? Array(2).fill(`${nameOf(name)}: sync does not apply, as there is no x axis`) : [],
    );
  },
);

const dashed = (el: Element) => {
  const cross = [...el.querySelectorAll('div')].find(d => d.style.borderLeftStyle === 'dashed');
  return !!cross && cross.style.display !== 'none';
};
const days = [1, 2, 3, 4].map(v => ({ d: `2024-01-0${v}`, v }));

test("a LineChart above a BarChart with one sync: the bars show the tip of the line's day and the line its crosshair at a bar, with no app state", async () => {
  const sync = ref<string | { key: string }>('vue pair');
  const shown = { data: days, x: 'd', y: 'v', width: 200, height: 100, animate: false };
  const r = render(() =>
    h(Fragment, null, [
      h(LineChart as Component, { ...shown, sync: sync.value }),
      h(BarChart as Component, { ...shown, sync: sync.value }),
    ]),
  );
  mounted.push(r.unmount);
  const [lineHost, barHost] = [...r.container.children] as HTMLElement[];
  await point(lineHost!, 100, 50);
  expect(tipOf(barHost!)()).toBe(true);
  sync.value = { key: 'vue pair' };
  await settle();
  expect(tipOf(barHost!)()).toBe(true);
  await leave(lineHost!);
  expect(tipOf(barHost!)()).toBe(false);
  await point(barHost!, 100, 50);
  expect(dashed(lineHost!)).toBe(true);
  await leave(barHost!);
  expect(dashed(lineHost!)).toBe(false);
});

test.each(DOORS)('a %s takes sync, changed and removed', async (_, Plot) => {
  const marks = [line({ x: [0, 5, 10], y: [0.2, 0.5, 0.8], label: 'a', color: '#ff0000' })];
  const tooltip = { mode: 'x', title: String, value: String };
  const sync = ref<string | undefined>('vue doors');
  const sender = mount(Plot, () => ({ ...plotted, marks, tooltip, sync: 'vue doors' }));
  const r = mount(Plot, () => ({ ...plotted, marks, tooltip, sync: sync.value }));
  await point(sender.el, 100, 50);
  expect(dashed(r.el)).toBe(true);
  await leave(sender.el);
  sync.value = undefined;
  await settle();
  await point(sender.el, 100, 50);
  expect(dashed(r.el)).toBe(false);
  await leave(sender.el);
});

test('v-model:view on a receiver of sync with view follows the window another LineChart zooms to', async () => {
  const key = coreSync();
  const view = ref<{ x: number[] }>();
  const sent = vi.fn();
  const shown = {
    data: rows(() => 0.5),
    zoom: true,
    width: 100,
    height: 100,
    ...look,
    sync: { key, view: true },
  };
  const sender = mount(LineChart, () => ({ ...shown, 'onUpdate:view': sent }));
  mount(LineChart, () => ({
    ...shown,
    view: view.value,
    'onUpdate:view': (v: { x: number[] }) => (view.value = v),
  }));
  wheel(sender.el, 50, 50, -300, { ctrlKey: true });
  await settle();
  const x = view.value!.x;
  expect(x[1]! - x[0]!).toBeLessThan(10);
  expect(x).toEqual(sent.mock.lastCall?.[0].x);
  expect(sent).toHaveBeenCalledTimes(1);
});

test('a LineChart with a view of its own shows the window another zooms to through v-model:view, and not without it', async () => {
  const key = coreSync();
  const shown = {
    data: rows(() => 0.5),
    zoom: true,
    width: 100,
    height: 100,
    ...look,
    sync: { key, view: true },
  };
  const sender = mount(LineChart, () => shown);
  const view = ref({ x: [2, 4] });
  const layouts: Layout[] = [];
  const kept = vi.fn();
  mount(LineChart, () => ({
    ...shown,
    view: view.value,
    'onUpdate:view': (v: { x: number[] }) => (view.value = v),
    onLayout: (l: Layout) => (layouts[0] = l),
  }));
  mount(LineChart, () => ({
    ...shown,
    view: { x: [2, 4] },
    'onUpdate:view': kept,
    onLayout: (l: Layout) => (layouts[1] = l),
  }));
  wheel(sender.el, 50, 50, -300, { ctrlKey: true });
  await settle();
  const { x } = view.value;
  expect(x[1]! - x[0]!).toBeLessThan(10);
  expect(kept.mock.lastCall?.[0].x).toEqual(x);
  const ends = (l: Layout, [lo, hi]: number[]) => [l.xPx!(lo!), l.xPx!(hi!)].map(Math.round);
  expect([ends(layouts[0]!, x), ends(layouts[1]!, [2, 4])]).toEqual([
    [0, 100],
    [0, 100],
  ]);
});

test('dates as text in view and xAxis.domain reach a LineChart and a BarChart, at first and on a change', async () => {
  const day = (d: number) => Date.UTC(2026, 9, d);
  const data = Array.from({ length: 9 }, (_, i) => ({ d: `2026-10-0${i + 1}`, a: i }));
  const ends = ['2026-10-02', '2026-10-05'] as const;
  let layout: Layout | undefined;
  const shown = { data, x: 'd', y: 'a', width: 200, height: 100, animate: false } as const;
  const onLayout = (l: Layout) => void (layout = l);
  const props = ref<object>({ view: { x: ends } });
  mount(LineChart, () => ({ ...shown, onLayout, ...props.value }));
  expect(layout!.x!.domain).toEqual([day(2), day(5)]);
  props.value = { view: {}, xAxis: { domain: ends } };
  await nextTick();
  expect(layout!.x!.domain).toEqual([day(2), day(5)]);
  mount(BarChart, () => ({ ...shown, onLayout, view: { x: ends } }));
  expect(layout!.x!.domain).toEqual([0.5, 4.5]);
});

test('Vue re-exports sync', () => {
  expect(components.sync).toBe(coreSync);
});

test.each(DOORS)('a %s hands reach to onHover, changed and removed', async (_, Plot) => {
  const onHover = vi.fn<(h: Hover | null) => void>();
  const reach = ref<number | undefined>(40);
  const r = mount(Plot, () => ({
    ...plotted,
    width: 100,
    marks: dot(),
    animate: false,
    onHover,
    reach: reach.value,
  }));
  // The dot is at (50, 50).
  const row = async (y: number) => (await point(r.el, 50, y), onHover.mock.lastCall?.[0]?.hit?.row);
  expect(await row(81)).toBe(0);
  reach.value = 10;
  await nextTick();
  expect(await row(80)).toBeUndefined();
  reach.value = undefined;
  await nextTick();
  expect([await row(65), await row(79)]).toEqual([0, undefined]);
});

test.each(DOORS)('a %s takes a11y() in use', (_, Plot) => {
  const p = mount(Plot, () => ({
    width: 100,
    height: 100,
    marks: [dots({ x: [1], y: [1], r: [4], color: '#ff0000' })],
    use: [a11y({ mode: 'x', title: String, value: String })],
  }));
  expect(group(p.el)).not.toBeNull();
});

test.each(DOORS)(
  'a %s given new inline a11y and table tips keeps its chart and zoom, and reads the new text',
  async (_, Plot) => {
    let made = 0;
    const count: Feature = () => (made++, { destroy() {} });
    const onViewChange = vi.fn();
    const marks = [line({ label: 'a', x: [0, 0.5, 1], y: [2, 3, 4], color: '#ff0000' })];
    const p = ref('p');
    const r = mount(Plot, () => {
      const at = p.value;
      const tip = {
        mode: 'x',
        title: (x: number) => `${at}${x}`,
        value: (y: number) => `${at}${y}`,
      } as const;
      return {
        width: 100,
        height: 100,
        margin: ZERO,
        marks,
        use: [zoom(), count],
        'onUpdate:view': onViewChange,
        a11y: tip,
        table: { tip, label: 'Rows' },
      };
    });
    wheel(r.el, 50, 50, -300, { ctrlKey: true });
    await twoFrames();
    const zoomed = onViewChange.mock.calls.length;
    expect(zoomed).toBeGreaterThan(0);
    r.el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    p.value = 'q';
    await nextTick();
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
  'a %s given new data and a new inline tooltip writes the new text on the same chart',
  async (_, Plot) => {
    const p = ref('p');
    const last = ref(4);
    const r = mount(Plot, () => {
      const at = p.value;
      return {
        width: 100,
        height: 100,
        margin: ZERO,
        x: { domain: [0, 1], label: '' },
        y: { domain: [0, 10], label: '' },
        marks: [line({ label: 'a', x: [0, 0.5, 1], y: [2, 3, last.value], color: '#ff0000' })],
        tooltip: {
          mode: 'x',
          title: (x: number) => `${at}${x}`,
          value: (y: number) => `${at}${y}`,
          snap: (x: number) => Math.round(x * 2) / 2,
        },
      };
    });
    const canvas = r.el.querySelector('canvas');
    hover(r.el, 99, 50);
    expect(tipLines(r.el)).toEqual(['p1', 'a: p4']);
    [p.value, last.value] = ['q', 5];
    await nextTick();
    expect(r.el.querySelector('canvas')).toBe(canvas);
    expect(tipLines(r.el)).toEqual(['q1', 'a: q5']);
    hover(r.el, 50, 50);
    expect(tipLines(r.el)).toEqual(['q0.5', 'a: q3']);
  },
);

test('table reaches the chart as a LineChart prop', async () => {
  const on = ref<boolean | undefined>(true);
  const r = mount(LineChart, () => ({
    data: rows(() => 0.5),
    width: 100,
    height: 100,
    animate: false,
    table: on.value,
  }));
  expect(r.el.querySelector('button[aria-expanded]')).not.toBeNull();
  on.value = undefined;
  await nextTick();
  expect(r.el.querySelector('button[aria-expanded]')).toBeNull();
});

test('group reaches the chart as a BarChart prop, and a change of group re-lays the stacks', async () => {
  const group = ref<Record<string, string>>({ p: 'one', q: 'two' });
  const r = mount(BarChart, () => ({
    data: [{ c: 'a', p: 2, q: 2 }],
    x: 'c',
    y: ['p', 'q'],
    stack: true,
    group: group.value,
    colors: ['#ff0000', '#0000ff'],
    width: 100,
    height: 100,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    animate: false,
    legend: false,
    grid: false,
    xAxis: false,
    yAxis: { domain: [0, 4] },
  }));
  expect([pixel(r.el, 30, 80), pixel(r.el, 70, 80), pixel(r.el, 70, 20)[3]]).toEqual([
    [255, 0, 0, 255],
    [0, 0, 255, 255],
    0,
  ]);
  group.value = { p: 'one', q: 'one' };
  await nextTick();
  expect([pixel(r.el, 70, 80), pixel(r.el, 70, 20)]).toEqual([
    [255, 0, 0, 255],
    [0, 0, 255, 255],
  ]);
});

test('horizontal reaches the chart as a BarChart prop, and false stands the bars up again', async () => {
  const horizontal = ref<unknown>('');
  const help = 'Up and down arrows step through the rows.';
  const r = mount(BarChart, () => ({
    data: [{ c: 'a', v: 3 }],
    x: 'c',
    y: 'v',
    width: 300,
    height: 200,
    animate: false,
    horizontal: horizontal.value,
  }));
  expect(r.el.textContent).toContain(help);
  horizontal.value = false;
  await nextTick();
  expect(r.el.textContent).not.toContain(help);
});

test('text reaches the chart as a BarChart prop: a bare attribute is true, a function arrives uncalled, and options write the value', async () => {
  const text = ref<unknown>('');
  const r = mount(BarChart, () => ({
    data: [{ c: 'a', v: 3 }],
    x: 'c',
    y: 'v',
    width: 300,
    height: 200,
    animate: false,
    legend: false,
    xAxis: false,
    yAxis: false,
    text: text.value,
  }));
  expect(r.el.textContent).toContain('3');
  text.value = (v: number) => `n=${v}`;
  await nextTick();
  expect(r.el.textContent).toContain('n=3');
  text.value = { format: { style: 'currency', currency: 'USD' } };
  await nextTick();
  expect(r.el.textContent).toContain('$3.00');
  text.value = undefined;
  await nextTick();
  expect(r.el.textContent).not.toContain('3');
});

test('text reaches the chart as a SankeyChart prop: left out it writes the names, false none, and a mode the values', async () => {
  const text = ref<unknown>(undefined);
  const r = mount(SankeyChart, () => ({
    data: [{ from: 'In', to: 'Out', n: 1234 }],
    width: 300,
    height: 200,
    animate: false,
    text: text.value,
  }));
  expect(r.el.textContent).toContain('In');
  text.value = false;
  await nextTick();
  expect(r.el.textContent).not.toContain('In');
  text.value = 'value';
  await nextTick();
  expect(r.el.textContent).toContain('1,234');
  text.value = ({ share }: { share: number }) => `s=${share}`;
  await nextTick();
  expect(r.el.textContent).toContain('s=1');
});

test('order reaches the chart as a SankeyChart prop and re-lays its column', async () => {
  const order = ref<string[] | undefined>(undefined);
  const r = mount(SankeyChart, () => ({
    data: [
      { from: 'In', to: 'A', n: 1 },
      { from: 'In', to: 'B', n: 1 },
    ],
    width: 300,
    height: 200,
    animate: false,
    order: order.value,
  }));
  const second = () =>
    [...r.el.querySelectorAll('div')]
      .filter(d => d.textContent === 'A' || d.textContent === 'B')
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .map(d => d.textContent);
  expect(second()).toEqual(['A', 'B']);
  order.value = ['B'];
  await nextTick();
  expect(second()).toEqual(['B', 'A']);
});

test('labels reaches the chart as a SankeyChart prop and renames its nodes', async () => {
  const labels = ref<Record<string, string> | undefined>(undefined);
  const r = mount(SankeyChart, () => ({
    data: [{ from: 'in', to: 'out', n: 1 }],
    width: 300,
    height: 200,
    animate: false,
    labels: labels.value,
  }));
  const written = () =>
    [...r.el.querySelectorAll('div')]
      .filter(d => d.style.whiteSpace === 'nowrap' && d.style.textAlign === 'center')
      .map(d => d.textContent);
  expect(written()).toEqual(['in', 'out']);
  labels.value = { in: 'In', out: 'Out' };
  await nextTick();
  expect(written()).toEqual(['In', 'Out']);
});

test("text reaches the chart as a PieChart prop: a bare attribute is true, and 'outside' writes the names", async () => {
  const text = ref<unknown>(undefined);
  const r = mount(PieChart, () => ({
    data: [
      ['Yes', 1],
      ['No', 7],
    ],
    width: 300,
    height: 200,
    animate: false,
    legend: false,
    text: text.value,
  }));
  expect(r.el.textContent).toContain('88%');
  expect(r.el.textContent).not.toContain('Yes');
  text.value = 'outside';
  await nextTick();
  expect(r.el.textContent).toContain('Yes');
  expect(r.el.textContent).toContain('88%');
});

test("an axis label reaches the chart, and false hides the title a series' label gives", async () => {
  const yAxis = ref<{ label: string | false } | undefined>(undefined);
  const r = mount(LineChart, () => ({
    data: [
      { x: 0, a: 1 },
      { x: 1, a: 2 },
    ],
    x: 'x',
    y: { field: 'a', label: 'Apples' },
    width: 300,
    height: 200,
    animate: false,
    yAxis: yAxis.value,
  }));
  expect(r.el.textContent).toContain('Apples');
  yAxis.value = { label: false };
  await nextTick();
  expect(r.el.textContent).not.toContain('Apples');
  yAxis.value = { label: 'Up' };
  await nextTick();
  expect(r.el.textContent).toContain('Up');
});

test('a LineChart follows the class dark on the root with no prop change', async () => {
  const r = mount(LineChart, () => ({ data: rows(() => 0.5), width: 100, height: 100 }));
  const ink = () => [...r.el.querySelectorAll('div')].find(d => d.ariaHidden === 'true')!.style.color;
  const probe = document.createElement('i');
  probe.style.color = dark.text;
  expect(ink()).not.toBe(probe.style.color);
  document.documentElement.classList.add('dark');
  onTestFinished(() => document.documentElement.classList.remove('dark'));
  await twoFrames();
  expect(ink()).toBe(probe.style.color);
});

test('width and height size the host and the chart; a height from style wins over the prop, from a class over the fallback', async () => {
  const data = rows(() => 0.5);
  const sized = mount(LineChart, () => ({ data, width: 400, height: 200 }));
  expect([sized.el.style.width, sized.el.style.height]).toEqual(['400px', '200px']);
  expect([canvasOf(sized.el).style.width, canvasOf(sized.el).style.height]).toEqual(['400px', '200px']);

  expect(heightOf(mount(LineChart, () => ({ data, style: { height: '400px' } })).el)).toEqual([400, '400px']);
  expect(heightOf(mount(LineChart, () => ({ data, style: 'height: 380px' })).el)).toEqual([380, '380px']);
  expect(heightOf(mount(LineChart, () => ({ data, class: 'tall' })).el)).toEqual([450, '450px']);

  const height = ref(200);
  const style = ref<{ height: string }>();
  style.value = { height: '400px' };
  const both = mount(LineChart, () => ({ data, height: height.value, style: style.value }));
  expect(heightOf(both.el)).toEqual([400, '400px']);
  height.value = 250;
  await nextTick();
  await twoFrames();
  expect(heightOf(both.el)).toEqual([400, '400px']);
  style.value = { height: '350px' };
  await nextTick();
  await twoFrames();
  expect(heightOf(both.el)).toEqual([350, '350px']);
  style.value = undefined;
  await nextTick();
  await twoFrames();
  expect(heightOf(both.el)).toEqual([250, '250px']);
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
    LineChart,
    () => ({ data: rows(() => 0.5), width: 400, height: 200, class: 'responsive' }),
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
  expect(heightOf(mount(LineChart, () => ({ data: rows(() => 0.5) }), parent).el)).toEqual([240, '240px']);

  const bare = mount(LineChart, () => ({ data: rows(() => 0.5), ...look }));
  expect(heightOf(bare.el)).toEqual([300, '300px']);
  expect(red(pixel(bare.el, 50, 150))).toBe(true);
  expect(heightOf(mount(LineChart, () => ({ data: rows(() => 0.5), class: 'padded' })).el)).toEqual([
    332,
    '300px',
  ]);

  const { mount: chart, calls } = fake<Props>();
  const sized = host();
  sized.style.height = '240px';
  mount(bind(chart, declared), () => ({}), sized);
  mount(bind(chart, declared), () => ({}));
  expect(calls.create.map(c => c.height)).toEqual([240, 300]);
});

test('the fallback gives way to a height a media query gives later with no prop change, and comes back when it goes', async () => {
  const later = document.head.appendChild(document.createElement('style'));
  const r = mount(LineChart, () => ({ data: rows(() => 0.5), class: 'later' }));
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
    LineChart,
    () => ({ data: rows(() => 0.5) }),
    shadow().appendChild(document.createElement('div')),
  );
  expect(heightOf(inShadow.el)).toEqual([300, '300px']);
  const containers = [document.createElement('div'), document.createElement('div')];
  const detached = containers.map(c => mount(LineChart, () => ({ data: rows(() => 0.5) }), c));
  expect(detached.map(d => canvases(d.el))).toEqual([1, 1]);
  document.body.append(containers[0]!);
  shadow().append(containers[1]!);
  await twoFrames();
  for (const d of detached) expect(heightOf(d.el)).toEqual([300, '300px']);
});

const LAYERED = 'style[data-swiftplot-fallback-layer]';

test("a chart teleported to another window's document mounts there and falls back through that window", async () => {
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const { view, doc, el } = await other();
  const styles = document.querySelectorAll(LAYERED).length;
  const [ourStyle, theirStyle] = [vi.spyOn(view, 'getComputedStyle'), vi.spyOn(window, 'getComputedStyle')];
  const ourWatch = vi.spyOn(view.MutationObserver.prototype, 'observe');
  const theirWatch = vi.spyOn(window.MutationObserver.prototype, 'observe');
  const r = render(() => h(Teleport, { to: el }, [h(LineChart as Component, { data: rows(() => 0.5) })]));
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
  const Chart = bind(fake<Props>().mount, declared);
  const [here, there] = [document.createElement('div'), doc.createElement('div')];
  const [a, b] = [mount(Chart, () => ({}), here).el, mount(Chart, () => ({}), there).el];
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
    LineChart,
    () => ({ data: rows(() => 0.5), class: 'layered' }),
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
    LineChart,
    () => ({ data: rows(() => 0.5), class: 'layered' }),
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
    LineChart,
    () => ({ data: rows(() => 0.5) }),
    root.appendChild(document.createElement('div')),
  );
  const b = mount(
    other(fake<Props>().mount, declared),
    () => ({}),
    root.appendChild(document.createElement('div')),
  );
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

test('the fallback style holds the rule of the shipped styles.css', () => {
  const root = host().attachShadow({ mode: 'open' });
  mount(LineChart, () => ({ data: rows(() => 0.5) }), root.appendChild(document.createElement('div')));
  expect(layered(root)!.textContent).toBe(shipped);
});

test("the fallback style takes the nonce of the first nonced style or stylesheet link, never a script's", async () => {
  const styled = await other();
  nonced(styled.doc, 'script', 'script');
  nonced(styled.doc, 'link', 'icon', { rel: 'icon' });
  nonced(styled.doc, 'style', 'style');
  nonced(styled.doc, 'link', 'link', { rel: 'stylesheet', href: 'data:text/css,' });
  mount(LineChart, () => ({ data: rows(() => 0.5) }), styled.el);
  const shadow = styled.doc.body.appendChild(styled.doc.createElement('div')).attachShadow({ mode: 'open' });
  mount(LineChart, () => ({ data: rows(() => 0.5) }), shadow.appendChild(styled.doc.createElement('div')));
  const linked = await other();
  nonced(linked.doc, 'link', 'link', { rel: 'stylesheet', href: 'data:text/css,' });
  nonced(linked.doc, 'style', 'style');
  mount(LineChart, () => ({ data: rows(() => 0.5) }), linked.el);
  const scripted = await other();
  nonced(scripted.doc, 'script', 'script');
  mount(LineChart, () => ({ data: rows(() => 0.5) }), scripted.el);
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
    LineChart,
    () => ({ data: rows(() => 0.5) }),
    root.appendChild(document.createElement('div')),
  );
  expect(heightOf(r.el)).toEqual([300, '300px']);
  expect(root.querySelectorAll('style')).toHaveLength(1);
  const { doc, el } = await other();
  doc.head.appendChild(doc.createElement('style')).textContent = shipped;
  const filled = mount(LineChart, () => ({ data: rows(() => 0.5) }), el);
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
      mount(LineChart, () => ({ data: rows(() => 0.5) }), root.appendChild(doc.createElement('div'))).el
        .clientHeight,
  );
  expect(charts).toEqual([300, 300]);
  expect([layered(doc), layered(own!), bare!.firstChild]).toEqual([null, null, layered(bare!)]);
});

test('a chart given a height by CSS inserts no fallback style', () => {
  const root = host().attachShadow({ mode: 'open' });
  root.appendChild(document.createElement('style')).textContent = '.sized { height: 200px }';
  const r = mount(
    LineChart,
    () => ({ data: rows(() => 0.5), class: 'sized' }),
    root.appendChild(document.createElement('div')),
  );
  expect(heightOf(r.el)).toEqual([200, '200px']);
  expect(root.querySelectorAll('style')).toHaveLength(1);
});

test('a re-render that changes no sizing keeps the fallback height', async () => {
  const data = shallowRef(rows(() => 0.5));
  const bare = mount(LineChart, () => ({ data: data.value }));
  const parent = host();
  parent.style.height = '240px';
  const filled = mount(LineChart, () => ({ data: data.value }), parent);
  data.value = rows(() => 0.25);
  await nextTick();
  await twoFrames();
  expect(heightOf(bare.el)).toEqual([300, '300px']);
  expect(heightOf(filled.el)).toEqual([240, '240px']);
});

test('a re-render keeps the fallback and the height prop when the style has unset height entries', async () => {
  const data = shallowRef(rows(() => 0.5));
  const expanded = ref(false);
  const conditional = mount(LineChart, () => ({
    data: data.value,
    style: { height: expanded.value ? '400px' : undefined },
  }));
  const nulls = mount(LineChart, () => ({
    data: data.value,
    height: 200,
    style: [{ height: null }, 'height: ;', { height: '' }],
  }));
  expect(heightOf(conditional.el)).toEqual([300, '300px']);
  expect(heightOf(nulls.el)).toEqual([200, '200px']);
  data.value = rows(() => 0.25);
  await nextTick();
  await twoFrames();
  expect(heightOf(conditional.el)).toEqual([300, '300px']);
  expect(heightOf(nulls.el)).toEqual([200, '200px']);
  expanded.value = true;
  await nextTick();
  await twoFrames();
  expect(heightOf(conditional.el)).toEqual([400, '400px']);
  expanded.value = false;
  await nextTick();
  await twoFrames();
  expect(heightOf(conditional.el)).toEqual([300, '300px']);
});

test('a class height that beats the height prop sizes host and canvas alike, and the prop returns when it goes', async () => {
  const cls = ref<string>();
  const r = mount(LineChart, () => ({ data: rows(() => 0.5), height: 200, class: cls.value }));
  expect(heightOf(r.el)).toEqual([200, '200px']);
  cls.value = 'over';
  await nextTick();
  await twoFrames();
  expect(heightOf(r.el)).toEqual([450, '450px']);
  cls.value = undefined;
  await nextTick();
  await twoFrames();
  expect(heightOf(r.el)).toEqual([200, '200px']);
  expect(
    heightOf(mount(LineChart, () => ({ data: rows(() => 0.5), height: 200, class: 'over' })).el),
  ).toEqual([450, '450px']);
});

test('the fallback gives way to a class or id added later, comes back when the id goes and when the height prop goes', async () => {
  const data = rows(() => 0.5);
  const cls = ref<string>();
  const r = mount(LineChart, () => ({ data, class: cls.value }));
  expect(heightOf(r.el)).toEqual([300, '300px']);
  cls.value = 'tall';
  await nextTick();
  await twoFrames();
  expect(heightOf(r.el)).toEqual([450, '450px']);

  const id = ref<string>();
  const byId = mount(LineChart, () => ({ data, id: id.value }));
  id.value = 'detail';
  await nextTick();
  await twoFrames();
  expect(heightOf(byId.el)).toEqual([450, '450px']);
  id.value = undefined;
  await nextTick();
  await twoFrames();
  expect(heightOf(byId.el)).toEqual([300, '300px']);

  const height = ref<number>();
  height.value = 200;
  const prop = mount(LineChart, () => ({ data, height: height.value }));
  expect(heightOf(prop.el)).toEqual([200, '200px']);
  height.value = undefined;
  await nextTick();
  await twoFrames();
  expect(heightOf(prop.el)).toEqual([300, '300px']);
});

const unguessable = (): Row[] => [{ name: 'a' }, { name: 'b' }] as unknown as Row[];
const canvases = (el: Element) => el.querySelectorAll('canvas').length;
const settle = async () => {
  await nextTick();
  await twoFrames();
};
const anyRed = (el: HTMLElement) => {
  const column = document.createElement('canvas').getContext('2d')!;
  column.canvas.width = 1;
  column.canvas.height = 100 * devicePixelRatio;
  column.drawImage(
    canvasOf(el),
    50 * devicePixelRatio,
    0,
    1,
    column.canvas.height,
    0,
    0,
    1,
    column.canvas.height,
  );
  const { data } = column.getImageData(0, 0, 1, column.canvas.height);
  return Array.from({ length: 100 }, (_, y) => Math.floor(y * devicePixelRatio) * 4).some(i =>
    red([...data.subarray(i, i + 4)]),
  );
};

test('v-model:view follows a wheel zoom and moves the chart; every handler of a merged listener is called', async () => {
  const view = ref<{ x: number[] }>();
  const also = vi.fn();
  const step = rows(x => (x <= 5 ? 0.5 : 0.25));
  const r = mount(LineChart, () => ({
    data: step,
    zoom: true,
    width: 100,
    height: 100,
    ...look,
    view: view.value,
    'onUpdate:view': [(v: { x: number[] }) => (view.value = v), also],
  }));
  wheel(r.el, 50, 50, -300, { ctrlKey: true });
  await settle();
  const zoomed = view.value!.x;
  expect(zoomed[1]! - zoomed[0]!).toBeLessThan(10);
  expect(also).toHaveBeenCalledWith(view.value);
  view.value = { x: [6, 10] };
  await settle();
  expect(red(pixel(r.el, 50, 50))).toBe(false);
  expect(red(pixel(r.el, 50, 75))).toBe(true);
});

test('v-model:hidden follows a legend click and hides the series; unbound, the legend hides it itself', async () => {
  const data = rows(() => 0.5).map(r => ({ ...r, b: 0.25 }));
  const hidden = ref<string[]>();
  const props = {
    data,
    y: ['a', 'b'],
    legend: true,
    width: 100,
    height: 100,
    ...look,
    colors: ['#ff0000', '#0000ff'],
  };
  const hideFirst = (el: HTMLElement) => {
    const entry = entriesOf(el)[0]!;
    entry.dispatchEvent(new MouseEvent('click', middleOf(entry)));
  };
  const r = mount(LineChart, () => ({
    ...props,
    hidden: hidden.value,
    'onUpdate:hidden': (h: string[]) => (hidden.value = h),
  }));
  expect(anyRed(r.el)).toBe(true);
  hideFirst(r.el);
  await settle();
  expect(hidden.value).toEqual(['a']);
  expect(anyRed(r.el)).toBe(false);
  hidden.value = [];
  await settle();
  expect(anyRed(r.el)).toBe(true);

  const free = mount(LineChart, () => props);
  hideFirst(free.el);
  await settle();
  expect(anyRed(free.el)).toBe(false);
});

test('a y given as { field, label } shows the label in the legend, and v-model:hidden gives its field', async () => {
  const data = rows(() => 0.5).map(r => ({ ...r, b: 0.25 }));
  const hidden = ref<string[]>();
  const r = mount(LineChart, () => ({
    data,
    y: [{ field: 'a', label: 'Alpha' }, 'b'],
    legend: true,
    width: 100,
    height: 100,
    ...look,
    colors: ['#ff0000', '#0000ff'],
    hidden: hidden.value,
    'onUpdate:hidden': (h: string[]) => (hidden.value = h),
  }));
  expect(entriesOf(r.el).map(e => e.textContent)).toEqual(['Alpha', 'b']);
  const entry = entriesOf(r.el)[0]!;
  entry.dispatchEvent(new MouseEvent('click', middleOf(entry)));
  await settle();
  expect(hidden.value).toEqual(['a']);
});

test('v-model:pointer follows the hover and setting it shows the tooltip', async () => {
  const pointer = ref<{ x: number } | null>();
  const r = mount(LineChart, () => ({
    data: rows(() => 0.5),
    width: 100,
    height: 100,
    ...look,
    pointer: pointer.value,
    'onUpdate:pointer': (p: { x: number } | null) => (pointer.value = p),
  }));
  const shown = tipOf(r.el);
  expect(shown()).toBe(false);
  pointer.value = { x: 5 };
  await settle();
  expect(shown()).toBe(true);
  hover(r.el, 20, 50);
  await nextTick();
  expect(pointer.value!.x).toBeCloseTo(2, 0);
});

test('bind(lineChart) writes empty while it has no data', async () => {
  const data = shallowRef<{ x: number; y: number }[]>([]);
  const r = mount(LineChart, () => ({
    data: data.value,
    empty: 'No data',
    width: 100,
    height: 100,
    animate: false,
  }));
  expect(r.el.textContent).toContain('No data');
  data.value = [
    { x: 0, y: 1 },
    { x: 1, y: 2 },
  ];
  await nextTick();
  expect(r.el.textContent).not.toContain('No data');
});

test('PieChart takes stroke and strokeWidth as props, and outlines its slices with them', async () => {
  const stroke = ref<string>();
  const pie = mount(PieChart, () => ({
    data: [1, 1],
    width: 100,
    height: 100,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    colors: ['none', '#0000ff'],
    legend: false,
    animate: false,
    text: false,
    stroke: stroke.value,
    strokeWidth: 2,
  }));
  expect(pixel(pie.el, 89, 50)[3]).toBe(0);
  stroke.value = '#ff0000';
  await nextTick();
  expect(red(pixel(pie.el, 89, 50))).toBe(true);
  expect(pie.el.querySelector('[stroke], [stroke-width], [strokewidth]')).toBeNull();
});

test("BarChart takes color as a prop and redraws each bar in its row's colour", async () => {
  const inked = ref(false);
  const data = [
    { c: 'a', v: 1, ink: '#0000ff' },
    { c: 'b', v: 1, ink: '#00ff00' },
  ];
  const bars = mount(BarChart, () => ({
    data: inked.value ? data : data.map(({ c, v }) => ({ c, v })),
    x: 'c',
    y: 'v',
    width: 100,
    height: 100,
    legend: false,
    ...look,
    ...(inked.value && { color: 'ink' }),
  }));
  expect(red(pixel(bars.el, 25, 95))).toBe(true);
  inked.value = true;
  await nextTick();
  expect([pixel(bars.el, 25, 95), pixel(bars.el, 75, 95)]).toEqual([
    [0, 0, 255, 255],
    [0, 255, 0, 255],
  ]);
  expect(bars.el.querySelector('[color]')).toBeNull();
});

test('LineChart and ComboChart take curve, join, dash, dashes, dashFrom and lineWidth as props and ScatterChart shapes and tickWidth, and redraw with them', async () => {
  const data = rows(x => x / 10);
  const lined = ref<Record<string, unknown>>({});
  const shaped = ref<Record<string, unknown>>({});
  const box = { data, width: 100, height: 100, legend: false, ...look };
  const charts = [
    mount(LineChart, () => ({ ...box, x: 'x', y: 'a', ...lined.value })),
    mount(ComboChart, () => ({ ...box, x: 'x', lines: 'a', ...lined.value })),
  ];
  const dots = mount(ScatterChart, () => ({ ...box, x: 'x', y: 'a', r: 4, ...shaped.value }));
  const urls = () => charts.map(c => canvasOf(c.el).toDataURL());
  const plain = urls();
  lined.value = { dash: [2, 6] };
  await nextTick();
  const dashed = urls();
  expect(dashed.map((u, i) => u !== plain[i])).toEqual([true, true]);
  lined.value = { dashes: { a: [2, 6] } };
  await nextTick();
  expect(urls()).toEqual(dashed);
  lined.value = { dashFrom: 5 };
  await nextTick();
  expect(urls().map((u, i) => u !== plain[i] && u !== dashed[i])).toEqual([true, true]);
  lined.value = { lineWidth: 4 };
  await nextTick();
  expect(urls().map((u, i) => u !== plain[i])).toEqual([true, true]);
  const bumpy = { data: [0.1, 0.5, 0.2, null, 0.9, 0.3].map((a, x) => ({ x, a })) };
  lined.value = bumpy;
  await nextTick();
  const gapped = urls();
  lined.value = { ...bumpy, curve: 'linear' };
  await nextTick();
  expect(urls().map((u, i) => u !== gapped[i])).toEqual([true, true]);
  lined.value = { ...bumpy, join: '' };
  await nextTick();
  expect(urls().map((u, i) => u !== gapped[i])).toEqual([true, true]);
  const round = canvasOf(dots.el).toDataURL();
  shaped.value = { shapes: { a: 'square' } };
  await nextTick();
  expect(canvasOf(dots.el).toDataURL()).not.toBe(round);
  shaped.value = { shape: 'tick', r: 20 };
  await nextTick();
  const thin = canvasOf(dots.el).toDataURL();
  shaped.value = { shape: 'tick', r: 20, tickWidth: 6 };
  await nextTick();
  expect(canvasOf(dots.el).toDataURL()).not.toBe(thin);
  charts.push(dots);
  for (const c of charts)
    expect(
      c.el.querySelector(
        '[curve], [join], [dash], [dashes], [dashfrom], [dash-from], [linewidth], [line-width], [shapes], [tickwidth], [tick-width]',
      ),
    ).toBeNull();
});

test('BarChart and ComboChart take maxBarWidth and hoverColor as props and redraw their bars with the width', async () => {
  const capped = ref<Record<string, unknown>>({});
  const box = { data: [{ c: 'a', v: 1 }], x: 'c', width: 100, height: 100, legend: false, ...look };
  const charts = [
    mount(BarChart, () => ({ ...box, y: 'v', ...capped.value })),
    mount(ComboChart, () => ({ ...box, bars: 'v', ...capped.value })),
  ];
  const urls = () => charts.map(c => canvasOf(c.el).toDataURL());
  const wide = urls();
  capped.value = { maxBarWidth: 10, hoverColor: 'red' };
  await nextTick();
  expect(urls().map((u, i) => u !== wide[i])).toEqual([true, true]);
  for (const c of charts)
    expect(c.el.querySelector('[maxbarwidth], [max-bar-width], [hovercolor], [hover-color]')).toBeNull();
});

test('BarChart and ComboChart take radius as a prop, and leaving it out again gives the default corners', async () => {
  const given = ref<{ radius?: number }>({ radius: 0 });
  const box = { data: [{ c: 'a', v: 1 }], x: 'c', width: 100, height: 100, legend: false, ...look };
  const charts = [
    mount(BarChart, () => ({ ...box, y: 'v', ...given.value })),
    mount(ComboChart, () => ({ ...box, bars: 'v', ...given.value })),
  ];
  const plain = [
    mount(BarChart, () => ({ ...box, y: 'v' })),
    mount(ComboChart, () => ({ ...box, bars: 'v' })),
  ].map(c => canvasOf(c.el).toDataURL());
  const urls = () => charts.map(c => canvasOf(c.el).toDataURL());
  expect(urls().map((u, i) => u !== plain[i])).toEqual([true, true]);
  given.value = {};
  await nextTick();
  expect(urls()).toEqual(plain);
  for (const c of charts) expect(c.el.querySelector('[radius]')).toBeNull();
});

test('LineChart and BarChart with no options draw the easy defaults, and the tooltip and a dot per line read the nearest row', () => {
  const { box, one, two, bar, cases, draw } = easyDefaults();
  const mounts = [
    () => mount(LineChart, () => ({ ...box, ...one })),
    () => mount(LineChart, () => ({ ...box, ...two })),
    () => mount(BarChart, () => ({ ...box, ...bar })),
  ];
  for (const [i, [chart, spelled, offs]] of cases.entries()) {
    const want = draw(chart, spelled);
    expect(canvasOf(mounts[i]!().el).toDataURL()).toBe(want);
    for (const off of offs) expect(draw(chart, { ...spelled, ...off }), JSON.stringify(off)).not.toBe(want);
  }
  const r = mount(LineChart, () => ({ ...box, ...two }));
  hover(r.el, 140, 100);
  expect(tipLines(r.el)[0]).toBe('1');
  expect(readDotsIn(r.el).map(([x]) => x)).toEqual([100, 100]);
});

test('bind(pieChart) and bind(histogramChart) draw, redraw new data and follow a prop of their own', async () => {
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
  const data = shallowRef(parts(1, 1));
  const inner = ref<number>();
  const center = ref<
    string | { value: string; caption: string; color: string; font: string } | ((total: number) => string)
  >();
  const pie = mount(PieChart, () => ({
    ...props,
    data: data.value,
    text: false,
    inner: inner.value,
    center: center.value,
  }));
  const redAt = (x: number, y: number) => red(pixel(pie.el, x, y));
  expect([redAt(60, 40), redAt(78, 78), redAt(30, 50)]).toEqual([true, true, false]);
  data.value = parts(1, 3);
  await nextTick();
  expect([redAt(60, 40), redAt(78, 78)]).toEqual([true, false]);
  inner.value = 0.6;
  await nextTick();
  expect([redAt(60, 40), redAt(78, 22)]).toEqual([false, true]);
  center.value = 'All';
  await nextTick();
  expect(pie.el.textContent).toContain('All');
  center.value = total => `${total} in all`;
  await nextTick();
  expect(pie.el.textContent).toContain('4 in all');
  data.value = parts(2, 3);
  await nextTick();
  expect(pie.el.textContent).toContain('5 in all');
  center.value = { value: '5', caption: 'in all', color: '#0000ff', font: 'serif' };
  await nextTick();
  const value = [...pie.el.querySelectorAll('div')].find(d => d.textContent === '5')!;
  expect([value.style.color, value.style.fontFamily]).toEqual(['rgb(0, 0, 255)', 'serif']);

  const values = [0, 0.1, 0.2, 10];
  const bins = ref([0, 10]);
  const bars = mount(HistogramChart, () => ({ ...props, data: values, bins: bins.value }));
  expect(red(pixel(bars.el, 75, 90))).toBe(true);
  bins.value = [0, 5, 9.9, 10];
  await nextTick();
  expect(red(pixel(bars.el, 25, 90))).toBe(true);
  expect(red(pixel(bars.el, 75, 90))).toBe(false);
});

test('PieChart, FunnelChart and RadialBarChart take color, and a centre its total, and follow both', async () => {
  const data = [
    { ink: '#ff0000', page: 'one', visits: 1000 },
    { ink: '#ff0000', page: 'two', visits: 500 },
  ];
  const props = {
    data,
    label: 'page',
    width: 300,
    height: 300,
    legend: false,
    animate: false,
    colors: '#0000ff',
  } as const;
  const color = ref<'ink' | undefined>('ink');
  const reds = (el: HTMLElement) => {
    const canvas = canvasOf(el);
    const { data: d } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return d.some((v, i) => i % 4 === 0 && v === 255 && !d[i + 1] && !d[i + 2] && d[i + 3] === 255);
  };
  const locale = ref<string>();
  const made = [
    mount(PieChart, () => ({
      ...props,
      color: color.value,
      locale: locale.value,
      inner: 0.6,
      center: { caption: 'visits' },
    })),
    mount(FunnelChart, () => ({ ...props, color: color.value })),
    mount(RadialBarChart, () => ({ ...props, color: color.value })),
  ];
  expect(made.map(m => reds(m.el))).toEqual([true, true, true]);
  expect(made[0]!.el.textContent).toContain('1,500');
  color.value = undefined;
  locale.value = 'de-DE';
  await nextTick();
  expect(made.map(m => reds(m.el))).toEqual([false, false, false]);
  expect(made[0]!.el.textContent).toContain('1.500');
});

test('@brush gets the range dragged with a bare brush prop, and rules arrive as a prop', async () => {
  const onBrush = vi.fn();
  const r = mount(LineChart, () => ({
    data: rows(() => 0.5),
    width: 100,
    height: 100,
    ...look,
    brush: '',
    rules: [{ y: 0.5, text: 'half' }],
    onBrush,
  }));
  await settle();
  expect(r.el.textContent).toContain('half');
  drag(r.el, [20, 50], [60, 50]);
  expect(onBrush).toHaveBeenCalledTimes(1);
  const { x } = onBrush.mock.calls[0]![0];
  expect(x[0]).toBeCloseTo(2, 0);
  expect(x[1]).toBeCloseTo(6, 0);
});

test('@click gets the core payload; selected is a plain prop', () => {
  const onClick = vi.fn();
  const r = mount(ScatterChart, () => ({ data: rows(() => 0.5), width: 100, height: 100, ...look, onClick }));
  click(r.el, 50, 50);
  expect(onClick).toHaveBeenCalledOnce();
  const [hit, at] = onClick.mock.calls[0]!;
  expect(hit).toMatchObject({ mark: expect.anything(), row: 5, source: 5 });
  expect(at).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });

  const { mount: chart, calls } = fake<Props & { selected?: unknown }>();
  const selected = [{ id: 'a', rows: [1] }];
  mount(
    bind(chart, () => ({ ...declared(), selected: null })),
    () => ({ selected }),
  );
  expect(calls.create[0]!.props).toStrictEqual({ selected });
});

test('@click reaches the chart only while bound: absent, present, absent', async () => {
  const onClick = vi.fn();
  const bound = ref(false);
  const data = rows(() => 0.5);
  const r = mount(ScatterChart, () => ({
    data,
    width: 100,
    height: 100,
    ...look,
    onClick: bound.value ? onClick : undefined,
  }));
  const cursorAt = () => hover(r.el, 50, 50).style.cursor;
  expect(cursorAt()).toBe('');
  bound.value = true;
  await nextTick();
  expect(cursorAt()).toBe('pointer');
  click(r.el, 50, 50);
  expect(onClick).toHaveBeenCalledOnce();
  bound.value = false;
  await nextTick();
  expect(cursorAt()).toBe('');
  click(r.el, 50, 50);
  expect(onClick).toHaveBeenCalledOnce();
});

test('a click after @click is unbound while an update is failed reaches no handler and throws nothing', async () => {
  const onClick = vi.fn();
  const bound = ref(true);
  const data = shallowRef(rows(() => 0.5));
  const r = mount(ScatterChart, () => ({
    data: data.value,
    width: 100,
    height: 100,
    ...look,
    onError: () => {},
    onClick: bound.value ? onClick : undefined,
  }));
  data.value = unguessable();
  await nextTick();
  bound.value = false;
  await nextTick();
  const errors: unknown[] = [];
  const onWindowError = (e: ErrorEvent) => {
    e.preventDefault();
    errors.push(e.error);
  };
  window.addEventListener('error', onWindowError);
  try {
    click(r.el, 50, 50);
  } finally {
    window.removeEventListener('error', onWindowError);
  }
  expect(errors).toEqual([]);
  expect(onClick).not.toHaveBeenCalled();
});

test('an update that throws goes to @error, the previous chart stays drawn, and the next good props draw', async () => {
  const onError = vi.fn();
  const data = shallowRef(rows(() => 0.5));
  const r = mount(LineChart, () => ({ data: data.value, width: 100, height: 100, onError, ...look }));
  data.value = unguessable();
  await settle();
  expect(onError).toHaveBeenCalledOnce();
  expect(onError.mock.calls[0]![0]).toBeInstanceOf(Error);
  expect(red(pixel(r.el, 50, 50))).toBe(true);
  data.value = rows(() => 0.25);
  await settle();
  expect(red(pixel(r.el, 50, 75))).toBe(true);
});

test('with no @error the failure reaches app.config.errorHandler', async () => {
  const errors: unknown[] = [];
  const data = shallowRef(rows(() => 0.5));
  const app = createApp({ render: () => h(LineChart<Row[]>, { data: data.value }) });
  app.config.errorHandler = e => void errors.push(e);
  app.mount(host());
  mounted.push(() => app.unmount());
  expect(errors).toEqual([]);
  data.value = unguessable();
  await nextTick();
  expect(errors).toHaveLength(1);
  expect(errors[0]).toBeInstanceOf(Error);
});

test('a chart in a Suspense boundary unmounted while still pending reports no error', async () => {
  const errors: unknown[] = [];
  const Pending = defineComponent({
    async setup() {
      await new Promise(() => {});
      return () => null;
    },
  });
  const app = createApp({
    render: () =>
      h(Suspense, null, {
        default: () => h('div', [h(LineChart<Row[]>, { data: rows(() => 0.5) }), h(Pending)]),
      }),
  });
  app.config.errorHandler = e => void errors.push(e);
  app.mount(host());
  await nextTick();
  app.unmount();
  expect(errors).toEqual([]);
});

test('a listener that throws or rejects reaches app.config.errorHandler and the merged listeners after it still run', async () => {
  const errors: unknown[] = [];
  const after = vi.fn();
  const [thrown, rejected, failed] = [new Error('click'), new Error('async click'), new Error('async error')];
  const data = shallowRef(rows(() => 0.5));
  const app = createApp({
    render: () =>
      h(ScatterChart as Component, {
        data: data.value,
        width: 100,
        height: 100,
        ...look,
        onClick: [
          () => {
            throw thrown;
          },
          () => Promise.reject(rejected),
          after,
        ],
        onError: () => Promise.reject(failed),
      }),
  });
  app.config.errorHandler = e => void errors.push(e);
  const el = host();
  app.mount(el);
  mounted.push(() => app.unmount());
  click(el.firstElementChild as HTMLElement, 50, 50);
  expect(after).toHaveBeenCalledOnce();
  data.value = unguessable();
  await nextTick();
  await Promise.resolve();
  expect(errors).toEqual([thrown, rejected, failed]);
});

test('a first mount that throws goes to @error with an empty host, and the next prop change creates the chart', async () => {
  const onError = vi.fn();
  const data = shallowRef(unguessable());
  const r = mount(LineChart, () => ({ data: data.value, onError }));
  expect(onError).toHaveBeenCalledOnce();
  expect(r.el.children).toHaveLength(0);
  data.value = rows(() => 0.5);
  await nextTick();
  expect(canvases(r.el)).toBe(1);
});

test('no loop: inline props and an @error that writes state report a failure once', async () => {
  const err = ref<unknown>();
  const onError = vi.fn();
  const data = [{ x: 1, c: 1 }];
  let renders = 0;
  mount(LineChart, () => {
    renders++;
    void err.value;
    return {
      data,
      y: ['a', 'b'],
      onClick: () => {},
      onError: (e: unknown) => {
        onError(e);
        err.value = e;
      },
    };
  });
  for (let i = 0; i < 5; i++) await nextTick();
  expect(onError).toHaveBeenCalledOnce();
  expect(renders).toBeLessThanOrEqual(3);
});

test('no loop: data and typed arrays rebuilt from the same rows on every render report once; new rows report again', async () => {
  const err = ref<unknown>();
  const onError = vi.fn();
  const source = shallowRef<object[]>([{ x: 1 }]);
  const Chart = bind<Props & { column?: Float64Array }>(
    () => {
      throw new Error('bad');
    },
    () => ({ ...declared(), column: null }),
  );
  let renders = 0;
  mount(Chart, () => {
    renders++;
    void err.value;
    return {
      data: source.value.filter(() => true),
      column: new Float64Array([1, 2]),
      onError: (e: unknown) => {
        onError(e);
        err.value = e;
      },
    };
  });
  for (let i = 0; i < 5; i++) await nextTick();
  expect(onError).toHaveBeenCalledOnce();
  expect(renders).toBeLessThanOrEqual(3);
  source.value = [{ x: 1 }, { x: 2 }];
  for (let i = 0; i < 5; i++) await nextTick();
  expect(onError).toHaveBeenCalledTimes(2);
});

/** A column the core reads by its length, not an array or a typed array. */
class Column {
  length: number;
  constructor(length: number) {
    this.length = length;
  }
}

/** Renders data(n) into a chart that always throws, with an @error that writes state. */
async function reportsOf(data: (n: number) => unknown) {
  const err = ref<unknown>();
  const onError = vi.fn();
  const n = ref(2);
  const Chart = bind<Props>(() => {
    throw new Error('bad');
  }, declared);
  let renders = 0;
  mount(Chart, () => {
    renders++;
    void err.value;
    return {
      data: data(n.value),
      onError: (e: unknown) => {
        onError(e);
        err.value = e;
      },
    };
  });
  for (let i = 0; i < 5; i++) await nextTick();
  const calls = [onError.mock.calls.length, renders <= 3];
  n.value = 1;
  for (let i = 0; i < 5; i++) await nextTick();
  return [...calls, onError.mock.calls.length];
}

test('no loop: an object of columns, copied rows and pairs rebuilt on every render report once; a new length reports again', async () => {
  const xs = [1, 2];
  expect(await reportsOf(n => ({ x: xs.slice(0, n), y: xs.slice(0, n) }))).toEqual([1, true, 2]);
  expect(await reportsOf(n => xs.slice(0, n).map(x => ({ x })))).toEqual([1, true, 2]);
  expect(await reportsOf(n => xs.slice(0, n).map(x => [x, x]))).toEqual([1, true, 2]);
  expect(await reportsOf(n => ({ x: new Column(n) }))).toEqual([1, true, 2]);
});

test('a replaced accessor that throws another error is reported again; one that throws the same error is not', async () => {
  const onError = vi.fn();
  const data = rows(() => 0.5);
  const thrower = (message: string) => () => {
    throw new Error(message);
  };
  const y = shallowRef(thrower('first'));
  mount(LineChart, () => ({ data: data.filter(() => true), y: y.value, onError }));
  y.value = thrower('first');
  await nextTick();
  expect(onError).toHaveBeenCalledOnce();
  y.value = thrower('second');
  await nextTick();
  expect(onError).toHaveBeenCalledTimes(2);
  expect(String(onError.mock.calls[1]![0])).toContain('second');
});

test('@click.once and @error.once listeners are called once', async () => {
  const [onClick, onError] = [vi.fn(), vi.fn()];
  const data = shallowRef(rows(() => 0.5));
  const r = mount(ScatterChart, () => ({
    data: data.value,
    width: 100,
    height: 100,
    ...look,
    onClickOnce: onClick,
    onErrorOnce: onError,
  }));
  click(r.el, 50, 50);
  click(r.el, 50, 50);
  expect(onClick).toHaveBeenCalledOnce();
  data.value = unguessable();
  await nextTick();
  expect(onError).toHaveBeenCalledOnce();
});

test('after an @error.once listener has run, a later failure reaches app.config.errorHandler', async () => {
  const errors: unknown[] = [];
  const onError = vi.fn();
  const data = shallowRef(rows(() => 0.5));
  const app = createApp({
    render: () => h(LineChart as Component, { data: data.value, onErrorOnce: onError }),
  });
  app.config.errorHandler = e => void errors.push(e);
  app.mount(host());
  mounted.push(() => app.unmount());
  data.value = unguessable();
  await nextTick();
  expect([onError.mock.calls.length, errors.length]).toEqual([1, 0]);
  data.value = [...unguessable(), ...unguessable()];
  await nextTick();
  expect([onError.mock.calls.length, errors.length]).toEqual([1, 1]);
});

test('a listener added in an update that fails reaches the last good chart', async () => {
  const { chart, calls } = failingOnB<Props>();
  const label = ref('A');
  const onClick = ref<() => void>();
  mount(bind(chart, declared), () => ({ label: label.value, onError: () => {}, onClick: onClick.value }));
  label.value = 'B';
  onClick.value = () => {};
  await nextTick();
  expect(calls.update).toStrictEqual([
    { label: 'B', onClick: expect.any(Function) },
    { onClick: expect.any(Function) },
  ]);
});

test('an @error bound after the chart mounted is the one a later failure calls', async () => {
  const [first, second] = [vi.fn(), vi.fn()];
  const onError = ref<(e: unknown) => void>();
  const data = shallowRef(rows(() => 0.5));
  mount(LineChart, () => ({ data: data.value, onError: onError.value }));
  onError.value = first;
  await nextTick();
  onError.value = second;
  await nextTick();
  data.value = unguessable();
  await nextTick();
  expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
});

test('replacing a throwing y accessor alone recovers the chart; a change of @click alone makes no attempt and sends @click alone', async () => {
  const onError = vi.fn();
  const bad = () => {
    throw new Error('bad');
  };
  const y = ref<(r: Row) => number>(bad);
  const data = rows(() => 0.5);
  const r = mount(LineChart, () => ({
    data,
    y: y.value,
    width: 100,
    height: 100,
    onError,
    ...look,
  }));
  expect(onError).toHaveBeenCalledOnce();
  y.value = (row: Row) => row.a;
  await settle();
  expect(red(pixel(r.el, 50, 50))).toBe(true);

  const { chart, calls } = failingOnB<Props>();
  const Chart = bind(chart, declared);
  const label = ref('A');
  const onClick = ref<() => void>();
  mount(Chart, () => ({ label: label.value, onError, onClick: onClick.value }));
  label.value = 'B';
  await nextTick();
  expect([calls.update.length, onError.mock.calls.length]).toEqual([1, 2]);
  onClick.value = () => {};
  await nextTick();
  onClick.value = () => {};
  await nextTick();
  expect(calls.update).toStrictEqual([{ label: 'B' }, { onClick: expect.any(Function) }]);
});

test('going back to the last drawn props after a failed update sends an empty update; bad B, good A, bad B reports twice', async () => {
  const { chart, calls } = failingOnB<Props>();
  const onError = vi.fn();
  const state = ref<Props>({ label: 'A', width: 100 });
  mount(bind(chart, declared), () => ({ ...state.value, onError }));
  for (const next of [
    { label: 'B', width: 100 },
    { label: 'A', width: 200 },
    { label: 'B', width: 200 },
  ]) {
    state.value = next;
    await nextTick();
  }
  expect(calls.update).toStrictEqual([{ label: 'B' }, {}, { label: 'B' }]);
  expect(onError).toHaveBeenCalledTimes(2);
});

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
    'a listener alone with a resize',
    [
      { label: 'A', width: 100 },
      { label: 'A', width: 200, onClick: () => {} },
    ],
    [{ onClick: expect.any(Function) }, {}],
  ],
  [
    'a held render with a resize',
    [
      { label: 'A', width: 100 },
      { label: 'B', width: 100 },
      { label: 'B', width: 200, onClick: () => {} },
    ],
    [{ label: 'B' }, { onClick: expect.any(Function) }, {}],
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
] as const)('%s sends an empty update at most once', async (_, renders, updates) => {
  const { chart, calls } = failingOnB<Props>();
  const onError = vi.fn();
  const state = ref<Record<string, unknown>>(renders[0]);
  mount(bind(chart, declared), () => ({ ...state.value, onError }));
  for (const next of renders.slice(1)) {
    state.value = next;
    await nextTick();
  }
  expect(calls.update).toStrictEqual(updates);
});

test('a return to the last good props with a resize whose empty update throws is tried once and goes to @error', async () => {
  const { chart, calls } = failingOnB<Props>();
  const sized = new Error('size');
  const Chart = bind<Props>((el, props) => {
    const c = chart(el, props);
    return {
      ...c,
      update(partial: Partial<Props>) {
        c.update(partial);
        if (!Object.keys(partial).length) throw sized;
      },
    };
  }, declared);
  const onError = vi.fn();
  const state = ref({ label: 'A', width: 100 });
  mount(Chart, () => ({ ...state.value, onError }));
  for (const next of [
    { label: 'B', width: 100 },
    { label: 'A', width: 200 },
    { label: 'A', width: 200 },
  ]) {
    state.value = next;
    await nextTick();
  }
  expect(calls.update).toStrictEqual([{ label: 'B' }, {}]);
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual(['B', 'size']);
});

test('a resize whose update throws is tried once and goes to @error, after a failed prop update too', async () => {
  const { chart, calls } = failingOnB<Props>();
  const sized = new Error('size');
  const Chart = bind<Props>((el, props) => {
    const c = chart(el, props);
    return {
      ...c,
      update(partial: Partial<Props>) {
        c.update(partial);
        if (!Object.keys(partial).length) throw sized;
      },
    };
  }, declared);
  const onError = vi.fn();
  const state = ref({ label: 'a', width: 100 });
  mount(Chart, () => ({ ...state.value, onError }));
  state.value = { label: 'b', width: 200 };
  await nextTick();
  state.value = { label: 'c', width: 200 };
  await nextTick();
  expect(calls.update).toStrictEqual([{ label: 'b' }, {}, { label: 'c' }]);
  expect(onError.mock.calls).toStrictEqual([[sized]]);
  state.value = { label: 'B', width: 300 };
  await nextTick();
  expect(calls.update).toStrictEqual([{ label: 'b' }, {}, { label: 'c' }, { label: 'B' }, {}]);
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual(['size', 'B', 'size']);
});

test('Plot draws a pie and its legend', () => {
  const r = mount(Plot, () => ({
    width: 100,
    height: 124,
    defaults: false,
    margin: ZERO,
    frame: 'polar',
    marks: [arcs({ values: [1, 1], colors: ['#ff0000', '#0000ff'], labels: ['one', 'two'] })],
    use: [legend()],
  }));
  expect(r.el.textContent).toBe('onetwo');
  const middle = (canvasOf(r.el).height / devicePixelRatio + 24) / 2;
  expect(red(pixel(r.el, 70, middle))).toBe(true);
  expect(red(pixel(r.el, 30, middle))).toBe(false);
});

test('server markup hydrates without a warning and then draws', async () => {
  const data = rows(() => 0.5);
  const cases = [
    { props: { data, width: 400, height: 200 }, height: 200 },
    { props: { data }, height: 300 },
  ];
  const warnings = vi.spyOn(console, 'warn');
  const errors = vi.spyOn(console, 'error');
  for (const { props, height } of cases) {
    const view = () => h(LineChart<Row[]>, props);
    const container = host();
    container.innerHTML = await renderToString(createSSRApp({ render: view }));
    const served = container.firstElementChild as HTMLElement;
    const app = createSSRApp({ render: view });
    app.mount(container);
    mounted.push(() => app.unmount());
    expect(container.firstElementChild).toBe(served);
    expect(canvasOf(served)).not.toBeNull();
    expect(served.clientHeight).toBe(height);
  }
  expect([warnings.mock.calls, errors.mock.calls]).toEqual([[], []]);
  warnings.mockRestore();
  errors.mockRestore();
});

type Scope = { layout: Layout; hover: Hover | null };
type Draw = (scope: Scope) => unknown;
const dot = () => [dots({ x: [5], y: [0.5], r: [4], color: '#ff0000' })];
const span = (hi: number) => ({ label: '', domain: [0, hi] as [number, number] });
const axes = { x: span(10), y: span(1) };
const size = { width: 200, height: 100 };
const plotted = { ...size, margin: ZERO, ...axes };
const px = (left: number, top: number) => ({
  position: 'absolute' as const,
  left: `${left}px`,
  top: `${top}px`,
});
const marked: Draw = ({ layout, hover: at }) => [
  h('b', { style: px(layout.xPx!(5), layout.yPx!(0.5)) }),
  at?.hit && h('i', { style: px(at.hit.px, at.hit.py) }),
  at && h('u', JSON.stringify([at.px, at.py, !!at.hit])),
];
/** As a template compiles it: the parent's render gives no new slot, and what the slot reads makes it draw again. */
const stable = (draw: Draw) => ({ $stable: true, default: draw });
const slotted = (
  C: Component,
  props: () => object,
  slots: () => object | undefined,
  container?: HTMLElement,
) => {
  const r = render(() => h(C, props(), slots() as never), container);
  mounted.push(r.unmount);
  return r;
};
const spot = (el: Element, tag: string) => {
  const e = el.querySelector<HTMLElement>(tag);
  return e && [parseFloat(e.style.left), parseFloat(e.style.top)];
};
const near = (got: number[] | null, want: number[]) => {
  expect(got).toHaveLength(2);
  want.forEach((v, i) => expect(got![i]).toBeCloseTo(v, 1));
};
const text = (el: Element) => el.querySelector('i')!.textContent;
const point = (el: HTMLElement, x: number, y: number) => (hover(el, x, y), nextTick());
const leave = (el: HTMLElement) => (
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave')),
  nextTick()
);

test('a slot renders inside the overlay of a Plot, reaches injections, and follows a resize and a zoom in its frame', async () => {
  const marks = dot();
  const use = [zoom()];
  const width = ref(200);
  const Injected = defineComponent(() => {
    const name = inject('name');
    return () => h('s', name as string);
  });
  const App = defineComponent(() => {
    provide('name', 'app');
    return () =>
      h(Plot, { ...plotted, width: width.value, marks, use }, {
        default: (s: Scope) => [marked(s), h(Injected)],
      } as never);
  });
  const r = mount(App, () => ({}));
  await nextTick();
  const marker = r.el.querySelector('b')!;
  const overlay = marker.parentElement!;
  expect(overlay.parentElement).toBe(canvasOf(r.el).parentElement);
  expect(overlay.style.pointerEvents).toBe('none');
  expect(overlay.querySelector('s')!.textContent).toBe('app');
  near(spot(r.el, 'b'), [100, 50]);
  width.value = 400;
  await twoFrames();
  near(spot(r.el, 'b'), [200, 50]);
  wheel(r.el, 0, 50, -100, { ctrlKey: true });
  await nextFrame();
  expect(spot(r.el, 'b')![0]).toBeGreaterThan(210);
  expect(r.el.querySelector('b')).toBe(marker);
});

test('a hovered dot shows the slot tooltip at its anchor until the pointer leaves; a line with hit false hovers with none', async () => {
  const data = rows(() => 0.5);
  const inPlot = slotted(
    Plot,
    () => ({ ...plotted, marks: dot() }),
    () => ({ default: marked }),
  );
  const scatter = slotted(
    ScatterChart,
    () => ({ data, ...size, ...look }),
    () => ({ default: marked }),
  );
  await nextTick();
  for (const { el } of [inPlot, scatter]) {
    near(spot(el, 'b'), [100, 50]);
    await point(el, 103, 52);
    near(spot(el, 'i'), [100, 50]);
    expect(el.querySelector('u')!.textContent).toBe('[103,52,true]');
    await leave(el);
    expect([spot(el, 'i'), spot(el, 'u')]).toEqual([null, null]);
  }
  const line = slotted(
    LineChart,
    () => ({ data, ...size, ...look, hit: false }),
    () => ({ default: marked }),
  );
  await point(line.el, 103, 52);
  expect(line.el.querySelector('u')!.textContent).toBe('[103,52,false]');
});

test('a LineChart and a ComboChart give the slot the row of their line under the pointer, unless hit is false', async () => {
  const data = rows(() => 0.5);
  const hit = ref<boolean | undefined>(false);
  const charts = [
    slotted(
      LineChart,
      () => ({ data, ...size, ...look, hit: hit.value }),
      () => ({ default: marked }),
    ),
    slotted(
      ComboChart,
      () => ({ data, x: 'x', lines: 'a', ...size, ...look, hit: hit.value }),
      () => ({ default: marked }),
    ),
  ];
  await nextTick();
  for (const { el } of charts) {
    await point(el, 103, 52);
    expect(el.querySelector('u')!.textContent).toBe('[103,52,false]');
  }
  hit.value = undefined;
  await nextTick();
  for (const { el } of charts) {
    await point(el, 104, 52);
    expect(el.querySelector('u')!.textContent).toBe('[104,52,true]');
  }
  const bare = slotted(
    LineChart,
    () => ({ data, ...size, ...look }),
    () => ({ default: marked }),
  );
  await nextTick();
  await point(bare.el, 103, 52);
  expect(bare.el.querySelector('u')!.textContent).toBe('[103,52,true]');
});

test('a LineChart and a ComboChart report the row of their line to @hover, @click and a nearest tooltip, with no hit given', async () => {
  const data = [{ x: Number.NaN, a: 0.5 }, ...rows(x => x / 10)];
  const yAxis = { domain: [0, 1] as [number, number] };
  const props = { data, ...size, ...look, yAxis };
  const combined = { ...props, x: 'x', lines: 'a' } as const;
  const text = (_: string, x: number, y: number) => `${x} ${y}`;
  for (const own of [{}, { hit: false }]) {
    const { onHover, onClick } = spies();
    const told = { ...own, onHover, onClick };
    for (const [chart, given, spec] of [
      [LineChart, props, lineChart.spec({ ...props, ...own, tooltip: false })],
      [ComboChart, combined, comboChart.spec({ ...combined, ...own, tooltip: false })],
    ] as const) {
      const { el } = mount(chart, () => ({ ...given, ...told }));
      for (const spy of [onHover, onClick]) spy.mockClear();
      await point(el, 138, 32);
      click(el, 138, 32);
      const reported = [onHover.mock.lastCall![0].hit, onClick.mock.lastCall![0]];
      const hit = { row: 7, source: 8, x: 7, y: 0.7 };
      if ('hit' in own) expect(reported).toEqual([null, null]);
      else expect(reported).toMatchObject([hit, hit]);

      const bare = mount(Plot, () => ({ ...spec, tooltip: { mode: 'nearest', text } }));
      const shown = tipOf(bare.el);
      await point(bare.el, 138, 32);
      expect(shown()).toBe(!('hit' in own));
      if (shown()) expect(bare.el.textContent).toContain('7 0.7');
    }
  }
});

test('a hit given to the slot names its row in data, counted with a row the chart drops', async () => {
  const data = [{ x: Number.NaN, a: 0.5 }, ...rows(() => 0.5)];
  const r = slotted(
    ScatterChart,
    () => ({ data, ...size, ...look }),
    () => ({ default: ({ hover: at }: Scope) => h('s', String(at?.hit?.source)) }),
  );
  await nextTick();
  await point(r.el, 103, 52);
  expect(r.el.querySelector('s')!.textContent).toBe('6');
});

test('@layout taken away and given back reports the unchanged layout at once, each time, on Plot and an easy chart', async () => {
  const marks = dot();
  const data = rows(() => 0.5);
  for (const [chart, props] of [
    [Plot, { ...plotted, marks }],
    [LineChart, { data }],
  ] as [Component, object][]) {
    const onLayout = vi.fn();
    const own = ref<object>({ onLayout });
    slotted(
      chart,
      () => ({ ...props, ...own.value }),
      () => undefined,
    );
    for (const next of [{}, { onLayout }, {}, { onLayout }]) {
      own.value = next;
      await nextTick();
    }
    expect(onLayout).toHaveBeenCalledTimes(3);
    expect(new Set(onLayout.mock.calls.map(([l]) => JSON.stringify(l))).size).toBe(1);
  }
});

test('a card measured in a function ref follows the hover where place() puts it', async () => {
  const sizes: number[][] = [];
  const put = (card: unknown, hit: NonNullable<Hover['hit']>, layout: Layout) => {
    if (!(card instanceof HTMLElement)) return;
    sizes.push([hit.px, hit.py, card.offsetWidth, card.offsetHeight]);
    const { left, top } = place(hit.px, hit.py, card.offsetWidth, card.offsetHeight, layout);
    card.style.translate = `${left}px ${top}px`;
  };
  const style = 'position: absolute; left: 0; top: 0; width: max-content';
  const r = render(() =>
    h(
      ScatterChart<Row[]>,
      { data: rows(x => x / 10), width: 300, height: 200, ...look, tooltip: false } as never,
      {
        default: ({ layout, hover: at }: Scope) => {
          const hit = at?.hit;
          return hit
            ? h('i', { style, ref: card => put(card, hit, layout) }, 'wide '.repeat(hit.row! + 1))
            : [];
        },
      },
    ),
  );
  mounted.push(r.unmount);
  await nextTick();
  const box = r.el.getBoundingClientRect();
  for (const row of [1, 4, 6, 9]) {
    await point(r.el, 30 * row, 200 - 20 * row);
    const card = r.el.querySelector('i')!.getBoundingClientRect();
    const [px, py, w, high] = sizes.at(-1)! as [number, number, number, number];
    expect(w).toBeGreaterThan(20 * row);
    const { left, top } = place(px, py, w, high, { width: 300, height: 200 });
    expect(card.left - box.left).toBeCloseTo(left, 1);
    expect(card.top - box.top).toBeCloseTo(top, 1);
  }
  expect(new Set(sizes.map(([px]) => px)).size).toBe(4);
});

test.each([
  ['beside', beside, (px, py, w, high) => place(px, py, w, high, { width: 300, height: 200 })],
  [
    'above',
    above,
    (px, py, w, high) => ({
      left: Math.max(0, Math.min(px - w / 2, 300 - w)),
      top: py > 100 ? py - 12 - high : py + 12,
    }),
  ],
] as [string, typeof beside, (...at: [number, number, number, number]) => { left: number; top: number }][])(
  'a card under %s() is in its place on its first commit, with nothing measured',
  async (_, by, want) => {
    const first: ReturnType<typeof rectInParent>[] = [];
    const seen = (card: unknown) => {
      if (card instanceof HTMLElement) first.push(rectInParent(card));
    };
    const r = render(() =>
      h(
        ScatterChart<Row[]>,
        { data: rows(x => x / 10), width: 300, height: 200, ...look, tooltip: false } as never,
        {
          default: ({ layout, hover: at }: Scope) => {
            const hit = at?.hit;
            const style = 'position: absolute; left: 0; top: 0; width: max-content; transform: ';
            return hit
              ? h(
                  'i',
                  { key: hit.row, ref: seen, style: style + by(hit.px, hit.py, layout) },
                  'wide '.repeat(hit.row! + 1),
                )
              : [];
          },
        },
      ),
    );
    mounted.push(r.unmount);
    await nextTick();
    for (const [i, row] of [1, 4, 6, 9].entries()) {
      await point(r.el, 30 * row, 200 - 20 * row);
      expect(first).toHaveLength(i + 1);
      const [left, top, w, high] = first[i]!;
      const at = want(30 * row, 200 - 20 * row, w, high);
      near([left, top], [at.left, at.top]);
    }
  },
);

test('@hover taken away and given back reports what a resting pointer is over at once, each time, on Plot and an easy chart', async () => {
  const marks = dot();
  const data = rows(() => 0.5);
  for (const [chart, props] of [
    [Plot, { ...plotted, marks }],
    [LineChart, { data }],
  ] as [Component, object][]) {
    const onHover = vi.fn();
    const own = ref<object>({ onHover });
    const r = slotted(
      chart,
      () => ({ ...props, ...own.value }),
      () => undefined,
    );
    await point(r.el, 103, 52);
    for (const next of [{}, { onHover }, {}, { onHover }]) {
      own.value = next;
      await nextTick();
    }
    expect(onHover).toHaveBeenCalledTimes(3);
    expect(new Set(onHover.mock.calls.map(([h]) => JSON.stringify(h))).size).toBe(1);
  }
});

const half = rows(() => 0.5);
/** A ScatterChart whose own props the returned ref replaces. */
const scattered = (first: object = {}) => {
  const own = shallowRef<object>(first);
  const r = mount(ScatterChart, () => ({ data: half, ...size, ...look, onError() {}, ...own.value }));
  return { r, own };
};
const cursorOf = (el: HTMLElement) => (el.firstElementChild as HTMLElement).style.cursor;
const broken = {
  xAxis: {
    format: () => {
      throw new Error('boom');
    },
  },
};

test('@click given and taken away sets the cursor under a resting pointer at once, each time', async () => {
  const { r, own } = scattered();
  await point(r.el, 103, 52);
  expect(cursorOf(r.el)).toBe('');
  for (const given of [true, false, true, false]) {
    own.value = given ? { onClick() {} } : {};
    await nextTick();
    expect(cursorOf(r.el)).toBe(given ? 'pointer' : '');
  }
});

test('callbacks given in an update that makes the chart again report the new chart, and taken in one are not called', async () => {
  const { onLayout, onHover, onClick } = spies();
  const { r, own } = scattered();
  const canvas = canvasOf(r.el);
  own.value = { zoom: true, yAxis: { domain: [0, 2] }, onLayout, onHover, onClick };
  await nextTick();
  expect(canvasOf(r.el)).not.toBe(canvas);
  expect(onLayout).toHaveBeenCalledOnce();
  expect(onLayout.mock.lastCall![0].y.domain).toEqual([0, 2]);
  await point(r.el, 100, 75);
  expect(onHover.mock.lastCall![0].hit).toMatchObject({ row: 5 });
  expect(cursorOf(r.el)).toBe('pointer');
  click(r.el, 100, 75);
  expect(onClick.mock.lastCall![0]).toMatchObject({ row: 5 });

  const counts = [onLayout, onHover, onClick].map(f => f.mock.calls.length);
  const zoomed = canvasOf(r.el);
  own.value = {};
  await nextTick();
  expect(canvasOf(r.el)).not.toBe(zoomed);
  await point(r.el, 100, 50);
  expect(cursorOf(r.el)).toBe('');
  click(r.el, 100, 50);
  expect([onLayout, onHover, onClick].map(f => f.mock.calls.length)).toEqual(counts);
});

test('callbacks given in an update that fails reach the restored chart at once, and taken in one leave it', async () => {
  const { onLayout, onHover, onClick } = spies();
  const onError = vi.fn();
  const { r, own } = scattered({ onError });
  const canvas = canvasOf(r.el);
  own.value = { ...broken, onError, onLayout, onHover, onClick };
  await nextTick();
  expect(onError).toHaveBeenCalledOnce();
  expect(canvasOf(r.el)).not.toBe(canvas);
  expect(onLayout).toHaveBeenCalledOnce();
  await point(r.el, 100, 50);
  expect(onHover.mock.lastCall![0].hit).toMatchObject({ row: 5 });
  expect(cursorOf(r.el)).toBe('pointer');
  click(r.el, 100, 50);
  expect(onClick.mock.lastCall![0]).toMatchObject({ row: 5 });

  const counts = [onLayout, onHover, onClick].map(f => f.mock.calls.length);
  own.value = { ...broken, onError };
  await nextTick();
  expect(cursorOf(r.el)).toBe('');
  await point(r.el, 100, 52);
  click(r.el, 100, 52);
  expect([onLayout, onHover, onClick].map(f => f.mock.calls.length)).toEqual(counts);

  own.value = { onError, onLayout, onHover, onClick };
  await nextTick();
  expect(onLayout).toHaveBeenCalledTimes(counts[0]! + 1);
  expect(onHover).toHaveBeenCalledTimes(counts[1]! + 1);
  expect(onHover.mock.lastCall![0]).toMatchObject({ px: 100, py: 52, hit: { row: 5 } });
  expect(cursorOf(r.el)).toBe('pointer');
  expect(onError).toHaveBeenCalledOnce();

  const kept = [onLayout, onHover, onClick].map(f => f.mock.calls.length);
  const restored = canvasOf(r.el);
  own.value = { xAxis: { ...broken.xAxis }, onError };
  await nextTick();
  expect(onError).toHaveBeenCalledTimes(2);
  expect(canvasOf(r.el)).not.toBe(restored);
  expect(cursorOf(r.el)).toBe('');
  await point(r.el, 100, 50);
  click(r.el, 100, 50);
  expect([onLayout, onHover, onClick].map(f => f.mock.calls.length)).toEqual(kept);
});

test('@layout and @hover fire while bound, with a slot and without one', async () => {
  const marks = dot();
  for (const slots of [undefined, { default: marked }]) {
    const [onLayout, onHover] = [vi.fn(), vi.fn()];
    const own = ref({});
    const r = slotted(
      Plot,
      () => ({ ...plotted, marks, ...own.value }),
      () => slots,
    );
    await point(r.el, 103, 52);
    expect([onLayout.mock.calls.length, onHover.mock.calls.length]).toEqual([0, 0]);
    own.value = { onLayout, onHover };
    await nextTick();
    await leave(r.el);
    await point(r.el, 103, 52);
    expect(onHover.mock.lastCall![0]).toMatchObject({ px: 103, py: 52, hit: { row: 0 } });
    r.el.style.width = '300px';
    await twoFrames();
    expect(onLayout.mock.lastCall![0].width).toBe(300);
    own.value = {};
    await nextTick();
    const counts = [onLayout.mock.calls.length, onHover.mock.calls.length];
    await leave(r.el);
    r.el.style.width = '200px';
    await twoFrames();
    expect([onLayout.mock.calls.length, onHover.mock.calls.length]).toEqual(counts);
  }
});

test('the host is the same with and without a slot, and a slot that comes and goes recreates nothing', async () => {
  let made = 0;
  const counted: Feature = () => (made++, { destroy() {} });
  const shell = (el: Element) => (el.cloneNode(false) as Element).outerHTML;
  for (const own of [{}, { onLayout: () => {}, onHover: () => {} }]) {
    made = 0;
    const props = { ...plotted, marks: dot(), use: [counted], class: 'c', ...own };
    const on = ref(false);
    const width = ref(200);
    const r = slotted(
      Plot,
      () => ({ ...props, width: width.value }),
      () => (on.value ? { default: marked } : undefined),
    );
    const { el } = r;
    const [canvas, html] = [canvasOf(el), shell(el)];
    expect(spot(el, 'b')).toBeNull();
    await point(el, 103, 52);
    on.value = true;
    await nextTick();
    near(spot(el, 'b'), [100, 50]);
    near(spot(el, 'i'), [100, 50]);
    expect([shell(el), el.children.length]).toEqual([html, 1]);
    on.value = false;
    await nextTick();
    expect(spot(el, 'b')).toBeNull();
    await leave(el);
    width.value = 400;
    await twoFrames();
    on.value = true;
    await nextTick();
    near(spot(el, 'b'), [200, 50]);
    expect(spot(el, 'i')).toBeNull();
    expect([r.container.children.length, r.el, canvasOf(el), made]).toEqual([1, el, canvas, 1]);
  }
});

test('a slot that comes and goes while an update is failing makes no other attempt', async () => {
  const { chart, calls } = failingOnB<Props>();
  const label = ref('A');
  const on = ref(false);
  const onError = vi.fn();
  slotted(
    bind(chart, declared),
    () => ({ label: label.value, onError }),
    () => (on.value ? { default: () => [] } : undefined),
  );
  label.value = 'B';
  await nextTick();
  on.value = true;
  await nextTick();
  const forwarded = {
    onLayout: expect.any(Function),
    onHover: expect.any(Function),
    onOverlayGeometry: expect.any(Function),
  };
  expect(calls.update).toEqual([{ label: 'B' }, forwarded]);
  on.value = false;
  await nextTick();
  expect(calls.update).toEqual([
    { label: 'B' },
    forwarded,
    { onLayout: undefined, onHover: undefined, onOverlayGeometry: undefined },
  ]);
  expect(onError).toHaveBeenCalledOnce();
});

test('going back to the last drawn props after a failed update calls the slot once the chart is restored', async () => {
  const { chart } = failingOnB<Props & { onLayout?: (layout: Layout) => void }>();
  const log: string[] = [];
  const Chart = bind((el: HTMLElement, props: Props & { onLayout?: (layout: Layout) => void }) => {
    const c = chart(el, props);
    el.append(c.overlay);
    props.onLayout?.({} as Layout);
    const update: typeof c.update = partial => (log.push('update'), c.update(partial));
    return { ...c, update };
  }, declared);
  const label = ref('A');
  slotted(
    Chart,
    () => ({ label: label.value, onError: () => {} }),
    () => ({ default: () => (log.push('draw'), []) }),
  );
  await nextTick();
  for (const l of ['B', 'A']) {
    label.value = l;
    await nextTick();
  }
  expect(log).toEqual(['draw', 'update', 'update', 'draw']);
});

test('a slot that comes back after a resize is first called with the layout as it is now', async () => {
  const marks = dot();
  const state = shallowRef({ width: 200, on: true });
  const seen: number[] = [];
  slotted(
    Plot,
    () => ({ ...plotted, width: state.value.width, marks }),
    () => (state.value.on ? { default: (s: Scope) => (seen.push(s.layout.width), []) } : undefined),
  );
  for (const next of [
    { width: 200, on: false },
    { width: 400, on: false },
    { width: 400, on: true },
  ]) {
    await twoFrames();
    seen.length = 0;
    state.value = next;
  }
  await twoFrames();
  expect([...new Set(seen)]).toEqual([400]);
});

test('slot nodes survive a feature change that makes the chart again, and the tooltip of the old chart goes', async () => {
  const data = rows(() => 0.5);
  const zooms = ref(false);
  const r = slotted(
    ScatterChart,
    () => ({ data, ...size, ...look, zoom: zooms.value, tooltip: false }),
    () => ({ default: marked }),
  );
  await point(r.el, 103, 52);
  const [canvas, marker] = [canvasOf(r.el), r.el.querySelector('b')!];
  expect(spot(r.el, 'i')).not.toBeNull();
  zooms.value = true;
  await nextTick();
  expect(canvasOf(r.el)).not.toBe(canvas);
  expect(r.el.querySelector('b')).toBe(marker);
  expect(marker.isConnected).toBe(true);
  expect(spot(r.el, 'i')).toBeNull();
});

const naming =
  (data: () => Row[]): Draw =>
  ({ layout, hover: at }) =>
    h('i', `${layout.width} ${at?.hit ? data()[at.hit.row!]!.x : 'none'}`);
/** The slot as a template compiles it, and as a render function makes it anew. */
const kinds = [
  (draw: () => Draw) => {
    const slots = stable(s => draw()(s));
    return () => slots;
  },
  (draw: () => Draw) => () => ({ default: draw() }),
];

test('a slot that indexes the app rows by the hovered row never meets rows or a frame the chart has not taken', async () => {
  const few = [{ x: 0, a: 0.5 }];
  const many = rows(() => 0.5);
  const marksOf = (data: Row[]) => [
    dots({ x: data.map(d => d.x), y: data.map(d => d.a), r: data.map(() => 4), color: '#ff0000' }),
  ];
  for (const kind of kinds) {
    for (const plain of [true, false]) {
      const data = shallowRef(many);
      const r = slotted(
        plain ? Plot : ScatterChart,
        () => (plain ? { ...plotted, marks: marksOf(data.value) } : { data: data.value, ...size, ...look }),
        kind(() => {
          const taken = data.value;
          return naming(() => taken);
        }),
      );
      await point(r.el, 198, 50);
      expect(text(r.el)).toBe('200 10');
      data.value = few;
      await nextTick();
      expect(text(r.el)).toBe('200 none');
      data.value = many;
      await nextTick();
      expect(text(r.el)).toBe('200 10');
      r.el.querySelector('i')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, buttons: 1 }));
      data.value = few;
      await nextTick();
      expect(text(r.el)).toBe('200 none');
    }

    const flat = ref(false);
    const round = {
      ...size,
      marks: [arcs({ values: [1, 2], colors: ['#ff0000', '#0000ff'] })],
      frame: 'polar',
    };
    const r = slotted(
      Plot,
      () => (flat.value ? { ...plotted, marks: dot() } : round),
      kind(() => (flat.value ? marked : ({ layout }) => h('i', layout.frame))),
    );
    await nextTick();
    expect(text(r.el)).toBe('polar');
    flat.value = true;
    await nextTick();
    near(spot(r.el, 'b'), [100, 50]);
  }
});

test('while an update fails the slot stays as it was drawn until its hover goes, whatever it reads, and draws again with the next good props', async () => {
  for (const kind of kinds) {
    const onError = vi.fn();
    const data = shallowRef(rows(() => 0.5));
    const note = ref('');
    const calls: string[] = [];
    const r = slotted(
      ScatterChart,
      () => ({ data: data.value, ...size, ...look, onError }),
      kind(() => {
        const [taken, n] = [data.value, note.value];
        return s => (calls.push(n), naming(() => taken)(s));
      }),
    );
    await point(r.el, 198, 50);
    data.value = unguessable();
    await nextTick();
    expect(onError).toHaveBeenCalledOnce();
    calls.length = 0;
    note.value = 'failing';
    await nextTick();
    expect([text(r.el), calls]).toEqual(['200 10', []]);
    await leave(r.el);
    expect([r.el.querySelector('i'), calls]).toEqual([null, []]);
    data.value = [{ x: 0, a: 0.5 }];
    await nextTick();
    expect(text(r.el)).toBe('200 none');
    expect(calls).toEqual(['failing']);
    note.value = 'good';
    await nextTick();
    expect(calls).toEqual(['failing', 'good']);
  }
});

test('a failing update hides a slot whose hover goes in the same tick, and keeps one drawn with no hover', async () => {
  for (const kind of kinds) {
    for (const hovered of [true, false]) {
      const data = shallowRef(rows(() => 0.5));
      const r = slotted(
        ScatterChart,
        () => ({ data: data.value, ...size, ...look, onError: () => {} }),
        kind(() => {
          const taken = data.value;
          return naming(() => taken);
        }),
      );
      await nextTick();
      if (hovered) await point(r.el, 198, 50);
      data.value = unguessable();
      if (hovered) await leave(r.el);
      else await point(r.el, 198, 50);
      await nextTick();
      expect(r.el.querySelector('i')?.textContent).toBe(hovered ? undefined : '200 none');
      data.value = rows(() => 0.5);
      await nextTick();
      expect(text(r.el)).toBe(hovered ? '200 none' : '200 10');
    }
  }
});

test('a failing update that makes the last good chart again keeps a slot drawn with no hover', async () => {
  for (const kind of kinds) {
    const onError = vi.fn();
    const onLayout = vi.fn();
    const bad = ref(false);
    const width = ref(200);
    const marks = dot();
    const good = { ...plotted, marks, onError, onLayout };
    const scale = () => {
      throw new Error('scale');
    };
    const r = slotted(
      Plot,
      () => ({ ...good, width: width.value, ...(bad.value && { x: { ...span(10), scale } }) }),
      kind(() => marked),
    );
    await nextTick();
    const marker = r.el.querySelector('b');
    bad.value = true;
    await nextTick();
    expect(onError).toHaveBeenCalledOnce();
    expect(onLayout).toHaveBeenCalledTimes(2);
    expect(r.el.querySelector('b')).toBe(marker);
    near(spot(r.el, 'b'), [100, 50]);
    width.value = 400;
    await twoFrames();
    expect(spot(r.el, 'b')).toBeNull();
    bad.value = false;
    await nextTick();
    near(spot(r.el, 'b'), [200, 50]);
  }
});

test('a failing update hides a slot drawn for a layout that a resize or a zoom replaces, until the next good props', async () => {
  for (const kind of kinds) {
    for (const zooms of [false, true]) {
      const data = shallowRef(rows(() => 0.5));
      const width = ref(200);
      const r = slotted(
        ScatterChart,
        () => ({ data: data.value, ...size, width: width.value, ...look, zoom: true, onError: () => {} }),
        kind(() => {
          const taken = data.value;
          return s => [taken.length, marked(s)];
        }),
      );
      await nextTick();
      near(spot(r.el, 'b'), [100, 50]);
      data.value = unguessable();
      await nextTick();
      near(spot(r.el, 'b'), [100, 50]);
      if (zooms) wheel(r.el, 0, 50, -100, { ctrlKey: true });
      else width.value = 400;
      await twoFrames();
      expect(spot(r.el, 'b')).toBeNull();
      data.value = rows(() => 0.5);
      await twoFrames();
      const [left] = spot(r.el, 'b')!;
      if (zooms) expect(left).toBeGreaterThan(105);
      else expect(left).toBeCloseTo(200, 1);
    }
  }
});

test('a slot given while the chart has no room or failed to mount shows once it draws', async () => {
  const hidden = host();
  hidden.style.display = 'none';
  const r = slotted(
    Plot,
    () => ({ marks: dot(), ...axes, margin: ZERO }),
    () => ({ default: marked }),
    hidden,
  );
  await nextTick();
  expect(spot(r.el, 'b')).toBeNull();
  hidden.style.display = '';
  await twoFrames();
  expect(spot(r.el, 'b')![1]).toBeGreaterThan(0);

  const data = shallowRef(unguessable());
  const failed = slotted(
    LineChart,
    () => ({ data: data.value, ...size, ...look, onError: () => {} }),
    () => ({ default: marked }),
  );
  await nextTick();
  expect(spot(failed.el, 'b')).toBeNull();
  data.value = rows(() => 0.5);
  await nextTick();
  near(spot(failed.el, 'b'), [100, 50]);
});

test('a slot for another frame, given as the chart loses its room, waits for the layout of that frame', async () => {
  const round = {
    ...size,
    marks: [arcs({ values: [1, 2], colors: ['#ff0000', '#0000ff'] })],
    frame: 'polar',
  };
  const gone = { style: { display: 'none' } };
  for (const kind of kinds) {
    for (const byResize of [true, false]) {
      const frames: string[] = [];
      const state = shallowRef({ flat: false, gone: false });
      const r = slotted(
        Plot,
        () => ({
          ...(state.value.flat ? { ...plotted, frame: 'axes', marks: dot() } : round),
          ...(state.value.gone && gone),
        }),
        kind(() => {
          const { flat } = state.value;
          return s => {
            if (flat) frames.push(s.layout.frame);
            return flat ? marked(s) : h('i', s.layout.frame);
          };
        }),
      );
      await nextTick();
      expect(text(r.el)).toBe('polar');
      state.value = { flat: true, gone: true };
      await nextTick();
      await twoFrames();
      expect([frames, spot(r.el, 'b')]).toEqual([[], null]);
      if (byResize) r.el.style.display = '';
      else state.value = { flat: true, gone: false };
      await twoFrames();
      near(spot(r.el, 'b'), [100, 50]);
      expect(new Set(frames)).toEqual(new Set(['axes']));
    }
  }
});

test('a slot taken away while the chart has no room stays away when it draws', async () => {
  const marks = dot();
  const on = ref(true);
  const gone = ref(false);
  const r = slotted(
    Plot,
    () => ({ ...plotted, marks, onLayout: () => {}, ...(gone.value && { style: { display: 'none' } }) }),
    () => (on.value ? { default: marked } : undefined),
  );
  gone.value = true;
  await twoFrames();
  on.value = false;
  await nextTick();
  gone.value = false;
  await twoFrames();
  expect(spot(r.el, 'b')).toBeNull();
});

test('a slot is called once for a hover, for a render of the app and for a change of what it reads', async () => {
  const props = { ...plotted, marks: dot() };
  const note = ref('a');
  const tick = ref(0);
  const draw = vi.fn(() => h('i', note.value));
  const r = slotted(
    Plot,
    () => (tick.value, props),
    () => ({ default: () => draw() }),
  );
  await nextTick();
  for (const change of [() => hover(r.el, 103, 52), () => tick.value++, () => (note.value = 'b')]) {
    draw.mockClear();
    change();
    await nextTick();
    expect(draw).toHaveBeenCalledOnce();
  }
  expect(text(r.el)).toBe('b');
});

test('the server renders the host alone with a slot, it hydrates without a warning, and unmounting leaves nothing', async () => {
  const view = () => h(Plot, { ...plotted, marks: dot() }, { default: marked } as never);
  const bare = () => h(Plot, { ...plotted, marks: dot() });
  const html = await renderToString(createSSRApp({ render: view }));
  expect(html).toBe(await renderToString(createSSRApp({ render: bare })));
  const warnings = vi.spyOn(console, 'warn');
  const errors = vi.spyOn(console, 'error');
  const container = host();
  container.innerHTML = html;
  const app = createSSRApp({ render: view });
  app.mount(container);
  await nextTick();
  near(spot(container, 'b'), [100, 50]);
  app.unmount();
  expect(container.querySelector('b')).toBeNull();
  expect([warnings.mock.calls, errors.mock.calls]).toEqual([[], []]);
  warnings.mockRestore();
  errors.mockRestore();
});

test('no loop: an inline slot, listeners that set state, marks and axis conversions rebuilt in every render', async () => {
  let [renders, draws] = [0, 0];
  const App = defineComponent(() => {
    const layout = shallowRef<Layout>();
    const at = shallowRef<Hover | null>(null);
    return () => {
      renders++;
      return h(
        Plot,
        {
          ...plotted,
          marks: dot(),
          'data-seen': [layout.value?.width, at.value?.px].join(),
          onLayout: (l: Layout) => (layout.value = l),
          onHover: (v: Hover | null) => (at.value = v),
        } as never,
        { default: (s: Scope) => (draws++, marked(s)) } as never,
      );
    };
  });
  const r = mount(App, () => ({}));
  await twoFrames();
  const settled = [renders, draws];
  hover(r.el, 103, 52);
  await twoFrames();
  near(spot(r.el, 'i'), [100, 50]);
  expect(settled[0]).toBeLessThanOrEqual(3);
  expect(renders - settled[0]!).toBeLessThanOrEqual(2);
  expect(draws - settled[1]!).toBeLessThanOrEqual(2);

  draws = 0;
  const tick = ref(0);
  // Conversions made anew are a new layout to the core, which an app that keeps it in its state would render for.
  const inline = slotted(
    Plot,
    () => (
      tick.value,
      { ...plotted, x: { ...span(10), to: (v: number) => v, from: (v: number) => v }, marks: dot() }
    ),
    () => ({ default: (s: Scope) => (draws++, marked(s)) }),
  );
  await twoFrames();
  const before = draws;
  tick.value++;
  await twoFrames();
  near(spot(inline.el, 'b'), [100, 50]);
  expect(draws - before).toBe(1);
});

const KEY = Symbol.for('swiftplot.chart');
const two = [
  { x: 0, a: 0.2, b: 0.8 },
  { x: 10, a: 0.2, b: 0.8 },
];
const swatchAt = (el: HTMLElement, png: Awaited<ReturnType<typeof decode>>) => {
  const swatch = [...el.querySelectorAll('span')].find(s => s.style.backgroundColor)!;
  const [o, r] = [el.firstElementChild!.getBoundingClientRect(), swatch.getBoundingClientRect()];
  return png.at(r.left - o.left + r.width / 2, r.top - o.top + r.height / 2);
};

test('a template ref on LineChart and on Plot is a ChartRef toBlob exports a PNG from', async () => {
  const line = shallowRef<ChartRef | null>(null);
  const plotted = shallowRef<ChartRef | null>(null);
  mount(LineChart, () => ({ ref: line, data: rows(() => 0.5), width: 100, height: 100, ...look }));
  mount(Plot, () => ({
    ref: plotted,
    animate: false,
    width: 100,
    height: 100,
    margin: ZERO,
    marks: [dots({ x: [0], y: [0], r: [50], color: '#0000ff' })],
  }));
  await nextTick();
  expect(red((await decode(await toBlob(line.value, { scale: 1 }))).at(50, 50))).toBe(true);
  expect((await decode(await toBlob(plotted.value, { scale: 1 }))).at(50, 50)).toEqual([0, 0, 255, 255]);
});

test('a function ref that exports the moment it gets the object exports the committed props, at mount and on update', async () => {
  let made: Promise<Blob> | undefined;
  const color = ref('#ff0000');
  mount(LineChart, () => ({
    ref: (at: unknown) => {
      if (at) made = toBlob(at as ChartRef, { scale: 1 });
    },
    data: rows(() => 0.5),
    width: 100,
    height: 100,
    ...look,
    colors: [color.value],
  }));
  expect(red((await decode(await made!)).at(50, 50))).toBe(true);
  color.value = '#0000ff';
  await nextTick();
  const [R, G, B] = (await decode(await made!)).at(50, 50);
  expect([R! < 120, G! < 120, B! > 200]).toEqual([true, true, true]);
});

test("a template ref's refresh() on a LineChart and on a Plot reads an ancestor's variables again, and does nothing once unmounted", async () => {
  for (const [C, props] of [
    [LineChart, { data: rows(() => 0.5), x: 'x', y: 'a' }],
    [Plot, { marks: [] }],
  ] as const) {
    const outer = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => outer.remove());
    const at = shallowRef<ChartRef | null>(null);
    const r = mount(
      C,
      () => ({ ref: at, width: 100, height: 100, ...props }),
      outer.appendChild(document.createElement('div')),
    );
    await nextTick();
    outer.style.setProperty('--swiftplot-surface', '#fedcba');
    expect(themeIn(r.el)).toBe(light);
    at.value!.refresh();
    expect(themeIn(r.el)).toEqual({ ...light, surface: '#fedcba' });
    const kept = at.value!;
    r.unmount();
    expect(() => kept.refresh()).not.toThrow();
  }
});

test('a template ref still reads every declared prop, data among them', async () => {
  const at = shallowRef<Record<string, unknown> | null>(null);
  const data = rows(() => 0.5);
  mount(LineChart, () => ({ ref: at, data, x: 'x', y: 'a', width: 100, height: 100, ...look }));
  await nextTick();
  expect(at.value!.data).toBe(data);
  expect([at.value!.x, at.value!.y, at.value!.width, at.value!.animate]).toEqual(['x', 'a', 100, false]);
  expect(at.value![KEY as unknown as string]).toBeTypeOf('function');
});

test('a Plot given a new key gives a new template ref, and the old object rejects', async () => {
  const at = shallowRef<ChartRef | null>(null);
  const key = ref(1);
  render(() => h(Plot, { key: key.value, ref: at, width: 100, height: 100, marks: [] }));
  await nextTick();
  const first = at.value!;
  key.value = 2;
  await nextTick();
  expect(at.value).not.toBe(first);
  await expect(toBlob(at.value, { scale: 1 })).resolves.toBeInstanceOf(Blob);
  await expect(toBlob(first)).rejects.toThrow(/^toBlob: no chart is mounted$/);
});

test("an easy chart's template ref stays one object across a data update and a legend toggle, and exports the chart rebuilt", async () => {
  const at = shallowRef<ChartRef | null>(null);
  const data = shallowRef(two);
  const legend = ref(false);
  mount(LineChart, () => ({
    ref: at,
    data: data.value,
    x: 'x',
    y: ['a', 'b'],
    width: 300,
    height: 200,
    colors: ['#ff0000', '#0000ff'],
    legend: legend.value,
    animate: false,
  }));
  await nextTick();
  const first = at.value;
  data.value = [...two];
  await nextTick();
  expect(at.value).toBe(first);
  const before = toBlob(at.value, { scale: 1 });
  legend.value = true;
  await nextTick();
  expect(at.value).toBe(first);
  const el = (first as unknown as Record<symbol, () => HTMLElement>)[KEY]!();
  expect(swatchAt(el, await decode(await toBlob(at.value, { scale: 1 })))).toEqual([255, 0, 0, 255]);
  expect(swatchAt(el, await decode(await before))).not.toEqual([255, 0, 0, 255]);
});

test('whenSettled of a template ref waits on the chart a legend toggle rebuilds meanwhile, and rejects with none mounted', async () => {
  const at = shallowRef<ChartRef | null>(null);
  await expect(whenSettled(at.value)).rejects.toThrow(/^whenSettled: no chart is mounted$/);
  const legend = ref(false);
  const r = mount(LineChart, () => ({
    ref: at,
    data: two,
    x: 'x',
    y: ['a', 'b'],
    width: 300,
    height: 200,
    colors: ['#ff0000', '#0000ff'],
    legend: legend.value,
  }));
  await nextTick();
  const picture = () => {
    const canvas = r.el.querySelector('canvas')!;
    return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.join();
  };
  const waiting = whenSettled(at.value);
  legend.value = true;
  await nextTick();
  const entering = picture();
  await waiting;
  const settled = picture();
  expect(settled).not.toBe(entering);
  await new Promise(done => setTimeout(done, 400));
  expect(picture()).toBe(settled);
  const kept = at.value;
  r.unmount();
  await expect(whenSettled(kept)).rejects.toThrow(/^whenSettled: no chart is mounted$/);
});

test('with no chart mounted toBlob rejects by name: before mount, after unmount, and for an object kept past unmount', async () => {
  const at = shallowRef<ChartRef | null>(null);
  await expect(toBlob(at.value)).rejects.toThrow(/^toBlob: no chart is mounted$/);
  const r = render(() => h(LineChart<Row[]>, { ref: at, data: rows(() => 0.5), width: 100, height: 100 }));
  await nextTick();
  const kept = at.value;
  expect(kept).not.toBeNull();
  r.unmount();
  expect(at.value).toBeNull();
  await expect(toBlob(kept)).rejects.toThrow(/^toBlob: no chart is mounted$/);
  await expect(
    renderToString(createSSRApp({ render: () => h(LineChart<Row[]>, { ref: at, data: rows(() => 0.5) }) })),
  ).resolves.toContain('<div');
});

test('a first mount that throws with no @error, exported by a function ref at once, reaches the errorHandler and leaves no chart', async () => {
  const { mount: inner, calls } = fake<Props>();
  const chart: typeof inner = (el, props) => {
    if (props.label === 'bad') throw new Error('bad');
    return inner(el, props);
  };
  const label = ref('bad');
  let exported: Promise<unknown> | undefined;
  const app = createApp({
    render: () =>
      h(bind(chart, declared), {
        label: label.value,
        ref: (at: unknown) => {
          if (at) exported ??= toBlob(at as ChartRef).catch((e: unknown) => e);
        },
      }),
  });
  app.config.errorHandler = vi.fn();
  app.mount(host());
  expect(await exported).toEqual(new Error('bad'));
  expect(app.config.errorHandler).toHaveBeenCalledOnce();
  expect(calls.create).toHaveLength(0);
  label.value = 'good';
  await nextTick();
  expect(calls.create.map(c => c.props)).toEqual([{ label: 'good' }]);
  app.unmount();
  expect([calls.create.length, calls.destroy]).toEqual([1, 1]);
});

test('a first mount that fails into @error leaves a ref that rejects as not mounted; props that work then export', async () => {
  const at = shallowRef<ChartRef | null>(null);
  const onError = vi.fn();
  const y = ref('nope');
  mount(LineChart, () => ({
    ref: at,
    data: rows(() => 0.5),
    x: 'x',
    y: y.value,
    width: 100,
    height: 100,
    onError,
    ...look,
  }));
  await nextTick();
  expect(onError).toHaveBeenCalledOnce();
  const first = at.value;
  await expect(toBlob(first)).rejects.toThrow(/^toBlob: no chart is mounted$/);
  y.value = 'a';
  await nextTick();
  expect(at.value).toBe(first);
  expect(red((await decode(await toBlob(first, { scale: 1 }))).at(50, 50))).toBe(true);
});

test('a slot of a pie receives the centre and radius of its circle, and a Plot with axes none', async () => {
  const circle: Draw = ({ layout }) => h('i', [layout.cx, layout.cy, layout.r].join(' '));
  const margin = ref<object>();
  const pie = slotted(
    PieChart,
    () => ({ width: 200, height: 101, legend: false, animate: false, data: [1, 2], margin: margin.value }),
    () => ({ default: circle }),
  );
  await nextTick();
  expect(text(pie.el)).toBe('100 50.5 42.5');
  margin.value = { left: 30 };
  await nextTick();
  expect(text(pie.el)).toBe('111 50.5 42.5');
  const flat = slotted(
    Plot,
    () => ({ ...plotted, marks: dot() }),
    () => ({ default: circle }),
  );
  await nextTick();
  expect(text(flat.el)).toBe('  ');
});

test.each(DOORS)('a %s takes a ticked() axis and a bar() with maxWidth, and draws them', (name, Plot) => {
  const p = mount(Plot, () => ({
    ...(name === 'Plot' && { animate: false }),
    width: 100,
    height: 100,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    x: ticked({ domain: [-0.5, 0.5], label: '' }, [-0.25, 0.25]),
    y: { domain: [0, 1], label: '', hidden: true },
    marks: [bar({ x1: [-0.4], x2: [0.4], y: [1], color: '#ff0000', maxWidth: 40 })],
  }));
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
    const r = mount(SPECIMEN_COMPONENTS[kind] as Component, () => ({ ...props, ...calls }));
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
      const r = mount(Plot, () => ({ ...spec, ...calls }));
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
  expect(plotParts(mount(Plot, () => ({ ...plotLined, ...props })).el)).toEqual(parts);
});

test("Plot's entrance honours reduced motion", () => {
  const real = window.matchMedia.bind(window);
  const spy = vi
    .spyOn(window, 'matchMedia')
    .mockImplementation(q => (q.includes('reduced-motion') ? real('all') : real(q)));
  onTestFinished(() => spy.mockRestore());
  expect(plotParts(mount(Plot, () => plotLined).el)).toEqual([1, 1, 1, true]);
});

test('a Plot rendered with defaults: false drops them, and takes them again without it', async () => {
  const given = ref<object>({});
  const r = mount(Plot, () => ({ ...plotLined, animate: false, ...given.value }));
  given.value = { defaults: false };
  await nextTick();
  expect(plotParts(r.el)).toEqual([0, 0, 0, true]);
  given.value = {};
  await nextTick();
  expect(plotParts(r.el)).toEqual([1, 1, 1, true]);
});

test("a LineChart's onHover and onClick get the rows its tooltip reads by x", async () => {
  const [onHover, onClick] = [vi.fn<(h: Hover | null) => void>(), vi.fn()];
  const r = mount(LineChart, () => ({
    ...look,
    data: rows(x => x / 10),
    x: 'x',
    y: 'a',
    width: 100,
    height: 100,
    onHover,
    onClick,
  }));
  await point(r.el, 60, 50);
  const read = [{ label: 'a', y: expect.closeTo(0.6), axis: 'y', visible: true }];
  expect(onHover.mock.lastCall![0]!.rows).toEqual(read);
  click(r.el, 60, 50);
  expect(onClick.mock.lastCall![1].rows).toEqual(read);
});

test('LineChart and ScatterChart take the tooltip as an object with functions: a prefix, value and after by x, a text of a title and rows nearest', () => {
  const data = [
    { x: 0, a: 1 },
    { x: 1, a: 2 },
  ];
  const box = { data, x: 'x', y: 'a', width: 100, height: 100, margin: ZERO, animate: false, legend: false };
  const after = () => [{ label: 'sum', value: 's' }];
  const lined = mount(LineChart, () => ({
    ...box,
    tooltip: { title: { prefix: 'N: ' }, value: (v: number) => `${v} u`, snap: Math.round, after },
  }));
  hover(lined.el, 99, 50);
  expect(tipLines(lined.el)).toEqual(['N: 1', 'a: 2 u', 'sum: s']);
  const text = () => ({ title: 'T', rows: [{ label: 'L', value: 'V' }] });
  const dotted = mount(ScatterChart, () => ({ ...box, tooltip: { text, reach: Infinity } }));
  hover(dotted.el, 50, 50);
  expect(tipLines(dotted.el)).toEqual(['T', 'L: V']);
});

test("a barChart spec with font draws the chart's fonts through Plot and BarePlot with one fonts(); Plot's font replaces it whole, follows a change and gives it back when removed; BarePlot declares no font", async () => {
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
  } as const;
  const spec = barChart.spec(props);
  const onError = vi.fn();
  const want = facesOf(mount(components.BarChart as Component, () => ({ ...props })).el);
  expect(want).toEqual(new Set(['700 12px normal']));
  const bare = mount(BarePlot as Component, () => ({ ...spec, onError })).el;
  expect(facesOf(bare)).toEqual(want);
  const font = ref<object | undefined>();
  const r = mount(components.Plot as Component, () => ({
    ...spec,
    animate: false,
    onError,
    ...(font.value && { font: font.value }),
  }));
  expect(facesOf(r.el)).toEqual(want);
  for (const [next, faces] of [
    [{ size: 14 }, ['400 14px normal']],
    [{ size: 16 }, ['400 16px normal']],
    [undefined, [...want]],
  ] as const) {
    font.value = next;
    await settle();
    expect(facesOf(r.el)).toEqual(new Set(faces));
    expect(facesOf(bare)).toEqual(want);
  }
  font.value = { size: 14 };
  await settle();
  r.unmount();
  expect(facesOf(mount(components.Plot as Component, () => ({ ...spec, animate: false })).el)).toEqual(want);
  expect(onError).not.toHaveBeenCalled();
  expect(Object.keys((BarePlot as unknown as { props: object }).props)).not.toContain('font');
  for (const C of [components.Plot, components.BarChart, components.PieChart])
    expect(Object.keys((C as unknown as { props: object }).props)).toContain('font');
});

test('AreaChart, BarChart and ScatterChart take hit as a prop: false answers no pointer and lights no area, and leaving it out again does', async () => {
  const hit = ref<boolean | undefined>(false);
  const onHover = vi.fn<(h: Hover | null) => void>();
  const box = { width: 100, height: 100, legend: false, ...look, onHover };
  const charts = [
    mount(BarChart, () => ({ ...box, data: [{ c: 'a', v: 1 }], x: 'c', y: 'v', hit: hit.value })),
    mount(ScatterChart, () => ({
      ...box,
      data: [{ x: 0.5, v: 0.5 }],
      x: 'x',
      y: 'v',
      xAxis: { domain: [0, 1] },
      hit: hit.value,
    })),
  ];
  const area = mount(AreaChart, () => ({
    ...box,
    colors: ['#ff0000', '#0000ff'],
    data: [
      { x: 0, a: 0.5, b: 0.5 },
      { x: 1, a: 0.5, b: 0.5 },
    ],
    x: 'x',
    y: ['a', 'b'],
    stack: true,
    hit: hit.value,
  }));
  const answers = async () => {
    const got: unknown[] = [];
    for (const { el } of charts) {
      await point(el, 40, 50);
      await point(el, 50, 50);
      got.push(onHover.mock.lastCall?.[0]?.hit?.mark.type ?? null);
    }
    await point(area.el, 50, 75);
    return [...got, pixel(area.el, 50, 25)[3]! < 255];
  };
  expect(await answers()).toEqual([null, null, false]);
  hit.value = undefined;
  await nextTick();
  expect(await answers()).toEqual(['bar', 'dots', true]);
  for (const c of [...charts, area]) expect(c.el.querySelector('[hit]')).toBeNull();
});

test('a slot without swiftplot/geometry gets undefined for it, where @geometry goes to @error and leaves the other listeners to the chart', async () => {
  const slot = vi.fn(() => []);
  const onError = vi.fn();
  const data = rows(() => 0.5);
  const onClick = vi.fn();
  const own = ref<object>({});
  const r = slotted(
    LineChart,
    () => ({ data, onError, ...own.value }),
    () => ({ default: slot }),
  );
  await nextTick();
  const scope = { layout: expect.objectContaining({ frame: 'axes' }), hover: null, geometry: undefined };
  expect(slot.mock.lastCall).toEqual([scope]);
  expect(onError).not.toHaveBeenCalled();
  const canvas = r.el.querySelector('canvas');
  for (const more of [{}, {}, { lineWidth: -1 }]) {
    own.value = { onClick, onGeometry() {}, ...more };
    await nextTick();
  }
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
    expect.stringContaining("onGeometry needs import 'swiftplot/geometry'"),
    expect.stringContaining('lineWidth takes'),
  ]);
  expect(r.el.querySelector('canvas')).toBe(canvas);
  click(r.el, 100, 50);
  expect(onClick).toHaveBeenCalledTimes(1);
  own.value = { lineWidth: 4 };
  await nextTick();
  expect(onError).toHaveBeenCalledTimes(2);
});

test('a LineChart refused for its @geometry is drawn once that is taken away, with no other prop changed', async () => {
  const onError = vi.fn();
  const data = rows(() => 0.5);
  const own = ref<object>({ onGeometry() {} });
  const r = mount(LineChart, () => ({ data, onError, ...own.value }));
  own.value = { onGeometry() {} };
  await nextTick();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(r.el.querySelector('canvas')).toBeNull();
  own.value = {};
  await nextTick();
  expect(r.el.querySelector('canvas')).not.toBeNull();
  expect(onError).toHaveBeenCalledTimes(1);
});

test('a null prop reads as left out on a LineChart, first and when set later, a null height taking the fallback', async () => {
  const props = ref<object>({ lineWidth: null, height: null, theme: null });
  const draw = (more: object) => ({ data: STILL, width: 200, animate: false, ...more });
  const left = mount(LineChart, () => draw({}));
  const r = mount(LineChart, () => draw(props.value));
  const shot = (el: HTMLElement) => [el.clientHeight, canvasOf(el).toDataURL()];
  expect(shot(r.el)).toEqual(shot(left.el));
  expect(r.el.clientHeight).toBeGreaterThan(0);
  props.value = { lineWidth: 6, height: 90, theme: 'dark' };
  await nextTick();
  expect(shot(r.el)).not.toEqual(shot(left.el));
  props.value = { lineWidth: null, height: null, theme: null };
  await nextTick();
  expect(shot(r.el)).toEqual(shot(left.el));
});
const STILL = [1, 3, 2];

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
  const own = shallowRef<object>(live(5));
  const r = render(() => h(LineChart as Component, { onError, ...own.value }));
  onTestFinished(r.unmount);
  const next = async (props: object) => {
    own.value = props;
    await nextTick();
  };
  const canvas = r.el.querySelector('canvas');
  expect(noteOff(r.el)).toBeGreaterThan(10);
  for (const n of [6, 7]) {
    await nextFrame();
    await next(live(n));
    expect(noteOff(r.el)).toBeGreaterThan(10);
  }
  const fresh = render(() => h(LineChart as Component, live(7)));
  onTestFinished(fresh.unmount);
  expect(Math.abs(noteOff(fresh.el))).toBeLessThan(1);
  await next(live(7, 'Higher'));
  expect(r.el.textContent).toContain('Higher');
  await next({ ...live(7), notes: [{ x: 2, y: 1, text: '' }] });
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual([
    'lineChart: notes[0].text takes a string that is not empty',
  ]);
  expect(r.el.textContent).toContain('Higher');
  await next({ ...live(7), notes: undefined });
  expect(r.el.textContent).not.toContain('High');
  expect(r.el.querySelector('canvas')).toBe(canvas);
});

test('notes reach a HistogramChart, a BoxPlotChart, a CandlestickChart and a HeatmapChart, and go once left out', async () => {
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
    const more = shallowRef<object>({});
    const r = render(() => h(C as Component, { ...props, ...more.value }));
    onTestFinished(r.unmount);
    const canvas = r.el.querySelector('canvas');
    expect(r.el.textContent).toContain('Here');
    more.value = { notes: undefined };
    await nextTick();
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

test('the notes of a Plot stand in place of those of one notes() in use, on that Plot alone, and give them back; a BarePlot has the ones in use and declares none', async () => {
  const onError = vi.fn();
  const n = notes([{ x: 2, y: 12, text: 'Own' }]);
  const use = [n];
  const own = shallowRef<object>({});
  const bare = render(() => h(BarePlot as Component, { ...inline(), use, onError }));
  const r = render(() => h(Plot as Component, { ...inline(), animate: false, use, onError, ...own.value }));
  onTestFinished(() => [bare, r].forEach(k => k.unmount()));
  const next = async (props: object) => {
    own.value = props;
    await nextTick();
  };
  const canvas = r.el.querySelector('canvas');
  const both = () => [notesIn(r.el), notesIn(bare.el)];
  expect(both()).toEqual([['Own'], ['Own']]);
  await next({ notes: [{ x: 2, y: 12, text: 'Prop' }] });
  expect(both()).toEqual([['Prop'], ['Own']]);
  n.set([{ x: 2, y: 12, text: 'Later' }]);
  expect(both()).toEqual([['Prop'], ['Later']]);
  await next({ notes: [{ x: 'a', y: 12, text: 'Wrong' }] });
  expect(onError.mock.calls.map(([e]) => (e as Error).message)).toEqual(['mount: notes[0].x takes a number']);
  expect(both()).toEqual([['Prop'], ['Later']]);
  await next({});
  expect(both()).toEqual([['Later'], ['Later']]);
  expect(r.el.querySelector('canvas')).toBe(canvas);
  expect(onError).toHaveBeenCalledTimes(1);
  const declared = (C: unknown) => Object.keys((C as { props: object }).props);
  expect(declared(Plot)).toContain('notes');
  expect(declared(BarePlot)).not.toContain('notes');
});

test('the notes of a Plot made anew at each render keep the side of one, and the open box, the button and the focus of another', async () => {
  const wide = 'Donaudampfschifffahrtsgesellschaft'.repeat(3);
  const own = shallowRef({ up: 20 });
  const r = render(() =>
    h(Plot as Component, {
      ...inline(own.value.up),
      animate: false,
      notes: [
        { x: 2, y: 19.5, text: 'High', ring: true },
        { x: 1, y: 5, text: wide, ring: true },
      ],
    }),
  );
  onTestFinished(r.unmount);
  const next = async (up: number) => {
    own.value = { up };
    await nextTick();
  };
  const canvas = r.el.querySelector('canvas');
  expect(noteOff(r.el)).toBeGreaterThan(10);
  const button = r.el.querySelector<HTMLElement>('button[aria-label]')!;
  await nextFrame();
  await next(40);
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
    await next(40);
    await nextFrame();
    expect(open()).toBe(true);
    expect(r.el.querySelector('button[aria-label]')).toBe(button);
    expect(document.activeElement).toBe(button);
  }
  expect(r.el.querySelector('canvas')).toBe(canvas);
});
