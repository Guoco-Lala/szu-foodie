import { expect, it } from 'vitest'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../../mock-server/database'
import { createApp } from '../../mock-server/app'
import { partnerRoutes } from '../../mock-server/partner'
import { seedDemo } from '../../mock-server/demo'

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'foodie-m02-'))
  const db = openDatabase()
  await seedDemo(db, directory)
  const server = createApp({ db, partnerRoutes: partnerRoutes(db, directory) }).listen(
    0,
    '127.0.0.1',
  )
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('测试端口无效')
  const url = `http://127.0.0.1:${address.port}/api/v1`
  async function call(path: string, method = 'GET', body?: unknown, cookie = '') {
    return fetch(url + path, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(body),
    })
  }
  async function login(nickname: string) {
    const response = await call('/auth/login', 'POST', { nickname, password: 'Foodie2026!' })
    expect(response.status).toBe(200)
    return response.headers.getSetCookie().at(-1)?.split(';')[0] ?? ''
  }
  async function close() {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
    db.close()
    await rm(directory, { recursive: true, force: true })
  }
  return { db, url, call, login, close }
}

it('U-C1 完整候选、预算端点、任一标签、分页与收藏隔离', async () => {
  const api = await setup()
  try {
    const a = await api.login('学生甲')
    const b = await api.login('学生乙')
    const query = '?meal=DINNER&cafeteria=示例一食堂&minFen=1000&maxFen=2000'
    const candidate = await api.call('/dishes/candidates' + query, 'GET', undefined, a)
    expect((await candidate.json()).data.items.map((dish: { id: number }) => dish.id)).toEqual([
      101, 102, 108,
    ])
    const page = await api.call('/dishes' + query + '&pageSize=2&page=2')
    expect((await page.json()).data.items.map((dish: { id: number }) => dish.id)).toEqual([108])
    const sorted = await api.call('/dishes' + query + '&sort=priceAsc')
    expect((await sorted.json()).data.items.map((dish: { id: number }) => dish.id)).toEqual([
      101, 108, 102,
    ])
    const tags = await api.call(
      '/dishes/candidates' + query + '&tags=清淡,微辣',
      'GET',
      undefined,
      a,
    )
    expect((await tags.json()).data.total).toBe(3)
    const favorite = '/dishes/candidates' + query + '&favoritesOnly=true'
    expect((await (await api.call(favorite, 'GET', undefined, a)).json()).data.total).toBe(2)
    expect((await (await api.call(favorite, 'GET', undefined, b)).json()).data.total).toBe(0)
    expect((await api.call('/dishes?minFen=2000&maxFen=1000')).status).toBe(400)
    expect((await api.call('/dishes?minFen=-1')).status).toBe(400)
    expect((await api.call('/dishes/candidates', 'GET', undefined, a)).status).toBe(400)
    expect((await api.call('/dishes/105')).status).toBe(404)
    for (let i = 0; i < 2; i++)
      expect((await api.call('/me/favorites/108', 'PUT', undefined, b)).status).toBe(200)
    expect(
      api.db.prepare('SELECT COUNT(*) AS total FROM favorites WHERE user_id=2').get()?.total,
    ).toBe(1)
  } finally {
    await api.close()
  }
})

