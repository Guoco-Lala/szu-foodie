import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { getCandidates } from '../../api/draw'
import { ApiError, errorMessage } from '../../api/request'
import type { DishFilters, DishSummary } from '../../types/foodie'
import { drawNext, newRound } from './round'
import { useTodayMeals } from './todayMeals'

export function useMealDraw(filters: Ref<DishFilters>, viewerId: Ref<number>) {
  const records = useTodayMeals()
  const candidates = ref<DishSummary[]>([])
  const selectedIds = ref(new Set<number>())
  const round = ref(newRound([]))
  const queryError = ref('')
  const recordError = ref('')
  const saveError = ref('')
  const isLoading = ref(false)
  const isReading = ref(false)
  const isSaving = ref(false)
  const needsReplacement = ref(false)
  const hasConflict = ref(false)
  const savedDishId = ref<number>()
  const refreshQuery = ref(0)
  const refreshRecord = ref(0)
  let saveScope = 0
  onScopeDispose(() => {
    saveScope += 1
  })

  const result = computed(() => candidates.value.find(({ id }) => id === round.value.result))
  const rangeError = computed(() => {
    const { minFen = 0, maxFen = Infinity } = filters.value
    return minFen > maxFen ? '最低预算不能高于最高预算。' : ''
  })

  function clearResult() {
    round.value = newRound(selectedIds.value)
    saveError.value = ''
    savedDishId.value = undefined
    needsReplacement.value = false
    hasConflict.value = false
  }

  function selectBatch(invert: boolean) {
    const allSelected = selectedIds.value.size === candidates.value.length
    selectedIds.value = new Set(
      candidates.value
        .filter(({ id }) => (invert ? !selectedIds.value.has(id) : !allSelected))
        .map((dish) => dish.id),
    )
    clearResult()
  }
  function restoreCandidates() {
    selectedIds.value = new Set(candidates.value.map(({ id }) => id))
    clearResult()
  }

  function toggleCandidate(id: number, checked: boolean) {
    const nextIds = new Set(selectedIds.value)
    if (checked) nextIds.add(id)
    else nextIds.delete(id)
    selectedIds.value = nextIds
    clearResult()
  }

  watch(
    [filters, viewerId, refreshQuery],
    async (_, __, onCleanup) => {
      const controller = new AbortController()
      onCleanup(() => controller.abort())
      candidates.value = []
      restoreCandidates()
      queryError.value = ''
      isLoading.value = !rangeError.value
      if (rangeError.value) return
      try {
        const response = await getCandidates(filters.value, controller.signal)
        if (controller.signal.aborted) return
        candidates.value = [...new Map(response.items.map((item) => [item.id, item])).values()]
        restoreCandidates()
      } catch (error) {
        if (!controller.signal.aborted) queryError.value = errorMessage(error)
      } finally {
        if (!controller.signal.aborted) isLoading.value = false
      }
    },
    { immediate: true, deep: true },
  )

  watch(
    [viewerId, refreshRecord],
    async ([id], previous, onCleanup) => {
      const controller = new AbortController()
      onCleanup(() => controller.abort())
      if (id !== previous?.[0]) {
        records.reset()
        saveScope += 1
        isSaving.value = false
      }
      recordError.value = ''
      isReading.value = true
      try {
        await records.refresh(controller.signal)
      } catch (error) {
        if (!controller.signal.aborted) recordError.value = errorMessage(error)
      } finally {
        if (!controller.signal.aborted) isReading.value = false
      }
    },
    { immediate: true },
  )

  function nextDish() {
    if (isSaving.value || !round.value.remaining.length) return
    round.value = drawNext(round.value)
    saveError.value = ''
    needsReplacement.value = false
    savedDishId.value = undefined
    hasConflict.value = false
  }

  function reloadAfterConflict() {
    refreshQuery.value += 1
    refreshRecord.value += 1
  }

  async function saveChoice(replace = false) {
    const today = records.today
    const dish = result.value
    if (!today || !dish || isReading.value || isSaving.value || hasConflict.value) return
    const previous = today.choice
    if (previous && previous.dish.id !== dish.id && !replace) {
      needsReplacement.value = true
      return
    }
    await persistChoice(today.date, dish.id)
  }

  async function persistChoice(date: string, dishId: number) {
    const scope = saveScope
    isSaving.value = true
    needsReplacement.value = false
    saveError.value = ''
    try {
      await records.save(date, dishId)
      if (scope === saveScope) savedDishId.value = dishId
    } catch (error) {
      if (scope !== saveScope) return
      saveError.value = errorMessage(error)
      hasConflict.value = error instanceof ApiError && error.status === 409
    } finally {
      if (scope === saveScope) isSaving.value = false
    }
  }

  return {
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
    selectBatch,
    clearResult,
    saveChoice,
    reloadAfterConflict,
  }
}
