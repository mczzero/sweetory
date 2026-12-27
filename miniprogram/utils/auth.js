const TOKEN_KEY = 'sweetory_token'
const USER_KEY = 'sweetory_user'
const DRAFT_KEY = 'sweetory_booking_draft'

function getToken() {
  return wx.getStorageSync(TOKEN_KEY) || ''
}

function getUser() {
  try {
    return wx.getStorageSync(USER_KEY) || null
  } catch (error) {
    return null
  }
}

function setSession(token, user) {
  wx.setStorageSync(TOKEN_KEY, token)
  wx.setStorageSync(USER_KEY, user)
}

function clearSession() {
  wx.removeStorageSync(TOKEN_KEY)
  wx.removeStorageSync(USER_KEY)
  wx.removeStorageSync(DRAFT_KEY)
}

function isLoggedIn() {
  return Boolean(getToken())
}

module.exports = {
  TOKEN_KEY,
  USER_KEY,
  DRAFT_KEY,
  getToken,
  getUser,
  setSession,
  clearSession,
  isLoggedIn,
}
