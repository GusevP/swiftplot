import { JSDOM } from 'jsdom';
import { afterEach, expect, test, vi } from 'vitest';

import {
  above,
  area,
  arranger,
  band,
  bar,
  beside,
  brand,
  dark,
  dashed,
  dots,
  focusing,
  fonts,
  gradient,
  crosshair,
  hoverFocus,
  legend,
  light,
  line,
  linked,
  loupe,
  sync,
  monotoneX,
  nearestOnLine,
  onClick as onClickOf,
  onHover as onHoverOf,
  onLayout as onLayoutOf,
  onPointerChange as onPointerChangeOf,
  plot,
  rule,
  sharedZero,
  ticked,
  time,
  toBlob,
  tooltip,
  whenSettled,
  zone,
  type Link,
  type LoupeAt,
} from '../../src/index.js';
import {
  areaChart,
  barChart,
  boxPlotChart,
  candlestickChart,
  comboChart,
  funnelChart,
  heatmapChart,
  histogramChart,
  lineChart,
  mount,
  mountBare,
  pieChart,
  radarChart,
  radialBarChart,
  sankeyChart,
  scatterChart,
  sunburstChart,
  treemapChart,
} from '../../src/charts/index.js';
import { timeTitle } from '../../src/timeTitle.js';
import { geometry, geometryOf, type Geometry } from '../../src/geometry.js';
import '../../src/loupe.js';
import '../../src/syncing.js';
import { rgba } from '../../src/gl.js';
import { CHARTS, SPECIMENS } from '../acceptance.js';
import { KeptContext, MockContext, contextMock, errors } from './errors.js';
import {
  DARK_SHADOW,
  LIGHT_SHADOW,
  loupeBox,
  shadowAlphas,
  shows,
  swatchOf,
  tipBoxOf,
  tipBoxesOf,
  tipLines,
  tipRowsOf,
} from '../helpers.js';
import { captures } from '../../src/chart.js';
import { entriesIn } from '../../src/features/entries.js';
import { legendOf } from '../../src/features/legend.js';
import { keepRoom } from '../../src/features/room.js';
import type { Feature, Internals } from '../../src/types.js';
import { isDark, rgbaOf } from '../../src/paint.js';

type Loose = (el: HTMLElement, props: object) => { update(p: object): void; destroy(): void };

const SIZE = { width: 300, height: 200 };

const ramp = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i, a: i / (n - 1), b: 1 - i / n }));
const fruit = () => [
  { name: 'apples', visits: 3 },
  { name: 'pears', visits: 1 },
];
const disk = () => [
  {
    name: 'Media',
    children: [
      { name: 'Photos', value: 60 },
      { name: 'Video', value: 20 },
    ],
  },
  { name: 'Apps', value: 40 },
];

const KINDS = [
  ['lineChart', lineChart, { data: ramp(5), y: ['a', 'b'] }],
  ['areaChart', areaChart, { data: ramp(5) }],
  ['barChart', barChart, { data: fruit(), x: 'name', y: 'visits' }],
  ['scatterChart', scatterChart, { data: ramp(5) }],
  ['comboChart', comboChart, { data: ramp(5), bars: 'a' }],
  ['pieChart', pieChart, { data: fruit(), value: 'visits' }],
  ['funnelChart', funnelChart, { data: fruit(), value: 'visits' }],
  ['radialBarChart', radialBarChart, { data: fruit(), value: 'visits' }],
  ['radarChart', radarChart, { data: fruit(), x: 'name', y: ['visits'] }],
  ['heatmapChart', heatmapChart, { data: [{ d: 'mon', h: 'am', v: 1 }], x: 'd', y: 'h', value: 'v' }],
  ['histogramChart', histogramChart, { data: [1, 2, 2, 3] }],
  ['boxPlotChart', boxPlotChart, { data: [1, 2, 3, 4, 9] }],
  [
    'candlestickChart',
    candlestickChart,
    { data: [{ t: 0, o: 1, h: 2, l: 0, c: 1 }], x: 't', open: 'o', high: 'h', low: 'l', close: 'c' },
  ],
  ['sankeyChart', sankeyChart, { data: [{ source: 'a', target: 'b', value: 1 }] }],
  ['treemapChart', treemapChart, { data: disk() }],
  ['sunburstChart', sunburstChart, { data: disk() }],
] as const;

const DOORS = [
  ['mount', mount],
  ['mountBare', mountBare],
] as const;
const RED_LINE = [line({ label: 'a', x: [0, 1], y: [0, 1], color: 'red' })];

const host = (doc = document) => doc.body.appendChild(doc.createElement('div'));
const text = (el: HTMLElement) => el.textContent ?? '';
const series = (el: HTMLElement) => [...el.querySelectorAll('[role=button]')].map(e => e.textContent);
const leaves = (el: HTMLElement) =>
  [...el.querySelectorAll('*')].filter(e => !e.children.length).map(e => e.textContent);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

test.runIf('jsdom' in globalThis)('the error spy sees what jsdom logs for getContext', () => {
  const seen = errors();
  document.createElement('canvas').getContext('2d');
  expect(seen.join()).toMatch(/getContext/);
});

test.each([
  ...KINDS,
  ...DOORS.map(([name, door]) => [name, door, { marks: RED_LINE, use: [legend()] }] as const),
] as const)('%s is made, updated and destroyed without a canvas', (_, chart, given) => {
  const seen = errors();
  const el = host();
  const c = (chart as unknown as Loose)(el, { ...SIZE, ...given });
  c.update({ ...given, width: 240 });
  c.destroy();
  expect(el.childElementCount).toBe(0);
  expect(seen).toEqual([]);
});

test.each([
  ['lineChart', lineChart],
  ['areaChart', areaChart],
] as const)(
  'a sparkline %s with its last dot is made, turned off and on, and destroyed without a canvas',
  (_, chart) => {
    const seen = errors();
    const el = host();
    const given = { data: ramp(5), y: ['a', 'b'], sparkline: { last: true } };
    const c = (chart as unknown as Loose)(el, { ...SIZE, height: 32, ...given });
    c.update({ sparkline: false });
    c.update({ sparkline: true, yAxis: {} });
    c.destroy();
    expect(el.childElementCount).toBe(0);
    expect(seen).toEqual([]);
  },
);

test.each([
  ['lineChart', lineChart, { data: ramp(5), y: ['a', 'b'] }],
  ['areaChart', areaChart, { data: ramp(5), y: ['a', 'b'], stack: true }],
  ['comboChart', comboChart, { data: ramp(5), lines: 'a', bars: 'b' }],
] as const)(
  'a %s with points is made, updated and destroyed without a canvas, its legend showing the glyph',
  (_, chart, given) => {
    const seen = errors();
    const el = host();
    const c = (chart as unknown as Loose)(el, { ...SIZE, ...given, points: { shape: 'star' } });
    expect(
      [...el.querySelectorAll<HTMLElement>('span > span')].some(s => s.style.clipPath.includes('polygon(')),
    ).toBe(true);
    c.update({ points: { r: 5 } });
    c.update({ points: false });
    c.destroy();
    expect(el.childElementCount).toBe(0);
    expect(seen).toEqual([]);
  },
);

test.each([...KINDS, ...DOORS.map(([name, door]) => [name, door, { marks: RED_LINE }] as const)] as const)(
  '%s writes its text in --swiftplot-text set on its element',
  (_, chart, given) => {
    const seen = errors();
    const el = host();
    el.style.setProperty('--swiftplot-text', '#102030');
    (chart as unknown as Loose)(el, { ...SIZE, ...given });
    const colors = [...el.querySelectorAll('div')].map(d => d.style.color);
    expect(colors.filter(c => c === 'rgb(16, 32, 48)' || c === '#102030')).not.toEqual([]);
    expect(seen).toEqual([]);
  },
);

test.each([
  ['barChart', barChart, { data: fruit(), x: 'name', y: 'visits' }],
  ['comboChart', comboChart, { data: ramp(5), lines: 'a', bars: 'b' }],
] as const)(
  'a %s with maxBarWidth and hoverColor is made, hovered, updated and destroyed without a canvas, its axis written',
  (_, chart, given) => {
    const seen = errors();
    const el = host();
    const c = (chart as unknown as Loose)(el, { ...SIZE, ...given, maxBarWidth: 4, hoverColor: 'red' });
    expect(el.textContent).toMatch(/\d/);
    const over = (clientX: number) =>
      el.firstElementChild!.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY: 50 }));
    for (let x = 0; x < SIZE.width; x += 5) over(x);
    c.update({ hoverColor: 'blue' });
    c.update({ hoverColor: undefined });
    c.update({ maxBarWidth: 0 });
    c.update({ maxBarWidth: undefined });
    c.destroy();
    expect(el.childElementCount).toBe(0);
    expect(seen).toEqual([]);
  },
);

test('plot() is made, updated and destroyed without a canvas', () => {
  const seen = errors();
  const el = host();
  const c = plot(el, { ...SIZE, marks: [line({ x: [0, 1], y: [0, 1], color: 'red' })] });
  c.update({ marks: [line({ x: [0, 1, 2], y: [0, 1, 2], color: 'red' })] });
  c.destroy();
  expect(seen).toEqual([]);
});

