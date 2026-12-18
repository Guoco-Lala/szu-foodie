import { accountRoutes } from './accounts'
import express, { type Router } from 'express'
import type { Database } from './database'
import { errorHandler, notFound, send } from './http'
import { mealRoutes } from './meals'
import { feedbackRoutes } from './feedback'
import { moderationRoutes } from './moderation'
import { rankingRoutes } from './rankings'

export function createApp({
  db,
  now = () => new Date(),
  partnerRoutes,
  staticDirectory,
  showDemoRankings = true,
}: {
  db: Database
  now?: () => Date
  partnerRoutes?: Router
  staticDirectory?: string
  showDemoRankings?: boolean
}) {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api/v1', express.json({ limit: '64kb' }))
  app.use('/api/v1', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.get('/api/v1/health', (_req, res) => send(res, { status: 'ok' }))
  app.use('/api/v1/admin/accounts', accountRoutes(db))
  if (partnerRoutes) app.use('/api/v1', partnerRoutes)
  app.use('/api/v1', mealRoutes(db, now))
  app.use('/api/v1', feedbackRoutes(db, now))
  app.use('/api/v1', rankingRoutes(db, showDemoRankings))
  app.use('/api/v1', moderationRoutes(db, now))
  app.use('/api/v1', () => notFound('没有找到该接口。'))
  if (staticDirectory) {
    app.use(express.static(staticDirectory))
    app.get('/{*path}', (_req, res) => res.sendFile(`${staticDirectory}/index.html`))
  }
  app.use(errorHandler)
  return app
}
