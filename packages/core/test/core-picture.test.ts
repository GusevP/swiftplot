import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import {
  animate,
  arcs,
  band,
  bare,
  dark,
  gradient,
  bar,
  dots,
  fromTree,
  funnel,
  hoverFocus,
  legend,
  light,
  line,
  notes,
  onLayout as onLayoutOf,
  palette,
  paletteDark,
  plot,
  radar,
  radialBars,
  rule,
  sankey,
  sunburst,
  table,
  ticked,
  time,
  toBlob,
  tooltip,
  treemap,
  whenSettled,
  zone,
  zoom,
} from '../src/index.js';
import type { Axis, BarOptions, ChartRef, Internals, Layout, Mark, Options } from '../src/index.js';
import type { Prepared, Span } from '../src/types.js';
import { fontFrom, textWidth } from '../src/text.js';
import { histogramChart, lineChart, mount, scatterChart } from '../src/charts/index.js';
import '../src/notes.js';
import {
  host,
  uiHost,
  other as framed,
  pixel,
  hover,
  wheel,
  entriesOf,
  nextFrame,
  tipOf,
  decode,
  twoFrames,
  swatchOf,
  tipRow,
  tipBoxOf,
} from './helpers.js';
import {
  BLUE,
  BLUE_PIXEL,
  FIGTREE,
  GREEN,
  NAVY,
  PALE,
  RED,
  RED_PIXEL,
  RULED,
  UI,
  WHITE,
  WHITE_TEXT,
  barLabels,
  blank,
  boxIn,
  channels,
  column,
  fakeClock,
  flat,
  frame,
  imageOf,
  inBox,
  inFamily,
  inky,
  labelled,
  labelsOf,
  leftOf,
  measured,
  moreOf,
  oneBar,
  padded,
  pie,
  pile,
  pixels,
  sameImage,
  settling,
  textLeaves,
  texts,
  twigs,
  unsized,
  varHost,
  wideLabel,
  windowed,
} from './core-support.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});
const flatIn = (y: number, color: string) => line({ x: [0, 10], y: [y, y], curve: 'step', color, width: 4 });

const refTo = (find: () => HTMLElement | null) =>
  ({ [Symbol.for('swiftplot.chart')]: find }) as unknown as ChartRef;

test("toBlob of a wrapper's ref resolves the PNG of the chart live in the element its function returns", async () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [flatIn(0.5, RED)] });
  const ref = refTo(() => el);
  expect((await decode(await toBlob(ref, { scale: 1 }))).at(50, 50)).toEqual(RED_PIXEL);
  chart.destroy();
  await expect(toBlob(ref)).rejects.toThrow(/not registered with this copy/);
});

test('toBlob of a ref whose function returns null, or an element with no chart, rejects by name', async () => {
  await expect(toBlob(refTo(() => null))).rejects.toThrow(/^toBlob: no chart is mounted$/);
  await expect(toBlob(refTo(() => host()))).rejects.toThrow(/not registered with this copy of swiftplot/);
});

test('toBlob rejects when the encoder answers null', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(null));
  const chart = plot(host(), { ...frame, marks: [flat(0.5)] });
  await expect(toBlob(chart)).rejects.toThrow('toBlob: the browser could not encode the PNG');
});

test('toBlob takes its picture in the call: data replaced and the chart destroyed after it do not show', async () => {
  const chart = plot(host(), { ...frame, marks: [flatIn(0.5, RED)] });
  const pending = toBlob(chart, { scale: 1 });
  chart.update({ marks: [flatIn(0.5, BLUE)] });
  chart.destroy();
  expect((await decode(await pending)).at(50, 50)).toEqual(RED_PIXEL);
});

