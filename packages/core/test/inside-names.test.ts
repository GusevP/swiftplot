import { expect, expectTypeOf, test } from 'vitest';

import {
  areaChart,
  lineChart,
  mount,
  type AreaChartProps,
  type LineChartProps,
} from '../src/charts/index.js';
import { define } from '../src/element/index.js';
import '../src/endText.js';
import { plot, toBlob } from '../src/index.js';
import '../src/navigator.js';
import '../src/notes.js';
import { inkOn } from '../src/paint.js';
import { dark, light } from '../src/theme.js';
import type { Options } from '../src/types.js';
import { internalsOf } from './charts-support.js';
import { boxIn, rgb } from './core-support.js';
import { clickUnder, decode, entriesOf, hover, snapshot, uiHost } from './helpers.js';

type Easy = { update(props: object): void; destroy(): void; readonly chart: object };
type Loose = { (el: HTMLElement, props: object): Easy; spec(props: object): Options };
const area = areaChart as unknown as Loose;
const line = lineChart as unknown as Loose;

/** Germany's electricity by source in percent, as in the example area-notes. */
const SOURCES = ['Coal', 'Oil and other', 'Gas', 'Nuclear', 'Hydro', 'Biomass', 'Wind', 'Solar'];
const electricity = (
  [
    [1985, 59.88, 1.84, 5.36, 26.53, 3.33, null, null, null],
    [1986, 60.22, 2.61, 5.69, 24.92, 3.55, null, 0, null],
    [1987, 57.94, 2.59, 6.19, 26.62, 3.82, null, 0, null],
    [1988, 56.49, 2.15, 6.03, 28.54, 3.65, null, 0, null],
    [1989, 55.92, 1.86, 6.89, 28.88, 3.26, null, 0, null],
    [1990, 57.18, 4.56, 6.62, 28.12, 3.21, 0.3, 0.01, 0],
    [1991, 57.4, 5.19, 6.77, 27.47, 2.78, 0.35, 0.04, 0],
    [1992, 55.39, 4.98, 6.18, 29.75, 3.26, 0.38, 0.05, 0],
    [1993, 56.32, 4.01, 6.3, 29.44, 3.43, 0.38, 0.13, 0],
    [1994, 55.71, 3.94, 6.93, 28.92, 3.82, 0.4, 0.27, 0],
    [1995, 54.48, 4.05, 7.74, 28.85, 4.1, 0.46, 0.32, 0],
    [1996, 53.99, 3.67, 8.31, 29.19, 4.01, 0.46, 0.38, 0],
    [1997, 52.04, 3.76, 8.8, 31.17, 3.18, 0.49, 0.55, 0],
    [1998, 53.21, 3.59, 9.24, 29.43, 3.14, 0.56, 0.84, 0],
    [1999, 51.21, 3.18, 9.43, 30.95, 3.58, 0.64, 1.01, 0],
    [2000, 52.15, 3.17, 8.65, 29.81, 3.82, 0.76, 1.64, 0],
    [2001, 50.74, 3.54, 9.59, 29.59, 3.93, 0.79, 1.81, 0.02],
    [2002, 51.32, 3.17, 9.64, 28.24, 3.96, 0.91, 2.72, 0.03],
    [2003, 50.6, 3.83, 10.4, 27.42, 3.04, 1.49, 3.17, 0.05],
    [2004, 49.01, 3.79, 10.28, 27.41, 3.4, 1.75, 4.27, 0.09],
    [2005, 46.98, 4.33, 11.77, 26.58, 3.2, 2.4, 4.53, 0.21],
    [2006, 45.85, 4.24, 11.86, 26.54, 3.18, 3.01, 4.97, 0.36],
    [2007, 47.08, 4.21, 12.27, 22.27, 3.35, 3.9, 6.42, 0.5],
    [2008, 43.53, 4.07, 13.99, 23.48, 3.23, 4.43, 6.54, 0.71],
    [2009, 43.11, 3.95, 13.65, 22.95, 3.24, 5.25, 6.7, 1.14],
    [2010, 42.12, 4.26, 14.22, 22.52, 3.36, 5.43, 6.18, 1.92],
    [2011, 43.38, 4.05, 14.16, 17.85, 2.92, 6.1, 8.24, 3.3],
    [2012, 44.57, 4, 12.25, 16.05, 3.51, 6.97, 8.34, 4.31],
    [2013, 45.77, 4.02, 10.64, 15.45, 3.65, 7.23, 8.38, 4.86],
    [2014, 44.35, 4, 9.8, 15.7, 3.17, 7.8, 9.45, 5.73],
    [2015, 42.59, 4.02, 9.62, 14.36, 2.97, 7.87, 12.61, 5.96],
    [2016, 40.8, 3.98, 12.57, 13.19, 3.2, 7.94, 12.46, 5.85],
    [2017, 37.44, 3.93, 13.35, 11.84, 3.13, 7.9, 16.4, 6.01],
    [2018, 36.09, 3.77, 12.9, 12.02, 2.8, 8.03, 17.39, 7.01],
    [2019, 28.57, 3.77, 15, 12.51, 3.29, 8.35, 20.98, 7.54],
    [2020, 23.75, 3.8, 16.76, 11.36, 3.3, 8.99, 23.31, 8.73],
    [2021, 28.45, 3.88, 15.6, 11.94, 3.4, 8.48, 19.72, 8.52],
    [2022, 31.74, 3.86, 13.94, 6.12, 3.11, 8.57, 22.02, 10.64],
    [2023, 24.63, 4.17, 15.13, 1.42, 4.19, 10.12, 27.74, 12.6],
    [2024, 21.44, 4.16, 15.81, 0, 4.8, 10.3, 28.55, 14.95],
    [2025, 20.61, 3.78, 16.52, 0, 3.91, 10.1, 27.18, 17.91],
  ] as (number | null)[][]
).map(([year, ...v]) => ({ year: `${year}-01-01`, ...Object.fromEntries(SOURCES.map((k, i) => [k, v[i]])) }));
const ELECTRICITY = {
  data: electricity,
  y: ['Nuclear', 'Coal', 'Gas', 'Oil and other', 'Hydro', 'Biomass', 'Wind', 'Solar'],
  yAxis: { domain: [0, 100] },
};

