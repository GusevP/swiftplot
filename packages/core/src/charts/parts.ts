import { arcs, checkCenter, sliceEnds } from '../marks/arcs.js';
import { firstShares, funnel } from '../marks/funnel.js';
import { widthOf } from '../marks/common.js';
import { radialBars } from '../marks/radialBars.js';
import { blended } from '../paint.js';
import { partNames } from '../features/partNames.js';
import type { Grouped } from '../features/tooltip.js';
import { percent } from '../text.js';
import type { Col, Mark, Options } from '../types.js';
import {
  defined,
  easyChart,
  featuresOf,
  given,
  install,
  noAxes,
  sizeOf,
  AXISLESS,
  unfocused,
} from './build.js';
import type { Build } from './controller.js';
import { colorsFor, namesOf, numbersIn } from './defaults.js';
import { reader, rowColors, type Field } from './fields.js';
import type { Source } from './source.js';
import type { Base, FunnelProps, PieProps, RadialBarProps } from './types.js';

type PartFields<R> = { label?: Field<R>; value?: Field<R>; color?: Field<R> };
type PartInput = Base & PartFields<never> & { data?: unknown };
type Picked = {
  label: string;
  name: string;
  values: Col;
  labels?: string[];
  /** Each part's own colour, where it has one. */
  tints?: (string | undefined)[];
};
type Part = { key: string; label: string; values: Col; labels?: string[]; colors: string[] };

function pick<R>(
  s: Source<R>,
  p: PartFields<R>,
  name: string,
  locale: PartInput['locale'],
): Picked | undefined {
  const reading = reader(s, name);
  const { kinds, check, sole, read, numeric } = reading;
  if (!s.length) return undefined;
  const given: PartFields<R> =
    s.shape === 'numbers' ? { value: 'value' } : s.shape === 'pairs' ? { label: 'x', value: 'y' } : p;
  const pool = check(
    [
      ['label', given.label],
      ['value', given.value],
      ['color', given.color],
    ],
    ['value'],
  );
  const tint = given.color === undefined ? undefined : rowColors(reading, given.color);
  const label = given.label ?? pool.find(f => kinds.get(f) === 'text');
  const value = sole('value', given.value, pool);
  const { values } = numeric(value, 'value');
  const named = label === undefined ? undefined : read(label, 'the accessor label', 'label');
  const nameOf = named && namesOf(named.kind, named.categories, [named.values], true, locale);
  return {
    label: typeof value === 'string' ? value : 'value',
    name: typeof label === 'string' ? label : 'name',
    values,
    ...(named && { labels: Array.from(named.values, v => (Number.isFinite(v) ? nameOf!(v) : '')) }),
    ...(tint && { tints: Array.from(values, (_, i) => tint(i)) }),
  };
}

function reject(p: PartInput, name: string) {
  if (given(p, 'x') || given(p, 'y')) throw new Error(`${name}: use label and value, not x and y`);
  noAxes(p, name);
}

function parts<P>(
  kind: string,
  frame: Options['frame'],
  draw: (part: Part, props: P) => Mark,
  share?: (values: Col) => (row: number) => number,
): Build<PartInput & P> {
  const name = `${kind}Chart`;
  return (p, { source: s, theme, palette, memo }) => {
    if (s.length) reject(p, name);
    const picked = memo('fields', [s, p.label, p.value, p.color, String(p.locale)], () =>
      pick(s, p, name, p.locale),
    );
    const colors = colorsFor(theme, p.colors, picked?.labels ?? picked?.values.length ?? 0, palette).map(
      (c, i) => picked?.tints?.[i] ?? c,
    );
    const features = featuresOf({ ...p, ...AXISLESS }, picked?.labels?.length ?? 0);
    const yields = p.legend === undefined;
    const shown = picked && {
      ...picked,
      number: numbersIn(p.locale),
      percent: percent(p.locale),
      share: share?.(picked.values),
    };
    const ref = memo<{ current?: typeof shown; yields?: boolean }>('tooltip', [], () => ({}));
    const adopt = () => void Object.assign(ref, { current: shown, yields });
    const text: Grouped = {
      mode: 'nearest',
      text: (label, _x, _y, row) => {
        const { label: own, values, number } = ref.current!;
        return `${label || own}: ${number(values[row!]!)}`;
      },
      cells: (label, _x, _y, row) => {
        const { label: own, name, values, number, percent: of, share } = ref.current!;
        return [
          { header: name, value: label || own },
          { header: own, value: number(values[row!]!) },
          ...(share ? [{ header: 'share', value: of(share(row!)) }] : []),
        ];
      },
    };
    return {
      options: {
        ...sizeOf(p),
        theme,
        frame,
        marks: picked
          ? [
              draw(
                defined({
                  key: kind,
                  label: picked.label,
                  values: picked.values,
                  labels: picked.labels,
                  colors,
                }),
                p,
              ),
            ]
          : [],
      },
      features,
      // A legend given or left out is laid out again and makes no new chart.
      texts: yields,
      text,
      rowOf: (_, row) => row,
      unfocused: unfocused(name),
      adopt,
      use: () => {
        adopt();
        return install(
          { ...features, yields: true, several: false },
          text,
          undefined,
          undefined,
          features.legend ? partNames(() => !!ref.yields) : undefined,
        );
      },
    };
  };
}

const shown = (text: boolean | 'outside' | undefined) => (text === false ? undefined : true);

const pieParts = /* @__PURE__ */ parts(
  'pie',
  'polar',
  (part, p: Pick<PieProps<undefined>, 'inner' | 'text' | 'sweep' | 'center' | 'stroke' | 'strokeWidth'>) =>
    arcs(
      defined({
        ...part,
        inner: p.inner,
        text: shown(p.text),
        outside: p.text === 'outside' || undefined,
        sweep: p.sweep,
        center: p.center,
        stroke: p.stroke,
        strokeWidth: p.strokeWidth,
      }),
    ),
  values => {
    let ends: Float64Array | undefined;
    return row => (ends ??= sliceEnds(values))[row]! - (ends[row - 1] ?? 0);
  },
);
export const pieBuild: typeof pieParts = (p, c) => {
  widthOf('strokeWidth', p.strokeWidth);
  if (!c.source.length && typeof p.center !== 'function') checkCenter(p.center);
  if (typeof p.text === 'string' && p.text !== 'outside')
    throw new Error(
      `pieChart: text takes true, false or 'outside', not "${String(p.text)}". Pass one of those.`,
    );
  return pieParts(p, c);
};
export const funnelBuild = /* @__PURE__ */ parts(
  'funnel',
  'blank',
  (part, p: Pick<FunnelProps<undefined>, 'text' | 'fill'>) =>
    funnel(defined({ ...part, text: shown(p.text), fill: blended(p.fill) })),
  firstShares,
);
export const radialBarBuild = /* @__PURE__ */ parts(
  'radialBar',
  'polar',
  (part, p: Pick<RadialBarProps<undefined>, 'max' | 'sweep' | 'inner'>) =>
    radialBars(defined({ ...part, max: p.max, sweep: p.sweep, inner: p.inner })),
);
export const pieChart = /* @__PURE__ */ easyChart('pie', pieBuild);
export const funnelChart = /* @__PURE__ */ easyChart('funnel', funnelBuild);
export const radialBarChart = /* @__PURE__ */ easyChart('radialBar', radialBarBuild);
