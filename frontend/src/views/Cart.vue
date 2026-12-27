<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowRight,
  CalendarCheck,
  Check,
  LoaderCircle,
  ShoppingBag,
  Trash2,
} from 'lucide-vue-next'
import type { CartItem } from '@/types'
import { useCartStore } from '@/stores/cart'
import { useBookingStore } from '@/stores/booking'
import { errorMessage, formatDate, fulfillmentLabel, money, tagsOf } from '@/utils/format'
import QuantityStepper from '@/components/QuantityStepper.vue'
import EmptyState from '@/components/EmptyState.vue'

const router = useRouter()
const cart = useCartStore()
const booking = useBookingStore()
const loading = ref(true)
const error = ref('')
const busyProduct = ref<number | null>(null)
const bulkBusy = ref(false)

const items = computed<CartItem[]>(() => cart.view?.items || [])
const availableItems = computed(() => items.value.filter((item) => item.available))
const allSelected = computed(
  () => availableItems.value.length > 0 && availableItems.value.every((item) => item.selected === 1),
)
const selectedCount = computed(() => cart.view?.selectedCount ?? 0)
const selectedAmount = computed(() => cart.view?.selectedAmount ?? 0)
const hasIncompleteDraft = computed(() => Boolean(booking.draft?.slotId && booking.draft?.storeName && booking.draft?.date))

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    await cart.fetch()
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

function unavailableText(item: CartItem): string {
  if (item.productStatus !== 1) return '这份甜点已下架，移除后再结算吧'
  if (item.stock <= 0) return '今日已售罄，移除后再结算吧'
  if (item.stock < item.quantity) return `库存仅剩 ${item.stock} 份，请减少数量或移除`
  return ''
}

async function runItem(item: CartItem, action: () => Promise<unknown>, successMessage = '') {
  if (busyProduct.value !== null) return
  busyProduct.value = item.productId
  try {
    await action()
    if (successMessage) ElMessage.success(successMessage)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    busyProduct.value = null
  }
}

function toggleSelected(item: CartItem) {
  if (!item.available) {
    ElMessage.info(unavailableText(item))
    return
  }
  void runItem(item, () => cart.update(item.productId, { selected: item.selected === 1 ? 0 : 1 }))
}

function changeQuantity(item: CartItem, quantity: number) {
  void runItem(item, () => cart.update(item.productId, { quantity }))
}

async function removeItem(item: CartItem) {
  if (busyProduct.value !== null) return
  try {
    await ElMessageBox.confirm(`要把「${item.name}」从购物袋移除吗？`, '移除这份甜？', {
      confirmButtonText: '移除',
      cancelButtonText: '再想想',
      type: 'warning',
    })
  } catch {
    return
  }
  await runItem(item, () => cart.remove(item.productId), '已从购物袋移除')
}

async function toggleAll() {
  if (bulkBusy.value || availableItems.value.length === 0) return
  bulkBusy.value = true
  try {
    await cart.selectAll(allSelected.value ? 0 : 1)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    bulkBusy.value = false
  }
}

function goCheckout() {
  if (selectedCount.value === 0) {
    ElMessage.warning('请先勾选想要预约的甜点')
    return
  }
  void router.push('/checkout')
}

onMounted(refresh)
</script>