const INSIDE = { show: 'name', at: 'inside' };
const BASE = { stack: true, text: INSIDE, width: 600, height: 300, animate: false };
/** Layers of these heights at x 0, 1, 2 and on. */
const layers = (of: Record<string, number[]>) => ({
  data: Object.values(of)[0]!.map((_, x) => ({
    x,
    ...Object.fromEntries(Object.entries(of).map(([k, v]) => [k, v[x]])),
  })),
  x: 'x',
  y: Object.keys(of),
});

const namesIn = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('[aria-hidden=true] > div')].filter(
    e => e.style.textAlign === 'center',
  );
const texts = (el: HTMLElement) =>
  namesIn(el)
    .map(e => e.textContent)
    .sort();
const nameOf = (el: HTMLElement, text: string) => namesIn(el).find(e => e.textContent === text);
const listed = (el: HTMLElement) => entriesOf(el).map(e => e.textContent);
const made = (props: object) => {
  const el = uiHost();
  const c = area(el, { ...BASE, ...props });
  return { el, c, chart: () => internalsOf(c as never) };
};

/** The px a name keeps to the left and the right edge of the plot. */
const GAP = 6;

/** How thick each layer is over any `wide` px where a name can stand, read from the pixels, and the thickest of them. */
const thickest = (el: HTMLElement, c: Easy, id: string, wide: number) => {
  const chart = internalsOf(c as never);
  const k = chart.marks().find(m => m.label === id && m.type === 'area')!;
  const own = rgb(chart.color(k.color)).match(/\d+/g)!.map(Number);
  const at = snapshot(el);
  const m = chart.margin();
  const { width, height } = chart.size();
  const runs: [number, number][] = [];
  const first = m.left + GAP;
  for (let x = Math.ceil(first); x < Math.floor(width - m.right - GAP); x++) {
    let [from, to, best] = [Math.ceil(m.top), 0, [0, 0] as [number, number]];
    for (let y = Math.ceil(m.top); y <= height - m.bottom; y++) {
      const on = y < height - m.bottom && own.every((v, i) => Math.abs(v - at(x, y)[i]!) < 3);
      if (on) to = y + 1;
      if (!on || y + 1 >= height - m.bottom) {
        if (to - from > best[1] - best[0]) best = [from, to];
        from = y + 1;
      }
    }
    runs.push(best);
  }
  let most = 0;
  const over = (i: number, n: number) => {
    const part = runs.slice(i, i + n);
    return [Math.max(...part.map(r => r[0])), Math.min(...part.map(r => r[1]))] as const;
  };
  for (let i = 0; i + wide <= runs.length; i++) {
    const [t, b] = over(i, wide);
    most = Math.max(most, b - t);
  }
  return { most, over: (l: number, r: number) => over(Math.floor(l - first), Math.ceil(r) - Math.floor(l)) };
};

const widthOf = (text: string) => {
  const font = made({}).chart().font('legend');
  return font.in(font.family).width(text);
};

/**
 * Every name stands in its own colour, with its room, where its layer is thickest, unless it `kept` its place; every other
 * layer has no such place.
 */
const checked = (el: HTMLElement, c: Easy, kept = false) => {
  const chart = internalsOf(c as never);
  const font = chart.font('legend');
  for (const k of chart.marks()) {
    if (k.type !== 'area') continue;
    const wide = Math.ceil(font.in(font.family).width(k.label!));
    const e = nameOf(el, k.label!);
    const { most, over } = thickest(el, c, k.label!, wide);
    if (!e) {
      expect(most, k.label).toBeLessThan(16 + 4 + 4 + 2);
      continue;
    }
    const box = boxIn(el, e);
    const [t, b] = over(box.left, box.right);
    expect(box.top - t, k.label).toBeGreaterThan(1);
    expect(b - box.bottom, k.label).toBeGreaterThan(1);
    if (!kept) expect(b - t, k.label).toBeGreaterThan(most - 5);
    expect(e.scrollWidth, k.label).toBeLessThanOrEqual(e.clientWidth + 1);
  }
  return texts(el);
};

