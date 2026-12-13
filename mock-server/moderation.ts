import { Router } from 'express'
import { dishStatuses, type ReviewDecision, type ReviewDish } from '../src/types/foodie'
import { dishSummary, rowNumber, rowText, transaction, type Database, type Row } from './database'
import {
  badRequest,
  bodyRecord,
  conflict,
  notFound,
  pagination,
  positiveId,
  send,
  textField,
} from './http'
import { requireViewer } from './session'

const reviewSelect =
  'SELECT d.*, u.nickname AS owner_nickname FROM dishes d JOIN users u ON u.id = d.owner_id'

function toReviewDish(db: Database, row: Row): ReviewDish {
  const status = dishStatuses.find((entry) => entry === row.status)
  if (!status) throw new Error('数据库审核状态无效')
  return {
    ...dishSummary(db, row),
    description: rowText(row.description),
    ownerId: rowNumber(row.owner_id),
    ownerNickname: rowText(row.owner_nickname),
    status,
    version: rowNumber(row.version),
    reason: row.reason === null ? null : rowText(row.reason),
    reviewerId: row.reviewer_id === null ? null : rowNumber(row.reviewer_id),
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
  router.post('/admin/dishes/:id/review', (req, res) => {
    const viewer = requireViewer(db, req, 'ADMIN')
    const dishId = positiveId(req.params.id, '菜品编号')
    send(res, review(db, dishId, viewer.id, readDecision(bodyRecord(req)), now().toISOString()))
  })
  return router
}
