import { defineConfig } from '@playwright/test';

// Extension e2e needs a display: extensions only load in headed Chromium (headless: false).
// No webServer: the extension is loaded from apps/extension/dist and runs on chrome-extension:// URLs.
export default defineConfig({
  testDir: '.',
  testMatch: ['apps/extension/e2e/**/*.spec.ts'],
  projects: [{ name: 'extension', use: { headless: false } }],
});
