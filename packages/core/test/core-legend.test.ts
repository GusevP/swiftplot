import { expect, onTestFinished, test } from 'vitest';
import { funnelChart, pieChart, radialBarChart } from '../src/charts/parts.js';
import { arcs, funnel, plot } from '../src/index.js';
import type { Options } from '../src/types.js';
import { FIGTREE } from './core-support.js';
import { entriesOf, nextFrame, uiHost } from './helpers.js';

type Made = { update(props: object): void; readonly chart: { update(o: object): void } };
type Kind = { (el: HTMLElement, props: object): Made; spec(props: object): Options };
const pie = pieChart as unknown as Kind;
const KINDS = [
  ['funnelChart', funnelChart as unknown as Kind, {}],
  ['radialBarChart', radialBarChart as unknown as Kind, {}],
  ['pieChart', pie, { text: 'outside' }],
] as const;

const NAMES = ['Visited the pricing page', 'Started a trial', 'Paid'];
const rows = (names = NAMES, values: readonly (number | null)[] = [9, 5, 2]) =>
  names.map((name, i) => ({ name, n: values[i % values.length] }));
const base = { data: rows(), label: 'name', value: 'n', width: 500, height: 300, animate: false };

const legendIn = (el: HTMLElement) => entriesOf(el).map(e => e.textContent);
/** The names the mark wrote, a funnel's without their shares. */
const written = (el: HTMLElement) =>
  [...el.querySelectorAll('div')]
    .filter(d => !d.children.length && d.parentElement!.style.inset === '0px' && d.style.width)
    .map(d => d.textContent.replace(/ \d+%$/, ''));
const drawn = (kind: Kind, props: object) => {
  const el = uiHost();
  const c = kind(el, { ...base, ...props });
  return { el, c };
};
const all = (names: string[], el: HTMLElement) => names.every(n => written(el).includes(n));

test.each(KINDS)(
  '%s has no legend while it writes every name, and has it back where one is missing',
  (_, kind, own) => {
    const roomy = drawn(kind, own).el;
    expect(legendIn(roomy)).toEqual([]);
    expect(all(NAMES, roomy)).toBe(true);
    expect(legendIn(drawn(kind, { ...own, width: 130 }).el)).not.toEqual([]);
    const many = rows(Array.from({ length: 16 }, (_u, i) => `p${i}`));
    expect(legendIn(drawn(kind, { ...own, data: many, height: 100 }).el)).not.toEqual([]);
  },
);

test.each(
  KINDS.flatMap(([name, kind, own]) =>
    (['width', 'height'] as const).flatMap(side =>
      [1, 1.5].map(dpr => [name, side, dpr, kind, own] as const),
    ),
  ),
)(
  '%s slid by its %s at a pixel ratio of %s changes its legend once, at one size both ways',
  (_, side, dpr, kind, own) => {
    const was = devicePixelRatio;
    const ratio = (value: number) =>
      Object.defineProperty(window, 'devicePixelRatio', { value, configurable: true });
    ratio(dpr);
    onTestFinished(() => void ratio(was));
    const { el, c } = drawn(kind, own);
    const bare = drawn(kind, { ...own, legend: false });
    const sizes = Array.from({ length: side === 'width' ? 400 : 270 }, (_u, i) => base[side] - i);
    const has = (size: number) => {
      c.update({ [side]: size });
      return legendIn(el).length > 0;
    };
    const down = sizes.map(has);
    const up = sizes.toReversed().map(has).toReversed();
    expect(up).toEqual(down);
    expect(down.filter((v, i) => i && v !== down[i - 1])).toEqual([true]);
    // The question is answered as the chart with no legend draws.
    const limit = down.indexOf(true);
    for (const i of [limit - 1, limit]) {
      bare.c.update({ [side]: sizes[i] });
      expect(all(NAMES, bare.el)).toBe(i < limit);
    }
  },
);

