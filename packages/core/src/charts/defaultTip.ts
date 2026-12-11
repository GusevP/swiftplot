import { lies, type Laid } from '../marks/bar.js';
import { nearest, worth } from '../marks/common.js';
import type { HeatmapOptions } from '../marks/heatmap.js';
import { totalsOf, type SankeyOptions } from '../marks/sankey.js';
import { totalsUnder, type TreeColumns } from '../marks/tree.js';
import { readable, xsOf } from '../features/describe.js';
import type { Grouped } from '../features/tooltip.js';
import type { BandAxis } from '../scales/band.js';
import { zoneOfAxis, type TimeAxis } from '../scales/time.js';
import { numberText } from '../text.js';
import type { Axis, Col, Mark, Options } from '../types.js';
import { zoneKey } from './build.js';
import type { Context } from './controller.js';
import { bandTitle, timeTitle } from './defaults.js';

/** `size` is given for a difference of two values: the larger of them, whatever its sign. */
type Text = (v: number, size?: number) => string;

/**
 * A value as the axis writes it at a tick, and a date on an axis with no format as the easy charts title it. Two rows
 * apart read apart, unless the app's own format or a `unit` of a day or more writes them alike. Only a number with no
 * format loses its rounding error here: the app's format is given the value as it is.
 */
function textOf(a: Axis | undefined, locale: Options['locale']): Text {
  if (a && 'categories' in a) return v => bandTitle((a as BandAxis).categories, v) ?? '';
  if (a?.format) return v => a.format!(v);
  const number = numberText(locale);
  // Off by a few ulps: a sum such as 0.1 + 0.2, and by more a value back from a logarithm.
  const [digits, ulp] = a?.from ? [13, 1e-13] : [15, Number.EPSILON];
  return (v, size = 0) => number(!a?.from && Number.isInteger(v) ? v + 0 : shortest(v, size * ulp, digits));
}

/** A text made on its first call, as one of a time axis reads every row. */
const lazy = (make: () => Text): Text => {
  let made: Text | undefined;
  return (v, size) => (made ??= make())(v, size);
};

const isBar = (k: Mark): k is Mark & { options: Laid } => k.type === 'bar';
const down = (k: Mark) => isBar(k) && lies(k.options);

/** The middles of a heatmap's cells along an axis: the first two and the last, as they are evenly apart. */
const cells = (k: Mark, on: 'x' | 'y'): Col[] => {
  const given = Math.floor((k.options as HeatmapOptions).columns);
  const columns = Number.isFinite(given) ? Math.max(1, given) : 1;
  const n = on === 'x' ? columns : Math.ceil(k.points / columns);
  const [from, to] = k.channels[on].map(c => c[0]!) as [number, number];
  const half = (to - from) / n / 2;
  return k.points ? [[from + half, from + half * (n > 1 ? 3 : 1), to - half]] : [];
};

/** Where the rows stand along an axis, in the app's own columns: those a mark works out are new each time it is made. */
const standing = (k: Mark, on: 'x' | 'y'): Col[] => {
  if (k.backdrop) return [];
  if (k.type === 'heatmap') return cells(k, on);
  if (isBar(k) || k.type === 'errorBars') {
    const o = k.options as Record<string, Col | undefined>;
    return [o[on], o[`${on}1`], o[`${on}2`]].filter(c => c !== undefined);
  }
  return on === 'x' ? (k.places ?? k.channels.x) : k.channels.y;
};

/** Apart from a build, which a title kept from one to the next would otherwise hold. */
const titled = (
  columns: readonly Col[],
  zone: string | false,
  locale: Options['locale'],
  unit: TimeAxis['unit'],
): Text => lazy(() => timeTitle(columns, zone, true, locale, unit));

const totals = new WeakMap<Mark, Float64Array>();
/** A row's total, from all of the mark's, added up on the first read of it: a mark's rows never change. */
const totalOf = (k: Mark, row: number) => {
  let made = totals.get(k);
  if (!made) {
    const sum = k.type === 'sankey' ? totalsOf : totalsUnder;
    totals.set(k, (made = sum(k.options as SankeyOptions & TreeColumns)));
  }
  return made[row]!;
};
/** A sum without the error that adding up fractions leaves. */
const summed = (v: number) => (Number.isInteger(v) ? v : +v.toPrecision(v < 1e12 ? 12 : 15));

/** The shortest number within `error` of v, such as 0.2 for 100.3 - 100.1, else v in `digits` digits. */
const shortest = (v: number, error: number, digits: number) => {
  if (Math.abs(v) <= error) return 0;
  for (let d = 1; d < digits; d++) {
    const short = +v.toPrecision(d);
    if (Math.abs(short - v) <= error) return short;
  }
  return +v.toPrecision(digits);
};

