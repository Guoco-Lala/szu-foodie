import { expect, test } from '@playwright/test'
import { login, unavailable } from './support'

test('F3 第五人上榜、改分、评论失败重试与个人评分同步', async ({ page, request }, info) => {
  expect((await request.post('/api/v1/fixture/reset')).ok()).toBe(true)
  await page.goto('/rankings')
  await expect(page.getByText('当前没有达到五人评分门槛的菜品。')).toBeVisible()
  await page.goto('/dishes/101')
  await page.getByRole('link', { name: '登录后参与评价' }).click()
  await login(page, '学生乙')
  await expect(page).toHaveURL(/\/dishes\/101$/)
  const votes = page.getByRole('region', { name: '评分和点赞' })
  const comments = page.getByRole('region', { name: '评论' })
  await expect(votes.getByText('4 人评分')).toBeVisible()
  await page.route('**/api/v1/dishes/101/rating', (route) => route.fulfill(unavailable), {
    times: 1,
  })
  await votes.getByRole('radio', { name: '5 星' }).check()
  await votes.getByRole('button', { name: '保存评分' }).click()
  await expect(votes.getByRole('alert')).toHaveText(unavailable.json.message)
  await expect(votes.getByRole('radio', { name: '5 星' })).toBeChecked()
  await expect(votes.getByText('4 人评分')).toBeVisible()
  await votes.getByRole('button', { name: '保存评分' }).click()
  await expect(votes.getByText('5 人评分')).toBeVisible()

  await votes.getByRole('button', { name: '点赞 · 0' }).click()
  await expect(votes.getByRole('button', { name: '取消点赞 · 1' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await votes.getByRole('button', { name: '取消点赞 · 1' }).click()
  await expect(votes.getByRole('button', { name: '点赞 · 0' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )

  const content = '番茄味够浓，下次还想吃。'
  await page.route('**/api/v1/dishes/101/comments', (route) => route.fulfill(unavailable), {
    times: 1,
  })
  await comments.getByRole('textbox', { name: '写评论' }).fill(content)
  await comments.getByRole('button', { name: '发表评论' }).click()
  await expect(comments.getByRole('alert')).toHaveText(unavailable.json.message)
  await expect(comments.getByRole('textbox', { name: '写评论' })).toHaveValue(content)
  await comments.getByRole('button', { name: '发表评论' }).click()
  await expect(comments.getByText(content)).toBeVisible()

  await page.getByRole('link', { name: '美食榜' }).click()
  await expect(page.getByRole('main').getByText('4.2')).toBeVisible()
  await page.locator('.m01-rank-score').click()
  await expect(page.getByRole('heading', { name: '番茄鸡蛋面 · 星级分布' })).toBeVisible()
  await expect(page.locator('.m01-star-counts').getByText('2 人')).toHaveCount(2)
  await page.getByRole('button', { name: '关闭' }).click()
  await page.getByRole('combobox', { name: '食堂' }).selectOption('示例二食堂')
  await expect(page.getByText('当前没有达到五人评分门槛的菜品。')).toBeVisible()
  await page.getByRole('combobox', { name: '食堂' }).selectOption('示例一食堂')
  await page.getByRole('link', { name: '番茄鸡蛋面' }).click()
  await expect(comments.getByText(content)).toBeVisible()
  const remove = comments.getByRole('button', { name: '删除我的评论' })
  page.once('dialog', (dialog) => dialog.dismiss())
  await remove.click()
  await expect(comments.getByText(content)).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await remove.click()
  await expect(comments.getByText(content)).toHaveCount(0)
  await votes.getByRole('radio', { name: '1 星' }).check()
  await votes.getByRole('button', { name: '保存评分' }).click()
  await expect(votes.getByRole('status')).toHaveText('评分已保存。')
  await expect(votes.getByText('5 人评分')).toBeVisible()
  await page.getByRole('link', { name: '我的记录' }).click()
  await expect(page.getByText('· 1 星')).toBeVisible()
  await page.getByRole('link', { name: '美食榜' }).click()
  await page.reload()
  await expect(page.getByRole('main').getByText('3.4')).toBeVisible()
  await expect(page.getByText('5 人评分')).toBeVisible()
  await page.locator('.m01-rank-score').click()
  await expect(page.locator('.m01-star-counts').getByText('1 人')).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('F3-改分与星级分布.png'), fullPage: true })
})
