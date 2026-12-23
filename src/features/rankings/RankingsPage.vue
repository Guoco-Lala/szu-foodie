<script setup lang="ts">
import { ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { errorMessage } from '../../api/request'
import { getRankings } from '../../api/rankings'
import type { RankingItem } from '../../types/foodie'
import CafeteriaSelect from '../../components/CafeteriaSelect.vue'
import RankingBoard from './RankingBoard.vue'
import '../m01.css'

// Store scroll offsets on this history entry so different visits stay independent.
const saved = window.history.state?.ranking
const cafeteria = ref<string>(saved?.cafeteria ?? '')
const board = ref<InstanceType<typeof RankingBoard>>()
onBeforeRouteLeave((to, from) => {
  const state = window.history.state
  if (!to.path.startsWith('/dishes/') || state?.current !== from.fullPath) return
  window.history.replaceState(
    {
      ...state,
      ranking: {
        cafeteria: cafeteria.value,
        top: board.value?.list?.scrollTop ?? 0,
        pageTop: window.scrollY,
      },
    },
    '',
  )
})
if (saved) {
  const stop = watch(
    board,
    (value) => {
      if (!value?.list) return
      value.list.scrollTop = saved.top
      window.scrollTo({ top: saved.pageTop, behavior: 'instant' })
      stop()
    },
    { flush: 'post' },
  )
}
const cafeterias = ref<string[]>([])
const items = ref<RankingItem[]>([])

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
  <div class="m01-page ranking-page">
    <header class="m01-heading">
      <h1>美食榜</h1>
      <p>至少 5 位学生评分后入榜，点击评分查看星级分布。</p>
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
    <RankingBoard v-else ref="board" :items="items" />
  </div>
</template>
