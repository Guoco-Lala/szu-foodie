import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e-m02',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:5178',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: 'retain-on-failure',
  },
  reporter: [['list']],
  webServer: [
    {
      command: 'npm run dev:m02-test-api',
      url: 'http://127.0.0.1:3008/api/v1/health',
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -- --port 5178 --strictPort',
      env: { API_PORT: '3008' },
      url: 'http://127.0.0.1:5178',
      reuseExistingServer: false,
    },
  ],
})
