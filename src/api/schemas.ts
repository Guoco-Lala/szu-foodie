import { z } from 'zod'
import { meals } from '../types/foodie'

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
