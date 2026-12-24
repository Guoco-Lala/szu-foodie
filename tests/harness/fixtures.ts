import { Router } from 'express'
import {
  dishSummary,
  mealFromValue,
  rowNumber,
  transaction,
  type Database,
} from '../../mock-server/database'
import {
  badRequest,
  conflict,
  textField,
  bodyRecord,
  notFound,
  pagination,
  positiveId,
  send,
} from '../../mock-server/http'
import { createSession, requireViewer, revokeSession } from '../../mock-server/session'
import { readFilterQuery } from '../../src/api/draw'
import type { DishFilters, DishSummary, Meal } from '../../src/types/foodie'

export const demoProfiles = [
  { id: 1, name: '学生甲', role: 'STUDENT' },
  { id: 2, name: '学生乙', role: 'STUDENT' },
  { id: 3, name: '学生丙', role: 'STUDENT' },
  { id: 4, name: '学生丁', role: 'STUDENT' },
  { id: 5, name: '学生戊', role: 'STUDENT' },
  { id: 6, name: '管理员', role: 'ADMIN' },
] as const

const fixtureDishes = [
  [101, '番茄鸡蛋面', 1000, ['清淡'], ['LUNCH', 'DINNER']],
  [102, '香菇滑鸡饭', 2000, ['微辣'], ['DINNER']],
  [103, '牛肉卷', 1500, ['微辣'], ['LUNCH']],
  [104, '鱼片粥', 900, ['清淡'], ['DINNER']],
  [105, '砂锅豆腐', 1800, ['清淡'], ['DINNER']],
  [106, '香辣拌面', 1600, ['微辣'], ['DINNER']],
  [107, '黑椒饭', 2100, ['微辣'], ['DINNER']],
  [108, '蒸蛋饭', 1600, ['清淡'], ['DINNER']],
] as const

export function seedFixtures(db: Database, reset = false) {
  transaction(db, () => {
    if (reset)
      db.exec(`
      DELETE FROM comments;
      DELETE FROM likes;
      DELETE FROM ratings;
      DELETE FROM meal_choices;
      DELETE FROM daily_choices;
      DELETE FROM favorites;
      DELETE FROM dish_meals;
      DELETE FROM dishes;
      DELETE FROM images;
      DELETE FROM sessions;
      DELETE FROM users;
    `)
    const timestamp = '2026-12-12T09:00:00.000Z'
    const insertUser = db.prepare('INSERT INTO users (id, nickname, role) VALUES (?, ?, ?)')
    for (const profile of demoProfiles) insertUser.run(profile.id, profile.name, profile.role)
    const insertDish = db.prepare(`
      INSERT INTO dishes
      (id, name, campus, cafeteria, floor, window, price_fen, tags, description, owner_id, status, updated_at)
      VALUES (?, ?, '粤海', ?, '1 层', ?, ?, ?, ?, 1, ?, ?)
    `)
    for (const [id, name, price, tags, meals] of fixtureDishes) {
      insertDish.run(
        id,
        name,
        id === 106 ? '示例二食堂' : '示例一食堂',
        `${id % 100} 号窗口`,
        price,
        JSON.stringify(tags),
        `${name}是课程演示菜品，实际供应以窗口为准。`,
        id === 105 ? 'PENDING' : 'APPROVED',
        timestamp,
      )
      for (const meal of meals) db.prepare('INSERT INTO dish_meals VALUES (?, ?)').run(id, meal)
    }
    const insertRating = db.prepare('INSERT INTO ratings VALUES (?, 101, ?, ?)')
    for (const [id, score] of [
      [1, 4],
      [3, 4],
      [4, 5],
      [5, 3],
    ])
      insertRating.run(id, score, timestamp)
    for (const id of [101, 102, 103]) db.prepare('INSERT INTO favorites VALUES (1, ?)').run(id)
  })
}

function matchesIdentity(dish: DishSummary, filters: DishFilters) {
  return (
    (!filters.q || dish.name.includes(filters.q)) &&
    (!filters.campus || dish.campus === filters.campus) &&
    (!filters.cafeteria || dish.cafeteria === filters.cafeteria) &&
    (!filters.floor || dish.floor === filters.floor)
  )
}

function matchesPreferences(dish: DishSummary, filters: DishFilters) {
  return (
    (filters.minFen === undefined || dish.priceFen >= filters.minFen) &&
    (filters.maxFen === undefined || dish.priceFen <= filters.maxFen) &&
    (!filters.tags?.length || filters.tags.some((tag) => dish.tags.includes(tag)))
  )
}