test.each([
  [36, 340, 'smooth', ['Coal', 'Gas', 'Nuclear', 'Solar', 'Wind']],
  [17.5, 300, 'smooth', ['Coal', 'Gas', 'Nuclear', 'Wind']],
  [14.5, 300, 'smooth', ['Coal', 'Nuclear', 'Wind']],
  [36, 340, 'linear', ['Coal', 'Gas', 'Nuclear', 'Solar', 'Wind']],
  [17.5, 300, 'step', ['Coal', 'Gas', 'Nuclear', 'Wind']],
])(
  'the names of the sources of electricity at %s times the width of "Gas" by %i px, %s, stand where their layers are thickest',
  (times, height, curve, wanted) => {
    const width = Math.round(times * widthOf('Gas'));
    const { el, c } = made({ ...ELECTRICITY, width, height, curve });
    const names = checked(el, c);
    expect(names).toEqual(wanted);
    const plain = made({ ...ELECTRICITY, width, height, curve, text: undefined });
    expect(listed(el)).toEqual(listed(plain.el));
    expect(c.chart && internalsOf(c as never).view()).toEqual(plain.chart().view());
    expect(internalsOf(c as never).margin()).toEqual(plain.chart().margin());
  },
);

test.each([780, 375, 320])(
  'at %i px wide each source of electricity has its name where its layer has the room, and no other',
  width => {
    const { el, c } = made({ ...ELECTRICITY, width, height: 340 });
    expect(checked(el, c)).not.toEqual([]);
  },
);

test('a layer is named with the room of its text and 2 px above and below, and 4 px more where it was not named before', () => {
  // The plot is 200 px high for a y of 0 to 100.
  const margin = { top: 0, right: 0, bottom: 0, left: 0 };
  const of = (a: number) => ({
    ...layers({ a: [a, a, a], rest: [1, 1, 1] }),
    legend: false,
    margin,
    width: 300,
    height: 200,
    yAxis: { domain: [0, 100] },
  });
  for (const [a, has] of [
    [11.9, false],
    [12.1, true],
  ] as const)
    expect(texts(made(of(a)).el), String(a)).toEqual(has ? ['a'] : []);
  // Of places as thick as each other, the one in the middle, however wide the name.
  for (const text of ['i', 'a', 'Gas', 'Wind', 'Nuclear', 'Oil and other']) {
    const { el } = made({ ...of(13), ...layers({ [text]: [13, 13, 13], rest: [1, 1, 1] }) });
    const box = boxIn(el, nameOf(el, text)!);
    expect(box.left + box.right, text).toBeCloseTo(300, 0);
  }
  const { el, c } = made(of(13));
  for (const [a, has] of [
    [10.1, true],
    [9.9, false],
    [11.9, false],
    [12.1, true],
  ] as const) {
    c.update(of(a));
    expect(texts(el), String(a)).toEqual(has ? ['a'] : []);
  }
});

const BARE = { top: 0, right: 0, bottom: 0, left: 0 };
test('a name keeps 6 px to the left and the right edge of the plot, as a new one and in a zoom', () => {
  const ends = layers({ first: [60, 30, 2, 2, 2], last: [2, 2, 2, 30, 60] });
  const beside = (el: HTMLElement, id: string) => {
    const box = boxIn(el, nameOf(el, id)!);
    return [box.left, box.right] as const;
  };
  for (const curve of ['smooth', 'linear', 'step'])
    for (const margin of [BARE, { ...BARE, left: 40, right: 20 }])
      for (const turned of [false, true]) {
        const { el, c, chart } = made({
          ...ends,
          curve,
          margin,
          legend: false,
          xAxis: turned ? { domain: [4, 0] } : undefined,
        });
        const [l, r] = turned ? ['last', 'first'] : ['first', 'last'];
        const said = `${curve} ${turned}`;
        if (curve !== 'step') {
          expect(beside(el, l!)[0], said).toBeCloseTo(margin.left + GAP, 0);
          expect(beside(el, r!)[1], said).toBeCloseTo(600 - margin.right - GAP, 0);
        }
        checked(el, c);
        if (turned) continue;
        for (const from of [0.1, 0.2, 0.3]) {
          c.update({ view: { x: [from, 4 - from] } });
          for (const e of namesIn(el)) {
            const box = boxIn(el, e);
            expect(box.left, said).toBeGreaterThan(chart().margin().left + GAP - 0.1);
            expect(box.right, said).toBeLessThan(600 - margin.right - GAP + 0.1);
          }
          expect(texts(el), said).toEqual(['first', 'last']);
        }
      }
});

test('a name in an even layer that starts or ends inside the plot is in the middle of that layer', () => {
  for (const [domain, from, to] of [
    [[-2, 2], 300, 600],
    [[0, 4], 0, 300],
    [[-0.02, 2], 6, 600],
  ] as const) {
    const even = layers({ a: [9, 9, 9], b: [9, 9, 9] });
    const { el } = made({ ...even, legend: false, margin: BARE, xAxis: { domain } });
    for (const id of ['a', 'b']) {
      const box = boxIn(el, nameOf(el, id)!);
      expect((box.left + box.right) / 2, String(domain)).toBeCloseTo((from + to) / 2, 0);
    }
  }
});

