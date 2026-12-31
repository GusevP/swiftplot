import { clamp, NEAREST_PX } from '../shared.js';
import type { Feature, Hit, Internals, Mark, Span } from '../types.js';

export const SLOP_PX = 4;
/** How soon and how near a second tap makes a double tap, and how long a press may last to be a tap. */
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_PX = 20;
export const TAP_MS = 500;
/** How far a finger may stray while it is held still. */
export const WOBBLE_PX = 10;

export const unselect = (e: Event) => e.preventDefault();

/** Which features drag on a chart now, each with the timer that lets it go: `drag.active` holds until the last has. */
const holders = new WeakMap<Internals, Map<string, number>>();
export const hold = (chart: Internals, by: string) => {
  const all = holders.get(chart) ?? new Map<string, number>();
  chart.win.clearTimeout(all.get(by));
  holders.set(chart, all.set(by, 0));
  chart.drag.active = true;
};

export const unhold = (chart: Internals, by: string) => {
  const all = holders.get(chart);
  chart.win.clearTimeout(all?.get(by));
  all?.delete(by);
  if (!all?.size) chart.drag.active = false;
};

/** Lets go of `drag.active` after the click the browser sends for this release, which a drag must not count as one. */
export const settle = (chart: Internals, by: string) => {
  const all = holders.get(chart);
  if (!all?.has(by)) return;
  chart.win.clearTimeout(all.get(by));
  all.set(
    by,
    chart.win.setTimeout(() => {
      unhold(chart, by);
      if (!chart.drag.active) chart.sync();
    }, 0),
  );
};

/**
 * The reach of an easy chart's `reach` prop, read at each move, for its pointer features given none of their own; one
 * that gives none falls back to the reach given before it, as a controller's prop left out does to its spec's.
 */
const reaches = new WeakMap<Internals, () => number | undefined>();
export const reaching =
  (reach: () => number | undefined): Feature =>
  chart => {
    const before = reaches.get(chart);
    reaches.set(chart, () => reach() ?? before?.());
    return { destroy() {} };
  };
/** A feature's reach: its own, else the chart's, else undefined, where each feature has its own default. */
export const reachOf = (chart: Internals, own: number | undefined) => own ?? reaches.get(chart)?.();

/**
 * What answers the pointer at (px, py) within reach: a dot, line, tick or error bar within min(reach, 20) px, then the
 * shape the pointer is inside, then the nearest bar's edge or anything else within reach.
 */
export function pick(
  chart: Internals,
  px: number,
  py: number,
  reach = NEAREST_PX,
): (Hit & { mark: Mark }) | null {
  if (reach > NEAREST_PX) {
    const m = chart.margin();
    const { width, height } = chart.size();
    // Outside the plot Infinity reaches nothing, and any other reach no further than by default.
    if (px < m.left || px > width - m.right || py < m.top || py > height - m.bottom) {
      if (reach === Infinity) return null;
      reach = NEAREST_PX;
    }
  }
  // Asked just above 0, a tick or anything else measured to its edge answers at reach 0 where the pointer is on it,
  // while chart.hit at max 0 keeps 0.14's answer for the features that ask what is under the pointer.
  const r = Math.min(reach, NEAREST_PX) || Number.MIN_VALUE;
  const point = (h: (Hit & { mark: Mark }) | null) =>
    h && h.mark.type !== 'bar' && (h.distance < r || h.mark.type === 'line') ? h : null;
  // A filled shape the pointer is inside reports r, as a line on the boundary can; chart.hit gives a line only where
  // nothing else answers.
  const near = chart.hit(px, py, r, t => t === 'bar');
  const shape = point(near) ? null : near;
  const first = point(near) ?? (shape && chart.hit(px, py, r, t => t !== 'line'));
  if (first) return first;
  const bars = chart.marks().some(k => k.type === 'bar');
  const under = bars ? chart.hit(px, py, 0) : null;
  if (under?.mark.type === 'bar') return under;
  if (shape || !(bars || reach > r)) return shape;
  const other = chart.hit(px, py, reach, t => t === 'line');
  if (!(reach > r)) return other;
  if (!other) return chart.hit(px, py, reach);
  // Nothing is under the pointer, so only a line strictly nearer beats other: asked just below its distance, as a mark
  // may answer at max itself (radar does) and chart.hit prefers it to any line.
  const line = chart.hit(px, py, other.distance * (1 - Number.EPSILON));
  return line?.mark.type === 'line' && line.distance < other.distance ? line : other;
}

/** Where a hit is on the chart in CSS pixels, on its mark's own y axis. */
export const pixelOf = (chart: Internals, hit: Pick<Hit, 'x' | 'y'> & { mark: Mark }) => ({
  px: chart.xPx(hit.x),
  py: chart.yPx(hit.y, chart.yAxis(hit.mark)),
});

/** Where a point of the chart in CSS pixels is on its plot rectangle, and whether it is inside. */
export const onPlot = (chart: Internals, px: number, py: number) => {
  const { width, height } = chart.size();
  const m = chart.margin();
  const [w, h] = [width - m.left - m.right, height - m.top - m.bottom];
  const inside = px >= m.left && px <= m.left + w && py >= m.top && py <= m.top + h;
  return { px, py, inside, w, h, at: { x: (px - m.left) / w, y: 1 - (py - m.top) / h } };
};

