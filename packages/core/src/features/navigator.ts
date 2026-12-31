import { context, Path } from '../blank.js';
import { extend } from '../color.js';
import { lying } from '../marks/bar.js';
import type { BarOptions } from '../marks/bar.js';
import type { CandlestickOptions } from '../marks/candlestick.js';
import { num } from '../marks/common.js';
import { zoneOfAxis, type TimeAxis } from '../scales/time.js';
import { clamp } from '../shared.js';
import { numberText } from '../text.js';
import { DAY, timeTitle } from '../timeTitle.js';
import { calendar } from '../zone.js';
import type { Feature, Internals, Mark, Span, View } from '../types.js';
import { categoriesOf, categoryAt, xAxisOf } from './describe.js';
import { single } from './kinds.js';
import { keepRoom } from './room.js';
import {
  claim,
  claimed,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_PX,
  hold,
  limited,
  narrowest,
  position,
  settle,
  SLOP_PX,
  TAP_MS,
  unhold,
  unselect,
  widest,
  zooming,
} from './pointer.js';
import { nextFrame, pictured, picturing, roomless, unprinted } from './unprinted.js';

const GAP = 8;
/** The side of a thinned dot in CSS pixels. */
const CELL = 2;

export type NavigatorOptions = {
  /** The height of the strip in CSS pixels, a finite number above 0. @default 40 */
  height?: number;
};

const fill = (ctx: CanvasRenderingContext2D, paths: Map<string, Path2D>) => {
  for (const [color, path] of paths) {
    ctx.fillStyle = color;
    ctx.fill(path);
  }
};
const pathOf = (paths: Map<string, Path2D>, color: string) =>
  paths.get(color) ?? paths.set(color, new Path()).get(color)!;

/**
 * Per pixel column one rectangle to each side of the bars' feet, as far as the furthest reaches, in its colour. False,
 * and nothing is drawn, where no more bars than columns show; so for the candles and, with nothing, the dots below.
 */
function thinBars(k: Mark, view: View) {
  const { ctx, ky, width: W, height: H } = view;
  const { columns } = k.inputs!;
  const { y1, y2 } = columns;
  const { fill: paint, colors } = k.options as BarOptions;
  const boxes = k.boxes!(view, columns, k.options)[0] as Float64Array;
  // The columns of the bars that go up the strip, then of those that go down.
  const [tops, bottoms] = [new Float64Array(W * 2).fill(Infinity), new Float64Array(W * 2).fill(-Infinity)];
  const rows = new Int32Array(W * 2);
  let n = 0;
  for (let i = 0, j = 0; j < boxes.length; i++, j += 4) {
    const [l, t, r, b] = [boxes[j]!, boxes[j + 1]!, boxes[j + 2]!, boxes[j + 3]!];
    if (!(r > l && b > Math.max(0, t) && t < H && Number.isFinite(l + t + r + b))) continue;
    const down = y2![i]! > (y1 ? y1[i]! : 0) !== ky > 0;
    const to = Math.min(W, r);
    if (l < to && r > 0) n++;
    for (let px = Math.max(0, l); px < to; px++) {
      const at = down ? px + W : px;
      if (down ? b > bottoms[at]! : t < tops[at]!) rows[at] = i;
      if (t < tops[at]!) tops[at] = t;
      if (b > bottoms[at]!) bottoms[at] = b;
    }
  }
  if (n <= W) return false;
  const solid = typeof paint === 'string' ? paint : undefined;
  const paths = new Map<string, Path2D>();
  for (let at = 0; at < tops.length; at++)
    if (bottoms[at]! > tops[at]!)
      pathOf(paths, solid ?? colors?.[rows[at]!] ?? k.color).rect(
        at % W,
        tops[at]!,
        1,
        bottoms[at]! - tops[at]!,
      );
  fill(ctx, paths);
  return true;
}

