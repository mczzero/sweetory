<script setup lang="ts">
import { computed } from 'vue'
import type { OrderStatus, StatusMetric } from '@/types'
import { STATUS_META } from '@/utils/format'

const props = defineProps<{ data: StatusMetric[] }>()
const RADIUS = 51
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const labels: Record<string, string> = {
  PENDING_PAYMENT: '待支付',
  PAID: '待制作',
  PREPARING: '制作中',
  READY: '待取餐 / 享用',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  REFUNDING: '退款审核',
  REFUNDED: '已退款',
}
const colors: Record<string, string> = {
  PENDING_PAYMENT: '#d2a35f',
  PAID: '#9b4052',
  PREPARING: '#cc8a8a',
  READY: '#7d9271',
  COMPLETED: '#4d5c4a',
  CANCELLED: '#bfb3aa',
  REFUNDING: '#d6aa6e',
  REFUNDED: '#8d7d76',
}

const total = computed(() => props.data.reduce((sum, item) => sum + Number(item.count || 0), 0))
const segments = computed(() => {
  let offset = 0
  return [...props.data]
    .sort((a, b) => b.count - a.count)
    .filter((item) => item.count > 0)
    .map((item) => {
      const length = total.value ? (item.count / total.value) * CIRCUMFERENCE : 0
      const segment = {
        ...item,
        label: labels[item.name] || item.name,
        color: colors[item.name] || '#b0a095',
        dash: `${length} ${CIRCUMFERENCE - length}`,
        offset: -offset,
        percent: total.value ? Math.round((item.count / total.value) * 100) : 0,
      }
      offset += length
      return segment
    })
})

defineExpose({ STATUS_META })
</script>

<template>
  <div class="donut-wrap">
    <div class="donut-visual">
      <svg viewBox="0 0 140 140" width="154" height="154" role="img" aria-label="订单状态分布环形图">
        <circle cx="70" cy="70" :r="RADIUS" fill="none" stroke="#efe7dc" stroke-width="15" />
        <circle
          v-for="segment in segments"
          :key="segment.name"
          cx="70"
          cy="70"
          :r="RADIUS"
          fill="none"
          :stroke="segment.color"
          stroke-width="15"
          :stroke-dasharray="segment.dash"
          :stroke-dashoffset="segment.offset"
          stroke-linecap="butt"
          transform="rotate(-90 70 70)"
        />
      </svg>
      <div class="donut-center"><strong>{{ total }}</strong><span>总订单</span></div>
    </div>
    <ul class="donut-legend">
      <li v-for="segment in segments" :key="segment.name">
        <i :style="{ background: segment.color }"></i>
        <span>{{ segment.label }}</span>
        <strong>{{ segment.count }}</strong>
        <small>{{ segment.percent }}%</small>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.donut-wrap { display: flex; align-items: center; gap: 22px; }
.donut-visual { position: relative; width: 154px; height: 154px; flex-shrink: 0; }
.donut-visual svg { display: block; overflow: visible; }
.donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; pointer-events: none; }
.donut-center strong { color: var(--ink); font-family: var(--font-latin); font-size: 30px; font-weight: 700; line-height: 1.1; }
.donut-center span { color: var(--ink-mute); font-size: 10px; }
.donut-legend { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 9px; }
.donut-legend li { display: flex; align-items: center; gap: 6px; color: var(--ink-soft); font-size: 11px; line-height: 1.4; }
.donut-legend i { width: 7px; height: 7px; flex-shrink: 0; border-radius: 50%; }
.donut-legend span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.donut-legend strong { color: var(--ink); font-family: var(--font-latin); font-size: 12px; flex-shrink: 0; }
.donut-legend small { width: 30px; text-align: right; color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; flex-shrink: 0; }
@media (max-width: 440px) {
  .donut-wrap { gap: 13px; }
  .donut-visual, .donut-visual svg { width: 132px; height: 132px; }
  .donut-center strong { font-size: 26px; }
  .donut-legend { gap: 7px; }
  .donut-legend li { font-size: 10px; }
}
</style>
