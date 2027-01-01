import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';

import {
  a11y,
  animate,
  area,
  bar,
  brush,
  dark,
  fonts,
  heatmap,
  hoverFocus,
  light,
  line,
  log,
  navigator,
  notes,
  onClick,
  plot,
  rule,
  sequential,
  toBlob,
  tooltip,
  zone,
  zoom,
} from '../src/index.js';
import type { Chart, Feature, Internals, Mark, NoteOptions, Options } from '../src/index.js';
import { barChart, lineChart, mount } from '../src/charts/index.js';
import '../src/notes.js';
import { unprinted } from '../src/features/unprinted.js';
import { lead } from '../src/labels.js';
import { readOn } from '../src/marks/heatmap.js';
import {
  atDensity,
  BLUE,
  channels,
  easeClock,
  fakeClock,
  grab,
  imageOf,
  internalsOf,
  labelled,
  measured,
  NAVY,
  PALE,
  RED,
  rgb,
  sameImage,
  wideCentre,
} from './core-support.js';
import { decode, drag, host, hover, nextFrame, press, twoFrames, wheel } from './helpers.js';
import { groupOf, keys } from './keyboard.js';

/** 30 px a unit across and 20 px down, from 20 px in. */
const FRAME = {
  width: 340,
  height: 240,
  margin: { top: 20, right: 20, bottom: 20, left: 20 },
  x: { domain: [0, 10], label: '' },
  y: { domain: [0, 10], label: '' },
} satisfies Partial<Options>;
const HIGH = 16;
/** A mark that puts no fill and no label under a note. */
const BASE = line({ x: [0, 10], y: [0, 0], color: BLUE, label: 'base' });

const linesOf = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('div')].filter(e => e.style.paintOrder === 'stroke');
const said = (el: HTMLElement) => linesOf(el).map(e => e.textContent);
const boxOf = (e: HTMLElement) => [e.style.left, e.style.top, e.style.width].map(parseFloat);
const inkOf = (e: HTMLElement) => [e.style.color, e.style.webkitTextStrokeColor];

/** What `color` is at a strength of `k` over the surface. */
const blend = (color: string, k: number, surface = light.surface) => {
  const under = channels(surface);
  return `rgb(${channels(color)
    .map((v, i) => Math.round(v * k + under[i]! * (1 - k)))
    .join(', ')})`;
};

const noted = (list: NoteOptions[], options: Partial<Options> = {}) => {
  const n = notes(list);
  const made = internalsOf({ ...FRAME, marks: [BASE], ...options, use: [n, ...(options.use ?? [])] });
  return { ...made, n, lines: () => linesOf(made.el), said: () => said(made.el) };
};
const widthOf = (el: HTMLElement, text: string) => measured(getComputedStyle(el).fontFamily, text);
const closeTo = (got: number[], want: number[]) =>
  got.forEach((v, i) => expect(v, `${got.join()} is not ${want.join()}`).toBeCloseTo(want[i]!, 2));

test.each([
  [undefined, -0.5, -0.5, 'center'],
  ['top', -0.5, -1, 'center'],
  ['right', 0, -0.5, 'left'],
  ['bottom', -0.5, 0, 'center'],
  ['left', -1, -0.5, 'right'],
] as const)('a note at %s stands from its point by its own size', (at, dx, dy, align) => {
  const { el, lines } = noted([{ x: 5, y: 5, text: 'Peak\n2008', at }]);
  const w = Math.max(widthOf(el, 'Peak'), widthOf(el, '2008'));
  const [first, second] = lines();
  closeTo(boxOf(first!), [170 + dx * w, 120 + dy * 2 * HIGH, w]);
  closeTo(boxOf(second!), [170 + dx * w, 120 + dy * 2 * HIGH + HIGH, w]);
  expect([first!, second!].map(e => e.style.textAlign)).toEqual([align, align]);
});

test('text breaks at its own line ends, then at words by 40% of the plot, and never in a word or at a no-break space', () => {
  const long = 'Financial crisis of the year';
  const { el, said, n } = noted([{ x: 5, y: 5, text: long }], { width: 320 });
  const most = 0.4 * 280;
  for (const [i, l] of said().entries()) {
    expect(widthOf(el, l!)).toBeLessThanOrEqual(most);
    const next = said()[i + 1]?.split(' ')[0];
    if (next) expect(widthOf(el, `${l} ${next}`)).toBeGreaterThan(most);
  }
  expect(said().length).toBeGreaterThan(1);
  expect(said().join(' ')).toBe(long);
  const word = 'Donaudampfschifffahrtsgesellschaft';
  const tied = 'Financial crisis of the year'.replaceAll(' ', String.fromCharCode(160));
  const cases: [string, string[]][] = [
    [`a ${word} b`, ['a', word, 'b']],
    ['a\r\nb\n\nc', ['a', 'b', '', 'c']],
    [`a ${tied}`, ['a', tied]],
    ['  a   b ', ['a b']],
  ];
  for (const [text, want] of cases) {
    n.set([{ x: 5, y: 5, text }]);
    expect(said(), text).toEqual(want);
  }
});

test('on a wide plot text breaks at 180 px', () => {
  const text = 'one two three four five six seven eight nine ten eleven twelve';
  const { el, said } = noted([{ x: 5, y: 5, text }], { width: 1040 });
  const widths = said().map(l => widthOf(el, l!));
  expect(Math.max(...widths)).toBeLessThanOrEqual(180);
  expect(Math.max(...widths)).toBeGreaterThan(130);
});

test('a note is written and measured in the font of the annotation role', () => {
  const { lines } = noted([{ x: 5, y: 5, text: 'Peak 2008' }], {
    use: [fonts({ annotation: { size: 18, weight: 700, style: 'italic' } })],
  });
  const [e] = lines();
  const { fontFamily, fontSize, fontWeight, fontStyle, lineHeight } = getComputedStyle(e!);
  expect([fontSize, fontWeight, fontStyle, lineHeight]).toEqual(['18px', '700', 'italic', '24px']);
  expect(boxOf(e!)[2]).toBeCloseTo(measured(fontFamily, 'Peak 2008', 18, document, 'italic 700 '), 2);
});

test.each(['reveal', 'fade'] as const)(
  'notes stand at their final place and strength while an entrance by %s or a move runs',
  enter => {
    fakeClock();
    onTestFinished(() => void vi.useRealTimers());
    const list: NoteOptions[] = [
      { x: 5, y: 4, text: 'On the bar' },
      { x: 9, y: 2, text: 'Ring', ring: true, at: 'left' },
      { x: 8, y: 9, text: 'Low', leader: true, at: 'left', color: RED },
    ];
    const at = (top: number, high: number) => ({
      y: { domain: [0, high] as [number, number], label: '' },
      marks: [bar({ x1: [0], x2: [10], y: [top], color: NAVY })],
    });
    const layerOf = (el: HTMLElement) => linesOf(el)[0]!.parentElement!;
    const { el, made } = noted(list, { ...at(8, 10), use: [animate({ duration: 600, enter })] });
    const runs = (top: number, high: number) => {
      const want = layerOf(noted(list, at(top, high)).el).innerHTML;
      const stand = () => {
        expect(said(el)).toEqual(['On the bar', 'Ring', 'Low']);
        expect(layerOf(el).innerHTML).toBe(want);
        for (let e = layerOf(el); e !== el; e = e.parentElement!) {
          const { opacity, clipPath, visibility } = getComputedStyle(e);
          expect([opacity, clipPath, visibility]).toEqual(['1', 'none', 'visible']);
        }
      };
      stand();
      vi.advanceTimersByTime(200);
      const during = imageOf(el);
      stand();
      vi.advanceTimersByTime(1000);
      expect(sameImage(imageOf(el), during)).toBe(false);
      stand();
    };
    runs(8, 10);
    made.update(at(15, 20));
    runs(15, 20);
  },
);

test('a web font that loads later places its notes again by its own widths', async () => {
  const text = '2008';
  const { name, face } = await wideCentre(text);
  const el = host();
  el.style.fontFamily = `${name}, monospace`;
  plot(el, { ...FRAME, marks: [BASE], use: [notes([{ x: 5, y: 5, text }])] });
  const own = () => boxOf(linesOf(el)[0]!);
  const [, , was] = own();
  await face.load();
  await expect.poll(() => own()[2]).toBeGreaterThan(was! + 5);
  const [left, , width] = own();
  expect(left! + width! / 2).toBeCloseTo(170, 2);
});

test('a web font that widens one line and narrows another places a note by the widest', async () => {
  const { name, face } = await wideCentre('A');
  let widths: Record<string, number> = { A: 20, B: 20, 'A\nB': 44 };
  // oxlint-disable-next-line typescript/unbound-method -- called on the context it is asked of
  const real = CanvasRenderingContext2D.prototype.measureText;
  const spy = vi.spyOn(CanvasRenderingContext2D.prototype, 'measureText').mockImplementation(function (
    this: CanvasRenderingContext2D,
    s: string,
  ) {
    return s in widths ? ({ width: widths[s] } as TextMetrics) : real.call(this, s);
  });
  onTestFinished(() => spy.mockRestore());
  const el = host();
  el.style.fontFamily = `${name}, monospace`;
  plot(el, { ...FRAME, marks: [BASE], use: [notes([{ x: 5, y: 5, text: 'A\nB' }])] });
  expect(boxOf(linesOf(el)[0]!)).toEqual([160, 104, 20]);
  widths = { A: 30, B: 10, 'A\nB': 44 };
  await face.load();
  await expect.poll(() => boxOf(linesOf(el)[0]!)).toEqual([155, 104, 30]);
});

test('a label whose own web font loads later is kept clear of by its new width', async () => {
  const text = '2008';
  const { name, face, width } = await wideCentre(text);
  const labels = [{ x: 170, y: 60, text, scale: 1.5, font: `${name}, monospace` }];
  const { said } = noted([{ x: (150 + width / 2) / 30, y: 8, text: 'by', at: 'right' }], {
    marks: [labelled(labels)],
  });
  expect(said()).toEqual(['by']);
  await face.load();
  await expect.poll(said).toEqual([]);
});

test('on a fill a note is white or dark, on none in the text of the theme, and outlined in what is under it', () => {
  const half = (color: string) => zone({ x1: 0, x2: 5, color, alpha: 1 });
  const { chart, made, lines, n } = noted([{ x: 2, y: 5, text: 'in' }], { marks: [half(NAVY)] });
  expect(inkOf(lines()[0]!)).toEqual([rgb('#ffffff'), rgb(NAVY)]);
  expect(getComputedStyle(lines()[0]!).webkitTextStrokeWidth).toBe('4px');
  made.update({ marks: [half(PALE)] });
  expect(inkOf(lines()[0]!)).toEqual([rgb(light.text), rgb(PALE)]);
  // By the middle of the text, across the edge of the fill.
  const across = { text: 'across the edge', y: 5 };
  n.set([
    { ...across, x: 4.9 },
    { ...across, x: 5.1, y: 8 },
  ]);
  const fills = lines().map(inkOf);
  expect(fills[0]).toEqual([rgb(light.text), rgb(PALE)]);
  expect(fills.at(-1)).toEqual([rgb(light.text), rgb(light.surface)]);
  n.set([{ x: 8, y: 5, text: 'off' }]);
  made.update({ theme: dark });
  expect(inkOf(lines()[0]!)).toEqual([rgb(dark.text), rgb(dark.surface)]);
  expect(chart.theme()).toBe(dark);
});

test.each([
  ['one that reads', NAVY, PALE, rgb(NAVY)],
  ['one too near a dark fill', '#1e3a80', NAVY, rgb('#ffffff')],
  ['one too near a light fill', '#fde680', PALE, rgb(light.text)],
  ['one too near the surface', '#fefefe', undefined, rgb(light.text)],
  ['one that is faint', 'rgba(0, 0, 0, 0.1)', PALE, rgb(light.text)],
  ['transparent', 'transparent', NAVY, rgb('#ffffff')],
  ['a variable', 'var(--note)', PALE, rgb(NAVY)],
  ['no colour', 'nope', NAVY, rgb('#ffffff')],
  ['an empty one', '', NAVY, rgb('#ffffff')],
] as const)('a given color that is %s', (_, color, fill, ink) => {
  document.body.style.setProperty('--note', NAVY);
  const { lines } = noted([{ x: 5, y: 5, text: 'in', color }], {
    marks: fill ? [zone({ x1: 0, x2: 10, color: fill, alpha: 1 })] : [BASE],
  });
  document.body.style.removeProperty('--note');
  expect(inkOf(lines()[0]!)).toEqual([ink, rgb(fill ?? light.surface)]);
});

test('a given color is held to 3:1 against its outline', () => {
  const of = (color: string) => noted([{ x: 5, y: 5, text: 'in', color }]).lines()[0]!.style.color;
  // On white #949494 has 3.03:1 and #959595 2.99:1.
  expect(of('#949494')).toBe(rgb('#949494'));
  expect(of('#959595')).toBe(rgb(light.text));
});

test.each([
  ['level', undefined],
  ['turned', -90],
] as const)(
  'a %s value label stays, and a note that meets it waits until its series is hidden',
  (_, turn) => {
    const bars = (label: string, x: number) =>
      bar({
        x1: [x - 1],
        x2: [x + 1],
        y: [6],
        color: RED,
        label,
        text: () => (turn ? '123456' : '12'),
        textRotate: turn,
      });
    const { el, made, said } = noted([{ x: 3, y: 6.5, text: 'Peak' }], {
      marks: [bars('a', 3), bars('b', 8)],
    });
    const labels = () =>
      [...el.querySelectorAll('div')].filter(e => e.textContent!.startsWith('12') && !e.children.length);
    expect(labels()).toHaveLength(2);
    expect(said()).toEqual([]);
    made.update({ hidden: ['a'] });
    expect(labels()).toHaveLength(1);
    expect(said()).toEqual(['Peak']);
    made.update({ hidden: ['a', 'b'] });
    expect(labels()).toHaveLength(0);
    expect(said()).toEqual([]);
    made.update({ hidden: ['a'] });
    expect(said()).toEqual(['Peak']);
    made.update({ hidden: [] });
    expect(said()).toEqual([]);
  },
);

test("a turned label is in the way where it is on the screen, and a rule's text as a value is", () => {
  const upright = bar({ x1: [2], x2: [4], y: [5], color: RED, text: () => '12345678', textRotate: -90 });
  // The label stands over x 3 from y 5 up; level, it would reach past x 3.8.
  const { said, made, n } = noted([{ x: 3.4, y: 6, text: 'by', at: 'right' }], { marks: [upright] });
  expect(said()).toEqual(['by']);
  n.set([{ x: 3, y: 7, text: 'on' }]);
  expect(said()).toEqual([]);
  made.update({ marks: [rule({ y: 5, color: RED, text: { value: 'goal', align: 'center' } })] });
  expect(said()).toEqual(['on']);
  n.set([{ x: 5, y: 5, text: 'on', at: 'top' }]);
  expect(said()).toEqual([]);
});

test('of two notes that meet the first in the list is written, and two that touch both are', () => {
  const { said, n } = noted([
    { x: 5, y: 5, text: 'first' },
    { x: 5.1, y: 5.1, text: 'second' },
  ]);
  expect(said()).toEqual(['first']);
  n.set([
    { x: 5, y: 5, text: 'first', at: 'top' },
    { x: 5, y: 5, text: 'second', at: 'bottom' },
  ]);
  expect(said()).toEqual(['first', 'second']);
});

test('a note is written up to the edge of the plot and left out a pixel past it', () => {
  const at = (px: number) => (px - 20) / 30;
  const down = (px: number) => 10 - (px - 20) / 20;
  const { said, n } = noted([
    { x: 0, y: 5, text: 'left', at: 'right' },
    { x: 10, y: 5, text: 'right', at: 'left' },
    { x: 5, y: 10, text: 'top', at: 'bottom' },
    { x: 5, y: 0, text: 'bottom', at: 'top' },
  ]);
  expect(said()).toEqual(['left', 'right', 'top', 'bottom']);
  n.set([
    { x: 0, y: 5, text: 'left', at: 'left' },
    { x: 10, y: 5, text: 'right' },
    { x: 5, y: down(20 + HIGH - 1), text: 'top', at: 'top' },
    { x: 5, y: down(220 - HIGH + 1), text: 'bottom', at: 'bottom' },
    { x: at(19), y: 5, text: 'point', at: 'right' },
  ]);
  expect(said()).toEqual([]);
});

