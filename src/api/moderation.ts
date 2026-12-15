import { z } from 'zod'
import type { DishDraft } from './catalog'
import type { DishStatus, ReviewDecision } from '../types/foodie'
import { request } from './request'
import { pageSchema, reviewDishSchema } from './schemas'

export function getReviewDishes(status: DishStatus, page = 1, signal?: AbortSignal) {
  return request(`/admin/dishes?status=${status}&page=${page}`, pageSchema(reviewDishSchema), {
    signal,
  })
}

export function reviewDish(id: number, decision: ReviewDecision) {
  return request(`/admin/dishes/${id}/review`, reviewDishSchema, { method: 'POST', body: decision })
}

export function getManagedDish(id: number) {
  return request(`/admin/dishes/${id}`, reviewDishSchema)
}

export function editManagedDish(
  id: number,
  draft: Omit<DishDraft, 'imageId'> & { imageId: number | null },
) {
  return request(`/admin/dishes/${id}`, reviewDishSchema, { method: 'PUT', body: draft })
}

export function deleteManagedDish(id: number, version: number) {
  return request(`/admin/dishes/${id}`, z.null(), { method: 'DELETE', body: { version } })
}
