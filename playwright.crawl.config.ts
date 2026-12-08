import { defineConfig, devices } from '@playwright/test';

// The robot that plays every level (npm run crawl): tests/crawl/crawl.spec.ts. It never fails a test;
// it writes what looks wrong to reports/crawl/, merged into reports/jeu.html at the end.
// CRAWL_ONLY=<regex> plays only the matching levels (sounds-04, write-1, count-, game-corail…).
const PORT = Number(process.env.E2E_PORT ?? 5199);

export default defineConfig({
  testDir: 'tests/crawl',
  fullyParallel: true,
  workers: process.env.CRAWL_WORKERS ? Number(process.env.CRAWL_WORKERS) : 4,
  reporter: 'list',
  timeout: 200_000,
  globalTeardown: './tests/crawl/report.ts',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    hasTouch: true,
    locale: 'fr-FR',
    ...devices['Desktop Chrome'],
    viewport: { width: 390, height: 740 },
  },
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
});