test('a point with no place on the axes writes nothing', () => {
  const { said, n } = noted([{ x: NaN, y: 5, text: 'a' }]);
  expect(said()).toEqual([]);
  for (const [x, y] of [
    [5, NaN],
    [Infinity, 5],
    [5, -Infinity],
    [-1, 5],
    [5, 11],
    [1e300, 1e300],
  ] as const) {
    n.set([{ x, y, text: 'a' }]);
    expect(said(), `${x}, ${y}`).toEqual([]);
  }
});

test('y2 is read on the second axis, and writes nothing while there is none', () => {
  const { lines, said, made } = noted([{ x: 5, y2: 75, text: 'a' }]);
  expect(said()).toEqual([]);
  made.update({ y2: { domain: [0, 100], label: '' } });
  expect(boxOf(lines()[0]!)[1]).toBeCloseTo(70 - HIGH / 2, 2);
  made.update({ y2: undefined });
  expect(said()).toEqual([]);
});

test('on a log axis y is the logarithm, as a rule takes it', () => {
  const { lines } = noted([{ x: 5, y: 2, text: 'a' }], { y: log({ domain: [1, 10_000], label: '' }) });
  expect(boxOf(lines()[0]!)[1]).toBeCloseTo(120 - HIGH / 2, 2);
});

test('a chart with no axes writes no notes', () => {
  expect(noted([{ x: 0.5, y: 0.5, text: 'a' }], { frame: 'blank' }).said()).toEqual([]);
});

test('a note leaves with its point and comes back with it', () => {
  const { chart, said, lines } = noted([{ x: 2, y: 5, text: 'Peak' }]);
  const at = boxOf(lines()[0]!);
  chart.propose({ x: [4, 8] });
  expect(said()).toEqual([]);
  chart.propose({ x: [1, 5] });
  expect(boxOf(lines()[0]!)[0]! + at[2]! / 2).toBeCloseTo(20 + 75, 2);
  chart.propose(null);
  expect(boxOf(lines()[0]!)).toEqual(at);
});

test('notes stand again after a chart had no size, those set meanwhile too', () => {
  const { made, said, lines, n } = noted([{ x: 5, y: 5, text: 'Peak' }]);
  const at = boxOf(lines()[0]!);
  made.update({ width: 0, height: 0 });
  made.update({ width: 340, height: 240 });
  expect(boxOf(lines()[0]!)).toEqual(at);
  made.update({ width: 0, height: 0 });
  n.set([{ x: 5, y: 5, text: 'Low' }]);
  made.update({ width: 340, height: 240 });
  expect(said()).toEqual(['Low']);
  made.update({ width: 440 });
  const [left, , w] = boxOf(lines()[0]!);
  expect(left! + w! / 2).toBeCloseTo(220, 2);
});

test('what moves nothing leaves the notes as they are, and new data under one is read', () => {
  const block = (color: string) => area({ x: [0, 10], y: [10, 10], color, label: 'a' });
  const [navy, still] = [block(NAVY), line({ x: [0, 10], y: [1, 1], color: RED, label: 'b' })];
  const { made, lines, chart } = noted([{ x: 5, y: 5, text: 'Peak' }], { marks: [navy, still] });
  const [e] = lines();
  made.update({ pointer: { x: 3 } });
  made.update({ focused: 'b', dim: 0.2 });
  made.update({ marks: [navy, still] });
  made.update({ theme: { ...light } });
  chart.sync();
  expect(lines()[0]).toBe(e);
  made.update({ marks: [block(PALE), still] });
  expect(inkOf(lines()[0]!)).toEqual([rgb(light.text), blend(PALE, 0.2)]);
});

/** Fills the plot from x `from` to `to`, on WebGL where `many`. */
const filled = (label: string, from: number, to: number, color: string, many = false, more: object = {}) => {
  const c = (v: number) => (many ? Float64Array.from({ length: 12_000 }, (_, i) => (i ? NaN : v)) : [v]);
  return bar({ x1: c(from), x2: c(to), y: c(10), color, label, ...more });
};
const channelsOf = (color: string) => color.match(/\d+/g)!.map(Number);
/** What tells where the parts of the notes stand, which a highlight leaves. */
const placedIn = (el: HTMLElement) =>
  linesOf(el)[0]!.parentElement!.innerHTML.replaceAll(/(color|stroke): [^;]*;/g, '');

describe.each([
  ['light', light, false],
  ['light, on WebGL', light, true],
  ['dark', dark, false],
  ['dark, on WebGL', dark, true],
] as const)('in the theme %s', (_, theme, many) => {
  const list: NoteOptions[] = [
    { x: 2.5, y: 8, text: 'On a' },
    { x: 2.5, y: 5, text: 'Ringed', ring: true, leader: true },
    { x: 2.5, y: 2, text: 'Own', color: PALE },
    { x: 7.5, y: 8, text: 'On b' },
  ];
  const marks = () => [filled('a', 0, 5, NAVY, many), filled('b', 5, 10, '#7f1d1d', many)];

  test('the texts on a dimmed fill go by it as it is painted, and by the full one again as the highlight ends', () => {
    const { el, made, lines } = noted(list, { theme, marks: marks(), dim: 0.3 });
    const all = [...lines()[0]!.parentElement!.children];
    const [html, places, inks] = [lines()[0]!.parentElement!.innerHTML, placedIn(el), lines().map(inkOf)];
    expect(inks[0]).toEqual([rgb('#ffffff'), rgb(NAVY)]);
    expect(inks[2]).toEqual([rgb(PALE), rgb(NAVY)]);
    const ring = () =>
      [...linesOf(el)[0]!.parentElement!.children].slice(0, 4).map(e => (e as HTMLElement).style.cssText);
    const rings = ring();
    made.update({ focused: 'b' });
    const under = blend(NAVY, 0.3, theme.surface);
    const [first, ringed, own, lit] = lines().map(inkOf);
    const ink = theme === light ? rgb(light.text) : rgb('#ffffff');
    for (const got of [first, ringed]) {
      expect(got![0]).toBe(ink);
      channelsOf(got![1]!).forEach((v, i) => expect(Math.abs(v - channelsOf(under)[i]!)).toBeLessThan(2));
    }
    expect(own![0]).toBe(theme === light ? ink : rgb(PALE));
    expect(lit).toEqual(inks[3]);
    expect(ring()).toEqual(rings);
    expect(placedIn(el)).toBe(places);
    expect([...lines()[0]!.parentElement!.children].every((e, i) => e === all[i])).toBe(true);
    made.update({ focused: null });
    expect(lines()[0]!.parentElement!.innerHTML).toBe(html);
  });

  test('notes set, a new size and new data amid a highlight are coloured by it', () => {
    const { made, lines, n } = noted([], { theme, marks: marks(), dim: 0.3, focused: 'b' });
    n.set(list);
    const dimmed = lines().map(inkOf);
    expect(dimmed[0]![1]).not.toBe(rgb(NAVY));
    made.update({ width: 420 });
    expect(lines().map(inkOf)).toEqual(dimmed);
    made.update({ marks: marks() });
    expect(lines().map(inkOf)).toEqual(dimmed);
    made.update({ focused: null });
    expect(inkOf(lines()[0]!)).toEqual([rgb('#ffffff'), rgb(NAVY)]);
  });
});

test('the colours of the notes ease with the dim of animate(), and touch no element once it rests', () => {
  easeClock();
  onTestFinished(() => void vi.useRealTimers());
  const { made, lines, chart } = noted([{ x: 2.5, y: 5, text: 'On a' }], {
    marks: [filled('a', 0, 5, NAVY), filled('b', 5, 10, RED)],
    dim: 0.3,
    use: [animate({ duration: 600 })],
  });
  vi.advanceTimersByTime(700);
  const red = () => channelsOf(lines()[0]!.style.webkitTextStrokeColor)[0]!;
  const [full, faint] = [channels(NAVY)[0]!, channelsOf(blend(NAVY, 0.3))[0]!];
  expect(red()).toBe(full);
  made.update({ focused: 'b' });
  vi.advanceTimersByTime(60);
  expect(red()).toBeGreaterThan(full);
  expect(red()).toBeLessThan(faint - 2);
  vi.advanceTimersByTime(1000);
  expect(Math.abs(red() - faint)).toBeLessThanOrEqual(1);
  const seen = new MutationObserver(() => {});
  onTestFinished(() => seen.disconnect());
  seen.observe(lines()[0]!.parentElement!, { attributes: true, childList: true, subtree: true });
  chart.sync();
  vi.advanceTimersByTime(1000);
  expect(seen.takeRecords()).toEqual([]);
  made.update({ focused: null });
  vi.advanceTimersByTime(1000);
  expect(red()).toBe(full);
});

test.each([
  ['the canvas', false],
  ['WebGL', true],
])('a fill on %s that a highlight or a selection draws over another colours the text at once', (_, many) => {
  easeClock();
  onTestFinished(() => void vi.useRealTimers());
  const chart = (dim: number) => {
    const { made, lines } = noted([{ x: 5, y: 5, text: 'On both' }], {
      marks: [filled('a', 0, 10, NAVY, many), filled('b', 0, 10, PALE, many)],
      dim,
      use: [animate({ duration: 600 })],
    });
    vi.advanceTimersByTime(700);
    return { made, ink: () => inkOf(lines()[0]!) };
  };
  const [over, under] = [
    [rgb(light.text), rgb(PALE)],
    [rgb('#ffffff'), rgb(NAVY)],
  ];

  const { made, ink } = chart(0.3);
  expect(ink()).toEqual(over);
  made.update({ focused: 'a' });
  expect(ink()).toEqual(under);
  made.update({ focused: 'b' });
  expect(ink()).toEqual(over);
  made.update({ focused: 'a' });
  made.update({ focused: null });
  expect(ink()).toEqual(over);
  made.update({ focused: 'a' });
  vi.advanceTimersByTime(1000);
  made.update({ focused: null });
  expect(ink()).toEqual(under);
  vi.advanceTimersByTime(1000);
  expect(ink()).toEqual(over);

  const plain = chart(1);
  plain.made.update({ focused: 'a' });
  expect(plain.ink()).toEqual(over);
  plain.made.update({ selected: [{ id: 'a', rows: [0] }] });
  expect(plain.ink()).toEqual(under);
  plain.made.update({ selected: [] });
  expect(plain.ink()).toEqual(over);
});

test('a pointer that moves within what it has lit works out no colour again', () => {
  const { el, chart, lines } = noted([{ x: 2.5, y: 5, text: 'On a' }], {
    marks: [filled('a', 0, 5, NAVY), filled('b', 5, 10, RED)],
    dim: 0.3,
    use: [hoverFocus()],
  });
  const seen = new MutationObserver(() => {});
  onTestFinished(() => seen.disconnect());
  seen.observe(lines()[0]!.parentElement!, { attributes: true, childList: true, subtree: true });
  hover(el, chart.xPx(7), chart.yPx(5));
  expect(seen.takeRecords().length).toBeGreaterThan(0);
  expect(inkOf(lines()[0]!)[0]).toBe(rgb(light.text));
  for (const x of [7.1, 7.5, 8, 8.4]) hover(el, chart.xPx(x), chart.yPx(4));
  expect(seen.takeRecords()).toEqual([]);
});

test('a highlight and a selection keep the focus on the button of a ring and its box open', async () => {
  const { el, made } = noted([SHUT], {
    marks: [filled('a', 0, 5, NAVY), filled('b', 5, 10, RED)],
    dim: 0.3,
  });
  const button = el.querySelector('button')!;
  button.focus();
  const box = tipBox(el);
  for (const change of [
    { focused: 'b' },
    { focused: 'a' },
    { focused: null },
    { selected: [{ id: 'a', rows: [0] }] },
    { selected: [] },
  ]) {
    made.update(change);
    await twoFrames();
    expect(tipOf(el)).toBe(LONG);
    expect(tipBox(el)).toBe(box);
    expect(document.activeElement).toBe(button);
  }
});

test.each([
  ['of the layout of the screen', []],
  ['of a layout of its own', [navigator()]],
])('a PNG %s has the notes as the highlight has them, and none of the hoverColor', async (_, use) => {
  const marks = () => [
    filled('a', 0, 5, NAVY, false, { hoverColor: '#14532d' }),
    filled('b', 5, 10, '#7f1d1d'),
  ];
  const list: NoteOptions[] = [{ x: 2.5, y: 5, text: 'On a' }];
  const of = (more: Partial<Options>, extra: Feature[] = []) =>
    noted(list, { marks: marks(), dim: 0.3, ...more, use: [...use, ...extra] });
  const shot = async (made: Chart) => (await decode(await toBlob(made, { scale: 1 }))).all;
  const focused = of({ focused: 'b' });
  const before = focused.lines()[0]!.parentElement!.innerHTML;
  const picture = await shot(focused.made);
  const near = (p: ArrayLike<number>, color: string) => {
    const c = channels(color);
    let n = 0;
    for (let i = 0; i < p.length; i += 4) if (c.every((v, k) => Math.abs(p[i + k]! - v) < 12)) n++;
    return n;
  };
  expect(near(picture, NAVY)).toBe(0);
  expect(near(await shot(of({}).made), NAVY)).toBeGreaterThan(1000);
  expect(focused.lines()[0]!.parentElement!.innerHTML).toBe(before);

  const hovered = of({ dim: 1 }, [hoverFocus()]);
  hover(hovered.el, hovered.chart.xPx(2.5), hovered.chart.yPx(8));
  expect(inkOf(hovered.lines()[0]!)[1]).toBe(rgb('#14532d'));
  expect(near(await shot(hovered.made), '#14532d')).toBe(0);
  expect(inkOf(hovered.lines()[0]!)[1]).toBe(rgb('#14532d'));
});

test('a variable that changes is read again with the theme, after a copy of the theme that changed nothing', () => {
  const vars = document.body.style;
  onTestFinished(() => ['--fill', '--note'].forEach(k => vars.removeProperty(k)));
  vars.setProperty('--fill', NAVY);
  vars.setProperty('--note', NAVY);
  const { made, lines } = noted(
    [
      { x: 2, y: 5, text: 'in' },
      { x: 8, y: 5, text: 'off', color: 'var(--note)' },
    ],
    { theme: light, marks: [zone({ x1: 0, x2: 5, color: 'var(--fill)', alpha: 1 })] },
  );
  const inks = () => lines().map(inkOf);
  expect(inks()).toEqual([
    [rgb('#ffffff'), rgb(NAVY)],
    [rgb(NAVY), rgb(light.surface)],
  ]);
  made.update({ theme: { ...light } });
  vars.setProperty('--fill', PALE);
  made.update({ theme: light });
  expect(inks()[0]).toEqual([rgb(light.text), rgb(PALE)]);
  made.update({ theme: { ...light } });
  vars.setProperty('--note', RED);
  made.update({ theme: light });
  expect(inks()[1]).toEqual([rgb(RED), rgb(light.surface)]);
});

test.each([
  ['width', { width: '0px' }],
  ['height', { height: '0px' }],
  ['width and height', { width: '0px', height: '0px' }],
] as const)(
  'a variable read again in a chart of no %s, right after another change, reaches the notes once it has its size back',
  async (_, none) => {
    const vars = document.body.style;
    vi.stubGlobal('ResizeObserver', undefined);
    onTestFinished(() => {
      vi.unstubAllGlobals();
      vars.removeProperty('--fill');
    });
    vars.setProperty('--fill', NAVY);
    const el = host();
    const full = { width: '340px', height: '240px' };
    Object.assign(el.style, full);
    const { width: _w, height: _h, ...auto } = FRAME;
    let internals!: Internals;
    const chart = plot(el, {
      ...auto,
      theme: light,
      marks: [zone({ x1: 0, x2: 10, color: 'var(--fill)', alpha: 1 })],
      use: [
        notes([{ x: 5, y: 5, text: 'Peak' }]),
        given => {
          internals = given;
          return { destroy() {} };
        },
      ],
    });
    const inks = () => linesOf(el).map(inkOf);
    expect(inks()).toEqual([[rgb('#ffffff'), rgb(NAVY)]]);
    chart.update({});
    chart.update({ theme: { ...light } });
    Object.assign(el.style, none);
    vars.setProperty('--fill', PALE);
    chart.update({ theme: light });
    await Promise.resolve();
    Object.assign(el.style, full);
    chart.update({ pointer: { x: 3 } });
    expect(inks()).toEqual([[rgb(light.text), rgb(PALE)]]);
    await Promise.resolve();
    const placed = vi.spyOn(internals, 'xPx');
    chart.update({ pointer: { x: 4 } });
    expect(placed).not.toHaveBeenCalled();
  },
);

