<script setup lang="ts">
import { computed, nextTick, ref, toRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  meals,
  mealLabels,
  type DishFilters,
  type DishSummary,
  type Meal,
} from '../../types/foodie'
import { money } from '../presentation'
import DrawFilters from './DrawFilters.vue'
import { useMealDraw } from './useMealDraw'
import { useTodayMeals } from './todayMeals'
import '../m01.css'

const props = defineProps<{ viewerId: number; initialFilters?: DishFilters; initialMeal?: Meal }>()
const emit = defineEmits<{ scopeChange: [meal: Meal, filters: DishFilters] }>()
const meal = ref<Meal>(props.initialMeal ?? 'LUNCH')
const filters = ref<DishFilters>({ ...props.initialFilters })
const records = useTodayMeals()
const drawButton = ref<HTMLButtonElement>()
const resultPanel = ref<HTMLElement>()
const {
  candidates,
  selectedIds,
  round,
  result,
  rangeError,
  queryError,
  recordError,
  saveError,
  isLoading,
  isReading,
  isSaving,
  needsReplacement,
  hasConflict,
  savedDishId,
  refreshQuery,
  refreshRecord,
  nextDish,
  toggleCandidate,
  restoreCandidates,
  clearResult,
  saveChoice,
  reloadAfterConflict,
} = useMealDraw(meal, filters, toRef(props, 'viewerId'))

const alreadySaved = computed(
  () => result.value?.id === savedDishId.value && savedDishId.value !== undefined,
)

watch(
  [meal, filters],
  ([currentMeal, currentFilters]) => emit('scopeChange', currentMeal, currentFilters),
  { deep: true },
)

function onToggle(id: number, event: Event) {
  if (event.target instanceof HTMLInputElement) toggleCandidate(id, event.target.checked)
}

function context(dish: DishSummary) {
  return [dish.campus, dish.cafeteria, dish.floor, dish.window].join(' · ')
}

async function startDraw() {
  nextDish()
  await nextTick()
  resultPanel.value?.focus()
}

async function restartDraw() {
  clearResult()
  await nextTick()
  drawButton.value?.focus()
}

const matchedFilters = computed(() => {
  const { q, minFen, maxFen, tags, favoritesOnly } = filters.value
  const matched = [filters.value.campus, filters.value.cafeteria, filters.value.floor]
  if (q) matched.push(`关键词 ${q}`)
  if (minFen !== undefined) matched.push(`最低 ${money(minFen)}`)
  if (maxFen !== undefined) matched.push(`最高 ${money(maxFen)}`)
  if (tags?.length) matched.push(...tags.filter((tag) => result.value?.tags.includes(tag)))
  if (favoritesOnly) matched.push('我的收藏')
  return matched.filter((item): item is string => Boolean(item))
})
</script>

