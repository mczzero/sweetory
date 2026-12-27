const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    loggedIn: false,
    loading: true,
    error: '',
    items: [],
    totalCount: 0,
    selectedCount: 0,
    selectedAmountText: '¥0',
    allSelected: false,
    busyId: 0,
    bulkBusy: false,
  },

  onShow() {
    this.load()
  },

  async load() {
    if (!auth.getToken()) {
      this.setData({ loggedIn: false, loading: false, error: '', items: [], totalCount: 0, selectedCount: 0, selectedAmountText: '¥0', allSelected: false })
      return
    }
    this.setData({ loggedIn: true, loading: true, error: '' })
    try {
      const cart = await api.getCart()
      this.applyCart(cart)
      app.setBadge(cart.totalCount || 0)
    } catch (error) {
      this.setData({ loading: false, error: error.message || '购物袋暂时没有打开' })
    }
  },

  applyCart(cart) {
    const items = (cart.items || []).map((item) => {
      let availableText = ''
      if (!item.available) {
        if (item.productStatus !== 1) availableText = '这份甜点已下架，移除后再结算吧'
        else if (item.stock <= 0) availableText = '今日已售罄，移除后再结算吧'
        else availableText = '库存仅剩 ' + item.stock + ' 份，请减少数量或移除'
      }
      return Object.assign({}, item, {
        imageUrl: fmt.imageUrl(item.image),
        priceText: fmt.money(item.price),
        subtotalText: fmt.money(Number(item.price) * item.quantity),
        availableText,
      })
    })
    const available = items.filter((item) => item.available)
    const allSelected = available.length > 0 && available.every((item) => item.selected === 1)
    this.setData({
      items,
      loading: false,
      totalCount: cart.totalCount || 0,
      selectedCount: cart.selectedCount || 0,
      selectedAmountText: fmt.money(cart.selectedAmount || 0),
      allSelected,
    })
  },

  goDetail(event) {
    wx.navigateTo({ url: '/pages/detail/detail?id=' + event.currentTarget.dataset.id })
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  async toggleAll() {
    if (this.data.bulkBusy) return
    const available = this.data.items.filter((item) => item.available)
    if (!available.length) {
      wx.showToast({ title: '还没有可预约的甜点', icon: 'none' })
      return
    }
    this.setData({ bulkBusy: true })
    try {
      const cart = await api.selectAllCart(this.data.allSelected ? 0 : 1)
      this.applyCart(cart)
    } catch (error) {
      wx.showToast({ title: error.message || '操作失败', icon: 'none' })
    } finally {
      this.setData({ bulkBusy: false })
    }
  },

  async toggleItem(event) {
    const id = Number(event.currentTarget.dataset.id)
    if (this.data.busyId) return
    const item = this.data.items.find((row) => row.productId === id)
    if (!item) return
    if (!item.available) {
      wx.showToast({ title: item.availableText, icon: 'none' })
      return
    }
    this.setData({ busyId: id })
    try {
      const cart = await api.updateCartItem(id, { selected: item.selected === 1 ? 0 : 1 })
      this.applyCart(cart)
    } catch (error) {
      wx.showToast({ title: error.message || '操作失败', icon: 'none' })
    } finally {
      this.setData({ busyId: 0 })
    }
  },

  async changeQty(event) {
    const id = Number(event.currentTarget.dataset.id)
    const delta = Number(event.currentTarget.dataset.delta)
    if (this.data.busyId) return
    const item = this.data.items.find((row) => row.productId === id)
    if (!item) return
    const target = item.quantity + delta
    if (target < 1) return
    if (target > item.stock) {
      wx.showToast({ title: '库存仅剩 ' + item.stock + ' 份', icon: 'none' })
      return
    }
    this.setData({ busyId: id })
    try {
      const cart = await api.updateCartItem(id, { quantity: target })
      this.applyCart(cart)
      app.syncCartCount()
    } catch (error) {
      wx.showToast({ title: error.message || '数量更新失败', icon: 'none' })
    } finally {
      this.setData({ busyId: 0 })
    }
  },

  confirmRemove(event) {
    const id = Number(event.currentTarget.dataset.id)
    const item = this.data.items.find((row) => row.productId === id)
    if (!item || this.data.busyId) return
    wx.showModal({
      title: '移除这份甜？',
      content: '要把「' + item.name + '」从购物袋移除吗？',
      confirmText: '移除',
      confirmColor: '#7c2d3e',
      success: async (res) => {
        if (!res.confirm) return
        this.setData({ busyId: id })
        try {
          const cart = await api.removeCartItem(id)
          this.applyCart(cart)
          app.syncCartCount()
          wx.showToast({ title: '已移除', icon: 'none' })
        } catch (error) {
          wx.showToast({ title: error.message || '移除失败', icon: 'none' })
        } finally {
          this.setData({ busyId: 0 })
        }
      },
    })
  },

  goCheckout() {
    if (this.data.selectedCount <= 0) {
      wx.showToast({ title: '请先勾选想要预约的甜点', icon: 'none' })
      return
    }
    wx.navigateTo({ url: '/pages/checkout/checkout' })
  },
})
