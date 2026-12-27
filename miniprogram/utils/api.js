const { request } = require('./request')

function query(params) {
  const pairs = []
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && value !== '') {
      pairs.push(encodeURIComponent(key) + '=' + encodeURIComponent(value))
    }
  })
  return pairs.length ? '?' + pairs.join('&') : ''
}

function get(path, params) {
  return request(path + query(params))
}

function post(path, data, headers) {
  return request(path, { method: 'POST', data: data || {}, headers: headers || {} })
}

function put(path, data) {
  return request(path, { method: 'PUT', data: data || {} })
}

function del(path) {
  return request(path, { method: 'DELETE' })
}

module.exports = {
  // 账号
  login: (data) => post('/api/auth/login', data),
  register: (data) => post('/api/auth/register', data),
  me: () => get('/api/auth/me'),
  updateProfile: (data) => put('/api/auth/me', data),
  // 退出登录无论令牌是否已过期都由页面本地完成状态清理，不再跳转登录页
  logout: () => request('/api/auth/logout', { method: 'POST', data: {}, skipAuthRedirect: true }),
  getAddresses: () => get('/api/auth/addresses'),
  createAddress: (data) => post('/api/auth/addresses', data),
  updateAddress: (id, data) => put('/api/auth/addresses/' + id, data),
  deleteAddress: (id) => del('/api/auth/addresses/' + id),
  setDefaultAddress: (id) => put('/api/auth/addresses/' + id + '/default', {}),
  getFavorites: () => get('/api/auth/favorites'),
  addFavorite: (id) => post('/api/auth/favorites/' + id, {}),
  removeFavorite: (id) => del('/api/auth/favorites/' + id),

  // 甜点目录
  getHome: () => get('/api/catalog/home'),
  getCategories: () => get('/api/catalog/categories'),
  getDesserts: (params) => get('/api/catalog/desserts', params),
  getDessert: (id) => get('/api/catalog/desserts/' + id),

  // 预约
  getStores: () => get('/api/booking/stores'),
  getAvailability: (params) => get('/api/booking/availability', params),

  // 交易
  getCart: () => get('/api/trade/cart'),
  addCartItem: (productId, quantity) => post('/api/trade/cart/items', { productId, quantity: quantity || 1 }),
  updateCartItem: (productId, data) => put('/api/trade/cart/items/' + productId, data),
  removeCartItem: (productId) => del('/api/trade/cart/items/' + productId),
  selectAllCart: (selected) => put('/api/trade/cart/select-all', { selected }),
  createOrder: (data, idempotencyKey) => post('/api/trade/orders', data, { 'Idempotency-Key': idempotencyKey }),
  getOrders: (params) => get('/api/trade/orders', params),
  getOrder: (id) => get('/api/trade/orders/' + id),
  payOrder: (id, method) => post('/api/trade/orders/' + id + '/pay', { method }),
  cancelOrder: (id, reason) => post('/api/trade/orders/' + id + '/cancel', { reason: reason || '' }),
  refundOrder: (id, reason) => post('/api/trade/orders/' + id + '/refund', { reason }),
  completeOrder: (id) => post('/api/trade/orders/' + id + '/complete', {}),
  reviewOrder: (id, data) => post('/api/trade/orders/' + id + '/review', data),
  getProductReviews: (productId, limit) => get('/api/trade/reviews', { productId, limit: limit || 4 }),
  getFeaturedReviews: (limit) => get('/api/trade/reviews/featured', { limit: limit || 3 }),
}