test.each(KINDS)(
  '%s: 2 parts are named, 30 are listed, and one has no legend, also by update()',
  (_, kind, own) => {
    const { el, c } = drawn(kind, { ...own, height: 200, data: rows(['a', 'b']) });
    const core = c.chart;
    expect(legendIn(el)).toEqual([]);
    c.update({ data: rows(Array.from({ length: 30 }, (_u, i) => `part ${i}`)) });
    expect(legendIn(el).length).toBeGreaterThan(1);
    c.update({ data: rows(['a', 'b']) });
    expect(legendIn(el)).toEqual([]);
    c.update({
      data: rows(['one of the longest names that a part of a chart was ever given, by far', 'b'], [1, 9]),
      width: 200,
    });
    expect(legendIn(el).length).toBeGreaterThan(0);
    expect(c.chart).toBe(core);
    c.update({ data: rows(['one of the longest names that a part of a chart was ever given, by far']) });
    expect(legendIn(el)).toEqual([]);
  },
);

test.each(KINDS)(
  '%s: a part of zero, of no value or with no name is no name missing; all at zero on a pie and a funnel list',
  (name, kind, own) => {
    const long = 'x'.repeat(200);
    for (const value of [0, null, -1, Number.NaN])
      expect(legendIn(drawn(kind, { ...own, data: rows(['a', 'b', long], [4, 3, value]) }).el)).toEqual([]);
    expect(legendIn(drawn(kind, { ...own, data: rows(['a', null as never, 'c']) }).el)).toEqual([]);
    expect(legendIn(drawn(kind, { ...own, data: rows(['a', 'b', long]) }).el)).toHaveLength(3);
    expect(legendIn(drawn(kind, { ...own, data: rows(['a', 'b'], [0]) }).el)).toEqual(
      name === 'radialBarChart' ? [] : ['a', 'b'],
    );
  },
);

test('a slice too small to have a width in the sum is no name missing', () => {
  expect(
    legendIn(drawn(pie, { text: 'outside', data: rows(['a', 'b', 'c'], [1e300, 1e300, 1]) }).el),
  ).toEqual([]);
});

test('a name the centre of a pie covers is a name missing', () => {
  const props = { text: 'outside', data: rows(['a', 'b'], [1]), width: 300, height: 100 };
  expect(legendIn(drawn(pie, { ...props, center: 'x' }).el)).toEqual([]);
  const over = drawn(pie, { ...props, center: 'the whole of the chart from side to side' });
  expect(legendIn(over.el)).toEqual(['a', 'b']);
});

test.each(KINDS)(
  '%s: legend true or an object keeps it, false takes it away, and update() between them keeps the chart',
  (_, kind, own) => {
    const { el, c } = drawn(kind, own);
    const core = c.chart;
    const top = () => el.querySelector('canvas')!.getBoundingClientRect().top;
    const first = top();
    for (const legend of [true, {}]) {
      c.update({ legend });
      expect(legendIn(el)).toEqual(NAMES);
      c.update({ legend: undefined });
      expect(legendIn(el)).toEqual([]);
    }
    expect(c.chart).toBe(core);
    expect(top()).toBe(first);
    c.update({ legend: false, width: 130 });
    expect(legendIn(el)).toEqual([]);
    c.update({ legend: undefined });
    expect(legendIn(el)).not.toEqual([]);
  },
);

test('the legend follows text in update(): a pie with shares and a funnel with no text have it', () => {
  const slices = drawn(pie, {});
  const { chart } = slices.c;
  expect(legendIn(slices.el)).toEqual(NAMES);
  slices.c.update({ text: 'outside' });
  expect(legendIn(slices.el)).toEqual([]);
  slices.c.update({ text: false });
  expect(legendIn(slices.el)).toEqual(NAMES);
  expect(slices.c.chart).toBe(chart);

  const stages = drawn(KINDS[0][1], { text: false });
  expect(legendIn(stages.el)).toEqual(NAMES);
  stages.c.update({ text: true });
  expect(legendIn(stages.el)).toEqual([]);
});