test.each([
  ['no canvas', (): void => {}],
  [
    'a 2D context from a canvas mock',
    (): void => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
] as const)('with %s, fonts() is made, read again, set and destroyed with its chart', (name, given) => {
  given();
  const seen = errors();
  const f = fonts({
    weight: 700,
    size: 14,
    tick: { style: 'italic' },
    axisTitle: { size: 18 },
    dataLabel: { weight: 300 },
    legend: { size: 16 },
    annotation: { style: 'italic' },
  });
  const el = host();
  el.style.setProperty('--swiftplot-tick-font-weight', '300');
  const c = plot(el, {
    ...SIZE,
    x: { domain: [0, 1], label: 'across' },
    y: { domain: [0, 1], label: 'up' },
    marks: [
      line({ x: [0, 1], y: [0, 1], color: 'red', label: 'a' }),
      bar({ x1: [0.4], x2: [0.6], y: [0.5], color: 'blue', text: () => 'value' }),
      rule({ y: 0.25, color: 'red', text: 'goal' }),
    ],
    use: [f, legend()],
  });
  expect(el.textContent).toContain('across');
  const styleOf = (text: string) =>
    [...el.querySelectorAll<HTMLElement>('div')].find(d => !d.children.length && d.textContent === text)
      ?.style;
  expect([styleOf('value')?.fontStyle, styleOf('value')?.fontWeight]).toEqual(['normal', '300']);
  expect([styleOf('goal')?.fontStyle, styleOf('goal')?.fontWeight]).toEqual(['italic', '700']);
  c.update({ theme: { ...light } });
  f.set({ tick: { weight: 'bold' } });
  c.update({ width: 0, height: 0 });
  f.set({});
  c.destroy();
  f.set({ size: 20 });
  expect(el.childElementCount).toBe(0);
  if (name === 'no canvas') expect(seen).toEqual([]);
});

test.each([
  ['no canvas', (): void => {}],
  [
    'a 2D context from a canvas mock',
    (): void => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
] as const)(
  'with %s, font on an easy chart and mount() is set, changed, read again from the variables and dropped',
  (name, given) => {
    given();
    const seen = errors();
    const el = host();
    el.style.setProperty('--swiftplot-data-label-font-style', 'italic');
    const rows = [{ c: 'p', a: 1.23 }];
    const c = barChart(el, { ...SIZE, data: rows, x: 'c', y: 'a', text: true, font: { weight: 700 } });
    const root = () => el.firstElementChild as HTMLElement;
    const label = () =>
      [...el.querySelectorAll<HTMLElement>('div')].find(d => !d.children.length && d.textContent === '1.23')
        ?.style;
    expect(root().style.fontWeight).toBe('700');
    expect(label()?.fontStyle).toBe('italic');
    expect(() => c.update({ font: { size: -1 } })).toThrow(
      'barChart: font: size takes a positive number of px',
    );
    c.update({ font: { weight: 300, dataLabel: { style: 'normal' } } });
    expect([root().style.fontWeight, label()?.fontStyle]).toEqual(['300', '']);
    c.update({ font: undefined });
    expect([root().style.fontWeight, label()?.fontStyle]).toEqual(['400', 'italic']);
    c.refresh();
    c.update({ width: 0, height: 0 });
    c.destroy();
    const m = mount(host(), {
      ...SIZE,
      marks: [line({ x: [0, 1], y: [0, 1], color: 'red' })],
      font: { size: 14 },
    });
    m.update({ font: { size: 16 } });
    m.destroy();
    if (name === 'no canvas') expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', (): void => {}],
  [
    'a 2D context from a canvas mock',
    (): void => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
] as const)(
  'with %s, crowded bar labels take one step, the same on each draw, and a chart of no size throws nothing',
  (name, given) => {
    given();
    const seen = errors();
    const el = host();
    const data = Array.from({ length: 12 }, (_, i) => ({ c: `c${i}`, v: 1234 }));
    const c = barChart(el, { ...SIZE, data, x: 'c', y: 'v', text: true, animate: false });
    const forms = () =>
      [...el.querySelectorAll<HTMLElement>('div')]
        .filter(d => !d.children.length && d.textContent === '1,234')
        .map(d => d.style.transform || 'level');
    // Twelve "1,234", 35 px estimated, on a step under 25 px.
    const first = forms();
    expect(first).toEqual(Array.from({ length: 12 }, () => 'rotate(-90deg)'));
    c.refresh();
    expect(forms()).toEqual(first);
    c.update({ width: 0, height: 0 });
    c.update({ width: 0, height: SIZE.height });
    c.update(SIZE);
    expect(forms()).toEqual(first);
    c.destroy();
    if (name === 'no canvas') expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', false],
  ['a 2D context from a canvas mock', true],
] as const)(
  'with %s, a dashed rule has a canvas of its own, made, redrawn, cleared and destroyed without an error',
  (_, mocked) => {
    const calls: string[] = [];
    const el = host();
    if (mocked) vi.stubGlobal('CanvasRenderingContext2D', MockContext);
    if (mocked)
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
        this: HTMLCanvasElement,
      ) {
        const mock = contextMock();
        // The rules' canvas is the only one made after the chart's own.
        const ruled = !!el.querySelector('canvas');
        return new Proxy(mock, {
          get: (t, k) =>
            ruled && (k === 'setLineDash' || k === 'clearRect')
              ? (...a: unknown[]) => void calls.push(`${String(k)} ${a.join()}`)
              : t[k],
        });
      });
    const seen = errors();
    const ruled = (dash: number[]) =>
      rule({ y: 0.5, color: 'red', width: 2, dash, text: { value: 'goal', align: 'center', color: 'blue' } });
    const note = bar({ x1: [0.4], x2: [0.6], y: [0.2], color: 'blue', text: () => 'kept' });
    const c = plot(el, {
      ...SIZE,
      x: { domain: [0, 1], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [note, ruled([2, 4])],
    });
    expect(el.querySelectorAll('canvas')).toHaveLength(2);
    c.update({ marks: [note, ruled([8, 4])] });
    c.update({ marks: [note] });
    expect(el.querySelectorAll('canvas')).toHaveLength(2);
    const cleared = 'clearRect 0,0,300,200';
    if (mocked) expect(calls).toEqual(['setLineDash 2,4', cleared, 'setLineDash 8,4', cleared]);
    c.destroy();
    expect(el.querySelectorAll('canvas')).toHaveLength(0);
    expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', false],
  ['a 2D context from a canvas mock', true],
] as const)(
  'with %s, a hatched zone with a text object draws, turns its hatch off and on, and is destroyed without an error',
  (_, mocked) => {
    const clips: number[] = [];
    if (mocked) {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
        const mock = contextMock();
        return new Proxy(mock, { get: (t, k) => (k === 'clip' ? () => void clips.push(1) : t[k]) });
      });
    }
    const seen = errors();
    const el = host();
    const banded = (hatch?: true | { angle: number }) =>
      zone({
        x1: 0.2,
        x2: 0.4,
        color: 'red',
        hatch,
        text: { value: 'quiet', verticalAlign: 'bottom', color: 'blue' },
      });
    const unit: [number, number] = [0, 1];
    const options = { ...SIZE, x: { domain: unit, label: '' }, y: { domain: unit, label: '' } };
    const c = plot(el, { ...options, marks: [banded(true)] });
    const written = () =>
      [...el.querySelectorAll('div')].some(d => !d.children.length && d.textContent === 'quiet');
    expect(written()).toBe(true);
    const hatched = clips.length;
    c.update({ ...options, marks: [banded()] });
    const plain = clips.length - hatched;
    c.update({ ...options, marks: [banded({ angle: -45 })] });
    // The plot clips once a paint; a hatch once more.
    if (mocked) expect([plain, clips.length - hatched - plain]).toEqual([hatched - 1, hatched]);
    const easy = lineChart(host(), {
      ...SIZE,
      data: [1, 2, 3],
      zones: [{ x: [0, 1], hatch: true, text: 'easy' }],
    });
    easy.update({ data: [1, 2, 3], zones: [{ x: [0, 1], text: { value: 'easy', align: 'center' } }] });
    expect(() => easy.update({ data: [], zones: [{ x: [0, 1], hatch: { gap: 0 } }] })).toThrow(
      'lineChart: zones[0].hatch.gap and hatch.width take a number above 0',
    );
    easy.destroy();
    c.destroy();
    expect(el.childElementCount).toBe(0);
    expect(seen).toEqual([]);
  },
);

test('a dashed line and one dashed from an x are made and updated without a canvas', () => {
  const seen = errors();
  const el = host();
  const lines = (n: number) => [
    line({ label: 'a', x: [0, 1, n], y: [0, 1, n], color: 'red', dash: dashed([4, 4]) }),
    line({ label: 'b', x: [0, 1, n], y: [1, 0, n], color: 'blue', dash: dashed(undefined, { fromX: 0.5 }) }),
  ];
  const c = plot(el, { ...SIZE, marks: lines(2), use: [legend()] });
  c.update({ marks: lines(3) });
  expect(el.querySelector<HTMLElement>('span > span')!.style.borderBottom).toContain('dashed');
  c.destroy();
  expect(seen).toEqual([]);
});

test('a legend that gives way to names hands them its keyboard focus and takes it back, with nothing laid out', () => {
  const seen = errors();
  const el = host();
  let fits = false;
  const button = document.createElement('button');
  const names: Feature = c => {
    const box = c.layer('div');
    const list = entriesIn(c, box, true);
    const settle = keepRoom(c, 'right', {
      candidates: () => [
        {
          widen: m => void (m.right += 50),
          fits: () => fits,
          commit: () => list.fill(() => (list.add(button, { id: 'a', group: 'a' }), [button])),
        },
      ],
      clear: () => list.clear(),
    });
    return { update: settle, destroy: list.destroy };
  };
  const marks = ['a', 'b'].map(label => line({ label, x: [0, 1], y: [0, 1], color: 'red' }));
  const c = plot(el, { ...SIZE, marks, use: [legendOf({}, true), names] });
  const entry = () => el.querySelector<HTMLElement>('span[role=button]');
  entry()!.focus();
  expect(document.activeElement).toBe(entry());
  fits = true;
  c.update({});
  expect(entry()).toBeNull();
  expect(document.activeElement).toBe(button);
  fits = false;
  c.update({});
  expect(button.isConnected).toBe(false);
  expect(document.activeElement).toBe(entry());
  fits = true;
  c.update({});
  fits = false;
  c.update({ marks: [line({ x: [0, 1], y: [0, 1], color: 'red' })] });
  expect(entry()).toBeNull();
  expect(document.activeElement).toBe(el.firstElementChild);
  c.destroy();
  expect(seen).toEqual([]);
});

test.each(['with', 'without'])(
  'entries hold the keyboard focus of a series that has none, and hand it on, %s a blur event',
  how => {
    const seen = errors();
    let c!: Internals;
    const chart = plot(host(), { ...SIZE, marks: [], use: [i => ((c = i), { destroy() {} })] });
    const made = () => {
      const box = c.layer('div');
      return { box, list: entriesIn(c, box, true) };
    };
    const [one, two] = [made(), made()];
    const write = ({ list }: typeof one, ...ids: string[]) =>
      list.fill(() =>
        ids.map(id => {
          const item = document.createElement('span');
          item.textContent = id;
          list.add(item, { id });
          return item;
        }),
      );
    const active = () => document.activeElement!;
    const cut = () => {
      write(one, 'a', 'b');
      (one.box.lastChild as HTMLElement).focus();
      write(one, 'a');
      expect(active()).not.toBe(one.box.lastChild);
      expect(one.box.contains(active())).toBe(true);
    };
    const plain = () => {
      expect(one.box.hasAttribute('tabindex')).toBe(false);
      expect([...one.box.children].filter(e => !e.textContent)).toEqual([]);
    };
    // As where a script moves the focus in a window without it.
    const stop = (e: Event) => e.stopImmediatePropagation();
    if (how === 'without') window.addEventListener('blur', stop, true);
    try {
      cut();
      active().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(c.hidden()).toEqual([]);
      write(one);
      expect(one.box.contains(active())).toBe(true);
      write(one, 'a', 'b');
      expect(active()).toBe(one.box.lastChild);
      plain();

      cut();
      write(two, 'b');
      one.list.clear();
      expect(active()).toBe(two.box.firstChild);
      plain();

      const button = host().appendChild(document.createElement('button'));
      for (const next of [() => write(one, 'a', 'b'), () => one.list.clear()]) {
        cut();
        button.focus();
        expect(one.box.hasAttribute('tabindex')).toBe(false);
        next();
        expect(active()).toBe(button);
        plain();
      }
    } finally {
      window.removeEventListener('blur', stop, true);
    }
    chart.destroy();
    expect(seen).toEqual([]);
  },
);

test.each(
  (['no canvas', 'a canvas mock'] as const).flatMap(env =>
    (
      [
        ['lineChart', lineChart, { data: ramp(5), y: ['a', 'b'] }],
        ['areaChart', areaChart, { data: ramp(5), y: ['a', 'b'], stack: true }],
        ['comboChart', comboChart, { data: ramp(5), lines: 'a', bars: 'b' }],
      ] as const
    ).map(([name, chart, given]) => [name, env, chart, given] as const),
  ),
)(
  'a %s with %s is pointed at, updated and destroyed with its read dots at finite places',
  (_, env, chart, given) => {
    if (env === 'a canvas mock') {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(contextMock);
    }
    const seen = errors();
    const el = host();
    const c = (chart as unknown as Loose)(el, { ...SIZE, ...given });
    const root = el.firstElementChild!;
    root.getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE }) as DOMRect;
    root.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 100 }));
    c.update({ hidden: ['a'] });
    const dots = [...root.querySelectorAll<HTMLElement>('div > div')].filter(d => d.style.width === '10px');
    expect(dots.length).toBeGreaterThan(0);
    expect(dots.every(d => /^-?[\d.]+px$/.test(d.style.left) && /^-?[\d.]+px$/.test(d.style.top))).toBe(true);
    root.dispatchEvent(new MouseEvent('pointerleave'));
    c.destroy();
    expect(el.childElementCount).toBe(0);
    expect(seen).toEqual([]);
  },
);

test('a line with nearestOnLine, and a lineChart, are made, updated and pointed at without a canvas or layout', () => {
  const seen = errors();
  const el = host();
  const onHover = vi.fn();
  const marks = (n: number) => [line({ x: [0, 1, n], y: [0, 1, n], color: 'red', hit: nearestOnLine })];
  const c = plot(el, { ...SIZE, marks: marks(2), use: [onHoverOf(onHover)] });
  c.update({ marks: marks(3) });
  const easyEl = host();
  const easy = lineChart(easyEl, { ...SIZE, data: ramp(5), x: 'x', y: 'a', onHover });
  easy.update({ data: ramp(6) });
  for (const root of [el, easyEl])
    root.firstElementChild!.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 100 }),
    );
  c.destroy();
  easy.destroy();
  expect(seen).toEqual([]);
});

test('a line with a gradient stroke and fill, and lineChart with fill: true or a plain gradient, are made and updated without a canvas or layout', () => {
  const seen = errors();
  const el = host();
  const marks = (n: number) => [
    line({ x: [0, 1, n], y: [0, 1, n], color: 'red', stroke: brand, fill: gradient(0.4, 0) }),
  ];
  const c = plot(el, { ...SIZE, marks: marks(2) });
  c.update({ marks: marks(3) });
  c.destroy();
  const easy = lineChart(host(), { ...SIZE, data: ramp(5), y: ['a'], fill: true });
  easy.update({ fill: { from: 0.4, to: 0, toward: 'down' } });
  easy.destroy();
  expect(seen).toEqual([]);
});

test("a monotoneX line and stacked area, and lineChart and areaChart with curve: 'smooth', are made and updated without a canvas or layout", () => {
  const seen = errors();
  const el = host();
  const marks = (n: number) => [
    line({ x: [0, 1, n], y: [0, 1, n], color: 'red', curve: monotoneX }),
    area({ x: [0, 1, n], y: [0, 1, n], color: 'red', curve: monotoneX, stack: 's' }),
    area({ x: [0, 1, n], y: [1, 0, n], color: 'blue', curve: monotoneX, stack: 's' }),
  ];
  const c = plot(el, { ...SIZE, marks: marks(2) });
  c.update({ marks: marks(3) });
  c.destroy();
  for (const chart of [lineChart, areaChart]) {
    const easy = chart(host(), { ...SIZE, data: ramp(5), y: ['a', 'b'], curve: 'smooth' });
    easy.update({ curve: 'step' });
    easy.update({ curve: 'smooth' });
    easy.destroy();
  }
  expect(seen).toEqual([]);
});

test('a stepped axis through ticked() on plot() and mount(), and lineChart with xAxis.step, are made, write their ticks and update without a canvas or layout', () => {
  const seen = errors();
  const texts = (el: HTMLElement) => [...el.querySelectorAll('div')].map(d => d.textContent);
  const marks = [line({ x: [0, 10], y: [0, 1], color: 'red' })];
  const x = (step: number) => ticked({ domain: [0, 10], label: '' }, { step });
  for (const make of [plot, mount]) {
    const el = host();
    const c = make(el, { ...SIZE, x: x(2.5), marks });
    expect(texts(el)).toContain('7.5');
    c.update({ x: x(4) });
    expect(texts(el)).toContain('8');
    expect(texts(el)).not.toContain('7.5');
    c.destroy();
  }
  const el = host();
  const easy = lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: 'a', xAxis: { step: 1.5 } });
  expect(texts(el)).toContain('1.5');
  easy.update({ xAxis: { step: 2 } });
  expect(texts(el)).not.toContain('1.5');
  easy.destroy();
  expect(seen).toEqual([]);
});

