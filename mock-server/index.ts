import { createApp } from './app'
import { openDatabase } from './database'
import { resolve } from 'node:path'
import { partnerRoutes } from './partner'
import { refreshDemoCatalog, seedDemo } from './demo'
import { configureAdmin } from './auth'
import { migrateDishCafeterias } from './cafeterias'
import { syncSourceComments } from './source-dishes'

const port = Number(process.env.PORT ?? 3001)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 无效')
const db = openDatabase(process.env.SQLITE_PATH ?? 'mock-server/data/foodie.sqlite')
const uploadDirectory = resolve(process.env.UPLOAD_DIR ?? 'mock-server/uploads')
const secure = process.env.COOKIE_SECURE === 'true'
if (process.env.SEED_DEMO === 'true') await seedDemo(db, uploadDirectory, true)
if (process.env.REFRESH_DEMO_CATALOG === 'true') refreshDemoCatalog(db, uploadDirectory)
configureAdmin(db, process.env.ADMIN_PASSWORD, secure || process.env.NODE_ENV === 'production')
const migrated = migrateDishCafeterias(db)
if (migrated) console.log(`已统一 ${migrated} 道旧菜品的食堂名称。`)
const commentsAdded = syncSourceComments(db, new Date().toISOString())
if (commentsAdded) console.log(`已添加 ${commentsAdded} 条菜品来源补注。`)
const server = createApp({
  db,
  showDemoRankings: process.env.SHOW_RANKING_DEMO !== 'false',
  partnerRoutes: partnerRoutes(db, uploadDirectory, secure),
  staticDirectory: resolve('dist'),
}).listen(port, process.env.API_HOST ?? '127.0.0.1', () => {
  console.log(`SZU Foodie Mock API · ${port}`)
})

function shutdown() {
  server.close(() => db.close())
}

process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
