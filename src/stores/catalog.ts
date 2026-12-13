import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { dishes } from '../data/dishes'
import type { Dish, Filters } from '../types'

export const useCatalogStore = defineStore('catalog', () => {
  const favorites = ref<number[]>(JSON.parse(localStorage.getItem('szu-foodie-favorites') ?? '[]') as number[])
  const filters = ref<Filters>({ query: '', meal: '全部', cafeteria: '全部', maxPrice: 30, tags: [], favoritesOnly: false })
  const allDishes = computed(() => dishes.map((dish) => ({ ...dish, isFavorite: favorites.value.includes(dish.id) })))

  const filteredDishes = computed(() => allDishes.value.filter((dish) => {
    const queryMatch = !filters.value.query || `${dish.name}${dish.description}${dish.tags.join('')}`.includes(filters.value.query)
    const mealMatch = filters.value.meal === '全部' || dish.mealSlots.includes(filters.value.meal)
    const cafeteriaMatch = filters.value.cafeteria === '全部' || dish.cafeteria === filters.value.cafeteria
    const priceMatch = dish.priceFen <= filters.value.maxPrice * 100
    const tagsMatch = filters.value.tags.length === 0 || filters.value.tags.every((tag) => dish.tags.includes(tag))
    const favoriteMatch = !filters.value.favoritesOnly || dish.isFavorite
    return queryMatch && mealMatch && cafeteriaMatch && priceMatch && tagsMatch && favoriteMatch
  }))

  function toggleFavorite(id: number) {
    favorites.value = favorites.value.includes(id) ? favorites.value.filter((item) => item !== id) : [...favorites.value, id]
    localStorage.setItem('szu-foodie-favorites', JSON.stringify(favorites.value))
  }

  function clearFilters() {
    filters.value = { query: '', meal: '全部', cafeteria: '全部', maxPrice: 30, tags: [], favoritesOnly: false }
  }

  function getDish(id: number): Dish | undefined {
    return allDishes.value.find((dish) => dish.id === id)
  }

  return { dishes: allDishes, filters, filteredDishes, favorites, toggleFavorite, clearFilters, getDish }
})
