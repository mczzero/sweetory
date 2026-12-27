<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowUpRight, Check, Heart, LoaderCircle, Plus, Star } from 'lucide-vue-next'
import type { Dessert } from '@/types'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { errorMessage, money, tagsOf } from '@/utils/format'

const props = defineProps<{ dessert: Dessert }>()
const emit = defineEmits<{ (e: 'added', dessert: Dessert): void }>()

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const adding = ref(false)
const added = ref(false)
const favBusy = ref(false)
let addedTimer: ReturnType<typeof setTimeout> | undefined

const fav = computed(() => user.favoriteIds.includes(props.dessert.id))
const soldOut = computed(() => props.dessert.stock <= 0 || props.dessert.status !== 1)
const firstTag = computed(() => tagsOf(props.dessert.tags)[0] || '')
const originalShown = computed(
  () => props.dessert.originalPrice != null && Number(props.dessert.originalPrice) > Number(props.dessert.price),
)

function goLogin() {
  ElMessage.info('登录后就能收藏、加购心动的甜点啦')
  router.push({ path: '/login', query: { redirect: route.fullPath } })
}

async function toggleFavorite() {
  if (!user.isLoggedIn) {
    goLogin()
    return
  }
  if (favBusy.value) return
  favBusy.value = true
  try {
    await user.toggleFavorite(props.dessert.id)
    ElMessage.success(fav.value ? '已收藏这份心动' : '已取消收藏')
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    favBusy.value = false
  }
}

async function quickAdd() {
  if (soldOut.value) {
    ElMessage.info('这份甜点今天已经售罄啦，看看其他心动选择吧')
    return
  }
  if (!user.isLoggedIn) {
    goLogin()
    return
  }
  if (adding.value) return
  adding.value = true
  try {
    await cart.add(props.dessert.id, 1)
    added.value = true
    ElMessage.success(`已把「${props.dessert.name}」放进购物袋`)
    emit('added', props.dessert)
    if (addedTimer) clearTimeout(addedTimer)
    addedTimer = setTimeout(() => {
      added.value = false
    }, 1400)
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    adding.value = false
  }
}

onBeforeUnmount(() => {
  if (addedTimer) clearTimeout(addedTimer)
})
</script>

