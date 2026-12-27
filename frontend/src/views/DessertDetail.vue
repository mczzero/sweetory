<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Clock3,
  Heart,
  LoaderCircle,
  Quote,
  ShoppingBag,
  Snowflake,
  Wheat,
} from 'lucide-vue-next'
import { getDessert, getDesserts, getProductReviews } from '@/api'
import type { Dessert, ReviewView } from '@/types'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { errorMessage, money, tagsOf } from '@/utils/format'
import DessertCard from '@/components/DessertCard.vue'
import ReviewCard from '@/components/ReviewCard.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import Stars from '@/components/Stars.vue'
import EmptyState from '@/components/EmptyState.vue'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()

const dessert = ref<Dessert | null>(null)
const related = ref<Dessert[]>([])
const reviews = ref<ReviewView[]>([])
const loading = ref(true)
const error = ref('')
const quantity = ref(1)
const adding = ref(false)
const favBusy = ref(false)

const productId = computed(() => Number(route.params.id))
const available = computed(() => Boolean(dessert.value && dessert.value.status === 1 && dessert.value.stock > 0))
const fav = computed(() => (dessert.value ? user.favoriteIds.includes(dessert.value.id) : false))
const originalShown = computed(
  () => dessert.value?.originalPrice != null && Number(dessert.value.originalPrice) > Number(dessert.value.price),
)
const stockNote = computed(() => {
  if (!dessert.value) return ''
  if (!available.value) return '今日已售罄'
  if (dessert.value.stock <= 8) return `今日仅余 ${dessert.value.stock} 份`
  return '今日新鲜有货'
})

async function load() {
  const id = productId.value
  if (!Number.isFinite(id) || id <= 0) {
    error.value = '这份甜点的编号不正确'
    loading.value = false
    return
  }
  loading.value = true
  error.value = ''
  quantity.value = 1
  try {
    const data = await getDessert(id)
    if (id !== productId.value) return
    dessert.value = data
    const [reviewResult, sameCategory] = await Promise.allSettled([
      getProductReviews(id, 4),
      getDesserts({ categoryId: data.categoryId, size: 8 }),
    ])
    if (id !== productId.value) return
    reviews.value = reviewResult.status === 'fulfilled' ? reviewResult.value : []
    let list = sameCategory.status === 'fulfilled' ? sameCategory.value.records.filter((x) => x.id !== id) : []
    if (list.length < 3) {
      try {
        const best = await getDesserts({ sort: 'sales', size: 8 })
        const seen = new Set([id, ...list.map((x) => x.id)])
        for (const item of best.records) {
          if (!seen.has(item.id) && list.length < 4) {
            list.push(item)
            seen.add(item.id)
          }
        }
      } catch {
        // 同类推荐已足够，销量补位失败不阻断页面
      }
    }
    related.value = list.slice(0, 4)
  } catch (e) {
    if (id === productId.value) {
      dessert.value = null
      related.value = []
      reviews.value = []
      error.value = errorMessage(e)
    }
  } finally {
    if (id === productId.value) loading.value = false
  }
}

watch(productId, load, { immediate: true })

function requireLogin() {
  ElMessage.info('登录后就能收藏、加购心动的甜点啦')
  void router.push({ path: '/login', query: { redirect: route.fullPath } })
}

async function addToCart() {
  if (!dessert.value) return
  if (!user.isLoggedIn) {
    requireLogin()
    return
  }
  if (!available.value) {
    ElMessage.info('这份甜点今天已经售罄啦')
    return
  }
  if (adding.value) return
  adding.value = true
  try {
    await cart.add(dessert.value.id, quantity.value)
    ElMessage.success(`已把 ${quantity.value} 份「${dessert.value.name}」放进购物袋`)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    adding.value = false
  }
}

async function toggleFavorite() {
  if (!dessert.value) return
  if (!user.isLoggedIn) {
    requireLogin()
    return
  }
  if (favBusy.value) return
  favBusy.value = true
  try {
    await user.toggleFavorite(dessert.value.id)
    ElMessage.success(fav.value ? '已收藏这份心动' : '已取消收藏')
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    favBusy.value = false
  }
}
</script>

