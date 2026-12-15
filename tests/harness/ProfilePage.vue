<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { getMyRatings } from '../../src/api/feedback'
import type { MyRating, Page } from '../../src/types/foodie'
import { errorMessage } from '../../src/api/request'
import { useTodayMeals } from '../../src/features/draw/todayMeals'

const records = useTodayMeals()
const error = ref('')
const isLoading = ref(true)
const ratings = ref<Page<MyRating>>()
onMounted(async () => {
  try {
    const [, result] = await Promise.all([records.refresh(), getMyRatings()])
    ratings.value = result
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="m01-page">
    <header class="m01-heading"><h1>我的记录</h1></header>
    <div class="m01-stack">
      <section class="m01-card" aria-labelledby="profile-meals">
        <h2 id="profile-meals">今日餐食</h2>
        <p v-if="isLoading" role="status">正在读取…</p>
        <p v-else-if="error" class="m01-error" role="alert">{{ error }}</p>
        <p v-else>{{ records.today?.choice?.dish.name ?? '尚未选择' }}</p>
      </section>
      <section v-if="ratings" class="m01-card">
        <h2>我的评分</h2>
        <ul v-if="ratings.items.length">
          <li v-for="{ dish, score } in ratings.items" :key="dish.id">
            <RouterLink :to="`/dishes/${dish.id}`">{{ dish.name }}</RouterLink> · {{ score }} 星
          </li>
        </ul>
        <p v-else>尚无评分。</p>
      </section>
    </div>
  </div>
</template>
