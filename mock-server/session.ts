import { createHash, randomBytes } from 'node:crypto'
import type { Request, Response } from 'express'
import type { Role, Viewer } from '../src/types/foodie'
import { rowNumber, rowText, type Database } from './database'
import { forbidden, HttpError } from './http'

export const sessionCookie = 'szu_session'
const sessionLifetimeMs = 12 * 60 * 60 * 1000

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function requestToken(req: Request): string | undefined {
  const cookie = req.headers.cookie?.split(';').map((entry) => entry.trim())
  const token = cookie
    ?.find((entry) => entry.startsWith(`${sessionCookie}=`))
    ?.slice(sessionCookie.length + 1)
  if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) return token
}

function cookieOptions(secure: boolean) {
  return { httpOnly: true, sameSite: 'lax' as const, path: '/', secure }
}

export function createSession(db: Database, res: Response, id: number, secure: boolean) {
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    id,
    now + sessionLifetimeMs,
  )
  res.cookie(sessionCookie, token, { ...cookieOptions(secure), maxAge: sessionLifetimeMs })
}

export function revokeSession(db: Database, req: Request, res: Response, secure: boolean) {
  const token = requestToken(req)
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
  res.clearCookie(sessionCookie, cookieOptions(secure))
}

export function readViewer(db: Database, req: Request): Viewer | null {
  const token = requestToken(req)
  if (!token) return null
  const viewer = db
    .prepare(
      `
    SELECT users.id, users.nickname, users.role FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE token_hash = ? AND expires_at > ?
  `,
    )
    .get(hashToken(token), Date.now())
  if (!viewer || (viewer.role !== 'STUDENT' && viewer.role !== 'ADMIN')) return null
  return { id: rowNumber(viewer.id), nickname: rowText(viewer.nickname), role: viewer.role }
}

export function requireViewer(db: Database, req: Request, role?: Role): Viewer {
  const viewer = readViewer(db, req)
  if (!viewer) throw new HttpError(401, 'UNAUTHORIZED', '请先登录，再继续操作。')
  if (role && viewer.role !== role) forbidden()
  return viewer
}
