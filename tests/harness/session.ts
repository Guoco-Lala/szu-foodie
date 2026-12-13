import { ref } from 'vue'
import { z } from 'zod'
import { ApiError, request } from '../../src/api/request'
import { viewerSchema } from '../../src/api/schemas'
import type { Viewer } from '../../src/types/foodie'

export const viewer = ref<Viewer | null>(null)

export async function restoreViewer() {
  try {
    viewer.value = await request('/me', viewerSchema, { handleUnauthorized: false })
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error
    viewer.value = null
  }
}

export async function login(id: number) {
  viewer.value = await request('/fixture/login', viewerSchema, { method: 'POST', body: { id } })
}

export async function logout() {
  await request('/auth/logout', z.null(), { method: 'POST' })
  viewer.value = null
}
