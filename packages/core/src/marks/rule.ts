import { annotate } from '../labels.js';
import type { Col, Label, Mark, Prepared, View } from '../types.js';
import type { Font } from '../text.js';
import type { Built } from './common.js';
import { dashed } from './dashed.js';

/** The text of a rule or a zone, with its place and colour. */
export type AnnotationText = {
  /** The text written. */
  value: string;
  /** Where the text sits along a rule's line, or across a zone: on a y rule from left to right, `'end'` by default; on an x rule from top to bottom, `'start'` by default; across a zone from left to right, `'start'` by default. */
  align?: 'start' | 'center' | 'end';
  /** Where the text sits down a zone, `'top'` by default; a rule has none. */
  verticalAlign?: 'top' | 'middle' | 'bottom';
  /** A CSS colour; the theme's text colour when left out. */
  color?: string;
};

/** A line across the whole plot at each x or each y value, over the data and never a series. */
export type RuleOptions = {
  /** Pairs the mark with the one it replaces in update(), to keep or morph its shape; its place in `marks` if left out. */
  key?: string;
  /** A CSS colour. */
  color: string;
  /** The line's width in CSS pixels, a finite number above 0. @default 1 */
  width?: number;
  /** Dashes the line: `true` for `[6, 6]`, or lengths of dash and gap in CSS pixels whatever the width, drawn with round caps, so `[0, 6]` is dots. A list is checked as `dashed()` checks it. Solid when left out. */
  dash?: true | number[];
  /** Written beside each line, where it fits inside the plot: a string, or `{ value, align, color }`; where it does not fit at its place, it is written on the line's other side. */
  text?: string | Omit<AnnotationText, 'verticalAlign'>;
} & (
  | {
      /** The x of the line, or a column of them for one line each. */
      x: number | Col;
    }
  | {
      /** The y of the line, or a column of them for one line each. */
      y: number | Col;
      /** Places the line on the chart's second y axis with 'y2'. @default 'y' */
      yAxis?: 'y' | 'y2';
    }
);

const fail = (wrong: unknown, why: string) => {
  if (wrong) throw new Error(why);
};

const HATCH = ['angle', 'gap', 'width'];

/** A rule's or a zone's text, checked: `keys` are those its object may have. */
const textOf = (mark: string, text: unknown, keys: string[]): Partial<AnnotationText> => {
  const t = text && typeof text == 'object' ? text : { value: text || '' };
  const { value, align, color } = t as Partial<AnnotationText>;
  fail(
    typeof value != 'string' ||
      (color !== undefined && typeof color != 'string') ||
      Object.keys(t).some(k => !keys.includes(k)),
    `${mark}: text takes a string or { ${keys.join(', ')} }`,
  );
  fail(
    ![undefined, 'start', 'center', 'end'].includes(align),
    `${mark}: text.align takes 'start', 'center' or 'end'`,
  );
  return t as Partial<AnnotationText>;
};

/** Whether a label, its middle `half` from its top and bottom, is inside the plot. */
const inPlot =
  ({ dpr, left, top, width: w, height: h }: View, font: Font, half: number) =>
  ({ x, y, text, align }: Label) => {
    const len = font.width(text) * dpr;
    const l = align === 'start' ? x : align === 'end' ? x - len : x - len / 2;
    return l >= left && l + len <= left + w && y - half >= top && y + half <= top + h;
  };

const along = (lo: number, size: number, pad: number, a?: string) =>
  a === 'start' || a === 'top' ? lo + pad : a === 'end' || a === 'bottom' ? lo + size - pad : lo + size / 2;

/**
 * Throws when `dash` is not `true` or a list `dashed()` takes, `width` is not a finite number above 0, `text` is
 * not a string or `{ value, align, color }` of string value and colour and an align of `'start'`, `'center'` or
 * `'end'`, or `dashed` is given.
 */
