import { expect, onTestFinished, test, vi } from 'vitest';

import {
  area,
  bar,
  brush,
  dark,
  fonts,
  heatmap,
  light,
  line,
  log,
  notes,
  plot,
  rule,
  sequential,
  tooltip,
  zone,
} from '../src/index.js';
import type { Internals, Mark, NoteOptions, Options } from '../src/index.js';
import { readOn } from '../src/marks/heatmap.js';
import {
  atDensity,
  BLUE,
  grab,
  internalsOf,
  labelled,
  measured,
  NAVY,
  PALE,
  RED,
  rgb,
  wideCentre,
} from './core-support.js';
import { drag, host } from './helpers.js';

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
  expect(inkOf(lines()[0]!)).toEqual([rgb(light.text), rgb(PALE)]);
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

test('a note with a ring or a leader is taken', () => {
  expect(noted([{ ...fine, x: 5, ring: true, leader: false }]).said()).toEqual(['a']);
});
