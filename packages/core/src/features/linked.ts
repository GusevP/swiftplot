import {
  isLink,
  named,
  type Link,
  type SyncKey,
  type SyncMember,
  type SyncMessage,
  type SyncView,
} from '../sync.js';
import { lying } from '../marks/bar.js';
import { originals } from '../scales/log.js';
import type { Feature, Internals, Mark, Span } from '../types.js';
import { heldRow, inOrder, xAxisOf, xsOf } from './describe.js';
import { reachOf } from './pointer.js';
import { follows, type SnapOn, type Source } from './pointing.js';
import { rowXs } from './rowXs.js';
import { tipReach } from './tooltip.js';

export type LinkedOptions = {
  /**
   * What is sent: `'x'` the pointer's x, `'nearest'` the row nearest it, while there is one; what is received is shown
   * to readers of the same mode: an x, or in `'nearest'` the row of that key. Give the mode of the tooltip beside it.
   * @default 'x'
   */
  mode?: 'x' | 'nearest';
  /**
   * In mode 'x', the x of the row nearest an x, both in the marks' space, which is sent as the key the other charts
   * match: the tooltip's own `snap` where it gives a row. Without it a continuous x sends only the pointer's x, which
   * the charts with a continuous x show and those with categories do not. An x it answers undefined is as without it.
   */
  snap?: (x: number) => number | undefined;
  /**
   * Shares the window on x too: a zoom, pan, brush or reset here shows the same span of x values on the others that
   * share it, which call their `onViewChange` and send it on to no one; one that joins later takes the last span
   * shown, unless it is made with a `view` of its own, which it keeps. An easy chart's `sync` holds a `view` the app
   * gives it against every span, which it only tells to `onViewChange`. Only between two x axes of one kind, time,
   * linear or log, or two bands of the same keys in the same order; another pair keeps its own window and warns once.
   * @default false
   */
  view?: boolean;
};

type Row = NonNullable<ReturnType<NonNullable<Internals['keyed']>>>;
/**
 * The easy charts' link: `at()` binds a window to the link joined as the gesture is made, and `after()` runs a take
 * once the update being applied commits.
 */
type Relay = Link & { at(): Link['show'] | undefined; after(take: () => void): void };
/** The app's onViewChange while it holds a `view` of its own, to which a window received is told in place of shown. */
type Held = () => ((view: { x: Span; y?: Span; y2?: Span }) => void) | undefined;
type Band = { categories: readonly string[]; keys?: ArrayLike<SyncKey> };
type Index = {
  marks: readonly Mark[];
  axis: unknown;
  by: Link['by'];
  /**
   * The place of each key, or its places where it has several. Finite, all of them, as those of `at`: with no distance
   * from an x, a place can be neither shown nor passed by for a nearer one.
   */
  rows: Map<SyncKey, number | Set<number>>;
  /**
   * In mode 'nearest', each row at each x, as chart.row() numbers it, in the order of the marks; with a step, the first
   * of a heatmap's column, whose cells follow at that step.
   */
  at: Map<number, [Mark, number, number?][]>;
  band?: Band;
  /** Keyed on the band up y, where bars lie down. */
  onY: boolean;
  /** A log x with no by, whose rows are keyed by their places, where a number heard is looked up. */
  log: Log | undefined;
  /** Whether a line or an area runs in steps, which `snap` may read by the step at an x and not by the nearest row. */
  steps: boolean;
};

type Log = { to: (v: number, axis: object) => number };

const kindOf = (axis: object): SyncView['kind'] =>
  'categories' in axis ? 'band' : 'utc' in axis ? 'time' : 'base' in axis ? 'log' : 'linear';
const inward = (v: number, axis: object) => (axis as { to?: Log['to'] }).to?.(v, axis) ?? v;
const keyLists = new WeakMap<Band, readonly SyncKey[]>();
const keysOf = (band: Band) => {
  let keys = keyLists.get(band);
  if (!keys) keyLists.set(band, (keys = band.categories.map((c, i) => band.keys?.[i] ?? c)));
  return keys;
};
const bandOf = (axis: object | undefined) => (axis && 'categories' in axis ? (axis as Band) : undefined);
/**
 * Shares the pointer with the other charts given the same link, a `sync()` or a string that names one: what the
 * user's pointer, a pin, a tap or a11y()'s keys show here, the others show, one rung under their app's `pointer`; the
 * pointer they show is not sent on. A row is matched by its key: its x as the app sees it, ms on a time axis, or on a
 * band axis its category's key or text; a chart with no row of that key shows nothing. Only between two continuous x
 * with no key is the pointer's x shown as it is. A string or link of any other kind throws, and so does a second
 * linked() on one chart and a `by`, which goes on `sync()`.
 */
