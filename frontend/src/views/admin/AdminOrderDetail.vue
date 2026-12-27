<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MessageSquareText,
  PackageCheck,
  Phone,
  RotateCcw,
  UserRound,
  XCircle,
} from 'lucide-vue-next'
import {
  adminApproveRefund,
  adminCompleteOrder,
  adminOrderDetail,
  adminReadyOrder,
  adminRejectRefund,
  adminStartOrder,
} from '@/api'
import type { DessertOrder, OrderStatus } from '@/types'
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
} from '@/utils/format'

const route = useRoute()
const router = useRouter()
const orderId = computed(() => Number(route.params.id))
const order = ref<DessertOrder | null>(null)
const loading = ref(true)
const error = ref('')
const acting = ref(false)

const showActions = computed(() => ['PAID', 'PREPARING', 'READY', 'REFUNDING'].includes(order.value?.status || ''))
const totalPieces = computed(() => (order.value?.items || []).reduce((sum, item) => sum + item.quantity, 0))
const actionMeta = computed(() => {
  const status = order.value?.status
  if (status === 'PAID') {
    return { title: '等待门店确认制作', desc: '确认后订单将进入制作中并开始备餐。开始制作后，顾客将无法自助申请退款。', icon: Clock3 }
  }
  if (status === 'PREPARING') {
    return { title: '甜点正在制作中', desc: '备餐完成后，请标记为待取餐 / 待享用 / 配送中，系统会同步通知顾客。', icon: Clock3 }
  }
  if (status === 'READY') {
    return { title: '等待顾客取餐 / 享用 / 签收', desc: '顾客可自行确认完成，你也可以在确认履约后由后台完成订单。', icon: PackageCheck }
  }
  if (status === 'REFUNDING') {
    return { title: '有一笔退款申请待审核', desc: '请确认是否同意退款。同意后会释放预约时段和甜点库存；驳回后订单会回到待制作状态。', icon: RotateCcw }
  }
  return { title: '', desc: '', icon: Clock3 }
})

async function load(silent = false) {
  if (!silent) loading.value = true
  if (!silent) error.value = ''
  try {
    order.value = await adminOrderDetail(orderId.value)
  } catch (e) {
    if (!silent) {
      error.value = errorMessage(e)
      order.value = null
    }
  } finally {
    if (!silent) loading.value = false
  }
}

async function runAction(action: () => Promise<DessertOrder>, successMessage: string) {
  if (acting.value) return
  acting.value = true
  try {
    order.value = await action()
    ElMessage.success(successMessage)
  } catch (e) {
    ElMessage.error(errorMessage(e))
    await load(true)
  } finally {
    acting.value = false
  }
}

async function startPreparing() {
  try {
    await ElMessageBox.confirm('确认门店已收到订单并开始制作？开始制作后，顾客将无法自助申请退款。', '确认开始制作', {
      confirmButtonText: '确认接单并制作',
      cancelButtonText: '再等等',
      type: 'info',
    })
  } catch {
    return
  }
  if (!order.value) return
  await runAction(() => adminStartOrder(order.value!.id), '已确认订单，开始制作')
}

async function markReady() {
  try {
    await ElMessageBox.confirm('确认这份订单的甜点已经备好（或已交给配送员）了吗？', '标记为已备好', {
      confirmButtonText: '确认已备好',
      cancelButtonText: '还没好',
      type: 'info',
    })
  } catch {
    return
  }
  if (!order.value) return
  await runAction(() => adminReadyOrder(order.value!.id), '已标记为待取餐 / 待享用 / 配送中')
}

async function completeCurrent() {
  try {
    await ElMessageBox.confirm('确认顾客已经取餐、享用或签收，完成这笔订单吗？', '完成订单', {
      confirmButtonText: '确认完成',
      cancelButtonText: '再等等',
      type: 'info',
    })
  } catch {
    return
  }
  if (!order.value) return
  await runAction(() => adminCompleteOrder(order.value!.id), '订单已完成')
}

