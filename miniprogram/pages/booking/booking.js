const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    loading: true,
    error: '',
    fromCheckout: false,
    stores: [],
    storeId: 0,
    storeName: '',
    dateList: [],
    date: '',
    dateText: '',
    mode: 'PICKUP',
    modes: [
      { value: 'PICKUP', label: '到店自取', desc: '按时到店带走' },
      { value: 'DINE_IN', label: '到店享用', desc: '留一张靠窗的桌' },
      { value: 'DELIVERY', label: '同城配送', desc: '满 ¥88 免配送费' },
    ],
    slots: [],
    loadingSlots: false,
    slotError: '',
    selectedSlotId: 0,
    selectedSlotLabel: '',
    canGoTomorrow: false,
  },

  onLoad(options) {
    this.setData({ fromCheckout: options.from === 'checkout' })
    this.init()
  },

  async init() {
    this.setData({ loading: true, error: '' })
    try {
      const stores = await api.getStores()
      if (!stores.length) {
        this.setData({ loading: false, error: '暂时没有可预约的门店，请稍后再来看看' })
        return
      }
      const viewStores = stores.map((store) => ({
        id: store.id,
        name: store.name,
        shortName: store.shortName,
        district: store.district,
        hours: store.hours,
        tags: fmt.tagsOf(store.tags).slice(0, 2).join(' · '),
      }))
      const dates = fmt.dateOptions(8)
      const today = fmt.todayISO()
      const lastDate = fmt.addDays(today, 7)
      let draft = wx.getStorageSync(auth.DRAFT_KEY) || null
      if (draft && (draft.date < today || draft.date > lastDate || !viewStores.some((s) => s.id === draft.storeId) || ['PICKUP', 'DINE_IN', 'DELIVERY'].indexOf(draft.mode) < 0)) {
        draft = null
      }
      const storeId = draft ? draft.storeId : viewStores[0].id
      const store = viewStores.find((item) => item.id === storeId) || viewStores[0]
      const date = draft ? draft.date : today
      const mode = draft ? draft.mode : 'PICKUP'
      const selectedSlotId = draft ? Number(draft.slotId) || 0 : 0
      this.setData({
        loading: false,
        stores: viewStores,
        storeId: store.id,
        storeName: store.name,
        dateList: dates,
        date,
        dateText: fmt.formatDate(date, true),
        mode,
        selectedSlotId,
        selectedSlotLabel: draft ? draft.slotLabel || '' : '',
        canGoTomorrow: date === today && date !== lastDate,
      })
      await this.refreshSlots()
    } catch (error) {
      this.setData({ loading: false, error: error.message || '预约簿暂时打不开' })
    }
  },

  async refreshSlots() {
    const seq = (this._seq || 0) + 1
    this._seq = seq
    this.setData({ loadingSlots: true, slotError: '' })
    try {
      const data = await api.getAvailability({
        storeId: this.data.storeId,
        date: this.data.date,
        mode: this.data.mode,
      })
      if (seq !== this._seq) return
      const unit = this.data.mode === 'DINE_IN' ? '桌' : '单'
      const slots = (data.slots || []).map((slot) => ({
        id: slot.id,
        label: slot.label,
        available: slot.available,
        remainText: slot.available ? '余 ' + slot.remaining + ' ' + unit : '已约满',
      }))
      let selectedSlotId = this.data.selectedSlotId
      let selectedSlotLabel = this.data.selectedSlotLabel
      const selected = slots.find((slot) => slot.id === selectedSlotId && slot.available)
      if (selectedSlotId && !selected) {
        selectedSlotId = 0
        selectedSlotLabel = ''
      } else if (selected) {
        selectedSlotLabel = selected.label
      }
      this.setData({ slots, loadingSlots: false, selectedSlotId, selectedSlotLabel })
    } catch (error) {
      if (seq !== this._seq) return
      this.setData({ loadingSlots: false, slots: [], slotError: error.message || '时段加载失败' })
    }
  },

  chooseStore(event) {
    const id = Number(event.currentTarget.dataset.id)
    if (id === this.data.storeId) return
    const store = this.data.stores.find((item) => item.id === id)
    this.setData({
      storeId: id,
      storeName: store ? store.name : '',
      selectedSlotId: 0,
      selectedSlotLabel: '',
    })
    this.refreshSlots()
  },

  chooseDate(event) {
    const date = event.currentTarget.dataset.date
    if (date === this.data.date) return
    this.setData({
      date,
      dateText: fmt.formatDate(date, true),
      selectedSlotId: 0,
      selectedSlotLabel: '',
      canGoTomorrow: false,
    })
    this.refreshSlots()
  },

  chooseMode(event) {
    const mode = event.currentTarget.dataset.mode
    if (mode === this.data.mode) return
    this.setData({ mode, selectedSlotId: 0, selectedSlotLabel: '' })
    this.refreshSlots()
  },

  chooseSlot(event) {
    const id = Number(event.currentTarget.dataset.id)
    const slot = this.data.slots.find((item) => item.id === id)
    if (!slot || !slot.available) {
      wx.showToast({ title: '这个时段已约满，换一个时间试试', icon: 'none' })
      return
    }
    this.setData({ selectedSlotId: slot.id, selectedSlotLabel: slot.label })
  },

  goTomorrow() {
    const next = fmt.addDays(this.data.date, 1)
    this.setData({
      date: next,
      dateText: fmt.formatDate(next, true),
      selectedSlotId: 0,
      selectedSlotLabel: '',
      canGoTomorrow: false,
    })
    this.refreshSlots()
  },

  confirm() {
    if (!this.data.selectedSlotId) {
      wx.showToast({ title: '先选一个可预约的时段', icon: 'none' })
      return
    }
    let old = {}
    try {
      old = wx.getStorageSync(auth.DRAFT_KEY) || {}
    } catch (error) {
      old = {}
    }
    wx.setStorageSync(auth.DRAFT_KEY, {
      storeId: this.data.storeId,
      storeName: this.data.storeName,
      date: this.data.date,
      mode: this.data.mode,
      slotId: this.data.selectedSlotId,
      slotLabel: this.data.selectedSlotLabel,
      partySize: old.partySize || 2,
    })
    if (this.data.fromCheckout) {
      wx.showToast({ title: '预约时段已保存', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 450)
    } else {
      wx.showToast({ title: '时段已保存，去挑甜点', icon: 'none', duration: 1100 })
      setTimeout(() => wx.switchTab({ url: '/pages/menu/menu' }), 400)
    }
  },
})
