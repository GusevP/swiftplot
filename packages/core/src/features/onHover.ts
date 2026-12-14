import { captures } from '../chart.js';
import { copied, keep, sameData } from '../equal.js';
import { NEAREST_PX, reachIn, same } from '../shared.js';
import type { Feature, Hit, Hover, Internals, Mark } from '../types.js';
import { owns, pick, position, reachOf, released, strayed } from './pointer.js';
import { seriesAt, together, type ByX } from './pointing.js';
import type { TooltipSeries } from './tooltip.js';

type Values = { x: number; y: number; y2?: number };
type Clicked = { x: number; y: number; y2?: number; rows?: TooltipSeries[] | null };
/** Whether a report reads rows by x, and from which text: true for the chart's tooltip's, else none. */
type Rows = () => ByX | boolean | undefined;
type Picked = (Hit & { mark: Mark }) | null;
type Slot<F> = () => F | undefined;
type Under = { px: number; py: number; hit: Picked };
/** A report's own reach, read at each move: undefined for the chart's, else 20 px. */
type Reach = () => number | undefined;
export type HoverReport = (hover: Hover | null) => void;
export type ClickReport = (hit: Picked, at: Clicked) => void;
export type PointerReport = (pointer: Values | null) => void;
// Not the event itself, which loses its target after its dispatch inside a shadow tree, and not the target, which
// the app may take out of the overlay from under the pointer.
type Point = { clientX: number; clientY: number; own: boolean; direct: boolean };
type Pointing = {
  at?: Point;
  /** What is under the pointer for each report that wants it, at its reach then, picked before any feature moves focus. */
  under: Map<{ reach: Reach }, Under | undefined>;
  hovers: { to: Slot<HoverReport>; reach: Reach; report(): void }[];
  clicks: { to: Slot<ClickReport>; reach: Reach; rows: Rows }[];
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
  // Teardown, of a destroy() or of a plot() that failed, marks the chart destroyed before anything else it does.
  const gone = () => captures.get(root)!(true) === undefined;
  const p: Pointing = { under: new Map(), hovers: [], clicks: [], pointers: [], aim: () => aim() };
  charts.set(chart, p);
  const pointOf = (e: MouseEvent): Point => ({
    clientX: e.clientX,
    clientY: e.clientY,
    own: owns(chart, e.target),
    direct: e.target === root,
  });
  const clicked = (e: Point, reach: number): Under | undefined => {
    if (chart.drag.active || !e.own) return undefined;
    const { px, py, inside } = position(chart, e.clientX, e.clientY);
    return inside ? { px, py, hit: pick(chart, px, py, reach) } : undefined;
  };
  /**
   * What is under the point for each report that wants it, picked once per reach and read by report, as one report may
   * change the reach of the next.
   */
  const picks = (e: Point | undefined, wanted: { reach: Reach }[]) => {
    const under = new Map<{ reach: Reach }, Under | undefined>();
    if (!e) return under;
    const at = new Map<number, Under | undefined>();
    for (const w of wanted) {
      const r = reachOf(chart, w.reach()) ?? NEAREST_PX;
      if (!at.has(r)) at.set(r, clicked(e, r));
      under.set(w, at.get(r));
    }
    return under;
  };
  const aim = () => {
    const { at } = p;
    const clicks = p.clicks.filter(c => c.to());
    p.under = picks(at, [...clicks, ...p.hovers.filter(h => h.to())]);
    const hit = clicks.some(c => p.under.get(c)?.hit);
    root.style.cursor = at?.direct && hit ? 'pointer' : '';
  };
  const each = () => {
    for (const h of p.hovers) if (!gone()) h.report();
  };
  const hover = () => together(each);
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
    if (gone()) return;
    p.at = undefined;
    aim();
    tell(null);
    hover();
  };
  // Capturing, as the target is the root: before a tooltip's pin wherever it stands, so an update made here keeps the pin.
  root.addEventListener(
    'click',
    e => {
      if (gone() || e.target !== root || strayed(chart, e)) return;
      const clicks = p.clicks.filter(c => c.to());
      const under = picks(pointOf(e), clicks);
      together(() => {
        for (const k of clicks) {
          const c = under.get(k);
          if (!c || gone()) continue;
          const by = k.rows();
          const at: Clicked = valuesAt(chart, c.px, c.py);
          if (by) at.rows = seriesAt(chart, by === true ? undefined : by, c.px, c.py, null, 'own', true);
          k.to()?.(c.hit && shaped(chart, c.hit), at);
        }
      });
    },
    true,
  );
  let listening = false;
  // Once every feature is made: one listed later, such as hoverFocus(), moves the focus first, which decides which of overlapping marks is hit.
  const listen = () => {
    if (listening) return;
    listening = true;
    root.addEventListener('pointerup', e => released(chart, e) && point(e), true);
    root.addEventListener('pointerleave', unpoint);
    root.addEventListener('pointercancel', unpoint);
    root.addEventListener('pointerdown', point);
    root.addEventListener('pointermove', point, true);
  };
  chart.onReport(() => (listen(), aim()), 1);
  chart.onReport(() => (listen(), hover()), 2);
  return p;
};

