import { extent } from '../scale.js';
import { sequential } from '../scales/color.js';
import type { ColorScale } from '../scales/color.js';
import type { Mark, NullableCol } from '../types.js';
import type { Built, Common } from './common.js';
import { inside } from './common.js';
import { blank, Path } from '../blank.js';

/**
 * A grid of cells coloured by value. A cell whose value is not finite is left empty. Where several
 * cells share a pixel, the pixel shows and answers for the largest of them, so a peak is never lost.
 */
export type HeatmapOptions = Omit<Common, 'color' | 'yAxis'> & {
  /** The cells along x first: column c of row r is values[r * columns + c], and row 0 lies at the first y edge. */
  values: NullableCol;
  /** How many cells a row holds, rounded down and at least 1. */
  columns: number;
  /** The grid's x edges, in either order; left out, column c is centred on x = c, as a band axis places it. */
  x?: [number, number];
  /** The grid's y edges, in either order; left out, row r is centred on y = r, as a band axis places it. */
  y?: [number, number];
  /** The colours the values run through. @default sequential() */
  color?: ColorScale;
};

/** A scale read anew on each canvas it is drawn on: a ramp of CSS variables, whose values each surface resolves. */
export const readOn = new WeakMap<ColorScale, (ctx: CanvasRenderingContext2D) => ColorScale>();

/** Where the first of the cells along an axis starts in device pixels, and how far on each next one does. */
export const laneOf = ({ 0: from, 1: to, 2: n }: NullableCol, origin: number, k: number) =>
  [origin + from! * k, ((to! - from!) / (n || 1)) * k] as const;

/** A gap of a CSS pixel, in whole device pixels, between cells of 8 CSS px or more each way; else none. */
export const gapOf = (bx: number, by: number, dpr: number) =>
  Math.abs(bx) >= 8 * dpr && Math.abs(by) >= 8 * dpr ? Math.max(1, Math.round(dpr)) : 0;

/** The ends of cell i of n without its gaps; the grid's own edges stay, moved out by `grown`. */
const endsOf = (a: number, b: number, n: number, i: number, gap: number, grown = 0) => {
  const [s, e] = [a + i * b, a + (i + 1) * b];
  const [lo, hi] = [Math.min(s, e), Math.max(s, e)];
  if (!gap) return [lo, hi] as const;
  const [first, last] = b > 0 ? [i === 0, i === n - 1] : [i === n - 1, i === 0];
  return [
    first ? lo - grown : Math.round(lo - gap / 2) + gap,
    last ? hi + grown : Math.round(hi - gap / 2),
  ] as const;
};

/** Each cell as it is asked for, since a grid can hold millions: where it lies, also where cells share a pixel. */
const boxes: NonNullable<Mark['boxes']> = ({ ox, kx, oy, ky, dpr }, { value, x, y }) => {
  const [[ax, bx], [ay, by]] = [laneOf(x!, ox, kx), laneOf(y!, oy, -ky)];
  const [columns, rows, gap] = [x![2]!, y![2]!, gapOf(bx, by, dpr)];
  return [
    i => {
      // A grid of no width or no height paints nothing.
      if (!Number.isFinite(value[i]) || !bx || !by) return [NaN, NaN, NaN, NaN];
      const [l, r] = endsOf(ax, bx, columns, i % columns, gap);
      const [t, b] = endsOf(ay, by, rows, Math.floor(i / columns), gap);
      return [l, t, r, b];
    },
  ];
};

