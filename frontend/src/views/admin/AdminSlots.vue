<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { CalendarClock, Clock3, RefreshCw, Store } from 'lucide-vue-next'
import { adminSlots, adminUpdateSlot, getStores } from '@/api'
import type { AdminSlotsData, SlotView, Store as StoreType } from '@/types'
import { dateOptions, errorMessage, formatDate, fulfillmentLabel } from '@/utils/format'

const stores = ref<StoreType[]>([])
const selectedStoreId = ref(0)
const dateList = dateOptions(8)
const selectedDate = ref(dateList[0]?.date || '')
const data = ref<AdminSlotsData | null>(null)
const loading = ref(true)
const error = ref('')
const initialized = ref(false)

const dialogOpen = ref(false)
const editing = ref<SlotView | null>(null)
const editForm = reactive({ capacity: 1, status: 1 })
const saving = ref(false)
const editError = ref('')

const summary = computed(() => {
  const slots = data.value?.slots || []
  return {
    total: slots.length,
    booked: slots.reduce((sum, slot) => sum + slot.booked, 0),
    remaining: slots.reduce((sum, slot) => sum + slot.remaining, 0),
    closed: slots.filter((slot) => slot.status !== 1).length,
  }
})

async function load() {
  if (!selectedStoreId.value) return
  loading.value = true
  error.value = ''
  try {
    data.value = await adminSlots({ storeId: selectedStoreId.value, date: selectedDate.value })
  } catch (e) {
    error.value = errorMessage(e)
    data.value = null
  } finally {
    loading.value = false
  }
}

function chooseDate(date: string) {
  if (date === selectedDate.value) return
  selectedDate.value = date
  if (initialized.value) void load()
}

function usage(slot: SlotView): string {
  if (!slot.capacity) return '0%'
  return `${Math.min(100, Math.round((slot.booked / slot.capacity) * 100))}%`
}

function openEdit(slot: SlotView) {
  editing.value = slot
  editForm.capacity = slot.capacity
  editForm.status = slot.status
  editError.value = ''
  dialogOpen.value = true
}

async function saveSlot() {
  if (!editing.value || saving.value) return
  editError.value = ''
  if (!Number.isFinite(editForm.capacity) || editForm.capacity < editing.value.booked) {
    editError.value = `容量不能低于已预约的 ${editing.value.booked} 份`
    return
  }
  if (editForm.capacity > 99) {
    editError.value = '容量不能超过 99'
    return
  }
  saving.value = true
  try {
    await adminUpdateSlot(editing.value.id, { capacity: Number(editForm.capacity), status: Number(editForm.status) })
    ElMessage.success('时段设置已保存')
    dialogOpen.value = false
    await load()
  } catch (e) {
    editError.value = errorMessage(e)
  } finally {
    saving.value = false
  }
}

watch(selectedStoreId, () => {
  if (initialized.value) void load()
})

onMounted(async () => {
  try {
    stores.value = await getStores()
    if (stores.value.length) selectedStoreId.value = stores.value[0].id
    initialized.value = true
    await load()
  } catch (e) {
    error.value = errorMessage(e)
    loading.value = false
    initialized.value = true
  }
})
</script>

