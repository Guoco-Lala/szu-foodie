<script setup lang="ts">
import { computed, toRef } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { stars, type Viewer } from '../../types/foodie'
import { localTimestamp } from '../presentation'
import { useDishFeedback } from './useDishFeedback'
import '../m01.css'

const props = defineProps<{ dishId: number; viewer?: Viewer | null }>()
const route = useRoute()
const canInteract = computed(() => props.viewer?.role === 'STUDENT')
const {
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
  deleteComment: removeComment,
} = useDishFeedback(toRef(props, 'dishId'), toRef(props, 'viewer'))
function deleteComment(id: number) {
  if (window.confirm('确定删除这条评论？')) void removeComment(id)
}
</script>

<template>
  <div class="m01-feedback m01-stack">
    <section class="m01-card" aria-label="评分和点赞">
      <h2>同学评价</h2>
      <template v-if="feedback">
        <div class="m01-score">
          <strong>{{ feedback.average?.toFixed(1) ?? '暂无评分' }}</strong>
          <span>{{ feedback.count }} 人评分</span>
        </div>
        <template v-if="canInteract">
          <form class="m01-rating-form" @submit.prevent="saveRating">
            <fieldset :disabled="isSavingRating">
              <legend>
                我的评分{{ feedback.myScore ? ` · 已评 ${feedback.myScore} 星` : '' }}
              </legend>
              <div class="m01-score-options">
                <label v-for="star in [...stars].reverse()" :key="star">
                  <input v-model="rating" type="radio" :name="`rating-${dishId}`" :value="star" />
                  <span>{{ star }} 星</span>
                </label>
              </div>
            </fieldset>
            <button class="m01-primary" type="submit" :disabled="!rating || isSavingRating">
              {{ isSavingRating ? '正在保存…' : '保存评分' }}
            </button>
            <p v-if="ratingError" role="alert" class="m01-error">{{ ratingError }}</p>
            <p v-if="ratingNotice" role="status" class="m01-success">{{ ratingNotice }}</p>
          </form>
          <button
            type="button"
            :aria-pressed="feedback.liked"
            :disabled="isSavingLike"
            @click="toggleLike"
          >
            {{ feedback.liked ? '取消点赞' : '点赞' }} · {{ feedback.likeCount }}
          </button>
          <p v-if="likeError" role="alert" class="m01-error">{{ likeError }}</p>
        </template>
        <p v-else>
          {{ feedback.likeCount }} 个赞
          <RouterLink v-if="!viewer" :to="{ path: '/login', query: { next: route.fullPath } }"
            >登录后参与评价</RouterLink
          >
        </p>
      </template>
      <div v-else-if="feedbackError">
        <p role="alert" class="m01-error">{{ feedbackError }}</p>
        <button type="button" @click="feedbackRefresh += 1">重试读取评价</button>
      </div>
      <p v-else role="status">正在读取评价…</p>
    </section>
    <section class="m01-card" aria-label="评论">
      <h2>评论</h2>
      <form v-if="canInteract" class="m01-comment-form" @submit.prevent="saveComment">
        <label>写评论<textarea v-model="commentText" rows="3" :disabled="isSavingComment" /></label>
        <div class="m01-actions">
          <button
            class="m01-primary"
            type="submit"
            :disabled="
              !commentText.trim() || [...commentText.trim()].length > 500 || isSavingComment
            "
          >
            发表评论
          </button>
          <span>{{ [...commentText.trim()].length }} / 500</span>
        </div>
      </form>
      <p v-if="commentError" role="alert" class="m01-error">{{ commentError }}</p>
      <p v-if="isLoadingComments" role="status">正在读取评论…</p>
      <div v-else-if="commentsError">
        <p role="alert" class="m01-error">{{ commentsError }}</p>
        <button type="button" @click="commentsRefresh += 1">重试读取评论</button>
      </div>
      <template v-else-if="comments?.items.length">
        <ul class="m01-comments">
          <li v-for="comment in comments.items" :key="comment.id">
            <div class="m01-section-title">
              <strong>{{ comment.nickname }}</strong>
              <time :datetime="comment.createdAt">{{ localTimestamp(comment.createdAt) }}</time>
            </div>
            <p>{{ comment.content }}</p>
            <button
              v-if="comment.userId === viewer?.id && canInteract"
              type="button"
              :disabled="isSavingComment"
              @click="deleteComment(comment.id)"
            >
              删除我的评论
            </button>
          </li>
        </ul>
        <div v-if="comments.total > comments.pageSize" class="m01-actions">
          <button
            type="button"
            :disabled="commentsPage === 1 || isSavingComment"
            @click="commentsPage -= 1"
          >
            上一页评论
          </button>
          <span>第 {{ commentsPage }} 页</span>
          <button
            type="button"
            :disabled="commentsPage * comments.pageSize >= comments.total || isSavingComment"
            @click="commentsPage += 1"
          >
            下一页评论
          </button>
        </div>
      </template>
      <p v-else>还没有评论。</p>
    </section>
  </div>
</template>
