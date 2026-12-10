import { nearest } from '../marks/common.js';
import { readable, xsOf } from '../features/describe.js';
import type { Grouped } from '../features/tooltip.js';
import type { BandAxis } from '../scales/band.js';
import { zoneOfAxis, type TimeAxis } from '../scales/time.js';
import { numberText } from '../text.js';
import type { Axis, Col, Mark, Options } from '../types.js';
import { bandTitle, timeTitle } from './defaults.js';

type Text = (v: number) => string;

/** A value as the axis writes it at a tick; a date on an axis with no format as the easy charts title it. */
function textOf(a: Axis | undefined, columns: () => Col[], locale: Options['locale']): Text {
  if (a && 'categories' in a) return v => bandTitle((a as BandAxis).categories, v) ?? '';
  if (a?.format) return v => a.format!(v);
  const zone = zoneOfAxis(a);
  if (zone !== undefined) return timeTitle(columns(), zone, false, locale, (a as TimeAxis).unit);
  const number = numberText(locale);
  // A value back from a logarithm, or summed into a stack, is off by a few ulps.
  return v => number(+v.toPrecision(12));
}

/** textOf() made on its first call, as it reads the columns of a time axis. */
const lazy = (make: () => Text): Text => {
  let made: Text | undefined;
  return v => (made ??= make())(v);
};

const lies = (k: Mark) => k.type === 'bar' && !!(k.options as { horizontal?: boolean }).horizontal;

/** The tooltip's text where the app gives none: the axes' own words for what the pointer is over. */
export function defaultTip(o: Pick<Options, 'marks' | 'x' | 'y' | 'y2' | 'frame' | 'locale'>): Grouped {
  const { marks } = o;
  const on = (k: 'x' | 'y' | 'y2') =>
    lazy(() =>
      textOf(
        o[k],
        () => marks.flatMap(m => (m.backdrop ? [] : k === 'x' ? (m.places ?? m.channels.x) : m.channels.y)),
        o.locale,
      ),
    );
  const [x, y, y2] = [on('x'), on('y'), on('y2')];
  const has = (...types: string[]) => marks.some(m => types.includes(m.type));
  if (has('line', 'area') && !has('bar', 'dots')) {
    let rows: Set<Col> | undefined;
    return {
      mode: 'x',
      title: x,
      value: (v, axis) => (axis === 'y2' ? y2 : y)(v),
      snap: v => {
        rows ??= new Set(
          marks.filter(m => m.sampleAtX && m.label !== undefined && readable(m)).map(m => xsOf(m)),
        );
        let at = v;
        let gap = Infinity;
        for (const xs of rows) {
          const near = xs[nearest(xs, v)];
          if (near !== undefined && Math.abs(near - v) < gap) [at, gap] = [near, Math.abs(near - v)];
        }
        return at;
      },
    };
  }
  const number = lazy(() => textOf(undefined, () => [], o.locale));
  const lying = marks.some(lies);
  return {
    mode: 'nearest',
    lying: () => lying,
    text: (label, atX, atY, row, _group, axis, hit) => {
      const { mark, value } = hit!;
      const { values, nodes } = mark.options as { values?: Col; nodes?: string[] };
      const held = row === undefined ? undefined : (value ?? values?.[row]);
      const of = (name: string, v: string) => (name && v ? `${name}: ${v}` : name || v);
      // Without axes a hit is a place in the frame, which says nothing.
      if ((o.frame ?? 'axes') !== 'axes')
        return of(label || (nodes?.[row ?? -1] ?? ''), held === undefined ? '' : number(held)) || '–';
      if (lying && mark.type === 'bar') return `${y(hit!.y)} · ${of(label, x(value ?? atX))}`;
      const shown = (axis === 'y2' ? y2 : y)(atY);
      return mark.type === 'heatmap' && held !== undefined
        ? `${x(atX)} · ${shown} · ${of(label, number(held))}`
        : `${x(atX)} · ${of(label, shown)}`;
    },
  };
}
