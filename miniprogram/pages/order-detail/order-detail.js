const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')
const { STATUS_META } = require('../../utils/constants')

const app = getApp()
const TAG_OPTIONS = ['奶油轻盈', '颜值在线', '甜而不腻', '包装用心', '会再来', '下午茶推荐', '适合约会', '现烤酥香', '配送准时']
const RATING_WORDS = ['', '不太合口味', '还有进步空间', '整体还不错', '很满意', '超爱这一份']

function parseLocalDateTime(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/)
  if (!match) return new Date(value).getTime() || 0
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6] || 0)).getTime()
}

function bannerOf(order) {
  if (order.status === 'READY') {
    if (order.fulfillment === 'DINE_IN') return { title: '桌位已备好，等你来享用', desc: '已为你保留 ' + (order.partySize || 1) + ' 人桌位，请按时到店享用。', glyph: '享' }
    if (order.fulfillment === 'DELIVERY') return { title: '甜点已出发，请留意电话', desc: '请保持电话畅通，准备签收这份刚刚做好的甜点。', glyph: '配' }
    return { title: '甜蜜已备好，等你来取', desc: '请按预约时段到店取餐，我们会为你保留 15 分钟。', glyph: '取' }
  }
  const map = {
    PENDING_PAYMENT: { title: '预约时段已为你暂时保留', desc: '请在支付时限内完成支付，超时后预约时段与甜点库存会自动释放。', glyph: '约' },
    PAID: { title: '支付成功，预约已确认', desc: '门店会按预约时段为你准备甜点。开始制作前可以申请退款。', glyph: '已' },
    PREPARING: { title: '甜点师正在准备这份甜蜜', desc: '已经开始制作，暂不支持自助退款。如需帮助请联系门店。', glyph: '制' },
    COMPLETED: { title: '这次的甜蜜已经完成', desc: '愿这份甜，陪你度过愉快的一天。', glyph: '甜' },
    CANCELLED: { title: '这次预约已取消', desc: '预约时段与库存已释放，期待下次相见。', glyph: '退' },
    REFUNDING: { title: '退款申请已提交，正在审核', desc: '门店会尽快处理你的申请，请留意订单状态。', glyph: '审' },
    REFUNDED: { title: '退款已处理完成', desc: '款项将原路退回（演示），期待下次再见。', glyph: '退' },
  }
  return map[order.status] || { title: fmt.statusLabel(order), desc: '', glyph: '甜' }
}

function prepareDetail(order) {
  const logs = order.logs || []
  const readyNoun = order.fulfillment === 'DINE_IN' ? '待享用' : order.fulfillment === 'DELIVERY' ? '配送中' : '待取餐'
  const stepDefs = [
    { label: '已下单', action: 'CREATE' },
    { label: '预约确认', action: 'PAID' },
    { label: '门店制作', action: 'PREPARING' },
    { label: readyNoun, action: 'READY' },
    { label: '已完成', action: 'COMPLETED' },
  ]
  const stepIndex = { PENDING_PAYMENT: 0, PAID: 1, PREPARING: 2, READY: 3, COMPLETED: 4 }
  const current = stepIndex[order.status]
  let steps = []
  if (current !== undefined) {
    steps = stepDefs.map((step, index) => {
      let state = 'todo'
      if (order.status === 'COMPLETED' || index < current) state = 'done'
      else if (index === current) state = 'active'
      const log = logs.find((item) => item.action === step.action)
      let time = '—'
      if (log) {
        const full = fmt.formatDateTime(log.createdAt)
        const match = full.match(/\s(\d{2}:\d{2})$/)
        time = match ? match[1] : full
      }
      return { label: step.label, time, state, no: String(index + 1) }
    })
  }
  const review = order.review || null
  const banner = bannerOf(order)
  const items = (order.items || []).map((item) => Object.assign({}, item, {
    imageUrl: fmt.imageUrl(item.image),
    priceText: fmt.money(item.price),
    subtotalText: fmt.money(item.subtotal),
  }))
  const createdAtMillis = parseLocalDateTime(order.createdAt)
  return {
    order,
    statusLabel: fmt.statusLabel(order),
    statusTone: fmt.statusTone(order),
    bannerTitle: banner.title,
    bannerDesc: banner.desc,
    bannerGlyph: banner.glyph,
    isPending: order.status === 'PENDING_PAYMENT',
    isPaid: order.status === 'PAID',
    isReady: order.status === 'READY',
    canReview: order.status === 'COMPLETED' && order.reviewed !== 1,
    steps,
    items,
    itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
    itemsAmountText: fmt.moneyFixed(order.itemsAmount),
    deliveryFeeText: fmt.moneyFixed(order.deliveryFee),
    payableAmountText: fmt.moneyFixed(order.payableAmount),
    payAmountText: fmt.money(order.payableAmount),
    createdAtText: fmt.formatDateTime(order.createdAt),
    appointmentDateText: fmt.formatDate(order.appointmentDate, true),
    modeLabel: fmt.fulfillmentLabel(order.fulfillment),
    modeDescText: fmt.modeDesc(order.fulfillment) + (order.fulfillment === 'DINE_IN' && order.partySize ? ' · 已预约 ' + order.partySize + ' 位' : ''),
    payMethodText: order.payMethod ? fmt.payMethodLabel(order.payMethod) : '尚未支付',
    paidAtText: order.paidAt ? fmt.formatDateTime(order.paidAt) : '—',
    logs: logs.map((item) => Object.assign({}, item, { createdAtText: fmt.formatDateTime(item.createdAt) })),
    reviewView: review ? {
      id: review.id,
      ratingText: '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating),
      content: review.content,
      tagsArray: fmt.tagsOf(review.tags),
      createdAtText: fmt.formatDateTime(review.createdAt),
      reply: review.reply || '',
      replyAtText: review.replyAt ? fmt.formatDateTime(review.replyAt) : '',
    } : null,
    deadlineMs: createdAtMillis + 15 * 60 * 1000,
  }
}

