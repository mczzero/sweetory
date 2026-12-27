<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowRight, BellRing, ClipboardList, RefreshCw, TrendingUp, Wallet } from 'lucide-vue-next'
import { adminDashboard } from '@/api'
import type { DashboardData, DessertOrder } from '@/types'
import {
  errorMessage,
  formatDateTime,
  fulfillmentLabel,
  money,
  moneyFixed,
  statusLabel,
  STATUS_META,
} from '@/utils/format'
import RevenueChart from '@/components/RevenueChart.vue'
import StatusDonut from '@/components/StatusDonut.vue'

const data = ref<DashboardData | null>(null)
const loading = ref(true)
const error = ref('')
const updatedAt = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await adminDashboard()
    const now = new Date()
    updatedAt.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

onMounted(load)

const cards = computed(() => {
  const stats = data.value?.stats
  if (!stats) return []
  return [
    {
      label: '累计实收',
      value: moneyFixed(stats.totalRevenue),
      note: '已支付且未退款的订单',
      badge: `今日 +${moneyFixed(stats.todayRevenue)}`,
      tone: 'wine',
      icon: Wallet,
    },
    {
      label: '今日实收',
      value: moneyFixed(stats.todayRevenue),
      note: `共 ${stats.todayOrders} 笔订单今日下单`,
      badge: '实时',
      tone: 'gold',
      icon: TrendingUp,
    },
    {
      label: '订单总数',
      value: String(stats.totalOrders),
      note: `已完成 ${stats.completedOrders} 笔 · 今日预约 ${stats.todayAppointments} 笔`,
      badge: `今日 +${stats.todayOrders}`,
      tone: 'sage',
      icon: ClipboardList,
    },
    {
      label: '待处理',
      value: String(stats.activeOrders + stats.pendingPayment + stats.refunding),
      note: `进行中 ${stats.activeOrders} · 待支付 ${stats.pendingPayment} · 退款待审 ${stats.refunding}`,
      badge: stats.refunding > 0 ? `${stats.refunding} 笔退款待审` : '暂无积压',
      tone: 'berry',
      icon: BellRing,
    },
  ]
})

const topMax = computed(() => Math.max(1, ...(data.value?.topDesserts || []).map((item) => item.count)))
const storeMax = computed(() => Math.max(1, ...(data.value?.storeDistribution || []).map((item) => Number(item.amount))))

function topWidth(count: number): string {
  return `${Math.max(7, (count / topMax.value) * 100)}%`
}

function storeWidth(amount: number): string {
  return `${Math.max(7, (Number(amount) / storeMax.value) * 100)}%`
}

function rowToDetail(order: DessertOrder) {
  return `/admin/orders/${order.id}`
}
</script>

