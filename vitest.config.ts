import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/**/src/**/*.test.{ts,tsx}', 'apps/extension/src/**/*.test.ts', 'apps/android/test/**/*.test.ts', 'packages/**/scripts/**/*.test.ts'],
    environment: 'node',
    environmentMatchGlobs: [['packages/ui/**', 'jsdom']],
    setupFiles: ['./vitest.setup.ts'],
    coverage: { provider: 'v8', include: ['packages/*/src/**'], exclude: ['**/*.test.*', '**/index.ts'] },
  },
});
