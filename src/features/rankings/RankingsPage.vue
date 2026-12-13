<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { errorMessage } from '../../api/request'
import { getRankings } from '../../api/rankings'
import type { RankingItem } from '../../types/foodie'
import { money } from '../presentation'
import StarChart from './StarChart.vue'
import '../m01.css'

const cafeteria = ref('')
const cafeterias = ref<string[]>([])
const items = ref<RankingItem[]>([])
const selectedId = ref<number>()
const refresh = ref(0)
const error = ref('')
const isLoading = ref(true)
const selected = computed(() => items.value.find(({ id }) => id === selectedId.value))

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
      if (!selected.value) selectedId.value = data.items[0]?.id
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
  <main class="m01-page">
    <header class="m01-heading">
      <h1>美食榜</h1>
      <p>至少 5 位学生评分后入榜，每个榜单取前 10 道菜。</p>
    </header>
    <div class="m01-rank-filter">
      <label
        >食堂
        <select v-model="cafeteria">
          <option value="">全部食堂</option>
          <option v-for="name in cafeterias" :key="name">{{ name }}</option>
        </select>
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
    <div v-else class="m01-rank-grid">
      <section class="m01-card">
        <h2>{{ cafeteria || '综合榜' }}</h2>
        <ol class="m01-rank-list">
          <li v-for="(item, index) in items" :key="item.id">
            <span class="m01-rank-number">{{ index + 1 }}</span>
            <div>
              <RouterLink :to="`/dishes/${item.id}`">{{ item.name }}</RouterLink>
              <small>{{ item.cafeteria }} · {{ money(item.priceFen) }}</small>
            </div>
            <div class="m01-rank-score">
              <strong>{{ item.average.toFixed(1) }}</strong
              ><small>{{ item.count }} 人评分</small>
            </div>
            <button
              type="button"
              :aria-pressed="selectedId === item.id"
              :aria-label="`${item.name}星级分布`"
              @click="selectedId = item.id"
            >
              分布
            </button>
          </li>
        </ol>
      </section>
      <section v-if="selected" class="m01-card">
        <h2>{{ selected.name }} · 星级分布</h2>
        <StarChart :distribution="selected.distribution" />
      </section>
    </div>
  </main>
</template>