test('sharedZero on plot() and lineChart with y2Axis.align zero are made and updated without a canvas or layout', () => {
  const seen = errors();
  const marks = [
    line({ x: [0, 10], y: [-2, 8], color: 'red' }),
    line({ x: [0, 10], y: [-10, 100], color: 'blue', yAxis: 'y2' }),
  ];
  const axis = { domain: 'nice' as const, label: '' };
  const el = host();
  const c = plot(el, { ...SIZE, y: axis, y2: { ...axis, align: sharedZero }, marks });
  c.update({ y2: axis });
  c.update({ y2: { ...axis, align: sharedZero } });
  c.destroy();
  const easy = lineChart(host(), {
    ...SIZE,
    data: ramp(5),
    x: 'x',
    y: 'a',
    y2: 'b',
    y2Axis: { align: 'zero' },
  });
  easy.update({ y2Axis: {} });
  easy.update({ y2Axis: { align: 'zero' } });
  easy.destroy();
  expect(seen).toEqual([]);
});

test('glyph dots are made and updated without a canvas, and the legend shows the glyph', () => {
  const seen = errors();
  const el = host();
  const shaped = (n: number) => [
    dots({ label: 'a', x: [0, 1, n], y: [0, 1, n], r: [3, 3, 3], color: 'red', shape: 'star' }),
  ];
  const c = plot(el, { ...SIZE, marks: shaped(2), use: [legend()] });
  c.update({ marks: shaped(3) });
  expect(el.querySelector<HTMLElement>('span > span')!.style.clipPath).toContain('polygon(');
  c.destroy();
  expect(seen).toEqual([]);
});

test("labels are written, moved and cleared, and the rules' canvas made and dropped, without a canvas", () => {
  const seen = errors();
  const el = host();
  const ruled = () => [...el.querySelectorAll('canvas')].slice(1);
  const marks = (y: number) => [
    bar({ x1: [0.2], x2: [0.4], y: [y], color: 'red', text: () => 'top' }),
    rule({ y: y / 2, color: 'blue', text: 'half' }),
  ];
  const c = plot(el, {
    ...SIZE,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 4], label: '' },
    marks: marks(2),
  });
  expect(leaves(el)).toEqual(expect.arrayContaining(['top', 'half']));
  expect(ruled()).toHaveLength(1);
  const [canvas] = ruled();
  c.update({ marks: marks(3) });
  expect(ruled()).toEqual([canvas]);
  c.update({ marks: [line({ x: [0, 1], y: [0, 1], color: 'red' })] });
  expect(leaves(el)).not.toContain('top');
  expect(leaves(el)).not.toContain('half');
  expect(ruled()).toHaveLength(0);
  c.destroy();
  expect(seen).toEqual([]);
});

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(contextMock());
    },
  ],
] as const)(
  'with %s, dots past the WebGL threshold are made, updated and destroyed, and a gl mark without webgl throws',
  (name, given) => {
    given();
    const seen = errors();
    const many = (n: number) => {
      const fill = new Float64Array(n);
      return dots({
        x: fill.map((_, i) => i),
        y: fill.map((_, i) => i % 7),
        r: fill.map(() => 2),
        color: 'red',
      });
    };
    const el = host();
    const c = plot(el, { ...SIZE, marks: [many(30_000)] });
    if (name === 'no canvas') expect(el.querySelectorAll('canvas')).toHaveLength(1);
    c.update({ marks: [many(1)] });
    c.update({ marks: [many(30_000)], width: 240 });
    const old = many(30_000);
    const { layer, prepare } = old.gl!;
    expect(() => c.update({ marks: [{ ...old, gl: { layer, prepare } } as never] })).toThrow(
      'Mark.gl needs webgl',
    );
    const laid = { ...line({ x: [0, 1], y: [0, 1], color: 'red' }), label: 'A' };
    const custom = {
      ...laid,
      arrange: { key: 'k', arranger, lay: () => [{ ...old, gl: { layer, prepare } } as never] },
    };
    expect(() => c.update({ marks: [custom] })).toThrow('Mark.gl needs webgl');
    c.destroy();
    expect(el.childElementCount).toBe(0);
    if (name === 'no canvas') expect(seen).toEqual([]);
  },
);

test('a two-series line chart lists its series and shows its ticks', () => {
  const el = host();
  lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: ['a', 'b'] });
  expect(series(el)).toEqual(['a', 'b']);
  expect(leaves(el)).toContain('4');
});

test.each([
  ['barChart', barChart, { data: fruit(), x: 'name', y: 'visits' }, 'apples'],
  ['pieChart', pieChart, { data: fruit(), value: 'visits' }, '75%'],
  ['heatmapChart', heatmapChart, { data: [{ d: 'mon', h: 'am', v: 1 }], x: 'd', y: 'h', value: 'v' }, 'mon'],
  ['radialBarChart', radialBarChart, { data: fruit(), value: 'visits' }, 'pears'],
] as const)('%s shows its label text', (_, chart, given, label) => {
  const el = host();
  (chart as unknown as Loose)(el, { ...SIZE, ...given });
  expect(text(el)).toContain(label);
});

test('one element carries the label for assistive technology', () => {
  const el = host();
  lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: 'a', description: 'Daily users' });
  const labelled = el.querySelectorAll('[aria-label]:not([aria-hidden=true])');
  expect(labelled).toHaveLength(1);
  expect(labelled[0]!.getAttribute('aria-label')).toBe('Daily users');
});

test('a Right key on the plot puts the point in the live region', () => {
  const el = host();
  lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: 'a' });
  const group = el.querySelector('[role=group]')!;
  group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  expect(el.querySelector('[aria-live]')!.textContent).toBe('0a: 0');
});

test('the data table opens and lists the rows', () => {
  const el = host();
  lineChart(el, { ...SIZE, data: ramp(3), x: 'x', y: 'a', table: true });
  el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  const rows = [...el.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.textContent));
  expect(rows).toEqual([
    ['0', '0'],
    ['1', '0.5'],
    ['2', '1'],
  ]);
});

test('mount() given a11y and table props writes the live region and the table', () => {
  const seen = errors();
  const el = host();
  const tip = { mode: 'x', title: String, value: (y: number) => `=${y}` } as const;
  const marks = [line({ label: 'a', x: [0, 1], y: [2, 3], color: 'red' })];
  const c = mount(el, { ...SIZE, marks, a11y: tip, table: { tip, x: 'n' } });
  el.querySelector('[role=group]')!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
  );
  expect(el.querySelector('[aria-live]')!.textContent).toBe('0a: =2');
  el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  const rows = [...el.querySelectorAll('tr')].map(r => [...r.children].map(c => c.textContent));
  expect(rows).toEqual([
    ['n', 'a'],
    ['0', '=2'],
    ['1', '=3'],
  ]);
  c.destroy();
  expect(seen).toEqual([]);
});

test("mount()'s live region and table give a band axis' title its column's index and category", () => {
  const el = host();
  const tip = { mode: 'x', title: (x: number, c?: string) => `${x} ${c}`, value: String } as const;
  const marks = [line({ label: 'a', x: [0, 1], y: [2, 3], color: 'red' })];
  mount(el, { ...SIZE, x: band({ label: '', categories: ['A', 'B'] }), marks, a11y: tip, table: { tip } });
  el.querySelector('[role=group]')!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
  );
  expect(el.querySelector('[aria-live]')!.textContent).toBe('0 Aa: 2');
  el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  expect([...el.querySelectorAll('tbody tr')].map(r => r.children[0]!.textContent)).toEqual(['0 A', '1 B']);
});

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
  [
    'a canvas mock and matchMedia stubbed, as a jsdom setup does',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
      vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }));
    },
  ],
] as const)(
  'with %s, mount() with its defaults and an easy chart with its entrance are made, updated and destroyed',
  (name, given) => {
    given();
    const seen = errors();
    const el = host();
    const m = mount(el, { ...SIZE, marks: RED_LINE });
    expect(el.querySelector('[role=group]')).not.toBeNull();
    expect(tipBoxOf(el)).toBeDefined();
    m.update({ marks: [line({ label: 'a', x: [0, 1], y: [1, 0], color: 'red' })] });
    m.update({ defaults: false });
    expect(el.querySelector('[role=group]')).toBeNull();
    m.destroy();
    const c = lineChart(el, { ...SIZE, data: ramp(5) });
    c.update({ data: ramp(6) });
    c.destroy();
    expect(el.childElementCount).toBe(0);
    if (name === 'no canvas') expect(seen).toEqual([]);
  },
);

test("mount()'s tooltip and table props take a nearest text of a title and rows, and an update to a string", () => {
  const seen = errors();
  const el = host();
  const rows = {
    mode: 'nearest',
    text: (label: string, x: number) => ({ title: label, rows: [{ label: 'x', value: `<b>${x}</b>` }] }),
  } as const;
  const c = mount(el, {
    ...SIZE,
    defaults: false,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [dots({ x: [5], y: [0.5], r: [3], color: 'red', label: 'a' })],
    pointer: { x: 5, y: 0.5 },
    tooltip: rows,
    table: { tip: rows },
  });
  expect(tipLines(el)).toEqual(['a', 'x: <b>5</b>']);
  el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  const cells = () => [...el.querySelectorAll('tbody td')].map(c => c.textContent);
  expect(cells()).toEqual(['a\nx: <b>5</b>']);
  const text = { mode: 'nearest', text: (label: string) => `**${label}**` } as const;
  c.update({ tooltip: text, table: { tip: text }, pointer: { x: 5, y: 0.5 } });
  expect(tipLines(el)).toEqual(['**a**']);
  expect(tipBoxesOf(el)).toHaveLength(1);
  expect(cells()).toEqual(['**a**']);
  c.destroy();
  expect(seen).toEqual([]);
});

test('mount() given tooltip is made, given a new tip, one of the other mode and none, and destroyed without a canvas', () => {
  const seen = errors();
  const el = host();
  const tips = () => tipBoxesOf(el).length;
  const marks = [line({ label: 'a', x: [0, 1], y: [2, 3], color: 'red' })];
  const c = mount(el, {
    ...SIZE,
    defaults: false,
    marks,
    tooltip: { mode: 'x', title: String, value: String },
  });
  expect(tips()).toBe(1);
  c.update({ tooltip: { mode: 'x', title: x => `t${x}`, value: String } });
  c.update({ tooltip: { mode: 'nearest', text: label => label } });
  expect(tips()).toBe(1);
  c.update({ tooltip: undefined });
  expect(tips()).toBe(0);
  c.destroy();
  expect(el.childElementCount).toBe(0);
  expect(seen).toEqual([]);
});

test('a tooltip row is made with its hidden, empty swatch of its colour without layout or a canvas', () => {
  const seen = errors();
  const el = host();
  plot(el, {
    ...SIZE,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [dots({ x: [5], y: [0.5], r: [3], color: 'red', label: 'a' })],
    pointer: { x: 5, y: 0.5 },
    use: [tooltip({ mode: 'nearest', text: label => label })],
  });
  const tip = tipBoxOf(el)!;
  const swatch = tip.firstElementChild!.firstElementChild as HTMLElement;
  expect([
    tip.textContent,
    swatch.getAttribute('aria-hidden'),
    swatch.textContent,
    swatch.style.backgroundColor,
  ]).toEqual(['a', 'true', '', 'red']);
  expect(seen).toEqual([]);
});

test.each([
  [0.25, 'bold', ''],
  [0.75, '', 'bold'],
])(
  "a bar's row in an x tooltip at y %s has its hidden twin bold where the row is not, without layout or a canvas",
  (y, row, twin) => {
    const seen = errors();
    const el = host();
    plot(el, {
      ...SIZE,
      x: { domain: [0, 10], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [bar({ x1: [4], x2: [6], y: [0.5], color: 'red', label: 'b' })],
      pointer: { x: 5, y },
      use: [tooltip({ mode: 'x', title: x => `at ${x}`, value: String })],
    });
    const [wrap] = tipRowsOf(el).slice(1);
    const cells = [...wrap!.children] as HTMLElement[];
    expect([wrap!.style.fontWeight, ...cells.map(c => [c.style.visibility, c.style.fontWeight])]).toEqual([
      '',
      ['', row],
      ['', row],
      ['hidden', twin],
      ['hidden', twin],
    ]);
    expect(seen).toEqual([]);
  },
);

test('an x tooltip is made with its bold title and a label and a value cell per row without layout or a canvas', () => {
  const seen = errors();
  const el = host();
  plot(el, {
    ...SIZE,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: 'red', label: 'a' })],
    pointer: { x: 5, y: 0.5 },
    use: [tooltip({ mode: 'x', title: x => `at ${x}`, value: String })],
  });
  const [title, row] = tipRowsOf(el);
  const [label, value] = row!.children as unknown as HTMLElement[];
  expect([
    title!.textContent,
    title!.style.fontWeight,
    row!.style.display,
    label!.textContent,
    swatchOf(row)!.style.backgroundColor,
    value!.textContent,
    value!.style.textAlign,
  ]).toEqual([
    'at 5',
    'var(--swiftplot-tooltip-title-font-weight, bold)',
    'contents',
    'a',
    'red',
    '0.5',
    'right',
  ]);
  expect(tipLines(el)).toEqual(['at 5', 'a: 0.5']);
  expect(seen).toEqual([]);
});

