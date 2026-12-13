import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import type { Database } from './database'
import { rowNumber } from './database'
import { bodyRecord, conflict, HttpError, send } from './http'
import { createSession, requireViewer, revokeSession } from './session'

const credentials = z.object({
  nickname: z.string().trim().min(2).max(30),
  password: z.string().min(8).max(128),
})

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

function verifyPassword(password: string, encoded: unknown) {
  if (typeof encoded !== 'string') return false
  const [salt, hash] = encoded.split(':')
  if (!salt || !hash || !/^[a-f0-9]{128}$/.test(hash)) return false
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'))
}

export function authRoutes(db: Database, secure: boolean) {
  const router = Router()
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
    const row = db.prepare('SELECT * FROM users WHERE nickname = ?').get(input.nickname)
    if (!row || !verifyPassword(input.password, row.password_hash))
      throw new HttpError(401, 'INVALID_CREDENTIALS', '昵称或密码错误。')
    revokeSession(db, req, res, secure)
    createSession(db, res, rowNumber(row.id), secure)
    send(res, requireViewerById(db, rowNumber(row.id)))
  })
  router.post('/auth/logout', (req, res) => {
    revokeSession(db, req, res, secure)
    send(res, null)
  })
  router.get('/me', (req, res) => send(res, requireViewer(db, req)))
  return router
}

function requireViewerById(db: Database, id: number) {
  return db.prepare('SELECT id, nickname, role FROM users WHERE id = ?').get(id)
}
