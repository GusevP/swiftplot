import type { geometries } from '../features/geometry.js';
import type { loupeOf } from '../features/loupe.js';

/** What the easy charts install once `import 'swiftplot/loupe'` and `import 'swiftplot/geometry'` set it, so that a chart without them carries none of their code. */
export const registry: { loupe?: typeof loupeOf; geometry?: typeof geometries } = {};

/** Tells that a prop was given without the import it needs. */
export const unregistered = (name: string, prop: string, entry: string, then: string) =>
  console.error(
    `${name}: ${prop} needs import 'swiftplot/${entry}' in the app (two copies of swiftplot also cause this); ${then}`,
  );