<template>
  <div class="admin-dashboard">
    <div class="admin-page-head">
      <div>
        <h1>经营概览</h1>
        <p>
          今日已预约 {{ data?.stats.todayAppointments ?? '—' }} 笔，最新订单与预约时段实时同步。
          <span v-if="updatedAt"> · 数据更新于 {{ updatedAt }}</span>
        </p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-outline btn-sm" :disabled="loading" @click="load">
          <RefreshCw :size="14" :class="{ spin: loading }" /> 刷新数据
        </button>
        <router-link to="/admin/orders" class="btn btn-primary btn-sm">查看全部订单 <ArrowRight :size="14" /></router-link>
      </div>
    </div>

    <div v-if="error && !data" class="admin-error-box">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
    </div>

    <div v-if="loading && !data" class="dash-loading">
      <div class="stat-grid">
        <div v-for="i in 4" :key="i" class="skeleton stat-skeleton"></div>
      </div>
      <div class="dash-chart-grid">
        <div class="skeleton chart-skeleton"></div>
        <div class="skeleton chart-skeleton"></div>
      </div>
      <div class="skeleton table-skeleton"></div>
    </div>

    <template v-else-if="data">
      <div class="stat-grid">
        <div v-for="card in cards" :key="card.label" class="stat-card" :class="`tone-${card.tone}`">
          <div class="stat-card-top">
            <span class="stat-icon"><component :is="card.icon" :size="19" :stroke-width="1.6" /></span>
            <span class="stat-badge">{{ card.badge }}</span>
          </div>
          <span class="stat-label">{{ card.label }}</span>
          <strong class="stat-value">{{ card.value }}</strong>
          <p class="stat-note">{{ card.note }}</p>
        </div>
      </div>

      <div class="dash-chart-grid">
        <section class="admin-card revenue-card">
          <div class="admin-card-head">
            <div>
              <h2 class="admin-card-title">近 14 天实收趋势</h2>
              <p class="admin-card-sub">按支付时间统计 · 不含已退款订单</p>
            </div>
            <span class="admin-chip gold">日维度</span>
          </div>
          <RevenueChart :data="data.revenueTrend" />
        </section>
        <section class="admin-card status-card">
          <div class="admin-card-head">
            <div>
              <h2 class="admin-card-title">订单状态分布</h2>
              <p class="admin-card-sub">全部订单的当前状态</p>
            </div>
          </div>
          <StatusDonut :data="data.statusDistribution" />
        </section>
      </div>

      <div class="dash-bottom-grid">
        <section class="admin-card rank-card">
          <div class="admin-card-head">
            <div>
              <h2 class="admin-card-title">热销甜点 TOP 5</h2>
              <p class="admin-card-sub">按有效订单售出份数排序</p>
            </div>
            <router-link to="/admin/desserts" class="admin-card-link">管理菜单 <ArrowRight :size="12" /></router-link>
          </div>
          <div v-if="data.topDesserts.length" class="rank-list">
            <div v-for="(item, index) in data.topDesserts" :key="item.name" class="rank-item">
              <span class="rank-no" :class="{ top: index < 3 }">0{{ index + 1 }}</span>
              <div class="rank-copy">
                <div class="rank-name-line"><strong>{{ item.name }}</strong><span>售出 {{ item.count }} 份</span></div>
                <div class="rank-bar"><i :style="{ width: topWidth(item.count) }"></i></div>
              </div>
              <span class="rank-amount">{{ money(item.amount) }}</span>
            </div>
          </div>
          <p v-else class="admin-empty">还没有有效订单数据。</p>
        </section>

        <section class="admin-card store-card">
          <div class="admin-card-head">
            <div>
              <h2 class="admin-card-title">门店实收</h2>
              <p class="admin-card-sub">三家小店的有效订单贡献</p>
            </div>
          </div>
          <div class="store-list">
            <div v-for="(item, index) in data.storeDistribution" :key="item.name" class="store-row">
              <div class="store-row-head">
                <span><i>0{{ index + 1 }}</i><strong>{{ item.name }}</strong></span>
                <b>{{ moneyFixed(item.amount) }}</b>
              </div>
              <div class="store-bar"><i :style="{ width: storeWidth(item.amount) }"></i></div>
              <small>{{ item.count }} 笔有效订单</small>
            </div>
          </div>
          <div class="fulfillment-strip">
            <span v-for="item in data.fulfillmentDistribution" :key="item.name" class="admin-chip">
              {{ fulfillmentLabel(item.name) }} · {{ item.count }} 笔
            </span>
          </div>
        </section>
      </div>

      <section class="admin-card recent-card">
        <div class="admin-card-head">
          <div>
            <h2 class="admin-card-title">最新订单</h2>
            <p class="admin-card-sub">最近创建的 6 笔订单</p>
          </div>
          <router-link to="/admin/orders" class="admin-card-link">查看全部 <ArrowRight :size="12" /></router-link>
        </div>
        <div class="recent-table-wrap">
          <table class="recent-table">
            <thead>
              <tr><th>订单 / 顾客</th><th>甜点</th><th>取餐方式</th><th>预约时间</th><th>实付</th><th>状态</th><th></th></tr>
            </thead>
            <tbody>
              <tr v-for="order in data.recentOrders" :key="order.id">
                <td>
                  <router-link :to="rowToDetail(order)" class="recent-order-no">{{ order.orderNo }}</router-link>
                  <small>{{ order.userName }} · {{ formatDateTime(order.createdAt) }}</small>
                </td>
                <td><span class="recent-items">{{ order.items?.[0]?.productName || '—' }}<small v-if="(order.items?.length || 0) > 1"> 等 {{ order.items?.length }} 款</small></span></td>
                <td><span class="admin-chip">{{ fulfillmentLabel(order.fulfillment) }}</span></td>
                <td><span class="recent-date">{{ order.appointmentDate?.slice(5) }} · {{ order.slotLabel }}</span></td>
                <td><span class="admin-money">{{ money(order.payableAmount) }}</span></td>
                <td><span class="status-pill" :class="STATUS_META[order.status].tone">{{ statusLabel(order) }}</span></td>
                <td><router-link :to="rowToDetail(order)" class="recent-view">查看 <ArrowRight :size="12" /></router-link></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.dash-loading { display: flex; flex-direction: column; gap: 17px; }
