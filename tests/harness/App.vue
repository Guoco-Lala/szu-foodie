<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'
import { errorMessage } from '../../src/api/request'
import { useTodayMeals } from '../../src/features/draw/todayMeals'
import { logout, viewer } from './session'
import '../../src/features/m01.css'

const router = useRouter()
const records = useTodayMeals()
const error = ref('')
const isLoggingOut = ref(false)

async function signOut() {
  isLoggingOut.value = true
  try {
    await logout()
    records.reset()
    await router.push('/login')
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isLoggingOut.value = false
  }
}
</script>

<template>
  <header class="preview-header">
    <div class="preview-bar">
      <RouterLink class="preview-brand" to="/">深大食光</RouterLink>
      <nav aria-label="页面导航">
        <RouterLink to="/explore">探索</RouterLink>
        <RouterLink to="/today">今天吃什么</RouterLink>
        <RouterLink to="/rankings">美食榜</RouterLink>
        <RouterLink v-if="viewer?.role === 'STUDENT'" to="/profile">我的记录</RouterLink>
        <RouterLink v-if="viewer?.role === 'ADMIN'" to="/admin/reviews">审核</RouterLink>
      </nav>
      <div v-if="viewer" class="preview-account">
        <span>{{ viewer.nickname }}</span><button
          type="button"
          :disabled="isLoggingOut"
          @click="signOut"
        >
          退出
        </button>
      </div>
      <RouterLink v-else to="/login">登录</RouterLink>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </header>
  <main><RouterView /></main>
</template>

<style>
body {
  margin: 0;
  font-family: system-ui, 'PingFang SC', sans-serif;
  background: #f8f7f2;
  color: #202e27;
}
.preview-header {
  border-bottom: 1px solid #d9ded2;
  background: #fffdf8;
}
.preview-bar {
  width: min(1120px, 100% - 2rem);
  margin: auto;
  min-height: 66px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.55rem 1.5rem;
  padding: 0.65rem 0;
}
.preview-header a {
  color: #215441;
  text-underline-offset: 0.25em;
}
.preview-brand {
  font-size: 1.28rem;
  font-weight: 850;
  text-decoration: none;
}
.preview-bar nav {
  margin-right: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem 1rem;
}
.preview-bar nav a:not(.router-link-active) {
  text-decoration: none;
}
.preview-account {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}
.preview-account button {
  font: inherit;
  background: #f1f3e8;
  border: 1px solid #d9ded2;
  border-radius: 8px;
  min-height: 36px;
  padding: 0 0.65rem;
  cursor: pointer;
}
@media (max-width: 620px) {
  .preview-bar nav {
    flex: 1 0 100%;
    order: 2;
  }
  .preview-account,
  .preview-bar > a:last-child {
    margin-left: auto;
  }
}
</style>