async function approveRefund() {
  let note = ''
  try {
    const result = await ElMessageBox.prompt(
      '同意退款后，预约时段与甜点库存会被释放，款项将原路退回（演示）。可以填写给顾客的处理说明（选填）。',
      '同意退款',
      {
        confirmButtonText: '确认同意退款',
        cancelButtonText: '再想想',
        inputPlaceholder: '选填，例如：已为您原路退回，期待下次再见',
        inputValidator: (value: string) => !value || value.trim().length <= 300 || '处理说明最多 300 个字符',
      },
    )
    note = String(result.value || '').trim()
  } catch {
    return
  }
  if (!order.value) return
  await runAction(() => adminApproveRefund(order.value!.id, note), '退款已通过（演示）')
}

async function rejectRefund() {
  let note = ''
  try {
    const result = await ElMessageBox.prompt(
      '驳回后订单会回到「待制作」状态，请填写给顾客的驳回说明（选填）。',
      '驳回退款申请',
      {
        confirmButtonText: '确认驳回申请',
        cancelButtonText: '再想想',
        inputPlaceholder: '选填，例如：已开始备餐，可为您保留时段或改期',
        inputValidator: (value: string) => !value || value.trim().length <= 300 || '处理说明最多 300 个字符',
      },
    )
    note = String(result.value || '').trim()
  } catch {
    return
  }
  if (!order.value) return
  await runAction(() => adminRejectRefund(order.value!.id, note), '退款申请已驳回')
}

watch(orderId, () => {
  void load()
})
onMounted(load)
</script>

