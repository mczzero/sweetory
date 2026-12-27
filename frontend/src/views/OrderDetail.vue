<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowLeft,
  Bike,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  LoaderCircle,
  MapPin,
  MessageSquareText,
  Phone,
  ShoppingBag,
  Star,
  Timer,
  UserRound,
  UtensilsCrossed,
} from 'lucide-vue-next'
import { cancelOrder, completeOrder, getOrder, refundOrder, reviewOrder } from '@/api'
import type { DessertOrder, OrderLog } from '@/types'
import {
  errorMessage,
  formatDate,
  formatDateTime,
  fulfillmentLabel,
  money,
  moneyFixed,
  payMethodLabel,
  statusLabel,
  STATUS_META,
  tagsOf,
} from '@/utils/format'
import EmptyState from '@/components/EmptyState.vue'
import Stars from '@/components/Stars.vue'

const route = useRoute()
const router = useRouter()
const orderId = computed(() => Number(route.params.id))
const order = ref<DessertOrder | null>(null)
const loading = ref(true)
const error = ref('')
const acting = ref(false)
const countdownNow = ref(Date.now())
const expiryChecking = ref(false)
const showReviewForm = ref(false)
const reviewSection = ref<HTMLElement | null>(null)
const reviewRating = ref(5)
const reviewContent = ref('')
const reviewTags = ref<string[]>([])
const reviewSubmitting = ref(false)
const tagSuggestions = ['奶油轻盈', '颜值在线', '甜而不腻', '包装用心', '会再来', '下午茶推荐', '适合约会', '现烤酥香', '配送准时']
const ratingWords = ['', '不太合口味', '还有进步空间', '整体还不错', '很满意', '超爱这一份']

let countdownTimer: ReturnType<typeof setInterval> | undefined
let expiryReloadTimer: ReturnType<typeof setTimeout> | undefined

const UNPAID_MINUTES = 15
const statusInfo = computed(() => (order.value ? STATUS_META[order.value.status] : null))
const isAfterSale = computed(() => ['CANCELLED', 'REFUNDING', 'REFUNDED'].includes(order.value?.status || ''))
const totalPieces = computed(() => (order.value?.items || []).reduce((sum, item) => sum + item.quantity, 0))
const remainingMs = computed(() => {
  if (!order.value) return 0
  return Math.max(0, new Date(order.value.createdAt).getTime() + UNPAID_MINUTES * 60 * 1000 - countdownNow.value)
})
const countdownText = computed(() => {
  const sec = Math.floor(remainingMs.value / 1000)
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
})
const paidJustNow = computed(() => route.query.paid === '1')

const readyNoun = computed(() => {
  const mode = order.value?.fulfillment
  if (mode === 'DINE_IN') return '待享用'
  if (mode === 'DELIVERY') return '配送中'
  return '待取餐'
})

const stepDefs = computed(() => [
  { label: '已下单', action: 'CREATE' },
  { label: '预约确认', action: 'PAID' },
  { label: '门店制作', action: 'PREPARING' },
  { label: readyNoun.value, action: 'READY' },
  { label: '已完成', action: 'COMPLETED' },
])

const currentStepIndex = computed(() => {
  if (!order.value) return 0
  const stepMap: Record<string, number> = { PENDING_PAYMENT: 0, PAID: 1, PREPARING: 2, READY: 3, COMPLETED: 4 }
  return stepMap[order.value.status] ?? 0
})

