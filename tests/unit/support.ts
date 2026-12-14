import type { Server } from 'node:http'
import { createApp } from '../../mock-server/app'
import { openDatabase } from '../../mock-server/database'
import { fixtureRoutes, seedFixtures } from '../harness/fixtures'

export function withDatabase() {
  const db = openDatabase()
  seedFixtures(db)
  return db
}

export async function testApi(now?: () => Date) {
  const db = withDatabase()
  const app = createApp({ db, now, partnerRoutes: fixtureRoutes(db) })
  const server: Server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
    listener.once('error', reject)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('未分配测试端口')
  const url = `http://127.0.0.1:${address.port}/api/v1`

  async function call(
    path: string,
    { method = 'GET', json, cookie }: { method?: string; json?: unknown; cookie?: string } = {},
  ) {
    const headers = new Headers({ 'Content-Type': 'application/json' })
    if (cookie) headers.set('Cookie', cookie)
    return fetch(`${url}${path}`, { method, headers, body: JSON.stringify(json) })
  }

  async function asUser(id: number) {
    const response = await call('/fixture/login', { method: 'POST', json: { id } })
    const cookie = response.headers.getSetCookie().at(-1)?.split(';')[0]
    if (!response.ok || !cookie) throw new Error(`无法登录虚构账号 ${id}`)
    return (path: string, options: Parameters<typeof call>[1] = {}) =>
      call(path, { ...options, cookie })
  }

  async function close() {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
    db.close()
  }

  return { db, call, asUser, close }
}
