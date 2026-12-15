import { Router } from 'express'
import type { DailyChoice, Meal, MealChoice, TodayChoice, TodayMeals } from '../src/types/foodie'
import {
  dishSummary,
  mealFromValue,
  rowText,
  transaction,
  type Database,
  type Row,
} from './database'
import { badRequest, bodyRecord, conflict, positiveId, send } from './http'
import { requireViewer } from './session'

const localDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' })

export function shanghaiDate(now: Date): string {
  return localDateFormatter.format(now)
}

function toChoice(db: Database, row: Row, date: string, meal: Meal): MealChoice {
  return { ...toDailyChoice(db, row, date), meal }
}

function toDailyChoice(db: Database, row: Row, date: string): DailyChoice {
  return { date, dish: dishSummary(db, row), confirmedAt: rowText(row.confirmed_at) }
}

function readDailyChoice(db: Database, userId: number, now: Date): TodayChoice {
  const date = shanghaiDate(now)
  const latest = db
    .prepare(
      `
    SELECT d.*, c.confirmed_at FROM dishes d
    JOIN (
      SELECT dish_id, confirmed_at, 1 AS is_daily FROM daily_choices
      WHERE user_id = ? AND local_date = ?
      UNION ALL
      SELECT dish_id, confirmed_at, 0 AS is_daily FROM meal_choices
      WHERE user_id = ? AND local_date = ?
    ) c ON d.id = c.dish_id
    ORDER BY c.is_daily DESC, c.confirmed_at DESC, d.id ASC LIMIT 1
  `,
    )
    .get(userId, date, userId, date)
  return { date, choice: latest ? toDailyChoice(db, latest, date) : null }
}

function saveDailyChoice(
  db: Database,
  userId: number,
  date: string,
  dishId: number,
  now: () => Date,
) {
  return transaction(db, () => {
    const timestamp = now()
    if (date !== shanghaiDate(timestamp)) conflict('日期已变化，请重新加载今天的餐食。')
    const dish = db.prepare("SELECT * FROM dishes WHERE id = ? AND status = 'APPROVED'").get(dishId)
    if (!dish) conflict('这道菜已无法参与抽签，请刷新候选。')
    const confirmed = db
      .prepare(
        `
      INSERT INTO daily_choices (user_id, local_date, dish_id, confirmed_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (user_id, local_date) DO UPDATE SET
        confirmed_at = CASE WHEN dish_id = excluded.dish_id THEN confirmed_at ELSE excluded.confirmed_at END,
        dish_id = excluded.dish_id
      RETURNING confirmed_at
    `,
      )
      .get(userId, date, dishId, timestamp.toISOString())
    if (!confirmed) throw new Error('无法读取刚确认的餐食')
    return toDailyChoice(db, { ...dish, ...confirmed }, date)
  })
}

export function readToday(db: Database, userId: number, now: Date): TodayMeals {
  const date = shanghaiDate(now)
  const result: TodayMeals = { date, LUNCH: null, DINNER: null }
  const rows = db
    .prepare(
      `
    SELECT d.*, mc.meal, mc.confirmed_at FROM meal_choices mc
    JOIN dishes d ON d.id = mc.dish_id
    WHERE mc.user_id = ? AND mc.local_date = ?
  `,
    )
    .all(userId, date)
  for (const row of rows) {
    const meal = mealFromValue(row.meal)
    if (meal) result[meal] = toChoice(db, row, date, meal)
  }
  return result
}

export function saveMeal(
  db: Database,
  userId: number,
  meal: Meal,
  date: string,
  dishId: number,
  now: () => Date,
) {
  return transaction(db, () => {
    const timestamp = now()
    if (date !== shanghaiDate(timestamp)) conflict('日期已变化，请重新加载今天的餐食。')
    const dish = db
      .prepare(
        `
      SELECT d.* FROM dishes d JOIN dish_meals dm ON dm.dish_id = d.id
      WHERE d.id = ? AND d.status = 'APPROVED' AND dm.meal = ?
    `,
      )
      .get(dishId, meal)
    if (!dish) conflict('这道菜已无法参与本餐选择，请刷新候选。')
    const confirmed = db
      .prepare(
        `
      INSERT INTO meal_choices (user_id, local_date, meal, dish_id, confirmed_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (user_id, local_date, meal) DO UPDATE SET
        confirmed_at = CASE WHEN dish_id = excluded.dish_id THEN confirmed_at ELSE excluded.confirmed_at END,
        dish_id = excluded.dish_id
      RETURNING confirmed_at
    `,
      )
      .get(userId, date, meal, dishId, timestamp.toISOString())
    if (!confirmed) throw new Error('无法读取刚确认的餐食')
    return toChoice(db, { ...dish, ...confirmed }, date, meal)
  })
}

function choiceBody(body: Record<string, unknown>) {
  const { date, dishId } = body
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) badRequest('请输入有效日期。')
  if (typeof dishId !== 'number') badRequest('菜品编号必须是正整数。')
  return { date, dishId: positiveId(dishId, '菜品编号') }
}

export function mealRoutes(db: Database, now: () => Date) {
  const router = Router()
  router.get('/me/choice/today', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    send(res, readDailyChoice(db, viewer.id, now()))
  })
  router.put('/me/choice/today', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const { date, dishId } = choiceBody(bodyRecord(req))
    send(res, saveDailyChoice(db, viewer.id, date, dishId, now))
  })
  router.get('/me/meals/today', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    send(res, readToday(db, viewer.id, now()))
  })
  router.put('/me/meals/today/:meal', (req, res) => {
    const viewer = requireViewer(db, req, 'STUDENT')
    const meal = mealFromValue(req.params.meal)
    if (!meal) badRequest('请选择午餐或晚餐。')
    const { date, dishId } = choiceBody(bodyRecord(req))
    send(res, saveMeal(db, viewer.id, meal, date, dishId, now))
  })
  return router
}
