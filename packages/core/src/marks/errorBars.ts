import { glLayer, webgl } from '../gl.js';
import type { Col, Mark, NullableCol, Prepared, View } from '../types.js';
import { base, middle, num, toShown } from './common.js';
import type { Common } from './common.js';
import { gpuRows, type Part } from './rects.js';
import type { footing } from './bar.js';
import { Path } from '../blank.js';

/** A line from y1 to y2 at each x with a cap at both ends, or from x1 to x2 at each y. */
export type ErrorBarsOptions = Common & {
  /** The line's width in CSS pixels. @default 1 */
  width?: number;
  /** Half the length of each cap, in CSS pixels. @default 4 */
  cap?: number;
  /** The observed value along each bar, such as a mean, which its hit reports; the middle of its ends where missing. */
  point?: NullableCol;
  /** The colour a hit reports, for every row or one per row, such as that of the bar it stands on; the stroke keeps `color`. */
  hitColor?: string | readonly string[];
} & (
    | {
        /** Where each upright bar stands. */
        x: NullableCol;
        /** One end of each upright bar. */
        y1: NullableCol;
        /** The other end of each upright bar. */
        y2: NullableCol;
      }
    | {
        /** Where each level bar stands. */
        y: NullableCol;
        /** One end of each level bar. */
        x1: NullableCol;
        /** The other end of each level bar. */
        x2: NullableCol;
      }
  );

/** A cap as a share of its bar: digits, a decimal part if any, then %, from 0 to 100. */
export const PERCENT = /^(?:100(?:\.0+)?|\d{1,2}(?:\.\d+)?)%$/;

/** Throws unless `cap` is a finite number from 0 up and `width` one above 0, each where given; `at` starts the message. */
export function strokes(at: string, cap: unknown, width: unknown, or = '') {
  if (cap !== undefined && !(typeof cap === 'number' && cap >= 0 && cap < Infinity))
    throw new RangeError(`${at}cap takes a number of pixels from 0 up${or}`);
  if (width !== undefined && !(typeof width === 'number' && width > 0 && width < Infinity))
    throw new RangeError(`${at}width takes a number of pixels above 0`);
}

export function errorBars(o: ErrorBarsOptions): Mark {
  strokes('errorBars: ', o.cap, o.width);
  return standing(o);
}

const onBar = (a: number, b: number, share: number) => [(a + b) / 2, (share * (b - a)) / 2] as const;

type Spot = { at: NullableCol; upright: boolean; cap?: number; share?: number };
/**
 * Where row i stands across and half its cap, in device pixels: on the middle of its bar's box, its cap `share` of that
 * bar's width, else moved `by` units.
 */
export const spotOf = (
  { at, upright, cap = 4, share = 1 }: Spot,
  { ox, kx, oy, ky, dpr }: Pick<View, 'ox' | 'kx' | 'dpr'> & Partial<View>,
  box: Float64Array | undefined,
  by: number,
  i: number,
) => {
  if (!box)
    return [upright ? ox + (num(at, i) + by) * kx : oy! - (num(at, i) + by) * ky!, cap * dpr] as const;
  return onBar(box[i * 4 + +!upright]!, box[i * 4 + 2 + +!upright]!, share);
};

/**
 * Error bars moved, in each view, as many units along as `on.place` says, such as onto bars that shrink under a cap. On
 * `on.bars`, each stands on the middle of its bar as drawn and its cap is `share` of that bar's width, `cap` left aside.
 */
