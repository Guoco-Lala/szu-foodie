import { expect, test } from '@playwright/test'
import { login, unavailable } from './support'

test.beforeEach(async ({ request }) => {
  expect((await request.post('/api/v1/fixture/reset')).ok()).toBe(true)
})

test('F1 目录跨页、带筛选回跳、去除候选、抽签和回看今日选择', async ({ page }, info) => {
  await page.goto('/today?q=牛肉卷')
  await expect(page).toHaveURL(/login/)
  await login(page, '学生甲')
  await expect(page).toHaveURL(/\/today/)
  const candidates = page.getByRole('region', { name: '候选菜品' })
  const result = page.getByRole('region', { name: '抽签结果' })
  await expect(candidates.getByRole('list').getByRole('checkbox')).toHaveCount(1)
  await candidates.getByRole('button', { name: '开始抽签' }).click()
  await expect(result.getByRole('heading', { name: '牛肉卷' })).toBeVisible()
  await result.getByRole('button', { name: '就吃这个' }).click()
  await expect(result.getByText('已保存今天的选择。')).toBeVisible()

  await page.getByRole('link', { name: '探索', exact: true }).click()
  await expect(page.getByRole('link', { name: '番茄鸡蛋面' })).toBeVisible()
  await expect(page.getByRole('link', { name: '蒸蛋饭' })).toHaveCount(0)
  await page.getByRole('link', { name: /用示例一食堂/ }).click()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(candidates.getByRole('list').getByRole('checkbox')).toHaveCount(4)
  await candidates.getByRole('checkbox', { name: /香菇滑鸡饭/ }).uncheck()
  await candidates.getByRole('checkbox', { name: /牛肉卷/ }).uncheck()
  await candidates.getByRole('button', { name: '开始抽签' }).click()
  const picked = result.getByRole('heading', { level: 3 })
  const first = await picked.innerText()
  await result.getByRole('button', { name: '换一道' }).click()
  const second = await picked.innerText()
  expect([first, second].sort()).toEqual(['番茄鸡蛋面', '蒸蛋饭'].sort())
  await expect(result.getByText('本轮候选已抽完。')).toBeVisible()
  await result.getByRole('button', { name: '就吃这个' }).click()
  await result.getByRole('button', { name: '确认替换' }).click()
  await expect(result.getByText('已保存今天的选择。')).toBeVisible()
  await page.screenshot({ path: info.outputPath('F1-桌面抽签及确认.png'), fullPage: true })
  await page.getByRole('link', { name: '我的记录' }).click()
  await page.reload()
  const records = page.getByRole('region', { name: '今日餐食' })
  await expect(records.getByText('牛肉卷')).toHaveCount(0)
  await expect(records.getByText(second)).toBeVisible()

  await page.goto('/admin/reviews')
  await expect(page).toHaveURL(/\/explore$/)
  await page.getByRole('button', { name: '退出' }).click()
  await login(page, '学生乙')
  await page.getByRole('link', { name: '我的记录' }).click()
  await expect(page.getByText('尚未选择')).toHaveCount(1)
})

