import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: ['apps/*/e2e/**/*.spec.ts'],
  use: { baseURL: 'http://localhost:4173' },
  webServer: { command: 'npm run build:web && npm run preview -w @phonix/web', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /extension/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testIgnore: /extension/ },
  ],
});