.stat-skeleton { height: 151px; }
.dash-chart-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.9fr); gap: 17px; }
.chart-skeleton { height: 315px; }
.table-skeleton { height: 290px; }
.stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 15px; margin-bottom: 17px; }
.stat-card { padding: 18px 19px 17px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); min-width: 0; }
.stat-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 15px; }
.stat-icon { display: grid; place-items: center; width: 36px; height: 36px; flex-shrink: 0; border-radius: 11px; }
.stat-badge { padding: 3px 8px; border-radius: 999px; font-size: 9px; line-height: 1.5; white-space: nowrap; }
.tone-wine .stat-icon { background: var(--wine-soft); color: var(--wine); }
.tone-wine .stat-badge { background: var(--wine-soft); color: var(--wine); }
.tone-gold .stat-icon { background: var(--gold-soft); color: #956930; }
.tone-gold .stat-badge { background: var(--gold-soft); color: #89602d; }
.tone-sage .stat-icon { background: var(--sage-soft); color: #566a4e; }
.tone-sage .stat-badge { background: var(--sage-soft); color: #566a4e; }
.tone-berry .stat-icon { background: #f9e3e5; color: #a13d50; }
.tone-berry .stat-badge { background: #f9e3e5; color: #97384b; }
.stat-label { display: block; color: var(--ink-soft); font-size: 11px; }
.stat-value { display: block; margin-top: 3px; color: var(--ink); font-family: var(--font-latin); font-size: clamp(25px, 2.35vw, 34px); font-weight: 700; line-height: 1.25; letter-spacing: -0.025em; white-space: nowrap; }
.stat-note { margin-top: 7px; color: var(--ink-mute); font-size: 10px; line-height: 1.6; min-height: 16px; }
.dash-chart-grid { margin-bottom: 17px; }
.revenue-card, .status-card { min-width: 0; }
.status-card :deep(.donut-wrap) { padding-top: 7px; }
.dash-bottom-grid { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr); gap: 17px; margin-bottom: 17px; }
.rank-list { display: flex; flex-direction: column; gap: 15px; }
.rank-item { display: flex; align-items: center; gap: 11px; }
.rank-no { display: grid; place-items: center; width: 26px; height: 26px; flex-shrink: 0; border-radius: 50%; background: var(--surface-soft); color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; font-weight: 700; }
.rank-no.top { background: var(--gold-soft); color: #8d622f; }
.rank-copy { flex: 1; min-width: 0; }
.rank-name-line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 5px; }
.rank-name-line strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-serif); font-size: 15px; font-weight: 600; }
.rank-name-line span { color: var(--ink-mute); font-size: 10px; flex-shrink: 0; }
.rank-bar { height: 5px; overflow: hidden; border-radius: 999px; background: #f0e8de; }
.rank-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #d6b17b, #be945c); }
.rank-item:first-child .rank-bar i { background: linear-gradient(90deg, #b85f6e, #8d3b4d); }
.rank-amount { width: 53px; flex-shrink: 0; text-align: right; color: var(--ink); font-family: var(--font-latin); font-size: 12px; font-weight: 700; }
.store-list { display: flex; flex-direction: column; gap: 17px; }
.store-row-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.store-row-head span { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.store-row-head i { color: var(--gold); font-family: var(--font-latin); font-size: 10px; font-style: normal; font-weight: 700; }
.store-row-head strong { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-family: var(--font-serif); font-size: 15px; font-weight: 600; }
.store-row-head b { color: var(--ink); font-family: var(--font-latin); font-size: 13px; font-weight: 700; white-space: nowrap; }
.store-bar { height: 6px; margin-top: 7px; overflow: hidden; border-radius: 999px; background: #f0e8de; }
.store-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #ab4e5f, #7c2d3e); }
.store-row small { display: block; margin-top: 5px; color: var(--ink-mute); font-size: 10px; }
.fulfillment-strip { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 19px; padding-top: 14px; border-top: 1px solid var(--line); }
.recent-card { padding-bottom: 8px; }
.recent-table-wrap { overflow-x: auto; margin: 0 -2px; }
.recent-table { width: 100%; min-width: 800px; border-collapse: collapse; }
.recent-table th { padding: 10px 8px; text-align: left; color: var(--ink-mute); font-size: 10px; font-weight: 600; white-space: nowrap; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--surface-soft); }
.recent-table th:first-child, .recent-table td:first-child { padding-left: 12px; }
.recent-table th:last-child, .recent-table td:last-child { padding-right: 12px; text-align: right; }
.recent-table td { padding: 12px 8px; border-bottom: 1px solid var(--line); font-size: 11px; vertical-align: middle; white-space: nowrap; }
.recent-table tr:last-child td { border-bottom: 0; }
.recent-table tbody tr { transition: background 0.2s ease; }
.recent-table tbody tr:hover { background: var(--surface-soft); }
.recent-order-no { display: inline-block; color: var(--ink); font-family: var(--font-latin); font-size: 11px; font-weight: 700; }
.recent-order-no:hover { color: var(--wine); }
.recent-table td small { display: block; margin-top: 2px; color: var(--ink-mute); font-size: 10px; }
.recent-items { font-family: var(--font-serif); font-size: 14px; font-weight: 600; }
.recent-items small { display: inline !important; margin-left: 4px; font-family: var(--font-sans); font-weight: 400; }
.recent-date { color: var(--ink-soft); font-family: var(--font-latin); font-size: 11px; }
.recent-view { display: inline-flex; align-items: center; gap: 3px; color: var(--wine); font-size: 11px; font-weight: 600; }
.recent-view:hover { gap: 6px; }
@media (max-width: 1180px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stat-value { font-size: 32px; }
}
@media (max-width: 920px) {
  .dash-chart-grid, .dash-bottom-grid { grid-template-columns: 1fr; }
  .status-card :deep(.donut-wrap) { justify-content: flex-start; }
}
@media (max-width: 680px) {
  .stat-grid { gap: 10px; margin-bottom: 12px; }
  .stat-card { padding: 13px 12px 12px; border-radius: 15px; }
  .stat-card-top { margin-bottom: 11px; }
  .stat-icon { width: 31px; height: 31px; border-radius: 9px; }
  .stat-badge { padding: 2px 6px; font-size: 8px; }
  .stat-label { font-size: 10px; }
  .stat-value { font-size: 25px; }
  .stat-note { font-size: 9px; }
  .dash-chart-grid, .dash-bottom-grid { gap: 12px; margin-bottom: 12px; }
  .admin-card-sub { font-size: 10px; }
  .recent-card { padding-bottom: 5px; }
}
</style>