test('F1 手机端支持清空、重抽、保存失败恢复、替换今日选择及过期候选', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/today?meal=DINNER&cafeteria=示例一食堂&minFen=1600&maxFen=1600')
  await login(page, '学生丙')
  const candidates = page.getByRole('region', { name: '候选菜品' })
  const result = page.getByRole('region', { name: '抽签结果' })
  const start = candidates.getByRole('button', { name: '开始抽签' })
  const egg = candidates.getByRole('checkbox', { name: /蒸蛋饭/ })
  await egg.uncheck()
  await expect(start).toBeDisabled()
  await candidates.getByRole('checkbox', { name: '全选' }).check()
  await start.click()
  await expect(result.getByRole('heading', { name: '蒸蛋饭' })).toBeVisible()
  await expect(result.getByRole('button', { name: '换一道' })).toHaveCount(0)
  await expect(result).toBeFocused()
  await result.getByRole('button', { name: '重新开始' }).click()
  await expect(result).toHaveCount(0)
  await expect(start).toBeFocused()
  await start.click()

  const confirm = result.getByRole('button', { name: '就吃这个' })
  let writes = 0
  await page.route('**/api/v1/me/choice/today', async (route) => {
    writes += 1
    if (writes === 1) {
      await route.fulfill(unavailable)
      return
    }
    await route.continue()
  })
  await confirm.click()
  await expect(result.getByRole('alert')).toHaveText(unavailable.json.message)
  await expect(result.getByRole('heading', { name: '蒸蛋饭' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('F1-手机端保存失败.png'), fullPage: true })
  await confirm.dblclick()
  await expect(result.getByText('已保存今天的选择。')).toBeVisible()
  expect(writes).toBe(2)
  await expect(confirm).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

  const lowest = page.getByRole('spinbutton', { name: '最低预算（元）' })
  const highest = page.getByRole('spinbutton', { name: '最高预算（元）' })
  await lowest.fill('21')
  await lowest.blur()
  await expect(candidates.getByRole('alert')).toHaveText('最低预算不能高于最高预算。')
  await expect(result).toHaveCount(0)
  await highest.fill('21')
  await highest.blur()
  await expect(candidates.getByRole('checkbox', { name: /黑椒饭/ })).toBeVisible()
  await start.click()
  await confirm.click()
  await expect(result.getByText(/已选「蒸蛋饭」/)).toBeVisible()
  await result.getByRole('button', { name: '取消替换' }).click()
  await confirm.click()
  await page.route(
    '**/api/v1/me/choice/today',
    (route) =>
      route.fulfill({
        status: 409,
        json: { code: 'CONFLICT', message: '这道菜已无法参与本餐选择，请刷新候选。' },
      }),
    { times: 1 },
  )
  await result.getByRole('button', { name: '确认替换' }).click()
  await expect(result.getByRole('alert')).toContainText('已无法参与')
  await result.getByRole('button', { name: '重新加载候选与记录' }).click()
  await expect(result).toHaveCount(0)
  await expect(page.getByRole('region', { name: '今日已选' }).getByText('蒸蛋饭')).toBeVisible()
  await lowest.fill('16')
  await lowest.blur()
  await candidates.getByRole('checkbox', { name: /香菇滑鸡饭/ }).uncheck()
  await start.click()
  const first = await result.getByRole('heading', { level: 3 }).innerText()
  await result.getByRole('button', { name: '换一道' }).click()
  const second = await result.getByRole('heading', { level: 3 }).innerText()
  expect([first, second].sort()).toEqual(['蒸蛋饭', '黑椒饭'].sort())
})

test('F1 快速改预算后忽略旧查询；收藏范围隔离与 401 回跳', async ({ page }) => {
  await page.goto('/today?meal=DINNER&cafeteria=示例一食堂&minFen=1000&maxFen=2000')
  await login(page, '学生甲')
  const candidates = page.getByRole('region', { name: '候选菜品' })
  await page.getByRole('button', { name: '我的收藏' }).click()
  await expect(candidates.getByRole('list').getByRole('checkbox')).toHaveCount(3)
  await expect(candidates.getByRole('checkbox', { name: /蒸蛋饭/ })).toHaveCount(0)

  let releaseOld = () => {}
  const oldHeld = new Promise<void>((resolve) => {
    releaseOld = resolve
  })
  let markOldStarted = () => {}
  const oldStarted = new Promise<void>((resolve) => {
    markOldStarted = resolve
  })
  await page.route(
    /\/dishes\/candidates/,
    async (route) => {
      markOldStarted()
      await oldHeld
      await route.continue().catch(() => {})
    },
    { times: 1 },
  )
  await page.getByRole('button', { name: '全部菜品' }).click()
  await oldStarted
  const maxPrice = page.getByRole('spinbutton', { name: '最高预算（元）' })
  await maxPrice.fill('15')
  await maxPrice.blur()
  await expect(candidates.getByRole('checkbox', { name: /牛肉卷/ })).toBeVisible()
  releaseOld()
  await expect(candidates.getByRole('checkbox', { name: /蒸蛋饭/ })).toHaveCount(0)

  await page.route(
    /\/dishes\/candidates/,
    (route) =>
      route.fulfill({
        status: 401,
        json: { code: 'UNAUTHORIZED', message: '请先登录，再继续操作。' },
      }),
    { times: 1 },
  )
  await page.getByRole('button', { name: '我的收藏' }).click()
  await expect(page).toHaveURL(/login/)
  await login(page, '学生乙')
  await expect(page).toHaveURL(/\/today/)
  await expect(page.getByRole('button', { name: '我的收藏' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(candidates.getByText('当前没有符合条件的菜品。', { exact: false })).toBeVisible()
})
