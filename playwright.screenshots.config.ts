import { defineConfig, devices } from '@playwright/test';

const PORT = 8800;

/**
 * README screenshot capture, separate from the test suite. `bun run capture:screenshots`
 * builds the app, serves it with the mock provider and runs only the capture spec.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: 'capture-screenshots.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
  },
  projects: [
    {
      name: 'capture',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 950 } },
    },
  ],
  webServer: {
    command: `bun run build && NODE_ENV=production LLM_PROVIDER=mock PORT=${PORT} bun src/server/index.ts`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
