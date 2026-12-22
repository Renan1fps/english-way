import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3001';

// Runs against the stack of docker-compose.e2e.yml (docs/operations.md). The web app is started
// here from its production build, unless one is already listening.
export default defineConfig({
  testDir: './e2e',
  // Journeys wait for the worker, which polls its queues.
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  webServer: {
    command: `npx next start --port ${new URL(baseURL).port}`,
    url: `${baseURL}/cadastro`,
    reuseExistingServer: !process.env.CI,
  },
  use: {
    baseURL,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'] } }],
});
