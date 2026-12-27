<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ArrowLeft,
  CalendarClock,
  CakeSlice,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  MessageSquareText,
  Store,
  UsersRound,
} from 'lucide-vue-next'
import BrandMark from '@/components/BrandMark.vue'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { useBookingStore } from '@/stores/booking'
import { dateOptions } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const booking = useBookingStore()
const sidebarOpen = ref(false)

const navItems = [
  { label: '经营概览', to: '/admin', icon: LayoutDashboard, exact: true },
  { label: '订单管理', to: '/admin/orders', icon: ClipboardList },
  { label: '甜点菜单', to: '/admin/desserts', icon: CakeSlice },
  { label: '预约时段', to: '/admin/slots', icon: CalendarClock },
  { label: '评价管理', to: '/admin/reviews', icon: MessageSquareText },
  { label: '用户管理', to: '/admin/users', icon: UsersRound },
]

const todayText = computed(() => {
  const first = dateOptions(1)[0]
  const date = new Date()
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${first?.weekday || ''}`
})

function isActive(item: { to: string; exact?: boolean }) {
  if (item.exact) return route.path === item.to
  return route.path === item.to || route.path.startsWith(`${item.to}/`)
}

async function logout() {
  await user.logout()
  cart.reset()
  booking.clearDraft()
  ElMessage.success('已安全退出管理后台')
  await router.replace('/login')
}

watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false
  },
)
</script>

<template>
  <div class="admin-shell">
    <div v-if="sidebarOpen" class="admin-sidebar-mask" @click="sidebarOpen = false"></div>
    <aside class="admin-sidebar" :class="{ open: sidebarOpen }">
      <div class="admin-brand-row">
        <router-link to="/admin"><BrandMark light compact /></router-link>
        <span class="admin-brand-badge">管理台</span>
      </div>
      <span class="admin-nav-label">SWEETORY CONSOLE</span>
      <nav class="admin-nav" aria-label="管理后台导航">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="admin-link"
          :class="{ active: isActive(item) }"
        >
          <span class="admin-link-icon"><component :is="item.icon" :size="17" :stroke-width="1.6" /></span>
          {{ item.label }}
        </router-link>
      </nav>
      <div class="admin-sidebar-spacer"></div>
      <div class="admin-side-card">
        <strong>认真做甜，<br />也认真对待每一份期待。</strong>
        <p>订单与预约时段实时同步，请及时处理待制作与退款申请。</p>
      </div>
      <div class="admin-side-footer">
        <div class="admin-user-row">
          <span class="admin-user-avatar">{{ (user.user?.nickname || '甜').slice(0, 1) }}</span>
          <div><strong>{{ user.user?.nickname || '甜序主理人' }}</strong><small>@{{ user.user?.username }} · ADMIN</small></div>
        </div>
        <router-link to="/" class="admin-side-action"><Store :size="15" :stroke-width="1.6" /> 查看顾客端</router-link>
        <button type="button" class="admin-side-action" @click="logout"><LogOut :size="15" :stroke-width="1.6" /> 退出登录</button>
      </div>
    </aside>

    <div class="admin-main">
      <header class="admin-topbar">
        <div class="admin-crumb">
          <button type="button" class="admin-menu-toggle" aria-label="打开管理菜单" @click="sidebarOpen = true">
            <MenuIcon :size="19" />
          </button>
          <span>甜序管理台</span>
          <ChevronRight :size="13" />
          <strong>{{ route.meta.title || '管理后台' }}</strong>
        </div>
        <div class="admin-top-right">
          <span>{{ todayText }}</span>
          <router-link to="/" class="admin-back-front"><ArrowLeft :size="13" /> 顾客端</router-link>
        </div>
      </header>
      <main class="admin-content">
        <router-view />
      </main>
    </div>
  </div>
</template>