/** Per pixel column one line from the lowest low to the highest high, coloured by its first open and its last close. */
function thinCandles(k: Mark, { ctx, ox, kx, oy, ky, width: W, height: H }: View) {
  const { x, open, high, low, value: close } = k.inputs!.columns;
  const { up = k.color, down = k.color } = k.options as CandlestickOptions;
  const [tops, bottoms] = [new Float64Array(W).fill(Infinity), new Float64Array(W).fill(-Infinity)];
  const [first, last] = [new Int32Array(W).fill(-1), new Int32Array(W)];
  let n = 0;
  for (let i = 0; i < x!.length; i++) {
    const [a, b] = [Math.round(oy - num(high!, i) * ky), Math.round(oy - num(low!, i) * ky)];
    // A flat candle is a pixel high.
    const t = Math.min(a, b);
    const u = Math.max(a, b, t + 1);
    const px = ox + num(x!, i) * kx;
    if (!(px >= 0 && px <= W && [a, b, open![i], close[i]].every(Number.isFinite))) continue;
    if (u <= 0 || t >= H) continue;
    n++;
    const at = Math.min(W - 1, Math.round(px));
    tops[at] = Math.min(tops[at]!, t);
    bottoms[at] = Math.max(bottoms[at]!, u);
    if (first[at]! < 0) first[at] = last[at] = i;
    else if (x![i]! < x![first[at]!]!) first[at] = i;
    else if (x![i]! >= x![last[at]!]!) last[at] = i;
  }
  if (n <= W) return false;
  const paths = new Map<string, Path2D>();
  for (let at = 0; at < W; at++) {
    if (first[at]! < 0) continue;
    const color = close[last[at]!]! < open![first[at]!]! ? down : up;
    pathOf(paths, color).rect(at, tops[at]!, 1, bottoms[at]! - tops[at]!);
  }
  fill(ctx, paths);
  return true;
}

/** Every dot of these marks as the cell it falls in, each mark's where no later one has a dot. */
function thinDots(marks: readonly Mark[], viewOf: (k: Mark) => View, { width, height, dpr }: View) {
  const cell = Math.max(1, Math.round(CELL * dpr));
  const [W, H] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const top = new Uint32Array(W * H);
  let n = 0;
  for (const [m, k] of marks.entries()) {
    if (alphaOf(k) === 0) continue;
    const { x, value: y, r } = dotsOf(k)!;
    const { ox, kx, oy, ky } = viewOf(k);
    for (let i = 0; i < x!.length; i++) {
      const [px, py] = [ox + num(x!, i) * kx, oy - num(y, i) * ky];
      if (!(r![i]! > 0 && r![i]! < Infinity && px >= 0 && px <= width && py >= 0 && py <= height)) continue;
      n++;
      top[Math.min(H - 1, Math.floor(py / cell)) * W + Math.min(W - 1, Math.floor(px / cell))] = m + 1;
    }
  }
  if (n <= width) return undefined;
  const paths = new Map<Mark, Path2D>(marks.map(k => [k, new Path()]));
  for (let row = 0; row < H; row++)
    for (let from = 0, to = 0; from < W; from = to) {
      const m = top[row * W + from]!;
      for (to = from + 1; to < W && top[row * W + to] === m;) to++;
      if (m) paths.get(marks[m - 1]!)!.rect(from * cell, row * cell, (to - from) * cell, cell);
    }
  return paths;
}

const alphaOf = (k: Mark) => (k.options as { alpha?: number }).alpha ?? 1;

/** The columns of dots; those on the points of an easy chart's line are its markers. */
const dotsOf = (k: Mark) => (k.type === 'dots' ? (k.inputs?.columns ?? k.marker) : undefined);

/** Those of the marks that the strip shows the data of. */
const dataOf = (marks: readonly Mark[]) => marks.filter(k => k.type !== 'zone' && k.type !== 'rule');

