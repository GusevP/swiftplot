import { annotate } from '../labels.js';
import type { Col, Label, Mark, Prepared } from '../types.js';
import type { Built } from './common.js';
import { dashed } from './dashed.js';

/** The text of a rule or a zone, with its place and colour. */
export type AnnotationText = {
  /** The text written. */
  value: string;
  /** Where the text sits along a rule's line, or across a zone: on a y rule from left to right, `'end'` by default; on an x rule from top to bottom, `'start'` by default. */
  align?: 'start' | 'center' | 'end';
  /** Where the text sits down a zone; a rule has none. */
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

const RULE_TEXT = ['value', 'align', 'color'];

/**
 * Throws when `dash` is not `true` or a list `dashed()` takes, `width` is not a finite number above 0, `text` is
 * not a string or `{ value, align, color }` of string value and colour and an align of `'start'`, `'center'` or
 * `'end'`, or `dashed` is given.
 */
export function rule(o: RuleOptions): Mark {
  const { color, width = 1, text } = o;
  const fail = (wrong: unknown, why: string) => {
    if (wrong) throw new Error(why);
  };
  fail((o as { dashed?: unknown }).dashed !== undefined, 'rule takes dash, not dashed');
  const dash = o.dash === undefined ? undefined : dashed(o.dash === true ? undefined : o.dash).dash;
  fail(!(Number.isFinite(width) && width > 0), 'rule: width takes a number above 0');
  const t = typeof text == 'object' ? text : { value: text ?? '' };
  const { value, align, color: ink } = (t ?? {}) as Partial<AnnotationText>;
  fail(
    !t ||
      typeof value != 'string' ||
      (ink !== undefined && typeof ink != 'string') ||
      Object.keys(t).some(k => !RULE_TEXT.includes(k)),
    'rule: text takes a string or { value, align, color }',
  );
  fail(
    ![undefined, 'start', 'center', 'end'].includes(align),
    "rule: text.align takes 'start', 'center' or 'end'",
  );
  return {
    type: 'rule',
    key: o.key,
    yAxis: 'y' in o ? o.yAxis : undefined,
    color,
    options: o,
    points: 0,
    channels: { x: [], y: [] },
    places: [],
    // It paints nothing on a canvas: as a backdrop it holds no mark off the WebGL layer and fits no domain.
    backdrop: true,
    prepare({ dpr, ox, kx, oy, ky, left, top, width: w, height: h, fontFor }) {
      const font = fontFor('annotation');
      const at = 'x' in o ? o.x : o.y;
      const rules: NonNullable<Prepared['rules']> = [];
      const k = (font.size / 12) * dpr;
      const half = 8 * k;
      const inPlot = ({ x, y, text, align }: Label) => {
        const len = font.width(text) * dpr;
        const l = align === 'start' ? x : align === 'end' ? x - len : x - len / 2;
        return l >= left && l + len <= left + w && y - half >= top && y + half <= top + h;
      };
      // The place of a text along a span from lo, `pad` in from either end.
      const along = (lo: number, size: number, pad: number, a: AnnotationText['align']) =>
        a === 'start' ? lo + pad : a === 'end' ? lo + size - pad : lo + size / 2;
      const labels: Label[] = [];
      const place = (...tries: Label[]) => {
        const fit = tries.find(inPlot);
        if (fit) labels.push({ ...fit, role: 'annotation', color: ink });
      };
      for (const v of typeof at === 'number' ? [at] : Array.from(at)) {
        if ('x' in o) {
          const x = ox + v * kx;
          if (!(x >= left && x <= left + w)) continue;
          rules.push({ x, color, width: width * dpr, dash });
          const y = along(top, h, half + 2 * k, align ?? 'start');
          if (value)
            place(
              { x: x + 4 * k, y, text: value, align: 'start' },
              { x: x - 4 * k, y, text: value, align: 'end' },
            );
        } else {
          const y = oy - v * ky;
          if (!(y >= top && y <= top + h)) continue;
          rules.push({ y, color, width: width * dpr, dash });
          const a = align ?? 'end';
          const x = along(left, w, 4 * k, a);
          if (value)
            place(
              { x, y: y - half - k, text: value, align: a },
              { x, y: y + half + k, text: value, align: a },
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
  /** Written in the band's top left corner, where it fits inside the plot. */
  text?: string;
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

export function zone(o: ZoneOptions): Mark {
  const { color, alpha = 0.15, text } = o;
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
    prepare({ ctx, dpr, ox, kx, oy, ky, left, top, width, height, fontFor }) {
      const edges = (a: number, b: number, lo: number, hi: number) => {
        const [p, q] = a < b ? [a, b] : [b, a];
        return [Math.max(Math.round(p), lo), Math.min(Math.round(q), hi)] as const;
      };
      const [l, r] =
        'x1' in o ? edges(ox + o.x1 * kx, ox + o.x2 * kx, left, left + width) : [left, left + width];
      const [t, b] =
        'y1' in o ? edges(oy - o.y1 * ky, oy - o.y2 * ky, top, top + height) : [top, top + height];
      if (!(l < r && t < b)) return { paint() {} };
      const k = (fontFor('annotation').size / 12) * dpr;
      const [x, y] = [l + 4 * k, t + 10 * k];
      const fits = x < left + width && y < top + height;
      const labels: Label[] = text && fits ? [{ x, y, text, align: 'start', role: 'annotation' }] : [];
      return {
        labels,
        annotate,
        paint(k) {
          ctx.globalAlpha = alpha * k;
          ctx.fillStyle = color;
          ctx.fillRect(l, t, r - l, b - t);
        },
      };
    },
  } satisfies Built;
}
