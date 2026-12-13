import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { openDatabase } from '../../mock-server/database'
import { readToday, saveMeal, shanghaiDate } from '../../mock-server/meals'
import { seedFixtures } from '../harness/fixtures'

it('SQLite 重开后仍能读取同一学生已确认的餐食', () => {
  const temp = mkdtempSync(join(tmpdir(), 'foodie-'))
  const path = join(temp, 'test.sqlite')
  const now = new Date('2026-12-13T08:00:00Z')
  try {
    const first = openDatabase(path)
    try {
      seedFixtures(first)
      saveMeal(first, 1, 'LUNCH', shanghaiDate(now), 103, () => now)
    } finally {
      first.close()
    }
    const reopened = openDatabase(path)
    try {
      expect(readToday(reopened, 1, now).LUNCH?.dish.id).toBe(103)
      expect(readToday(reopened, 2, now).LUNCH).toBeNull()
    } finally {
      reopened.close()
    }
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