export function linked(link: Link | string, options: LinkedOptions = {}): Feature {
  if (typeof link !== 'string' && !(isLink(link) && (!options.view || typeof link.show === 'function')))
    throw new TypeError('linked: takes a string or a link from sync()');
  if ((options as { by?: unknown }).by !== undefined)
    throw new Error('linked: by is an option of sync(), not of linked()');
  const mode = options.mode ?? 'x';
  const { snap: own } = options;
  const { held, snapOn = own && ((x: number) => own(x)) } = options as {
    held?: Held;
    snapOn?: SnapOn<number | undefined>;
  };
  const snap = mode === 'x' ? snapOn : undefined;
  return chart => {
    if (chart.linked) throw new Error('linked: one per chart');
    let heard: SyncMessage | null = null;
    let sent: SyncMessage | null = null;
    let wanted: SyncMessage | null = null;
    let hearing = false;
    let index: Index | undefined;
    let given: { marks: readonly Mark[]; axis: object; at?: Map<number, number> } | undefined;
    const logOf = (axis: object | undefined) => (axis && kindOf(axis) === 'log' ? (axis as Log) : undefined);
    // On a log x the key sent or given by() is the value the app gave log().col(), as 10 ** Math.log10(5) is not 5; one
    // whose source was since overwritten, or a place made with to(), has none: it is the shortest number landing there.
    const keyAt = (x: number, axis: object | undefined, sent = false) => {
      const log = logOf(axis);
      if (!log) return chart.real('x', x);
      const marks = chart.marks();
      if (given?.marks !== marks || given.axis !== axis) {
        given = { marks, axis: log };
        for (const k of marks)
          for (const c of k.channels.x) {
            const o = originals.get(c);
            for (let i = 0; o && i < c.length; i++)
              if (Number.isFinite(c[i]) && log.to(o[i]!, log) === c[i])
                (given.at ??= new Map()).set(c[i]!, o[i]!);
          }
      }
      const known = given.at?.get(x);
      if (known !== undefined) return known;
      const v = chart.real('x', x);
      for (let p = 1; sent && p < 17; p++) {
        const r = +v.toPrecision(p);
        if (log.to(r, log) === x) return r;
      }
      return v;
    };
    const member: SyncMember = message => {
      heard = message;
      // Another's clear empties every chart, so what this one still shows is sent again on its next change.
      if (!message) sent = null;
      hearing = true;
      try {
        chart.sync();
      } finally {
        hearing = false;
      }
    };
    // Per chart, so a chart made again with the same feature, as React's StrictMode does, finds the link a string names.
    const to = typeof link === 'string' ? named(link) : link;
    const by = (k: SyncKey | undefined) => (typeof k === 'number' && to.by ? to.by(k) : k);
    const usable = (k: SyncKey | undefined) => (typeof k === 'number' ? Number.isFinite(k) : k !== undefined);
    let viewed: { view: SyncView; joining: boolean } | undefined;
    // An easy chart's update that turns `sync` on installs it on a chart laid out, whose next report may never come.
    let reported = !!chart.laid();
    let taking = false;
    let warned = false;
    // Shown once the chart is laid out: one heard as it joins yields to a window of its own, the app's `view`, unless
    // `held` decides, which tells it to the app holding a view and shows it on any other.
    const take = () => {
      const axis = viewed && xAxisOf(chart);
      if (!axis) return;
      const { view, joining } = viewed!;
      viewed = undefined;
      if (!held && joining && chart.windowed('x')) return;
      const band = bandOf(axis);
      const kind = kindOf(axis);
      const keys = band && keysOf(band);
      if (
        kind !== view.kind ||
        (keys && !(view.keys?.length === keys.length && keys.every((k, i) => Object.is(k, view.keys![i]))))
      ) {
        if (!warned)
          console.warn(
            `swiftplot: linked() shows no window of a ${view.kind} x axis on a ${kind} one${keys && kind === view.kind ? ' of other keys' : ''}`,
          );
        warned = true;
        return;
      }
      // A reversed axis or a log base below 1 sends its ends high first, which clamp() takes only on a reversed domain.
      const ends = view.x && ([inward(view.x[0], axis), inward(view.x[1], axis)] as Span);
      const x = ends && ends[0] > ends[1] ? ([ends[1], ends[0]] as Span) : ends;
      const tell = held?.();
      if (tell) {
        const will = chart.fit({ x });
        // A reset lets go of a window held at the domain, which the app is told as propose() tells its own.
        if (!(x === undefined && chart.windowed('x')) && String(will.x) === String(chart.view().x)) return;
        const real = (k: 'x' | 'y' | 'y2', s: Span): Span => [chart.real(k, s[0]), chart.real(k, s[1])];
        return tell({
          x: real('x', will.x),
          ...(chart.windowed('y') && { y: real('y', will.y) }),
          ...(will.y2 && chart.windowed('y2') && { y2: real('y2', will.y2) }),
        });
      }
      taking = true;
      try {
        chart.propose({ x });
      } finally {
        taking = false;
      }
    };
    const relay = 'after' in to ? (to as Relay) : undefined;
    const due = () => (relay ? relay.after(take) : take());
    const leave = to.join(
      member,
      options.view
        ? (view?: SyncView) => {
            viewed = view && { view, joining: !reported };
            if (view && reported) due();
          }
        : undefined,
    );
    // oxlint-disable-next-line typescript/unbound-method -- called on chart, and put back as it was on destroy
    const propose = chart.propose;
    // Every window a feature moves goes through propose(); the app's own `view` does not, and is not sent. The window
    // and its link are read before propose() calls onViewChange, whose app may re-key, remount or echo the window back.
    const proposing: Internals['propose'] = asked => {
      const axis = !taking && xAxisOf(chart);
      const into = axis && (relay ? relay.at() : (from: SyncMember, view: SyncView) => to.show(from, view));
      if (!into) return propose.call(chart, asked);
      // A reset is the gesture's, as zoom() asks it; a zoom out to the whole domain is a span the others show.
      const reset = !asked || ('x' in asked && asked.x === undefined);
      const [windowed, was] = [chart.windowed('x'), String(chart.view().x)];
      const { x } = chart.fit(asked);
      const band = bandOf(axis);
      const view: SyncView = {
        kind: kindOf(axis),
        ...(!reset && { x: [chart.real('x', x[0]), chart.real('x', x[1])] }),
        ...(band && { keys: keysOf(band) }),
      };
      const moved = propose.call(chart, asked);
      if (moved && (reset ? windowed : String(x) !== was)) into(member, view);
      return moved;
    };
    if (options.view) {
      chart.propose = proposing;
      chart.onReport(() => {
        reported = true;
        due();
      });
    }
    // In mode 'nearest' bars lying down are keyed on the band up y that holds their categories, else rows are on x.
    const keyed = () => {
      const laid = mode === 'nearest' && chart.listed().some(lying) && chart.laid();
      const y = laid && bandOf(laid.axes.find(a => a[0] === 'y')?.[1]);
      return y ? { axis: y, onY: true } : { axis: xAxisOf(chart), onY: false };
    };
    // Built on the first key heard, and again once the marks or the categories change.
    const rows = (axis: object, onY: boolean): Index => {
      const marks = chart.marks();
      if (index?.marks === marks && index.axis === axis && index.by === to.by) return index;
      const found: Index['rows'] = new Map();
      const at = new Map<number, [Mark, number, number?][]>();
      const band = bandOf(axis);
      const log = to.by ? undefined : logOf(axis);
      const keyOf = (x: number) => (log ? x : keyAt(x, axis, true));
      // A heatmap's place on a band is off its category by an ulp, which the index it is looked up by is not.
      const put = (x: number, row: [Mark, number, number?]) => {
        const p = band ? Math.round(x) : x;
        (at.get(p) ?? at.set(p, []).get(p)!).push(row);
      };
      const add = (k: SyncKey | undefined, x: number) => {
        const key = by(k);
        if (!usable(key)) return;
        const had = found.get(key!);
        if (had === undefined) found.set(key!, x);
        else if (typeof had === 'number') {
          if (had !== x) found.set(key!, new Set([had, x]));
        } else had.add(x);
      };
      const take = (x: number | null | undefined, k: Mark, row: number, step?: number) => {
        if (!Number.isFinite(x)) return;
        if (!band) add(keyOf(x!), x!);
        if (mode === 'nearest') put(x!, [k, row, step]);
      };
      if (band) band.categories.forEach((c, i) => add(band.keys?.[i] ?? c, i));
      for (const k of marks) {
        if (!k.points) continue;
        // A heatmap's cells repeat its columns, which are looked up from their places, not cell by cell.
        if (k.type === 'heatmap' && !onY) {
          const places = k.places?.[0] ?? [];
          for (let c = 0; c < places.length; c++) take(places[c], k, c, places.length);
          continue;
        }
        const xs = rowXs(k, onY);
        // In data order, so a key heard with no x finds its first row, though rows.x is sorted.
        for (let row = 0; row < k.points; row++) take(xs[inOrder(k, row)], k, row);
      }
      const steps = marks.some(
        k => (k.type === 'line' || k.type === 'area') && (k.options as { curve?: unknown }).curve === 'step',
      );
      return (index = { marks, axis, by: to.by, rows: found, at, onY, log, steps, ...(band && { band }) });
    };
    // The x of the row of the key heard, in the marks' space. Of several, the one this chart would read at the x sent, so
    // that two charts alike show one row: on steps the one `snap` gives, if it is of the key, else the nearest; with no
    // x sent, the first.
    const matched = (
      m: SyncMessage & { key: SyncKey },
      { rows: found, band, log, steps }: Index,
      axis: object,
    ): number | undefined => {
      const off = (x: number) => {
        const v = band ? band.keys?.[x] : chart.real('x', x);
        return typeof v === 'number' ? Math.abs(v - m.x!) : Infinity;
      };
      const had = found.get(log && typeof m.key === 'number' ? log.to(m.key, log) : m.key);
      if (typeof had !== 'object') return had;
      if (steps && !band && Number.isFinite(m.x)) {
        const at = inward(m.x!, axis);
        const own = snap?.(at, chart.xPx(at), chart);
        if (own !== undefined && had.has(own)) return own;
      }
      let best: number | undefined;
      for (const x of had) if (best === undefined || (m.x !== undefined && off(x) < off(best))) best = x;
      return best;
    };
    // In mode 'nearest', the row the keys would show at x: of the marks with rows, the first with one drawn there.
    const rowAt = (x: number, { at, band, onY }: Index): Row | null => {
      const drawn = (k: Mark, row: number): Row | null => {
        const p = row < 0 ? null : chart.row(k, row);
        return p && { mark: k, row: inOrder(k, row), px: p.px, py: p.py, hit: { ...p, mark: k } };
      };
      for (const k of chart.marks()) {
        if (!k.points) continue;
        if (k.rows?.holding && !onY) {
          // Of overlapping intervals the one holding x may be another row's, so off a band it must be at x itself.
          const row = heldRow(chart, k, x);
          const found = (band || xsOf(k)[inOrder(k, row)] === x) && drawn(k, row);
          if (found) return found;
          if (band) continue;
        }
        for (const [m, i, step = k.points] of at.get(x) ?? []) {
          for (let row = i; m === k && row < k.points; row += step) {
            const found = drawn(k, row);
            if (found) return found;
          }
        }
      }
      return null;
    };
    const slot: NonNullable<Internals['linked']> = {
      at() {
        if (!heard) return null;
        const { axis, onY } = keyed();
        if (!axis) return null;
        if (heard.key === undefined)
          return bandOf(axis) || heard.x === undefined ? null : (chart.pointer({ x: heard.x })?.x ?? null);
        const found = rows(axis, onY);
        const x = matched(heard as SyncMessage & { key: SyncKey }, found, axis);
        if (x === undefined) return null;
        if (mode === 'nearest') return rowAt(x, found);
        const px = chart.pointer({ x: chart.real('x', x) })?.x;
        return px === undefined ? null : { px, x };
      },
      shown: null,
    };
    chart.linked = slot;
    // What this chart shows at x in the marks' space, a row's own where `row` is set. A band's index never leaves it.
    const show = (x: number, row: boolean, from: Source, px: number) => {
      if (from !== 'own' && from !== 'keys') return void (wanted = null);
      const snapped = snap?.(x, px, chart);
      const near = Number.isFinite(snapped) ? snapped : undefined;
      const at = near ?? x;
      const { axis } = keyed();
      const band = bandOf(axis);
      if (band) {
        const i = Math.round(at);
        const key = by(band.keys?.[i] ?? band.categories[i]);
        wanted = usable(key) ? { key: key! } : null;
        return;
      }
      const key = row || near !== undefined ? by(keyAt(at, axis, true)) : undefined;
      wanted = { x: chart.real('x', x), ...(usable(key) && { key: key! }) };
    };
    const hide = () => {
      wanted = null;
    };
    const same = (a: SyncMessage | null, b: SyncMessage | null) =>
      a === b || (!!a && !!b && Object.is(a.x, b.x) && Object.is(a.key, b.key));
    // Sent once every reader is shown, so the app code a receiver runs comes after this chart's own readers. A chart
    // with no layout shows nothing, and a resize there runs no reader, so its report clears what it sent.
    const done = () => {
      const m = wanted && chart.laid() ? wanted : null;
      if (hearing || same(m, sent)) return;
      sent = m;
      // What this chart sends replaces what it heard, whose clear the link now drops.
      if (m) heard = null;
      to.send(member, m);
    };
    chart.onReport(done);
    const following = follows(
      chart,
      mode === 'nearest'
        ? {
            mode,
            reach: () => reachOf(chart, tipReach.get(chart)?.()),
            pins: false,
            // A row's own x, a dodged bar's category, not its drawn centre.
            show: ({ hit, px }, _, from) =>
              show(
                keyed().onY
                  ? hit.y
                  : ((hit.mark.rows && xsOf(hit.mark)[inOrder(hit.mark, hit.row!)]) ?? hit.x),
                true,
                from,
                px,
              ),
            hide,
            done,
          }
        : {
            mode: 'x',
            pins: false,
            from: {},
            show: (p, _, from) => show(p.x, !!p.key, from, p.px),
            hide,
            done,
          },
    );
    return {
      ...following,
      destroy() {
        if (chart.linked === slot) chart.linked = undefined;
        if (chart.propose === proposing) chart.propose = propose;
        following.destroy();
        leave();
      },
    };
  };
}

