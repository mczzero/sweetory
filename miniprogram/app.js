const api = require('./utils/api')
const { getToken, clearSession } = require('./utils/auth')

App({
  globalData: {
    cartCount: 0,
    menuCategoryId: null,
  },

  onLaunch() {
    // 启动时仅恢复购物袋角标；各页面 onShow 会按需刷新数据
    if (getToken()) this.syncCartCount()
  },

  onShow() {
    if (getToken()) this.syncCartCount()
  },

  async syncCartCount() {
    if (!getToken()) {
      this.setBadge(0)
      return 0
    }
    try {
      const cart = await api.getCart()
      this.setBadge(cart.totalCount || 0)
      return cart.totalCount || 0
    } catch (error) {
      if (error && error.code === 401) {
        clearSession()
        this.setBadge(0)
      }
      return 0
    }
  },

  setBadge(count) {
    const value = Number(count) || 0
    this.globalData.cartCount = value
    try {
      if (value > 0) {
        wx.setTabBarBadge({ index: 2, text: value > 99 ? '99+' : String(value) })
      } else {
        wx.removeTabBarBadge({ index: 2 })
      }
    } catch (error) {
      // 首次进入非 tabBar 页面时设置角标可能失败，下一次 onShow 重试
    }
  },
})
