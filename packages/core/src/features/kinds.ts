import type { Feature, Internals } from '../types.js';

export type Kind =
  | 'a11y'
  | 'animate'
  | 'crosshair'
  | 'fonts'
  | 'hoverFocus'
  | 'loupe'
  | 'navigator'
  | 'notes'
  | 'tooltip';

const kinds = new WeakMap<Feature, readonly Kind[]>();
/** What each chart has of a kind: one listed by itself, one a preset brought, or `'none'` as asked. */
const charts = new WeakMap<Internals, Map<Kind, 'own' | 'preset' | 'none'>>();
const on = (chart: Internals) => {
  let had = charts.get(chart);
  if (!had) charts.set(chart, (had = new Map()));
  return had;
};
const NONE: ReturnType<Feature> = { destroy() {} };

/** The kinds of built-in feature this one installs; none for an app's own. */
export const kindsOf = (feature: Feature): readonly Kind[] => kinds.get(feature) ?? [];

function marked(kind: readonly Kind[], feature: Feature): Feature {
  kinds.set(feature, kind);
  return feature;
}

/** A feature of this kind, which a chart that has one from a preset does without. */
export const kinded = (kind: Kind, feature: Feature): Feature =>
  marked([kind], chart => {
    const had = on(chart);
    if (had.get(kind) === 'preset') return NONE;
    had.set(kind, 'own');
    return feature(chart);
  });

/** A feature of this kind, of which a chart takes one: a second throws. */
export const single = (kind: Kind, feature: Feature): Feature =>
  marked([kind], chart => {
    const had = on(chart);
    if (had.has(kind)) throw new Error(`${kind}: one per chart`);
    had.set(kind, 'own');
    return feature(chart);
  });

/** None of this kind: a preset after it brings none, and one listed by itself is installed. */
export const without = (kind: Kind): Feature =>
  marked([kind], chart => {
    const had = on(chart);
    if (!had.has(kind)) had.set(kind, 'none');
    return NONE;
  });

/** Several features as one, less those of a kind the chart already has. */
export const preset = (...features: Feature[]): Feature =>
  marked(features.flatMap(kindsOf), chart => {
    const had = on(chart);
    const made = features
      .filter(f => !kindsOf(f).some(k => had.has(k)))
      .map(f => {
        const own = f(chart);
        for (const k of kindsOf(f)) if (had.get(k) === 'own') had.set(k, 'preset');
        return own;
      });
    return {
      update() {
        for (const f of made) f.update?.();
      },
      letGo() {
        for (const f of made) f.letGo?.();
      },
      destroy() {
        for (const f of made) f.destroy();
      },
    };
  });
