import { context } from './blank.js';

export const FONT = '12px system-ui,sans-serif';

const PLAIN = /^[\d\s.,:%+−-]*$/;
const widths = new Map<string, number>();
let pen: CanvasRenderingContext2D | null | undefined;

export const estimated = (s: string) => s.length * 7;

/**
 * A label's width in CSS pixels. Plain numbers are estimated, as the first measurement on a page costs
 * about 3 ms (13 ms at 4x CPU slowdown, measured 2026-11-25), which a chart of numbers alone should not pay.
 */
export function textWidth(s: string): number {
  if (PLAIN.test(s)) return estimated(s);
  let w = widths.get(s);
  if (w !== undefined) return w;
  if (pen === undefined) {
    // oxlint-disable-next-line no-restricted-globals -- one canvas for every window: FONT is the same in all of them
    pen = typeof document === 'undefined' ? null : context(document.createElement('canvas'));
    if (pen) pen.font = FONT;
  }
  if (!pen) return estimated(s);
  if (widths.size >= 4096) widths.clear();
  widths.set(s, (w = pen.measureText(s).width));
  return w;
}

type Locale = string | readonly string[] | undefined;

// ponytail: a new Intl.NumberFormat on each call, several per repaint with a locale; keep one per chart if a profile shows it.
/** Every digit String writes, in the locale's separators; String itself with no locale. */
export const numberText = (locale: Locale): ((v: number) => string) =>
  locale !== undefined
    ? // oxlint-disable-next-line typescript/unbound-method -- format is a getter that returns a bound function; the arrow costs plot-line its 15.6 KB
      new Intl.NumberFormat(locale as string[], { maximumSignificantDigits: 21 }).format
    : String;

/** A share from 0 to 1 as a whole percent. */
export const percent = (locale: Locale) => (share: number) =>
  locale !== undefined
    ? new Intl.NumberFormat(locale as string[], { style: 'percent' }).format(Math.round(share * 100) / 100)
    : `${Math.round(share * 100)}%`;

export const widest = (labels: Iterable<string>, width = textWidth) => {
  let w = 0;
  for (const l of labels) w = Math.max(w, width(l));
  return w;
};
