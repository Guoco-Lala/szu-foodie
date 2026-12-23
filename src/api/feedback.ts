import { z } from 'zod'
import type { Star } from '../types/foodie'
import { request } from './request'
import {
  commentSchema,
  feedbackSchema,
  likeSchema,
  myRatingSchema,
  pageSchema,
  ratingSchema,
} from './schemas'

export function getDishFeedback(id: number, signal?: AbortSignal) {
  return request(`/dishes/${id}/feedback`, feedbackSchema, { signal })
}

export function rateDish(id: number, score: Star) {
  return request(`/dishes/${id}/rating`, ratingSchema, { method: 'PUT', body: { score } })
}

export function getProfileCounts() {
  return request(
    '/me/profile-counts',
    z.object({
      submissions: z.number().int().nonnegative(),
      ratings: z.number().int().nonnegative(),
    }),
  )
}
export function getMyRatings(page = 1, signal?: AbortSignal) {
  return request(`/me/ratings?page=${page}`, pageSchema(myRatingSchema), { signal })
}

export function setDishLike(id: number, liked: boolean) {
  return request(`/dishes/${id}/like`, likeSchema, { method: liked ? 'PUT' : 'DELETE' })
}

export function getDishComments(id: number, page = 1, signal?: AbortSignal) {
  return request(`/dishes/${id}/comments?page=${page}`, pageSchema(commentSchema), { signal })
}

export function addDishComment(id: number, content: string) {
  return request(`/dishes/${id}/comments`, commentSchema, { method: 'POST', body: { content } })
}

export function removeDishComment(id: number, commentId: number) {
  return request(`/dishes/${id}/comments/${commentId}`, z.null(), { method: 'DELETE' })
}
