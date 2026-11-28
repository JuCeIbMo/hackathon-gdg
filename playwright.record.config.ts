import { defineConfig } from '@playwright/test';

// Grabación de la demo en clips: npx playwright test -c playwright.record.config.ts
export default defineConfig({
  testDir: './e2e-demo',
  timeout: 300_000,
  expect: { timeout: 30_000 },
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${process.env.E2E_PORT ?? '8081'}`,
    locale: 'es-BO',
    launchOptions: { slowMo: 250 },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
