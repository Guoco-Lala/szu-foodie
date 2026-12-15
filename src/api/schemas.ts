import { z } from 'zod'
import { dishStatuses, meals } from '../types/foodie'

const id = z.number().int().positive()
const count = z.number().int().nonnegative()

export const viewerSchema = z.object({
  id,
  nickname: z.string(),
  role: z.enum(['STUDENT', 'ADMIN']),
})

export const dishSchema = z.object({
  id,
  name: z.string(),
  campus: z.string(),
  cafeteria: z.string(),
  floor: z.string(),
  window: z.string(),
  priceFen: count,
  tags: z.array(z.string()),
  mealSlots: z.array(z.enum(meals)).nonempty(),
  imageId: id.nullable(),
  imageUrl: z.string().nullable(),
})

export function pageSchema<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), page: id, pageSize: id, total: count })
}

export const candidatesSchema = z.object({ items: z.array(dishSchema), total: count })
const date = z.iso.date()
export const mealChoiceSchema = z.object({
  date,
  meal: z.enum(meals),
  dish: dishSchema,
  confirmedAt: z.iso.datetime({ offset: true }),
})
export const todayMealsSchema = z.object({
  date,
  LUNCH: mealChoiceSchema.nullable(),
  DINNER: mealChoiceSchema.nullable(),
})

const dateTime = z.iso.datetime({ offset: true })
const starsSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
export const distributionSchema = z.object({ 1: count, 2: count, 3: count, 4: count, 5: count })
const average = z.number().min(1).max(5)
export const ratingSchema = z.object({
  myScore: starsSchema.nullable(),
  average: average.nullable(),
  count,
  distribution: distributionSchema,
})
export const likeSchema = z.object({ liked: z.boolean(), likeCount: count })
export const feedbackSchema = ratingSchema.extend(likeSchema.shape)
export const myRatingSchema = z.object({
  dish: dishSchema,
  score: starsSchema,
  updatedAt: dateTime,
})
export const commentSchema = z.object({
  id,
  userId: id,
  nickname: z.string(),
  content: z.string(),
  createdAt: dateTime,
})
const rankingItemSchema = dishSchema.extend({ average, count, distribution: distributionSchema })
export const rankingsSchema = z.object({
  items: z.array(rankingItemSchema),
  demoItems: z.array(rankingItemSchema).default([]),
  cafeterias: z.array(z.string()),
})
export const reviewDishSchema = dishSchema.extend({
  description: z.string(),
  ownerId: id,
  ownerNickname: z.string(),
  status: z.enum(dishStatuses),
  version: id,
  reason: z.string().nullable(),
  reviewerId: id.nullable(),
  updatedAt: dateTime,
})
