import { expect, test } from '@playwright/test'
test('管理员查询学生、封禁及移动端解封', async ({ page }) => {
  const res = await page.request.post('/api/v1/auth/login', {
    data: { nickname: '管理员', password: 'Foodie2026!' },
  })
  expect(res.ok()).toBeTruthy()
  await page.goto('/admin/accounts')
  await page.getByRole('searchbox').fill('学生乙')
  const row = page.getByRole('article').filter({ hasText: '学生乙' })
  await row.getByRole('button', { name: '封禁' }).click()
  await page.getByLabel('封禁时长').selectOption({ label: '永久' })
  await page.getByLabel(/封禁理由/).fill('复核中')
  await page.getByText('确认封禁').click()
  await expect(row).toContainText('复核中')
  await page.setViewportSize({ width: 375, height: 812 })
  await row.getByRole('button', { name: '解封' }).click()
  await page.getByText('确认解封').click()
  await expect(row).toContainText('正常')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