test('a chart moved off WebGL to the canvas exports its new dot and none of the old', async () => {
  const el = host();
  const chart = plot(el, { ...frame, marks: [pile(30_000)] });
  expect(pixel(el, 51, 51, 1)).toEqual(RED_PIXEL);
  chart.update({
    marks: [dots({ x: [2], y: [0.5], r: [3], color: BLUE })],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  expect(png.at(20, 50)).toEqual(BLUE_PIXEL);
  expect(png.at(51, 51)).toEqual(WHITE);
});

test('a chart under a CSS-scaled ancestor exports the same picture as one that is not scaled', async () => {
  const options = {
    width: 200,
    height: 150,
    x: { domain: [0, 10], label: 'x' },
    y: { domain: [0, 1], label: 'y' },
    marks: [pile(30_000), line({ x: [0, 10], y: [0.2, 0.8], color: BLUE, width: 2, label: 'a' })],
    use: [legend()],
  } satisfies Options;
  const plain = plot(host(), options);
  const wrap = host();
  wrap.style.cssText = 'transform:scale(.5);transform-origin:0 0';
  const scaled = plot(wrap.appendChild(document.createElement('div')), options);
  const [a, b] = [
    await decode(await toBlob(plain, { scale: 1 })),
    await decode(await toBlob(scaled, { scale: 1 })),
  ];
  expect(sameImage(b.all, a.all)).toBe(true);
  const red = (png: typeof a) => png.all.some((v, i) => i % 4 === 0 && v === 255 && png.all[i + 1] === 0);
  expect(red(b)).toBe(true);
});

test('a chart in a host of fractional width exports its canvas 1:1', async () => {
  const el = host();
  el.style.cssText = 'width:300.5px;height:100px';
  const chart = plot(el, { ...unsized, marks: [line({ x: [0, 10], y: [0, 1], color: RED, width: 3 })] });
  const png = await decode(await toBlob(chart, { background: 'transparent' }));
  expect(sameImage(png.all, pixels(el))).toBe(true);
});

test('a legend entry cut to an ellipsis puts no ink between it and "+N more"', async () => {
  const el = host();
  const chart = plot(el, {
    ...frame,
    width: 200,
    marks: ['a very long series label indeed', 'b', 'c'].map(label =>
      line({ x: [0, 10], y: [0.5, 0.5], color: RED, label }),
    ),
    use: [legend({ rows: 1 })],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const [entry, more] = [boxIn(el, entriesOf(el)[0]!), boxIn(el, moreOf(el)!)];
  expect(inBox(png, { ...entry, left: entry.left + 20 }).some(inky)).toBe(true);
  expect(inBox(png, { ...more, left: entry.right, right: more.left }).filter(inky)).toEqual([]);
  expect(inBox(png, more).some(inky)).toBe(true);
});

test.each([
  ['a long label', 'x'.repeat(10_000)],
  ['a label of emoji', '😀'.repeat(200)],
  ['a label of emoji after a letter', `a${'😀'.repeat(200)}`],
])(
  'toBlob cuts %s to its ellipsis in few measurements and never inside a surrogate pair',
  async (_, label) => {
    const chart = plot(host(), {
      ...frame,
      width: 200,
      marks: [line({ x: [0, 10], y: [0.5, 0.5], color: RED, label })],
      use: [legend()],
    });
    await nextFrame();
    const measured = vi
      .spyOn(CanvasRenderingContext2D.prototype, 'measureText')
      .mockImplementation(s => ({ width: s.length * 7 }) as TextMetrics);
    const drawn = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText');
    await toBlob(chart, { scale: 1 });
    expect(measured.mock.calls.length).toBeLessThanOrEqual(20);
    const cut = drawn.mock.calls.map(c => c[0]).find(t => t.endsWith('…'))!;
    expect(cut.length).toBeGreaterThan(1);
    expect(label.startsWith(cut.slice(0, -1))).toBe(true);
    expect(() => encodeURIComponent(cut)).not.toThrow();
  },
);

test('toBlob partway through an entrance exports the frame on screen and leaves it there', async () => {
  fakeClock();
  const el = host();
  const chart = plot(el, { ...frame, marks: [flat(0.55)], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(100);
  const canvas = el.querySelector('canvas')!;
  const live = () => canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
  const before = live();
  expect(pixel(el, 10, 45)).toEqual(RED_PIXEL);
  expect(pixel(el, 97, 45)[3]).toBe(0);
  const png = await decode(await toBlob(chart, { scale: 1 }));
  expect(png.at(10, 45)).toEqual(RED_PIXEL);
  expect(png.at(97, 45)).toEqual(WHITE);
  expect(sameImage(live(), before)).toBe(true);
  vi.advanceTimersByTime(700);
  expect(pixel(el, 97, 45)).toEqual(RED_PIXEL);
});

test('toBlob partway through an entrance shows the WebGL layer as uncovered or faded so far', async () => {
  fakeClock();
  const el = host();
  const chart = plot(el, { ...frame, marks: [pile(30_000)], use: [animate({ duration: 600 })] });
  vi.advanceTimersByTime(100);
  const layer = el.querySelectorAll('canvas')[1]!.style;
  const clip = layer.clipPath;
  expect((await decode(await toBlob(chart, { scale: 1 }))).at(51, 51)).toEqual(WHITE);
  expect(layer.clipPath).toBe(clip);
  vi.advanceTimersByTime(700);
  expect((await decode(await toBlob(chart, { scale: 1 }))).at(51, 51)).toEqual(RED_PIXEL);

  const faded = host();
  const fading = plot(faded, {
    ...frame,
    marks: [pile(30_000)],
    use: [animate({ duration: 600, enter: 'fade' })],
  });
  vi.advanceTimersByTime(100);
  const opacity = faded.querySelectorAll('canvas')[1]!.style.opacity;
  const dot = (await decode(await toBlob(fading, { scale: 1 }))).at(51, 51);
  expect(dot[1]).toBeGreaterThan(0);
  expect(dot[1]).toBeLessThan(255);
  expect(faded.querySelectorAll('canvas')[1]!.style.opacity).toBe(opacity);
});
const stillOf = (y: number) => {
  const el = host();
  plot(el, { ...frame, marks: [flat(y)] });
  return imageOf(el);
};
const animated = (el = host()) =>
  plot(el, { ...frame, marks: [flat(0.55)], use: [animate({ duration: 600 })] });

test('whenSettled resolves on the last frame of the entrance and not before, on the picture drawn without animate', async () => {
  fakeClock();
  const el = host();
  const chart = animated(el);
  const final = stillOf(0.55);
  let shown: Uint8ClampedArray | undefined;
  const wait = settling(chart);
  void wait.done.then(() => (shown = imageOf(el)));
  await vi.advanceTimersByTimeAsync(500);
  expect(wait.settled).toBe(false);
  expect(sameImage(imageOf(el), final)).toBe(false);
  await vi.advanceTimersByTimeAsync(200);
  expect(wait.settled).toBe(true);
  expect(sameImage(shown!, final)).toBe(true);
});

test.each([
  [
    'once its entrance has ended',
    () => {
      const chart = animated();
      vi.advanceTimersByTime(700);
      return chart;
    },
  ],
  ['without animate', () => plot(host(), { ...frame, marks: [flat(0.55)] })],
  [
    'with a duration of 0',
    () => plot(host(), { ...frame, marks: [flat(0.55)], use: [animate({ duration: 0 })] }),
  ],
  [
    'under reduced motion',
    () => {
      vi.spyOn(window, 'matchMedia').mockImplementation(
        q => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }) as never,
      );
      return animated();
    },
  ],
  [
    'in a hidden document',
    () => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      onTestFinished(() => void delete (document as { hidden?: boolean }).hidden);
      return animated();
    },
  ],
] as const)('whenSettled resolves at once %s', async (_, make) => {
  fakeClock();
  const wait = settling(make());
  await vi.advanceTimersByTimeAsync(1);
  expect(wait.settled).toBe(true);
});

test('a data update while whenSettled waits on the entrance resolves it on the new data, drawn whole', async () => {
  fakeClock();
  const el = host();
  const chart = animated(el);
  await vi.advanceTimersByTimeAsync(100);
  const wait = settling(chart);
  chart.update({ marks: [flat(0.25)] });
  await wait.done;
  expect(sameImage(imageOf(el), stillOf(0.25))).toBe(true);
});

test.each([
  ['the entrance', () => [flat(0.55)], undefined, {}],
  ['a faded entrance', () => [flat(0.55)], undefined, { enter: 'fade' }],
  ['the entrance of a WebGL layer', () => [pile(30_000)], undefined, {}],
  ['a cross-fade', () => [flat(0.55)], () => [flat(0.25)], {}],
  ['a bar move', () => [column(0.2)], () => [column(0.8)], {}],
] as const)(
  'a document hidden during %s ends it on its last frame, and whenSettled resolves',
  async (_, first, then, options) => {
    fakeClock();
    const el = host();
    const chart = plot(el, { ...frame, marks: first(), use: [animate({ duration: 600, ...options })] });
    if (then) {
      await vi.advanceTimersByTimeAsync(700);
      chart.update({ marks: then() });
    }
    await vi.advanceTimersByTimeAsync(100);
    const still = host();
    plot(still, { ...frame, marks: (then ?? first)() });
    const shown = (e: HTMLElement) => {
      const layer = e.querySelectorAll('canvas')[1]?.style;
      return [imageOf(e).join(), layer?.clipPath, layer?.opacity];
    };
    expect(shown(el)).not.toEqual(shown(still));
    const wait = settling(chart);
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    onTestFinished(() => void delete (document as { hidden?: boolean }).hidden);
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(1);
    expect(wait.settled).toBe(true);
    expect(shown(el)).toEqual(shown(still));
    await vi.advanceTimersByTimeAsync(700);
    expect(shown(el)).toEqual(shown(still));
  },
);

test('whenSettled of an element waits for the last chart left under it, past one with no room and one destroyed, and resolves at once with none', async () => {
  fakeClock();
  const card = host();
  const entering = (duration: number) =>
    plot(card.appendChild(document.createElement('div')).appendChild(document.createElement('div')), {
      ...frame,
      marks: [flat(0.55)],
      use: [animate({ duration })],
    });
  entering(600);
  entering(300);
  plot(card.appendChild(document.createElement('div')), { ...frame, width: 0, marks: [flat(0.5)] });
  const leaving = entering(900);
  const [wait, empty] = [settling(card), settling(host())];
  await vi.advanceTimersByTimeAsync(0);
  expect(empty.settled).toBe(true);
  await vi.advanceTimersByTimeAsync(450);
  expect(wait.settled).toBe(false);
  leaving.destroy();
  await vi.advanceTimersByTimeAsync(50);
  expect(wait.settled).toBe(false);
  await vi.advanceTimersByTimeAsync(200);
  expect(wait.settled).toBe(true);
});

test.each<[string, () => Element]>([
  [
    'an element holding a chart mounted elsewhere as its chart property',
    () => Object.assign(host(), { chart: animated() }),
  ],
  [
    "a card holding another library's chart, over the chart",
    () => {
      const card = Object.assign(host(), { chart: { update() {}, destroy() {} } });
      animated(card.appendChild(document.createElement('div')));
      return card;
    },
  ],
  [
    'a form with controls named chart and children, over the chart',
    () => {
      const form = host().appendChild(document.createElement('form'));
      for (const name of ['chart', 'chart', 'children'])
        form.appendChild(Object.assign(document.createElement('input'), { name }));
      animated(form.appendChild(document.createElement('div')));
      return form;
    },
  ],
])('whenSettled of %s waits for the entrance of that chart', async (_, make) => {
  fakeClock();
  const wait = settling(make());
  await vi.advanceTimersByTimeAsync(500);
  expect(wait.settled).toBe(false);
  await vi.advanceTimersByTimeAsync(200);
  expect(wait.settled).toBe(true);
});

test('whenSettled of an element holding a chart this copy did not make rejects as for that chart', async () => {
  const button = Object.assign(host(), { chart: { update() {}, destroy() {}, overlay: null } });
  await expect(whenSettled(button)).rejects.toThrow(
    /^whenSettled: this chart is not registered with this copy/,
  );
});

test('a chart destroyed while whenSettled waits rejects it by name', async () => {
  fakeClock();
  const chart = animated();
  const waiting = whenSettled(chart);
  chart.destroy();
  await expect(waiting).rejects.toThrow(
    /^whenSettled: this chart is not registered with this copy of swiftplot; check that it is still mounted and that whenSettled is imported from the copy that made it$/,
  );
});

test.each<[string, () => Parameters<typeof toBlob>[0]]>([
  ['null', () => null],
  ['a ref whose function returns null', () => refTo(() => null)],
  ['an element with no chart', () => refTo(() => host())],
  ['a chart with no room', () => plot(host(), { ...frame, width: 0, marks: [flat(0.5)] })],
])('whenSettled of %s rejects as toBlob does, by its own name', async (_, target) => {
  const reason = (p: Promise<unknown>) =>
    p.then(
      () => 'resolved',
      (e: Error) => e.message,
    );
  const [settled, exported] = await Promise.all([reason(whenSettled(target())), reason(toBlob(target()))]);
  expect(settled).toMatch(/^whenSettled: /);
  expect(settled.replaceAll('whenSettled', 'toBlob')).toBe(exported);
});

test('whenSettled of a ref whose chart is made again while it waits resolves at the end of the new chart', async () => {
  fakeClock();
  const el = host();
  const first = animated(el);
  await vi.advanceTimersByTimeAsync(100);
  const wait = settling(refTo(() => el));
  first.destroy();
  animated(el);
  await vi.advanceTimersByTimeAsync(500);
  expect(wait.settled).toBe(false);
  await vi.advanceTimersByTimeAsync(200);
  expect(wait.settled).toBe(true);
  expect(sameImage(imageOf(el), stillOf(0.55))).toBe(true);
});

test('whenSettled right after a wheel zoom resolves on the zoomed picture, with no frame run', async () => {
  fakeClock();
  const zoomed = () => {
    const { el, chart, internals } = windowed({ marks: [column(0.8)], use: [zoom()] });
    const before = imageOf(el);
    wheel(el, 30, 50, -100, { ctrlKey: true });
    expect(sameImage(imageOf(el), before)).toBe(true);
    return { el, chart, internals, before };
  };
  const framed = zoomed();
  vi.advanceTimersByTime(20);
  const settled = zoomed();
  await whenSettled(settled.chart);
  expect(settled.internals.view().x).toEqual(framed.internals.view().x);
  expect(sameImage(imageOf(settled.el), settled.before)).toBe(false);
  expect(sameImage(imageOf(settled.el), imageOf(framed.el))).toBe(true);
});

test("whenSettled reports a queued repaint's throw to the window, its own chart's too, and runs the other repaints", async () => {
  fakeClock();
  const errors: unknown[] = [];
  const failed = (e: ErrorEvent) => (e.preventDefault(), errors.push(e.error));
  addEventListener('error', failed);
  onTestFinished(() => removeEventListener('error', failed));
  const thrown = new Error('onViewChange failed');
  const target = windowed({ marks: [column(0.8)] });
  const failing = windowed({
    marks: [column(0.8)],
    use: [zoom()],
    onViewChange: () => {
      throw thrown;
    },
  });
  const other = windowed({ marks: [column(0.8)], use: [zoom()] });
  const before = other.internals.view().x;
  wheel(failing.el, 30, 50, -100, { ctrlKey: true });
  wheel(other.el, 30, 50, -100, { ctrlKey: true });
  await whenSettled(target.chart);
  expect(other.internals.view().x).not.toEqual(before);
  await new Promise(done => setTimeout(done));
  expect(errors).toEqual([thrown]);
  wheel(failing.el, 30, 50, -100, { ctrlKey: true });
  await whenSettled(failing.chart);
  await new Promise(done => setTimeout(done));
  expect(errors).toEqual([thrown, thrown]);
  vi.advanceTimersByTime(20);
  expect(errors).toHaveLength(2);
});

test.each([
  ['between its ends', (v: number) => v < 1, true],
  ['on its last frame too', () => true, false],
])(
  'a move whose morph throws %s ends at once: the error reaches the frame, whenSettled resolves, and the last frame is shown if it draws',
  async (_, throws, drawn) => {
    fakeClock();
    const boom = new Error('morph failed');
    const last = new Error('last frame failed');
    const state = { failing: false, moving: false };
    const square = (name: string, failing = false): Mark => ({
      type: 'square',
      key: 's',
      color: RED,
      options: { name },
      points: 0,
      channels: { x: [], y: [] },
      places: [],
      prepare({ ctx, dpr }) {
        let t = 1;
        return {
          paint() {
            if (t < 1) return;
            ctx.fillStyle = RED;
            ctx.fillRect(25 * dpr, 41 * dpr, 10 * dpr, 8 * dpr);
          },
          morph: v => {
            if (failing && state.failing && state.moving && v > 0 && throws(v)) throw v < 1 ? boom : last;
            state.moving = v === 0;
            t = v;
          },
        };
      },
    });
    const el = host();
    const chart = plot(el, { ...frame, marks: [square('a')], use: [animate({ duration: 600 })] });
    vi.advanceTimersByTime(700);
    state.failing = true;
    chart.update({ marks: [square('b', true)] });
    expect(pixel(el, 30, 45)[3]).toBe(0);
    const wait = settling(chart);
    expect(() => vi.advanceTimersByTime(20)).toThrow(boom);
    await vi.advanceTimersByTimeAsync(0);
    expect(wait.settled).toBe(true);
    expect(pixel(el, 30, 45)).toEqual(drawn ? RED_PIXEL : [0, 0, 0, 0]);
    const later = settling(chart);
    await vi.advanceTimersByTimeAsync(0);
    expect(later.settled).toBe(true);
    expect(() => vi.advanceTimersByTime(700)).not.toThrow();
    state.failing = false;
  },
);

test('whenSettled partway through an entrance leaves the frame on screen, on the canvas and on WebGL', async () => {
  fakeClock();
  const el = host();
  const chart = plot(el, { ...frame, marks: [flat(0.55), pile(30_000)], use: [animate({ duration: 600 })] });
  await vi.advanceTimersByTimeAsync(100);
  const before = imageOf(el);
  const layer = el.querySelectorAll('canvas')[1]!.style;
  const clip = layer.clipPath;
  const wait = settling(chart);
  await vi.advanceTimersByTimeAsync(1);
  expect(wait.settled).toBe(false);
  expect(sameImage(imageOf(el), before)).toBe(true);
  expect(layer.clipPath).toBe(clip);
});

test.each(['first', 'second'] as const)(
  'two charts in one element each export their own colour, the %s one destroyed',
  async gone => {
    const el = host();
    const red = plot(el, { ...frame, marks: [flatIn(0.5, RED)] });
    const blue = plot(el, { ...frame, marks: [flatIn(0.5, BLUE)] });
    const [kept, colour] = gone === 'first' ? [blue, BLUE_PIXEL] : [red, RED_PIXEL];
    (gone === 'first' ? red : blue).destroy();
    expect((await decode(await toBlob(kept, { scale: 1 }))).at(50, 50)).toEqual(colour);
    const other =
      gone === 'first'
        ? plot(el, { ...frame, marks: [flatIn(0.5, RED)] })
        : plot(el, { ...frame, marks: [flatIn(0.5, BLUE)] });
    const [a, b] = await Promise.all([toBlob(kept, { scale: 1 }), toBlob(other, { scale: 1 })]);
    expect((await decode(a)).at(50, 50)).toEqual(colour);
    expect((await decode(b)).at(50, 50)).toEqual(gone === 'first' ? RED_PIXEL : BLUE_PIXEL);
  },
);
const xTicksIn = (el: HTMLElement, names: readonly string[]) =>
  [...el.querySelectorAll('div')].filter(d => !d.children.length && names.includes(d.textContent!));
const rotatedBand = (rotate: number | undefined, extra: Partial<Options> = {}) => {
  const el = host();
  const categories = Array.from({ length: 12 }, (_, i) => wideLabel(`c${i}`, 60));
  const onLayout = vi.fn<(layout: Layout) => void>();
  const chart = plot(el, {
    width: 600,
    height: 400,
    x: { ...band({ label: '', categories }), ...(rotate !== undefined && { rotate }) },
    y: { domain: [0, 1], label: '' },
    marks: [],
    ...extra,
    use: [onLayoutOf(onLayout), ...(extra.use ?? [])],
  });
  return { el, chart, categories, ticks: xTicksIn(el, categories), layout: () => onLayout.mock.lastCall![0] };
};

test('xAxis rotate turns every tick label and shows all the categories the unrotated axis thinned', () => {
  const flat = rotatedBand(undefined);
  expect(flat.ticks.length).toBeLessThan(12);
  for (const deg of [-45, -90, 45]) {
    const { ticks } = rotatedBand(deg);
    expect(ticks).toHaveLength(12);
    for (const t of ticks) expect(t.style.transform).toContain(`rotate(${deg}deg)`);
  }
});

test('a rotate of 0 or none draws the axis text as before', () => {
  const html = (rotate?: number) => rotatedBand(rotate).el.firstElementChild!.children[1]!.innerHTML;
  expect(html(0)).toBe(html(undefined));
  const { ticks } = rotatedBand(0);
  expect(ticks.length).toBeGreaterThan(1);
  for (const t of ticks) expect(t.style.transform).toBe('translate(-50%, 0px)');
});

test('rotated tick labels grow the bottom margin when it is not given, stay inside the chart, and a given one is exact', () => {
  for (const deg of [-90, -45, 45]) {
    const { el, ticks, layout } = rotatedBand(deg);
    const { height, margin } = layout();
    expect(margin.bottom).toBeGreaterThan(60);
    for (const t of ticks) {
      const r = boxIn(el, t);
      expect(r.top).toBeGreaterThanOrEqual(height - margin.bottom);
      expect(r.bottom).toBeLessThanOrEqual(height);
      expect(r.left).toBeGreaterThanOrEqual(0);
      expect(r.right).toBeLessThanOrEqual(600);
    }
  }
  const given = { top: 10, right: 10, bottom: 30, left: 40 };
  expect(rotatedBand(-45, { margin: given }).layout().margin).toEqual(given);
});

test('a short first category beside a long second one keeps every rotated label inside the chart', () => {
  const long = wideLabel('long', 200);
  const short = Array.from({ length: 10 }, (_, i) => `c${i}`);
  for (const [rotate, categories] of [
    [-45, ['A', long, ...short]],
    [45, [...short, long, 'A']],
  ] as const) {
    const el = host();
    plot(el, {
      width: 600,
      height: 400,
      x: { ...band({ label: '', categories }), rotate },
      y: { domain: [0, 1], label: '' },
      marks: [],
    });
    const ticks = xTicksIn(el, categories);
    expect(ticks).toHaveLength(12);
    for (const t of ticks) {
      const r = boxIn(el, t);
      expect(r.left, t.textContent!).toBeGreaterThanOrEqual(0);
      expect(r.right, t.textContent!).toBeLessThanOrEqual(600);
    }
  }
});

test('a long rotated end label reaches inward from its own tick and leaves every slot standing', () => {
  const long = wideLabel('long', 340);
  const short = Array.from({ length: 11 }, (_, i) => `c${i}`);
  for (const [rotate, categories] of [
    [-45, [...short, long]],
    [45, [long, ...short]],
  ] as const) {
    const el = host();
    plot(el, {
      width: 600,
      height: 400,
      x: { ...band({ label: '', categories }), rotate },
      y: { domain: [0, 1], label: '' },
      marks: [],
    });
    const ticks = xTicksIn(el, categories);
    expect(ticks.map(t => t.textContent)).toEqual(categories);
    for (const t of ticks) {
      const r = boxIn(el, t);
      expect(r.left, t.textContent!).toBeGreaterThanOrEqual(0);
      expect(r.right, t.textContent!).toBeLessThanOrEqual(600);
    }
  }
});

test('under a window a rotated edge label is dropped only when its turned text leaves the chart', () => {
  const categories = Array.from({ length: 20 }, (_, i) => `${'W'.repeat(8)}${i}`);
  for (const rotate of [-45, 45, -90]) {
    let shown = 0;
    let nearest = Infinity;
    for (let s = 0; s < 1; s += 0.1) {
      const el = host();
      plot(el, {
        width: 400,
        height: 300,
        margin: { top: 0, right: 0, bottom: 20, left: 0 },
        x: { ...band({ label: '', categories }), rotate },
        y: { domain: [0, 1], label: '' },
        view: { x: [4.6 + s, 9.6 + s] },
        marks: [],
      });
      const ticks = xTicksIn(el, categories);
      shown += ticks.length;
      for (const t of ticks) {
        const r = boxIn(el, t);
        nearest = Math.min(nearest, r.left);
        expect(r.left, `${rotate} ${t.textContent}`).toBeGreaterThanOrEqual(0);
        expect(r.right, `${rotate} ${t.textContent}`).toBeLessThanOrEqual(400);
      }
    }
    expect(shown).toBeGreaterThan(0);
    if (rotate === -90) expect(nearest).toBeLessThan(textWidth(categories[0]!) / 2 - 8);
  }
});

test('a long rotated tick never reaches the axis title', () => {
  for (const rotate of [-90, -45]) {
    const el = host();
    const long = wideLabel('long', 160);
    plot(el, {
      width: 400,
      height: 400,
      x: { ...band({ label: 'Region', categories: ['a', long] }), rotate },
      y: { domain: [0, 1], label: '' },
      marks: [],
    });
    const [tick] = xTicksIn(el, [long]);
    const title = [...el.querySelectorAll('div')].find(d => d.textContent === 'Region')!;
    const [a, b] = [tick!, title].map(e => e.getBoundingClientRect());
    expect(a!.bottom).toBeLessThanOrEqual(b!.top);
  }
});

test('a linear and a time axis rotate their tick labels too', () => {
  for (const x of [
    { domain: [0, 100] as [number, number], label: '' },
    time({ label: '', domain: [Date.UTC(2024, 0, 1), Date.UTC(2024, 11, 1)] }),
  ]) {
    const el = host();
    plot(el, {
      width: 400,
      height: 300,
      x: { ...x, rotate: -45 },
      y: { domain: [0, 1], label: '' },
      marks: [],
    });
    const turned = [...el.querySelectorAll('div')].filter(d => d.style.transform.includes('rotate(-45deg)'));
    expect(turned.length).toBeGreaterThan(1);
  }
});

test('a rotate outside -90 to 90 throws, from plot() and from update(), which then changes nothing', () => {
  const options = (rotate: number): Options => ({ ...frame, x: { ...frame.x, rotate }, marks: [] });
  for (const rotate of [91, -91, NaN, Infinity])
    expect(() => plot(host(), options(rotate))).toThrow('rotate takes -90 to 90');
  const el = host();
  const chart = plot(el, options(-90));
  const before = el.innerHTML;
  expect(() => chart.update({ x: { ...frame.x, rotate: 120 } })).toThrow('rotate takes -90 to 90');
  expect(el.innerHTML).toBe(before);
});

test('toBlob draws a rotated tick label where the DOM shows it, turned the same way', async () => {
  const el = host();
  const long = wideLabel('far', 80);
  const chart = plot(el, {
    width: 400,
    height: 300,
    x: { ...band({ label: '', categories: ['a', long] }), rotate: -45 },
    y: { domain: [0, 1], label: '' },
    marks: [],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const r = boxIn(el, xTicksIn(el, [long])[0]!);
  const [w, h] = [r.right - r.left, r.bottom - r.top];
  const inkIn = (x0: number, y0: number, x1: number, y1: number) =>
    inBox(png, {
      left: r.left + w * x0,
      top: r.top + h * y0,
      right: r.left + w * x1,
      bottom: r.top + h * y1,
    }).filter(inky).length;
  // Text rising to the right fills the box's bottom-left and top-right corners and leaves the other two empty.
  expect(inkIn(0, 0.75, 0.25, 1)).toBeGreaterThan(0);
  expect(inkIn(0.75, 0, 1, 0.25)).toBeGreaterThan(0);
  expect(inkIn(0, 0, 0.25, 0.25)).toBe(0);
  expect(inkIn(0.75, 0.75, 1, 1)).toBe(0);
  expect(inkIn(0.4, 0.4, 0.6, 0.6)).toBeGreaterThan(0);
});

test('bar text labels each upright bar above its end, a negative one below and a zero one at the baseline', () => {
  const el = host();
  const seen: [number, number][] = [];
  plot(el, {
    ...frame,
    y: { domain: [-2, 2], label: '' },
    marks: [
      bar({
        x1: [1, 4, 7],
        x2: [3, 6, 9],
        y: [1, -1, 0],
        color: RED,
        text: (i, v) => (seen.push([i, v]), `${i}:${v}`),
      }),
    ],
  });
  expect(seen).toEqual([
    [0, 1],
    [1, -1],
    [2, 0],
  ]);
  expect(barLabels(el).map(({ text, mid, top }) => [text, mid, top])).toEqual([
    ['0:1', 20, 9],
    ['2:0', 80, 34],
    ['1:-1', 50, 75],
  ]);

  const none = host();
  plot(none, { ...frame, marks: [bar({ x1: [1], x2: [3], y: [0.5], color: RED })] });
  expect(labelsOf(none)).toHaveLength(0);
});

test('a label on the tallest bar under a tight domain and a given top margin is drawn inside its end in white', () => {
  const el = uiHost();
  plot(el, { ...frame, marks: [bar({ x1: [4], x2: [6], y: [1], color: RED, text: () => 'top' })] });
  expect(barLabels(el)).toEqual([
    {
      text: 'top',
      mid: 50,
      left: Math.round((50 - textWidth('top') / 2) * 10) / 10,
      top: 0,
      color: WHITE_TEXT,
    },
  ]);
});

const plotted = (el: HTMLElement, options: Options) => {
  let chart!: Internals;
  plot(el, { ...options, use: [(c: Internals) => ((chart = c), { destroy() {} })] });
  return chart;
};

test('a label on the tallest bar under a default top margin sits above it, the margin grown by one label box', () => {
  const sized = { width: 100, height: 100, x: frame.x, y: frame.y };
  const plain = plotted(host(), { ...sized, marks: [bar({ x1: [4], x2: [6], y: [1], color: RED })] });
  const el = host();
  const chart = plotted(el, {
    ...sized,
    marks: [bar({ x1: [4], x2: [6], y: [1], color: RED, text: () => 'top' })],
  });
  const top = chart.margin().top;
  expect(top).toBe(plain.margin().top + 16);
  const [label] = barLabels(el);
  expect(label).toMatchObject({ text: 'top', top: top - 16, color: '' });
  expect(pixel(el, label!.mid, top + 1)).toEqual([255, 0, 0, 255]);
  expect(pixel(el, label!.mid, top - 1)).not.toEqual([255, 0, 0, 255]);
});

test('a label on a negative bar at the bottom of the domain is drawn inside its end, off the x tick text', () => {
  const el = host();
  const chart = plotted(el, {
    width: 100,
    height: 100,
    x: frame.x,
    y: { domain: [-2, 2], label: '' },
    marks: [bar({ x1: [3], x2: [7], y: [-2], color: RED, text: () => 'low' })],
  });
  expect(barLabels(el)).toEqual([
    expect.objectContaining({ text: 'low', top: 100 - chart.margin().bottom - 16, color: WHITE_TEXT }),
  ]);
});

test('a label on a short negative bar at a tight bottom sits inside its end in the text colour', () => {
  const el = host();
  const chart = plotted(el, {
    width: 100,
    height: 100,
    x: frame.x,
    y: { domain: [-0.1, 10], label: '' },
    marks: [bar({ x1: [4], x2: [6], y: [-0.1], color: RED, text: () => 'low' })],
  });
  expect(barLabels(el)).toEqual([
    expect.objectContaining({ text: 'low', top: 100 - chart.margin().bottom - 16, color: '' }),
  ]);
});

test('a narrow upright bar at a tight end of y, either sign, labels inside its end in the text colour', () => {
  const el = host();
  plot(el, {
    ...frame,
    y: { domain: [-2, 2], label: '' },
    marks: [
      bar({ x1: [2.9, 6.9], x2: [3.1, 7.1], y: [2, -2], color: RED, text: i => (i ? '-10.5' : '10.5') }),
    ],
  });
  expect(barLabels(el).map(l => [l.text, l.top, l.color])).toEqual([
    ['10.5', 0, ''],
    ['-10.5', 84, ''],
  ]);
});

test('a lying bar at either end of x whose label has no room beside it in the plot labels inside its end in the text colour', () => {
  const text = 'a long lying bar label';
  const w = textWidth(text);
  const el = uiHost();
  const chart = plotted(el, {
    width: 200,
    height: 100,
    x: { domain: [-5, 5], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [bar({ x: [5, -5], y1: [0.6, 0.1], y2: [0.9, 0.4], color: RED, text: () => text })],
  });
  const { left, right } = chart.margin();
  expect(w + 8).toBeGreaterThan((200 - left - right) / 2);
  const near = (v: number) => expect.closeTo(v, 0);
  expect(barLabels(el).map(l => [l.text, l.left, l.color])).toEqual([
    [text, near(200 - right - 4 - w), ''],
    [text, near(left + 4), ''],
  ]);
});

/** WCAG's contrast of a CSS rgb() text colour over a pixel, composited on `surface` as the chart's backdrop. */
const contrastOn = (text: string, [r, g, b, a]: number[], surface: number[]) => {
  const lum = (c: number[]) =>
    c
      .map(v => v / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
  const shown = [r!, g!, b!].map((v, i) => (v * a!) / 255 + surface[i]! * (1 - a! / 255));
  const [p, q] = [lum(text.match(/\d+/g)!.map(Number)), lum(shown)];
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
};

test('a label inside a dimmed bar is inked for the dimmed fill, upright and lying, on the canvas and the WebGL layer', () => {
  const PALE = '#fde68a';
  const surface = [0x1a, 0x1a, 0x1a];
  for (const n of [1, 10_000])
    for (const lying of [false, true]) {
      const el = uiHost();
      const said = { color: PALE, label: 'A', text: () => 'in' };
      const a = lying
        ? bar({ ...said, x: [10], y1: [0.3], y2: [0.7] })
        : bar({ ...said, x1: [4], x2: [6], y: [1] });
      const zeros = new Float64Array(n);
      const b = bar({ x1: zeros, x2: zeros.map(() => 0.1), y: zeros, color: BLUE, label: 'B' });
      const chart = plot(el, { ...frame, theme: dark, dim: 0.3, marks: [a, b] });
      const nth = n > 1 ? 1 : 0;
      expect(el.querySelectorAll('canvas')[1]?.style.display ?? 'none', String(n)).toBe(n > 1 ? '' : 'none');
      const [x, y] = lying ? [80, 50] : [50, 50];
      const read = () => {
        const [label] = barLabels(el);
        return [label!.color, contrastOn(label!.color, pixel(el, x, y, nth), surface)] as const;
      };
      const [full, plain] = read();
      expect(full, `${n} ${lying}`).not.toBe(WHITE_TEXT);
      expect(plain).toBeGreaterThan(4.5);
      chart.update({ focused: 'B' });
      const [dimmed, faint] = read();
      expect(dimmed, `${n} ${lying}`).toBe(WHITE_TEXT);
      expect(faint).toBeGreaterThan(4.5);
      chart.update({ focused: 'A' });
      expect(read()[0]).toBe(full);
      chart.update({ focused: 'B', selected: [{ id: 'A', rows: [0] }] });
      expect(read()[0], 'selected').toBe(full);
      chart.update({ focused: null, selected: [] });
      expect(read()).toEqual([full, plain]);
    }
});

test('a paint inks the placed labels again without placing them, on the canvas and the WebGL layer', () => {
  for (const n of [1, 10_000]) {
    const el = uiHost();
    const a = bar({ color: '#fde68a', label: 'A', text: () => 'in', x1: [4], x2: [6], y: [1] });
    let reads = 0;
    const counted = (p: Prepared) => {
      const { labels } = p;
      return Object.defineProperty(p, 'labels', { get: () => (reads++, labels) });
    };
    const [canvas, gl] = [a.prepare.bind(a), a.gl!.prepare.bind(a.gl)];
    a.prepare = (...args) => counted(canvas(...args));
    a.gl!.prepare = (...args) => counted(gl(...args));
    const zeros = new Float64Array(n);
    const b = bar({ x1: zeros, x2: zeros.map(() => 0.1), y: zeros, color: BLUE, label: 'B' });
    const chart = plot(el, { ...frame, theme: dark, dim: 0.3, marks: [a, b] });
    expect(el.querySelectorAll('canvas')[1]?.style.display ?? 'none', String(n)).toBe(n > 1 ? '' : 'none');
    const [placed] = labelsOf(el);
    const full = placed!.style.color;
    reads = 0;
    chart.update({ focused: 'B' });
    expect(labelsOf(el)[0], String(n)).toBe(placed);
    expect(placed!.style.color).toBe(WHITE_TEXT);
    chart.update({ focused: null });
    expect(placed!.style.color).toBe(full);
    expect(reads, String(n)).toBe(0);
    chart.update({ width: 420 });
    expect(reads).toBeGreaterThan(0);
  }
});

test('a stack whose shown members are all missing at a category gets no label there', () => {
  const el = host();
  const seen: [number, number][] = [];
  const text = (i: number, v: number) => (seen.push([i, v]), `net ${v}`);
  plot(el, {
    ...frame,
    y: { domain: [-10, 10], label: '' },
    marks: [
      bar({ x: [2, 5, 8], y: [NaN, 2, NaN], stack: 's', color: RED, label: 'a', text }),
      bar({ x: [2, 5, 8], y: [NaN, 3, 4], stack: 's', color: BLUE, label: 'b', text }),
    ],
  });
  expect(barLabels(el).map(l => l.text)).toEqual(['net 5', 'net 4']);
});

test('bar labels that collide keep the larger value', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [bar({ x1: [1, 3], x2: [3, 5], y: [0.5, 0.6], color: RED, text: (_, v) => `value ${v}` })],
  });
  expect(barLabels(el).map(l => l.text)).toEqual(['value 0.6']);
});

const TURN = {
  width: 200,
  height: 200,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  x: { domain: [-10, 10], label: '' },
  y: { domain: [-4, 4], label: '' },
} satisfies Partial<Options>;
/** A turned bar label's box on the screen, in CSS pixels from the chart's corner, and its middle. */
const turnedLabel = (o: Partial<BarOptions>, extra: Partial<Options> = {}) => {
  const el = uiHost();
  plot(el, { ...TURN, ...extra, marks: [bar({ color: RED, text: () => 'abcdef', ...o } as BarOptions)] });
  const d = labelsOf(el)[0];
  if (!d) return undefined;
  const r = boxIn(el, d);
  return { ...r, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, color: d.style.color, el };
};
const UP = { x1: [-1], x2: [1], y: [1] };
const DOWN = { x1: [-1], x2: [1], y: [-1] };
const RIGHT = { x: [2], y1: [-0.5], y2: [0.5] };
const LEFT = { x: [-2], y1: [-0.5], y2: [0.5] };

test.each([
  // An upright bar ends at 75 px going up and 125 px going down, a lying one at 120 px going right and 80 px going left.
  ['upright up', UP, -45, 'bottom', 71, 'right'],
  ['upright up', UP, 45, 'bottom', 71, 'left'],
  ['upright down', DOWN, 45, 'top', 129, 'right'],
  ['upright down', DOWN, -45, 'top', 129, 'left'],
  ['lying right', RIGHT, 45, 'left', 124, 'below'],
  ['lying right', RIGHT, -45, 'left', 124, 'above'],
  ['lying left', LEFT, 45, 'right', 76, 'above'],
  ['lying left', LEFT, -45, 'right', 76, 'below'],
] as const)(
  'a %s bar labelled at %i° starts its box 4 px beyond its end and runs away from it, to the %s side of its middle %s',
  (_, at, textRotate, edge, px, side) => {
    const r = turnedLabel({ ...at, textRotate })!;
    expect(r[edge]).toBeCloseTo(px, 0);
    const lying = side === 'above' || side === 'below';
    const off = lying ? r.y - 100 : r.x - 100;
    expect(side === 'right' || side === 'below' ? off : -off).toBeGreaterThan(5);
    // The end of the text nearer the bar is the anchor, on the bar's middle line: the box reaches just past it.
    const across = lying ? [r.top, r.bottom] : [r.left, r.right];
    expect(Math.min(...across.map(v => Math.abs(v - 100)))).toBeLessThan(8);
  },
);

test.each([
  ['upright up', UP, 'bottom', 71],
  ['upright down', DOWN, 'top', 129],
  ['lying right', RIGHT, 'left', 124],
  ['lying left', LEFT, 'right', 76],
] as const)(
  'a %s bar labelled at a quarter turn stands centred on its middle, 4 px beyond its end',
  (_, at, edge, px) => {
    for (const textRotate of [-90, 90]) {
      const r = turnedLabel({ ...at, textRotate })!;
      expect(r[edge]).toBeCloseTo(px, 0);
      expect(Math.abs(('x1' in at ? r.x : r.y) - 100)).toBeLessThan(1);
      expect([r.bottom - r.top, r.right - r.left]).toEqual([
        expect.closeTo(textWidth('abcdef'), 0),
        expect.closeTo(16, 0),
      ]);
    }
  },
);

test('a turned label whose box would leave the top of the chart is written inside its bar, in the ink of the fill', () => {
  const r = turnedLabel({ x1: [-1], x2: [1], y: [4], textRotate: -90 })!;
  expect(r.top).toBeCloseTo(4, 0);
  expect(r.x).toBeCloseTo(100, 0);
  expect(r.color).toBe(WHITE_TEXT);
});

test("a turned label at a place given by textAt sits 4 px beyond it, and at the bar's end where the place is missing or not beyond", () => {
  expect(turnedLabel({ ...UP, textAt: [2], textRotate: -90 })!.bottom).toBeCloseTo(46, 0);
  expect(turnedLabel({ ...DOWN, textAt: [-2], textRotate: -90 })!.top).toBeCloseTo(154, 0);
  expect(turnedLabel({ ...RIGHT, textAt: [3], textRotate: 45 })!.left).toBeCloseTo(134, 0);
  expect(turnedLabel({ ...LEFT, textAt: [-3], textRotate: 45 })!.right).toBeCloseTo(66, 0);
  for (const textAt of [[NaN], [0.5], [-1]])
    expect(turnedLabel({ ...UP, textAt, textRotate: -90 })!.bottom).toBeCloseTo(71, 0);
  // Level, the label's box sits on the place as it sits on the bar's end.
  expect(turnedLabel({ ...UP, textAt: [2] })!.bottom).toBeCloseTo(50, 0);
});

test("a -90 label at a place past the chart's top, or whose box would leave it, is written inside its bar's own end", () => {
  expect(turnedLabel({ x1: [-1], x2: [1], y: [3.6], textAt: [4.5], textRotate: -90 })!.top).toBeCloseTo(
    14,
    0,
  );
  const r = turnedLabel({ x1: [-1], x2: [1], y: [3], textAt: [3.8], textRotate: -90 })!;
  expect(r.top).toBeCloseTo(29, 0);
  expect(r.color).toBe(WHITE_TEXT);
});

test('a turned label goes inside its bar, inked for the fill, only where its turned box fits there with the gap', () => {
  // A lying bar from 40 to 140 px, 50 px high: a level label fits inside it, one at 45° reaches past its edge.
  const long = { x1: [-6], x2: [4], y1: [-1], y2: [1], horizontal: true };
  const level = turnedLabel(long)!;
  expect([level.right, level.color]).toEqual([expect.closeTo(136, 0), WHITE_TEXT]);
  const slant = turnedLabel({ ...long, textRotate: 45 })!;
  expect(slant.left).toBeCloseTo(144, 0);
  expect(slant.color).not.toBe(WHITE_TEXT);
  // An upright bar up to the chart's top writes a -90 label inside; it is inked for the fill only with 4 px each end.
  const w = textWidth('abcdef');
  const upright = (h: number) =>
    turnedLabel({ x1: [-1], x2: [1], y1: [4 - h / 25], y2: [4], textRotate: -90 })!;
  expect(upright(w + 12).color).toBe(WHITE_TEXT);
  const tight = upright(w + 4);
  expect(tight.top).toBeCloseTo(4, 0);
  expect(tight.color).not.toBe(WHITE_TEXT);
});

test("a stack of one bar writes its label at textAt as a lone bar does; a stack of two at its total's end", () => {
  const bottom = (marks: Mark[]) => {
    const el = uiHost();
    plot(el, { ...TURN, marks });
    return boxIn(el, labelsOf(el)[0]!).bottom;
  };
  const said = { x: [0], y: [1], stack: 's', color: RED, text: () => 'abcdef' };
  expect(bottom([bar({ ...said, textAt: [2] })])).toBeCloseTo(50, 0);
  expect(
    bottom([bar({ ...said, textAt: [3] }), bar({ x: [0], y: [1], stack: 's', color: BLUE })]),
  ).toBeCloseTo(50, 0);
});

test('two 45° labels whose boxes meet but whose text does not are both kept; level, the lower is left out', () => {
  const labels = (textRotate?: number) => {
    const el = uiHost();
    plot(el, {
      ...TURN,
      marks: [
        bar({
          x1: [-3, 0],
          x2: [0, 3],
          y: [1, 1.01],
          color: RED,
          text: () => 'abcdefgh',
          ...(textRotate && { textRotate }),
        }),
      ],
    });
    return labelsOf(el).map(d => boxIn(el, d));
  };
  const [a, b] = labels(-45);
  expect(a!.right > b!.left && b!.top < a!.bottom).toBe(true);
  expect(labels()).toHaveLength(1);
});

test('a turned bar label that fits inside its dimmed bar is inked for the dimmed fill, upright and lying', () => {
  const PALE = '#fde68a';
  for (const lying of [false, true]) {
    const el = uiHost();
    const said = { color: PALE, label: 'A', text: () => 'in', textRotate: -90 };
    const a = lying
      ? bar({ ...said, x: [10], y1: [0.3], y2: [0.7] })
      : bar({ ...said, x1: [3], x2: [7], y: [1] });
    const b = bar({ x1: [0], x2: [0.1], y: [0], color: BLUE, label: 'B' });
    const chart = plot(el, { ...frame, theme: dark, dim: 0.3, marks: [a, b] });
    const ink = () => labelsOf(el)[0]!.style.color;
    const full = ink();
    expect(full, String(lying)).not.toBe(WHITE_TEXT);
    chart.update({ focused: 'B' });
    expect(ink(), String(lying)).toBe(WHITE_TEXT);
    chart.update({ focused: null });
    expect(ink()).toBe(full);
  }
});

test('a turned bar label appears once the reveal has uncovered the whole of its turned box', () => {
  fakeClock();
  const el = uiHost();
  let chart!: Internals;
  plot(el, {
    ...TURN,
    marks: [bar({ ...UP, color: RED, text: () => 'abcdef', textRotate: -45 })],
    use: [animate({ duration: 600 }), c => ((chart = c), { destroy() {} })],
  });
  const label = labelsOf(el)[0]!;
  expect(label.style.visibility).toBe('hidden');
  // The reveal sweeps from the left across the 200 px plot; the level box reaches past the turned one's right edge.
  const { right } = boxIn(el, label);
  expect(parseFloat(label.style.left) + parseFloat(label.style.width)).toBeGreaterThan(right + 4);
  chart.reveal((right - 2) / 200);
  expect(label.style.visibility).toBe('hidden');
  chart.reveal((right + 1) / 200);
  expect(label.style.visibility).toBe('');
});

test('toBlob draws a turned bar label where the DOM shows it, turned the same way', async () => {
  const el = uiHost();
  const chart = plot(el, {
    ...TURN,
    grid: false,
    marks: [bar({ ...UP, color: RED, text: () => 'abcdefghijklmn', textRotate: -45 })],
  });
  const png = await decode(await toBlob(chart, { scale: 1 }));
  const r = boxIn(el, labelsOf(el)[0]!);
  const [w, h] = [r.right - r.left, r.bottom - r.top];
  const inkIn = (x0: number, y0: number, x1: number, y1: number) =>
    inBox(png, {
      left: r.left + w * x0,
      top: r.top + h * y0,
      right: r.left + w * x1,
      bottom: r.top + h * y1,
    }).filter(inky).length;
  // Text rising to the right fills the box's bottom-left and top-right corners and leaves the other two empty.
  expect(inkIn(0, 0.75, 0.25, 1)).toBeGreaterThan(0);
  expect(inkIn(0.75, 0, 1, 0.25)).toBeGreaterThan(0);
  expect(inkIn(0, 0, 0.25, 0.25)).toBe(0);
  expect(inkIn(0.75, 0.75, 1, 1)).toBe(0);
});

test("bar() textRotate takes a number from -90 to 90 and textOverlap 'drop', each left out or given", () => {
  const made = (o: Partial<BarOptions>) => () =>
    bar({ x1: [0], x2: [1], y: [1], color: RED, ...o } as BarOptions);
  for (const textRotate of [91, -91, NaN, Infinity, '45', null])
    expect(made({ textRotate: textRotate as never })).toThrow(/^bar: textRotate takes -90 to 90$/);
  for (const textOverlap of ['hide', false, null])
    expect(made({ textOverlap: textOverlap as never })).toThrow(/^bar: textOverlap takes 'drop'$/);
  for (const o of [
    { textRotate: -90 },
    { textRotate: 90 },
    { textRotate: 0 },
    { textOverlap: 'drop' as const },
  ])
    expect(made(o)).not.toThrow();
});

/** Bars in four categories across a plot as wide as the chart, `width` / 4 px apart; y runs 1 px a unit from 0 at the bottom. */
const BANDS = {
  height: 200,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  x: { domain: [-0.5, 3.5], label: '' },
  y: { domain: [0, 200], label: '' },
} satisfies Partial<Options>;
const X4 = [0, 1, 2, 3];
/** Each label the marks write: 'level', or the turn it is written at. */
const stepOf = (marks: Mark[], width: number, extra: Partial<Options> = {}) => {
  const el = uiHost();
  plot(el, { ...BANDS, width, ...extra, marks });
  return labelsOf(el).map(d => d.style.transform || 'level');
};
const TEXT = 'abcdef';
const dodged = (n: number, o: Partial<BarOptions> = {}) =>
  Array.from({ length: n }, (_, k) =>
    bar({
      x: X4,
      y: [100, 100, 100, 100],
      dodge: 'd',
      color: RED,
      text: () => TEXT,
      ...o,
      label: `s${k}`,
    } as BarOptions),
  );
const all = (n: number, form: string) => Array.from({ length: n }, () => form);

test('the labels of an uncapped dodge of three are all level, all turned -90 or none, by the slot between bar middles', () => {
  const w = textWidth(TEXT);
  // A slot, 0.8 of the step over three, narrower than the label and at least its line high: turned, none dropped.
  const between = 4 * (3 * w + 6);
  expect(0.8 * (between / 4 / 3)).toBeLessThan(w);
  expect(0.8 * (between / 4 / 3)).toBeGreaterThanOrEqual(16);
  expect(stepOf(dodged(3), between)).toEqual(all(12, 'rotate(-90deg)'));
  expect(stepOf(dodged(3, { textOverlap: 'drop' }), between).length).toBeLessThan(12);
  expect(stepOf(dodged(3), 4 * ((3 * w) / 0.8 + 3))).toEqual(all(12, 'level'));
  // Under 16 px a slot holds no line: none written, though a step of 50 px would hold one turned.
  expect(stepOf(dodged(3), 200)).toEqual([]);
});

test('one series with maxWidth writes labels wider than the cap and narrower than the step level', () => {
  const w = textWidth(TEXT);
  expect(w).toBeGreaterThan(10);
  expect(w).toBeLessThan(50);
  expect(stepOf(dodged(1, { maxWidth: 10 }), 200)).toEqual(all(4, 'level'));
});

test('a dodge of three with maxWidth tests its labels against the cap: wider ones all turn', () => {
  const w = textWidth(TEXT);
  // Uncapped, a slot of 0.8 × 200 / 3 holds the label level; capped at 20 px it does not, and holds its line.
  expect((0.8 * 200) / 3).toBeGreaterThan(w);
  expect(stepOf(dodged(3), 800)).toEqual(all(12, 'level'));
  expect(stepOf(dodged(3, { maxWidth: 20 }), 800)).toEqual(all(12, 'rotate(-90deg)'));
  expect(stepOf(dodged(3, { maxWidth: 12 }), 800)).toEqual([]);
});

test('a lying dodge of three whose bars are closer than a line, on a step wider than one, writes no label and drops none for another', () => {
  const lying = (o: Partial<BarOptions> = {}) =>
    Array.from({ length: 3 }, (_, k) =>
      bar({
        x: [100, 100, 100, 100],
        y: X4,
        horizontal: true,
        dodge: 'd',
        color: RED,
        text: () => 'ab',
        ...o,
        label: `s${k}`,
      } as BarOptions),
    );
  const frame = {
    ...BANDS,
    height: 160,
    x: { domain: [0, 200], label: '' },
    y: { domain: [-0.5, 3.5], label: '' },
  } satisfies Partial<Options>;
  // A step of 40 px holds a line; 0.8 × 40 / 3 does not.
  expect(stepOf(lying(), 400, frame)).toEqual([]);
  expect(stepOf(lying({ textOverlap: 'drop' }), 400, frame).length).toBeGreaterThan(0);
  expect(stepOf(lying(), 400, { ...frame, height: 400 })).toEqual(all(12, 'level'));
});

test("a bar label of a stepped set that meets a rule's or a zone's text, or leaves the chart's side, is left out alone", () => {
  const written = (marks: Mark[], extra: Partial<Options>) => {
    const el = uiHost();
    plot(el, { ...BANDS, width: 400, ...extra, marks });
    return labelsOf(el).map(d => [d.textContent, d.style.transform || 'level']);
  };
  const bars = bar({ x: X4, y: [-100, -100, -100, -100], dodge: 'd', color: RED, text: i => `abcde${i}` });
  const below = { y: { domain: [-200, 0], label: '' } } satisfies Partial<Options>;
  const others = [1, 2, 3].map(i => [`abcde${i}`, 'level']);
  expect(stepOf([bars], 160, below)).toEqual(all(4, 'rotate(-90deg)'));
  expect(written([bars], below)).toEqual([['abcde0', 'level'], ...others]);
  // Below zero a bar label's priority is under the rule's and zone's, so their text is placed first.
  const goal = rule({ y: -125, color: BLUE, text: { value: 'the goal line', align: 'start' } });
  expect(written([bars, goal], below)).toEqual([['the goal line', 'level'], ...others]);
  const band = zone({ y1: -130, y2: -105, color: BLUE, alpha: 0.2, text: 'the band' });
  expect(written([bars, band], below)).toEqual([['the band', 'level'], ...others]);
  const edge = bar({ x: X4, y: [100, 100, 100, 100], dodge: 'd', color: RED, text: i => `abcde${i}` });
  expect(written([edge], {})).toEqual([['abcde0', 'level'], ...others]);
  expect(written([edge], { x: { domain: [0, 4], label: '' } })).toEqual(others);
});

test('grouped stacks whose totals fit the band but not their own slot turn together, none dropped for a neighbour', () => {
  const w = textWidth(TEXT);
  const stacks = ['g1', 'g2'].flatMap(stack => [
    bar({ x: X4, y: [50, 50, 50, 50], stack, dodge: 'd', color: RED, text: () => TEXT, label: `${stack}a` }),
    bar({ x: X4, y: [50, 50, 50, 50], stack, dodge: 'd', color: BLUE, label: `${stack}b` }),
  ]);
  // A step twice the label: it fits the band, not a group's slot of 0.4 of it, which holds its line.
  const width = 8 * w;
  expect(0.4 * (width / 4)).toBeLessThan(w);
  expect(0.4 * (width / 4)).toBeGreaterThanOrEqual(16);
  expect(stepOf(stacks, width)).toEqual(all(8, 'rotate(-90deg)'));
});

test("an app's own textRotate, 0 included, fixes the angle: the set is written at it or not at all", () => {
  const w = textWidth(TEXT);
  // Where the automatic step turns them, level labels meet: none is written.
  expect(stepOf(dodged(3), 4 * (3 * w + 6))).toEqual(all(12, 'rotate(-90deg)'));
  expect(stepOf(dodged(3, { textRotate: 0 }), 4 * (3 * w + 6))).toEqual([]);
  // A lying pair with room, a quarter turn either way.
  for (const textRotate of [-90, 90]) {
    const pair = bar({
      x: [100, 100],
      y: [0, 1],
      horizontal: true,
      dodge: 'd',
      color: RED,
      text: () => TEXT,
      textRotate,
    });
    expect(
      stepOf([pair], 200, { x: { domain: [0, 200], label: '' }, y: { domain: [-0.5, 1.5], label: '' } }),
    ).toEqual(all(2, `rotate(${textRotate}deg)`));
  }
});

test('45° labels on a 25 px slot are all written when their ends are level and none when staggered ends make two meet', () => {
  const long = 'abcdefgh';
  expect(textWidth(long)).toBeGreaterThan(40);
  const at = (y: number[]) =>
    stepOf([bar({ x: X4, y, dodge: 'd', color: RED, text: () => long, textRotate: -45 })], 160, {
      height: 300,
      // The plot 100 px wide, with room on the right for the last label's slant.
      margin: { ...BANDS.margin, right: 60 },
      y: { domain: [0, 300], label: '' },
    });
  expect(at([150, 150, 150, 150])).toEqual(all(4, 'rotate(-45deg)'));
  // Each end 25 px above the last: two neighbours lie on one line of the turned frame, 35 px apart along it.
  expect(at([100, 125, 150, 175])).toEqual([]);
});

test("bar() textFormat measures the value axis' wider end: the labels turn where that end is wider than the slot", () => {
  const seen: number[] = [];
  const marks = (textFormat?: (v: number) => string) => [
    bar({
      x: X4,
      y: [5, 5, 5, 5],
      dodge: 'd',
      color: RED,
      text: () => '5',
      ...(textFormat && { textFormat }),
    }),
  ];
  const tall = { y: { domain: [0, 100000], label: '' } } satisfies Partial<Options>;
  expect(stepOf(marks(), 160, tall)).toEqual(all(4, 'level'));
  // "100000" is 42 px against a slot of 40.
  expect(
    stepOf(
      marks(v => (seen.push(v), String(v))),
      160,
      tall,
    ),
  ).toEqual(all(4, 'rotate(-90deg)'));
  expect(new Set(seen)).toEqual(new Set([0, 100000]));
  // It writes nothing itself: without text there are no labels.
  expect(
    stepOf([bar({ x: X4, y: [5, 5, 5, 5], dodge: 'd', color: RED, textFormat: String })], 160, tall),
  ).toEqual([]);
  for (const textFormat of ['en', 1, null, {}])
    expect(() => bar({ x: [0], y: [1], color: RED, textFormat: textFormat as never })).toThrow(
      /^bar: textFormat takes a function$/,
    );
});

const lone = (x: number, y: number, dodge: string, o: Partial<BarOptions> = {}) =>
  bar({ x: [x], y: [y], dodge, color: RED, text: () => TEXT, ...o });
const twoDodges = (y2 = 100) => [lone(0, 100, 'g0'), lone(1, y2, 'g1')];

test('labels of separate dodges and of two bars at one place are tested against the labels beside them', () => {
  const w = textWidth(TEXT);
  // Two dodges of one bar each, a category apart: neither sees the other's bar in its own slot.
  expect(w).toBeGreaterThan(26);
  expect(stepOf(twoDodges(), 100)).toEqual(all(2, 'rotate(-90deg)'));
  expect(stepOf(twoDodges(), 40)).toEqual([]);
  expect(stepOf(twoDodges(), 4 * (w + 2))).toEqual(all(2, 'level'));
  // Two bars of one series at one place meet whatever the step.
  const twice = { x: [0, 0, 2, 3], y: [100, 100, 100, 100], dodge: 'd', color: RED, text: () => 'ab' };
  expect(stepOf([bar(twice)], 800)).toEqual([]);
  expect(stepOf([bar({ ...twice, textOverlap: 'drop' })], 800).length).toBe(3);
});

test('labels of one orientation at distinct places take the step from the distance between places, not where the bars end', () => {
  const w = textWidth(TEXT);
  // 25 px between places holds no level label, and 50 px between ends lifts one level box clear of the other.
  expect(w).toBeGreaterThan(26);
  for (const width of [40, 100, 4 * (w + 2)])
    expect(stepOf(twoDodges(150), width), String(width)).toEqual(stepOf(twoDodges(100), width));
  expect(stepOf(twoDodges(150), 100)).toEqual(all(2, 'rotate(-90deg)'));
  // No memory: one value moved under a fixed domain leaves the step where a chart mounted with it has it.
  const el = uiHost();
  const chart = plot(el, { ...BANDS, width: 100, marks: twoDodges(100) });
  expect(labelsOf(el).map(d => d.style.transform || 'level')).toEqual(all(2, 'rotate(-90deg)'));
  chart.update({ marks: twoDodges(150) });
  expect(labelsOf(el).map(d => d.style.transform || 'level')).toEqual(all(2, 'rotate(-90deg)'));
  // Lying: rows 10 px apart hold no line, whatever lifts one end 50 px clear of the other.
  expect(textWidth('ab')).toBeLessThan(40);
  const rows = (x2: number) =>
    [0, 1].map(y =>
      bar({ x: [y ? x2 : 100], y: [y], horizontal: true, dodge: `h${y}`, color: RED, text: () => 'ab' }),
    );
  const frame = {
    ...BANDS,
    height: 40,
    x: { domain: [0, 200], label: '' },
    y: { domain: [-0.5, 3.5], label: '' },
  } satisfies Partial<Options>;
  expect(stepOf(rows(150), 200, frame)).toEqual([]);
  expect(stepOf(rows(100), 200, frame)).toEqual([]);
  expect(stepOf(rows(150), 200, { ...frame, height: 160 })).toEqual(all(2, 'level'));
});

const SIGNED = { y: { domain: [-200, 200] as [number, number], label: '' } };
// An upright label above y 100 at x 1 runs 16 px over its end, and 150 ± w / 2 px across: a lying bar from x 0 to 0.9
// on the row of y 108, too thin to hold its label, writes it from 144 px on that row.
const lyingAt = (y: number) => lone(0.9, y, 'h', { horizontal: true });
test.each<[string, () => Mark[], Partial<Options>, string[]]>([
  ['one sign at one category', () => [lone(1, 100, 'a'), lone(1, 100, 'b')], {}, []],
  ['two signs at one category', () => [lone(1, 100, 'a'), lone(1, -100, 'b')], SIGNED, all(2, 'level')],
  [
    'two signs at a repeated x of one dodge',
    () => [bar({ x: [1, 1], y: [100, -100], dodge: 'd', color: RED, text: () => TEXT })],
    SIGNED,
    all(2, 'level'),
  ],
  ['upright and lying on one place', () => [lone(1, 100, 'a'), lyingAt(108)], {}, []],
  ['upright and lying apart', () => [lone(1, 100, 'a'), lyingAt(30)], {}, all(2, 'level')],
  ['separate dodges a category apart', () => [lone(0, 100, 'a'), lone(1, 100, 'b')], {}, all(2, 'level')],
])(
  'the crowded labels chosen never meet as written, and labels that never meet are all written: %s',
  (_, marks, extra, step) => expect(stepOf(marks(), 400, extra)).toEqual(step),
);

test('a reveal shows only the labels of the step, each once its box is uncovered', () => {
  fakeClock();
  const el = uiHost();
  let chart!: Internals;
  const w = textWidth(TEXT);
  plot(el, {
    ...BANDS,
    width: 4 * (3 * w + 6),
    marks: dodged(3),
    use: [animate({ duration: 600 }), c => ((chart = c), { destroy() {} })],
  });
  const labels = labelsOf(el);
  expect(labels.map(d => d.style.transform)).toEqual(all(12, 'rotate(-90deg)'));
  expect(labels.map(d => d.style.visibility)).toEqual(all(12, 'hidden'));
  chart.reveal(1);
  expect(labels.map(d => d.style.visibility)).toEqual(all(12, ''));
});

test('a level bar label carries no angle, as before', () => {
  let seen: { rotate?: number }[] = [];
  const kept = bar({ ...UP, color: RED, text: () => 'abc' });
  plot(host(), {
    ...TURN,
    marks: [
      {
        ...kept,
        prepare: v => {
          const p = kept.prepare(v);
          seen = p.labels ?? [];
          return p;
        },
      } as Mark,
    ],
  });
  expect(seen).toHaveLength(1);
  expect(seen[0]).not.toHaveProperty('rotate');
  expect(seen[0]).not.toHaveProperty('align');
});

test('a stack gets one label, the net sum of its shown members, at the end its sign points to', () => {
  const calls: number[] = [];
  const stacked = (hidden: string[]) => {
    const el = host();
    const text = (i: number, v: number) => (calls.push(v), `net ${v}`);
    plot(el, {
      ...frame,
      y: { domain: [-10, 10], label: '' },
      hidden,
      marks: [
        bar({ x: [5], y: [5], stack: 's', color: RED, label: 'up', text }),
        bar({ x: [5], y: [-3], stack: 's', color: BLUE, label: 'down', text }),
        bar({ x: [5], y: [1], stack: 's', color: GREEN, label: 'more', text }),
      ],
    });
    return barLabels(el).map(({ text, mid, top }) => [text, mid, top]);
  };
  expect(stacked([])).toEqual([['net 3', 50, 4]]);
  expect(calls).toEqual([3]);
  expect(stacked(['more'])).toEqual([['net 2', 50, 9]]);
  expect(stacked(['up'])).toEqual([['net -2', 50, 65]]);
  expect(stacked(['up', 'more'])).toEqual([['net -3', 50, 65]]);
  expect(calls).toEqual([3, 2, -2, -3]);
});

test('a lying stack labels its net sum beside the end its sign points to, never inside its last member', () => {
  const text = (_: number, v: number) => `net ${v}`;
  const stacked = (hidden: string[]) => {
    const el = uiHost();
    plot(el, {
      ...frame,
      width: 400,
      x: { domain: [-20, 20], label: '' },
      y: { domain: [-0.5, 0.5], label: '' },
      hidden,
      marks: [
        bar({ x: [12], y: [0], stack: 's', horizontal: true, color: RED, label: 'up', text }),
        bar({ x: [-8], y: [0], stack: 's', horizontal: true, color: BLUE, label: 'down', text }),
      ],
    });
    return barLabels(el).map(({ text, left, color }) => [text, left, color]);
  };
  const near = (v: number) => expect.closeTo(v, 0);
  expect(stacked([])).toEqual([['net 4', 324, '']]);
  expect(stacked(['down'])).toEqual([['net 12', 324, '']]);
  expect(stacked(['up'])).toEqual([['net -8', near(116 - textWidth('net -8')), '']]);
});

test.each([false, true])(
  'at an 11px font and no margin a zero bar keeps its label, upright and lying (axis titles: %s)',
  titled => {
    const label = titled ? 'title' : '';
    const labelled = (options: Partial<Options>) => {
      const el = host();
      el.style.setProperty('--swiftplot-font-size', '11px');
      plot(el, { width: 200, height: 150, marks: [], ...options });
      return barLabels(el).map(l => l.text);
    };
    const text = () => 'zero';
    expect(
      labelled({
        x: { domain: [0, 10], label },
        y: { domain: [0, 1], label },
        marks: [bar({ x: [5], y: [0], color: RED, text })],
      }),
    ).toEqual(['zero']);
    expect(
      labelled({
        x: { domain: [0, 10], label },
        y: { domain: [0, 1], label },
        marks: [bar({ x: [0], y: [0.5], horizontal: true, color: RED, text })],
      }),
    ).toEqual(['zero']);
    expect(
      labelled({
        x: { domain: [0, 10], label },
        y: { domain: [0, 0.7], label },
        marks: [bar({ x: [5], y: [0.7], color: RED, text: () => 'top' })],
      }),
    ).toEqual(['top']);
    expect(
      labelled({
        x: { domain: [0, 0.7], label },
        y: { domain: [0, 1], label },
        marks: [bar({ x: [0.7], y: [0.5], horizontal: true, color: RED, text: () => 'end' })],
      }),
    ).toEqual(['end']);
  },
);

test.each([
  [150.75, 1],
  [150.75, 2],
  [149.9999995, 1],
])('a zero bar keeps its label on a chart %d px tall with no bottom margin (dpr %d)', (height, dpr) => {
  vi.stubGlobal('devicePixelRatio', dpr);
  onTestFinished(() => void vi.unstubAllGlobals());
  const el = host();
  plot(el, {
    width: 200,
    height,
    margin: { top: 20, right: 0, bottom: 0, left: 0 },
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [bar({ x: [5], y: [0], color: RED, text: () => 'zero' })],
  });
  expect(labelsOf(el).map(d => d.textContent)).toEqual(['zero']);
});

test.each([11, 13])(
  'an upright bar ending within a label of the canvas top keeps its label, inside (font %dpx)',
  size => {
    for (let end = 10; end <= 20; end += 0.25) {
      const el = host();
      el.style.setProperty('--swiftplot-font-size', `${size}px`);
      plot(el, {
        width: 200,
        height: 150,
        margin: { top: 0, right: 0, bottom: 20, left: 0 },
        x: { domain: [0, 10], label: '' },
        y: { domain: [0, 1], label: '' },
        marks: [bar({ x: [5], y: [1 - end / 130], color: RED, text: () => 'top' })],
      });
      expect(
        labelsOf(el).map(d => d.textContent),
        String(end),
      ).toEqual(['top']);
    }
  },
);

test.each([
  ['11px', ''],
  ['13px', 'title'],
])(
  "a zero bar's label ends at a baseline that falls between pixels (font %s, axis titles '%s')",
  (size, label) => {
    const el = host();
    el.style.setProperty('--swiftplot-font-size', size);
    let bottom = 0;
    plot(el, {
      width: 200,
      height: 150,
      x: { domain: [0, 10], label },
      y: { domain: [0, 1], label },
      marks: [bar({ x: [5], y: [0], color: RED, text: () => 'zero' })],
      use: [onLayoutOf(l => (bottom = l.height - l.margin.bottom))],
    });
    expect(bottom % 1).not.toBe(0);
    const zero = labelsOf(el).find(d => d.textContent === 'zero')!;
    expect(parseFloat(zero.style.top) + zero.getBoundingClientRect().height).toBeLessThanOrEqual(
      bottom + 0.5,
    );
  },
);

test('a lying bar labels inside its far end in white when it fits with 8 px to spare, else beside it', () => {
  const w = textWidth('label');
  const [fits, tight] = [Math.ceil(w) + 10, Math.floor(w) + 6];
  const el = uiHost();
  plot(el, {
    ...frame,
    width: 200,
    x: { domain: [-100, 100], label: '' },
    marks: [
      bar({
        x: [fits, -fits, tight, -tight],
        y1: [0.78, 0.53, 0.28, 0.03],
        y2: [0.96, 0.71, 0.46, 0.21],
        color: RED,
        text: () => 'label',
      }),
    ],
  });
  const near = (v: number) => expect.closeTo(v, 0);
  expect(barLabels(el).map(({ left, top, color }) => [left, top, color])).toEqual([
    [near(100 + fits - 4 - w), 5, WHITE_TEXT],
    [near(100 + tight + 4), 55, ''],
    [near(100 - tight - 4 - w), 80, ''],
    [near(100 - fits + 4), 30, WHITE_TEXT],
  ]);
});

test('a bar label is white only when its text width by 16 px fits the drawn bar, upright or lying', () => {
  const label = (o: BarOptions) => {
    const el = host();
    plot(el, { ...frame, marks: [bar({ ...o, text: () => 'ab' })] });
    return barLabels(el).map(l => l.color);
  };
  const cases: [string, BarOptions, string][] = [
    ['upright, fits', { x1: [4], x2: [6], y: [1], color: RED }, WHITE_TEXT],
    ['upright, too short across', { x1: [4.95], x2: [5.05], y: [1], color: RED }, ''],
    ['upright, too thin', { x1: [4], x2: [6], y1: [0.9], y2: [1], color: RED }, ''],
    ['lying, fits', { x: [8], y1: [0.4], y2: [0.6], color: RED }, WHITE_TEXT],
    ['lying, too short', { x: [0.5], y1: [0.4], y2: [0.6], color: RED }, ''],
    ['lying, too thin', { x: [8], y1: [0.49], y2: [0.51], color: RED }, ''],
  ];
  for (const [name, o, color] of cases) expect([name, label(o)]).toEqual([name, [color]]);
});

const DARK_INK = 'rgb(102, 102, 119)';
const insideBar = (
  o: Partial<BarOptions>,
  { lying = false, vars = {}, scheme = 'light', theme = light } = {},
) => {
  const el = varHost(vars);
  el.style.colorScheme = scheme;
  const at = lying ? { x: [8], y1: [0.4], y2: [0.6] } : { x1: [4], x2: [6], y: [1] };
  const chart = plot(el, {
    ...frame,
    theme,
    marks: [bar({ ...at, color: RED, ...o, text: () => 'ab' } as BarOptions)],
  });
  return { el, chart, colors: () => barLabels(el).map(l => l.color) };
};

test('a label inside a bar is dark on a light fill and white on a dark one, upright or lying', () => {
  const cases: [string, Partial<BarOptions>, string][] = [
    ['a light colour', { color: PALE }, DARK_INK],
    ['a dark colour', { color: NAVY }, WHITE_TEXT],
    ['white', { color: '#fff' }, DARK_INK],
    ['black', { color: '#000' }, WHITE_TEXT],
    ['the darkest grey that stays white', { color: '#a8a8a8' }, WHITE_TEXT],
    ['the lightest grey that turns dark', { color: '#a9a9a9' }, DARK_INK],
    ['a light colour the canvas reads as no hex', { color: 'rgba(253, 230, 138, 0.5)' }, DARK_INK],
    ['a light colour outside sRGB syntax', { color: 'color(display-p3 1 0.95 0.6)' }, DARK_INK],
    ['a variable that resolves light', { color: 'var(--pale)' }, DARK_INK],
    ['light-dark() on its light side', { color: `light-dark(${PALE}, ${NAVY})` }, DARK_INK],
    ['a light fill over a dark colour', { color: NAVY, fill: PALE }, DARK_INK],
    ['a dark fill over a light colour', { color: PALE, fill: NAVY }, WHITE_TEXT],
    ['a blend of a light colour', { color: PALE, fill: gradient(0.4, 1) }, DARK_INK],
    ['a blend of light stops over a dark colour', { color: NAVY, fill: gradient(PALE, PALE) }, DARK_INK],
    ['a blend of dark stops over white', { color: '#fff', fill: gradient('#444', '#444') }, WHITE_TEXT],
    ['transparent', { color: 'transparent' }, ''],
    ['none', { color: 'none' }, ''],
  ];
  for (const lying of [false, true])
    for (const [name, o, color] of cases)
      expect([lying, name, insideBar(o, { lying, vars: { '--pale': PALE } }).colors()]).toEqual([
        lying,
        name,
        [color],
      ]);
});

test('a label beside or above a light bar keeps the theme text colour', () => {
  const el = host();
  plot(el, {
    ...frame,
    y: { domain: [0, 2], label: '' },
    marks: [bar({ x1: [4], x2: [6], y: [1], color: PALE, text: () => 'ab' })],
  });
  expect(barLabels(el).map(l => l.color)).toEqual(['']);
  const lying = host();
  plot(lying, { ...frame, marks: [bar({ x: [0.5], y1: [0.4], y2: [0.6], color: PALE, text: () => 'ab' })] });
  expect(barLabels(lying).map(l => l.color)).toEqual(['']);
});

test('a label inside a blended bar takes the ink of the blend at its value end, upright or lying', () => {
  for (const lying of [false, true]) {
    const toward = lying ? 'right' : 'down';
    const ends = (from: string, to: string) =>
      insideBar({ color: RED, fill: gradient(from, to, toward) }, { lying }).colors();
    expect([lying, ends(PALE, NAVY), ends(NAVY, PALE)]).toEqual(
      lying ? [lying, [WHITE_TEXT], [DARK_INK]] : [lying, [DARK_INK], [WHITE_TEXT]],
    );
  }
});

test("with theme 'dark' a label inside a light bar is the dark ink, and one inside a bar with no fill the theme's text", () => {
  expect(insideBar({ color: PALE }, { theme: dark }).colors()).toEqual([DARK_INK]);
  expect(insideBar({ color: NAVY }, { theme: dark }).colors()).toEqual([WHITE_TEXT]);
  for (const color of ['transparent', 'none']) {
    const { el, colors } = insideBar({ color }, { theme: dark });
    expect(colors()).toEqual(['']);
    expect(getComputedStyle(labelsOf(el)[0]!).color).toBe('rgb(170, 178, 192)');
  }
});

test('a label inside a light-dark() bar follows the colour scheme, and a bar updated to another colour', () => {
  const { el, chart, colors } = insideBar({ color: `light-dark(${PALE}, ${NAVY})` });
  expect(colors()).toEqual([DARK_INK]);
  el.style.colorScheme = 'dark';
  chart.update({ theme: { ...light } });
  expect(colors()).toEqual([WHITE_TEXT]);
  chart.update({ marks: [bar({ x1: [4], x2: [6], y: [1], color: PALE, text: () => 'ab' })] });
  expect(colors()).toEqual([DARK_INK]);
});

test('a label inside a WebGL bar takes the ink of its colour', () => {
  for (const [color, ink] of [
    [PALE, DARK_INK],
    [NAVY, WHITE_TEXT],
  ] as const) {
    const el = host();
    const big = oneBar(color, 20_000).options as BarOptions;
    plot(el, { ...frame, marks: [bar({ ...big, text: i => (i ? '' : 'ab') })] });
    expect(barLabels(el).map(l => l.color)).toEqual([ink]);
    expect(pixel(el, 50, 50, 1)).toEqual(color === PALE ? [253, 230, 138, 255] : [30, 58, 138, 255]);
  }
});

test("a stack's total inside a member under the last is inked for that member's dimmed fill, the same box re-inked, on the canvas and the WebGL layer", () => {
  const surface = [0x1a, 0x1a, 0x1a];
  for (const n of [1, 10_000]) {
    const el = uiHost();
    const member = (label: string, color: string, y: number) =>
      bar({ x: [5], y: [y], width: 4, stack: 's', color, label, text: () => 'ab' });
    const zeros = new Float64Array(n);
    const many = bar({ x1: zeros, x2: zeros.map(() => 0.1), y: zeros, color: BLUE, label: 'C' });
    const chart = plot(el, {
      ...frame,
      y: { domain: [-1, 1], label: '' },
      theme: dark,
      dim: 0.3,
      marks: [member('A', PALE, 1), member('B', NAVY, -0.4), many],
    });
    const nth = n > 1 ? 1 : 0;
    expect(el.querySelectorAll('canvas')[1]?.style.display ?? 'none', String(n)).toBe(n > 1 ? '' : 'none');
    const read = () => {
      const [label] = barLabels(el);
      return [
        label!.color,
        contrastOn(label!.color, pixel(el, 50, 10, nth), surface),
        label!.top,
        label!.left,
      ] as const;
    };
    const [full, plain, top, left] = read();
    expect(full, String(n)).toBe(DARK_INK);
    expect(plain).toBeGreaterThan(4.5);
    chart.update({ focused: 'B' });
    const [dimmed, faint, ...at] = read();
    expect(dimmed, String(n)).toBe(WHITE_TEXT);
    expect(faint).toBeGreaterThan(4.5);
    expect(at).toEqual([top, left]);
    chart.update({ focused: 'A' });
    expect(read()[0]).toBe(full);
    chart.update({ focused: 'B', selected: [{ id: 'A', rows: [0] }] });
    expect(read()[0], 'selected').toBe(full);
    chart.update({ focused: null, selected: [] });
    expect(read()).toEqual([full, plain, top, left]);
  }
});

test('dodged bars and a stack write inside each bar in the ink of the bar the label ends in', () => {
  const dodged = host();
  plot(dodged, {
    ...frame,
    marks: [PALE, NAVY].map(color => bar({ x: [5], y: [1], width: 4, dodge: 'd', color, text: () => 'ab' })),
  });
  expect(barLabels(dodged).map(l => [l.mid < 50, l.color])).toEqual([
    [true, DARK_INK],
    [false, WHITE_TEXT],
  ]);
  const stacked = (colors: string[], values: number[], lying = false, gaps: (number | undefined)[] = []) => {
    const el = host();
    const values_ = { domain: [-1, 1] as [number, number], label: '' };
    plot(el, {
      ...frame,
      ...(lying ? { x: values_, y: { domain: [0, 10] as [number, number], label: '' } } : { y: values_ }),
      marks: colors.map((color, i) =>
        bar({
          ...(lying ? { y: [5], x: [values[i]!], horizontal: true } : { x: [5], y: [values[i]!] }),
          width: 4,
          gap: gaps[i],
          stack: 's',
          color,
          text: () => 'ab',
        }),
      ),
    });
    return barLabels(el).map(l => l.color);
  };
  for (const lying of [false, true]) {
    expect([lying, stacked([NAVY, PALE], [0.5, 0.5], lying)]).toEqual([lying, [DARK_INK]]);
    expect([lying, stacked([PALE, NAVY], [0.5, 0.5], lying)]).toEqual([lying, [WHITE_TEXT]]);
  }
  // The total ends in the last member on its side of zero, not in the last member, which lies on the other.
  expect(stacked([PALE, NAVY], [1, -0.4])).toEqual([DARK_INK]);
  expect(stacked([NAVY, PALE], [1, -0.4])).toEqual([WHITE_TEXT]);
  // The label is fitted on the member it is inked on, not on a sliver of the last one.
  for (const lying of [false, true]) {
    expect([lying, stacked([NAVY, PALE], [1, -0.01], lying)]).toEqual([lying, [WHITE_TEXT]]);
    expect([lying, stacked([PALE, NAVY], [1, -0.01], lying)]).toEqual([lying, [DARK_INK]]);
    expect([lying, stacked([NAVY, PALE], [-1, 0.01], lying)]).toEqual([lying, [WHITE_TEXT]]);
    // Each member keeps its own gap, none when it has none.
    expect([lying, stacked([NAVY, PALE], [1, -0.01], lying, [undefined, 40])]).toEqual([lying, [WHITE_TEXT]]);
    expect([lying, stacked([NAVY, PALE], [1, -0.01], lying, [40, 0])]).toEqual([lying, ['']]);
  }
});

test('a label inside a slice, a funnel stage, a treemap cell and a sunburst ring takes the ink of its own shade', () => {
  const inks = (options: Options) => {
    const el = host();
    plot(el, { width: 300, height: 300, margin: { top: 0, right: 0, bottom: 0, left: 0 }, ...options });
    return labelsOf(el).map(d => [d.textContent, d.style.color]);
  };
  const two = { values: [1, 1], colors: [PALE, NAVY], text: (i: number) => `n${i}` };
  const both = [
    ['n0', DARK_INK],
    ['n1', WHITE_TEXT],
  ];
  expect(inks({ frame: 'polar', marks: [arcs(two)] })).toEqual(both);
  expect(inks({ frame: 'blank', marks: [funnel(two)] })).toEqual(both);
  // A blend paints every stage from the first colour.
  expect(inks({ frame: 'blank', marks: [funnel({ ...two, fill: gradient(1, 0.6) })] })).toEqual([
    ['n0', DARK_INK],
    ['n1', DARK_INK],
  ]);
  // Each label is inked for the blend where it stands, not for the colour the blend leaves unused.
  expect(
    inks({ frame: 'blank', marks: [funnel({ ...two, colors: ['#fff'], fill: gradient('#444', '#444') })] }),
  ).toEqual([
    ['n0', WHITE_TEXT],
    ['n1', WHITE_TEXT],
  ]);
  expect(inks({ frame: 'blank', marks: [funnel({ ...two, fill: gradient(PALE, NAVY) })] })).toEqual([
    ['n0', DARK_INK],
    ['n1', WHITE_TEXT],
  ]);
  for (const [frame, mark] of [
    ['blank', treemap],
    ['polar', sunburst],
  ] as const) {
    const seen = inks({ frame, marks: [mark({ ...twigs, colors: [PALE, NAVY] })] });
    expect(seen.length).toBeGreaterThan(1);
    expect(seen).toContainEqual(['B', WHITE_TEXT]);
    for (const [text, color] of seen)
      expect([text, color]).toEqual([text, text === 'B' ? WHITE_TEXT : DARK_INK]);
  }
  // A lone root is grey, #999, on which white has more contrast than the dark ink.
  const lone = fromTree({ name: 'All', children: [{ name: 'X', value: 1 }] });
  expect(inks({ frame: 'polar', marks: [sunburst({ ...lone, colors: [NAVY] })] })).toEqual([
    ['All', WHITE_TEXT],
    ['X', WHITE_TEXT],
  ]);
});

test("with theme 'dark' a label inside a light slice is the dark ink, and on dark slices white as on 0.8.0", () => {
  const el = host();
  plot(el, {
    ...pie,
    width: 300,
    height: 300,
    theme: dark,
    marks: [arcs({ values: [1, 1, 1], colors: [PALE, RED, BLUE], text: (i: number) => `n${i}` })],
  });
  expect(Object.fromEntries(labelsOf(el).map(d => [d.textContent, d.style.color]))).toEqual({
    n0: DARK_INK,
    n1: WHITE_TEXT,
    n2: WHITE_TEXT,
  });
});

test('a label inside a shape painted see-through takes the ink of its colour blended over the surface', () => {
  const half = 'rgba(253, 230, 138, 0.5)';
  // Over #1a1a1a at half its strength the light colour is a mid tone, which white reads better on.
  for (const [o, ink] of [
    [{ color: PALE, alpha: 0.5 }, WHITE_TEXT],
    [{ color: half }, WHITE_TEXT],
    [{ color: half, alpha: 0.5 }, WHITE_TEXT],
    [{ color: PALE, alpha: 0.99 }, DARK_INK],
    [{ color: PALE, alpha: 0 }, ''],
  ] as const)
    expect([o, insideBar(o, { theme: dark }).colors()]).toEqual([o, [ink]]);
  // Over white a dark colour at a third of its strength is a light tint.
  expect(insideBar({ color: NAVY, alpha: 0.3 }).colors()).toEqual([DARK_INK]);
  expect(insideBar({ color: NAVY, alpha: 0.3 }, { lying: true }).colors()).toEqual([DARK_INK]);
  const stacked = (alpha: number) => {
    const el = host();
    plot(el, {
      ...frame,
      theme: dark,
      y: { domain: [-1, 1], label: '' },
      marks: [NAVY, PALE].map((color, i) =>
        bar({ x: [5], y: [0.5], width: 4, stack: 's', color, alpha: i ? alpha : 1, text: () => 'ab' }),
      ),
    });
    return barLabels(el).map(l => l.color);
  };
  expect(stacked(1)).toEqual([DARK_INK]);
  expect(stacked(0.5)).toEqual([WHITE_TEXT]);
  const inks = (options: Options) => {
    const el = host();
    plot(el, {
      width: 300,
      height: 300,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      theme: dark,
      ...options,
    });
    return labelsOf(el).map(d => d.style.color);
  };
  const one = { values: [1], colors: [PALE], text: () => 'n' };
  const lone = fromTree({ name: 'A', value: 1 });
  for (const [frame, make] of [
    ['polar', (alpha: number) => arcs({ ...one, alpha })],
    ['blank', (alpha: number) => funnel({ ...one, alpha })],
    ['blank', (alpha: number) => treemap({ ...lone, colors: [PALE], alpha })],
    ['polar', (alpha: number) => sunburst({ ...lone, colors: [PALE], alpha })],
  ] as const)
    for (const [alpha, ink] of [
      [1, DARK_INK],
      [0.5, WHITE_TEXT],
    ] as const) {
      const mark = make(alpha);
      expect([mark.type, alpha, inks({ frame, marks: [mark] })]).toEqual([mark.type, alpha, [ink]]);
    }
  expect(
    inks({ frame: 'polar', marks: [arcs({ ...one, values: [1, 1], colors: [PALE], sweep: 0 })] }),
  ).toEqual([WHITE_TEXT, WHITE_TEXT]);
  expect(inks({ frame: 'blank', marks: [treemap({ ...lone, colors: [PALE], shade: 0.2 })] })).toEqual([
    WHITE_TEXT,
  ]);
});

test("a deep sunburst's faded outer rings take the ink of the colour they are painted in, on either theme", () => {
  const chain = fromTree({
    name: 'A',
    children: [{ name: 'B', children: [{ name: 'C', children: [{ name: 'D', value: 1 }] }] }],
  });
  const inks = (colors: string[], o: { theme?: typeof dark; shade?: number } = {}) => {
    const el = host();
    plot(el, {
      width: 300,
      height: 300,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      theme: o.theme,
      frame: 'polar',
      marks: [sunburst({ ...chain, colors, shade: o.shade })],
    });
    return Object.fromEntries(labelsOf(el).map(d => [d.textContent, d.style.color]));
  };
  // Rings painted at 1, 0.85, 0.7 and 0.55: over #1a1a1a only the last is dark enough for white.
  expect(inks([PALE], { theme: dark })).toEqual({ A: WHITE_TEXT, B: DARK_INK, C: DARK_INK, D: WHITE_TEXT });
  // The lone root is grey. Over white the first palette colour fades from one white reads on to a tint the dark ink does.
  expect(inks([palette[0]!])).toEqual({ A: WHITE_TEXT, B: WHITE_TEXT, C: WHITE_TEXT, D: DARK_INK });
  // A shade replaces the fade: the disc at the centre is full, the outer ring near the rim faint.
  expect(inks([PALE], { theme: dark, shade: 0.2 })).toEqual({
    A: WHITE_TEXT,
    B: DARK_INK,
    C: WHITE_TEXT,
    D: WHITE_TEXT,
  });
});

test('every colour of both palettes keeps a white label inside its shape', () => {
  for (const color of [...palette, ...paletteDark])
    expect([color, insideBar({ color }).colors()]).toEqual([color, [WHITE_TEXT]]);
});

test('toBlob draws a label inside a bar in the ink chosen for it', async () => {
  for (const [color, ink] of [
    [PALE, (p: number[]) => p[0]! < 150 && p[1]! < 150 && p[2]! < 150],
    [NAVY, (p: number[]) => p[0]! > 240 && p[1]! > 240 && p[2]! > 240],
  ] as const) {
    const { el, chart } = insideBar({ color });
    const png = await decode(await toBlob(chart, { scale: 1 }));
    expect([color, inBox(png, boxIn(el, labelsOf(el)[0]!)).some(ink)]).toEqual([color, true]);
  }
});

test('on a reversed value axis a bar labels and rounds the end its value reaches on screen, upright or lying', () => {
  const w = textWidth('ab');
  expect(w + 8).toBeLessThanOrEqual(25);
  const near = (v: number) => expect.closeTo(v, 0);
  for (const lying of [false, true])
    for (const reversed of [false, true])
      for (const v of [5, -5]) {
        const el = uiHost();
        const values: Axis = { domain: reversed ? [10, -10] : [-10, 10], label: '' };
        plot(el, {
          ...frame,
          grid: false,
          ...(lying ? { x: values } : { y: values }),
          marks: [
            bar({
              ...(lying ? { x: [v], y1: [0.4], y2: [0.6] } : { x1: [4], x2: [6], y: [v] }),
              radius: 6,
              color: RED,
              text: () => 'ab',
            }),
          ],
        });
        const ahead = v > 0 !== reversed;
        const end = lying ? (ahead ? 75 : 25) : ahead ? 25 : 75;
        const [tip, root] = ahead === lying ? [end - 1, 50] : [end, 49];
        const corners = lying
          ? [pixel(el, tip, 40)[3], pixel(el, root, 40)]
          : [pixel(el, 40, tip)[3], pixel(el, 40, root)];
        const placed = barLabels(el).map(l => (lying ? [l.left, l.top, l.color] : [l.mid, l.top, l.color]));
        const expected = lying
          ? [near(ahead ? end - 4 - w : end + 4), 42, WHITE_TEXT]
          : [50, ahead ? end - 16 : end, ''];
        expect([lying, reversed, v, corners, placed]).toEqual([
          lying,
          reversed,
          v,
          [0, RED_PIXEL],
          [expected],
        ]);
      }
});

test('a bar with a missing bound is not labelled, upright or lying', () => {
  const seen: number[] = [];
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      bar({
        x1: [NaN, 2, 4],
        x2: [2, 3, 5],
        y1: [0, NaN, 0],
        y2: [1, 1, 0.5],
        color: RED,
        text: i => (seen.push(i), 'up'),
      }),
      bar({ x: [5, 5], y1: [NaN, 0.1], y2: [0.9, 0.2], color: BLUE, text: i => (seen.push(10 + i), 'side') }),
    ],
  });
  expect(seen).toEqual([2, 11]);
  expect(
    barLabels(el)
      .map(l => l.text)
      .sort(),
  ).toEqual(['side', 'up']);
});

test('a bar near the largest double keeps its label', () => {
  const el = host();
  plot(el, {
    ...frame,
    y: { domain: [0, 1.5e308], label: '' },
    marks: [bar({ x1: [4], x2: [6], y: [1e308], color: RED, text: () => 'huge' })],
  });
  expect(barLabels(el).map(l => l.text)).toEqual(['huge']);
});

test('bars drawn by WebGL carry their labels too', () => {
  const el = host();
  plot(el, {
    ...frame,
    marks: [
      bar({ x1: padded(2, 6), x2: padded(4, 8), y: padded(0.5, 1), color: BLUE, text: (_, v) => `${v}` }),
    ],
  });
  expect(pixel(el, 30, 75, 1)).toEqual([0, 0, 255, 255]);
  expect(barLabels(el).map(({ text, mid, top, color }) => [text, mid, top, color])).toEqual([
    ['1', 70, 0, WHITE_TEXT],
    ['0.5', 30, 34, ''],
  ]);
});
const widestIn = (family: string, labels: readonly string[], doc = document) =>
  Math.max(...labels.map(s => measured(family, s, 12, doc)));
/** A generic family whose width of these labels differs from system-ui's by at least one glyph; no named font is assumed. */
const otherFamily = (labels: readonly string[]) =>
  ['monospace', 'serif', 'cursive'].find(
    f => Math.abs(widestIn(f, labels) - widestIn(UI, labels)) >= measured(UI, 'x'),
  );
const FRUIT = ['apple crumble', 'pears', 'quince jelly'];
const fruity = (onLayout?: (l: Layout) => void): Options => ({
  width: 300,
  height: 200,
  x: { domain: [0, 10], label: '' },
  y: band({ label: '', categories: FRUIT }),
  marks: [line({ x: [0, 10], y: [0, 2], color: RED, label: 'fruit' })],
  use: onLayout && [onLayoutOf(onLayout)],
});

test("a chart's text is in its element's family: tick labels, legend, tooltip, labels and the table", ({
  skip,
}) => {
  const family = otherFamily(FRUIT);
  if (!family) return skip('no generic family measures differently from system-ui here');
  const el = inFamily(family);
  plot(el, {
    ...fruity(),
    marks: [...fruity().marks, labelled([{ x: 150, y: 100, text: 'note' }])],
    use: [
      legend(),
      tooltip({ mode: 'x', title: String, value: String }),
      table({ mode: 'x', title: String, value: String }),
    ],
  });
  hover(el, 150, 100);
  const tip = tipBoxOf(el)!;
  expect(tipOf(el)()).toBe(true);
  const leaves = textLeaves(el);
  for (const text of ['pears', 'fruit', 'note', 'View data'])
    expect(leaves.map(e => e.textContent)).toContain(text);
  expect(leaves.filter(e => tip.contains(e))).not.toEqual([]);
  const want = getComputedStyle(el).fontFamily;
  expect(want).not.toBe(getComputedStyle(uiHost()).fontFamily);
  for (const e of leaves)
    expect([e.textContent, getComputedStyle(e).fontFamily]).toEqual([e.textContent, want]);
});

test('margins, thinning and legend rows are measured in the family of the chart, and two charts with two fonts share no widths', ({
  skip,
}) => {
  const family = otherFamily(FRUIT);
  if (!family) return skip('no generic family measures differently from system-ui here');
  const [a, b] = [vi.fn(), vi.fn()];
  plot(inFamily(family), fruity(a));
  plot(uiHost(), fruity(b));
  expect(leftOf(a)).toBe(14 + Math.ceil(widestIn(family, FRUIT)));
  expect(leftOf(b)).toBe(14 + Math.ceil(widestIn(UI, FRUIT)));
  expect(leftOf(a)).not.toBe(leftOf(b));

  const names = Array.from({ length: 30 }, (_, i) => `name ${String.fromCharCode(97 + (i % 26))}${i}`);
  const wide = otherFamily(names);
  if (!wide) return skip('no generic family measures these names differently from system-ui here');
  const count = (length: number, fam: string) =>
    Math.ceil(
      names.length / Math.ceil(names.length / Math.max(1, Math.floor(length / (widestIn(fam, names) + 16)))),
    );
  const thinned = (el: HTMLElement, width: number) => {
    const onLayout = vi.fn();
    plot(el, {
      width,
      height: 100,
      x: band({ label: '', categories: names }),
      y: { domain: [0, 1], label: '' },
      marks: [],
      use: [onLayoutOf(onLayout)],
    });
    const { margin } = onLayout.mock.lastCall![0] as Layout;
    return [
      textLeaves(el).filter(e => names.includes(e.textContent!)).length,
      width - margin.left - margin.right,
    ] as const;
  };
  let width = 200;
  for (; width <= 1000; width += 10) {
    const [[shownOther, other], [shownUi, ui]] = [thinned(inFamily(wide), width), thinned(uiHost(), width)];
    expect(shownOther).toBe(count(other, wide));
    expect(shownUi).toBe(count(ui, UI));
    if (shownOther !== shownUi) break;
  }
  expect(width, 'some width thins the two families differently').toBeLessThanOrEqual(1000);

  const labels = ['alpha beta', 'gamma delta'];
  const need = (fam: string) => 16 * 2 + 14 + labels.reduce((s, l) => s + measured(fam, l), 0);
  const room = Math.round((need(family) + need(UI)) / 2) + 20;
  const rows = (el: HTMLElement) => {
    plot(el, {
      width: room,
      height: 200,
      margin: { top: 10, right: 10, bottom: 10, left: 10 },
      marks: labels.map(label => line({ x: [0, 1], y: [0, 1], color: RED, label })),
      use: [legend()],
    });
    return new Set(entriesOf(el).map(e => e.getBoundingClientRect().top)).size;
  };
  expect(rows(inFamily(family))).toBe(need(family) <= room - 20 ? 1 : 2);
  expect(rows(uiHost())).toBe(need(UI) <= room - 20 ? 1 : 2);
});

test('a chart in an iframe whose document alone has a font measures in that document', async () => {
  const { view, doc, el } = await framed();
  const face = new view.FontFace('OnlyThere', await (await fetch(FIGTREE)).arrayBuffer());
  doc.fonts.add(face);
  await face.load();
  el.style.fontFamily = 'OnlyThere, monospace';
  const onLayout = vi.fn();
  plot(el, fruity(onLayout));
  const there = widestIn('OnlyThere, monospace', FRUIT, doc);
  expect(there).not.toBe(widestIn('OnlyThere, monospace', FRUIT));
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(there));
});

