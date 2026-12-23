import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite'
import type { DishSummary, Meal } from '../src/types/foodie'

export type Database = DatabaseSync
export type Row = Record<string, SQLOutputValue>

export function openDatabase(path = ':memory:') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      nickname TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('STUDENT', 'ADMIN')),
      password_hash TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS account_bans (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      until_ms INTEGER NOT NULL CHECK (until_ms >= 0),
      reason TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS images (
      id INTEGER PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      storage_key TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS dishes (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      campus TEXT NOT NULL,
      cafeteria TEXT NOT NULL,
      floor TEXT NOT NULL,
      window TEXT NOT NULL,
      price_fen INTEGER NOT NULL CHECK (price_fen >= 0),
      tags TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags) AND json_type(tags) = 'array'),
      image_id INTEGER REFERENCES images(id),
      description TEXT NOT NULL DEFAULT '',
      owner_id INTEGER NOT NULL REFERENCES users(id),
      status TEXT NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
      version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
      reason TEXT,
      reviewer_id INTEGER REFERENCES users(id),
      submitted_at TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE (campus, cafeteria, floor, window, name)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS deleted_dishes (
      id INTEGER PRIMARY KEY
    ) STRICT;
    CREATE TABLE IF NOT EXISTS dish_meals (
      dish_id INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      meal TEXT NOT NULL CHECK (meal IN ('LUNCH', 'DINNER')),
      PRIMARY KEY (dish_id, meal)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      dish_id INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, dish_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS meal_choices (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      local_date TEXT NOT NULL,
      meal TEXT NOT NULL CHECK (meal IN ('LUNCH', 'DINNER')),
      dish_id INTEGER NOT NULL REFERENCES dishes(id),
      confirmed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, local_date, meal)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS daily_choices (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      local_date TEXT NOT NULL,
      dish_id INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      confirmed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, local_date)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS ratings (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      dish_id INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, dish_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS likes (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      dish_id INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, dish_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      dish_id INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX IF NOT EXISTS ratings_by_dish ON ratings(dish_id);
    CREATE INDEX IF NOT EXISTS likes_by_dish ON likes(dish_id);
    CREATE INDEX IF NOT EXISTS public_comments_by_dish
      ON comments(dish_id, created_at DESC, id DESC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS dishes_by_status ON dishes(status, updated_at DESC, id);
    CREATE UNIQUE INDEX IF NOT EXISTS users_by_nickname ON users(nickname);
  `)
  if (!db.prepare("SELECT 1 FROM pragma_table_info('dishes') WHERE name='submitted_at'").get()) {
    transaction(db, () => {
      db.exec(`ALTER TABLE dishes ADD COLUMN submitted_at TEXT;
      UPDATE dishes SET submitted_at=updated_at WHERE status='PENDING' AND version=1;`)
    })
  }
  // Only a new application or a student resubmission sets this timestamp.
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS record_submission AFTER INSERT ON dishes
    WHEN NEW.status='PENDING' AND NEW.submitted_at IS NULL
    BEGIN UPDATE dishes SET submitted_at=NEW.updated_at WHERE id=NEW.id; END;
    CREATE TRIGGER IF NOT EXISTS record_resubmission AFTER UPDATE OF status ON dishes
    WHEN OLD.status='REJECTED' AND NEW.status='PENDING'
    BEGIN UPDATE dishes SET submitted_at=NEW.updated_at WHERE id=NEW.id; END;
  `)
  return db
}

export function transaction<T>(db: Database, action: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = action()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function rowText(value: SQLOutputValue): string {
  if (typeof value !== 'string') throw new Error('数据库文本字段无效')
  return value
}

export function rowNumber(value: SQLOutputValue): number {
  if (typeof value !== 'number') throw new Error('数据库数字字段无效')
  return value
}

function dishTags(value: SQLOutputValue): string[] {
  const parsed: unknown = JSON.parse(rowText(value))
  if (!Array.isArray(parsed) || !parsed.every((tag): tag is string => typeof tag === 'string')) {
    throw new Error('数据库口味字段无效')
  }
  return parsed
}

export function mealFromValue(value: unknown): Meal | undefined {
  if (value === 'LUNCH' || value === 'DINNER') return value
}

export function dishDescription(row: Row) {
  return rowText(row.description).replace('午、晚餐为项目演示设置，原文未注明实际供应餐段。', '')
}

export function dishSummary(db: Database, row: Row): DishSummary {
  const id = rowNumber(row.id)
  const imageId = row.image_id === null ? null : rowNumber(row.image_id)
  const mealSlots = db
    .prepare('SELECT meal FROM dish_meals WHERE dish_id = ? ORDER BY meal DESC')
    .all(id)
    .map(({ meal }) => mealFromValue(meal))
    .filter((meal) => meal !== undefined)
  return {
    id,
    name: rowText(row.name),
    campus: rowText(row.campus),
    cafeteria: rowText(row.cafeteria),
    floor: rowText(row.floor),
    window: rowText(row.window),
    priceFen: rowNumber(row.price_fen),
    tags: dishTags(row.tags),
    mealSlots,
    imageId,
    imageUrl: imageId === null ? null : `/api/v1/images/${imageId}`,
  }
}
