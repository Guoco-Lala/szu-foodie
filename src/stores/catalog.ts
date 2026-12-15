import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getFavorites, setFavorite } from '../api/catalog'
import type { DishSummary } from '../types/foodie'
export const useCatalogStore = defineStore('catalog', () => {
  const favorites = ref<DishSummary[]>([])
  const favoritesRevision = ref(0)
  let scope = 0
  const pending = ref<number[]>([])
  function resetAccount() {
    scope += 1
    favorites.value = []
    pending.value = []
  }
  async function refreshFavorites() {
    const account = scope
    const result = await getFavorites()
    if (account === scope) favorites.value = result.items
  }
  async function toggleFavorite(id: number) {
    if (pending.value.includes(id)) return
    const account = scope
    pending.value.push(id)
    try {
      await setFavorite(id, !favorites.value.some((dish) => dish.id === id))
      if (account === scope) {
        await refreshFavorites()
        favoritesRevision.value += 1
      }
    } finally {
      if (account === scope) pending.value = pending.value.filter((item) => item !== id)
    }
  }
  function isFavorite(id: number) {
    return favorites.value.some((dish) => dish.id === id)
  }
  return {
    favorites,
    favoritesRevision,
    pending,
    resetAccount,
    refreshFavorites,
    toggleFavorite,
    isFavorite,
  }
})
