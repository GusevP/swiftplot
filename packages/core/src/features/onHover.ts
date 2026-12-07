import { captures } from '../chart.js';
import { copied, keep, sameData } from '../equal.js';
import { NEAREST_PX, same } from '../shared.js';
import type { Feature, Hit, Hover, Internals, Mark } from '../types.js';
import { owns, position, released, strayed } from './pointer.js';

type Values = { x: number; y: number; y2?: number };
type Picked = (Hit & { mark: Mark }) | null;
type Slot<F> = () => F | undefined;
export type HoverReport = (hover: Hover | null) => void;
export type ClickReport = (hit: Picked, at: Values) => void;
export type PointerReport = (pointer: Values | null) => void;
// Not the event itself, which loses its target after its dispatch inside a shadow tree, and not the target, which
// the app may take out of the overlay from under the pointer.
type Point = { clientX: number; clientY: number; own: boolean; direct: boolean };
type Pointing = {
  at?: Point;
  under?: { px: number; py: number; hit: Picked };
  hovers: { to: Slot<HoverReport>; report(): void }[];
  clicks: Slot<ClickReport>[];
  pointers: Slot<PointerReport>[];
  aim: () => void;
};

const valuesAt = (chart: Internals, px: number, py: number): Values => ({
  x: chart.real('x', chart.xValue(px)),
  y: chart.real('y', chart.yValue(py)),
  ...(chart.view().y2 && { y2: chart.real('y2', chart.yValue(py, 'y2')) }),
});

const shaped = (chart: Internals, hit: Hit & { mark: Mark }) => {
  const on = chart.yAxis(hit.mark);
  return {
    ...hit,
    mark: chart.origin(hit.mark),
    x: chart.real('x', hit.x),
    y: chart.real(on, hit.y),
    ...(hit.value !== undefined && { value: chart.real(on, hit.value) }),
  };
};

const charts = new WeakMap<Internals, Pointing>();

// One per chart, so that a move costs one hit test and the pointer is told before the hover, wherever each stands in use.
const pointing = (chart: Internals): Pointing => {
  const had = charts.get(chart);
  if (had) return had;
  const { root } = chart;
  // The chart is registered only once plot() returns, and teardown marks it destroyed before it takes the root out.
  const gone = () => {
    const live = captures.get(root);
    return live ? live(true) === undefined : !root.parentNode;
  };
  const p: Pointing = { hovers: [], clicks: [], pointers: [], aim: () => aim() };
  charts.set(chart, p);
  const clicking = () => p.clicks.some(to => to());
  const pointOf = (e: MouseEvent): Point => ({
    clientX: e.clientX,
    clientY: e.clientY,
    own: owns(chart, e.target),
    direct: e.target === root,
  });
  const clicked = (e: Point) => {
    if (chart.drag.active || !e.own) return undefined;
    const { px, py, inside } = position(chart, e.clientX, e.clientY);
    return inside ? { px, py, hit: chart.hit(px, py, NEAREST_PX) } : undefined;
  };
  const aim = () => {
    const { at } = p;
    p.under = at && (clicking() || p.hovers.some(h => h.to())) ? clicked(at) : undefined;
    root.style.cursor = at?.direct && p.under?.hit && clicking() ? 'pointer' : '';
  };
  const hover = () => {
    for (const h of p.hovers) if (!gone()) h.report();
  };
  let told = false;
  const tell = (v: Values | null) => {
    if (!v && !told) return;
    told = !!v;
    for (const to of p.pointers) if (!gone()) to()?.(v);
  };
  const point = (e: PointerEvent) => {
    if (gone() || chart.drag.child) return;
    const at = (p.at = pointOf(e));
    aim();
    const { px, py, inside } = position(chart, e.clientX, e.clientY);
    tell(at.own && inside && chart.frame() === 'axes' && !chart.drag.active ? valuesAt(chart, px, py) : null);
    hover();
  };
  const unpoint = () => {
    p.at = undefined;
    aim();
    tell(null);
    hover();
  };
  root.addEventListener('pointerleave', unpoint);
  root.addEventListener('pointercancel', unpoint);
  // Capturing, as the target is the root: before a tooltip's pin wherever it stands, so an update made here keeps the pin.
  root.addEventListener(
    'click',
    e => {
      if (e.target !== root || strayed(chart, e)) return;
      const c = clicking() && clicked(pointOf(e));
      if (!c) return;
      const [hit, at] = [c.hit && shaped(chart, c.hit), valuesAt(chart, c.px, c.py)];
      for (const to of p.clicks) if (!gone()) to()?.(hit, at);
    },
    true,
  );
  let listening = false;
  // Once every feature is made: one listed later, such as tooltip(), may focus what decides which of overlapping marks is hit.
  const listen = () => {
    if (listening) return;
    listening = true;
    root.addEventListener('pointerup', e => released(chart, e) && point(e), true);
    root.addEventListener('pointerdown', point);
    root.addEventListener('pointermove', point, true);
  };
  chart.onReport(() => (listen(), aim()), 1);
  chart.onReport(() => (listen(), hover()), 2);
  return p;
};

