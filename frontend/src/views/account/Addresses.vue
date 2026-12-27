<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { MapPin, Pencil, Phone, Plus, Star, Trash2, UserRound } from 'lucide-vue-next'
import { deleteAddress, getAddresses, setDefaultAddress } from '@/api'
import type { Address } from '@/types'
import { errorMessage } from '@/utils/format'
import AccountNav from '@/components/AccountNav.vue'
import AddressDialog from '@/components/AddressDialog.vue'
import EmptyState from '@/components/EmptyState.vue'

const addresses = ref<Address[]>([])
const loading = ref(true)
const error = ref('')
const dialogOpen = ref(false)
const editing = ref<Address | null>(null)
const busyId = ref<number | null>(null)

async function load() {
  loading.value = true
  error.value = ''
  try {
    addresses.value = await getAddresses()
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = null
  dialogOpen.value = true
}

function openEdit(address: Address) {
  editing.value = address
  dialogOpen.value = true
}

async function onSaved() {
  await load()
}

async function makeDefault(address: Address) {
  if (busyId.value !== null || address.isDefault === 1) return
  busyId.value = address.id
  try {
    await setDefaultAddress(address.id)
    ElMessage.success('默认地址已更新')
    await load()
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    busyId.value = null
  }
}

async function remove(address: Address) {
  if (busyId.value !== null) return
  try {
    await ElMessageBox.confirm(`确定要删除「${address.contactName} · ${address.region}」这个收货地址吗？`, '删除地址', {
      confirmButtonText: '确认删除',
      cancelButtonText: '先留着',
      type: 'warning',
    })
  } catch {
    return
  }
  busyId.value = address.id
  try {
    await deleteAddress(address.id)
    ElMessage.success('收货地址已删除')
    await load()
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    busyId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="account-page page-shell">
    <div class="container">
      <header class="account-head">
        <div class="eyebrow">MY SWEETORY SPACE</div>
        <h1>我的甜序空间</h1>
        <p>把喜欢与偏好留在这里，每一次相见都更合心意。</p>
      </header>
      <div class="account-grid">
        <AccountNav />
        <div class="account-content">
          <section class="account-card">
            <div class="addr-head">
              <div>
                <span class="eyebrow no-rule">DELIVERY ADDRESSES</span>
                <h2>收货地址</h2>
                <p>同城配送时，可以在结算页直接选择这里的地址。最多保存 20 个。</p>
              </div>
              <button type="button" class="btn btn-primary" @click="openCreate"><Plus :size="16" /> 新增地址</button>
            </div>

            <div v-if="loading" class="addr-grid">
              <div v-for="i in 2" :key="i" class="skeleton addr-skeleton"></div>
            </div>

            <div v-else-if="error" class="addr-error">
              <p>{{ error }}</p>
              <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
            </div>

            <EmptyState
              v-else-if="addresses.length === 0"
              title="还没有收货地址"
              desc="添加一个常用地址，下次选择同城配送时会更方便。"
              :icon="MapPin"
            >
              <template #action>
                <button type="button" class="btn btn-primary" @click="openCreate"><Plus :size="16" /> 添加第一个地址</button>
              </template>
            </EmptyState>

            <div v-else class="addr-grid">
              <article v-for="address in addresses" :key="address.id" class="addr-card" :class="{ default: address.isDefault === 1 }">
                <div class="addr-card-top">
                  <div class="addr-tags">
                    <span v-if="address.isDefault === 1" class="pill wine"><Star :size="10" fill="currentColor" /> 默认地址</span>
                    <span v-if="address.tag" class="pill">{{ address.tag }}</span>
                  </div>
                  <span class="addr-pin"><MapPin :size="18" :stroke-width="1.5" /></span>
                </div>
                <div class="addr-contact">
                  <strong><UserRound :size="15" :stroke-width="1.6" /> {{ address.contactName }}</strong>
                  <span><Phone :size="13" :stroke-width="1.6" /> {{ address.phone }}</span>
                </div>
                <p class="addr-region">{{ address.region }}</p>
                <p class="addr-detail">{{ address.detail }}</p>
                <div class="addr-actions">
                  <button
                    v-if="address.isDefault !== 1"
                    type="button"
                    class="addr-action"
                    :disabled="busyId === address.id"
                    @click="makeDefault(address)"
                  >
                    <Star :size="13" /> 设为默认
                  </button>
                  <span v-else class="addr-action is-default"><Star :size="13" fill="currentColor" /> 当前默认</span>
                  <span class="addr-actions-right">
                    <button type="button" class="addr-action" :disabled="busyId === address.id" @click="openEdit(address)">
                      <Pencil :size="13" /> 编辑
                    </button>
                    <button type="button" class="addr-action danger" :disabled="busyId === address.id" @click="remove(address)">
                      <Trash2 :size="13" /> 删除
                    </button>
                  </span>
                </div>
              </article>
            </div>
          </section>
        </div>
      </div>
    </div>
    <AddressDialog v-model="dialogOpen" :address="editing" @saved="onSaved" />
  </div>
</template>

<style scoped>
.account-head { padding: 7px 0 29px; }
.account-head h1 { margin-top: 10px; font-family: var(--font-serif); font-size: clamp(36px, 4.4vw, 53px); font-weight: 600; line-height: 1.3; letter-spacing: -0.025em; }
.account-head p { margin-top: 11px; color: var(--ink-soft); font-size: 14px; }
.account-grid { display: grid; grid-template-columns: 248px minmax(0, 1fr); gap: 26px; align-items: start; }
.account-content { min-width: 0; }
.account-card { padding: 27px 28px 28px; border-radius: 23px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); }
.addr-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; margin-bottom: 24px; }
.addr-head h2 { margin-top: 6px; font-family: var(--font-serif); font-size: 26px; font-weight: 600; line-height: 1.35; }
.addr-head p { margin-top: 6px; max-width: 520px; color: var(--ink-soft); font-size: 12px; line-height: 1.75; }
.addr-head .btn { flex-shrink: 0; min-height: 40px; padding: 0 17px; font-size: 13px; margin-top: 4px; }
.addr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
.addr-card { position: relative; padding: 19px 18px 14px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); transition: border-color 0.2s ease, box-shadow 0.2s ease; }
.addr-card:hover { border-color: rgba(124, 45, 62, 0.28); box-shadow: 0 10px 24px rgba(70, 38, 25, 0.06); }
.addr-card.default { background: #fdf8f4; border-color: rgba(124, 45, 62, 0.28); }
.addr-card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-height: 27px; }
.addr-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.addr-tags .pill { padding: 3px 8px; font-size: 10px; gap: 3px; }
.addr-pin { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); color: var(--wine); }
.addr-contact { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 10px; margin-top: 16px; }
.addr-contact strong { display: inline-flex; align-items: center; gap: 5px; font-family: var(--font-serif); font-size: 18px; font-weight: 600; }
.addr-contact span { display: inline-flex; align-items: center; gap: 4px; color: var(--ink-soft); font-family: var(--font-latin); font-size: 12px; }
.addr-contact svg { color: var(--gold); }
.addr-region { margin-top: 13px; color: var(--ink-soft); font-size: 12px; }
.addr-detail { margin-top: 3px; font-family: var(--font-serif); font-size: 18px; font-weight: 500; line-height: 1.6; }
.addr-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--line); }
.addr-actions-right { display: inline-flex; align-items: center; gap: 4px; }
.addr-action { display: inline-flex; align-items: center; gap: 4px; padding: 4px 6px; border-radius: 7px; color: var(--ink-soft); font-size: 11px; transition: background 0.2s ease, color 0.2s ease; }
.addr-action:hover:not(:disabled) { background: var(--surface-warm); color: var(--wine); }
.addr-action.danger:hover:not(:disabled) { background: #f9e8ea; color: var(--berry); }
.addr-action.is-default { color: var(--wine); }
.addr-action:disabled { opacity: 0.5; }
.addr-error { display: flex; align-items: center; justify-content: space-between; gap: 15px; padding: 18px; border-radius: 14px; background: var(--surface-soft); color: var(--ink-soft); font-size: 13px; }
.addr-skeleton { height: 215px; border-radius: 18px; }
@media (max-width: 840px) {
  .account-grid { grid-template-columns: 1fr; gap: 16px; }
  .account-head { padding: 5px 0 20px; }
  .account-card { padding: 21px 17px 20px; border-radius: 20px; }
  .addr-head h2 { font-size: 23px; }
}
@media (max-width: 640px) {
  .addr-head { flex-direction: column; gap: 13px; }
  .addr-head .btn { margin-top: 0; }
  .addr-grid { grid-template-columns: 1fr; }
  .addr-card { padding: 16px 15px 12px; }
}
</style>
