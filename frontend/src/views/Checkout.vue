<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LoaderCircle,
  MapPin,
  Plus,
  ShieldCheck,
} from 'lucide-vue-next'
import { createOrder, getAddresses } from '@/api'
import type { Address, BookingDraft } from '@/types'
import { useCartStore } from '@/stores/cart'
import { useBookingStore } from '@/stores/booking'
import { errorMessage, fulfillmentLabel, money, moneyFixed } from '@/utils/format'
import BookingPicker from '@/components/BookingPicker.vue'
import QuantityStepper from '@/components/QuantityStepper.vue'
import AddressDialog from '@/components/AddressDialog.vue'
import EmptyState from '@/components/EmptyState.vue'

const router = useRouter()
const cart = useCartStore()
const booking = useBookingStore()

const loading = ref(true)
const loadError = ref('')
const draft = ref<BookingDraft | null>(null)
const addresses = ref<Address[]>([])
const selectedAddressId = ref<number | null>(null)
const remark = ref('')
const submitting = ref(false)
const addressDialogOpen = ref(false)
const idemKey = ref(createIdemKey())

function createIdemKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    // 非安全上下文使用时间戳兜底
  }
  return `sweet-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

const items = computed(() => (cart.view?.items || []).filter((item) => item.selected === 1 && item.available))
const totalPieces = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0))
const itemsAmount = computed(
  () => Math.round(items.value.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0) * 100) / 100,
)
const deliveryFee = computed(() =>
  draft.value?.mode === 'DELIVERY' && itemsAmount.value < 88 ? 6 : 0,
)
const total = computed(() => Math.round((itemsAmount.value + deliveryFee.value) * 100) / 100)
const selectedAddress = computed(() => addresses.value.find((item) => item.id === selectedAddressId.value) || null)
const deliveryAddressReady = computed(() => draft.value?.mode !== 'DELIVERY' || Boolean(selectedAddressId.value))
const canSubmit = computed(
  () => !submitting.value && items.value.length > 0 && Boolean(draft.value?.storeId && draft.value?.date && draft.value?.slotId) && deliveryAddressReady.value,
)
const submitHint = computed(() => {
  if (!items.value.length) return '购物袋里还没有选中可预约的甜点'
  if (!draft.value?.slotId) return '请先在上面选择一个可预约的时段'
  if (!deliveryAddressReady.value) return '同城配送请先选择收货地址'
  return ''
})

async function init() {
  loading.value = true
  loadError.value = ''
  try {
    await Promise.all([cart.fetch(), booking.ensureStores()])
    const addrList = await getAddresses().catch(() => [])
    addresses.value = addrList
    const defaultAddress = addrList.find((item) => item.isDefault === 1) || addrList[0]
    selectedAddressId.value = defaultAddress?.id ?? null
    if (items.value.length > 0) {
      draft.value = booking.newDraft()
      booking.saveDraft(draft.value)
    }
  } catch (error) {
    loadError.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}

watch(
  [draft, remark, selectedAddressId],
  () => {
    if (draft.value) booking.saveDraft(draft.value)
    idemKey.value = createIdemKey()
  },
  { deep: true },
)

function updateParty(value: number) {
  if (!draft.value) return
  draft.value = { ...draft.value, partySize: value }
}

async function onAddressSaved(saved: Address) {
  try {
    addresses.value = await getAddresses()
    selectedAddressId.value = saved.id
  } catch {
    addresses.value = [...addresses.value, saved]
    selectedAddressId.value = saved.id
  }
}

async function submit() {
  if (submitting.value) return
  if (!draft.value || !items.value.length) {
    ElMessage.warning('请先选择要预约的甜点')
    return
  }
  if (!draft.value.slotId || !draft.value.storeId) {
    ElMessage.warning('请先选择一个可预约的时段')
    return
  }
  if (draft.value.mode === 'DELIVERY' && !selectedAddressId.value) {
    ElMessage.warning('同城配送请先选择或新增一个收货地址')
    return
  }
  submitting.value = true
  try {
    const order = await createOrder(
      {
        fulfillment: draft.value.mode,
        storeId: draft.value.storeId,
        slotId: draft.value.slotId,
        partySize: draft.value.mode === 'DINE_IN' ? draft.value.partySize : null,
        addressId: draft.value.mode === 'DELIVERY' ? selectedAddressId.value : null,
        remark: remark.value.trim(),
      },
      idemKey.value,
    )
    await cart.fetch().catch(() => undefined)
    booking.clearDraft()
    ElMessage.success('订单已创建，请完成支付')
    await router.replace(`/pay/${order.id}`)
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    submitting.value = false
  }
}

onMounted(init)
</script>

<template>
  <div class="checkout-page page-shell">
    <div class="container">
      <router-link to="/cart" class="breadcrumb"><ArrowLeft :size="15" /> 返回购物袋</router-link>

      <header class="checkout-head">
        <div class="eyebrow">CONFIRM YOUR SWEET MOMENT</div>
        <h1>确认预约</h1>
        <p>选好的甜点与时段，再核对一次。确认后提交，就可以去支付啦。</p>
        <div class="checkout-steps" aria-label="下单步骤">
          <div class="checkout-step active"><span>01</span><strong>预约信息</strong></div>
          <i></i>
          <div class="checkout-step active"><span>02</span><strong>确认订单</strong></div>
          <i></i>
          <div class="checkout-step"><span>03</span><strong>完成支付</strong></div>
        </div>
      </header>

      <div v-if="loading" class="checkout-grid">
        <div class="checkout-loading-main">
          <div class="skeleton checkout-sk-block"></div>
          <div class="skeleton checkout-sk-block small"></div>
        </div>
        <div class="skeleton checkout-sk-aside"></div>
      </div>

      <EmptyState
        v-else-if="loadError"
        title="确认页暂时没有准备好"
        :desc="loadError"
        :icon="ShieldCheck"
      >
        <template #action>
          <button type="button" class="btn btn-primary" @click="init">再试一次</button>
        </template>
      </EmptyState>

      <EmptyState
        v-else-if="!draft || items.length === 0"
        title="还没有选好要预约的甜点"
        desc="先在菜单里挑几份想吃的甜点，再去购物袋勾选并来结算。"
        :icon="ShieldCheck"
      >
        <template #action>
          <router-link to="/cart" class="btn btn-primary">去购物袋看看</router-link>
          <router-link to="/menu" class="btn btn-outline" style="margin-left: 8px">去逛菜单</router-link>
        </template>
      </EmptyState>

      <div v-else class="checkout-grid">
        <div class="checkout-main">
          <section class="checkout-card">
            <div class="card-title-row">
              <span class="step-tag">01</span>
              <div>
                <h2>预约信息</h2>
                <p>门店、日期、方式和时段都可以在这里调整。</p>
              </div>
              <span class="current-mode-pill pill wine">{{ fulfillmentLabel(draft.mode) }}</span>
            </div>
            <BookingPicker v-model="draft" compact />

            <div v-if="draft.mode === 'DINE_IN'" class="party-row">
              <div>
                <strong>到店人数</strong>
                <p>方便我们为你留出合适的桌位，最多 8 人；更多人数请联系门店。</p>
              </div>
              <div class="party-control">
                <QuantityStepper :model-value="draft.partySize" :min="1" :max="8" @update:model-value="updateParty" />
                <span>位</span>
              </div>
            </div>

            <div v-if="draft.mode === 'DELIVERY'" class="address-section">
              <div class="address-head">
                <div>
                  <strong>送到哪里</strong>
                  <p>请选择本次配送的收货地址</p>
                </div>
                <button type="button" class="add-address-link" @click="addressDialogOpen = true">
                  <Plus :size="14" :stroke-width="2" /> 新增地址
                </button>
              </div>
              <div v-if="addresses.length" class="address-grid">
                <button
                  v-for="address in addresses"
                  :key="address.id"
                  type="button"
                  class="address-card"
                  :class="{ active: selectedAddressId === address.id }"
                  :aria-pressed="selectedAddressId === address.id"
                  @click="selectedAddressId = address.id"
                >
                  <span class="address-radio"><Check :size="11" :stroke-width="3" /></span>
                  <span class="address-person">
                    <strong>{{ address.contactName }}</strong>
                    <small>{{ address.phone }}</small>
                    <span v-if="address.isDefault === 1" class="pill wine">默认</span>
                    <span v-if="address.tag" class="pill">{{ address.tag }}</span>
                  </span>
                  <p>{{ address.region }} {{ address.detail }}</p>
                </button>
              </div>
              <div v-else class="no-address">
                <MapPin :size="17" :stroke-width="1.6" />
                <span>还没有收货地址，</span>
                <button type="button" @click="addressDialogOpen = true">添加一个收货地址</button>
              </div>
            </div>
          </section>

          <section class="checkout-card">
            <div class="card-title-row">
              <span class="step-tag">02</span>
              <div>
                <h2>确认甜点</h2>
                <p>这里只会结算购物袋中已勾选的甜点。</p>
              </div>
              <router-link to="/cart" class="edit-cart-link">修改购物袋 <ArrowRight :size="14" /></router-link>
            </div>
            <div class="checkout-items">
              <div v-for="item in items" :key="item.productId" class="checkout-item">
                <div class="checkout-thumb"><img :src="item.image" :alt="item.name" /></div>
                <div class="checkout-item-copy">
                  <span>{{ item.categoryName }}</span>
                  <strong>{{ item.name }}</strong>
                  <p>{{ item.subtitle }}</p>
                </div>
                <div class="checkout-item-price">
                  <span>{{ money(item.price) }} × {{ item.quantity }}</span>
                  <strong>{{ money(item.price * item.quantity) }}</strong>
                </div>
              </div>
            </div>
          </section>

          <section class="checkout-card note-card">
            <div class="card-title-row">
              <span class="step-tag">03</span>
              <div>
                <h2>给门店留句话</h2>
                <p>有忌口、餐具或特殊安排，都可以写在这里（选填）。</p>
              </div>
            </div>
            <textarea
              v-model="remark"
              class="field-input"
              maxlength="300"
              rows="3"
              placeholder="例如：少冰、需要两份餐具、想写一张生日小卡片…"
            ></textarea>
            <div class="note-counter">{{ remark.length }} / 300</div>
          </section>
        </div>

        <aside class="checkout-aside">
          <div class="checkout-summary">
            <h2>费用明细</h2>
            <div class="summary-items-preview">
              <div v-for="item in items" :key="item.productId">
                <span>{{ item.name }} <small>× {{ item.quantity }}</small></span>
                <span>{{ money(item.price * item.quantity) }}</span>
              </div>
            </div>
            <div class="summary-lines">
              <div><span>甜点小计（{{ totalPieces }} 件）</span><span>{{ money(itemsAmount) }}</span></div>
              <div>
                <span>配送费</span>
                <span v-if="draft.mode === 'DELIVERY'">{{ deliveryFee === 0 ? '满 ¥88 已免配送费' : money(deliveryFee) }}</span>
                <span v-else>¥0（{{ fulfillmentLabel(draft.mode) }}）</span>
              </div>
            </div>
            <div class="checkout-total">
              <span>应付合计</span>
              <strong>{{ moneyFixed(total) }}</strong>
            </div>
            <button type="button" class="btn btn-primary btn-lg btn-block" :disabled="!canSubmit" @click="submit">
              <LoaderCircle v-if="submitting" :size="18" class="spin" />
              提交订单 · {{ money(total) }}
            </button>
            <p v-if="submitHint" class="submit-hint warning">{{ submitHint }}</p>
            <p v-else class="submit-hint">提交后请在 15 分钟内完成支付，超时自动取消并释放时段与库存。</p>
            <div class="safe-pay"><ShieldCheck :size="15" :stroke-width="1.6" /> 演示支付 · 不会产生真实扣款</div>
          </div>

          <div class="checkout-side-note">
            <div class="side-note-mark">甜</div>
            <p>预约时段会为你保留 15 分钟，<br />请按约定时间到店，慢慢享用。</p>
          </div>
        </aside>
      </div>
    </div>

    <AddressDialog v-model="addressDialogOpen" @saved="onAddressSaved" />
  </div>
</template>

<style scoped>
.checkout-page { padding-top: 25px; }
.checkout-head { padding: 9px 0 28px; }
.checkout-head h1 { margin-top: 10px; font-family: var(--font-serif); font-size: clamp(38px, 4.6vw, 57px); font-weight: 600; line-height: 1.25; letter-spacing: -0.025em; }
.checkout-head p { margin-top: 11px; color: var(--ink-soft); font-size: 14px; }
.checkout-steps { display: flex; align-items: center; gap: 12px; margin-top: 22px; width: fit-content; max-width: 100%; }
.checkout-step { display: inline-flex; align-items: center; gap: 7px; color: var(--ink-mute); font-size: 12px; white-space: nowrap; }
.checkout-step span { font-family: var(--font-latin); font-size: 11px; font-weight: 700; }
.checkout-step.active { color: var(--wine); }
.checkout-step.active strong { font-weight: 700; }
.checkout-steps i { width: 30px; height: 1px; background: var(--line-strong); }
.checkout-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 26px; align-items: start; }
.checkout-main { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.checkout-card { padding: 24px 24px 25px; border-radius: 24px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); }
.card-title-row { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 19px; }
.step-tag { display: grid; place-items: center; width: 33px; height: 33px; flex-shrink: 0; border-radius: 50%; background: var(--wine); color: #fff6e9; font-family: var(--font-latin); font-size: 12px; font-weight: 700; }
.card-title-row h2 { font-family: var(--font-serif); font-size: 24px; font-weight: 600; line-height: 1.3; }
.card-title-row p { margin-top: 4px; color: var(--ink-soft); font-size: 12px; }
.card-title-row .current-mode-pill { margin-left: auto; flex-shrink: 0; margin-top: 4px; }
.edit-cart-link { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding-top: 5px; flex-shrink: 0; color: var(--wine); font-size: 12px; font-weight: 600; }
.checkout-card :deep(.booking-picker) { box-shadow: none; border-radius: 18px; }
.party-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-top: 15px; padding: 15px 17px; border-radius: 15px; background: var(--surface-soft); }
.party-row strong, .address-head strong { display: block; font-family: var(--font-serif); font-size: 17px; font-weight: 600; }
.party-row p, .address-head p { margin-top: 2px; color: var(--ink-soft); font-size: 11px; line-height: 1.65; }
.party-control { display: flex; align-items: center; gap: 8px; flex-shrink: 0; color: var(--ink-soft); font-size: 13px; }
.address-section { margin-top: 16px; padding-top: 18px; border-top: 1px solid var(--line); }
.address-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 12px; }
.add-address-link { display: inline-flex; align-items: center; gap: 4px; padding: 6px 11px; border-radius: 999px; background: var(--wine-soft); color: var(--wine); font-size: 12px; font-weight: 600; flex-shrink: 0; transition: background 0.2s ease; }
.add-address-link:hover { background: #ead0d3; }
.address-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.address-card { position: relative; display: block; padding: 14px 14px 13px 39px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); text-align: left; transition: border-color 0.2s ease, background 0.2s ease; }
.address-card:hover { border-color: rgba(124, 45, 62, 0.36); }
.address-card.active { border-color: var(--wine); background: #fcf4f1; box-shadow: 0 0 0 3px rgba(124, 45, 62, 0.06); }
.address-radio { position: absolute; top: 17px; left: 14px; display: grid; place-items: center; width: 17px; height: 17px; border-radius: 50%; border: 1px solid var(--line-strong); color: transparent; }
.address-card.active .address-radio { border-color: var(--wine); background: var(--wine); color: #fff8ec; }
.address-person { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; }
.address-person strong { font-size: 13px; font-weight: 700; }
.address-person small { color: var(--ink-soft); font-family: var(--font-latin); font-size: 12px; }
.address-person .pill { padding: 2px 7px; font-size: 9px; }
.address-card p { margin-top: 7px; color: var(--ink-soft); font-size: 12px; line-height: 1.7; }
.no-address { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 14px; border-radius: 13px; background: var(--surface-soft); color: var(--ink-soft); font-size: 12px; }
.no-address svg { color: var(--wine); }
.no-address button { color: var(--wine); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.checkout-items { display: flex; flex-direction: column; }
.checkout-item { display: flex; align-items: center; gap: 13px; padding: 13px 0; border-bottom: 1px solid var(--line); }
.checkout-item:first-child { padding-top: 1px; }
.checkout-item:last-child { padding-bottom: 0; border-bottom: 0; }
.checkout-thumb { width: 64px; height: 64px; flex-shrink: 0; border-radius: 12px; overflow: hidden; background: var(--surface-warm); }
.checkout-thumb img { width: 100%; height: 100%; object-fit: cover; }
.checkout-item-copy { flex: 1; min-width: 0; }
.checkout-item-copy span { display: block; color: var(--wine); font-size: 9px; font-weight: 700; letter-spacing: 0.08em; }
.checkout-item-copy strong { display: block; margin-top: 2px; font-family: var(--font-serif); font-size: 18px; font-weight: 600; line-height: 1.4; }
.checkout-item-copy p { margin-top: 1px; color: var(--ink-soft); font-size: 11px; }
.checkout-item-price { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
.checkout-item-price span { color: var(--ink-mute); font-size: 11px; }
.checkout-item-price strong { font-family: var(--font-latin); font-size: 17px; font-weight: 700; }
.note-card { position: relative; }
.note-card .field-input { min-height: 97px; border-radius: 13px; background: var(--surface-soft); }
.note-counter { margin-top: 5px; color: var(--ink-mute); font-family: var(--font-latin); font-size: 11px; text-align: right; }
.checkout-aside { display: flex; flex-direction: column; gap: 15px; position: sticky; top: 102px; }
.checkout-summary { padding: 24px 23px 21px; border-radius: 24px; background: #2c1b1e; color: rgba(255, 246, 233, 0.78); box-shadow: 0 18px 42px rgba(49, 26, 26, 0.22); }
.checkout-summary h2 { color: #fff7ea; font-family: var(--font-serif); font-size: 24px; font-weight: 500; }
.summary-items-preview { display: flex; flex-direction: column; gap: 8px; margin-top: 18px; padding-bottom: 15px; border-bottom: 1px solid rgba(255, 246, 233, 0.13); }
.summary-items-preview > div { display: flex; justify-content: space-between; gap: 13px; color: rgba(255, 246, 233, 0.7); font-size: 12px; }
.summary-items-preview small { color: rgba(255, 246, 233, 0.4); font-family: var(--font-latin); }
.summary-items-preview span:last-child { color: rgba(255, 246, 233, 0.94); font-family: var(--font-latin); flex-shrink: 0; }
.checkout-summary .summary-lines { display: flex; flex-direction: column; gap: 9px; padding: 15px 0 17px; border-bottom: 1px solid rgba(255, 246, 233, 0.13); font-size: 12px; }
.checkout-summary .summary-lines > div { display: flex; justify-content: space-between; gap: 14px; }
.checkout-summary .summary-lines span:last-child { color: rgba(255, 246, 233, 0.92); text-align: right; }
.checkout-total { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 18px 0 18px; }
.checkout-total span { color: rgba(255, 246, 233, 0.8); font-family: var(--font-serif); font-size: 17px; }
.checkout-total strong { color: #fff7ea; font-family: var(--font-latin); font-size: 32px; font-weight: 700; letter-spacing: -0.02em; }
.checkout-summary .btn-primary { background: #fff6e9; color: var(--wine-dark); box-shadow: none; }
.checkout-summary .btn-primary:hover:not(:disabled) { background: #fff; }
.submit-hint { margin-top: 11px; color: rgba(255, 246, 233, 0.45); font-size: 10px; line-height: 1.7; text-align: center; }
.submit-hint.warning { color: #f1c792; }
.safe-pay { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 16px; padding-top: 13px; border-top: 1px solid rgba(255, 246, 233, 0.11); color: rgba(255, 246, 233, 0.42); font-size: 10px; }
.checkout-side-note { display: flex; align-items: center; gap: 11px; padding: 3px 6px; color: var(--ink-soft); }
.side-note-mark { display: grid; place-items: center; width: 35px; height: 35px; flex-shrink: 0; border-radius: 50%; border: 1px solid rgba(124, 45, 62, 0.3); color: var(--wine); font-family: var(--font-serif); font-size: 15px; }
.checkout-side-note p { font-family: var(--font-serif); font-size: 13px; line-height: 1.8; }
.checkout-loading-main { display: flex; flex-direction: column; gap: 18px; }
.checkout-sk-block { height: 600px; border-radius: 24px; }
.checkout-sk-block.small { height: 250px; }
.checkout-sk-aside { height: 410px; border-radius: 24px; }

@media (max-width: 1040px) {
  .checkout-grid { grid-template-columns: minmax(0, 1fr) 305px; gap: 19px; }
  .checkout-card { padding: 21px 19px 22px; }
  .card-title-row h2 { font-size: 22px; }
  .address-grid { grid-template-columns: 1fr; }
}
@media (max-width: 880px) {
  .checkout-grid { grid-template-columns: 1fr; }
  .checkout-aside { position: static; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  .checkout-side-note { padding-top: 20px; }
}
@media (max-width: 680px) {
  .checkout-page { padding-top: 17px; }
  .checkout-head { padding-bottom: 21px; }
  .checkout-head h1 { font-size: 38px; }
  .checkout-head p { font-size: 13px; }
  .checkout-steps { gap: 7px; margin-top: 16px; }
  .checkout-step { font-size: 11px; gap: 4px; }
  .checkout-step span { font-size: 10px; }
  .checkout-steps i { width: 12px; }
  .checkout-card { border-radius: 20px; padding: 18px 14px 19px; }
  .card-title-row { gap: 9px; margin-bottom: 15px; }
  .step-tag { width: 29px; height: 29px; font-size: 11px; }
  .card-title-row h2 { font-size: 21px; }
  .card-title-row p { font-size: 11px; }
  .card-title-row .current-mode-pill { display: none; }
  .edit-cart-link { font-size: 11px; }
  .checkout-card :deep(.booking-picker .picker-section) { padding: 17px 11px 18px; }
  .checkout-card :deep(.booking-picker .store-options) { grid-template-columns: 1fr; }
  .checkout-card :deep(.booking-picker .slot-options) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .party-row { align-items: flex-start; flex-direction: column; gap: 11px; padding: 13px; }
  .address-head { align-items: flex-start; }
  .checkout-item { gap: 10px; }
  .checkout-thumb { width: 52px; height: 52px; border-radius: 10px; }
  .checkout-item-copy strong { font-size: 16px; }
  .checkout-item-copy p { display: none; }
  .checkout-item-price strong { font-size: 15px; }
  .checkout-aside { grid-template-columns: 1fr; }
  .checkout-summary { border-radius: 21px; padding: 21px 18px 18px; }
  .checkout-side-note { display: none; }
  .checkout-sk-block { height: 520px; }
}
</style>
