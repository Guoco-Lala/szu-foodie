import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../mock-server/app'
import { openDatabase } from '../mock-server/database'
import { seedDemo } from '../mock-server/demo'
import { partnerRoutes } from '../mock-server/partner'
const directory = await mkdtemp(join(tmpdir(), 'foodie-e2e-'))
const db = openDatabase()
await seedDemo(db, directory)
const server = createApp({ db, partnerRoutes: partnerRoutes(db, directory) }).listen(
  3008,
  '127.0.0.1',
)
function shutdown() {
  server.close(() => {
    db.close()
    void rm(directory, { recursive: true, force: true })
  })
}
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
