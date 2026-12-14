import { context } from '../blank.js';
import { extend } from '../color.js';
import { extentIn } from '../marks/common.js';
import { place } from '../place.js';
import type { Feature, Internals, Mark, View } from '../types.js';
import { pinnedTest } from './focusing.js';
import { focusers, groupAt, type HoverFocusOptions } from './hoverFocus.js';
import { kinded } from './kinds.js';
import { reachOf } from './pointer.js';
import { follows, loupes, withFocus, xTexts, type Along, type ByX, type Near } from './pointing.js';
import { tipReach, type Grouped } from './tooltip.js';
import { DIM, nextFrame, unprinted } from './unprinted.js';

export type LoupeOptions = {
  /** How many times the loupe magnifies the chart along x: it shows `size[0] / zoom` CSS pixels of the plot. A number of 1 or more. @default 8 */
  zoom?: number;
  /** The loupe's width and height in CSS pixels, two positive numbers. @default [200, 140] */
  size?: readonly [number, number];
  /** `'x'`: the loupe follows the x the pointer reads. `'nearest'`: the point nearest the pointer. Give the mode of the tooltip beside it. @default 'x' */
  mode?: 'x' | 'nearest';
};

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** How much nearer the pointer another line must be before the focus leaves the one it holds. */
const NEARER_PX = 6;
const held = new WeakMap<Internals, Mark>();

/**
 * The series the loupe follows at a place, chosen once there: the key's mark; else the one hoverFocus lights; else the
 * line nearest the pointer up and down, held until another is NEARER_PX nearer; else the filled mark or bar column the
 * pointer is in; with no pointer y, the last chosen, else the first. Only shown marks with a group and a value there,
 * within any pinned set, are chosen; null for none.
 */
export function focusAt(chart: Internals, at: Along): Mark | null {
  if (at.focus !== undefined) return at.focus;
  const pinned = pinnedTest(chart);
  const samples = new Map(
    [...at.samples].filter(([k, s]) => s !== undefined && k.group !== undefined && (!pinned || pinned(k))),
  );
  const marks = [...samples.keys()];
  const gap = (k: Mark) => {
    const s = samples.get(k);
    return typeof s === 'number' && at.py !== undefined
      ? Math.abs(chart.yPx(s, chart.yAxis(k)) - at.py)
      : Infinity;
  };
  const nearest = (ks: Mark[]) => ks.reduce((a, k) => (gap(k) < gap(a) ? k : a));
  const named = ([group, bar]: ReturnType<typeof groupAt>) => {
    if (bar && samples.has(bar.mark)) return bar.mark;
    const of = marks.filter(k => k.group === group);
    return of.length ? nearest(of) : undefined;
  };
  const was = held.get(chart);
  const pick = () => {
    if (at.key && samples.has(at.key.mark)) return at.key.mark;
    const lit = focusers.get(chart);
    const chosen = lit && named(groupAt(chart, at, lit.reach(), lit.columns));
    if (chosen) return chosen;
    if (at.py === undefined) return was && samples.has(was) ? was : marks[0];
    const lines = marks.filter(k => typeof samples.get(k) === 'number' && !k.rows?.holding);
    if (lines.length) {
      const best = nearest(lines);
      return was && lines.includes(was) && gap(was) - gap(best) < NEARER_PX ? was : best;
    }
    // No line here: only the filled marks and bars, which groupAt finds with no reach.
    return named(groupAt(chart, { ...at, samples }, 0, false));
  };
  const focus = pick() ?? null;
  if (focus) held.set(chart, focus);
  else held.delete(chart);
  return (at.focus = focus);
}

const LINES = new Set(['line', 'area']);
/** Marks read by the nearest point, which the loupe magnifies on both axes round the one hit. */
const POINTS = new Set(['dots', 'heatmap']);

/**
 * The least and greatest y the marks draw between a and b on x, in a view of this x origin and scale: a row counts only
 * where it is drawn, from its `drawnX`, and a bar's baseline with it. None where no row is drawn there.
 */
export function extentOver(
  marks: readonly Mark[],
  [a, b]: readonly [number, number],
  view: Pick<View, 'ox' | 'kx' | 'dpr'>,
): [number, number] | undefined {
  let lo = Infinity;
  let hi = -Infinity;
  for (const k of marks)
    extentIn(k, k.drawnX?.(view) ?? k.channels.x, k.channels.y, a, b, v => {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    });
  return lo <= hi ? [lo, hi] : undefined;
}

/** k's y axis window as its start, its span and its height in CSS pixels; none for an empty one. */
const sharesOf = (chart: Internals, k: Mark) => {
  const axis = chart.yAxis(k);
  const span = chart.view()[axis];
  const d = span ? span[1] - span[0] : 0;
  return d
    ? ([span![0], d, Math.abs(chart.yPx(span![1], axis) - chart.yPx(span![0], axis))] as const)
    : undefined;
};