export function standing(o: ErrorBarsOptions & { share?: number }, on?: ReturnType<typeof footing>): Mark {
  const { color, alpha = 1, width = 1, cap = 4, point, hitColor, share = 1 } = o;
  const { place, bars } = on ?? {};
  const upright = 'x' in o;
  // `at` is the position the bar stands on; `from` and `to` are its ends along the other axis.
  const [at, from, to] = (upright ? [o.x, o.y1, o.y2] : [o.y, o.x1, o.x2]) as [Col, Col, Col];
  const across = bars ? bars.ends : [at];
  const rows = upright
    ? gpuRows(new WeakMap(), across, [from, to])
    : gpuRows(new WeakMap(), [from, to], across);
  const overhang = bars ? width / 2 : Math.max(cap, width / 2);
  const own = { at, upright, cap, share };
  const isWhole = (i: number) => Number.isFinite(at[i]) && Number.isFinite(from[i]) && Number.isFinite(to[i]);
  const stemsIn = (view: View, box: () => Float64Array | undefined) =>
    bars &&
    ((i: number) => {
      const p = spotOf(own, view, box(), 0, i)[0];
      return upright ? (p - view.ox) / view.kx : (view.oy - p) / view.ky;
    });
  const answers = (
    view: View,
    moved: number,
    // Where row i stands and half its cap, for a pointer at v across; a row out of its reach may give none.
    spots: (v: number, reach: number) => (i: number) => ReturnType<typeof spotOf> | undefined = () => i =>
      spotOf(own, view, undefined, moved, i),
  ): Pick<Prepared, 'hit'> => {
    const { ox, kx, oy, ky, dpr, left, top, width: w, height: h } = view;
    return {
      hit(px, py, max) {
        const [x, y] = [px * dpr, py * dpr];
        if (x < left || x > left + w || y < top || y > top + h) return null;
        // Along the bar is u, across it v, in CSS pixels.
        const [u, v] = upright ? [py, px] : [px, py];
        const across: [number, number] = [left / dpr, (left + w) / dpr];
        const down: [number, number] = [top / dpr, (top + h) / dpr];
        const [us, vs] = upright ? [down, across] : [across, down];
        const along = (c: number) => (upright ? oy - c * ky : ox + c * kx) / dpr;
        // Only this close to its strokes, so a bar or dot it stands on keeps the rest of its body.
        const reach = Math.min(max, 4) + width / 2;
        const spot = spots(v * dpr, reach * dpr);
        let best = Infinity;
        let row = -1;
        for (let i = 0; i < at.length; i++) {
          if (!isWhole(i)) continue;
          const stood = spot(i);
          if (!stood) continue;
          const [s, half] = [stood[0] / dpr, stood[1] / dpr];
          const [a, b] = [along(from[i]!), along(to[i]!)];
          const capped = (e: number) => toShown(v, u, e, s - half, s + half, vs, us, width / 2);
          const d = Math.min(toShown(u, v, s, a, b, us, vs, width / 2), capped(a), capped(b));
          if (d <= reach && d < best) [best, row] = [d, i];
        }
        if (row < 0) return null;
        const seen = point?.[row];
        const value = Number.isFinite(seen) ? seen! : middle(from[row]!, to[row]!);
        const tint = typeof hitColor === 'string' ? hitColor : hitColor?.[row];
        return {
          ...(upright
            ? { x: at[row]! + moved, y: value }
            : { x: value, y: at[row]! + moved, valueAxis: 'x' as const }),
          distance: Math.max(0, best - width / 2),
          row,
          ...(tint !== undefined && { color: tint }),
        };
      },
    };
  };
  let moved = 0;
  let stood: ((i: number) => number) | undefined;
  let read: { places: Col[]; ends: Col[] } | undefined;
  const wholeRows = () => {
    if (read) return read;
    const copy = (c: Col) => Float64Array.from(at, (_, i) => (isWhole(i) ? c[i]! : Number.NaN));
    let partial = false;
    for (let i = 0; i < at.length && !partial; i++)
      partial = !isWhole(i) && (Number.isFinite(at[i]) || Number.isFinite(from[i]) || Number.isFinite(to[i]));
    const [places, low, high] = partial ? [copy(at), copy(from), copy(to)] : [at, from, to];
    return (read = { places: [places], ends: [low, high] });
  };
  return {
    ...base('errorBars', o, upright ? [at] : [from, to], upright ? [from, to] : [at], []),
    channels: {
      get x() {
        return upright ? wholeRows().places : wholeRows().ends;
      },
      get y() {
        return upright ? wholeRows().ends : wholeRows().places;
      },
    },
    get places() {
      return upright ? wholeRows().places : [];
    },
    ...(upright && {
      drawnX(view: Pick<View, 'ox' | 'kx' | 'dpr'>) {
        const { ox, kx, dpr } = view;
        const [shift, box] = [place?.({ kx, dpr }) ?? 0, bars?.boxes(view)];
        const [lo, hi] = [new Float64Array(at.length), new Float64Array(at.length)];
        for (let i = 0; i < at.length; i++) {
          const [p, c] = isWhole(i) ? spotOf(own, view, box, shift, i) : [NaN, 0];
          const r = Math.max(c, (width * dpr) / 2);
          [lo[i], hi[i]] = [(p - r - ox) / kx, (p + r - ox) / kx];
        }
        return [lo, hi];
      },
    }),
    oneShape: true,
    overhang,
    stand: i => stood?.(i) ?? num(at, i) + moved,
    prepare(view) {
      const { ctx, dpr, ox, kx, oy, ky } = view;
      const shift = place?.(view) ?? 0;
      const box = bars?.boxes(view);
      if (!view.aside) [moved, stood] = [shift, stemsIn(view, () => box)];
      const path = new Path();
      for (let i = 0; i < at.length; i++) {
        // Canvas ignores a moveTo with a NaN in it, and the next lineTo would then join two rows.
        if (!isWhole(i)) continue;
        const [p, c] = spotOf(own, view, box, shift, i);
        // A stem between the two ends, and a cap across each end.
        if (upright) {
          const [a, b] = [oy - from[i]! * ky, oy - to[i]! * ky];
          path.moveTo(p, a);
          path.lineTo(p, b);
          path.moveTo(p - c, a);
          path.lineTo(p + c, a);
          path.moveTo(p - c, b);
          path.lineTo(p + c, b);
        } else {
          const [a, b] = [ox + from[i]! * kx, ox + to[i]! * kx];
          path.moveTo(a, p);
          path.lineTo(b, p);
          path.moveTo(a, p - c);
          path.lineTo(a, p + c);
          path.moveTo(b, p - c);
          path.lineTo(b, p + c);
        }
      }
      return {
        paint(a) {
          ctx.globalAlpha = alpha * a;
          ctx.lineWidth = width * dpr;
          ctx.strokeStyle = color;
          ctx.stroke(path);
        },
        ...answers(view, shift, () => i => spotOf(own, view, box, shift, i)),
      };
    },
    gl: {
      source: rows.source,
      webgl,
      layer: glLayer,
      under: true,
      prepare(view, { gl }) {
        moved = place?.(view) ?? 0;
        let built: Float64Array | undefined;
        const box = () => (built ??= bars?.boxes(view));
        if (!view.aside) stood = stemsIn(view, box);
        const shift: [number, number] = upright ? [moved * view.kx, 0] : [0, -moved * view.ky];
        const { draw, once } = rows.on(view, gl, color, overhang);
        const edges = bars?.edges(view);
        // A line keeps a device pixel of width and is fainter instead, or it would fall between pixels.
        const [half, c] = [Math.max(width * view.dpr, 1) / 2, cap * view.dpr];
        const thin = Math.min(width * view.dpr, 1);
        // On bars, the bar's own part across, its columns its band's ends, shrunk to the stem or the cap.
        const p = bars?.part(view);
        const snap: [number, number] = upright ? [1, 0] : [0, 1];
        const parts: Part[] = p
          ? upright
            ? [
                { ...p, snap, share: [0, 1], pad: [half, 0] },
                { ...p, yb: 2, snap, share: [share, 1], pad: [0, half] },
                { ...p, ya: 3, snap, share: [share, 1], pad: [0, half] },
              ]
            : [
                { ...p, snap, share: [1, 0], pad: [0, half] },
                { ...p, xb: 0, snap, share: [1, share], pad: [half, 0] },
                { ...p, xa: 1, snap, share: [1, share], pad: [half, 0] },
              ]
          : upright
            ? [
                { xa: 0, xb: 0, ya: 1, yb: 2, shift, pad: [half, 0] },
                { xa: 0, xb: 0, ya: 1, yb: 1, shift, pad: [c, half] },
                { xa: 0, xb: 0, ya: 2, yb: 2, shift, pad: [c, half] },
              ]
            : [
                { xa: 0, xb: 1, ya: 2, yb: 2, shift, pad: [0, half] },
                { xa: 0, xb: 0, ya: 2, yb: 2, shift, pad: [half, c] },
                { xa: 1, xb: 1, ya: 2, yb: 2, shift, pad: [half, c] },
              ];
        return {
          paint: a => once(() => parts.forEach(part => draw(part, alpha * a * thin))),
          ...answers(
            view,
            moved,
            edges &&
              ((v, reach) => {
                const edgesOf = edges(v, reach);
                return i => {
                  const e = edgesOf(i);
                  return e && onBar(e[0], e[1], share);
                };
              }),
          ),
        };
      },
    },
    release(layer) {
      if (layer) rows.release(layer.gl);
    },
  };
}
