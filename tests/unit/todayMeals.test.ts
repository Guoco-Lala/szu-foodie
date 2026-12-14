import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { confirmMeal, getTodayMeals } from '../../src/api/draw'
import { useTodayMeals } from '../../src/features/draw/todayMeals'
import type { DishSummary, MealChoice, TodayMeals } from '../../src/types/foodie'

vi.mock('../../src/api/draw', () => ({ confirmMeal: vi.fn(), getTodayMeals: vi.fn() }))

const date = '2026-12-13'
const dish: DishSummary = {
  id: 101,
  name: '番茄鸡蛋面',
  campus: '粤海',
  cafeteria: '示例一食堂',
  floor: '1 层',
  window: '1 号窗口',
  priceFen: 1000,
  tags: ['清淡'],
  mealSlots: ['LUNCH', 'DINNER'],
  imageId: null,
  imageUrl: null,
}
const choice: MealChoice = { date, meal: 'DINNER', dish, confirmedAt: '2026-12-13T09:00:00+08:00' }

function delayed<T>() {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

it('共享餐食状态防止旧读取覆盖确认，也隔离切换账号前的写响应', async () => {
  const records = useTodayMeals(createPinia())
  const lateRead = delayed<TodayMeals>()
  vi.mocked(getTodayMeals).mockReturnValueOnce(lateRead.promise)
  const pendingSave = delayed<MealChoice>()
  vi.mocked(confirmMeal).mockReturnValueOnce(pendingSave.promise)
  const saving = records.save('DINNER', date, 101)
  const refresh = records.refresh()
  pendingSave.resolve(choice)
  await saving
  lateRead.resolve({ date, LUNCH: null, DINNER: null })
  await refresh
  expect(records.today?.DINNER).toEqual(choice)

  const lateWrite = delayed<MealChoice>()
  vi.mocked(confirmMeal).mockReturnValueOnce(lateWrite.promise)
  const save = records.save('DINNER', date, 101)
  records.reset()
  lateWrite.resolve(choice)
  await save
  expect(records.today).toBeNull()
})
