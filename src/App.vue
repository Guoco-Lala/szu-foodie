<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from './stores/session'

const router = useRouter()
const route = useRoute()
const session = useSessionStore()

const logoutError = ref('')

async function signOut() {
  logoutError.value = ''
  try {
    await session.logout()
    await router.push('/')
  } catch {
    logoutError.value = '退出失败，请重试。'
  }
}
</script>

<template>
  <div class="app-shell">
    <header class="site-header">
      <div class="container nav-wrap">
        <RouterLink class="brand" to="/">
          <span class="brand-mark">食</span>
          <span><strong>深大食光</strong><small>找到今天想吃的</small></span>
        </RouterLink>
        <nav id="main-nav" class="main-nav" aria-label="主导航">
          <RouterLink to="/explore" title="发现菜品" aria-label="发现菜品"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-2.5 5.5L8 16l2.5-5.5Z" /></svg
            ><span>发现菜品</span></RouterLink
          >
          <RouterLink
            v-if="session.role !== 'ADMIN'"
            to="/today"
            title="今天吃什么"
            aria-label="今天吃什么"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM8 8h.2M16 8h.2M12 12h.2M8 16h.2M16 16h.2"
              /></svg
            ><span>今天吃什么</span></RouterLink
          >
          <RouterLink to="/rankings" title="美食榜" aria-label="美食榜"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M7 3h10v7a5 5 0 0 1-10 0ZM7 5H2q0 7 5 7M17 5h5q0 7-5 7M12 15v6M8 21h8"
              /></svg
            ><span>美食榜</span></RouterLink
          >
          <RouterLink v-if="session.role !== 'ADMIN'" to="/publish" title="投稿" aria-label="投稿"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM7 12h10M12 7v10" /></svg
            ><span>投稿</span></RouterLink
          >
          <RouterLink
            v-if="session.role === 'STUDENT'"
            to="/profile"
            title="个人中心"
            aria-label="个人中心"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 19q7-9 14 0"
              /></svg
            ><span>个人中心</span></RouterLink
          >
          <RouterLink
            v-if="session.role === 'ADMIN'"
            to="/admin/reviews"
            title="菜品审核"
            aria-label="菜品审核"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5H4v16h16V5h-4M8 3h8v4H8ZM8 14l3 3 5-6" /></svg
            ><span>菜品审核</span></RouterLink
          >
          <RouterLink
            v-if="session.role === 'ADMIN'"
            to="/admin/accounts"
            title="账号管理"
            aria-label="账号管理"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20q0-5 7-5t7 5M16 4q7 4 0 8M18 15q4 1 4 5"
              /></svg
            ><span>账号管理</span></RouterLink
          >
          <RouterLink
            v-if="!session.isLoggedIn"
            class="nav-login"
            to="/login"
            title="登录 / 注册"
            aria-label="登录 / 注册"
            ><svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M13 3h7v18h-7M3 12h12M10 7l5 5-5 5" /></svg
            ><span>登录 / 注册</span></RouterLink
          >
          <button
            v-if="session.isLoggedIn"
            class="text-button"
            type="button"
            @click="signOut"
            title="退出"
            aria-label="退出"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11 3H4v18h7M9 12h12M16 7l5 5-5 5" /></svg
            ><span>退出</span>
          </button>
        </nav>
      </div>
    </header>
    <p v-if="logoutError" class="container form-error" role="alert">{{ logoutError }}</p>
    <main :class="{ 'page-shell': ['/today', '/rankings', '/admin/reviews'].includes(route.path) }">
      <RouterView v-slot="{ Component }">
        <component :is="Component" :key="route.path === '/publish' ? route.fullPath : route.path" />
      </RouterView>
    </main>
    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <span class="footer-logo">食</span>
          <p>在深大，每一餐都有自己的答案。</p>
        </div>
        <div>
          <p class="footer-label">探索</p>
          <RouterLink to="/explore">菜品目录</RouterLink
          ><RouterLink v-if="session.role !== 'ADMIN'" to="/today">随机一餐</RouterLink>
        </div>
        <div v-if="session.role !== 'ADMIN'">
          <p class="footer-label">参与</p>
          <RouterLink to="/publish">投稿新菜</RouterLink
          ><RouterLink v-if="session.role === 'STUDENT'" to="/profile/submissions"
            >我的投稿</RouterLink
          >
        </div>
      </div>
      <div class="container footer-bottom">
        <span>© 2026 SZU Foodie</span><span>让选择轻松一点</span>
      </div>
    </footer>
  </div>
</template>