/**
 * Where y goes. A focused line or unstacked area is centred on its value read, else on its extent over the window; a
 * focused stack, dodge, bar, candle or box is centred on the extent of all its members, so it is whole with its
 * baseline. The half range is the larger of what holds that extent inside the marks' overhang and what keeps y's pixels
 * per unit at or under `zoom` times the chart's. With no focus, the same over every such mark. A dot or a heatmap
 * cell hit is magnified `zoom` times round its read value, the window kept inside the chart's. Each mark counts on its
 * own axis, as shares of that axis' window, so one [t, s] fits y and y2 alike; none where it does not apply, or where
 * nothing is drawn in the window.
 */
function yFit(
  chart: Internals,
  marks: readonly Mark[],
  lit: Mark | null,
  read: number | undefined,
  xs: readonly [number, number],
  scale: Pick<View, 'ox' | 'kx' | 'dpr'>,
  zoom: number,
  h: number,
): [number, number] | undefined {
  // Besides lines, only marks that say which x they paint: a lying bar or error bar has none, and keeps y.
  const fits = (k: Mark) => !k.backdrop && (LINES.has(k.type) || !!k.drawnX);
  const shares = (k: Mark) => sharesOf(chart, k);
  const own = lit && shares(lit);
  if (lit && POINTS.has(lit.type)) {
    if (!own || !finite(read)) return undefined;
    const s = Math.min(h / (2 * zoom * own[2]), 0.5);
    return [Math.min(Math.max((read - own[0]) / own[1], s), 1 - s), s];
  }
  if (lit && !(fits(lit) && own)) return undefined;
  let lo = Infinity;
  let hi = -Infinity;
  let pad = 0;
  let room = Infinity;
  for (const k of marks) {
    const on = (lit ? withFocus(chart, lit, k) : fits(k)) && shares(k);
    if (!on) continue;
    const [o, d, r] = on;
    room = Math.min(room, r);
    pad = Math.max(pad, k.overhang ?? 0);
    for (const v of extentOver([k], xs, scale) ?? []) {
      const u = (v - o) / d;
      if (u < lo) lo = u;
      if (u > hi) hi = u;
    }
  }
  const v = lit && LINES.has(lit.type) && !chart.origin(lit).arrange ? read : undefined;
  const c = own && finite(v) ? (v - own[0]) / own[1] : (lo + hi) / 2;
  if (!finite(c)) return undefined;
  const need = lo <= hi ? Math.max(hi - c, c - lo, 0) : 0;
  const half = Math.max(h > 2 * pad ? (need * h) / (h - 2 * pad) : need, h / (2 * zoom * room));
  return half > 0 && finite(half) ? [c, half] : undefined;
}

/**
 * A box beside the pointer that draws the chart's own marks again, `zoom` times wider, round the x the pointer reads,
 * or in mode 'nearest' round the point hit, a dot or a heatmap's cell `zoom` times higher too.
 * It needs a chart with frame 'axes'; wrong options throw when it is called.
 */
export function loupe(options: LoupeOptions = {}): Feature {
  return loupeOf(options);
}

