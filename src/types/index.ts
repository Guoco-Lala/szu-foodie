export type MealSlot = '午餐' | '晚餐'
export type DishStatus = 'APPROVED' | 'PENDING' | 'REJECTED'

export interface Dish {
  id: number
  name: string
  campus: string
  cafeteria: string
  floor: string
  window: string
  priceFen: number
  tags: string[]
  mealSlots: MealSlot[]
  image: string
  description: string
  rating: number
  ratingCount: number
  isFavorite?: boolean
}

export interface Submission {
  id: number
  name: string
  cafeteria: string
  priceFen: number
  tags: string[]
  image: string
  status: DishStatus
  reason?: string
  updatedAt: string
}

export interface Filters {
  query: string
  meal: MealSlot | '全部'
  cafeteria: string
  maxPrice: number
  tags: string[]
  favoritesOnly: boolean
}