/** Reports each new hover to what `to` gives, while it gives one; again() forgets the last and reports what is under the pointer now. */
export const hovers = (to: Slot<HoverReport>) => (chart: Internals) => {
  const p = pointing(chart);
  let key: readonly unknown[] = [];
  let mark: Mark | undefined;
  let row: number | undefined;
  let data: ReturnType<typeof keep> | undefined;
  // The values themselves against the mark last seen, and the copy for what was written into that mark's since.
  const unchanged = (k: Mark) =>
    k === mark || (sameData(copied(k.options, row), data?.data) && sameData(k.options, mark?.options));
  const forget = () => {
    key = [];
    mark = data = undefined;
  };
  const report = () => {
    const cb = to();
    if (!cb) return forget();
    const marks = chart.listed();
    // A press on a child holds the hover, but not over data that no longer has what it names.
    if (chart.drag.child && p.at) {
      const [, , type, id] = key;
      const seen = marks.find((k, i) => k.type === type && (k.key ?? i) === id && unchanged(k));
      if (seen) mark = seen;
      if (seen || !mark) return;
    }
    let next: Hover | null = null;
    const u = chart.keyed?.() ?? p.under;
    if (u && chart.laid()) {
      const { px, py, hit } = u;
      next = {
        px,
        py,
        hit: hit && {
          ...shaped(chart, hit),
          px: chart.xPx(hit.x),
          py: chart.yPx(hit.y, chart.yAxis(hit.mark)),
        },
      };
    }
    const h = next?.hit;
    const k = h?.mark;
    // Not the mark itself, which an app may make anew in each update: one made from the report would report without end.
    const now = next
      ? [
          next.px,
          next.py,
          k?.type,
          k && (k.key ?? marks.indexOf(k)),
          k?.label,
          k?.color,
          h?.row,
          h?.px,
          h?.py,
          h?.x,
          h?.y,
          h?.value,
          h?.color,
          h?.distance,
        ]
      : [];
    const repeated = same(key, now) && (!k || unchanged(k));
    mark = k;
    if (repeated) return;
    row = h?.row;
    if (k && data?.of === k.options) data.to(row);
    else data = k && keep(k.options, row);
    key = now;
    cb(next);
  };
  p.hovers.push({ to, report });
  return {
    destroy() {},
    again() {
      forget();
      p.aim();
      report();
    },
  };
};

/** Calls what `to` gives for each click; while it gives one, the cursor is a pointer over a hit, and again() sets it as it now stands. */
export const clicks = (to: Slot<ClickReport>) => (chart: Internals) => {
  const p = pointing(chart);
  p.clicks.push(to);
  return { destroy() {}, again: p.aim };
};

export const pointers = (to: Slot<PointerReport>) => (chart: Internals) => {
  pointing(chart).pointers.push(to);
  return { destroy() {} };
};

/**
 * Calls `cb` as the user's pointer, or the point a11y()'s keys chose, moves over the plot, and when what is under it
 * at rest changes, such as after a zoom or new data; with null once as it leaves the plot or a drag starts. A mark
 * that answers no pointer, such as a line without `hit`, gives a null hit. Nothing is called twice for the same
 * pointer and hit; it is called after onLayout and onPointerChange.
 */
export const onHover = (cb: HoverReport): Feature => hovers(() => cb);

/**
 * Calls `cb` for a click on the plot, but not for one that ends a drag: with what is within 20 px of it or a dot it is
 * inside, or null, and the values at the click, y2 among them when there is a second axis. A hit's y is on its mark's
 * own axis. The cursor is a pointer over a hit.
 */
export const onClick = (cb: ClickReport): Feature => clicks(() => cb);

/** Calls `cb` as the user's pointer moves over the plot, and with null once as it leaves or a drag starts; never for update(). */
export const onPointerChange = (cb: PointerReport): Feature => pointers(() => cb);
