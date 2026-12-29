import { expect, onTestFinished, vi } from 'vitest';
import {
  animate,
  annotate,
  bare,
  brush,
  bar,
  candlestick,
  crosshair,
  dots,
  fromTree,
  line,
  linked,
  monotoneX,
  onClick as onClickOf,
  onLayout as onLayoutOf,
  plot,
  ticked,
  time,
  tooltip,
  whenSettled,
} from '../src/index.js';
import type {
  Axis,
  Col,
  Feature,
  Internals,
  Layout,
  Link,
  Mark,
  Options,
  TooltipOptions,
} from '../src/index.js';
import type { Room, Span } from '../src/types.js';
import { textWidth } from '../src/text.js';
import { mount, type PlotOptions } from '../src/charts/index.js';
import { host, pixel, nextFrame, decode, tipBoxOf, loupeBox as loupeOf } from './helpers.js';

export const RED = '#ff0000';
export const frame = {
  width: 100,
  height: 100,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  x: { domain: [0, 10], label: '' },
  y: { domain: [0, 1], label: '' },
} satisfies Partial<Options>;
export const { width: _w, height: _h, ...unsized } = frame;

export const flat = (y: number) => line({ x: [0, 10], y: [y, y], curve: 'step', color: RED, width: 4 });
export const pile = (n: number, color = RED) =>
  dots({
    x: new Float64Array(n).fill(5),
    y: new Float64Array(n).fill(0.5),
    r: new Float64Array(n).fill(3),
    color,
  });

/** A red series at x 2 and a blue one at x 8, n dots each, and n of each at x 5, where blue is drawn over red. */
export const seriesAB = (id: 'group' | 'label' | 'both', n = 1) => {
  const of = (at: number, color: string, name: string) => {
    const full = (v: number) => new Float64Array(2 * n).fill(v);
    const named = { ...(id !== 'label' && { group: name }), ...(id !== 'group' && { label: name }) };
    return dots({ x: full(at).fill(5, n), y: full(0.55), r: full(3), color, ...named });
  };
  return [of(2, RED, 'A'), of(8, BLUE, 'B')];
};

/** The WebGL canvas of a chart, a promise of its context being lost, and a way to lose it. */
export function losing(el: HTMLElement) {
  const layer = el.querySelectorAll('canvas')[1]!;
  const lost = new Promise(resolve => layer.addEventListener('webglcontextlost', resolve, { once: true }));
  const lose = () => layer.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  return { layer, lost, lose };
}

/** 20,000 dots, one of them at (7.3, 0.5) far from the first, and a window on it magnified k times. */
export function magnified() {
  const n = 20_000;
  const [x, y] = [new Float64Array(n), new Float64Array(n)];
  [x[n - 1], y[n - 1]] = [7.3, 0.5];
  const mark = dots({ x, y, r: new Float64Array(n).fill(3), color: RED });
  return { mark, at: (k: number) => ({ x: [7.3 - 5 / k, 7.3 + 5 / k] as [number, number] }) };
}

/** ticked(axis, { step }) resolved alone, with its ticks as values. */
export const stepped = (domain: Axis['domain'], of: Span, room: Room | undefined, step: number) => {
  const a: Axis = ticked({ domain, label: '' }, { step });
  const { lo, hi, ticks, lines } = a.scale!(a, () => of, room);
  return { lo, hi, ticks: ticks.map(t => t.value), lines: lines?.map(t => t.value) };
};

export const RED_PIXEL = [255, 0, 0, 255];
export const fakeClock = () =>
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
export const curved = (c: 'linear' | 'step' | 'smooth') => (c === 'smooth' ? monotoneX : c);
export const clear = { ...frame, x: bare([0, 10]), y: bare([0, 1]) };

export const column = (y2: number) => bar({ x1: [2], x2: [4], y1: [0], y2: [y2], color: RED });

export const textOf = (el: HTMLElement, text: string) =>
  [...el.querySelectorAll('div')].find(d => !d.children.length && d.textContent === text)!;

export const moreOf = (el: HTMLElement) =>
  [...el.querySelectorAll('span')].find(s => !s.children.length && s.textContent!.startsWith('+'));