test('--swiftplot-font-size sets the size of the text, the estimate and the label boxes; unset it is 12px as before', () => {
  const sized = (css: string) => {
    const el = inFamily(UI, css);
    const onLayout = vi.fn();
    plot(el, {
      width: 300,
      height: 200,
      x: { domain: [0, 10], label: '' },
      y: { domain: [0, 1000], label: '' },
      marks: [labelled([{ x: 150, y: 100, text: 'note' }])],
      use: [onLayoutOf(onLayout)],
    });
    const tick = textLeaves(el).find(e => e.textContent === '1000')!;
    const note = textLeaves(el).find(e => e.textContent === 'note')!;
    return {
      left: leftOf(onLayout),
      bottom: (onLayout.mock.lastCall![0] as Layout).margin.bottom,
      size: getComputedStyle(tick).fontSize,
      box: [parseFloat(note.style.top), parseFloat(note.style.lineHeight)],
    };
  };
  expect(sized('--swiftplot-font-size: 14px')).toEqual({
    left: expect.closeTo((14 * 14) / 12 + Math.ceil((4 * 7 * 14) / 12), 9),
    bottom: expect.closeTo((10 * 14) / 12 + Math.ceil((16 * 14) / 12), 9),
    size: '14px',
    box: [expect.closeTo(100 - (8 * 14) / 12, 3), expect.closeTo((16 * 14) / 12, 3)],
  });
  const today = { left: 14 + 28, bottom: 26, size: '12px', box: [92, 16] };
  expect(sized('')).toEqual(today);
  expect(sized('font-size: 16px')).toEqual(today);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(sized('--swiftplot-font-size: 1.25em')).toEqual(today);
  expect(sized('--swiftplot-font-size: 1.25em')).toEqual(today);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]![0]).toMatch(/--swiftplot-font-size "1.25em"/);
  warn.mockRestore();

  const onLayout = vi.fn();
  plot(uiHost(), fruity(onLayout));
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(Math.max(...FRUIT.map(textWidth))));
});

