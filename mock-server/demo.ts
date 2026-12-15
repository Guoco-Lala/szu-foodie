import { mkdir, copyFile } from 'node:fs/promises'
import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { seedFixtures, demoProfiles } from '../tests/harness/fixtures'
import { hashPassword } from './auth'
import { transaction, type Database, type Row } from './database'

const demoTimestamp = '2026-12-12T09:00:00.000Z'
const demoImageDirectory = resolve('public/images/demo')

// 演示菜品保持原名、原介绍、原版本时，才由种子补齐食堂与图片；真实投稿或被编辑过的菜品不会被覆盖。
const demoDishes = [
  { id: 101, name: '番茄鸡蛋面', cafeteria: '南区餐厅', image: '101.jpg' },
  { id: 102, name: '香菇滑鸡饭', cafeteria: '听山餐厅', image: '102.jpg' },
  { id: 103, name: '牛肉卷', cafeteria: '听荔餐厅', image: '103.jpg' },
  { id: 104, name: '鱼片粥', cafeteria: '凯风餐厅', image: '104.jpg' },
  { id: 105, name: '砂锅豆腐', cafeteria: '荔天餐厅', image: '105.jpg' },
  { id: 106, name: '香辣拌面', cafeteria: '荔山餐厅', image: '106.jpg' },
  { id: 107, name: '黑椒饭', cafeteria: '新西南食堂(凯风餐厅)', image: '107.jpg' },
  { id: 108, name: '蒸蛋饭', cafeteria: '南区餐厅', image: '108.jpg' },
] as const

type DemoDish = (typeof demoDishes)[number]

function demoDescription(name: string) {
  return `${name}是课程演示菜品，实际供应以窗口为准。`
}

export async function seedDemo(db: Database, uploadDirectory: string, showcase = false) {
  if (db.prepare('SELECT id FROM users LIMIT 1').get()) {
    if (showcase) refreshDemoCatalog(db, uploadDirectory)
    return
  }
  if (!showcase) {
    await mkdir(uploadDirectory, { recursive: true })
    await copyFile(resolve('public/images/food.jpg'), resolve(uploadDirectory, 'demo-food.jpg'))
  }
  seedFixtures(db)
  for (const profile of demoProfiles) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword('Foodie2026!'),
      profile.id,
    )
  }
  if (showcase) {
    refreshDemoCatalog(db, uploadDirectory)
  } else {
    db.prepare(
      "INSERT INTO images (id, owner_id, storage_key, mime_type) VALUES (1, 1, 'demo-food.jpg', 'image/jpeg')",
    ).run()
    db.prepare('UPDATE dishes SET image_id = 1').run()
  }
}

function ensureDemoImage(db: Database, uploadDirectory: string, dish: DemoDish) {
  const storageKey = `demo-${dish.id}.jpg`
  mkdirSync(uploadDirectory, { recursive: true })
  copyFileSync(resolve(demoImageDirectory, dish.image), resolve(uploadDirectory, storageKey))
  const existing = db.prepare('SELECT id FROM images WHERE storage_key = ?').get(storageKey)
  if (existing) return Number(existing.id)
  const inserted = db
    .prepare("INSERT INTO images (owner_id, storage_key, mime_type) VALUES (1, ?, 'image/jpeg')")
    .run(storageKey)
  return Number(inserted.lastInsertRowid)
}

function isOriginalDemoDish(row: Row, dish: DemoDish) {
  return (
    row.name === dish.name &&
    row.description === demoDescription(dish.name) &&
    row.updated_at === demoTimestamp &&
    row.version === 1 &&
    row.owner_id === 1 &&
    ['示例一食堂', '示例二食堂', dish.cafeteria].includes(String(row.cafeteria))
  )
}

function updateDemoDishImage(db: Database, uploadDirectory: string, dish: DemoDish, row: Row) {
  const description = demoDescription(dish.name)
  const existing = db
    .prepare('SELECT id FROM images WHERE storage_key = ?')
    .get(`demo-${dish.id}.jpg`)
  const demoImageId = existing === undefined ? undefined : Number(existing.id)
  const currentImage = row.image_id === null ? null : Number(row.image_id)
  if (currentImage !== null && currentImage !== 1 && currentImage !== demoImageId) return false
  const imageId = ensureDemoImage(db, uploadDirectory, dish)
  const changed = db
    .prepare(
      `
      UPDATE OR IGNORE dishes SET cafeteria = ?, image_id = ?
      WHERE id = ? AND name = ? AND description = ? AND updated_at = ? AND version = 1 AND owner_id = 1
        AND cafeteria IN ('示例一食堂', '示例二食堂', ?)
        AND (image_id IS NULL OR image_id = 1 OR image_id = ?)
    `,
    )
    .run(
      dish.cafeteria,
      imageId,
      dish.id,
      dish.name,
      description,
      demoTimestamp,
      dish.cafeteria,
      demoImageId === undefined ? 0 : demoImageId,
    )
  return changed.changes === 1
}

function updateDemoDishCafeteria(db: Database, dish: DemoDish) {
  const changed = db
    .prepare(
      `
      UPDATE OR IGNORE dishes SET cafeteria = ?
      WHERE id = ? AND name = ? AND description = ? AND updated_at = ? AND version = 1 AND owner_id = 1
        AND cafeteria IN ('示例一食堂', '示例二食堂', ?)
    `,
    )
    .run(
      dish.cafeteria,
      dish.id,
      dish.name,
      demoDescription(dish.name),
      demoTimestamp,
      dish.cafeteria,
    )
  return changed.changes === 1
}

// 旧演示库的示例菜品可能仍使用共享图（image 1）或无图（NULL）；这里按菜品分别补齐图片。
export function refreshDemoCatalog(db: Database, uploadDirectory?: string) {
  transaction(db, () => {
    const students = db
      .prepare(
        "SELECT id FROM users WHERE role = 'STUDENT' AND nickname IN ('学生甲','学生乙','学生丙','学生丁','学生戊') ORDER BY id",
      )
      .all()
    const lunch = db.prepare("INSERT OR IGNORE INTO dish_meals VALUES (?, 'LUNCH')")
    const rate = db.prepare('INSERT OR IGNORE INTO ratings VALUES (?, ?, ?, ?)')
    const findDish = db.prepare(
      'SELECT name, description, updated_at, version, owner_id, cafeteria, image_id FROM dishes WHERE id = ?',
    )
    for (const dish of demoDishes) {
      const row = findDish.get(dish.id)
      if (!row || !isOriginalDemoDish(row, dish)) continue
      const changed = uploadDirectory
        ? updateDemoDishImage(db, uploadDirectory, dish, row)
        : updateDemoDishCafeteria(db, dish)
      if (!changed) continue
      if ([102, 104, 108].includes(dish.id)) lunch.run(dish.id)
      if ([101, 102, 108].includes(dish.id) && students.length === 5) {
        students.forEach((student, i) =>
          rate.run(student.id, dish.id, [4, 5, 4, 5, 3][i], demoTimestamp),
        )
      }
    }
  })
}
