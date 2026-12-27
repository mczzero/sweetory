const { API_BASE } = require('../config')
const { getToken, clearSession } = require('./auth')

let redirecting = false

function request(path, options) {
  const opts = options || {}
  const token = getToken()
  return new Promise((resolve, reject) => {
    wx.request({
      url: API_BASE + path,
      method: opts.method || 'GET',
      data: opts.data,
      timeout: opts.timeout || 15000,
      header: Object.assign(
        { 'Content-Type': 'application/json' },
        token ? { Authorization: 'Bearer ' + token } : {},
        opts.headers || {},
      ),
      success(res) {
        const body = res.data
        const status = res.statusCode
        if (status === 401 || (body && body.code === 401)) {
          clearSession()
          if (!opts.skipAuthRedirect && !redirecting && getCurrentPages().slice(-1)[0]?.route !== 'pages/login/login') {
            redirecting = true
            wx.navigateTo({
              url: '/pages/login/login',
              complete() {
                setTimeout(() => {
                  redirecting = false
                }, 800)
              },
            })
          }
          const authError = new Error((body && body.message) || '请先登录')
          authError.code = 401
          reject(authError)
          return
        }
        if (status >= 200 && status < 300 && body && body.code === 200) {
          resolve(body.data)
          return
        }
        const error = new Error((body && body.message) || '服务暂时开小差了，请稍后再试')
        error.code = body && body.code ? body.code : status
        reject(error)
      },
      fail() {
        const error = new Error('无法连接甜序服务，请确认后端已启动并检查网络')
        error.code = 0
        reject(error)
      },
    })
  })
}

module.exports = { request }