Page({
  data: {
    id: 0,
    loading: true,
    error: '',
    order: null,
    statusLabel: '',
    statusTone: 'muted',
    bannerTitle: '',
    bannerDesc: '',
    bannerGlyph: '甜',
    isPending: false,
    isPaid: false,
    isReady: false,
    canReview: false,
    steps: [],
    items: [],
    itemsCount: 0,
    itemsAmountText: '',
    deliveryFeeText: '',
    payableAmountText: '',
    payAmountText: '',
    createdAtText: '',
    appointmentDateText: '',
    modeLabel: '',
    modeDescText: '',
    payMethodText: '',
    paidAtText: '',
    logs: [],
    reviewView: null,
    deadlineMs: 0,
    countdownText: '15:00',
    rating: 5,
    ratingWords: RATING_WORDS,
    tagOptions: TAG_OPTIONS,
    selectedTags: [],
    selectedTagsMap: {},
    reviewContent: '',
    submittingReview: false,
  },

  onLoad(options) {
    this.setData({ id: Number(options.id) || 0 })
  },

  onShow() {
    if (auth.getToken() && this.data.id) this.load()
  },

  onHide() {
    this.clearTimer()
  },

  onUnload() {
    this.clearTimer()
  },

  clearTimer() {
    if (this._timer) {
      clearInterval(this._timer)
      this._timer = null
    }
    if (this._expireTimer) {
      clearTimeout(this._expireTimer)
      this._expireTimer = null
    }
  },

  async load() {
    if (!this._loaded) this.setData({ loading: true, error: '' })
    try {
      const order = await api.getOrder(this.data.id)
      this._loaded = true
      const prepared = prepareDetail(order)
      this.setData(Object.assign({}, prepared, { loading: false, error: '' }))
      this.clearTimer()
      if (prepared.isPending) {
        this.tick()
        this._timer = setInterval(() => this.tick(), 1000)
      }
    } catch (error) {
      this._loaded = true
      this.setData({ loading: false, error: error.message || '没有找到这笔预约' })
    }
  },

  tick() {
    if (!this.data.isPending) return
    const remaining = Math.max(0, this.data.deadlineMs - Date.now())
    const sec = Math.floor(remaining / 1000)
    const text = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0')
    this.setData({ countdownText: text })
    if (remaining <= 0 && !this._expireTimer) {
      this._expireTimer = setTimeout(() => {
        this._expireTimer = null
        this.load()
      }, 1500)
    }
  },

  retry() {
    this.load()
  },

  goOrders() {
    wx.switchTab({ url: '/pages/orders/orders' })
  },

  copyOrderNo() {
    if (!this.data.order) return
    wx.setClipboardData({ data: this.data.order.orderNo })
  },

  payNow() {
    const order = this.data.order
    if (!order || !this.data.isPending) return
    wx.showActionSheet({
      itemList: ['微信支付（演示）', '支付宝（演示）'],
      success: (res) => {
        const method = res.tapIndex === 0 ? 'WECHAT' : 'ALIPAY'
        this.doPay(method)
      },
    })
  },

  async doPay(method) {
    wx.showLoading({ title: '正在支付…', mask: true })
    try {
      await api.payOrder(this.data.id, method)
      wx.hideLoading()
      wx.showToast({ title: '支付成功，预约已确认', icon: 'none' })
      await this.load()
    } catch (error) {
      wx.hideLoading()
      wx.showModal({ title: '支付没有完成', content: error.message || '请稍后再试', showCancel: false, confirmText: '知道了' })
      await this.load()
    }
  },

  cancelOrder() {
    const id = this.data.id
    wx.showModal({
      title: '取消预约',
      content: '取消后会释放已为你保留的预约时段和甜点库存，确定要取消吗？',
      confirmText: '确认取消',
      cancelText: '再想想',
      confirmColor: '#7c2d3e',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '正在取消…', mask: true })
        try {
          await api.cancelOrder(id, '用户主动取消预约')
          wx.hideLoading()
          wx.showToast({ title: '预约已取消', icon: 'success' })
          await this.load()
        } catch (error) {
          wx.hideLoading()
          wx.showToast({ title: error.message || '取消失败', icon: 'none' })
        }
      },
    })
  },

  applyRefund() {
    const id = this.data.id
    wx.showModal({
      title: '申请退款',
      editable: true,
      placeholderText: '请填写退款原因（至少 2 个字）',
      confirmText: '提交申请',
      cancelText: '再想想',
      confirmColor: '#7c2d3e',
      success: async (res) => {
        if (!res.confirm) return
        const reason = String(res.content || '').trim()
        if (reason.length < 2) {
          wx.showToast({ title: '请填写至少 2 个字的退款原因', icon: 'none' })
          return
        }
        wx.showLoading({ title: '正在提交…', mask: true })
        try {
          await api.refundOrder(id, reason)
          wx.hideLoading()
          wx.showToast({ title: '退款申请已提交', icon: 'none' })
          await this.load()
        } catch (error) {
          wx.hideLoading()
          wx.showToast({ title: error.message || '提交失败', icon: 'none' })
        }
      },
    })
  },

  confirmComplete() {
    const id = this.data.id
    wx.showModal({
      title: '确认完成',
      content: '确认已经拿到或享用完这份甜点了吗？确认后就可以评价啦。',
      confirmText: '确认完成',
      cancelText: '还没有',
      confirmColor: '#7c2d3e',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '确认中…', mask: true })
        try {
          await api.completeOrder(id)
          wx.hideLoading()
          wx.showToast({ title: '已确认完成，欢迎评价', icon: 'none' })
          await this.load()
        } catch (error) {
          wx.hideLoading()
          wx.showToast({ title: error.message || '确认失败', icon: 'none' })
        }
      },
    })
  },

  onRatingTap(event) {
    this.setData({ rating: Number(event.currentTarget.dataset.value) || 5 })
  },

  onTagTap(event) {
    const tag = event.currentTarget.dataset.tag
    let selected = this.data.selectedTags.slice()
    if (selected.indexOf(tag) >= 0) {
      selected = selected.filter((item) => item !== tag)
    } else if (selected.length >= 4) {
      wx.showToast({ title: '最多选择 4 个感受标签', icon: 'none' })
      return
    } else {
      selected.push(tag)
    }
    const map = {}
    selected.forEach((item) => {
      map[item] = true
    })
    this.setData({ selectedTags: selected, selectedTagsMap: map })
  },

  onReviewInput(event) {
    this.setData({ reviewContent: event.detail.value })
  },

  async submitReview() {
    if (this.data.submittingReview) return
    const content = this.data.reviewContent.trim()
    if (content.length < 2) {
      wx.showToast({ title: '请至少写下 2 个字的品尝感受', icon: 'none' })
      return
    }
    this.setData({ submittingReview: true })
    try {
      await api.reviewOrder(this.data.id, {
        rating: this.data.rating,
        content,
        tags: this.data.selectedTags.join('，'),
      })
      wx.showToast({ title: '谢谢你的认真分享', icon: 'success' })
      this.setData({ selectedTags: [], selectedTagsMap: {}, reviewContent: '' })
      await this.load()
    } catch (error) {
      wx.showToast({ title: error.message || '评价发布失败', icon: 'none' })
    } finally {
      this.setData({ submittingReview: false })
    }
  },

  callStore() {
    const order = this.data.order
    if (!order) return
    wx.makePhoneCall({ phoneNumber: String(order.storePhone || '').replace(/\s|-/g, '') })
  },

  onShareAppMessage() {
    return { title: '我在甜序预约了一份甜', path: '/pages/index/index' }
  },
})