test('toBlob rejects by name, without waiting for an encoder that never answers', async () => {
  const chart = lineChart(host(), { ...SIZE, data: ramp(3) });
  await expect(toBlob(chart)).rejects.toThrow('toBlob: this window has no 2D canvas to draw on');
});

test.each([
  ['no canvas', () => {}],
  [
    'no context from getContext',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    },
  ],
] as const)(
  'with %s whenSettled resolves at once for an animated chart and rejects one with no room',
  async (_, given) => {
    given();
    await expect(whenSettled(lineChart(host(), { ...SIZE, data: ramp(3) }))).resolves.toBeUndefined();
    await expect(whenSettled(lineChart(host(), { data: ramp(3) }))).rejects.toThrow(
      /^whenSettled: the chart has no room to draw$/,
    );
  },
);

test('with a 2D context from a canvas mock whenSettled resolves at once for a chart drawn without animate', async () => {
  // oxlint-disable-next-line typescript/no-explicit-any -- stands in for a whole 2D context, as vitest-canvas-mock does
  const mock: any = new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : mock),
    apply: () => mock,
    construct: () => mock,
    set: () => true,
  });
  vi.stubGlobal('CanvasRenderingContext2D', MockContext);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock);
  await expect(
    whenSettled(lineChart(host(), { ...SIZE, data: ramp(3), animate: false })),
  ).resolves.toBeUndefined();
});

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      class Context {
        kept = '#000000';
        get fillStyle() {
          return this.kept;
        }
        set fillStyle(v: string) {
          this.kept = v;
        }
        get strokeStyle() {
          return this.kept;
        }
        set strokeStyle(v: string) {
          this.kept = v;
        }
      }
      // oxlint-disable-next-line typescript/no-explicit-any -- stands in for the rest of a 2D context, as vitest-canvas-mock does
      const mock: any = new Proxy(new Context(), {
        get: (target, k, me) =>
          k in target ? Reflect.get(target, k, me) : k === Symbol.toPrimitive ? () => 0 : rest,
      });
      // oxlint-disable-next-line typescript/no-explicit-any -- as above
      const rest: any = new Proxy(function () {}, {
        get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : rest),
        apply: () => rest,
        construct: () => rest,
      });
      vi.stubGlobal('CanvasRenderingContext2D', Context);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock);
    },
  ],
] as const)("with %s a pie's names outside are written with a leader each", (_, given) => {
  given();
  const el = host();
  const onLayout = vi.fn();
  pieChart(el, {
    ...SIZE,
    data: fruit(),
    label: 'name',
    value: 'visits',
    text: 'outside',
    animate: false,
    onLayout,
  });
  expect(text(el)).toContain('apples');
  expect(text(el)).toContain('pears');
  const leaders = [...el.querySelectorAll('div')].filter(d => d.style.transform.startsWith('rotate'));
  expect(leaders).toHaveLength(2);
  for (const d of leaders) expect(parseFloat(d.style.width)).toBeGreaterThan(0);
  const { cx, r } = onLayout.mock.lastCall![0];
  expect(cx).toBeGreaterThan(0);
  expect(r).toBeLessThan(92);
});

test.each(['rgba(255, 0, 0, 0.5)', 'color(display-p3 1 0 0)', ''])(
  'with a canvas mock that reads a colour back as given, a line of one series tinted and a blended funnel in %j draw without an error',
  color => {
    const rest = contextMock();
    // oxlint-disable-next-line typescript/no-explicit-any -- stands in for a whole 2D context, as vitest-canvas-mock does
    const mock: any = new Proxy(new KeptContext(), {
      get: (target, k, me) => (k in target ? Reflect.get(target, k, me) : rest[k]),
    });
    vi.stubGlobal('CanvasRenderingContext2D', KeptContext);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock);
    const seen = errors();
    const c = lineChart(host(), { ...SIZE, data: ramp(3), y: 'a', colors: [color], animate: false });
    c.update({ data: ramp(4) });
    c.destroy();
    const fill = gradient('#06b6d4', 0.2);
    funnelChart(host(), {
      ...SIZE,
      data: fruit(),
      value: 'visits',
      label: 'name',
      colors: [color],
      fill,
      animate: false,
    });
    expect(seen).toEqual([]);
  },
);

test('rgba reads a colour a canvas gives back as #rrggbb, and throws for any other where no canvas paints one', () => {
  const ctx = { fillStyle: '' } as unknown as CanvasRenderingContext2D;
  expect(rgba(ctx, '#ff0000')).toEqual([1, 0, 0, 1]);
  for (const color of ['rgba(255, 0, 0, 0.5)', 'rgb(0, 51, 255)', 'color(display-p3 1 0 0)', '', 'none'])
    expect(() => rgba(ctx, color)).toThrow();
});

test('onLayout is called with the given size', () => {
  const onLayout = vi.fn();
  lineChart(host(), { ...SIZE, data: ramp(5), onLayout });
  expect(onLayout).toHaveBeenCalledTimes(1);
  expect(onLayout.mock.calls[0]![0]).toMatchObject(SIZE);
});

test('dots wider than the chart lay out without a canvas, their margins finite and the plot kept', () => {
  const onLayout = vi.fn();
  const data = [0, 10].map(v => ({ x: v, y: v }));
  scatterChart(host(), { ...SIZE, data, x: 'x', y: 'y', r: 400, onLayout });
  const { margin, width, height } = onLayout.mock.lastCall![0];
  for (const side of Object.values(margin)) expect(Number.isFinite(side)).toBe(true);
  expect(width - margin.left - margin.right).toBeGreaterThan(0);
  expect(height - margin.top - margin.bottom).toBeGreaterThan(0);
});

test('with CanvasRenderingContext2D but no context from getContext the chart is the same', () => {
  const seen = errors();
  vi.stubGlobal('CanvasRenderingContext2D', MockContext);
  const get = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const el = host();
  const onLayout = vi.fn();
  const c = lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: ['a', 'b'], onLayout });
  expect(get).toHaveBeenCalled();
  expect(series(el)).toEqual(['a', 'b']);
  expect(onLayout.mock.lastCall![0]).toMatchObject(SIZE);
  c.destroy();
  expect(seen).toEqual([]);
});

test('without a canvas, a host sized by its inline style takes that size', () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const onLayout = vi.fn();
  lineChart(el, { data: ramp(5), x: 'x', y: ['a'], animate: false, onLayout });
  expect(onLayout.mock.lastCall![0]).toMatchObject(SIZE);
});

test('with a 2D context from a canvas mock, a host sized by its inline style takes that size', () => {
  vi.stubGlobal('CanvasRenderingContext2D', MockContext);
  const get = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const onLayout = vi.fn();
  lineChart(el, { data: ramp(5), x: 'x', y: ['a'], animate: false, onLayout });
  expect(get).toHaveBeenCalledWith('2d');
  expect(onLayout.mock.lastCall![0]).toMatchObject(SIZE);
});

const counted = () => {
  const k = dots({ x: [0, 5, 10], y: [0, 0.5, 1], r: [4, 4, 4], color: 'red' });
  const seen = { reach: 0 };
  return { seen, mark: { ...k, reach: (x, y) => (seen.reach++, k.reach!(x, y)) } satisfies typeof k };
};
const AXES = {
  x: { domain: [0, 10] as [number, number], label: '' },
  y: { domain: [0, 1] as [number, number], label: '' },
};

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(contextMock);
    },
  ],
] as const)(
  'with %s, a host styled to no width, no height or neither lays nothing out, and lays out at its size again',
  (_, given) => {
    given();
    for (const css of ['width:0;height:200px', 'width:300px;height:0', 'width:0;height:0']) {
      const el = host();
      el.style.cssText = 'width:300px;height:200px';
      const { seen, mark } = counted();
      const onLayout = vi.fn();
      const c = plot(el, { ...AXES, marks: [mark], use: [onLayoutOf(onLayout)] });
      const root = el.firstElementChild as HTMLElement;
      expect(onLayout.mock.lastCall![0], css).toMatchObject(SIZE);
      el.style.cssText = css;
      const reached = seen.reach;
      c.update({});
      c.update({ marks: [counted().mark] });
      expect(seen.reach, css).toBe(reached);
      expect(root.style.visibility, css).toBe('hidden');
      el.style.cssText = 'width:300px;height:200px';
      onLayout.mockClear();
      c.update({});
      expect(root.style.visibility, css).toBe('');
      expect(onLayout, css).toHaveBeenCalledTimes(1);
      expect(onLayout.mock.lastCall![0], css).toMatchObject(SIZE);
    }
  },
);

test('a host with no inline size lays out once at mount, hidden, and at its size once it has one', () => {
  const el = host();
  const { seen, mark } = counted();
  const onLayout = vi.fn();
  const c = plot(el, { ...AXES, marks: [mark], use: [onLayoutOf(onLayout)] });
  expect(seen.reach).toBeGreaterThan(0);
  expect((el.firstElementChild as HTMLElement).style.visibility).toBe('hidden');
  expect(onLayout).not.toHaveBeenCalled();
  el.style.cssText = 'width:300px;height:200px';
  c.update({});
  expect(onLayout.mock.lastCall![0]).toMatchObject(SIZE);
});

test('a mark whose reach gives no solve, given while the host has no size, throws once the chart has a size again', () => {
  const el = host();
  el.style.cssText = 'width:300px;height:200px';
  const c = plot(el, { ...AXES, marks: [counted().mark] });
  el.style.width = '0';
  c.update({});
  const { mark } = counted();
  const bad = { ...mark, reach: (x: never, y: never) => ({ ...mark.reach(x, y), solve: undefined }) };
  c.update({ marks: [bad as never] });
  el.style.width = '300px';
  expect(() => c.update({})).toThrow('Mark.reach gives { edges, solve }');
});

/** As vitest-canvas-mock does: a colour it cannot parse leaves the one before, and it has no pixels to read. */
function keepColors() {
  class Context {
    kept = '#000000';
    get fillStyle() {
      return this.kept;
    }
    set fillStyle(v: string) {
      if (v !== 'none') this.kept = v;
    }
    get strokeStyle() {
      return this.kept;
    }
    set strokeStyle(v: string) {
      this.fillStyle = v;
    }
  }
  // oxlint-disable-next-line typescript/no-explicit-any -- stands in for the rest of a 2D context
  const mock: any = new Proxy(new Context(), {
    get: (target, k, me) =>
      k in target ? Reflect.get(target, k, me) : k === Symbol.toPrimitive ? () => 0 : rest,
  });
  // oxlint-disable-next-line typescript/no-explicit-any -- as above
  const rest: any = new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : rest),
    apply: () => rest,
    construct: () => rest,
  });
  vi.stubGlobal('CanvasRenderingContext2D', Context);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mock);
}

const [DARK, WHITE] = [
  ['rgb(102, 102, 119)', '#667'],
  ['rgb(255, 255, 255)', '#fff'],
];
// What a label inside a bar or slice of each colour is written in, '' for the theme's text.
test.each([
  [
    'no canvas',
    false,
    undefined,
    { '#fde68a': WHITE, 'rgba(253, 230, 138, 0.5)': WHITE, none: WHITE, transparent: WHITE },
  ],
  // The theme's '#fff' comes back as given, which rgba() cannot read, so no colour can be judged.
  [
    'a canvas mock that keeps the colours it is given',
    true,
    undefined,
    { '#fde68a': WHITE, 'rgba(253, 230, 138, 0.5)': WHITE, none: [''], transparent: WHITE },
  ],
  // As under vitest-canvas-mock, which gives back '#rrggbb': a hex is judged, and no pixel is read for the rest.
  [
    'a canvas mock and a surface it can read',
    true,
    { ...light, surface: '#ffffff' },
    { '#fde68a': DARK, 'rgba(253, 230, 138, 0.5)': WHITE, none: [''], transparent: WHITE },
  ],
])(
  'with %s, labels inside bars and slices take the ink a stand-in for a canvas lets them',
  (_, mocked, theme, want) => {
    if (mocked) keepColors();
    const inks = (el: HTMLElement) =>
      [...el.querySelectorAll('div')]
        .filter(d => !d.children.length && d.style.lineHeight && d.style.position === 'absolute')
        .map(d => d.style.color);
    for (const [color, ink] of Object.entries(want)) {
      const common = { ...SIZE, data: fruit(), text: true, colors: [color], theme, animate: false } as const;
      const bars = host();
      barChart(bars, { ...common, x: 'name', y: 'visits', horizontal: true });
      const pie = host();
      pieChart(pie, { ...common, value: 'visits', label: 'name' });
      const seen = [...inks(bars), ...inks(pie)];
      expect(seen.length).toBeGreaterThan(0);
      expect([color, seen.filter(s => !ink.includes(s))]).toEqual([color, []]);
    }
  },
);

