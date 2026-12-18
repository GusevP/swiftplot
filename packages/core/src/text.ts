import { context } from './blank.js';
import { windowOf } from './color.js';
import type { Room } from './types.js';
import type { Calendar } from './zone.js';

/**
 * A chart's font: its size in CSS pixels, its CSS `font`, whether plain numbers are measured (`exact`) or estimated,
 * the width of a string written in it, and the same font in another family, or with another size, or another `face`:
 * a style and a weight as they open a CSS `font`, each followed by a space (`'italic 700 '`).
 */
export type Font = {
  family: string;
  size: number;
  css: string;
  exact: boolean;
  width: (s: string) => number;
  in(family: string, size?: number, face?: string, exact?: boolean): Font;
};

/** A `Font` as `fontOf` makes it, which can measure its widths again. */
export type Measured = Font & { remeasure(): boolean };

const PLAIN = /^[\d\s.,:%+−-]*$/;
const pens = new WeakMap<Document, CanvasRenderingContext2D | null>();

export const estimated = (s: string, size = 12) => (s.length * 7 * size) / 12;

/**
 * Widths in one family and size, measured on a canvas of `doc` and kept. Plain numbers are estimated, as the first
 * measurement on a page costs about 3 ms (13 ms at 4x CPU slowdown, measured 2026-11-25), which a chart of numbers
 * alone should not pay.
 */
export function fontOf(
  doc: Document | undefined,
  family: string,
  size = 12,
  exact = false,
  added?: (font: Measured) => void,
  face = '',
): Measured {
  const css = `${face}${size}px ${family}`;
  const widths = new Map<string, number>();
  const others = new Map<string, ReturnType<typeof fontOf>>();
  const measure = (s: string) => {
    if (!doc) return undefined;
    let pen = pens.get(doc);
    if (pen === undefined) pens.set(doc, (pen = context(doc.createElement('canvas'))));
    if (!pen) return undefined;
    pen.font = css;
    return pen.measureText(s).width;
  };
  const font: Measured = {
    family,
    size,
    css,
    exact,
    width: (s: string) => {
      if (!exact && PLAIN.test(s)) return estimated(s, size);
      let w = widths.get(s);
      if (w === undefined) {
        w = measure(s);
        if (w === undefined) w = estimated(s, size);
        else added?.(font);
        if (widths.size >= 4096) widths.clear();
        widths.set(s, w);
      }
      return w;
    },
    /** Another family, by default at this size and face and with its numbers measured, as a label in a font of its own; kept until 64 others are, when all are let go. */
    in(f: string, s = size, w = face, e = true) {
      const key = w + s + f + e;
      let other = others.get(key);
      if (!other) {
        if (others.size >= 64) others.clear();
        others.set(key, (other = fontOf(doc, f, s, e, added, w)));
      }
      return other;
    },
    /** Measures again what it and the variants it keeps measured, as a font that has loaded since changes it; whether any width changed. */
    remeasure() {
      let changed = false;
      for (const [s, w] of widths) {
        const now = measure(s) ?? w;
        changed ||= now !== w;
        widths.set(s, now);
      }
      for (const other of others.values()) changed = other.remeasure() || changed;
      return changed;
    },
  };
  return font;
}

let base: Font | undefined;
/** The width in 12px system-ui on this page, for a room that names no font. */
export const textWidth = (s: string) =>
  // oxlint-disable-next-line no-restricted-globals -- only for a scale called with no chart, which has no document of its own
  (base ??= fontOf(typeof document === 'undefined' ? undefined : document, 'system-ui,sans-serif')).width(s);

export const widthIn = (room?: Room) => room?.font?.width ?? textWidth;

const handed = new WeakMap<Element, CSSStyleDeclaration>();
/** The computed style of el, which the next font read of a chart on el takes instead of reading its own. */
export function styleOf(el: Element) {
  const style = windowOf(el).getComputedStyle(el);
  handed.set(el, style);
  return style;
}
/** The font of a chart on el, from the style styleOf last read on it, if not yet taken. */
export function fontAt(el: Element) {
  const style = handed.get(el) ?? windowOf(el).getComputedStyle(el);
  handed.delete(el);
  return fontFrom(style);
}

/** A size in px the font options take, or undefined. */
export const sizeOf = (s: unknown) => (typeof s === 'number' && s > 0 && s < Infinity ? s : undefined);
/** A weight the font options take, as a number, or undefined. */
export const weightOf = (w: unknown) =>
  w === 'normal' ? 400 : w === 'bold' ? 700 : typeof w === 'number' && w >= 1 && w <= 1000 ? w : undefined;
