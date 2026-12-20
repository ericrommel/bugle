import { defineConfig } from 'playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  globalSetup: './scripts/e2e-coverage-setup.mjs',
  globalTeardown: './scripts/e2e-coverage.mjs',
  use: {
    viewport: { width: 480, height: 800 },
  },
});