<template>
  <div class="detail-page page-shell">
    <div class="container">
      <router-link to="/menu" class="breadcrumb">
        <ArrowLeft :size="15" /> 返回甜点菜单
      </router-link>

      <div v-if="loading" class="detail-grid">
        <div class="skeleton detail-img-skeleton"></div>
        <div class="detail-info-skeleton">
          <div class="skeleton sk-short"></div>
          <div class="skeleton sk-title"></div>
          <div class="skeleton sk-sub"></div>
          <div class="skeleton sk-p"></div>
          <div class="skeleton sk-p"></div>
          <div class="skeleton sk-p short"></div>
          <div class="skeleton sk-price"></div>
          <div class="skeleton sk-button"></div>
        </div>
      </div>

      <EmptyState
        v-else-if="error || !dessert"
        :title="error ? '这份甜暂时没有端上来' : '没有找到这份甜点'"
        :desc="error || '它可能已经下架，去看看菜单上的其他心动选择吧。'"
      >
        <template #action>
          <router-link to="/menu" class="btn btn-primary">去逛甜点菜单</router-link>
        </template>
      </EmptyState>

      <template v-else>
        <div class="detail-grid">
          <div class="detail-gallery">
            <div class="detail-image" :class="{ soldout: !available }">
              <img :src="dessert.image" :alt="dessert.name" />
              <span v-if="tagsOf(dessert.tags)[0]" class="detail-tag">{{ tagsOf(dessert.tags)[0] }}</span>
              <div v-if="!available" class="detail-soldout"><span>今日售罄</span></div>
            </div>
            <div class="detail-quote">
              <Quote :size="26" :stroke-width="1.3" />
              <p>{{ dessert.subtitle }}</p>
              <span>— 今日的甜点师笔记</span>
            </div>
          </div>

          <div class="detail-info">
            <div class="detail-cat-line">
              <span class="detail-cat">{{ dessert.categoryName }}</span>
              <span class="detail-en">{{ dessert.englishName }}</span>
            </div>
            <h1>{{ dessert.name }}</h1>
            <p class="detail-sub">{{ dessert.subtitle }}</p>

            <div class="detail-rate">
              <Stars :rating="dessert.rating" :size="14" show-value />
              <span class="dot"></span>
              <span>{{ dessert.ratingCount }} 条真实评价</span>
              <span class="dot"></span>
              <span>已售 {{ dessert.sales }}</span>
            </div>

            <p class="detail-desc">{{ dessert.description }}</p>
            <div v-if="tagsOf(dessert.tags).length" class="detail-tags">
              <span v-for="tag in tagsOf(dessert.tags)" :key="tag" class="pill wine">{{ tag }}</span>
            </div>

            <div class="detail-price-row">
              <div class="detail-price">
                <strong>{{ money(dessert.price) }}</strong>
                <del v-if="originalShown">{{ money(dessert.originalPrice) }}</del>
              </div>
              <span class="stock-note" :class="{ low: available && dessert.stock <= 8, out: !available }">{{ stockNote }}</span>
            </div>

            <div class="detail-buy">
              <QuantityStepper
                v-model="quantity"
                :min="1"
                :max="Math.max(1, Math.min(99, dessert.stock || 1))"
                :disabled="adding || !available"
              />
              <button type="button" class="btn btn-primary btn-lg add-btn" :disabled="adding || !available" @click="addToCart">
                <LoaderCircle v-if="adding" :size="18" class="spin" />
                <ShoppingBag v-else :size="18" :stroke-width="1.7" />
                {{ available ? '加入购物袋' : '今日售罄' }}
              </button>
              <button
                type="button"
                class="fav-round"
                :class="{ active: fav }"
                :aria-label="fav ? '取消收藏' : '收藏甜点'"
                :disabled="favBusy"
                @click="toggleFavorite"
              >
                <Heart :size="20" :stroke-width="1.7" :fill="fav ? 'currentColor' : 'none'" />
              </button>
            </div>
            <button v-if="cart.count > 0" type="button" class="go-cart" @click="router.push('/cart')">
              购物袋里已有 {{ cart.count }} 件甜点，去结算 <ArrowRight :size="15" />
            </button>

            <div class="detail-specs">
              <div>
                <span><Wheat :size="15" :stroke-width="1.6" /> 过敏原提示</span>
                <p>{{ dessert.allergens || '请咨询门店伙伴' }}</p>
              </div>
              <div>
                <span><Snowflake :size="15" :stroke-width="1.6" /> 储存方式</span>
                <p>{{ dessert.storage || '请咨询门店伙伴' }}</p>
              </div>
              <div>
                <span><Clock3 :size="15" :stroke-width="1.6" /> 赏味期</span>
                <p>{{ dessert.shelfLife || '建议尽快享用' }}</p>
              </div>
            </div>

            <router-link to="/booking" class="detail-book">
              <span class="detail-book-icon"><CalendarHeart :size="20" :stroke-width="1.5" /></span>
              <div>
                <strong>想坐下来慢慢吃？</strong>
                <p>提前预约到店时段，或选择自取与同城配送</p>
              </div>
              <ArrowRight :size="17" />
            </router-link>
          </div>
        </div>

        <section class="detail-reviews">
          <div class="detail-review-summary">
            <div class="eyebrow">TASTING NOTES</div>
            <h2>甜友品尝笔记</h2>
            <div class="summary-score">
              <strong>{{ Number(dessert.rating || 0).toFixed(1) }}</strong>
              <div>
                <Stars :rating="dessert.rating" :size="17" />
                <p>来自 {{ dessert.ratingCount }} 条真实评价</p>
              </div>
            </div>
          </div>
          <div v-if="reviews.length" class="detail-reviews-list">
            <ReviewCard v-for="review in reviews" :key="review.id" :review="review" />
          </div>
          <div v-else class="no-review">
            <p>这份甜还没有评价，等你来写第一条品尝笔记。</p>
          </div>
        </section>

        <section v-if="related.length" class="related-section">
          <div class="section-head">
            <div>
              <div class="eyebrow">YOU MAY ALSO LIKE</div>
              <h2>你也许还会喜欢</h2>
            </div>
            <router-link to="/menu" class="link-more">看看全部菜单 <ArrowRight :size="14" /></router-link>
          </div>
          <div class="related-grid">
            <DessertCard v-for="item in related" :key="item.id" :dessert="item" />
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.detail-page { padding-top: 26px; }
.detail-grid { display: grid; grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr); gap: clamp(34px, 6vw, 86px); align-items: start; }
.detail-gallery { position: sticky; top: 102px; }
.detail-image { position: relative; aspect-ratio: 1 / 1.02; border-radius: 32px; overflow: hidden; background: var(--surface-warm); box-shadow: var(--shadow); }
.detail-image img { width: 100%; height: 100%; object-fit: cover; }
.detail-tag { position: absolute; top: 20px; left: 20px; padding: 6px 13px; border-radius: 999px; background: rgba(255, 251, 244, 0.93); color: var(--wine); font-size: 11px; font-weight: 700; letter-spacing: 0.04em; box-shadow: 0 4px 14px rgba(43, 25, 20, 0.08); }
.detail-soldout { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(42, 27, 26, 0.45); }
.detail-soldout span { padding: 9px 25px; border-radius: 999px; background: rgba(255, 251, 243, 0.94); color: var(--ink); font-family: var(--font-serif); font-size: 21px; letter-spacing: 0.08em; }
.detail-quote { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 6px 12px; padding: 21px 6px 0; color: var(--ink-soft); }
.detail-quote svg { color: var(--gold); flex-shrink: 0; margin-top: 2px; }
.detail-quote p { font-family: var(--font-serif); font-size: 17px; line-height: 1.7; color: var(--ink); }
.detail-quote span { width: 100%; padding-left: 38px; color: var(--ink-mute); font-size: 11px; letter-spacing: 0.07em; }
.detail-info { padding-top: 9px; }
.detail-cat-line { display: flex; align-items: center; flex-wrap: wrap; gap: 9px 12px; }
.detail-cat { display: inline-flex; padding: 4px 12px; border-radius: 999px; background: var(--wine-soft); color: var(--wine); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; }
.detail-en { color: var(--ink-mute); font-family: var(--font-latin); font-size: 11px; font-style: italic; letter-spacing: 0.06em; }
.detail-info h1 { margin-top: 17px; font-family: var(--font-serif); font-size: clamp(36px, 4.1vw, 54px); font-weight: 600; line-height: 1.28; letter-spacing: -0.02em; }
.detail-sub { margin-top: 11px; color: var(--ink-soft); font-size: 16px; letter-spacing: 0.03em; }
.detail-rate { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; margin-top: 17px; color: var(--ink-soft); font-size: 12px; }
.detail-rate .dot { width: 3px; height: 3px; border-radius: 50%; background: var(--ink-mute); }
.detail-desc { margin-top: 21px; color: var(--ink-soft); font-size: 14px; line-height: 2.05; }
.detail-tags { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 16px; }
.detail-price-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-top: 25px; padding-top: 21px; border-top: 1px solid var(--line); }
.detail-price { display: flex; align-items: baseline; gap: 10px; }
.detail-price strong { color: var(--wine); font-family: var(--font-latin); font-size: 39px; font-weight: 700; line-height: 1.1; letter-spacing: -0.03em; }
.detail-price del { color: var(--ink-mute); font-family: var(--font-latin); font-size: 15px; }
.stock-note { padding: 5px 11px; border-radius: 999px; background: var(--sage-soft); color: #506149; font-size: 11px; font-weight: 600; }
.stock-note.low { background: var(--amber-soft); color: #8d5f22; }
.stock-note.out { background: #ece7e1; color: var(--ink-soft); }
.detail-buy { display: flex; align-items: center; gap: 11px; margin-top: 20px; }
.detail-buy :deep(.stepper) { height: 52px; flex-shrink: 0; }
.detail-buy :deep(.stepper button) { width: 41px; }
.detail-buy :deep(.stepper-value) { min-width: 31px; font-size: 18px; }
.add-btn { flex: 1; min-width: 160px; }
.fav-round { display: grid; place-items: center; width: 52px; height: 52px; flex-shrink: 0; border-radius: 50%; border: 1px solid var(--line); background: transparent; color: var(--ink-soft); transition: all 0.2s ease; }
.fav-round:hover { border-color: var(--berry); color: var(--berry); }
.fav-round.active { border-color: var(--berry); background: #f9e7e9; color: var(--berry); }
.go-cart { display: inline-flex; align-items: center; gap: 5px; margin-top: 13px; padding: 2px 0; color: var(--wine); font-size: 12px; font-weight: 600; border-bottom: 1px solid rgba(124, 45, 62, 0.28); }
.go-cart:hover { border-color: var(--wine); }
.detail-specs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; margin-top: 28px; padding: 20px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.detail-specs > div { padding: 0 15px; border-right: 1px solid var(--line); }
.detail-specs > div:first-child { padding-left: 0; }
.detail-specs > div:last-child { padding-right: 0; border-right: 0; }
.detail-specs span { display: flex; align-items: center; gap: 6px; color: var(--wine); font-size: 11px; font-weight: 700; letter-spacing: 0.03em; }
.detail-specs p { margin-top: 7px; color: var(--ink-soft); font-size: 11px; line-height: 1.75; }
.detail-book { display: flex; align-items: center; gap: 14px; margin-top: 22px; padding: 15px 17px; border-radius: 16px; background: var(--surface-soft); border: 1px solid var(--line); transition: background 0.2s ease, border-color 0.2s ease; }
.detail-book:hover { background: #fffaf2; border-color: rgba(124, 45, 62, 0.28); }
.detail-book-icon { display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); }
.detail-book div { flex: 1; min-width: 0; }
.detail-book strong { display: block; font-family: var(--font-serif); font-size: 16px; font-weight: 600; }
.detail-book p { margin-top: 2px; color: var(--ink-soft); font-size: 11px; }
.detail-book > svg { color: var(--wine); flex-shrink: 0; }
.detail-reviews { display: grid; grid-template-columns: 0.33fr 0.67fr; gap: clamp(30px, 6vw, 76px); margin-top: 84px; padding-top: 58px; border-top: 1px solid var(--line); }
.detail-review-summary h2 { margin-top: 10px; font-family: var(--font-serif); font-size: clamp(29px, 3vw, 39px); font-weight: 600; line-height: 1.35; }
.summary-score { display: flex; align-items: center; gap: 15px; margin-top: 20px; }
.summary-score > strong { color: var(--wine); font-family: var(--font-latin); font-size: 56px; font-weight: 600; line-height: 1; }
.summary-score p { margin-top: 6px; color: var(--ink-soft); font-size: 12px; }
.detail-reviews-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; }
.no-review { padding: 28px; border-radius: 20px; background: var(--surface-soft); color: var(--ink-soft); font-size: 14px; align-self: start; }
.related-section { margin-top: 88px; }
.related-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px; }
.detail-info-skeleton { display: flex; flex-direction: column; gap: 14px; padding-top: 15px; }
.detail-img-skeleton { aspect-ratio: 1 / 1.02; border-radius: 32px; }
.sk-short { width: 22%; height: 14px; }
.sk-title { width: 72%; height: 50px; }
.sk-sub { width: 58%; height: 20px; margin-bottom: 15px; }
.sk-p { width: 100%; height: 16px; }
.sk-p.short { width: 64%; }
.sk-price { width: 42%; height: 45px; margin-top: 25px; }
.sk-button { width: 100%; height: 52px; border-radius: 999px; margin-top: 19px; }

@media (max-width: 1024px) {
  .detail-grid { gap: 36px; }
  .detail-specs { grid-template-columns: 1fr; gap: 10px; }
  .detail-specs > div { padding: 0; border-right: 0; }
  .detail-specs span { display: inline-flex; }
  .detail-specs p { display: inline; margin-left: 8px; }
  .related-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 820px) {
  .detail-grid { grid-template-columns: 1fr; gap: 29px; }
  .detail-gallery { position: static; }
  .detail-image { aspect-ratio: 1 / 0.83; border-radius: 26px; }
  .detail-info { padding-top: 0; }
  .detail-info h1 { margin-top: 13px; }
  .detail-reviews { grid-template-columns: 1fr; gap: 22px; margin-top: 54px; padding-top: 42px; }
  .detail-reviews-list { grid-template-columns: 1fr; }
  .summary-score { margin-top: 14px; }
  .related-section { margin-top: 55px; }
}
@media (max-width: 560px) {
  .detail-page { padding-top: 16px; }
  .detail-quote { padding-top: 16px; }
  .detail-quote p { font-size: 15px; }
  .detail-info h1 { font-size: 36px; }
  .detail-sub { font-size: 14px; }
  .detail-desc { font-size: 13px; line-height: 1.95; margin-top: 17px; }
  .detail-buy { gap: 8px; }
  .detail-buy :deep(.stepper) { height: 48px; }
  .detail-buy :deep(.stepper button) { width: 34px; }
  .add-btn { min-width: 0; padding: 0 14px; font-size: 14px; }
  .fav-round { width: 48px; height: 48px; }
  .detail-price strong { font-size: 34px; }
  .detail-book { padding: 13px; gap: 10px; }
  .detail-book p { font-size: 10px; }
  .related-grid { gap: 12px; }
  .detail-image { aspect-ratio: 1 / 0.88; }
  .detail-img-skeleton { aspect-ratio: 1 / 0.88; }
}
</style>
