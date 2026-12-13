import { defineStore } from 'pinia'
import { ref } from 'vue'
import { confirmMeal, getTodayMeals } from '../../api/draw'
import type { Meal, TodayMeals } from '../../types/foodie'

export const useTodayMeals = defineStore('todayMeals', () => {
  const today = ref<TodayMeals | null>(null)
  let accountScope = 0
  let latestRead = 0
  let writesCompleted = 0

  function reset() {
    accountScope += 1
    today.value = null
  }

  async function refresh(signal?: AbortSignal) {
    const scope = accountScope
    const read = ++latestRead
    const revision = writesCompleted
    const value = await getTodayMeals(signal)
    if (scope === accountScope && read === latestRead && revision === writesCompleted) {
      today.value = value
    }
    return today.value
  }

  async function save(meal: Meal, date: string, dishId: number) {
    const scope = accountScope
    const choice = await confirmMeal(meal, date, dishId)
    if (scope !== accountScope) return
    writesCompleted += 1
    const value = today.value?.date === choice.date ? today.value : null
    today.value = {
      date: choice.date,
      LUNCH: value?.LUNCH ?? null,
      DINNER: value?.DINNER ?? null,
      [meal]: choice,
    }
  }

  return { today, reset, refresh, save }
})