export const BLUE = '#0000ff';
export const GREEN = '#00ff00';
export const atDensity = (dpr: number, run: () => void) => {
  const was = devicePixelRatio;
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: dpr, configurable: true });
    run();
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: was, configurable: true });
  }
};

export const pie = {
  width: 100,
  height: 100,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  frame: 'polar' as const,
};

export const ringed = { ...pie, margin: { top: 10, right: 10, bottom: 10, left: 10 } };

export const labelsOf = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].filter(
    d => !d.children.length && /%|\w/.test(d.textContent ?? '') && d.style.lineHeight,
  );

export const blank = {
  width: 100,
  height: 100,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
  frame: 'blank' as const,
};
export const labelled = (
  labels: { x: number; y: number; text: string; scale?: number }[],
  extra: Partial<Mark> = {},
): Mark => ({
  type: 'labelled',
  color: RED,
  options: { labels },
  points: 0,
  channels: { x: [], y: [] },
  places: [],
  prepare: ({ ctx, dpr }) => ({
    paint() {
      ctx.fillStyle = RED;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    },
    labels: labels.map(l => ({ ...l, x: l.x * dpr, y: l.y * dpr })),
    annotate,
  }),
  ...extra,
});

/** A Figtree face twice as wide, added but not loaded, and a width between value at 18px in it and in monospace. */
export async function wideCentre(value: string) {
  const name = `Centre${Math.random().toString(36).slice(2)}`;
  const wide = { sizeAdjust: '200%' } as FontFaceDescriptors;
  const face = new FontFace(name, `url(${FIGTREE})`, wide);
  document.fonts.add(face);
  onTestFinished(() => void document.fonts.delete(face));
  const probe = new FontFace(`${name}Probe`, await (await fetch(FIGTREE)).arrayBuffer(), wide);
  document.fonts.add(probe);
  onTestFinished(() => void document.fonts.delete(probe));
  await probe.load();
  const [late, fallback] = [measured(`${name}Probe`, value, 18), measured('monospace', value, 18)];
  expect(late).toBeGreaterThan(fallback + 10);
  return { name, face, width: Math.round((late + fallback) / 2) };
}

export const twigs = fromTree([
  {
    name: 'A',
    value: 99,
    children: [
      { name: 'a1', value: 2 },
      { name: 'a2', value: 2 },
    ],
  },
  { name: 'B', value: 4 },
]);

export const fitted = (options: Partial<Options>) => {
  const el = host();
  let c!: Internals;
  const chart = plot(el, {
    ...frame,
    width: 300,
    height: 300,
    margin: undefined,
    marks: [],
    ...options,
    use: [...(options.use ?? []), x => ((c = x), { destroy() {} })],
  });
  return { el, chart, c, shown: () => (el.firstElementChild as HTMLElement).style.visibility !== 'hidden' };
};
export const cornered = (r: number, more: { ring?: number } = {}) =>
  dots({ x: [0, 10, 0, 10], y: [0, 0, 1, 1], r: [r, r, r, r], color: RED, ...more });
export const isRed = ([r, g, , a]: number[]) => r! > 200 && g! < 60 && a! > 200;
// The far edge of each corner dot on its two outer sides, d px out from its centre.
export const outerEdges = (c: Internals, d: number) =>
  [
    [0, 0, -1, 1],
    [10, 0, 1, 1],
    [0, 1, -1, -1],
    [10, 1, 1, -1],
  ].flatMap(([x, y, dx, dy]) => [
    [c.xPx(x!) + dx! * d, c.yPx(y!)],
    [c.xPx(x!), c.yPx(y!) + dy! * d],
  ]);

// Rows of rectangles for the WebGL painters: the first are given, the rest have no number and draw nothing.
export const padded = (...first: number[]) => {
  const column = new Float64Array(10_000).fill(NaN);
  column.set(first);
  return column;
};

export const channels = (hex: string) => {
  const full = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1);
  return [0, 2, 4].map(at => parseInt(full.slice(at, at + 2), 16));
};
export const rgb = (hex: string) => `rgb(${channels(hex).join(', ')})`;

