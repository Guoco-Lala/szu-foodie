import { expect, it } from 'vitest'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../../mock-server/database'
import { createApp } from '../../mock-server/app'
import { partnerRoutes } from '../../mock-server/partner'
import { migrateDishCafeterias } from '../../mock-server/cafeterias'
import { configureAdmin } from '../../mock-server/auth'
import { refreshDemoCatalog, seedDemo } from '../../mock-server/demo'

async function setup(showcase = false) {
  const directory = await mkdtemp(join(tmpdir(), 'foodie-m02-'))
  const db = openDatabase()
  await seedDemo(db, directory, showcase)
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
  return { db, url, call, login, close, directory }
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
    expect((await (await api.call('/dishes/floors')).json()).data).toEqual(['1 层'])
    expect((await (await api.call('/dishes/tags')).json()).data).toEqual(
      expect.arrayContaining(['清淡', '微辣']),
    )
    expect((await api.call('/dishes?minFen=2000&maxFen=1000')).status).toBe(400)
    expect((await api.call('/dishes?minFen=-1')).status).toBe(400)
    const unified = await api.call('/dishes/candidates', 'GET', undefined, a)
    expect((await unified.json()).data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 102 }),
        expect.objectContaining({ id: 103 }),
      ]),
    )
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
      cafeteria: '南区食堂',
      floor: '1 层',
      window: '99 号窗口',
      priceFen: 1800,
      tags: ['清淡'],
      mealSlots: ['DINNER'],
      imageId,
      description: '学生原创投稿',
    }
    expect(
      (await api.call('/dishes', 'POST', { ...draft, cafeteria: '无对应选项' }, a)).status,
    ).toBe(400)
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
    expect(revised).toMatchObject({
      id,
      version: 2,
      status: 'PENDING',
      reason: null,
      cafeteria: '南区餐厅',
    })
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

it('管理员编辑保留关联数据，删除保护版本并清理记录，旧编号不复用', async () => {
  const api = await setup()
  try {
    const student = await api.login('学生甲')
    const admin = await api.login('管理员')
    const path = '/admin/dishes/108'
    const timestamp = '2026-12-15T04:00:00.000Z'
    api.db.exec(`
      INSERT INTO meal_choices VALUES (1, '2026-12-15', 'DINNER', 108, '${timestamp}');
      INSERT INTO favorites VALUES (1, 108);
      INSERT INTO ratings VALUES (1, 108, 4, '${timestamp}');
      INSERT INTO likes VALUES (1, 108);
      INSERT INTO comments (user_id, dish_id, content, created_at)
      VALUES (1, 108, '测试保留评价', '${timestamp}');
      INSERT INTO images VALUES (2, 2, 'other.webp', 'image/webp');
    `)
    const dish = (await (await api.call(path, 'GET', undefined, admin)).json()).data
    const edit = { ...dish, cafeteria: '荔天餐厅', priceFen: 2500, mealSlots: ['LUNCH'] }
    expect((await api.call(path)).status).toBe(401)
    expect((await api.call(path, 'PUT', edit, student)).status).toBe(403)
    expect((await api.call(path, 'DELETE', { version: 1 }, student)).status).toBe(403)
    expect((await api.call(path, 'PUT', { ...edit, imageId: 2 }, admin)).status).toBe(403)
    const saved = await api.call(path, 'PUT', edit, admin)
    expect(saved.status).toBe(200)
    expect((await saved.json()).data).toMatchObject({
      version: 2,
      status: 'APPROVED',
      ownerId: 1,
      cafeteria: '荔天餐厅',
      mealSlots: ['LUNCH'],
    })
    expect((await api.call(path, 'PUT', edit, admin)).status).toBe(409)
    expect((await api.call(path, 'DELETE', { version: 1 }, admin)).status).toBe(409)
    expect(api.db.prepare('SELECT content FROM comments WHERE dish_id = 108').get()?.content).toBe(
      '测试保留评价',
    )
    expect(
      api.db.prepare('SELECT dish_id FROM meal_choices WHERE dish_id = 108').get(),
    ).toBeDefined()
    expect((await api.call(path, 'DELETE', { version: 2 }, admin)).status).toBe(200)
    expect((await api.call('/dishes/108')).status).toBe(404)
    for (const table of ['dish_meals', 'favorites', 'meal_choices', 'ratings', 'likes', 'comments'])
      expect(
        api.db.prepare(`SELECT dish_id FROM ${table} WHERE dish_id = 108`).get(),
      ).toBeUndefined()
    const created = await api.call('/dishes', 'POST', { ...edit, name: '删除后的新投稿' }, student)
    expect(created.status).toBe(201)
    expect((await created.json()).data.id).toBe(109)
    expect((await api.call('/images/1')).status).toBe(200)
    expect(api.db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
  } finally {
    await api.close()
  }
})

it('匿名会话探测、连续失败节流及公开部署管理员密码换发', async () => {
  const api = await setup()
  try {
    const previous = await api.login('管理员')
    expect((await api.call('/me')).status).toBe(401)
    expect(await (await api.call('/me?optional=true')).json()).toMatchObject({ data: null })
    const bad = { nickname: '学生乙', password: 'test-invalid' }
    for (let i = 0; i < 5; i++)
      expect((await api.call('/auth/login', 'POST', bad)).status).toBe(401)
    const limited = await api.call('/auth/login', 'POST', bad)
    expect(limited.status).toBe(429)
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0)
    await api.login('学生甲')
    configureAdmin(api.db, undefined, true)
    expect((await api.call('/me', 'GET', undefined, previous)).status).toBe(401)
    expect(
      (await api.call('/auth/login', 'POST', { nickname: '管理员', password: 'Foodie2026!' }))
        .status,
    ).toBe(401)
    const password = 'fixture-distinct-password'
    configureAdmin(api.db, password, true)
    const login = await api.call('/auth/login', 'POST', { nickname: '管理员', password })
    expect(login.status).toBe(200)
    configureAdmin(api.db, password, true)
    const cookie = login.headers.getSetCookie().at(-1)?.split(';')[0]
    expect((await api.call('/me', 'GET', undefined, cookie)).status).toBe(200)
  } finally {
    await api.close()
  }
})

