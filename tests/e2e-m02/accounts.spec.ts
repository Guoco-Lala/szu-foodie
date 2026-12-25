import { expect, test } from '@playwright/test'
test('管理员查询学生、封禁及移动端解封', async ({ page }) => {
  const res = await page.request.post('/api/v1/auth/login', {
    data: { nickname: '管理员', password: 'Foodie2026!' },
  })
  expect(res.ok()).toBeTruthy()
  await page.goto('/admin/accounts')
  await page.getByRole('searchbox').fill('学生乙')
  const row = page.getByRole('article').filter({ hasText: '学生乙' })
  await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(247, 245, 239)')
  await expect(page.locator('.row.head')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(row).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await row.getByRole('button', { name: '封禁' }).click()
  await page.getByLabel('封禁时长').selectOption({ label: '永久' })
  await page.getByLabel(/封禁理由/).fill('复核中')
  await page.getByText('确认封禁').click()
  await expect(row).toContainText('复核中')
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(row).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.getByRole('button', { name: '退出', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('管理员')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await row.getByRole('button', { name: '解封' }).click()
  await page.getByText('确认解封').click()
  await expect(row).toContainText('正常')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})

test('账号列表每页十人，筛选后回到第一页', async ({ page }) => {
  await page.request.post('/api/v1/auth/login', {
    data: { nickname: '管理员', password: 'Foodie2026!' },
  })
  await page.route('**/api/v1/admin/accounts', (route) =>
    route.fulfill({
      json: {
        data: Array.from({ length: 11 }, (_, i) => ({
          id: i + 1,
          nickname: '样例' + (i + 1),
          role: 'STUDENT',
          hasPassword: 1,
          total: 0,
          approved: 0,
          untilMs: null,
          reason: null,
        })),
        message: '',
      },
    }),
  )
  await page.goto('/admin/accounts')
  const rows = page.getByRole('article')
  await expect(rows).toHaveCount(10)
  await page.getByRole('button', { name: '下一页' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('样例11')
  await page.getByRole('searchbox').fill('样例2')
  await expect(rows).toContainText('样例2')
  await expect(page.getByRole('button', { name: '下一页' })).toHaveCount(0)
})