export function rule(o: RuleOptions): Mark {
  const { color, width = 1 } = o;
  fail((o as { dashed?: unknown }).dashed !== undefined, 'rule takes dash, not dashed');
  const dash = o.dash === undefined ? undefined : dashed(o.dash === true ? undefined : o.dash).dash;
  fail(!(Number.isFinite(width) && width > 0), 'rule: width takes a number above 0');
  const { value, align, color: ink } = textOf('rule', o.text, ['value', 'align', 'color']);
  return {
    type: 'rule',
    key: o.key,
    yAxis: 'y' in o ? o.yAxis : undefined,
    color,
    options: o,
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    // It draws on the annotation layer: as a backdrop it leaves the marks' WebGL eligibility unchanged and fits no domain.
    backdrop: true,
    prepare(view) {
      const { dpr, ox, kx, oy, ky, left, top, width: w, height: h, fontFor } = view;
      const font = fontFor('annotation');
      const at = 'x' in o ? o.x : o.y;
      const rules: NonNullable<Prepared['rules']> = [];
      const k = (font.size / 12) * dpr;
      const half = 8 * k;
      const wide = ((width - 1) * dpr) / 2;
      const labels: Label[] = [];
      const place = (...tries: Label[]) => {
        const fit = tries.find(inPlot(view, font, half));
        if (fit) labels.push({ ...fit, role: 'annotation', color: ink });
      };
      for (const v of typeof at === 'number' ? [at] : Array.from(at)) {
        if ('x' in o) {
          const x = ox + v * kx;
          if (!(x >= left - 0.01 && x <= left + w + 0.01)) continue;
          rules.push({ x, color, width: width * dpr, dash });
          const y = along(top, h, half + 2 * k, align ?? 'start');
          if (value)
            place(
              { x: x + 4 * k + wide, y, text: value, align: 'start' },
              { x: x - 4 * k - wide, y, text: value, align: 'end' },
            );
        } else {
          const y = oy - v * ky;
          // The end of an axis can come out a rounding error outside it.
          if (!(y >= top - 0.01 && y <= top + h + 0.01)) continue;
          rules.push({ y, color, width: width * dpr, dash });
          const a = align ?? 'end';
          const x = along(left, w, 4 * k, a);
          if (value)
            place(
              { x, y: y - half - k - wide, text: value, align: a },
              { x, y: y + half + k + wide, text: value, align: a },
            );
        }
      }
      return { labels, rules, annotate, paint() {} };
    },
  } satisfies Built;
}

/** A band across the whole plot between two x or two y values, under the data and never a series. */
export type ZoneOptions = {
  /** Pairs the mark with the one it replaces in update(), to keep or morph its shape; its place in `marks` if left out. */
  key?: string;
  /** A CSS colour. */
  color: string;
  /** The band's opacity, from 0 to 1. @default 0.15 */
  alpha?: number;
  /** Written in the band, where it fits inside the plot: a string, or `{ value, align, verticalAlign, color }`, at the top left by default; a band too thin for it has it beside, on the side with more room in the plot, or not at all. */
  text?: string | AnnotationText;
  /** Lines across the band in its colour at 0.5, over its fill and still under a pan: `true`, or `{ angle, gap, width }`. */
  hatch?:
    | true
    | {
        /** Degrees from level, -90 to 90; 45 rises to the right. @default 45 */
        angle?: number;
        /** The clear space between two lines in CSS pixels, a finite number above 0. @default 6 */
        gap?: number;
        /** The width of a line in CSS pixels, a finite number above 0. @default 1 */
        width?: number;
      };
} & (
  | {
      /** One edge of the band along x. */
      x1: number;
      /** The band's other edge along x. */
      x2: number;
    }
  | {
      /** One edge of the band along y. */
      y1: number;
      /** The band's other edge along y. */
      y2: number;
      /** Places the band on the chart's second y axis with 'y2'. @default 'y' */
      yAxis?: 'y' | 'y2';
    }
);

/**
 * Throws when `text` is not a string or `{ value, align, verticalAlign, color }` of the values `rule()` takes and a
 * `verticalAlign` of `'top'`, `'middle'` or `'bottom'`, or `hatch` is not `true` or `{ angle, gap, width }` of an
 * angle from -90 to 90 and a gap and width that are finite numbers above 0.
 */
