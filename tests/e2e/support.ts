import { expect, type Page } from '@playwright/test'

export async function login(page: Page, profile: string) {
  await page.getByRole('button', { name: profile, exact: true }).click()
  await expect(page.getByRole('button', { name: '退出' })).toBeVisible()
}

export const unavailable = {
  status: 503,
  json: { code: 'INTERNAL_ERROR', message: '服务暂时不可用，请稍后重试。' },
}
