import type { geometries } from '../features/geometry.js';
import type { linked, relayed } from '../features/linked.js';
import type { loupeOf } from '../features/loupe.js';
import type { navigatorOf } from '../features/navigator.js';
import type { notesOn, notesOver } from './noted.js';
import type { textAtEnds } from './xyNames.js';

/**
 * What the easy charts install once `import 'swiftplot/loupe'`, `import 'swiftplot/navigator'`,
 * `import 'swiftplot/notes'`, `import 'swiftplot/text'`, `import 'swiftplot/geometry'` and `import 'swiftplot/sync'` set
 * it, so that a chart without them carries none of their code.
 */
export const registry: {
  loupe?: typeof loupeOf;
  navigator?: typeof navigatorOf;
  notes?: typeof notesOn;
  notesOver?: typeof notesOver;
  text?: typeof textAtEnds;
  geometry?: typeof geometries;
  linked?: { linked: typeof linked; relayed: typeof relayed };
} = {};

/** Refuses a prop given without the import that registers `feature`. */
export const needs = (
  name: string,
  prop: string,
  feature: keyof typeof registry,
  entry: string = feature,
) => {
  if (!registry[feature])
    throw new Error(
      `${name}: ${prop} needs import 'swiftplot/${entry}' in the app (two copies of swiftplot also cause this)`,
    );
};