<template>
  <div class="cart-page page-shell">
    <div class="container">
      <header class="cart-head">
        <div>
          <div class="eyebrow">YOUR SWEET BAG</div>
          <h1>你的甜蜜清单<span v-if="cart.count > 0">（{{ cart.count }}）</span></h1>
          <p>慢慢挑，确认好每一份想吃的甜，再去选一个刚好的时间。</p>
        </div>
        <router-link to="/menu" class="link-more">继续挑选 <ArrowRight :size="14" /></router-link>
      </header>

      <div v-if="loading" class="cart-loading">
        <div class="cart-loading-main">
          <div v-for="i in 2" :key="i" class="skeleton cart-item-skeleton"></div>
        </div>
        <div class="skeleton cart-summary-skeleton"></div>
      </div>

      <div v-else-if="error" class="cart-error card">
        <div>
          <strong>购物袋暂时没有打开</strong>
          <p>{{ error }}</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" @click="refresh">重新加载</button>
      </div>

      <EmptyState
        v-else-if="items.length === 0"
        title="购物袋还是空的"
        desc="今天的甜点刚刚出炉，去菜单里挑一份喜欢的，把甜蜜装进来。"
        :icon="ShoppingBag"
      >
        <template #action>
          <router-link to="/menu" class="btn btn-primary btn-lg">去逛甜点菜单 <ArrowRight :size="17" /></router-link>
        </template>
      </EmptyState>

      <div v-else class="cart-layout">
        <div class="cart-main">
          <div class="cart-select-row">
            <button type="button" class="check-btn" :class="{ checked: allSelected }" :disabled="bulkBusy" @click="toggleAll">
              <Check v-if="allSelected" :size="13" :stroke-width="3" />
            </button>
            <span>全选可预约的甜点</span>
            <span class="select-count">已选 {{ selectedCount }} 件</span>
            <button type="button" class="remove-unavailable" @click="refresh">刷新库存</button>
          </div>

          <div class="cart-items">
            <article
              v-for="item in items"
              :key="item.productId"
              class="cart-item card"
              :class="{ unavailable: !item.available, unselected: item.selected !== 1 }"
            >
              <button
                type="button"
                class="check-btn item-check"
                :class="{ checked: item.selected === 1 && item.available }"
                :disabled="busyProduct === item.productId || !item.available"
                :aria-label="`选择${item.name}`"
                :aria-pressed="item.selected === 1"
                @click="toggleSelected(item)"
              >
                <Check v-if="item.selected === 1 && item.available" :size="12" :stroke-width="3" />
              </button>

              <router-link :to="`/dessert/${item.productId}`" class="cart-thumb">
                <img :src="item.image" :alt="item.name" />
              </router-link>

              <div class="cart-item-info">
                <span class="cart-cat">{{ item.categoryName }}</span>
                <router-link :to="`/dessert/${item.productId}`"><h3>{{ item.name }}</h3></router-link>
                <p class="cart-sub">{{ item.subtitle }}</p>
                <p v-if="!item.available" class="cart-warning">{{ unavailableText(item) }}</p>
                <div class="cart-item-bottom">
                  <strong class="cart-price">{{ money(item.price) }}</strong>
                  <div class="cart-controls">
                    <QuantityStepper
                      :model-value="item.quantity"
                      :min="1"
                      :max="Math.max(1, Math.min(99, item.stock || 1))"
                      :disabled="busyProduct === item.productId || !item.available"
                      small
                      @change="changeQuantity(item, $event)"
                    />
                    <button
                      type="button"
                      class="remove-btn"
                      :disabled="busyProduct === item.productId"
                      aria-label="移除甜点"
                      @click="removeItem(item)"
                    >
                      <LoaderCircle v-if="busyProduct === item.productId" :size="16" class="spin" />
                      <Trash2 v-else :size="16" :stroke-width="1.6" />
                    </button>
                  </div>
                </div>
              </div>

              <div class="cart-line-total">
                <span>小计</span>
                <strong>{{ money(item.price * item.quantity) }}</strong>
              </div>
            </article>
          </div>
        </div>

        <aside class="cart-aside">
          <div class="cart-summary card">
            <h2>甜蜜小计</h2>
            <div class="summary-lines">
              <div><span>已选甜点</span><span>{{ selectedCount }} 件</span></div>
              <div><span>商品小计</span><span>{{ money(selectedAmount) }}</span></div>
              <div class="summary-note"><span>配送费</span><span>下一步按方式计算</span></div>
            </div>
            <div class="summary-total">
              <span>合计</span>
              <strong>{{ money(selectedAmount) }}</strong>
            </div>
            <button type="button" class="btn btn-primary btn-lg btn-block" :disabled="selectedCount === 0" @click="goCheckout">
              去确认预约 <ArrowRight :size="17" />
            </button>
            <p class="summary-hint">同城配送满 ¥88 免配送费；到店自取与堂食预约不收配送费。</p>
          </div>

          <div class="cart-booking card">
            <div class="cart-booking-head">
              <span class="cart-booking-icon"><CalendarCheck :size="18" :stroke-width="1.6" /></span>
              <div>
                <strong>我的预约时段</strong>
                <p v-if="!hasIncompleteDraft">还没选时段？也可以到下一步再选。</p>
                <p v-else>已选好，结算时会自动带上。</p>
              </div>
            </div>
            <div v-if="hasIncompleteDraft && booking.draft" class="cart-booking-info">
              <span class="pill wine">{{ fulfillmentLabel(booking.draft.mode) }}</span>
              <p>{{ booking.draft.storeName }}</p>
              <p>{{ formatDate(booking.draft.date, true) }} · {{ booking.draft.slotLabel }}</p>
            </div>
            <router-link :to="{ path: '/booking', query: { redirect: '/cart' } }" class="cart-booking-link">
              {{ hasIncompleteDraft ? '修改预约时段' : '去挑一个时段' }} <ArrowRight :size="14" />
            </router-link>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cart-page { padding-top: 28px; }
