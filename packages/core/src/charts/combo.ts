import { easyChart, given, type Shown } from './build.js';
import { counting } from '../scales/ticked.js';
import type { Build } from './controller.js';
import { keysOf, list, reader, type Field } from './fields.js';
import type { Source } from './source.js';
import type { Axes, Base, ComboProps, Entry, Layers, Noted, ScaledAxes, XTooltipProps } from './types.js';
import { xy } from './xy.js';
import { categorical, drawBars } from './xyBars.js';
import { checkPoints, drawLine, drawPoints } from './xyLines.js';

const NAME = 'comboChart';
const ROLES = ['lines', 'bars', 'y2Lines', 'y2Bars'] as const;
const LISTED = 'lines, bars, y2Lines and y2Bars';
const CURVES: readonly unknown[] = ['linear', 'step', 'smooth'];

type ComboFields<R> = { x?: Field<R> } & {
  [K in (typeof ROLES)[number]]?: Entry<Field<R>> | readonly Entry<Field<R>>[];
};
type ComboInput = Axes &
  ScaledAxes &
  Layers &
  Noted<unknown> &
  Omit<Base, 'tooltip'> & { tooltip?: boolean | XTooltipProps } & ComboFields<never> &
  Pick<
    ComboProps<undefined>,
    | 'stack'
    | 'group'
    | 'cumulative'
    | 'curve'
    | 'dash'
    | 'dashes'
    | 'dashFrom'
    | 'hit'
    | 'hoverColor'
    | 'join'
    | 'lineWidth'
    | 'maxBarWidth'
    | 'points'
    | 'radius'
  > & {
    data?: unknown;
  };

function check<R>(s: Source<R>, p: ComboFields<R>) {
  if (!s.length) return;
  const { fail, unlabel } = reader(s, NAME);
  if (s.shape)
    fail('a list of numbers or pairs has no fields to name', `rows or columns with fields for ${LISTED}`);
  const named = ROLES.flatMap(k => unlabel(list(p[k]), () => k).fields.map(f => [k, f] as const));
  if (!named.length) fail(`none of ${LISTED} is given`, 'at least one of them as a field of numbers');
  const seen = new Map<string, string>();
  for (const [role, f] of named) {
    if (typeof f !== 'string') continue;
    const other = seen.get(f);
    if (other === role) fail(`"${f}" is named twice in ${role}`, 'it once');
    if (other) fail(`"${f}" is named in both ${other} and ${role}`, 'it in one of them');
    seen.set(f, role);
  }
}

const drawn = /* @__PURE__ */ xy(NAME, 'combo', {
  categorical,
  checkPoints,
  draw: (i, r, c) => (c.barred(i) ? drawBars : drawLine)(i, r, c),
  drawPoints,
});

export const build: Build<Shown<ComboInput>> = (p, context) => {
  const { source: s, memo } = context;
  if (given(p, 'horizontal'))
    throw new Error(`${NAME}: horizontal does not apply, as a combo's bars stand upright`);
  if (p.curve != null && !CURVES.includes(p.curve))
    throw new Error(`${NAME}: curve takes 'linear', 'step' or 'smooth'`);
  if (s.length)
    for (const k of ['y', 'y2', 'series', 'errorBars'])
      if (given(p, k)) throw new Error(`${NAME}: use ${LISTED}, not ${k}`);
  memo('checked', [s, ...ROLES.flatMap(k => [k, ...keysOf(p[k])])], () => check(s, p));
  const roles = ROLES.flatMap(k => list(p[k]).map(() => k));
  return drawn(
    {
      ...p,
      y: [...list(p.lines), ...list(p.bars)],
      y2: [...list(p.y2Lines), ...list(p.y2Bars)],
      roles,
      barred: roles.map(k => k === 'bars' || k === 'y2Bars'),
      series: undefined,
      errorBars: undefined,
      fill: undefined,
    },
    context,
  );
};

export const comboChart = /* @__PURE__ */ easyChart('combo', build, counting);
