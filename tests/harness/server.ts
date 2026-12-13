import { createApp } from '../../mock-server/app'
import { openDatabase } from '../../mock-server/database'
import { fixtureRoutes, seedFixtures } from './fixtures'

const port = Number(process.env.PREVIEW_API_PORT ?? 4311)
const db = openDatabase(process.env.M01_FIXTURE_DB || ':memory:')
if (!db.prepare('SELECT id FROM users LIMIT 1').get()) seedFixtures(db)
const server = createApp({
  db,
  partnerRoutes: fixtureRoutes(db, process.env.M01_E2E === '1'),
}).listen(port, '127.0.0.1', () => {
  console.log(`M01 fixture API · ${port}`)
})
process.once('SIGTERM', () => server.close(() => db.close()))
process.once('SIGINT', () => server.close(() => db.close()))