export function windowed(options: Partial<Options>) {
  const el = host();
  const whys: string[] = [];
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    marks: [],
    ...options,
    use: [
      ...(options.use ?? []),
      c => ((internals = c), c.onPaint((draw, why) => (whys.push(why), draw())), { destroy() {} }),
    ],
  });
  return { el, chart, internals, whys };
}
/** The numbers in the axis layer, which with a bare y axis are the x tick labels. */
export const tickValues = (el: HTMLElement) =>
  [...el.firstElementChild!.querySelector(':scope > div')!.children]
    .map(d => d.textContent ?? '')
    .filter(Boolean)
    .map(Number);

/** Every piece of text the chart draws, as boxes in the page. */
export const texts = (el: HTMLElement) =>
  [...el.querySelectorAll('div')]
    .filter(d => !d.children.length && d.textContent)
    .map(d => ({ text: d.textContent!, box: d.getBoundingClientRect() }));

export const near = (got: number[], want: number[]) =>
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 9));

/** Every pixel of a chart's 2D canvas. */
export const pixels = (el: HTMLElement) => {
  const canvas = el.querySelector('canvas')!;
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
};
/**
 * The largest difference in any channel of any pixel, with colour weighted by alpha. Chrome antialiases
 * the same edge up to 6 levels apart when the path holds more outside the canvas.
 */
export const drift = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  let most = 0;
  for (let i = 0; i < a.length; i += 4) {
    most = Math.max(most, Math.abs(a[i + 3]! - b[i + 3]!));
    for (let k = 0; k < 3; k++)
      most = Math.max(most, Math.abs(a[i + k]! * a[i + 3]! - b[i + k]! * b[i + 3]!) / 255);
  }
  return most;
};

/** The brush's rectangle relative to the chart, as [left, top, width, height], or null while hidden. */
export const shadeOf = (el: HTMLElement) => {
  const shade = [...el.querySelectorAll('div')].find(d => d.style.opacity === '0.2')!;
  return () => {
    if (shade.style.display === 'none') return null;
    const [r, b] = [shade.getBoundingClientRect(), el.firstElementChild!.getBoundingClientRect()];
    return [r.left - b.left, r.top - b.top, r.width, r.height];
  };
};
export const brushed = (options: Partial<Options> = {}, axes?: 'x' | 'y' | 'xy', zoom?: boolean) => {
  const onSelect = vi.fn();
  const made = windowed({
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    ...options,
    use: [brush({ axes, zoom, onSelect }), ...(options.use ?? [])],
  });
  return { ...made, onSelect, shade: shadeOf(made.el) };
};

export const series = (name: string, y: number, color = RED) =>
  line({ x: [0, 10], y: [y, y], curve: 'step', color, width: 4, label: name });
export const grab = (got: (c: Internals) => void) => (c: Internals) => (got(c), { destroy() {} });
export const fitY = { domain: 'nice', label: '', fit: 'window' } satisfies Axis;

export const clickable = (options: Partial<Options> = {}, { click = true } = {}) => {
  const onClick = vi.fn();
  const dot = dots({ x: [2, 5], y: [0.9, 0.5], r: [3, 3], color: RED, label: 'A' });
  const block = bar({ x1: [1], x2: [2], y1: [0], y2: [0.3], color: RED, label: 'B' });
  const made = windowed({
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    marks: [dot, block],
    ...options,
    use: [...(click ? [onClickOf(onClick)] : []), ...(options.use ?? [])],
  });
  return { ...made, onClick, dot, block };
};

/** clickable()'s chart through mount(), whose controller owns whether a callback is there. */
export const mounted = (props: Partial<PlotOptions> = {}) => {
  const el = host();
  const dot = dots({ x: [2, 5], y: [0.9, 0.5], r: [3, 3], color: RED, label: 'A' });
  const block = bar({ x1: [1], x2: [2], y1: [0], y2: [0.3], color: RED, label: 'B' });
  const m = mount(el, {
    ...frame,
    width: 120,
    height: 120,
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    marks: [dot, block],
    ...props,
  });
  return { el, m, dot, block, root: el.firstElementChild as HTMLElement };
};

export const crossOf = (el: HTMLElement) =>
  [...el.firstElementChild!.children].find(
    e => (e as HTMLElement).style.borderLeftStyle === 'dashed',
  ) as HTMLElement;
