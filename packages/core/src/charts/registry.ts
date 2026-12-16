import type { loupeOf } from '../features/loupe.js';

/** The loupe the easy charts install, set by `import 'swiftplot/loupe'` so that a chart without one carries none of its code. */
export const registry: { loupe?: typeof loupeOf } = {};
