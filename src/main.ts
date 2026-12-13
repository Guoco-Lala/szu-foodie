import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import { routes } from './router'
import { setUnauthorizedHandler, errorMessage } from './api/request'
import { useSessionStore } from './stores/session'
import './styles.css'

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
const session = useSessionStore(pinia)
setUnauthorizedHandler(() => {
  const next = router.currentRoute.value.fullPath
  session.clear()
  void router.push({ path: '/login', query: { next } })
})
router.beforeEach((to) => {
  if (to.meta.requiresAuth && !session.isLoggedIn)
    return { path: '/login', query: { next: to.fullPath } }
  if (to.meta.role && session.role !== to.meta.role) return { path: '/forbidden' }
})
async function start() {
  try {
    await session.restore()
  } catch (error) {
    session.clear()
    console.warn(errorMessage(error))
  }
  app.use(router).mount('#app')
}
void start()