test("at a 16px --swiftplot-font-size the marks' labels keep their room: bar, donut centre, radar rim, treemap and funnel", () => {
  const BIG = '--swiftplot-font-size: 16px';
  const k = 16 / 12;
  const tops = (el: HTMLElement) =>
    Object.fromEntries(labelsOf(el).map(d => [d.textContent!, parseFloat(d.style.top)]));

  const upright = inFamily(UI, BIG);
  plot(upright, { ...frame, marks: [bar({ x1: [4], x2: [6], y: [0.5], color: RED, text: () => '10' })] });
  expect(tops(upright)).toEqual({ 10: expect.closeTo(50 - 16 * k, 3) });

  // '1000' is estimated at 7 px a digit: with its 8 px it fits the 40 px bar at 12px and not at 16px.
  const lying = (css: string) => {
    const el = inFamily(UI, css);
    plot(el, { ...frame, marks: [bar({ x: [4], y1: [0.3], y2: [0.7], color: RED, text: () => '1000' })] });
    return barLabels(el).map(l => [l.left, l.color]);
  };
  expect(lying('')).toEqual([[36 - 28, WHITE_TEXT]]);
  expect(lying(BIG)).toEqual([[Math.round((40 + 4 * k) * 10) / 10, '']]);

  const donut = inFamily(UI, BIG);
  plot(donut, {
    ...pie,
    width: 300,
    height: 300,
    marks: [
      arcs({ values: [1, 1], colors: [RED, BLUE], inner: 0.6, center: { value: '1240', caption: 'users' } }),
    ],
  });
  expect(tops(donut)).toEqual({
    1240: expect.closeTo(150 - 21 * k, 3),
    users: expect.closeTo(150 + 5 * k, 3),
  });

  const web = inFamily(UI, BIG);
  plot(web, {
    ...pie,
    width: 300,
    height: 300,
    marks: radar({ axes: ['A', 'B', 'C', 'D'], max: 1, series: [{ values: [1, 1, 1, 1], color: RED }] }),
  });
  const spokes = tops(web);
  expect(spokes['1'], 'the rim value').toBeDefined();
  expect(spokes['1']! - spokes.A!).toBeCloseTo(21 * k, 3);

  const leaf = (css: string) => {
    const el = inFamily(UI, css);
    plot(el, {
      ...blank,
      height: 24,
      marks: [treemap({ nodes: ['a'], parent: [-1], value: [1], colors: [RED] })],
    });
    return labelsOf(el).map(d => d.textContent);
  };
  expect(leaf('')).toEqual(['a']);
  expect(leaf(BIG)).toEqual([]);

  // Five stages of 100 px are 19 px tall each: room for a 16 px line box and not for a 21.3 px one.
  const stages = (css: string) => {
    const el = inFamily(UI, css);
    plot(el, { ...blank, marks: [funnel({ values: [1, 1, 1, 1, 1], colors: [RED], text: () => '1' })] });
    return labelsOf(el).length;
  };
  expect(stages('')).toBe(5);
  expect(stages(BIG)).toBe(0);
});