/** Where a point of the page is on the chart in CSS pixels, and whether it is inside the plot rectangle. */
export function position(chart: Internals, clientX: number, clientY: number) {
  const { width, height } = chart.size();
  const box = chart.root.getBoundingClientRect();
  return onPlot(
    chart,
    ((clientX - box.left) * width) / box.width,
    ((clientY - box.top) * height) / box.height,
  );
}

/**
 * The presses on each overlay's children by pointer id, false once released with the click still to come, and what
 * the live chart does when they change: by overlay, which a chart made again takes over.
 */
export const presses = new WeakMap<HTMLElement, { held: Map<number, boolean>; changed(): void }>();

/** Whether this is the release of a press on an overlay child by a pointer that goes on hovering. */
export const released = ({ overlay }: Internals, e: PointerEvent) =>
  e.pointerType !== 'touch' && !!overlay && presses.get(overlay)?.held.get(e.pointerId) === false;

/**
 * Whether a click or a double click on the root ends a press that began on an overlay child and was released off it: the
 * browser sends it to the common ancestor of the two ends.
 */
export const strayed = ({ overlay }: Internals, e: MouseEvent) => {
  const held = overlay && presses.get(overlay)?.held;
  // Some browsers send a click as a MouseEvent, which does not name its pointer, and so are double clicks.
  const id = (e as Partial<PointerEvent>).pointerId;
  return !!held && (id === undefined ? held.size > 0 : held.has(id));
};

/** Whether a hover is the chart's own: on it or on the app's DOM over it, and not on a control such as a legend's. */
export const owns = (chart: Internals, target: EventTarget | null) =>
  target === chart.root || !!chart.overlay?.contains(target as Node | null);

/** The buttons over the rings of notes() and the box of their texts, which take a press as any control does but leave ctrl and the wheel, over a button a plain wheel too, to the plot under them. */
export const rings = new WeakSet<EventTarget>();

/** Where a pointer event is in CSS pixels, and whether it is on the plot of a chart with axes itself, and not on the app's DOM over it. */
export function locate(chart: Internals, e: MouseEvent, target = e.target) {
  const { inside, ...where } = position(chart, e.clientX, e.clientY);
  return { ...where, over: inside && chart.frame() === 'axes' && target === chart.root };
}

export const widthOf = (chart: Internals, s: Span) => Math.abs(chart.real('x', s[1]) - chart.real('x', s[0]));

/** The width in axis units of the x span s once the chart fits it inside its domain: a span pushed off a log edge narrows or widens. */
export const fittedWidth = (chart: Internals, s: Span) => {
  const { x } = chart.domain();
  return widthOf(chart, clamp(s, x) ?? x);
};

/** The narrowest x span, in axis units, that zoom() lets a gesture reach on a chart; a brush's zoom keeps to it too. */
export const narrowest = new WeakMap<Internals, number>();
/** The widest one, in the same way. */
export const widest = new WeakMap<Internals, number>();

/** Shows now the window zoom() keeps for its next frame, for a feature that starts from the one shown. */
export const zooming = new WeakMap<Internals, () => void>();

/** The touch presses a feature drags with, by pointer id: a context menu, which the feature prevents, does not end them. */
export const claimed = new WeakMap<Internals, Set<number>>();
export const claim = (chart: Internals, id: number) =>
  claimed.set(chart, (claimed.get(chart) ?? new Set()).add(id));

/** Where between lo and hi the increasing f reaches target, trying `guess` first: it is exact on a linear axis. */
export const reach = (f: (t: number) => number, target: number, lo: number, hi: number, guess: number) => {
  if (Math.abs(f(guess) - target) <= target * 1e-9) return guess;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (f(m) < target) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};

/**
 * A zoom factor for the x span s about the value a, at the share `at` of the span, held so the span in axis units goes no
 * further past `min` or `max` than it already is: a pinch that moves to where a log axis is wider or narrower can need
 * a factor on the other side of 1.
 */
export const limited = (
  chart: Internals,
  s: Span,
  k: number,
  min = 0,
  max = Infinity,
  at = 0.5,
  a = s[0] + at * (s[1] - s[0]),
) => {
  const d = s[1] - s[0];
  const moved = a !== s[0] + at * d;
  if (!min && max === Infinity) return k;
  if (!moved && (k > 1 ? max === Infinity : !min)) return k;
  const w = widthOf(chart, s);
  if (!w) return k;
  const f = (t: number) => fittedWidth(chart, [a - at * d * t, a + (1 - at) * d * t]);
  const [low, high, now] = [Math.min(min, w), Math.max(max, w), f(k)];
  if (now >= low && now <= high) return k;
  const target = now > high ? high : low;
  const { x } = chart.domain();
  let [lo, hi] = [Math.min(k, 1), Math.max(Math.min(k, Math.abs((x[1] - x[0]) / d)), 1)];
  for (let i = 0; i < 60 && f(lo) > target; i++) lo /= 2;
  for (let i = 0; i < 60 && f(hi) < target; i++) hi *= 2;
  return reach(f, target, lo, hi, target / w);
};
