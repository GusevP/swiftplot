import { arranger } from '../arrange.js';
import { area } from '../marks/area.js';
import { stackKey, upTo, widthOf } from '../marks/common.js';
import { dashed } from '../marks/dashed.js';
import { checkShape, dots } from '../marks/dots.js';
import { lastAt } from '../marks/lastDot.js';
import { line } from '../marks/line.js';
import { monotoneX } from '../marks/monotoneX.js';
import { nearestOnLine } from '../marks/nearestOnLine.js';
import { quiet } from '../marks/noHit.js';
import { blended, gradient } from '../paint.js';
import { stack } from '../transforms.js';
import type { Col, DotShape, Mark } from '../types.js';
import { calendar } from '../zone.js';
import { defined, easyChart } from './build.js';
import { DAY } from '../timeTitle.js';
import { asChart } from './defaults.js';
import { list, type Series } from './fields.js';
import type { Build } from './controller.js';
import { needs } from './registry.js';
import type { EndText, LineProps } from './types.js';
import { xy } from './xy.js';
import {
  columns,
  LAST_RADIUS,
  LINE_WIDTH,
  PREVIOUS,
  type Drawing,
  type Parts,
  type Placed,
  type Points,
} from './xyShared.js';

const ONE_AREA = /* @__PURE__ */ gradient(0.5, 0.12);
const OVERLAPPING = /* @__PURE__ */ gradient(0.35, 0.35);

const along = (i: number, r: Placed, { labelOf, colors, curve, join }: Drawing) => ({
  key: `series:${r.name}`,
  label: labelOf(r, i),
  group: r.name,
  x: r.x,
  y: r.y,
  color: colors[i]!,
  curve: curve === 'smooth' ? monotoneX : curve,
  join,
  ...(r.yAxis && { yAxis: r.yAxis }),
});

/** In the options too, which decide whether an update keeps the mark it replaces. */
const withOwn = (m: Mark, own: Partial<Mark>): Mark =>
  Object.keys(own).length ? { ...m, ...own, options: { ...m.options, ...own } } : m;

const swatched = ({ points, dashes }: Drawing, i: number) =>
  points && points.shape !== 'circle' && !dashes[i] && { swatch: { shape: points.shape } };

export function drawLine(i: number, r: Placed, drawing: Drawing): Mark {
  const { name, fill, shade, lineWidth, dashes, dashFrom, compared, prior, hits, fade, answering } = drawing;
  const dash = dashes[i];
  const fromX = prior && i === 1 ? undefined : dashFrom;
  const drawn = asChart(name, () => {
    const made = line(
      defined({
        ...along(i, r, drawing),
        fill: shade,
        dash: dash != null || fromX !== undefined ? dashed(dash ?? undefined, { fromX }) : undefined,
        hit: hits[i] ? nearestOnLine : undefined,
        alpha: fade(i),
        width: lineWidth,
        ...(lineWidth === 0 && { stroke: 'transparent' }),
      }),
    );
    // Keyed by the fill as a prop, not the paint made of it: an update keeps the mark as it did on 0.12.
    return answering(i, { ...made, options: defined({ ...made.options, fill, dash, dashFrom: fromX }) });
  });
  return withOwn(drawn, { ...(compared && { atRows: true as const }), ...swatched(drawing, i) });
}

function drawArea(i: number, r: Placed, drawing: Drawing): Mark {
  const { assigned, stacked, colors, cut, answering } = drawing;
  const several = assigned.ys.length >= 2;
  const drawn = answering(
    i,
    area(
      defined({
        ...along(i, r, drawing),
        ...(stacked
          ? { stack: 'stack', alpha: assigned.y2 && several ? 0.5 : undefined }
          : { fill: several ? OVERLAPPING : ONE_AREA, stroke: colors[i]!, strokeWidth: LINE_WIDTH }),
      }),
    ),
  );
  return withOwn(drawn, {
    ...swatched(drawing, i),
    // Here, not in area(): an explicit area() keeps the clip it had on 0.18.
    ...(!stacked && !cut && { overhang: LINE_WIDTH / 2 }),
  });
}