test.each([
  ['no canvas', false],
  ['a canvas mock that keeps the colours it is given', true],
])("with %s, a heatmap's ramp from an rgb() --swiftplot-color-1 is the built-in palette's", (_, mocked) => {
  if (mocked) {
    keepColors();
    // The mark paints its cells through an OffscreenCanvas, which neither DOM has.
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext = () => ({
          createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: () => {},
        });
      },
    );
  }
  const el = host();
  el.style.setProperty('--swiftplot-color-1', 'rgb(255, 0, 0)');
  heatmapChart(el, {
    ...SIZE,
    data: [
      { d: 'mon', h: 'am', v: 1 },
      { d: 'tue', h: 'am', v: 2 },
    ],
    animate: false,
  });
  const strip = [...el.querySelectorAll('span')].find(s => s.style.backgroundImage.includes('gradient'));
  expect(strip!.style.backgroundImage.replaceAll(' ', '')).toContain('rgb(4,80,98)');
});
test.each([
  ['#1a1a1a', true],
  ['#111', true],
  ['#757575', true],
  ['#767676', false],
  ['#fff', false],
  ['#FFFFFF', false],
  ['rgb(0, 0, 0)', false],
  ['#12', false],
  ['', false],
])('with no canvas, isDark() reads %s as hex alone: %s', (color, want) => {
  expect(isDark(undefined, color)).toBe(want);
});

test('rgbaOf() reads no colour from a stand-in that answers with no string or no number', () => {
  expect(rgbaOf(contextMock(), '#000')).toBeUndefined();
  expect(rgbaOf(new MockContext() as never, '#000')).toBeUndefined();
  expect(rgbaOf(new KeptContext() as never, '#1a1a1a')).toEqual([26 / 255, 26 / 255, 26 / 255, 1]);
  expect(rgbaOf(undefined, '#1a1a1a')).toEqual(rgbaOf(new KeptContext() as never, '#1a1a1a'));
});

test.each([
  ['no canvas', () => {}, [LIGHT_SHADOW, DARK_SHADOW, DARK_SHADOW]],
  [
    'a canvas mock that answers everything',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
    [LIGHT_SHADOW, LIGHT_SHADOW, LIGHT_SHADOW],
  ],
  [
    'a canvas mock that keeps the colours it is given',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', KeptContext);
      const rest = contextMock();
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
        () =>
          new Proxy(new KeptContext(), {
            get: (target, k, me) => (k in target ? Reflect.get(target, k, me) : rest),
          }) as never,
      );
    },
    [LIGHT_SHADOW, DARK_SHADOW, DARK_SHADOW],
  ],
] as const)(
  "with %s, the tooltip's box has its corners and the shadow of the light theme, the dark one and a dark Theme object",
  (_, given, want) => {
    given();
    const boxes = [light, dark, { ...light, surface: '#202024' }].map(theme => {
      const el = host();
      plot(el, {
        ...SIZE,
        ...AXES,
        theme,
        marks: RED_LINE,
        use: [tooltip({ mode: 'x', title: String, value: String })],
      });
      return tipBoxOf(el)!;
    });
    expect(boxes.map(b => b.style.borderRadius)).toEqual(['8px', '8px', '8px']);
    expect(boxes.map(shadowAlphas)).toEqual(want);
  },
);

test.each([
  ['mount', mount],
  ['mountBare', mountBare],
] as const)(
  "%s() with explicit marks takes the light and the dark theme and the tooltip's box, and draws its marks as given",
  (_, door) => {
    for (const [theme, shadow] of [
      [light, LIGHT_SHADOW],
      [dark, DARK_SHADOW],
    ] as const) {
      const el = host();
      const marks = [
        line({ key: 'a', label: 'a', x: [0, 5, 10], y: [0.2, 0.8, 0.4], color: 'red' }),
        bar({ key: 'b', label: 'b', x: [2], y: [0.5], color: 'blue' }),
      ];
      door(el, { ...SIZE, ...AXES, theme, marks, tooltip: { mode: 'x', title: String, value: String } });
      const chart = captures.get(el.firstElementChild as never)!(true) as Internals;
      const box = tipBoxOf(el)!;
      const border = el.appendChild(document.createElement('i'));
      border.style.color = theme.border;
      expect([chart.theme(), box.style.borderRadius, box.style.borderColor, shadowAlphas(box)]).toEqual([
        theme,
        '8px',
        border.style.color,
        shadow,
      ]);
      expect(chart.marks().map((m, i) => m === marks[i])).toEqual([true, true]);
    }
  },
);

test('a click between sankey nodes names no link, as no ribbon can be tested', () => {
  const onClick = vi.fn();
  const el = host();
  const data = [
    { source: 'a', target: 'b', value: 1 },
    { source: 'a', target: 'c', value: 3 },
  ];
  sankeyChart(el, { ...SIZE, data, onClick });
  const root = el.firstElementChild as HTMLElement;
  root.getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE, right: 300, bottom: 200 }) as DOMRect;
  root.dispatchEvent(new MouseEvent('click', { clientX: 150, clientY: 100 }));
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(onClick.mock.calls[0]![0]).toBeNull();
});

// jsdom with a canvas backend can hand out a context while the window has no CanvasRenderingContext2D.
test('a getContext that works is not asked without CanvasRenderingContext2D', () => {
  const seen = errors();
  const get = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(() => ({}) as unknown as RenderingContext);
  const el = host();
  const c = lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: 'a', zoom: true });
  expect(get).not.toHaveBeenCalled();
  expect(text(el)).toContain('4');
  c.destroy();
  expect(seen).toEqual([]);
});

/** A window with no requestAnimationFrame, as jsdom makes without pretendToBeVisual. */
function still() {
  const dom = new JSDOM('<!doctype html><body>', { pretendToBeVisual: false });
  const win = dom.window as unknown as Window & typeof globalThis;
  expect('requestAnimationFrame' in win).toBe(false);
  return { dom, win, el: host(win.document) };
}

test('without requestAnimationFrame a chart mounts, follows the page theme and is destroyed', async () => {
  const { dom, win, el } = still();
  const seen = errors(dom);
  const c = lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: 'a', theme: 'auto' });
  const grid = () => [...el.querySelectorAll('div')].map(d => d.style.color).join();
  const light = grid();
  win.document.documentElement.style.colorScheme = 'dark';
  await new Promise(r => setTimeout(r));
  expect(grid()).not.toBe(light);
  c.destroy();
  expect(seen).toEqual([]);
});

test('without requestAnimationFrame a zoomable chart mounts and is destroyed', () => {
  const { dom, el } = still();
  const seen = errors(dom);
  lineChart(el, { ...SIZE, data: ramp(5), zoom: true }).destroy();
  expect(seen).toEqual([]);
});

test('without requestAnimationFrame a tooltip shows at once, hides and is destroyed', () => {
  const { dom, win, el } = still();
  const seen = errors(dom);
  const c = lineChart(el, { ...SIZE, data: ramp(5), x: 'x', y: 'a' });
  const root = el.firstElementChild as HTMLElement;
  root.getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE, right: 300, bottom: 200 }) as DOMRect;
  const move = (type: string) =>
    root.dispatchEvent(new win.MouseEvent(type, { bubbles: true, clientX: 150, clientY: 100 }));
  move('pointermove');
  expect(tipBoxOf(el)!.style.display).toBe('grid');
  expect(tipBoxOf(el)!.style.opacity).toBe('');
  move('pointerleave');
  expect(tipBoxOf(el)!.style.display).toBe('none');
  move('pointermove');
  c.destroy();
  expect(seen).toEqual([]);
});

test('without requestAnimationFrame a wheel zooms the view', () => {
  const { dom, win, el } = still();
  const seen = errors(dom);
  const onViewChange = vi.fn();
  lineChart(el, { ...SIZE, data: ramp(5), zoom: { wheel: 'plain' }, onViewChange });
  const root = el.firstElementChild as HTMLElement;
  root.getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE, right: 300, bottom: 200 }) as DOMRect;
  root.dispatchEvent(new win.WheelEvent('wheel', { clientX: 150, clientY: 100, deltaY: -300 }));
  expect(onViewChange).toHaveBeenCalledTimes(1);
  const [lo, hi] = onViewChange.mock.calls[0]![0].x;
  expect(hi - lo).toBeLessThan(4);
  expect(seen).toEqual([]);
});

test('without requestAnimationFrame follow moves the window a task after the data update, and an app echoing the view keeps the new data', async () => {
  const { dom, el } = still();
  const seen = errors(dom);
  const upTo = (last: number) => Array.from({ length: last + 1 }, (_, x) => ({ x, a: x % 2 }));
  const onViewChange = vi.fn((view: { x: [number, number] }) => c.update({ view }));
  const c = lineChart(el, {
    ...SIZE,
    data: upTo(10),
    zoom: true,
    follow: true,
    view: { x: [5, 10] },
    onViewChange,
  });
  const task = () => new Promise(r => setTimeout(r));
  c.update({ data: upTo(12) });
  expect(onViewChange).not.toHaveBeenCalled();
  await task();
  c.update({ data: upTo(14) });
  await task();
  expect(onViewChange.mock.calls.map(([v]) => v.x)).toEqual([
    [7, 12],
    [9, 14],
  ]);
  expect(text(el)).toContain('14');
  c.update({ follow: false });
  c.update({ data: upTo(16) });
  await task();
  expect(onViewChange).toHaveBeenCalledTimes(2);
  expect(text(el)).toMatch(/^91011121314/);
  c.destroy();
  expect(seen).toEqual([]);
});

test('with no canvas and no document.fonts the chart mounts and lays its labels out by the estimate', () => {
  expect('fonts' in document).toBe(false);
  const onLayout = vi.fn();
  const errored = errors();
  plot(host(), {
    ...SIZE,
    x: { domain: [0, 1], label: '' },
    y: band({ label: '', categories: ['apples', 'quince jelly'] }),
    marks: [line({ x: [0, 1], y: [0, 1], color: 'red' })],
    use: [onLayoutOf(onLayout)],
  });
  expect(onLayout.mock.lastCall![0].margin.left).toBe(14 + 12 * 7);
  expect(errored).toEqual([]);
});

test('a chart with onHover, onClick and onPointerChange mounts, and takes a move, a press, a click and a leave, without layout', () => {
  const errored = errors();
  const el = host();
  const chart = plot(el, {
    ...SIZE,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [dots({ x: [0.5], y: [0.5], r: [4], color: 'red' })],
    use: [
      onHoverOf(vi.fn()),
      tooltip({ mode: 'nearest', text: () => 'tip' }),
      onClickOf(vi.fn()),
      onPointerChangeOf(vi.fn()),
    ],
  });
  const root = el.firstElementChild!;
  for (const type of ['pointermove', 'pointerdown', 'pointerup', 'click', 'pointerleave'])
    root.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 150, clientY: 100 }));
  chart.update({ width: 200 });
  chart.destroy();
  expect(errored).toEqual([]);
});

