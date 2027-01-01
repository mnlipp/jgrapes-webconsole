import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright test configuration for the aash-ajs-components library.
 *
 * A small static server (test/serve.mjs) serves the project root so the
 * test pages can import the bundled components (lib/) and AlpineJS from
 * node_modules via absolute paths.
 *
 * Two projects are defined so every spec also runs under Firefox:
 *   npx playwright test                 # chromium + firefox
 *   npx playwright test --project=firefox
 */
export default defineConfig({
  testDir: './test',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
  ],
  webServer: {
    command: 'node test/serve.mjs',
    port: 4173,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});