/** The face of a `Font`: a style and a weight as they open its CSS `font`, each followed by a space. */
export const faceOf = (weight: number, style: string) =>
  (style === 'italic' ? 'italic ' : '') + (weight === 400 ? '' : `${weight} `);
/** The weight and style a font's CSS opens with, as `faceOf` writes them. */
export const faceIn = ({ css }: Font) => {
  const [, italic, weight] = /^(italic )?(?:([\d.]+) )?/.exec(css)!;
  return { weight: weight ? Number(weight) : 400, style: italic ? 'italic' : 'normal' };
};
/** Writes f on s as longhands, or clears them without f: a family is one property, so it can add no other declaration. */
export const fontInto = (s: CSSStyleDeclaration, f?: Font, px = f?.size) => {
  const face = f && faceIn(f);
  s.fontFamily = f?.family ?? '';
  s.fontSize = f ? `${px}px` : '';
  s.fontWeight = face ? String(face.weight) : '';
  s.fontStyle = face?.style ?? '';
};
/** Throws `${at}weight`, `size` or `style` with what it takes, for the first of them a face gives that the font options do not take. */
export function checkFace({ weight, size, style }: Record<string, unknown>, at: string) {
  if (weight !== undefined && weightOf(weight) === undefined)
    throw new Error(`${at}weight takes a number from 1 to 1000, 'normal' or 'bold'`);
  if (size !== undefined && sizeOf(size) === undefined)
    throw new Error(`${at}size takes a positive number of px`);
  if (style !== undefined && style !== 'normal' && style !== 'italic')
    throw new Error(`${at}style takes 'normal' or 'italic'`);
}

/** A length in px as a font variable gives it. */
export const PX = /^\+?(\d*\.)?\d+(e[+-]?\d+)?px$/i;
const warned = new Set<string>();
/** The family a chart's element has, and the size `--swiftplot-font-size` gives it: 12px unless a length in px. */
export function fontFrom(style: CSSStyleDeclaration) {
  const token = style.getPropertyValue('--swiftplot-font-size').trim();
  const px = PX.test(token) ? parseFloat(token) : NaN;
  const ok = px > 0 && px < Infinity;
  if (token && !ok && !warned.has(token)) {
    warned.add(token);
    console.warn(`swiftplot: --swiftplot-font-size "${token}" is not a length in px; 12px is used`);
  }
  return { family: style.fontFamily || 'sans-serif', size: ok ? px : 12, style };
}

export type Locale = string | readonly string[] | undefined;

// ponytail: a new Intl.NumberFormat on each call, several per repaint with a locale; keep one per chart if a profile shows it.
/** Every digit String writes, in the locale's separators; String itself with no locale. */
export const numberText = (locale: Locale): ((v: number | `${number}`) => string) =>
  locale !== undefined
    ? // oxlint-disable-next-line typescript/unbound-method -- format is a getter that returns a bound function; the arrow costs plot-line its 15.6 KB
      new Intl.NumberFormat(locale as string[], { maximumSignificantDigits: 21 }).format
    : String;

const dated = new Map<string, Intl.DateTimeFormat>();
/** A timestamp as these fields in the locale and the clock's zone; one formatter per locale, zone and fields. */
export function dateText(
  locale: Locale,
  clock: Calendar,
  fields: Intl.DateTimeFormatOptions,
): (t: number) => string {
  const formatter = (options: Intl.DateTimeFormatOptions) => {
    const key = JSON.stringify([locale, options]);
    let f = dated.get(key);
    if (!f) dated.set(key, (f = new Intl.DateTimeFormat(locale as string[], options)));
    return f;
  };
  const options = { ...fields, timeZone: clock.zone };
  const f = formatter(options);
  return t => {
    const d = new Date(t);
    // Intl throws on a time Date cannot hold, which the English text writes as NaN.
    if (Number.isNaN(d.getTime())) return '';
    // Without an era Intl writes 1 BC (year 0) and 1 AD alike, where the English text writes the sign.
    const bc = fields.year && clock.fields(t)[0]! < 1;
    return (bc ? formatter({ ...options, era: 'short' }) : f).format(t);
  };
}

/** A share from 0 to 1 as a whole percent. */
export const percent = (locale: Locale) => (share: number) =>
  locale !== undefined
    ? new Intl.NumberFormat(locale as string[], { style: 'percent' }).format(Math.round(share * 100) / 100)
    : `${Math.round(share * 100)}%`;

export const widest = (labels: Iterable<string>, width: (s: string) => number) => {
  let w = 0;
  for (const l of labels) w = Math.max(w, width(l));
  return w;
};
