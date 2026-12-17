import { checkFace as checkProps, faceOf, PX, sizeOf, weightOf, type Font } from '../text.js';
import type { Feature, FontKey, FontRole, Fonts, Internals } from '../types.js';
import { single } from './kinds.js';

/** A font's weight, size and style. */
export type FontFace = {
  /** A weight from 1 to 1000, `'normal'` (400) or `'bold'` (700). */
  weight?: number | 'normal' | 'bold';
  /** A size in CSS px. */
  size?: number;
  /** Upright or italic. */
  style?: 'normal' | 'italic';
};
/** The chart-wide font, and each kind of text's own, which wins over it. */
export type FontOptions = FontFace & { [K in FontRole]?: FontFace };
export type FontsFeature = Feature & {
  /** Takes these options in place of the ones given, checked as `fonts()` checks them, and lays out again if a font changed. */
  set(options: FontOptions): void;
};

type Resolved = { weight: number; size: number; style: string };

const ROLES: readonly FontRole[] = ['tick', 'axisTitle', 'dataLabel', 'legend', 'annotation'];
const PROPS = ['weight', 'size', 'style'];
const VARIABLE: Record<Exclude<FontKey, 'centerSize'>, string> = {
  tick: 'tick-',
  axisTitle: 'axis-title-',
  dataLabel: 'data-label-',
  legend: 'legend-',
  annotation: 'annotation-',
  center: 'pie-center-',
};

function checkFace(face: Record<string, unknown>, at: string) {
  for (const k of Object.keys(face))
    if (!PROPS.includes(k) && (at || !ROLES.includes(k as FontRole)))
      throw new Error(`fonts: ${at}${k} is not an option`);
  checkProps(face, `fonts: ${at}`);
}

export function check(options: FontOptions) {
  checkFace(options ?? {}, '');
  for (const role of ROLES) {
    const face = options?.[role];
    if (face === undefined) continue;
    if (!face || typeof face !== 'object' || Array.isArray(face))
      throw new Error(`fonts: ${role} takes an object of weight, size and style`);
    checkFace(face, `${role}.`);
  }
}

const overs = new WeakMap<Internals, FontOptions | undefined>();
const retypes = new WeakMap<Internals, () => void>();
/** Lays a door's `font` over the options of this chart's fonts(), for it alone, or takes it off with none. */
export const layFont = (chart: Internals, options: FontOptions | undefined) => {
  overs.set(chart, options);
  retypes.get(chart)?.();
};

const warned = new Set<string>();
/** A font variable's value as the option of the same name takes it, or undefined, with a warning once, when it is not one. */
function variable(style: CSSStyleDeclaration, key: keyof typeof VARIABLE | '', prop: string) {
  const name = `--swiftplot-${key && VARIABLE[key]}font-${prop}`;
  const token = style.getPropertyValue(name).trim();
  if (!token) return undefined;
  const value =
    prop === 'weight'
      ? weightOf(/^\d+(\.\d+)?$/.test(token) ? Number(token) : token)
      : prop === 'size'
        ? sizeOf(PX.test(token) ? parseFloat(token) : NaN)
        : token === 'normal' || token === 'italic'
          ? token
          : undefined;
  if (value === undefined && !warned.has(name + token)) {
    warned.add(name + token);
    console.warn(`swiftplot: ${name} "${token}" is not a ${prop} the font option takes; it is ignored`);
  }
  return value;
}

/**
 * Gives each kind of text a font of its own, by option and by CSS variable, measured in that font: a role's option,
 * then `--swiftplot-{role}-font-{weight,size,style}`, then the chart-wide option, then `--swiftplot-font-{prop}`,
 * then 12 px at 400, normal. The variables are read where the chart reads its theme, at the start and on
 * `update({ theme })`. A chart takes one.
 */
export function fonts(options: FontOptions = {}): FontsFeature {
  check(options);
  let own = options;
  const live = new Set<() => void>();
  const retype = () => {
    for (const typeset of live) typeset();
  };
  const feature = single('fonts', (chart: Internals) => {
    let key: string | undefined;
    let was: Font | undefined;
    const set = (style: CSSStyleDeclaration, given: Font): Fonts | undefined => {
      const current = overs.get(chart) ?? own;
      const pick = (
        face: FontFace | undefined,
        k: keyof typeof VARIABLE | '',
        under: Resolved,
      ): Resolved => ({
        weight:
          weightOf(face?.weight) ?? (variable(style, k, 'weight') as number | undefined) ?? under.weight,
        size:
          face?.size ?? (k ? (variable(style, k, 'size') as number | undefined) : undefined) ?? under.size,
        style: face?.style ?? (variable(style, k, 'style') as string | undefined) ?? under.style,
      });
      const base = pick(current, '', { weight: 400, size: given.size, style: 'normal' });
      const resolved = { font: base } as Record<keyof typeof VARIABLE | 'font', Resolved>;
      for (const k of ROLES) resolved[k] = pick(current?.[k], k, base);
      // The centre's own size is its value's, where without one a captioned value is half as large again as the base.
      const sized = variable(style, 'center', 'size') as number | undefined;
      resolved.center = pick({ size: sized ?? base.size }, 'center', base);
      const next = JSON.stringify([resolved, sized]);
      if (next === key && given === was) return undefined;
      [key, was] = [next, given];
      chart.root.style.fontWeight = String(base.weight);
      chart.root.style.fontStyle = base.style;
      const toFont = ({ weight, size, style: s }: Resolved) => {
        const face = faceOf(weight, s);
        return face || size !== given.size ? given.in(given.family, size, face, !!face) : given;
      };
      const out: Fonts = { font: toFont(base) };
      for (const k of [...ROLES, 'center' as const])
        if (JSON.stringify(resolved[k]) !== JSON.stringify(base)) out[k] = toFont(resolved[k]);
      // Exact numbers keep it apart from the base font, which the centre tells "no size of its own" by.
      if (sized !== undefined) out.centerSize = given.in(given.family, sized, '', true);
      return out;
    };
    const typeset = () => chart.typeset(set);
    typeset();
    live.add(typeset);
    retypes.set(chart, typeset);
    return {
      destroy() {
        live.delete(typeset);
        retypes.delete(chart);
      },
    };
  });
  return Object.assign(feature, {
    set(options: FontOptions) {
      check(options);
      own = options;
      retype();
    },
  });
}
