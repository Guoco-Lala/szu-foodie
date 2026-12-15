import { describe, expect, it, vi } from 'vitest'
import { drawNext, newRound, pickDishId } from '../../src/features/draw/round'
import { shanghaiDate } from '../../mock-server/meals'
import { testApi } from './support'

describe('U-D1 抽取下标', () => {
  it('空集合不读取随机源，单候选稳定，首尾可达', () => {
    const random = vi.fn(() => 0)
    expect(pickDishId([], random)).toBeUndefined()
    expect(random).not.toHaveBeenCalled()
    expect(pickDishId([101], () => 0.999999)).toBe(101)
    expect(pickDishId([101, 102, 108], random)).toBe(101)
    expect(pickDishId([101, 102, 108], () => 0.999999)).toBe(108)
  })
})

describe('U-D2 本轮和范围变化', () => {
  it('去重，整轮无重复，耗尽时保留最后一道', () => {
    let round = newRound([101, 102, 101, 108])
    const results = []
    for (const random of [0, 0.999999, 0]) {
      round = drawNext(round, () => random)
      results.push(round.result)
    }
    expect(results).toEqual([101, 108, 102])
    expect(drawNext(round)).toBe(round)
  })

  it('手动清空保持为空，切换范围时丢弃旧结果', () => {
    const dinner = drawNext(newRound([102, 108]), () => 0)
    const lunch = newRound([101, 103])
    const empty = newRound([])
    expect(dinner.result).toBe(102)
    expect(drawNext(lunch, () => 0.999999).result).toBe(103)
    expect(drawNext(empty)).toEqual({ remaining: [], result: undefined })
    expect(lunch.result).toBeUndefined()
    expect(newRound([102, 108]).remaining).toEqual([102, 108])
  })
})

describe('U-D3 餐食确认 API', () => {
  it('按上海日期保存，一餐一条，午晚和账号隔离，过期或失效不覆盖', async () => {
    let now = new Date('2026-12-12T15:59:58Z')
    const api = await testApi(() => now)
    try {
      const first = await api.asUser(1)
      const second = await api.asUser(2)
      const admin = await api.asUser(6)
      const date = '2026-12-12'
      const path = '/me/meals/today'
      const put = (meal: 'LUNCH' | 'DINNER', dishId: number) =>
        first(`${path}/${meal}`, { method: 'PUT', json: { date, dishId } })

      expect((await api.call(path)).status).toBe(401)
      expect((await admin(path)).status).toBe(403)
      expect(await (await first(path)).json()).toMatchObject({
        data: { date, LUNCH: null, DINNER: null },
      })
      expect((await put('LUNCH', 103)).status).toBe(200)
      const dinner = await (await put('DINNER', 101)).json()
      now = new Date('2026-12-12T15:59:59Z')
      expect(await (await put('DINNER', 101)).json()).toEqual(dinner)
      expect((await put('DINNER', 105)).status).toBe(409)
      expect((await put('DINNER', 103)).status).toBe(409)
      expect(await (await first(path)).json()).toMatchObject({
        data: { LUNCH: { dish: { id: 103 } }, DINNER: { dish: { id: 101 } } },
      })
      expect(await (await second(path)).json()).toMatchObject({
        data: { LUNCH: null, DINNER: null },
      })

      now = new Date('2026-12-12T16:00:00Z')
      expect(shanghaiDate(now)).toBe('2026-12-13')
      expect((await put('DINNER', 108)).status).toBe(409)
      expect(await (await first(path)).json()).toMatchObject({
        data: { date: '2026-12-13', LUNCH: null, DINNER: null },
      })
      expect(api.db.prepare('SELECT meal, dish_id FROM meal_choices ORDER BY meal').all()).toEqual([
        { meal: 'DINNER', dish_id: 101 },
        { meal: 'LUNCH', dish_id: 103 },
      ])
    } finally {
      await api.close()
    }
  })
})

it('统一选择兼容最近一条旧记录，新记录无需餐段且隔离学生', async () => {
  const now = new Date('2026-12-15T07:00:00.000Z')
  const api = await testApi(() => now)
  try {
    const a = await api.asUser(1)
    const b = await api.asUser(2)
    const day = shanghaiDate(now)
    const insert = api.db.prepare('INSERT INTO meal_choices VALUES (1, ?, ?, ?, ?)')
    insert.run(day, 'LUNCH', 103, '2026-12-15T04:30:00.000Z')
    insert.run(day, 'DINNER', 102, '2026-12-15T06:00:00.000Z')
    const endpoint = '/me/choice/today'
    expect(await (await a(endpoint)).json()).toMatchObject({
      data: { choice: { dish: { id: 102 } } },
    })
    expect(await (await b(endpoint)).json()).toMatchObject({ data: { choice: null } })
    const put = (dishId: number) => a(endpoint, { method: 'PUT', json: { date: day, dishId } })
    expect((await put(105)).status).toBe(409)
    expect((await put(103)).status).toBe(200)
    expect((await put(106)).status).toBe(200)
    expect(await (await a(endpoint)).json()).toMatchObject({
      data: { choice: { dish: { id: 106 } } },
    })
    expect(api.db.prepare('SELECT COUNT(*) AS count FROM daily_choices').get()?.count).toBe(1)
    expect(api.db.prepare('SELECT COUNT(*) AS count FROM meal_choices').get()?.count).toBe(2)
  } finally {
    await api.close()
  }
})
