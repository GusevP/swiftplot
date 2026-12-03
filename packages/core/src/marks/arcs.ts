import { rgba } from '../gl.js';
import { inkOn } from '../paint.js';
import { percent } from '../text.js';
import type { Col, Mark } from '../types.js';
import { circleIn, inRing, TURN, turnAt, widthOf, type Built } from './common.js';
import { Path } from '../blank.js';

/** A donut's centre on two lines: the value, in a larger font, over its caption in the theme's muted colour. */
export type Center = {
  value: string;
  caption?: string;
  /** The value's colour; the theme's text colour when left out. */
  color?: string;
  /** A CSS font-family for the value, which it is measured in too; the chart's when left out. */
  font?: string;
};

/**
 * Slices of a pie, or of a ring, for a polar frame. They start at 12 o'clock and run clockwise,
 * each as wide as its value's share of the total.
 */
export type ArcsOptions = {
  /** Each slice's value; one that is negative or not a number counts as 0. */
  values: Col;
  /** The slices' colours, repeated when there are fewer than slices; `'none'` leaves a slice unfilled. */
  colors: string[];
  /** Outlines each slice in this CSS colour; a legend shows a slice coloured `'none'` as an outline in it. */
  stroke?: string;
  /** The width of the outline in CSS pixels. @default 1 */
  strokeWidth?: number;
  /** The slices' names, for a legend and a tooltip. */
  labels?: string[];
  /** The hole's share of the radius; above 0 the pie is a ring. @default 0 */
  inner?: number;
  /** Text on each slice that has room for it: true for its share as a percentage, or your own. */
  text?: true | ((row: number, share: number) => string);
  /**
   * Text in the middle, a value over a caption, or a function of the total of the values drawn
   * that returns either. It is kept over any slice label it would cover, and with `inner` 0 it is
   * drawn over the slices; one with a caption is left out whole where the hole is too short for both
   * lines or either line would run past an edge of the chart.
   */
  center?: string | Center | ((total: number) => string | Center);
  /**
   * Each slice starts at this opacity and reaches its full colour at its end, clockwise. Where
   * the browser has no conic gradient the slices stay solid.
   */
  sweep?: number;
  /** The mark's opacity, from 0 to 1. @default 1 */
  alpha?: number;
  /** Pairs the mark with the one it replaces in update(), to keep or morph its shape; its place in `marks` if left out. */
  key?: string;
  /** The mark's name in a legend, a tooltip and the chart's description. */
  label?: string;
  /** Marks of one group are focused, dimmed and hidden together; the label when left out. */
  group?: string;
};

/** Where each slice ends, as a share of the turn; the last entry is 1 unless every value is 0. */
export function sliceEnds(values: Col): Float64Array {
  const n = values.length;
  const ends = new Float64Array(n);
  // Shares are summed as fractions of the largest value: the values themselves can overflow.
  let most = 0;
  for (let i = 0; i < n; i++) most = Math.max(most, worth(values[i]));
  let total = 0;
  for (let i = 0; i < n; i++) ends[i] = total += worth(values[i]) / (most || 1);
  for (let i = 0; i < n; i++) ends[i]! /= total || 1;
  return ends;
}

const worth = (v: number | undefined) => (v! > 0 && Number.isFinite(v) ? v! : 0);

