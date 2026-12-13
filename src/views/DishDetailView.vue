<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useCatalogStore } from '../stores/catalog'

const route = useRoute()
const catalog = useCatalogStore()
const dish = computed(() => catalog.getDish(Number(route.params.id)))
</script>

<template>
  <div v-if="dish" class="detail-page"><div class="container"><RouterLink class="back-link" to="/explore">← 返回菜品目录</RouterLink><div class="detail-grid"><div class="detail-image"><img :src="dish.image" :alt="dish.name" /></div><div class="detail-copy"><p class="eyebrow">{{ dish.cafeteria }} · {{ dish.window }}</p><h1>{{ dish.name }}</h1><div class="detail-rating"><span>★ {{ dish.rating.toFixed(1) }}</span><span>{{ dish.ratingCount }} 人评价</span></div><p class="detail-description">{{ dish.description }}</p><div class="detail-meta"><div><span>价格</span><strong>¥{{ (dish.priceFen / 100).toFixed(1) }}</strong></div><div><span>适合餐次</span><strong>{{ dish.mealSlots.join(' / ') }}</strong></div><div><span>位置</span><strong>{{ dish.floor }} · {{ dish.window }}</strong></div></div><div class="detail-tags"><span v-for="tag in dish.tags" :key="tag">{{ tag }}</span></div><div class="detail-actions"><button class="button primary" type="button" @click="catalog.toggleFavorite(dish.id)">{{ dish.isFavorite ? '已收藏' : '收藏这道菜' }} <span>{{ dish.isFavorite ? '♥' : '♡' }}</span></button><RouterLink class="button secondary" :to="{ path: '/today', query: { dish: dish.id } }">去抽签页</RouterLink></div></div></div><section class="detail-notice"><span>✦</span><p>每一道公开菜品都经过审核。价格和窗口信息来自同学投稿，欢迎你帮忙补充最新变化。</p></section></div></div><div v-else class="container"><EmptyState title="找不到这道菜" description="它可能还在审核中，或者链接已经过期。" @retry="$router.push('/explore')" /></div>
</template>
