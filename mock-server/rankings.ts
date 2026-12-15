import { Router } from 'express'
import { standardCafeteria } from '../src/types/cafeterias'
import type { RankingItem } from '../src/types/foodie'
import { dishSummary, rowNumber, rowText, type Database } from './database'
import { distribution, ratingColumns } from './feedback'
import { send, textField } from './http'
import { demoRankings } from './source-dishes'

export function topDishes(db: Database, cafeteria?: string): RankingItem[] {
  return db
    .prepare(
      `
    WITH stats AS (
      SELECT dish_id, ${ratingColumns}
      FROM ratings GROUP BY dish_id HAVING COUNT(*) >= 5
    )
    SELECT d.*, stats.* FROM stats JOIN dishes d ON d.id = stats.dish_id
    WHERE d.status = 'APPROVED' AND (? IS NULL OR d.cafeteria = ?)
    ORDER BY stats.average DESC, stats.count DESC, d.id ASC LIMIT 10
  `,
    )
    .all(cafeteria ?? null, cafeteria ?? null)
    .map((row) => ({
      ...dishSummary(db, row),
      average: rowNumber(row.average),
      count: rowNumber(row.count),
      distribution: distribution(row),
    }))
}

export function rankingRoutes(db: Database, showDemoRankings: boolean) {
  const router = Router()
  router.get('/rankings', (req, res) => {
    const cafeteria =
      req.query.cafeteria === undefined ? undefined : textField(req.query.cafeteria, '食堂', 100)
    const cafeterias = db
      .prepare("SELECT DISTINCT cafeteria FROM dishes WHERE status = 'APPROVED' ORDER BY cafeteria")
      .all()
      .map((row) => rowText(row.cafeteria))
    const filter = cafeteria ? (standardCafeteria(cafeteria) ?? cafeteria) : undefined
    send(res, {
      items: topDishes(db, filter),
      demoItems: showDemoRankings ? demoRankings(db, filter) : [],
      cafeterias,
    })
  })
  return router
}
