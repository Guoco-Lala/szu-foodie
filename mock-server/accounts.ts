import { Router } from 'express'
import { z } from 'zod'
import { hashPassword, verifyPassword } from './auth'
import { transaction, type Database } from './database'
import { bodyRecord, forbidden, notFound, positiveId, send, conflict } from './http'
import { requireViewer } from './session'

const action = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('ban'),
    days: z.number().int().min(1).max(3650).nullable(),
    reason: z.string().trim().max(200).default(''),
  }),
  z.object({ action: z.literal('unban') }),
  z.object({
    action: z.literal('reset'),
    adminPassword: z.string().min(8).max(128),
    password: z.string().min(12).max(128),
  }),
])

export function accountRoutes(db: Database) {
  const router = Router()
  router.get('/', (req, res) => {
    requireViewer(db, req, 'ADMIN')
    send(
      res,
      db
        .prepare(
          `SELECT u.id,u.nickname,u.role,u.password_hash IS NOT NULL AS hasPassword,
 count(d.id) AS total,count(CASE WHEN d.status='APPROVED' THEN 1 END) AS approved,
 b.until_ms AS untilMs,b.reason FROM users u
 LEFT JOIN dishes d ON d.owner_id=u.id
 LEFT JOIN account_bans b ON b.user_id=u.id AND (b.until_ms=0 OR b.until_ms>?)
 GROUP BY u.id ORDER BY u.id`,
        )
        .all(Date.now()),
    )
  })
  router.post('/:id', (req, res) => {
    const admin = requireViewer(db, req, 'ADMIN')
    const id = positiveId(req.params.id, '账号 ID')
    const input = action.parse(bodyRecord(req))
    transaction(db, () => {
      const target = db
        .prepare('SELECT role,password_hash IS NOT NULL AS enabled FROM users WHERE id=?')
        .get(id)
      if (!target) notFound('账号不存在。')
      if (target.role !== 'STUDENT') forbidden('管理员账号受保护。')
      if (input.action === 'unban') {
        db.prepare('DELETE FROM account_bans WHERE user_id=?').run(id)
        return
      }
      if (input.action === 'ban') {
        const until = input.days === null ? 0 : Date.now() + input.days * 86400000
        db.prepare(
          'INSERT OR REPLACE INTO account_bans(user_id,until_ms,reason) VALUES (?,?,?)',
        ).run(id, until, input.reason)
      } else {
        if (!target.enabled) conflict('无密码账号不允许重置。')
        const current = db.prepare('SELECT password_hash FROM users WHERE id=?').get(admin.id)
        if (!verifyPassword(input.adminPassword, current?.password_hash))
          forbidden('管理员密码不正确。')
        db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(
          hashPassword(input.password),
          id,
        )
      }
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(id)
    })
    send(res, null)
  })
  return router
}
