<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowRight,
  Bike,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  MapPin,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-vue-next'
import { cancelOrder, completeOrder, getUserOrders } from '@/api'
import type { DessertOrder, Fulfillment } from '@/types'
import { errorMessage, formatDate, formatDateTime, fulfillmentLabel, money, statusLabel, STATUS_META } from '@/utils/format'
import EmptyState from '@/components/EmptyState.vue'

const route = useRoute()
const router = useRouter()
const PAGE_SIZE = 6

const tabs = [
  { key: 'ALL', label: '全部' },
  { key: 'PENDING_PAYMENT', label: '待支付' },
  { key: 'ACTIVE', label: '进行中' },
  { key: 'COMPLETED', label: '已完成' },
  { key: 'AFTER_SALE', label: '退款 / 售后' },
  { key: 'CANCELLED', label: '已取消' },
]

const orders = ref<DessertOrder[]>([])
const total = ref(0)
const loading = ref(true)
const error = ref('')
const actingId = ref<number | null>(null)

const activeTab = computed(() => {
  const value = String(route.query.status || 'ALL').toUpperCase()
  return tabs.some((tab) => tab.key === value) ? value : 'ALL'
})
const page = computed(() => Math.max(1, Number(route.query.page) || 1))
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const tabLabel = computed(() => tabs.find((tab) => tab.key === activeTab.value)?.label || '全部')

