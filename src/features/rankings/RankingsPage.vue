<script setup lang="ts">
import { ref, watch } from 'vue'
import { errorMessage } from '../../api/request'
import { getRankings } from '../../api/rankings'
import type { RankingItem } from '../../types/foodie'
import CafeteriaSelect from '../../components/CafeteriaSelect.vue'
import RankingBoard from './RankingBoard.vue'
import '../m01.css'

const cafeteria = ref('')
const cafeterias = ref<string[]>([])
const items = ref<RankingItem[]>([])
const demoItems = ref<RankingItem[]>([])
const refresh = ref(0)
const error = ref('')
const isLoading = ref(true)

watch(
  [cafeteria, refresh],
  async (_, __, onCleanup) => {
    const controller = new AbortController()
    const { signal } = controller
    onCleanup(() => controller.abort())
    isLoading.value = true
    error.value = ''
    try {
      const data = await getRankings(cafeteria.value, signal)
      if (signal.aborted) return
      items.value = data.items
      cafeterias.value = data.cafeterias
      demoItems.value = data.demoItems
    } catch (cause) {
      if (!signal.aborted) error.value = errorMessage(cause)
    } finally {
      if (!signal.aborted) isLoading.value = false
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="m01-page">
    <header class="m01-heading">
      <h1>美食榜</h1>
      <p>至少 5 位学生评分后入榜，每个榜单取前 10 道菜。</p>
    </header>
    <div class="m01-rank-filter">
      <label
        >食堂
        <CafeteriaSelect v-model="cafeteria" :options="cafeterias" placeholder="全部食堂" />
      </label>
    </div>
    <section v-if="isLoading || error || !items.length" class="m01-card">
      <p v-if="isLoading" role="status">正在读取榜单…</p>
      <div v-else-if="error">
        <p role="alert" class="m01-error">{{ error }}</p>
        <button type="button" @click="refresh += 1">重试读取榜单</button>
      </div>
      <p v-else>当前没有达到五人评分门槛的菜品。</p>
    </section>
    <RankingBoard v-else :items="items" :title="cafeteria || '综合榜'" />
    <section
      v-if="!isLoading && !error && demoItems.length"
      class="m01-demo-rankings"
      aria-labelledby="demo-rankings-title"
    >
      <header class="m01-heading">
        <h2 id="demo-rankings-title">演示榜单</h2>
        <p>示例星级用于展示榜单功能。真实评分在上方独立统计。</p>
      </header>
      <RankingBoard :items="demoItems" :title="cafeteria || '演示排行'" demo />
    </section>
  </div>
</template>
