<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { filterQuery, readFilterQuery } from '../api/draw'
import TodayPage from '../features/draw/TodayPage.vue'
import FilterPanel from '../components/FilterPanel.vue'
import { useSessionStore } from '../stores/session'
import type { DishFilters, Meal } from '../types/foodie'
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const initialFilters = readFilterQuery(new URL(route.fullPath, window.location.origin).searchParams)
const initialMeal: Meal = route.query.meal === 'DINNER' ? 'DINNER' : 'LUNCH'
function rememberScope(meal: Meal, filters: DishFilters) {
  const query = filterQuery(filters)
  query.set('meal', meal)
  void router.replace({ path: '/today', query: Object.fromEntries(query) })
}
</script>
<template>
  <TodayPage
    v-if="session.viewer"
    :key="session.viewer.id"
    :viewer-id="session.viewer.id"
    :initial-meal="initialMeal"
    :initial-filters="initialFilters"
    @scope-change="rememberScope"
    ><template #filters="{ modelValue, update }"
      ><FilterPanel
        show-favorites
        :model-value="modelValue"
        @update:model-value="update" /></template
  ></TodayPage>
</template>
