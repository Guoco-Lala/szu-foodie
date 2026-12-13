<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { errorMessage } from '../../src/api/request'
import { useTodayMeals } from '../../src/features/draw/todayMeals'
import { meals, mealLabels } from '../../src/types/foodie'

const records = useTodayMeals()
const error = ref('')
const isLoading = ref(true)
onMounted(async () => {
  try {
    await records.refresh()
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <main class="m01-page">
    <header class="m01-heading"><h1>我的记录</h1></header>
    <section class="m01-card">
      <h2>今日餐食</h2>
      <p v-if="isLoading" role="status">正在读取…</p>
      <p v-else-if="error" class="m01-error" role="alert">{{ error }}</p>
      <dl v-else class="m01-records">
        <div v-for="meal in meals" :key="meal">
          <dt>{{ mealLabels[meal] }}</dt>
          <dd>{{ records.today?.[meal]?.dish.name ?? '尚未选择' }}</dd>
        </div>
      </dl>
    </section>
  </main>
</template>