export function heatmap(o: HeatmapOptions): Mark {
  const { values, alpha = 1, color = sequential() } = o;
  const columns = Number.isFinite(o.columns) ? Math.max(1, Math.floor(o.columns)) : 1;
  const rows = Math.ceil(values.length / columns);
  const [x0, x1] = o.x ?? [-0.5, columns - 0.5];
  const [y0, y1] = o.y ?? [-0.5, rows - 0.5];
  const grid = { value: values, x: [x0, x1, columns], y: [y0, y1, rows] };
  // Found when first asked for, by the legend or the first paint, whichever comes first.
  let found: [number, number] | undefined;
  // A default ramp of CSS variables is read on the canvas it is drawn on: one spec may be mounted on several charts.
  const scale = (ctx?: CanvasRenderingContext2D | null) =>
    (ctx && ctx !== blank && readOn.get(color)?.(ctx)) || color;
  /** By context, as a loupe draws the grid on its own: what fillAt() answers there since the last prepare(). */
  const fills = new WeakMap<CanvasRenderingContext2D, NonNullable<Mark['fillAt']>>();
  const domain = () => (found ??= color.domain ?? extent([values]));
  const cell = (row: number, distance: number) => ({
    x: x0 + (((row % columns) + 0.5) / columns) * (x1 - x0),
    y: y0 + ((Math.floor(row / columns) + 0.5) / rows) * (y1 - y0),
    distance,
    row,
    valueAxis: null,
  });

  return {
    type: 'heatmap',
    key: o.key,
    label: o.label,
    group: o.group ?? o.label,
    color: color.stops.at(-1)!,
    options: o,
    points: values.length,
    channels: { x: [[x0], [x1]], y: [[y0], [y1]] },
    inputs: { kind: 'cell', valueAxis: null, columns: grid },
    boxes,
    fillAt: (view, ...at) => fills.get(view.ctx)?.(view, ...at),
    places: [Array.from({ length: Math.min(columns, values.length) }, (_, c) => cell(c, 0).x)],
    ramp(ctx) {
      const [lo, hi] = domain();
      return { table: scale(ctx).table, lo, hi };
    },
    prepare(view) {
      const { ctx, dpr, ox, kx, oy, ky, left, top, width, height } = view;
      const own = scale(ctx);
      const hitAt = (row: number, distance: number) =>
        own === color ? cell(row, distance) : { ...cell(row, distance), color: own.stops.at(-1) };
      // Column c starts at ax + c * bx in device pixels, row r at ay + r * by.
      const [ax, bx] = laneOf(grid.x, ox, kx);
      const [ay, by] = laneOf(grid.y, oy, -ky);
      // Only the cells that reach into the plot are drawn, however large the grid is.
      const seen = (a: number, b: number, n: number, from: number, size: number) => {
        const [p, q] = b ? [(from - a) / b, (from + size - a) / b] : [0, -1];
        return [
          Math.max(0, Math.floor(Math.min(p, q))),
          Math.min(n - 1, Math.ceil(Math.max(p, q)) - 1),
        ] as const;
      };
      const [c0, c1] = seen(ax, bx, columns, left, width);
      const [r0, r1] = seen(ay, by, rows, top, height);
      const some = c1 >= c0 && r1 >= r0;
      // Where those cells lie, and the picture that is drawn over it. Along an axis where cells are
      // at least a pixel, that is a pixel per cell, stretched. Where they are smaller it is exactly
      // the device pixels they cover, drawn one for one: a stretch there could skip a pixel's peak.
      const along = (a: number, b: number, lo: number, hi: number) => {
        const [start, size, cells] = [
          Math.min(a + lo * b, a + (hi + 1) * b),
          Math.abs((hi + 1 - lo) * b),
          hi - lo + 1,
        ];
        if (size >= cells) return [start, size, Math.max(1, cells)] as const;
        const first = Math.floor(start);
        const pixels = Math.max(1, Math.ceil(start + size) - first);
        return [first, pixels, pixels] as const;
      };
      const [dl, dw, w] = along(ax, bx, c0, c1);
      const [dt, dh, h] = along(ay, by, r0, r1);
      const pixel = (at: number, start: number, size: number, n: number) =>
        Math.max(0, Math.min(n - 1, Math.floor(((at - start) / size) * n)));
      // For each pixel of the picture, the cell it shows: the one with the largest value there.
      const shows = new Int32Array(some ? w * h : 0).fill(-1);
      for (let r = r0; some && r <= r1; r++) {
        const ty = pixel(ay + (r + 0.5) * by, dt, dh, h) * w;
        for (let c = c0, i = r * columns + c0; c <= c1 && i < values.length; c++, i++) {
          const v = values[i]!;
          if (!Number.isFinite(v)) continue;
          const t = ty + pixel(ax + (c + 0.5) * bx, dl, dw, w);
          if (shows[t]! < 0 || v > values[shows[t]!]!) shows[t] = i;
        }
      }
      const shownAt = (x: number, y: number) =>
        !picture || x < dl || x > dl + dw || y < dt || y > dt + dh
          ? -1
          : shows[pixel(y, dt, dh, h) * w + pixel(x, dl, dw, w)]!;
      let picture: OffscreenCanvas | undefined;
      let ink: ((i: number) => number) | undefined;
      if (some && ctx !== blank) {
        const [lo, hi] = domain();
        picture = new OffscreenCanvas(w, h);
        const c = picture.getContext('2d')!;
        const image = c.createImageData(w, h);
        const pixels = new Uint32Array(image.data.buffer);
        // Halved before subtracting only where the plain difference overflows: for a tiny domain
        // the halves would both round to zero.
        const [span, half] = [hi - lo, hi / 2 - lo / 2];
        const { table } = own;
        const tint = (ink = i => {
          const v = values[i]!;
          const t = !span ? 0 : Number.isFinite(span) ? (v - lo) / span : (v / 2 - lo / 2) / half;
          return table[Math.round(Math.max(0, Math.min(1, t)) * 255)]!;
        });
        shows.forEach((i, p) => {
          if (i >= 0) pixels[p] = tint(i);
        });
        c.putImageData(image, 0, 0);
      }
      const gap = gapOf(bx, by, dpr);
      const between = (at: number, a: number, b: number, n: number) => {
        const [from, to] = endsOf(a, b, n, Math.floor((at - a) / b), gap);
        return at < from || at >= to;
      };
      // The pixel of the picture that holds a cell; undefined where the cell is out of the view.
      const spotOf = (i = -1) => {
        const [c, r] = [i % columns, Math.floor(i / columns)];
        if (c < c0 || c > c1 || r < r0 || r > r1) return undefined;
        return [
          dl + (pixel(ax + (c + 0.5) * bx, dl, dw, w) * dw) / w,
          dt + (pixel(ay + (r + 0.5) * by, dt, dh, h) * dh) / h,
          dw / w,
          dh / h,
        ] as const;
      };
      fills.set(ctx, (_, x, y, row, rest = 1) => {
        const i = shownAt(x, y);
        if (i < 0 || (gap && (between(x, ax, bx, columns) || between(y, ay, by, rows)))) return undefined;
        const c = ink!(i);
        const [l, t, across, down] = spotOf(row) ?? [];
        const lit = l === undefined || (x >= l && x < l + across! && y >= t! && y < t! + down!);
        return [
          `rgba(${c & 255},${(c >> 8) & 255},${(c >> 16) & 255},${(c >>> 24) / 255})`,
          alpha * (lit ? 1 : rest),
        ];
      });
      const strips = (a: number, b: number, n: number, lo: number, hi: number, across: boolean) => {
        const path = new Path();
        for (let i = lo; i <= hi; i++) {
          const [from, to] = endsOf(a, b, n, i, gap, 1);
          if (across) path.rect(from, 0, to - from, ctx.canvas.height);
          else path.rect(0, from, ctx.canvas.width, to - from);
        }
        return path;
      };
      const cut =
        picture && gap ? [strips(ax, bx, columns, c0, c1, true), strips(ay, by, rows, r0, r1, false)] : [];
      const draw = (k: number) => {
        ctx.save();
        for (const path of cut) ctx.clip(path);
        ctx.globalAlpha = alpha * k;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(picture!, dl, dt, dw, dh);
        ctx.restore();
      };
      return {
        paint(k, row, rest = 1) {
          if (!picture) return;
          const spot = spotOf(row);
          if (!spot) return draw(k);
          // The focused cell's pixel at full strength; the rest dimmed.
          const one = new Path();
          one.rect(...spot);
          const around = new Path(one);
          around.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
          for (const [clip, strength] of [
            [one, k],
            [around, k * rest],
          ] as const) {
            ctx.save();
            ctx.clip(clip, 'evenodd');
            draw(strength);
            ctx.restore();
          }
        },
        // The pixel of the picture under the pointer answers with the cell it shows. A filled
        // shape, so the weakest hit.
        hit(px, py, reach) {
          const [hx, hy] = [px * dpr, py * dpr];
          if (hx < left || hx > left + width || hy < top || hy > top + height) return null;
          const row = shownAt(hx, hy);
          return row < 0 ? null : hitAt(row, reach);
        },
        // A cell is drawn where it is the one its pixel of the picture shows.
        row(i) {
          const [c, r] = [i % columns, Math.floor(i / columns)];
          if (!some || !(c >= c0 && c <= c1 && r >= r0 && r <= r1)) return null;
          const [u, v] = [pixel(ax + (c + 0.5) * bx, dl, dw, w), pixel(ay + (r + 0.5) * by, dt, dh, h)];
          if (shows[v * w + u] !== i) return null;
          const [l, t] = [dl + (u * dw) / w, dt + (v * dh) / h];
          const at = inside(view, l, t, l + dw / w, t + dh / h);
          return at && { ...hitAt(i, 0), ...at };
        },
      };
    },
  } satisfies Built;
}