export function arcs(o: ArcsOptions): Mark {
  const { values, colors, inner = 0, alpha = 1 } = o;
  const n = values.length;
  const ends = sliceEnds(values);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += worth(values[i]);
  let wide = 0;
  for (let i = 0; i < n; i++) wide += +(ends[i]! > (ends[i - 1] ?? 0));
  const shade = (i: number) => colors[i % colors.length] ?? '#888';
  const filled = (i: number) => shade(i) !== 'none';
  const strokeWidth = widthOf('strokeWidth', o.strokeWidth);
  const outlined = o.stroke !== undefined && strokeWidth > 0;
  return {
    type: 'arcs',
    key: o.key,
    label: o.label,
    group: o.group ?? o.label,
    color: shade(0),
    options: o,
    points: n,
    channels: { x: [], y: [] },
    places: [],
    ...(outlined && { overhang: strokeWidth / 2 }),
    entries: o.labels?.slice(0, n).map((label, i) => ({
      label,
      color: shade(i),
      ...(!filled(i) && outlined && { swatch: { outline: o.stroke! } }),
    })),
    prepare({ ctx, dpr, left, top, width, height, locale, font, theme, size }) {
      const { cx, cy, r: outer } = circleIn(left, top, width, height);
      const hole = outer * Math.max(0, Math.min(inner, 1));
      // A gap of a device pixel between neighbours, which shows whatever is behind the chart.
      // Slices are gathered until they are a device pixel wide at the rim, and drawn as one in
      // the colour of the widest among them: more shapes than pixels cost time and show nothing.
      const slices: { path: Path2D; from: number; to: number; lead: number; span: [number, number] }[] = [];
      const width1 = (i: number) => ends[i]! - (ends[i - 1] ?? 0);
      let [first, lead, start] = [0, 0, 0];
      for (let i = 0; i < n && outer; i++) {
        if (width1(i) > width1(lead) || lead < first) lead = i;
        const end = ends[i]!;
        if (end - start < 1 / (outer * TURN) && i < n - 1) continue;
        if (end > start) {
          const gap = wide > 1 ? Math.min(0.5 / outer, ((end - start) * TURN) / 4) : 0;
          const [a, b] = [start * TURN - TURN / 4 + gap, end * TURN - TURN / 4 - gap];
          const path = new Path();
          path.arc(cx, cy, outer, a, b);
          // A whole turn is two circles, so its outline has no side running out from twelve.
          if (wide < 2) {
            path.closePath();
            path.moveTo(cx + hole * Math.cos(b), cy + hole * Math.sin(b));
          }
          path.arc(cx, cy, hole, b, a, true);
          path.closePath();
          slices.push({ path, from: first, to: i + 1, lead, span: [start, end] });
        }
        [first, start] = [i + 1, end];
      }
      // One paint for every slice: round the clock, each from faint at its start to full at its end.
      // ponytail: past a few dozen slices a sweep in each cannot be seen and its stops slow every fill, so they stay solid.
      const round =
        o.sweep !== undefined && slices.length <= 64 && ctx.createConicGradient?.(-TURN / 4, cx, cy);
      for (const { lead, span } of round ? slices.filter(s => filled(s.lead)) : []) {
        const [red, green, blue, a = 1] = rgba(ctx, shade(lead)).map((v, at) =>
          at < 3 ? Math.round(v * 255) : v,
        );
        (round as CanvasGradient).addColorStop(span[0], `rgba(${red},${green},${blue},${a * o.sweep!})`);
        (round as CanvasGradient).addColorStop(span[1], `rgba(${red},${green},${blue},${a})`);
      }
      const at = (row: number, distance: number) => {
        const [x, y] = anchor(row);
        return { x: (x - left) / width, y: 1 - (y - top) / height, distance, row };
      };
      // Where a slice's label and its tooltip sit: half-way round it and half-way out.
      const anchor = (i: number) => {
        const middle = (((ends[i - 1] ?? 0) + ends[i]!) / 2) * TURN - TURN / 4;
        const far = (hole + outer) / 2;
        return [cx + Math.cos(middle) * far, cy + Math.sin(middle) * far] as const;
      };
      const said = o.text === true ? (_: number, share: number) => percent(locale)(share) : o.text;
      const within = (i: number, x: number, y: number, w: number, h: number) =>
        inRing([cx, cy, hole, outer, ends[i - 1] ?? 0, ends[i]!], x, y, w, h);
      const given = outer ? (typeof o.center === 'function' ? o.center(sum) : o.center) : '';
      const {
        value: middle,
        caption,
        color,
        font: family,
      } = typeof given === 'object' ? given : { value: given };
      const k = (font.size / 12) * dpr;
      // At 12px the value's box is 24 px tall and the caption's 16, 2 px apart, the pair centred on the hole.
      const centre = !middle
        ? []
        : !caption
          ? [{ x: cx, y: cy, text: middle, priority: Infinity, color, font: family }]
          : hole < 21 * k ||
              Math.max((family ? font.in(family) : font).width(middle) * 1.5, font.width(caption)) * dpr >
                2 * Math.min(cx, size[0] - cx)
            ? []
            : [
                { x: cx, y: cy - 9 * k, text: middle, scale: 1.5, priority: Infinity, color, font: family },
                { x: cx, y: cy + 13 * k, text: caption, color: theme.muted, priority: Infinity },
              ];
      const inked = inkOn(ctx, theme.surface);
      const labels = [
        ...centre,
        ...(!said
          ? []
          : Array.from(ends, (end, i) => {
              const share = end - (ends[i - 1] ?? 0);
              // A slice narrower at the rim than one character has no room, so it is not asked.
              const text = share * TURN * outer >= 7 * dpr ? said(i, share) : '';
              const [x, y] = anchor(i);
              if (!text || !within(i, x, y, font.width(text) * dpr, ((16 * font.size) / 12) * dpr))
                return undefined;
              return {
                x,
                y,
                text,
                color: inked(shade(i), alpha * (round ? (1 + o.sweep!) / 2 : 1)),
                priority: share,
              };
            }).filter(l => l !== undefined)),
      ];
      return {
        labels,
        paint(k, row, rest = 1) {
          if (outlined) {
            ctx.lineWidth = strokeWidth * dpr;
            ctx.strokeStyle = o.stroke!;
          }
          for (const { path, from, to, lead } of slices) {
            ctx.globalAlpha = alpha * k * (row === undefined || (row >= from && row < to) ? 1 : rest);
            if (filled(lead)) {
              ctx.fillStyle = round || shade(lead);
              ctx.fill(path);
            }
            if (outlined) ctx.stroke(path);
          }
        },
        // A slice holds its starting edge and not its ending one. Reported at the slice's middle.
        hit(px, py, reach) {
          const [dx, dy] = [px * dpr - cx, py * dpr - cy];
          const far = Math.hypot(dx, dy);
          if (far < hole || far > outer || !outer) return null;
          const share = turnAt(dx, dy);
          // The first slice to end past the pointer, which is one with a width.
          let [row, past] = [0, n];
          while (row < past) {
            const mid = (row + past) >> 1;
            if (ends[mid]! > share) past = mid;
            else row = mid + 1;
          }
          return row >= n ? null : at(row, reach);
        },
        row(i) {
          if (!outer || !(width1(i) > 0)) return null;
          const [px, py] = anchor(i);
          return { ...at(i, 0), px: px / dpr, py: py / dpr };
        },
      };
    },
  } satisfies Built;
}
