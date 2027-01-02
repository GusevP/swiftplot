import { annotate, OWN, type Owned } from '../labels.js';
import { rgba } from '../gl.js';
import { inkOn } from '../paint.js';
import { checkFace, faceIn, faceOf, percent, weightOf } from '../text.js';
import type { Col, Label, Mark } from '../types.js';
import type { FontFace } from '../features/fonts.js';
import { numbersIn } from '../numbers.js';
import { circleIn, inRing, TURN, turnAt, widthOf, type Built, type Placing } from './common.js';
import { Path } from '../blank.js';

/** A donut's centre on two lines: the value, in a larger font, over its caption in the theme's muted colour. One of the two is needed. */
export type Center = {
  /** The total of the positive values when left out, with two decimals at most, in the chart's `locale`. */
  value?: string;
  caption?: string;
  /** The value's colour; the theme's text colour when left out. */
  color?: string;
  /**
   * A CSS font-family for the value, or that with a weight, size and style for both lines, which they are measured in
   * too. A size is the value's, the caption's two thirds of it; without one the value is half as large again as the
   * chart's font when captioned. What is left out is `--swiftplot-pie-center-font-{weight,size,style}` with `fonts()`, then the chart's.
   */
  font?: string | (FontFace & { family?: string });
} & ({ value: string } | { caption: string });

