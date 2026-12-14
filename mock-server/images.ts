import { randomUUID } from 'node:crypto'
import { mkdir, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import sharp from 'sharp'
import type { Database } from './database'
import { badRequest, forbidden, notFound, positiveId, send } from './http'
import { readViewer, requireViewer } from './session'

export function imageRoutes(db: Database, uploadDirectory: string) {
  const router = Router()
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  })
  router.post(
    '/images',
    (req, _res, next) => {
      requireViewer(db, req, 'STUDENT')
      next()
    },
    upload.single('image'),
    async (req, res) => {
      const viewer = requireViewer(db, req, 'STUDENT')
      if (!req.file) badRequest('请选择 JPG 或 PNG 图片，最大 10MB。')
      const decoded = sharp(req.file.buffer, { limitInputPixels: 40000000 })
      const metadata = await decoded.metadata().catch(() => null)
      if (!metadata || !['jpeg', 'png'].includes(metadata.format ?? ''))
        badRequest('图片内容必须是有效的 JPG 或 PNG。')
      await mkdir(uploadDirectory, { recursive: true })
      const storageKey = `${randomUUID()}.webp`
      const path = resolve(uploadDirectory, storageKey)
      await decoded
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toFile(path)
      try {
        const result = db
          .prepare(
            "INSERT INTO images (owner_id, storage_key, mime_type) VALUES (?, ?, 'image/webp')",
          )
          .run(viewer.id, storageKey)
        send(res, { imageId: Number(result.lastInsertRowid) }, 201)
      } catch (error) {
        await unlink(path)
        throw error
      }
    },
  )
  router.get('/images/:id', (req, res) => {
    const id = positiveId(req.params.id, '图片编号')
    const image = db.prepare('SELECT * FROM images WHERE id = ?').get(id)
    if (!image) notFound('图片不存在。')
    const isPublic = db
      .prepare("SELECT id FROM dishes WHERE image_id = ? AND status = 'APPROVED'")
      .get(id)
    const viewer = readViewer(db, req)
    if (!isPublic && viewer?.role !== 'ADMIN' && viewer?.id !== image.owner_id)
      forbidden('图片尚未公开。')
    res.set('X-Content-Type-Options', 'nosniff')
    res.type(String(image.mime_type)).sendFile(resolve(uploadDirectory, String(image.storage_key)))
  })
  return router
}
