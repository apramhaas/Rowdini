import { defineConfig } from 'vitest/config';

/** Tests of the built page in real browsers. `npm run test:browser` builds it first. */
export default defineConfig({
  test: {
    include: ['tests/browser/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    // Browsers share one clipboard.
    fileParallelism: false,
  },
});
