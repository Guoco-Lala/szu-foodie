<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DishCard from '../components/DishCard.vue'
import EmptyState from '../components/EmptyState.vue'
import FilterPanel from '../components/FilterPanel.vue'
import { getDishes } from '../api/catalog'
import { filterQuery, readFilterQuery } from '../api/draw'
import { ApiError, errorMessage } from '../api/request'
import { useCatalogStore } from '../stores/catalog'
import { useSessionStore } from '../stores/session'
import type { DishFilters, DishSummary, Meal, Page } from '../types/foodie'
const route = useRoute()
const router = useRouter()
const catalog = useCatalogStore()
const session = useSessionStore()
const initialFilters = readFilterQuery(new URL(route.fullPath, window.location.origin).searchParams)
if (session.role !== 'STUDENT') delete initialFilters.favoritesOnly
const filters = ref<DishFilters>(initialFilters)
const meal = ref<Meal>(route.query.meal === 'DINNER' ? 'DINNER' : 'LUNCH')
const requestedPage = Number(route.query.page)
const page = ref(Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1)
const sort = ref(
  ['priceAsc', 'priceDesc', 'newest'].includes(String(route.query.sort))
    ? String(route.query.sort)
    : 'default',
)
const data = ref<Page<DishSummary>>()
const isLoading = ref(true)
const error = ref('')
const refresh = ref(0)
const rangeError = computed(() =>
  (filters.value.minFen ?? 0) > (filters.value.maxFen ?? Infinity)
    ? '最低预算不能高于最高预算。'
    : '',
)
const drawQuery = computed(() => {
  const query = filterQuery(filters.value)
  query.set('meal', meal.value)
  return Object.fromEntries(query)
})
watch(
  [filters, meal, sort],
  () => {
    page.value = 1
  },
  { deep: true },
)
watch(
  [
    filters,
    meal,
    sort,
    page,
    refresh,
    () => filters.value.favoritesOnly && catalog.favoritesRevision,
  ],
  async (_, __, cleanup) => {
    const controller = new AbortController()
    const { signal } = controller
    cleanup(() => controller.abort())
    data.value = undefined
    isLoading.value = !rangeError.value
    error.value = ''
    const location = {
      path: '/explore',
      query: { ...drawQuery.value, sort: sort.value, page: page.value },
    }
    void router.replace(location)
    if (rangeError.value) return
    try {
      const result = await getDishes(filters.value, meal.value, page.value, signal, sort.value)
      if (signal.aborted) return
      if (result.page !== page.value) {
        page.value = result.page
        return
      }
      data.value = result
    } catch (cause) {
      if (signal.aborted) return
      if (cause instanceof ApiError && cause.status === 401 && filters.value.favoritesOnly) {
        session.clear()
        await router.replace({ path: '/login', query: { next: router.resolve(location).fullPath } })
        return
      }
      error.value = errorMessage(cause)
    } finally {
      if (!signal.aborted) isLoading.value = false
    }
  },
  { deep: true, immediate: true },
)
</script>
<template>
  <div class="page-shell">
    <section class="page-hero">
      <div class="container page-hero-inner">
        <h1>找到下一口喜欢。</h1>
        <p>从熟悉的窗口开始，让口味和预算带你发现下一餐。</p>
      </div>
    </section>
    <section class="section explore-layout container">
      <aside class="filter-panel">
        <div class="filter-heading">
          <h2>按你的口味找</h2>
          <button class="clear-button" type="button" @click="filters = {}">清除</button>
        </div>
        <fieldset class="meal-filter">
          <legend>餐次</legend>
          <div class="segmented">
            <button type="button" :class="{ selected: meal === 'LUNCH' }" @click="meal = 'LUNCH'">
              午餐</button
            ><button
              type="button"
              :class="{ selected: meal === 'DINNER' }"
              @click="meal = 'DINNER'"
            >
              晚餐
            </button>
          </div>
          <label class="catalog-sort"
            >排序
            <select v-model="sort" aria-label="排序">
              <option value="default">默认顺序</option>
              <option value="priceAsc">价格从低到高</option>
              <option value="priceDesc">价格从高到低</option>
              <option value="newest">最新收录</option>
            </select>
          </label>
        </fieldset>
        <FilterPanel v-model="filters" :show-favorites="session.role === 'STUDENT'" />
      </aside>
      <div class="results-area">
        <div class="results-toolbar">
          <div>
            <p v-if="data" class="result-count">{{ data.total }} 道菜品</p>
            <h2>校园菜品目录</h2>
          </div>
          <RouterLink
            v-if="!rangeError && session.role !== 'ADMIN'"
            class="button primary small"
            :to="{ path: '/today', query: drawQuery }"
            >带条件去抽签 <span>↗</span></RouterLink
          >
        </div>
        <p v-if="rangeError" role="alert" class="form-error">{{ rangeError }}</p>
        <div v-else-if="isLoading" class="loading-state" role="status">
          <span class="spinner"></span>
          <p>正在整理菜单…</p>
        </div>
        <EmptyState
          v-else-if="error"
          title="菜单加载失败"
          :description="error"
          @retry="refresh += 1"
        /><EmptyState
          v-else-if="!data?.items.length"
          title="还没有找到合适的菜"
          description="试着放宽预算或减少筛选条件。"
          @retry="filters = {}"
        />
        <div v-else class="dish-grid">
          <DishCard v-for="dish in data.items" :key="dish.id" :dish="dish" />
        </div>
        <div v-if="data && data.total > data.pageSize" class="pagination">
          <button
            class="button secondary small"
            type="button"
            :disabled="page === 1 || isLoading"
            @click="page -= 1"
          >
            上一页</button
          ><span>第 {{ page }} / {{ Math.ceil(data.total / data.pageSize) }} 页</span
          ><button
            class="button secondary small"
            type="button"
            :disabled="page * data.pageSize >= data.total || isLoading"
            @click="page += 1"
          >
            下一页
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
