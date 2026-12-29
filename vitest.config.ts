import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/**/src/**/*.test.{ts,tsx}', 'apps/extension/src/**/*.test.ts', 'apps/web/src/**/*.test.ts', 'apps/android/test/**/*.test.ts', 'packages/**/scripts/**/*.test.ts'],
    environment: 'node',
    environmentMatchGlobs: [['packages/ui/**', 'jsdom']],
    setupFiles: ['./vitest.setup.ts'],
    // Error-path tests deliberately make the app log "PhoniX ..." lines (storage full, blocked localStorage); keep the output clean.
    onConsoleLog: (log, type) => !(type === 'stderr' && log.startsWith('PhoniX ')),
    coverage: { provider: 'v8', include: ['packages/*/src/**'], exclude: ['**/*.test.*', '**/index.ts'] },
  },
});