it('演示目录升级补充三道榜单样例而保留真实菜品和既有评分', async () => {
  const api = await setup()
  try {
    api.db.prepare('UPDATE ratings SET score=2 WHERE user_id=1 AND dish_id=101').run()
    api.db.exec(`
      INSERT INTO dishes (id,name,campus,cafeteria,floor,window,price_fen,description,owner_id,status,updated_at)
      VALUES (110,'真实数据夹具','粤海','其他','1 层','1 号',1500,'保留已有数据',2,'APPROVED','2026-12-15T04:00:00Z');
    `)
    refreshDemoCatalog(api.db)
    refreshDemoCatalog(api.db)
    const publicRankings = await api.call('/rankings')
    const items: { id: number; count: number }[] = (await publicRankings.json()).data.items
    expect(items.map((item) => item.id).sort()).toEqual([101, 102, 108])
    expect(items.map((item) => item.count)).toEqual([5, 5, 5])
    expect(
      api.db.prepare('SELECT score FROM ratings WHERE user_id=1 AND dish_id=101').get()?.score,
    ).toBe(2)
    expect(
      api.db.prepare('SELECT COUNT(*) AS total FROM ratings WHERE dish_id=110').get()?.total,
    ).toBe(0)
    const lunch = await api.call('/dishes?meal=LUNCH')
    expect((await lunch.json()).data.total).toBe(5)
  } finally {
    await api.close()
  }
})

it('统一旧食堂名称，保留同名菜、门店和评价，旧筛选仍可用', async () => {
  const api = await setup()
  try {
    api.db.exec(`
      UPDATE dishes SET cafeteria = '南区餐厅' WHERE id = 101;
      INSERT INTO dishes (id, name, campus, cafeteria, floor, window, price_fen, owner_id, status, updated_at)
      VALUES
        (110, '番茄鸡蛋面', '粤海', '南区食堂', '1 层', '1 号窗口', 1000, 2, 'APPROVED', '2026-12-15'),
        (111, '炒螺蛳粉', '粤海', '老螺纪（外卖）', '楼层未注明', '外卖', 1700, 1, 'APPROVED', '2026-12-15'),
        (112, '孜然牛肉拌饭', '粤海', '小浩同学', '楼层未注明', '商家窗口未注明', 1900, 2, 'PENDING', '2026-12-15');
      INSERT INTO comments (user_id, dish_id, content, created_at) VALUES (1, 110, '保留测试评论', '2026-12-15');
    `)
    expect(migrateDishCafeterias(api.db)).toBe(10)
    expect(migrateDishCafeterias(api.db)).toBe(0)
    const records = api.db
      .prepare('SELECT id, cafeteria, window, version FROM dishes WHERE id >= 110 ORDER BY id')
      .all()
    expect(records).toEqual([
      { id: 110, cafeteria: '南区餐厅', window: '1 号窗口（原记录 110）', version: 2 },
      { id: 111, cafeteria: '外卖', window: '老螺纪', version: 2 },
      { id: 112, cafeteria: '其他', window: '小浩同学', version: 2 },
    ])
    const filtered = await api.call('/dishes?cafeteria=南区食堂')
    expect((await filtered.json()).data.items).toMatchObject([
      { id: 101, cafeteria: '南区餐厅' },
      { id: 110, cafeteria: '南区餐厅' },
    ])
    expect(api.db.prepare('SELECT content FROM comments WHERE dish_id = 110').get()).toMatchObject({
      content: '保留测试评论',
    })
    expect(api.db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
  } finally {
    await api.close()
  }
})

it('U-C3 展示型演示种子为示例菜品绑定不同图片，旧库可补齐且不覆盖已编辑菜品', async () => {
  const api = await setup(true)
  try {
    const response = await api.call('/dishes?pageSize=100')
    const items: { id: number; imageId: number | null; imageUrl: string | null }[] = (
      await response.json()
    ).data.items
    const demos = items.filter((dish) => [101, 102, 103, 104, 106, 107, 108].includes(dish.id))
    expect(demos).toHaveLength(7)
    expect(demos.every((dish) => typeof dish.imageId === 'number' && dish.imageUrl)).toBe(true)
    expect(new Set(demos.map((dish) => dish.imageId)).size).toBe(7)
    for (const dish of demos) {
      const image = api.db
        .prepare('SELECT storage_key FROM images WHERE id = ?')
        .get(dish.imageId) as { storage_key: string }
      const bytes = await readFile(join(api.directory, image.storage_key))
      expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]))
      const imageResponse = await api.call(String(dish.imageUrl).replace('/api/v1', ''))
      expect(imageResponse.status).toBe(200)
      expect(imageResponse.headers.get('content-type')).toContain('image/jpeg')
    }

    // 待审核示例菜的图片仍按权限控制：匿名 403，投稿人 200。
    const pending = api.db.prepare('SELECT image_id FROM dishes WHERE id = 105').get() as {
      image_id: number
    }
    expect(typeof pending.image_id).toBe('number')
    expect((await api.call('/images/' + pending.image_id)).status).toBe(403)
    const owner = await api.login('学生甲')
    expect((await api.call('/images/' + pending.image_id, 'GET', undefined, owner)).status).toBe(
      200,
    )

    // 已经迁移过但图片被清空的演示库：补齐绑定且不重复创建 images 行。
    api.db
      .prepare('UPDATE dishes SET image_id = NULL WHERE id IN (101,102,103,104,106,107,108)')
      .run()
    const before = api.db.prepare('SELECT COUNT(*) AS total FROM images').get()?.total
    refreshDemoCatalog(api.db, api.directory)
    const rebound = api.db
      .prepare('SELECT image_id FROM dishes WHERE id IN (101,102,103,104,106,107,108) ORDER BY id')
      .all() as { image_id: number | null }[]
    expect(rebound.every((row) => typeof row.image_id === 'number')).toBe(true)
    expect(api.db.prepare('SELECT COUNT(*) AS total FROM images').get()?.total).toBe(before)

    // 已被编辑（版本大于 1）的演示菜品不覆盖。
    api.db.prepare('UPDATE dishes SET version = 2, image_id = NULL WHERE id = 101').run()
    refreshDemoCatalog(api.db, api.directory)
    expect(api.db.prepare('SELECT image_id FROM dishes WHERE id = 101').get()).toEqual({
      image_id: null,
    })
  } finally {
    await api.close()
  }
})

