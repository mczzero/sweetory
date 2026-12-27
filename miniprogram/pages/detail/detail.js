const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    id: 0,
    loading: true,
    error: '',
    item: null,
    quantity: 1,
    maxQuantity: 1,
    fav: false,
    favBusy: false,
    adding: false,
    reviews: [],
    specs: [],
  },

  onLoad(options) {
    this.setData({ id: Number(options.id) || 0 })
    this.load()
  },

  async onShow() {
    if (auth.getToken()) app.syncCartCount()
    if (this.data.item && auth.getToken()) this.checkFavorite()
  },

  async load() {
    this.setData({ loading: true, error: '' })
    try {
      const results = await Promise.all([
        api.getDessert(this.data.id),
        api.getProductReviews(this.data.id, 4).catch(() => []),
      ])
      const raw = results[0]
      const item = fmt.prepareDessert(raw)
      item.englishName = raw.englishName || ''
      item.description = raw.description || ''
      item.allergens = raw.allergens || '请咨询门店伙伴'
      item.storage = raw.storage || '请咨询门店伙伴'
      item.shelfLife = raw.shelfLife || '建议尽快享用'
      const reviews = (results[1] || []).map((review) => ({
        id: review.id,
        userName: review.userName,
        ratingText: '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating),
        content: review.content,
        dateText: fmt.formatDate(review.createdAt),
        tagsArray: fmt.tagsOf(review.tags),
        reply: review.reply || '',
      }))
      this.setData({
        item,
        quantity: 1,
        maxQuantity: Math.max(1, Math.min(99, raw.stock || 1)),
        reviews,
        specs: [
          { label: '过敏原提示', value: item.allergens },
          { label: '储存方式', value: item.storage },
          { label: '赏味期', value: item.shelfLife },
        ],
        loading: false,
      })
      if (auth.getToken()) this.checkFavorite()
      wx.setNavigationBarTitle({ title: item.name })
    } catch (error) {
      this.setData({ loading: false, error: error.message || '这份甜暂时没有端上来' })
    }
  },

  async checkFavorite() {
    try {
      const ids = await api.getFavorites()
      this.setData({ fav: ids.indexOf(this.data.id) >= 0 })
    } catch (error) {
      // 收藏状态获取失败不影响商品详情
    }
  },

  increase() {
    if (this.data.quantity < this.data.maxQuantity) {
      this.setData({ quantity: this.data.quantity + 1 })
    }
  },

  decrease() {
    if (this.data.quantity > 1) {
      this.setData({ quantity: this.data.quantity - 1 })
    }
  },

  async addToCart() {
    if (!auth.getToken()) {
      wx.navigateTo({ url: '/pages/login/login' })
      return
    }
    const item = this.data.item
    if (!item || item.soldOut) {
      wx.showToast({ title: '这份甜点今日已售罄', icon: 'none' })
      return
    }
    if (this.data.adding) return
    this.setData({ adding: true })
    try {
      await api.addCartItem(item.id, this.data.quantity)
      await app.syncCartCount()
      wx.showToast({ title: '已加入购物袋', icon: 'success' })
    } catch (error) {
      wx.showToast({ title: error.message || '加购失败', icon: 'none' })
    } finally {
      this.setData({ adding: false })
    }
  },

  async toggleFavorite() {
    if (!auth.getToken()) {
      wx.navigateTo({ url: '/pages/login/login' })
      return
    }
    if (this.data.favBusy) return
    this.setData({ favBusy: true })
    try {
      if (this.data.fav) {
        await api.removeFavorite(this.data.id)
        this.setData({ fav: false })
        wx.showToast({ title: '已取消收藏', icon: 'none' })
      } else {
        await api.addFavorite(this.data.id)
        this.setData({ fav: true })
        wx.showToast({ title: '已收藏这份心动', icon: 'success' })
      }
    } catch (error) {
      wx.showToast({ title: error.message || '操作失败', icon: 'none' })
    } finally {
      this.setData({ favBusy: false })
    }
  },

  goCart() {
    wx.switchTab({ url: '/pages/cart/cart' })
  },

  goBooking() {
    wx.navigateTo({ url: '/pages/booking/booking' })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  onShareAppMessage() {
    const item = this.data.item
    return { title: item ? item.name + ' · 甜序 Sweetory' : '甜序 Sweetory', path: '/pages/detail/detail?id=' + this.data.id }
  },
})
