<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import CafeteriaSelect from '../../components/CafeteriaSelect.vue'
import { getCafeterias, getFloors, getTags } from '../../api/catalog'
import type { DishFilters } from '../../types/foodie'

const props = defineProps<{
  modelValue: DishFilters
  showFavorites?: boolean
  hideBasic?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: DishFilters] }>()

function update<K extends keyof DishFilters>(key: K, value: DishFilters[K]) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

const cafeteriaOptions = ref<string[]>([])
const floorOptions = ref<string[]>([])
const tagOptions = ref<string[]>([])
onMounted(async () => {
  const [cafeterias, floors, tags] = await Promise.all([
    getCafeterias().catch(() => []),
    getFloors().catch(() => []),
    getTags().catch(() => []),
  ])
  cafeteriaOptions.value = cafeterias
  floorOptions.value = floors
  tagOptions.value = tags
})

const expanded = ref(false)
const budgetValues = computed(() => {
  const values = Array.from({ length: 20 }, (_, index) => (index + 1) * 5)
  for (const fen of [props.modelValue.minFen, props.modelValue.maxFen]) {
    if (fen !== undefined) {
      const yuan = fen / 100
      if (!values.includes(yuan)) values.push(yuan)
    }
  }
  return values.sort((a, b) => a - b)
})
const floorValues = computed(() => {
  const values = [...floorOptions.value]
  if (props.modelValue.floor && !values.includes(props.modelValue.floor))
    values.unshift(props.modelValue.floor)
  return values
})
const tagValues = computed(() => {
  const values = [...tagOptions.value]
  for (const tag of props.modelValue.tags ?? []) if (!values.includes(tag)) values.unshift(tag)
  return values
})
const chips = computed(() => {
  const { q, cafeteria, floor, minFen, maxFen } = props.modelValue
  return [
    { key: 'q', label: q },
    { key: 'cafeteria', label: cafeteria },
    { key: 'floor', label: floor && '楼层 ' + floor },
    { key: 'minFen', label: minFen !== undefined ? '最低 ¥' + minFen / 100 : '' },
    { key: 'maxFen', label: maxFen !== undefined ? '最高 ¥' + maxFen / 100 : '' },
  ] as const
})
function removeTag(tag: string) {
  update(
    'tags',
    props.modelValue.tags?.filter((t) => t !== tag),
  )
}
function text(event: Event) {
  if (event.target instanceof HTMLInputElement) update('q', event.target.value)
}
function addTag(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return
  const value = event.target.value
  event.target.value = ''
  if (!value || props.modelValue.tags?.includes(value)) return
  update('tags', [...(props.modelValue.tags ?? []), value])
}
function favorites(event: Event) {
  if (event.target instanceof HTMLInputElement) update('favoritesOnly', event.target.checked)
}
function budget(event: Event, key: 'minFen' | 'maxFen') {
  if (!(event.target instanceof HTMLSelectElement)) return
  const value = event.target.value
  update(key, value === '' ? undefined : Math.round(Number(value) * 100))
}
function floor(event: Event) {
  if (event.target instanceof HTMLSelectElement) update('floor', event.target.value || undefined)
}
function yuanLabel(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}
</script>

<template>
  <div class="m01-fields">
    <template v-if="!hideBasic">
      <label
        >关键词<input
          :value="modelValue.q"
          placeholder="搜索菜名"
          @keydown.enter="($event.target as HTMLInputElement).blur()"
          @change="text"
      /></label>
      <label
        >食堂<CafeteriaSelect
          :model-value="modelValue.cafeteria ?? ''"
          :options="cafeteriaOptions"
          placeholder="全部食堂"
          @update:model-value="update('cafeteria', $event)"
      /></label>

      <label
        >最低预算（元）<select
          :value="modelValue.minFen === undefined ? '' : String(modelValue.minFen / 100)"
          @change="budget($event, 'minFen')"
        >
          <option value="">不限</option>
          <option v-for="value in budgetValues" :key="value" :value="String(value)">
            ¥{{ yuanLabel(value) }}
          </option>
        </select></label
      >
      <label
        >最高预算（元）<select
          :value="modelValue.maxFen === undefined ? '' : String(modelValue.maxFen / 100)"
          @change="budget($event, 'maxFen')"
        >
          <option value="">不限</option>
          <option v-for="value in budgetValues" :key="value" :value="String(value)">
            ¥{{ yuanLabel(value) }}
          </option>
        </select></label
      >
      <label v-if="showFavorites" class="m01-check"
        ><input
          type="checkbox"
          :checked="modelValue.favoritesOnly"
          @change="favorites"
        />仅收藏</label
      >
    </template>
    <div class="filter-actions">
      <button
        type="button"
        class="more-filters"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        更多筛选 {{ expanded ? '⌃' : '⌄' }}
      </button>
      <slot name="actions" />
    </div>
    <div v-if="expanded" class="extra-filters">
      <label
        >楼层<select :value="modelValue.floor ?? ''" @change="floor">
          <option value="">不限</option>
          <option v-for="value in floorValues" :key="value" :value="value">{{ value }}</option>
        </select></label
      >
      <label
        >口味标签<select value="" @change="addTag">
          <option value="">选择标签</option>
          <option v-for="value in tagValues" :key="value" :value="value">{{ value }}</option>
        </select></label
      >
    </div>
  </div>
  <div class="filter-chips">
    <template v-for="chip in chips" :key="chip.key"
      ><button type="button" v-if="chip.label" @click="update(chip.key, undefined)">
        {{ chip.label }} ×
      </button></template
    >
    <button type="button" v-for="(tag, i) in modelValue.tags" :key="i" @click="removeTag(tag)">
      {{ tag }} ×
    </button>
  </div>
</template>
<style scoped>
.extra-filters {
  display: grid;
  grid-column: 1/-1;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.m01-fields label {
  min-width: 0;
}
.filter-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.filter-chips:not(:empty) {
  margin-top: 12px;
}
.filter-chips button,
.more-filters {
  background: #edf7f2;
  border: none;
  color: #146757;
  padding: 9px 12px;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.filter-actions {
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
.more-filters {
  align-self: end;
  min-height: 40px;
  white-space: nowrap;
}
</style>
