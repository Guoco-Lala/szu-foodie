<script setup lang="ts">
import { computed, nextTick, ref, toRef, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave } from 'vue-router'
import DishPhoto from '../../components/DishPhoto.vue'
import type { DishFilters, DishSummary } from '../../types/foodie'
import { money } from '../presentation'
import DrawFilters from './DrawFilters.vue'
import { useMealDraw } from './useMealDraw'
import { useTodayMeals } from './todayMeals'
import '../m01.css'

const props = defineProps<{ viewerId: number; initialFilters?: DishFilters }>()
const emit = defineEmits<{ scopeChange: [filters: DishFilters] }>()
const filters = ref<DishFilters>({ ...props.initialFilters })
const records = useTodayMeals()
const preferencesOpen = ref(true)
const drawButton = ref<HTMLButtonElement>()
const resultPanel = ref<HTMLElement>()
const {
  candidates,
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
  clearResult,
  saveChoice,
  reloadAfterConflict,
} = useMealDraw(filters, toRef(props, 'viewerId'))

interface SavedDrawState {
  result: number
  remaining: number[]
  quickDraw: boolean
  savedDishId?: number
  needsReplacement: boolean
}

function readSavedDraw(): SavedDrawState | undefined {
  const raw: unknown = window.history.state?.todayDraw
  if (!raw || typeof raw !== 'object') return undefined
  const value = raw as Record<string, unknown>
  if (typeof value.result !== 'number' || !Array.isArray(value.remaining)) return undefined
  return {
    result: value.result,
    remaining: value.remaining.filter((id): id is number => typeof id === 'number'),
    quickDraw: value.quickDraw === true,
    savedDishId: typeof value.savedDishId === 'number' ? value.savedDishId : undefined,
    needsReplacement: value.needsReplacement === true,
  }
}

const savedDraw = readSavedDraw()
const restored = ref(false)
const quickDraw = ref(false)
const todayDish = computed(() => records.today?.choice?.dish)

watch(
  [isLoading, candidates, queryError],
  () => {
    if (restored.value || isLoading.value) return
    restored.value = true
    if (!savedDraw) return
    const validIds = new Set(candidates.value.map((dish) => dish.id))
    if (!validIds.has(savedDraw.result)) return
    round.value = {
      result: savedDraw.result,
      remaining: savedDraw.remaining.filter((id) => id !== savedDraw.result && validIds.has(id)),
    }
    quickDraw.value = savedDraw.quickDraw
    savedDishId.value = savedDraw.savedDishId
    needsReplacement.value = savedDraw.needsReplacement
  },
  { immediate: true },
)

onBeforeRouteLeave((to, from) => {
  const state = window.history.state
  if (!to.path.startsWith('/dishes/') || state?.current !== from.fullPath) return
  window.history.replaceState(
    {
      ...state,
      todayDraw: {
        result: round.value.result,
        remaining: [...round.value.remaining],
        quickDraw: quickDraw.value,
        savedDishId: savedDishId.value,
        needsReplacement: needsReplacement.value,
      },
    },
    '',
  )
})

const alreadySaved = computed(
  () => result.value?.id === savedDishId.value && savedDishId.value !== undefined,
)
const drawLabel = computed(() => {
  if (!result.value) return '开始抽签'
  return round.value.remaining.length ? '换一道' : '重新开始'
})

watch(filters, (value) => emit('scopeChange', value), { deep: true, immediate: true })

function context(dish: DishSummary) {
  return [dish.cafeteria, dish.floor, dish.window].join(' · ')
}

function switchPool(favoritesOnly: boolean) {
  if (Boolean(filters.value.favoritesOnly) !== favoritesOnly)
    filters.value = { ...filters.value, favoritesOnly }
}
async function startDraw() {
  quickDraw.value = Boolean(result.value)
  nextDish()
  await nextTick()
  resultPanel.value?.focus({ preventScroll: true })
  resultPanel.value?.scrollIntoView({ block: 'center' })
}

async function handleDraw() {
  if (result.value && !round.value.remaining.length) {
    clearResult()
    await nextTick()
    drawButton.value?.focus()
    return
  }
  if (!round.value.remaining.length) return
  await startDraw()
}

