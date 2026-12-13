import { defineStore } from 'pinia'
import { ref } from 'vue'
import { confirmMeal, getTodayMeals } from '../../api/draw'
import type { Meal, TodayMeals } from '../../types/foodie'

export const useTodayMeals = defineStore('todayMeals', () => {
  const today = ref<TodayMeals | null>(null)
  let currentOperation = 0

  function reset() {
    currentOperation += 1
    today.value = null
  }

  async function refresh(signal?: AbortSignal) {
    const operation = ++currentOperation
    const value = await getTodayMeals(signal)
    if (operation === currentOperation) today.value = value
    return value
  }

  async function save(meal: Meal, date: string, dishId: number) {
    const operation = ++currentOperation
    const choice = await confirmMeal(meal, date, dishId)
    if (operation === currentOperation) {
      const value = today.value?.date === choice.date ? today.value : null
      today.value = {
        date: choice.date,
        LUNCH: value?.LUNCH ?? null,
        DINNER: value?.DINNER ?? null,
        [meal]: choice,
      }
    }
    return choice
  }

  return { today, reset, refresh, save }
})