.cart-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding: 8px 0 31px; }
.cart-head h1 { margin-top: 11px; font-family: var(--font-serif); font-size: clamp(37px, 4.6vw, 58px); font-weight: 600; line-height: 1.25; letter-spacing: -0.025em; }
.cart-head h1 span { color: var(--wine); font-family: var(--font-latin); font-size: 0.72em; font-weight: 600; }
.cart-head p { margin-top: 12px; color: var(--ink-soft); font-size: 14px; }
.cart-layout { display: grid; grid-template-columns: minmax(0, 1fr) 350px; gap: 28px; align-items: start; }
.cart-main { min-width: 0; }
.cart-select-row { display: flex; align-items: center; gap: 9px; padding: 0 4px 13px; color: var(--ink-soft); font-size: 12px; }
.check-btn {
  display: grid;
  place-items: center;
  width: 21px;
  height: 21px;
  flex-shrink: 0;
  border-radius: 7px;
  border: 1.5px solid var(--line-strong);
  background: var(--surface);
  color: transparent;
  transition: all 0.2s ease;
}
.check-btn:hover:not(:disabled) { border-color: var(--wine); }
.check-btn.checked { background: var(--wine); border-color: var(--wine); color: #fff8ec; }
.check-btn:disabled { opacity: 0.4; }
.select-count { margin-left: 6px; color: var(--ink-mute); }
.remove-unavailable { margin-left: auto; color: var(--ink-mute); font-size: 11px; text-decoration: underline; text-underline-offset: 3px; }
.remove-unavailable:hover { color: var(--wine); }
.cart-items { display: flex; flex-direction: column; gap: 13px; }
.cart-item { position: relative; display: flex; align-items: center; gap: 17px; padding: 18px 19px 18px 20px; transition: opacity 0.2s ease, border-color 0.2s ease; }
.cart-item.unselected { border-color: transparent; box-shadow: none; }
.cart-item.unavailable { background: rgba(255, 252, 246, 0.58); }
.item-check { margin-right: 0; }
.cart-thumb { width: 99px; height: 99px; flex-shrink: 0; border-radius: 17px; overflow: hidden; background: var(--surface-warm); }
.cart-thumb img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; }
.cart-thumb:hover img { transform: scale(1.05); }
.cart-item-info { flex: 1; min-width: 0; }
.cart-cat { display: block; color: var(--wine); font-size: 10px; font-weight: 700; letter-spacing: 0.1em; }
.cart-item-info h3 { display: inline-block; margin-top: 3px; font-family: var(--font-serif); font-size: 22px; font-weight: 600; line-height: 1.4; transition: color 0.2s ease; }
.cart-item-info h3:hover { color: var(--wine); }
.cart-sub { margin-top: 2px; color: var(--ink-soft); font-size: 12px; }
.cart-warning { margin-top: 6px; color: var(--berry); font-size: 11px; }
.cart-item-bottom { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin-top: 12px; }
.cart-price { font-family: var(--font-latin); font-size: 20px; font-weight: 700; }
.cart-controls { display: flex; align-items: center; gap: 15px; }
.remove-btn { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; color: var(--ink-mute); transition: color 0.2s ease, background 0.2s ease; }
.remove-btn:hover:not(:disabled) { color: var(--berry); background: #f8e8e8; }
.cart-line-total { align-self: flex-end; display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex-shrink: 0; padding-bottom: 2px; }
.cart-line-total span { color: var(--ink-mute); font-size: 10px; }
.cart-line-total strong { font-family: var(--font-latin); font-size: 19px; font-weight: 700; color: var(--ink); }
.cart-item.unavailable .cart-line-total strong, .cart-item.unavailable .cart-price { opacity: 0.55; }
.cart-aside { display: flex; flex-direction: column; gap: 16px; position: sticky; top: 102px; }
.cart-summary { padding: 25px 24px 22px; }
.cart-summary h2 { font-family: var(--font-serif); font-size: 24px; font-weight: 600; }
.summary-lines { display: flex; flex-direction: column; gap: 10px; margin-top: 20px; padding-bottom: 19px; border-bottom: 1px solid var(--line); font-size: 13px; }
.summary-lines > div { display: flex; justify-content: space-between; gap: 15px; }
.summary-lines span:last-child { color: var(--ink); font-family: var(--font-latin); font-weight: 600; }
.summary-lines .summary-note { font-size: 11px; color: var(--ink-mute); }
.summary-lines .summary-note span:last-child { color: var(--ink-mute); font-family: var(--font-sans); font-weight: 400; text-align: right; }
.summary-total { display: flex; align-items: baseline; justify-content: space-between; margin-top: 19px; margin-bottom: 19px; }
.summary-total span { font-family: var(--font-serif); font-size: 17px; }
.summary-total strong { color: var(--wine); font-family: var(--font-latin); font-size: 34px; font-weight: 700; letter-spacing: -0.02em; }
.summary-hint { margin-top: 13px; color: var(--ink-mute); font-size: 11px; line-height: 1.75; text-align: center; }
.cart-booking { padding: 18px 19px 17px; box-shadow: none; background: rgba(255, 252, 246, 0.62); }
.cart-booking-head { display: flex; align-items: flex-start; gap: 10px; }
.cart-booking-icon { display: grid; place-items: center; width: 33px; height: 33px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); }
.cart-booking-head strong { display: block; font-family: var(--font-serif); font-size: 16px; font-weight: 600; }
.cart-booking-head p { margin-top: 2px; color: var(--ink-soft); font-size: 11px; }
.cart-booking-info { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 8px; margin-top: 12px; padding: 10px 12px; border-radius: 11px; background: var(--surface); }
.cart-booking-info p { width: 100%; color: var(--ink-soft); font-size: 12px; }
.cart-booking-info p:last-child { font-family: var(--font-latin); color: var(--ink); }
.cart-booking-link { display: inline-flex; align-items: center; gap: 5px; margin-top: 13px; color: var(--wine); font-size: 12px; font-weight: 600; }
.cart-booking-link:hover { gap: 9px; }
.cart-error { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 25px 27px; flex-wrap: wrap; }
.cart-error strong { font-family: var(--font-serif); font-size: 21px; font-weight: 600; }
.cart-error p { margin-top: 4px; color: var(--ink-soft); font-size: 13px; }
.cart-loading { display: grid; grid-template-columns: minmax(0, 1fr) 350px; gap: 28px; }
.cart-loading-main { display: flex; flex-direction: column; gap: 13px; }
.cart-item-skeleton { height: 137px; border-radius: 24px; }
.cart-summary-skeleton { height: 310px; border-radius: 24px; }
@media (max-width: 1040px) {
  .cart-layout { grid-template-columns: minmax(0, 1fr) 310px; gap: 20px; }
  .cart-line-total { display: none; }
}
@media (max-width: 880px) {
  .cart-layout { grid-template-columns: 1fr; }
  .cart-aside { position: static; display: grid; grid-template-columns: 1fr 1fr; align-items: start; gap: 15px; }
  .cart-loading { grid-template-columns: 1fr; }
  .cart-summary-skeleton { height: 200px; }
}
@media (max-width: 720px) {
  .cart-page { padding-top: 18px; }
  .cart-head { align-items: flex-start; flex-direction: column; gap: 12px; padding-bottom: 23px; }
  .cart-head h1 { font-size: 37px; }
  .cart-head p { font-size: 13px; }
  .cart-item { align-items: flex-start; flex-wrap: wrap; gap: 11px; padding: 14px 13px; border-radius: 19px; }
  .item-check { position: absolute; top: 14px; left: 14px; z-index: 1; width: 20px; height: 20px; }
  .cart-thumb { width: 76px; height: 76px; margin-left: 19px; border-radius: 13px; }
  .cart-item-info { flex-basis: calc(100% - 108px); }
  .cart-cat { font-size: 9px; }
  .cart-item-info h3 { font-size: 19px; }
  .cart-sub { font-size: 11px; }
  .cart-item-bottom { margin-top: 8px; }
  .cart-price { display: none; }
  .cart-controls { width: 100%; justify-content: space-between; }
  .cart-aside { grid-template-columns: 1fr; }
  .cart-summary { padding: 21px 19px 18px; }
  .cart-booking { padding: 16px; }
  .cart-select-row { font-size: 11px; padding-bottom: 10px; }
  .cart-select-row .select-count { margin-left: 0; }
}
</style>