function paint(chart: Internals, ctx: CanvasRenderingContext2D, W: number, H: number, dpr: number) {
  const { x, y, y2 } = chart.domain();
  const kx = W / (x[1] - x[0]);
  const across = ([lo, hi]: Span) => {
    const ky = H / (hi - lo);
    return { ky, oy: H + lo * ky };
  };
  const base: View = {
    ...across(y),
    kx,
    ox: -x[0] * kx,
    left: 0,
    top: 0,
    width: W,
    height: H,
    dpr,
    ctx,
    theme: chart.theme(),
    locale: chart.locale(),
    font: chart.font(),
    fontFor: k => chart.font(k),
    size: [W, H],
    aside: true,
  };
  const second = y2 && { ...base, ...across(y2) };
  const viewOf = (k: Mark) => (second && chart.yAxis(k) === 'y2' ? second : base);
  const marks = dataOf(chart.marks());
  const dots = marks.filter(dotsOf);
  const cells = thinDots(dots, viewOf, base);
  for (const k of [...marks.filter(k => k.backdrop), ...marks.filter(k => !k.backdrop)]) {
    ctx.save();
    try {
      ctx.globalAlpha = alphaOf(k);
      const cell = cells?.get(k);
      if (cell) {
        // As solid as the many dots over one another would be.
        ctx.globalAlpha = 1;
        fill(ctx, new Map([[k.color, cell]]));
      } else if (
        !(k.type === 'bar' && k.points > W && !lying(k) && thinBars(k, viewOf(k))) &&
        !(k.type === 'candlestick' && k.points > W && thinCandles(k, viewOf(k)))
      )
        k.prepare(viewOf(k)).paint(1);
    } finally {
      ctx.restore();
    }
  }
}

/** How far from its edge a handle answers a mouse and a finger, in CSS pixels, and the middle kept free between two. */
const [REACH, TOUCH_REACH, MIDDLE] = [12, 22, 8];
/** Shares of the strip nearer than this to its ends are the ends. */
const EDGE = 1e-9;

const NAMES = ['Start of the range shown', 'Range shown', 'End of the range shown'];
/** What a key adds to a slider, as a share of the whole. */
const STEPS: Record<string, number> = {
  ArrowRight: 0.01,
  ArrowUp: 0.01,
  ArrowLeft: -0.01,
  ArrowDown: -0.01,
  PageUp: 0.1,
  PageDown: -0.1,
  Home: -1,
  End: 1,
};
/** An easy chart's `xAxis.valueFormat`, read each time. */
type Written = () => ((v: number) => string) | undefined;

/**
 * Writes the ends of a window as the chart does an x: a category, else through `given` or the axis' own format, else a
 * date as the easy charts write one or a number, in the chart's locale, to about a tenth of the step of a key.
 */
function writer(chart: Internals, given?: Written) {
  let made: { of: readonly unknown[]; text: (v: number) => string } | undefined;
  return (x: Span): string[] => {
    const axis = xAxisOf(chart);
    const names = categoriesOf(axis);
    if (names?.length) {
      // A window that ends between two categories shows the one inside it.
      const d = (x[1] - x[0]) * 1e-6;
      return [x[0] + d, x[1] - d].map(v => categoryAt(names, v)[1]);
    }
    const [d0, d1] = chart.domain().x.map(v => chart.real('x', v)) as Span;
    const step = Math.abs(d1 - d0) / 100;
    const locale = chart.locale();
    const zone = zoneOfAxis(axis);
    const format = given?.() ?? axis?.format;
    const grain =
      zone === undefined
        ? Math.min(100, Math.max(0, 1 - Math.floor(Math.log10(step))))
        : ([DAY, 6e4, 1e3].find(g => step >= g) ?? 1);
    const dated = (times: number[]) =>
      timeTitle([times], zone!, true, locale, (axis as TimeAxis).unit ?? (grain === DAY ? 'day' : 'minute'));
    const of = [axis, locale, grain, format];
    if (!made || of.some((k, i) => k !== made!.of[i]))
      made = {
        of,
        text: format ?? (zone === undefined ? numberText(locale) : dated([0, grain])),
      };
    // On an axis such as a log one the ends say nothing of the size of a step.
    const ends = x
      .map(v => chart.real('x', v))
      .map(v =>
        zone !== undefined ? Math.round(v) : +(axis?.from ? v.toPrecision(4) : v.toFixed(grain)) + 0,
      );
    const { text } = made;
    const said = ends.map(v => text(v));
    if (zone === undefined || format) return said;
    // Times on two sides of a clock set back can read alike or run backwards until their offsets are written, which a
    // pair of one wall time makes timeTitle() do.
    const [v0, v1] = ends as Span;
    const near = Math.abs(v1 - v0) < DAY;
    const clock = near && calendar(zone);
    const back = clock ? clock.offset(v0) - clock.offset(v1) : 0;
    const turned = (v1 - v0) * (v1 - v0 - back) < 0;
    return turned || said[0] === said[1] ? ends.map(dated([0, grain, v0, v0 + back, v1])) : said;
  };
}