test('a chart with hoverFocus and crosshair mounts, takes the pointer, a pin, Escape and the keys, and draws nothing', () => {
  const errored = errors();
  for (const mode of ['x', 'nearest'] as const) {
    const el = host();
    const onHover = vi.fn();
    const chart = plot(el, {
      ...SIZE,
      dim: 0.3,
      x: { domain: [0, 1], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [
        line({ x: [0, 1], y: [0, 1], color: 'red', label: 'a', group: 'a' }),
        dots({ x: [0.5], y: [0.5], r: [4], color: 'red', label: 'b', group: 'b' }),
      ],
      pointer: { x: 0.5, y: 0.5 },
      use: [onHoverOf(onHover), hoverFocus({ mode }), crosshair({ mode })],
    });
    const root = el.firstElementChild!;
    for (const type of ['pointermove', 'pointerdown', 'pointerup', 'click', 'pointerleave', 'pointercancel'])
      root.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 150, clientY: 100 }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    chart.update({ pointer: null });
    expect([...root.children].every(e => e.textContent === '' || e.ariaHidden === 'true')).toBe(true);
    chart.destroy();
    document.dispatchEvent(new MouseEvent('pointerdown'));
  }
  expect(errored).toEqual([]);
});

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(contextMock);
    },
  ],
] as const)(
  'with %s two charts linked by a string mount, take a pointer, clear it while shrunk to nothing and send it again, leave and let the string go',
  (_, given) => {
    given();
    const seen = errors();
    const key = 'linked: no canvas';
    const els = [host(), host()];
    const charts = els.map(el =>
      plot(el, {
        ...SIZE,
        x: time({ label: '' }),
        marks: RED_LINE,
        use: [
          linked(key),
          tooltip({ mode: 'x', title: String, value: String }),
          crosshair(),
          onHoverOf(() => {}),
        ],
      }),
    );
    const heard = vi.fn();
    const leave = (globalThis as Record<symbol, Map<string, Link>>)
      [Symbol.for('swiftplot.sync.1')]!.get(key)!
      .join(heard);
    const root = els[0]!.firstElementChild!;
    root.getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE }) as DOMRect;
    root.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 100 }));
    expect(heard.mock.lastCall?.[0]).toEqual({ x: expect.any(Number) });
    charts[0]!.update({ width: 0, height: 0 });
    expect(heard.mock.lastCall?.[0]).toBeNull();
    charts[0]!.update(SIZE);
    expect(heard.mock.lastCall?.[0]).toEqual({ x: expect.any(Number) });
    root.dispatchEvent(new MouseEvent('pointerleave'));
    leave();
    for (const c of charts) c.destroy();
    expect(
      (globalThis as Record<symbol, Map<string, unknown> | undefined>)[Symbol.for('swiftplot.sync.1')]?.has(
        key,
      ),
    ).toBe(false);
    expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(contextMock);
    },
  ],
] as const)(
  'with %s easy charts given sync mount, take a pointer and a zoom, change key, leave and let the string go',
  (_, given) => {
    given();
    const seen = errors();
    const [a, b] = ['sync: dom a', 'sync: dom b'];
    const data = [0, 1, 2].map(x => ({ x, y: x }));
    const els = [host(), host()];
    const charts = [
      lineChart(els[0]!, { ...SIZE, data, x: 'x', y: 'y', zoom: true, sync: { key: a, view: true } }),
      barChart(els[1]!, { ...SIZE, data, x: 'x', y: 'y', sync: { key: a, view: true } }),
    ];
    const root = els[0]!.firstElementChild!;
    root.getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE }) as DOMRect;
    root.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 100 }));
    root.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -300, clientX: 150, clientY: 100 }));
    root.dispatchEvent(new MouseEvent('dblclick', { clientX: 150, clientY: 100 }));
    charts[1]!.update({ sync: b });
    charts[0]!.update({ sync: undefined });
    root.dispatchEvent(new MouseEvent('pointerleave'));
    for (const c of charts) c.destroy();
    const links = (globalThis as Record<symbol, Map<string, unknown> | undefined>)[
      Symbol.for('swiftplot.sync.1')
    ];
    expect([links?.has(a), links?.has(b)]).toEqual([false, false]);
    expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(contextMock);
    },
  ],
] as const)(
  'with %s an easy chart an update gives sync with view takes the window shown, and one with no room nothing',
  (_, given) => {
    given();
    const seen = errors();
    const link = sync();
    const peer = () => {};
    link.join(peer);
    link.show(peer, { kind: 'linear', x: [0.5, 1.5] });
    const data = [0, 1, 2].map(x => ({ x, y: x }));
    const [sized, none] = [SIZE, { width: 0, height: 0 }].map(size => {
      const onViewChange = vi.fn();
      const c = lineChart(host(), { ...size, data, x: 'x', y: 'y', onViewChange });
      c.update({ sync: { key: link, view: true } });
      return { c, onViewChange };
    });
    expect(sized!.onViewChange.mock.lastCall?.[0].x).toEqual([0.5, 1.5]);
    expect(none!.onViewChange).not.toHaveBeenCalled();
    for (const { c } of [sized!, none!]) c.destroy();
    expect(seen).toEqual([]);
  },
);

test('a chart with focusing() beside hoverFocus and the legend mounts, takes a set, the pointer and a pin, and draws nothing', () => {
  const errored = errors();
  const el = host();
  const lit = focusing(['a'], { pin: true });
  const chart = plot(el, {
    ...SIZE,
    dim: 0.3,
    x: { domain: [0, 1], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [
      line({ x: [0, 1], y: [0, 1], color: 'red', label: 'a' }),
      line({ x: [0, 1], y: [1, 0], color: 'blue', label: 'b' }),
    ],
    pointer: { x: 0.5, y: 0.5 },
    use: [hoverFocus(), legend(), lit],
  });
  const root = el.firstElementChild!;
  for (const type of ['pointermove', 'pointerdown', 'pointerleave'])
    root.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 150, clientY: 100 }));
  for (const [ids, pin] of [
    [[], true],
    [['b'], false],
    [null, false],
  ] as const)
    lit.set(ids, { pin });
  chart.update({ pointer: null, hidden: ['a'] });
  chart.destroy();
  expect(errored).toEqual([]);
});

test('an easy chart and mount() take focused as a list, { ids, pin } and null beside the pointer, and draw nothing', () => {
  const errored = errors();
  const charts = [
    lineChart(host(), { ...SIZE, data: ramp(5), x: 'x', y: ['a', 'b'], focused: ['a'] }),
    mount(host(), {
      ...SIZE,
      dim: 0.3,
      x: { domain: [0, 1], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [
        line({ x: [0, 1], y: [0, 1], color: 'red', label: 'a' }),
        line({ x: [0, 1], y: [1, 0], color: 'blue', label: 'b' }),
      ],
      focused: { ids: ['a'], pin: true },
    }),
  ];
  for (const c of charts) {
    for (const focused of [{ ids: [], pin: true }, 'b', ['b'], null]) c.update({ focused });
    c.update({ pointer: { x: 0.5, y: 0.5 }, focused: ['a'] });
    c.destroy();
  }
  expect(errored).toEqual([]);
});

test('a local-time chart with a locale writes its ticks and titles in the zone it is made in, after one made in another zone', () => {
  const was = process.env.TZ;
  const t = Date.UTC(2026, 0, 2, 0, 0);
  const inZone = <T>(zone: string, f: () => T) => {
    process.env.TZ = zone;
    return f();
  };
  const axis = time({ label: '', utc: false });
  const ticks = () =>
    axis.scale!(axis, () => [t, t + 9e6], undefined, undefined, 'en-US').ticks.map(k => k.label);
  const title = () => timeTitle([[t]], false, false, 'en-US')(t);
  const table = () => {
    const el = host();
    lineChart(el, {
      ...SIZE,
      data: [
        { x: new Date(t), y: 1 },
        { x: new Date(t + 9e6), y: 2 },
      ],
      x: 'x',
      y: 'y',
      xAxis: { utc: false },
      locale: 'en-US',
      table: true,
    });
    el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    return el.querySelector('tbody tr')!.children[0]!.textContent;
  };
  try {
    expect(inZone('UTC', ticks)).toEqual(expect.arrayContaining(['Jan 2', '1:00 AM']));
    expect(inZone('America/Los_Angeles', ticks)).toEqual(expect.arrayContaining(['4:00 PM', '5:00 PM']));
    expect(inZone('UTC', title)).toBe('Jan 2, 2026');
    expect(inZone('America/Los_Angeles', title)).toBe('Jan 1, 2026');
    expect(inZone('UTC', table)).toBe('Jan 2, 2026, 12:00 AM');
    expect(inZone('America/Los_Angeles', table)).toBe('Jan 1, 2026, 04:00 PM');
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a mounted line chart in a named zone keeps it when the system zone moves away from it', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    const el = host();
    const c = lineChart(el, {
      ...SIZE,
      data: [
        { x: new Date(Date.UTC(2026, 0, 1, 12)), y: 1 },
        { x: new Date(Date.UTC(2026, 0, 1, 13)), y: 2 },
      ],
      x: 'x',
      y: 'y',
      xAxis: { timeZone: 'America/New_York' },
      table: true,
    });
    const first = () => {
      el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
      const cell = el.querySelector('tbody tr')!.children[0]!.textContent;
      el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
      return cell;
    };
    expect(first()).toBe('2026-01-01 07:00');
    process.env.TZ = 'Asia/Tokyo';
    c.update({});
    expect(first()).toBe('2026-01-01 07:00');
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a mounted candlestick chart keeps a named zone and follows the system one when the system zone moves', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    const candles = (xAxis: { timeZone: string } | { utc: false }) => {
      const el = host();
      const c = candlestickChart(el, {
        ...SIZE,
        data: [0, 1].map(i => ({
          x: new Date(Date.UTC(2026, 0, 1, 12 + i)),
          open: 1,
          high: 2,
          low: 0,
          close: 1,
        })),
        x: 'x',
        xAxis,
        table: true,
      });
      const first = () => {
        el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
        const cell = el.querySelector('tbody tr')!.children[0]!.textContent;
        el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
        return cell;
      };
      return { c, first };
    };
    const named = candles({ timeZone: 'America/New_York' });
    const local = candles({ utc: false });
    expect([named.first(), local.first()]).toEqual(['2026-01-01 07:00', '2026-01-01 07:00']);
    process.env.TZ = 'Asia/Tokyo';
    named.c.update({});
    local.c.update({});
    expect([named.first(), local.first()]).toEqual(['2026-01-01 07:00', '2026-01-01 21:00']);
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a mounted chart moved from the system zone to its name keeps that name when the system zone moves', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    const data = [0, 1].map(i => ({
      x: new Date(Date.UTC(2026, 0, 1, 12 + i)),
      y: 1,
      open: 1,
      high: 2,
      low: 0,
      close: 1,
    }));
    const line = host();
    const candles = host();
    const charts = [
      lineChart(line, { ...SIZE, data, x: 'x', y: 'y', xAxis: { utc: false }, table: true }),
      candlestickChart(candles, { ...SIZE, data, x: 'x', xAxis: { utc: false }, table: true }),
    ];
    const first = (el: HTMLElement) => {
      el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
      const cell = el.querySelector('tbody tr')!.children[0]!.textContent;
      el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
      return cell;
    };
    expect([first(line), first(candles)]).toEqual(['2026-01-01 07:00', '2026-01-01 07:00']);
    for (const c of charts) c.update({ xAxis: { timeZone: 'America/New_York' } });
    process.env.TZ = 'Asia/Tokyo';
    for (const c of charts) c.update({});
    expect([first(line), first(candles)]).toEqual(['2026-01-01 07:00', '2026-01-01 07:00']);
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a candlestick table in local mean time tells apart seconds in the system zone as in its name', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'Europe/Paris';
    const lmt = Date.UTC(1900, 0, 1);
    const cells = (xAxis: { timeZone: string } | { utc: false }, ms: number[]) => {
      const el = host();
      candlestickChart(el, {
        ...SIZE,
        data: ms.map(t => ({ x: new Date(lmt + t), open: 1, high: 2, low: 0, close: 1 })),
        x: 'x',
        xAxis,
        table: true,
      });
      el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
      return Array.from(el.querySelectorAll('tbody tr'), r => r.children[0]!.textContent);
    };
    for (const xAxis of [{ utc: false } as const, { timeZone: 'Europe/Paris' }]) {
      expect(cells(xAxis, [59e3, 61e3])).toEqual(['1900-01-01 00:10:20', '1900-01-01 00:10:22']);
      expect(cells(xAxis, [30e3, 45e3])).toEqual(['1900-01-01 00:09', '1900-01-01 00:10']);
    }
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a view and a domain of dates as text in local time are read again once the system zone has changed', () => {
  const was = process.env.TZ;
  try {
    const x = ['2026-01-02', '2026-01-04'] as const;
    const data = [1, 2, 3, 4, 5].map(d => ({ x: new Date(Date.UTC(2026, 0, d)), y: d }));
    for (const props of [{ view: { x } }, { xAxis: { utc: false, domain: x } }] as const)
      for (const first of [data, []]) {
        process.env.TZ = 'UTC';
        const onLayout = vi.fn<(layout: { x?: { domain: readonly number[] } }) => void>();
        const given = { ...SIZE, x: 'x', y: 'y', xAxis: { utc: false }, ...props, onLayout } as const;
        const c = lineChart(host(), { ...given, data: first });
        process.env.TZ = 'America/New_York';
        c.update({ data });
        const five = 5 * 36e5;
        expect(onLayout.mock.lastCall![0].x!.domain).toEqual([
          Date.UTC(2026, 0, 2) + five,
          Date.UTC(2026, 0, 4) + five,
        ]);
        process.env.TZ = 'UTC';
        c.update({});
        expect(onLayout.mock.lastCall![0].x!.domain).toEqual([Date.UTC(2026, 0, 2), Date.UTC(2026, 0, 4)]);
        c.destroy();
      }
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a mounted line chart in local time follows a change of the system zone on update()', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    const onLayout = vi.fn<(layout: { x?: { domain: readonly number[] } }) => void>();
    const parsed = host();
    const c = lineChart(parsed, {
      ...SIZE,
      data: [
        { x: '2026-01-02', y: 1 },
        { x: '2026-01-03', y: 2 },
      ],
      x: 'x',
      y: 'y',
      xAxis: { utc: false },
      onLayout,
    });
    expect(onLayout.mock.lastCall![0].x!.domain).toEqual([Date.UTC(2026, 0, 2), Date.UTC(2026, 0, 3)]);
    const dated = host();
    const d = lineChart(dated, {
      ...SIZE,
      data: [
        { x: new Date(Date.UTC(2026, 0, 1, 18)), y: 1 },
        { x: new Date(Date.UTC(2026, 0, 2, 18)), y: 2 },
      ],
      x: 'x',
      y: 'y',
      xAxis: { utc: false },
      table: true,
    });
    const first = () => {
      dated.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
      const cell = dated.querySelector('tbody tr')!.children[0]!.textContent;
      dated.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
      return cell;
    };
    expect(first()).toBe('2026-01-01');
    process.env.TZ = 'Asia/Tokyo';
    c.update({});
    d.update({});
    expect(onLayout.mock.lastCall![0].x!.domain).toEqual([
      Date.UTC(2026, 0, 1, 15),
      Date.UTC(2026, 0, 2, 15),
    ]);
    expect(first()).toBe('2026-01-02');
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a mounted line chart in local time follows a zone change on a retry after a failed update', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    const onLayout = vi.fn<(layout: { x?: { domain: readonly number[] } }) => void>();
    const data = [
      { x: '2026-01-02', y: 1 },
      { x: '2026-01-03', y: 2 },
    ];
    const c = lineChart(host(), { ...SIZE, data, x: 'x', y: 'y', onLayout });
    expect(() => c.update({ xAxis: { utc: false }, yAxis: { scale: 'log', step: 1 } })).toThrow(
      /step does not apply/,
    );
    process.env.TZ = 'Asia/Tokyo';
    c.update({ xAxis: { utc: false } });
    const tokyo = [Date.UTC(2026, 0, 1, 15), Date.UTC(2026, 0, 2, 15)];
    expect(onLayout.mock.lastCall![0].x!.domain).toEqual(tokyo);
    c.update({});
    expect(onLayout.mock.lastCall![0].x!.domain).toEqual(tokyo);
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a mounted line chart in local time follows a zone change on a rebuild for a new theme', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    const onLayout = vi.fn<(layout: { x?: { domain: readonly number[] } }) => void>();
    const el = host();
    const data = [
      { x: '2026-01-02', y: 1 },
      { x: '2026-01-03', y: 2 },
    ];
    const c = lineChart(el, { ...SIZE, data, x: 'x', y: 'y', xAxis: { utc: false }, onLayout });
    process.env.TZ = 'Asia/Tokyo';
    el.style.setProperty('--swiftplot-text', '#102030');
    c.refresh();
    const tokyo = [Date.UTC(2026, 0, 1, 15), Date.UTC(2026, 0, 2, 15)];
    expect(onLayout.mock.lastCall![0].x!.domain).toEqual(tokyo);
    c.update({});
    expect(onLayout.mock.lastCall![0].x!.domain).toEqual(tokyo);
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

/** Counts reads of the system zone: a named zone builds formatters of its own, with arguments. */
const zoneReads = () => {
  const made = vi.spyOn(Intl, 'DateTimeFormat');
  return {
    count: () => made.mock.calls.filter(a => a.length === 0).length,
    all: () => made.mock.calls.length,
    [Symbol.dispose]: () => made.mockRestore(),
  };
};
const days = (n = 2) =>
  Array.from({ length: n }, (_, i) => ({ x: new Date(Date.UTC(2026, 0, 1, 18 + 24 * i)), y: i + 1 }));
const firstCell = (el: HTMLElement) => {
  el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  const cell = el.querySelector('tbody tr')!.children[0]!.textContent;
  el.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  return cell;
};

test('a pie and a bar chart on text build and update without making an Intl.DateTimeFormat', () => {
  using reads = zoneReads();
  const pie = pieChart(host(), { ...SIZE, data: fruit(), value: 'visits', label: 'name' });
  const bar = barChart(host(), { ...SIZE, data: fruit(), x: 'name', y: 'visits' });
  pie.update({ data: fruit().reverse() });
  bar.update({ data: fruit().reverse() });
  pie.update({});
  bar.update({});
  expect(reads.all()).toBe(0);
});

test('a line chart on dates reads the system zone only in local time, at build and at update()', () => {
  using reads = zoneReads();
  for (const xAxis of [{ utc: true }, { timeZone: 'Europe/Paris' }]) {
    const c = lineChart(host(), { ...SIZE, data: days(), x: 'x', y: 'y', xAxis });
    c.update({});
    c.update({ data: days(3) });
  }
  expect(reads.count()).toBe(0);
  const c = lineChart(host(), { ...SIZE, data: days(), x: 'x', y: 'y', xAxis: { utc: false } });
  const built = reads.count();
  expect(built).toBeGreaterThan(0);
  c.update({});
  expect(reads.count()).toBeGreaterThan(built);
});

test('a line, a scatter and a candlestick chart on numbers in local time read no zone, until an update gives dates', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    using reads = zoneReads();
    const numbers: { x: number | Date; y: number }[] = [
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ];
    const el = host();
    const charts = [
      lineChart(el, { ...SIZE, data: numbers, x: 'x', y: 'y', xAxis: { utc: false }, table: true }),
    ];
    charts.push(
      scatterChart(host(), { ...SIZE, data: numbers, x: 'x', y: 'y', xAxis: { utc: false } }) as never,
    );
    candlestickChart(host(), {
      ...SIZE,
      data: [1, 2].map(x => ({ x, open: 1, high: 2, low: 0, close: 1 })),
      x: 'x',
      xAxis: { utc: false },
    }).update({});
    for (const c of charts) c.update({});
    expect(reads.count()).toBe(0);
    charts[0]!.update({ data: days() });
    expect(reads.count()).toBeGreaterThan(0);
    expect(firstCell(el)).toBe('2026-01-01');
    process.env.TZ = 'Asia/Tokyo';
    charts[0]!.update({});
    expect(firstCell(el)).toBe('2026-01-02');
    charts[0]!.update({ data: numbers });
    const after = reads.count();
    charts[0]!.update({});
    expect(reads.count()).toBe(after);
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a line chart on numbers in local time follows a zone change for dashFrom, zones and ticks given as dates', () => {
  const was = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    const ms = [Date.UTC(2025, 11, 31), Date.UTC(2026, 0, 2)];
    const c = lineChart(host(), {
      ...SIZE,
      data: ms.map((x, i) => ({ x, y: i })),
      x: 'x',
      y: 'y',
      xAxis: { utc: false },
      dashFrom: '2026-01-01',
      zones: [{ x: ['2026-01-01', 1] }],
    });
    const onLayout = vi.fn<(layout: { x?: { ticks: readonly { value: number }[] } }) => void>();
    const empty = lineChart(host(), {
      ...SIZE,
      data: [],
      xAxis: { utc: false, ticks: ['2026-01-01'], domain: [ms[0]!, ms[1]!] },
      onLayout,
    });
    const sent = vi.spyOn(c.chart, 'update');
    process.env.TZ = 'Asia/Tokyo';
    c.update({});
    empty.update({});
    const marks = sent.mock.calls.findLast(([o]) => o.marks)?.[0].marks ?? [];
    const tokyo = Date.UTC(2025, 11, 31, 15);
    expect(
      marks.map(m => (m.options as { dashFrom?: number }).dashFrom).filter(v => v !== undefined),
    ).toEqual([tokyo]);
    expect(marks.map(m => (m.options as { x2?: number }).x2).filter(v => v !== undefined)).toEqual([tokyo]);
    expect(onLayout.mock.lastCall![0].x!.ticks.map(t => t.value)).toEqual([tokyo]);
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});

