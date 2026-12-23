<script setup lang="ts">
import { computed, ref, defineAsyncComponent, onUnmounted, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { stars, type RankingItem } from '../../types/foodie'
import { money } from '../presentation'
import DishPhoto from '../../components/DishPhoto.vue'
const StarChart = defineAsyncComponent(() => import('./StarChart.vue'))

const chartSlot = ref<HTMLElement>()
const visible = ref(false)
let observer: IntersectionObserver | undefined
watch(chartSlot, (el) => {
  observer?.disconnect()
  if (!el || visible.value) return
  if (typeof IntersectionObserver === 'undefined') {
    visible.value = true
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        visible.value = true
        observer?.disconnect()
      }
    },
    { rootMargin: '120px' },
  )
  observer.observe(el)
})
onUnmounted(() => observer?.disconnect())
const props = defineProps<{ title: string; items: RankingItem[]; demo?: boolean }>()
const selectedId = ref<number>()
const selected = computed(
  () => props.items.find(({ id }) => id === selectedId.value) ?? props.items[0],
)
</script>

<template>
  <div class="m01-rank-grid">
    <section class="m01-card">
      <h2>{{ title }}</h2>
      <ol class="m01-rank-list">
        <li v-for="(item, index) in items" :key="item.id">
          <span class="m01-rank-number">{{ index + 1 }}</span>
          <DishPhoto :src="item.imageUrl" />
          <div>
            <RouterLink :to="`/dishes/${item.id}`">{{ item.name }}</RouterLink>
            <small>{{ item.cafeteria }} · {{ money(item.priceFen) }}</small>
          </div>
          <div class="m01-rank-score">
            <strong>{{ item.average.toFixed(1) }}</strong>
            <small>{{ item.count }} {{ demo ? '条示例评分' : '人评分' }}</small>
          </div>
          <button
            type="button"
            :aria-pressed="selected?.id === item.id"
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
      <div ref="chartSlot" class="m01-chart">
        <StarChart v-if="visible" :distribution="selected.distribution" />
      </div>
      <dl class="m01-star-counts">
        <div v-for="star in stars" :key="star">
          <dt>{{ star }} 星</dt>
          <dd>{{ selected.distribution[star] }} 人</dd>
        </div>
      </dl>
    </section>
  </div>
</template>