watch(
  () => [activeTab.value, page.value],
  () => {
    void load()
  },
  { immediate: true },
)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await getUserOrders({
      status: activeTab.value === 'ALL' ? undefined : activeTab.value,
      page: page.value,
      size: PAGE_SIZE,
    })
    orders.value = data.records
    total.value = data.total
  } catch (e) {
    error.value = errorMessage(e)
    orders.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function setTab(key: string) {
  if (key === activeTab.value) return
  void router.push({ path: '/orders', query: key === 'ALL' ? {} : { status: key } })
}

function setPage(next: number) {
  const target = Math.min(totalPages.value, Math.max(1, next))
  const query: Record<string, string> = {}
  if (activeTab.value !== 'ALL') query.status = activeTab.value
  if (target > 1) query.page = String(target)
  void router.push({ path: '/orders', query })
}

function modeIcon(mode: Fulfillment) {
  if (mode === 'DINE_IN') return UtensilsCrossed
  if (mode === 'DELIVERY') return Bike
  return ShoppingBag
}

function pieces(order: DessertOrder): number {
  return (order.items || []).reduce((sum, item) => sum + item.quantity, 0)
}

function hintFor(order: DessertOrder): string {
  if (order.status === 'PENDING_PAYMENT') return '预约时段已暂时保留，请尽快完成支付'
  if (order.status === 'PAID') return '预约已确认，等待门店开始制作'
  if (order.status === 'PREPARING') return '甜点师正在准备这份甜蜜'
  if (order.status === 'READY') {
    if (order.fulfillment === 'DINE_IN') return '桌位已为你保留，请按时到店享用'
    if (order.fulfillment === 'DELIVERY') return '甜点已出发，请留意配送电话'
    return '甜点已备好，请按时到店取餐'
  }
  if (order.status === 'COMPLETED') {
    return order.reviewed === 1 ? '感谢你的认真分享，期待下次再见' : '已经完成啦，来写下这次品尝感受吧'
  }
  if (order.status === 'CANCELLED') return order.cancelReason || '预约已取消，期待下次相见'
  if (order.status === 'REFUNDING') return '退款申请已提交，门店正在审核'
  if (order.status === 'REFUNDED') return order.refundNote || '退款已处理完成'
  return ''
}

async function handleCancel(order: DessertOrder) {
  if (actingId.value !== null) return
  try {
    await ElMessageBox.confirm(
      '取消后会释放已为你保留的预约时段和甜点库存，确定要取消这次预约吗？',
      '取消预约',
      { confirmButtonText: '确认取消', cancelButtonText: '再想想', type: 'warning' },
    )
  } catch {
    return
  }
  actingId.value = order.id
  try {
    await cancelOrder(order.id)
    ElMessage.success('预约已取消，期待下次相见')
    await load()
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    actingId.value = null
  }
}

async function handleComplete(order: DessertOrder) {
  if (actingId.value !== null) return
  try {
    await ElMessageBox.confirm('确认已经拿到或享用完这份甜点了吗？确认后就可以写下评价啦。', '确认完成', {
      confirmButtonText: '确认完成',
      cancelButtonText: '还没有',
      type: 'info',
    })
  } catch {
    return
  }
  actingId.value = order.id
  try {
    await completeOrder(order.id)
    ElMessage.success('已确认完成，欢迎分享品尝感受')
    await load()
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    actingId.value = null
  }
}

function goDetail(order: DessertOrder, review = false) {
  void router.push({ path: `/orders/${order.id}`, query: review ? { review: '1' } : {} })
}
</script>

<template>
  <div class="orders-page page-shell">
    <div class="container">
      <header class="orders-head">
        <div>
          <div class="eyebrow">MY RESERVATIONS</div>
          <h1>我的预约</h1>
          <p>每一次认真吃过的甜，都值得被好好记住。</p>
        </div>
        <router-link to="/menu" class="btn btn-outline new-order-btn">再约一次甜 <ArrowRight :size="15" /></router-link>
      </header>

      <div class="order-tabs" role="tablist" aria-label="预约状态筛选">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="order-tab"
          :class="{ active: activeTab === tab.key }"
          :aria-selected="activeTab === tab.key"
          @click="setTab(tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="orders-meta">
        <p v-if="!loading">{{ tabLabel }} · 共 <strong>{{ total }}</strong> 笔甜蜜记录</p>
        <p v-else>正在翻找你的甜蜜记录…</p>
      </div>

      <div v-if="loading" class="orders-list">
        <div v-for="i in 3" :key="i" class="order-skeleton">
          <div class="skeleton os-head"></div>
          <div class="os-body">
            <div class="skeleton os-thumb"></div>
            <div class="os-lines">
              <div class="skeleton os-line"></div>
              <div class="skeleton os-line short"></div>
              <div class="skeleton os-line tiny"></div>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="error" class="order-error card">
        <div>
          <strong>预约簿暂时没有翻开</strong>
          <p>{{ error }}</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
      </div>

      <EmptyState
        v-else-if="orders.length === 0"
        :title="activeTab === 'ALL' ? '还没有甜蜜记录' : `还没有${tabLabel}的预约`"
        :desc="activeTab === 'ALL' ? '挑一份喜欢的甜点，预约一个刚好的时间，让今天多一点期待。' : '换个状态看看，或者去菜单里挑一份今天的甜。'"
        :icon="ClipboardList"
      >
        <template #action>
          <router-link to="/menu" class="btn btn-primary btn-lg">去逛甜点菜单 <ArrowRight :size="17" /></router-link>
        </template>
      </EmptyState>

      <div v-else class="orders-list">
        <article v-for="order in orders" :key="order.id" class="order-card">
          <div class="order-top">
            <div class="order-no-wrap">
              <span class="order-no">订单 {{ order.orderNo }}</span>
              <span class="order-date">{{ formatDateTime(order.createdAt) }} 下单</span>
            </div>
            <span class="status-pill" :class="STATUS_META[order.status].tone">{{ statusLabel(order) }}</span>
          </div>

          <div class="order-body">
            <div class="order-thumbs">
              <div v-for="item in (order.items || []).slice(0, 3)" :key="item.id" class="order-thumb">
                <img :src="item.image" :alt="item.productName" loading="lazy" />
              </div>
            </div>
            <div class="order-copy">
              <h3>
                {{ order.items?.[0]?.productName || '甜序预约' }}
                <span v-if="(order.items?.length || 0) > 1">等 {{ order.items?.length }} 款</span>
              </h3>
              <p class="order-items-line">
                <template v-for="(item, index) in order.items || []" :key="item.id">
                  {{ item.productName }} ×{{ item.quantity }}<template v-if="index < (order.items?.length || 0) - 1"> · </template>
                </template>
              </p>
              <div class="order-meta">
                <span><component :is="modeIcon(order.fulfillment)" :size="14" :stroke-width="1.6" /> {{ fulfillmentLabel(order.fulfillment) }}</span>
                <span><MapPin :size="14" :stroke-width="1.6" /> {{ order.storeName }}</span>
                <span><CalendarDays :size="14" :stroke-width="1.6" /> {{ formatDate(order.appointmentDate, true) }} · {{ order.slotLabel }}</span>
              </div>
            </div>
            <div class="order-total">
              <small>共 {{ pieces(order) }} 件</small>
              <strong>{{ money(order.payableAmount) }}</strong>
            </div>
          </div>

          <div class="order-bottom">
            <p class="order-hint"><span></span>{{ hintFor(order) }}</p>
            <div class="order-actions">
              <button
                v-if="order.status === 'PENDING_PAYMENT'"
                type="button"
                class="btn btn-ghost btn-sm"
                :disabled="actingId === order.id"
                @click="handleCancel(order)"
              >
                取消预约
              </button>
              <router-link
                v-if="order.status === 'PENDING_PAYMENT'"
                :to="`/pay/${order.id}`"
                class="btn btn-primary btn-sm"
              >
                去支付 <ArrowRight :size="14" />
              </router-link>
              <button
                v-else-if="order.status === 'READY'"
                type="button"
                class="btn btn-outline btn-sm"
                @click="goDetail(order)"
              >
                查看详情
              </button>
              <button
                v-if="order.status === 'READY'"
                type="button"
                class="btn btn-primary btn-sm"
                :disabled="actingId === order.id"
                @click="handleComplete(order)"
              >
                确认完成
              </button>
              <template v-if="order.status === 'COMPLETED'">
                <button type="button" class="btn btn-ghost btn-sm" @click="goDetail(order)">
                  {{ order.reviewed === 1 ? '查看详情' : '稍后再评' }}
                </button>
                <button
                  v-if="order.reviewed !== 1"
                  type="button"
                  class="btn btn-primary btn-sm"
                  @click="goDetail(order, true)"
                >
                  写评价 <ArrowRight :size="14" />
                </button>
              </template>
              <template v-if="!['PENDING_PAYMENT', 'READY', 'COMPLETED'].includes(order.status)">
                <button type="button" class="btn btn-outline btn-sm" @click="goDetail(order)">
                  查看详情 <ArrowRight :size="14" />
                </button>
              </template>
            </div>
          </div>
        </article>
      </div>

      <div v-if="!loading && !error && total > PAGE_SIZE" class="pager">
        <button type="button" :disabled="page <= 1" @click="setPage(page - 1)">
          <ChevronLeft :size="15" /> 上一页
        </button>
        <span>第 {{ page }} / {{ totalPages }} 页</span>
        <button type="button" :disabled="page >= totalPages" @click="setPage(page + 1)">
          下一页 <ChevronRight :size="15" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.orders-page { padding-top: 26px; }
.orders-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding: 8px 0 27px; }
.orders-head h1 { margin-top: 11px; font-family: var(--font-serif); font-size: clamp(42px, 5vw, 64px); font-weight: 600; line-height: 1.24; letter-spacing: -0.025em; }
.orders-head p { margin-top: 12px; color: var(--ink-soft); font-size: 14px; }
.new-order-btn { flex-shrink: 0; margin-bottom: 7px; }
.order-tabs { display: flex; gap: 7px; overflow-x: auto; padding-bottom: 6px; scrollbar-width: none; }
.order-tabs::-webkit-scrollbar { display: none; }
.order-tab { padding: 9px 19px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--ink-soft); font-size: 13px; white-space: nowrap; transition: all 0.2s ease; }
.order-tab:hover { border-color: rgba(124, 45, 62, 0.4); color: var(--wine); }
.order-tab.active { background: var(--wine); border-color: var(--wine); color: #fff8ec; font-weight: 600; box-shadow: 0 10px 20px rgba(124, 45, 62, 0.16); }
.orders-meta { display: flex; justify-content: space-between; margin: 23px 0 14px; color: var(--ink-soft); font-size: 12px; }
.orders-meta strong { color: var(--wine); font-family: var(--font-latin); font-size: 16px; }
.orders-list { display: flex; flex-direction: column; gap: 15px; }
.order-card { padding: 18px 22px 16px; border-radius: 22px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); transition: box-shadow 0.25s ease, border-color 0.25s ease; }
.order-card:hover { box-shadow: 0 16px 38px rgba(70, 38, 25, 0.09); border-color: rgba(124, 45, 62, 0.18); }
.order-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 13px; border-bottom: 1px solid var(--line); }
.order-no-wrap { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 10px; }
.order-no { color: var(--ink); font-family: var(--font-latin); font-size: 12px; font-weight: 700; letter-spacing: 0.03em; }
.order-date { color: var(--ink-mute); font-size: 11px; }
.order-body { display: flex; align-items: center; gap: 17px; padding: 16px 0; }
.order-thumbs { display: flex; gap: 6px; flex-shrink: 0; }
.order-thumb { width: 80px; height: 80px; border-radius: 14px; overflow: hidden; background: var(--surface-warm); }
.order-thumb:nth-child(n + 4) { display: none; }
.order-thumb img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
.order-card:hover .order-thumb img { transform: scale(1.05); }
.order-copy { flex: 1; min-width: 0; }
.order-copy h3 { font-family: var(--font-serif); font-size: 21px; font-weight: 600; line-height: 1.45; }
.order-copy h3 span { margin-left: 4px; color: var(--ink-mute); font-family: var(--font-sans); font-size: 12px; font-weight: 400; }
.order-items-line { margin-top: 3px; color: var(--ink-soft); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.order-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 15px; margin-top: 9px; color: var(--ink-soft); font-size: 11px; }
.order-meta span { display: inline-flex; align-items: center; gap: 4px; }
.order-meta svg { color: var(--gold); }
.order-total { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex-shrink: 0; }
.order-total small { color: var(--ink-mute); font-size: 10px; }
.order-total strong { color: var(--ink); font-family: var(--font-latin); font-size: 23px; font-weight: 700; letter-spacing: -0.02em; }
.order-bottom { display: flex; align-items: center; justify-content: space-between; gap: 15px; padding-top: 12px; border-top: 1px solid var(--line); }
.order-hint { display: flex; align-items: flex-start; gap: 7px; color: var(--ink-soft); font-size: 11px; line-height: 1.6; }
.order-hint > span { width: 4px; height: 4px; flex-shrink: 0; margin-top: 5px; border-radius: 50%; background: var(--gold); }
.order-actions { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 6px; flex-shrink: 0; }
.order-actions .btn { min-height: 34px; padding: 0 14px; font-size: 12px; }
.order-actions .btn-ghost { padding: 0 9px; }
.order-error { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 25px 27px; flex-wrap: wrap; }
.order-error strong { font-family: var(--font-serif); font-size: 21px; font-weight: 600; }
.order-error p { margin-top: 4px; color: var(--ink-soft); font-size: 13px; }
.order-skeleton { padding: 18px 22px; border-radius: 22px; border: 1px solid var(--line); background: var(--surface); }
.os-head { height: 25px; width: 40%; margin-bottom: 15px; }
.os-body { display: flex; gap: 15px; align-items: center; }
.os-thumb { width: 80px; height: 80px; flex-shrink: 0; }
.os-lines { flex: 1; display: flex; flex-direction: column; gap: 9px; }
.os-line { height: 19px; width: 55%; }
.os-line.short { height: 13px; width: 75%; }
.os-line.tiny { height: 12px; width: 45%; }
@media (max-width: 800px) {
  .orders-head { align-items: flex-start; flex-direction: column; gap: 15px; padding-bottom: 20px; }
  .new-order-btn { margin-bottom: 0; }
  .order-tab { padding: 8px 15px; font-size: 12px; }
  .order-meta { gap: 5px 10px; font-size: 10px; }
  .order-total strong { font-size: 20px; }
}
@media (max-width: 640px) {
  .orders-page { padding-top: 18px; }
  .orders-head h1 { font-size: 39px; }
  .orders-head p { margin-top: 9px; font-size: 13px; }
  .orders-meta { margin-top: 17px; }
  .order-tabs { margin-right: -20px; padding-right: 20px; }
  .order-card { padding: 14px 14px 13px; border-radius: 19px; }
  .order-no { font-size: 11px; }
  .order-date { font-size: 10px; }
  .order-body { gap: 10px; flex-wrap: wrap; padding: 12px 0; }
  .order-thumb { width: 61px; height: 61px; border-radius: 11px; }
  .order-copy h3 { font-size: 18px; }
  .order-items-line { font-size: 11px; }
  .order-total { position: absolute; display: none; }
  .order-meta { font-size: 10px; margin-top: 7px; }
  .order-bottom { align-items: flex-start; flex-direction: column; gap: 11px; padding-top: 11px; }
  .order-hint { font-size: 10px; }
  .order-actions { width: 100%; justify-content: flex-end; }
  .order-actions .btn { min-height: 34px; }
  .order-skeleton { padding: 14px; border-radius: 19px; }
  .os-thumb { width: 61px; height: 61px; }
}
</style>
