<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { setFavorite } from '../api/catalog'
import { useCatalogStore } from '../stores/catalog'
import { errorMessage } from '../api/request'
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const nickname = ref('')
const password = ref('')
const isRegister = ref(false)
const isSaving = ref(false)
const error = ref('')
const showDemo = import.meta.env.DEV
const favoriteId = Number(route.query.favorite)
function switchMode() {
  isRegister.value = !isRegister.value
  error.value = ''
}
async function submit() {
  if (isSaving.value) return
  isSaving.value = true
  error.value = ''
  try {
    await session.login(nickname.value, password.value, isRegister.value)
    const next = route.query.next
    const target =
      typeof next === 'string' && /^\/(?!\/)/.test(next) && !next.includes(String.fromCharCode(92))
        ? next
        : '/profile'
    if (session.role === 'STUDENT' && Number.isSafeInteger(favoriteId) && favoriteId > 0) {
      try {
        await setFavorite(favoriteId, true)
        await useCatalogStore().refreshFavorites()
      } catch {
        error.value = '已登录，但收藏未成功。请返回菜品页面重试。'
        return
      }
    }
    await router.push(target)
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isSaving.value = false
  }
}
</script>
<template>
  <div class="auth-page">
    <div class="auth-art">
      <div class="auth-art-copy">
        <span class="footer-logo">食</span>
        <p>这一餐，<br />从一个好选择开始。</p>
      </div>
    </div>
    <div class="auth-form-wrap">
      <div class="auth-form">
        <RouterLink class="back-link" to="/">← 返回首页</RouterLink>
        <h1>{{ isRegister ? '创建食光账号' : '欢迎回来' }}</h1>
        <p class="auth-lead">收藏喜欢的味道，记录今日的选择。</p>
        <form @submit.prevent="submit">
          <label
            >昵称<input
              v-model="nickname"
              type="text"
              required
              minlength="2"
              maxlength="30"
              autocomplete="username"
              placeholder="你的昵称" /></label
          ><label class="password-label"
            >密码<input
              v-model="password"
              type="password"
              required
              minlength="8"
              maxlength="128"
              :autocomplete="isRegister ? 'new-password' : 'current-password'"
              placeholder="至少 8 位字符"
          /></label>
          <p v-if="error" class="form-error" role="alert">{{ error }}</p>
          <RouterLink v-if="error && session.isLoggedIn && favoriteId" :to="`/dishes/${favoriteId}`"
            >返回菜品页面</RouterLink
          >
          <button class="button primary full" type="submit" :disabled="isSaving">
            {{ isSaving ? '正在处理…' : isRegister ? '创建账号' : '登录' }} <span>↗</span>
          </button>
        </form>
        <button class="switch-auth" type="button" :disabled="isSaving" @click="switchMode">
          {{ isRegister ? '已经有账号？去登录' : '第一次来？创建账号' }}
        </button>
        <p v-if="showDemo" class="demo-note">
          本地学生演示账号 学生甲 / 学生乙<br />演示密码 Foodie2026!
        </p>
      </div>
    </div>
  </div>
</template>
