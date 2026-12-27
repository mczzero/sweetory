<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  LoaderCircle,
  MessageCircle,
  ShieldCheck,
  Timer,
  Wallet,
} from 'lucide-vue-next'
import { getOrder, payOrder } from '@/api'
import type { DessertOrder } from '@/types'
import {
  errorMessage,
  formatDate,
  fulfillmentLabel,
  money,
  moneyFixed,
  statusLabel,
  STATUS_META,
} from '@/utils/format'
import EmptyState from '@/components/EmptyState.vue'

const route = useRoute()
const router = useRouter()
const orderId = computed(() => Number(route.params.id))
const order = ref<DessertOrder | null>(null)
const loading = ref(true)
const error = ref('')
const method = ref<'WECHAT' | 'ALIPAY'>('WECHAT')
const paying = ref(false)
const now = ref(Date.now())
const checkingExpiry = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
let expiryReloadTimer: ReturnType<typeof setTimeout> | undefined

const UNPAID_MINUTES = 15
const methods = [
  { value: 'WECHAT' as const, label: '微信支付', desc: '推荐 · 使用微信完成演示支付', icon: MessageCircle, tone: 'wechat' },
  { value: 'ALIPAY' as const, label: '支付宝', desc: '使用支付宝完成演示支付', icon: Wallet, tone: 'alipay' },
]

const deadline = computed(() =>
  order.value ? new Date(order.value.createdAt).getTime() + UNPAID_MINUTES * 60 * 1000 : 0,
)
const remainingMs = computed(() => Math.max(0, deadline.value - now.value))
const countdownText = computed(() => {
  const sec = Math.floor(remainingMs.value / 1000)
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
})
const progressPercent = computed(() => {
  if (!order.value) return 0
  const total = UNPAID_MINUTES * 60 * 1000
  return Math.max(0, Math.min(100, (remainingMs.value / total) * 100))
})
const urgent = computed(() => remainingMs.value > 0 && remainingMs.value < 3 * 60 * 1000)

async function load() {
  loading.value = true
  error.value = ''
  try {
    order.value = await getOrder(orderId.value)
  } catch (e) {
    error.value = errorMessage(e)
    order.value = null
  } finally {
    loading.value = false
  }
}

async function refreshIfExpired() {
  if (checkingExpiry.value || !order.value || order.value.status !== 'PENDING_PAYMENT') return
  checkingExpiry.value = true
  expiryReloadTimer = setTimeout(async () => {
    try {
      order.value = await getOrder(orderId.value)
    } catch {
      // 保持当前页面提示，用户可手动刷新
    } finally {
      checkingExpiry.value = false
    }
  }, 1200)
}

function tick() {
  now.value = Date.now()
  if (remainingMs.value <= 0) void refreshIfExpired()
}

async function pay() {
  if (!order.value || paying.value) return
  if (remainingMs.value <= 0) {
    ElMessage.warning('订单已超过支付时限，正在为你取消')
    await refreshIfExpired()
    return
  }
  paying.value = true
  try {
    const paid = await payOrder(order.value.id, method.value)
    order.value = paid
    ElMessage.success('支付成功，甜蜜已为你预留')
    await router.replace({ path: `/orders/${order.value.id}`, query: { paid: '1' } })
  } catch (e) {
    ElMessage.error(errorMessage(e))
    await load()
  } finally {
    paying.value = false
  }
}

