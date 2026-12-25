import { expect, test, type Page } from '@playwright/test'
import { resolve } from 'node:path'
async function login(page: Page, name: string) {
  await page.getByLabel('昵称', { exact: true }).fill(name)
  await page.getByLabel('密码', { exact: true }).fill('Foodie2026!')
  await page.getByRole('button', { name: '登录 ↗', exact: true }).click()
  await expect(page.getByRole('button', { name: '退出', exact: true })).toBeVisible()
}

test('F2 正式投稿、图片、驳回、修改、通过与公开候选', async ({ browser, page }) => {
  await page.goto('/publish')
  await login(page, '学生乙')
  await expect(page).toHaveURL(/publish/)
  await expect(page.getByLabel('校区', { exact: false })).toHaveCount(0)
  await page.getByLabel('菜品名称 *', { exact: true }).fill('F2 滑蛋饭')
  await page.getByRole('combobox', { name: '所在食堂 *', exact: true }).selectOption('荔天餐厅')
  await page.getByLabel('楼层 *', { exact: true }).fill('2 层')
  await page.getByLabel('窗口 *', { exact: true }).fill('89 号窗口')
  await page.getByLabel('价格（元） *', { exact: true }).fill('18.50')
  await page.getByLabel('菜品介绍 *', { exact: true }).fill('F2 正式表单上传与审核')
  await page
    .getByLabel('菜品照片', { exact: true })
    .setInputFiles(resolve('public/images/food.jpg'))
  await expect(page.getByAltText('待上传菜品预览')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('菜品名称 *', { exact: true })).toHaveValue('F2 滑蛋饭')
  await expect(page.getByRole('combobox', { name: '所在食堂 *', exact: true })).toHaveValue(
    '荔天餐厅',
  )
  await expect(page.getByAltText('待上传菜品预览')).toBeVisible()
  let failures = 0
  await page.route('**/api/v1/dishes', async (route) => {
    if (route.request().method() === 'POST' && failures === 0) {
      failures += 1
      await route.fulfill({
        status: 503,
        json: { code: 'UNAVAILABLE', message: '测试网络失败，请重试' },
      })
      return
    }
    if (route.request().method() === 'POST' && failures === 1) {
      failures += 1
      await route.abort('internetdisconnected')
      return
    }
    await route.continue()
  })
  await page.getByRole('button', { name: '提交审核', exact: false }).click()
  await expect(page.getByRole('alert')).toContainText('测试网络失败')
  await expect(page.getByLabel('菜品名称 *', { exact: true })).toHaveValue('F2 滑蛋饭')
  await page.getByRole('button', { name: '提交审核', exact: false }).click()
  await expect(page.getByRole('alert')).toContainText('网络连接失败')
  await expect(page.getByLabel('菜品名称 *', { exact: true })).toHaveValue('F2 滑蛋饭')
  await page.getByRole('button', { name: '提交审核', exact: false }).click()
  await expect(page.getByRole('heading', { name: '投稿已送达。' })).toBeVisible()
  const adminContext = await browser.newContext()
  const admin = await adminContext.newPage()
  await admin.goto('/login')
  await login(admin, '管理员')
  await expect(admin).toHaveURL('/admin/reviews')
  await expect(admin.getByRole('link', { name: '个人中心' })).toHaveCount(0)
  await admin.goto('/profile')
  await expect(admin).toHaveURL('/admin/reviews')
  await admin.getByRole('button').filter({ hasText: 'F2 滑蛋饭' }).click()
  await expect(admin.locator('.review-summary')).toContainText('学生乙')
  const timestamp = admin.locator('.review-meta time')
  const initial = await timestamp.getAttribute('datetime')
  expect(initial).toBeTruthy()
  const panels = await admin
    .locator('.m01-review-grid > .m01-card')
    .evaluateAll((nodes) => nodes.map((n) => [n.clientWidth, n.clientHeight]))
  expect(panels[0]).toEqual(panels[1])
  const photo = admin.locator('.m01-review-photo')
  await expect(photo.getByRole('img', { name: 'F2 滑蛋饭' })).toBeVisible()
  expect(
    await photo.evaluate((frame) => {
      const rect = frame.getBoundingClientRect()
      return [
        rect.width <= 154 && Math.abs(rect.width - rect.height) < 1,
        getComputedStyle(frame).backgroundColor,
        getComputedStyle(frame.querySelector('img')!).objectFit,
      ]
    }),
  ).toEqual([true, 'rgba(0, 0, 0, 0)', 'contain'])
  await photo.click()
  const preview = admin.getByRole('dialog', { name: '菜品大图' })
  await expect(preview).toBeVisible()
  await preview.locator('img').click()
  await expect(preview).toBeHidden()
  await admin.getByLabel('驳回原因').fill('请改为 90 号窗口')
  await admin.getByRole('button', { name: '驳回投稿', exact: true }).click()
  await expect(admin.getByRole('status').filter({ hasText: '已驳回' })).toBeVisible()
  await page.getByRole('link', { name: '查看我的投稿', exact: true }).click()
  await expect(page.getByText('审核建议 请改为 90 号窗口')).toBeVisible()
  await page.getByRole('link', { name: '修改并重交', exact: true }).click()
  await expect(page.getByLabel('菜品名称 *', { exact: true })).toHaveValue('F2 滑蛋饭')
  await page.getByLabel('窗口 *', { exact: true }).fill('90 号窗口')
  await page.getByRole('button', { name: '重新提交审核', exact: false }).click()
  await expect(page.getByRole('heading', { name: '投稿已送达。' })).toBeVisible()
  await admin.reload()
  await admin.getByRole('button').filter({ hasText: 'F2 滑蛋饭' }).click()
  await expect(admin.getByText('第 2 版', { exact: false })).toBeVisible()
  const resubmitted = await timestamp.getAttribute('datetime')
  expect(resubmitted).toBeTruthy()
  expect(resubmitted).not.toBe(initial)
  admin.once('dialog', (dialog) => dialog.accept())
  await admin.getByRole('button', { name: '通过投稿', exact: true }).click()
  await expect(admin.getByRole('status').filter({ hasText: '已通过' })).toBeVisible()
  await page.goto('/explore?meal=DINNER&q=F2')
  await expect(page.getByRole('heading', { name: 'F2 滑蛋饭', exact: true })).toBeVisible()
  await page.getByRole('heading', { name: 'F2 滑蛋饭', exact: true }).click()
  await expect(page.locator('.dish-byline')).toContainText('学生乙')
  await expect(page.locator('.dish-byline time')).toHaveAttribute('datetime', resubmitted!)
  await page.goBack()
  await page.getByRole('link', { name: '带条件去抽签', exact: false }).click()
  await expect(page.getByText(/当前范围有 1 道菜/)).toBeVisible()
  await page.screenshot({
    path: test.info().outputPath('F2-正式重交与候选.png'),
    fullPage: true,
  })
  await page.goto('/explore?meal=DINNER')
  await page.getByRole('combobox', { name: '排序', exact: true }).selectOption('priceAsc')
  await expect(page.locator('.dish-card').first()).toContainText('鱼片粥')
  await page.getByRole('button', { name: '下一页', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '第 2 页' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('button', { name: '上一页' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: '排序', exact: true })).toHaveValue('priceAsc')
  await admin.getByRole('button', { name: '已通过', exact: true }).click()
  await admin.getByRole('button').filter({ hasText: 'F2 滑蛋饭' }).click()
  await expect(timestamp).toHaveAttribute('datetime', resubmitted!)
  await admin.getByRole('link', { name: '编辑菜品' }).click()
  await expect(admin.getByRole('heading', { name: '编辑菜品' })).toBeVisible()
  const cafeteria = admin.getByRole('combobox', { name: '所在食堂 *', exact: true })
  await expect(cafeteria).toHaveValue('荔天餐厅')
  await expect(cafeteria.locator('option')).toHaveText([
    '请选择食堂',
    '凯风餐厅',
    '南区餐厅',
    '听山餐厅',
    '听荔餐厅',
    '新西南食堂(凯风餐厅)',
    '荔天餐厅',
    '荔山餐厅',
    '外卖',
    '其他',
  ])
  await cafeteria.selectOption('新西南食堂(凯风餐厅)')
  await admin.getByLabel('菜品名称 *', { exact: true }).fill('F2 新版滑蛋饭')
  await admin.getByRole('button', { name: /保存修改/ }).click()
  await expect(admin.getByRole('heading', { name: '菜品已更新。' })).toBeVisible()
  await page.goto('/explore?meal=DINNER&q=F2')
  await expect(page.getByRole('heading', { name: 'F2 新版滑蛋饭' })).toBeVisible()
  await admin.getByRole('link', { name: '返回菜品审核' }).click()
  await admin.getByRole('button').filter({ hasText: 'F2 新版滑蛋饭' }).click()
  await expect(admin.getByText(/第 3 版/)).toBeVisible()
  admin.once('dialog', (dialog) => dialog.dismiss())
  await admin.getByRole('button', { name: '删除菜品' }).click()
  await expect(admin.getByRole('heading', { name: 'F2 新版滑蛋饭' })).toBeVisible()
  admin.once('dialog', (dialog) => dialog.accept())
  await admin.getByRole('button', { name: '删除菜品' }).click()
  await expect(admin.getByRole('status').filter({ hasText: '已删除' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '还没有找到合适的菜' })).toBeVisible()
  await adminContext.close()
})

test('F4 收藏取消、账号隔离、登录回跳、刷新与角色守卫', async ({ page }) => {
  await page.goto('/today?meal=DINNER&favoritesOnly=true')
  await login(page, '学生甲')
  await expect(page).toHaveURL(/favoritesOnly=true/)
  await expect(page.getByText(/当前范围有 3 道菜/)).toBeVisible()
  await page.goto('/dishes/101')
  await page.getByRole('button', { name: '取消收藏 ♡', exact: true }).click()
  await expect(page.getByRole('button', { name: '收藏这道菜 ♡', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '收藏这道菜 ♡', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: '取消收藏 ♡', exact: true })).toBeVisible()
  await page.goto('/admin/reviews')
  await expect(page).toHaveURL('/forbidden')
  const exit = page.getByRole('button', { name: '退出', exact: true })
  await exit.click()
  const dialog = page.getByRole('dialog', { name: '确认退出登录？' })
  await expect(dialog).toContainText('学生甲')
  await dialog.getByRole('button', { name: '取消' }).click()
  await expect(exit).toBeFocused()
  await expect(page).toHaveURL('/forbidden')
  await exit.click()
  await dialog.getByRole('button', { name: '确认退出' }).click()
  await expect(page).toHaveURL('/')
  await page.goto('/today?meal=DINNER&favoritesOnly=true')
  await login(page, '学生丙')
  await expect(page.getByText('当前没有符合条件的菜品。试着调整预算或口味。')).toBeVisible()
  await page.goto('/profile')
  await expect(page.getByRole('heading', { name: '还没有收藏' })).toBeVisible()
})

test('手机布局、目录失败重试、空结果与注册', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?meal=DINNER')
  await expect(page.getByRole('heading', { name: '校园菜品目录' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByLabel('关键词', { exact: true }).fill('不存在的菜')
  await page.getByLabel('关键词', { exact: true }).press('Tab')
  await expect(page.getByRole('heading', { name: '还没有找到合适的菜' })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('手机空结果.png'), fullPage: true })
  await page.goto('/login')
  await page.getByRole('button', { name: '第一次来？创建账号' }).click()
  await page.getByLabel('昵称', { exact: true }).fill('新注册学生')
  await page.getByLabel('密码', { exact: true }).fill('Foodie2026!')
  await page.getByRole('button', { name: '创建账号 ↗', exact: true }).click()
  await expect(page.getByRole('heading', { name: '新注册学生的食光' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
})

test('F1 正式入口今日选择确认、范围传递与刷新', async ({ page }) => {
  await page.goto('/today?meal=LUNCH&q=牛肉卷')
  await login(page, '学生甲')
  const result = page.getByRole('region', { name: '抽签结果' })
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('region', { name: '候选菜品' })).toHaveCount(0)
  await expect(page.locator('.m01-candidates')).toHaveCount(0)
  await page.getByRole('button', { name: '开始抽签' }).click()
  await expect(result.getByRole('heading', { name: '牛肉卷' })).toBeVisible()
  await result.getByRole('button', { name: '就吃这个' }).click()
  await expect(result.getByText('已保存今天的选择。')).toBeVisible()
  await page.goto('/explore?meal=DINNER&cafeteria=示例一食堂&minFen=1000&maxFen=2000')
  await expect(page.locator('.dish-card')).toHaveCount(4)
  await page.getByRole('link', { name: '带条件去抽签', exact: false }).click()
  await expect(page.getByText(/当前范围有 4 道菜/)).toBeVisible()
  await page.getByRole('button', { name: '开始抽签' }).click()
  const first = await result.getByRole('heading', { level: 3 }).innerText()
  await page.getByRole('button', { name: '换一道' }).click()
  const second = await result.getByRole('heading', { level: 3 }).innerText()
  expect(first).not.toBe(second)
  expect(['番茄鸡蛋面', '香菇滑鸡饭', '牛肉卷', '蒸蛋饭']).toEqual(
    expect.arrayContaining([first, second]),
  )
  await result.getByRole('button', { name: '就吃这个' }).click()
  const replace = result.getByRole('button', { name: '确认替换' })
  await expect
    .poll(
      async () => (await result.getByText('已保存今天的选择。').count()) + (await replace.count()),
    )
    .toBeGreaterThan(0)
  if (await replace.count()) await replace.click()
  await expect(result.getByText('已保存今天的选择。')).toBeVisible()
  const savedName = await page.evaluate(async () => {
    const response = await fetch('/api/v1/me/choice/today')
    const body = await response.json()
    return body.data.choice.dish.name
  })
  expect(savedName).toBe(second)
  await page.goto('/profile')
  await expect(page.locator('.profile-stats').getByRole('link', { name: '今日餐单' })).toHaveCount(
    0,
  )
  await expect(page.locator('.profile-stats b')).toHaveCount(3)
  await page.reload()
  await expect(page.locator('#favorites')).toBeVisible()
  await page.screenshot({
    path: test.info().outputPath('F1-今日选择个人中心.png'),
    fullPage: true,
  })
})

test('抽签结果查看详情后返回，保留筛选与抽签结果', async ({ page }) => {
  await page.goto('/today?q=牛肉卷')
  await login(page, '学生甲')
  await expect(page.getByRole('button', { name: '开始抽签' })).toBeVisible()
  await page.getByRole('button', { name: '开始抽签' }).click()
  const result = page.getByRole('region', { name: '抽签结果' })
  await expect(result.getByRole('heading', { name: '牛肉卷' })).toBeVisible()
  await result.getByRole('link', { name: '查看详情' }).click()
  await expect(page).toHaveURL(/\/dishes\/103$/)
  await page.getByRole('button', { name: /返回今天吃什么/ }).click()
  await expect(page).toHaveURL(/\/today\?q=/)
  await expect(result.getByRole('heading', { name: '牛肉卷' })).toBeVisible()
  await expect(page.getByRole('button', { name: '重新开始' })).toBeVisible()
  await expect(page.getByRole('button', { name: '牛肉卷 ×' })).toBeVisible()
})

test('F3 正式详情第五人评分、修改、榜单与个人评价', async ({ page }) => {
  await page.goto('/dishes/101')
  await page.getByRole('link', { name: '登录后参与评价' }).click()
  await login(page, '学生乙')
  await expect(page).toHaveURL(/dishes\/101$/)
  const votes = page.getByRole('region', { name: '评分和点赞' })
  await expect(votes.getByText('4 人评分')).toBeVisible()
  await votes.getByRole('radio', { name: '5 星' }).check()
  await votes.getByRole('button', { name: '保存评分' }).click()
  await expect(votes.getByText('5 人评分')).toBeVisible()
  await page.getByLabel('写评论').fill('正式入口联调评价')
  await page.getByRole('button', { name: '发表评论' }).click()
  await expect(page.getByText('正式入口联调评价')).toBeVisible()
  await page.setViewportSize({ width: 375, height: 220 })
  await page.goto('/rankings')
  await expect(page.locator('.m01-rank-score strong')).toHaveText('4.2')
  await expect(page.locator('.m01-chart canvas')).toHaveCount(0)
  await page.locator('.m01-rank-score').click()
  await expect(page.locator('.m01-chart canvas')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.getByRole('link', { name: '番茄鸡蛋面', exact: true }).click()
  await votes.getByRole('radio', { name: '1 星' }).check()
  await votes.getByRole('button', { name: '保存评分' }).click()
  await expect(votes.getByRole('status')).toHaveText('评分已保存。')
  await page.goto('/profile')
  await page.locator('.profile-stats').getByRole('link', { name: '我的评价' }).click()
  await expect(page.locator('#ratings').getByText('1 星')).toBeVisible()
  await page.goto('/rankings')
  await page.reload()
  await expect(page.locator('.m01-rank-score strong')).toHaveText('3.4')
  await expect(page.getByText('5 人评分')).toBeVisible()
  await page.screenshot({
    path: test.info().outputPath('F3-正式榜单改分.png'),
    fullPage: true,
  })
})

test('目录失败重试与会话过期后原位置恢复', async ({ page }) => {
  await page.route(
    '**/api/v1/dishes?*',
    (route) =>
      route.fulfill({ status: 503, json: { code: 'UNAVAILABLE', message: '目录查询暂时失败' } }),
    { times: 1 },
  )
  await page.goto('/explore?meal=DINNER')
  await expect(page.getByText('目录查询暂时失败')).toBeVisible()
  await page.getByRole('button', { name: '重新尝试' }).click()
  await expect(page.locator('.dish-card')).not.toHaveCount(0)
  await page.goto('/today?meal=DINNER&favoritesOnly=true')
  await login(page, '学生甲')
  await expect(page.getByText(/当前范围有 \d+ 道菜/)).toBeVisible()
  await page.route(
    '**/api/v1/dishes/candidates?*',
    (route) => route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED', message: '会话过期' } }),
    { times: 1 },
  )
  await page.getByRole('button', { name: '全部菜品', exact: true }).click()
  await expect(page).toHaveURL(/login/)
  await login(page, '学生丙')
  await expect(page).toHaveURL(/today/)
  await expect(page.getByRole('button', { name: '我的收藏', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.getByText(/当前范围有 \d+ 道菜/)).toBeVisible()
})

test('投稿会话失效重登保留输入与照片', async ({ page }) => {
  await page.goto('/publish')
  await login(page, '学生丙')
  await page.getByLabel('菜品名称 *', { exact: true }).fill('会话恢复盖饭')
  await page.getByRole('combobox', { name: '所在食堂 *', exact: true }).selectOption('南区餐厅')
  await page.getByLabel('楼层 *', { exact: true }).fill('1 层')
  await page.getByLabel('窗口 *', { exact: true }).fill('1 号窗口')
  await page.getByLabel('价格（元） *', { exact: true }).fill('12.50')
  await page.getByLabel('菜品介绍 *', { exact: true }).fill('会话失效恢复验证')
  await page
    .getByLabel('菜品照片', { exact: true })
    .setInputFiles(resolve('public/images/food.jpg'))
  await page.route(
    '**/api/v1/images',
    (route) =>
      route.fulfill({
        status: 401,
        json: { code: 'UNAUTHORIZED', message: '会话失效' },
      }),
    { times: 1 },
  )
  await page.getByRole('button', { name: '提交审核', exact: false }).click()
  await expect(page).toHaveURL(/login/)
  await login(page, '学生丙')
  await expect(page.getByLabel('菜品名称 *', { exact: true })).toHaveValue('会话恢复盖饭')
  await expect(page.getByAltText('待上传菜品预览')).toBeVisible()
  await page.getByRole('button', { name: '提交审核', exact: false }).click()
  await expect(page.getByRole('heading', { name: '投稿已送达。' })).toBeVisible()
})

test('正式首页与手机发现布局、资源及运行时检查', async ({ page }) => {
  const errors: string[] = []
  const failedResources: string[] = []
  page.on('response', (response) => {
    if (response.status() < 400) return
    if (response.status() === 401 && new URL(response.url()).pathname === '/api/v1/me') return
    failedResources.push(`${response.status()} ${response.url()}`)
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('401 (Unauthorized)'))
      errors.push(message.text())
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await expect(page).toHaveTitle(/深大食光/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('vite-error-overlay')).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('首页桌面.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?meal=DINNER')
  await expect(page.locator('.dish-card')).not.toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.getByRole('button', { name: '打开菜单' })).toHaveCount(0)
  await page
    .getByRole('navigation', { name: '主导航' })
    .getByRole('link', { name: '发现菜品' })
    .click()
  await expect(page.getByRole('heading', { name: '校园菜品目录' })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('发现手机.png'), fullPage: true })
  expect(errors).toEqual([])
  expect(failedResources).toEqual([])
})

test('F-01、U-02：匿名收藏查询收敛，登录续做，会话失效只请求一次', async ({ page, context }) => {
  let privateRequests = 0
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/api/v1/dishes' && url.searchParams.get('favoritesOnly') === 'true') {
      privateRequests += 1
    }
  })
  await page.goto('/explore?meal=DINNER&favoritesOnly=true&page=2')
  await expect(page.getByRole('heading', { name: '香辣拌面' })).toBeVisible()
  await expect(page).not.toHaveURL(/favoritesOnly/)
  await expect(page.getByRole('checkbox', { name: '仅收藏' })).toHaveCount(0)
  expect(privateRequests).toBe(0)
  await page.getByRole('button', { name: '收藏香辣拌面' }).click()
  await login(page, '学生戊')
  await expect(page.getByRole('button', { name: '取消收藏香辣拌面' })).toBeVisible()
  await page.getByRole('checkbox', { name: '仅收藏' }).check()
  await expect(page.locator('.dish-card')).toHaveCount(1)
  privateRequests = 0
  await context.clearCookies()
  const max = page.getByLabel('最高预算（元）')
  await max.selectOption('5')
  await expect(page).toHaveURL(/login\?next=/)
  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible()
  expect(privateRequests).toBe(1)
  await login(page, '学生戊')
  await expect(page).toHaveURL(/favoritesOnly=true/)
  await expect(page.getByText('0 道菜品')).toBeVisible()
})

test('U-05、U-06：修正目录越界页码，错误预算不发送请求或显示旧结果', async ({ page }) => {
  let catalogRequests = 0
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/dishes') catalogRequests += 1
  })
  const response = await page.request.get('/api/v1/dishes?pageSize=4')
  const { total } = (await response.json()).data
  const lastPage = Math.ceil(total / 4)
  await page.goto('/explore?meal=DINNER&page=999999')
  await expect(page).toHaveURL(new RegExp(`page=${lastPage}$`))
  await expect(page.getByText(/第 999999/)).toHaveCount(0)
  const min = page.getByLabel('最低预算（元）')
  const max = page.getByLabel('最高预算（元）')
  await min.selectOption('20')
  await expect(page.getByRole('heading', { name: '校园菜品目录' })).toBeVisible()
  await expect(page.locator('.dish-card')).not.toHaveCount(0)
  const before = catalogRequests
  await max.selectOption('10')
  await expect(page.getByRole('alert')).toHaveText('最低预算不能高于最高预算。')
  await expect(page.locator('.result-count')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /带条件去抽签/ })).toHaveCount(0)
  expect(catalogRequests).toBe(before)
})