export const checkCenter = (center: unknown) => {
  if (!center || typeof center !== 'object') return;
  const { value, caption, font } = center as Center;
  if (value == null && caption == null) throw new Error('arcs: center takes a value, a caption or both');
  if (font === undefined || typeof font === 'string') return;
  if (
    !font ||
    typeof font !== 'object' ||
    Array.isArray(font) ||
    !['string', 'undefined'].includes(typeof font.family)
  )
    throw new Error('arcs: center.font takes a CSS font-family or { family, weight, size, style }');
  for (const k of Object.keys(font))
    if (!['family', 'weight', 'size', 'style'].includes(k))
      throw new Error(`arcs: center.font.${k} is not an option`);
  checkFace(font, 'arcs: center.font.');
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
  /**
   * Text on each slice that has room for it: true for its share as a percentage, or your own. Text a slice has no room
   * for is written outside it at the end of a leader line, unless `outside` is set.
   */
  text?: true | ((row: number, share: number) => string);
  /**
   * Writes each slice's name from `labels` outside the circle at the end of a leader line, and `text` inside only.
   * The circle gives up the room the widest name on each side takes; a name wider than a third of the plot is left out.
   * Outside text is written only where the arcs are the one mark of the chart.
   */
  outside?: true;
  /**
   * Text in the middle, a value over a caption, or a function of the total of the values drawn
   * that returns either; a caption alone stands under that total. It is kept over any slice label it
   * would cover, and with `inner` 0 it is drawn over the slices; one with a caption is left out whole where the hole is too short for both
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
  const center = typeof o.center === 'function' ? o.center(sum) : o.center;
  checkCenter(center);
  let wide = 0;
  for (let i = 0; i < n; i++) wide += +(ends[i]! > (ends[i - 1] ?? 0));
  const shade = (i: number) => colors[i % colors.length] ?? '#888';
  const filled = (i: number) => shade(i) !== 'none';
  const strokeWidth = widthOf('strokeWidth', o.strokeWidth);
  const outlined = o.stroke !== undefined && strokeWidth > 0;
  const width1 = (i: number) => ends[i]! - (ends[i - 1] ?? 0);
  const place = ({
    dpr,
    left,
    top,
    width,
    height,
    locale,
    font: base,
    fontFor,
    theme,
    size,
    alone,
  }: Placing) => {
    const font = fontFor('dataLabel');
    const said = o.text === true ? (_: number, share: number) => percent(locale)(share) : o.text;
    // Asked once per slice, so a label is measured and written as one string.
    const texts: string[] = [];
    const say = (i: number) => (texts[i] ??= said!(i, width1(i)));
    const ring = (r: number) => r * Math.max(0, Math.min(inner, 1));
    const tall = ((16 * font.size) / 12) * dpr;
    // From the rim to the text of a label outside, its leader stopping a sixth short of the text.
    const reach = 18 * dpr;
    // Where a slice's label and its tooltip sit on a circle: half-way round it and half-way out.
    const angle = (i: number) => (((ends[i - 1] ?? 0) + ends[i]!) / 2) * TURN - TURN / 4;
    const anchorOn = (i: number, cx: number, cy: number, r: number) => {
      const far = (ring(r) + r) / 2;
      return [cx + Math.cos(angle(i)) * far, cy + Math.sin(angle(i)) * far] as const;
    };
    // A slice narrower at the rim than one character has no room inside.
    const fits = (i: number, text: string, cx: number, cy: number, r: number) =>
      width1(i) * TURN * r >= 7 * dpr &&
      inRing(
        [cx, cy, ring(r), r, ends[i - 1] ?? 0, ends[i]!],
        ...anchorOn(i, cx, cy, r),
        font.width(text) * dpr,
        tall,
      );
    const right = (i: number) => (ends[i - 1] ?? 0) + ends[i]! < 1;
    // What is written outside, by slice. The set only grows as the circle shrinks, so the loop ends. Text
    // wider than a third of the plot is not offered, nor any whose side's room would leave the circle less than
    // two leaders across, nor a label past what a side can stack.
    const out = new Map<number, string>();
    let circle = circleIn(left, top, width, height);
    for (let grew = !!alone; grew;) {
      grew = false;
      const room = [0, 0];
      const count = [0, 0];
      for (const [i, text] of out) {
        count[+right(i)]! += 1;
        room[+right(i)] = Math.max(room[+right(i)]!, font.width(text) * dpr + reach);
      }
      for (let i = 0; i < n; i++) {
        if (out.has(i) || !(width1(i) > 0)) continue;
        const text = o.outside ? o.labels?.[i] : said && say(i);
        const side = +right(i);
        const w = text ? font.width(text) * dpr : 0;
        const need = Math.max(room[side]!, w + reach);
        if (
          text &&
          !(!o.outside && fits(i, text, circle.cx, circle.cy, circle.r)) &&
          w <= width / 3 &&
          width - need - room[1 - side]! >= 2 * reach &&
          (count[side]! + 1) * tall <= height
        ) {
          out.set(i, text);
          count[side]! += 1;
          room[side] = need;
          grew = true;
        }
      }
      if (grew) circle = circleIn(left + room[0]!, top, width - room[0]! - room[1]!, height);
    }
    const { cx, cy, r: outer } = circle;
    const hole = ring(outer);
    // Each side's labels in slice order, at the height of their slice's rim, moved apart down and then up.
    const names = new Map<number, Label>(
      [1, 0].flatMap(side => {
        const rows = [...out.keys()]
          .filter(i => +right(i) === side)
          .map(i => ({
            i,
            y: Math.min(Math.max(cy + Math.sin(angle(i)) * outer, top + tall / 2), top + height - tall / 2),
          }))
          .sort((p, q) => p.y - q.y || (side ? p.i - q.i : q.i - p.i));
        rows.forEach((p, k) => k && (p.y = Math.max(p.y, rows[k - 1]!.y + tall)));
        for (let k = rows.length - 1; k >= 0; k--)
          rows[k]!.y = Math.min(rows[k]!.y, (rows[k + 1]?.y ?? top + height + tall / 2) - tall);
        const sign = side ? 1 : -1;
        const x = cx + sign * (outer + reach);
        return rows.map(({ i, y }): [number, Label] => {
          const [dx, dy] = [Math.cos(angle(i)), Math.sin(angle(i))];
          const [px, py, ex] = [cx + dx * outer, cy + dy * outer, x - (sign * reach) / 6];
          // A label packed far from its slice would draw its leader across the circle: it leaves the rim
          // level first, to past the side of the circle, where nothing can reach back into it.
          const elbow = (ex - px) * dx + (y - py) * dy < 0 ? [cx + sign * (outer + reach / 2), py] : [];
          return [
            i,
            {
              x,
              y,
              text: out.get(i)!,
              align: side ? 'start' : 'end',
              priority: width1(i),
              leader: [px, py, ...elbow, ex, y],
              role: 'dataLabel',
            },
          ];
        });
      }),
    );
    const given = outer ? center : '';
    const { value, caption, color, font: own } = typeof given === 'object' ? given : { value: given ?? '' };
    const middle = value ?? numbersIn(locale)(sum);
    const { family: named, ...asked } = typeof own === 'object' ? own : { family: own };
    // '' names no family, as on 0.17; a string is the value's alone, an object's family both lines'.
    const family = named || undefined;
    const sized = fontFor('centerSize');
    const ownSize = asked.size ?? (sized === base ? undefined : sized.size);
    const under = faceIn(fontFor('center'));
    const face = faceOf(weightOf(asked.weight) ?? under.weight, asked.style ?? under.style);
    const chartWide = faceIn(base);
    const plain = faceOf(chartWide.weight, chartWide.style);
    const fontAt = (s: number, f?: string) =>
      f === undefined && s === base.size && face === plain
        ? base
        : base.in(f ?? base.family, s, face, !!face || f !== undefined);
    const main = fontAt(ownSize ?? base.size, family);
    const below = fontAt(ownSize ? ownSize / 1.5 : base.size, typeof own === 'object' ? family : undefined);
    const scale = ownSize || !caption ? 1 : 1.5;
    // At 12px the value's box is 24 px tall and the caption's 16, 2 px apart, the pair centred on the hole.
    const [high, low] = [(16 * main.size * scale * dpr) / 12, (16 * below.size * dpr) / 12];
    const half = (high + low + (2 * below.size * dpr) / 12) / 2;
    const centre: Owned[] = !middle
      ? []
      : !caption
        ? [{ x: cx, y: cy, text: middle, priority: Infinity, color, [OWN]: main }]
        : hole < half ||
            Math.max(main.width(middle) * scale, below.width(caption)) * dpr > 2 * Math.min(cx, size[0] - cx)
          ? []
          : [
              {
                x: cx,
                y: cy - half + high / 2,
                text: middle,
                scale,
                priority: Infinity,
                color,
                [OWN]: main,
              },
              {
                x: cx,
                y: cy + half - low / 2,
                text: caption,
                color: theme.muted,
                priority: Infinity,
                [OWN]: below,
              },
            ];
    const counts = (i: number) => width1(i) > 0 && !!o.labels?.[i];
    return { cx, cy, outer, hole, say, fits, anchorOn, out, names, rest: centre, counts };
  };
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
    ...(o.outside && { named: place }),
    prepare(view) {
      const { ctx, dpr, left, top, width, height, theme } = view;
      const { cx, cy, outer, hole, say, fits, anchorOn, out, names, rest } = place(view);
      // A gap of a device pixel between neighbours, which shows whatever is behind the chart.
      // Slices are gathered until they are a device pixel wide at the rim, and drawn as one in
      // the colour of the widest among them: more shapes than pixels cost time and show nothing.
      const slices: { path: Path2D; from: number; to: number; lead: number; span: [number, number] }[] = [];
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
      if (round)
        for (const { lead, span } of slices) {
          if (!filled(lead)) continue;
          const [red, green, blue, a = 1] = rgba(ctx, shade(lead)).map((v, at) =>
            at < 3 ? Math.round(v * 255) : v,
          );
          round.addColorStop(span[0], `rgba(${red},${green},${blue},${a * o.sweep!})`);
          round.addColorStop(span[1], `rgba(${red},${green},${blue},${a})`);
        }
      const at = (row: number, distance: number) => {
        const [x, y] = anchor(row);
        return { x: (x - left) / width, y: 1 - (y - top) / height, distance, row, color: shade(row) };
      };
      const anchor = (i: number) => anchorOn(i, cx, cy, outer);
      const inked = inkOn(ctx, theme.surface);
      const labels = [
        ...rest,
        ...(!o.text
          ? []
          : Array.from(ends, (_, i) => {
              const text = (!o.outside && out.has(i)) || width1(i) * TURN * outer < 7 * dpr ? '' : say(i);
              if (!text || !fits(i, text, cx, cy, outer)) return undefined;
              const [x, y] = anchor(i);
              return {
                x,
                y,
                text,
                color: inked(shade(i), alpha * (round ? (1 + o.sweep!) / 2 : 1)),
                priority: width1(i),
                role: 'dataLabel' as const,
              };
            }).filter(l => l !== undefined)),
        ...names.values(),
      ];
      return {
        labels,
        annotate,
        ...(out.size > 0 && { circle: [cx, cy, outer] as const }),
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
