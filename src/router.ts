import type { RouteRecordRaw } from 'vue-router'
const HomeView = () => import('./views/HomeView.vue')
const ExploreView = () => import('./views/ExploreView.vue')
const DishDetailView = () => import('./views/DishDetailView.vue')
const LoginView = () => import('./views/LoginView.vue')
const ProfileView = () => import('./views/ProfileView.vue')
const SubmissionsView = () => import('./views/SubmissionsView.vue')
const PublishView = () => import('./views/PublishView.vue')
const TodayView = () => import('./views/TodayView.vue')
const ModerationPage = () => import('./features/moderation/ModerationPage.vue')
const RankingsPage = () => import('./features/rankings/RankingsPage.vue')
const ForbiddenView = () => import('./views/ForbiddenView.vue')

export const routes: RouteRecordRaw[] = [
  {
    path: '/admin/accounts',
    component: () => import('./views/AccountsView.vue'),
    meta: { requiresAuth: true, role: 'ADMIN' },
  },
  { path: '/', component: HomeView },
  { path: '/explore', component: ExploreView },
  { path: '/dishes/:id', component: DishDetailView },
  { path: '/login', component: LoginView },
  { path: '/profile', component: ProfileView, meta: { requiresAuth: true } },
  {
    path: '/profile/submissions',
    component: SubmissionsView,
    meta: { requiresAuth: true, role: 'STUDENT' },
  },
  { path: '/publish', component: PublishView, meta: { requiresAuth: true, role: 'STUDENT' } },
  { path: '/today', component: TodayView, meta: { requiresAuth: true, role: 'STUDENT' } },
  { path: '/rankings', component: RankingsPage },
  {
    path: '/admin/reviews',
    component: ModerationPage,
    meta: { requiresAuth: true, role: 'ADMIN' },
  },
  {
    path: '/admin/dishes/:id/edit',
    component: PublishView,
    meta: { requiresAuth: true, role: 'ADMIN' },
  },
  { path: '/forbidden', component: ForbiddenView },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
