import { expect, test } from '@playwright/test'
import { login, unavailable } from './support'

test('F2 契约探针：驳回、所有权、重交、旧页冲突与公开候选', async ({ browser, request }, info) => {
  expect((await request.post('/api/v1/fixture/reset')).ok()).toBe(true)
  const admin = await browser.newPage()
  const stale = await browser.newPage()
  const owner = await browser.newPage()
  const other = await browser.newPage()
  try {
    await admin.goto('/admin/reviews')
    await login(admin, '管理员')
    await stale.goto('/admin/reviews')
    await login(stale, '管理员')
    await owner.goto('/login')
    await login(owner, '学生甲')
    await other.goto('/login')
    await login(other, '学生乙')
    const candidates = '/api/v1/dishes/candidates?meal=DINNER&q=砂锅豆腐'
    await expect(stale.getByText(/第 1 版/)).toBeVisible()
    expect((await request.get('/api/v1/dishes/105')).status()).toBe(404)
    expect(await (await other.request.get(candidates)).json()).toMatchObject({ data: { total: 0 } })

    const reason = admin.getByRole('textbox', { name: '驳回原因' })
    const reject = admin.getByRole('button', { name: '驳回投稿' })
    await expect(reject).toBeDisabled()
    await reason.fill('请补充新的食堂窗口。')
    await reject.click()
    await expect(admin.getByText('「砂锅豆腐」已驳回。')).toBeVisible()
    await admin.getByRole('button', { name: '已驳回', exact: true }).click()
    await expect(admin.getByText('请补充新的食堂窗口。')).toBeVisible()
    expect(await (await owner.request.get('/api/v1/me/submissions')).json()).toMatchObject({
      data: { items: [{ id: 105, status: 'REJECTED', reason: '请补充新的食堂窗口。' }] },
    })
    expect(await (await other.request.get('/api/v1/me/submissions')).json()).toMatchObject({
      data: { total: 0 },
    })
    const patch = { data: { window: '5A 号窗口' } }
    expect((await other.request.put('/api/v1/fixture/resubmit', patch)).status()).toBe(409)
    await owner.goto('/fixture/submission')
    await expect(owner.getByText('请补充新的食堂窗口。')).toBeVisible()
    const input = owner.getByRole('textbox', { name: '投稿窗口' })
    await input.fill('5A 号窗口')
    await owner.route('**/api/v1/fixture/resubmit', (route) => route.fulfill(unavailable), {
      times: 1,
    })
    await owner.getByRole('button', { name: '重交测试投稿' }).click()
    await expect(owner.getByRole('alert')).toHaveText(unavailable.json.message)
    await expect(input).toHaveValue('5A 号窗口')
    await owner.getByRole('button', { name: '重交测试投稿' }).click()
    await expect(owner.getByRole('status')).toHaveText('已提交第 2 版')
    expect(await (await other.request.get(candidates)).json()).toMatchObject({ data: { total: 0 } })

    stale.once('dialog', (dialog) => dialog.accept())
    await stale.getByRole('button', { name: '通过投稿' }).click()
    await expect(stale.getByRole('alert')).toContainText('申请版本已变化')
    await stale.getByRole('button', { name: '刷新审核资料' }).click()
    await expect(stale.getByText(/第 2 版/)).toBeVisible()
    await expect(stale.getByText('粤海 · 示例一食堂 · 1 层 · 5A 号窗口')).toBeVisible()
    await stale.screenshot({ path: info.outputPath('F2-重交后刷新审核资料.png'), fullPage: true })
    stale.once('dialog', (dialog) => dialog.accept())
    await stale.getByRole('button', { name: '通过投稿' }).click()
    await expect(stale.getByText('「砂锅豆腐」已通过。')).toBeVisible()

    expect(await (await request.get('/api/v1/dishes?q=砂锅豆腐')).json()).toMatchObject({
      data: { total: 1, items: [{ id: 105 }] },
    })
    expect(await (await other.request.get(candidates)).json()).toMatchObject({
      data: { total: 1, items: [{ id: 105 }] },
    })
    await other.goto('/today?meal=DINNER&q=砂锅豆腐')
    await other.getByRole('button', { name: '开始抽签' }).click()
    await expect(
      other.getByRole('region', { name: '抽签结果' }).getByRole('heading', { name: '砂锅豆腐' }),
    ).toBeVisible()
  } finally {
    await Promise.all([admin.close(), stale.close(), owner.close(), other.close()])
  }
})
