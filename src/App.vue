<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from './stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const menuOpen = ref(false)
const logoutError = ref('')

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
  },
)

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
        <button
          class="menu-button"
          type="button"
          :aria-label="menuOpen ? '关闭菜单' : '打开菜单'"
          :aria-expanded="menuOpen"
          aria-controls="main-nav"
          @click="menuOpen = !menuOpen"
        >
          ☰
        </button>
        <nav id="main-nav" class="main-nav" :class="{ 'is-open': menuOpen }" aria-label="主导航">
          <RouterLink to="/explore">发现菜品</RouterLink>
          <RouterLink v-if="session.role !== 'ADMIN'" to="/today">今天吃什么</RouterLink>
          <RouterLink to="/rankings">美食榜</RouterLink>
          <RouterLink v-if="session.role !== 'ADMIN'" to="/publish">投稿</RouterLink>
          <RouterLink v-if="session.isLoggedIn" to="/profile">个人中心</RouterLink>
          <RouterLink v-if="session.role === 'ADMIN'" to="/admin/reviews">菜品审核</RouterLink>
          <RouterLink v-if="session.role === 'ADMIN'" to="/admin/accounts">账号管理</RouterLink>
          <RouterLink v-if="!session.isLoggedIn" class="nav-login" to="/login"
            >登录 / 注册</RouterLink
          >
          <button v-if="session.isLoggedIn" class="text-button" type="button" @click="signOut">
            退出
          </button>
        </nav>
      </div>
    </header>
    <p v-if="logoutError" class="container form-error" role="alert">{{ logoutError }}</p>
    <main>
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