test('a chart that draws no marks writes no notes, and writes them with the first it shows', () => {
  const { made, said, n } = noted([{ x: 5, y: 5, text: 'Peak' }]);
  expect(said()).toEqual(['Peak']);
  made.update({ hidden: ['base'] });
  expect(said()).toEqual([]);
  n.set([{ x: 5, y: 5, text: 'Low' }]);
  made.update({ pointer: { x: 3 } });
  expect(said()).toEqual([]);
  made.update({ hidden: [] });
  expect(said()).toEqual(['Low']);
  made.update({ marks: [] });
  expect(said()).toEqual([]);
  made.update({ marks: [BASE] });
  expect(said()).toEqual(['Low']);
  const none = noted([{ x: 5, y: 5, text: 'Peak' }], { marks: [] });
  expect(none.said()).toEqual([]);
  none.made.update({ marks: [BASE] });
  expect(none.said()).toEqual(['Peak']);
});

test.each([
  ['pointer', { pointer: { x: 3 } }],
  ['focus', { focused: 'base' }],
] as const)('a resize first measured by an update of the %s moves the notes with it', (_, partial) => {
  const el = host();
  el.style.cssText = 'width:340px;height:240px';
  const { width: _w, height: _h, ...auto } = FRAME;
  const chart = plot(el, { ...auto, marks: [BASE], use: [notes([{ x: 5, y: 5, text: 'Peak' }])] });
  const middle = () => {
    const [left, top, width] = boxOf(linesOf(el)[0]!);
    return [left! + width! / 2, top! + HIGH / 2];
  };
  closeTo(middle(), [170, 120]);
  el.style.width = '440px';
  chart.update(partial);
  closeTo(middle(), [220, 120]);
  el.style.height = '340px';
  chart.update(partial);
  closeTo(middle(), [220, 170]);
});

const block = (color: string) => bar({ x1: [0], x2: [10], y: [10], color, label: 'in' });
/** Cells in the colour of --fill, read when they are prepared, as an easy heatmap's ramp of variables is. */
const cells = () => {
  const color = sequential({ stops: ['#000000', '#ffffff'] });
  readOn.set(color, ctx => {
    ctx.fillStyle = 'var(--fill)';
    const fill = ctx.fillStyle;
    return sequential({ stops: [fill, fill] });
  });
  return heatmap({ values: [1], columns: 1, x: [0, 10], y: [0, 10], color });
};
const reread = (c: ReturnType<typeof noted>) => {
  c.made.update({ theme: { ...light } });
  document.body.style.setProperty('--fill', PALE);
  c.made.update({ theme: light });
};
const CHANGES: [string, (c: ReturnType<typeof noted>) => void, (() => Mark)?][] = [
  ['a resize', c => c.made.update({ width: 440 })],
  ['a zoom', c => c.chart.propose({ x: [1, 7] })],
  ['another fill', c => c.made.update({ marks: [block(PALE)] })],
  ['another theme', c => c.made.update({ theme: dark, marks: [BASE] })],
  ['a variable read again with the theme it had', reread],
  ['a ramp of a variable read again with the theme it had', reread, cells],
  [
    'another density',
    () =>
      atDensity(devicePixelRatio * 2, () => {
        for (const f of densities.splice(0)) f();
      }),
  ],
  ['every series hidden', c => c.made.update({ hidden: ['in'] })],
  ['every series hidden by a legend', c => c.chart.hide(['in'])],
  ['no marks', c => c.made.update({ marks: [] })],
];
let densities: (() => void)[] = [];

test.each(
  CHANGES.flatMap(([change, run, mark]) =>
    (['sets the notes', 'updates the pointer'] as const).map(app => [change, app, run, mark] as const),
  ),
)(
  '%s that ends a selection whose listener %s leaves the notes of the new chart',
  (change, app, run, mark) => {
    densities = [];
    document.body.style.setProperty('--fill', NAVY);
    onTestFinished(() => void document.body.style.removeProperty('--fill'));
    vi.spyOn(window, 'matchMedia').mockImplementation(
      () =>
        ({
          addEventListener: (_type: string, f: () => void) => densities.push(f),
          removeEventListener() {},
        }) as unknown as MediaQueryList,
    );
    onTestFinished(() => void vi.restoreAllMocks());
    const list: NoteOptions[] = [{ x: 4, y: 5, text: 'Peak' }];
    const ended = vi.fn();
    const c = noted(list, {
      theme: light,
      marks: [mark?.() ?? block('var(--fill)')],
      use: [
        brush({
          onSelect(range) {
            if (range) return;
            ended();
            if (app === 'sets the notes') c.n.set(list);
            else c.made.update({ pointer: { x: 3 } });
          },
        }),
      ],
    });
    drag(c.el, [60, 60], [120, 60]);
    const htmlOf = (el: HTMLElement) => linesOf(el).map(e => e.outerHTML);
    const was = htmlOf(c.el);
    expect(was).toHaveLength(1);
    run(c);
    expect(ended).toHaveBeenCalledOnce();
    const now = htmlOf(c.el);
    expect(now.length).toBe(c.chart.marks().length ? 1 : 0);
    if (change !== 'another density') expect(now).not.toEqual(was);
    // What a list set afresh writes on the chart as it now stands.
    c.n.set([]);
    c.n.set(list);
    expect(now).toEqual(htmlOf(c.el));
  },
);

test('without notes a chart gets no element and is asked for no layout', () => {
  let chart!: Internals;
  const asked = vi.fn();
  const n = notes();
  const { el, made } = internalsOf({
    ...FRAME,
    marks: [BASE],
    use: [
      c => {
        const laid = c.laid.bind(c);
        c.laid = () => (asked(), laid());
        return { destroy() {} };
      },
      n,
      grab(c => (chart = c)),
    ],
  });
  const bare = internalsOf({ ...FRAME, marks: [BASE] }).el.firstElementChild!.childElementCount;
  chart.propose({ x: [2, 5] });
  made.update({ width: 300 });
  expect(asked).not.toHaveBeenCalled();
  expect(el.firstElementChild!.childElementCount).toBe(bare);
  n.set([{ x: 3, y: 5, text: 'a' }]);
  expect(el.firstElementChild!.childElementCount).toBe(bare + 1);
  n.set([]);
  expect(el.firstElementChild!.childElementCount).toBe(bare);
});

test('set() writes on every chart that has the notes, and keeps a list the app changes later as it was', () => {
  const n = notes([{ x: 5, y: 5, text: 'one' }]);
  const [a, b] = [0, 1].map(() => internalsOf({ ...FRAME, marks: [BASE], use: [n] }));
  const own: NoteOptions = { x: 5, y: 5, text: 'two' };
  n.set([own]);
  own.text = 'three';
  a!.made.update({ width: 400 });
  expect([said(a!.el), said(b!.el)]).toEqual([['two'], ['two']]);
  n.set([own]);
  expect([said(a!.el), said(b!.el)]).toEqual([['three'], ['three']]);
  a!.made.destroy();
  expect(a!.el.childElementCount).toBe(0);
  n.set([{ x: 5, y: 5, text: 'four' }]);
  expect([said(a!.el), said(b!.el)]).toEqual([[], ['four']]);
});

test('notes set after a tooltip was made stay under it and take no pointer', () => {
  const { lines, n, el } = noted([], {
    use: [tooltip({ mode: 'x', title: String, value: String })],
    marks: [line({ x: [0, 10], y: [5, 5], color: BLUE, label: 'a' })],
  });
  n.set([{ x: 5, y: 8, text: 'Peak' }]);
  const tip = [...el.firstElementChild!.children].find(e => Number(getComputedStyle(e).zIndex) > 0);
  expect(tip).toBeDefined();
  expect(getComputedStyle(lines()[0]!.parentElement!).zIndex).toBe('auto');
  expect(getComputedStyle(lines()[0]!).pointerEvents).toBe('none');
});

test('a note is taken by its values, one read from its class too, and each is read once', () => {
  class Note {
    x = 5;
    y = 5;
    get text() {
      return 'Peak';
    }
  }
  const { n, said, made } = noted([new Note()]);
  expect(said()).toEqual(['Peak']);
  n.set([{ x: 5, y: 5, text: 'Low' }]);
  n.set([new Note()]);
  expect(said()).toEqual(['Peak']);
  made.update({ width: 400 });
  expect(said()).toEqual(['Peak']);
  const text = vi.fn(() => 'once').mockReturnValueOnce('first');
  n.set([
    {
      x: 5,
      y: 5,
      get text() {
        return text();
      },
    },
  ]);
  expect(said()).toEqual(['first']);
  expect(text).toHaveBeenCalledOnce();
});

const fine = { x: 1, y: 1, text: 'a' };
test.each([
  [undefined, 'notes takes a list of notes'],
  [null, 'notes takes a list of notes'],
  [{ 0: fine }, 'notes takes a list of notes'],
  [[fine, null], 'notes[1] takes an object of x, y or y2, and text'],
  [Array(1), 'notes[0] takes an object of x, y or y2, and text'],
  [['Peak'], 'notes[0] takes an object of x, y or y2, and text'],
  [[{ ...fine, dx: 4 }], 'notes[0].dx is not an option'],
  [[{ x: 1, y: 1 }], 'notes[0].text takes a string that is not empty'],
  [[{ ...fine, text: ' \n' }], 'notes[0].text takes a string that is not empty'],
  [[{ ...fine, text: 5 }], 'notes[0].text takes a string that is not empty'],
  [[{ x: 1, text: 'a' }], 'notes[0] takes one of y and y2'],
  [[{ ...fine, y2: 1 }], 'notes[0] takes one of y and y2'],
  [[{ y: 1, text: 'a' }], 'notes[0].x takes a number'],
  [[{ ...fine, x: '2008' }], 'notes[0].x takes a number'],
  [[{ ...fine, y: null }], 'notes[0].y takes a number'],
  [[{ x: 1, y2: '1', text: 'a' }], 'notes[0].y2 takes a number'],
  [[{ ...fine, ring: 1 }], 'notes[0].ring takes true or false'],
  [[{ ...fine, leader: 'yes' }], 'notes[0].leader takes true or false'],
  [[{ ...fine, at: 'middle' }], "notes[0].at takes 'top', 'right', 'bottom' or 'left'"],
  [[{ ...fine, at: 'toString' }], "notes[0].at takes 'top', 'right', 'bottom' or 'left'"],
  [[{ ...fine, color: 0xff }], 'notes[0].color takes a CSS colour'],
] as const)('a list of %j is refused: %s', (list, message) => {
  const wrong = list as never;
  if (list !== undefined) expect(() => notes(wrong)).toThrow(message);
  const { n, lines, made } = noted([fine]);
  const [e] = lines();
  expect(() => n.set(wrong)).toThrow(message);
  expect(lines()).toEqual([e]);
  made.update({ width: 400 });
  expect(lines().map(l => l.textContent)).toEqual(['a']);
});

test('a chart takes one notes()', () => {
  expect(() => plot(host(), { ...FRAME, marks: [], use: [notes(), notes()] })).toThrow(
    'notes: one per chart',
  );
});

const shapesIn = (el: HTMLElement, is: (e: HTMLElement) => boolean) => {
  const all = [...el.querySelectorAll<HTMLElement>('div')].filter(is);
  // The edges are under every ring and leader.
  return { edges: all.slice(0, all.length / 2), own: all.slice(all.length / 2) };
};
const ringsOf = (el: HTMLElement) => shapesIn(el, e => e.style.borderRadius === '50%');
const leadersOf = (el: HTMLElement) => shapesIn(el, e => e.style.transform.startsWith('rotate'));
const ringBox = (e: HTMLElement) =>
  [e.style.left, e.style.top, e.style.width, e.style.height, e.style.borderTopWidth].map(parseFloat);
/** A leader's two ends, through the middle of its thickness, and its thickness. */
const endsOf = (e: HTMLElement) => {
  const [l, t, w, pen] = [e.style.left, e.style.top, e.style.width, e.style.borderTopWidth].map(parseFloat);
  const [x, y] = [l! + w! / 2, t! + (pen! - 1) / 2];
  const a = parseFloat(e.style.transform.slice('rotate('.length));
  const [dx, dy] = [(Math.cos(a) * w!) / 2, (Math.sin(a) * w!) / 2];
  return [x - dx, y - dy, x + dx, y + dy, pen!];
};
/** Which way the text stands from the point at (x, y), and how far off its nearest side or corner is. */
const placeOf = (el: HTMLElement, x: number, y: number, i = 0) => {
  const [l, t, w] = boxOf(linesOf(el)[i]!) as [number, number, number];
  const across = l + w / 2 - x;
  const down = t + HIGH / 2 - y;
  const [dx, dy] = [across, down].map(v => (Math.abs(v) < 0.01 ? 0 : Math.sign(v))) as [number, number];
  const off = Math.hypot(dx && Math.abs(across) - w / 2, dy && Math.abs(down) - HIGH / 2);
  const way = [['', 'top', 'bottom'].at(dy < 0 ? 1 : dy && 2), ['', 'right', 'left'].at(dx < 0 ? 2 : dx)];
  return `${way.filter(Boolean).join(' ')} ${Math.round(off * 100) / 100}`;
};
const PEAK = { x: 5, y: 5, text: 'Peak' };
const [xOf, yOf] = [(px: number) => (px - 20) / 30, (px: number) => 10 - (px - 20) / 20];

test.each([
  [undefined, 0, -1, 'center'],
  ['top', 0, -1, 'center'],
  ['right', 1, 0, 'left'],
  ['bottom', 0, 1, 'center'],
  ['left', -1, 0, 'right'],
] as const)('a ring at %s has its text 4 px off, and a leader 24', (at, dx, dy, align) => {
  const { el, lines, n } = noted([{ ...PEAK, at, ring: true }]);
  const w = widthOf(el, 'Peak');
  const box = (off: number) => [
    170 + dx * off + ((dx - 1) * w) / 2,
    120 + dy * off + ((dy - 1) * HIGH) / 2,
    w,
  ];
  closeTo(boxOf(lines()[0]!), box(10));
  expect(lines()[0]!.style.textAlign).toBe(align);
  const { edges, own } = ringsOf(el);
  expect(own.map(ringBox)).toEqual([[164, 114, 12, 12, 1.5]]);
  expect(edges.map(ringBox)).toEqual([[163, 113, 14, 14, 3.5]]);
  expect(leadersOf(el).own).toEqual([]);
  for (const ring of [true, false]) {
    n.set([{ ...PEAK, at, ring, leader: true }]);
    closeTo(boxOf(lines()[0]!), box(30));
    const start = ring ? 6 : 0;
    const ends = [170 + dx * start, 120 + dy * start, 170 + dx * 30, 120 + dy * 30];
    const drawn = leadersOf(el);
    expect([drawn.own.length, drawn.edges.length]).toEqual([1, 1]);
    closeTo(endsOf(drawn.own[0]!), [...ends, 1]);
    closeTo(endsOf(drawn.edges[0]!), [...ends, 3]);
    expect(ringsOf(el).own).toHaveLength(ring ? 1 : 0);
  }
});

test.each([
  ['the top edge', 5, 10, 'bottom 10', 'bottom 30'],
  ['the right edge', 10, 5, 'left 10', 'left 30'],
  ['the bottom edge', 5, 0, 'top 10', 'top 30'],
  ['the left edge', 0, 5, 'right 10', 'right 30'],
  ['the top left corner', 0, 10, undefined, 'bottom right 30'],
  ['the top right corner', 10, 10, undefined, 'bottom left 30'],
  ['the bottom right corner', 10, 0, undefined, 'top left 30'],
  ['the bottom left corner', 0, 0, undefined, 'top right 30'],
] as const)('on %s of the plot a text stands inside it, or its ring alone', (_, x, y, near, far) => {
  const { el, said, n, chart } = noted([{ x, y, text: 'Peak', ring: true }], {
    marks: [zone({ x1: 0, x2: 10, color: PALE })],
  });
  const [px, py] = [chart.xPx(x), chart.yPx(y)];
  if (near) expect(placeOf(el, px, py)).toBe(near);
  else expect(said()).toEqual([]);
  expect(ringsOf(el).own.map(ringBox)).toEqual([[px - 6, py - 6, 12, 12, 1.5]]);
  n.set([{ x, y, text: 'Peak', leader: true }]);
  expect(placeOf(el, px, py)).toBe(far);
  const [x1, y1, x2, y2] = endsOf(leadersOf(el).own[0]!) as [number, number, number, number];
  closeTo([x1, y1, Math.hypot(x2 - x1, y2 - y1)], [px, py, 30]);
});