export const twoLines = () => [
  line({ x: [0, 10], y: [0.25, 0.25], color: RED, width: 4, label: 'aa', group: 'aa' }),
  line({ x: [0, 10], y: [0.75, 0.75], color: RED, width: 4, label: 'bb', group: 'bb' }),
];
export const X_TIP = {
  mode: 'x',
  title: x => `x=${x.toFixed(0)}`,
  value: y => y.toFixed(2),
} satisfies TooltipOptions;
export const xTip = () => tooltip(X_TIP);
export const leave = (el: HTMLElement) =>
  el.firstElementChild!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));

export const DAY = 86_400_000;
export const DAY_TIP: TooltipOptions = {
  mode: 'x',
  title: x => `day ${Math.round(x / DAY)}`,
  value: y => y.toFixed(2),
};
export const daysOf = (
  link: string | Link,
  ...use: Feature[]
): Partial<Options> & Pick<Options, 'marks'> => ({
  ...frame,
  x: time({ label: '', domain: [0, 10 * DAY] }),
  marks: [line({ x: [0, 10 * DAY], y: [0.25, 0.25], color: RED, width: 4, label: 'aa' })],
  use: [linked(link), tooltip(DAY_TIP), crosshair(), ...use],
});
export const dayOn = (el: HTMLElement) =>
  /day \d+/.exec((el.firstElementChild as HTMLElement).innerText)?.[0] ?? null;

export const INK = [102, 102, 119, 255];
export const twoBars = () => [
  bar({ x1: [0, 2, 4], x2: [1, 3, 5], y: [0.5, 0.5, 0.5], color: RED, label: 'a' }),
  bar({ x1: [6, 8], x2: [7, 9], y: [0.5, 0.5], color: RED, label: 'b' }),
];

export const ZONED = { ...frame, margin: { top: 10, right: 10, bottom: 10, left: 10 } };

export const RULED = { ...ZONED, y: { domain: [0, 10], label: '' } } satisfies Partial<Options>;

// A rising candle at x 3 and a falling one at x 7, each 20 px wide: bodies from 40 to 80 and from 30 to 70 px down,
// wicks from 20 to 90 and from 10 to 80.
export const candles = (rows: (...first: number[]) => Col = (...first) => first) =>
  candlestick({
    x: rows(3, 7),
    open: rows(0.2, 0.7),
    high: rows(0.8, 0.9),
    low: rows(0.1, 0.2),
    close: rows(0.6, 0.3),
    width: 2,
    color: BLUE,
    up: GREEN,
    down: RED,
  });
export const GREEN_PIXEL = [0, 255, 0, 255];

export const BLUE_PIXEL = [0, 0, 255, 255];
export const second = (y: number[], more: object = {}) =>
  line({ x: [0, 10], y, curve: 'step', color: BLUE, width: 4, label: 'second', yAxis: 'y2', ...more });
export const level = (y: number[]) => line({ x: [0, 10], y, curve: 'linear', color: RED });
export const nice = { domain: 'nice', label: '' } satisfies Axis;
export const varHost = (vars: Record<string, string> = { '--c': '#00ff00' }) => {
  const el = host();
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  return el;
};
/** One bar over the middle fifth, and `n - 1` with no size at the left edge. */
export const oneBar = (color: string, n: number) => {
  const only = (v: number) => Float64Array.from({ length: n }, (_, i) => (i ? 0 : v));
  return bar({ x1: only(4), x2: only(6), y1: only(0), y2: only(1), color });
};
export const warnings = () => vi.spyOn(console, 'warn').mockImplementation(() => {});

export const laidOut = (options: Partial<Options> = {}) => {
  const onLayout = vi.fn<(layout: Layout) => void>();
  const made = windowed({ ...options, use: [onLayoutOf(onLayout), ...(options.use ?? [])] });
  const layout = () => onLayout.mock.calls.at(-1)![0];
  return { ...made, onLayout, layout };
};

