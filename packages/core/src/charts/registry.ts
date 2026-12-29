import type { geometries } from '../features/geometry.js';
import type { linked, relayed } from '../features/linked.js';
import type { loupeOf } from '../features/loupe.js';
import type { navigatorOf } from '../features/navigator.js';
import type { textAtEnds } from './xyNames.js';

/**
 * What the easy charts install once `import 'swiftplot/loupe'`, `import 'swiftplot/navigator'`,
 * `import 'swiftplot/text'`, `import 'swiftplot/geometry'` and `import 'swiftplot/sync'` set it, so that a chart
 * without them carries none of their code.
 */
export const registry: {
  loupe?: typeof loupeOf;
  navigator?: typeof navigatorOf;
  text?: typeof textAtEnds;
  geometry?: typeof geometries;
  linked?: { linked: typeof linked; relayed: typeof relayed };
} = {};

/** Tells that a prop was given without the import it needs. */
export const unregistered = (name: string, prop: string, entry: string, then: string) =>
  console.error(
    `${name}: ${prop} needs import 'swiftplot/${entry}' in the app (two copies of swiftplot also cause this); ${then}`,
  );