type Decor = {
  key: string;
  group: string;
  color: string;
  yAxis?: 'y2';
  alpha?: number;
  x: Col;
  y: Col;
  r: number;
  shape?: DotShape;
  at?: number;
  valued?: Col;
};

/** Dots on a series' rows with a value, or on row `at` alone, at `tops` where a stack lifts them; they answer no pointer. */
const decor = (o: Decor, tops = o.y): Mark => {
  const { at, r, ...series } = o;
  const { gl, inputs, ...m } = dots(
    at === undefined
      ? {
          ...series,
          y: tops,
          r: Float64Array.from(o.y, (v, k) =>
            Number.isFinite(v) && (!o.valued || Number.isFinite(o.valued[k])) ? r : 0,
          ),
        }
      : { ...series, x: [o.x[at]!], y: [tops[at]!], r: [r] },
  );
  return {
    ...quiet(gl && at === undefined ? { ...m, gl } : m),
    options: o,
    ...(at === undefined && r > 0 && { marker: inputs!.columns }),
  };
};

/** Decor on a series; on stacked areas at the top of its layer, laid with the shown ones. */
const decorOn = (o: Decor, stacked: boolean): Mark =>
  stacked
    ? {
        ...decor(o),
        arrange: {
          key: `${o.key.split(':')[0]}:${stackKey('area', { yAxis: o.yAxis, stack: 'stack' })}`,
          lay: members => {
            const own = members.map(k => k.options as Decor);
            return stack(own.map(k => k.y)).map(({ y2 }, j) => decor(own[j]!, y2));
          },
          arranger,
        },
      }
    : decor(o);

export function checkPoints(name: string, points: LineProps<undefined>['points']): Points | undefined {
  if (points == null || points === false) return undefined;
  return asChart(name, () => {
    const on: unknown = points;
    if (on !== true && (typeof on !== 'object' || Array.isArray(on)))
      throw new Error('points takes true, false or { r, shape }');
    const { r = 3, shape = 'circle' } = typeof points === 'object' ? points : {};
    checkShape(shape, 'points.shape');
    return { r: widthOf('points.r', r), shape };
  });
}

export function drawPoints(i: number, r: Placed, drawing: Drawing): Mark {
  const { combo, stacked, cumulative, placed, colors, points, fade } = drawing;
  const layered = stacked && !combo;
  return decorOn(
    defined({
      key: `points:${layered ? 'stack:' : ''}${r.name}`,
      group: r.name,
      color: colors[i]!,
      yAxis: r.yAxis,
      alpha: fade(i),
      x: r.x,
      y: r.y,
      r: points!.r,
      shape: points!.shape,
      valued: cumulative ? placed[i]!.y : undefined,
    }),
    layered,
  );
}

/** A dot on each series' last point with a value. */
const lastDots = (ys: Series[], colors: string[], stacked: boolean): Mark[] =>
  ys.flatMap((r, i) => {
    const at = lastAt(r.y);
    if (at < 0) return [];
    const o: Decor = defined({
      key: `last:${stacked ? 'stack:' : ''}${r.name}`,
      group: r.name,
      color: colors[i]!,
      yAxis: r.yAxis,
      x: r.x,
      y: r.y,
      r: LAST_RADIUS,
      at,
    });
    return [decorOn(o, stacked)];
  });

const dotted = { checkPoints, drawPoints, lastDots };

/**
 * The rows of the newest `days` and those of the `days` before them moved forward by `days` onto them, sorted again
 * by where they land, with their own dates in `from`. A day is a fixed 24 hours where every row is whole days from
 * the first, else a calendar day in the zone. No earlier series where no row lands in the window.
 */
