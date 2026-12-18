import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import type { Database } from './database'
import { rowNumber, transaction, type Row } from './database'
import { bodyRecord, conflict, HttpError, send } from './http'
import { createSession, readViewer, requireViewer, revokeSession } from './session'

const credentials = z.object({
  nickname: z.string().trim().min(2).max(30),
  password: z.string().min(8).max(128),
})

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

export function verifyPassword(password: string, encoded: unknown) {
  if (typeof encoded !== 'string') return false
  const [salt, hash] = encoded.split(':')
  if (!salt || !hash || !/^[a-f0-9]{128}$/.test(hash)) return false
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'))
}

const demoPassword = 'Foodie2026!'
const loginWindowMs = 60_000
const maxFailedLogins = 5
const fallbackHash = hashPassword(randomBytes(24).toString('hex'))

function adminPasswordHash(row: Row | undefined, password: string | undefined) {
  if (password) {
    if (verifyPassword(password, row?.password_hash)) return undefined
    return hashPassword(password)
  }
  if (verifyPassword(demoPassword, row?.password_hash)) return null
}

export function configureAdmin(
  db: Database,
  password: string | undefined,
  publicDeployment: boolean,
) {
  if (password && (password.length < 12 || password.length > 128 || password === demoPassword))
    throw new Error('ADMIN_PASSWORD 必须是 12–128 字符的独立密码。')
  if (!password && !publicDeployment) return
  transaction(db, () => {
    const row = db.prepare("SELECT * FROM users WHERE nickname = '管理员'").get()
    if (row && row.role !== 'ADMIN') {
      if (password) throw new Error('管理员昵称已被学生账号使用。')
      return
    }
    const hash = adminPasswordHash(row, password)
    if (hash === undefined) return
    if (!row) {
      db.prepare(
        "INSERT INTO users (nickname, role, password_hash) VALUES ('管理员', 'ADMIN', ?)",
      ).run(hash)
      return
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, row.id)
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id)
  })
}

function loginThrottle() {
  const failures = new Map<string, number>()
  let expiresAt = 0
  return {
    check(nickname: string) {
      const now = Date.now()
      if (now >= expiresAt) {
        failures.clear()
        expiresAt = now + loginWindowMs
      }
      if ((failures.get(nickname) ?? 0) < maxFailedLogins && failures.size < 10_000) return 0
      return Math.max(1, Math.ceil((expiresAt - now) / 1000))
    },
    fail(nickname: string) {
      failures.set(nickname, (failures.get(nickname) ?? 0) + 1)
    },
    clear(nickname: string) {
      failures.delete(nickname)
    },
  }
}

export function authRoutes(db: Database, secure: boolean) {
  const router = Router()
  const throttle = loginThrottle()
  router.post('/auth/register', (req, res) => {
    const input = credentials.parse(bodyRecord(req))
    if (db.prepare('SELECT id FROM users WHERE nickname = ?').get(input.nickname))
      conflict('该昵称已注册。')
    const result = db
      .prepare("INSERT INTO users (nickname, role, password_hash) VALUES (?, 'STUDENT', ?)")
      .run(input.nickname, hashPassword(input.password))
    revokeSession(db, req, res, secure)
    createSession(db, res, Number(result.lastInsertRowid), secure)
    send(res, requireViewerById(db, Number(result.lastInsertRowid)), 201)
  })
  router.post('/auth/login', (req, res) => {
    const input = credentials.parse(bodyRecord(req))
    const retryAfter = throttle.check(input.nickname)
    if (retryAfter) {
      res.set('Retry-After', String(retryAfter))
      throw new HttpError(429, 'TOO_MANY_ATTEMPTS', '登录尝试过多，请稍后再试。')
    }
    const row = db.prepare('SELECT * FROM users WHERE nickname = ?').get(input.nickname)
    const verified = verifyPassword(input.password, row?.password_hash ?? fallbackHash)
    if (!row?.password_hash || !verified) {
      throttle.fail(input.nickname)
      throw new HttpError(401, 'INVALID_CREDENTIALS', '昵称或密码错误。')
    }
    throttle.clear(input.nickname)
    checkBan(db, rowNumber(row.id))
    revokeSession(db, req, res, secure)
    createSession(db, res, rowNumber(row.id), secure)
    send(res, requireViewerById(db, rowNumber(row.id)))
  })
  router.post('/auth/logout', (req, res) => {
    revokeSession(db, req, res, secure)
    send(res, null)
  })
  router.get('/me', (req, res) =>
    send(res, req.query.optional === 'true' ? readViewer(db, req) : requireViewer(db, req)),
  )
  return router
}

function requireViewerById(db: Database, id: number) {
  return db.prepare('SELECT id, nickname, role FROM users WHERE id = ?').get(id)
}

function checkBan(db: Database, id: number) {
  const ban = db
    .prepare('SELECT * FROM account_bans WHERE user_id=? AND (until_ms=0 OR until_ms>?)')
    .get(id, Date.now())
  if (!ban) return
  const time = ban.until_ms
    ? '封禁至' +
      new Date(rowNumber(ban.until_ms)).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) +
      '（北京时间）'
    : '永久封禁'
  throw new HttpError(
    403,
    'ACCOUNT_BANNED',
    '账号已' + time + '。' + (ban.reason ? '理由：' + ban.reason : ''),
  )
}
