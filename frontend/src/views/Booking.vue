<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  MapPin,
  Sparkles,
} from 'lucide-vue-next'
import { useBookingStore } from '@/stores/booking'
import type { BookingDraft } from '@/types'
import { errorMessage, formatDate, tagsOf } from '@/utils/format'
import BookingPicker from '@/components/BookingPicker.vue'
import EmptyState from '@/components/EmptyState.vue'

const route = useRoute()
const router = useRouter()
const booking = useBookingStore()
const loading = ref(true)
const error = ref('')
const draft = ref<BookingDraft | null>(null)

const redirectPath = computed(() => {
  const raw = route.query.redirect
  return typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : ''
})

const ready = computed(() => Boolean(draft.value?.storeId && draft.value?.date && draft.value?.slotId))
const currentStore = computed(() => booking.stores.find((item) => item.id === draft.value?.storeId) || null)
const summaryParts = computed(() => {
  if (!draft.value) return []
  const parts: string[] = []
  if (draft.value.storeName) parts.push(draft.value.storeName)
  if (draft.value.date) parts.push(formatDate(draft.value.date, true))
  if (draft.value.slotLabel) parts.push(draft.value.slotLabel)
  return parts
})
const nextLabel = computed(() => {
  if (redirectPath.value === '/checkout') return '带着时段去结算'
  if (redirectPath.value === '/cart') return '带着时段去购物袋'
  return '选好时段，去挑甜点'
})

const tips = [
  { icon: Clock3, title: '为你保留 15 分钟', desc: '请按预约时段到店，迟到超过保留时间可能需要重新等位。' },
  { icon: CalendarCheck, title: '堂食每时段 3 桌', desc: '到店享用建议提前预约，2–8 人聚会请在结算时告诉我们人数。' },
  { icon: Sparkles, title: '配送满 ¥88 免运费', desc: '同城配送未满 ¥88 收取 ¥6 配送费，送到你填写的收货地址。' },
  { icon: MapPin, title: '想改时间也没关系', desc: '待支付订单可直接取消；已支付待制作订单可申请退款，重新预约即可。' },
]