test('a text that a pixel is short of takes the next place, and one at the side asked for the first', () => {
  const { el, n } = noted([{ x: 5, y: yOf(46), text: 'Peak', ring: true }]);
  const at = (note: NoteOptions, px: number, py: number) => (n.set([note]), placeOf(el, px, py));
  expect(placeOf(el, 170, 46)).toBe('top 10');
  const ring = { text: 'Peak', ring: true };
  expect(at({ ...ring, x: 5, y: yOf(45) }, 170, 45)).toBe('right 10');
  const w = widthOf(el, 'Peak');
  expect(at({ ...ring, x: xOf(310 - w), y: yOf(45) }, 310 - w, 45)).toBe('right 10');
  expect(at({ ...ring, x: xOf(311 - w), y: yOf(45) }, 311 - w, 45)).toBe('left 10');
  expect(at({ ...ring, x: 5, y: yOf(45), at: 'top' }, 170, 45)).toBe('right 10');
  expect(at({ ...ring, x: 5, y: 5, at: 'left' }, 170, 120)).toBe('left 10');
});

/** The ways of a leader's text, in the order they are tried. */
const ORDER = ['top', 'right', 'left', 'bottom', 'top right', 'top left', 'bottom right', 'bottom left'];
/** The middles of the texts `off` px from PEAK, in the order they are tried. */
const spots = (off: number) => {
  const w = measured(getComputedStyle(document.body).fontFamily, 'Peak');
  const d = off / Math.SQRT2;
  const [side, up] = [off + w / 2, off + HIGH / 2];
  return [
    [0, -up],
    [side, 0],
    [-side, 0],
    [0, up],
    ...[-1, 1].flatMap(dy => [1, -1].map(dx => [dx * (d + w / 2), dy * (d + HIGH / 2)])),
  ].map(([dx, dy]) => ({ x: 170 + dx!, y: 120 + dy!, text: 'i' }));
};

test('with every side taken a leader goes to a corner, then further off, and then gives way to a ring', () => {
  const [near, far] = [spots(30), spots(54)];
  const { el, made, said } = noted([{ ...PEAK, leader: true }], { marks: [labelled(near.slice(0, 4))] });
  const place = () => placeOf(el, 170, 120);
  expect(place()).toBe('top right 30');
  const tries: [ReturnType<typeof spots>, string][] = [
    [near.slice(0, 5), 'top left 30'],
    [near.slice(0, 6), 'bottom right 30'],
    [near.slice(0, 7), 'bottom left 30'],
    [near, 'top 54'],
    [[...near, far[0]!], 'right 54'],
    [[...near, ...far.slice(0, 7)], 'bottom left 54'],
  ];
  for (const [labels, want] of tries) {
    made.update({ marks: [labelled(labels)] });
    expect(place()).toBe(want);
  }
  made.update({ marks: [labelled([...near, ...far])] });
  expect(said()).toEqual([]);
  expect(leadersOf(el).own).toEqual([]);
  expect(ringsOf(el).own.map(ringBox)).toEqual([[164, 114, 12, 12, 1.5]]);
  expect(ringsOf(el).edges.map(ringBox)).toEqual([[163, 113, 14, 14, 3.5]]);
});

test("a rule's text over the point sends the text of the note to another side", () => {
  const goal = rule({ y: 6, color: RED, text: { value: 'a long goal', align: 'center' } });
  const { el, made } = noted([{ x: 5, y: 5.6, text: 'Peak', ring: true }], { marks: [goal] });
  expect(placeOf(el, 170, 108)).not.toMatch('top');
  made.update({ marks: [BASE] });
  made.update({ marks: [goal] });
  const [l, t, w] = boxOf(linesOf(el)[0]!) as [number, number, number];
  const text = [...el.querySelectorAll('div')].find(
    e => e.textContent === 'a long goal' && !e.children.length,
  )!;
  const [gl, gt, gw] = boxOf(text) as [number, number, number];
  expect(l < gl + gw && gl < l + w && t < gt + HIGH && gt < t + HIGH).toBe(false);
});

test('notes on one point take its sides in list order, and the last of five is its ring', () => {
  const five = ['a', 'b', 'c', 'd', 'e'].map(text => ({ ...PEAK, text, ring: true }));
  const { el, said } = noted(five);
  expect(said()).toEqual(['a', 'b', 'c', 'd']);
  expect([0, 1, 2, 3].map(i => placeOf(el, 170, 120, i))).toEqual([
    'top 10',
    'right 10',
    'left 10',
    'bottom 10',
  ]);
  expect(ringsOf(el).own).toHaveLength(5);
});

test.each([{ ring: true }, { leader: true }])('the point of a later note with %j is kept clear of', shape => {
  // Its ring reaches from 93 px down to 107, over the text at the top of the first, and past it at 87.
  const later = (py: number): NoteOptions => ({ x: 5, y: yOf(py), text: 'b', at: 'right', ...shape });
  const { el, said, n } = noted([{ ...PEAK, ring: true }, later(100)]);
  expect(placeOf(el, 170, 120)).toBe('right 10');
  n.set([{ ...PEAK, ring: true }, later(87)]);
  expect(placeOf(el, 170, 120)).toBe('top 10');
  n.set([{ ...PEAK, ring: true }, later(88)]);
  expect(placeOf(el, 170, 120)).toBe('right 10');
  n.set([{ ...PEAK, text: 'free' }, later(120)]);
  expect(said()).toEqual(['b']);
  n.set([
    { ...PEAK, text: 'free' },
    { ...later(120), x: 11 },
  ]);
  expect(said()).toEqual(['free']);
});

test('a ring leaves with its point, and is on the second axis with it', () => {
  const { el, chart, made, n } = noted([{ x: 2, y: 5, text: 'Peak', ring: true, leader: true }]);
  chart.propose({ x: [4, 8] });
  expect([...ringsOf(el).own, ...leadersOf(el).own]).toEqual([]);
  chart.propose(null);
  n.set([{ x: 5, y2: 75, text: 'Peak', ring: true }]);
  expect(ringsOf(el).own).toEqual([]);
  made.update({ y2: { domain: [0, 100], label: '' } });
  expect(ringBox(ringsOf(el).own[0]!)[1]).toBeCloseTo(70 - 6, 2);
});

test('a ring and a leader are in the text of the theme or in the color given, edged in the surface, whatever is under them', () => {
  const { el, made, n, lines } = noted([{ ...PEAK, ring: true, leader: true }], {
    marks: [zone({ x1: 0, x2: 10, color: NAVY, alpha: 1 })],
  });
  const inks = () =>
    [ringsOf(el), leadersOf(el)].map(s =>
      [s.own[0]!, s.edges[0]!].map(e => getComputedStyle(e).borderTopColor),
    );
  const both = (own: string, edge: string) => [
    [rgb(own), rgb(edge)],
    [rgb(own), rgb(edge)],
  ];
  expect(inks()).toEqual(both(light.text, light.surface));
  expect(inkOf(lines()[0]!)).toEqual([rgb('#ffffff'), rgb(NAVY)]);
  made.update({ theme: dark });
  expect(inks()).toEqual(both(dark.text, dark.surface));
  n.set([{ ...PEAK, ring: true, leader: true, color: NAVY }]);
  expect(inks()).toEqual(both(NAVY, dark.surface));
  expect(inkOf(lines()[0]!)[0]).toBe(rgb('#ffffff'));
  n.set([{ ...PEAK, ring: true, leader: true, color: 'nope' }]);
  expect(inks()).toEqual(both(dark.text, dark.surface));
});

/** A note whose point is at the top of the plot, so its text stands under it, and the axis that has it in the middle. */
const HIGHEST: NoteOptions = { x: 5, y: 10, text: 'Peak', ring: true };
const TALLER = { y: { domain: [0, 20], label: '' } } satisfies Partial<Options>;

test('a text keeps its side as data and size change, and a list set afresh does not', async () => {
  const { el, made, n } = noted([HIGHEST]);
  expect(placeOf(el, 170, 20)).toBe('bottom 10');
  await Promise.resolve();
  made.update(TALLER);
  expect(placeOf(el, 170, 120)).toBe('bottom 10');
  await Promise.resolve();
  made.update({ width: 440, marks: [line({ x: [0, 10], y: [1, 1], color: RED })] });
  expect(placeOf(el, 220, 120)).toBe('bottom 10');
  n.set([HIGHEST]);
  expect(placeOf(el, 220, 120)).toBe('top 10');
});

test.each(ORDER)(
  'a leader to the %s keeps its place, then its side at the other distance, both ways, and then starts over',
  async way => {
    const [near, far] = [spots(30), spots(54)];
    const i = ORDER.indexOf(way);
    const { el, made } = noted([{ ...PEAK, leader: true }], {
      marks: [labelled(near.filter((_, k) => k !== i))],
    });
    const place = () => placeOf(el, 170, 120);
    expect(place()).toBe(`${way} 30`);
    const steps: [ReturnType<typeof spots>, string][] = [
      [[], `${way} 30`],
      [[near[i]!], `${way} 54`],
      [[], `${way} 54`],
      [[far[i]!], `${way} 30`],
      [[near[i]!, far[i]!], way === 'top' ? 'right 30' : 'top 30'],
    ];
    for (const [labels, want] of steps) {
      await Promise.resolve();
      made.update({ marks: [labelled(labels)] });
      expect(place()).toBe(want);
    }
  },
);

test('a text keeps its side before the one asked for, which a note that has stood nowhere takes', async () => {
  const [near, far] = [spots(30), spots(54)];
  const note: NoteOptions = { ...PEAK, at: 'bottom', leader: true };
  const { el, made, n } = noted([note], { marks: [labelled([near[3]!])] });
  const place = () => placeOf(el, 170, 120);
  expect(place()).toBe('top 30');
  await Promise.resolve();
  made.update({ marks: [labelled([near[0]!])] });
  expect(place()).toBe('top 54');
  await Promise.resolve();
  made.update({ marks: [labelled([near[0]!, far[0]!])] });
  expect(place()).toBe('bottom 30');
  made.update({ marks: [BASE] });
  expect(place()).toBe('top 54');
  n.set([note]);
  expect(place()).toBe('bottom 30');
});

test('a list set again after none, in the same task or later, has kept no side', async () => {
  const { el, made, n } = noted([HIGHEST]);
  n.set([]);
  await Promise.resolve();
  made.update(TALLER);
  n.set([HIGHEST]);
  expect(placeOf(el, 170, 120)).toBe('top 10');
  await Promise.resolve();
  n.set([]);
  n.set([{ ...HIGHEST, at: 'left' }]);
  expect(placeOf(el, 170, 120)).toBe('left 10');
});

test.each([
  ['its point left the window', { x: { domain: [6, 10], label: '' } }],
  ['its text had no room', { width: 60 }],
  ['no marks were drawn', { hidden: ['base'] }],
] as const)('a text forgets its side once %s', async (_, partial) => {
  const { el, made, said } = noted([HIGHEST]);
  await Promise.resolve();
  made.update(partial as Partial<Options>);
  expect(said()).toEqual([]);
  await Promise.resolve();
  made.update({ ...FRAME, ...TALLER, hidden: [] });
  expect(placeOf(el, 170, 120)).toBe('top 10');
});

describe.each(['before', 'after'] as const)('with a listener %s the notes in use', order => {
  const listened = (list: NoteOptions[], app: (c: { n: ReturnType<typeof notes>; made: Chart }) => void) => {
    const n = notes(list);
    let made!: Chart;
    const listener = brush({
      onSelect(range) {
        if (!range) app({ n, made });
      },
    });
    const c = internalsOf({
      ...FRAME,
      marks: [BASE],
      use: order === 'before' ? [listener, n] : [n, listener],
    });
    made = c.made;
    drag(c.el, [60, 160], [120, 160]);
    return { ...c, n };
  };

  test('a list set amid a change stands by the layout after it', async () => {
    const { el, made } = listened([HIGHEST], ({ n }) => n.set([HIGHEST]));
    await Promise.resolve();
    made.update(TALLER);
    expect(placeOf(el, 170, 120)).toBe('top 10');
    await Promise.resolve();
    made.update({ width: 440 });
    expect(placeOf(el, 220, 120)).toBe('top 10');
  });

  test('a list set and an update amid a change stand by the layout after both', async () => {
    const { el, made } = listened([HIGHEST], c => {
      c.n.set([HIGHEST]);
      c.made.update({ width: 440 });
    });
    await Promise.resolve();
    made.update(TALLER);
    expect(placeOf(el, 170, 120)).toBe('top 10');
  });

  test('a list set amid a change to no size stands by the layout it comes back with', async () => {
    const { el, made } = listened([HIGHEST], ({ n }) => n.set([HIGHEST]));
    await Promise.resolve();
    made.update({ width: 0, height: 0 });
    await Promise.resolve();
    made.update({ ...FRAME, ...TALLER });
    expect(placeOf(el, 170, 120)).toBe('top 10');
  });

  test('a list set amid a new density stands by the layout after it', async () => {
    const changes: (() => void)[] = [];
    vi.spyOn(window, 'matchMedia').mockImplementation(
      () =>
        ({
          addEventListener: (_type: string, f: () => void) => changes.push(f),
          removeEventListener() {},
        }) as unknown as MediaQueryList,
    );
    onTestFinished(() => void vi.restoreAllMocks());
    const seen: string[] = [];
    // At twice the density the chart's pixels are halved until it is laid out again: 70 px down is 35, too near the top.
    const c = listened([{ x: 5, y: 7.5, text: 'Peak', ring: true }], ({ n }) => {
      n.set([{ x: 5, y: 7.5, text: 'Peak', ring: true }]);
      seen.push(placeOf(c.el, 85, 35));
    });
    expect(placeOf(c.el, 170, 70)).toBe('top 10');
    await Promise.resolve();
    atDensity(devicePixelRatio * 2, () => {
      for (const f of changes.splice(0)) f();
    });
    expect(seen).toEqual(['right 10']);
    expect(placeOf(c.el, 170, 70)).toBe('top 10');
    await Promise.resolve();
    c.made.update({ width: 440 });
    expect(placeOf(c.el, 220, 70)).toBe('top 10');
  });

  test('an update amid a change that undoes it moves no text to another side', async () => {
    const seen: string[] = [];
    const c = listened([{ ...PEAK, ring: true }], ({ made }) => {
      made.update({ y: { domain: [0, 5], label: '' } });
      seen.push(placeOf(c.el, 170, 20));
    });
    await Promise.resolve();
    c.made.update({ width: 440 });
    expect(seen).toEqual(['bottom 10']);
    expect(placeOf(c.el, 220, 120)).toBe('top 10');
  });

  test('a button that goes and comes back within one change keeps the focus, and never gives it to the plot', async () => {
    const seen: number[] = [];
    const c = listened([SHUT], ({ made }) => {
      made.update({ x: { domain: [6, 10], label: '' } });
      seen.push(ringsOf(c.el).own.length);
      made.update({ x: FRAME.x });
    });
    const [button] = buttonsOf(c.el);
    button!.focus();
    expect(tipOf(c.el)).toBe(LONG);
    const moved = vi.fn();
    button!.addEventListener('blur', moved);
    c.made.update({ width: 440 });
    expect(seen).toEqual([0]);
    await Promise.resolve();
    expect(tipOf(c.el)).toBe(LONG);
    expect(buttonsOf(c.el)).toEqual([button]);
    expect(document.activeElement).toBe(button);
    expect(moved).not.toHaveBeenCalled();
    expect(button!.style.left).toBe('208px');
  });

  test('a list set amid a change, with no such note, takes the button and gives the focus to the plot', async () => {
    const c = listened([SHUT], ({ n }) => n.set([PEAK]));
    buttonsOf(c.el)[0]!.focus();
    c.made.update({ width: 440 });
    await Promise.resolve();
    expect(buttonsOf(c.el)).toEqual([]);
    expect(document.activeElement).toBe(c.el.firstElementChild);
  });
});

/** A word wider than the plot, so its note has room on no side. */
const LONG = 'Peak2008'.repeat(12);
const SHUT: NoteOptions = { x: 5, y: 5, text: LONG, ring: true };
const TALL: NoteOptions = {
  ...SHUT,
  text: Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join('\n'),
};
const buttonsOf = (el: HTMLElement) => [...el.querySelectorAll('button')];
const tipBox = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('[aria-hidden=true]')].find(e => e.style.zIndex === '100');
/** The text a ring shows, or undefined while it shows none. */
const tipOf = (el: HTMLElement) => {
  const box = tipBox(el);
  return box && box.style.display !== 'none' ? box.textContent : undefined;
};
const rootOf = (el: HTMLElement) => el.firstElementChild as HTMLElement;
/** Sends the page real input at a pixel of the chart, as a mouse or a finger gives it. */
const send = (
  el: HTMLElement,
  method: 'Mouse' | 'Touch',
  type: string,
  x: number,
  y: number,
  buttons = 0,
) => {
  const [box, frame] = [rootOf(el).getBoundingClientRect(), window.frameElement!.getBoundingClientRect()];
  const k = frame.width / innerWidth;
  const point = { x: frame.left + (box.left + x) * k, y: frame.top + (box.top + y) * k };
  const devtools = cdp() as unknown as { send(method: string, params: object): Promise<unknown> };
  return devtools.send(`Input.dispatch${method}Event`, {
    type,
    ...(method === 'Touch'
      ? { touchPoints: type === 'touchEnd' ? [] : [point] }
      : type === 'mouseMoved'
        ? { ...point, buttons, button: buttons ? 'left' : 'none' }
        : { ...point, button: 'left', clickCount: 1 }),
  });
};
const mouse = (el: HTMLElement, x: number, y: number, buttons = 0) =>
  send(el, 'Mouse', 'mouseMoved', x, y, buttons);