onMounted(async () => {
  await load()
  now.value = Date.now()
  timer = setInterval(tick, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (expiryReloadTimer) clearTimeout(expiryReloadTimer)
})
</script>

<template>
  <div class="pay-page page-shell">
    <div class="container pay-container">
      <router-link :to="order ? `/orders/${order.id}` : '/orders'" class="breadcrumb">
        <ArrowLeft :size="15" /> {{ order ? '返回订单详情' : '返回我的预约' }}
      </router-link>

      <div v-if="loading" class="pay-grid">
        <div class="pay-loading-main">
          <div class="skeleton pl-title"></div>
          <div class="skeleton pl-line"></div>
          <div class="skeleton pl-line short"></div>
          <div class="skeleton pl-countdown"></div>
          <div class="skeleton pl-method"></div>
          <div class="skeleton pl-method"></div>
        </div>
        <div class="skeleton pl-aside"></div>
      </div>

      <EmptyState v-else-if="error || !order" title="订单暂时找不到" :desc="error || '请回到我的预约中重新查看。'" :icon="Wallet">
        <template #action>
          <router-link to="/orders" class="btn btn-primary">查看我的预约</router-link>
        </template>
      </EmptyState>

      <div v-else-if="order.status !== 'PENDING_PAYMENT'" class="pay-state card">
        <span class="pay-state-icon"><CheckCircle2 :size="38" :stroke-width="1.4" /></span>
        <div class="eyebrow no-rule">ORDER STATUS</div>
        <h1>这笔订单{{ statusLabel(order) }}。</h1>
        <p>{{ STATUS_META[order.status].desc }}。无需重复支付，可以在订单详情里查看完整进度。</p>
        <router-link :to="`/orders/${order.id}`" class="btn btn-primary btn-lg">查看订单详情</router-link>
      </div>

      <div v-else class="pay-grid">
        <div class="pay-main">
          <header class="pay-head">
            <div class="eyebrow">SECURE DEMO CHECKOUT</div>
            <h1>还差一步，<br /><em>甜蜜就到手了。</em></h1>
            <p>订单已经创建，请在预约时段被释放之前完成支付。</p>
          </header>

          <div class="pay-countdown" :class="{ urgent, expired: remainingMs <= 0 }">
            <span class="countdown-icon"><Timer :size="23" :stroke-width="1.5" /></span>
            <div class="countdown-copy">
              <template v-if="remainingMs > 0">
                <strong>请在 <b>{{ countdownText }}</b> 内完成支付</strong>
                <p>超时订单将自动取消，预约时段与甜点库存会一并释放。</p>
              </template>
              <template v-else>
                <strong>订单已超过支付时限</strong>
                <p>系统正在为你取消并释放预约时段，稍等片刻后刷新查看。</p>
              </template>
            </div>
            <div class="countdown-bar"><i :style="{ width: `${progressPercent}%` }"></i></div>
          </div>

          <section class="pay-methods">
            <div class="methods-head">
              <h2>选择支付方式</h2>
              <span>演示环境</span>
            </div>
            <div class="method-list" role="radiogroup" aria-label="支付方式">
              <button
                v-for="item in methods"
                :key="item.value"
                type="button"
                class="method-option"
                :class="{ active: method === item.value }"
                role="radio"
                :aria-checked="method === item.value"
                @click="method = item.value"
              >
                <span class="method-icon" :class="item.tone"><component :is="item.icon" :size="25" :stroke-width="1.5" /></span>
                <span class="method-copy">
                  <strong>{{ item.label }} <small>演示</small></strong>
                  <span>{{ item.desc }}</span>
                </span>
                <span class="method-radio"><Check :size="12" :stroke-width="3" /></span>
              </button>
            </div>
          </section>

          <div class="pay-notice">
            <ShieldCheck :size="18" :stroke-width="1.6" />
            <p>本页面仅用于项目演示。点击“确认支付”会模拟支付成功，不会唤起真实支付应用，也不会产生任何扣款。</p>
          </div>
        </div>

        <aside class="pay-summary">
          <span class="summary-eyebrow">ORDER SUMMARY</span>
          <h2>订单摘要</h2>
          <div class="summary-amount">
            <small>应付金额</small>
            <strong>{{ moneyFixed(order.payableAmount) }}</strong>
          </div>
          <div class="pay-order-info">
            <div><span>订单编号</span><span>{{ order.orderNo }}</span></div>
            <div><span>享用方式</span><span>{{ fulfillmentLabel(order.fulfillment) }}</span></div>
            <div><span>预约时间</span><span>{{ formatDate(order.appointmentDate, true) }} · {{ order.slotLabel }}</span></div>
            <div><span>门店</span><span>{{ order.storeName }}</span></div>
            <div v-if="order.fulfillment === 'DINE_IN'"><span>到店人数</span><span>{{ order.partySize }} 位</span></div>
            <div v-if="order.fulfillment === 'DELIVERY'" class="delivery-row"><span>配送地址</span><span>{{ order.addressSnapshot }}</span></div>
          </div>
          <div class="pay-items-mini">
            <div v-for="item in order.items || []" :key="item.id">
              <img :src="item.image" :alt="item.productName" />
              <span>{{ item.productName }} <small>× {{ item.quantity }}</small></span>
              <span>{{ money(item.subtotal) }}</span>
            </div>
          </div>
          <button
            type="button"
            class="btn btn-primary btn-lg btn-block pay-submit"
            :disabled="paying || remainingMs <= 0"
            @click="pay"
          >
            <LoaderCircle v-if="paying" :size="18" class="spin" />
            确认支付 {{ money(order.payableAmount) }}
          </button>
          <button v-if="remainingMs <= 0" type="button" class="refresh-state" @click="load">刷新订单状态</button>
          <router-link :to="`/orders/${order.id}`" class="pay-later">暂不支付，先看看订单</router-link>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pay-container { max-width: 1120px; }
.pay-grid { display: grid; grid-template-columns: minmax(0, 1fr) 370px; gap: 30px; align-items: start; }
.pay-main { min-width: 0; }
.pay-head { padding: 10px 0 25px; }
.pay-head h1 { margin-top: 13px; font-family: var(--font-serif); font-size: clamp(39px, 4.8vw, 59px); font-weight: 600; line-height: 1.28; letter-spacing: -0.025em; }
.pay-head h1 em { color: var(--wine); font-style: normal; }
.pay-head p { margin-top: 14px; color: var(--ink-soft); font-size: 14px; }
.pay-countdown { position: relative; display: flex; align-items: center; gap: 13px; padding: 18px 20px 22px; border-radius: 18px; border: 1px solid rgba(200, 148, 88, 0.32); background: #fcf3e8; overflow: hidden; }
.pay-countdown.urgent { background: #fbedea; border-color: rgba(184, 68, 88, 0.32); }
.pay-countdown.expired { background: #f3eee8; border-color: var(--line); }
.countdown-icon { display: grid; place-items: center; width: 43px; height: 43px; flex-shrink: 0; border-radius: 50%; background: rgba(255, 252, 246, 0.72); color: #a06c2e; }
.pay-countdown.urgent .countdown-icon, .pay-countdown.expired .countdown-icon { color: var(--berry); }
.countdown-copy strong { display: block; font-family: var(--font-serif); font-size: 17px; font-weight: 600; line-height: 1.5; }
.countdown-copy b { color: var(--wine); font-family: var(--font-latin); font-size: 24px; font-weight: 700; letter-spacing: 0.02em; margin: 0 2px; }
.pay-countdown.urgent .countdown-copy b { color: var(--berry); }
.countdown-copy p { margin-top: 2px; color: var(--ink-soft); font-size: 11px; line-height: 1.7; }
.countdown-bar { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: rgba(200, 148, 88, 0.16); }
.countdown-bar i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--gold); transition: width 0.8s linear; }
.pay-countdown.urgent .countdown-bar i { background: var(--berry); }
.pay-countdown.expired .countdown-bar i { background: var(--ink-mute); }
.pay-methods { margin-top: 31px; }
.methods-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 13px; }
.methods-head h2 { font-family: var(--font-serif); font-size: 23px; font-weight: 600; }
.methods-head span { color: var(--ink-mute); font-size: 11px; }
.method-list { display: flex; flex-direction: column; gap: 10px; }
.method-option { position: relative; display: flex; align-items: center; gap: 13px; padding: 15px 18px; border-radius: 17px; border: 1px solid var(--line); background: var(--surface); text-align: left; transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease; }
.method-option:hover { border-color: rgba(124, 45, 62, 0.35); }
.method-option.active { border-color: var(--wine); background: #fcf4f1; box-shadow: 0 0 0 3px rgba(124, 45, 62, 0.06); }
.method-icon { display: grid; place-items: center; width: 45px; height: 45px; flex-shrink: 0; border-radius: 14px; }
.method-icon.wechat { background: #e6f3ea; color: #2e8d50; }
.method-icon.alipay { background: #e7f0fb; color: #3676c7; }
.method-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.method-copy strong { display: block; font-size: 15px; font-weight: 700; }
.method-copy strong small { margin-left: 6px; padding: 2px 6px; border-radius: 5px; background: var(--gold-soft); color: #8a5b25; font-size: 9px; font-weight: 500; vertical-align: 2px; }
.method-copy > span { color: var(--ink-soft); font-size: 11px; }
.method-radio { display: grid; place-items: center; width: 20px; height: 20px; flex-shrink: 0; border-radius: 50%; border: 1.5px solid var(--line-strong); color: transparent; transition: all 0.2s ease; }
.method-option.active .method-radio { background: var(--wine); border-color: var(--wine); color: #fff8ec; }
.pay-notice { display: flex; align-items: flex-start; gap: 9px; margin-top: 22px; padding: 14px 16px; border-radius: 14px; background: rgba(255, 252, 246, 0.56); border: 1px dashed var(--line-strong); color: var(--ink-soft); }
.pay-notice svg { flex-shrink: 0; margin-top: 2px; color: var(--sage); }
.pay-notice p { font-size: 11px; line-height: 1.8; }
.pay-summary { position: sticky; top: 102px; padding: 27px 25px 22px; border-radius: 25px; background: #2b1a1d; color: rgba(255, 246, 233, 0.76); box-shadow: 0 20px 46px rgba(48, 26, 25, 0.24); }
.summary-eyebrow { color: #d9b17c; font-family: var(--font-latin); font-size: 9px; font-weight: 700; letter-spacing: 0.18em; }
.pay-summary h2 { margin-top: 5px; color: #fff7ea; font-family: var(--font-serif); font-size: 26px; font-weight: 500; }
.summary-amount { display: flex; flex-direction: column; gap: 3px; margin-top: 19px; padding-bottom: 19px; border-bottom: 1px solid rgba(255, 246, 233, 0.14); }
.summary-amount small { color: rgba(255, 246, 233, 0.5); font-size: 11px; }
.summary-amount strong { color: #fff7ea; font-family: var(--font-latin); font-size: 42px; font-weight: 700; line-height: 1.15; letter-spacing: -0.03em; }
.pay-order-info { display: flex; flex-direction: column; gap: 10px; padding: 17px 0; border-bottom: 1px solid rgba(255, 246, 233, 0.14); }
.pay-order-info > div { display: flex; justify-content: space-between; align-items: flex-start; gap: 17px; font-size: 12px; }
.pay-order-info span:first-child { color: rgba(255, 246, 233, 0.48); flex-shrink: 0; }
.pay-order-info span:last-child { color: rgba(255, 246, 233, 0.93); text-align: right; }
.pay-order-info .delivery-row span:last-child { max-width: 72%; font-size: 11px; line-height: 1.6; }
.pay-items-mini { display: flex; flex-direction: column; gap: 9px; padding: 16px 0 19px; max-height: 210px; overflow-y: auto; }
.pay-items-mini > div { display: flex; align-items: center; gap: 8px; font-size: 11px; }
.pay-items-mini img { width: 29px; height: 29px; flex-shrink: 0; border-radius: 7px; object-fit: cover; }
.pay-items-mini span:nth-child(2) { flex: 1; min-width: 0; color: rgba(255, 246, 233, 0.8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pay-items-mini small { color: rgba(255, 246, 233, 0.44); }
.pay-items-mini span:last-child { color: rgba(255, 246, 233, 0.9); font-family: var(--font-latin); flex-shrink: 0; }
.pay-submit { background: #fff6e9; color: var(--wine-dark); box-shadow: none; }
.pay-submit:hover:not(:disabled) { background: #fff; }
.pay-later { display: block; margin-top: 12px; color: rgba(255, 246, 233, 0.55); font-size: 11px; text-align: center; transition: color 0.2s ease; }
.pay-later:hover { color: #fff6e9; }
.refresh-state { display: block; margin: 11px auto 0; color: #f2c993; font-size: 11px; text-decoration: underline; text-underline-offset: 3px; }
.pay-state { display: flex; flex-direction: column; align-items: center; max-width: 640px; margin: 45px auto 0; padding: 48px 35px; text-align: center; }
.pay-state-icon { display: grid; place-items: center; width: 86px; height: 86px; margin-bottom: 20px; border-radius: 50%; background: var(--sage-soft); color: var(--sage); }
.pay-state h1 { margin-top: 10px; font-family: var(--font-serif); font-size: 34px; font-weight: 600; }
.pay-state p { max-width: 420px; margin: 11px 0 24px; color: var(--ink-soft); font-size: 14px; line-height: 1.9; }
.pay-loading-main { display: flex; flex-direction: column; gap: 12px; }
.pl-title { height: 100px; width: 70%; margin-bottom: 15px; }
.pl-line { height: 17px; }
.pl-line.short { width: 62%; }
.pl-countdown { height: 90px; margin: 16px 0 11px; border-radius: 18px; }
.pl-method { height: 76px; border-radius: 17px; }
.pl-aside { height: 530px; border-radius: 25px; }
@media (max-width: 920px) {
  .pay-grid { grid-template-columns: 1fr; gap: 22px; }
  .pay-summary { position: static; }
}
@media (max-width: 620px) {
  .pay-head { padding-top: 2px; padding-bottom: 19px; }
  .pay-head h1 { font-size: 38px; }
  .pay-head p { font-size: 13px; }
  .pay-countdown { padding: 15px 14px 19px; gap: 10px; }
  .countdown-icon { width: 37px; height: 37px; }
  .countdown-copy strong { font-size: 15px; }
  .countdown-copy b { font-size: 21px; }
  .countdown-copy p { font-size: 10px; }
  .pay-methods { margin-top: 24px; }
  .method-option { padding: 13px; gap: 10px; }
  .method-icon { width: 39px; height: 39px; border-radius: 12px; }
  .method-copy strong { font-size: 14px; }
  .method-copy > span { font-size: 10px; }
  .pay-summary { padding: 22px 18px 19px; border-radius: 21px; }
  .summary-amount strong { font-size: 37px; }
  .pay-state { padding: 35px 20px; }
  .pay-state h1 { font-size: 28px; }
}
</style>
