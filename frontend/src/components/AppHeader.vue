<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  CalendarCheck,
  ChevronDown,
  ClipboardList,
  Heart,
  Home,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  ShoppingBag,
  UserRound,
  UtensilsCrossed,
  X,
} from 'lucide-vue-next'
import BrandMark from './BrandMark.vue'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { useBookingStore } from '@/stores/booking'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const booking = useBookingStore()
const mobileOpen = ref(false)

const navItems = [
  { label: '首页', to: '/', key: 'home' },
  { label: '甜点菜单', to: '/menu', key: 'menu' },
  { label: '预约到店', to: '/booking', key: 'booking' },
  { label: '我的预约', to: '/orders', key: 'orders' },
]

const mobileTabs = [
  { label: '首页', to: '/', key: 'home', icon: Home },
  { label: '甜点', to: '/menu', key: 'menu', icon: UtensilsCrossed },
  { label: '预约', to: '/booking', key: 'booking', icon: CalendarCheck },
  { label: '预约单', to: '/orders', key: 'orders', icon: ClipboardList },
  { label: '我的', to: '/account/profile', key: 'mine', icon: UserRound },
]

function isActive(key: string): boolean {
  const path = route.path
  if (key === 'home') return path === '/'
  if (key === 'menu') return path === '/menu' || path.startsWith('/dessert/')
  if (key === 'booking') return path === '/booking'
  if (key === 'orders') return path.startsWith('/orders')
  if (key === 'mine') return path.startsWith('/account')
  return false
}

function tabTarget(to: string): string {
  if (to === '/account/profile' && !user.isLoggedIn) {
    return `/login?redirect=${encodeURIComponent('/account/profile')}`
  }
  if (to === '/orders' && !user.isLoggedIn) {
    return `/login?redirect=${encodeURIComponent('/orders')}`
  }
  return to
}

async function onCommand(command: string) {
  if (command === 'logout') {
    await user.logout()
    cart.reset()
    booking.clearDraft()
    ElMessage.success('已退出登录，期待下次再见')
    await router.push('/')
    return
  }
  const map: Record<string, string> = {
    profile: '/account/profile',
    orders: '/orders',
    favorites: '/account/favorites',
    admin: '/admin',
    addresses: '/account/addresses',
  }
  if (map[command]) await router.push(map[command])
}

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
  },
)
</script>

