import { mkdir, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { seedFixtures, demoProfiles } from '../tests/harness/fixtures'
import { hashPassword } from './auth'
import { transaction, type Database } from './database'

export async function seedDemo(db: Database, uploadDirectory: string, showcase = false) {
  if (db.prepare('SELECT id FROM users LIMIT 1').get()) {
    if (showcase) refreshDemoCatalog(db)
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
    refreshDemoCatalog(db)
  } else {
    db.prepare(
      "INSERT INTO images (id, owner_id, storage_key, mime_type) VALUES (1, 1, 'demo-food.jpg', 'image/jpeg')",
    ).run()
    db.prepare('UPDATE dishes SET image_id = 1').run()
  }
}

export function refreshDemoCatalog(db: Database) {
  const timestamp = '2026-12-12T09:00:00.000Z'
  const original = [
    [101, '番茄鸡蛋面', '南区餐厅'],
    [102, '香菇滑鸡饭', '听山餐厅'],
    [103, '牛肉卷', '听荔餐厅'],
    [104, '鱼片粥', '凯风餐厅'],
    [105, '砂锅豆腐', '荔天餐厅'],
    [106, '香辣拌面', '荔山餐厅'],
    [107, '黑椒饭', '新西南食堂(凯风餐厅)'],
    [108, '蒸蛋饭', '南区餐厅'],
  ] as const
  transaction(db, () => {
    const students = db
      .prepare(
        "SELECT id FROM users WHERE role = 'STUDENT' AND nickname IN ('学生甲','学生乙','学生丙','学生丁','学生戊') ORDER BY id",
      )
      .all()
    const update = db.prepare(`
      UPDATE OR IGNORE dishes SET cafeteria = ?, image_id = NULL
      WHERE id = ? AND name = ? AND description = ? AND updated_at = ? AND version = 1
        AND cafeteria IN ('示例一食堂', '示例二食堂')
        AND (image_id IS NULL OR image_id = 1)
    `)
    const lunch = db.prepare("INSERT OR IGNORE INTO dish_meals VALUES (?, 'LUNCH')")
    const rate = db.prepare('INSERT OR IGNORE INTO ratings VALUES (?, ?, ?, ?)')
    for (const [id, name, cafeteria] of original) {
      const changed = update.run(
        cafeteria,
        id,
        name,
        `${name}是课程演示菜品，实际供应以窗口为准。`,
        timestamp,
      )
      if (!changed.changes) continue
      if ([102, 104, 108].includes(id)) lunch.run(id)
      if ([101, 102, 108].includes(id) && students.length === 5) {
        students.forEach((student, i) => rate.run(student.id, id, [4, 5, 4, 5, 3][i], timestamp))
      }
    }
  })
}
