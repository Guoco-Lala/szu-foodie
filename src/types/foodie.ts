export const meals = ['LUNCH', 'DINNER'] as const
export type Meal = (typeof meals)[number]

export const dishStatuses = ['PENDING', 'APPROVED', 'REJECTED'] as const
export type DishStatus = (typeof dishStatuses)[number]
export type Role = 'STUDENT' | 'ADMIN'

export interface Viewer {
  id: number
  nickname: string
  role: Role
}

export interface DishSummary {
  id: number
  name: string
  campus: string
  cafeteria: string
  floor: string
  window: string
  priceFen: number
  tags: string[]
  mealSlots: Meal[]
  imageId: number | null
  imageUrl: string | null
}

export interface DishFilters {
  q?: string
  campus?: string
  cafeteria?: string
  floor?: string
  minFen?: number
  maxFen?: number
  tags?: string[]
  favoritesOnly?: boolean
}

export interface Candidates {
  items: DishSummary[]
  total: number
}

export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
}

export interface DailyChoice {
  date: string
  dish: DishSummary
  confirmedAt: string
}

export interface MealChoice extends DailyChoice {
  meal: Meal
}

export interface TodayChoice {
  date: string
  choice: DailyChoice | null
}

export type TodayMeals = { date: string } & Record<Meal, MealChoice | null>

export const stars = [5, 4, 3, 2, 1] as const
export type Star = (typeof stars)[number]
export type Distribution = Record<Star, number>

export interface RatingSummary {
  myScore: Star | null
  average: number | null
  count: number
  distribution: Distribution
}

export interface DishFeedback extends RatingSummary {
  liked: boolean
  likeCount: number
}

export interface MyRating {
  dish: DishSummary
  score: Star
  updatedAt: string
}

export interface DishComment {
  id: number
  userId: number
  nickname: string
  content: string
  createdAt: string
}

export interface RankingItem extends DishSummary {
  average: number
  count: number
  distribution: Distribution
}

export interface ReviewDish extends DishSummary {
  description: string
  ownerId: number
  ownerNickname: string
  status: DishStatus
  version: number
  reason: string | null
  reviewerId: number | null
  submittedAt: string | null
  updatedAt: string
}

export type ReviewDecision =
  { decision: 'APPROVE'; version: number } | { decision: 'REJECT'; version: number; reason: string }

export const cafeterias = [
  '凯风餐厅',
  '南区餐厅',
  '听山餐厅',
  '听荔餐厅',
  '新西南食堂(凯风餐厅)',
  '荔天餐厅',
  '荔山餐厅',
  '外卖',
  '其他',
] as const