test.each(KINDS)(
  '%s: a spec() in plot() has the legend as the chart has, by size and by update()',
  (_, kind, own) => {
    const el = uiHost();
    const spec = kind.spec({ ...base, ...own });
    const c = plot(el, spec);
    expect(legendIn(el)).toEqual([]);
    c.update({ width: 130 });
    expect(legendIn(el)).not.toEqual([]);
    c.update({ width: 500 });
    expect(legendIn(el)).toEqual([]);
    const long = rows(['a', 'x'.repeat(200)]);
    c.update({ marks: kind.spec({ ...base, ...own, data: long }).marks });
    expect(legendIn(el)).toHaveLength(2);

    const kept = uiHost();
    plot(kept, kind.spec({ ...base, ...own, legend: true }));
    expect(legendIn(kept)).toEqual(NAMES);
  },
);

test.each(KINDS)(
  '%s hidden writes no name and has its legend at every size, in the chart and in plot() of its spec()',
  (_, kind, own) => {
    const props = { ...base, ...own, hidden: ['n'] };
    const inPlot = uiHost();
    const made = drawn(kind, props);
    const spec = kind.spec(props);
    expect(spec.hidden).toEqual(['n']);
    for (const [el, c] of [
      [made.el, made.c],
      [inPlot, plot(inPlot, spec)],
    ] as const) {
      const named = () => NAMES.filter(n => written(el).includes(n));
      const look = () => [legendIn(el).length > 0, named()];
      const unseen = [true, []];
      expect(look()).toEqual(unseen);
      c.update({ hidden: [] });
      expect(look()).toEqual([false, NAMES]);
      c.update({ hidden: ['n'] });
      expect(legendIn(el)).toEqual(NAMES);
      expect(look()).toEqual(unseen);
      c.update({ width: 130 });
      expect(look()).toEqual(unseen);
      c.update({ hidden: [] });
      expect(legendIn(el)).not.toEqual([]);
      expect(named()).not.toEqual(NAMES);
      c.update({ hidden: ['n'] });
      expect(look()).toEqual(unseen);
      c.update({ width: 500 });
      expect(look()).toEqual(unseen);
      c.update({ hidden: [] });
      expect(look()).toEqual([false, NAMES]);
    }
  },
);

test("a spec()'s legend stays for marks of the app's own: text of its own words, and a second mark", () => {
  const values = [3, 2];
  const [labels, colors] = [
    ['a', 'b'],
    ['red', 'blue'],
  ];
  const el = uiHost();
  const spec = funnelChart.spec({ ...base, data: rows(labels) } as never);
  const c = plot(el, { ...spec, marks: [funnel({ values, labels, colors, text: String })] });
  expect(legendIn(el)).toEqual(labels);
  const mark = funnel({ values, labels, colors, text: true });
  c.update({ marks: [mark] });
  expect(legendIn(el)).toEqual([]);
  c.update({ marks: [mark, arcs({ values, labels, colors })] });
  expect(legendIn(el)).toEqual(['a', 'b', 'a', 'b']);
});

test.each(KINDS)('%s asks by the font its names are in', (_, kind, own) => {
  const { el, c } = drawn(kind, own);
  const role = kind === KINDS[1][1] ? 'tick' : 'dataLabel';
  expect(legendIn(el)).toEqual([]);
  c.update({ font: { [role]: { size: 60 } } });
  expect(legendIn(el)).not.toEqual([]);
  c.update({ font: undefined });
  expect(legendIn(el)).toEqual([]);
});

test.each(KINDS)(
  '%s has its legend once a wider font has loaded and its names fit no more',
  async (_, kind, own) => {
    const name = `Late${Math.random().toString(36).slice(2)}`;
    const face = new FontFace(name, `url(${FIGTREE})`, { sizeAdjust: '900%' } as FontFaceDescriptors);
    document.fonts.add(face);
    onTestFinished(() => void document.fonts.delete(face));
    const el = uiHost();
    el.style.fontFamily = `${name}, monospace`;
    kind(el, { ...base, ...own, data: rows(['pricing', 'trial']) });
    expect(legendIn(el)).toEqual([]);
    await face.loaded;
    await document.fonts.ready;
    await nextFrame();
    expect(legendIn(el)).not.toEqual([]);
  },
);
