const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    loggedIn: false,
    loading: true,
    error: '',
    rows: [],
  },

  onShow() {
    this.load()
  },

  async load() {
    if (!auth.getToken()) {
      this.setData({ loggedIn: false, loading: false, rows: [], error: '' })
      return
    }
    this.setData({ loggedIn: true, loading: true, error: '' })
    try {
      const ids = await api.getFavorites()
      const results = await Promise.allSettled(ids.map((id) => api.getDessert(id)))
      const rows = results
        .filter((item) => item.status === 'fulfilled')
        .map((item) => fmt.prepareDessert(item.value))
      this.setData({ rows, loading: false })
    } catch (error) {
      this.setData({ loading: false, error: error.message || '收藏列表加载失败', rows: [] })
    }
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  async onAdd(event) {
    if (!auth.getToken()) {
      this.goLogin()
      return
    }
    wx.showLoading({ title: '加入购物袋…', mask: true })
    try {
      await api.addCartItem(event.detail.id, 1)
      await app.syncCartCount()
      wx.hideLoading()
      wx.showToast({ title: '已加入购物袋', icon: 'success' })
    } catch (error) {
      wx.hideLoading()
      wx.showToast({ title: error.message || '加购失败', icon: 'none' })
    }
  },
})
