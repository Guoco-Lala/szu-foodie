import { onScopeDispose, ref, watch, type Ref } from 'vue'
import {
  addDishComment,
  getDishComments,
  getDishFeedback,
  rateDish,
  removeDishComment,
  setDishLike,
} from '../../api/feedback'
import { errorMessage } from '../../api/request'
import type { DishComment, DishFeedback, Page, Star, Viewer } from '../../types/foodie'

export function useDishFeedback(dishId: Ref<number>, viewer: Ref<Viewer | null | undefined>) {
  const feedback = ref<DishFeedback>()
  const feedbackError = ref('')
  const feedbackRefresh = ref(0)
  const rating = ref<Star>()
  const isSavingRating = ref(false)
  const isSavingLike = ref(false)
  const ratingError = ref('')
  const likeError = ref('')
  const ratingNotice = ref('')
  const comments = ref<Page<DishComment>>()
  const commentsError = ref('')
  const isLoadingComments = ref(true)
  const commentsPage = ref(1)
  const commentsRefresh = ref(0)
  const commentText = ref('')
  const commentError = ref('')
  const isSavingComment = ref(false)
  let scope = 0
  onScopeDispose(() => {
    scope += 1
  })

  watch([dishId, () => viewer.value?.id], () => {
    scope += 1
    isSavingRating.value = false
    isSavingLike.value = false
    isSavingComment.value = false
    rating.value = undefined
    ratingError.value = ''
    ratingNotice.value = ''
    likeError.value = ''
    commentError.value = ''
    commentText.value = ''
    commentsPage.value = 1
  })

  watch(
    [dishId, () => viewer.value?.id, feedbackRefresh],
    async (_, __, onCleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      onCleanup(() => controller.abort())
      feedback.value = undefined
      feedbackError.value = ''
      try {
        const data = await getDishFeedback(dishId.value, signal)
        if (signal.aborted) return
        feedback.value = data
        rating.value = data.myScore ?? undefined
      } catch (error) {
        if (!signal.aborted) feedbackError.value = errorMessage(error)
      }
    },
    { immediate: true },
  )

  watch(
    [dishId, commentsPage, commentsRefresh],
    async (_, __, onCleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      onCleanup(() => controller.abort())
      commentsError.value = ''
      isLoadingComments.value = true
      try {
        const data = await getDishComments(dishId.value, commentsPage.value, signal)
        if (!signal.aborted) comments.value = data
      } catch (error) {
        if (!signal.aborted) commentsError.value = errorMessage(error)
      } finally {
        if (!signal.aborted) isLoadingComments.value = false
      }
    },
    { immediate: true },
  )

  async function saveRating() {
    if (!rating.value || !feedback.value || isSavingRating.value) return
    const operation = scope
    ratingError.value = ''
    ratingNotice.value = ''
    isSavingRating.value = true
    try {
      const data = await rateDish(dishId.value, rating.value)
      if (operation !== scope || !feedback.value) return
      feedback.value = { ...feedback.value, ...data }
      ratingNotice.value = '评分已保存。'
    } catch (error) {
      if (operation === scope) ratingError.value = errorMessage(error)
    } finally {
      if (operation === scope) isSavingRating.value = false
    }
  }

  async function toggleLike() {
    if (!feedback.value || isSavingLike.value) return
    const operation = scope
    likeError.value = ''
    isSavingLike.value = true
    try {
      const data = await setDishLike(dishId.value, !feedback.value.liked)
      if (operation === scope && feedback.value) feedback.value = { ...feedback.value, ...data }
    } catch (error) {
      if (operation === scope) likeError.value = errorMessage(error)
    } finally {
      if (operation === scope) isSavingLike.value = false
    }
  }

  async function saveComment() {
    if (isSavingComment.value || !commentText.value.trim()) return
    await changeComments(async () => {
      await addDishComment(dishId.value, commentText.value)
      return 1
    }, true)
  }

  async function deleteComment(commentId: number) {
    if (isSavingComment.value) return
    await changeComments(async () => {
      await removeDishComment(dishId.value, commentId)
      const emptyPage = comments.value?.items.length === 1 && commentsPage.value > 1
      return emptyPage ? commentsPage.value - 1 : commentsPage.value
    })
  }

  async function changeComments(change: () => Promise<number>, clearInput = false) {
    const operation = scope
    commentError.value = ''
    isSavingComment.value = true
    try {
      const page = await change()
      if (operation !== scope) return
      if (clearInput) commentText.value = ''
      commentsPage.value = page
      commentsRefresh.value += 1
    } catch (error) {
      if (operation === scope) commentError.value = errorMessage(error)
    } finally {
      if (operation === scope) isSavingComment.value = false
    }
  }

  return {
    feedback,
    feedbackError,
    feedbackRefresh,
    rating,
    isSavingRating,
    ratingError,
    ratingNotice,
    isSavingLike,
    likeError,
    comments,
    commentsError,
    isLoadingComments,
    commentsPage,
    commentsRefresh,
    commentText,
    commentError,
    isSavingComment,
    saveRating,
    toggleLike,
    saveComment,
    deleteComment,
  }
}