it('A02 管理权限、统计、封禁时效与密码重置', async () => {
  const { db, call, login, close } = await setup()
  try {
    const path = '/admin/accounts'
    const admin = await login('管理员'),
      student = await login('学生甲')
    const list = () => call(path, 'GET', undefined, admin)
    expect((await call(path)).status).toBe(401)
    expect((await call(path, 'GET', undefined, student)).status).toBe(403)
    const data = await (await list()).text()
    expect(data).not.toContain('password_hash')
    const accounts = JSON.parse(data).data as { id: number; nickname: string }[]
    const id = accounts.find((a) => a.nickname === '学生甲')!.id
    const aid = accounts.find((a) => a.nickname === '管理员')!.id
    expect(accounts.find((a) => a.id === id)).toMatchObject(
      db
        .prepare(
          "SELECT count(*) total,count(case when status='APPROVED' then 1 end) approved FROM dishes WHERE owner_id=?",
        )
        .get(id)!,
    )
    const post = (body: unknown, cookie = admin, uid = id) =>
      call(path + '/' + uid, 'POST', body, cookie)
    const ban = { action: 'ban', days: 1, reason: '测试理由' }
    expect((await post(ban, student)).status).toBe(403)
    expect((await post(ban, admin, aid)).status).toBe(403)
    expect((await post({ ...ban, days: 0 })).status).toBe(400)
    const attempt = (password = 'Foodie2026!') =>
      call('/auth/login', 'POST', { nickname: '学生甲', password })
    const before = Date.now()
    expect((await post(ban)).status).toBe(200)
    expect(
      Number(db.prepare('SELECT until_ms FROM account_bans').get()?.until_ms),
    ).toBeGreaterThanOrEqual(before + 86400000)
    expect((await call('/me', 'GET', undefined, student)).status).toBe(401)
    expect(await (await attempt()).text()).toContain('测试理由')
    db.exec('UPDATE account_bans SET until_ms=1')
    expect((await attempt()).status).toBe(200)
    expect((await post({ action: 'ban', days: null })).status).toBe(200)
    expect((await attempt()).status).toBe(403)
    expect((await post({ action: 'unban' })).status).toBe(200)
    const cookie = await login('学生甲')
    const reset = { action: 'reset', password: 'example-only-123', adminPassword: 'wrongpass' }
    expect((await post(reset)).status).toBe(403)
    expect((await post({ ...reset, adminPassword: 'Foodie2026!' })).status).toBe(200)
    expect((await call('/me', 'GET', undefined, cookie)).status).toBe(401)
    expect((await attempt()).status).toBe(401)
    expect((await attempt(reset.password)).status).toBe(200)
  } finally {
    await close()
  }
})