type Part = 'start' | 'end' | 'window' | 'outside';

/** What a press at x answers on a strip `wide` px wide, with the window from `a` to `b`. */
function partAt(x: number, a: number, b: number, wide: number, touch: boolean): Part | undefined {
  const out = touch ? TOUCH_REACH : REACH;
  const gap = b - a;
  const inner = gap < MIDDLE ? gap / 2 : Math.min(out, (gap - MIDDLE) / 2);
  if (x >= a - out && x <= a + inner) return 'start';
  if (x >= b - inner && x <= b + out) return 'end';
  if (x > a && x < b) return 'window';
  return x >= 0 && x <= wide ? 'outside' : undefined;
}

/** The window over the strip: what the chart shows, dragged and resized. */
function windowOn(chart: Internals, height: number, given?: Written) {
  const { doc, win } = chart;
  const box = chart.layer(
    'div',
    `bottom:0;height:${height}px;display:none;isolation:isolate;pointer-events:auto;touch-action:pan-y`,
  );
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Navigator');
  unprinted.add(box);
  const part = (css: string) => {
    const e = box.appendChild(doc.createElement('div'));
    e.style.cssText = `position:absolute;box-sizing:border-box;pointer-events:none;${css}`;
    return e;
  };
  const shades = [0, 1].map(() => part('top:0;bottom:0;opacity:0.2'));
  const handle = 'top:25%;bottom:25%;width:8px;border:1px solid;border-radius:4px;z-index:1';
  const sliders: HTMLElement[] = [handle, 'top:0;bottom:0;border:1px solid', handle].map(css => part(css));
  sliders.forEach((e, i) => {
    e.tabIndex = 0;
    e.setAttribute('role', 'slider');
    e.setAttribute('aria-label', NAMES[i]!);
  });
  const written = writer(chart, given);

  const wide = () => {
    const { left, right } = chart.margin();
    return chart.size().width - left - right;
  };
  const shares = (x = chart.view().x) => {
    const [d0, d1] = chart.domain().x;
    return x.map(v => (v - d0) / (d1 - d0)) as Span;
  };
  const shareOf = (e: MouseEvent) => position(chart, e.clientX, e.clientY).at.x;
  const valueAt = (t: number) => {
    const [d0, d1] = chart.domain().x;
    return t <= EDGE ? d0 : t >= 1 - EDGE ? d1 : d0 + t * (d1 - d0);
  };
  const partOf = (e: PointerEvent) => {
    const w = wide();
    const [a, b] = shares();
    return partAt(shareOf(e) * w, a * w, b * w, w, e.pointerType === 'touch');
  };

  let pending: { x: Span | undefined } | undefined;
  let cancel: (() => void) | undefined;
  const flush = () => {
    cancel?.();
    cancel = undefined;
    const want = pending;
    pending = undefined;
    if (want) chart.propose(want);
  };
  const ask = (x: Span | undefined) => {
    pending = { x };
    cancel ??= nextFrame(win, flush);
  };

  const want = (a: number, b: number) =>
    ask(a <= EDGE && b >= 1 - EDGE ? undefined : [valueAt(a), valueAt(b)]);
  /** Asks for the window `x` with its start at the share `to`. */
  const slide = (x: Span, to: number) => {
    const [a, b] = shares(x);
    const size = b - a;
    const at = Math.max(0, Math.min(1 - size, to));
    want(at, at + size);
  };
  /** The window `x` with its start, or its end, at the share `to`, as near as the limits of zoom() let it, in shares. */
  const resized = (x: Span, end: boolean, to: number): Span => {
    const [a, b] = shares(x);
    const size = b - a;
    const asked = end ? Math.min(1, to) - a : b - Math.max(0, to);
    const k = limited(
      chart,
      x,
      Math.max(asked, Math.min(1 / wide(), size)) / size,
      narrowest.get(chart),
      widest.get(chart),
      end ? 0 : 1,
      x[end ? 0 : 1],
    );
    return end ? [a, a + size * k] : [b - size * k, b];
  };

  // In axis values, as the data can grow under a drag. `was` is what an Escape puts back.
  type Press = {
    id: number;
    touch: boolean;
    t: number;
    px: number;
    part: Part;
    at: number;
    x: Span;
    was: Span | undefined;
    up: boolean;
  };
  let from: Press | undefined;
  let [live, dropped] = [false, false];
  let last = 0;
  let tapped: { px: number; t: number } | undefined;

  const ascends = () => chart.domain().x[1] > chart.domain().x[0];
  const move = (e: PointerEvent) => {
    // A lift where the hand last was is no move, though data that came since put other values under it.
    if (!from || dropped || e.pointerId !== from.id || e.clientX === last) return;
    if (!live) {
      if (Math.abs(e.clientX - from.px) < SLOP_PX) return;
      begin(from);
    }
    last = e.clientX;
    // What the press took hold of goes under the hand; the rest is the window at the press as the data now has it, and
    // the whole where there was none.
    const whole = chart.domain().x;
    const base = (from.was && clamp(from.x, whole)) ?? whole;
    const end = from.part === 'end';
    const [edge, at] = shares([from.x[end ? 1 : 0], from.at]);
    const to = shareOf(e) + edge - at;
    if (from.part === 'window' || from.part === 'outside') slide(base, to);
    else want(...resized(base, end, to));
  };
  /** Starts the drag; a press outside takes the window to it first, which the caller asks for. */
  const begin = (press: Press) => {
    live = true;
    hold(chart, 'navigator');
    if (press.part !== 'outside') return;
    const [a, b] = shares(press.x);
    const [at] = shares([press.at, press.at]);
    const to = Math.max(0, Math.min(1 - (b - a), at - (b - a) / 2));
    press.x = [valueAt(to), valueAt(to + b - a)];
  };
  const down = (e: PointerEvent) => {
    if (from || e.button !== 0) return;
    const part = partOf(e);
    if (!part) return;
    const touch = e.pointerType === 'touch';
    const { x } = chart.view();
    from = {
      id: e.pointerId,
      touch,
      t: performance.now(),
      px: e.clientX,
      part,
      at: valueAt(shareOf(e)),
      x,
      was: chart.windowed('x') ? x : undefined,
      up: ascends(),
    };
    live = dropped = false;
    last = e.clientX;
    if (touch) claim(chart, e.pointerId);
    listen('addEventListener');
    // A finger may be there to scroll the page, which its first move or its lift tells.
    if (part !== 'outside' || touch) return;
    begin(from);
    ask(from.x);
  };
  const listen = (on: 'addEventListener' | 'removeEventListener') => {
    doc[on]('pointermove', move as EventListener, true);
    doc[on]('pointerup', up as EventListener, true);
    doc[on]('pointercancel', lost as EventListener, true);
    doc[on]('keydown', key as EventListener, true);
    doc[on]('contextmenu', menu, true);
    doc[on]('selectstart', unselect, true);
    win[on]('blur', end);
  };
  const end = () => {
    if (!from) return;
    claimed.get(chart)?.delete(from.id);
    from = undefined;
    listen('removeEventListener');
    settle(chart, 'navigator');
    // At once, so that follow(), which looks a frame after the lift, sees where the window was left.
    flush();
  };
  /** Ends the press and drops what it asked for last. */
  const leave = () => {
    pending = undefined;
    end();
  };
  const abandon = () => {
    if (!from || dropped) return;
    dropped = true;
    pending = undefined;
    if (live) chart.propose({ x: from.was });
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') abandon();
  };
  const lost = (e: PointerEvent) => {
    if (e.pointerId !== from?.id) return;
    try {
      abandon();
    } finally {
      end();
    }
  };
  const menu = (e: Event) => {
    if (from?.touch) e.preventDefault();
    else end();
  };
  const up = (e: PointerEvent) => {
    const press = from;
    if (!press || e.pointerId !== press.id) return;
    move(e);
    const still = press.touch && !live && !dropped;
    const now = performance.now();
    const tap = still && now - press.t < TAP_MS;
    const { px } = press;
    const again = tap && tapped && now - tapped.t < DOUBLE_TAP_MS && Math.abs(px - tapped.px) < DOUBLE_TAP_PX;
    tapped = tap && !again ? { px, t: now } : undefined;
    if (again) ask(undefined);
    else if (still && press.part === 'outside') {
      begin(press);
      ask(press.x);
    }
    end();
  };
  const step = (e: KeyboardEvent) => {
    const i = sliders.indexOf(e.target as HTMLElement);
    const by = STEPS[e.key];
    if (i < 0 || !by || from || chart.drag.active || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    // The app hears of a zoom shown here, and may take the strip or the chart away.
    zooming.get(chart)?.();
    if (!chart.laid() || box.style.display) return;
    const { x } = chart.view();
    const [a, b] = shares(x);
    if (i === 1) slide(x, a + by);
    else want(...resized(x, i === 2, (i === 2 ? b : a) + by));
    // At once, as follow() would take a window that comes after its own for one the user left.
    flush();
  };
  const whole = () => ask(undefined);
  const point = (e: PointerEvent) => {
    if (from) return;
    const part = partOf(e);
    const [a, b] = shares();
    box.style.cursor =
      part === 'start' || part === 'end' ? 'ew-resize' : part === 'window' && b - a < 1 - EDGE ? 'grab' : '';
  };
  // A chart with no room does not run its features' update().
  chart.onReport(() => {
    if (!chart.laid()) leave();
  });
  box.addEventListener('pointerdown', down);
  box.addEventListener('pointermove', point);
  box.addEventListener('dblclick', whole);
  box.addEventListener('keydown', step);

  return {
    /** Puts the window where the chart's is, or takes it away. */
    place(shown: boolean) {
      box.style.display = shown ? '' : 'none';
      // Dropped, as the app must not hear of a window inside an update.
      if (!shown || (from && from.up !== ascends())) leave();
      if (!shown) return;
      const { left } = chart.margin();
      const w = wide();
      const { x } = chart.view();
      const at = shares(x);
      const [a, b] = at.map(t => t * w) as Span;
      // The handles reach past the ends of the strip, as far as the chart goes.
      const [before, after] = [Math.min(left, TOUCH_REACH), Math.min(chart.margin().right, TOUCH_REACH)];
      Object.assign(box.style, { left: `${left - before}px`, width: `${before + w + after}px` });
      const { muted, surface } = chart.theme();
      const put = (e: HTMLElement, x: number, width: number) =>
        Object.assign(e.style, { left: `${before + x}px`, width: `${width}px`, borderColor: muted });
      put(shades[0]!, 0, a).background = muted;
      put(shades[1]!, b, w - b).background = muted;
      // Chromium leaves the colour out of its ring round an element this narrow.
      put(sliders[1]!, a, Math.max(2, b - a)).outlineOffset = b - a < 8 ? '3px' : '';
      put(sliders[0]!, a - 4, 8).background = surface;
      put(sliders[2]!, b - 4, 8).background = surface;
      const [first, final] = written(x) as [string, string];
      const percent = (t: number) => String(Math.round(t * 1e4) / 100);
      const say = (i: number, now: number, min: number, max: number, text: string) => {
        const e = sliders[i]!;
        e.setAttribute('aria-valuenow', percent(now));
        e.setAttribute('aria-valuemin', percent(min));
        e.setAttribute('aria-valuemax', percent(max));
        e.setAttribute('aria-valuetext', text);
      };
      const [start, end] = at;
      say(0, start, resized(x, false, 0)[0], resized(x, false, 1)[0], first);
      say(1, start, 0, 1 - end + start, first === final ? first : `${first} to ${final}`);
      say(2, end, resized(x, true, 0)[1], resized(x, true, 1)[1], final);
    },
    destroy() {
      leave();
      cancel?.();
      unhold(chart, 'navigator');
      box.remove();
    },
  };
}

/** A strip under the chart that draws the whole data. It is left out where the plot would be under twice as high. */
export function navigator(options: NavigatorOptions = {}): Feature {
  return navigatorOf(options);
}

export function navigatorOf({ height = 40 }: NavigatorOptions, given?: Written): Feature {
  if (!(Number.isFinite(height) && height > 0))
    throw new RangeError(`navigator: height takes a number of pixels above 0, not ${String(height)}`);
  return single('navigator', chart => {
    const canvas = chart.layer('canvas', 'bottom:0;display:none');
    canvas.ariaHidden = 'true';
    unprinted.add(canvas);
    const ctx = context(canvas);
    // What the last paint read from CSS: it can change while the marks and the theme are the objects they were.
    const inks = new Map<string, string>();
    if (ctx)
      extend(ctx, css => {
        if (typeof css !== 'string') return css;
        const color = chart.color(css);
        if (color !== css) inks.set(css, color);
        return color;
      });
    const view = windowOn(chart, height, given);
    let fits = false;
    let bare = false;
    let painted: readonly unknown[] = [];
    // The dots' solver, which comes after, takes at most half of what is left.
    const settle = keepRoom(chart, 'bottom', ({ top, bottom }) => {
      if (bare) return undefined;
      const fit =
        chart.frame() === 'axes' &&
        chart.size().height - top - bottom >= 3 * height + GAP &&
        dataOf(chart.listed()).some(k => k.points > 0);
      return { room: fit ? height + GAP : 0, commit: () => (fits = fit) };
    });
    const lay = (without: boolean) => {
      bare = without;
      pictured.set(chart.root, without);
      try {
        try {
          chart.relay();
        } finally {
          // relay() runs no update(), where the legend and the names would follow the plot's new margins, also where a
          // paint throws after them.
          settle();
        }
      } finally {
        pictured.delete(chart.root);
        picturing.get(chart.root)?.(without);
      }
    };
    roomless.set(chart.root, () => (fits ? lay : undefined));
    return {
      update() {
        settle();
        canvas.style.display = fits ? '' : 'none';
        view.place(fits);
        if (!fits) return;
        const { left, right } = chart.margin();
        const wide = chart.size().width - left - right;
        const dpr = chart.win.devicePixelRatio || 1;
        const [W, H] = [Math.max(1, Math.round(wide * dpr)), Math.max(1, Math.round(height * dpr))];
        Object.assign(canvas.style, { left: `${left}px`, width: `${wide}px`, height: `${height}px` });
        if (!ctx) return;
        const next = [W, H, JSON.stringify(chart.domain()), chart.theme(), ...chart.marks()];
        const same = next.length === painted.length && next.every((v, i) => v === painted[i]);
        if (same && [...inks].every(([css, color]) => chart.color(css) === color)) return;
        inks.clear();
        painted = next;
        [canvas.width, canvas.height] = [W, H];
        paint(chart, ctx, W, H, dpr);
      },
      destroy() {
        roomless.delete(chart.root);
        view.destroy();
        canvas.remove();
      },
    };
  });
}
