import { defineStore } from 'pinia'
import { getStores } from '@/api'
import type { BookingDraft, Store } from '@/types'
import { addDaysISO, todayISO } from '@/utils/format'

const DRAFT_KEY = 'sweetory_booking_draft'

function loadStoredDraft(): BookingDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as BookingDraft
    if (!draft || !draft.date || !draft.mode) return null
    const today = todayISO()
    if (draft.date < today || draft.date > addDaysISO(today, 7)) return null
    return draft
  } catch {
    return null
  }
}

export const useBookingStore = defineStore('booking', {
  state: () => ({
    stores: [] as Store[],
    storesLoaded: false,
    draft: loadStoredDraft() as BookingDraft | null,
  }),
  getters: {
    selectedStore: (state) => state.stores.find((s) => s.id === state.draft?.storeId) || null,
  },
  actions: {
    async ensureStores(force = false) {
      if (this.storesLoaded && !force) return this.stores
      this.stores = await getStores()
      this.storesLoaded = true
      return this.stores
    },
    saveDraft(draft: BookingDraft) {
      this.draft = { ...draft }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(this.draft))
    },
    clearDraft() {
      this.draft = null
      localStorage.removeItem(DRAFT_KEY)
    },
    newDraft(): BookingDraft {
      return {
        storeId: this.draft?.storeId ?? this.stores[0]?.id ?? null,
        storeName: this.draft?.storeName || this.stores[0]?.name || '',
        date: this.draft?.date || todayISO(),
        mode: this.draft?.mode || 'PICKUP',
        slotId: this.draft?.slotId ?? null,
        slotLabel: this.draft?.slotLabel || '',
        partySize: this.draft?.partySize || 2,
      }
    },
  },
})