test('layers thin everywhere, at zero, below zero, alone, and thirty of them', () => {
  expect(texts(made(layers({ a: [1, 1, 1], b: [99, 99, 99] })).el)).toEqual(['b']);

  const half = made({
    ...layers({ a: [0, 0, 0, 0, 40, 40, 40, 40], b: [60, 60, 60, 60, 60, 60, 60, 60] }),
    curve: 'step',
  });
  expect(checked(half.el, half.c)).toEqual(['a', 'b']);
  expect(boxIn(half.el, nameOf(half.el, 'a')!).left).toBeGreaterThan(half.chart().xPx(4) - 1);

  for (const curve of ['smooth', 'linear', 'step']) {
    const below = made({
      ...layers({ a: [5, 20, 9, -3, -30, -25], b: [-20, -9, 4, 30, 22, 8], c: [-9, -30, -9, -9, -9, -9] }),
      curve,
    });
    expect(checked(below.el, below.c)).toEqual(['a', 'b', 'c']);
  }

  const one = made(layers({ only: [3, 4, 5] }));
  expect([texts(one.el), listed(one.el)]).toEqual([['only'], []]);
  for (const data of [
    [],
    [{ x: 1, a: 2, b: 3 }],
    [
      { x: 1, a: 0, b: 0 },
      { x: 2, a: 0, b: 0 },
    ],
  ])
    expect(texts(made({ data, x: 'x', y: ['a', 'b'] }).el)).toEqual([]);

  const many = made({
    ...layers(
      Object.fromEntries(
        Array.from({ length: 30 }, (_, i) => [`s${i}`, [0, 1, 2, 3].map(x => (i % 7 === x ? 30 : 2))]),
      ),
    ),
    height: 600,
  });
  const names = texts(many.el);
  expect(names.length).toBeGreaterThan(5);
  expect(names.length).toBeLessThan(30);
  const boxes = namesIn(many.el).map(e => boxIn(many.el, e));
  for (const [i, p] of boxes.entries())
    for (const q of boxes.slice(i + 1))
      expect(p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top).toBe(true);
});

test.each(['linear', 'smooth', 'step'])(
  'no name stands where a layer above, %s, is drawn across its own from one side of zero to the other',
  curve => {
    for (const of of [
      { Services: [40, 40], Trade: [100, -100] },
      { Services: [40, 40, 40, 40], Trade: [60, 60, -60, -60] },
      { Services: [40, 40, 40, 40], Trade: [-60, -60, 0, 0] },
      { Services: [-40, -40, -40, -40], Trade: [-60, -60, 60, 60] },
    ])
      for (const xAxis of [undefined, { domain: [of.Services.length - 1, 0] }]) {
        const next = { ...layers(of), curve, xAxis };
        const fresh = made(next);
        expect(checked(fresh.el, fresh.c)).toContain('Services');
        const kept = made({ ...next, ...layers({ ...of, Trade: of.Trade.map(() => 60) }) });
        expect(texts(kept.el)).toEqual(['Services', 'Trade']);
        kept.c.update(next);
        expect(checked(kept.el, kept.c, true)).toContain('Services');
      }
    const dense = made({
      ...layers({
        Services: Array.from({ length: 5000 }, () => 40),
        Trade: Array.from({ length: 5000 }, (_, i) => (i < 2500 ? 60 : -60)),
      }),
      curve,
    });
    expect(checked(dense.el, dense.c)).toEqual(['Services', 'Trade']);
    // Across it from row to row; of steps, each pixel column is drawn on to the next at its last row alone.
    const noisy = made({
      ...layers({
        Services: Array.from({ length: 5000 }, () => 40),
        Trade: Array.from({ length: 5000 }, (_, i) => (i % 2 ? 60 : -60)),
      }),
      curve,
    });
    expect(checked(noisy.el, noisy.c)).toEqual(curve === 'step' ? ['Services'] : []);
  },
);

test.each(['linear', 'smooth', 'step'])(
  'a layer, %s, past the largest number or drawn too far off has no name there, at first and by an update',
  curve => {
    for (const n of [4, 5000]) {
      const column = (v: number, last = v) =>
        Array.from({ length: n }, (_, i) => (i < (n * 3) / 4 ? v : last));
      const yAxis = { domain: [0, 1e308] };
      const sound = layers({ a: column(4e307), b: column(4e307) });
      for (const [of, names] of [
        [layers({ a: column(1e308), b: column(1e308) }), ['a']],
        [layers({ a: column(4e307), b: column(4e307, 1.7e308) }), ['a', 'b']],
        [layers({ a: column(Number.MAX_VALUE), b: column(1) }), ['a']],
      ] as const) {
        const fresh = made({ ...of, curve, yAxis });
        expect(texts(fresh.el)).toEqual(names);
        if (names.length > 1) checked(fresh.el, fresh.c);
        const { el, c } = made({ ...sound, curve, yAxis });
        expect(texts(el)).toEqual(['a', 'b']);
        c.update(of);
        expect(texts(el)).toEqual(names);
        c.update(sound);
        expect(texts(el)).toEqual(['a', 'b']);
      }
      expect(texts(made({ ...layers({ a: column(1e308) }), curve, yAxis: { domain: [0, 1] } }).el)).toEqual(
        [],
      );
    }
  },
);

const FRAME = {
  width: 600,
  height: 400,
  margin: { top: 10, right: 10, bottom: 30, left: 40 },
  legend: false,
  yAxis: { domain: [-250, 250] },
};

