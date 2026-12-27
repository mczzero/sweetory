<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Bike, Check, Clock3, RefreshCw, ShoppingBag, UtensilsCrossed } from 'lucide-vue-next'
import { getAvailability } from '@/api'
import type { BookingDraft, Fulfillment, SlotView } from '@/types'
import { useBookingStore } from '@/stores/booking'
import { addDaysISO, dateOptions, errorMessage, tagsOf } from '@/utils/format'

const props = withDefaults(defineProps<{ modelValue: BookingDraft; compact?: boolean }>(), { compact: false })
const emit = defineEmits<{ (e: 'update:modelValue', value: BookingDraft): void }>()

const booking = useBookingStore()
const slots = ref<SlotView[]>([])
const loadingSlots = ref(false)
const slotError = ref('')
const requestSeq = ref(0)
const initialDate = dateOptions()

const stores = computed(() => booking.stores)
const dates = computed(() =>
  initialDate.map((item, index) => {
    const [, m, d] = item.date.split('-').map(Number)
    return {
      ...item,
      main: index < 2 ? item.dayLabel : `${m}月${d}日`,
      sub: index < 2 ? `${m}月${d}日 · ${item.weekday}` : item.weekday,
    }
  }),
)

const modes: { value: Fulfillment; label: string; shortDesc: string; icon: typeof ShoppingBag }[] = [
  { value: 'PICKUP', label: '到店自取', shortDesc: '按时到店带走', icon: ShoppingBag },
  { value: 'DINE_IN', label: '到店享用', shortDesc: '留一张靠窗的桌', icon: UtensilsCrossed },
  { value: 'DELIVERY', label: '同城配送', shortDesc: '满 ¥88 免配送费', icon: Bike },
]

const remainingUnit = computed(() => (props.modelValue.mode === 'DINE_IN' ? '桌' : '单'))
const canGoTomorrow = computed(
  () => props.modelValue.date === initialDate[0]?.date && props.modelValue.date !== addDaysISO(initialDate[0].date, 7),
)

function update(patch: Partial<BookingDraft>) {
  emit('update:modelValue', { ...props.modelValue, ...patch })
}

function selectStore(storeId: number) {
  if (storeId === props.modelValue.storeId) return
  const store = stores.value.find((s) => s.id === storeId)
  update({ storeId, storeName: store?.name || '', slotId: null, slotLabel: '' })
}

function selectDate(date: string) {
  if (date === props.modelValue.date) return
  update({ date, slotId: null, slotLabel: '' })
}

function selectMode(mode: Fulfillment) {
  if (mode === props.modelValue.mode) return
  update({ mode, slotId: null, slotLabel: '' })
}

function selectSlot(slot: SlotView) {
  if (!slot.available) return
  update({ slotId: slot.id, slotLabel: slot.label })
}

function goTomorrow() {
  update({ date: addDaysISO(props.modelValue.date, 1), slotId: null, slotLabel: '' })
}

async function loadSlots() {
  const { storeId, date, mode } = props.modelValue
  if (!storeId || !date || !mode) {
    slots.value = []
    return
  }
  const seq = ++requestSeq.value
  loadingSlots.value = true
  slotError.value = ''
  try {
    const data = await getAvailability({ storeId, date, mode })
    if (seq !== requestSeq.value) return
    slots.value = data.slots
    if (props.modelValue.slotId) {
      const selected = data.slots.find((s) => s.id === props.modelValue.slotId)
      if (!selected || !selected.available) {
        update({ slotId: null, slotLabel: '' })
      } else if (selected.label !== props.modelValue.slotLabel) {
        update({ slotLabel: selected.label })
      }
    }
  } catch (error) {
    if (seq === requestSeq.value) {
      slots.value = []
      slotError.value = errorMessage(error)
    }
  } finally {
    if (seq === requestSeq.value) loadingSlots.value = false
  }
}

watch(
  () => [props.modelValue.storeId, props.modelValue.date, props.modelValue.mode],
  () => {
    void loadSlots()
  },
  { immediate: true },
)
</script>

