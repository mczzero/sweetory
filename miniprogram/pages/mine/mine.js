const api = require('../../utils/api')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    loggedIn: false,
    loading: false,
    user: null,
    avatarText: '甜',
    stats: { orders: 0, favorites: 0, addresses: 0 },
  },

  onShow() {
    this.refresh()
    if (auth.getToken()) app.syncCartCount()
  },

  async refresh() {
    if (!auth.getToken()) {
      this.setData({ loggedIn: false, user: null, loading: false })
      return
    }
    this.setData({ loggedIn: true, user: auth.getUser(), loading: true })
    try {
      const results = await Promise.all([
        api.me(),
        api.getOrders({ page: 1, size: 1 }).catch(() => ({ total: 0 })),
        api.getFavorites().catch(() => []),
        api.getAddresses().catch(() => []),
      ])
      const me = results[0]
      auth.setSession(auth.getToken(), me)
      this.setData({
        user: me,
        avatarText: String(me.nickname || '甜').slice(0, 1),
        loading: false,
        stats: {
          orders: results[1].total || 0,
          favorites: (results[2] || []).length,
          addresses: (results[3] || []).length,
        },
      })
    } catch (error) {
      if (error.code === 401) {
        this.setData({ loggedIn: false, user: null, loading: false })
      } else {
        this.setData({ loading: false })
      }
    }
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  goOrders() {
    wx.switchTab({ url: '/pages/orders/orders' })
  },

  goFavorites() {
    if (!auth.getToken()) {
      this.goLogin()
      return
    }
    wx.navigateTo({ url: '/pages/favorites/favorites' })
  },

  goAddresses() {
    if (!auth.getToken()) {
      this.goLogin()
      return
    }
    wx.navigateTo({ url: '/pages/addresses/addresses' })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  logout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后需要重新登录才能查看购物袋与预约记录，确定要退出吗？',
      confirmText: '退出登录',
      // 微信 wx.showModal 的 confirmText / cancelText 均最多 4 个字符，超长会导致弹窗直接失败
      cancelText: '再想想',
      confirmColor: '#7c2d3e',
      success: async (res) => {
        if (!res.confirm) return
        try {
          await api.logout()
        } catch (error) {
          // 即使令牌已过期也完成本地退出
        }
        auth.clearSession()
        app.setBadge(0)
        this.setData({ loggedIn: false, user: null, avatarText: '甜', stats: { orders: 0, favorites: 0, addresses: 0 } })
        wx.pageScrollTo({ scrollTop: 0, duration: 0 })
        wx.showToast({ title: '已退出登录', icon: 'none' })
      },
      fail: () => {
        wx.showToast({ title: '确认框暂时无法打开，请重试', icon: 'none' })
      },
    })
  },
})
