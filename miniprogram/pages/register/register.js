const api = require('../../utils/api')
const auth = require('../../utils/auth')

const app = getApp()

Page({
  data: {
    username: '',
    nickname: '',
    phone: '',
    password: '',
    confirmPassword: '',
    error: '',
    loading: false,
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    this.setData({ [field]: event.detail.value, error: '' })
  },

  async submit() {
    if (this.data.loading) return
    const username = this.data.username.trim()
    const nickname = this.data.nickname.trim()
    const phone = this.data.phone.trim()
    const password = this.data.password
    let error = ''
    if (!/^[a-zA-Z0-9_]{4,20}$/.test(username)) error = '账号需为 4-20 位字母、数字或下划线'
    else if (nickname.length < 2 || nickname.length > 20) error = '昵称长度需为 2-20 个字符'
    else if (phone && !/^1[3-9]\d{9}$/.test(phone)) error = '请输入正确的 11 位手机号，或留空'
    else if (password.length < 6 || password.length > 32) error = '密码长度需为 6-32 位'
    else if (password !== this.data.confirmPassword) error = '两次输入的密码不一致'
    if (error) {
      this.setData({ error })
      return
    }
    this.setData({ loading: true, error: '' })
    try {
      const result = await api.register({ username, nickname, phone, password })
      auth.setSession(result.token, result.user)
      await app.syncCartCount()
      wx.showToast({ title: '欢迎加入甜序', icon: 'success' })
      setTimeout(() => {
        const pages = getCurrentPages()
        if (pages.length >= 3) wx.navigateBack({ delta: 2 })
        else if (pages.length === 2) wx.navigateBack({ delta: 1 })
        else wx.switchTab({ url: '/pages/mine/mine' })
      }, 450)
    } catch (err) {
      this.setData({ error: err.message || '注册失败，请稍后再试', loading: false })
    }
  },

  goLogin() {
    const pages = getCurrentPages()
    if (pages.length >= 2 && pages[pages.length - 2].route === 'pages/login/login') wx.navigateBack()
    else wx.redirectTo({ url: '/pages/login/login' })
  },
})
