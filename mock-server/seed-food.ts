import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import catalog from './food-demo/catalog.json'
import { openDatabase, transaction } from './database'
import { seedDemo } from './demo'
import { configureAdmin } from './auth'

const uploads = resolve(process.env.UPLOAD_DIR ?? 'mock-server/uploads')
const db = openDatabase(process.env.SQLITE_PATH ?? 'mock-server/data/foodie.sqlite')
try {
  if (
    db.prepare('SELECT 1 FROM users LIMIT 1').get() ||
    db.prepare('SELECT 1 FROM dishes LIMIT 1').get()
  ) {
    throw new Error('仅支持空库，请指定新的 SQLITE_PATH 和 UPLOAD_DIR。')
  }
  await seedDemo(db, uploads, true)
  configureAdmin(
    db,
    process.env.ADMIN_PASSWORD,
    process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  )
  mkdirSync(uploads, { recursive: true })
  const now = new Date().toISOString()
  transaction(db, () => {
    const reviewers = Array.from(
      '春夏秋冬晴',
      (suffix) =>
        db
          .prepare("INSERT INTO users(nickname,role) VALUES (?, 'STUDENT')")
          .run('模拟评分·' + suffix).lastInsertRowid,
    )
    const addDish = db.prepare(`INSERT INTO dishes
      (name,campus,cafeteria,floor,window,price_fen,tags,image_id,description,owner_id,status,reviewer_id,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,'APPROVED',6,?)`)
    for (const [index, item] of catalog.entries()) {
      const owner = (index % 2) + 1
      const key = 'food-demo-' + item.image
      copyFileSync(resolve('mock-server/food-demo', item.image), resolve(uploads, key))
      const image = db
        .prepare("INSERT INTO images(owner_id,storage_key,mime_type) VALUES (?,?,'image/jpeg')")
        .run(owner, key).lastInsertRowid
      const id = addDish.run(
        item.name,
        item.campus,
        item.cafeteria,
        item.floor,
        item.window,
        item.priceFen,
        JSON.stringify(item.tags),
        image,
        item.description,
        owner,
        now,
      ).lastInsertRowid
      for (const meal of ['LUNCH', 'DINNER'])
        db.prepare('INSERT INTO dish_meals(dish_id,meal) VALUES (?,?)').run(id, meal)
      item.scores.forEach((score, i) =>
        db
          .prepare('INSERT INTO ratings(user_id,dish_id,score,updated_at) VALUES (?,?,?,?)')
          .run(reviewers[i], id, score, now),
      )
      db.prepare('INSERT INTO comments(user_id,dish_id,content,created_at) VALUES (?,?,?,?)').run(
        reviewers[index % reviewers.length],
        id,
        item.comment,
        now,
      )
    }
  })
  console.log('已导入红黑榜菜品及课程模拟评价', catalog.length)
} finally {
  db.close()
}
