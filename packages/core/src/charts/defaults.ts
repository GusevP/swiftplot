import { windowOf } from '../color.js';
import { equal } from '../equal.js';
import { categoryAt } from '../features/describe.js';
import { nextFrame } from '../features/unprinted.js';
import { palette, paletteDark } from '../paint.js';
import { numberText, styleOf } from '../text.js';
import { dark, light, type Theme } from '../theme.js';
import { timeTitle } from '../timeTitle.js';
import type { Col } from '../types.js';
import type { Context } from './controller.js';
import type { Kind } from './source.js';
import type { Base, PerSeries } from './types.js';

export { formatNumber, numbersIn } from '../numbers.js';

type Written = { format?: (v: number) => string; valueFormat?: (v: number) => string };
/** How an easy chart writes a value of an axis apart from its ticks. */
export const valueText = (a: Written | undefined) => a?.valueFormat ?? a?.format;

export const numberOptions = (format: unknown): format is Intl.NumberFormatOptions =>
  typeof format === 'object' && format !== null;

/** The functions formatter() has made, which write as the library's own formats do. */
export const madeFromOptions = new WeakSet<(v: number) => string>();

/** Format options as a function, made again only when the locale or the options change in value. */
export function formatter(
  where: string,
  options: Intl.NumberFormatOptions,
  locale: Base['locale'],
  memo: Context['memo'],
): (v: number) => string {
  const kept = memo<{ given?: unknown; made?: (v: number) => string }>(where, [], () => ({}));
  // Intl reads options by lookup, so inherited, non-enumerable or getter-backed ones are read afresh, not compared.
  const plain =
    Object.getPrototypeOf(options) === Object.prototype &&
    Object.values(Object.getOwnPropertyDescriptors(options)).every(d => d.enumerable && 'value' in d);
  const given = plain && [Array.isArray(locale) ? [...locale] : locale, { ...options }];
  if (given && kept.made && equal(kept.given, given)) return kept.made;
  let f: Intl.NumberFormat;
  try {
    f = new Intl.NumberFormat((locale as string[] | undefined) || 'en-US', options);
  } catch (e) {
    try {
      new Intl.NumberFormat('en-US', options);
    } catch (bad) {
      throw new Error(`${where} takes options Intl.NumberFormat accepts: ${(bad as Error).message}`);
    }
    throw e;
  }
  kept.given = given;
  madeFromOptions.add((kept.made = (v: number) => f.format(v)));
  return kept.made;
}

/** Throws on a `text.format` that no value can be written in. */
export function checkFormat(format: unknown): void {
  if (!(format === undefined || typeof format === 'function' || numberOptions(format)))
    throw new TypeError('text.format takes a function or number-format options');
}

/** A chart's `text.format` as a function, undefined where it is left out. */
export const textFormat = (
  name: string,
  format: ((v: number) => string) | Intl.NumberFormatOptions | undefined,
  locale: Base['locale'],
  memo: Context['memo'],
) => (numberOptions(format) ? formatter(`${name}: text.format`, format, locale, memo) : format);

/** A text made on its first call, as one of a time axis reads every row. */
export const lazy = <F extends (...given: never[]) => string>(make: () => F): F => {
  let made: F | undefined;
  return ((...given) => (made ??= make())(...given)) as F;
};

export const namesOf = (
  kind: Kind | 'index',
  categories: readonly string[] | undefined,
  columns: readonly Col[],
  zone: boolean | string,
  locale: Base['locale'],
): ((v: number) => string) =>
  kind === 'text'
    ? v => categories![v]!
    : kind === 'time'
      ? timeTitle(columns, zone, true, locale, 'midnight')
      : String;

/**
 * A number of an x axis as its automatic ticks write it: in full, less the float noise past 15 digits. From 1e15, where
 * 15 digits would cut whole numbers too, every digit stays, so no two numbers read in the wrong order.
 */
