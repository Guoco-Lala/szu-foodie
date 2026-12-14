import { expect, it } from 'vitest'
import { testApi } from './support'

it('U-R2：审核权、必填理由、重交后的旧版本和并发重复审批', async () => {
  const api = await testApi()
  try {
    const owner = await api.asUser(1)
    const admin = await api.asUser(6)
    const otherSession = await api.asUser(6)
    const path = '/admin/dishes/105/review'
    const list = '/admin/dishes'
    const candidates = '/dishes/candidates?meal=DINNER&q=砂锅豆腐'
    const approve = (version: number) => ({
      method: 'POST',
      json: { decision: 'APPROVE', version },
    })
    const reject = (reason: string) => ({
      method: 'POST',
      json: { decision: 'REJECT', version: 1, reason },
    })

    expect((await api.call(list)).status).toBe(401)
    expect((await owner(list)).status).toBe(403)
    expect((await owner(path, approve(1))).status).toBe(403)
    expect((await admin(path, reject(' '))).status).toBe(400)
    expect(await (await admin(list)).json()).toMatchObject({
      data: { items: [{ id: 105, status: 'PENDING', version: 1 }] },
    })
    expect(await (await admin(path, reject(' 请补全窗口信息 '))).json()).toMatchObject({
      data: { id: 105, reason: '请补全窗口信息', status: 'REJECTED', reviewerId: 6 },
    })
    expect((await api.call('/dishes/105')).status).toBe(404)
    expect(await (await owner(candidates)).json()).toMatchObject({ data: { items: [] } })
    expect((await admin(path, approve(1))).status).toBe(409)

    api.db
      .prepare(
        "UPDATE dishes SET status = 'PENDING', reason = NULL, reviewer_id = NULL, version = 2 WHERE id = 105",
      )
      .run()
    expect((await admin(path, approve(1))).status).toBe(409)
    expect(await (await admin(list)).json()).toMatchObject({
      data: { items: [{ id: 105, version: 2, reason: null }] },
    })
    const results = await Promise.all([admin(path, approve(2)), otherSession(path, approve(2))])
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(await (await api.call('/dishes/105')).json()).toMatchObject({ data: { id: 105 } })
    expect(await (await owner(candidates)).json()).toMatchObject({
      data: { items: [{ id: 105 }], total: 1 },
    })
  } finally {
    await api.close()
  }
})
