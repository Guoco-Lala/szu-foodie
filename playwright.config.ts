import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4310',
    trace: 'retain-on-failure',
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: [
    {
      command: 'npm run dev:fixtures',
      env: { M01_FIXTURE_DB: '', M01_E2E: '1', PREVIEW_API_PORT: '4311' },
      url: 'http://127.0.0.1:4311/api/v1/health',
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev:m01',
      env: { PREVIEW_PORT: '4310', PREVIEW_API_PORT: '4311' },
      url: 'http://127.0.0.1:4310',
      reuseExistingServer: false,
    },
  ],
})