/** The name and the value of a row of a mark drawn without axes, where its options hold them. */
function partOf(k: Mark, row: number): [name?: string, value?: number] {
  const { type, options } = k;
  if (type === 'sankey') {
    const o = options as SankeyOptions;
    const link = row - o.nodes.length;
    const name = (ends: Col) => o.nodes[ends[link]!]!;
    return link < 0
      ? [o.nodes[row], summed(totalOf(k, row))]
      : [`${name(o.source)} → ${name(o.target)}`, worth(o.value[link]!)];
  }
  if (type === 'treemap' || type === 'sunburst') {
    const o = options as TreeColumns;
    const total = totalOf(k, row);
    return [o.nodes[row], total === o.value[row] ? total : summed(total)];
  }
  return [undefined, (options as { values?: Col }).values?.[row]];
}

/**
 * The tooltip's text where the app gives none: the axes' own words for what the pointer is over. Its mode is a function
 * of the marks and `kept` alone. A time axis's title is one of the times its own marks stand at, the zone, the locale and
 * the unit: it is made once for the same ones, and holds no others.
 */
export function defaultTip(
  o: Pick<Options, 'marks' | 'x' | 'y' | 'y2' | 'frame' | 'locale'>,
  /** The marks shown now, as the chart draws them. */
  shown: () => readonly Mark[],
  { memo, zoneMoves, local }: Pick<Context, 'memo' | 'zoneMoves' | 'local'>,
  /** Mode 'x' is the chart's now, which it keeps while a line or an area is left: another mode makes the chart again. */
  kept = false,
): Grouped {
  const { marks } = o;
  const on = (k: 'x' | 'y' | 'y2') => {
    const a = o[k];
    const zone = a?.format || (a && 'categories' in a) ? undefined : zoneOfAxis(a);
    if (zone === undefined) {
      memo(`title ${k}`, [], () => undefined);
      return lazy(() => textOf(a, o.locale));
    }
    if (zone === false) local?.();
    const { unit } = a as TimeAxis;
    const columns = marks
      .filter(m => k === 'x' || (m.yAxis === 'y2' && o.y2 ? 'y2' : 'y') === k)
      .flatMap(m => standing(m, k === 'x' ? 'x' : 'y'));
    // A short column, such as one a mark makes up, is compared by value.
    const key = columns.flatMap<unknown>(c => (c.length > 3 ? [c] : Array.from(c)));
    return memo(`title ${k}`, [zoneKey(zone, zoneMoves), String(o.locale), unit, ...key], () =>
      titled(columns, zone, o.locale, unit),
    );
  };
  const [x, y, y2] = [on('x'), on('y'), on('y2')];
  const lined = (m: Mark) => m.type === 'line' || m.type === 'area';
  if (marks.some(lined) && (kept || marks.every(m => lined(m) || m.backdrop || m.type === 'errorBars'))) {
    return {
      mode: 'x',
      title: x,
      value: (v, axis, _label, _group, _row, _paired, size) => (axis === 'y2' ? y2 : y)(v, size),
      snap: v => {
        let at = v;
        let gap = Infinity;
        for (const m of shown()) {
          if (!m.sampleAtX || m.label === undefined || !readable(m)) continue;
          const xs = xsOf(m);
          const near = xs[nearest(xs, v)];
          if (near !== undefined && Math.abs(near - v) < gap) [at, gap] = [near, Math.abs(near - v)];
        }
        return at;
      },
    };
  }
  const number = lazy(() => textOf(undefined, o.locale));
  const real = (k: 'x' | 'y' | 'y2', v: number) => o[k]?.from?.(v, o[k]) ?? v;
  return {
    mode: 'nearest',
    lying: () => {
      const bars = shown().filter(isBar);
      return bars.length > 0 && bars.every(down);
    },
    text: (label, atX, atY, row, _group, axis, hit) => {
      const { mark, value } = hit!;
      const [part, own] = row === undefined ? [] : partOf(mark, row);
      const held = value ?? own;
      const of = (name: string, v: string) => (name && v ? `${name}: ${v}` : name || v);
      // Without axes a hit is a place in the frame, which says nothing.
      if ((o.frame ?? 'axes') !== 'axes')
        return of(part ?? label, held === undefined ? '' : number(held)) || '–';
      const onY = axis === 'y2' ? y2 : y;
      const place = isBar(mark) ? mark.options.slot?.at[row!] : undefined;
      if (down(mark)) {
        const at = place === undefined ? atY : real(axis ?? 'y', place);
        return `${onY(at)} · ${of(label, x(value === undefined ? atX : real('x', value)))}`;
      }
      const at = x(place === undefined ? atX : real('x', place));
      const said = onY(atY);
      return mark.type === 'heatmap' && held !== undefined
        ? `${at} · ${said} · ${of(label, number(held))}`
        : `${at} · ${of(label, said)}`;
    },
  };
}
