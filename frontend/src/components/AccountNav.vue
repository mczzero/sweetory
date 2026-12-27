<script setup lang="ts">
import { useRoute } from 'vue-router'
import { ClipboardList, Heart, MapPin, UserRound } from 'lucide-vue-next'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const user = useUserStore()
const items = [
  { label: '个人资料', desc: '昵称与登录密码', to: '/account/profile', icon: UserRound },
  { label: '收货地址', desc: '配送时使用', to: '/account/addresses', icon: MapPin },
  { label: '我的收藏', desc: '心动的甜点', to: '/account/favorites', icon: Heart },
  { label: '我的预约', desc: '查看全部订单', to: '/orders', icon: ClipboardList },
]
</script>

<template>
  <aside class="account-nav">
    <div class="account-user-card">
      <span class="account-avatar">{{ (user.user?.nickname || '甜').slice(0, 1) }}</span>
      <div>
        <strong>{{ user.user?.nickname || '甜序甜友' }}</strong>
        <p>@{{ user.user?.username }}</p>
      </div>
      <span class="pill gold">{{ user.isAdmin ? '主理人' : '甜友' }}</span>
    </div>
    <nav class="account-menu" aria-label="个人中心导航">
      <router-link
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="account-link"
        :class="{ active: route.path === item.to || (item.to === '/orders' && route.path.startsWith('/orders')) }"
      >
        <span class="account-link-icon"><component :is="item.icon" :size="17" :stroke-width="1.6" /></span>
        <span class="account-link-copy">
          <strong>{{ item.label }}</strong>
          <small>{{ item.desc }}</small>
        </span>
      </router-link>
    </nav>
    <div class="account-nav-note">
      <span>甜序小语</span>
      <p>“认真吃甜，<br />也是认真生活的一部分。”</p>
    </div>
  </aside>
</template>

<style scoped>
.account-nav { display: flex; flex-direction: column; gap: 15px; position: sticky; top: 100px; }
.account-user-card { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding: 19px 18px; border-radius: 20px; background: #2c1b1e; color: #fff6e9; box-shadow: 0 15px 34px rgba(48, 25, 26, 0.16); }
.account-avatar { display: grid; place-items: center; width: 46px; height: 46px; flex-shrink: 0; border-radius: 50%; background: rgba(255, 246, 233, 0.14); font-family: var(--font-serif); font-size: 21px; color: #fff6e9; }
.account-user-card > div { flex: 1; min-width: 0; }
.account-user-card strong { display: block; font-family: var(--font-serif); font-size: 19px; font-weight: 500; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.account-user-card p { margin-top: 1px; color: rgba(255, 246, 233, 0.45); font-family: var(--font-latin); font-size: 11px; overflow: hidden; text-overflow: ellipsis; }
.account-user-card .pill { flex-shrink: 0; margin-left: auto; padding: 3px 8px; font-size: 10px; }
.account-menu { padding: 9px; border-radius: 20px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); display: flex; flex-direction: column; gap: 3px; }
.account-link { display: flex; align-items: center; gap: 10px; padding: 10px 10px; border-radius: 12px; transition: background 0.2s ease; }
.account-link:hover { background: var(--surface-soft); }
.account-link.active { background: var(--wine-soft); }
.account-link-icon { display: grid; place-items: center; width: 31px; height: 31px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); color: var(--ink-soft); }
.account-link.active .account-link-icon { background: var(--wine); color: #fff8ec; }
.account-link-copy { display: flex; flex-direction: column; gap: 1px; }
.account-link-copy strong { font-size: 13px; font-weight: 600; color: var(--ink); }
.account-link.active .account-link-copy strong { color: var(--wine); }
.account-link-copy small { font-size: 10px; color: var(--ink-mute); }
.account-nav-note { padding: 15px 9px 0; color: var(--ink-soft); }
.account-nav-note span { color: var(--gold); font-size: 10px; font-weight: 700; letter-spacing: 0.13em; }
.account-nav-note p { margin-top: 6px; font-family: var(--font-serif); font-size: 15px; line-height: 1.8; }
@media (max-width: 840px) {
  .account-nav { position: static; gap: 12px; }
  .account-user-card { display: none; }
  .account-menu { flex-direction: row; overflow-x: auto; padding: 7px; gap: 4px; scrollbar-width: none; }
  .account-menu::-webkit-scrollbar { display: none; }
  .account-link { flex: 1 0 auto; flex-direction: column; gap: 5px; padding: 8px 12px; text-align: center; }
  .account-link-icon { width: 30px; height: 30px; }
  .account-link-copy small { display: none; }
  .account-link-copy strong { font-size: 12px; white-space: nowrap; }
  .account-nav-note { display: none; }
}
</style>