<template>
  <header class="site-header">
    <div class="container header-inner">
      <router-link to="/" class="brand-link" aria-label="甜序首页">
        <BrandMark />
      </router-link>

      <nav class="main-nav" aria-label="主导航">
        <router-link
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="nav-link"
          :class="{ active: isActive(item.key) }"
        >
          {{ item.label }}
        </router-link>
      </nav>

      <div class="header-actions">
        <router-link to="/booking" class="header-cta">留个位置</router-link>
        <router-link to="/cart" class="cart-link" aria-label="购物袋">
          <ShoppingBag :size="19" :stroke-width="1.7" />
          <span class="cart-word">购物袋</span>
          <span v-if="cart.count > 0" class="cart-badge">{{ cart.count > 99 ? '99+' : cart.count }}</span>
        </router-link>

        <el-dropdown v-if="user.isLoggedIn" trigger="click" @command="onCommand">
          <button class="user-trigger" type="button" aria-label="打开账户菜单">
            <span class="avatar-dot">{{ (user.user?.nickname || '甜').slice(0, 1) }}</span>
            <span class="user-name">{{ user.user?.nickname }}</span>
            <ChevronDown :size="14" :stroke-width="1.8" />
          </button>
          <template #dropdown>
            <el-dropdown-menu class="sweet-dropdown">
              <el-dropdown-item command="profile">
                <UserRound :size="15" /> 个人中心
              </el-dropdown-item>
              <el-dropdown-item command="orders">
                <ClipboardList :size="15" /> 我的预约
              </el-dropdown-item>
              <el-dropdown-item command="favorites">
                <Heart :size="15" /> 我的收藏
              </el-dropdown-item>
              <el-dropdown-item v-if="user.isAdmin" command="admin" divided>
                <LayoutDashboard :size="15" /> 管理后台
              </el-dropdown-item>
              <el-dropdown-item command="logout" divided>
                <LogOut :size="15" /> 退出登录
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <router-link v-else class="login-link" :to="{ path: '/login', query: { redirect: route.fullPath } }">
          登录
        </router-link>

        <button class="mobile-toggle" type="button" aria-label="打开导航" @click="mobileOpen = true">
          <MenuIcon :size="23" />
        </button>
      </div>
    </div>
  </header>

  <el-drawer v-model="mobileOpen" direction="rtl" size="82%" :with-header="false" class="mobile-menu">
    <div class="drawer-inner">
      <div class="drawer-top">
        <BrandMark />
        <button class="btn-icon" type="button" aria-label="关闭导航" @click="mobileOpen = false">
          <X :size="22" />
        </button>
      </div>
      <div v-if="user.isLoggedIn" class="drawer-user">
        <span class="avatar-dot large">{{ (user.user?.nickname || '甜').slice(0, 1) }}</span>
        <div>
          <strong>{{ user.user?.nickname }}</strong>
          <p>今天也要记得吃甜呀</p>
        </div>
      </div>
      <nav class="drawer-nav" aria-label="移动端导航">
        <router-link
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="drawer-link"
          :class="{ active: isActive(item.key) }"
        >
          <span>{{ item.label }}</span>
          <span class="drawer-no">0{{ navItems.indexOf(item) + 1 }}</span>
        </router-link>
        <router-link to="/cart" class="drawer-link" :class="{ active: route.path === '/cart' }">
          <span>购物袋</span>
          <span class="drawer-count">{{ cart.count }} 件</span>
        </router-link>
      </nav>
      <div class="drawer-bottom">
        <template v-if="user.isLoggedIn">
          <router-link to="/account/profile" class="btn btn-outline btn-block">个人中心</router-link>
          <router-link v-if="user.isAdmin" to="/admin" class="btn btn-soft btn-block">进入管理后台</router-link>
          <button class="btn btn-ghost btn-block" type="button" @click="onCommand('logout')">退出登录</button>
        </template>
        <template v-else>
          <router-link :to="{ path: '/login', query: { redirect: route.fullPath } }" class="btn btn-primary btn-block">
            登录 / 注册
          </router-link>
          <p class="drawer-note">登录后可保存购物袋、预约时段与甜蜜足迹</p>
        </template>
      </div>
    </div>
  </el-drawer>

  <nav class="mobile-tabs" aria-label="快捷导航">
    <router-link
      v-for="tab in mobileTabs"
      :key="tab.key"
      :to="tabTarget(tab.to)"
      class="mobile-tab"
      :class="{ active: isActive(tab.key) }"
    >
      <component :is="tab.icon" :size="19" :stroke-width="isActive(tab.key) ? 2 : 1.6" />
      <span>{{ tab.label }}</span>
    </router-link>
  </nav>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 60;
  height: var(--header-height);
  border-bottom: 1px solid var(--line);
  background: rgba(245, 239, 229, 0.91);
  backdrop-filter: blur(16px);
}
.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 100%;
  gap: 24px;
}
.brand-link { display: inline-flex; flex-shrink: 0; }
.main-nav {
  display: flex;
  align-items: center;
  gap: clamp(20px, 3.3vw, 42px);
  margin-left: auto;
  margin-right: clamp(12px, 3vw, 42px);
}
.nav-link {
  position: relative;
  padding: 9px 0;
  color: var(--ink-soft);
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.02em;
  transition: color 0.2s ease;
}
.nav-link::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: 1px;
  width: 0;
  height: 4px;
  border-radius: 50%;
  background: var(--wine);
  transform: translateX(-50%);
  opacity: 0;
  transition: width 0.22s ease, opacity 0.22s ease;
}
.nav-link:hover, .nav-link.active { color: var(--wine); }
.nav-link.active { font-weight: 700; }
.nav-link.active::after { width: 4px; opacity: 1; }
.header-actions { display: flex; align-items: center; gap: 14px; flex-shrink: 0; }
.header-cta {
  padding: 7px 16px;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  color: var(--wine);
  font-size: 12px;
  font-weight: 600;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}
