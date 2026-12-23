import { expect, it } from 'vitest'
import { topDishes } from '../../mock-server/rankings'
import { testApi, withDatabase } from './support'

it('U-R1：第五人上榜，改分后人数、星级分布和个人评分同步', async () => {
  const api = await testApi()
  try {
    const student = await api.asUser(2)
    const admin = await api.asUser(6)
    const ranking = '/rankings'
    const path = '/dishes/101/rating'
    const rating = (score: number) => ({ method: 'PUT', json: { score } })
    expect(await (await api.call(ranking)).json()).toMatchObject({ data: { items: [] } })
    expect((await api.call(path, rating(5))).status).toBe(401)
    expect((await admin(path, rating(5))).status).toBe(403)
    expect((await student(path, rating(2.5))).status).toBe(400)
    expect((await student('/dishes/105/rating', rating(5))).status).toBe(404)
    expect(await (await student(path, rating(5))).json()).toMatchObject({
      data: { myScore: 5, average: 4.2, count: 5, distribution: { 1: 0, 2: 0, 3: 1, 4: 2, 5: 2 } },
    })
    expect(await (await api.call(ranking)).json()).toMatchObject({
      data: { items: [{ id: 101, average: 4.2, count: 5 }] },
    })
    expect(await (await student(path, rating(1))).json()).toMatchObject({
      data: { myScore: 1, average: 3.4, count: 5, distribution: { 1: 1, 2: 0, 3: 1, 4: 2, 5: 1 } },
    })
    expect(await (await api.call(ranking)).json()).toMatchObject({
      data: { items: [{ id: 101, average: 3.4, count: 5 }] },
    })
    expect(await (await student('/me/ratings')).json()).toMatchObject({
      data: { items: [{ dish: { id: 101 }, score: 1 }], total: 1 },
    })
    const another = await api.asUser(1)
    expect(await (await another('/me/ratings')).json()).toMatchObject({
      data: { items: [{ dish: { id: 101 }, score: 4 }], total: 1 },
    })
  } finally {
    await api.close()
  }
})

it('U-R1：先按原始均分，再按人数和 ID；返回食堂所有达标菜品，包含第十一名以后', () => {
  const db = withDatabase()
  try {
    const user = db.prepare("INSERT INTO users (id, nickname, role) VALUES (?, ?, 'STUDENT')")
    for (const id of [7, 8, 9]) user.run(id, `评分样本${id}`)
    const dish = db.prepare(`
      INSERT INTO dishes (id, name, campus, cafeteria, floor, window, price_fen, owner_id, status, updated_at)
      VALUES (?, ?, '粤海', ?, '1 层', '样本窗口', 1000, 1, ?, '2026-12-12T00:00:00Z')
    `)
    const rate = db.prepare("INSERT INTO ratings VALUES (?, ?, ?, '2026-12-12T00:00:00Z')")
    const supply = db.prepare("INSERT INTO dish_meals VALUES (?, 'LUNCH')")
    function add(id: number, scores: number[], cafeteria = '排序食堂', status = 'APPROVED') {
      dish.run(id, `排序样例${id}`, cafeteria, status)
      supply.run(id)
      const students = [1, 2, 3, 4, 5, 7, 8, 9]
      students
        .slice(0, scores.length)
        .forEach((student, index) => rate.run(student, id, scores[index]))
    }
    add(200, [4, 4, 4, 4, 4, 5])
    add(201, [4, 4, 4, 4, 5])
    add(202, [4, 4, 4, 4, 4, 4])
    add(203, [4, 4, 4, 4, 4])
    add(204, [4, 4, 4, 4, 4])
    for (let id = 205; id < 215; id += 1) add(id, [3, 3, 3, 3, 3])
    add(215, [5, 5, 5, 5, 5], '排序食堂', 'PENDING')
    add(216, [5, 5, 5, 5, 5], '另一个食堂')

    const result = topDishes(db, '排序食堂')
    expect(result.map(({ id }) => id)).toEqual([
      201, 200, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214,
    ])
    expect(result.slice(0, 2).map(({ average }) => average.toFixed(1))).toEqual(['4.2', '4.2'])
    expect(topDishes(db).map(({ id }) => id)[0]).toBe(216)
  } finally {
    db.close()
  }
})

it('U-R1：评论纯文本、非作者拒删、点赞与收藏分开且幂等', async () => {
  const api = await testApi(() => new Date('2026-12-12T01:00:00Z'))
  try {
    const author = await api.asUser(1)
    const other = await api.asUser(2)
    const path = '/dishes/101/comments'
    const comment = (content: string) => ({ method: 'POST', json: { content } })
    expect((await author(path, comment('   '))).status).toBe(400)
    expect((await author(path, comment('香'.repeat(501)))).status).toBe(400)
    expect((await author(path, comment('  <b>味道不错</b>  '))).status).toBe(201)
    expect((await author(path, comment('第二条'))).status).toBe(201)
    expect(await (await api.call(`${path}?page=1&pageSize=1`)).json()).toMatchObject({
      data: { items: [{ id: 2, content: '第二条' }], total: 2, pageSize: 1 },
    })
    expect(await (await api.call(`${path}?page=2&pageSize=1`)).json()).toMatchObject({
      data: { items: [{ id: 1, content: '<b>味道不错</b>' }] },
    })
    expect((await other(`${path}/1`, { method: 'DELETE' })).status).toBe(403)
    expect((await author('/dishes/102/comments/1', { method: 'DELETE' })).status).toBe(404)
    expect((await author(`${path}/1`, { method: 'DELETE' })).status).toBe(200)
    expect(await (await api.call(path)).json()).toMatchObject({
      data: { items: [{ id: 2 }], total: 1 },
    })

    const like = '/dishes/101/like'
    for (const method of ['PUT', 'PUT', 'DELETE', 'DELETE']) {
      const liked = method === 'PUT'
      expect(await (await author(like, { method })).json()).toMatchObject({
        data: { liked, likeCount: Number(liked) },
      })
    }
    expect(
      api.db.prepare('SELECT COUNT(*) AS total FROM favorites WHERE user_id = 1').get(),
    ).toEqual({ total: 3 })
  } finally {
    await api.close()
  }
})
