import { z } from 'zod'
import { filterQuery } from './draw'
import { request } from './request'
import { dishSchema, pageSchema } from './schemas'
import type { DishFilters, Meal } from '../types/foodie'
export const submissionSchema = dishSchema.extend({
  description: z.string(),
  ownerId: z.number(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  version: z.number(),
  reason: z.string().nullable(),
  updatedAt: z.string(),
})
export type Submission = z.infer<typeof submissionSchema>
export const detailSchema = dishSchema.extend({
  description: z.string(),
  ownerNickname: z.string(),
  submittedAt: z.iso.datetime({ offset: true }).nullable(),
})
export type DishDetail = z.infer<typeof detailSchema>
export interface DishDraft {
  name: string
  cafeteria: string
  floor: string
  window: string
  priceFen: number
  tags: string[]
  imageId: number
  description: string
  version?: number
}
export function getDishes(
  filters: DishFilters,
  meal: Meal | undefined,
  page = 1,
  signal?: AbortSignal,
  sort = 'default',
  pageSize = 6,
) {
  const query = filterQuery(filters)
  if (meal) query.set('meal', meal)
  query.set('page', String(page))
  query.set('pageSize', String(pageSize))
  query.set('sort', sort)
  return request(`/dishes?${query}`, pageSchema(dishSchema), { signal, handleUnauthorized: false })
}
export function getCafeterias() {
  return request('/dishes/cafeterias', z.array(z.string()))
}
export function getFloors() {
  return request('/dishes/floors', z.array(z.string()))
}
export function getTags() {
  return request('/dishes/tags', z.array(z.string()))
}
export function getDish(id: number, signal?: AbortSignal) {
  return request(`/dishes/${id}`, detailSchema, { signal })
}
export function getFavorites() {
  return request('/me/favorites', pageSchema(dishSchema))
}
export function setFavorite(id: number, favorite: boolean) {
  return request(`/me/favorites/${id}`, z.null(), { method: favorite ? 'PUT' : 'DELETE' })
}
export function getSubmissions(
  page = 1,
  signal?: AbortSignal,
  status?: Submission['status'],
  pageSize = 20,
) {
  return request(
    `/me/submissions?page=${page}&pageSize=${pageSize}${status ? '&status=' + status : ''}`,
    pageSchema(submissionSchema),
    { signal },
  )
}
export function getSubmission(id: number) {
  return request(`/me/submissions/${id}`, submissionSchema)
}
export function uploadImage(file: File) {
  const form = new FormData()
  form.set('image', file)
  return request('/images', z.object({ imageId: z.number().int().positive() }), {
    method: 'POST',
    body: form,
  })
}
export function submitDish(draft: DishDraft, id?: number) {
  return request(
    id ? `/dishes/${id}` : '/dishes',
    z.object({ id: z.number(), status: z.literal('PENDING'), version: z.number() }),
    { method: id ? 'PUT' : 'POST', body: draft },
  )
}