/** Presses the mouse at one pixel of the chart and lets it go at another. */
const mouseDrag = async (el: HTMLElement, [x0, y0]: number[], [x1, y1]: number[]) => {
  await mouse(el, x0!, y0!);
  await send(el, 'Mouse', 'mousePressed', x0!, y0!);
  for (const k of [0.5, 1]) await mouse(el, x0! + (x1! - x0!) * k, y0! + (y1! - y0!) * k, 1);
  await send(el, 'Mouse', 'mouseReleased', x1!, y1!);
};
const mouseClick = (el: HTMLElement, x: number, y: number) => mouseDrag(el, [x, y], [x, y]);
// The release does not wait for the answer to the press: on a page that stalls it would come as that of a long press.
const fingerTap = (el: HTMLElement, x: number, y: number) =>
  Promise.all([send(el, 'Touch', 'touchStart', x, y), send(el, 'Touch', 'touchEnd', x, y)]);
const devtools = (method: string, params: object) =>
  (cdp() as unknown as { send(method: string, params: object): Promise<unknown> }).send(method, params);
const pagePoint = (el: HTMLElement, x: number, y: number) => {
  const [box, frame] = [rootOf(el).getBoundingClientRect(), window.frameElement!.getBoundingClientRect()];
  const k = frame.width / innerWidth;
  return { x: frame.left + (box.left + x) * k, y: frame.top + (box.top + y) * k };
};
/** Counts the listeners the document has from now on; to remove one it does not have changes nothing. */
const listeners = () => {
  const has: [type: string, listener: unknown][] = [];
  const at = (type: string, listener: unknown) => has.findIndex(([t, l]) => t === type && l === listener);
  const add = document.addEventListener.bind(document);
  const remove = document.removeEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (...args: Parameters<typeof document.addEventListener>) => {
      if (at(args[0], args[1]) < 0) has.push([args[0], args[1]]);
      add(...args);
    },
  );
  vi.spyOn(document, 'removeEventListener').mockImplementation(
    (...args: Parameters<typeof document.removeEventListener>) => {
      const i = at(args[0], args[1]);
      if (i >= 0) has.splice(i, 1);
      remove(...args);
    },
  );
  onTestFinished(() => void vi.restoreAllMocks());
  return () => has.length;
};
const TIP = tooltip({ mode: 'x', title: x => `x=${x.toFixed(1)}`, value: y => y.toFixed(1) });
const chartTip = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('div')].some(
    e => e.style.zIndex === '100' && e.style.display === 'grid' && e.textContent!.includes('x='),
  );

test.each([{ ring: true }, { leader: true }, { ring: true, leader: true }])(
  'the ring of a text with no room is a button of 24 px named by it, with %j',
  shape => {
    const { el, said, n } = noted([{ x: 5, y: 5, text: `${LONG}\nhigh`, ...shape }]);
    expect(said()).toEqual([]);
    expect(ringsOf(el).own.map(ringBox)).toEqual([[164, 114, 12, 12, 1.5]]);
    const [button, ...rest] = buttonsOf(el);
    expect(rest).toEqual([]);
    expect(button!.getAttribute('aria-label')).toBe(`${LONG}\nhigh`);
    expect(button!.type).toBe('button');
    const [b, r] = [button!, rootOf(el)].map(e => e.getBoundingClientRect());
    expect([b!.left - r!.left, b!.top - r!.top, b!.width, b!.height]).toEqual([158, 108, 24, 24]);
    n.set([{ ...PEAK, ...shape }]);
    expect(buttonsOf(el)).toEqual([]);
    expect(ringsOf(el).own.every(e => getComputedStyle(e).pointerEvents === 'none')).toBe(true);
  },
);

test('a free text with no room stays for screen readers alone, until its point leaves or it has room', () => {
  const { el, chart, made, said, n } = noted([
    { x: 5, y: 5, text: LONG },
    { x: 1, y: 5, text: 'free' },
  ]);
  const heard = () =>
    [...el.querySelectorAll<HTMLElement>('div')].filter(
      e => e.textContent === LONG && e.parentElement!.style.clipPath === 'inset(50%)',
    );
  expect(said()).toEqual(['free']);
  expect(buttonsOf(el)).toEqual([]);
  expect(heard()).toHaveLength(1);
  expect(heard()[0]!.closest('[aria-hidden]')).toBeNull();
  chart.propose({ x: [0, 4] });
  expect(heard()).toEqual([]);
  chart.propose(null);
  expect(heard()).toHaveLength(1);
  made.update({ width: 1400 });
  expect(said()).toEqual([LONG, 'free']);
  expect(heard()).toEqual([]);
  made.update({ width: 340 });
  n.set([]);
  expect(heard()).toEqual([]);
});

test('the mouse on a ring shows its text in place of the tooltip, and off it brings the tooltip back, also after a click', async () => {
  const { el } = noted([SHUT], { use: [TIP] });
  await mouse(el, 100, 120);
  expect([tipOf(el), chartTip(el)]).toEqual([undefined, true]);
  for (const act of [mouse, mouseClick]) {
    await act(el, 170, 120);
    expect([tipOf(el), chartTip(el)]).toEqual([LONG, false]);
    await mouse(el, 100, 120);
    expect([tipOf(el), chartTip(el)]).toEqual([undefined, true]);
  }
});

test('the box is in the surface and the text of the theme, and stays inside the chart', () => {
  const { el, made, n } = noted([SHUT]);
  for (const theme of [light, dark]) {
    made.update({ theme });
    for (const [x, y] of [
      [0, 0],
      [0, 10],
      [10, 0],
      [10, 10],
      [5, 5],
    ] as const) {
      n.set([{ ...SHUT, x, y }]);
      buttonsOf(el)[0]!.click();
      const [b, r] = [tipBox(el)!, rootOf(el)].map(e => e.getBoundingClientRect());
      expect(tipOf(el)).toBe(LONG);
      expect(b!.width).toBeLessThanOrEqual(240);
      expect(b!.left).toBeGreaterThanOrEqual(r!.left);
      expect(b!.top).toBeGreaterThanOrEqual(r!.top);
      expect(b!.right).toBeLessThanOrEqual(r!.right);
      expect(b!.bottom).toBeLessThanOrEqual(r!.bottom);
      const css = getComputedStyle(tipBox(el)!);
      expect([css.color, css.backgroundColor]).toEqual([rgb(theme.text), rgb(theme.surface)]);
    }
  }
});

test('a tap on a ring shows its text, one on another ring that one, and one elsewhere closes it', async () => {
  const clicked = vi.fn();
  const { el } = noted([SHUT, { ...SHUT, x: 2, text: `${LONG}2` }], { use: [onClick(clicked)] });
  await fingerTap(el, 170, 120);
  await expect.poll(() => tipOf(el)).toBe(LONG);
  await fingerTap(el, 80, 120);
  await expect.poll(() => tipOf(el)).toBe(`${LONG}2`);
  expect(clicked).not.toHaveBeenCalled();
  await fingerTap(el, 250, 60);
  await expect.poll(() => tipOf(el)).toBeUndefined();
  await expect.poll(() => clicked.mock.calls.length).toBe(1);
});

test('the keys reach each of two rings in one place, in the order of the list, and Escape closes the text', async () => {
  const two = [SHUT, { ...SHUT, x: 5.3, text: `${LONG}2` }];
  const { el, n } = noted(two);
  n.set(two.toReversed());
  n.set(two);
  const [a, b] = buttonsOf(el);
  expect([a, b].map(e => e!.getAttribute('aria-label'))).toEqual(two.map(k => k.text));
  a!.focus();
  expect(tipOf(el)).toBe(LONG);
  await userEvent.tab();
  expect(document.activeElement).toBe(b);
  expect(tipOf(el)).toBe(`${LONG}2`);
  expect(await keys('{Escape}')).toBe(true);
  expect(tipOf(el)).toBeUndefined();
  expect(document.activeElement).toBe(b);
  expect(await keys('{Escape}')).toBe(false);
  for (const key of ['{Enter}', ' ']) {
    await keys(key);
    expect(tipOf(el)).toBe(`${LONG}2`);
    await keys('{Escape}');
  }
  await keys('{Enter}');
  // A mouse that passes over leaves the text the keys asked for.
  await mouse(el, 179, 120);
  await mouse(el, 100, 60);
  expect(tipOf(el)).toBe(`${LONG}2`);
  b!.blur();
  expect(tipOf(el)).toBeUndefined();
});

test('a button keeps the focus over updates and a list set again in another order, and gives it to the plot once its note goes', async () => {
  const { el, made, n, chart } = noted([SHUT], { use: [a11y({ mode: 'x', title: String, value: String })] });
  const [button] = buttonsOf(el);
  button!.focus();
  made.update({ marks: [line({ x: [0, 10], y: [1, 1], color: RED })] });
  made.update({ width: 300, theme: dark });
  expect(tipOf(el)).toBe(LONG);
  const other = { ...SHUT, x: 2, text: `${LONG}2` };
  for (const list of [[other, SHUT], [SHUT, other], [{ ...SHUT, x: 4 }]]) {
    n.set(list);
    expect(document.activeElement).toBe(button);
    expect(buttonsOf(el).map(e => e.getAttribute('aria-label'))).toEqual(list.map(k => k.text));
  }
  await Promise.resolve();
  expect(document.activeElement).toBe(button);
  for (const [go, back] of [
    [() => n.set([PEAK]), () => n.set([SHUT])],
    [() => n.set([]), () => n.set([SHUT])],
    [() => chart.propose({ x: [6, 10] }), () => chart.propose(null)],
    [() => made.update({ hidden: ['base'], marks: [BASE] }), () => made.update({ hidden: [] })],
    [() => made.update({ width: 1400 }), () => made.update({ width: 340 })],
  ] as const) {
    buttonsOf(el)[0]!.focus();
    go();
    await Promise.resolve();
    expect(buttonsOf(el)).toEqual([]);
    expect(document.activeElement).toBe(groupOf(el));
    back();
    expect(buttonsOf(el)).toHaveLength(1);
  }
});

test('of two notes of one text the button of the second keeps the focus while the first is out of the window', async () => {
  const { el, chart } = noted([{ ...SHUT, x: 1 }, SHUT]);
  const second = buttonsOf(el)[1]!;
  second.focus();
  chart.propose({ x: [3, 9] });
  await Promise.resolve();
  expect(buttonsOf(el)).toEqual([second]);
  expect(document.activeElement).toBe(second);
});

test('of notes of one text each keeps its button by its point and its axis, then by its order in the list', async () => {
  const [a, b] = [
    { ...SHUT, x: 1 },
    { ...SHUT, x: 5 },
  ];
  const start = (focused: number) => {
    const c = noted([a, b], { y2: { domain: [0, 10], label: '' }, margin: FRAME.margin });
    buttonsOf(c.el)[focused]!.focus();
    return { ...c, was: buttonsOf(c.el) };
  };
  const cases: [focused: number, list: NoteOptions[], want: (0 | 1 | undefined)[]][] = [
    [1, [b], [1]],
    [0, [b], [1]],
    [0, [b, a], [1, 0]],
    // Moved, with another that stays.
    [0, [b, { ...a, x: 2 }], [1, 0]],
    [
      1,
      [
        { ...a, x: 2 },
        { ...b, x: 6 },
      ],
      [0, 1],
    ],
    [0, [{ ...a, x: 7 }, a, b], [undefined, 0, 1]],
    [0, [{ x: 1, y2: 5, text: LONG, ring: true }, a], [1, 0]],
  ];
  for (const [focused, list, want] of cases) {
    const { el, n, was } = start(focused);
    n.set(list);
    await Promise.resolve();
    const now = buttonsOf(el);
    expect(now).toHaveLength(want.length);
    for (const [i, k] of want.entries())
      if (k === undefined) expect(was).not.toContain(now[i]);
      else expect(now[i]).toBe(was[k]);
    const kept = want.includes(focused as 0 | 1);
    expect(document.activeElement).toBe(kept ? was[focused] : rootOf(el));
  }
  // The second moves while the first is out of the window.
  const c = start(1);
  c.chart.propose({ x: [3, 9] });
  c.n.set([a, { ...b, x: 6 }]);
  await Promise.resolve();
  expect(document.activeElement).toBe(c.was[1]);
  // Set away and back at once.
  c.n.set([]);
  c.n.set([a, { ...b, x: 6 }]);
  await Promise.resolve();
  expect(buttonsOf(c.el)).toEqual([c.was[1]]);
  expect(document.activeElement).toBe(c.was[1]);
});

test('a box opened within a change stays over each placing after it, and goes along with its ring', () => {
  const { el, made, n } = noted([SHUT]);
  const [button] = buttonsOf(el);
  for (const [width, again] of [
    [350, () => made.update({ pointer: { x: 2 } })],
    [340, () => made.update({ focused: 'base' })],
    [350, () => n.set([SHUT])],
  ] as const) {
    made.update({ width });
    button!.blur();
    button!.focus();
    expect(tipOf(el)).toBe(LONG);
    again();
    expect(tipOf(el)).toBe(LONG);
    expect(document.activeElement).toBe(button);
  }
  const box = tipBox(el);
  const lists: NoteOptions[][] = [
    [{ ...SHUT, x: 4 }],
    [
      { ...SHUT, x: 3 },
      { ...SHUT, x: 8 },
    ],
    [
      { ...SHUT, x: 4 },
      { x: 8, y: 5, text: LONG },
    ],
  ];
  for (const list of lists) {
    const stood = box!.style.transform;
    n.set(list);
    expect(tipOf(el)).toBe(LONG);
    expect(tipBox(el)).toBe(box);
    expect(box!.style.transform).not.toBe(stood);
    expect(document.activeElement).toBe(button);
  }
});

test('a press on the overlay of the app keeps the open box, and one on the plot or outside the chart closes it', async () => {
  const { el, made } = noted([SHUT]);
  const child = made.overlay.appendChild(document.createElement('div'));
  child.style.cssText = 'position:absolute;left:40px;top:180px;width:40px;height:20px;pointer-events:auto';
  const [button] = buttonsOf(el);
  const outside = document.body.appendChild(document.createElement('div'));
  onTestFinished(() => outside.remove());
  for (const close of [
    () => mouseClick(el, 60, 60),
    () => {
      for (const type of ['pointerdown', 'pointerup'])
        outside.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true }));
      return Promise.resolve();
    },
    () => keys('{Escape}'),
  ]) {
    button!.focus();
    await mouseClick(el, 60, 190);
    // The browser takes the focus from the button.
    expect(document.activeElement).not.toBe(button);
    expect(tipOf(el)).toBe(LONG);
    await close();
    expect(tipOf(el)).toBeUndefined();
  }
  await fingerTap(el, 170, 120);
  await expect.poll(() => tipOf(el)).toBe(LONG);
  await fingerTap(el, 60, 190);
  await expect.poll(() => document.activeElement).not.toBe(button);
  expect(tipOf(el)).toBe(LONG);
  // The keys that take the focus on from the button still close it, where no tap holds it.
  await keys('{Escape}');
  button!.focus();
  await mouseClick(el, 60, 190);
  button!.focus();
  await userEvent.tab();
  expect(tipOf(el)).toBeUndefined();
});

