<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { filterQuery, readFilterQuery } from '../../src/api/draw'
import TodayPage from '../../src/features/draw/TodayPage.vue'
import type { DishFilters, Meal } from '../../src/types/foodie'
import { viewer } from './session'

const route = useRoute()
const router = useRouter()
const initialFilters = readFilterQuery(new URL(route.fullPath, 'http://localhost').searchParams)
const initialMeal: Meal = route.query.meal === 'DINNER' ? 'DINNER' : 'LUNCH'

function rememberScope(meal: Meal, filters: DishFilters) {
  const query = filterQuery(filters)
  query.set('meal', meal)
  void router.replace({ path: '/today', query: Object.fromEntries(query) })
}
</script>

<template>
  <TodayPage
    v-if="viewer"
    :key="viewer.id"
    :viewer-id="viewer.id"
    :initial-meal="initialMeal"
    :initial-filters="initialFilters"
    @scope-change="rememberScope"
  />
</template>
