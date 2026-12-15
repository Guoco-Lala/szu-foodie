import { expect, it } from 'vitest'
import { syncSourceComments } from '../../mock-server/source-dishes'
import { testApi } from './support'

it('来源补注由对方提交且可重跑，独立演示榜保留实际评分口径', async () => {
  const api = await testApi()
  try {
    const timestamp = '2026-12-15T06:00:00.000Z'
    const marker = '资料来源：微信公众号「深大考试君」《深大美食红黑榜》'
    const insert = api.db.prepare(`
      INSERT INTO dishes (id,name,campus,cafeteria,floor,window,price_fen,description,owner_id,status,updated_at)
      VALUES (?,?,'粤海','南区餐厅','1 层','窗口',1600,?,1,?,?)
    `)
    const dishes = ['烧鸭饭', '炒刀削牛肉面', '鸡肉石锅拌饭', '咖喱蛋包饭', '水煮肉片']
    dishes.forEach((name, index) => {
      insert.run(110 + index, name, marker, 'APPROVED', timestamp)
      api.db.prepare("INSERT INTO dish_meals VALUES (?, 'LUNCH')").run(110 + index)
    })
    insert.run(115, '猪杂粥', marker, 'PENDING', timestamp)
    insert.run(116, '捞面', '其他来源', 'APPROVED', timestamp)
    expect(syncSourceComments(api.db, timestamp)).toBe(5)
    expect(syncSourceComments(api.db, timestamp)).toBe(0)
    expect(api.db.prepare('SELECT user_id FROM comments WHERE dish_id = 110').get()).toMatchObject({
      user_id: 2,
    })
    api.db.prepare('UPDATE comments SET deleted_at = ? WHERE dish_id = 110').run(timestamp)
    expect(syncSourceComments(api.db, timestamp)).toBe(0)

    const rankings = await api.call('/rankings?cafeteria=南区餐厅')
    const { data } = await rankings.json()
    expect(data.items).toEqual([])
    expect(data.demoItems).toHaveLength(5)
    expect(data.demoItems).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 110, count: 5 })]),
    )
    const feedback = await api.call('/dishes/110/feedback')
    expect((await feedback.json()).data).toMatchObject({ count: 0, average: null })
    expect(
      api.db.prepare('SELECT COUNT(*) AS count FROM ratings WHERE dish_id >= 110').get(),
    ).toMatchObject({
      count: 0,
    })
  } finally {
    await api.close()
  }
})