test("at a 16px --swiftplot-font-size every mark's labels keep their scaled gap from their own line or shape, inside the plot", () => {
  const BIG = '--swiftplot-font-size: 16px';
  const k = 16 / 12;
  const boxes = (options: Options) => {
    const el = inFamily(UI, BIG);
    plot(el, options);
    return Object.fromEntries(
      labelsOf(el).map(d => {
        const [l, t] = [parseFloat(d.style.left), parseFloat(d.style.top)];
        const [r, b] = [l + parseFloat(d.style.width), t + parseFloat(d.style.lineHeight)];
        return [d.textContent!, { l, t, r, b }];
      }),
    );
  };

  // RULED's plot is 10..90 both ways: x = 2 is at 26 px and y = 5 at 50 px.
  const upright = boxes({ ...RULED, marks: [rule({ x: 2, color: BLUE, text: 'now' })] });
  expect(upright.now).toMatchObject({ l: expect.closeTo(26 + 4 * k, 3), t: expect.closeTo(10 + 2 * k, 3) });
  const across = boxes({ ...RULED, marks: [rule({ y: 5, color: BLUE, text: 'goal' })] });
  expect(across.goal).toMatchObject({ r: expect.closeTo(90 - 4 * k, 3), b: expect.closeTo(50 - k, 3) });

  // A 9 px line is 4 px wider each side than the default: its text keeps the gap from the line's edge, on either side.
  const wide = (at: object) =>
    boxes({ ...RULED, marks: [rule({ ...at, color: BLUE, width: 9, text: 'w' } as never)] }).w;
  expect(wide({ x: 2 })).toMatchObject({ l: expect.closeTo(26 + 4 * k + 4, 3) });
  expect(wide({ x: 9.5 })).toMatchObject({ r: expect.closeTo(86 - 4 * k - 4, 3) });
  expect(wide({ y: 5 })).toMatchObject({ b: expect.closeTo(50 - k - 4, 3) });
  expect(wide({ y: 9.5 })).toMatchObject({ t: expect.closeTo(14 + k + 4, 3) });

  // 24 px high, above the 21 px line: a band lower than its line has its text beside it.
  const zoned = boxes({ ...RULED, marks: [zone({ y1: 7, y2: 10, color: BLUE, text: 'peak' })] });
  expect(zoned.peak).toMatchObject({ l: expect.closeTo(10 + 4 * k, 3), t: expect.closeTo(10 + 2 * k, 3) });

  const leaf = boxes({
    ...blank,
    marks: [treemap({ nodes: ['a'], parent: [-1], value: [1], colors: [RED] })],
  });
  expect(leaf.a).toMatchObject({ l: expect.closeTo(0.5 + 4 * k, 3), t: expect.closeTo(0.5 + 2 * k, 3) });

  // The second stage is a fifth as wide, 60 px across on a 300 px plot: its text goes beside it.
  const stages = boxes({
    ...blank,
    width: 300,
    marks: [funnel({ values: [1, 0.2], colors: [RED], text: i => (i ? 'second stage' : '1') })],
  });
  expect(stages['second stage']).toMatchObject({ l: expect.closeTo(150 + 30 + 8 * k, 3) });

  const rings = boxes({
    ...pie,
    width: 300,
    height: 300,
    marks: [radialBars({ values: [1, 2], colors: [RED, BLUE], labels: ['one', 'two'] })],
  });
  expect(rings.one).toMatchObject({ r: expect.closeTo(150 - 6 * k, 3) });
  expect(rings.two).toMatchObject({ r: expect.closeTo(150 - 6 * k, 3) });

  // Nodes are 12 px thick: the first column's text starts after it, the last column's ends before it.
  const flows = boxes({
    ...blank,
    width: 300,
    marks: [sankey({ nodes: ['from', 'to'], source: [0], target: [1], value: [1], colors: [RED] })],
  });
  expect(flows.from).toMatchObject({ l: expect.closeTo(12 + 6 * k, 3) });
  expect(flows.to).toMatchObject({ r: expect.closeTo(300 - 12 - 6 * k, 3) });
});