<template>
  <div class="admin-order-detail">
    <router-link to="/admin/orders" class="admin-back-link"><ArrowLeft :size="15" /> 返回订单列表</router-link>

    <div v-if="loading" class="detail-skeletons">
      <div class="skeleton dh-skeleton"></div>
      <div class="detail-grid">
        <div class="detail-skeleton-main"><div class="skeleton ds-block"></div><div class="skeleton ds-block"></div></div>
        <div class="skeleton ds-aside"></div>
      </div>
    </div>

    <div v-else-if="error || !order" class="admin-card detail-missing">
      <h2>没有找到这笔订单</h2>
      <p>{{ error || '订单可能已被删除，或者编号不正确。' }}</p>
      <router-link to="/admin/orders" class="btn btn-primary btn-sm">返回订单列表</router-link>
    </div>

    <template v-else>
      <div class="admin-page-head detail-head">
        <div>
          <div class="eyebrow">ORDER MANAGEMENT · 订单详情</div>
          <h1>订单 {{ order.orderNo }}</h1>
          <p>{{ order.userName }} 于 {{ formatDateTime(order.createdAt) }} 下单 · 最近更新 {{ formatDateTime(order.updatedAt) }}</p>
        </div>
        <span class="status-pill big" :class="STATUS_META[order.status as OrderStatus].tone">{{ statusLabel(order) }}</span>
      </div>

      <div class="detail-grid">
        <div class="detail-main">
          <section v-if="showActions" class="admin-card action-card">
            <div class="action-copy">
              <span class="action-icon"><component :is="actionMeta.icon" :size="22" :stroke-width="1.5" /></span>
              <div>
                <h2>{{ actionMeta.title }}</h2>
                <p>{{ actionMeta.desc }}</p>
              </div>
            </div>
            <div class="action-buttons">
              <template v-if="order.status === 'PAID'">
                <el-button type="primary" :loading="acting" @click="startPreparing">确认接单并开始制作</el-button>
              </template>
              <template v-else-if="order.status === 'PREPARING'">
                <el-button type="primary" :loading="acting" @click="markReady"><PackageCheck :size="15" style="margin-right: 4px" /> 标记为已备好</el-button>
              </template>
              <template v-else-if="order.status === 'READY'">
                <el-button type="primary" :loading="acting" @click="completeCurrent"><CheckCircle2 :size="15" style="margin-right: 4px" /> 完成订单</el-button>
              </template>
              <template v-else-if="order.status === 'REFUNDING'">
                <el-button :loading="acting" @click="rejectRefund"><XCircle :size="15" style="margin-right: 4px" /> 驳回申请</el-button>
                <el-button type="primary" :loading="acting" @click="approveRefund"><RotateCcw :size="15" style="margin-right: 4px" /> 同意退款</el-button>
              </template>
            </div>
          </section>

          <section v-else-if="order.status === 'PENDING_PAYMENT'" class="admin-card passive-card">
            <span class="passive-icon"><Clock3 :size="19" :stroke-width="1.5" /></span>
            <div><strong>等待顾客完成支付</strong><p>超过 15 分钟未支付的订单会由系统自动取消，并释放时段与库存，无需手动处理。</p></div>
          </section>

          <section class="admin-card">
            <div class="admin-card-head">
              <div><h2 class="admin-card-title">甜点清单</h2><p class="admin-card-sub">共 {{ totalPieces }} 件 · {{ order.items?.length || 0 }} 款甜点</p></div>
              <span class="admin-chip wine">{{ fulfillmentLabel(order.fulfillment) }}</span>
            </div>
            <div class="admin-items">
              <div v-for="item in order.items || []" :key="item.id" class="admin-item">
                <div class="admin-item-thumb"><img :src="item.image" :alt="item.productName" /></div>
                <div class="admin-item-copy">
                  <span>{{ item.categoryName }}</span>
                  <strong>{{ item.productName }}</strong>
                  <p>{{ item.productSubtitle }}</p>
                </div>
                <div class="admin-item-price"><span>{{ money(item.price) }} × {{ item.quantity }}</span><strong>{{ money(item.subtotal) }}</strong></div>
              </div>
            </div>
            <div class="admin-amounts">
              <div><span>甜点小计</span><span>{{ moneyFixed(order.itemsAmount) }}</span></div>
              <div><span>配送费</span><span>{{ moneyFixed(order.deliveryFee) }}</span></div>
              <div class="grand"><span>订单实付</span><strong>{{ moneyFixed(order.payableAmount) }}</strong></div>
            </div>
          </section>

          <section class="admin-card">
            <div class="admin-card-head">
              <div><h2 class="admin-card-title">预约与顾客信息</h2><p class="admin-card-sub">以下信息均为下单时的快照，不会随菜单或门店信息变化</p></div>
            </div>
            <div class="info-grid">
              <div><span class="info-ico"><UserRound :size="17" :stroke-width="1.5" /></span><div><small>顾客</small><strong>{{ order.userName }}</strong><p>用户编号 #{{ order.userId }}</p></div></div>
              <div><span class="info-ico"><Phone :size="17" :stroke-width="1.5" /></span><div><small>联系电话</small><strong>{{ order.contactPhone || '未填写' }}</strong><p>{{ order.fulfillment === 'DELIVERY' ? '配送联系人' : '到店联系人' }}</p></div></div>
              <div class="info-wide"><span class="info-ico"><PackageCheck :size="17" :stroke-width="1.5" /></span><div><small>门店</small><strong>{{ order.storeName }}</strong><p>{{ order.storeAddress }} · {{ order.storePhone }}</p></div></div>
              <div><span class="info-ico"><Clock3 :size="17" :stroke-width="1.5" /></span><div><small>预约时段</small><strong>{{ formatDate(order.appointmentDate, true) }}</strong><p>{{ order.slotLabel }}<template v-if="order.partySize"> · {{ order.partySize }} 位到店</template></p></div></div>
              <div v-if="order.fulfillment === 'DELIVERY'"><span class="info-ico"><PackageCheck :size="17" :stroke-width="1.5" /></span><div><small>配送地址</small><strong>{{ order.contactName }}</strong><p>{{ order.addressSnapshot }}</p></div></div>
              <div v-else><span class="info-ico"><UserRound :size="17" :stroke-width="1.5" /></span><div><small>取餐联系人</small><strong>{{ order.contactName }}</strong><p>请按预约时段接待</p></div></div>
              <div v-if="order.remark" class="info-wide"><span class="info-ico"><MessageSquareText :size="17" :stroke-width="1.5" /></span><div><small>顾客备注</small><strong class="remark-strong">{{ order.remark }}</strong><p>请留意顾客的特别需求</p></div></div>
            </div>
          </section>

          <section class="admin-card">
            <div class="admin-card-head">
              <div><h2 class="admin-card-title">订单动态</h2><p class="admin-card-sub">完整操作日志与状态变化</p></div>
              <span class="admin-chip">{{ order.logs?.length || 0 }} 条记录</span>
            </div>
            <div class="admin-timeline">
              <div v-for="(log, index) in order.logs || []" :key="log.id" class="admin-timeline-row" :class="{ latest: index === (order.logs?.length || 0) - 1 }">
                <span class="admin-timeline-dot"></span>
                <div>
                  <div class="timeline-title"><strong>{{ log.title }}</strong><time>{{ formatDateTime(log.createdAt) }}</time></div>
                  <p>{{ log.detail }}</p>
                  <small>操作人：{{ log.operator }}</small>
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside class="detail-aside">
          <section class="admin-card">
            <div class="admin-card-head"><div><h2 class="admin-card-title">支付信息</h2></div></div>
            <dl class="pay-dl">
              <div><dt>支付状态</dt><dd>{{ ['PENDING_PAYMENT', 'CANCELLED'].includes(order.status) ? '未支付' : '已支付' }}</dd></div>
              <div><dt>支付方式</dt><dd>{{ order.payMethod ? payMethodLabel(order.payMethod) : '—' }}</dd></div>
              <div><dt>支付时间</dt><dd>{{ order.paidAt ? formatDateTime(order.paidAt) : '—' }}</dd></div>
              <div v-if="order.payments?.[0]"><dt>支付流水</dt><dd class="mono">{{ order.payments[0].paymentNo }}</dd></div>
              <div><dt>订单实付</dt><dd><b>{{ moneyFixed(order.payableAmount) }}</b></dd></div>
            </dl>
          </section>

          <section v-if="order.refundReason || order.refundNote || order.cancelReason" class="admin-card">
            <div class="admin-card-head"><div><h2 class="admin-card-title">退款 / 取消记录</h2></div></div>
            <dl class="pay-dl">
              <div v-if="order.refundReason"><dt>退款原因</dt><dd>{{ order.refundReason }}</dd></div>
              <div v-if="order.refundRequestedAt"><dt>申请时间</dt><dd>{{ formatDateTime(order.refundRequestedAt) }}</dd></div>
              <div v-if="order.refundNote"><dt>处理说明</dt><dd>{{ order.refundNote }}</dd></div>
              <div v-if="order.refundedAt"><dt>退款完成</dt><dd>{{ formatDateTime(order.refundedAt) }}</dd></div>
              <div v-if="order.cancelReason"><dt>取消原因</dt><dd>{{ order.cancelReason }}</dd></div>
              <div v-if="order.cancelledAt"><dt>取消时间</dt><dd>{{ formatDateTime(order.cancelledAt) }}</dd></div>
            </dl>
          </section>

          <section class="admin-card flow-card">
            <h3>操作流程</h3>
            <div class="flow-steps">
              <div class="done"><i>1</i><span>顾客支付，订单变为「待制作」</span></div>
              <div><i>2</i><span>门店接单，开始制作</span></div>
              <div><i>3</i><span>备好后标记待取餐 / 享用 / 配送</span></div>
              <div><i>4</i><span>顾客确认或后台完成订单</span></div>
            </div>
          </section>
        </aside>
      </div>
    </template>
  </div>
