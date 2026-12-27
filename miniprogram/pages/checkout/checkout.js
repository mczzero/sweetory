const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    loading: true,
    error: '',
    needsLogin: false,
    submitting: false,
    items: [],
    itemsAmountText: '¥0.00',
    deliveryFeeLabel: '待选择预约方式',
    totalText: '¥0',
    totalValue: 0,
    draft: null,
    storeName: '',
    dateText: '',
    slotLabel: '',
    modeLabel: '',
    partySize: 2,
    addresses: [],
    selectedAddressId: 0,
    remark: '',
    submitHint: '',
  },

  onShow() {
    this.loadAll()
  },

  resetIdemKey() {
    this._idemKey = 'mp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
  },

  async loadAll() {
    if (!auth.getToken()) {
      this.setData({ needsLogin: true, loading: false, error: '' })
      return
    }
    const firstLoad = !this._loaded
    if (firstLoad) this.setData({ loading: true, error: '' })
    try {
      const results = await Promise.all([api.getCart(), api.getAddresses().catch(() => [])])
      const cart = results[0]
      const addresses = results[1] || []
      const rawItems = (cart.items || []).filter((item) => item.selected === 1 && item.available)
      const items = rawItems.map((item) => Object.assign({}, item, {
        imageUrl: fmt.imageUrl(item.image),
        priceText: fmt.money(item.price),
        subtotalText: fmt.money(Number(item.price) * item.quantity),
      }))
      let amount = 0
      rawItems.forEach((item) => {
        amount += Number(item.price) * item.quantity
      })
      amount = Math.round(amount * 100) / 100

      let selectedAddressId = this.data.selectedAddressId
      const preferred = app.globalData.checkoutAddressId
      if (preferred && addresses.some((item) => item.id === preferred)) {
        selectedAddressId = preferred
        app.globalData.checkoutAddressId = null
      }
      if (!addresses.some((item) => item.id === selectedAddressId)) {
        const defaultAddress = addresses.find((item) => item.isDefault === 1) || addresses[0]
        selectedAddressId = defaultAddress ? defaultAddress.id : 0
      }

      let draft = wx.getStorageSync(auth.DRAFT_KEY) || null
      const today = fmt.todayISO()
      if (!draft || !draft.slotId || !draft.storeId || !draft.date || draft.date < today || draft.date > fmt.addDays(today, 7) || ['PICKUP', 'DINE_IN', 'DELIVERY'].indexOf(draft.mode) < 0) {
        draft = null
      }
      const mode = draft ? draft.mode : ''
      const fee = mode === 'DELIVERY' && amount < 88 ? 6 : 0
      const total = Math.round((amount + fee) * 100) / 100
      let deliveryFeeLabel = '待选择预约方式'
      if (draft) {
        if (mode === 'DELIVERY') deliveryFeeLabel = fee > 0 ? fmt.moneyFixed(fee) : '满 ¥88 已免配送费'
        else deliveryFeeLabel = '¥0.00'
      }
      let submitHint = ''
      if (!items.length) submitHint = '购物袋里还没有选中可预约的甜点'
      else if (!draft) submitHint = '请先选择预约门店与时段'
      else if (mode === 'DELIVERY' && !selectedAddressId) submitHint = '同城配送请先选择收货地址'

      this._loaded = true
      this.resetIdemKey()
      this.setData({
        loading: false,
        error: '',
        needsLogin: false,
        items,
        itemsAmountText: fmt.moneyFixed(amount),
        deliveryFeeLabel,
        totalText: fmt.money(total),
        totalValue: total,
        draft,
        storeName: draft ? draft.storeName : '',
        dateText: draft ? fmt.formatDate(draft.date, true) : '',
        slotLabel: draft ? draft.slotLabel : '',
        modeLabel: draft ? fmt.fulfillmentLabel(draft.mode) : '',
        partySize: draft ? Number(draft.partySize) || 2 : 2,
        addresses,
        selectedAddressId,
        submitHint,
      })
    } catch (error) {
      this._loaded = true
      this.setData({ loading: false, error: error.message || '确认页暂时没有准备好' })
    }
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  goBooking() {
    wx.navigateTo({ url: '/pages/booking/booking?from=checkout' })
  },

  goAddresses() {
    wx.navigateTo({ url: '/pages/addresses/addresses?from=checkout' })
  },

  backToCart() {
    wx.navigateBack({
      fail() {
        wx.switchTab({ url: '/pages/cart/cart' })
      },
    })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  changeParty(delta) {
    if (!this.data.draft || this.data.draft.mode !== 'DINE_IN') return
    const next = this.data.partySize + delta
    if (next < 1 || next > 8) {
      if (next > 8) wx.showToast({ title: '最多预约 8 位，更多人数请联系门店', icon: 'none' })
      return
    }
    const draft = Object.assign({}, this.data.draft, { partySize: next })
    wx.setStorageSync(auth.DRAFT_KEY, draft)
    this.resetIdemKey()
    this.setData({ partySize: next, draft })
  },

  selectAddress(event) {
    const id = Number(event.currentTarget.dataset.id)
    this.resetIdemKey()
    this.setData({
      selectedAddressId: id,
      submitHint: this.data.draft && this.data.draft.mode === 'DELIVERY' ? '' : this.data.submitHint,
    })
  },

  onRemarkInput(event) {
    this.resetIdemKey()
    this.setData({ remark: event.detail.value })
  },

  async submit() {
    if (this.data.submitting) return
    const { items, draft, selectedAddressId, partySize, remark } = this.data
    if (!items.length) {
      wx.showToast({ title: '请先选择要预约的甜点', icon: 'none' })
      return
    }
    if (!draft || !draft.slotId) {
      wx.showToast({ title: '请先选择预约门店与时段', icon: 'none' })
      return
    }
    if (draft.mode === 'DINE_IN' && (partySize < 1 || partySize > 8)) {
      wx.showToast({ title: '到店人数需为 1-8 人', icon: 'none' })
      return
    }
    if (draft.mode === 'DELIVERY' && !selectedAddressId) {
      wx.showToast({ title: '同城配送请先选择收货地址', icon: 'none' })
      return
    }
    if (!this._idemKey) this.resetIdemKey()
    this.setData({ submitting: true })
    wx.showLoading({ title: '正在提交预约…', mask: true })
    try {
      const order = await api.createOrder({
        fulfillment: draft.mode,
        storeId: draft.storeId,
        slotId: draft.slotId,
        partySize: draft.mode === 'DINE_IN' ? partySize : null,
        addressId: draft.mode === 'DELIVERY' ? selectedAddressId : null,
        remark: remark.trim(),
      }, this._idemKey)
      wx.removeStorageSync(auth.DRAFT_KEY)
      app.syncCartCount()
      wx.hideLoading()
      wx.showToast({ title: '订单已创建', icon: 'success', duration: 700 })
      setTimeout(() => {
        wx.redirectTo({ url: '/pages/order-detail/order-detail?id=' + order.id })
      }, 350)
    } catch (error) {
      wx.hideLoading()
      this.setData({ submitting: false })
      wx.showModal({
        title: '提交没有成功',
        content: error.message || '请稍后再试',
        showCancel: false,
        confirmText: '知道了',
      })
    }
  },
})