test('a line chart on numbers in local time reads no zone for instants: dates and text with an offset', () => {
  using reads = zoneReads();
  const at = Date.UTC(2026, 0, 1);
  const c = lineChart(host(), {
    ...SIZE,
    data: [at - 864e5, at + 864e5].map((x, i) => ({ x, y: i })),
    x: 'x',
    y: 'y',
    xAxis: { utc: false },
    dashFrom: '2026-01-01T00:00:00Z',
    zones: [{ x: [new Date(at), '2026-01-01T00:00:00.000-00:00'] }],
  });
  const onLayout = vi.fn<(layout: { x?: { ticks: readonly { value: number }[] } }) => void>();
  const empty = lineChart(host(), {
    ...SIZE,
    data: [],
    xAxis: {
      utc: false,
      ticks: [new Date(at), '2026-01-01T10:00:00+09:00'],
      domain: [at - 864e5, at + 864e5],
    },
    onLayout,
  });
  const sent = vi.spyOn(c.chart, 'update');
  c.update({});
  c.update({ dashFrom: new Date(at + 36e5) });
  empty.update({});
  expect(reads.count()).toBe(0);
  const marks = sent.mock.calls.findLast(([o]) => o.marks)?.[0].marks ?? [];
  expect(marks.map(m => (m.options as { dashFrom?: number }).dashFrom).filter(v => v !== undefined)).toEqual([
    at + 36e5,
  ]);
  expect(onLayout.mock.lastCall![0].x!.ticks.map(t => t.value)).toEqual([at, at + 36e5]);
});

test('a candlestick chart reads the system zone for dates in local time, not in UTC or a named zone', () => {
  using reads = zoneReads();
  const data = [0, 1].map(i => ({
    x: new Date(Date.UTC(2026, 0, 1 + i)),
    open: 1,
    high: 2,
    low: 0,
    close: 1,
  }));
  for (const xAxis of [{ utc: true }, { timeZone: 'Europe/Paris' }]) {
    const c = candlestickChart(host(), { ...SIZE, data, x: 'x', xAxis });
    c.update({});
  }
  expect(reads.count()).toBe(0);
  const c = candlestickChart(host(), { ...SIZE, data, x: 'x', xAxis: { utc: false } });
  const built = reads.count();
  expect(built).toBeGreaterThan(0);
  c.update({});
  expect(reads.count()).toBeGreaterThan(built);
});

test.each([
  [
    'lineChart',
    lineChart,
    {
      data: [
        { x: 0, a: 1 },
        { x: 10, a: 2 },
      ],
      xAxis: { ticks: [2.5, 7.5] },
      yAxis: { ticks: [1.25] },
    },
  ],
  ['histogramChart', histogramChart, { data: [1, 2, 3, 4], xAxis: { ticks: [1.25, 3.75] } }],
] as const)(
  'a %s with xAxis.ticks is made and updated without a canvas, those labels written',
  (_, chart, given) => {
    const seen = errors();
    const el = host();
    const c = (chart as unknown as Loose)(el, { ...SIZE, ...given });
    const labels = () =>
      [...el.querySelectorAll('div')].filter(d => !d.children.length).map(d => d.textContent);
    for (const v of given.xAxis.ticks) expect(labels()).toContain(String(v));
    c.update({ xAxis: { ticks: [3.25] } });
    expect(labels()).toContain('3.25');
    expect(labels()).not.toContain(String(given.xAxis.ticks[0]));
    c.destroy();
    expect(seen).toEqual([]);
  },
);

test('acceptance: a chart using each moved piece, and each specimen on an easy chart and mount(), mounts and writes its axis text', () => {
  const seen = errors();
  const el = host();
  const many = new Float64Array(20_000);
  const c = plot(el, {
    ...SIZE,
    x: ticked({ domain: [0, 40], label: 'Day' }, { step: 10 }),
    y: { domain: 'nice', label: '' },
    y2: { domain: 'nice', label: '', align: sharedZero },
    marks: [
      line({
        x: [0, 10, 20, 30, 40],
        y: [1, -2, 4, 3, 5],
        color: 'red',
        curve: monotoneX,
        dash: dashed([6, 6], { fromX: 20 }),
        hit: nearestOnLine,
        fill: gradient(0.18, 0),
      }),
      line({ x: [0, 40], y: [-10, 30], color: 'blue', yAxis: 'y2' }),
      ...[1, 2].map(y => bar({ x: [10, 30], y: [y, y], stack: 's', color: 'green', text: () => 'top' })),
      rule({ y: 2, color: 'blue', text: 'goal' }),
      dots({
        x: many.map((_, i) => i % 40),
        y: many.map((_, i) => i % 5),
        r: many.map(() => 2),
        color: 'red',
      }),
    ],
    use: [onHoverOf(vi.fn()), onClickOf(vi.fn()), onLayoutOf(vi.fn())],
  });
  expect(leaves(el)).toEqual(expect.arrayContaining(['0', '10', '20', '30', '40', 'Day', 'top', 'goal']));
  c.destroy();

  const ticks = { line: '10', bar: 'north', scatter: '200' } as const;
  for (const [kind, specimen, props] of SPECIMENS) {
    const [easy, mounted] = [host(), host()];
    (CHARTS[kind] as unknown as Loose)(easy, props);
    mount(mounted, CHARTS[kind].spec(props as never) as never);
    for (const made of [easy, mounted])
      expect(leaves(made), specimen).toContain(specimen === 'xAxis.step' ? '7.5' : ticks[kind]);
  }
  expect(seen).toEqual([]);
});

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
] as const)(
  'with %s, the kinds and both doors take reach, are updated to another and pointed at',
  (name, given) => {
    given();
    const seen = errors();
    // The proxy mock cannot stand in for the paint of an arc, so with it the kinds with axes stand for the rest.
    const kinds = [
      ...KINDS.filter((_, i) => name === 'no canvas' || i < 5),
      ...DOORS.map(([door, open]) => [door, open, { marks: RED_LINE }] as const),
    ] as const;
    for (const [kind, chart, props] of kinds) {
      const el = host();
      const onHover = vi.fn();
      const onClick = vi.fn();
      const c = (chart as Loose)(el, { ...SIZE, ...props, reach: Infinity, onHover, onClick });
      c.update({ reach: 0 });
      expect(() => c.update({ reach: -1 }), kind).toThrow(`${kind}: reach takes 0 or more`);
      c.update({ reach: Infinity });
      for (const type of ['pointermove', 'pointerdown', 'pointerup', 'click'])
        el.firstElementChild!.dispatchEvent(
          new MouseEvent(type, { bubbles: true, clientX: 150, clientY: 100 }),
        );
      c.destroy();
    }
    const el = host();
    const c = plot(el, {
      ...SIZE,
      marks: [line({ x: [0, 1], y: [0, 1], color: 'red', hit: nearestOnLine })],
      use: [
        tooltip({ mode: 'nearest', text: String, reach: Infinity }),
        hoverFocus({ mode: 'nearest', reach: Infinity }),
        onHoverOf(() => {}, { reach: Infinity }),
        onClickOf(() => {}, { reach: 0 }),
      ],
    });
    el.firstElementChild!.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 100 }),
    );
    c.destroy();
    expect(seen).toEqual([]);
  },
);

