import { request } from './request'
import { rankingsSchema } from './schemas'

export function getRankings(cafeteria: string, signal?: AbortSignal) {
  const query = cafeteria ? `?cafeteria=${encodeURIComponent(cafeteria)}` : ''
  return request(`/rankings${query}`, rankingsSchema, { signal })
}