/**
 * A link that stands for another, swapped with `to()`: the easy charts keep the one linked() they installed as `sync`
 * changes, as a linked() taken off a live chart would take its other pointer readers' listeners with it. A swap leaves
 * the last link, which clears what this chart sent there, and empties what it showed from it. The window is shared
 * only while `to()` is given `view`, which takes the last window of the link when it turns on.
 */
export function relayed() {
  let key: string | Link | undefined;
  let joined: string | Link | undefined;
  let target: Link | undefined;
  let member: SyncMember | undefined;
  // Told undefined to drop a window it has not shown yet: the relay's member is linked()'s, which takes it.
  let viewer: ((view?: SyncView) => void) | undefined;
  let leave: (() => void) | undefined;
  let viewing = false;
  let last: SyncView | undefined;
  let holding = false;
  let pending: (() => void) | undefined;
  let letGo: (() => void) | undefined;
  const drop = () => viewer?.();
  const join = () => {
    if (!member || key === undefined) return;
    target = typeof key === 'string' ? named(key) : key;
    last = undefined;
    leave = target.join(member, view => {
      last = view;
      if (viewing) viewer?.(view);
    });
    joined = key;
  };
  const part = () => {
    const was = leave;
    leave = target = joined = last = undefined;
    drop();
    was?.();
  };
  const link: Relay = {
    join(m, view) {
      member = m;
      viewer = view as typeof viewer;
      join();
      return () => {
        member = viewer = pending = undefined;
        part();
      };
    },
    send: (from, message) => target?.send(from, message),
    show: (from, view) => link.at()?.(from, view),
    at() {
      const t = viewing ? target : undefined;
      return (
        t &&
        ((from, view) => {
          if (t === target) last = view;
          t.show(from, view);
        })
      );
    },
    after(take) {
      if (holding) pending = take;
      else take();
    },
    get by() {
      return target?.by;
    },
  };
  return {
    link,
    to(next: string | Link | undefined, view = false) {
      key = next;
      const on = view && !viewing;
      viewing = view;
      if (!view) drop();
      if (member && joined !== key) {
        part();
        member(null);
        join();
      } else if (on && last) viewer?.(last);
    },
    /**
     * Shows no window received, pending or new, until release(), as an update applies the props it is shown against. The
     * link a string names is kept meanwhile, as an update may make its only chart again.
     */
    hold() {
      holding = true;
      letGo = typeof joined === 'string' ? target!.join(() => {}) : undefined;
    },
    release() {
      holding = false;
      letGo?.();
      letGo = undefined;
      const take = pending;
      pending = undefined;
      take?.();
    },
  };
}