test('an upright bar chart steps its columns with the keys and is hovered without a canvas', () => {
  const seen = errors();
  const el = host();
  barChart(el, { ...SIZE, data: fruit(), x: 'name', y: ['visits', 'visits'] });
  const group = el.querySelector('[role=group]')!;
  const step = () =>
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  step();
  expect(el.querySelector('[aria-live]')!.textContent).toMatch(/^apples.*3.*3/);
  step();
  expect(el.querySelector('[aria-live]')!.textContent).toMatch(/^pears.*1.*1/);
  for (let x = 0; x < SIZE.width; x += 5)
    el.firstElementChild!.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: 50 }));
  expect(seen).toEqual([]);
});

/** The chart's root after a pointermove to its middle: the pointer is found by its box, the only one given a size. */
const pointed = (el: HTMLElement) => {
  const root = el.firstElementChild as HTMLElement;
  root.getBoundingClientRect = () => ({ left: 0, top: 0, ...SIZE, right: 300, bottom: 200 }) as DOMRect;
  root.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150, clientY: 100 }));
  return root;
};

test.each([
  ['no canvas', () => {}],
  [
    'a 2D context from a canvas mock',
    () => {
      vi.stubGlobal('CanvasRenderingContext2D', MockContext);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
] as const)(
  'with %s, a loupe is made after a pointermove, updated, hidden and destroyed',
  async (name, given) => {
    given();
    const seen = errors();
    const el = host();
    const marks = [
      line({ x: [0, 10], y: [0, 1], color: 'red', label: 'a', group: 'a' }),
      bar({ x: [2, 4], y: [1, 2], color: 'blue' }),
    ];
    const c = plot(el, {
      ...SIZE,
      x: { domain: [0, 10], label: '', format: v => `x ${v.toFixed(1)}` },
      y: { domain: [0, 2], label: '', format: v => `${v.toFixed(2)} u` },
      marks,
      use: [loupe({ size: [80, 60] })],
    });
    const root = pointed(el);
    await new Promise(r => setTimeout(r, 50));
    const box = loupeBox(el)!;
    expect([shows(box), box.querySelector('canvas')!.style.width]).toEqual([true, '80px']);
    // Caption and badge are written without a 2D context, as text.
    const texts = ([...box.children] as HTMLElement[])
      .filter(e => e.style.display !== 'none' && e.textContent)
      .map(e => e.textContent);
    expect(texts).toEqual([expect.stringMatching(/^\d\.\d\d u$/), expect.stringMatching(/^x \d\.\d$/)]);
    // The window on the chart is placed with no canvas too: 80 / 8 CSS px wide, round the x read.
    const plotted = [...el.querySelectorAll('div')].find(
      d => d.style.overflow === 'hidden' && !d.style.zIndex,
    )!;
    const outline = plotted.firstElementChild as HTMLElement;
    expect([plotted.style.display, parseFloat(outline.style.width)]).toEqual(['', 10]);
    c.update({ marks: [marks[0]!] });
    root.dispatchEvent(new MouseEvent('pointerleave'));
    expect([shows(box), plotted.style.display]).toEqual([false, 'none']);
    c.destroy();
    expect(el.childElementCount).toBe(0);
    if (name === 'no canvas') expect(seen).toEqual([]);
  },
);

test.each([
  [
    'lineChart',
    (el: HTMLElement, loupe: object | true) =>
      lineChart(el, {
        ...SIZE,
        animate: false,
        data: [
          { x: 0, y: 1 },
          { x: 10, y: 1 },
        ],
        loupe,
      }),
  ],
  [
    'mount',
    (el: HTMLElement, loupe: object | true) =>
      mount(el, {
        ...SIZE,
        animate: false,
        x: { domain: [0, 10], label: '' },
        y: { domain: [0, 2], label: '' },
        marks: [line({ x: [0, 10], y: [1, 1], color: 'red', label: 'a' })],
        loupe,
      }),
  ],
] as const)(
  'with no layout %s changes the functions and the place of its loupe on the same chart, the tooltip in and out of its pair',
  (_, make) => {
    const el = host();
    const c = make(el, true);
    const root = pointed(el);
    const box = loupeBox(el)!;
    const tip = tipBoxOf(el)!;
    const now = () => [shows(tip), shows(box), tip.parentElement === root, el.firstElementChild === root];
    expect(now()).toEqual([true, true, false, true]);
    const place = vi.fn((_at: LoupeAt) => ({ left: 3, top: 4 }));
    c.update({ loupe: { place, caption: () => 'mine' } });
    expect(now()).toEqual([true, true, true, true]);
    expect(place.mock.lastCall![0]).toMatchObject({ w: 200, h: 140, width: 300, height: 200 });
    expect([box.parentElement!.style.transform, box.textContent]).toEqual([
      'translate(3px, 4px)',
      expect.stringContaining('mine'),
    ]);
    c.update({ loupe: { place: () => null } });
    expect(now()).toEqual([true, false, true, true]);
    c.update({ loupe: true });
    expect(now()).toEqual([true, true, false, true]);
    expect(box.textContent).not.toContain('mine');
    c.destroy();
    expect(el.childElementCount).toBe(0);
  },
);

test('with no layout a loupe goes where its place function says, given its size as its box', () => {
  const seen = errors();
  const el = host();
  const place = vi.fn((at: LoupeAt) => ({ left: at.width - at.w, top: at.height - at.h }));
  const c = plot(el, {
    ...SIZE,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [line({ x: [0, 10], y: [0.5, 0.5], color: 'red', label: 'a' })],
    use: [loupe({ size: [80, 60], place })],
  });
  pointed(el);
  expect(place.mock.lastCall![0]).toMatchObject({ x: 150, w: 80, h: 60, width: 300, height: 200 });
  const box = loupeBox(el)!;
  expect([shows(box), box.parentElement!.style.transform]).toEqual([true, 'translate(220px, 140px)']);
  c.destroy();
  expect(seen).toEqual([]);
});

test.each([
  ['beside the tooltip', undefined],
  ['in a corner', 'top-right'],
] as const)(
  'with no layout a loupe %s shows with the tooltip after a pointermove, and hides with it',
  (_, place) => {
    const el = host();
    const c = plot(el, {
      ...SIZE,
      x: { domain: [0, 10], label: '' },
      y: { domain: [0, 1], label: '' },
      marks: [line({ x: [0, 10], y: [0, 1], color: 'red', label: 'a' })],
      use: [tooltip({ mode: 'x', title: String, value: String }), loupe({ size: [80, 60], place })],
    });
    const root = pointed(el);
    const box = loupeBox(el)!;
    const tip = tipBoxOf(el)!;
    expect([shows(tip), shows(box), tip.parentElement === box.parentElement]).toEqual([true, true, !place]);
    root.dispatchEvent(new MouseEvent('pointerleave'));
    expect([shows(tip), shows(box)]).toEqual([false, false]);
    c.destroy();
    expect(el.childElementCount).toBe(0);
  },
);

test.each([
  ['no canvas', (): void => {}],
  [
    'a 2D context from a canvas mock',
    (): void => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
] as const)(
  'with %s, tickPadding on mount(), mountBare() and an easy chart is made, changed and destroyed',
  (name, given) => {
    given();
    const seen = errors();
    for (const [, door] of DOORS) {
      const el = host();
      const c = door(el, {
        ...SIZE,
        x: { domain: [0, 1], label: 'across', tickPadding: 20 },
        y: { domain: [0, 1], label: 'up', tickPadding: 0 },
        marks: RED_LINE,
      });
      expect(text(el)).toContain('across');
      c.update({ x: { domain: [0, 1], label: 'across', tickPadding: 0 } });
      c.destroy();
      expect(el.childElementCount).toBe(0);
    }
    const el = host();
    const c = lineChart(el, {
      ...SIZE,
      data: ramp(5),
      xAxis: { tickPadding: 20 },
      yAxis: { tickPadding: 0 },
    });
    expect(() => c.update({ xAxis: { tickPadding: -1 } })).toThrow(
      'lineChart: xAxis.tickPadding takes a number of pixels from 0 up',
    );
    c.update({ xAxis: { tickPadding: 4 } });
    c.destroy();
    if (name === 'no canvas') expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', (): void => {}],
  [
    'a 2D context from a canvas mock',
    (): void => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
    },
  ],
] as const)(
  'with %s, a barChart whose error bars have a colour and a cap as a percent is made, changed and destroyed',
  (name, given) => {
    given();
    const seen = errors();
    const el = host();
    const data = [
      { c: 'a', v: 2, lo: 1, hi: 3 },
      { c: 'b', v: 3, lo: 2, hi: 4 },
    ];
    const c = barChart(el, {
      ...SIZE,
      data,
      x: 'c',
      y: 'v',
      errorBars: { low: 'lo', high: 'hi', cap: '50%', color: 'rgba(0,0,0,0.6)' },
    });
    c.update({ errorBars: { low: 'lo', high: 'hi', cap: '100%' }, horizontal: true, maxBarWidth: 10 });
    expect(() => c.update({ errorBars: { low: 'lo', high: 'hi', cap: '150%' } } as never)).toThrow(
      "barChart: errorBars.cap takes a number of pixels from 0 up, or a percent from '0%' to '100%'",
    );
    c.destroy();
    expect(el.childElementCount).toBe(0);
    if (name === 'no canvas') expect(seen).toEqual([]);
  },
);

test.each([
  ['no canvas', false],
  ['a 2D context from a canvas mock', true],
] as const)('with %s, geometry() boxes a bar where a size is given, and nothing without one', (_, mocked) => {
  if (mocked) vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextMock());
  const report = vi.fn();
  const options = {
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    x: { domain: [0, 3] as [number, number], label: '' },
    y: { domain: [0, 2] as [number, number], label: '' },
    marks: [bar({ x1: [1], x2: [2], y: [1], color: 'red', label: 'a' })],
    use: [geometry(report)],
  };
  const chart = plot(host(), { ...SIZE, ...options });
  expect(geometryOf(chart)!.box('a', 0)).toEqual({ x1: 100, x2: 200, y1: 100, y2: 200 });
  expect(report.mock.calls).toEqual([[geometryOf(chart)]]);
  expect(geometryOf(plot(host(), options))).toBeUndefined();
  expect(report).toHaveBeenCalledTimes(1);

  const onGeometry = vi.fn();
  const data = [{ k: 'a', v: 1 }];
  const easy = barChart(host(), { ...SIZE, data, x: 'k', y: 'v', onGeometry });
  expect(onGeometry.mock.calls).toEqual([[geometryOf(easy)]]);
  expect(
    geometryOf(easy)!
      .items()
      .map(i => i.row),
  ).toEqual([0]);
  const roomless = barChart(host(), { data, x: 'k', y: 'v', onGeometry });
  expect(geometryOf(roomless)).toBeUndefined();
  expect(onGeometry).toHaveBeenCalledTimes(1);
  roomless.update(SIZE);
  expect(onGeometry).toHaveBeenCalledTimes(2);
  easy.update({ width: 0, height: 0 });
  expect(onGeometry.mock.lastCall).toEqual([undefined]);
});

test("geometry() reports a Buffer written in place, whose slice() is a view, and not one that isn't", () => {
  const y = Buffer.from([1]);
  const got: (Geometry | undefined)[] = [];
  const values = () => got.map(g => g!.items()[0]!.value);
  const marks = () => [bar({ x1: [1], x2: [2], y: y.subarray(), color: 'red', label: 'a' })];
  const chart = plot(host(), {
    ...SIZE,
    x: { domain: [0, 3], label: '' },
    y: { domain: [0, 2], label: '' },
    marks: marks(),
    use: [geometry(g => got.push(g))],
  });
  chart.update({ marks: marks() });
  expect(got).toHaveLength(1);
  y[0] = 2;
  chart.update({ marks: marks() });
  y[0] = 3;
  expect(values()).toEqual([1, 2]);
});

test('beside() and above() place a card with no layout, by the size the chart reports', () => {
  const onLayout = vi.fn<Parameters<typeof onLayoutOf>[0]>();
  plot(host(), { ...SIZE, marks: [], use: [onLayoutOf(onLayout)] });
  const layout = onLayout.mock.lastCall![0];
  const { width, height } = layout;
  expect([width, height]).toEqual([SIZE.width, SIZE.height]);
  expect([beside(10, 10, layout), above(10, NaN, layout)]).toEqual([
    `translate(clamp(0px, 22px, ${width}px - 100%), clamp(0px, 22px, ${height}px - 100%))`,
    `translate(clamp(0px, 10px - 50%, ${width}px - 100%), clamp(0px, 12px, ${height}px - 100%))`,
  ]);
});