describe('a text higher than the chart', () => {
  /** Whether the last line is inside the box, and so on the screen. */
  const atEnd = (el: HTMLElement) => {
    const box = tipBox(el)!;
    const text = box.firstChild as Text;
    const range = document.createRange();
    range.setStart(text, text.data.lastIndexOf('\n') + 1);
    range.setEnd(text, text.data.length);
    const [line, frame] = [range, box].map(e => e.getBoundingClientRect());
    return line!.top >= frame!.top && line!.bottom <= frame!.bottom;
  };
  test('scrolls to its last line with the wheel, the pointer on the box, and closes as the pointer leaves it', async () => {
    const clicked = vi.fn();
    const { el, chart } = noted([TALL], { use: [zoom({ wheel: 'plain' }), onClick(clicked)] });
    await mouse(el, 162, 120);
    expect(tipOf(el)).toBe(TALL.text);
    expect(atEnd(el)).toBe(false);
    for (const y of [100, 40, 200, 120]) {
      await mouse(el, 170, y);
      expect(tipOf(el)).toBe(TALL.text);
    }
    await devtools('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      ...pagePoint(el, 170, 120),
      deltaX: 0,
      deltaY: 2000,
    });
    await expect.poll(() => atEnd(el)).toBe(true);
    expect(chart.view().x).toEqual([0, 10]);
    await mouseClick(el, 170, 60);
    expect(tipOf(el)).toBe(TALL.text);
    expect(atEnd(el)).toBe(true);
    await mouseDrag(el, [170, 60], [170, 60]);
    expect(clicked).not.toHaveBeenCalled();
    await mouse(el, 60, 60);
    expect(tipOf(el)).toBeUndefined();
    await mouse(el, 170, 120);
    expect(atEnd(el)).toBe(false);
    // The ring under the box does not open it again.
    await keys('{Escape}');
    await mouse(el, 171, 120);
    await nextFrame();
    expect(tipOf(el)).toBeUndefined();
  });

  const OTHER: NoteOptions = { ...SHUT, x: 8 };
  const [RING, BODY, NEXT, OFF] = [
    [170, 120],
    [170, 60],
    [260, 120],
    [60, 60],
  ] as const;
  const pressed = (
    el: HTMLElement,
    type: 'mousePressed' | 'mouseReleased',
    [x, y]: readonly [number, number],
  ) => send(el, 'Mouse', type, x, y);

  test('stays while a drag from it is held, and is left where that is released', async () => {
    const clicked = vi.fn();
    const { el } = noted([TALL, OTHER], { use: [onClick(clicked)] });
    for (const [end, shown] of [
      [OFF, undefined],
      [[-5, 60], undefined],
      [[170, 200], TALL.text],
      [NEXT, LONG],
    ] as const) {
      await mouse(el, ...OFF);
      await mouse(el, ...RING);
      await mouse(el, ...BODY);
      await pressed(el, 'mousePressed', BODY);
      for (const [x, y] of [OFF, NEXT, end]) {
        await mouse(el, x, y, 1);
        expect(tipOf(el)).toBe(TALL.text);
      }
      await pressed(el, 'mouseReleased', end);
      await expect.poll(() => tipOf(el)).toBe(shown);
    }
    expect(clicked).not.toHaveBeenCalled();
    await mouse(el, ...OFF);
    expect(tipOf(el)).toBeUndefined();
  });

  test('left amid a drag of its scroll bar, as Safari has it, waits for the release', async () => {
    const { el } = noted([TALL, OTHER]);
    const [button] = buttonsOf(el);
    const { left, top } = rootOf(el).getBoundingClientRect();
    const fire = (on: EventTarget, type: string, [x, y]: readonly [number, number], init = {}) =>
      on.dispatchEvent(new PointerEvent(type, { clientX: left + x, clientY: top + y, ...init }));
    const drag = () => {
      fire(button!, 'pointerenter', RING);
      fire(button!, 'pointermove', RING);
      const held = vi.spyOn(tipBox(el)!, 'hasPointerCapture').mockReturnValue(true);
      fire(tipBox(el)!, 'pointerleave', OFF, { relatedTarget: rootOf(el) });
      expect(tipOf(el)).toBe(TALL.text);
      held.mockRestore();
    };
    for (const [where, shown] of [
      [OFF, undefined],
      [BODY, TALL.text],
      [NEXT, LONG],
    ] as const) {
      drag();
      fire(document.body, 'pointerup', where, { bubbles: true });
      expect(tipOf(el)).toBe(shown);
      await keys('{Escape}');
    }
    // Closed amid the drag, it leaves the release alone.
    drag();
    await keys('{Escape}');
    button!.click();
    fire(document.body, 'pointerup', OFF, { bubbles: true });
    expect(tipOf(el)).toBe(TALL.text);
  });

  test('closes under a drag that began on its ring, which opens no other', async () => {
    const { el } = noted([TALL, OTHER]);
    await mouse(el, ...RING);
    await keys('{Escape}');
    await twoFrames();
    // The press gives the button the focus, which opens the box over it.
    await pressed(el, 'mousePressed', RING);
    await mouse(el, ...BODY, 1);
    expect(tipOf(el)).toBe(TALL.text);
    await mouse(el, ...NEXT, 1);
    expect(tipOf(el)).toBeUndefined();
    await pressed(el, 'mouseReleased', NEXT);
    expect(tipOf(el)).toBeUndefined();
  });

  test.each(['mouse', 'keys'] as const)(
    'gives way to the text of another ring the mouse goes straight to, opened by the %s',
    async by => {
      const { el } = noted([TALL, OTHER]);
      if (by === 'keys') {
        await userEvent.tab();
        buttonsOf(el)[0]!.focus();
      } else await mouse(el, ...RING);
      await mouse(el, ...BODY);
      expect(tipOf(el)).toBe(TALL.text);
      await mouse(el, ...NEXT);
      expect(tipOf(el)).toBe(LONG);
      await mouse(el, ...OFF);
      expect(tipOf(el)).toBeUndefined();
    },
  );

  test('closed by Escape, shows no ring that was under it', async () => {
    const { el } = noted([TALL, { ...OTHER, x: 5.3 }]);
    await mouse(el, 162, 120);
    await mouse(el, 185, 120);
    expect(tipOf(el)).toBe(TALL.text);
    await keys('{Escape}');
    await twoFrames();
    await mouse(el, 184, 120);
    expect(tipOf(el)).toBeUndefined();
  });

  test('opened by the keys, stays after a drag from it is released elsewhere, until Escape', async () => {
    const { el } = noted([TALL]);
    await userEvent.tab();
    buttonsOf(el)[0]!.focus();
    await mouseDrag(el, [...BODY], [...OFF]);
    await twoFrames();
    expect(tipOf(el)).toBe(TALL.text);
    await keys('{Escape}');
    expect(tipOf(el)).toBeUndefined();
  });

  test('opened by a finger, stays as one lifts off outside it, until the next press', async () => {
    const { el } = noted([TALL]);
    await fingerTap(el, ...RING);
    await expect.poll(() => tipOf(el)).toBe(TALL.text);
    await devtools('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pagePoint(el, ...BODY)] });
    await devtools('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pagePoint(el, ...OFF)] });
    await devtools('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await twoFrames();
    expect(tipOf(el)).toBe(TALL.text);
    await fingerTap(el, ...OFF);
    await expect.poll(() => tipOf(el)).toBeUndefined();
  });

  test.each(['set([])', 'set() of another list', 'Escape', 'destroy()'] as const)(
    '%s during a drag from it closes it, and leaves no listener and no hold on the mouse',
    async how => {
      const listening = listeners();
      const { el, made, n } = noted([TALL, OTHER], { use: [TIP] });
      const before = listening();
      const off = pagePoint(el, ...OFF);
      await mouse(el, ...RING);
      await mouse(el, ...BODY);
      await pressed(el, 'mousePressed', BODY);
      await mouse(el, ...OFF, 1);
      expect(tipOf(el)).toBe(TALL.text);
      if (how === 'set([])') n.set([]);
      else if (how === 'Escape') await keys('{Escape}');
      else if (how === 'destroy()') made.destroy();
      else n.set([OTHER]);
      await Promise.resolve();
      expect(tipOf(el)).toBeUndefined();
      await devtools('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        ...off,
        button: 'left',
        clickCount: 1,
      });
      if (how === 'destroy()') {
        expect(listening()).toBe(0);
        return;
      }
      expect(tipOf(el)).toBeUndefined();
      await mouse(el, 100, 120);
      expect(chartTip(el)).toBe(true);
      expect(listening()).toBe(before);
    },
  );

  test('taken away by the app while a press is on its way to it, takes no hold of the mouse', async () => {
    const { el, n } = noted([TALL], { use: [TIP] });
    const failed = vi.fn((e: Event) => e.preventDefault());
    window.addEventListener('error', failed);
    onTestFinished(() => window.removeEventListener('error', failed));
    await mouse(el, ...RING);
    await mouse(el, ...BODY);
    const taken = vi.fn(() => n.set([]));
    el.addEventListener('pointerdown', taken, { capture: true, once: true });
    await mouseClick(el, 170, 60);
    expect(taken).toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
    await mouse(el, 100, 120);
    expect(chartTip(el)).toBe(true);
  });

  test('scrolls to its last line under a finger', async () => {
    const { el } = noted([TALL], { use: [zoom()] });
    await fingerTap(el, 170, 120);
    await expect.poll(() => tipOf(el)).toBe(TALL.text);
    // Not Input.synthesizeScrollGesture: in headless Chromium on Linux a plain div does not scroll by it either.
    for (let i = 0; i < 4; i++) {
      await send(el, 'Touch', 'touchStart', 170, 200);
      for (let y = 190; y >= 40; y -= 10) await send(el, 'Touch', 'touchMove', 170, y);
      await send(el, 'Touch', 'touchEnd', 170, 40);
    }
    await expect.poll(() => atEnd(el)).toBe(true);
    expect(tipOf(el)).toBe(TALL.text);
    await fingerTap(el, 60, 60);
    await expect.poll(() => tipOf(el)).toBeUndefined();
  });

  test('scrolls to its last line with the keys, is no tab stop, and leaves the focus on its button', async () => {
    const { el, n } = noted([TALL, { ...SHUT, x: 8 }]);
    const [button, next] = buttonsOf(el);
    button!.focus();
    const box = tipBox(el)!;
    for (const [key, top] of [
      ['{ArrowDown}', 40],
      ['{ArrowUp}', 0],
      ['{PageDown}', 0.8 * box.clientHeight],
      ['{PageUp}', 0],
      ['{End}', box.scrollHeight - box.clientHeight],
      ['{Home}', 0],
    ] as const) {
      expect(await keys(key), key).toBe(true);
      expect(Math.abs(box.scrollTop - top), key).toBeLessThan(1);
    }
    expect(await keys('{Shift>}{End}{/Shift}')).toBe(false);
    expect(atEnd(el)).toBe(false);
    await keys('{End}');
    expect(atEnd(el)).toBe(true);
    await mouseClick(el, 170, 60);
    expect(document.activeElement).toBe(button);
    expect([tipOf(el), atEnd(el)]).toEqual([TALL.text, true]);
    await userEvent.tab();
    expect(document.activeElement).toBe(next);
    // A text that fits takes neither the pointer nor the keys.
    expect(tipOf(el)).toBe(LONG);
    expect(getComputedStyle(box).pointerEvents).toBe('none');
    expect(await keys('{ArrowDown}')).toBe(false);
    n.set([TALL]);
    buttonsOf(el)[0]!.focus();
    expect(box.scrollTop).toBe(0);
  });

  test('leaves ctrl and the wheel over it to the chart', async () => {
    const { el, chart } = noted([TALL], { use: [zoom()] });
    buttonsOf(el)[0]!.click();
    const { left, top } = rootOf(el).getBoundingClientRect();
    const over = (ctrlKey: boolean) => {
      const init = { bubbles: true, cancelable: true, clientX: left + 170, clientY: top + 60, deltaY: -100 };
      const e = new WheelEvent('wheel', { ...init, ctrlKey });
      tipBox(el)!.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(over(false)).toBe(false);
    expect(over(true)).toBe(true);
    await nextFrame();
    expect(chart.view().x[0]).toBeGreaterThan(0);
  });
});

const sleep = (ms: number) => new Promise(done => setTimeout(done, ms));

/** Half the side of a ring's button. */
const HALF = 12;
const SMALL = {
  width: 220,
  height: 140,
  margin: { left: 20, right: 20, top: 10, bottom: 20 },
  animate: false,
};
const barsOf = (names: string) => ({ data: names.split('').map(c => ({ c, v: 3 })) });
const rowsTo = (last: number, on = last) => ({
  data: Array.from({ length: last }, (_, i) => ({ x: i + 1, v: (i % 2) + 1 })),
  notes: [{ x: on, y: 1.5, text: LONG, ring: true }],
});
const marksTo = (last: number, on = last) => ({
  marks: [line({ x: [1, last], y: [1, 2], color: BLUE })],
  notes: [{ x: on, y: 1.5, text: LONG, ring: true }],
});
const barsWith = (names: string, x: string) => (el: HTMLElement) =>
  barChart(el, { ...SMALL, ...barsOf(names), x: 'c', y: 'v', notes: [{ x, y: 2, text: LONG, ring: true }] });
/** A chart with a ring, an update by which the ring's note has another x and stays near its place, and one that takes it away. */
const MOVED: [
  name: string,
  start: (el: HTMLElement) => { update(props: object): void },
  moved: object,
  gone: object,
][] = [
  ['over a category put in front of a bar chart', barsWith('ABC', 'C'), barsOf('ZABC'), barsOf('ZAB')],
  ['over categories put on both sides of a bar chart', barsWith('ABC', 'B'), barsOf('ZABCD'), barsOf('ZACD')],
  [
    'over a new row of a line chart whose note follows it',
    el => lineChart(el, { ...SMALL, x: 'x', y: 'v', ...rowsTo(4) }),
    rowsTo(5),
    rowsTo(5, 6),
  ],
  [
    'over new marks of mount() whose note follows them',
    el => mount(el, { ...SMALL, ...marksTo(4) }),
    marksTo(5),
    marksTo(5, 6),
  ],
];

describe('an open box over a new layout', () => {
  const OFF = [60, 60] as const;
  const RING = [170, 120] as const;
  const HOW = ['mouse', 'finger', 'keys'] as const;
  const opened = async (
    how: (typeof HOW)[number],
    note: NoteOptions = SHUT,
    options: Partial<Options> = {},
    rest: NoteOptions[] = [],
  ) => {
    const c = noted([note, ...rest], options);
    const [button] = buttonsOf(c.el);
    await mouse(c.el, ...OFF);
    if (how === 'mouse') await mouse(c.el, ...RING);
    else if (how === 'finger') await fingerTap(c.el, ...RING);
    else button!.focus();
    await expect.poll(() => tipOf(c.el)).toBe(note.text);
    return { ...c, button: button!, box: tipBox(c.el)! };
  };
  /** Moves the ring by this many px, as new data on an axis does. */
  const shift = (made: Chart, px: number) =>
    made.update({ x: { domain: [-px / 30, 10 - px / 30], label: '' } });
  const fingers = (el: HTMLElement, type: string, ...at: (readonly [number, number])[]) =>
    devtools('Input.dispatchTouchEvent', {
      type,
      touchPoints: at.map(([x, y], id) => ({ ...pagePoint(el, x, y), id })),
    });

  test.each(HOW)(
    'one opened by the %s keeps its place, its scroll and the focus over live data',
    async how => {
      const { el, made, button, box } = await opened(how, TALL);
      box.scrollTop = 40;
      const focused = document.activeElement;
      for (let i = 1; i <= 8; i++) {
        made.update({ marks: [line({ x: [0, 10], y: [0, i / 10], color: BLUE, label: 'base' })] });
        shift(made, i % 4);
        expect(tipBox(el)).toBe(box);
        expect([tipOf(el), box.scrollTop]).toEqual([TALL.text, 40]);
        expect(button.style.left).toBe(`${158 + (i % 4)}px`);
        await nextFrame();
        expect(tipOf(el)).toBe(TALL.text);
        expect(document.activeElement).toBe(focused);
      }
      expect(buttonsOf(el)).toEqual([button]);
    },
  );

  test.each(HOW)('one opened by the %s goes with its ring, its text and its note', async how => {
    for (const change of [
      c => c.chart.propose({ x: [6, 10] }),
      c => c.made.update({ width: 1400 }),
      c => c.made.update({ marks: [] }),
      c => c.n.set([]),
      c => c.n.set([{ ...SHUT, text: `${LONG}2` }]),
      c => c.n.set([{ ...PEAK, ring: true }]),
    ] as ((c: ReturnType<typeof noted>) => void)[]) {
      const c = await opened(how);
      change(c);
      await Promise.resolve();
      expect(tipOf(c.el)).toBeUndefined();
      c.made.update({ ...FRAME, marks: [BASE] });
      c.chart.propose(null);
      c.n.set([SHUT]);
      await twoFrames();
      expect(tipOf(c.el)).toBeUndefined();
      c.made.destroy();
    }
  });

  test.each(HOW)('one opened by the %s stays over a zoom, a new size, theme and list', async how => {
    const { el, made, chart, n, button, box } = await opened(how);
    for (const change of [
      () => chart.propose({ x: [1, 9] }),
      () => chart.propose({ x: [1.1, 9.1] }),
      () => chart.propose(null),
      () => made.update({ width: 346, height: 236 }),
      () => made.update({ theme: dark }),
      () => n.set([{ ...SHUT, x: 2, text: 'Other' }, { ...SHUT }]),
    ]) {
      change();
      await twoFrames();
      expect(tipOf(el)).toBe(LONG);
      expect(tipBox(el)).toBe(box);
      expect(buttonsOf(el)).toEqual([button]);
      const [b, r] = [box, button].map(e => e.getBoundingClientRect());
      expect(b!.left).toBeLessThan(r!.right);
      expect(b!.right).toBeGreaterThan(r!.left);
    }
    expect(getComputedStyle(box).backgroundColor).toBe(rgb(dark.surface));
  });

  test('a ring that moves from under a still mouse closes the box the mouse alone holds, and back there opens none', async () => {
    const { el, made } = await opened('mouse');
    shift(made, 60);
    await Promise.resolve();
    expect(tipOf(el)).toBeUndefined();
    await twoFrames();
    shift(made, 0);
    await twoFrames();
    await sleep(200);
    expect(tipOf(el)).toBeUndefined();
    await mouse(el, 172, 121);
    expect(tipOf(el)).toBe(LONG);
  });

  test.each(['finger', 'keys'] as const)(
    'a ring opened by the %s moves away from a still mouse with its box, which that no longer holds',
    async how => {
      const { el, made, button } = await opened(how);
      await mouse(el, ...RING);
      shift(made, 60);
      await twoFrames();
      expect(tipOf(el)).toBe(LONG);
      if (how === 'keys') button.blur();
      else await keys('{Escape}');
      expect(tipOf(el)).toBeUndefined();
    },
  );

  test('a mouse on a box that moves away from it holds it no more', async () => {
    const { el, made } = await opened('mouse', TALL);
    await mouse(el, 170, 60);
    shift(made, 3);
    expect(tipOf(el)).toBe(TALL.text);
    shift(made, 110);
    await Promise.resolve();
    expect(tipOf(el)).toBeUndefined();
  });

  test.each(HOW)('one opened by the %s, once closed, is opened by no layout', async how => {
    for (const close of ['Escape', 'tap'] as const) {
      const { el, made, n, button } = await opened(how);
      if (close === 'Escape') await keys('{Escape}');
      else await mouseClick(el, ...OFF);
      expect(tipOf(el)).toBeUndefined();
      if (how === 'keys' && close === 'Escape') expect(document.activeElement).toBe(button);
      for (const act of [() => shift(made, 5), () => shift(made, 0), () => n.set([{ ...SHUT }])]) {
        act();
        await twoFrames();
        expect(tipOf(el)).toBeUndefined();
      }
      made.destroy();
    }
  });

  test('a ring that new data puts under a mouse that closed the box shows nothing', async () => {
    const { el, made } = await opened('keys');
    await mouseClick(el, 110, 120);
    shift(made, -60);
    await twoFrames();
    await sleep(200);
    expect(tipOf(el)).toBeUndefined();
  });

  test.each(['finger', 'keys'] as const)(
    'a pinch, a drag, a long press and a cancelled one elsewhere are no tap for a box opened by the %s',
    async how => {
      const { el, chart } = await opened(how, SHUT, { use: [zoom({ drag: 'pan' })] });
      const still = async () => {
        await twoFrames();
        expect(tipOf(el)).toBe(LONG);
      };
      await fingers(el, 'touchStart', [60, 60]);
      await fingers(el, 'touchStart', [60, 60], [100, 60]);
      await fingers(el, 'touchMove', [50, 60], [110, 60]);
      await fingers(el, 'touchEnd');
      await still();
      await fingers(el, 'touchStart', [60, 60]);
      await fingers(el, 'touchStart', [60, 60], [100, 60]);
      await fingers(el, 'touchEnd');
      await still();
      await fingers(el, 'touchStart', [60, 60]);
      await fingers(el, 'touchCancel');
      await still();
      await fingers(el, 'touchStart', [60, 60]);
      await sleep(600);
      await fingers(el, 'touchEnd');
      await still();
      const { x } = chart.view();
      chart.propose({ x: [2, 8] });
      await mouseDrag(el, [60, 60], [80, 60]);
      expect(chart.view().x).not.toEqual([2, 8]);
      await still();
      chart.propose({ x });
      // Out and back is a drag too.
      await mouse(el, 60, 60);
      await send(el, 'Mouse', 'mousePressed', 60, 60);
      await mouse(el, 80, 60, 1);
      await mouse(el, 60, 60, 1);
      await send(el, 'Mouse', 'mouseReleased', 60, 60);
      await still();
      await send(el, 'Mouse', 'mousePressed', 60, 60);
      await still();
      await send(el, 'Mouse', 'mouseReleased', 60, 60);
      expect(tipOf(el)).toBeUndefined();
    },
  );

  test('a pointer ends the hold of no other, and a press that is over tells nothing of the focus', async () => {
    const NEXT = [260, 120] as const;
    const BODY = [170, 60] as const;
    type Case = Awaited<ReturnType<typeof opened>> & { other: HTMLElement; focusOther: () => void };
    // Sent by hand: Chromium moves its mouse along with a pen, and takes a finger that drags for a scroll.
    const by = (
      pointerType: 'pen' | 'touch',
      el: HTMLElement,
      on: Element,
      type: string,
      [x, y]: readonly [number, number],
      init = {},
    ) => {
      const { left, top } = rootOf(el).getBoundingClientRect();
      const at = { clientX: left + x, clientY: top + y };
      const who = { pointerId: 99, pointerType, isPrimary: true, bubbles: !/enter|leave/.test(type) };
      on.dispatchEvent(new PointerEvent(type, { ...who, ...at, ...init }));
    };
    const dragBy =
      (pointerType: 'pen' | 'touch', to: readonly [number, number]) =>
      ({ el }: Case) => {
        by(pointerType, el, rootOf(el), 'pointerdown', OFF, { buttons: 1 });
        by(pointerType, el, rootOf(el), 'pointermove', to, { buttons: 1 });
        by(pointerType, el, rootOf(el), 'pointerup', to);
      };
    const press = (el: HTMLElement, type: 'mousePressed' | 'mouseReleased', at: readonly [number, number]) =>
      send(el, 'Mouse', type, ...at);
    const pinch = async (el: HTMLElement, from: readonly [number, number] = OFF) => {
      await fingers(el, 'touchStart', from);
      await fingers(el, 'touchStart', from, [100, 60]);
      await fingers(el, 'touchEnd');
    };
    const penOver = ({ el, button, box }: Case) => {
      by('pen', el, button, 'pointerenter', RING);
      by('pen', el, button, 'pointermove', RING);
      by('pen', el, button, 'pointerleave', RING, { relatedTarget: box });
      by('pen', el, box, 'pointerenter', RING);
      by('pen', el, box, 'pointermove', BODY);
      by('pen', el, box, 'pointerleave', OFF, { relatedTarget: rootOf(el) });
    };
    const mouseOver = async ({ el }: Case) => {
      await mouse(el, ...RING);
      await mouse(el, ...BODY);
      await mouse(el, ...OFF);
    };
    const stays: [how: (typeof HOW)[number], what: string, act: (c: Case) => unknown][] = [
      ['mouse', 'pinch elsewhere', c => pinch(c.el)],
      ['mouse', 'pinch with a finger on another ring', c => pinch(c.el, NEXT)],
      ['mouse', 'finger drag elsewhere', dragBy('touch', [120, 60])],
      ['mouse', 'finger drag to another ring', dragBy('touch', NEXT)],
      [
        'mouse',
        'long press',
        async c => {
          await fingers(c.el, 'touchStart', OFF);
          await sleep(600);
          await fingers(c.el, 'touchEnd');
        },
      ],
      [
        'mouse',
        'cancelled finger',
        async c => {
          await fingers(c.el, 'touchStart', OFF);
          await fingers(c.el, 'touchCancel');
        },
      ],
      ['mouse', 'tap on the overlay', c => fingerTap(c.el, 60, 190)],
      ['mouse', 'pen over the ring', penOver],
      ['mouse', 'pen drag elsewhere', dragBy('pen', [120, 60])],
      ['mouse', 'pen drag to another ring', dragBy('pen', NEXT)],
      ['finger', 'pen over the ring', penOver],
      ['finger', 'mouse over the ring', mouseOver],
      ['keys', 'pen over the ring', penOver],
      ['keys', 'mouse over the ring', mouseOver],
    ];
    // Each before the app moves the focus, which alone holds the box.
    const ends: [what: string, act: (c: Case) => unknown][] = [
      [
        'click on the box',
        async c => {
          await mouseClick(c.el, ...BODY);
          await mouse(c.el, ...OFF);
        },
      ],
      ['drag from the box', c => mouseDrag(c.el, [...BODY], [...OFF])],
      ['pinch', c => pinch(c.el)],
      [
        'cancelled finger',
        async c => {
          await fingers(c.el, 'touchStart', OFF);
          await fingers(c.el, 'touchCancel');
        },
      ],
      [
        'press on a ring that ends outside the chart',
        async c => {
          await keys('{Escape}');
          c.button.blur();
          await mouse(c.el, ...NEXT);
          await press(c.el, 'mousePressed', NEXT);
          await mouse(c.el, 20, 400, 1);
          await press(c.el, 'mouseReleased', [20, 400]);
          await expect.poll(() => tipOf(c.el)).toBeUndefined();
          // Clicked with the mouse, it hands on a focus that is not :focus-visible.
          c.other.style.cssText = 'position:fixed;left:0;top:380px;width:60px;height:40px';
          c.other.addEventListener('click', () => c.button.focus());
          await mouseClick(c.el, 20, 400);
        },
      ],
      [
        'tap on the box whose click moves it',
        async c => {
          c.el.addEventListener('click', c.focusOther);
          await fingerTap(c.el, ...BODY);
          await expect.poll(() => document.activeElement).toBe(c.other);
        },
      ],
    ];
    const run = async (how: (typeof HOW)[number], act: (c: Case) => unknown) => {
      const c = await opened(how, TALL, { use: [zoom({ drag: 'pan' })] }, [{ ...SHUT, x: 8 }]);
      const child = c.made.overlay.appendChild(document.createElement('div'));
      child.style.cssText =
        'position:absolute;left:40px;top:180px;width:40px;height:20px;pointer-events:auto';
      const other = document.body.appendChild(document.createElement('button'));
      let focused: string | undefined;
      const focusOther = () => {
        focused ??= tipOf(c.el);
        other.focus();
      };
      await act({ ...c, other, focusOther });
      const acted = tipOf(c.el);
      await twoFrames();
      const rested = tipOf(c.el);
      if (ends.some(([, end]) => end === act)) focusOther();
      else if (how === 'mouse') await mouse(c.el, ...OFF);
      else await keys('{Escape}');
      const left = tipOf(c.el);
      c.made.destroy();
      other.remove();
      return [...(focused ? [focused] : [acted, rested]), left].map(text => text?.slice(0, 6));
    };
    const seen: Record<string, unknown> = {};
    const wanted: Record<string, unknown> = {};
    for (const [how, what, act] of stays) {
      seen[`${how}, ${what}`] = await run(how, act);
      wanted[`${how}, ${what}`] = ['line 1', 'line 1', undefined];
    }
    for (const [what, act] of ends) {
      seen[`focus, ${what}`] = await run('keys', act);
      wanted[`focus, ${what}`] = ['line 1', undefined];
    }
    expect(seen).toEqual(wanted);
  });

  test('what is known of a pointer goes with the ring it is on, also with no leave', async () => {
    const B = { ...SHUT, x: 8, text: `${LONG}2` };
    const AT_B = [260, 120] as const;
    const ways: [how: string, go: (c: ReturnType<typeof noted>, a: HTMLElement) => void][] = [
      ['taken away', c => c.n.set([B])],
      [
        'taken away with the focus',
        (c, a) => {
          a.focus();
          c.n.set([B]);
        },
      ],
      ['moved away and put in again', c => c.n.set([B, { ...SHUT, x: 2 }])],
    ];
    for (const [how, go] of ways) {
      const c = noted([SHUT, B]);
      const [a, b] = buttonsOf(c.el);
      const fire = (
        pointerType: 'pen' | 'touch',
        on: Element,
        type: string,
        [x, y]: readonly [number, number],
        init = {},
      ) => {
        const { left, top } = rootOf(c.el).getBoundingClientRect();
        const who = { pointerId: 99, pointerType, isPrimary: true, bubbles: !/enter|leave/.test(type) };
        on.dispatchEvent(new PointerEvent(type, { ...who, clientX: left + x, clientY: top + y, ...init }));
      };
      fire('pen', a!, 'pointerenter', RING);
      fire('pen', a!, 'pointermove', RING);
      expect(tipOf(c.el), how).toBe(LONG);
      go(c, a!);
      await twoFrames();
      expect(tipOf(c.el), how).toBeUndefined();
      // A browser may give a finger the id of a pointer that is no more.
      fire('touch', b!, 'pointerdown', AT_B, { buttons: 1 });
      fire('touch', b!, 'pointerup', AT_B);
      fire('touch', b!, 'click', AT_B, { detail: 1 });
      expect(tipOf(c.el), how).toBe(B.text);
      shift(c.made, -30);
      await twoFrames();
      expect(tipOf(c.el), how).toBe(B.text);
      await keys('{Escape}');
      shift(c.made, 0);
      fire('pen', b!, 'pointerenter', AT_B);
      fire('pen', b!, 'pointermove', AT_B);
      expect(tipOf(c.el), how).toBe(B.text);
      fire('pen', b!, 'pointerleave', OFF, { relatedTarget: rootOf(c.el) });
      expect(tipOf(c.el), how).toBeUndefined();
      c.made.destroy();
    }
  });

  test('a ring that a pointer was on when it went is not kept', async () => {
    const B = { ...SHUT, x: 8, text: `${LONG}2` };
    const { el, n } = noted([SHUT, B]);
    const gone = new WeakRef(buttonsOf(el)[0]!);
    await mouse(el, ...RING);
    expect(tipOf(el)).toBe(LONG);
    n.set([B]);
    await expect
      .poll(async () => {
        await devtools('HeapProfiler.collectGarbage', {});
        return gone.deref();
      })
      .toBeUndefined();
    expect(buttonsOf(el)).toHaveLength(1);
  });

  test('a mouse that goes straight off a ring put in again under it closes its box, and one still on it does not', async () => {
    const { el, n } = await opened('mouse');
    const first = { ...SHUT, x: 2, text: `${LONG}2` };
    n.set([first, SHUT]);
    await twoFrames();
    expect(tipOf(el)).toBe(LONG);
    await mouse(el, 172, 121);
    expect(tipOf(el)).toBe(LONG);
    n.set([SHUT, first]);
    await mouse(el, ...OFF);
    expect(tipOf(el)).toBeUndefined();
  });

  test('a finger that wobbles taps elsewhere, and one that taps a ring under a mouse at rest holds its box alone', async () => {
    const { el, made } = await opened('mouse');
    await fingerTap(el, ...RING);
    shift(made, 60);
    await twoFrames();
    expect(tipOf(el)).toBe(LONG);
    await Promise.all([
      fingers(el, 'touchStart', [60, 60]),
      fingers(el, 'touchMove', [66, 60]),
      fingers(el, 'touchEnd'),
    ]);
    await expect.poll(() => tipOf(el)).toBeUndefined();
  });

  test('new data amid a drag from the box ends neither, and the release off it closes it', async () => {
    const { el, made, box } = await opened('mouse', TALL);
    await mouse(el, 170, 60);
    await send(el, 'Mouse', 'mousePressed', 170, 60);
    await mouse(el, ...OFF, 1);
    shift(made, 3);
    await twoFrames();
    expect([tipOf(el), box.hasPointerCapture(1)]).toEqual([TALL.text, true]);
    await send(el, 'Mouse', 'mouseReleased', ...OFF);
    await expect.poll(() => tipOf(el)).toBeUndefined();
  });

  test('a finger scrolls the box on while new data comes', async () => {
    const { el, made, box } = await opened('finger', TALL);
    await send(el, 'Touch', 'touchStart', 170, 200);
    for (let y = 190; y >= 60; y -= 10) {
      await send(el, 'Touch', 'touchMove', 170, y);
      shift(made, (y / 10) % 3);
    }
    await send(el, 'Touch', 'touchEnd', 170, 60);
    await expect.poll(() => box.scrollTop).toBeGreaterThan(60);
    expect(tipOf(el)).toBe(TALL.text);
  });

  describe.each(MOVED)('%s', (_, start, moved, gone) => {
    const openedOn = async (how: (typeof HOW)[number]) => {
      const el = host();
      const c = start(el);
      const [button] = buttonsOf(el);
      const [b, r] = [button!, rootOf(el)].map(e => e.getBoundingClientRect());
      const ring = [b!.left - r!.left + HALF, b!.top - r!.top + HALF] as const;
      await mouse(el, 30, 20);
      if (how === 'mouse') await mouse(el, ...ring);
      else if (how === 'finger') await fingerTap(el, ...ring);
      else button!.focus();
      await expect.poll(() => tipOf(el)).toBe(LONG);
      return { el, c, button: button!, box: tipBox(el)! };
    };

    test.each(HOW)('one opened by the %s stays, in the same element', async how => {
      const { el, c, button, box } = await openedOn(how);
      const focused = document.activeElement;
      c.update(moved);
      await Promise.resolve();
      expect(tipOf(el)).toBe(LONG);
      await twoFrames();
      expect(tipOf(el)).toBe(LONG);
      expect(tipBox(el)).toBe(box);
      expect(buttonsOf(el)).toEqual([button]);
      expect(document.activeElement).toBe(focused);
      await keys('{Escape}');
      expect(tipOf(el)).toBeUndefined();
    });

    test.each(HOW)('one opened by the %s closes before the next frame where its ring is gone', async how => {
      const { el, c, button } = await openedOn(how);
      const focused = document.activeElement === button;
      c.update(gone);
      await Promise.resolve();
      expect(tipOf(el)).toBeUndefined();
      expect(buttonsOf(el)).toEqual([]);
      if (focused) expect(rootOf(el).contains(document.activeElement)).toBe(true);
    });
  });

  test('the ring with the focus and the one with the box both wait for the last placing of a change', async () => {
    const other = { ...SHUT, x: 8, text: `${LONG}2` };
    const { el, n } = await opened('keys', SHUT, {}, [other]);
    const was = buttonsOf(el);
    await mouse(el, 260, 120);
    expect(tipOf(el)).toBe(other.text);
    n.set([]);
    n.set([SHUT, other]);
    await twoFrames();
    expect(buttonsOf(el)).toEqual(was);
    expect([tipOf(el), document.activeElement]).toEqual([other.text, was[0]]);
    n.set([]);
    await Promise.resolve();
    expect([tipOf(el), buttonsOf(el), document.activeElement]).toEqual([undefined, [], rootOf(el)]);
  });

  test('a picture leaves it open', async () => {
    const { el, made, box } = await opened('keys', SHUT, { use: [navigator()] });
    await toBlob(made, { scale: 1 });
    expect(tipOf(el)).toBe(LONG);
    expect(tipBox(el)).toBe(box);
  });

  test.each(['closed', 'open', undefined] as const)(
    'with a shadow root %s, a press on the box or the overlay keeps it, and a release is read where it is',
    async mode => {
      const outer = host();
      const el = document.createElement('div');
      if (mode) outer.attachShadow({ mode }).append(el);
      else outer.append(el);
      const made = plot(el, { ...FRAME, marks: [BASE], use: [notes([TALL])] });
      const child = made.overlay.appendChild(document.createElement('div'));
      child.style.cssText =
        'position:absolute;left:40px;top:180px;width:40px;height:20px;pointer-events:auto';
      const shown = () => tipOf(el);
      await fingerTap(el, ...RING);
      await expect.poll(shown).toBe(TALL.text);
      await fingerTap(el, 170, 60);
      await mouseClick(el, 170, 60);
      await mouseClick(el, 60, 190);
      await twoFrames();
      expect(shown()).toBe(TALL.text);
      await mouseClick(el, ...OFF);
      expect(shown()).toBeUndefined();
      await mouse(el, ...RING);
      await mouse(el, 170, 60);
      const drag = async ([x, y]: readonly [number, number]) => {
        await send(el, 'Mouse', 'mousePressed', 170, 60);
        await mouse(el, ...OFF, 1);
        await mouse(el, x, y, 1);
        await send(el, 'Mouse', 'mouseReleased', x, y);
        await twoFrames();
      };
      await drag([170, 100]);
      expect(shown()).toBe(TALL.text);
      await mouse(el, 170, 60);
      await drag(OFF);
      expect(shown()).toBeUndefined();
    },
  );
});

test.each(['click', 'pointermove'] as const)(
  'a %s on its way to a button whose ring the app takes away shows nothing',
  async type => {
    const other = { ...SHUT, x: 8, text: `${LONG}2` };
    for (const [list, focused] of [
      [[], false],
      [[other], false],
      [[], true],
      [[other], true],
    ] as const) {
      const { el, n } = noted([SHUT, other]);
      const [button] = buttonsOf(el);
      if (focused) {
        button!.focus();
        await keys('{Escape}');
      }
      const failed = vi.fn((e: Event) => e.preventDefault());
      window.addEventListener('error', failed);
      onTestFinished(() => window.removeEventListener('error', failed));
      el.addEventListener(type, () => n.set(list), { capture: true, once: true });
      button!.dispatchEvent(new PointerEvent('pointerenter'));
      button!.dispatchEvent(new PointerEvent(type, { bubbles: type === 'click' }));
      expect(tipOf(el)).toBeUndefined();
      await Promise.resolve();
      expect(tipOf(el)).toBeUndefined();
      expect(failed).not.toHaveBeenCalled();
      expect(buttonsOf(el)).toHaveLength(list.length);
      if (!list.length) continue;
      buttonsOf(el)[0]!.click();
      expect(tipOf(el)).toBe(other.text);
    }
  },
);

test('a text that has room again after a resize has no button and no open box', async () => {
  const { el, made, said } = noted([SHUT]);
  await mouse(el, 170, 120);
  expect(tipOf(el)).toBe(LONG);
  made.update({ width: 1400 });
  expect(said()).toEqual([LONG]);
  await Promise.resolve();
  expect(buttonsOf(el)).toEqual([]);
  expect(tipOf(el)).toBeUndefined();
});

test('a chart of no size shows no text of a ring, and has the same button when it comes back', async () => {
  const { el, made } = noted([SHUT]);
  const [button] = buttonsOf(el);
  button!.focus();
  made.update({ width: 0, height: 0 });
  await Promise.resolve();
  expect(tipOf(el)).toBeUndefined();
  button!.click();
  expect(tipOf(el)).toBeUndefined();
  await Promise.resolve();
  made.update({ width: 340, height: 240 });
  expect(buttonsOf(el)).toEqual([button]);
  button!.click();
  expect(tipOf(el)).toBe(LONG);
});

describe.each(['before', 'after'] as const)('with onClick %s the notes in use', order => {
  const clickable = (list: NoteOptions[]) => {
    const clicked = vi.fn();
    const n = notes(list);
    const use = order === 'before' ? [onClick(clicked), n] : [n, onClick(clicked)];
    const c = internalsOf({ ...FRAME, marks: [BASE], use: [zoom(), ...use, TIP] });
    return { ...c, clicked };
  };

  test('a press with one end on a ring is no click, and the next one is', async () => {
    const { el, clicked } = clickable([SHUT]);
    // Two pixels in and out of the button, too near each other to pan.
    const [on, off] = [
      [159, 120],
      [156, 120],
    ];
    for (const [from, to] of [
      [on, off],
      [off, on],
      [on, on],
    ]) {
      await mouseDrag(el, from!, to!);
      expect(clicked).not.toHaveBeenCalled();
      // Nor is the tooltip pinned by it.
      await mouse(el, 60, 60);
      await mouse(el, 170, 120);
      expect(chartTip(el)).toBe(false);
      await mouseClick(el, 60, 60);
      expect(clicked).toHaveBeenCalledTimes(1);
      await mouseClick(el, 60, 60);
      clicked.mockClear();
    }
  });

  test('a double click of such presses does not show the whole axis again', async () => {
    const { el, chart, clicked } = clickable([SHUT]);
    chart.propose({ x: [2.5, 7.5] });
    const send = (on: Element, type: string) =>
      on.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true, clientX: at.x, clientY: at.y }));
    const box = rootOf(el).getBoundingClientRect();
    const at = { x: box.left + 150, y: box.top + 120 };
    for (let i = 0; i < 2; i++) {
      send(buttonsOf(el)[0]!, 'pointerdown');
      send(rootOf(el), 'pointerup');
      send(rootOf(el), 'click');
    }
    send(rootOf(el), 'dblclick');
    await twoFrames();
    expect(chart.view().x).toEqual([2.5, 7.5]);
    const click = (from: Element, to = from) => {
      send(from, 'pointerdown');
      send(to, 'pointerup');
      send(rootOf(el), 'click');
    };
    const [button] = buttonsOf(el);
    clicked.mockClear();
    for (const [first, second] of [
      [() => click(button!, rootOf(el)), () => click(rootOf(el))],
      [() => click(rootOf(el)), () => click(rootOf(el), button)],
      // Let go past the chart, whose click the chart does not hear.
      [() => send(button!, 'pointerdown'), () => click(rootOf(el))],
    ] as const) {
      first();
      second();
      send(rootOf(el), 'dblclick');
      await twoFrames();
      expect(chart.view().x).toEqual([2.5, 7.5]);
      expect(clicked).toHaveBeenCalledTimes(1);
      clicked.mockClear();
    }
    for (let i = 0; i < 2; i++)
      for (const type of ['pointerdown', 'pointerup', 'click']) send(rootOf(el), type);
    send(rootOf(el), 'dblclick');
    await twoFrames();
    expect(chart.view().x).toEqual([0, 10]);
  });
});