test.each(['smooth', 'linear', 'step'])(
  'every layer, %s, with room for its name as it is painted has it, and no other',
  curve => {
    // The chord of a smooth curve, which is not drawn, would leave no room in one layer of each.
    for (const of of [
      [
        [55, 31, 50, 43, 40, 79],
        [58, 22, 53, 22, 28, 65],
        [39, -29, 64, -78, 39, 52],
      ],
      [
        [-29, 74, 63, 62, 80],
        [39, 61, 74, 29, 43],
        [22, -59, 76, -28, 56],
        [60, -62, 50, -74, 24],
      ],
    ]) {
      const { el, c } = made({ ...FRAME, ...layers(Object.fromEntries(of.entries())), curve });
      checked(el, c);
      if (curve === 'smooth') expect(nameOf(el, String(of.length === 3 ? 1 : 3))).toBeDefined();
    }
    let seed = 7;
    const random = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
    for (let i = 0; i < 25; i++) {
      const rows = 3 + Math.floor(random() * 6);
      const value = (signed: boolean) =>
        Math.round((signed && random() < 0.5 ? -1 : 1) * (20 + 60 * random()));
      const of = Object.fromEntries(
        Array.from({ length: 2 + Math.floor(random() * 4) }, (_, k) => {
          const signed = random() < 0.5;
          return [`layer${k}`, Array.from({ length: rows }, () => value(signed))];
        }),
      );
      const { el, c } = made({ ...FRAME, ...layers(of), curve });
      checked(el, c);
      c.destroy();
      el.remove();
    }
  },
);

