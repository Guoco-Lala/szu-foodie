<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { RouterLink } from 'vue-router'
import { errorMessage, request } from '../../src/api/request'
import { dishSchema, pageSchema } from '../../src/api/schemas'
import DishFeedback from '../../src/features/reviews/DishFeedback.vue'
import { viewer } from './session'
import { money } from '../../src/features/presentation'
import type { DishSummary } from '../../src/types/foodie'

const props = defineProps<{ dishId?: string }>()
const dishes = ref<DishSummary[]>([])
const error = ref('')
const page = ref(1)
const canNext = ref(false)
const isLoading = ref(false)
watchEffect(async (onCleanup) => {
  const controller = new AbortController()
  const { signal } = controller
  onCleanup(() => controller.abort())
  dishes.value = []
  error.value = ''
  isLoading.value = true
  try {
    if (props.dishId) {
      const dish = await request(`/dishes/${encodeURIComponent(props.dishId)}`, dishSchema, {
        signal,
      })
      if (!signal.aborted) dishes.value = [dish]
      return
    }
    const result = await request(`/dishes?page=${page.value}&pageSize=2`, pageSchema(dishSchema), {
      signal,
    })
    if (signal.aborted) return
    dishes.value = result.items
    canNext.value = result.total > result.page * result.pageSize
  } catch (cause) {
    if (!signal.aborted) error.value = errorMessage(cause)
  } finally {
    if (!signal.aborted) isLoading.value = false
  }
})
</script>

<template>
  <main class="m01-page">
    <header class="m01-heading">
      <h1>{{ dishId ? (dishes[0]?.name ?? '菜品详情') : '探索菜品' }}</h1>
      <RouterLink
        v-if="!dishId"
        to="/today?meal=DINNER&cafeteria=示例一食堂&minFen=1000&maxFen=2000"
        >用示例一食堂和 ¥10–20 抽晚餐</RouterLink
      >
    </header>
    <p v-if="isLoading" role="status">正在加载…</p>
    <p v-if="error" class="m01-error" role="alert">{{ error }}</p>
    <div class="m01-stack">
      <article v-for="dish in dishes" :key="dish.id" class="m01-card">
        <h2 v-if="!dishId">
          <RouterLink :to="`/dishes/${dish.id}`">{{ dish.name }}</RouterLink>
        </h2>
        <p>{{ dish.cafeteria }} · {{ dish.window }} · {{ money(dish.priceFen) }}</p>
      </article>
      <DishFeedback v-if="dishId && dishes[0]" :dish-id="dishes[0].id" :viewer="viewer" />
      <div v-if="!dishId" class="m01-actions">
        <button type="button" :disabled="page === 1 || isLoading" @click="page -= 1">上一页</button>
        <span>第 {{ page }} 页</span>
        <button type="button" :disabled="!canNext || isLoading" @click="page += 1">下一页</button>
      </div>
    </div>
  </main>
</template>
