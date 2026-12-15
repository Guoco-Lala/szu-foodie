import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { setUnauthorizedHandler } from '../../src/api/request'
import { useTodayMeals } from '../../src/features/draw/todayMeals'
import App from './App.vue'
import CatalogPage from './CatalogPage.vue'
import LoginPage from './LoginPage.vue'
import ProfilePage from './ProfilePage.vue'
import TodayEntry from './TodayEntry.vue'
import { restoreViewer, viewer } from './session'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/explore' },
    { path: '/explore', component: CatalogPage },
    { path: '/dishes/:dishId', component: CatalogPage, props: true },
    { path: '/today', component: TodayEntry, meta: { role: 'STUDENT' } },
    { path: '/profile', component: ProfilePage, meta: { role: 'STUDENT' } },
    { path: '/login', component: LoginPage },
    {
      path: '/fixture/submission',
      component: () => import('./SubmissionPage.vue'),
      meta: { role: 'STUDENT' },
    },
    { path: '/rankings', component: () => import('../../src/features/rankings/RankingsPage.vue') },
    {
      path: '/admin/reviews',
      component: () => import('../../src/features/moderation/ModerationPage.vue'),
      props: { reviewOnly: true },
      meta: { role: 'ADMIN' },
    },
  ],
})
const pinia = createPinia()
const app = createApp(App).use(pinia)
const records = useTodayMeals(pinia)

router.beforeEach((to) => {
  if (to.meta.role && !viewer.value) return { path: '/login', query: { next: to.fullPath } }
  if (to.meta.role && viewer.value?.role !== to.meta.role) return '/explore'
})

setUnauthorizedHandler(() => {
  if (!viewer.value) return
  viewer.value = null
  records.reset()
  const next = router.currentRoute.value.fullPath
  void router.replace({ path: '/login', query: { next } })
})

await restoreViewer().catch((error: unknown) => console.error(error))
app.use(router).mount('#app')