function logTime(logs: OrderLog[] | undefined, action: string): string {
  const log = (logs || []).find((item) => item.action === action)
  if (!log) return '—'
  const date = new Date(log.createdAt)
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${hh}:${mm}`
}

function stepState(index: number): 'done' | 'active' | 'todo' {
  if (!order.value) return 'todo'
  if (order.value.status === 'COMPLETED') return 'done'
  if (index < currentStepIndex.value) return 'done'
  if (index === currentStepIndex.value) return 'active'
  return 'todo'
}

const bannerTitle = computed(() => {
  if (!order.value) return ''
  const titles: Record<string, string> = {
    PENDING_PAYMENT: '预约时段已为你暂时保留',
    PAID: '支付成功，预约已确认',
    PREPARING: '甜点师正在准备这份甜蜜',
    READY: order.value.fulfillment === 'DINE_IN' ? '桌位已备好，等你来享用' : order.value.fulfillment === 'DELIVERY' ? '甜点已出发，请留意配送电话' : '甜蜜已备好，等你来取',
    COMPLETED: '这次的甜蜜已经完成',
    CANCELLED: '这次预约已取消',
    REFUNDING: '退款申请已提交，正在审核',
    REFUNDED: '退款已处理完成',
  }
  return titles[order.value.status] || statusLabel(order.value)
})

const bannerDesc = computed(() => {
  if (!order.value) return ''
  if (order.value.status === 'READY') {
    if (order.value.fulfillment === 'DINE_IN') return `已为你保留 ${order.value.partySize || 1} 人桌位，请按时到店享用。`
    if (order.value.fulfillment === 'DELIVERY') return '请保持电话畅通，准备签收这份刚刚做好的甜点。'
    return '请按预约时段到店取餐，我们会为你保留 15 分钟。'
  }
  if (order.value.status === 'PENDING_PAYMENT') {
    return remainingMs.value > 0
      ? `请在 ${countdownText.value} 内完成支付，超时后预约时段与甜点库存会自动释放。`
      : '订单已超过支付时限，正在为你取消并释放预约时段，请稍候刷新。'
  }
  return statusInfo.value?.desc || ''
})

const hasActionCard = computed(() => {
  const status = order.value?.status
  if (status === 'PENDING_PAYMENT' || status === 'PAID' || status === 'READY') return true
  return status === 'COMPLETED' && order.value?.reviewed !== 1
})

async function load(silent = false) {
  if (!silent) loading.value = true
  if (!silent) error.value = ''
  try {
    order.value = await getOrder(orderId.value)
    countdownNow.value = Date.now()
    if (order.value.status === 'COMPLETED' && order.value.reviewed !== 1) {
      showReviewForm.value = route.query.review === '1'
    }
  } catch (e) {
    if (!silent) {
      error.value = errorMessage(e)
      order.value = null
    }
  } finally {
    if (!silent) loading.value = false
  }
}

function scheduleExpiryCheck() {
  if (expiryChecking.value || order.value?.status !== 'PENDING_PAYMENT') return
  expiryChecking.value = true
  expiryReloadTimer = setTimeout(async () => {
    try {
      order.value = await getOrder(orderId.value)
    } catch {
      // 保持现有页面状态；用户可以手动刷新
    } finally {
      expiryChecking.value = false
    }
  }, 1200)
}

function tick() {
  countdownNow.value = Date.now()
  if (order.value?.status === 'PENDING_PAYMENT' && remainingMs.value <= 0) scheduleExpiryCheck()
}

watch(orderId, () => {
  showReviewForm.value = false
  reviewContent.value = ''
  reviewRating.value = 5
  reviewTags.value = []
  void load()
})

onMounted(async () => {
  await load()
  countdownTimer = setInterval(tick, 1000)
})

onBeforeUnmount(() => {
  if (countdownTimer) clearInterval(countdownTimer)
  if (expiryReloadTimer) clearTimeout(expiryReloadTimer)
})

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value)
    ElMessage.success(`${label}已复制`)
  } catch {
    ElMessage.info('复制失败，请手动选择文本复制')
  }
}

function goPay() {
  if (!order.value) return
  void router.push(`/pay/${order.value.id}`)
}

async function cancelCurrent() {
  if (!order.value || acting.value) return
  try {
    await ElMessageBox.confirm('取消后会释放已为你保留的时段和甜点库存，确定要取消这次预约吗？', '取消预约', {
      confirmButtonText: '确认取消',
      cancelButtonText: '再想想',
      type: 'warning',
    })
  } catch {
    return
  }
  acting.value = true
  try {
    order.value = await cancelOrder(order.value.id, '用户主动取消预约')
    ElMessage.success('预约已取消，期待下次相见')
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    acting.value = false
  }
}

async function requestRefund() {
  if (!order.value || acting.value) return
  let reason = ''
  try {
    const result = await ElMessageBox.prompt(
      '在门店开始制作前，可以申请退款。请告诉我们原因，方便门店尽快处理。',
      '申请退款',
      {
        confirmButtonText: '提交申请',
        cancelButtonText: '再想想',
        inputPlaceholder: '例如：行程有变，无法按时到店',
        inputValidator: (value: string) => {
          const text = (value || '').trim()
          if (text.length < 2) return '请至少填写 2 个字的退款原因'
          if (text.length > 300) return '退款原因最多 300 个字符'
          return true
        },
      },
    )
    reason = String(result.value || '').trim()
  } catch {
    return
  }
  acting.value = true
  try {
    order.value = await refundOrder(order.value.id, reason)
    ElMessage.success('退款申请已提交，等待门店审核')
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    acting.value = false
  }
}

async function confirmComplete() {
  if (!order.value || acting.value) return
  try {
    await ElMessageBox.confirm('确认已经拿到或享用完这份甜点了吗？确认后就可以评价啦。', '确认完成', {
      confirmButtonText: '确认完成',
      cancelButtonText: '还没有',
      type: 'info',
    })
  } catch {
    return
  }
  acting.value = true
  try {
    order.value = await completeOrder(order.value.id)
    ElMessage.success('已确认完成，欢迎分享你的品尝感受')
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    acting.value = false
  }
}

async function openReviewForm() {
  showReviewForm.value = true
  await nextTick()
  reviewSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function toggleTag(tag: string) {
  if (reviewTags.value.includes(tag)) {
    reviewTags.value = reviewTags.value.filter((item) => item !== tag)
  } else if (reviewTags.value.length < 4) {
    reviewTags.value = [...reviewTags.value, tag]
  } else {
    ElMessage.info('最多选择 4 个感受标签')
  }
}

async function submitReview() {
  if (!order.value || reviewSubmitting.value) return
  if (reviewContent.value.trim().length < 2) {
    ElMessage.warning('请至少写下 2 个字的品尝感受')
    return
  }
  if (reviewRating.value < 1 || reviewRating.value > 5) {
    ElMessage.warning('请选择 1-5 星评分')
    return
  }
  reviewSubmitting.value = true
  try {
    await reviewOrder(order.value.id, {
      rating: reviewRating.value,
      content: reviewContent.value.trim(),
      tags: reviewTags.value.join('，'),
    })
    ElMessage.success('谢谢你的认真分享')
    showReviewForm.value = false
    await load(true)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    reviewSubmitting.value = false
  }
}

function modeIcon(mode?: string) {
  if (mode === 'DINE_IN') return UtensilsCrossed
  if (mode === 'DELIVERY') return Bike
  return ShoppingBag
}
</script>

<template>
  <div class="order-detail-page page-shell">
    <div class="container detail-wrap">
      <router-link to="/orders" class="breadcrumb"><ArrowLeft :size="15" /> 返回我的预约</router-link>

      <div v-if="loading" class="detail-loading">
        <div class="skeleton dl-head"></div>
        <div class="skeleton dl-banner"></div>
        <div class="detail-layout">
          <div class="dl-main"><div class="skeleton dl-block"></div><div class="skeleton dl-block small"></div></div>
          <div class="skeleton dl-aside"></div>
        </div>
      </div>

      <EmptyState v-else-if="error || !order" title="没有找到这笔预约" :desc="error || '它可能不存在，或者不属于当前账号。'" :icon="ShoppingBag">
        <template #action>
          <router-link to="/orders" class="btn btn-primary">返回我的预约</router-link>
        </template>
      </EmptyState>

      <template v-else>
        <div v-if="paidJustNow" class="paid-banner">
          <span><CheckCircle2 :size="22" :stroke-width="1.7" /></span>
          <div><strong>支付成功，甜蜜已为你预留</strong><p>门店会按预约时段准备，请留意订单状态的变化。</p></div>
        </div>

        <header class="detail-head">
          <div>
            <div class="eyebrow">ORDER DETAIL · 预约详情</div>
            <h1>{{ statusLabel(order) }}</h1>
            <div class="detail-head-meta">
              <span>订单号 {{ order.orderNo }}</span>
              <button type="button" aria-label="复制订单号" @click="copyText(order.orderNo, '订单号')"><Copy :size="13" /></button>
              <i></i>
              <span>{{ formatDateTime(order.createdAt) }} 下单</span>
            </div>
          </div>
          <span class="status-pill big" :class="statusInfo?.tone">{{ statusLabel(order) }}</span>
        </header>

        <div class="status-banner" :class="`tone-${statusInfo?.tone}`">
          <span class="banner-icon"><component :is="modeIcon(order.fulfillment)" :size="25" :stroke-width="1.5" /></span>
          <div class="banner-copy">
            <strong>{{ bannerTitle }}</strong>
            <p>{{ bannerDesc }}</p>
          </div>
          <div v-if="order.status === 'PENDING_PAYMENT'" class="banner-countdown">
            <Timer :size="16" :stroke-width="1.7" />
            <span>{{ countdownText }}</span>
          </div>
        </div>

        <div v-if="!isAfterSale" class="progress-card">
          <div v-for="(step, index) in stepDefs" :key="step.label" class="progress-step" :class="stepState(index)">
            <div class="progress-marker">
              <span class="progress-dot">
                <Check v-if="stepState(index) === 'done'" :size="13" :stroke-width="3" />
                <span v-else>{{ index + 1 }}</span>
              </span>
              <i v-if="index < stepDefs.length - 1"></i>
            </div>
            <strong>{{ step.label }}</strong>
            <small>{{ logTime(order.logs, step.action) }}</small>
          </div>
        </div>

        <div class="detail-layout">
          <div class="detail-main">
            <section class="detail-card">
              <div class="detail-card-head">
                <h2>预约信息</h2>
                <span class="pill wine">{{ fulfillmentLabel(order.fulfillment) }}</span>
              </div>
              <div class="appointment-info">
                <div class="appointment-row">
                  <span class="info-icon"><MapPin :size="20" :stroke-width="1.5" /></span>
                  <div>
                    <small>门店</small>
                    <strong>{{ order.storeName }}</strong>
                    <p>{{ order.storeAddress }}</p>
                  </div>
                </div>
                <div class="appointment-row">
                  <span class="info-icon"><CalendarDays :size="20" :stroke-width="1.5" /></span>
                  <div>
                    <small>预约时间</small>
                    <strong>{{ formatDate(order.appointmentDate, true) }} · {{ order.slotLabel }}</strong>
                    <p v-if="order.fulfillment === 'DINE_IN'">已预约 {{ order.partySize }} 位 · 请按时到店，我们会为你保留桌位</p>
                    <p v-else-if="order.fulfillment === 'DELIVERY'">同城配送 · 请留意配送电话并准备签收</p>
                    <p v-else>到店自取 · 请按预约时段到店取餐</p>
                  </div>
                </div>
                <div v-if="order.fulfillment === 'DELIVERY'" class="appointment-row">
                  <span class="info-icon"><MapPin :size="20" :stroke-width="1.5" /></span>
                  <div>
                    <small>配送地址</small>
                    <strong>{{ order.contactName }} · {{ order.contactPhone }}</strong>
                    <p>{{ order.addressSnapshot }}</p>
                  </div>
                </div>
                <div v-else class="appointment-row">
                  <span class="info-icon"><UserRound :size="20" :stroke-width="1.5" /></span>
                  <div>
                    <small>联系人</small>
                    <strong>{{ order.contactName }}</strong>
                    <p>{{ order.contactPhone }}</p>
                  </div>
                </div>
                <div v-if="order.remark" class="appointment-row">
                  <span class="info-icon"><MessageSquareText :size="20" :stroke-width="1.5" /></span>
                  <div>
                    <small>给门店的话</small>
                    <p class="remark-text">{{ order.remark }}</p>
                  </div>
                </div>
              </div>
            </section>

            <section class="detail-card">
              <div class="detail-card-head">
                <h2>甜点清单</h2>
                <span class="count-note">共 {{ totalPieces }} 件</span>
              </div>
              <div class="order-items-list">
                <div v-for="item in order.items || []" :key="item.id" class="order-item-row">
                  <router-link :to="`/dessert/${item.productId}`" class="order-item-thumb">
                    <img :src="item.image" :alt="item.productName" />
                  </router-link>
                  <div class="order-item-copy">
                    <span>{{ item.categoryName }}</span>
                    <strong>{{ item.productName }}</strong>
                    <p>{{ item.productSubtitle }}</p>
                  </div>
                  <div class="order-item-num"><span>{{ money(item.price) }} × {{ item.quantity }}</span><strong>{{ money(item.subtotal) }}</strong></div>
                </div>
              </div>
              <div class="amount-lines">
                <div><span>甜点小计</span><span>{{ moneyFixed(order.itemsAmount) }}</span></div>
                <div><span>配送费</span><span>{{ Number(order.deliveryFee) === 0 ? '¥0.00' : moneyFixed(order.deliveryFee) }}</span></div>
                <div class="amount-grand"><span>实付金额</span><strong>{{ moneyFixed(order.payableAmount) }}</strong></div>
              </div>
            </section>

            <section v-if="order.status === 'COMPLETED'" ref="reviewSection" class="detail-card review-block">
              <div class="detail-card-head">
                <h2>{{ order.review ? '我的品尝笔记' : '这次的味道怎么样？' }}</h2>
                <span class="pill gold">真实评价</span>
              </div>

              <div v-if="order.review" class="my-review">
                <div class="my-review-top">
                  <Stars :rating="order.review.rating" :size="17" />
                  <span>{{ formatDateTime(order.review.createdAt) }}</span>
                </div>
                <p class="my-review-content">{{ order.review.content }}</p>
                <div v-if="order.review.tags" class="my-review-tags">
                  <span v-for="tag in tagsOf(order.review.tags)" :key="tag" class="pill">{{ tag }}</span>
                </div>
                <div v-if="order.review.reply" class="my-review-reply">
                  <strong>甜序回复</strong>
                  <p>{{ order.review.reply }}</p>
                </div>
              </div>

              <template v-else-if="showReviewForm">
                <p class="review-tip">你的真实感受，会帮助其他甜友挑选，也让我们做得更好。</p>
                <div class="rating-picker">
                  <span>给这次的甜蜜打个分</span>
                  <div class="rating-buttons">
                    <button
                      v-for="star in 5"
                      :key="star"
                      type="button"
                      :aria-label="`${star} 星`"
                      :class="{ active: star <= reviewRating }"
                      @click="reviewRating = star"
                    >
                      <Star :size="27" :stroke-width="1.4" :fill="star <= reviewRating ? 'currentColor' : 'none'" />
                    </button>
                    <em>{{ ratingWords[reviewRating] }}</em>
                  </div>
                </div>
                <div class="review-tags-picker">
                  <span>选几个词形容这次体验（最多 4 个）</span>
                  <div>
                    <button
                      v-for="tag in tagSuggestions"
                      :key="tag"
                      type="button"
                      class="tag-chip"
                      :class="{ active: reviewTags.includes(tag) }"
                      @click="toggleTag(tag)"
                    >
                      {{ tag }}
                    </button>
                  </div>
                </div>
                <div class="review-textarea-wrap">
                  <textarea
                    v-model="reviewContent"
                    class="field-input"
                    rows="4"
                    maxlength="600"
                    placeholder="写下甜点的味道、包装、门店体验……你的真实感受最重要。"
                  ></textarea>
                  <small>{{ reviewContent.length }} / 600</small>
                </div>
                <div class="review-submit-row">
                  <button type="button" class="btn btn-primary" :disabled="reviewSubmitting" @click="submitReview">
                    <LoaderCircle v-if="reviewSubmitting" :size="16" class="spin" />
                    发布品尝笔记
                  </button>
                  <span>发布后可在菜单与甜点详情中看到你的分享</span>
                </div>
              </template>

              <div v-else class="review-empty">
                <span class="review-empty-icon"><Star :size="23" :stroke-width="1.4" /></span>
                <div><strong>这趟甜蜜旅程已完成</strong><p>花一分钟，把这次的味道记下来吧。</p></div>
                <button type="button" class="btn btn-soft btn-sm" @click="openReviewForm">写评价</button>
              </div>
            </section>

            <section class="detail-card">
              <div class="detail-card-head">
                <h2>甜蜜进度</h2>
                <span class="count-note">实时记录</span>
              </div>
              <div class="timeline">
                <div v-for="(log, index) in order.logs || []" :key="log.id" class="timeline-row" :class="{ latest: index === (order.logs?.length || 0) - 1 }">
                  <span class="timeline-dot"></span>
                  <div class="timeline-copy">
                    <div><strong>{{ log.title }}</strong><time>{{ formatDateTime(log.createdAt) }}</time></div>
                    <p>{{ log.detail }}</p>
                    <small>{{ log.operator }}</small>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <aside class="detail-aside">
            <div v-if="hasActionCard" class="detail-action-card">
              <template v-if="order.status === 'PENDING_PAYMENT'">
                <h3>等待你完成支付</h3>
                <p>预约时段与甜点已暂时保留，完成支付后门店才会开始准备。</p>
                <button type="button" class="btn btn-primary btn-block" :disabled="remainingMs <= 0" @click="goPay">
                  去支付 {{ money(order.payableAmount) }}
                </button>
                <button type="button" class="btn btn-ghost btn-sm btn-block" :disabled="acting" @click="cancelCurrent">取消预约</button>
              </template>
              <template v-else-if="order.status === 'PAID'">
                <h3>预约已确认</h3>
                <p>门店会在预约时段前开始准备。如果行程有变，在开始制作前可以申请退款。</p>
                <button type="button" class="btn btn-outline btn-block" :disabled="acting" @click="requestRefund">
                  <LoaderCircle v-if="acting" :size="15" class="spin" /> 申请退款
                </button>
              </template>
              <template v-else-if="order.status === 'READY'">
                <h3>甜蜜已经备好啦</h3>
                <p>{{ bannerDesc }}</p>
                <button type="button" class="btn btn-primary btn-block" :disabled="acting" @click="confirmComplete">
                  <LoaderCircle v-if="acting" :size="15" class="spin" /> 确认完成
                </button>
              </template>
              <template v-else-if="order.status === 'COMPLETED' && order.reviewed !== 1">
                <h3>记下这次的味道</h3>
                <p>写下真实感受，帮助其他甜友挑选，也让我们下次做得更好。</p>
                <button type="button" class="btn btn-primary btn-block" @click="openReviewForm">写评价</button>
              </template>
            </div>

            <div class="detail-info-card">
              <h3>支付信息</h3>
              <dl>
                <div><dt>支付方式</dt><dd>{{ order.payMethod ? payMethodLabel(order.payMethod) : '尚未支付' }}</dd></div>
                <div><dt>支付时间</dt><dd>{{ order.paidAt ? formatDateTime(order.paidAt) : '—' }}</dd></div>
                <div v-if="order.payments?.[0]"><dt>支付流水</dt><dd class="mono">{{ order.payments[0].paymentNo }}</dd></div>
                <div><dt>订单金额</dt><dd>{{ moneyFixed(order.payableAmount) }}</dd></div>
                <div v-if="order.refundReason"><dt>退款原因</dt><dd>{{ order.refundReason }}</dd></div>
                <div v-if="order.refundNote"><dt>门店说明</dt><dd>{{ order.refundNote }}</dd></div>
                <div v-if="order.cancelReason"><dt>取消原因</dt><dd>{{ order.cancelReason }}</dd></div>
              </dl>
            </div>

            <div class="detail-help-card">
              <span><Phone :size="18" :stroke-width="1.5" /></span>
              <div>
                <strong>需要帮助？</strong>
                <p>致电 {{ order.storePhone }}，门店伙伴会尽快为你处理。</p>
              </div>
            </div>
          </aside>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.detail-wrap { max-width: 1140px; }
.order-detail-page { padding-top: 24px; }
.paid-banner { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; padding: 14px 18px; border-radius: 16px; background: var(--sage-soft); color: #41543d; }
.paid-banner > span { display: grid; place-items: center; width: 37px; height: 37px; flex-shrink: 0; border-radius: 50%; background: rgba(255, 252, 246, 0.64); }
.paid-banner strong { display: block; font-family: var(--font-serif); font-size: 18px; font-weight: 600; }
.paid-banner p { margin-top: 2px; font-size: 11px; opacity: 0.8; }
.detail-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; padding: 8px 0 21px; }
.detail-head h1 { margin-top: 10px; font-family: var(--font-serif); font-size: clamp(36px, 4.4vw, 53px); font-weight: 600; line-height: 1.27; letter-spacing: -0.025em; }
.detail-head-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin-top: 11px; color: var(--ink-soft); font-size: 12px; }
.detail-head-meta button { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; color: var(--ink-mute); }
.detail-head-meta button:hover { background: var(--surface-warm); color: var(--wine); }
.detail-head-meta i { width: 3px; height: 3px; margin: 0 3px; border-radius: 50%; background: var(--ink-mute); }
.status-pill.big { margin-bottom: 4px; flex-shrink: 0; padding: 6px 14px; font-size: 13px; }
.status-banner { display: flex; align-items: center; gap: 13px; padding: 17px 19px; border-radius: 18px; }
.status-banner.tone-amber { background: #fbf3e6; color: #725021; }
.status-banner.tone-wine { background: var(--wine-soft); color: #642436; }
.status-banner.tone-berry { background: #f9e8ea; color: #8a3344; }
.status-banner.tone-sage { background: var(--sage-soft); color: #465a40; }
.status-banner.tone-muted { background: #f0ebe5; color: #65564f; }
.banner-icon { display: grid; place-items: center; width: 44px; height: 44px; flex-shrink: 0; border-radius: 50%; background: rgba(255, 252, 246, 0.66); }
.banner-copy { flex: 1; min-width: 0; }
.banner-copy strong { display: block; font-family: var(--font-serif); font-size: 19px; font-weight: 600; line-height: 1.45; }
.banner-copy p { margin-top: 2px; color: inherit; opacity: 0.75; font-size: 12px; line-height: 1.7; }
.banner-countdown { display: flex; align-items: center; gap: 5px; flex-shrink: 0; padding: 7px 11px; border-radius: 10px; background: rgba(255, 252, 246, 0.68); font-family: var(--font-latin); font-size: 20px; font-weight: 700; letter-spacing: 0.02em; }
.progress-card { display: flex; justify-content: space-between; gap: 4px; margin-top: 16px; padding: 18px 26px 16px; border-radius: 18px; border: 1px solid var(--line); background: rgba(255, 252, 246, 0.68); }
.progress-step { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; min-width: 0; }
.progress-marker { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; height: 26px; }
.progress-marker i { position: absolute; left: calc(50% + 16px); right: calc(-50% + 16px); top: 50%; height: 1px; background: var(--line-strong); }
.progress-step.done .progress-marker i { background: rgba(104, 118, 93, 0.55); }
.progress-dot { position: relative; z-index: 1; display: grid; place-items: center; width: 25px; height: 25px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); border: 1px solid var(--line); color: var(--ink-mute); font-family: var(--font-latin); font-size: 11px; font-weight: 700; }
.progress-step.done .progress-dot { background: var(--sage); border-color: var(--sage); color: #fff8ec; }
.progress-step.active .progress-dot { background: var(--wine); border-color: var(--wine); color: #fff8ec; box-shadow: 0 0 0 4px rgba(124, 45, 62, 0.1); }
.progress-step strong { margin-top: 3px; color: var(--ink-soft); font-size: 12px; font-weight: 600; white-space: nowrap; }
.progress-step.active strong, .progress-step.done strong { color: var(--ink); }
.progress-step small { color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; white-space: nowrap; }
.detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) 318px; gap: 23px; align-items: start; margin-top: 20px; }
.detail-main { display: flex; flex-direction: column; gap: 17px; min-width: 0; }
.detail-card { padding: 23px 24px 24px; border-radius: 22px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); }
.detail-card-head { display: flex; align-items: center; justify-content: space-between; gap: 13px; margin-bottom: 18px; }
.detail-card-head h2 { font-family: var(--font-serif); font-size: 23px; font-weight: 600; line-height: 1.35; }
.count-note { color: var(--ink-mute); font-size: 12px; }
.appointment-info { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 25px; }
.appointment-row { display: flex; align-items: flex-start; gap: 11px; min-width: 0; }
.info-icon { display: grid; place-items: center; width: 35px; height: 35px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); color: var(--wine); }
.appointment-row small { display: block; color: var(--ink-mute); font-size: 10px; letter-spacing: 0.04em; }
.appointment-row strong { display: block; margin-top: 3px; font-family: var(--font-serif); font-size: 16px; font-weight: 600; line-height: 1.5; }
.appointment-row p { margin-top: 3px; color: var(--ink-soft); font-size: 12px; line-height: 1.75; overflow-wrap: anywhere; }
.appointment-row .remark-text { padding: 8px 10px; border-radius: 9px; background: var(--surface-soft); color: var(--ink); }
.order-items-list { display: flex; flex-direction: column; }
.order-item-row { display: flex; align-items: center; gap: 13px; padding: 12px 0; border-bottom: 1px solid var(--line); }
.order-item-row:first-child { padding-top: 0; }
.order-item-row:last-child { border-bottom: 0; padding-bottom: 14px; }
.order-item-thumb { width: 64px; height: 64px; flex-shrink: 0; border-radius: 13px; overflow: hidden; background: var(--surface-warm); }
.order-item-thumb img { width: 100%; height: 100%; object-fit: cover; }
.order-item-copy { flex: 1; min-width: 0; }
.order-item-copy span { display: block; color: var(--wine); font-size: 9px; font-weight: 700; letter-spacing: 0.08em; }
.order-item-copy strong { display: block; margin-top: 2px; font-family: var(--font-serif); font-size: 18px; font-weight: 600; line-height: 1.45; }
.order-item-copy p { margin-top: 2px; color: var(--ink-soft); font-size: 11px; }
.order-item-num { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
.order-item-num span { color: var(--ink-mute); font-size: 11px; }
.order-item-num strong { font-family: var(--font-latin); font-size: 17px; font-weight: 700; }
.amount-lines { display: flex; flex-direction: column; gap: 9px; padding-top: 16px; border-top: 1px solid var(--line); font-size: 12px; }
.amount-lines > div { display: flex; justify-content: space-between; gap: 15px; }
.amount-lines span:first-child { color: var(--ink-soft); }
.amount-lines span:last-child { font-family: var(--font-latin); font-weight: 600; }
.amount-grand { align-items: baseline; margin-top: 5px; padding-top: 13px; border-top: 1px dashed var(--line); }
.amount-grand span:first-child { color: var(--ink) !important; font-family: var(--font-serif); font-size: 16px; }
.amount-grand strong { color: var(--wine); font-family: var(--font-latin); font-size: 29px; font-weight: 700; letter-spacing: -0.02em; }
.my-review-top { display: flex; align-items: center; gap: 10px; }
.my-review-top > span { color: var(--ink-mute); font-size: 11px; }
.my-review-content { margin-top: 13px; font-family: var(--font-serif); font-size: 17px; line-height: 1.9; }
.my-review-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 13px; }
.my-review-reply { margin-top: 16px; padding: 13px 15px; border-radius: 12px; background: var(--surface-soft); font-size: 12px; line-height: 1.8; }
.my-review-reply strong { color: var(--wine); font-size: 11px; }
.my-review-reply p { margin-top: 2px; color: var(--ink-soft); }
.review-tip { margin-top: -7px; color: var(--ink-soft); font-size: 12px; }
.rating-picker, .review-tags-picker { margin-top: 18px; }
.rating-picker > span, .review-tags-picker > span { display: block; color: var(--ink-soft); font-size: 12px; font-weight: 600; }
.rating-buttons { display: flex; align-items: center; flex-wrap: wrap; gap: 3px; margin-top: 9px; }
.rating-buttons button { display: grid; place-items: center; width: 37px; height: 37px; border-radius: 8px; color: #d9cdc0; transition: color 0.15s ease, transform 0.15s ease; }
.rating-buttons button:hover { transform: scale(1.12); }
.rating-buttons button.active { color: var(--gold); }
.rating-buttons em { margin-left: 10px; color: var(--wine); font-family: var(--font-serif); font-size: 14px; font-style: normal; }
.review-tags-picker > div { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
.tag-chip { padding: 6px 12px; border-radius: 999px; background: var(--surface-soft); border: 1px solid transparent; color: var(--ink-soft); font-size: 12px; transition: all 0.2s ease; }
.tag-chip:hover { color: var(--wine); }
.tag-chip.active { background: var(--wine-soft); border-color: rgba(124, 45, 62, 0.4); color: var(--wine); font-weight: 600; }
.review-textarea-wrap { position: relative; margin-top: 18px; }
.review-textarea-wrap .field-input { min-height: 105px; background: var(--surface-soft); }
.review-textarea-wrap small { position: absolute; right: 12px; bottom: 9px; color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; }
.review-submit-row { display: flex; align-items: center; gap: 13px; margin-top: 14px; flex-wrap: wrap; }
.review-submit-row span { color: var(--ink-mute); font-size: 11px; }
.review-empty { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px; border-radius: 14px; background: var(--surface-soft); }
.review-empty-icon { display: grid; place-items: center; width: 39px; height: 39px; flex-shrink: 0; border-radius: 50%; background: var(--gold-soft); color: #98703f; }
.review-empty > div { flex: 1; min-width: 160px; }
.review-empty strong { display: block; font-family: var(--font-serif); font-size: 17px; font-weight: 600; }
.review-empty p { margin-top: 2px; color: var(--ink-soft); font-size: 11px; }
.timeline { display: flex; flex-direction: column; }
.timeline-row { position: relative; display: flex; gap: 13px; padding-bottom: 19px; }
.timeline-row:last-child { padding-bottom: 0; }
.timeline-row::before { content: ""; position: absolute; left: 4px; top: 14px; bottom: -3px; width: 1px; background: var(--line); }
.timeline-row:last-child::before { display: none; }
.timeline-dot { position: relative; z-index: 1; width: 9px; height: 9px; flex-shrink: 0; margin-top: 5px; border-radius: 50%; background: #d4c5b8; }
.timeline-row.latest .timeline-dot { background: var(--wine); box-shadow: 0 0 0 4px rgba(124, 45, 62, 0.11); }
.timeline-copy { flex: 1; min-width: 0; }
.timeline-copy > div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.timeline-copy strong { font-family: var(--font-serif); font-size: 16px; font-weight: 600; }
.timeline-copy time { color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; white-space: nowrap; }
.timeline-copy p { margin-top: 3px; color: var(--ink-soft); font-size: 12px; line-height: 1.75; }
.timeline-copy small { display: inline-block; margin-top: 4px; color: var(--ink-mute); font-size: 10px; }
.detail-aside { display: flex; flex-direction: column; gap: 14px; position: sticky; top: 100px; }
.detail-action-card { padding: 21px 20px 18px; border-radius: 20px; background: #2c1b1e; color: rgba(255, 246, 233, 0.76); box-shadow: 0 16px 36px rgba(48, 25, 26, 0.18); }
.detail-action-card h3 { color: #fff7ea; font-family: var(--font-serif); font-size: 22px; font-weight: 500; line-height: 1.4; }
.detail-action-card p { margin: 9px 0 18px; color: rgba(255, 246, 233, 0.6); font-size: 12px; line-height: 1.85; }
.detail-action-card .btn-primary { background: #fff6e9; color: var(--wine-dark); box-shadow: none; }
.detail-action-card .btn-primary:hover:not(:disabled) { background: #fff; }
.detail-action-card .btn-outline { border-color: rgba(255, 246, 233, 0.28); color: #fff6e9; }
.detail-action-card .btn-outline:hover { background: rgba(255, 246, 233, 0.1); color: #fff; border-color: rgba(255, 246, 233, 0.55); }
.detail-action-card .btn-ghost { margin-top: 7px; color: rgba(255, 246, 233, 0.55); }
.detail-action-card .btn-ghost:hover { background: rgba(255, 246, 233, 0.08); color: #fff6e9; }
.detail-info-card { padding: 21px 20px 17px; border-radius: 20px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); }
.detail-info-card h3 { font-family: var(--font-serif); font-size: 20px; font-weight: 600; margin-bottom: 14px; }
.detail-info-card dl { display: flex; flex-direction: column; gap: 10px; margin: 0; }
.detail-info-card dl > div { display: flex; justify-content: space-between; align-items: flex-start; gap: 13px; font-size: 12px; }
.detail-info-card dt { color: var(--ink-mute); flex-shrink: 0; }
.detail-info-card dd { margin: 0; color: var(--ink); text-align: right; overflow-wrap: anywhere; line-height: 1.65; }
.detail-info-card dd.mono { font-family: var(--font-latin); font-size: 11px; }
.detail-help-card { display: flex; align-items: flex-start; gap: 10px; padding: 13px 14px; border-radius: 15px; background: rgba(255, 252, 246, 0.5); border: 1px solid var(--line); }
.detail-help-card > span { display: grid; place-items: center; width: 31px; height: 31px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); }
.detail-help-card strong { display: block; font-size: 13px; font-weight: 600; }
.detail-help-card p { margin-top: 2px; color: var(--ink-soft); font-size: 11px; line-height: 1.7; }
.detail-loading { display: flex; flex-direction: column; gap: 16px; }
.dl-head { height: 83px; width: 55%; }
.dl-banner { height: 82px; }
.dl-main { display: flex; flex-direction: column; gap: 17px; }
.dl-block { height: 350px; border-radius: 22px; }
.dl-block.small { height: 250px; }
.dl-aside { height: 320px; border-radius: 20px; }
@media (max-width: 980px) {
  .detail-layout { grid-template-columns: minmax(0, 1fr) 285px; gap: 17px; }
  .detail-card { padding: 20px 18px; }
  .appointment-info { grid-template-columns: 1fr; gap: 15px; }
}
@media (max-width: 840px) {
  .detail-layout { grid-template-columns: 1fr; }
  .detail-aside { position: static; display: grid; grid-template-columns: 1fr 1fr; align-items: start; }
  .detail-action-card { grid-column: 1 / -1; }
  .detail-help-card { grid-column: 1 / -1; }
  .progress-card { padding: 16px 12px 13px; }
}
@media (max-width: 640px) {
  .order-detail-page { padding-top: 17px; }
  .detail-head { align-items: flex-start; padding-bottom: 16px; }
  .detail-head h1 { font-size: 35px; }
  .detail-head-meta { font-size: 11px; }
  .status-pill.big { margin-top: 28px; font-size: 11px; padding: 5px 10px; }
  .status-banner { align-items: flex-start; flex-wrap: wrap; padding: 14px; gap: 10px; }
  .banner-icon { width: 36px; height: 36px; }
  .banner-icon :deep(svg) { width: 20px; height: 20px; }
  .banner-copy strong { font-size: 17px; }
  .banner-copy p { font-size: 11px; }
  .banner-countdown { margin-left: 46px; }
  .progress-card { overflow-x: auto; justify-content: flex-start; gap: 3px; }
  .progress-step { min-width: 66px; }
  .progress-step strong { font-size: 10px; }
  .progress-step small { font-size: 9px; }
  .detail-card { padding: 18px 15px 19px; border-radius: 20px; }
  .detail-card-head h2 { font-size: 21px; }
  .info-icon { width: 31px; height: 31px; }
  .appointment-row strong { font-size: 15px; }
  .order-item-thumb { width: 52px; height: 52px; border-radius: 10px; }
  .order-item-copy strong { font-size: 16px; }
  .order-item-copy p { display: none; }
  .order-item-num span { font-size: 10px; }
  .order-item-num strong { font-size: 15px; }
  .amount-grand strong { font-size: 26px; }
  .detail-aside { grid-template-columns: 1fr; }
  .detail-action-card { grid-column: auto; }
  .review-empty .btn { width: 100%; }
  .timeline-copy > div { align-items: flex-start; flex-direction: column; gap: 2px; }
  .rating-buttons em { width: 100%; margin-left: 2px; margin-top: 4px; }
}
</style>