const matchedFilters = computed(() => {
  const { q, minFen, maxFen, tags, favoritesOnly } = filters.value
  const matched = [filters.value.cafeteria, filters.value.floor]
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

    <div class="m01-draw-grid">
      <aside class="m01-card m01-filter">
        <div class="meal-pool" role="group" aria-label="抽签池">
          <button
            type="button"
            :disabled="isSaving"
            :aria-pressed="!filters.favoritesOnly"
            @click="switchPool(false)"
          >
            全部菜品
          </button>
          <button
            type="button"
            :disabled="isSaving"
            :aria-pressed="!!filters.favoritesOnly"
            @click="switchPool(true)"
          >
            我的收藏
          </button>
        </div>
        <button
          type="button"
          class="preferences-toggle"
          :aria-expanded="preferencesOpen"
          @click="preferencesOpen = !preferencesOpen"
        >
          <span aria-hidden="true">{{ preferencesOpen ? '▼' : '▶' }}</span> 菜品偏好
        </button>
        <fieldset :disabled="isSaving">
          <legend class="m01-sr">筛选条件</legend>
          <DrawFilters v-model="filters" :hide-basic="!preferencesOpen">
            <template #actions>
              <button
                ref="drawButton"
                class="m01-primary draw-action"
                type="button"
                :disabled="!candidates.length || isLoading || isSaving"
                @click="handleDraw"
              >
                {{ drawLabel }}
              </button>
            </template>
          </DrawFilters>
        </fieldset>
        <p v-if="rangeError" class="m01-error" role="alert">{{ rangeError }}</p>
        <template v-else-if="queryError">
          <p class="m01-error" role="alert">{{ queryError }}</p>
          <button type="button" @click="refreshQuery += 1">重试候选查询</button>
        </template>
        <p v-else-if="isLoading" class="draw-status" role="status">正在查找符合条件的菜品…</p>
        <template v-else-if="!candidates.length">
          <p>当前没有符合条件的菜品。试着调整预算或口味。</p>
          <RouterLink v-if="filters.favoritesOnly" to="/explore">去发现菜品 →</RouterLink>
        </template>
        <p v-else-if="!result" class="draw-status" role="status">
          当前范围有 {{ candidates.length }} 道菜，点击“开始抽签”随机抽一道。
        </p>
      </aside>

      <div class="m01-stack">
        <section
          v-if="result"
          :key="result.id"
          ref="resultPanel"
          tabindex="-1"
          class="m01-card m01-result"
          :class="{ quick: quickDraw }"
          aria-labelledby="result-label"
        >
          <div class="m01-section-title">
            <div class="cloche" aria-hidden="true">
              <div class="plate">
                <i></i><i></i><i></i>
                <div class="lid"></div>
              </div>
            </div>
            <h2 id="result-label">抽签结果</h2>
          </div>
          <DishPhoto class="m01-result-photo" :src="result.imageUrl" :alt="result.name" eager />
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
          <p v-if="alreadySaved" class="m01-success" role="status">已保存今天的选择。</p>
          <div v-if="needsReplacement" class="m01-notice" role="status">
            <p>今天已选「{{ records.today?.choice?.dish.name }}」。要换成这道菜吗？</p>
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
          <RouterLink v-else-if="todayDish" class="today-choice" :to="`/dishes/${todayDish.id}`">
            <DishPhoto :src="todayDish.imageUrl" :alt="todayDish.name" />
            <span class="today-choice__copy">
              <strong>{{ todayDish.name }}</strong>
              <small>{{ todayDish.cafeteria }} · {{ todayDish.window }}</small>
            </span>
            <span class="today-choice__more">查看详情 →</span>
          </RouterLink>
          <p v-else>尚未选择</p>
        </section>
      </div>
    </div>
    <p class="m01-footnote">实际供应以食堂窗口为准。</p>
  </div>
</template>

<style scoped>
.m01-filter :deep(.filter-actions) {
  grid-column: 1 / -1;
}
.draw-action {
  align-self: end;
  min-height: 40px;
  white-space: nowrap;
}
.draw-status {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 0.88rem;
}
.today-choice {
  --dish-photo-width: 64px;
  display: flex;
  align-items: center;
  gap: 12px;
  color: inherit;
  text-decoration: none;
}
.today-choice :deep(.dish-photo) {
  flex: 0 0 64px;
  overflow: hidden;
  border-radius: 10px;
  background: #fff;
}
.today-choice__copy {
  display: grid;
  flex: 1;
  gap: 2px;
  min-width: 0;
}
.today-choice__copy strong {
  font-size: 1rem;
}
.today-choice__copy small {
  color: var(--muted);
  font-size: 0.82rem;
  overflow-wrap: anywhere;
}
.today-choice__more {
  white-space: nowrap;
  color: var(--m01-brand, #146757);
  font-size: 0.85rem;
}
</style>