function matchingDishes(db: Database, filters: DishFilters, meal?: Meal, userId?: number) {
  if ((filters.minFen ?? 0) > (filters.maxFen ?? Infinity)) badRequest('最低价不能高于最高价。')
  const favoriteIds = new Set(
    db
      .prepare('SELECT dish_id FROM favorites WHERE user_id = ?')
      .all(userId ?? 0)
      .map((row) => rowNumber(row.dish_id)),
  )
  return db
    .prepare("SELECT * FROM dishes WHERE status = 'APPROVED' ORDER BY id")
    .all()
    .map((row) => dishSummary(db, row))
    .filter((dish) => matchesIdentity(dish, filters) && matchesPreferences(dish, filters))
    .filter((dish) => !meal || dish.mealSlots.includes(meal))
    .filter((dish) => !filters.favoritesOnly || favoriteIds.has(dish.id))
}

export function fixtureRoutes(db: Database, allowReset = false) {
  const router = Router()
  if (allowReset) {
    router.post('/fixture/reset', (_req, res) => {
      seedFixtures(db, true)
      send(res, null)
    })
  }
  addSubmissionFixtures(router, db)
  router.post('/fixture/login', (req, res) => {
    const { id } = bodyRecord(req)
    const profile = demoProfiles.find((item) => item.id === id)
    if (!profile) badRequest('请选择一个虚构测试账号。')
    revokeSession(db, req, res, false)
    createSession(db, res, profile.id, false)
    send(res, { id: profile.id, nickname: profile.name, role: profile.role })
  })
  router.post('/auth/logout', (req, res) => {
    revokeSession(db, req, res, false)
    send(res, null)
  })
  router.get('/me', (req, res) => send(res, requireViewer(db, req)))
  router.get('/dishes/candidates', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const url = new URL(req.originalUrl, 'http://localhost')
    const meal = mealFromValue(url.searchParams.get('meal'))
    const items = matchingDishes(db, readFilterQuery(url.searchParams), meal, viewer.id)
    send(res, { items, total: items.length })
  })
  router.get('/dishes', (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost')
    const { page, pageSize, offset } = pagination(req)
    const items = matchingDishes(db, readFilterQuery(url.searchParams))
    send(res, {
      items: items.slice(offset, offset + pageSize),
      page,
      pageSize,
      total: items.length,
    })
  })
  router.get('/dishes/cafeterias', (_req, res) => {
    send(
      res,
      db
        .prepare('SELECT DISTINCT cafeteria FROM dishes ORDER BY cafeteria')
        .all()
        .map((row) => row.cafeteria),
    )
  })
  router.get('/dishes/floors', (_req, res) => {
    send(
      res,
      db
        .prepare(
          "SELECT DISTINCT floor FROM dishes WHERE status = 'APPROVED' AND floor IS NOT NULL AND floor <> '' ORDER BY floor",
        )
        .all()
        .map((row) => row.floor),
    )
  })
  router.get('/dishes/tags', (_req, res) => {
    const rows = db.prepare("SELECT tags FROM dishes WHERE status = 'APPROVED'").all()
    const tags = rows.flatMap((row) => {
      const parsed: unknown = JSON.parse(String(row.tags ?? '[]'))
      return Array.isArray(parsed)
        ? parsed.filter((tag): tag is string => typeof tag === 'string' && tag.trim() !== '')
        : []
    })
    send(
      res,
      [...new Set(tags.map((tag) => tag.trim()))].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN')),
    )
  })
  router.get('/dishes/:id', (req, res) => {
    const id = positiveId(req.params.id, '菜品编号')
    const row = db.prepare("SELECT * FROM dishes WHERE id = ? AND status = 'APPROVED'").get(id)
    if (!row) notFound('找不到这道菜。')
    send(res, dishSummary(db, row))
  })
  return router
}

function addSubmissionFixtures(router: ReturnType<typeof Router>, db: Database) {
  router.get('/me/submissions', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const rows = db
      .prepare(
        'SELECT id, status, version, reason, window FROM dishes WHERE owner_id = ? AND id = 105',
      )
      .all(viewer.id)
    send(res, { items: rows, page: 1, pageSize: 20, total: rows.length })
  })
  router.put('/fixture/resubmit', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const window = textField(bodyRecord(req).window, '窗口', 40)
    const result = db
      .prepare(
        `
      UPDATE dishes SET window = ?, status = 'PENDING', version = version + 1,
        reason = NULL, reviewer_id = NULL, updated_at = ?
      WHERE id = 105 AND owner_id = ? AND status = 'REJECTED'
      RETURNING id, status, version
    `,
      )
      .get(window, new Date().toISOString(), viewer.id)
    if (!result) conflict('当前投稿不可重交。')
    send(res, result)
  })
}
