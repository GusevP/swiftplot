import { availableParallelism } from 'node:os';

import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Every file draws WebGL in the browser's one GPU process: with six at a time the heavy tests run past testTimeout.
    maxWorkers: Math.max(1, Math.min(4, availableParallelism() - 1)),
    // WebGL tests in another file can stall this page's frames, on CI for over five seconds, and resize observers wait for one.
    expect: { poll: { timeout: 15_000 } },
    testTimeout: 30_000,
    exclude: ['test/dom/**'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ contextOptions: { timezoneId: 'America/New_York' } }),
      instances: [{ browser: 'chromium' }],
    },
  },
});