test('窄屏图标导航、顶部筛选、收藏池与减少动态效果', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/today')
  await login(page, '学生甲')
  const nav = page.getByRole('navigation', { name: '主导航' })
  await expect(nav.locator('svg')).toHaveCount(6)
  await nav.getByRole('link', { name: '发现菜品' }).click()
  await page.getByRole('button', { name: '更多筛选' }).click()
  const floor = page.getByLabel('楼层')
  await floor.selectOption('1 层')
  await page.getByRole('button', { name: '楼层 1 层 ×' }).click()
  await expect(floor).toHaveValue('')
  await nav.getByRole('link', { name: '今天吃什么' }).click()
  await page.getByRole('button', { name: '我的收藏' }).click()
  await expect(page).toHaveURL(/favoritesOnly=true/)
  await page.getByRole('button', { name: '开始抽签' }).click()
  await expect(page.locator('.cloche')).toBeHidden()
  await expect(page.getByRole('button', { name: '就吃这个' })).toBeVisible()
  await page.getByRole('button', { name: '全部菜品' }).click()
  await expect(page.locator('.m01-result')).toHaveCount(0)
  await nav.getByRole('link', { name: '个人中心' }).click()
  await expect(page.locator('.profile-stats b')).toHaveCount(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('综合榜两列十项、手机五项、滚动不带动页面，短榜收起', async ({ page }) => {
  let count = 13
  await page.route('**/api/v1/rankings*', async (route) => {
    const sample = {
      name: '样例',
      campus: '粤海',
      cafeteria: '南区餐厅',
      floor: '1',
      window: '1 号窗口',
      priceFen: 1200,
      tags: [],
      mealSlots: ['LUNCH'],
      imageId: null,
      imageUrl: null,
      average: 4,
      count: 5,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 5, 5: 0 },
    }
    const items = Array.from({ length: count }, (_, i) => ({
      ...sample,
      id: i === 12 ? 101 : i + 1,
      name: '样例' + (i + 1),
    }))
    await route.fulfill({ json: { data: { items, cafeterias: [] }, message: '' } })
  })
  for (const width of [1280, 375]) {
    await page.goto('/')
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/rankings')
    const list = page.locator('.m01-rank-list')
    await expect(list.locator('li')).toHaveCount(count)
    const visible = await list.evaluate(
      (el) =>
        Array.from(el.children).filter(
          (row) =>
            row.getBoundingClientRect().top >= el.getBoundingClientRect().top - 1 &&
            row.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1,
        ).length,
    )
    expect(visible).toBe(width === 1280 ? 10 : 5)
    const filter = page.getByRole('combobox', { name: '食堂' })
    await filter.selectOption('南区餐厅')
    await list.hover()
    const top = await page.evaluate(() => window.scrollY)
    await page.mouse.wheel(0, 2000)
    await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    const pos = await list.evaluate((el) => el.scrollTop)
    await page.mouse.wheel(0, 1000)
    await list.getByRole('button').last().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(await list.evaluate((el) => el.scrollTop)).toBe(pos)
    expect(await page.evaluate(() => window.scrollY)).toBe(top)
    if (width === 1280) await list.getByRole('link').last().click()
    else {
      await list.getByRole('button').last().click()
      await page.getByRole('link', { name: '查看菜品详情' }).click()
    }
    await expect(page.locator('.dish-byline')).toBeVisible()
    if (width === 1280) await page.getByRole('button', { name: '返回美食榜' }).click()
    else await page.goBack()
    await expect(filter).toHaveValue('南区餐厅')
    await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(pos)
  }
  count = 2
  await page.reload()
  const list = page.locator('.m01-rank-list')
  await expect(list.locator('li')).toHaveCount(2)
  expect(await list.evaluate((el) => el.clientHeight)).toBe(148)
})
test('抽签页筛选下拉、开始按钮与更多筛选同排，候选清单已移除', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/today')
  await login(page, '学生甲')
  const more = page.getByRole('button', { name: '更多筛选' })
  const start = page.getByRole('button', { name: '开始抽签' })
  await expect(more).toBeVisible()
  await expect(start).toBeVisible()
  const moreBox = await more.boundingBox()
  const startBox = await start.boundingBox()
  expect(moreBox).not.toBeNull()
  expect(startBox).not.toBeNull()
  if (!moreBox || !startBox) return
  expect(startBox.x).toBeGreaterThan(moreBox.x)
  expect(
    Math.abs(startBox.y + startBox.height / 2 - (moreBox.y + moreBox.height / 2)),
  ).toBeLessThan(8)
  await expect(page.locator('.m01-candidates')).toHaveCount(0)
  await expect(page.getByRole('region', { name: '候选菜品' })).toHaveCount(0)

  await more.click()
  const min = page.getByLabel('最低预算（元）')
  const max = page.getByLabel('最高预算（元）')
  await expect(min.locator('option', { hasText: '¥20' })).toHaveCount(1)
  await expect(max.locator('option', { hasText: '¥100' })).toHaveCount(1)
  await min.selectOption('20')
  await max.selectOption('15')
  await expect(page.getByRole('alert')).toHaveText('最低预算不能高于最高预算。')
  await expect(start).toBeDisabled()
  await max.selectOption('25')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(start).toBeEnabled()

  const floor = page.getByLabel('楼层')
  await expect(floor.locator('option', { hasText: '1 层' })).toHaveCount(1)
  await floor.selectOption('1 层')
  await page.getByRole('button', { name: '楼层 1 层 ×' }).click()
  await expect(floor).toHaveValue('')
  const tags = page.getByLabel('口味标签')
  const tag = (await tags.locator('option').allTextContents()).find(
    (value) => value === '清淡' || value === '微辣',
  )
  expect(tag).toBeTruthy()
  if (!tag) return
  await tags.selectOption(tag)
  await page.getByRole('button', { name: `${tag} ×` }).click()
  await expect(page.getByRole('button', { name: `${tag} ×` })).toHaveCount(0)
})

