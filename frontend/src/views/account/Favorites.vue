<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Heart } from 'lucide-vue-next'
import { getDessert } from '@/api'
import type { Dessert } from '@/types'
import { useUserStore } from '@/stores/user'
import { errorMessage } from '@/utils/format'
import AccountNav from '@/components/AccountNav.vue'
import DessertCard from '@/components/DessertCard.vue'
import EmptyState from '@/components/EmptyState.vue'

const user = useUserStore()
const favorites = ref<Dessert[]>([])
const loading = ref(true)
const error = ref('')
let loaded = false

async function load() {
  loading.value = true
  error.value = ''
  try {
    if (!user.favoriteIds.length) await user.loadFavorites()
    const results = await Promise.allSettled(user.favoriteIds.map((id) => getDessert(id)))
    favorites.value = results
      .filter((item): item is PromiseFulfilledResult<Dessert> => item.status === 'fulfilled')
      .map((item) => item.value)
    loaded = true
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

watch(
  () => [...user.favoriteIds],
  (ids) => {
    if (loaded) favorites.value = favorites.value.filter((item) => ids.includes(item.id))
  },
)

onMounted(load)
</script>

<template>
  <div class="account-page page-shell">
    <div class="container">
      <header class="account-head">
        <div class="eyebrow">MY SWEETORY SPACE</div>
        <h1>我的甜序空间</h1>
        <p>把喜欢与偏好留在这里，每一次相见都更合心意。</p>
      </header>
      <div class="account-grid">
        <AccountNav />
        <div class="account-content">
          <section class="account-card">
            <div class="fav-head">
              <div>
                <span class="eyebrow no-rule">SAVED FOR LATER</span>
                <h2>我的收藏 <span v-if="!loading && !error" class="fav-count">{{ favorites.length }}</span></h2>
                <p>那些让你多看了一眼的甜点，都在这里等你。</p>
              </div>
              <span class="fav-head-icon"><Heart :size="23" :stroke-width="1.4" /></span>
            </div>

            <div v-if="loading" class="fav-grid">
              <div v-for="i in 3" :key="i" class="fav-skeleton">
                <div class="skeleton fs-img"></div>
                <div class="skeleton fs-line short"></div>
                <div class="skeleton fs-line"></div>
                <div class="skeleton fs-line tiny"></div>
              </div>
            </div>

            <div v-else-if="error" class="fav-error">
              <p>{{ error }}</p>
              <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
            </div>

            <EmptyState
              v-else-if="favorites.length === 0"
              title="还没有收藏的甜点"
              desc="逛逛菜单，点一下甜点右上角的小爱心，把心动留在这里。"
              :icon="Heart"
            >
              <template #action>
                <router-link to="/menu" class="btn btn-primary btn-lg">去发现心动的甜</router-link>
              </template>
            </EmptyState>

            <div v-else class="fav-grid">
              <DessertCard v-for="dessert in favorites" :key="dessert.id" :dessert="dessert" />
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.account-head { padding: 7px 0 29px; }
.account-head h1 { margin-top: 10px; font-family: var(--font-serif); font-size: clamp(36px, 4.4vw, 53px); font-weight: 600; line-height: 1.3; letter-spacing: -0.025em; }
.account-head p { margin-top: 11px; color: var(--ink-soft); font-size: 14px; }
.account-grid { display: grid; grid-template-columns: 248px minmax(0, 1fr); gap: 26px; align-items: start; }
.account-content { min-width: 0; }
.account-card { padding: 27px 28px 28px; border-radius: 23px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); }
.fav-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
.fav-head h2 { margin-top: 6px; font-family: var(--font-serif); font-size: 26px; font-weight: 600; line-height: 1.35; }
.fav-count { display: inline-grid; place-items: center; min-width: 27px; height: 27px; margin-left: 6px; padding: 0 7px; border-radius: 999px; background: var(--wine-soft); color: var(--wine); font-family: var(--font-latin); font-size: 15px; vertical-align: 3px; }
.fav-head p { margin-top: 6px; color: var(--ink-soft); font-size: 12px; }
.fav-head-icon { display: grid; place-items: center; width: 47px; height: 47px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); }
.fav-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.fav-skeleton { padding-bottom: 17px; border-radius: 22px; border: 1px solid var(--line); background: var(--surface); overflow: hidden; }
.fs-img { aspect-ratio: 1 / 0.94; border-radius: 0; }
.fs-line { height: 17px; margin: 14px 16px 0; border-radius: 7px; }
.fs-line.short { height: 11px; width: 30%; }
.fs-line.tiny { height: 12px; width: 45%; }
.fav-error { display: flex; align-items: center; justify-content: space-between; gap: 15px; padding: 18px; border-radius: 14px; background: var(--surface-soft); color: var(--ink-soft); font-size: 13px; }
@media (max-width: 1040px) {
  .fav-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
}
@media (max-width: 840px) {
  .account-grid { grid-template-columns: 1fr; gap: 16px; }
  .account-head { padding: 5px 0 20px; }
  .account-card { padding: 21px 17px 20px; border-radius: 20px; }
  .fav-head h2 { font-size: 23px; }
}
@media (max-width: 460px) {
  .fav-grid { gap: 11px; }
}
</style>
