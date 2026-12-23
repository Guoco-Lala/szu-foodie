import { Router } from 'express'
import { z } from 'zod'
import { legacyDishLocation, standardCafeteria } from '../src/types/cafeterias'
import {
  dishDescription,
  dishSummary,
  rowText,
  transaction,
  type Database,
  type Row,
} from './database'
import { bodyRecord, conflict, forbidden, notFound, pagination, positiveId, send } from './http'
import { requireViewer } from './session'

const text = z.string().trim().min(1).max(60)
export const dishFieldsSchema = z.object({
  name: text,
  campus: text.optional(),
  cafeteria: text.refine((value) => standardCafeteria(value) !== undefined),
  floor: text,
  window: text,
  priceFen: z.number().int().nonnegative().max(1000000),
  tags: z.array(z.string().trim().min(1).max(20)).max(10),
  mealSlots: z
    .array(z.enum(['LUNCH', 'DINNER']))
    .min(1)
    .max(2)
    .optional(),
  description: z.string().trim().min(1).max(1000),
})
export const draftSchema = dishFieldsSchema.extend({
  imageId: z.number().int().positive(),
  version: z.number().int().positive().optional(),
})

function submission(db: Database, row: Row) {
  return {
    ...dishSummary(db, row),
    description: dishDescription(row),
    ownerId: row.owner_id,
    status: row.status,
    version: row.version,
    reason: row.reason,
    updatedAt: row.updated_at,
  }
}

function validateRelations(
  db: Database,
  input: z.infer<typeof draftSchema>,
  ownerId: number,
  id = 0,
  campus = input.campus ?? defaultCampus,
) {
  const image = db
    .prepare('SELECT id FROM images WHERE id = ? AND owner_id = ?')
    .get(input.imageId, ownerId)
  if (!image) forbidden('请选择本人上传的图片。')
  ensureUniqueDish(db, input, id, campus)
}

const defaultCampus = '粤海'

export function ensureUniqueDish(
  db: Database,
  input: z.infer<typeof dishFieldsSchema>,
  id: number,
  campus: string,
) {
  const duplicate = db
    .prepare(
      'SELECT id FROM dishes WHERE campus = ? AND cafeteria = ? AND floor = ? AND window = ? AND name = ? AND id != ?',
    )
    .get(campus, input.cafeteria, input.floor, input.window, input.name, id)
  if (duplicate) conflict('相同位置已有同名菜品，请核对菜名和窗口。')
}
export function standardizeDishLocation<T extends { cafeteria: string; window: string }>(
  input: T,
): T {
  return { ...input, ...legacyDishLocation(input.cafeteria, input.window) }
}

export function replaceDishMeals(db: Database, id: number, mealSlots: readonly string[]) {
  db.prepare('DELETE FROM dish_meals WHERE dish_id = ?').run(id)
  for (const meal of new Set(mealSlots))
    db.prepare('INSERT INTO dish_meals VALUES (?, ?)').run(id, meal)
}

export function submissionRoutes(db: Database) {
  const router = Router()
  router.get('/me/submissions/:id', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const row = db
      .prepare('SELECT * FROM dishes WHERE id = ? AND owner_id = ?')
      .get(positiveId(req.params.id, '投稿编号'), viewer.id)
    if (!row) notFound('找不到本人的投稿。')
    send(res, submission(db, row))
  })
  router.get('/me/submissions', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const { page, pageSize, offset } = pagination(req)
    const status =
      z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional().parse(req.query.status) ?? null
    const from = 'FROM dishes WHERE owner_id = ? AND (? IS NULL OR status = ?)'
    const rows = db
      .prepare(`SELECT * ${from} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`)
      .all(viewer.id, status, status, pageSize, offset)
    const count = db.prepare(`SELECT COUNT(*) AS total ${from}`).get(viewer.id, status, status)
    send(res, {
      items: rows.map((row) => submission(db, row)),
      page,
      pageSize,
      total: count?.total,
    })
  })
  router.post('/dishes', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const input = standardizeDishLocation(draftSchema.parse(bodyRecord(req)))
    const result = transaction(db, () => {
      validateRelations(db, input, viewer.id)
      const created = db
        .prepare(
          "INSERT INTO dishes (id, name, campus, cafeteria, floor, window, price_fen, tags, image_id, description, owner_id, status, updated_at) VALUES ((SELECT MAX(COALESCE((SELECT MAX(id) FROM dishes), 0), COALESCE((SELECT MAX(id) FROM deleted_dishes), 0)) + 1), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)",
        )
        .run(
          input.name,
          input.campus ?? defaultCampus,
          input.cafeteria,
          input.floor,
          input.window,
          input.priceFen,
          JSON.stringify(input.tags),
          input.imageId,
          input.description,
          viewer.id,
          new Date().toISOString(),
        )
      const id = Number(created.lastInsertRowid)
      replaceDishMeals(db, id, input.mealSlots ?? ['LUNCH', 'DINNER'])
      return { id, status: 'PENDING', version: 1 }
    })
    send(res, result, 201)
  })
  router.put('/dishes/:id', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const id = positiveId(req.params.id, '菜品编号')
    const input = standardizeDishLocation(draftSchema.parse(bodyRecord(req)))
    const result = transaction(db, () => {
      const current = db.prepare('SELECT * FROM dishes WHERE id = ?').get(id)
      if (!current) notFound('投稿不存在。')
      if (current.owner_id !== viewer.id) forbidden()
      if (current.status !== 'REJECTED' || current.version !== input.version)
        conflict('投稿状态或版本已变化，请重新加载。')
      const campus = input.campus ?? rowText(current.campus)
      validateRelations(db, input, viewer.id, id, campus)
      db.prepare(
        "UPDATE dishes SET name=?, campus=?, cafeteria=?, floor=?, window=?, price_fen=?, tags=?, image_id=?, description=?, status='PENDING', version=version+1, reason=NULL, reviewer_id=NULL, updated_at=? WHERE id=?",
      ).run(
        input.name,
        campus,
        input.cafeteria,
        input.floor,
        input.window,
        input.priceFen,
        JSON.stringify(input.tags),
        input.imageId,
        input.description,
        new Date().toISOString(),
        id,
      )
      if (input.mealSlots) replaceDishMeals(db, id, input.mealSlots)
      return { id, status: 'PENDING', version: Number(current.version) + 1 }
    })
    send(res, result)
  })
  return router
}
