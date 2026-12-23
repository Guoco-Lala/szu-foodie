import { Router } from 'express'
import { z } from 'zod'
import { dishStatuses, type ReviewDecision, type ReviewDish } from '../src/types/foodie'
import {
  dishDescription,
  dishSummary,
  rowNumber,
  rowText,
  transaction,
  type Database,
  type Row,
} from './database'
import {
  badRequest,
  bodyRecord,
  conflict,
  forbidden,
  notFound,
  pagination,
  positiveId,
  send,
  textField,
} from './http'
import { requireViewer } from './session'
import {
  dishFieldsSchema,
  ensureUniqueDish,
  replaceDishMeals,
  standardizeDishLocation,
} from './submissions'

const reviewSelect =
  'SELECT d.*, u.nickname AS owner_nickname FROM dishes d JOIN users u ON u.id = d.owner_id'

function toReviewDish(db: Database, row: Row): ReviewDish {
  const status = dishStatuses.find((entry) => entry === row.status)
  if (!status) throw new Error('数据库审核状态无效')
  return {
    ...dishSummary(db, row),
    description: dishDescription(row),
    ownerId: rowNumber(row.owner_id),
    ownerNickname: rowText(row.owner_nickname),
    status,
    version: rowNumber(row.version),
    reason: row.reason === null ? null : rowText(row.reason),
    reviewerId: row.reviewer_id === null ? null : rowNumber(row.reviewer_id),
    submittedAt: row.submitted_at === null ? null : rowText(row.submitted_at),
    updatedAt: rowText(row.updated_at),
  }
}

function readDecision(value: Record<string, unknown>): ReviewDecision {
  if (typeof value.version !== 'number') badRequest('申请版本必须为正整数。')
  const version = positiveId(value.version, '申请版本')
  if (value.decision === 'APPROVE') return { decision: value.decision, version }
  if (value.decision === 'REJECT') {
    return { decision: value.decision, version, reason: textField(value.reason, '驳回原因', 500) }
  }
  badRequest('请选择通过或驳回。')
}

function review(
  db: Database,
  dishId: number,
  reviewerId: number,
  decision: ReviewDecision,
  timestamp: string,
) {
  return transaction(db, () => {
    const isApproval = decision.decision === 'APPROVE'
    const result = db
      .prepare(
        `
      UPDATE dishes SET status = ?, reason = ?, reviewer_id = ?, updated_at = ?
      WHERE id = ? AND status = 'PENDING' AND version = ?
    `,
      )
      .run(
        isApproval ? 'APPROVED' : 'REJECTED',
        isApproval ? null : decision.reason,
        reviewerId,
        timestamp,
        dishId,
        decision.version,
      )
    const row = db.prepare(`${reviewSelect} WHERE d.id = ?`).get(dishId)
    if (!row) notFound('没有找到该投稿。')
    if (result.changes !== 1) conflict('审核状态或申请版本已变化，请刷新后核对最新资料。')
    return toReviewDish(db, row)
  })
}

const versionSchema = z.object({ version: z.number().int().positive() })
const editSchema = dishFieldsSchema.extend({
  ...versionSchema.shape,
  imageId: z.number().int().positive().nullable(),
})

function reviewRow(db: Database, id: number) {
  const row = db.prepare(`${reviewSelect} WHERE d.id = ?`).get(id)
  if (!row) notFound('没有找到该菜品。')
  return row
}

function checkVersion(row: Row, version: number) {
  if (row.version !== version) conflict('菜品资料已有更新，请重新加载后操作。')
}

function editDish(
  db: Database,
  id: number,
  adminId: number,
  input: z.infer<typeof editSchema>,
  timestamp: string,
) {
  return transaction(db, () => {
    const row = reviewRow(db, id)
    checkVersion(row, input.version)
    if (input.imageId !== row.image_id) {
      const owned = db
        .prepare('SELECT id FROM images WHERE id = ? AND owner_id = ?')
        .get(input.imageId, adminId)
      if (!owned) forbidden('替换时请选择本人上传的图片。')
    }
    const campus = input.campus ?? rowText(row.campus)
    ensureUniqueDish(db, input, id, campus)
    db.prepare(
      `UPDATE dishes SET name=?, campus=?, cafeteria=?, floor=?, window=?, price_fen=?,
        tags=?, image_id=?, description=?, version=version+1, updated_at=? WHERE id=?`,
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
      timestamp,
      id,
    )
    if (input.mealSlots) replaceDishMeals(db, id, input.mealSlots)
    return toReviewDish(db, reviewRow(db, id))
  })
}

function removeDish(db: Database, id: number, version: number) {
  transaction(db, () => {
    checkVersion(reviewRow(db, id), version)
    db.prepare('DELETE FROM meal_choices WHERE dish_id = ?').run(id)
    db.prepare('DELETE FROM dishes WHERE id = ?').run(id)
    // Keep old links from resolving to a later submission with the same SQLite row ID.
    db.prepare('INSERT INTO deleted_dishes (id) VALUES (?)').run(id)
  })
}

export function moderationRoutes(db: Database, now: () => Date) {
  const router = Router()
  router.get('/admin/dishes', (req, res) => {
    requireViewer(db, req, 'ADMIN')
    const rawStatus = req.query.status ?? 'PENDING'
    const status = dishStatuses.find((entry) => entry === rawStatus)
    if (!status) badRequest('请选择有效的审核状态。')
    const { page, pageSize, offset } = pagination(req)
    const rows = db
      .prepare(
        `
      ${reviewSelect} WHERE d.status = ?
      ORDER BY d.updated_at DESC, d.id ASC LIMIT ? OFFSET ?
    `,
      )
      .all(status, pageSize, offset)
    const result = db.prepare('SELECT COUNT(*) AS total FROM dishes WHERE status = ?').get(status)
    send(res, {
      items: rows.map((row) => toReviewDish(db, row)),
      page,
      pageSize,
      total: rowNumber(result?.total ?? null),
    })
  })
  router.get('/admin/dishes/:id', (req, res) => {
    requireViewer(db, req, 'ADMIN')
    send(res, toReviewDish(db, reviewRow(db, positiveId(req.params.id, '菜品编号'))))
  })
  router.put('/admin/dishes/:id', (req, res) => {
    const viewer = requireViewer(db, req, 'ADMIN')
    const id = positiveId(req.params.id, '菜品编号')
    send(
      res,
      editDish(
        db,
        id,
        viewer.id,
        standardizeDishLocation(editSchema.parse(bodyRecord(req))),
        now().toISOString(),
      ),
    )
  })
  router.delete('/admin/dishes/:id', (req, res) => {
    requireViewer(db, req, 'ADMIN')
    const id = positiveId(req.params.id, '菜品编号')
    removeDish(db, id, versionSchema.parse(bodyRecord(req)).version)
    send(res, null)
  })
  router.post('/admin/dishes/:id/review', (req, res) => {
    const viewer = requireViewer(db, req, 'ADMIN')
    const dishId = positiveId(req.params.id, '菜品编号')
    send(res, review(db, dishId, viewer.id, readDecision(bodyRecord(req)), now().toISOString()))
  })
  return router
}
