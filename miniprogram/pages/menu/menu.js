const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')

const app = getApp()
const SORTS = [
  { value: 'default', label: '默认推荐' },
  { value: 'sales', label: '人气最高' },
  { value: 'rating', label: '评分最高' },
  { value: 'priceAsc', label: '价格从低到高' },
  { value: 'priceDesc', label: '价格从高到低' },
]

Page({
  data: {
    categories: [{ id: 0, name: '全部甜点' }],
    categoryId: 0,
    keyword: '',
    sortLabels: SORTS.map((item) => item.label),
    sortIndex: 0,
    sortValue: 'default',
    rows: [],
    loading: true,
    error: '',
    total: 0,
    hasFilter: false,
    summaryTitle: '今日在售',
  },

  onLoad() {
    this.loadCategories()
  },

  async onShow() {
    if (auth.getToken()) app.syncCartCount()
    const pending = app.globalData.menuCategoryId
    if (pending) {
      app.globalData.menuCategoryId = null
      this.setData({ categoryId: pending })
    }
    await this.loadDesserts()
  },

  async loadCategories() {
    try {
      const list = await api.getCategories()
      this.setData({ categories: [{ id: 0, name: '全部甜点' }].concat(list) })
      if (this.data.categoryId > 0) this.loadDesserts()
    } catch (error) {
      // 分类加载失败时仍可展示全部甜点
    }
  },

  async loadDesserts() {
    this.setData({ loading: true, error: '' })
    try {
      const data = await api.getDesserts({
        categoryId: this.data.categoryId > 0 ? this.data.categoryId : undefined,
        keyword: this.data.keyword.trim() || undefined,
        sort: this.data.sortValue,
        page: 1,
        size: 48,
      })
      const selected = this.data.categories.find((item) => item.id === this.data.categoryId)
      const categoryName = selected && selected.id > 0 ? selected.name : ''
      let summaryTitle = '今日在售'
      if (categoryName) summaryTitle = '「' + categoryName + '」'
      if (this.data.keyword.trim()) summaryTitle += (summaryTitle === '今日在售' ? '' : ' ') + '“' + this.data.keyword.trim() + '” 的搜索结果'
      this.setData({
        rows: (data.records || []).map(fmt.prepareDessert),
        total: data.total || 0,
        loading: false,
        summaryTitle,
        hasFilter: Boolean(categoryName || this.data.keyword.trim() || this.data.sortValue !== 'default'),
      })
    } catch (error) {
      this.setData({ loading: false, error: error.message || '菜单暂时没有端上来', rows: [], total: 0 })
    }
  },

  onCategoryTap(event) {
    const id = Number(event.currentTarget.dataset.id)
    if (id === this.data.categoryId) return
    this.setData({ categoryId: id })
    this.loadDesserts()
  },

  onKeywordInput(event) {
    this.setData({ keyword: event.detail.value })
  },

  onSearch() {
    this.loadDesserts()
  },

  clearKeyword() {
    this.setData({ keyword: '' })
    this.loadDesserts()
  },

  onSortChange(event) {
    const index = Number(event.detail.value)
    const sort = SORTS[index] || SORTS[0]
    this.setData({ sortIndex: index, sortValue: sort.value })
    this.loadDesserts()
  },

  resetFilters() {
    this.setData({ categoryId: 0, keyword: '', sortIndex: 0, sortValue: 'default' })
    this.loadDesserts()
  },

  async onAdd(event) {
    if (!auth.getToken()) {
      wx.navigateTo({ url: '/pages/login/login' })
      return
    }
    const target = this.data.rows.find((item) => item.id === event.detail.id)
    if (target && target.soldOut) {
      wx.showToast({ title: '这份甜点今天已售罄', icon: 'none' })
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