.header-cta:hover { background: var(--wine); border-color: var(--wine); color: #fff9ef; }
.cart-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 2px;
  color: var(--ink);
  font-size: 13px;
  transition: color 0.2s ease;
}
.cart-link:hover { color: var(--wine); }
.cart-badge {
  position: absolute;
  top: -1px;
  left: 12px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: var(--wine);
  color: #fff8ec;
  font-family: var(--font-latin);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  border: 2px solid var(--bg);
}
.user-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 9px 5px 5px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: rgba(255, 253, 248, 0.6);
  color: var(--ink-soft);
  font-size: 12px;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.user-trigger:hover { background: var(--surface); border-color: var(--line-strong); }
.avatar-dot {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--wine);
  color: #fff5e7;
  font-family: var(--font-serif);
  font-size: 13px;
  font-weight: 600;
  flex-shrink: 0;
}
.avatar-dot.large { width: 44px; height: 44px; font-size: 19px; }
.user-name { max-width: 66px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.login-link {
  padding: 7px 4px;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  border-bottom: 1px solid transparent;
  transition: color 0.2s ease, border-color 0.2s ease;
}
.login-link:hover { color: var(--wine); border-color: var(--wine); }
.mobile-toggle { display: none; }
.mobile-tabs { display: none; }

.drawer-inner { display: flex; flex-direction: column; min-height: 100%; padding: 4px 2px 8px; }
.drawer-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
.drawer-user {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  margin-bottom: 16px;
  border-radius: 16px;
  background: var(--surface-soft);
}
.drawer-user strong { font-family: var(--font-serif); font-size: 18px; }
.drawer-user p { margin-top: 2px; font-size: 12px; color: var(--ink-soft); }
.drawer-nav { display: flex; flex-direction: column; }
.drawer-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 4px;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 600;
}
.drawer-link.active, .drawer-link:hover { color: var(--wine); }
.drawer-no, .drawer-count { color: var(--ink-mute); font-family: var(--font-latin); font-size: 12px; font-weight: 400; }
.drawer-bottom { margin-top: auto; padding-top: 28px; display: flex; flex-direction: column; gap: 10px; }
.drawer-note { margin-top: 6px; color: var(--ink-mute); font-size: 12px; text-align: center; }

@media (max-width: 1060px) {
  .main-nav { gap: 22px; margin-right: 16px; }
  .header-cta { display: none; }
}
@media (max-width: 900px) {
  .site-header { height: 66px; }
  .main-nav, .cart-word, .user-trigger, .login-link { display: none; }
  .header-actions { gap: 8px; }
  .mobile-toggle { display: inline-grid; place-items: center; width: 40px; height: 40px; color: var(--ink); }
  .mobile-tabs {
    position: fixed;
    left: 12px;
    right: 12px;
    bottom: 10px;
    z-index: 55;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding: 7px 6px;
    border-radius: 22px;
    border: 1px solid rgba(56, 34, 28, 0.1);
    background: rgba(255, 252, 246, 0.96);
    box-shadow: 0 16px 40px rgba(51, 29, 23, 0.18);
    backdrop-filter: blur(18px);
  }
  .mobile-tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 6px 0 4px;
    border-radius: 15px;
    color: var(--ink-mute);
    font-size: 10px;
    font-weight: 500;
    line-height: 1.3;
  }
  .mobile-tab.active { color: var(--wine); background: var(--wine-soft); font-weight: 700; }
}
</style>

<style>
.mobile-menu.el-drawer { background: var(--surface); }
.mobile-menu .el-drawer__body { padding: 22px; }
.sweet-dropdown .el-dropdown-menu__item { gap: 8px; font-size: 13px; }
</style>
