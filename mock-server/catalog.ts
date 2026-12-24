import { Router } from 'express'
import { z } from 'zod'
import { standardCafeteria } from '../src/types/cafeterias'
import { dishDescription, dishSummary, rowNumber, type Database } from './database'
import { badRequest, notFound, pagination, positiveId, send } from './http'
import { readViewer, requireViewer } from './session'
import type { DishFilters, DishSummary, Meal } from '../src/types/foodie'

const querySchema = z.object({
  q: z.string().max(100).optional(),
  campus: z.string().optional(),
  cafeteria: z
    .string()
    .transform((name) => standardCafeteria(name) ?? name)
    .optional(),
  floor: z.string().optional(),
  minFen: z.coerce.number().int().nonnegative().safe().optional(),
  maxFen: z.coerce.number().int().nonnegative().safe().optional(),
  meal: z.enum(['LUNCH', 'DINNER']).optional(),
  tags: z.string().optional(),
  favoritesOnly: z.enum(['true', 'false']).optional(),
  sort: z.enum(['default', 'priceAsc', 'priceDesc', 'newest']).optional(),
})

function sortDishes(items: DishSummary[], sort = 'default') {
  if (sort === 'priceAsc') return items.sort((a, b) => a.priceFen - b.priceFen || a.id - b.id)
  if (sort === 'priceDesc') return items.sort((a, b) => b.priceFen - a.priceFen || a.id - b.id)
  if (sort === 'newest') return items.sort((a, b) => b.id - a.id)
  return items
}

export function matchesIdentity(dish: DishSummary, filters: DishFilters) {
  return (
    (!filters.q || dish.name.includes(filters.q)) &&
    (!filters.campus || dish.campus === filters.campus) &&
    (!filters.cafeteria || dish.cafeteria === filters.cafeteria) &&
    (!filters.floor || dish.floor === filters.floor)
  )
}

export function matchesPreferences(dish: DishSummary, filters: DishFilters) {
  return (
    (filters.minFen === undefined || dish.priceFen >= filters.minFen) &&
    (filters.maxFen === undefined || dish.priceFen <= filters.maxFen) &&
    (!filters.tags?.length || filters.tags.some((tag) => dish.tags.includes(tag)))
  )
}

export function matchingDishes(db: Database, filters: DishFilters, meal?: Meal, userId = 0) {
  if ((filters.minFen ?? 0) > (filters.maxFen ?? Infinity)) badRequest('最低价不能高于最高价。')
  const favorites = new Set(
    db
      .prepare('SELECT dish_id FROM favorites WHERE user_id = ?')
      .all(userId)
      .map((row) => rowNumber(row.dish_id)),
  )
  return db
    .prepare("SELECT * FROM dishes WHERE status = 'APPROVED' ORDER BY id")
    .all()
    .map((row) => dishSummary(db, row))
    .filter((dish) => matchesIdentity(dish, filters) && matchesPreferences(dish, filters))
    .filter((dish) => !meal || dish.mealSlots.includes(meal))
    .filter((dish) => !filters.favoritesOnly || favorites.has(dish.id))
}

export function catalogRoutes(db: Database) {
  const router = Router()
  router.get(['/dishes', '/dishes/candidates'], (req, res) => {
    const input = querySchema.parse(req.query)
    const isCandidates = req.path.endsWith('/candidates')
    const viewer =
      isCandidates || input.favoritesOnly === 'true'
        ? requireViewer(db, req, 'STUDENT')
        : readViewer(db, req)
    const filters = {
      ...input,
      tags: input.tags
        ?.split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      favoritesOnly: input.favoritesOnly === 'true',
    }
    const items = matchingDishes(db, filters, input.meal, viewer?.id)
    if (isCandidates) return send(res, { items, total: items.length })
    sortDishes(items, input.sort)
    const { page: requestedPage, pageSize } = pagination(req)
    const page = Math.min(requestedPage, Math.max(1, Math.ceil(items.length / pageSize)))
    const offset = (page - 1) * pageSize
    send(res, {
      items: items.slice(offset, offset + pageSize),
      page,
      pageSize,
      total: items.length,
    })
  })
  router.get('/dishes/cafeterias', (_req, res) => {
    const rows = db
      .prepare("SELECT DISTINCT cafeteria FROM dishes WHERE status = 'APPROVED' ORDER BY cafeteria")
      .all()
    send(
      res,
      rows.map((row) => row.cafeteria),
    )
  })
  router.get('/dishes/floors', (_req, res) => {
    const rows = db
      .prepare(
        "SELECT DISTINCT floor FROM dishes WHERE status = 'APPROVED' AND floor IS NOT NULL AND floor <> '' ORDER BY floor",
      )
      .all()
    send(
      res,
      rows.map((row) => row.floor),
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
    const row = db
      .prepare(
        "SELECT d.*,u.nickname AS owner_nickname FROM dishes d JOIN users u ON u.id=d.owner_id WHERE d.id = ? AND d.status = 'APPROVED'",
      )
      .get(id)
    if (!row) notFound('找不到这道公开菜品。')
    send(res, {
      ...dishSummary(db, row),
      description: dishDescription(row),
      ownerNickname: row.owner_nickname,
      submittedAt: row.submitted_at,
    })
  })
  router.get('/me/favorites', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const items = matchingDishes(db, { favoritesOnly: true }, undefined, viewer.id)
    send(res, { items, page: 1, pageSize: Math.max(1, items.length), total: items.length })
  })
  router.put('/me/favorites/:id', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const id = positiveId(req.params.id, '菜品编号')
    if (!db.prepare("SELECT id FROM dishes WHERE id = ? AND status = 'APPROVED'").get(id))
      notFound('找不到这道公开菜品。')
    db.prepare('INSERT OR IGNORE INTO favorites VALUES (?, ?)').run(viewer.id, id)
    send(res, null)
  })
  router.delete('/me/favorites/:id', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND dish_id = ?').run(
      viewer.id,
      positiveId(req.params.id, '菜品编号'),
    )
    send(res, null)
  })
  return router
}