it('U-C2/F2 图片校验与权限、重复检测、原作者重交和审核版本', async () => {
  const api = await setup()
  try {
    const a = await api.login('学生甲')
    const b = await api.login('学生乙')
    const admin = await api.login('管理员')
    const form = new FormData()
    form.set(
      'image',
      new Blob([await readFile('public/images/food.jpg')], { type: 'image/jpeg' }),
      'food.jpg',
    )
    const image = await fetch(api.url + '/images', {
      method: 'POST',
      headers: { Cookie: a },
      body: form,
    })
    expect(image.status).toBe(201)
    const imageId = (await image.json()).data.imageId
    const privateImage = '/images/' + imageId
    expect((await api.call(privateImage)).status).toBe(403)
    expect((await api.call(privateImage, 'GET', undefined, b)).status).toBe(403)
    expect((await api.call(privateImage, 'GET', undefined, admin)).status).toBe(200)
    const invalidImage = new FormData()
    invalidImage.set('image', new Blob(['fake'], { type: 'image/png' }), 'fake.png')
    expect(
      (
        await fetch(api.url + '/images', {
          method: 'POST',
          headers: { Cookie: a },
          body: invalidImage,
        })
      ).status,
    ).toBe(400)
    const draft = {
      name: '测试滑蛋饭',
      campus: '粤海',
      cafeteria: '示例一食堂',
      floor: '1 层',
      window: '99 号窗口',
      priceFen: 1800,
      tags: ['清淡'],
      mealSlots: ['DINNER'],
      imageId,
      description: '学生原创投稿',
    }
    expect((await api.call('/dishes', 'POST', { ...draft, mealSlots: [] }, a)).status).toBe(400)
    expect((await api.call('/dishes', 'POST', { ...draft, priceFen: -1 }, a)).status).toBe(400)
    expect((await api.call('/dishes', 'POST', draft, b)).status).toBe(403)
    const created = await api.call('/dishes', 'POST', draft, a)
    expect(created.status).toBe(201)
    const id = (await created.json()).data.id
    expect((await api.call('/dishes', 'POST', draft, a)).status).toBe(409)
    expect((await api.call('/dishes/' + id)).status).toBe(404)
    expect(
      (
        await api.call(
          `/admin/dishes/${id}/review`,
          'POST',
          { decision: 'REJECT', version: 1, reason: '请更新窗口' },
          admin,
        )
      ).status,
    ).toBe(200)
    expect((await api.call('/dishes/' + id, 'PUT', { ...draft, version: 1 }, b)).status).toBe(403)
    expect(
      (await api.call('/dishes/' + id, 'PUT', { ...draft, window: '100 号窗口', version: 1 }, a))
        .status,
    ).toBe(200)
    const revised = (await (await api.call('/me/submissions/' + id, 'GET', undefined, a)).json())
      .data
    expect(revised).toMatchObject({ id, version: 2, status: 'PENDING', reason: null })
    expect(
      (
        await api.call(
          `/admin/dishes/${id}/review`,
          'POST',
          { decision: 'APPROVE', version: 1 },
          admin,
        )
      ).status,
    ).toBe(409)
    expect(
      (
        await api.call(
          `/admin/dishes/${id}/review`,
          'POST',
          { decision: 'APPROVE', version: 2 },
          admin,
        )
      ).status,
    ).toBe(200)
    expect((await api.call('/dishes/' + id)).status).toBe(200)
    expect((await api.call(privateImage)).status).toBe(200)
  } finally {
    await api.close()
  }
})

it('注册只创建学生、密码哈希、重复账号与退出失效', async () => {
  const api = await setup()
  try {
    const account = { nickname: '新同学', password: 'Foodie2026!', role: 'ADMIN' }
    const response = await api.call('/auth/register', 'POST', account)
    expect(response.status).toBe(201)
    expect((await response.json()).data.role).toBe('STUDENT')
    expect(
      api.db.prepare('SELECT password_hash FROM users WHERE nickname=?').get(account.nickname)
        ?.password_hash,
    ).not.toBe(account.password)
    expect((await api.call('/auth/register', 'POST', account)).status).toBe(409)
    expect(
      (await api.call('/auth/login', 'POST', { ...account, password: 'incorrect' })).status,
    ).toBe(401)
    const cookie = response.headers.getSetCookie().at(-1)?.split(';')[0] ?? ''
    expect((await api.call('/me', 'GET', undefined, cookie)).status).toBe(200)
    expect((await api.call('/auth/logout', 'POST', undefined, cookie)).status).toBe(200)
    expect((await api.call('/me', 'GET', undefined, cookie)).status).toBe(401)
  } finally {
    await api.close()
  }
})
