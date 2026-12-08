import { defineConfig, devices } from '@playwright/test';

// E2E_PORT: run several copies of the repo side by side (each its own dev server)
const PORT = Number(process.env.E2E_PORT ?? 5199);

// End-to-end tests (npm run e2e): the dev server with the test hooks (?mute, #play=…), in Chromium.
// First time on a computer: npx playwright install chromium
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    hasTouch: true,
    locale: 'fr-FR',
  },
  projects: [
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 740 }, hasTouch: true } },
    // the level crawl already checks every window size; the flows run again sideways and on a tablet
    { name: 'phone-landscape', testIgnore: /levels/, use: { ...devices['Desktop Chrome'], viewport: { width: 800, height: 360 }, hasTouch: true } },
    { name: 'tablet', testIgnore: /levels/, use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 950 }, hasTouch: true } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
