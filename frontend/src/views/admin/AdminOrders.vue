<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, RefreshCw, Search } from 'lucide-vue-next'
import { adminOrders } from '@/api'
import type { DessertOrder, Fulfillment, OrderStatus } from '@/types'
import {
  errorMessage,
  formatDate,
  formatDateTime,
  fulfillmentLabel,
  money,
  statusLabel,
  STATUS_META,
} from '@/utils/format'

const router = useRouter()
const orders = ref<DessertOrder[]>([])
const total = ref(0)
const page = ref(1)
const size = 10
const loading = ref(true)
const error = ref('')
const filters = reactive({ keyword: '', status: '', fulfillment: '' })

const statusOptions: OrderStatus[] = ['PENDING_PAYMENT', 'PAID', 'PREPARING', 'READY', 'COMPLETED', 'REFUNDING', 'REFUNDED', 'CANCELLED']
const fulfillments: Fulfillment[] = ['PICKUP', 'DINE_IN', 'DELIVERY']

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await adminOrders({
      keyword: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      fulfillment: filters.fulfillment || undefined,
      page: page.value,
      size,
    })
    orders.value = data.records
    total.value = data.total
  } catch (e) {
    error.value = errorMessage(e)
    orders.value = []
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  void load()
}

function reset() {
  filters.keyword = ''
  filters.status = ''
  filters.fulfillment = ''
  page.value = 1
  void load()
}

function changePage(next: number) {
  page.value = next
  void load()
}

function pieces(order: DessertOrder) {
  return (order.items || []).reduce((sum, item) => sum + item.quantity, 0)
}

function goDetail(order: DessertOrder) {
  void router.push(`/admin/orders/${order.id}`)
}

onMounted(load)
</script>

<template>
  <div class="admin-orders">
    <div class="admin-page-head">
      <div>
        <h1>订单管理</h1>
        <p>查看全部预约订单，按状态推进制作进度，并处理退款申请。</p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-outline btn-sm" :disabled="loading" @click="load">
          <RefreshCw :size="14" :class="{ spin: loading }" /> 刷新
        </button>
      </div>
    </div>

    <div class="admin-filter-bar">
      <el-input
        v-model="filters.keyword"
        class="grow"
        clearable
        placeholder="搜索订单号、顾客、门店或手机号"
        aria-label="搜索订单"
        @keyup.enter="search"
        @clear="search"
      >
        <template #prefix><Search :size="15" /></template>
      </el-input>
      <el-select v-model="filters.status" clearable placeholder="全部状态" style="width: 148px" aria-label="订单状态" @change="search">
        <el-option v-for="status in statusOptions" :key="status" :label="STATUS_META[status].label" :value="status" />
      </el-select>
      <el-select v-model="filters.fulfillment" clearable placeholder="全部取餐方式" style="width: 150px" aria-label="取餐方式" @change="search">
        <el-option v-for="mode in fulfillments" :key="mode" :label="fulfillmentLabel(mode)" :value="mode" />
      </el-select>
      <el-button type="primary" @click="search"><Search :size="14" style="margin-right: 4px" /> 查询</el-button>
      <el-button @click="reset">重置</el-button>
    </div>

    <div v-if="error" class="admin-error-box">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
    </div>

    <section class="admin-table-card">
      <div class="admin-table-toolbar">
        <strong>全部订单</strong>
        <span>共 {{ total }} 笔 · 按创建时间倒序</span>
      </div>

      <div v-if="loading" class="orders-loading">
        <div v-for="i in 6" :key="i" class="skeleton orders-row-skeleton"></div>
      </div>

      <div v-else-if="orders.length === 0" class="admin-empty">
        <strong>没有找到符合条件的订单</strong>
        换一个关键词或清空筛选条件再试试。
      </div>

      <div v-else class="admin-table-wrap">
        <el-table :data="orders" style="width: 100%">
          <el-table-column label="订单 / 顾客" min-width="205">
            <template #default="{ row }">
              <router-link :to="`/admin/orders/${row.id}`" class="order-link">{{ row.orderNo }}</router-link>
              <span class="admin-sub">{{ row.userName }} · {{ formatDateTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="甜点内容" min-width="190">
            <template #default="{ row }">
              <span class="cell-strong">{{ row.items?.[0]?.productName || '—' }}<small v-if="(row.items?.length || 0) > 1"> 等 {{ row.items?.length }} 款</small></span>
              <span class="admin-sub">{{ pieces(row) }} 件 · {{ fulfillmentLabel(row.fulfillment) }}<template v-if="row.fulfillment === 'DINE_IN'"> · {{ row.partySize }} 位</template></span>
            </template>
          </el-table-column>
          <el-table-column label="预约时段" min-width="185">
            <template #default="{ row }">
              <span class="cell-strong normal">{{ row.storeName }}</span>
              <span class="admin-sub">{{ formatDate(row.appointmentDate) }} · {{ row.slotLabel }}</span>
            </template>
          </el-table-column>
          <el-table-column label="实付金额" width="105">
            <template #default="{ row }"><span class="admin-money">{{ money(row.payableAmount) }}</span></template>
          </el-table-column>
          <el-table-column label="状态" width="145">
            <template #default="{ row }">
              <span class="status-pill" :class="STATUS_META[row.status as OrderStatus].tone">{{ statusLabel(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="94" fixed="right" align="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="goDetail(row)">查看 <ArrowRight :size="12" style="margin-left: 2px" /></el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div v-if="!loading && total > 0" class="admin-pager">
        <el-pagination
          :current-page="page"
          :page-size="size"
          :total="total"
          layout="total, prev, pager, next"
          background
          @current-change="changePage"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.order-link { display: inline-block; color: var(--ink); font-family: var(--font-latin); font-size: 12px; font-weight: 700; letter-spacing: 0.01em; }
.order-link:hover { color: var(--wine); }
.cell-strong { display: block; color: var(--ink); font-family: var(--font-serif); font-size: 15px; font-weight: 600; line-height: 1.5; }
.cell-strong.normal { font-family: var(--font-sans); font-size: 12px; font-weight: 600; }
.cell-strong small { color: var(--ink-mute); font-family: var(--font-sans); font-size: 10px; font-weight: 400; }
.orders-loading { display: flex; flex-direction: column; gap: 0; }
.orders-row-skeleton { height: 62px; border-radius: 0; border-bottom: 1px solid var(--line); }
.orders-row-skeleton:last-child { border-bottom: 0; }
@media (max-width: 680px) {
  .admin-filter-bar :deep(.el-select), .admin-filter-bar :deep(.el-input) { width: 100% !important; flex: 1 1 100%; }
  .admin-filter-bar :deep(.el-button) { flex: 1; }
}
</style>
