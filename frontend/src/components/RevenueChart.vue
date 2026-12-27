<script setup lang="ts">
import { computed } from 'vue'
import type { DailyMetric } from '@/types'
import { moneyFixed } from '@/utils/format'

const props = defineProps<{ data: DailyMetric[] }>()

const maxAmount = computed(() => Math.max(100, ...props.data.map((item) => Number(item.amount) || 0)))
const periodTotal = computed(() => props.data.reduce((sum, item) => sum + Number(item.amount || 0), 0))
const periodOrders = computed(() => props.data.reduce((sum, item) => sum + Number(item.orderCount || 0), 0))

function shortDay(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${m}/${d}`
}

function fullDay(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${m}月${d}日`
}

function heightOf(amount: number): string {
  if (!amount) return '0%'
  return `${Math.max(4, (amount / maxAmount.value) * 100)}%`
}
</script>

<template>
  <div class="revenue-chart">
    <div class="chart-summary">
      <div><span>近 14 天实收</span><strong>{{ moneyFixed(periodTotal) }}</strong></div>
      <div class="chart-summary-side"><span>成交订单</span><strong>{{ periodOrders }} <small>笔</small></strong></div>
    </div>
    <div class="chart-body">
      <div class="chart-grid" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="bar-row" role="img" aria-label="近 14 天每日实收柱状图">
        <div
          v-for="(item, index) in data"
          :key="item.metricDay"
          class="bar-col"
          :class="{ today: index === data.length - 1 }"
          :data-tip="`${fullDay(item.metricDay)} · ${moneyFixed(item.amount)} · ${item.orderCount} 单`"
        >
          <div class="bar-track">
            <span class="bar" :style="{ height: heightOf(Number(item.amount)) }"></span>
          </div>
          <small class="bar-label" :class="{ hide: !(index % 2 === 0 || index === data.length - 1) }">
            {{ index === data.length - 1 ? '今天' : shortDay(item.metricDay) }}
          </small>
        </div>
      </div>
    </div>
    <p class="chart-foot">今日与昨日数据随订单支付实时更新，退款完成后不计入实收。</p>
  </div>
</template>

<style scoped>
.revenue-chart { width: 100%; }
.chart-summary { display: flex; align-items: flex-end; justify-content: space-between; gap: 15px; margin-bottom: 14px; }
.chart-summary > div { display: flex; flex-direction: column; gap: 2px; }
.chart-summary span { color: var(--ink-mute); font-size: 10px; }
.chart-summary strong { color: var(--ink); font-family: var(--font-latin); font-size: 28px; font-weight: 700; line-height: 1.2; letter-spacing: -0.02em; }
.chart-summary-side { align-items: flex-end; }
.chart-summary-side strong { font-size: 19px; }
.chart-summary-side small { color: var(--ink-mute); font-family: var(--font-sans); font-size: 10px; font-weight: 400; }
.chart-body { position: relative; padding-top: 1px; }
.chart-grid { position: absolute; left: 0; right: 0; top: 0; height: 196px; display: flex; flex-direction: column; justify-content: space-between; pointer-events: none; }
.chart-grid i { height: 1px; background: var(--line); }
.bar-row { position: relative; display: flex; align-items: stretch; gap: clamp(4px, 1.2vw, 12px); height: 219px; }
.bar-col { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; height: 100%; }
.bar-track { flex: 1; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
.bar { display: block; width: min(26px, 72%); min-height: 2px; border-radius: 7px 7px 3px 3px; background: linear-gradient(180deg, #d6b17b 0%, #bd995f 100%); opacity: 0.9; transition: opacity 0.2s ease, transform 0.2s ease, filter 0.2s ease; transform-origin: bottom; }
.bar-col:hover .bar { opacity: 1; transform: scaleX(1.12); filter: brightness(1.05); }
.bar-col.today .bar { background: linear-gradient(180deg, #a54a5a 0%, #7c2d3e 100%); opacity: 1; box-shadow: 0 5px 13px rgba(124, 45, 62, 0.22); }
.bar-label { height: 22px; padding-top: 7px; color: var(--ink-mute); font-family: var(--font-latin); font-size: 9px; line-height: 1.2; white-space: nowrap; }
.bar-col.today .bar-label { color: var(--wine); font-family: var(--font-sans); font-weight: 700; font-size: 10px; }
.bar-label.hide { visibility: hidden; }
.bar-col::after { content: attr(data-tip); position: absolute; top: -9px; left: 50%; z-index: 5; padding: 6px 9px; border-radius: 8px; background: var(--ink); color: #fff7ea; font-family: var(--font-sans); font-size: 10px; line-height: 1.4; white-space: nowrap; pointer-events: none; opacity: 0; transform: translate(-50%, -8px); transition: opacity 0.16s ease, transform 0.16s ease; box-shadow: 0 8px 18px rgba(42, 27, 26, 0.19); }
.bar-col:hover::after { opacity: 1; transform: translate(-50%, 0); }
.bar-col:first-child::after { left: 0; transform: translate(0, -8px); }
.bar-col:first-child:hover::after { transform: translate(0, 0); }
.bar-col:last-child::after { left: auto; right: 0; transform: translate(0, -8px); }
.bar-col:last-child:hover::after { transform: translate(0, 0); }
.chart-foot { margin-top: 9px; color: var(--ink-mute); font-size: 10px; line-height: 1.6; }
@media (max-width: 720px) {
  .bar-row { gap: 4px; height: 198px; }
  .chart-grid { height: 176px; }
  .bar { width: 72%; border-radius: 5px 5px 2px 2px; }
  .bar-label { font-size: 8px; }
  .bar-col.today .bar-label { font-size: 9px; }
  .chart-summary strong { font-size: 25px; }
}
</style>