test('at a 20px --swiftplot-font-size the y and y2 titles stay inside the chart, and the root resets variant and stretch', () => {
  const el = inFamily(UI, '--swiftplot-font-size: 20px; font-variant: small-caps; font-stretch: condensed');
  plot(el, {
    width: 300,
    height: 200,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: 'left title' },
    y2: { domain: [0, 1], label: 'right title' },
    marks: [],
  });
  const at = el.getBoundingClientRect();
  const [left, right] = ['left title', 'right title'].map(t =>
    textLeaves(el)
      .find(e => e.textContent === t)!
      .getBoundingClientRect(),
  );
  expect(left!.left).toBeGreaterThanOrEqual(at.left);
  expect(right!.right).toBeLessThanOrEqual(at.right);
  const tick = getComputedStyle(textLeaves(el).find(e => e.textContent === '1')!);
  expect([tick.fontVariantCaps, tick.fontStretch]).toEqual(['normal', '100%']);
});

test('at 6px and 36px the y and y2 tick labels and the axis titles sit inside the chart, their gaps to the axes and edges scaled', () => {
  for (const size of [6, 36]) {
    const s = size / 12;
    const el = inFamily(UI, `--swiftplot-font-size: ${size}px`);
    const onLayout = vi.fn();
    plot(el, {
      width: 600,
      height: 600,
      x: { domain: [0, 10], label: 'across' },
      y: { domain: [0, 1000], label: '' },
      y2: { domain: [0, 1000], label: '' },
      marks: [],
      use: [onLayoutOf(onLayout)],
    });
    const { margin } = onLayout.mock.lastCall![0] as Layout;
    const at = el.firstElementChild!.getBoundingClientRect();
    const boxes = textLeaves(el).map(e => [e.textContent!, e.getBoundingClientRect()] as const);
    const ticks = boxes.filter(([t]) => t === '1000');
    expect(ticks.length, `${size}px`).toBe(2);
    const [[, l], [, r]] = ticks.sort((a, b) => a[1].left - b[1].left) as [
      [string, DOMRect],
      [string, DOMRect],
    ];
    expect(l.right - at.left).toBeCloseTo(margin.left - 8 * s, 0);
    expect(r.left - at.left).toBeCloseTo(600 - margin.right + 8 * s, 0);
    for (const [t, b] of boxes) {
      const where = `${size}px ${t}`;
      expect(b.left, where).toBeGreaterThanOrEqual(at.left - 0.5);
      expect(b.right, where).toBeLessThanOrEqual(at.right + 0.5);
      expect(b.top, where).toBeGreaterThanOrEqual(at.top - 0.5);
      expect(b.bottom, where).toBeLessThanOrEqual(at.bottom + 0.5);
    }
  }
});