export function zone(o: ZoneOptions): Mark {
  const { color, alpha = 0.15 } = o;
  const {
    value,
    align = 'start',
    verticalAlign = 'top',
    color: ink,
  } = textOf('zone', o.text, ['value', 'align', 'verticalAlign', 'color']);
  fail(
    !['top', 'middle', 'bottom'].includes(verticalAlign),
    "zone: text.verticalAlign takes 'top', 'middle' or 'bottom'",
  );
  const hatch = o.hatch === true ? {} : o.hatch;
  fail(
    hatch !== undefined &&
      (!hatch ||
        typeof hatch != 'object' ||
        Array.isArray(hatch) ||
        Object.keys(hatch).some(k => !HATCH.includes(k))),
    'zone: hatch takes true or { angle, gap, width }',
  );
  const { angle = 45, gap = 6, width: thick = 1 } = hatch ?? {};
  fail(!(Number.isFinite(angle) && Math.abs(angle) <= 90), 'zone: hatch.angle takes -90 to 90');
  fail(
    ![gap, thick].every(v => Number.isFinite(v) && v > 0),
    'zone: hatch.gap and hatch.width take a number above 0',
  );
  const bounds = ({
    ox,
    kx,
    oy,
    ky,
    left,
    top,
    width,
    height,
  }: Pick<View, 'ox' | 'kx' | 'oy' | 'ky' | 'left' | 'top' | 'width' | 'height'>) => {
    const edges = (a: number, b: number, lo: number, hi: number) => {
      const [p, q] = a < b ? [a, b] : [b, a];
      return [Math.max(Math.round(p), lo), Math.min(Math.round(q), hi)] as const;
    };
    return [
      'x1' in o ? edges(ox + o.x1 * kx, ox + o.x2 * kx, left, left + width) : [left, left + width],
      'y1' in o ? edges(oy - o.y1 * ky, oy - o.y2 * ky, top, top + height) : [top, top + height],
    ] as const;
  };
  return {
    type: 'zone',
    key: o.key,
    yAxis: 'y1' in o ? o.yAxis : undefined,
    color,
    options: o,
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    backdrop: true,
    fillAt(view, x, y) {
      const [[l, r], [t, b]] = bounds(view);
      return x >= l && x < r && y >= t && y < b ? [color, alpha] : undefined;
    },
    prepare(view) {
      const { ctx, dpr, left, top, width, height, fontFor } = view;
      const [[l, r], [t, b]] = bounds(view);
      if (!(l < r && t < b)) return { paint() {} };
      const labels: Label[] = [];
      if (value) {
        const font = fontFor('annotation');
        const k = (font.size / 12) * dpr;
        const half = 8 * k;
        const label = (x: number, y: number, a: Label['align']): Label => ({
          x,
          y,
          text: value,
          align: a,
          role: 'annotation',
          color: ink,
        });
        const x = along(l, r - l, 4 * k, align);
        const y = along(t, b - t, half + 2 * k, verticalAlign);
        // A band too narrow or too low for its text at its place has it beside, on the side with more room, and nowhere
        // when that has none.
        const beside =
          'x1' in o
            ? font.width(value) * dpr + (align == 'center' ? 0 : 4 * k) > r - l &&
              (left + width - r >= l - left ? label(r + 4 * k, y, 'start') : label(l - 4 * k, y, 'end'))
            : 2 * half + (verticalAlign == 'middle' ? 0 : 2 * k) > b - t &&
              (top + height - b >= t - top ? label(x, b + half + k, align) : label(x, t - half - k, align));
        if (beside ? inPlot(view, font, half)(beside) : y < top + height)
          labels.push(beside || label(x, y, align));
      }
      return {
        labels,
        annotate,
        paint(k) {
          ctx.globalAlpha = alpha * k;
          ctx.fillStyle = color;
          ctx.fillRect(l, t, r - l, b - t);
          if (!hatch) return;
          // Lines a period apart from the plot's corner, so a pan slides the band over them and bands side by side meet;
          // half a width in, so a level or upright line fills whole device pixels.
          const [s, c] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
          const step = Math.max((gap + thick) * dpr, 1);
          const h = (thick * dpr) / 2;
          const off = (x: number, y: number) => (x - left) * s + (y - top) * c - h;
          const ends = [off(l, t), off(r, t), off(l, b), off(r, b)];
          const [mx, my, long] = [(l + r) / 2, (t + b) / 2, r - l + b - t];
          ctx.save();
          ctx.beginPath();
          ctx.rect(l, t, r - l, b - t);
          ctx.clip();
          ctx.beginPath();
          for (let i = Math.ceil((Math.min(...ends) - h) / step); i * step <= Math.max(...ends) + h; i++) {
            const e = i * step - off(mx, my);
            const [px, py] = [mx + s * e, my + c * e];
            ctx.moveTo(px - c * long, py + s * long);
            ctx.lineTo(px + c * long, py - s * long);
          }
          ctx.globalAlpha = 0.5 * k;
          ctx.strokeStyle = color;
          ctx.lineWidth = thick * dpr;
          ctx.stroke();
          ctx.restore();
        },
      };
    },
  } satisfies Built;
}