<template>
  <div class="m01-page">
    <header class="m01-heading">
      <h1>今天吃什么</h1>
      <p>选好范围，抽一道今天想吃的菜。</p>
    </header>

    <fieldset class="m01-meals" :disabled="isSaving">
      <legend class="m01-sr">选择餐次</legend>
      <label v-for="slot in meals" :key="slot">
        <input v-model="meal" type="radio" name="meal" :value="slot" />
        <span>{{ mealLabels[slot] }}</span>
      </label>
    </fieldset>

    <div class="m01-draw-grid">
      <aside class="m01-card m01-filter">
        <details open>
          <summary>菜品偏好</summary>
          <fieldset :disabled="isSaving">
            <legend class="m01-sr">筛选条件</legend>
            <slot
              name="filters"
              :model-value="filters"
              :update="(value: DishFilters) => (filters = value)"
            >
              <DrawFilters show-favorites v-model="filters" />
            </slot>
          </fieldset>
        </details>
      </aside>

      <div class="m01-stack">
        <section class="m01-card" aria-labelledby="candidates-label">
          <div class="m01-section-title">
            <h2 id="candidates-label">候选菜品</h2>
            <span v-if="!isLoading && candidates.length" class="m01-tag"
              >{{ selectedIds.size }} 道参与</span
            >
          </div>
          <p v-if="rangeError" class="m01-error" role="alert">{{ rangeError }}</p>
          <p v-else-if="isLoading" role="status">正在查找符合条件的菜品…</p>
          <div v-else-if="queryError" class="m01-stack">
            <p class="m01-error" role="alert">{{ queryError }}</p>
            <button type="button" @click="refreshQuery += 1">重试候选查询</button>
          </div>
          <p v-else-if="!candidates.length">当前没有符合条件的菜品。试着调整预算或口味。</p>
          <template v-else>
            <ul class="m01-candidates">
              <li v-for="dish in candidates" :key="dish.id">
                <label class="m01-check">
                  <input
                    type="checkbox"
                    :checked="selectedIds.has(dish.id)"
                    :disabled="isSaving"
                    @change="onToggle(dish.id, $event)"
                  />
                  <span
                    ><strong>{{ dish.name }}</strong
                    ><small>{{ dish.window }}</small></span
                  >
                  <b>{{ money(dish.priceFen) }}</b>
                </label>
              </li>
            </ul>
            <button
              v-if="selectedIds.size !== candidates.length"
              type="button"
              :disabled="isSaving"
              @click="restoreCandidates"
            >
              恢复全部候选
            </button>
            <p v-if="!selectedIds.size" role="status">请勾选至少一道菜。</p>
          </template>
          <button
            v-if="!result"
            ref="drawButton"
            class="m01-primary"
            type="button"
            :disabled="!selectedIds.size || isLoading || isSaving"
            @click="startDraw"
          >
            开始抽签
          </button>
        </section>

        <section
          v-if="result"
          ref="resultPanel"
          tabindex="-1"
          class="m01-card m01-result"
          aria-labelledby="result-label"
        >
          <div class="m01-section-title">
            <h2 id="result-label">抽签结果</h2>
            <span class="m01-tag">{{ mealLabels[meal] }}</span>
          </div>
          <img v-if="result.imageUrl" :src="result.imageUrl" :alt="result.name" />
          <div class="m01-result-name" aria-live="polite">
            <h3>{{ result.name }}</h3>
            <b>{{ money(result.priceFen) }}</b>
          </div>
          <p>{{ context(result) }}</p>
          <ul class="m01-tags" aria-label="匹配条件">
            <li v-for="tag in matchedFilters" :key="tag">{{ tag }}</li>
          </ul>
          <p v-if="!round.remaining.length">本轮候选已抽完。</p>
          <p v-if="saveError" class="m01-error" role="alert">{{ saveError }}</p>
          <p v-if="alreadySaved" class="m01-success" role="status">
            已保存今天的{{ mealLabels[meal] }}。
          </p>
          <div v-if="needsReplacement" class="m01-notice" role="status">
            <p>
              今天的{{ mealLabels[meal] }}已选「{{
                records.today?.[meal]?.dish.name
              }}」。要换成这道菜吗？
            </p>
            <div class="m01-actions">
              <button class="m01-primary" type="button" @click="saveChoice(true)">确认替换</button>
              <button type="button" @click="needsReplacement = false">取消替换</button>
            </div>
          </div>
          <div class="m01-actions">
            <button
              v-if="hasConflict"
              class="m01-primary"
              type="button"
              @click="reloadAfterConflict"
            >
              重新加载候选与记录
            </button>
            <button
              v-else
              class="m01-primary"
              type="button"
              :disabled="
                !records.today || isReading || isSaving || alreadySaved || needsReplacement
              "
              @click="saveChoice()"
            >
              {{ isSaving ? '正在保存…' : '就吃这个' }}
            </button>
            <button
              v-if="round.remaining.length"
              type="button"
              :disabled="isSaving"
              @click="nextDish"
            >
              换一道
            </button>
            <button v-else type="button" :disabled="isSaving" @click="restartDraw">重新开始</button>
            <RouterLink :to="`/dishes/${result.id}`">查看详情</RouterLink>
          </div>
        </section>

        <section class="m01-card" aria-labelledby="records-label">
          <div class="m01-section-title">
            <h2 id="records-label">今日已选</h2>
            <span>{{ records.today?.date }}</span>
          </div>
          <p v-if="isReading" role="status">正在读取今日记录…</p>
          <div v-else-if="recordError">
            <p class="m01-error" role="alert">{{ recordError }}</p>
            <button type="button" :disabled="isSaving" @click="refreshRecord += 1">
              重试读取今日记录
            </button>
          </div>
          <dl v-else class="m01-records">
            <div v-for="slot in meals" :key="slot">
              <dt>{{ mealLabels[slot] }}</dt>
              <dd>{{ records.today?.[slot]?.dish.name ?? '尚未选择' }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
    <p class="m01-footnote">实际供应以食堂窗口为准。</p>
  </div>
</template>