/** loupe() reading the chart's own text: its snap is `from`'s, as a tooltip of the same text, and its reach `t`'s. */
export function loupeOf(
  { zoom = 8, size = [200, 140], mode = 'x' }: LoupeOptions,
  t?: Grouped,
  from: HoverFocusOptions | undefined = t,
): Feature {
  if (!finite(zoom) || zoom < 1) throw new TypeError('loupe: zoom takes a number of 1 or more');
  if (!Array.isArray(size) || size.length - 2 || ![size[0], size[1]].every(v => finite(v) && v > 0))
    throw new TypeError('loupe: size takes two positive numbers');
  if (mode !== 'x' && mode !== 'nearest') throw new TypeError("loupe: mode takes 'x' or 'nearest'");
  const [w, h] = size;
  return kinded('loupe', chart => {
    if (chart.frame() !== 'axes') throw new Error("loupe: needs frame 'axes'");
    const own: ByX | undefined = t?.mode === 'x' ? { text: t, from: from! } : undefined;
    const by = () => own ?? xTexts.get(chart);
    const free = {};
    const nearest = (t?.mode ?? mode) === 'nearest';
    // A loupe by the nearest point has no focus, so a tooltip beside it makes no row bold.
    const focus = (p: Along) => focusAt(chart, p);
    if (!nearest) loupes.set(chart, focus);
    let box: HTMLDivElement | undefined;
    let canvas: HTMLCanvasElement | undefined;
    let at: Along | Near | undefined;
    let cancel: (() => void) | undefined;
    const stop = () => {
      cancel?.();
      cancel = undefined;
    };
    const paint = () => {
      cancel = undefined;
      const ctx = at && canvas && context(canvas);
      if (!ctx || !chart.laid()) return;
      const dpr = chart.win.devicePixelRatio || 1;
      const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
      if (canvas!.width !== W || canvas!.height !== H) [canvas!.width, canvas!.height] = [W, H];
      ctx.clearRect(0, 0, W, H);
      const { x, y, y2 } = chart.view();
      const [l, r] = [chart.xPx(x[0]), chart.xPx(x[1])].sort((a, b) => a - b) as [number, number];
      // The window keeps to the plot: near its edge it stops there, off centre from the x read.
      const half = Math.min(w / zoom, r - l) / 2;
      const hit = nearest ? (at as Near).hit : undefined;
      const c = Math.min(Math.max(chart.xPx(hit ? hit.x : (at as Along).x), l + half), r - half);
      const [a, b] = [chart.xValue(c - half), chart.xValue(c + half)];
      if (!(a !== b && finite(a) && finite(b))) return;
      const kx = W / (b - a);
      const base: Omit<View, 'ky' | 'oy'> = {
        kx,
        ox: -a * kx,
        left: 0,
        top: 0,
        width: W,
        height: H,
        dpr,
        ctx,
        theme: chart.theme(),
        locale: chart.locale(),
        font: chart.font(),
        size: [W, H],
        aside: true,
      };
      const marks = chart.marks();
      const lit = hit ? null : focusAt(chart, at as Along);
      const sample = lit ? (at as Along).samples.get(lit) : undefined;
      const read = hit ? hit.y : typeof sample === 'number' ? sample : sample?.y2;
      const [t, s] = yFit(
        chart,
        marks,
        hit?.mark ?? lit,
        read,
        [Math.min(a, b), Math.max(a, b)],
        base,
        zoom,
        h,
      ) ?? [0.5, 0.5];
      const across = ([lo, hi]: readonly [number, number]): View => {
        const d = hi - lo;
        const ky = H / (2 * s * d);
        return { ...base, ky, oy: H + (lo + (t - s) * d) * ky };
      };
      const views = { y: across(y), y2: y2 ? across(y2) : undefined };
      const strong = (k: Mark) =>
        nearest ||
        !!k.backdrop ||
        (!!lit && withFocus(chart, lit, k)) ||
        !marks.some(m => m.group !== undefined);
      for (const k of [...marks.filter(k => k.backdrop), ...marks.filter(k => !k.backdrop)]) {
        ctx.save();
        try {
          k.prepare(views[chart.yAxis(k)] ?? views.y).paint(strong(k) ? 1 : DIM);
        } finally {
          ctx.restore();
        }
      }
    };
    const hide = () => {
      at = undefined;
      stop();
      if (box) box.style.display = 'none';
    };
    const show = (p: Along | Near) => {
      if (chart.frame() !== 'axes' || !chart.laid()) return hide();
      at = p;
      if (!nearest) focus(p as Along);
      if (!box) {
        box = chart.layer('div', 'left:0;top:0;border:1px solid;z-index:99');
        unprinted.add(box);
        canvas = box.appendChild(chart.doc.createElement('canvas'));
        const ctx = context(canvas);
        if (ctx) extend(ctx, css => (typeof css === 'string' ? chart.color(css) : css));
        canvas.style.cssText = `display:block;width:${w}px;height:${h}px`;
      }
      const { surface, border } = chart.theme();
      const { left, top } = place(p.px, p.py ?? chart.margin().top, w + 2, h + 2, chart.size());
      Object.assign(box.style, {
        display: '',
        background: surface,
        borderColor: border,
        transform: `translate(${left}px, ${top}px)`,
      });
      stop();
      cancel = nextFrame(chart.win, paint);
    };
    const following = follows(
      chart,
      nearest
        ? {
            mode: 'nearest',
            // The tooltip's reach, so both read the one hit.
            reach: () => reachOf(chart, t ? t.reach : tipReach.get(chart)?.()),
            show,
            hide,
          }
        : {
            mode: 'x',
            // Read at each place, so a tooltip installed after the loupe still shares its snap.
            get from() {
              return by()?.from ?? free;
            },
            reach: () => reachOf(chart, by()?.text.reach),
            show,
            hide,
          },
    );
    return {
      ...following,
      update() {
        if (chart.frame() !== 'axes') hide();
        following.update();
      },
      destroy() {
        if (loupes.get(chart) === focus) loupes.delete(chart);
        following.destroy();
        stop();
        box?.remove();
      },
    };
  });
}
