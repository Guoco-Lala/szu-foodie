import { resolve } from 'node:path'
import { openDatabase } from '../../mock-server/database'
import { seedFixtures } from './fixtures'

const path = resolve('mock-server/data/m01-demo.sqlite')
const db = openDatabase(path)
try {
  if (db.prepare('SELECT id FROM users LIMIT 1').get()) {
    console.log('演示数据已存在。保留已有测试状态。')
  } else {
    seedFixtures(db)
    console.log('已创建 mock-server/data/m01-demo.sqlite。')
  }
} finally {
  db.close()
}
