import { cafeterias } from '../src/types/foodie'
import { legacyDishLocation } from '../src/types/cafeterias'
import { rowNumber, rowText, transaction, type Database } from './database'

export function migrateDishCafeterias(db: Database) {
  return transaction(db, () => {
    const rows = db
      .prepare(
        `SELECT id, cafeteria, window, campus, floor, name FROM dishes
       WHERE cafeteria NOT IN (${cafeterias.map(() => '?').join(', ')}) ORDER BY id`,
      )
      .all(...cafeterias)
    const occupied = db.prepare(
      'SELECT id FROM dishes WHERE campus = ? AND cafeteria = ? AND floor = ? AND window = ? AND name = ? AND id != ?',
    )
    const update = db.prepare(
      'UPDATE dishes SET cafeteria = ?, window = ?, version = version + 1 WHERE id = ?',
    )
    for (const row of rows) {
      const id = rowNumber(row.id)
      const location = legacyDishLocation(rowText(row.cafeteria), rowText(row.window))
      let window = location.window
      let attempt = 0
      while (occupied.get(row.campus, location.cafeteria, row.floor, window, row.name, id)) {
        attempt += 1
        const suffix = attempt === 1 ? `（原记录 ${id}）` : `（原记录 ${id}-${attempt}）`
        window = location.window.slice(0, 60 - suffix.length) + suffix
      }
      update.run(location.cafeteria, window, id)
    }
    return rows.length
  })
}