<template>
  <div class="admin-slots">
    <div class="admin-page-head">
      <div>
        <h1>预约时段</h1>
        <p>查看并调整未来 8 天各门店、各享用方式的时段容量与开放状态。系统每日 00:05 自动补齐新一天。</p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-outline btn-sm" :disabled="loading" @click="load">
          <RefreshCw :size="14" :class="{ spin: loading }" /> 刷新
        </button>
      </div>
    </div>

    <div class="admin-filter-bar slots-filter">
      <span class="admin-filter-label">门店</span>
      <el-select v-model="selectedStoreId" style="width: 186px" aria-label="选择门店">
        <el-option v-for="store in stores" :key="store.id" :label="store.name" :value="store.id" />
      </el-select>
      <span class="admin-filter-label date-label">日期</span>
      <div class="day-chips">
        <button
          v-for="(day, index) in dateList"
          :key="day.date"
          type="button"
          class="day-chip"
          :class="{ active: selectedDate === day.date }"
          @click="chooseDate(day.date)"
        >
          {{ index === 0 ? '今天' : index === 1 ? '明天' : day.week }}
          <small>{{ day.date.slice(5) }}</small>
        </button>
      </div>
    </div>

    <div v-if="error" class="admin-error-box">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
    </div>

    <div v-if="loading && !data" class="slots-loading">
      <div class="skeleton slots-store-skeleton"></div>
      <div class="skeleton slots-table-skeleton"></div>
    </div>

    <template v-else-if="data">
      <section class="admin-card slots-store-card">
        <div class="slots-store-copy">
          <span class="store-mark"><Store :size="21" :stroke-width="1.5" /></span>
          <div>
            <h2>{{ data.store.name }}</h2>
            <p>{{ data.store.address }} · {{ data.store.hours }}</p>
          </div>
        </div>
        <div class="slot-stats">
          <div><span>时段总数</span><strong>{{ summary.total }}</strong></div>
          <div><span>已预约</span><strong>{{ summary.booked }}</strong></div>
          <div><span>剩余名额</span><strong>{{ summary.remaining }}</strong></div>
          <div><span>已关闭</span><strong>{{ summary.closed }}</strong></div>
        </div>
      </section>

      <section class="admin-table-card">
        <div class="admin-table-toolbar">
          <strong>{{ formatDate(selectedDate, true) }} 的预约时段</strong>
          <span>自取每单占 1 个名额 · 堂食每桌占 1 个名额 · 配送每单占 1 个名额</span>
        </div>
        <div v-if="data.slots.length === 0" class="admin-empty">
          <strong>这一天的时段还没有生成</strong>
          请刷新页面或切换到其他日期查看。
        </div>
        <div v-else class="admin-table-wrap">
          <el-table :data="data.slots" style="width: 100%">
            <el-table-column label="享用方式" width="118">
              <template #default="{ row }">
                <span class="admin-chip" :class="row.mode === 'DINE_IN' ? 'wine' : row.mode === 'DELIVERY' ? 'sage' : 'gold'">{{ fulfillmentLabel(row.mode) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="预约时段" min-width="175">
              <template #default="{ row }">
                <span class="slot-time"><Clock3 :size="15" :stroke-width="1.6" /> {{ row.label }}</span>
              </template>
            </el-table-column>
            <el-table-column label="预约进度" min-width="230">
              <template #default="{ row }">
                <div class="slot-progress">
                  <div class="slot-progress-head">
                    <span>已预约 <b>{{ row.booked }}</b> / 容量 {{ row.capacity }}</span>
                    <small :class="{ full: row.remaining === 0 }">{{ row.remaining === 0 ? '已约满' : `余 ${row.remaining} 个` }}</small>
                  </div>
                  <div class="slot-bar"><i :style="{ width: usage(row) }" :class="{ full: row.remaining === 0 }"></i></div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="开放状态" width="108">
              <template #default="{ row }">
                <span class="admin-chip" :class="row.status === 1 ? 'sage' : 'muted'">{{ row.status === 1 ? '开放预约' : '已关闭' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="104" align="right" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openEdit(row)">调整设置</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </section>
    </template>

    <el-dialog v-model="dialogOpen" title="调整预约时段" width="min(450px, 92vw)" append-to-body :close-on-click-modal="false">
      <template v-if="editing">
        <div class="slot-dialog-summary">
          <span class="admin-chip wine">{{ fulfillmentLabel(editing.mode) }}</span>
          <strong>{{ formatDate(editing.slotDate, true) }} · {{ editing.label }}</strong>
          <p>当前已预约 {{ editing.booked }} 份，容量不能低于已预约数量。</p>
        </div>
        <div class="slot-dialog-form">
          <div class="form-field">
            <label class="field-label">可预约容量 <span class="optional">最多 99</span></label>
            <el-input-number v-model="editForm.capacity" :min="editing.booked" :max="99" :step="1" controls-position="right" style="width: 100%" />
          </div>
          <div class="form-field">
            <label class="field-label">开放状态</label>
            <div class="slot-switch-line"><el-switch v-model="editForm.status" :active-value="1" :inactive-value="0" active-text="开放预约" inactive-text="关闭该时段" /></div>
          </div>
          <p v-if="editError" class="slot-edit-error">{{ editError }}</p>
          <p class="slot-edit-hint">调整只影响当前日期的这个时段，不会修改其他日期或同门店的其他时段。</p>
        </div>
      </template>
      <template #footer>
        <div class="slot-dialog-footer">
          <el-button @click="dialogOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="saveSlot">保存设置</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.slots-filter { align-items: flex-start; }
.date-label { margin-left: 12px; padding-top: 9px; }
.day-chips { display: flex; flex-wrap: wrap; gap: 6px; flex: 1; }
.day-chip { display: flex; align-items: center; gap: 5px; padding: 6px 11px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink-soft); font-size: 11px; white-space: nowrap; transition: all 0.2s ease; }
.day-chip small { color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; }
.day-chip:hover { border-color: rgba(124, 45, 62, 0.36); color: var(--wine); }
.day-chip.active { background: var(--wine); border-color: var(--wine); color: #fff8ec; font-weight: 600; }
.day-chip.active small { color: rgba(255, 248, 236, 0.66); }
.slots-loading { display: flex; flex-direction: column; gap: 15px; }
.slots-store-skeleton { height: 101px; }
.slots-table-skeleton { height: 420px; }
.slots-store-card { display: flex; align-items: center; justify-content: space-between; gap: 22px; margin-bottom: 15px; flex-wrap: wrap; padding: 18px 21px; }
.slots-store-copy { display: flex; align-items: center; gap: 12px; min-width: 220px; }
.store-mark { display: grid; place-items: center; width: 42px; height: 42px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); }
.slots-store-copy h2 { font-family: var(--font-serif); font-size: 22px; font-weight: 600; line-height: 1.35; }
.slots-store-copy p { margin-top: 3px; color: var(--ink-soft); font-size: 11px; }
.slot-stats { display: flex; align-items: center; gap: 26px; flex-wrap: wrap; }
.slot-stats > div { display: flex; flex-direction: column; gap: 2px; min-width: 49px; }
.slot-stats span { color: var(--ink-mute); font-size: 10px; white-space: nowrap; }
.slot-stats strong { color: var(--ink); font-family: var(--font-latin); font-size: 21px; font-weight: 700; line-height: 1.25; }
.slot-stats > div:nth-child(2) strong { color: var(--wine); }
.slot-time { display: inline-flex; align-items: center; gap: 6px; color: var(--ink); font-family: var(--font-latin); font-size: 15px; font-weight: 700; white-space: nowrap; }
.slot-time svg { color: var(--gold); }
.slot-progress { display: flex; flex-direction: column; gap: 6px; min-width: 180px; }
.slot-progress-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; color: var(--ink-soft); font-size: 11px; }
.slot-progress-head b { color: var(--ink); font-family: var(--font-latin); font-size: 13px; }
.slot-progress-head small { color: var(--ink-mute); font-size: 10px; }
.slot-progress-head small.full { color: var(--berry); font-weight: 600; }
.slot-bar { height: 6px; overflow: hidden; border-radius: 999px; background: #ede5da; }
.slot-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #d2aa74, #b88d55); transition: width 0.3s ease; }
.slot-bar i.full { background: linear-gradient(90deg, #b9596c, #8a3346); }
.slot-dialog-summary { padding: 13px 14px; border-radius: 12px; background: var(--surface-soft); margin-bottom: 18px; }
.slot-dialog-summary strong { display: block; margin-top: 7px; font-family: var(--font-serif); font-size: 19px; font-weight: 600; }
.slot-dialog-summary p { margin-top: 3px; color: var(--ink-soft); font-size: 11px; }
.slot-dialog-form { display: flex; flex-direction: column; gap: 17px; }
.slot-switch-line { display: flex; align-items: center; height: 32px; }
.slot-edit-error { margin: 0; padding: 8px 10px; border-radius: 9px; background: #fbebed; color: #993447; font-size: 11px; }
.slot-edit-hint { margin: 0; color: var(--ink-mute); font-size: 10px; line-height: 1.7; }
.slot-dialog-footer { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 800px) {
  .slot-stats { gap: 18px; }
  .slots-store-card { gap: 14px; }
  .date-label { margin-left: 0; }
}
@media (max-width: 680px) {
  .slots-filter .date-label { flex-basis: 100%; padding-top: 3px; }
  .day-chips { flex: 1 1 100%; flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; }
  .day-chip { flex-shrink: 0; }
  .slot-stats { width: 100%; justify-content: space-between; gap: 9px; }
  .slot-stats strong { font-size: 19px; }
  .slots-store-card { padding: 15px 14px; }
}
</style>
