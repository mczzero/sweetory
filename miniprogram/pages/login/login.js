const api = require('../../utils/api')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    username: '',
    password: '',
    error: '',
    loading: false,
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    this.setData({ [field]: event.detail.value, error: '' })
  },

  fillDemo(event) {
    const type = event.currentTarget.dataset.type
    this.setData({
      username: type === 'admin' ? 'admin' : 'customer',
      password: '123456',
      error: '',
    })
  },

  async submit() {
    if (this.data.loading) return
    const username = this.data.username.trim()
    const password = this.data.password
    if (!username || !password) {
      this.setData({ error: '请输入账号和密码' })
      return
    }
    this.setData({ loading: true, error: '' })
    try {
      const result = await api.login({ username, password })
      auth.setSession(result.token, result.user)
      await app.syncCartCount()
      wx.showToast({ title: '欢迎回来，' + result.user.nickname, icon: 'none' })
      setTimeout(() => {
        const pages = getCurrentPages()
        if (pages.length > 1) wx.navigateBack()
        else wx.switchTab({ url: '/pages/mine/mine' })
      }, 450)
    } catch (error) {
      this.setData({ error: error.message || '登录失败，请稍后再试', loading: false })
    }
  },

  goRegister() {
    wx.navigateTo({ url: '/pages/register/register' })
  },
})
