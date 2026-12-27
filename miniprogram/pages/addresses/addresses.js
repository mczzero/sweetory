const api = require('../../utils/api')
const auth = require('../../utils/auth')

const app = getApp()
const EMPTY_FORM = { contactName: '', phone: '', region: '浙江省杭州市', detail: '', tag: '家', isDefault: false }

Page({
  data: {
    loggedIn: false,
    loading: true,
    error: '',
    addresses: [],
    fromCheckout: false,
    dialogOpen: false,
    editingId: 0,
    form: Object.assign({}, EMPTY_FORM),
    saving: false,
    formError: '',
    tagOptions: ['家', '公司', '学校', '其他'],
  },

  onLoad(options) {
    this.setData({ fromCheckout: options.from === 'checkout' })
  },

  onShow() {
    this.load()
  },

  async load() {
    if (!auth.getToken()) {
      this.setData({ loggedIn: false, loading: false, addresses: [], error: '' })
      return
    }
    this.setData({ loggedIn: true, loading: true, error: '' })
    try {
      const addresses = await api.getAddresses()
      this.setData({ addresses, loading: false })
    } catch (error) {
      this.setData({ loading: false, error: error.message || '收货地址加载失败' })
    }
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  openCreate() {
    this.setData({
      dialogOpen: true,
      editingId: 0,
      form: Object.assign({}, EMPTY_FORM, { isDefault: this.data.addresses.length === 0 }),
      formError: '',
    })
  },

  openEdit(event) {
    const id = Number(event.currentTarget.dataset.id)
    const addr = this.data.addresses.find((item) => item.id === id)
    if (!addr) return
    this.setData({
      dialogOpen: true,
      editingId: id,
      form: {
        contactName: addr.contactName || '',
        phone: addr.phone || '',
        region: addr.region || '',
        detail: addr.detail || '',
        tag: addr.tag || '家',
        isDefault: addr.isDefault === 1,
      },
      formError: '',
    })
  },

  closeDialog() {
    if (this.data.saving) return
    this.setData({ dialogOpen: false, formError: '' })
  },

  noop() {},

  onFormInput(event) {
    const field = event.currentTarget.dataset.field
    this.setData({ ['form.' + field]: event.detail.value, formError: '' })
  },

  chooseTag(event) {
    this.setData({ 'form.tag': event.currentTarget.dataset.tag })
  },

  toggleDefault(event) {
    this.setData({ 'form.isDefault': event.detail.value })
  },

  async save() {
    if (this.data.saving) return
    const f = this.data.form
    let error = ''
    if (!f.contactName.trim() || f.contactName.trim().length < 2) error = '请输入 2 个字以上的收货人姓名'
    else if (!/^1[3-9]\d{9}$/.test(f.phone.trim())) error = '请输入正确的 11 位手机号'
    else if (!f.region.trim()) error = '请输入所在区域'
    else if (f.detail.trim().length < 4) error = '请输入 4 个字以上的详细地址'
    if (error) {
      this.setData({ formError: error })
      return
    }
    const payload = {
      contactName: f.contactName.trim(),
      phone: f.phone.trim(),
      region: f.region.trim(),
      detail: f.detail.trim(),
      tag: f.tag || '家',
      isDefault: f.isDefault ? 1 : 0,
    }
    this.setData({ saving: true, formError: '' })
    try {
      const saved = this.data.editingId
        ? await api.updateAddress(this.data.editingId, payload)
        : await api.createAddress(payload)
      if (this.data.fromCheckout) app.globalData.checkoutAddressId = saved.id
      wx.showToast({ title: this.data.editingId ? '地址已更新' : '地址已保存', icon: 'success' })
      this.setData({ saving: false, dialogOpen: false })
      if (this.data.fromCheckout) {
        setTimeout(() => wx.navigateBack(), 350)
      } else {
        await this.load()
      }
    } catch (err) {
      this.setData({ saving: false, formError: err.message || '保存失败，请稍后再试' })
    }
  },

  async makeDefault(event) {
    const id = Number(event.currentTarget.dataset.id)
    wx.showLoading({ title: '设置中…', mask: true })
    try {
      await api.setDefaultAddress(id)
      wx.hideLoading()
      wx.showToast({ title: '默认地址已更新', icon: 'success' })
      await this.load()
    } catch (error) {
      wx.hideLoading()
      wx.showToast({ title: error.message || '设置失败', icon: 'none' })
    }
  },

  removeAddress(event) {
    const id = Number(event.currentTarget.dataset.id)
    wx.showModal({
      title: '删除地址',
      content: '确定要删除这个收货地址吗？',
      confirmText: '确认删除',
      cancelText: '先留着',
      confirmColor: '#7c2d3e',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '删除中…', mask: true })
        try {
          await api.deleteAddress(id)
          wx.hideLoading()
          wx.showToast({ title: '地址已删除', icon: 'none' })
          await this.load()
        } catch (error) {
          wx.hideLoading()
          wx.showToast({ title: error.message || '删除失败', icon: 'none' })
        }
      },
    })
  },

  chooseForCheckout(event) {
    if (!this.data.fromCheckout) return
    const id = Number(event.currentTarget.dataset.id)
    app.globalData.checkoutAddressId = id
    wx.navigateBack()
  },
})