test('a press with one end on a ring is no click inside a shadow tree either', () => {
  const clicked = vi.fn();
  const inner = document.createElement('div');
  host().attachShadow({ mode: 'open' }).append(inner);
  plot(inner, { ...FRAME, marks: [BASE], use: [onClick(clicked), notes([SHUT])] });
  const box = rootOf(inner).getBoundingClientRect();
  const init = { bubbles: true, composed: true, clientX: box.left + 156, clientY: box.top + 120 };
  const [button, root] = [buttonsOf(inner)[0]!, rootOf(inner)];
  for (const [from, to, calls] of [
    [button, root, 0],
    [root, button, 0],
    [root, root, 1],
  ] as const) {
    from.dispatchEvent(new PointerEvent('pointerdown', init));
    to.dispatchEvent(new PointerEvent('pointerup', init));
    root.dispatchEvent(new MouseEvent('click', init));
    expect(clicked).toHaveBeenCalledTimes(calls);
  }
});

test('a pan or a brush that begins on a ring does nothing, and one that begins beside it goes on across it and ends on it', async () => {
  const selected = vi.fn();
  const panned = noted([SHUT], { use: [zoom()] });
  panned.chart.propose({ x: [2, 8] });
  await mouseDrag(panned.el, [170, 120], [120, 120]);
  await twoFrames();
  expect(panned.chart.view().x).toEqual([2, 8]);
  await mouseDrag(panned.el, [120, 120], [170, 120]);
  await twoFrames();
  expect(panned.chart.view().x[0]).toBeCloseTo(1, 1);
  const brushed = noted([SHUT], { use: [brush({ onSelect: selected })] });
  await mouseDrag(brushed.el, [170, 120], [120, 120]);
  expect(selected).not.toHaveBeenCalled();
  await mouseDrag(brushed.el, [80, 120], [170, 120]);
  expect(selected).toHaveBeenCalledTimes(1);
  expect(tipOf(brushed.el)).toBeUndefined();
  const { x } = selected.mock.calls[0]![0] as { x: [number, number] };
  expect(x[0]).toBeCloseTo(2, 1);
  expect(x[1]).toBeCloseTo(5, 1);
});

