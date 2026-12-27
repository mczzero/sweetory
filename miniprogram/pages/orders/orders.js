const api = require('../../utils/api')
const fmt = require('../../utils/format')
const auth = require('../../utils/auth')
const { ORDER_TABS } = require('../../utils/constants')

const app = getApp()

function hintOf(order) {
  if (order.status === 'PENDING_PAYMENT') return '预约时段已暂时保留，请尽快完成支付'
  if (order.status === 'PAID') return '预约已确认，等待门店开始制作'
  if (order.status === 'PREPARING') return '甜点师正在准备这份甜蜜'
  if (order.status === 'READY') {
    if (order.fulfillment === 'DINE_IN') return '桌位已为你保留，请按时到店享用'
    if (order.fulfillment === 'DELIVERY') return '甜点已出发，请留意配送电话'
    return '甜点已备好，请按时到店取餐'
  }
  if (order.status === 'COMPLETED') return order.reviewed === 1 ? '感谢你的认真分享，期待下次再见' : '已经完成啦，来写下这次品尝感受吧'
  if (order.status === 'CANCELLED') return order.cancelReason || '预约已取消，期待下次相见'
  if (order.status === 'REFUNDING') return '退款申请已提交，门店正在审核'
  if (order.status === 'REFUNDED') return order.refundNote || '退款已处理完成'
  return ''
}

function prepareOrder(order) {
  const items = order.items || []
  const first = items[0] || {}
  const pieces = items.reduce((sum, item) => sum + item.quantity, 0)
  return {
    id: order.id,
    orderNo: order.orderNo,
    status: order.status,
    statusLabel: fmt.statusLabel(order),
    statusTone: fmt.statusTone(order),
    modeLabel: fmt.fulfillmentLabel(order.fulfillment),
    storeName: order.storeName,
    dateText: fmt.formatDate(order.appointmentDate, true),
    slotLabel: order.slotLabel,
    payAmountText: fmt.money(order.payableAmount),
    pieces,
    firstImage: fmt.imageUrl(first.image),
    firstName: first.productName || '甜序预约',
    otherCount: Math.max(0, items.length - 1),
    hint: hintOf(order),
    canPay: order.status === 'PENDING_PAYMENT',
    canCancel: order.status === 'PENDING_PAYMENT',
    canComplete: order.status === 'READY',
    canReview: order.status === 'COMPLETED' && order.reviewed !== 1,
  }
}

Page({
  data: {
    loggedIn: false,
    loading: true,
    error: '',
    tabs: ORDER_TABS,
    currentTab: 'ALL',
    rows: [],
    total: 0,
  },

  onShow() {
    this.reload()
  },

  async reload() {
    if (!auth.getToken()) {
      this.setData({ loggedIn: false, loading: false, error: '', rows: [], total: 0 })
      return
    }
    this.setData({ loggedIn: true, loading: true, error: '' })
    try {
      const data = await api.getOrders({
        status: this.data.currentTab === 'ALL' ? undefined : this.data.currentTab,
        page: 1,
        size: 30,
      })
      this.setData({
        rows: (data.records || []).map(prepareOrder),
        total: data.total || 0,
        loading: false,
      })
    } catch (error) {
      this.setData({ loading: false, error: error.message || '预约簿暂时没有翻开', rows: [] })
    }
  },

  selectTab(event) {
    const key = event.currentTarget.dataset.key
    if (key === this.data.currentTab) return
    this.setData({ currentTab: key })
    this.reload()
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  goMenu() {
    wx.switchTab({ url: '/pages/menu/menu' })
  },

  goDetail(event) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + event.currentTarget.dataset.id })
  },

  goPay(event) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + event.currentTarget.dataset.id })
  },

  goReview(event) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + event.currentTarget.dataset.id + '&review=1' })
  },

  cancelOrder(event) {
    const id = Number(event.currentTarget.dataset.id)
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
          this.reload()
        } catch (error) {
          wx.hideLoading()
          wx.showToast({ title: error.message || '取消失败', icon: 'none' })
        }
      },
    })
  },

  completeOrder(event) {
    const id = Number(event.currentTarget.dataset.id)
    wx.showModal({
      title: '确认完成',
      content: '确认已经拿到或享用完这份甜点了吗？确认后就可以写评价啦。',
      confirmText: '确认完成',
      cancelText: '还没有',
      confirmColor: '#7c2d3e',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '确认中…', mask: true })
        try {
          await api.completeOrder(id)
          wx.hideLoading()
          wx.showToast({ title: '已确认完成', icon: 'success' })
          this.reload()
        } catch (error) {
          wx.hideLoading()
          wx.showToast({ title: error.message || '确认失败', icon: 'none' })
        }
      },
    })
  },
})
