import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4310', trace: 'retain-on-failure' },
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: [
    {
      command: 'npm run dev:fixtures',
      url: 'http://127.0.0.1:4311/api/v1/health',
      reuseExistingServer: false,
    },
    { command: 'npm run dev:m01', url: 'http://127.0.0.1:4310', reuseExistingServer: false },
  ],
})