test('个人中心按需加载', async ({ page }) => {
  await page.goto('/profile')
  await login(page, '学生甲')
  let requests = 0
  page.on('request', (r) => {
    if (r.url().includes('/me/submissions?')) requests++
  })
  await page.goto('/profile')
  await expect(page.locator('#favorites')).toBeVisible()
  expect(requests).toBe(0)
  const nav = page.locator('.profile-stats')
  await nav.getByText('我的投稿').click()
  await page.getByLabel('投稿状态').selectOption('APPROVED')
  await expect(page.locator('.submission-item').first()).toBeVisible()
  await expect(page.locator('.submission-item .status:not(.approved)')).toHaveCount(0)
  await nav.getByText('我的收藏').click()
  await expect(page.locator('#submissions')).toHaveCount(0)
  await nav.getByText('我的投稿').click()
  await expect(page.getByLabel('投稿状态')).toHaveValue('APPROVED')
  expect(requests).toBe(2)
})

test('目录、投稿和收藏共用数字分页，末页取消收藏后回退', async ({ page }) => {
  await page.goto('/profile#submissions')
  await login(page, '学生甲')
  const pager = page.getByRole('navigation', { name: '列表分页' })
  const size = pager.getByLabel('每页条数')
  await expect(page.locator('.submission-item.dish-card')).toHaveCount(4)
  await expect(size.locator('option')).toHaveText(['4', '8', '12', '16', '20'])
  const columns = () =>
    page
      .locator('.dish-grid--compact')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  expect(await columns()).toBe(4)
  await page.setViewportSize({ width: 768, height: 900 })
  expect(await columns()).toBe(2)
  await page.setViewportSize({ width: 360, height: 760 })
  expect(await columns()).toBe(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await pager.getByRole('button', { name: '第 2 页' }).click()
  await expect(page.locator('.submission-item').first()).toBeVisible()
  await size.selectOption('8')
  await expect(page.locator('.submission-item').nth(5)).toBeVisible()
  await expect(pager.locator('[aria-current]')).toHaveText('1')

  await page.goto('/explore')
  await expect(page.locator('.dish-card')).toHaveCount(4)
  await size.selectOption('20')
  await expect(page.locator('.dish-card').nth(5)).toBeVisible()
  await page.reload()
  await expect(size).toHaveValue('20')

  const response = await page.request.get('/api/v1/dishes?pageSize=5')
  const { items } = (await response.json()).data
  await page.route('**/api/v1/me/favorites', async (route) => {
    await route.fulfill({
      json: { data: { items, page: 1, pageSize: items.length, total: items.length }, message: '' },
    })
  })
  await page.route('**/api/v1/me/favorites/*', async (route) => {
    items.pop()
    await route.fulfill({ json: { data: null, message: '' } })
  })
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/profile#favorites')
  await expect(page.locator('.dish-card')).toHaveCount(4)
  await expect(pager.evaluate((el) => el.scrollWidth <= el.clientWidth)).resolves.toBe(true)
  await pager.getByRole('button', { name: '下一页' }).click()
  await expect(page.locator('.dish-card')).toHaveCount(1)
  await page.getByRole('button', { name: /^取消收藏/ }).click()
  await expect(page.locator('.dish-card')).toHaveCount(4)
  await expect(pager).toHaveCount(0)
})

test('长目录显示首尾页和省略号，窄屏可直接跳到末页', async ({ page }) => {
  await page.route('**/api/v1/dishes?*', async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    json.data.total = 408
    json.data.page = Number(new URL(route.request().url()).searchParams.get('page'))
    await route.fulfill({ response, json })
  })
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/explore')
  const pager = page.getByRole('navigation', { name: '列表分页' })
  await expect(pager.getByText('…')).toHaveCount(1)
  await pager.getByLabel('第 102 页').click()
  await expect(pager.locator('[aria-current]')).toHaveText('102')
  await pager.getByLabel('上一页').click()
  await expect(pager.locator('[aria-current]')).toHaveText('101')
  expect(await pager.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('开始抽签和连续两次换一道均播放揭盖动画', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/today')
  await login(page, '学生甲')
  await page.evaluate(() => {
    document.addEventListener('animationstart', (event) => {
      if (event.animationName === 'uncover') {
        const root = document.documentElement
        root.dataset.reveals = String(Number(root.dataset.reveals || 0) + 1)
      }
    })
  })
  for (let i = 1; i <= 3; i++) {
    await page.getByRole('button', { name: i === 1 ? '开始抽签' : '换一道', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-reveals', String(i))
    await page
      .locator('.cloche')
      .evaluate((el) =>
        Promise.all(el.getAnimations().map((a) => a.finished.then(() => undefined))),
      )
  }
})

test('收起菜品偏好后仍可展开更多筛选、抽签和换菜', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/today')
  await login(page, '学生甲')
  const toggle = page.getByRole('button', { name: '菜品偏好' })
  const max = page.getByLabel('最高预算（元）')
  await max.selectOption('100')
  await toggle.click()
  await expect(max).toBeHidden()
  const more = page.getByRole('button', { name: '更多筛选' })
  await more.click()
  await expect(page.getByLabel('楼层')).toBeVisible()
  await more.click()
  await page.getByRole('button', { name: '开始抽签' }).click()
  const dish = page.locator('.m01-result-name h3')
  const first = await dish.innerText()
  await page.getByRole('button', { name: '换一道' }).click()
  await expect(dish).not.toHaveText(first)
  await expect(more).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.click()
  await expect(max).toHaveValue('100')
})