<template>
  <div class="booking-picker" :class="{ compact }">
    <section class="picker-section">
      <div class="picker-heading">
        <span class="step-no">01</span>
        <div>
          <h3>选择门店</h3>
          <p>挑一家离你近、或想坐坐的小店</p>
        </div>
      </div>
      <div class="store-options">
        <button
          v-for="(store, index) in stores"
          :key="store.id"
          type="button"
          class="store-option"
          :class="{ active: store.id === modelValue.storeId }"
          @click="selectStore(store.id)"
        >
          <span class="store-no">0{{ index + 1 }}</span>
          <span class="store-main">
            <strong>{{ store.shortName }}</strong>
            <small>{{ store.district }} · {{ store.hours }}</small>
          </span>
          <span class="store-check"><Check :size="13" :stroke-width="2.6" /></span>
          <span class="store-tags">{{ tagsOf(store.tags).slice(0, 2).join(' · ') }}</span>
        </button>
      </div>
    </section>

    <section class="picker-section">
      <div class="picker-heading">
        <span class="step-no">02</span>
        <div>
          <h3>哪一天来</h3>
          <p>开放未来 8 天的预约</p>
        </div>
      </div>
      <div class="date-options" role="group" aria-label="预约日期">
        <button
          v-for="item in dates"
          :key="item.date"
          type="button"
          class="date-option"
          :class="{ active: item.date === modelValue.date }"
          @click="selectDate(item.date)"
        >
          <strong>{{ item.main }}</strong>
          <small>{{ item.sub }}</small>
        </button>
      </div>
    </section>

    <section class="picker-section">
      <div class="picker-heading">
        <span class="step-no">03</span>
        <div>
          <h3>怎么享用</h3>
          <p>自取、堂食或送到家，都可以</p>
        </div>
      </div>
      <div class="mode-options" role="group" aria-label="享用方式">
        <button
          v-for="item in modes"
          :key="item.value"
          type="button"
          class="mode-option"
          :class="{ active: item.value === modelValue.mode }"
          @click="selectMode(item.value)"
        >
          <span class="mode-icon"><component :is="item.icon" :size="19" :stroke-width="1.6" /></span>
          <span class="mode-copy">
            <strong>{{ item.label }}</strong>
            <small>{{ item.shortDesc }}</small>
          </span>
          <span class="mode-radio"><Check :size="11" :stroke-width="3" /></span>
        </button>
      </div>
    </section>

    <section class="picker-section slot-section">
      <div class="picker-heading">
        <span class="step-no">04</span>
        <div>
          <h3>选一个刚好的时间</h3>
          <p>每个时段名额有限，约满即止</p>
        </div>
      </div>
      <div v-if="loadingSlots" class="slot-skeletons" aria-label="正在查询可预约时段">
        <span v-for="i in 6" :key="i" class="skeleton"></span>
      </div>
      <div v-else-if="slotError" class="slot-empty">
        <p>{{ slotError }}</p>
        <button type="button" class="btn btn-outline btn-sm" @click="loadSlots">
          <RefreshCw :size="14" /> 重新查询
        </button>
      </div>
      <div v-else-if="slots.length === 0" class="slot-empty">
        <p>这一天的时段已经约满或打烊啦，换个日期再看看吧。</p>
        <button v-if="canGoTomorrow" type="button" class="btn btn-soft btn-sm" @click="goTomorrow">看看明天</button>
      </div>
      <div v-else class="slot-options" role="group" aria-label="预约时段">
        <button
          v-for="slot in slots"
          :key="slot.id"
          type="button"
          class="slot-option"
          :class="{ active: slot.id === modelValue.slotId }"
          :disabled="!slot.available"
          :aria-pressed="slot.id === modelValue.slotId"
          @click="selectSlot(slot)"
        >
          <span class="slot-time"><Clock3 :size="14" :stroke-width="1.6" />{{ slot.label }}</span>
          <small v-if="slot.available">余 {{ slot.remaining }} {{ remainingUnit }}</small>
          <small v-else>已约满</small>
          <span class="slot-check"><Check :size="12" :stroke-width="2.8" /></span>
        </button>
      </div>
      <p v-if="slots.some((s) => s.available)" class="slot-tip">到店享用每个时段最多容纳 3 桌；请按预约时段到店，我们为你保留 15 分钟。</p>
    </section>
  </div>
</template>

