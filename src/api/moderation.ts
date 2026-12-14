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