/** Reports each new hover to what `to` gives, while it gives one; again() forgets the last and reports what is under the pointer now. */
export const hovers =
  (to: Slot<HoverReport>, reach: Reach = () => undefined, rows: Rows = () => undefined) =>
  (chart: Internals) => {
    const p = pointing(chart);
    let key: readonly unknown[] = [];
    let read: readonly unknown[] | undefined;
    let mark: Mark | undefined;
    let row: number | undefined;
    let data: ReturnType<typeof keep> | undefined;
    // The values themselves against the mark last seen, and the copy for what was written into that mark's since.
    const unchanged = (k: Mark) =>
      k === mark || (sameData(copied(k.options, row), data?.data) && sameData(k.options, mark?.options));
    const forget = () => {
      key = [];
      read = mark = data = undefined;
    };
    const said = ({ px, py, hit }: Under, synced: boolean): Hover => ({
      px,
      py,
      hit: hit && {
        ...shaped(chart, hit),
        px: chart.xPx(hit.x),
        py: chart.yPx(hit.y, chart.yAxis(hit.mark)),
      },
      ...(synced && { synced: true as const }),
    });
    // Not the mark itself, which an app may make anew in each update: one made from the report would report without end.
    const keyOf = (next: Hover | null, marks: readonly Mark[]): readonly unknown[] => {
      const h = next?.hit;
      const k = h?.mark;
      return next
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
    };
    const repeats = (next: Hover | null, marks: readonly Mark[]) => {
      const k = next?.hit?.mark;
      const repeated = same(key, keyOf(next, marks)) && (!k || unchanged(k));
      mark = k;
      return repeated;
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
      const keyed = chart.keyed?.();
      const own = keyed ?? p.under.get(hovered);
      const heard = own ? null : (chart.linked?.shown ?? null);
      const u = own ?? (heard === null ? undefined : { px: heard, py: NaN, hit: null });
      const next = u && chart.laid() ? said(u, !own) : null;
      const by = next && rows();
      if (next && by) {
        const matched = own ? null : chart.linked?.at();
        const heardAt = matched && typeof matched === 'object' ? matched : null;
        const row = heardAt && 'mark' in heardAt ? heardAt : null;
        next.rows = seriesAt(
          chart,
          by === true ? undefined : by,
          next.px,
          own ? next.py : undefined,
          keyed ?? row,
          keyed ? 'keys' : own ? 'own' : 'link',
          false,
          heardAt && !('mark' in heardAt) ? heardAt.x : undefined,
        );
      }
      // By content, so an app that redraws from the report is not told again.
      const seen =
        next?.rows === undefined
          ? undefined
          : next.rows
            ? next.rows.flatMap(r => [r.label, r.y, r.axis, r.visible])
            : [null];
      const still = seen === read || (!!seen && !!read && same(read, seen));
      if (!own && next && key[0] === next.px) {
        // A linked hover gives no y and no hit: at the x last reported it is the same place while a pointer left there
        // would report the same.
        const py = key[1] as number;
        if (
          still &&
          (!mark ||
            repeats(
              said(
                { px: next.px, py, hit: pick(chart, next.px, py, reachOf(chart, reach()) ?? NEAREST_PX) },
                false,
              ),
              marks,
            ))
        )
          return;
      } else if (repeats(next, marks) && still) return;
      read = seen;
      const h = next?.hit;
      const k = (mark = h?.mark);
      row = h?.row;
      if (k && data?.of === k.options) data.to(row);
      else data = k && keep(k.options, row);
      key = keyOf(next, marks);
      cb(next);
    };
    const hovered = { to, reach, report };
    p.hovers.push(hovered);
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
export const clicks =
  (to: Slot<ClickReport>, reach: Reach = () => undefined, rows: Rows = () => undefined) =>
  (chart: Internals) => {
    const p = pointing(chart);
    p.clicks.push({ to, reach, rows });
    return { destroy() {}, again: p.aim };
  };

export const pointers = (to: Slot<PointerReport>) => (chart: Internals) => {
  pointing(chart).pointers.push(to);
  return { destroy() {} };
};

export type ReachOptions = {
  /**
   * How far from the pointer, in CSS pixels, a mark answers, `Infinity` for anywhere in the plot and nothing outside
   * it, where any other reach goes no further than 20. A dot is measured to its centre, a bar and a tick to their drawn
   * edge, 0 inside, a line to its stroke; an error bar answers within 4 px of its strokes at any reach. Anything but a
   * number from 0 up throws.
   * @default 20
   */
  reach?: number;
};

export type HoverOptions = ReachOptions & {
  /**
   * `'x'` adds `rows` to the hover, and to the values beside a click's hit: each labelled mark not hidden that a
   * tooltip in mode `'x'` reads at the x it would read, with the chart's tooltip where it has one in mode `'x'` (its
   * `snap`, and `value` and `missing` deciding `visible`), else at the pointer's own x; null outside the plot.
   * Anything but `'x'` or `'nearest'` throws.
   * @default 'nearest'
   */
  mode?: 'x' | 'nearest';
};

const byX = (name: string, mode: unknown): Rows => {
  if (mode !== undefined && mode !== 'x' && mode !== 'nearest')
    throw new TypeError(`${name}: mode takes 'x' or 'nearest'`);
  const x = mode === 'x';
  return () => x;
};

/**
 * Calls `cb` as the user's pointer, the point a11y()'s keys chose, or another chart's that linked() brings, moves
 * over the plot, and when what is under it at rest changes, such as after a zoom or new data; with null once as it
 * leaves the plot or a drag starts. A mark that answers no pointer, such as a `line()` without `hit`, gives a null
 * hit. Nothing is called twice for the same pointer, hit and rows; it is called after onLayout and onPointerChange.
 */
export const onHover = (cb: HoverReport, options: HoverOptions = {}): Feature => {
  const reach = reachIn('onHover', options.reach);
  return hovers(
    () => cb,
    () => reach,
    byX('onHover', options.mode),
  );
};

/**
 * Calls `cb` for a click on the plot, but not for one that ends a drag: with what is within `reach` of it or a dot it is
 * inside, or null, and the values at the click, y2 among them when there is a second axis. A hit's y is on its mark's
 * own axis, and with `mode: 'x'` the rows there. The cursor is a pointer over a hit.
 */
export const onClick = (cb: ClickReport, options: HoverOptions = {}): Feature => {
  const reach = reachIn('onClick', options.reach);
  return clicks(
    () => cb,
    () => reach,
    byX('onClick', options.mode),
  );
};

/** Calls `cb` as the user's pointer moves over the plot, and with null once as it leaves or a drag starts; never for update(). */
export const onPointerChange = (cb: PointerReport): Feature => pointers(() => cb);
