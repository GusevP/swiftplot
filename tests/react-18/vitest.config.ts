import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

import base from '../../packages/react/vitest.config.js';

export default defineConfig({
  ...base,
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: { ...base.resolve, dedupe: ['react', 'react-dom'] },
  test: {
    ...base.test,
    dir: fileURLToPath(new URL('../../packages/react', import.meta.url)),
    // The types are checked by this project's typecheck script; at run time expectTypeOf checks nothing.
    exclude: [...(base.test?.exclude ?? []), 'test/types.test.tsx', 'test/wrappers.test.ts'],
    env: { VITE_PEER: '18.3.0' },
  },
});