export const exactText = (locale: Base['locale']) =>
  lazy(() => {
    const text = numberText(locale);
    return (v: number) => text(v * v < 1e30 ? +v.toPrecision(15) : v);
  });

export const bandTitle = (categories: readonly string[], x: number) => categoryAt(categories, x)[1];

export type ThemeProp = 'auto' | 'light' | 'dark' | Theme | undefined;

const MARKERS = ['data-theme', 'data-mantine-color-scheme', 'data-bs-theme', 'data-color-scheme'];

/** The scheme a page's switch put on its body or root: a class, or one of the attributes kits use. */
const marked = (doc: Document): Theme | undefined => {
  for (const e of [doc.body, doc.documentElement]) {
    const word = (e ? [...MARKERS.map(a => e.getAttribute(a)), ...e.classList] : []).find(
      w => w === 'dark' || w === 'light',
    );
    if (word) return word === 'dark' ? dark : light;
  }
  return undefined;
};

/** The colours a chart may have beside the series': those of candles. */
export type Own = 'up' | 'down';
/** The series colours in order, and those of `Own` that a variable sets. */
export type Palette = readonly string[] & { readonly [K in Own]?: string };

const SLOTS = ['text', 'muted', 'grid', 'surface', 'border'] as const;

/** A copy of base with the slots the variables set, base itself when they change none of them; last when equal to it. */
function overridden<T extends object>(base: T, set: [keyof T, string][], last: T | undefined): T {
  if (!set.length) return base;
  const next = Array.isArray(base) ? ([...base] as T) : { ...base };
  for (const [k, v] of set) next[k] = v as T[keyof T];
  return equal(base, next) ? base : last && equal(last, next) ? last : next;
}

/**
 * 'auto' reads the element's computed color-scheme, then a marker on the page's root, then the system
 * setting. One computed style of the element also gives the variables `--swiftplot-text`, `-muted`, `-grid`,
 * `-surface`, `-border` and `--swiftplot-color-1..8`, which replace those slots of the theme and the palette,
 * and `--swiftplot-color-up` and `-down`, which the palette has beside its slots where `own` names them;
 * a Theme object is used as given. onChange fires, at most once a frame, when the root's or the body's attributes
 * change, whatever the prop, when the system setting flips, and at once on refresh().
 */
export function themeOf(
  el: Element,
  prop: ThemeProp,
  onChange: (theme: Theme, palette: Palette) => void,
  own: readonly Own[] = [],
): { theme: Theme; palette: Palette; refresh(): void; dispose(): void } {
  const win = windowOf(el);
  const doc = el.ownerDocument;
  let mq: MediaQueryList | undefined;
  let theme: Theme | undefined;
  let colors: Palette | undefined;
  const listen = () => {
    resolve();
    onChange(theme!, colors!);
  };
  const resolve = () => {
    const style = styleOf(el);
    const base = schemeOf(style);
    const read = (name: string) => style.getPropertyValue(`--swiftplot-${name}`).trim();
    theme =
      typeof prop !== 'object'
        ? overridden(
            base,
            SLOTS.map((k): [keyof Theme, string] => [k, read(k)]).filter(([, v]) => v),
            theme,
          )
        : base;
    const list: Palette = base === dark ? paletteDark : palette;
    colors = overridden(
      list,
      [...list.keys(), ...own]
        .map((k): [keyof Palette, string] => [k, read(`color-${+k + 1 || k}`)])
        .filter(([, v]) => v),
      colors,
    );
  };
  const schemeOf = (style: CSSStyleDeclaration): Theme => {
    if (prop === 'light') return light;
    if (prop === 'dark') return dark;
    if (prop !== undefined && prop !== 'auto') return prop;
    const words = style.colorScheme.split(/\s+/);
    const [d, l] = [words.includes('dark'), words.includes('light')];
    if (d !== l) return d ? dark : light;
    const found = marked(doc);
    if (found || !d) return found ?? light;
    if (!mq) {
      mq = win.matchMedia?.('(prefers-color-scheme: dark)');
      mq?.addEventListener('change', listen);
    }
    return mq?.matches ? dark : light;
  };
  let cancel: (() => void) | undefined;
  const watch = new win.MutationObserver(() => {
    cancel ??= nextFrame(win, () => {
      cancel = undefined;
      listen();
    });
  });
  for (const e of [doc.documentElement, doc.body]) if (e) watch.observe(e, { attributes: true });
  resolve();
  return {
    theme: theme!,
    palette: colors!,
    refresh: listen,
    dispose: () => {
      watch.disconnect();
      cancel?.();
      mq?.removeEventListener('change', listen);
    },
  };
}