<template>
  <article class="dessert-card">
    <div class="dessert-media">
      <router-link :to="`/dessert/${dessert.id}`" class="media-link" :aria-label="dessert.name">
        <img :src="dessert.image" :alt="dessert.name" loading="lazy" />
      </router-link>
      <span v-if="firstTag && !soldOut" class="media-tag">{{ firstTag }}</span>
      <button
        class="fav-btn"
        :class="{ active: fav }"
        type="button"
        :aria-label="fav ? '取消收藏' : '收藏甜点'"
        :aria-pressed="fav"
        :disabled="favBusy"
        @click="toggleFavorite"
      >
        <Heart :size="17" :stroke-width="1.8" :fill="fav ? 'currentColor' : 'none'" />
      </button>
      <button
        class="quick-add"
        type="button"
        :disabled="adding || soldOut"
        :aria-label="soldOut ? '今日售罄' : `将${dessert.name}加入购物袋`"
        @click="quickAdd"
      >
        <LoaderCircle v-if="adding" :size="19" class="spin" />
        <Check v-else-if="added" :size="19" :stroke-width="2.2" />
        <Plus v-else :size="20" :stroke-width="2" />
      </button>
      <div v-if="soldOut" class="sold-out-mask"><span>今日售罄</span></div>
    </div>

    <div class="dessert-body">
      <div class="dessert-meta">
        <span class="dessert-cat">{{ dessert.categoryName }}</span>
        <span v-if="dessert.ratingCount > 0" class="dessert-rating">
          <Star :size="12" fill="currentColor" :stroke-width="1.2" /> {{ Number(dessert.rating).toFixed(1) }}
        </span>
        <span v-else class="dessert-rating new">新品尝鲜</span>
      </div>
      <router-link :to="`/dessert/${dessert.id}`" class="title-link">
        <h3>{{ dessert.name }}</h3>
      </router-link>
      <p class="dessert-sub">{{ dessert.subtitle }}</p>
      <div class="dessert-foot">
        <div class="dessert-price">
          <strong>{{ money(dessert.price) }}</strong>
          <del v-if="originalShown">{{ money(dessert.originalPrice) }}</del>
        </div>
        <span class="dessert-more">了解这份甜 <ArrowUpRight :size="14" /></span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.dessert-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-radius: 24px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-soft);
  overflow: hidden;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease;
}
.dessert-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 22px 46px rgba(70, 38, 25, 0.13);
}
.dessert-media {
  position: relative;
  aspect-ratio: 1 / 0.94;
  overflow: hidden;
  background: var(--surface-warm);
}
.media-link { display: block; width: 100%; height: 100%; }
.media-link img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}
.dessert-card:hover .media-link img { transform: scale(1.055); }
.media-tag {
  position: absolute;
  left: 14px;
  top: 14px;
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(255, 251, 243, 0.92);
  color: var(--wine);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.03em;
  box-shadow: 0 4px 14px rgba(43, 25, 20, 0.06);
  backdrop-filter: blur(6px);
}
.fav-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 35px;
  height: 35px;
  border-radius: 50%;
  background: rgba(255, 251, 243, 0.9);
  color: var(--ink-soft);
  box-shadow: 0 4px 14px rgba(43, 25, 20, 0.07);
  backdrop-filter: blur(6px);
  transition: transform 0.2s ease, color 0.2s ease, background 0.2s ease;
}
.fav-btn:hover { transform: scale(1.08); color: var(--berry); background: #fffdf8; }
.fav-btn.active { color: var(--berry); }
.quick-add {
  position: absolute;
  right: 16px;
  bottom: 14px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--wine);
  color: #fff8ec;
  box-shadow: 0 10px 22px rgba(74, 24, 37, 0.3);
  transition: transform 0.22s ease, background 0.22s ease;
}
.quick-add:hover:not(:disabled) { background: var(--wine-dark); transform: scale(1.08) rotate(4deg); }
.quick-add:disabled { background: #8c7b72; box-shadow: none; }
.sold-out-mask {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(42, 27, 26, 0.42);
  backdrop-filter: blur(1.5px);
}
.sold-out-mask span {
  padding: 7px 18px;
  border-radius: 999px;
  background: rgba(255, 250, 241, 0.93);
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 16px;
  letter-spacing: 0.08em;
}
.dessert-body { display: flex; flex-direction: column; padding: 17px 19px 18px; gap: 6px; }
.dessert-meta { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.dessert-cat { color: var(--wine); font-size: 10px; font-weight: 700; letter-spacing: 0.12em; }
.dessert-rating { display: inline-flex; align-items: center; gap: 3px; color: #9a6a31; font-family: var(--font-latin); font-size: 12px; font-weight: 700; }
.dessert-rating.new { font-family: var(--font-sans); font-size: 10px; font-weight: 500; color: var(--ink-mute); }
.title-link { width: fit-content; }
.title-link h3 {
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 0.01em;
  transition: color 0.2s ease;
}
.title-link:hover h3 { color: var(--wine); }
.dessert-sub {
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.6;
  min-height: 38px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.dessert-foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; margin-top: 6px; }
.dessert-price { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; }
.dessert-price strong { color: var(--ink); font-family: var(--font-latin); font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
.dessert-price del { color: var(--ink-mute); font-family: var(--font-latin); font-size: 12px; }
.dessert-more { display: inline-flex; align-items: center; gap: 2px; color: var(--ink-mute); font-size: 11px; white-space: nowrap; transition: color 0.2s ease; }
.dessert-card:hover .dessert-more { color: var(--wine); }
@media (max-width: 640px) {
  .dessert-body { padding: 13px 14px 15px; gap: 5px; }
  .title-link h3 { font-size: 18px; }
  .dessert-sub { font-size: 11px; min-height: 34px; }
  .dessert-price strong { font-size: 19px; }
  .dessert-more { display: none; }
  .quick-add { width: 38px; height: 38px; right: 11px; bottom: 11px; }
  .fav-btn { width: 32px; height: 32px; top: 10px; right: 10px; }
  .media-tag { left: 10px; top: 10px; padding: 4px 8px; }
  .dessert-card { border-radius: 19px; }
}
</style>