export const internalsOf = (options: Partial<Options> & Pick<Options, 'marks'>) => {
  let chart!: Internals;
  const el = host();
  const made = plot(el, {
    ...frame,
    width: 200,
    height: 200,
    ...options,
    use: [...(options.use ?? []), (c: Internals) => ((chart = c), { destroy() {} })],
  });
  return { el, chart, made };
};

export const lastMark = (chart: Internals) => chart.marks().at(-1)!;

export const bubble = (n: number, x: number, r: number, label = 'big', color = RED) =>
  dots({
    x: new Float64Array(n).fill(x),
    y: new Float64Array(n).fill(0.5),
    r: new Float64Array(n).fill(r),
    color,
    label,
  });

export const xText = {
  mode: 'x',
  title: (x: number) => `x=${x}`,
  value: (y: number) => y.toFixed(2),
} as const;

export const ringOf = (el: HTMLElement) =>
  [...el.querySelectorAll('div')].find(d => d.style.borderRadius === '50%')!;
/** The CSS pixel of the ring's centre in the chart, or null while it is hidden. */
export const ringAt = (el: HTMLElement) => {
  const ring = ringOf(el);
  if (ring.style.display === 'none') return null;
  const r = ring.getBoundingClientRect();
  const box = el.firstElementChild!.getBoundingClientRect();
  return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
};

export const nearText = {
  mode: 'nearest',
  text: (label: string, x: number, y: number, row?: number) => `${label} ${x} ${y} row ${row}`,
} as const;

export const ab = () => [
  line({ x: [0, 5, 10], y: [0.25, 0.5, 0.75], color: RED, label: 'a' }),
  line({ x: [0, 10], y: [1, 0], color: RED, label: 'b', group: 'b' }),
];

export const WHITE = [255, 255, 255, 255];
export const sameImage = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
  a.length === b.length && a.every((v, i) => v === b[i]);
export const inBox = (
  png: Awaited<ReturnType<typeof decode>>,
  r: { left: number; top: number; right: number; bottom: number },
) => {
  const seen: number[][] = [];
  for (let y = Math.ceil(r.top); y < Math.floor(r.bottom); y++)
    for (let x = Math.ceil(r.left); x < Math.floor(r.right); x++) seen.push(png.at(x, y));
  return seen;
};
export const boxIn = (el: HTMLElement, e: Element) => {
  const [o, r] = [el.firstElementChild!.getBoundingClientRect(), e.getBoundingClientRect()];
  return { left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top };
};
export const inky = (p: number[]) => p[3]! > 0 && p[0]! + p[1]! + p[2]! < 600;

export const imageOf = (el: HTMLElement) => {
  const c = el.querySelector('canvas')!;
  return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
};
export const settling = (target: Parameters<typeof whenSettled>[0]) => {
  const state = { settled: false, picture: undefined as Uint8ClampedArray | undefined };
  const done = whenSettled(target).then(() => {
    state.settled = true;
  });
  return Object.assign(state, { done });
};

/** Text at least `px` wide in the host's font, unique by its lead. */
export const wideLabel = (lead: string, px: number) => {
  let s = lead;
  while (textWidth(s) < px) s += ' wide';
  return s;
};

export const barLabels = (el: HTMLElement) =>
  labelsOf(el).map(d => {
    const l = parseFloat(d.style.left);
    return {
      text: d.textContent,
      mid: Math.round(l + parseFloat(d.style.width) / 2),
      left: Math.round(l * 10) / 10,
      top: parseFloat(d.style.top),
      color: d.style.color,
    };
  });
export const WHITE_TEXT = 'rgb(255, 255, 255)';
export const PALE = '#fde68a';
export const NAVY = '#1e3a8a';

export const FIGTREE = new URL('../../../site/public/fonts/figtree-normal.woff2', import.meta.url).href;
export const UI = 'system-ui,sans-serif';
export const measured = (family: string, s: string, size = 12, doc = document, face = '') => {
  const pen = doc.createElement('canvas').getContext('2d')!;
  pen.font = `${face}${size}px ${family}`;
  return pen.measureText(s).width;
};
export const inFamily = (family: string, css = '') => {
  const el = host();
  el.style.cssText = css;
  el.style.fontFamily = family;
  return el;
};
export const leftOf = (onLayout: ReturnType<typeof vi.fn>) =>
  (onLayout.mock.lastCall![0] as Layout).margin.left;
