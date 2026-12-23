<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { filterQuery, readFilterQuery } from '../api/draw'
import TodayPage from '../features/draw/TodayPage.vue'
import FilterPanel from '../components/FilterPanel.vue'
import { useSessionStore } from '../stores/session'
import type { DishFilters } from '../types/foodie'
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const initialFilters = readFilterQuery(new URL(route.fullPath, window.location.origin).searchParams)
function rememberScope(filters: DishFilters) {
  const query = filterQuery(filters)
  void router.replace({ path: '/today', query: Object.fromEntries(query) })
}
</script>
<template>
  <TodayPage
    v-if="session.viewer"
    :key="session.viewer.id"
    :viewer-id="session.viewer.id"
    :initial-filters="initialFilters"
    @scope-change="rememberScope"
    ><template #filters="{ modelValue, update }"
      ><FilterPanel
        :show-favorites="false"
        :model-value="modelValue"
        @update:model-value="update" /></template
  ></TodayPage>
</template>