function compared(s: Series, days: number, zone: string | false): { ys: Series[]; from?: Float64Array } {
  const { x } = s;
  const first = x[0]!;
  const daily = Array.prototype.every.call(x, (v: number) => (v - first) % DAY === 0);
  const clock = calendar(zone);
  const shift = (v: number) => {
    if (daily) return v + days * DAY;
    const f = clock.fields(v);
    f[2]! += days;
    return clock.instant(f);
  };
  const newest = x[x.length - 1]!;
  // Both periods go by wall time: a bound taken as an instant moves with a skipped or repeated hour.
  const wall = (v: number) => (daily ? v : v + clock.offset(v));
  const end = wall(newest) - days * DAY;
  const now: number[] = [];
  const kept: number[] = [];
  const at: number[] = [];
  for (let i = upTo(x, newest - 2 * days * DAY - 2 * DAY); i < x.length; i++) {
    const w = wall(x[i]!);
    if (w > end) now.push(i);
    else if (w > end - days * DAY) {
      const v = shift(x[i]!);
      // The spring gap can move a shifted time past the newest row, out of the current window.
      if (v <= newest) {
        kept.push(i);
        at.push(v);
      }
    }
  }
  if (now.length === x.length) return { ys: [s] };
  const order = kept.map((_, j) => j).sort((a, b) => at[a]! - at[b]! || a - b);
  const pick = (c: Col) => Float64Array.from(order, j => c[kept[j]!]!);
  const nowOf = (c: Col) => Float64Array.from(now, i => c[i]!);
  const current: Series = { ...s, x: nowOf(x), rows: nowOf(s.rows), ...columns(s, nowOf) };
  if (!kept.length) return { ys: [current] };
  return {
    ys: [
      current,
      { name: PREVIOUS, x: Float64Array.from(order, j => at[j]!), rows: pick(s.rows), ...columns(s, pick) },
    ],
    from: pick(x),
  };
}

const checkCompare: Parts['checkCompare'] = (name, p, days) => {
  if (!(typeof days === 'number' && Number.isInteger(days) && days > 0))
    throw new Error(`${name}: compare.days takes a whole number of days above 0, not ${String(days)}`);
  const off =
    p.series !== undefined
      ? 'series'
      : p.stack
        ? 'stack'
        : list(p.y2).length
          ? 'y2'
          : p.cumulative
            ? 'cumulative'
            : undefined;
  if (off) throw new Error(`${name}: compare does not apply with ${off}. Leave out compare or ${off}.`);
  return days;
};

const checkCompared: Parts['checkCompared'] = (name, { x, ys }) => {
  if (x.kind !== 'time')
    throw new Error(`${name}: compare needs dates on x, as it moves the earlier rows forward by days`);
  if (ys.length > 1 || ys[0]?.name === PREVIOUS)
    throw new Error(
      `${name}: compare takes one y, not named ${PREVIOUS}, the id of the earlier series. Pass one other field.`,
    );
};

const shadeOf: Parts['shadeOf'] = fill => (fill === true ? gradient(0.18, 0) : blended(fill || undefined));

export const lineParts: Parts = {
  checkCompare,
  checkCompared,
  compared,
  draw: drawLine,
  shadeOf,
  ...dotted,
};
export const areaParts: Parts = { draw: drawArea, ...dotted };

/** Refuses a `text` given without its import, which writes it and checks all but its type. */
const withText =
  <P extends { text?: unknown }>(name: string, build: Build<P>): Build<P> =>
  (p, context) => {
    const { text } = p;
    if (text != null && !['boolean', 'string', 'object'].includes(typeof text))
      throw new TypeError(
        `${name}: text takes true, false, 'name', 'value', a list of them or { show, format }`,
      );
    const b = build(p, context);
    if (text != null && text !== false && (text as EndText).show !== false) needs(name, 'text', 'text');
    return b;
  };

export const lineChart = /* @__PURE__ */ easyChart(
  'line',
  /* @__PURE__ */ withText('lineChart', /* @__PURE__ */ xy('lineChart', 'line', lineParts)),
);
export const areaChart = /* @__PURE__ */ easyChart(
  'area',
  /* @__PURE__ */ withText('areaChart', /* @__PURE__ */ xy('areaChart', 'area', areaParts)),
);