async function init() {
  loading.value = true
  error.value = ''
  try {
    await booking.ensureStores()
    if (!booking.stores.length) {
      error.value = '暂时没有可预约的门店，请稍后再来看看'
    } else {
      draft.value = booking.newDraft()
    }
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

function goNext() {
  if (!draft.value || !ready.value) {
    ElMessage.warning('先选一个可预约的时段，再带你去挑甜点')
    return
  }
  booking.saveDraft(draft.value)
  void router.push(redirectPath.value || '/menu')
}

onMounted(init)
</script>

<template>
  <div class="booking-page page-shell">
    <div class="container">
      <header class="booking-head">
        <div class="eyebrow">RESERVE A TABLE · 预约到店</div>
        <h1>为今天，<em>留一个位置。</em></h1>
        <p>
          想坐下来慢慢吃，还是按时来带走？先选好门店、日期与时段，
          剩下的甜，交给我们准备。
        </p>
      </header>

      <div v-if="loading" class="booking-loading">
        <div class="skeleton booking-skeleton-block"></div>
        <div class="skeleton booking-skeleton-aside"></div>
      </div>

      <EmptyState
        v-else-if="error || !draft"
        title="预约簿暂时打不开"
        :desc="error || '请稍后再试，或者先去看看今天的甜点。'"
        :icon="CalendarCheck"
      >
        <template #action>
          <button type="button" class="btn btn-primary" @click="init">再试一次</button>
        </template>
      </EmptyState>

      <div v-else class="booking-layout">
        <div class="booking-main">
          <BookingPicker v-model="draft" />
          <div class="booking-confirm">
            <div class="confirm-copy">
              <span class="confirm-label"><CalendarCheck :size="15" /> 我的预约</span>
              <p v-if="ready">{{ summaryParts.join(' · ') }}</p>
              <p v-else class="confirm-empty">还没有选好时段，在上面挑一个刚好的时间吧。</p>
              <small v-if="ready && currentStore">{{ currentStore.address }}</small>
            </div>
            <button type="button" class="btn btn-primary btn-lg confirm-btn" :disabled="!ready" @click="goNext">
              {{ nextLabel }} <ArrowRight :size="17" />
            </button>
          </div>
        </div>

        <aside class="booking-aside">
          <div class="aside-photo">
            <img src="/images/booking.jpg" alt="茶壶与茶杯" />
            <div class="aside-photo-shade"></div>
            <div class="aside-photo-copy">
              <span>SWEETORY MOMENTS</span>
              <p>把时间，<br />浪费在美好的事物上。</p>
            </div>
          </div>
          <div class="aside-tips card">
            <h3>到店小贴士</h3>
            <ul>
              <li v-for="tip in tips" :key="tip.title">
                <span class="tip-icon"><component :is="tip.icon" :size="17" :stroke-width="1.5" /></span>
                <div>
                  <strong>{{ tip.title }}</strong>
                  <p>{{ tip.desc }}</p>
                </div>
              </li>
            </ul>
            <div v-if="draft.storeId" class="aside-tags">
              <span v-for="tag in tagsOf(currentStore?.tags || '')" :key="tag" class="pill gold">{{ tag }}</span>
              <span v-if="currentStore" class="pill">{{ currentStore.district }}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.booking-page { padding-top: 28px; }
.booking-head { padding: 11px 0 35px; }
.booking-head h1 { margin-top: 13px; font-family: var(--font-serif); font-size: clamp(42px, 5.2vw, 68px); font-weight: 600; line-height: 1.25; letter-spacing: -0.03em; }
.booking-head h1 em { font-style: normal; color: var(--wine); }
.booking-head p { max-width: 600px; margin-top: 17px; color: var(--ink-soft); font-size: 15px; line-height: 1.95; }
.booking-layout { display: grid; grid-template-columns: minmax(0, 1.33fr) minmax(270px, 0.67fr); gap: 28px; align-items: start; }
.booking-main { min-width: 0; }
.booking-confirm { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-top: 19px; padding: 20px 23px; border-radius: 20px; background: #2d1b1e; color: #fff6e9; box-shadow: 0 15px 35px rgba(47, 26, 25, 0.17); }
.confirm-copy { min-width: 0; }
.confirm-label { display: inline-flex; align-items: center; gap: 6px; color: #dcb681; font-size: 11px; font-weight: 600; letter-spacing: 0.09em; }
.confirm-copy p { margin-top: 5px; font-family: var(--font-serif); font-size: 19px; font-weight: 500; line-height: 1.5; }
.confirm-copy p.confirm-empty { color: rgba(255, 246, 233, 0.62); font-family: var(--font-sans); font-size: 13px; font-weight: 400; }
.confirm-copy small { display: block; margin-top: 3px; color: rgba(255, 246, 233, 0.5); font-size: 11px; }
.confirm-btn { flex-shrink: 0; background: #fff6e9; color: var(--wine-dark); box-shadow: none; }
.confirm-btn:hover:not(:disabled) { background: #fff; }
.confirm-btn:disabled { opacity: 0.4; }
.booking-aside { display: flex; flex-direction: column; gap: 19px; position: sticky; top: 100px; }
.aside-photo { position: relative; overflow: hidden; border-radius: 24px; aspect-ratio: 1.08; background: #332221; box-shadow: var(--shadow-soft); }
.aside-photo img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.7s ease; }
.aside-photo:hover img { transform: scale(1.035); }
.aside-photo-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(22, 14, 13, 0.04) 25%, rgba(22, 14, 13, 0.78) 100%); }
.aside-photo-copy { position: absolute; left: 23px; right: 20px; bottom: 22px; color: #fff6e9; }
.aside-photo-copy span { display: block; color: #dcb681; font-family: var(--font-latin); font-size: 9px; font-weight: 700; letter-spacing: 0.16em; }
.aside-photo-copy p { margin-top: 7px; font-family: var(--font-serif); font-size: 23px; font-weight: 500; line-height: 1.5; letter-spacing: 0.03em; }
.aside-tips { padding: 23px 22px 20px; box-shadow: none; }
.aside-tips h3 { font-family: var(--font-serif); font-size: 21px; font-weight: 600; margin-bottom: 16px; }
.aside-tips ul { display: flex; flex-direction: column; gap: 15px; }
.aside-tips li { display: flex; align-items: flex-start; gap: 10px; }
.tip-icon { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); color: var(--wine); }
.aside-tips li strong { display: block; font-size: 12px; font-weight: 600; }
.aside-tips li p { margin-top: 3px; color: var(--ink-soft); font-size: 11px; line-height: 1.75; }
.aside-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 19px; padding-top: 15px; border-top: 1px solid var(--line); }
.booking-loading { display: grid; grid-template-columns: 1.33fr 0.67fr; gap: 28px; }
.booking-skeleton-block { height: 590px; border-radius: 26px; }
.booking-skeleton-aside { height: 470px; border-radius: 24px; }
@media (max-width: 1020px) {
  .booking-layout { grid-template-columns: 1fr; }
  .booking-aside { position: static; display: grid; grid-template-columns: 1fr 1fr; align-items: stretch; }
  .aside-photo { aspect-ratio: 1.37; height: 100%; min-height: 260px; }
}
@media (max-width: 720px) {
  .booking-page { padding-top: 19px; }
  .booking-head { padding-bottom: 24px; }
  .booking-head h1 { font-size: 39px; line-height: 1.3; }
  .booking-head p { margin-top: 12px; font-size: 13px; line-height: 1.85; }
  .booking-confirm { flex-direction: column; align-items: stretch; gap: 15px; padding: 17px; margin-top: 14px; }
  .confirm-btn { width: 100%; }
  .booking-aside { grid-template-columns: 1fr; }
  .aside-photo { aspect-ratio: 1.5; min-height: 0; }
  .aside-photo-copy p { font-size: 21px; }
  .aside-tips { padding: 20px 18px 17px; }
  .booking-loading { grid-template-columns: 1fr; }
  .booking-skeleton-aside { display: none; }
  .booking-skeleton-block { height: 560px; }
}
</style>
