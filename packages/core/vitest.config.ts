import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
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
