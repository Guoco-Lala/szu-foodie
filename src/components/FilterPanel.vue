<script setup lang="ts">
import { computed } from 'vue'
import type { Filters } from '../types'

const props = defineProps<{ modelValue: Filters; resultCount: number }>()
const emit = defineEmits<{ 'update:modelValue': [Filters]; reset: [] }>()
const allTags = ['荤食', '清淡', '米饭', '面食', '甜品', '重口']
const cafeterias = ['全部', '荔山餐厅', '风味餐厅', '南区餐厅']
const value = computed(() => props.modelValue)

function update<K extends keyof Filters>(key: K, next: Filters[K]) {
  emit('update:modelValue', { ...value.value, [key]: next })
}

function toggleTag(tag: string) {
  const tags = value.value.tags.includes(tag) ? value.value.tags.filter((item) => item !== tag) : [...value.value.tags, tag]
  update('tags', tags)
}
</script>

<template>
  <aside class="filter-panel">
    <div class="filter-heading"><div><p class="eyebrow">FILTER</p><h2>按你的口味找</h2></div><button class="clear-button" type="button" @click="emit('reset')">清除</button></div>
    <label class="search-field"><span>⌕</span><input :value="value.query" type="search" placeholder="搜索菜名或关键词" @input="update('query', ($event.target as HTMLInputElement).value)" /></label>
    <fieldset><legend>餐次</legend><div class="segmented"><button v-for="meal in ['全部', '午餐', '晚餐']" :key="meal" type="button" :class="{ selected: value.meal === meal }" @click="update('meal', meal as Filters['meal'])">{{ meal }}</button></div></fieldset>
    <fieldset><legend>食堂</legend><div class="select-wrap"><select :value="value.cafeteria" @change="update('cafeteria', ($event.target as HTMLSelectElement).value)"><option v-for="cafeteria in cafeterias" :key="cafeteria">{{ cafeteria }}</option></select><span>⌄</span></div></fieldset>
    <fieldset><legend>预算上限 <strong>¥{{ value.maxPrice }}</strong></legend><input class="range" type="range" min="6" max="30" step="1" :value="value.maxPrice" @input="update('maxPrice', Number(($event.target as HTMLInputElement).value))" /><div class="range-labels"><span>¥6</span><span>¥30</span></div></fieldset>
    <fieldset><legend>口味标签</legend><div class="tag-options"><button v-for="tag in allTags" :key="tag" type="button" :class="{ selected: value.tags.includes(tag) }" @click="toggleTag(tag)">{{ tag }}</button></div></fieldset>
    <label class="check-row"><input :checked="value.favoritesOnly" type="checkbox" @change="update('favoritesOnly', ($event.target as HTMLInputElement).checked)" /><span>只看我的收藏</span></label>
    <p class="filter-count">找到 <strong>{{ resultCount }}</strong> 道符合条件的菜</p>
  </aside>
</template>