test('a name stands between two layers drawn across its own, where neither side of one alone has the room', () => {
  const { el, chart } = made({
    ...FRAME,
    ...layers({
      layer0: [94, 23, 29, 97, 51],
      layer1: [36, -85, -32, -89, 27],
      layer2: [67, 98, 28, -82, -98],
      layer3: [25, 45, -43, -99, 34],
      layer4: [-71, 32, 51, -71, -43],
    }),
    curve: 'linear',
    width: Math.round(7.75 * widthOf('layer2')),
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  expect(texts(el)).toEqual(['layer0', 'layer1', 'layer2']);
  const at = snapshot(el);
  for (const e of namesIn(el)) {
    const k = chart()
      .marks()
      .find(m => m.label === e.textContent)!;
    const own = rgb(chart().color(k.color)).match(/\d+/g)!.map(Number);
    const box = boxIn(el, e);
    for (let x = Math.ceil(box.left); x < Math.floor(box.right); x++)
      for (let y = Math.ceil(box.top) - 1; y <= Math.floor(box.bottom); y++)
        expect(
          own.every((v, i) => Math.abs(v - at(x, y)[i]!) < 3),
          `${e.textContent} at ${x}, ${y}`,
        ).toBe(true);
  }
});

test('a plateau of straight lines hardly wider than its name has it wherever it starts, by the room a name needs', () => {
  const wide = widthOf('Plateau');
  const of = (from: number, high: number) => ({
    data: [
      [0, 0],
      [from - 1, 0],
      [from, high],
      [from + wide + 2, high],
      [from + wide + 3, 0],
      [300, 0],
    ].map(([x, Plateau]) => ({ x, Plateau })),
    x: 'x',
    y: ['Plateau'],
    width: 300,
    height: 200,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    legend: false,
    yAxis: { domain: [0, 200] },
  });
  for (const curve of ['linear', 'smooth'])
    for (let from = 100; from < 104; from += 0.3) {
      const e = nameOf(made({ ...of(from, 26), curve }).el, 'Plateau');
      expect(e, `${curve} at ${from}`).toBeDefined();
      expect(parseFloat(e!.style.left)).toBeCloseTo(from + 1, 0);
      expect(texts(made({ ...of(from, 23.9), curve }).el), `${curve} at ${from}`).toEqual([]);
    }
});

test('a step hardly wider than its name has it wherever it starts, and a thicker one before a thinner', () => {
  const plain = {
    width: 300,
    height: 200,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    legend: false,
    curve: 'step',
    yAxis: { domain: [0, 200] },
  };
  const wide = widthOf('Plateau');
  const of = (from: number, to: number, rest: number) => ({
    ...plain,
    data: [
      { x: 0, Plateau: from ? rest : 80 },
      { x: from, Plateau: 80 },
      { x: to, Plateau: rest },
      { x: 300, Plateau: rest },
    ],
    x: 'x',
    y: ['Plateau'],
  });
  for (const at of [GAP, 101, 101.5, 102.3, 103, 104.7, 298 - GAP - wide])
    for (const rest of [0, 30]) {
      const { el } = made(of(at, at + wide + 2, rest));
      const e = nameOf(el, 'Plateau');
      expect(e, `${at} over ${rest}`).toBeDefined();
      const box = boxIn(el, e!);
      expect(box.left).toBeGreaterThan(at - 0.02);
      expect(box.right).toBeLessThan(at + wide + 2.02);
    }
  expect(texts(made(of(101, 100.5 + wide, 0)).el)).toEqual([]);
});

test('a name as wide as the plot less its 6 px at each side has its place, one wider none, and a label of nothing is no name', () => {
  const at = (label: string, width: number) =>
    texts(
      made({
        ...layers({ a: [1, 1] }),
        y: [{ field: 'a', label }],
        width,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
      }).el,
    );
  const { chart } = made({});
  const font = chart().font('legend');
  const wide = font.in(font.family).width('Renewables');
  expect(at('Renewables', Math.ceil(wide) + 2 * GAP + 1)).toEqual(['Renewables']);
  expect(at('Renewables', Math.floor(wide) + 2 * GAP - 1)).toEqual([]);
});

test('rows closer than a pixel, a value that is missing and an axis turned round are read as they are drawn', () => {
  const n = 5000;
  const wave = (k: number) => Array.from({ length: n }, (_, i) => 20 + 15 * Math.sin(i / 700 + k) + (i % 3));
  const dense = made({ ...layers({ a: wave(0), b: wave(2), c: wave(4) }), height: 400 });
  expect(checked(dense.el, dense.c)).toEqual(['a', 'b', 'c']);
  const turned = made({
    ...layers({ a: [5, 20, 9], b: [20, 9, 4] }),
    xAxis: { domain: [2, 0] },
    yAxis: { domain: [30, 0] },
  });
  expect(checked(turned.el, turned.c)).toEqual(['a', 'b']);
  for (const [curve, gone] of [
    ['linear', null],
    ['smooth', NaN],
    ['step', Infinity],
  ] as const) {
    // A value that is missing or not finite is a layer of zero there.
    const gap = made({ ...layers({ a: [9, 9, gone as number, 9, 9], b: [9, 9, 9, 9, 9] }), curve });
    expect(checked(gap.el, gap.c)).toEqual(['a', 'b']);
  }
});

const STEPS = 150;
test.each([
  ['a pan', 375, (i: number) => [5 + (i * 20) / STEPS, 20 + (i * 20) / STEPS]],
  ['a pan back', 780, (i: number) => [25 - (i * 25) / STEPS, 40 - (i * 25) / STEPS]],
  ['a zoom', 375, (i: number) => [(i * 30) / STEPS, 40 - (i * 5) / STEPS]],
] as const)('%s in small steps has no name that comes and goes', (_, width, at) => {
  const year = (v: number) => Date.UTC(1985 + Math.floor(v), 0, 1 + (v % 1) * 365);
  const view = (i: number) => ({ x: at(i).map(year) });
  const { el, c, chart } = made({ ...ELECTRICITY, width, view: view(0) });
  const seen = new Map<string, number[]>();
  const was = new Map<string, number>();
  for (let i = 0; i <= STEPS; i++) {
    if (i) c.update({ view: view(i) });
    const { left } = chart().margin();
    for (const e of namesIn(el)) {
      const [id, box] = [e.textContent, boxIn(el, e)];
      seen.set(id, [...(seen.get(id) ?? []), i]);
      // It goes along with its layer, or stands still at an end of the plot.
      const before = chart().xPx(was.get(id) ?? NaN);
      const now = (box.left + box.right) / 2;
      const half = (box.right - box.left) / 2;
      if (before - half > left + GAP && before + half < width - chart().margin().right - GAP)
        expect(now, `${id} at ${i}`).toBeCloseTo(before, 0);
      was.set(id, chart().xValue(now));
    }
    for (const id of was.keys()) if (!nameOf(el, id)) was.delete(id);
  }
  expect([...seen.keys()]).toEqual(expect.arrayContaining(['Coal', 'Nuclear']));
  for (const [id, steps] of seen)
    for (const [j, i] of steps.entries())
      if (j && i !== steps[j - 1]! + 1) expect(i - steps[j - 1]!, `${id} at ${i}`).toBeGreaterThan(10);
});

test('a name follows new data, a jump to another part of x and a hidden layer below it', () => {
  const of = layers({ a: [30, 30, 2, 2, 2, 2, 2], b: [2, 2, 2, 2, 2, 30, 30] });
  const { el, c, chart } = made({ ...of, yAxis: { domain: [0, 40] }, view: { x: [0, 2] } });
  const mid = (id: string) => {
    const box = boxIn(el, nameOf(el, id)!);
    return [(box.left + box.right) / 2, (box.top + box.bottom) / 2] as const;
  };
  expect(texts(el)).toEqual(['a']);
  c.update({ view: { x: [4, 6] } });
  expect(texts(el)).toEqual(['b']);
  const [x, y] = mid('b');
  c.update({ hidden: ['a'] });
  expect(mid('b')[0]).toBeCloseTo(x, 0);
  expect(mid('b')[1]).toBeCloseTo(y + chart().yPx(0) - chart().yPx(2), 0);
  c.update({ hidden: ['b'] });
  expect(texts(el)).toEqual([]);
  c.update({ hidden: [] });
  expect(texts(el)).toEqual(['b']);
  c.update({ view: { x: [0, 6] } });
  expect(texts(el)).toEqual(['a', 'b']);
  c.update({ data: [] });
  expect(texts(el)).toEqual([]);
  c.update(of);
  expect(texts(el)).toEqual(['a', 'b']);
});

test('the legend stays whole beside the names, false is obeyed, and an update between inside, the right end and none changes both', () => {
  const of = { ...layers({ a: [9, 9, 9], b: [9, 9, 9] }) };
  const ends = (el: HTMLElement) => [...el.querySelectorAll('[role=button]')].map(e => e.textContent);
  const { el, c } = made(of);
  const states: [props: object, inside: string[], legend: string[], all: number][] = [
    [{ text: INSIDE }, ['a', 'b'], ['a', 'b'], 2],
    [{ text: { at: 'inside' } }, ['a', 'b'], ['a', 'b'], 2],
    [{ text: { show: ['name'], at: 'inside' } }, ['a', 'b'], ['a', 'b'], 2],
    [{ text: { show: false, at: 'inside' } }, [], ['a', 'b'], 2],
    [{ text: 'name' }, [], [], 2],
    [{ text: INSIDE, legend: false }, ['a', 'b'], [], 0],
    [{ text: INSIDE, legend: { toggle: false } }, ['a', 'b'], ['a', 'b'], 0],
    [{ text: undefined }, [], ['a', 'b'], 2],
  ];
  for (const [props, inside, legend, buttons] of [...states, ...[...states].reverse()]) {
    c.update({ legend: undefined, ...props });
    expect([texts(el), listed(el), ends(el).length], JSON.stringify(props)).toEqual([
      inside,
      legend,
      buttons,
    ]);
  }
});

test('the x axis ends where it does without the names, with hidden series not counted', () => {
  const data = [
    { x: 3, k: 'a', v: 9 },
    { x: 17, k: 'a', v: 9 },
    { x: 17, k: 'b', v: 9 },
    { x: 33, k: 'b', v: 9 },
  ];
  for (const hidden of [undefined, ['b']]) {
    const of = { data, x: 'x', y: 'v', series: 'k', hidden };
    const [a, b] = [made(of), made({ ...of, text: undefined })];
    expect(a.chart().view()).toEqual(b.chart().view());
  }
});

test('a name is white or dark by its layer, in both themes and by a new colour, and dims with its layer', () => {
  const of = layers({ a: [9, 9, 9], b: [9, 9, 9] });
  const { el, c, chart } = made({ ...of, colors: ['#111827', '#fde68a'] });
  const inks = () => ['a', 'b'].map(id => nameOf(el, id)!.style.color);
  const wanted = (...colors: string[]) => {
    const ink = inkOn(chart().canvas.getContext('2d')!, chart().theme().surface);
    return colors.map(v => rgb(ink(v)!));
  };
  for (const theme of [light, dark]) {
    c.update({ theme });
    expect(inks()).toEqual(wanted('#111827', '#fde68a'));
    expect(new Set(inks()).size).toBe(2);
  }
  c.update({ colors: ['#fde68a', '#111827'] });
  expect(inks()).toEqual(wanted('#fde68a', '#111827'));
  el.style.setProperty('--own', '#111827');
  c.update({ colors: ['var(--own)', '#111827'] });
  expect(inks()).toEqual(wanted('#111827', '#111827'));

  const faint = () => ['a', 'b'].map(id => getComputedStyle(nameOf(el, id)!).opacity);
  expect(faint()).toEqual(['1', '1']);
  c.update({ focused: 'a' });
  expect(faint()).toEqual(['1', '0.3']);
  c.update({ focused: undefined, notes: [{ x: 0.3, y: 15, text: 'Note' }] });
  c.update({ focused: 'b' });
  expect(faint()).toEqual(['0.3', '1']);
  c.update({ focused: 'b', dim: false });
  expect(faint()).toEqual(['1', '1']);
});

test('a name lets the pointer through to its layer, a click on it hides nothing, and a screen reader passes it over', () => {
  const told: unknown[] = [];
  const of = {
    ...layers({ a: [9, 9, 9], b: [9, 9, 9] }),
    onHiddenChange: () => told.push('hidden'),
    onClick: (h: unknown) => told.push(h),
  };
  const { el } = made(of);
  const box = boxIn(el, nameOf(el, 'a')!);
  const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
  const plain = made({ ...of, text: undefined });
  for (const on of [el, plain.el]) {
    hover(on, x, y);
    clickUnder(on, x, y);
  }
  expect(told).toHaveLength(2);
  expect(told).not.toContain('hidden');
  expect(told[0]).toEqual(told[1]);
  expect(nameOf(el, 'a')!.closest('[aria-hidden=true]')).not.toBeNull();
});

test('a note stands clear of the names, and a name of the text of a rule', () => {
  const of = { ...layers({ a: [9, 9, 9], b: [9, 9, 9] }) };
  const { el, c, chart } = made(of);
  const box = boxIn(el, nameOf(el, 'a')!);
  const x = chart().xValue((box.left + box.right) / 2);
  const y = chart().yValue((box.top + box.bottom) / 2);
  const said = () =>
    [...el.querySelectorAll('div')].filter(e => e.textContent === 'Here' && e.style.webkitTextStroke);
  c.update({ notes: [{ x, y, text: 'Here' }] });
  expect(said()).toEqual([]);
  expect(texts(el)).toEqual(['a', 'b']);
  c.update({ text: undefined });
  expect(said()).toHaveLength(1);
  c.update({ text: INSIDE });
  expect(said()).toEqual([]);
  c.update({ notes: [{ x, y, text: 'Here', ring: true }] });
  const note = boxIn(el, said()[0]!);
  expect(
    note.bottom <= box.top || note.top >= box.bottom || note.right <= box.left || note.left >= box.right,
  ).toBe(true);

  const ruled = made({
    ...of,
    rules: [{ x, text: 'a rule in the way' }],
  });
  const texted = [...ruled.el.querySelectorAll('div')].find(
    e => e.textContent === 'a rule in the way' && !e.children.length,
  )!;
  expect(texted).toBeDefined();
  const rule = boxIn(ruled.el, texted);
  for (const e of namesIn(ruled.el)) {
    const b = boxIn(ruled.el, e);
    expect(b.right <= rule.left || b.left >= rule.right || b.bottom <= rule.top || b.top >= rule.bottom).toBe(
      true,
    );
  }
});

test('layers on a second axis stand by it, and their names meet no others', () => {
  const { el } = made({
    ...layers({ a: [9, 9, 9], b: [9, 9, 9], c: [500, 500, 500], d: [500, 500, 500] }),
    y: ['a', 'b'],
    y2: ['c', 'd'],
  });
  const boxes = namesIn(el).map(e => boxIn(el, e));
  expect(boxes.length).toBeGreaterThan(2);
  for (const [i, p] of boxes.entries())
    for (const q of boxes.slice(i + 1))
      expect(p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top).toBe(true);
});

test('the names stand by the last layout while new data moves, and at once as the chart enters', async () => {
  const of = layers({ a: [30, 30, 2, 2, 2], b: [2, 2, 2, 30, 30] });
  const next = layers({ a: [2, 2, 2, 30, 30], b: [30, 30, 2, 2, 2] });
  const { el, c } = made({ ...of, animate: { duration: 200 } });
  const still = made(of);
  const places = (on: HTMLElement) => namesIn(on).map(e => [e.textContent, e.style.left, e.style.top]);
  expect(places(el)).toEqual(places(still.el));
  c.update(next);
  still.c.update(next);
  const at = places(el);
  expect(at).toEqual(places(still.el));
  await new Promise(r => setTimeout(r, 90));
  expect(places(el)).toEqual(at);
});

test('a PNG prints the names, also by a layout of its own, which moves none on the screen', async () => {
  for (const navigator of [false, true]) {
    const { el, c } = made({
      ...layers({ Coal: [9, 9, 9], Wind: [9, 9, 9] }),
      colors: ['#111827', '#1e3a8a'],
      navigator,
    });
    const was = el.innerHTML;
    const printed = async (text?: object) => {
      c.update({ text });
      return decode(await toBlob(c as never, { scale: 1, background: '#808080' }));
    };
    const named = await printed(INSIDE);
    expect(el.innerHTML).toBe(was);
    const { all } = await printed();
    const ink: { x: number; y: number; white: boolean }[] = [];
    for (let i = 0; i < all.length; i += 4) {
      const rgba = [...named.all.subarray(i, i + 4)];
      if (rgba.some((v, j) => v !== all[i + j]))
        ink.push({
          x: (i / 4) % named.width,
          y: Math.floor(i / 4 / named.width),
          white: rgba.every(v => v > 240),
        });
    }
    // The layers are as thick as each other, so the middle of all the ink is between the two names.
    const middle = (ink[0]!.y + ink.at(-1)!.y) / 2;
    for (const [name, own] of [
      ['Wind', ink.filter(p => p.y < middle)],
      ['Coal', ink.filter(p => p.y > middle)],
    ] as const) {
      const xs = own.map(p => p.x);
      const wide = Math.max(...xs) - Math.min(...xs) + 1;
      expect(wide, name).toBeGreaterThan(0.8 * widthOf(name));
      expect(wide, name).toBeLessThan(widthOf(name) + 2);
      expect(
        own.some(p => p.white),
        name,
      ).toBe(true);
    }
  }
});

test('a spec() draws the names on plot() and mount(), and an element as a chart', async () => {
  const props = { ...BASE, ...layers({ a: [9, 9, 9], b: [9, 9, 9] }) };
  const spec = area.spec(props);
  for (const draw of [plot, mount] as const) {
    const el = uiHost();
    (draw as typeof plot)(el, spec);
    expect([texts(el), listed(el)]).toEqual([
      ['a', 'b'],
      ['a', 'b'],
    ]);
  }
  define({ area: areaChart });
  const host = uiHost();
  const e = host.appendChild(document.createElement('swift-plot')) as HTMLElement & { spec: unknown };
  e.style.cssText = 'display:block;width:600px;height:300px';
  e.spec = { chart: 'area', props };
  await expect.poll(() => texts(e.shadowRoot as never)).toEqual(['a', 'b']);
});

const WHERE = "text.at takes 'inside', on an areaChart with stack";
const ALONE = "text.at 'inside' writes names alone. Leave out format, and show or pass 'name'.";
test.each<[text: unknown, props: object, wrong: string]>([
  [{ at: 'end' }, {}, WHERE],
  [{ at: true }, {}, WHERE],
  [INSIDE, { stack: false }, WHERE],
  [{ show: false, at: 'inside' }, { stack: undefined }, WHERE],
  [{ show: 'value', at: 'inside' }, {}, ALONE],
  [{ show: ['name', 'value'], at: 'inside' }, {}, ALONE],
  [{ at: 'inside', format: String }, {}, ALONE],
  [{ show: false, at: 'inside', format: { style: 'percent' } }, {}, ALONE],
  [
    { show: 'share', at: 'inside' },
    {},
    "text.show takes false, 'name', 'value' or a list of them, each once",
  ],
])(
  'text %o with %o throws at build and in an update, which leaves the chart as it was',
  (text, props, wrong) => {
    const of = layers({ a: [9, 9, 9], b: [9, 9, 9] });
    const { el, c } = made(of);
    for (const data of [of.data, []]) {
      expect(() => made({ ...of, data, text, ...props })).toThrow(`areaChart: ${wrong}`);
      expect(() => c.update({ data, text, ...props })).toThrow(`areaChart: ${wrong}`);
    }
    expect(texts(el)).toEqual(['a', 'b']);
  },
);

test('a line chart refuses names inside, with stack or without, and the types say so too', () => {
  const of = layers({ a: [9, 9, 9] });
  for (const stack of [true, undefined])
    expect(() => line(uiHost(), { ...of, stack, text: INSIDE })).toThrow(`lineChart: ${WHERE}`);
  type Of<P extends { text?: unknown }> = P['text'];
  const inside = { at: 'inside' } as const;
  expectTypeOf(inside).toExtend<Of<AreaChartProps<{ x: number }[]>>>();
  expectTypeOf(inside).not.toExtend<Of<LineChartProps<{ x: number }[]>>>();
  expectTypeOf({ ...inside, show: 'value' } as const).not.toExtend<Of<AreaChartProps<{ x: number }[]>>>();
});
