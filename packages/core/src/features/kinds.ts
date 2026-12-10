import type { Feature, Internals } from '../types.js';

export type Kind = 'crosshair' | 'hoverFocus' | 'tooltip';

const kinds = new WeakMap<Feature, readonly Kind[]>();
/** What each chart has of a kind, and whether a preset brought it. */
const charts = new WeakMap<Internals, Map<Kind, 'own' | 'preset'>>();
const on = (chart: Internals) => {
  let had = charts.get(chart);
  if (!had) charts.set(chart, (had = new Map()));
  return had;
};
const NONE: ReturnType<Feature> = { destroy() {} };

/** The kinds of built-in feature this one installs; none for an app's own. */
export const kindsOf = (feature: Feature): readonly Kind[] => kinds.get(feature) ?? [];

/** Marks a feature with its kind. One that brings nothing to a chart leaves the kind to another there. */
export function marked(kind: readonly Kind[], feature: Feature): Feature {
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

/** Several features as one, less those of a kind the chart already has. */
export const preset = (...features: Feature[]): Feature =>
  marked(features.flatMap(kindsOf), chart => {
    const had = on(chart);
    const made = features
      .filter(f => !kindsOf(f).some(k => had.has(k)))
      .map(f => {
        const own = f(chart);
        for (const k of kindsOf(f)) if (had.has(k)) had.set(k, 'preset');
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
