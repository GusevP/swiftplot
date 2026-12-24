import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // A WebGL test in another file stalls this page's frames, for ten seconds on CI, and resize observers wait for a frame.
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
