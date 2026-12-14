import { mkdir, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { seedFixtures, demoProfiles } from '../tests/harness/fixtures'
import { hashPassword } from './auth'
import type { Database } from './database'

export async function seedDemo(db: Database, uploadDirectory: string) {
  if (db.prepare('SELECT id FROM users LIMIT 1').get()) return
  await mkdir(uploadDirectory, { recursive: true })
  await copyFile(resolve('public/images/food.jpg'), resolve(uploadDirectory, 'demo-food.jpg'))
  seedFixtures(db)
  for (const profile of demoProfiles) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword('Foodie2026!'),
      profile.id,
    )
  }
  db.prepare(
    "INSERT INTO images (id, owner_id, storage_key, mime_type) VALUES (1, 1, 'demo-food.jpg', 'image/jpeg')",
  ).run()
  db.prepare('UPDATE dishes SET image_id = 1').run()
}
