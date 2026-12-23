import { Router } from 'express'
import { stars, type DishComment, type Distribution, type Star } from '../src/types/foodie'
import { dishSummary, rowNumber, rowText, transaction, type Database, type Row } from './database'
import {
  badRequest,
  bodyRecord,
  forbidden,
  notFound,
  pagination,
  positiveId,
  send,
  textField,
} from './http'
import { readViewer, requireViewer } from './session'

export const ratingColumns = `
  COUNT(*) AS count, AVG(score) AS average,
  SUM(score = 1) AS one, SUM(score = 2) AS two, SUM(score = 3) AS three,
  SUM(score = 4) AS four, SUM(score = 5) AS five
`

export function distribution(row: Row): Distribution {
  return {
    1: rowNumber(row.one ?? 0),
    2: rowNumber(row.two ?? 0),
    3: rowNumber(row.three ?? 0),
    4: rowNumber(row.four ?? 0),
    5: rowNumber(row.five ?? 0),
  }
}

function parseStar(value: unknown): Star | undefined {
  return stars.find((star) => star === value)
}

function requirePublicDish(db: Database, id: number) {
  if (!db.prepare("SELECT id FROM dishes WHERE id = ? AND status = 'APPROVED'").get(id)) {
    notFound('找不到这道公开菜品。')
  }
}

function ratingSummary(db: Database, dishId: number, userId?: number) {
  const row = db.prepare(`SELECT ${ratingColumns} FROM ratings WHERE dish_id = ?`).get(dishId)
  if (!row) throw new Error('无法读取评分统计')
  const myRating =
    userId === undefined
      ? undefined
      : db
          .prepare('SELECT score FROM ratings WHERE dish_id = ? AND user_id = ?')
          .get(dishId, userId)
  return {
    myScore: parseStar(myRating?.score) ?? null,
    average: row.average === null ? null : rowNumber(row.average),
    count: rowNumber(row.count),
    distribution: distribution(row),
  }
}

function likeSummary(db: Database, dishId: number, userId?: number) {
  const row = db
    .prepare(
      'SELECT COUNT(*) AS count, COUNT(CASE WHEN user_id = ? THEN 1 END) AS mine FROM likes WHERE dish_id = ?',
    )
    .get(userId ?? null, dishId)
  if (!row) throw new Error('无法读取点赞统计')
  return { liked: rowNumber(row.mine) === 1, likeCount: rowNumber(row.count) }
}

function readComment(row: Row): DishComment {
  return {
    id: rowNumber(row.id),
    userId: rowNumber(row.user_id),
    nickname: rowText(row.nickname),
    content: rowText(row.content),
    createdAt: rowText(row.created_at),
  }
}

