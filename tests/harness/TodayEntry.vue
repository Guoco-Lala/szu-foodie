<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { filterQuery, readFilterQuery } from '../../src/api/draw'
import TodayPage from '../../src/features/draw/TodayPage.vue'
import type { DishFilters } from '../../src/types/foodie'
import { viewer } from './session'

const route = useRoute()
const router = useRouter()
const initialFilters = readFilterQuery(new URL(route.fullPath, 'http://localhost').searchParams)

function rememberScope(filters: DishFilters) {
  const query = filterQuery(filters)
  void router.replace({ path: '/today', query: Object.fromEntries(query) })
}
</script>

<template>
  <TodayPage
    v-if="viewer"
    :key="viewer.id"
    :viewer-id="viewer.id"
    :initial-filters="initialFilters"
    @scope-change="rememberScope"
  />
</template>