/** Each series' value: the object's own entry for its id, else the list's entry at its place, repeated, else `or`. */
export function bySeries<T>(
  given: PerSeries<T> | undefined,
  ids: number | readonly string[],
  or: (i: number) => T,
): T[] {
  const n = typeof ids === 'number' ? ids : ids.length;
  return Array.from({ length: n }, (_, i) => {
    const id = typeof ids === 'number' ? undefined : ids[i]!;
    const own = isList(given)
      ? given[i % given.length]
      : given && id !== undefined && Object.hasOwn(given, id)
        ? given[id]
        : undefined;
    return own ?? or(i);
  });
}

/** Runs a step of the core under the chart's name, which takes the place of a name its error starts with. */
export function asChart<T>(name: string, step: () => T): T {
  try {
    return step();
  } catch (e) {
    throw new Error(`${name}: ${(e as Error).message.replace(/^\w+: /, '')}`, { cause: e });
  }
}

/** The per-series prop as given, after a check that it is a list or an object by id. */
export function perSeries<T>(
  name: string,
  prop: string,
  given: PerSeries<T> | undefined,
): PerSeries<T> | undefined {
  if (given != null && typeof given !== 'object')
    throw new Error(`${name}: ${prop} takes a list, or an object by series id`);
  return given;
}

const isList = <T>(v: PerSeries<T> | undefined): v is readonly T[] => Array.isArray(v);

/** `colors` with one colour as text made a list of it. */
function colorList(colors: Base['colors']): PerSeries<string> | undefined {
  if (typeof colors !== 'string') return colors;
  if (!colors.trim()) throw new TypeError('colors takes a CSS colour, not an empty string');
  return [colors];
}

/** Series colours by id, or for `n` series by place; one left out keeps its slot of the palette. */
export function colorsFor(
  theme: Theme | undefined,
  colors: Base['colors'],
  ids: number | readonly string[],
  slots: readonly string[] = theme === dark ? paletteDark : palette,
): string[] {
  return bySeries(colorList(colors), ids, i => slots[i % slots.length]!);
}

/** Whether a y band runs top-down: a list of categories reads from the top, numbers and dates upward; `reverse` flips a list. */
export function topDown(name: string, listed: boolean, reverse: boolean | undefined): boolean {
  if (reverse && !listed) throw new Error(`${name}: yAxis.reverse applies to a text y`);
  return listed !== !!reverse;
}

/** Throws on `colors` by id where the chart has no series to key them by. */
export function listOnly(name: string, colors: Base['colors'], why: string): readonly string[] | undefined {
  const list = colorList(colors);
  if (list && !isList(list)) throw new Error(`${name}: colors by id does not apply, as ${why}; pass a list`);
  return list;
}

/** The colour of a chart of one series, or the one `at` a later place, where a shorter list is not repeated. */
export function oneColor(
  name: string,
  theme: Theme | undefined,
  colors: Base['colors'],
  slots: readonly string[] | undefined,
  at = 0,
): string {
  const list = listOnly(name, colors, 'there is one series');
  return list?.[at] ?? colorsFor(theme, undefined, at + 1, slots)[at]!;
}