function addRatingRoutes(router: ReturnType<typeof Router>, db: Database, now: () => Date) {
  router.get('/dishes/:id/feedback', (req, res) => {
    const id = positiveId(req.params.id, '菜品编号')
    requirePublicDish(db, id)
    const viewer = readViewer(db, req)
    send(res, { ...ratingSummary(db, id, viewer?.id), ...likeSummary(db, id, viewer?.id) })
  })

  router.put('/dishes/:id/rating', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const id = positiveId(req.params.id, '菜品编号')
    const score = parseStar(bodyRecord(req).score)
    if (!score) badRequest('评分须为 1–5 的整数。')
    const summary = transaction(db, () => {
      requirePublicDish(db, id)
      db.prepare(
        `
        INSERT INTO ratings (user_id, dish_id, score, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT (user_id, dish_id) DO UPDATE SET score = excluded.score, updated_at = excluded.updated_at
      `,
      ).run(viewer.id, id, score, now().toISOString())
      return ratingSummary(db, id, viewer.id)
    })
    send(res, summary)
  })

  const ratingSource =
    "FROM ratings r JOIN dishes d ON d.id = r.dish_id WHERE r.user_id = ? AND d.status = 'APPROVED'"
  router.get('/me/profile-counts', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const counts = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM dishes WHERE owner_id=?) AS submissions,
      (SELECT COUNT(*) ${ratingSource}) AS ratings`,
      )
      .get(viewer.id, viewer.id)
    send(res, counts)
  })
  router.get('/me/ratings', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const { page, pageSize, offset } = pagination(req)
    const from = ratingSource
    const result = db.prepare(`SELECT COUNT(*) AS total ${from}`).get(viewer.id)
    const rows = db
      .prepare(
        `
      SELECT d.*, r.score, r.updated_at AS rating_updated_at ${from}
      ORDER BY rating_updated_at DESC, d.id ASC LIMIT ? OFFSET ?
    `,
      )
      .all(viewer.id, pageSize, offset)
    const items = rows.map((row) => {
      const score = parseStar(row.score)
      if (!score) throw new Error('数据库评分无效')
      return { dish: dishSummary(db, row), score, updatedAt: rowText(row.rating_updated_at) }
    })
    send(res, { items, page, pageSize, total: rowNumber(result?.total ?? null) })
  })
}

function addLikeRoutes(router: ReturnType<typeof Router>, db: Database) {
  router
    .route('/dishes/:id/like')
    .put((req, res) => {
      const viewer = requireViewer(db, req, 'STUDENT')
      const id = positiveId(req.params.id, '菜品编号')
      const result = transaction(db, () => {
        requirePublicDish(db, id)
        db.prepare('INSERT INTO likes (user_id, dish_id) VALUES (?, ?) ON CONFLICT DO NOTHING').run(
          viewer.id,
          id,
        )
        return likeSummary(db, id, viewer.id)
      })
      send(res, result)
    })
    .delete((req, res) => {
      const viewer = requireViewer(db, req, 'STUDENT')
      const id = positiveId(req.params.id, '菜品编号')
      const result = transaction(db, () => {
        requirePublicDish(db, id)
        db.prepare('DELETE FROM likes WHERE user_id = ? AND dish_id = ?').run(viewer.id, id)
        return likeSummary(db, id, viewer.id)
      })
      send(res, result)
    })
}

function addCommentRoutes(router: ReturnType<typeof Router>, db: Database, now: () => Date) {
  router.get('/dishes/:id/comments', (req, res) => {
    const id = positiveId(req.params.id, '菜品编号')
    const { page, pageSize, offset } = pagination(req)
    requirePublicDish(db, id)
    const rows = db
      .prepare(
        `
      SELECT c.*, u.nickname FROM comments c JOIN users u ON u.id = c.user_id
      WHERE c.dish_id = ? AND c.deleted_at IS NULL
      ORDER BY c.created_at DESC, c.id DESC LIMIT ? OFFSET ?
    `,
      )
      .all(id, pageSize, offset)
    const result = db
      .prepare('SELECT COUNT(*) AS total FROM comments WHERE dish_id = ? AND deleted_at IS NULL')
      .get(id)
    send(res, {
      items: rows.map(readComment),
      page,
      pageSize,
      total: rowNumber(result?.total ?? null),
    })
  })

  router.post('/dishes/:id/comments', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const id = positiveId(req.params.id, '菜品编号')
    const content = textField(bodyRecord(req).content, '评论内容', 500)
    const row = transaction(db, () => {
      requirePublicDish(db, id)
      return db
        .prepare(
          `
        INSERT INTO comments (user_id, dish_id, content, created_at) VALUES (?, ?, ?, ?)
        RETURNING *
      `,
        )
        .get(viewer.id, id, content, now().toISOString())
    })
    if (!row) throw new Error('无法读取刚提交的评论')
    send(res, readComment({ ...row, nickname: viewer.nickname }), 201)
  })

  router.delete('/dishes/:id/comments/:commentId', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const id = positiveId(req.params.id, '菜品编号')
    const commentId = positiveId(req.params.commentId, '评论编号')
    transaction(db, () => {
      requirePublicDish(db, id)
      const comment = db
        .prepare('SELECT user_id FROM comments WHERE id = ? AND dish_id = ? AND deleted_at IS NULL')
        .get(commentId, id)
      if (!comment) notFound('找不到该评论。')
      if (comment.user_id !== viewer.id) forbidden('仅评论作者可以删除该评论。')
      db.prepare('UPDATE comments SET deleted_at = ? WHERE id = ?').run(
        now().toISOString(),
        commentId,
      )
    })
    send(res, null)
  })
}

export function feedbackRoutes(db: Database, now: () => Date) {
  const router = Router()
  addRatingRoutes(router, db, now)
  addLikeRoutes(router, db)
  addCommentRoutes(router, db, now)
  return router
}
