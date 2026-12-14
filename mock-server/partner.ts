import { Router } from 'express'
import type { Database } from './database'
import { authRoutes } from './auth'
import { catalogRoutes } from './catalog'
import { imageRoutes } from './images'
import { submissionRoutes } from './submissions'

export function partnerRoutes(db: Database, uploadDirectory: string, secure = false) {
  const router = Router()
  router.use(authRoutes(db, secure))
  router.use(imageRoutes(db, uploadDirectory))
  router.use(catalogRoutes(db))
  router.use(submissionRoutes(db))
  return router
}