test('a pinned tooltip is let go by a press on a ring', async () => {
  const { el } = noted([SHUT], { use: [TIP] });
  await mouseClick(el, 100, 120);
  await mouse(el, 170, 120);
  expect(chartTip(el)).toBe(true);
  await mouseClick(el, 170, 120);
  expect([tipOf(el), chartTip(el)]).toEqual([LONG, false]);
});

test('ctrl and the wheel zoom the chart over a ring as beside it, and a finger on it joins no pinch', async () => {
  const { el, chart } = noted([SHUT], { use: [zoom()] });
  const over = (x: number, init: WheelEventInit = { ctrlKey: true }) => {
    const box = rootOf(el).getBoundingClientRect();
    const e = new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: box.left + x,
      clientY: box.top + 120,
      deltaY: -100,
      ...init,
    });
    buttonsOf(el)[0]!.dispatchEvent(e);
    return e.defaultPrevented;
  };
  expect(over(170, {})).toBe(false);
  await nextFrame();
  expect(chart.view().x).toEqual([0, 10]);
  expect(over(170)).toBe(true);
  await nextFrame();
  const zoomed = chart.view().x;
  expect(zoomed[1] - zoomed[0]).toBeLessThan(9);
  chart.propose(null);
  expect(wheel(el, 170, 120, -100, { ctrlKey: true }).defaultPrevented).toBe(true);
  await nextFrame();
  expect(chart.view().x).toEqual(zoomed);
  // Past the edge of the plot the button leaves the wheel to the page, as the chart does there.
  expect(over(15)).toBe(false);

  chart.propose(null);
  const finger = (pointerId: number) => ({ pointerType: 'touch', pointerId });
  const box = rootOf(el).getBoundingClientRect();
  buttonsOf(el)[0]!.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      composed: true,
      clientX: box.left + 170,
      clientY: box.top + 120,
      ...finger(1),
    }),
  );
  press(el, 'pointerdown', 100, 120, finger(2));
  press(el, 'pointermove', 40, 120, finger(2));
  await nextFrame();
  expect(chart.view().x).toEqual([0, 10]);
});

test.each(['mouse', 'keys'] as const)(
  'a box opened by the %s stays, as does the focus, over what places no note again',
  async by => {
    const { el, made, chart } = noted([SHUT], {
      marks: [BASE, labelled([{ x: 60, y: 60, text: 'i' }])],
      dim: 0.3,
      use: [TIP],
    });
    const [button] = buttonsOf(el);
    if (by === 'mouse') await mouse(el, 170, 120);
    else button!.focus();
    for (const act of [
      () => made.update({ pointer: { x: 2, y: 0 } }),
      () => made.update({ pointer: undefined }),
      () => made.update({ focused: 'base' }),
      () => made.update({ focused: undefined }),
      () => chart.focus('base'),
      () => chart.focus(null),
      () => chart.sync(),
    ]) {
      act();
      await Promise.resolve();
      expect(tipOf(el)).toBe(LONG);
      expect(buttonsOf(el)).toEqual([button]);
      if (by === 'keys') expect(document.activeElement).toBe(button);
    }
  },
);

test('what stands for the texts is left out of the picture, and goes with its notes and its chart, its listeners too', async () => {
  const all = listeners();
  const { el, made, n } = noted([SHUT]);
  const before = all();
  const listening = () => all() - before;
  const layerOf = () => [...rootOf(el).children].find(e => e.contains(buttonsOf(el)[0]!))!;
  expect(unprinted.has(layerOf())).toBe(true);
  const bare = rootOf(el).childElementCount - 2;
  for (const list of [[], [SHUT], [], [SHUT]]) {
    n.set(list);
    expect(rootOf(el).childElementCount).toBe(list.length ? bare + 2 : bare);
  }
  buttonsOf(el)[0]!.focus();
  expect(listening()).toBe(6);
  await keys('{Escape}');
  expect(listening()).toBe(0);
  buttonsOf(el)[0]!.click();
  expect([tipOf(el), listening()]).toEqual([LONG, 6]);
  made.destroy();
  await Promise.resolve();
  expect(listening()).toBe(0);
  expect(el.childElementCount).toBe(0);
  // The element the chart was in hears its clicks again.
  const clicked = vi.fn();
  el.addEventListener('click', clicked);
  el.click();
  expect(clicked).toHaveBeenCalledTimes(1);
});

test('a leader of the default width is written as before it took one', () => {
  const e = document.createElement('div');
  lead(e, [0.1, 0.2, 30.3, 40.7], RED);
  const long = Math.hypot(30.3 - 0.1, 40.7 - 0.2);
  const was = document.createElement('div');
  was.style.cssText = `position:absolute;left:${(0.1 + 30.3 - long) / 2}px;top:${(0.2 + 40.7) / 2}px;width:${long}px;border-top:1px solid;transform:rotate(${Math.atan2(40.7 - 0.2, 30.3 - 0.1)}rad)`;
  was.style.borderTopColor = RED;
  expect(e.outerHTML).toBe(was.outerHTML);
});
