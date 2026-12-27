import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'
import PublicLayout from '@/layouts/PublicLayout.vue'
import AdminLayout from '@/layouts/AdminLayout.vue'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    requiresAuth?: boolean
    requiresAdmin?: boolean
    guestOnly?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, behavior: 'smooth', top: 90 }
    return { top: 0 }
  },
  routes: [
    {
      path: '/',
      component: PublicLayout,
      children: [
        { path: '', name: 'home', component: () => import('@/views/Home.vue'), meta: { title: '首页' } },
        { path: 'menu', name: 'menu', component: () => import('@/views/Menu.vue'), meta: { title: '甜点菜单' } },
        {
          path: 'dessert/:id(\\d+)',
          name: 'dessert',
          component: () => import('@/views/DessertDetail.vue'),
          meta: { title: '甜点详情' },
        },
        { path: 'booking', name: 'booking', component: () => import('@/views/Booking.vue'), meta: { title: '预约到店' } },
        {
          path: 'cart',
          name: 'cart',
          component: () => import('@/views/Cart.vue'),
          meta: { title: '购物车', requiresAuth: true },
        },
        {
          path: 'checkout',
          name: 'checkout',
          component: () => import('@/views/Checkout.vue'),
          meta: { title: '确认预约', requiresAuth: true },
        },
        {
          path: 'pay/:id(\\d+)',
          name: 'pay',
          component: () => import('@/views/Pay.vue'),
          meta: { title: '完成支付', requiresAuth: true },
        },
        {
          path: 'orders',
          name: 'orders',
          component: () => import('@/views/OrderList.vue'),
          meta: { title: '我的预约', requiresAuth: true },
        },
        {
          path: 'orders/:id(\\d+)',
          name: 'order-detail',
          component: () => import('@/views/OrderDetail.vue'),
          meta: { title: '预约详情', requiresAuth: true },
        },
        { path: 'account', redirect: '/account/profile' },
        {
          path: 'account/profile',
          name: 'account-profile',
          component: () => import('@/views/account/Profile.vue'),
          meta: { title: '个人资料', requiresAuth: true },
        },
        {
          path: 'account/addresses',
          name: 'account-addresses',
          component: () => import('@/views/account/Addresses.vue'),
          meta: { title: '收货地址', requiresAuth: true },
        },
        {
          path: 'account/favorites',
          name: 'account-favorites',
          component: () => import('@/views/account/Favorites.vue'),
          meta: { title: '我的收藏', requiresAuth: true },
        },
      ],
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/Login.vue'),
      meta: { title: '登录', guestOnly: true },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/Register.vue'),
      meta: { title: '注册', guestOnly: true },
    },
    {
      path: '/admin',
      component: AdminLayout,
      meta: { requiresAuth: true, requiresAdmin: true },
      children: [
        {
          path: '',
          name: 'admin-dashboard',
          component: () => import('@/views/admin/AdminDashboard.vue'),
          meta: { title: '经营概览', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'orders',
          name: 'admin-orders',
          component: () => import('@/views/admin/AdminOrders.vue'),
          meta: { title: '订单管理', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'orders/:id(\\d+)',
          name: 'admin-order-detail',
          component: () => import('@/views/admin/AdminOrderDetail.vue'),
          meta: { title: '订单详情', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'desserts',
          name: 'admin-desserts',
          component: () => import('@/views/admin/AdminDesserts.vue'),
          meta: { title: '甜点菜单', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'slots',
          name: 'admin-slots',
          component: () => import('@/views/admin/AdminSlots.vue'),
          meta: { title: '预约时段', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'reviews',
          name: 'admin-reviews',
          component: () => import('@/views/admin/AdminReviews.vue'),
          meta: { title: '评价管理', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'users',
          name: 'admin-users',
          component: () => import('@/views/admin/AdminUsers.vue'),
          meta: { title: '用户管理', requiresAuth: true, requiresAdmin: true },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFound.vue'),
      meta: { title: '未找到页面' },
    },
  ],
})

router.beforeEach((to) => {
  const user = useUserStore()
  if (to.meta.requiresAuth && !user.token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresAdmin && !user.isAdmin) {
    return user.isLoggedIn ? { path: '/' } : { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.guestOnly && user.token) {
    return user.isAdmin ? '/admin' : '/'
  }
  return true
})

router.afterEach((to) => {
  document.title = `${to.meta.title || '手作甜点'} · 甜序 Sweetory`
})

export default router
