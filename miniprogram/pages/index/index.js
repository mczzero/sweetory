const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')

const app = getApp()
const CATEGORY_IMAGES = {
  1: 'blackberry-cake.jpg',
  2: 'caramel-croissant.jpg',
  3: 'orange-mousse.jpg',
  4: 'macaron-box.jpg',
  5: 'osmanthus-latte.jpg',
}

Page({
  data: {
    loading: true,
    error: '',
    featured: [],
    categoryList: [],
    reviews: [],
    promises: [
      { glyph: '麦', title: '每日现做', desc: '当天备料，新鲜出炉' },
      { glyph: '叶', title: '当季鲜果', desc: '跟着时令挑选好味道' },
      { glyph: '甜', title: '刚刚好的甜', desc: '奶油轻盈，甜而不腻' },
      { glyph: '约', title: '按时为你预留', desc: '到店自取、堂食或配送' },
    ],
    reserveSteps: [
      { no: '01', title: '选门店与时段', desc: '自取、堂食或配送，都可以提前约好' },
      { no: '02', title: '挑一份想吃的甜', desc: '把今天的心情，装进购物袋' },
      { no: '03', title: '到店，慢慢享用', desc: '为你预留桌位，也为甜点留好时间' },
    ],
  },

  onLoad() {
    this.load()
  },

  onShow() {
    if (auth.getToken()) app.syncCartCount()
  },

  async load() {
    this.setData({ loading: true, error: '' })
    try {
      const results = await Promise.all([
        api.getHome(),
        api.getFeaturedReviews(2).catch(() => []),
      ])
      const home = results[0]
      const reviews = (results[1] || []).map((item) => ({
        id: item.id,
        userName: item.userName,
        ratingText: '★'.repeat(item.rating) + '☆'.repeat(5 - item.rating),
        content: item.content,
        productSummary: item.productSummary || '',
        dateText: fmt.formatDate(item.createdAt),
        reply: item.reply || '',
      }))
      const categories = (home.categories || []).map((item, index) => ({
        id: item.id,
        name: item.name,
        enName: item.enName,
        indexText: '0' + (index + 1),
        imageUrl: '/assets/images/' + (CATEGORY_IMAGES[item.id] || 'blackberry-cake.jpg'),
      }))
      this.setData({
        featured: (home.featured || []).slice(0, 4).map(fmt.prepareDessert),
        categoryList: categories,
        reviews,
        loading: false,
      })
    } catch (error) {
      this.setData({ loading: false, error: error.message || '菜单暂时没有端上来' })
    }
  },

  retry() {
    this.load()
  },

  goBooking() {
    wx.navigateTo({ url: '/pages/booking/booking' })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  goDetail(event) {
    wx.navigateTo({ url: '/pages/detail/detail?id=' + event.currentTarget.dataset.id })
  },

  goCategory(event) {
    app.globalData.menuCategoryId = Number(event.currentTarget.dataset.id)
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  async onAdd(event) {
    if (!auth.getToken()) {
      wx.navigateTo({ url: '/pages/login/login' })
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

  onShareAppMessage() {
    return { title: '甜序 Sweetory · 把日子，过甜一点', path: '/pages/index/index' }
  },
})
