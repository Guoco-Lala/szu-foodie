import type { RouteRecordRaw } from 'vue-router'
import HomeView from './views/HomeView.vue'
import ExploreView from './views/ExploreView.vue'
import DishDetailView from './views/DishDetailView.vue'
import LoginView from './views/LoginView.vue'
import ProfileView from './views/ProfileView.vue'
import SubmissionsView from './views/SubmissionsView.vue'
import PublishView from './views/PublishView.vue'
import TodayView from './views/TodayView.vue'

export const routes: RouteRecordRaw[] = [
  { path: '/', component: HomeView },
  { path: '/explore', component: ExploreView },
  { path: '/dishes/:id', component: DishDetailView },
  { path: '/login', component: LoginView },
  { path: '/profile', component: ProfileView, meta: { requiresAuth: true } },
  { path: '/profile/submissions', component: SubmissionsView, meta: { requiresAuth: true } },
  { path: '/publish', component: PublishView, meta: { requiresAuth: true } },
  { path: '/today', component: TodayView },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