<style scoped>
.booking-picker {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 26px;
  box-shadow: var(--shadow-soft);
  overflow: hidden;
}
.picker-section { padding: 26px 28px 28px; border-bottom: 1px solid var(--line); }
.picker-section:last-child { border-bottom: 0; }
.picker-heading { display: flex; align-items: flex-start; gap: 13px; margin-bottom: 18px; }
.step-no {
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 1px solid rgba(124, 45, 62, 0.25);
  color: var(--wine);
  font-family: var(--font-latin);
  font-size: 12px;
  font-weight: 700;
}
.picker-heading h3 {
  font-family: var(--font-serif);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.35;
}
.picker-heading p { margin-top: 4px; color: var(--ink-soft); font-size: 12px; }
.store-options { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.store-option {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 16px 14px 13px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--surface);
  text-align: left;
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
}
.store-option:hover { border-color: rgba(124, 45, 62, 0.4); transform: translateY(-2px); }
.store-option.active { border-color: var(--wine); background: #fcf4f1; box-shadow: 0 0 0 3px rgba(124, 45, 62, 0.06); }
.store-no { color: var(--gold); font-family: var(--font-latin); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; }
.store-main { display: flex; flex-direction: column; gap: 3px; }
.store-main strong { font-family: var(--font-serif); font-size: 18px; font-weight: 600; color: var(--ink); }
.store-main small { color: var(--ink-soft); font-size: 11px; }
.store-tags { margin-top: 5px; color: var(--ink-mute); font-size: 10px; }
.store-check {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--wine);
  color: #fff8ec;
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.store-option.active .store-check { opacity: 1; transform: scale(1); }
.date-options {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 7px;
  scrollbar-width: thin;
}
.date-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 92px;
  height: 68px;
  padding: 0 10px;
  flex-shrink: 0;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--surface);
  transition: all 0.2s ease;
}
.date-option strong { font-size: 13px; font-weight: 600; white-space: nowrap; }
.date-option small { color: var(--ink-mute); font-size: 10px; white-space: nowrap; }
.date-option:hover { border-color: rgba(124, 45, 62, 0.4); }
.date-option.active { background: var(--wine); border-color: var(--wine); color: #fff8ec; box-shadow: 0 10px 20px rgba(124, 45, 62, 0.18); }
.date-option.active small { color: rgba(255, 248, 236, 0.72); }
.mode-options { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.mode-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 12px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--surface);
  text-align: left;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.mode-option:hover { border-color: rgba(124, 45, 62, 0.4); }
.mode-option.active { border-color: var(--wine); background: #fcf4f1; }
.mode-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--surface-warm);
  color: var(--wine);
}
.mode-option.active .mode-icon { background: var(--wine); color: #fff8ec; }
.mode-copy { display: flex; flex-direction: column; gap: 1px; }
.mode-copy strong { font-size: 13px; font-weight: 600; white-space: nowrap; }
.mode-copy small { color: var(--ink-soft); font-size: 10px; white-space: nowrap; }
.mode-radio {
  position: absolute;
  top: 9px;
  right: 9px;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--line-strong);
  color: transparent;
}
.mode-option.active .mode-radio { background: var(--wine); border-color: var(--wine); color: #fff8ec; }
.slot-options { display: grid; grid-template-columns: repeat(3, 1fr); gap: 11px; }
.slot-option {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  min-height: 68px;
  padding: 13px 14px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--surface);
  text-align: left;
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
}
.slot-option:hover:not(:disabled) { border-color: var(--wine); transform: translateY(-2px); }
.slot-option .slot-time { display: inline-flex; align-items: center; gap: 6px; font-family: var(--font-latin); font-size: 15px; font-weight: 700; letter-spacing: 0.01em; }
.slot-option small { color: var(--ink-soft); font-size: 11px; }
.slot-option.active { background: var(--wine); border-color: var(--wine); color: #fff8ec; box-shadow: 0 10px 20px rgba(124, 45, 62, 0.18); }
.slot-option.active small { color: rgba(255, 248, 236, 0.76); }
.slot-check { position: absolute; top: 10px; right: 10px; opacity: 0; transform: scale(0.5); transition: all 0.2s ease; }
.slot-option.active .slot-check { opacity: 1; transform: scale(1); }
.slot-option:disabled { background: var(--surface-soft); color: var(--ink-mute); border-style: dashed; cursor: not-allowed; }
.slot-option:disabled .slot-time { text-decoration: line-through; font-weight: 500; }
.slot-skeletons { display: grid; grid-template-columns: repeat(3, 1fr); gap: 11px; }
.slot-skeletons .skeleton { height: 68px; }
.slot-empty {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 16px;
  padding: 16px;
  border-radius: 14px;
  background: var(--surface-soft);
  color: var(--ink-soft);
  font-size: 13px;
}
.slot-empty p { flex: 1; min-width: 180px; }
.slot-tip { margin-top: 14px; color: var(--ink-mute); font-size: 11px; line-height: 1.7; }
.booking-picker.compact { box-shadow: none; }
.booking-picker.compact .picker-section { padding: 20px 20px 21px; }
.booking-picker.compact .picker-heading { margin-bottom: 14px; }
.booking-picker.compact .picker-heading h3 { font-size: 19px; }
.booking-picker.compact .store-tags { display: none; }
.booking-picker.compact .store-option { padding: 12px 11px 11px; }
.booking-picker.compact .store-main strong { font-size: 16px; }
.booking-picker.compact .mode-copy small { display: none; }
.booking-picker.compact .mode-option { padding: 10px; }
.booking-picker.compact .date-option { height: 60px; }
.booking-picker.compact .slot-option { min-height: 61px; padding: 11px 12px; }

@media (max-width: 720px) {
  .picker-section { padding: 20px 17px 22px; }
  .store-options { grid-template-columns: 1fr; }
  .store-option { flex-direction: row; align-items: center; flex-wrap: wrap; gap: 4px 8px; padding: 13px 14px; }
  .store-no { display: none; }
  .store-main { flex: 1; }
  .store-main small { display: inline; }
  .store-tags { width: 100%; margin-top: 0; }
  .mode-options { grid-template-columns: 1fr; gap: 8px; }
  .mode-option { padding: 10px 12px; }
  .mode-copy { flex: 1; flex-direction: row; align-items: baseline; gap: 8px; }
  .mode-copy small { display: inline; font-size: 10px; }
  .slot-options, .slot-skeletons { grid-template-columns: repeat(2, 1fr); }
  .slot-tip { font-size: 10px; }
  .booking-picker { border-radius: 22px; }
  .booking-picker.compact .mode-copy small { display: inline; }
}
</style>