test('rotated x tick labels under given margins move when the font size changes and the chart lays out again', () => {
  const el = inFamily(UI);
  const chart = plot(el, {
    width: 300,
    height: 400,
    margin: { top: 10, right: 10, bottom: 60, left: 30 },
    x: { ...band({ label: '', categories: ['a', 'b'] }), rotate: 45 },
    y: { domain: [0, 1], label: '' },
    marks: [],
  });
  const tops = () =>
    textLeaves(el).flatMap(e => (e.style.transform.includes('rotate') ? [parseFloat(e.style.top)] : []));
  const cos = Math.SQRT1_2;
  expect(tops()).toEqual([340 + 8 + 8 * cos, 340 + 8 + 8 * cos].map(v => expect.closeTo(v, 3)));
  el.style.setProperty('--swiftplot-font-size', '14px');
  chart.update({ theme: { ...light } });
  const half = (16 * 14) / 12 / 2;
  expect(tops()).toEqual(
    [340 + 8 * (14 / 12) + half * cos, 340 + 8 * (14 / 12) + half * cos].map(v => expect.closeTo(v, 3)),
  );
});

test('at 24px and 36px every x tick label stays inside the chart: wide and narrow end labels, upright and turned either way, under a window too', () => {
  const ends = (wide: boolean) => (v: number) =>
    v === 0 || v === 10 ? (wide ? 'WWWWWWWW' : 'iiiiiiii') : String(v);
  const laid = (size: number, rotate: number, wide: boolean, view?: Span) => {
    const el = inFamily(UI, `--swiftplot-font-size: ${size}px`);
    const onLayout = vi.fn();
    plot(el, {
      width: 1000,
      height: 600,
      x: ticked({ domain: [0, 10], label: '', rotate, format: ends(wide) }, { step: 10 }),
      y: { domain: [0, 1], label: '' },
      marks: [],
      use: [onLayoutOf(onLayout)],
      ...(view && { view: { x: view } }),
    });
    const at = el.firstElementChild!.getBoundingClientRect();
    const ticks = textLeaves(el).filter(e => /^(W+|i+)$/.test(e.textContent!));
    return { at, ticks, margin: (onLayout.mock.lastCall![0] as Layout).margin };
  };
  for (const size of [24, 36])
    for (const rotate of [0, 45, -45, 90, -90])
      for (const view of [undefined, [2, 10] as Span, [0, 8] as Span]) {
        const { at, ticks } = laid(size, rotate, true, view);
        expect(
          ticks.map(e => e.textContent),
          `${size}px ${rotate}° ${String(view)}`,
        ).toContain('WWWWWWWW');
        for (const e of ticks) {
          const r = e.getBoundingClientRect();
          const where = `${size}px ${rotate}° ${String(view)} ${e.textContent}`;
          expect(r.left, where).toBeGreaterThanOrEqual(at.left - 0.5);
          expect(r.right, where).toBeLessThanOrEqual(at.right + 0.5);
        }
      }
  const [wide, narrow] = [laid(24, 0, true), laid(24, 0, false)];
  expect(narrow.margin.left).toBeLessThan(wide.margin.left);
  expect(narrow.margin.right).toBeLessThan(wide.margin.right);
});

test('an upright bar label at 24px gets its whole box above the plot from the automatic top margin, and an explicit one is kept', () => {
  const top = (margin: Partial<Options['margin']>) => {
    const el = inFamily(UI, '--swiftplot-font-size: 24px');
    const onLayout = vi.fn();
    plot(el, {
      ...frame,
      width: 300,
      height: 300,
      margin: margin as Options['margin'],
      marks: [bar({ x1: [4], x2: [6], y: [1], color: RED, text: () => '10' })],
      use: [onLayoutOf(onLayout)],
    });
    const [label] = labelsOf(el);
    return {
      top: (onLayout.mock.lastCall![0] as Layout).margin.top,
      box: [parseFloat(label!.style.top), parseFloat(label!.style.top) + parseFloat(label!.style.lineHeight)],
      color: label!.style.color,
    };
  };
  expect(top({ right: 0, bottom: 0, left: 0 })).toEqual({ top: 24 + 32, box: [24, 56], color: '' });
  expect(top({ top: 10, right: 0, bottom: 0, left: 0 })).toMatchObject({ top: 10, color: WHITE_TEXT });
});

test('an update that fails validation leaves the font as it was, and an equal theme then applies a size changed meanwhile', () => {
  const opts: Options = {
    width: 300,
    height: 200,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
    marks: [],
  };
  const placed = (el: HTMLElement) => textLeaves(el).map(e => [e.textContent, e.style.top, e.style.left]);
  const el = inFamily(UI);
  const chart = plot(el, opts);
  const root = el.firstElementChild as HTMLElement;
  const at12 = placed(el);
  el.style.setProperty('--swiftplot-font-size', '24px');
  expect(() => chart.update({ theme: { ...light }, x: { domain: [0, 10], label: '', rotate: 120 } })).toThrow(
    /rotate takes -90 to 90/,
  );
  expect(root.style.fontSize).toBe('12px');
  expect(placed(el)).toEqual(at12);
  chart.update({ theme: { ...light } });
  expect(root.style.fontSize).toBe('24px');
  const fresh = inFamily(UI, '--swiftplot-font-size: 24px');
  plot(fresh, opts);
  expect(placed(el)).toEqual(placed(fresh));
  expect(placed(el)).not.toEqual(at12);
});

test('legend rows grow with --swiftplot-font-size, set at the start or later, so entries are not cut and the plot starts below them', () => {
  const el = inFamily(UI);
  let chart!: Internals;
  const named = (label: string) => line({ x: [0, 10], y: [0.5, 0.5], color: RED, label });
  const shown = plot(el, {
    ...frame,
    width: 300,
    height: 300,
    marks: [named('Ågjy'), named('Qpq')],
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  const fits = (rows: number) => {
    const items = [...el.querySelectorAll('span')].filter(s => s.children.length);
    expect(items).toHaveLength(2);
    for (const item of items) {
      const [box, row] = [item.getBoundingClientRect(), item.parentElement!.getBoundingClientRect()];
      expect(box.top).toBeGreaterThanOrEqual(row.top);
      expect(box.bottom).toBeLessThanOrEqual(row.bottom);
      expect(row.height).toBe(rows - 4);
      expect(chart.margin().top).toBeGreaterThanOrEqual(row.bottom - el.getBoundingClientRect().top);
    }
    expect(chart.margin().top).toBe(rows);
  };
  fits(24);
  el.style.setProperty('--swiftplot-font-size', '24px');
  shown.update({ theme: { ...light } });
  fits(44);
  const big = inFamily(UI, '--swiftplot-font-size: 32px');
  plot(big, {
    ...frame,
    width: 300,
    height: 300,
    marks: [named('Ågjy')],
    use: [legend(), c => ((chart = c), { destroy() {} })],
  });
  const item = [...big.querySelectorAll('span')].find(s => s.children.length)!;
  const [box, row] = [item.getBoundingClientRect(), item.parentElement!.getBoundingClientRect()];
  expect([box.top >= row.top, box.bottom <= row.bottom, row.height]).toEqual([
    true,
    true,
    expect.closeTo((20 * 32) / 12, 1),
  ]);
  expect(chart.margin().top).toBe((20 * 32) / 12 + 4);
});

test('--swiftplot-font-size takes only a CSS px length, its unit in any case', () => {
  const size = (token: string) =>
    fontFrom({ getPropertyValue: () => token, fontFamily: UI } as unknown as CSSStyleDeclaration).size;
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(['14PX', '14Px', '+14px', '.5px', '1.5e1px'].map(size)).toEqual([14, 14, 14, 0.5, 15]);
  expect(warn).not.toHaveBeenCalled();
  expect(['14 px', '0x10px', '14.px', '1e1 px', '-14px', 'px'].map(size)).toEqual([12, 12, 12, 12, 12, 12]);
  expect(warn).toHaveBeenCalledTimes(6);
  warn.mockRestore();
});

test('a page that sets no font gets its own default family in the chart, measured in it', () => {
  const el = host();
  const onLayout = vi.fn();
  plot(el, fruity(onLayout));
  const family = getComputedStyle(document.body).fontFamily;
  expect(getComputedStyle(textLeaves(el).find(e => e.textContent === 'pears')!).fontFamily).toBe(family);
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn(family, FRUIT)));
});

test('once a web font the chart asked for has loaded, the chart lays out once more, labels included, and not when no width changed', async () => {
  const name = `Late${Math.random().toString(36).slice(2)}`;
  const face = new FontFace(name, `url(${FIGTREE})`);
  document.fonts.add(face);
  onTestFinished(() => void document.fonts.delete(face));
  const probe = new FontFace(`${name}Probe`, await (await fetch(FIGTREE)).arrayBuffer());
  document.fonts.add(probe);
  onTestFinished(() => void document.fonts.delete(probe));
  await probe.load();
  const text = 'fourteen chars';
  const [late, fallback] = [measured(`${name}Probe`, text), measured('monospace', text)];
  expect(late).toBeLessThan(fallback - 8);

  const onLayout = vi.fn();
  plot(inFamily(`${name}, monospace`), fruity(onLayout));
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn('monospace', FRUIT)));
  const margin = { top: 10, right: 10, bottom: 10, left: 10 };
  const ruled = inFamily(`${name}, monospace`);
  plot(ruled, {
    width: Math.round((late + fallback) / 2) + 20,
    height: 100,
    margin,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 10], label: '' },
    marks: [rule({ y: 5, color: BLUE, text })],
  });
  expect(labelsOf(ruled).map(d => d.textContent)).toEqual([]);
  const still = vi.fn();
  plot(uiHost(), fruity(still));

  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(onLayout).toHaveBeenCalledTimes(2);
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(Math.max(...FRUIT.map(s => measured(`${name}Probe`, s)))));
  expect(labelsOf(ruled).map(d => d.textContent)).toEqual([text]);
  expect(still).toHaveBeenCalledTimes(1);
});

test('once a wider web font loads, a windowed chart with fixed margins drops the edge label that no longer fits', async () => {
  const name = `Wide${Math.random().toString(36).slice(2)}`;
  // TypeScript's FontFaceDescriptors lacks sizeAdjust, which Chromium supports.
  const wide = { sizeAdjust: '200%' } as FontFaceDescriptors;
  const face = new FontFace(name, `url(${FIGTREE})`, wide);
  document.fonts.add(face);
  onTestFinished(() => void document.fonts.delete(face));
  const probe = new FontFace(`${name}Probe`, await (await fetch(FIGTREE)).arrayBuffer(), wide);
  document.fonts.add(probe);
  onTestFinished(() => void document.fonts.delete(probe));
  await probe.load();
  const edge = 'mmmm end';
  const [late, fallback] = [measured(`${name}Probe`, edge), measured('monospace', edge)];
  expect(late).toBeGreaterThan(fallback + 8);
  const right = Math.round((late + fallback) / 4);
  const el = inFamily(`${name}, monospace`);
  plot(el, {
    width: 800,
    height: 100,
    margin: { top: 0, right, bottom: 20, left: 100 },
    x: ticked({ domain: [0, 20], label: '', format: v => (v === 10 ? edge : 'a') }, { step: 10 }),
    y: bare([0, 1]),
    view: { x: [0, 10] },
    marks: [],
  });
  const shown = () => texts(el).some(t => t.text === edge);
  expect(shown()).toBe(true);
  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(shown()).toBe(false);
});

/** Counts reads of document.fonts.ready, whose getter lays the page out at once (Chromium), from here to the test's end. */
const readsOfReady = () => {
  const fonts = document.fonts;
  const ready = Object.getOwnPropertyDescriptor(FontFaceSet.prototype, 'ready')!;
  const reads = { count: 0 };
  Object.defineProperty(fonts, 'ready', {
    configurable: true,
    get() {
      reads.count++;
      return ready.get!.call(fonts);
    },
  });
  onTestFinished(() => void delete (fonts as { ready?: unknown }).ready);
  return reads;
};

/** Counts reads of document.fonts and calls of measureText, from here to the test's end. */
const readsOfFonts = () => {
  const fonts = Object.getOwnPropertyDescriptor(Document.prototype, 'fonts')!;
  const reads = { count: 0, measured: vi.spyOn(CanvasRenderingContext2D.prototype, 'measureText') };
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    get() {
      reads.count++;
      return fonts.get!.call(document);
    },
  });
  onTestFinished(() => {
    delete (document as { fonts?: unknown }).fonts;
    reads.measured.mockRestore();
  });
  return reads;
};

test('a chart of plain numbers, on canvas or WebGL, easy or not, reads document.fonts neither at mount, in its microtasks nor in its first frame', async () => {
  const reads = readsOfFonts();
  const numbers = {
    width: 300,
    height: 200,
    x: { domain: [0, 10], label: '' },
    y: { domain: [0, 1], label: '' },
  } satisfies Partial<Options>;
  plot(host(), { ...numbers, marks: [pile(3)] });
  const gl = host();
  plot(gl, { ...numbers, marks: [pile(20_000)] });
  expect(gl.querySelectorAll('canvas')).toHaveLength(2);
  const sized = () => Object.assign(host(), { style: 'width:300px;height:200px' });
  scatterChart(sized(), {
    data: [
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ],
    x: 'x',
    y: 'y',
    animate: false,
  });
  histogramChart(sized(), { data: [1, 2, 2, 3, 5], bins: 3, animate: false });
  await twoFrames();
  expect(reads.measured).not.toHaveBeenCalled();
  expect(reads.count).toBe(0);
});

test('a chart that measured a width reads document.fonts once for its layout', async () => {
  await document.fonts.ready;
  const reads = readsOfFonts();
  plot(host(), fruity());
  expect(reads.measured).toHaveBeenCalled();
  expect(reads.count).toBe(0);
  await Promise.resolve();
  expect(reads.count).toBe(1);
  await twoFrames();
  expect(reads.count).toBe(1);
});

test('with no face loading, a mount, its labels and a refont in update() never read fonts.ready', async () => {
  await document.fonts.ready;
  expect(document.fonts.status).toBe('loaded');
  const reads = readsOfReady();
  const onLayout = vi.fn();
  const el = inFamily(UI);
  const chart = plot(el, fruity(onLayout));
  await nextFrame();
  el.style.fontFamily = 'monospace';
  chart.update({ theme: { ...light } });
  await nextFrame();
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn('monospace', FRUIT)));
  chart.destroy();
  expect(document.fonts.status).toBe('loaded');
  expect(reads.count).toBe(0);
});

test('a face already loading when the chart mounts lays the chart out once more when it has loaded', async () => {
  const name = `Loading${Math.random().toString(36).slice(2)}`;
  const face = new FontFace(name, `url(${FIGTREE})`);
  document.fonts.add(face);
  onTestFinished(() => void document.fonts.delete(face));
  const loading = face.load();
  expect(document.fonts.status).toBe('loading');
  const onLayout = vi.fn();
  plot(inFamily(`${name}, monospace`), fruity(onLayout));
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn('monospace', FRUIT)));
  await loading;
  await document.fonts.ready;
  await nextFrame();
  expect(onLayout).toHaveBeenCalledTimes(2);
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn(`${name}, monospace`, FRUIT)));
});

test('a web font picked by update() after the first font settled lays the chart out again once it loads, and a chart destroyed meanwhile does not', async () => {
  const name = `Later${Math.random().toString(36).slice(2)}`;
  const face = new FontFace(name, `url(${FIGTREE})`);
  document.fonts.add(face);
  onTestFinished(() => void document.fonts.delete(face));
  const onLayout = vi.fn();
  const el = uiHost();
  const chart = plot(el, fruity(onLayout));
  const gone = uiHost();
  const goneLayout = vi.fn();
  const ended = plot(gone, fruity(goneLayout));
  await document.fonts.ready;
  for (const e of [el, gone]) e.style.fontFamily = `${name}, monospace`;
  chart.update({ theme: { ...light } });
  ended.update({ theme: { ...light } });
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn('monospace', FRUIT)));
  const calls = [onLayout.mock.calls.length, goneLayout.mock.calls.length];
  ended.destroy();
  await face.loaded;
  await document.fonts.ready;
  await nextFrame();
  expect(onLayout).toHaveBeenCalledTimes(calls[0]! + 1);
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn(`${name}, monospace`, FRUIT)));
  expect(leftOf(onLayout)).not.toBe(14 + Math.ceil(widestIn('monospace', FRUIT)));
  expect(goneLayout).toHaveBeenCalledTimes(calls[1]!);
});

test('toBlob draws the text in the family the chart inherits', async ({ skip }) => {
  const family = otherFamily(FRUIT);
  if (!family) return skip('no generic family measures differently from system-ui here');
  const el = inFamily(family);
  const chart = plot(el, fruity());
  const fonts: string[] = [];
  const native = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font')!;
  const spy = vi.spyOn(CanvasRenderingContext2D.prototype, 'font', 'set').mockImplementation(function (
    this: CanvasRenderingContext2D,
    v: string,
  ) {
    fonts.push(v);
    native.set!.call(this, v);
  });
  await toBlob(chart);
  spy.mockRestore();
  expect(fonts.length).toBeGreaterThan(0);
  for (const f of fonts) expect(f).toContain(getComputedStyle(el).fontFamily);
});

test("a page rule for the host's child root leaves the labels and the layout in the host's family", ({
  skip,
}) => {
  const family = otherFamily(FRUIT);
  if (!family) return skip('no generic family measures differently from system-ui here');
  const style = document.createElement('style');
  style.textContent = `.child-family > div { font-family: ${UI} }`;
  document.head.append(style);
  const el = inFamily(family);
  el.className = 'child-family';
  const onLayout = vi.fn();
  plot(el, fruity(onLayout));
  const pears = textLeaves(el).find(e => e.textContent === 'pears')!;
  const drawn = getComputedStyle(pears).fontFamily;
  style.remove();
  expect(drawn).toBe(getComputedStyle(el).fontFamily);
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn(family, FRUIT)));
});

