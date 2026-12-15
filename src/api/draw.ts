import { standardCafeteria } from '../types/cafeterias'
import type { DishFilters, Meal } from '../types/foodie'
import { candidatesSchema, mealChoiceSchema, todayMealsSchema } from './schemas'
import { request } from './request'

const textFilters = ['q', 'campus', 'cafeteria', 'floor'] as const
const priceFilters = ['minFen', 'maxFen'] as const

export function filterQuery(filters: DishFilters): URLSearchParams {
  const query = new URLSearchParams()
  for (const key of textFilters) {
    const value = filters[key]?.trim()
    if (value) query.set(key, value)
  }
  for (const key of priceFilters) {
    const value = filters[key]
    if (value !== undefined) query.set(key, String(value))
  }
  if (filters.tags?.length) query.set('tags', filters.tags.join(','))
  if (filters.favoritesOnly) query.set('favoritesOnly', 'true')
  return query
}

function parsePrice(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value)) return undefined
  const amount = Number(value)
  return Number.isSafeInteger(amount) ? amount : undefined
}

export function readFilterQuery(query: URLSearchParams): DishFilters {
  const cafeteria = query.get('cafeteria') || undefined
  return {
    q: query.get('q') ?? undefined,
    campus: query.get('campus') ?? undefined,
    cafeteria: cafeteria ? (standardCafeteria(cafeteria) ?? cafeteria) : undefined,
    floor: query.get('floor') ?? undefined,
    minFen: parsePrice(query.get('minFen')),
    maxFen: parsePrice(query.get('maxFen')),
    tags: query
      .get('tags')
      ?.split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    favoritesOnly: query.get('favoritesOnly') === 'true',
  }
}

export function getCandidates(meal: Meal, filters: DishFilters, signal?: AbortSignal) {
  const query = filterQuery(filters)
  query.set('meal', meal)
  return request(`/dishes/candidates?${query}`, candidatesSchema, { signal })
}

export function getTodayMeals(signal?: AbortSignal) {
  return request('/me/meals/today', todayMealsSchema, { signal })
}

export function confirmMeal(meal: Meal, date: string, dishId: number) {
  return request(`/me/meals/today/${meal}`, mealChoiceSchema, {
    method: 'PUT',
    body: { date, dishId },
  })
}
