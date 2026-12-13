<script setup lang="ts">
import { ref } from 'vue'
import DishCard from '../components/DishCard.vue'
import EmptyState from '../components/EmptyState.vue'
import FilterPanel from '../components/FilterPanel.vue'
import { useCatalogStore } from '../stores/catalog'

const catalog = useCatalogStore()
const isLoading = ref(false)
const loadError = ref(false)

function retry() {
  isLoading.value = true
  loadError.value = false
  window.setTimeout(() => { isLoading.value = false }, 450)
}
</script>

<template>
  <div class="page-shell"><section class="page-hero"><div class="container page-hero-inner"><p class="eyebrow">DISCOVER</p><h1>找到下一口喜欢。</h1><p>从熟悉的窗口开始，或让筛选带你去一处新发现。</p></div></section><section class="section explore-layout container"><FilterPanel v-model="catalog.filters" :result-count="catalog.filteredDishes.length" @reset="catalog.clearFilters" /><div class="results-area"><div class="results-toolbar"><div><p class="eyebrow">{{ catalog.filteredDishes.length }} RESULTS</p><h2>校园菜品目录</h2></div><RouterLink class="button primary small" :to="{ path: '/today', query: { meal: catalog.filters.meal, maxPrice: catalog.filters.maxPrice } }">带条件去抽签 <span>↗</span></RouterLink></div><div v-if="isLoading" class="loading-state"><span class="spinner"></span><p>正在整理今天的菜单…</p></div><EmptyState v-else-if="loadError" title="菜单暂时走神了" description="保留你的筛选条件，再试一次就好。" @retry="retry" /><EmptyState v-else-if="catalog.filteredDishes.length === 0" title="还没有找到合适的菜" description="试着放宽预算或少选一个标签。" @retry="catalog.clearFilters" /><div v-else class="dish-grid"><DishCard v-for="dish in catalog.filteredDishes" :key="dish.id" :dish="dish" @favorite="catalog.toggleFavorite" /></div></div></section></div>
</template>