test('update() with a new theme object reads the font again and lays out in it; one that changes nothing lays out nothing', ({
  skip,
}) => {
  const family = otherFamily(FRUIT);
  if (!family) return skip('no generic family measures differently from system-ui here');
  const el = inFamily(family);
  const onLayout = vi.fn();
  const read = vi.spyOn(window, 'getComputedStyle');
  const chart = plot(el, fruity(onLayout));
  expect(read).toHaveBeenCalledTimes(1);
  chart.update({ theme: { ...light } });
  expect(read).toHaveBeenCalledTimes(2);
  read.mockRestore();
  expect(onLayout).toHaveBeenCalledTimes(1);
  el.style.fontFamily = UI;
  el.style.setProperty('--swiftplot-font-size', '14px');
  expect(leftOf(onLayout)).toBe(14 + Math.ceil(widestIn(family, FRUIT)));
  chart.update({ theme: { ...light } });
  expect(leftOf(onLayout)).toBeCloseTo(
    (14 * 14) / 12 + Math.ceil(Math.max(...FRUIT.map(s => measured(UI, s, 14)))),
    9,
  );
  expect(getComputedStyle(el.firstElementChild!).fontSize).toBe('14px');
});

const hueOf = ([r, g, b, a]: number[]) => {
  const [top, rest] = [Math.max(r!, g!, b!), r! + g! + b! - Math.max(r!, g!, b!)];
  if (a! < 100 || top - rest / 2 < 150) return String([r, g, b, a]);
  return top === r ? 'red' : top === g ? 'green' : 'blue';
};

test.each([
  ['canvas', false],
  ['WebGL', true],
])(
  "bar colors fill each bar in its row's colour on the %s, upright and lying, square, rounded and blended",
  (_, gl) => {
    const nth = +gl;
    const n = gl ? 10_000 : 3;
    // Above the WebGL threshold the colours alternate, a run of one row each.
    const colors = Array.from({ length: n }, (_, i) => (i === 2 ? 'var(--c)' : i % 2 ? BLUE : RED));
    const column = (...first: number[]) => (gl ? padded(...first) : first);
    for (const look of [{}, { radius: 4 }, { fill: gradient(1, 0.6) }] as Partial<BarOptions>[])
      for (const lying of [false, true]) {
        const el = varHost({ '--c': GREEN });
        const at = lying
          ? {
              x: column(10, 10, 10),
              y1: column(0.05, 0.4, 0.7),
              y2: column(0.25, 0.6, 0.95),
              horizontal: true,
            }
          : { x1: column(1, 4, 7), x2: column(3, 6, 9), y: column(1, 1, 1) };
        plot(el, { ...frame, marks: [bar({ ...at, ...look, color: RED, colors } as BarOptions)] });
        expect(el.querySelectorAll('canvas')).toHaveLength(nth + 1);
        const spots = lying
          ? [
              [50, 85],
              [50, 50],
              [50, 17],
            ]
          : [
              [20, 50],
              [50, 50],
              [80, 50],
            ];
        expect([look, lying, spots.map(([x, y]) => hueOf(pixel(el, x!, y!, nth)))]).toEqual([
          look,
          lying,
          ['red', 'blue', 'green'],
        ]);
      }
  },
);

test.each([
  ['canvas', 3, 0],
  ['WebGL', 10_000, 1],
])(
  'hovering a bar of many colours on the %s dims the rest; the hit and the tooltip carry its colour',
  (_, n, nth) => {
    const el = varHost({ '--c': GREEN });
    const colors = Array.from({ length: n }, (_, i) => (i === 2 ? 'var(--c)' : i % 2 ? BLUE : RED));
    const column = (...first: number[]) => (n > 3 ? padded(...first) : first);
    let chart!: Internals;
    plot(el, {
      ...frame,
      grid: false,
      dim: 0.2,
      marks: [bar({ x1: column(1, 4, 7), x2: column(3, 6, 9), y: column(1, 1, 1), color: RED, colors })],
      use: [
        hoverFocus({ mode: 'nearest' }),
        tooltip({ mode: 'nearest', text: (_, _x, _y, row) => `row ${row}` }),
        c => ((chart = c), { destroy() {} }),
      ],
    });
    expect(chart.hit(50, 50, 0)).toMatchObject({ row: 1, color: BLUE });
    expect(chart.hit(80, 50, 0)).toMatchObject({ row: 2, color: 'var(--c)' });
    hover(el, 80, 50);
    expect(swatchOf(tipRow(el, 'row 2'))!.style.backgroundColor).toBe('rgb(0, 255, 0)');
    expect(hueOf(pixel(el, 80, 50, nth))).toBe('green');
    // Read below the pointer, where the tooltip does not cover the bars.
    expect(pixel(el, 20, 90, nth)[3]).toBeLessThan(100);
    expect(pixel(el, 50, 90, nth)[3]).toBeLessThan(100);
    hover(el, 50, 50);
    expect(pixel(el, 50, 90, nth)).toEqual([0, 0, 255, 255]);
    expect(pixel(el, 80, 90, nth)[3]).toBeLessThan(100);
  },
);

test('a bar without colors reports no colour, a list of another length throws, and an update repaints new colours', () => {
  const el = host();
  let chart!: Internals;
  const marks = (colors?: string[]) => [
    bar({ x1: [1, 4], x2: [3, 6], y: [1, 1], color: RED, ...(colors && { colors }) }),
  ];
  const made = plot(el, { ...frame, marks: marks(), use: [c => ((chart = c), { destroy() {} })] });
  expect(chart.hit(50, 50, 0)).not.toHaveProperty('color');
  made.update({ marks: marks([BLUE, RED]) });
  expect([hueOf(pixel(el, 20, 50)), hueOf(pixel(el, 50, 50))]).toEqual(['blue', 'red']);
  expect(() => bar({ x1: [1, 4], x2: [3, 6], y: [1, 1], color: RED, colors: [RED] })).toThrow(
    'colors takes one colour per bar: 1 for 2 bars',
  );
  expect(() => bar({ x: [1, 4], y: [1, 1], stack: 's', color: RED, colors: [RED, RED, RED] })).toThrow(
    'colors takes one colour per bar: 3 for 2 bars',
  );
  expect(() =>
    plot(host(), { ...frame, marks: [bar({ x: [], y: [], color: RED, colors: [] })] }),
  ).not.toThrow();
});

test("a label inside a bar takes the ink of its own row's colour, a light and a dark bar in one series, and in a stack", () => {
  const inks = (marks: Mark[]) => {
    const el = host();
    plot(el, { ...frame, marks });
    return barLabels(el).map(l => [l.text, l.color]);
  };
  const text = (i: number) => `n${i}`;
  const both = [
    ['n0', DARK_INK],
    ['n1', WHITE_TEXT],
  ];
  expect(inks([bar({ x1: [1, 6], x2: [4, 9], y: [1, 1], color: RED, colors: [PALE, NAVY], text })])).toEqual(
    both,
  );
  expect(
    inks([
      bar({
        x: [8, 8],
        y1: [0.1, 0.6],
        y2: [0.4, 0.9],
        horizontal: true,
        color: RED,
        colors: [NAVY, PALE],
        text,
      }),
    ]),
  ).toEqual([
    ['n0', WHITE_TEXT],
    ['n1', DARK_INK],
  ]);
  // The total is inked on the member it ends in, in that member's colour for the row.
  const member = (colors: string[]) =>
    bar({ x: [2, 7], y: [0.5, 0.5], stack: 's', width: 3, color: RED, colors, text });
  expect(inks([member([NAVY, NAVY]), member([PALE, NAVY])])).toEqual(both);
});

test.each([
  ['canvas', 3, 0],
  ['WebGL', 10_000, 1],
])(
  'a selected bar of many colours on the %s is filled in its own colour inside the outline, and the rest dim as one colour',
  (_, n, nth) => {
    const column = (...first: number[]) => (n > 3 ? padded(...first) : first);
    const chosen = (colors?: string[]) =>
      windowed({
        dim: 0.3,
        marks: [
          bar({
            x1: column(1, 4, 7),
            x2: column(3, 6, 9),
            y: column(1, 1, 1),
            color: RED,
            colors,
            label: 'a',
          }),
        ],
        selected: [{ id: 'a', rows: [1] }],
      }).el;
    const el = chosen(Array.from({ length: n }, (_, i) => (i % 2 ? BLUE : RED)));
    expect(pixel(el, 50, 50, nth)).toEqual([0, 0, 255, 255]);
    expect(pixel(el, 20, 50, nth)).not.toEqual(RED_PIXEL);
    expect(pixel(el, 20, 50, nth)).toEqual(pixel(chosen(), 20, 50, nth));
  },
);

test.each([
  ['canvas', 3, 0, [246, 120, 121, 255], [123, 60, 188, 255], [187, 60, 124, 255]],
  ['WebGL', 10_000, 1, [255, 0, 0, 128], [85, 0, 170, 192], [170, 0, 85, 192]],
])(
  'bars of many colours that overlap on the %s show the later row on top, selected too, and a run of one colour paints a pixel once',
  (_, n, nth, red, blueOverRed, redOverBlue) => {
    const column = (...first: number[]) => (n > 3 ? padded(...first) : first);
    const at = (head: string[], o: { alpha?: number } = {}, rows?: number[]) => {
      const colors = Array.from({ length: n }, (_, i) => head[i] ?? (i % 2 ? BLUE : RED));
      const marks = [
        bar({
          x1: column(4, 4, 4),
          x2: column(6, 6, 6),
          y: column(1, 1, 1),
          color: RED,
          colors,
          label: 'a',
          ...o,
        }),
      ];
      return pixel(windowed({ marks, ...(rows && { selected: [{ id: 'a', rows }] }) }).el, 50, 50, nth);
    };
    expect(at([RED, BLUE, BLUE])).toEqual([0, 0, 255, 255]);
    expect(at([RED, BLUE, RED])).toEqual(RED_PIXEL);
    expect(at([BLUE, RED, RED])).toEqual(RED_PIXEL);
    expect(at([RED, BLUE, RED], {}, [0, 1])).toEqual([0, 0, 255, 255]);
    expect(at([BLUE, RED, BLUE], {}, [0, 1, 2])).toEqual([0, 0, 255, 255]);
    const off = (got: number[], want: number[]) => got.map((v, i) => Math.abs(v - want[i]!) <= 2);
    for (const [head, want] of [
      [[RED, RED, RED], red],
      [[RED, BLUE, BLUE], blueOverRed],
      [[BLUE, BLUE, RED], redOverBlue],
    ] as const)
      expect([head, off(at([...head], { alpha: 0.5 }), want)]).toEqual([head, [true, true, true, true]]);
  },
);

test.each([
  ['many colours', true],
  ['one colour', false],
])(
  'selected translucent bars of %s that overlap blend in row order on WebGL as on the canvas, over the same background',
  (_, many) => {
    const seen = (n: number, rows: number[]) => {
      const column = (...first: number[]) => (n > 3 ? padded(...first) : first);
      const colors = many ? Array.from({ length: n }, (_, i) => (i === 1 ? BLUE : RED)) : undefined;
      const marks = [
        bar({
          x1: column(4, 4, 4),
          x2: column(6, 6, 6),
          y: column(1, 1, 1),
          color: RED,
          colors,
          alpha: 0.5,
          label: 'a',
        }),
      ];
      const { el } = windowed({ marks, selected: [{ id: 'a', rows }] });
      const base = pixel(el, 50, 50, 0);
      if (n <= 3) return base;
      const top = pixel(el, 50, 50, 1);
      return base.map((v, i) => (i < 3 ? Math.round((top[i]! * top[3]! + v * (255 - top[3]!)) / 255) : 255));
    };
    for (const rows of [
      [0, 1],
      [1, 0],
      [0, 1, 2],
    ]) {
      const [canvas, webgl] = [seen(3, rows), seen(10_000, rows)];
      expect([rows, webgl.map((v, i) => Math.abs(v - canvas[i]!) <= 2)]).toEqual([
        rows,
        [true, true, true, true],
      ]);
    }
  },
);

/** 30 px a unit across and 20 px down, from 20 px in, with the left half in navy. */
const NOTED = {
  width: 340,
  height: 240,
  margin: { top: 20, right: 20, bottom: 20, left: 20 },
};
const LONG = 'Peak2008'.repeat(12);
const LIST = [
  { x: 2, y: 2, text: LONG, ring: true, color: RED },
  { x: 1, y: 8, text: 'Low', leader: true, at: 'right', color: RED },
  { x: 3, y: 5, text: 'Peak\n2008' },
  { x: 4.8, y: 2, text: 'Crossing' },
] as const;
const axis = { domain: [0, 10] as Span, label: '' };
const marked = { ...NOTED, x: axis, y: axis, marks: [bar({ x1: [0], x2: [5], y: [10], color: NAVY })] };
const NOTED_CHARTS = {
  plot: (el: HTMLElement, theme: typeof light) => plot(el, { ...marked, theme, use: [notes(LIST)] }),
  mount: (el: HTMLElement, theme: typeof light) =>
    mount(el, { ...marked, theme, animate: false, notes: LIST }),
  lineChart: (el: HTMLElement, theme: typeof light) =>
    lineChart(el, {
      ...NOTED,
      data: [
        { x: 0, v: 10 },
        { x: 5, v: 10 },
      ],
      x: 'x',
      y: 'v',
      xAxis: axis,
      yAxis: axis,
      colors: [NAVY],
      fill: gradient(NAVY, NAVY),
      animate: false,
      theme,
      notes: [...LIST],
    }),
};
const like = (p: number[], hex: string, by = 40) => channels(hex).every((v, i) => Math.abs(v - p[i]!) <= by);

test.each(
  (['plot', 'mount', 'lineChart'] as const).flatMap(kind =>
    (['light', 'dark'] as const).flatMap(name => [1, 2.5].map(scale => [kind, name, scale] as const)),
  ),
)('toBlob prints the notes of %s, %s, at scale %d', async (kind, name, k) => {
  const theme = { light, dark }[name];
  const el = host();
  const png = await decode(await toBlob(NOTED_CHARTS[kind](el, theme), { scale: k }));
  const at = (x: number, y: number) => png.at(x * k, y * k);
  const [left, top] = [20 + 30 * 2, 220 - 20 * 2];
  for (let turn = 0; turn < 24; turn++) {
    const a = (turn * Math.PI) / 12;
    const [r, , b] = at(left + 5.5 * Math.cos(a), top + 5.5 * Math.sin(a));
    expect(r! - b!, `the ring at ${turn * 15}°`).toBeGreaterThan(60);
  }
  expect(like(at(left, top), NAVY)).toBe(true);
  for (const [dx, dy] of [
    [-6, -6],
    [5.9, -6],
    [-6, 5.9],
    [5.9, 5.9],
  ])
    expect(like(at(left + dx!, top + dy!), NAVY), `the corner at ${dx}, ${dy}`).toBe(true);

  for (let x = 52; x < 78; x++) {
    expect(like(at(x, 60.5), RED), `the leader at ${x}`).toBe(true);
    for (const y of [59.5, 61.5]) expect(like(at(x, y), theme.surface), `its edge at ${x}`).toBe(true);
    for (const y of [58.4, 62.6]) expect(like(at(x, y), NAVY)).toBe(true);
  }

  const count = (hex: string, [l, t, r, b]: readonly [number, number, number, number]) => {
    let n = 0;
    for (let y = Math.ceil(t * k); y < b * k; y++)
      for (let x = Math.ceil(l * k); x < r * k; x++) if (like(png.at(x, y), hex)) n++;
    return n / k ** 2;
  };
  for (const y of [104, 120]) expect(count('#ffffff', [80, y, 140, y + 16])).toBeGreaterThan(10);
  const crossing = textLeaves(el).find(e => e.textContent === 'Crossing')!;
  const box = boxIn(el, crossing);
  expect(box.right).toBeGreaterThan(180);
  expect(count(NAVY, [171, box.top, box.right + 2, box.bottom])).toBeGreaterThan(30);
  expect(count(NAVY, [box.right + 3, box.top, box.right + 20, box.bottom])).toBe(0);
});

test('toBlob prints no text that has no room, neither the one for screen readers nor the box a ring has open', async () => {
  const el = host();
  const [x, y] = [170, 120];
  const list = [
    { x: 5, y: 5, text: LONG, ring: true },
    { x: 8, y: 8, text: LONG },
  ];
  const chart = plot(el, { ...marked, use: [notes(list)] });
  el.querySelector('button')!.focus();
  const open = [...el.querySelectorAll('div')].find(e => e.style.zIndex === '100')!;
  expect(open.style.display).toBe('');
  const none = plot(host(), marked);
  for (const scale of [1, 2.5]) {
    const [got, want] = [
      await decode(await toBlob(chart, { scale })),
      await decode(await toBlob(none, { scale })),
    ];
    const off = new Set<string>();
    got.all.forEach((v, i) => {
      if (v === want.all[i]) return;
      const [px, py] = [((i >> 2) % got.width) / scale, Math.floor((i >> 2) / got.width) / scale];
      off.add(Math.abs(px - x) <= 8 && Math.abs(py - y) <= 8 ? 'ring' : `${px}, ${py}`);
    });
    expect([...off]).toEqual(['ring']);
  }
  expect(open.style.display).toBe('');
});

test('toBlob prints the swatch of an empty slice with the straight sides it had, and outlines no text without paint-order', async () => {
  const el = host();
  const chart = plot(el, {
    ...pie,
    width: 200,
    marks: [arcs({ values: [1, 1], colors: ['none', BLUE], stroke: RED, labels: ['a', 'b'] })],
    use: [legend()],
  });
  const stroked = vi.spyOn(CanvasRenderingContext2D.prototype, 'strokeText');
  const own = chart.overlay.parentElement!.insertBefore(document.createElement('div'), chart.overlay);
  own.style.cssText = `position:absolute;bottom:0;-webkit-text-stroke:4px ${RED}`;
  own.textContent = 'own';
  // At scale 1 its lines are blurred in fonts that put the swatch on half a pixel. The clip of its entry, of a whole width
  // about the centre, can take up to a quarter of a px on the left, so the second column is read there.
  const png = await decode(await toBlob(chart, { scale: 2 }));
  expect(stroked).not.toHaveBeenCalled();
  const swatch = entriesOf(el)[0]!.querySelector('span')!;
  const box = boxIn(el, swatch);
  const [l, t] = [2 * box.left, 2 * box.top];
  expect([l, t].every(Number.isInteger), `${l}, ${t}`).toBe(true);
  for (const [x, y] of [
    [l + 1, t],
    [l + 19, t],
    [l + 1, t + 19],
    [l + 19, t + 19],
  ])
    expect(like(png.at(x!, y!), RED, 10), `${x}, ${y}`).toBe(true);
});