</template>

<style scoped>
.admin-back-link { display: inline-flex; align-items: center; gap: 5px; margin-bottom: 17px; color: var(--ink-soft); font-size: 12px; transition: color 0.2s ease; }
.admin-back-link:hover { color: var(--wine); }
.detail-head { margin-bottom: 19px; }
.detail-head h1 { font-size: clamp(25px, 2.8vw, 35px); word-break: break-all; }
.status-pill.big { flex-shrink: 0; margin-bottom: 5px; padding: 6px 14px; font-size: 12px; }
.detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) 315px; gap: 17px; align-items: start; }
.detail-main { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.detail-aside { display: flex; flex-direction: column; gap: 15px; position: sticky; top: 82px; }
.action-card { display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; border-color: rgba(124, 45, 62, 0.23); background: linear-gradient(100deg, #fffaf4 0%, #fbf2ec 100%); }
.action-copy { display: flex; align-items: flex-start; gap: 12px; flex: 1; min-width: 240px; }
.action-icon { display: grid; place-items: center; width: 41px; height: 41px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); }
.action-copy h2 { font-family: var(--font-serif); font-size: 21px; font-weight: 600; line-height: 1.4; }
.action-copy p { margin-top: 4px; color: var(--ink-soft); font-size: 11px; line-height: 1.75; max-width: 550px; }
.action-buttons { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; flex-shrink: 0; }
.passive-card { display: flex; gap: 11px; align-items: flex-start; padding: 15px 18px; background: #fcf6eb; border-color: rgba(200, 148, 88, 0.24); box-shadow: none; }
.passive-icon { display: grid; place-items: center; width: 32px; height: 32px; flex-shrink: 0; border-radius: 50%; background: rgba(255, 252, 246, 0.8); color: #956930; }
.passive-card strong { display: block; font-family: var(--font-serif); font-size: 17px; font-weight: 600; }
.passive-card p { margin-top: 3px; color: var(--ink-soft); font-size: 11px; line-height: 1.75; }
.admin-items { display: flex; flex-direction: column; }
.admin-item { display: flex; align-items: center; gap: 13px; padding: 12px 0; border-bottom: 1px solid var(--line); }
.admin-item:first-child { padding-top: 0; }
.admin-item:last-child { border-bottom: 0; padding-bottom: 13px; }
.admin-item-thumb { width: 61px; height: 61px; flex-shrink: 0; border-radius: 12px; overflow: hidden; background: var(--surface-warm); }
.admin-item-thumb img { width: 100%; height: 100%; object-fit: cover; }
.admin-item-copy { flex: 1; min-width: 0; }
.admin-item-copy span { display: block; color: var(--wine); font-size: 9px; font-weight: 700; letter-spacing: 0.08em; }
.admin-item-copy strong { display: block; margin-top: 2px; font-family: var(--font-serif); font-size: 18px; font-weight: 600; line-height: 1.45; }
.admin-item-copy p { margin-top: 1px; color: var(--ink-soft); font-size: 11px; }
.admin-item-price { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex-shrink: 0; }
.admin-item-price span { color: var(--ink-mute); font-size: 11px; }
.admin-item-price strong { font-family: var(--font-latin); font-size: 17px; font-weight: 700; }
.admin-amounts { display: flex; flex-direction: column; gap: 8px; padding-top: 15px; border-top: 1px solid var(--line); font-size: 12px; }
.admin-amounts > div { display: flex; justify-content: space-between; gap: 15px; }
.admin-amounts span:last-child { font-family: var(--font-latin); font-weight: 600; }
.admin-amounts .grand { align-items: baseline; margin-top: 4px; padding-top: 12px; border-top: 1px dashed var(--line); }
.admin-amounts .grand span:first-child { font-family: var(--font-serif); font-size: 16px; color: var(--ink); }
.admin-amounts .grand strong { color: var(--wine); font-family: var(--font-latin); font-size: 27px; font-weight: 700; }
.info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 17px 22px; }
.info-grid > div { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.info-grid .info-wide { grid-column: 1 / -1; }
.info-ico { display: grid; place-items: center; width: 32px; height: 32px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); color: var(--wine); }
.info-grid small { display: block; color: var(--ink-mute); font-size: 10px; letter-spacing: 0.03em; }
.info-grid strong { display: block; margin-top: 2px; font-family: var(--font-serif); font-size: 16px; font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
.info-grid strong.remark-strong { padding: 8px 10px; border-radius: 9px; background: var(--surface-soft); font-family: var(--font-sans); font-size: 12px; font-weight: 400; line-height: 1.8; }
.info-grid p { margin-top: 3px; color: var(--ink-soft); font-size: 11px; line-height: 1.75; overflow-wrap: anywhere; }
.admin-timeline-row { position: relative; display: flex; gap: 12px; padding-bottom: 18px; }
.admin-timeline-row:last-child { padding-bottom: 0; }
.admin-timeline-row::before { content: ""; position: absolute; left: 4px; top: 14px; bottom: -3px; width: 1px; background: var(--line); }
.admin-timeline-row:last-child::before { display: none; }
.admin-timeline-dot { position: relative; z-index: 1; width: 9px; height: 9px; flex-shrink: 0; margin-top: 5px; border-radius: 50%; background: #d4c5b8; }
.admin-timeline-row.latest .admin-timeline-dot { background: var(--wine); box-shadow: 0 0 0 4px rgba(124, 45, 62, 0.1); }
.admin-timeline-row > div { flex: 1; min-width: 0; }
.timeline-title { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.timeline-title strong { font-family: var(--font-serif); font-size: 16px; font-weight: 600; }
.timeline-title time { color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; white-space: nowrap; }
.admin-timeline-row p { margin-top: 3px; color: var(--ink-soft); font-size: 12px; line-height: 1.75; }
.admin-timeline-row small { display: inline-block; margin-top: 4px; color: var(--ink-mute); font-size: 10px; }
.pay-dl { display: flex; flex-direction: column; gap: 11px; margin: 0; }
.pay-dl > div { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; font-size: 12px; }
.pay-dl dt { color: var(--ink-mute); flex-shrink: 0; }
.pay-dl dd { margin: 0; color: var(--ink); text-align: right; line-height: 1.65; overflow-wrap: anywhere; }
.pay-dl dd b { color: var(--wine); font-family: var(--font-latin); font-size: 19px; }
.pay-dl dd.mono { font-family: var(--font-latin); font-size: 11px; }
.flow-card { background: rgba(255, 252, 246, 0.56); box-shadow: none; }
.flow-card h3 { font-family: var(--font-serif); font-size: 18px; font-weight: 600; margin-bottom: 13px; }
.flow-steps { display: flex; flex-direction: column; gap: 10px; }
.flow-steps > div { display: flex; align-items: center; gap: 8px; color: var(--ink-soft); font-size: 11px; line-height: 1.6; }
.flow-steps i { display: grid; place-items: center; width: 20px; height: 20px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; font-style: normal; font-weight: 700; }
.flow-steps .done { color: var(--ink); }
.flow-steps .done i { background: var(--wine-soft); color: var(--wine); }
.detail-skeletons { display: flex; flex-direction: column; gap: 17px; }
.dh-skeleton { height: 92px; width: 55%; }
.detail-skeleton-main { display: flex; flex-direction: column; gap: 16px; }
.ds-block { height: 290px; border-radius: 19px; }
.ds-aside { height: 280px; border-radius: 19px; }
.detail-missing { padding: 45px 25px; text-align: center; }
.detail-missing h2 { font-family: var(--font-serif); font-size: 26px; font-weight: 600; }
.detail-missing p { margin: 8px 0 19px; color: var(--ink-soft); font-size: 13px; }
@media (max-width: 1060px) {
  .detail-grid { grid-template-columns: 1fr; }
  .detail-aside { position: static; display: grid; grid-template-columns: 1fr 1fr; align-items: start; }
  .detail-aside .flow-card { grid-column: 1 / -1; }
}
@media (max-width: 680px) {
  .detail-head { align-items: flex-start; }
  .detail-head p { font-size: 11px; word-break: break-word; }
  .status-pill.big { margin-bottom: 0; }
  .action-buttons { width: 100%; }
  .action-buttons :deep(.el-button) { flex: 1; margin-left: 0; }
  .info-grid { grid-template-columns: 1fr; gap: 14px; }
  .info-grid .info-wide { grid-column: auto; }
  .detail-aside { grid-template-columns: 1fr; }
  .detail-aside .flow-card { grid-column: auto; }
  .admin-item-thumb { width: 52px; height: 52px; border-radius: 10px; }
  .admin-item-copy strong { font-size: 16px; }
  .admin-item-copy p { display: none; }
  .timeline-title { align-items: flex-start; flex-direction: column; gap: 2px; }
}
</style>
