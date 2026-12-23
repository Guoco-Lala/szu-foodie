<script setup lang="ts">
import { defineAsyncComponent, nextTick, ref } from 'vue'
import { stars, type RankingItem } from '../../types/foodie'
import { money } from '../presentation'
import DishPhoto from '../../components/DishPhoto.vue'
const StarChart = defineAsyncComponent(() => import('./StarChart.vue'))
defineProps<{ items: RankingItem[] }>()
const list = ref<HTMLElement>()
defineExpose({ list })
const selected = ref<RankingItem>()
const popup = ref<HTMLDialogElement>()
async function show(item: RankingItem) {
  selected.value = item
  await nextTick()
  popup.value?.showModal()
}
</script>
<template>
  <section class="m01-card board">
    <div class="m01-section-title">
      <h2>综合榜</h2>
      <span>共 {{ items.length }} 道</span>
    </div>
    <ol ref="list" class="m01-rank-list" tabindex="0" aria-label="综合榜排名">
      <li v-for="(item, index) in items" :key="item.id">
        <span class="m01-rank-number">{{ index + 1 }}</span>
        <RouterLink :to="`/dishes/${item.id}`" :aria-label="item.name">
          <DishPhoto :src="item.imageUrl" />
          <span
            ><strong :title="item.name">{{ item.name }}</strong
            ><small>{{ item.cafeteria }} · {{ money(item.priceFen) }}</small></span
          >
        </RouterLink>
        <button
          class="m01-rank-score"
          type="button"
          aria-haspopup="dialog"
          :aria-label="`${item.name}星级分布，${item.average.toFixed(1)} 分，${item.count} 人评分`"
          @click="show(item)"
        >
          <strong>{{ item.average.toFixed(1) }}</strong><small>{{ item.count }} 人评分</small>
        </button>
      </li>
    </ol>
    <dialog
      ref="popup"
      aria-labelledby="score-title"
      @close="selected = undefined"
      @click.self="popup?.close()"
    >
      <article v-if="selected">
        <div class="m01-section-title">
          <h2 id="score-title">{{ selected.name }} · 星级分布</h2>
          <button type="button" aria-label="关闭" autofocus @click="popup?.close()">×</button>
        </div>
        <div class="score-summary">
          <DishPhoto v-if="selected.imageUrl" :src="selected.imageUrl" eager />
          <div>
            <p>{{ selected.cafeteria }} · {{ selected.window }} · {{ money(selected.priceFen) }}</p>
            <strong>{{ selected.average.toFixed(1) }} 分 · {{ selected.count }} 人评分</strong>
          </div>
        </div>
        <StarChart :distribution="selected.distribution" />
        <dl class="m01-star-counts">
          <div v-for="star in stars" :key="star">
            <dt>{{ star }} 星</dt>
            <dd>{{ selected.distribution[star] }} 人</dd>
          </div>
        </dl>
        <RouterLink :to="`/dishes/${selected.id}`">查看菜品详情 →</RouterLink>
      </article>
    </dialog>
  </section>
</template>
