import { createApp } from './app'
import { openDatabase } from './database'

const port = Number(process.env.PORT ?? 3001)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 无效')
const db = openDatabase(process.env.SQLITE_PATH ?? 'mock-server/data/foodie.sqlite')
const server = createApp({ db }).listen(port, process.env.API_HOST ?? '127.0.0.1', () => {
  console.log(`SZU Foodie Mock API · ${port}`)
})

function shutdown() {
  server.close(() => db.close())
}

process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