/** Every element with text of its own: a text node among its children. */
export const textLeaves = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>('*')].filter(e =>
    [...e.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()),
  );

export const easeClock = () =>
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'],
  });
/** A chart at dim 0.3 under animate(), past its entrance. */
export const eased = (options: Partial<Options>, use: Options['use'] & {} = []) => {
  easeClock();
  const el = host();
  let internals!: Internals;
  const chart = plot(el, {
    ...frame,
    marks: [],
    dim: 0.3,
    ...options,
    use: [animate({ duration: 600 }), grab(c => (internals = c)), ...use],
  });
  vi.advanceTimersByTime(700);
  const alpha = (y: number, x = 50) => pixel(el, x, internals.yPx(y))[3]!;
  return { el, chart, internals, alpha };
};
export const ABC = { marks: [series('A', 0.25), series('B', 0.55, BLUE), series('C', 0.85, GREEN)] };
export const partway = (alpha: number) => alpha > 80 && alpha < 250;

export const CATEGORY = { ...frame, x: bare([-0.5, 0.5]) };

export const spots = (a = 2, b = 8) => [
  dots({ x: [a], y: [0.5], r: [5], color: RED, group: 'A', label: 'A' }),
  dots({ x: [b], y: [0.5], r: [5], color: RED, group: 'B', label: 'B' }),
];
export type Place = [number, number];
/** Two series, a pixel of each and the same place as the app's pointer. */
export type Lit = { mode: 'x' | 'nearest'; marks: () => Mark[]; at: [Place, Place]; app: [Place, Place] };
export const SPOTS: Lit = {
  mode: 'nearest',
  marks: spots,
  at: [
    [20, 50],
    [80, 50],
  ],
  app: [
    [2, 0.5],
    [8, 0.5],
  ],
};
export const [FIRST, SECOND, BOTH] = [
  [true, false],
  [false, true],
  [true, true],
];

export const crossesOf = (el: HTMLElement) =>
  [...el.firstElementChild!.children].filter(
    e => (e as HTMLElement).style.borderLeftStyle === 'dashed',
  ) as HTMLElement[];
/** Where each crosshair shown is, in CSS pixels from the chart's left. */
export const linesAt = (el: HTMLElement) =>
  crossesOf(el)
    .filter(e => e.style.display !== 'none')
    .map(e => e.style.left);
/** The nth canvas of the chart in el that is the loupe's. */
export const loupeNth = (el: HTMLElement) =>
  [...el.querySelectorAll('canvas')].indexOf(loupeOf(el)!.querySelector('canvas')!);
export const wide = { ...frame, width: 600, height: 400 };
export const lineA = () => line({ x: [0, 10], y: [0, 1], color: RED, width: 2, label: 'A' });
/** The tooltip's box and the loupe's, once the loupe's frame is drawn. */
export const pairOf = async (el: HTMLElement) => {
  await nextFrame();
  return { tip: tipBoxOf(el)!, lens: loupeOf(el)! };
};

export const inFace = (face: string, s: string, size = 12) => {
  const pen = document.createElement('canvas').getContext('2d')!;
  pen.font = `${face}${size}px ${UI}`;
  return pen.measureText(s).width;
};
/** The tick labels left of the plot, right of it, and below it. */
export const sidesOf = (el: HTMLElement, { margin, width, height }: Layout) => {
  const at = el.firstElementChild!.getBoundingClientRect();
  const leaves = textLeaves(el).filter(
    e => !e.style.transform.includes('rotate(-90') && !e.style.transform.includes('rotate(90'),
  );
  return {
    left: leaves.filter(e => e.getBoundingClientRect().right <= at.left + margin.left),
    right: leaves.filter(e => e.getBoundingClientRect().left >= at.left + width - margin.right),
    below: leaves.filter(e => e.getBoundingClientRect().top >= at.top + height - margin.bottom),
  };
};
export const lastLaid = (onLayout: ReturnType<typeof vi.fn>) => onLayout.mock.lastCall![0] as Layout;
export const NUMBERS = { width: 400, height: 240, x: { domain: [0, 1] as Span, label: '' }, marks: [] };
