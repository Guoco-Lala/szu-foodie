import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { z } from 'zod'
import { ApiError, request } from '../api/request'
import { viewerSchema } from '../api/schemas'
import { useTodayMeals } from '../features/draw/todayMeals'
import { useCatalogStore } from './catalog'
import { useSubmissionDrafts } from './submissionDrafts'
import type { Viewer } from '../types/foodie'
export const useSessionStore = defineStore('session', () => {
  const viewer = ref<Viewer | null>(null)
  const nickname = computed(() => viewer.value?.nickname ?? '')
  const role = computed(() => viewer.value?.role)
  const isLoggedIn = computed(() => viewer.value !== null)
  function clear() {
    viewer.value = null
    useCatalogStore().resetAccount()
    useTodayMeals().reset()
  }
  async function restore() {
    try {
      viewer.value = await request('/me?optional=true', viewerSchema.nullable(), {
        handleUnauthorized: false,
      })
      if (viewer.value?.role === 'STUDENT') await useCatalogStore().refreshFavorites()
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error
      clear()
    }
  }
  async function login(nickname: string, password: string, register: boolean) {
    const result = await request(register ? '/auth/register' : '/auth/login', viewerSchema, {
      method: 'POST',
      body: { nickname, password },
      handleUnauthorized: false,
    })
    clear()
    viewer.value = result
    if (result.role === 'STUDENT') await useCatalogStore().refreshFavorites()
  }
  async function logout() {
    await request('/auth/logout', z.null(), { method: 'POST' })
    clear()
    useSubmissionDrafts().clear()
  }
  return { viewer, nickname, role, isLoggedIn, restore, clear, login, logout }
})
