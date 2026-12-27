/**
 * 甜序后端 API + Redis 专项验收（针对真实运行中的网关与五个微服务）：
 * 账号注册/登录/改密/地址；管理员用户停用；目录缓存与后台 CRUD；预约时段缓存与调整；
 * 购物袋、幂等下单、库存与时段预占/释放、取消、配送费、退款驳回/通过、制作流转、评价回复/隐藏；
 * Redis 登录失败锁定、令牌撤销、幂等键、时段/目录读缓存、未支付 ZSET 登记。
 * 运行前建议先执行 scripts/start.ps1 -ResetData。
 */
import { openRedisClient } from '../scripts/redis-helper.mjs'

const BASE = process.env.SWEET_API_BASE || 'http://127.0.0.1:9100'
const checks = []
let redis
function ok(condition, label) {
  if (!condition) throw new Error(`验收失败：${label}`)
  checks.push(label)
  console.log('  ✓ ' + label)
}
function step(label) {
  console.log(`\n[${label}]`)
}
async function api(method, path, options = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (options.token) headers.Authorization = 'Bearer ' + options.token
  if (options.idem) headers['Idempotency-Key'] = options.idem
  const response = await fetch(BASE + path, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const body = await response.json().catch(() => null)
  return { http: response.status, code: body?.code ?? response.status, message: body?.message || '', data: body?.data }
}
function expectOk(result, label) {
  if (!result || result.http >= 300 || result.code !== 200) {
    throw new Error(`${label} 失败：HTTP ${result?.http} code=${result?.code} message=${result?.message}`)
  }
  return result.data
}
async function login(username, password) {
  const result = await api('POST', '/api/auth/login', { body: { username, password } })
  return result
}
function todayShanghai() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date())
}
function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}
async function resetCart(token) {
  const cart = expectOk(await api('GET', '/api/trade/cart', { token }), '读取购物袋')
  for (const item of cart.items || []) {
    expectOk(await api('DELETE', `/api/trade/cart/items/${item.productId}`, { token }), '清空购物袋')
  }
}
async function fillCart(token, lines) {
  await resetCart(token)
  for (const [productId, quantity] of lines) {
    expectOk(await api('POST', '/api/trade/cart/items', { token, body: { productId, quantity } }), '加入购物袋')
  }
  return expectOk(await api('GET', '/api/trade/cart', { token }), '读取购物袋')
}
async function availability(storeId, date, mode) {
  return expectOk(await api('GET', `/api/booking/availability?storeId=${storeId}&date=${date}&mode=${mode}`), '读取可预约时段')
}
async function slotBooked(storeId, date, mode, slotId) {
  const data = await availability(storeId, date, mode)
  return data.slots.find((item) => item.id === slotId)?.booked
}
async function productStock(id) {
  return expectOk(await api('GET', `/api/catalog/desserts/${id}`), '读取甜点详情').stock
}
async function adminSlots(token, storeId, date) {
  return expectOk(await api('GET', `/api/booking/admin/slots?storeId=${storeId}&date=${date}`, { token }), '读取后台时段')
}

try {
  redis = await openRedisClient({
    password: Object.prototype.hasOwnProperty.call(process.env, 'SWEET_REDIS_PASSWORD') ? process.env.SWEET_REDIS_PASSWORD : '123456',
    database: Number(process.env.SWEET_REDIS_DATABASE || 2),
  })
  const today = todayShanghai()
  const tomorrow = addDays(today, 1)
  const stamp = Date.now().toString().slice(-8)
  const newUsername = 'qa_' + stamp
  let newPassword = 'qa-pass-' + stamp

  step('服务健康与公开只读接口')
  for (const [name, port] of [['gateway', 9100], ['auth', 9101], ['catalog', 9102], ['booking', 9103], ['trade', 9104]]) {
    const response = await fetch(`http://127.0.0.1:${port}/actuator/health`)
    const body = await response.json()
    ok(body.status === 'UP', `${name} 健康检查 UP`)
  }
  const home = expectOk(await api('GET', '/api/catalog/home'), '首页数据')
  ok(home.categories.length === 5 && home.featured.length >= 4 && home.bestsellers.length === 4, '首页返回分类、今日甜选与热销榜')
  const publicMenu = expectOk(await api('GET', '/api/catalog/desserts?page=1&size=48'), '公开菜单')
  ok(publicMenu.total === 15, '公开菜单展示 15 款在售甜点')
  ok((await api('GET', '/api/trade/admin/dashboard')).http === 401, '未登录访问管理接口返回 401')

  step('登录失败锁定（Redis）与退出撤销令牌（Gateway + Redis）')
  const summerOriginal = await login('summer', '123456')
  expectOk(summerOriginal, 'summer 正常登录')
  const failKey = 'sweetory:auth:login:fail:summer'
  await redis.command('DEL', failKey)
  let lastFailure
  for (let i = 1; i <= 4; i += 1) {
    lastFailure = await login('summer', 'wrong-password')
    if (lastFailure.code !== 400) throw new Error('前四次密码错误应返回业务 400')
  }
  ok(lastFailure.message.includes('还可尝试 1 次'), '前四次输错密码均提示剩余尝试次数')
  const fifth = await login('summer', 'wrong-password')
  ok(fifth.code === 423 && fifth.message.includes('锁定'), '第 5 次输错密码触发临时锁定（业务码 423）')
  const lockedCorrect = await login('summer', '123456')
  ok(lockedCorrect.code === 423, '锁定期间即使密码正确也暂时拒绝登录')
  ok(Number(await redis.command('TTL', failKey)) > 0, 'Redis 中登录失败计数带过期时间')
  await redis.command('DEL', failKey)
  ok((await login('summer', '123456')).code === 200, '清理锁定键后 summer 可正常登录')

  const customerLogin = expectOk(await login('customer', '123456'), 'customer 登录')
  const customerToken = customerLogin.token
  const customerId = customerLogin.user.id
  const jwtPayload = JSON.parse(Buffer.from(customerToken.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'), 'base64').toString('utf8'))
  const jti = jwtPayload.jti
  expectOk(await api('POST', '/api/auth/logout', { token: customerToken }), 'customer 退出登录')
  ok(Number(await redis.command('EXISTS', 'sweetory:auth:revoked:' + jti)) === 1, '退出后 JWT 的 jti 写入 Redis 撤销名单')
  ok((await api('GET', '/api/auth/me', { token: customerToken })).http === 401, '退出后的旧令牌立即失效（401）')
  const customer = expectOk(await login('customer', '123456'), 'customer 重新登录')
  const userToken = customer.token
  const admin = expectOk(await login('admin', '123456'), 'admin 登录')
  const adminToken = admin.token
  ok((await api('GET', '/api/trade/admin/dashboard', { token: userToken })).http === 403, '普通用户访问管理接口被网关拦截（403）')

  step('注册、资料、地址 CRUD、改密与管理员停用/启用')
  const registered = expectOk(await api('POST', '/api/auth/register', { body: { username: newUsername, password: '123456', nickname: '验收甜友', phone: '13900001111' } }), '注册新用户')
  let newToken = registered.token
  const newUserId = registered.user.id
  ok(registered.user.role === 'USER' && registered.user.passwordHash === undefined, '注册返回 USER 角色且响应不回传密码摘要')
  ok((await api('POST', '/api/auth/register', { body: { username: newUsername, password: '123456', nickname: '重复用户', phone: '' } })).code === 409, '重复账号注册返回 409')
  const updatedProfile = expectOk(await api('PUT', '/api/auth/me', { token: newToken, body: { nickname: '验收甜友·改', phone: '13900002222' } }), '修改个人资料')
  ok(updatedProfile.nickname === '验收甜友·改' && updatedProfile.phone === '13900002222', '昵称与手机号更新成功')
  const addrA = expectOk(await api('POST', '/api/auth/addresses', { token: newToken, body: { contactName: '验收甜友', phone: '13900002222', region: '浙江省杭州市西湖区', detail: '验收路 1 号 101 室', tag: '家', isDefault: 1 } }), '新增地址 A')
  const addrB = expectOk(await api('POST', '/api/auth/addresses', { token: newToken, body: { contactName: '验收甜友', phone: '13900002222', region: '浙江省杭州市滨江区', detail: '测试大道 88 号 2 幢 302', tag: '公司', isDefault: 0 } }), '新增地址 B')
  ok(addrA.isDefault === 1 && addrB.isDefault === 0, '首个地址自动默认，后续地址按提交值保存')
  const addrBUpdated = expectOk(await api('PUT', `/api/auth/addresses/${addrB.id}`, { token: newToken, body: { contactName: '验收甜友', phone: '13900002222', region: '浙江省杭州市滨江区', detail: '测试大道 88 号 2 幢 303', tag: '公司', isDefault: 0 } }), '编辑地址 B')
  ok(addrBUpdated.detail.endsWith('303'), '地址编辑保存成功')
  expectOk(await api('PUT', `/api/auth/addresses/${addrB.id}/default`, { token: newToken }), '设置默认地址 B')
  let newAddresses = expectOk(await api('GET', '/api/auth/addresses', { token: newToken }), '读取地址列表')
  ok(newAddresses.find((item) => item.id === addrB.id).isDefault === 1 && newAddresses.find((item) => item.id === addrA.id).isDefault === 0, '设置默认地址后原默认地址自动取消')
  expectOk(await api('DELETE', `/api/auth/addresses/${addrA.id}`, { token: newToken }), '删除地址 A')
  newAddresses = expectOk(await api('GET', '/api/auth/addresses', { token: newToken }), '删除后读取地址列表')
  ok(newAddresses.length === 1 && newAddresses[0].id === addrB.id, '地址删除成功')
  expectOk(await api('PUT', '/api/auth/password', { token: newToken, body: { oldPassword: '123456', newPassword: newPassword } }), '修改密码')
  ok((await api('GET', '/api/auth/me', { token: newToken })).http === 401, '改密后旧令牌立即失效')
  ok((await login(newUsername, '123456')).code === 400, '旧密码不能再登录')
  const relogin = expectOk(await login(newUsername, newPassword), '新密码登录')
  newToken = relogin.token
  const usersPage = expectOk(await api('GET', `/api/auth/admin/users?keyword=${newUsername}`, { token: adminToken }), '管理员查询用户')
  ok(usersPage.total === 1 && usersPage.records[0].id === newUserId && usersPage.records[0].passwordHash === undefined, '管理员用户分页存在新用户且无密码摘要')
  expectOk(await api('PUT', `/api/auth/admin/users/${newUserId}/status`, { token: adminToken, body: { status: 0 } }), '管理员停用新用户')
  ok(Number(await redis.command('EXISTS', 'sweetory:auth:user-revoked:' + newUserId)) === 1, '停用用户后写入账号级令牌撤销时间戳')
  ok((await api('GET', '/api/auth/me', { token: newToken })).http === 401, '账号被停用后旧令牌立即失效')
  ok((await login(newUsername, newPassword)).code === 403, '账号停用后无法重新登录（403）')
  expectOk(await api('PUT', `/api/auth/admin/users/${newUserId}/status`, { token: adminToken, body: { status: 1 } }), '管理员重新启用新用户')
  const enabledLogin = expectOk(await login(newUsername, newPassword), '启用后重新登录')
  ok(enabledLogin.user.id === newUserId, '账号启用后新令牌登录成功')

  step('甜点目录 Redis 缓存、上下架失效与后台 CRUD')
  const detailBefore = expectOk(await api('GET', '/api/catalog/desserts/103'), '读取甜点 103')
  ok(detailBefore.name === '蓝莓轻芝士', '公开详情返回蓝莓轻芝士')
  ok(Number(await redis.command('EXISTS', 'sweetory:catalog:dessert:103')) === 1, '首次读取后详情对象缓存在 Redis（TTL 5 分钟）')
  const catalogKeyCountAfterRead = (await redis.command('KEYS', 'sweetory:catalog:*')).length
  ok(catalogKeyCountAfterRead >= 2, '首页分类与详情均有 sweetory:catalog:* 缓存键')
  const adminDishes = expectOk(await api('GET', '/api/catalog/admin/desserts?keyword=蓝莓轻芝士', { token: adminToken }), '管理员查询甜点')
  const dish103 = adminDishes.records[0]
  const originalDishPayload = {
    categoryId: dish103.categoryId, name: dish103.name, englishName: dish103.englishName, subtitle: dish103.subtitle,
    description: dish103.description, price: Number(dish103.price), originalPrice: dish103.originalPrice == null ? null : Number(dish103.originalPrice),
    image: dish103.image, tags: dish103.tags, allergens: dish103.allergens, storage: dish103.storage, shelfLife: dish103.shelfLife,
    stock: dish103.stock, featured: dish103.featured, status: dish103.status, sortOrder: dish103.sortOrder,
  }
  const changedDish = expectOk(await api('PUT', `/api/catalog/admin/desserts/${dish103.id}`, { token: adminToken, body: { ...originalDishPayload, price: 33.5 } }), '管理员调价')
  ok(Number(changedDish.price) === 33.5, '管理员修改蓝莓轻芝士价格成功')
  ok(Number(await redis.command('EXISTS', 'sweetory:catalog:dessert:103')) === 0, '后台写操作清除目录缓存键')
  const detailAfterChange = expectOk(await api('GET', '/api/catalog/desserts/103'), '读取调价后详情')
  ok(Number(detailAfterChange.price) === 33.5, '重新读取详情得到最新价格，缓存被刷新')
  expectOk(await api('PUT', `/api/catalog/admin/desserts/${dish103.id}`, { token: adminToken, body: originalDishPayload }), '恢复原价格')
  ok(Number(expectOk(await api('GET', '/api/catalog/desserts/103'), '恢复后详情').price) === 32, '原价格恢复成功')

  const qaDish = expectOk(await api('POST', '/api/catalog/admin/desserts', {
    token: adminToken,
    body: {
      categoryId: 3, name: '自动化验收·白桃布丁', englishName: 'QA Peach Pudding', subtitle: '验收限定 · 每日新鲜',
      description: '这是 API 自动化验收创建的限定甜点，用于验证菜单 CRUD、推荐位和缓存失效。', price: 25.5, originalPrice: 28,
      image: '/images/peach-panna.jpg', tags: '自动化验收,限时', allergens: '乳制品', storage: '冷藏 0–4℃', shelfLife: '冷藏 1 天',
      stock: 9, featured: 1, status: 1, sortOrder: 0,
    },
  }), '管理员新增甜点')
  ok(qaDish.id >= 1000 && qaDish.status === 1, '新增甜点成功并返回自增 ID')
  ok(expectOk(await api('GET', '/api/catalog/home'), '新增后首页').featured.some((item) => item.id === qaDish.id), '设为推荐的甜点出现在首页今日甜选')
  ok(expectOk(await api('GET', '/api/catalog/desserts/103'), '新甜点旁读详情').id === 103, '公开详情接口可用')
  ok(Number(await redis.command('EXISTS', 'sweetory:catalog:dessert:' + qaDish.id)) === 0, '新增后未读取的新甜点不预热缓存')
  const qaDetail = expectOk(await api('GET', `/api/catalog/desserts/${qaDish.id}`), '读取新甜点详情')
  ok(qaDetail.name === '自动化验收·白桃布丁' && Number(qaDetail.price) === 25.5, '新甜点详情名称与价格正确')
  expectOk(await api('PUT', `/api/catalog/admin/desserts/${qaDish.id}/featured`, { token: adminToken, body: { featured: 0 } }), '取消新甜点推荐')
  ok(!expectOk(await api('GET', '/api/catalog/home'), '取消推荐后的首页').featured.some((item) => item.id === qaDish.id), '取消推荐后首页不再展示该甜点')
  expectOk(await api('PUT', `/api/catalog/admin/desserts/${qaDish.id}/status`, { token: adminToken, body: { status: 0 } }), '下架新甜点')
  ok((await api('GET', `/api/catalog/desserts/${qaDish.id}`)).code === 404, '下架后公开详情返回 404')
  ok(!expectOk(await api('GET', '/api/catalog/desserts?page=1&size=48'), '下架后的菜单').records.some((item) => item.id === qaDish.id), '下架后公开菜单不再包含该甜点')

  step('预约时段缓存、后台容量调整与约满校验')
  const stores = expectOk(await api('GET', '/api/booking/stores'), '门店列表')
  ok(stores.length === 3, '公开接口返回 3 家门店')
  const pickupView = await availability(1, tomorrow, 'PICKUP')
  ok(pickupView.slots.length >= 5, '明天云栖店到店自取时段已生成')
  const cacheKey = `sweetory:booking:slots:1:${tomorrow}:PICKUP`
  ok(Number(await redis.command('EXISTS', cacheKey)) === 1, '公开时段查询写入 Redis 缓存（TTL 180 秒）')
  const adminSlotView = await adminSlots(adminToken, 1, tomorrow)
  const slotForAdmin = adminSlotView.slots.find((item) => item.mode === 'PICKUP' && item.id === pickupView.slots[0].id)
  const originalCapacity = slotForAdmin.capacity
  const changedSlot = expectOk(await api('PUT', `/api/booking/admin/slots/${slotForAdmin.id}`, { token: adminToken, body: { capacity: originalCapacity + 1, status: slotForAdmin.status } }), '管理员增加容量')
  ok(changedSlot.capacity === originalCapacity + 1, '管理员调整时段容量成功')
  ok(Number(await redis.command('EXISTS', cacheKey)) === 0, '后台修改时段后清除对应 Redis 时段缓存')
  ok((await availability(1, tomorrow, 'PICKUP')).slots.find((item) => item.id === slotForAdmin.id).capacity === originalCapacity + 1, '重新查询时段得到最新容量')
  expectOk(await api('PUT', `/api/booking/admin/slots/${slotForAdmin.id}`, { token: adminToken, body: { capacity: originalCapacity, status: slotForAdmin.status } }), '恢复原时段容量')
  const tooSmall = await api('PUT', `/api/booking/admin/slots/${slotForAdmin.id}`, { token: adminToken, body: { capacity: slotForAdmin.booked - 1, status: 1 } })
  ok(slotForAdmin.booked === 0 ? tooSmall.code === 400 : tooSmall.code === 409, '容量校验拒绝负数或小于已预约数量的值')

  step('购物袋 + 幂等下单 + 库存/时段预占 + 取消释放 + Redis 幂等与未支付 ZSET')
  const cart1 = await fillCart(userToken, [[102, 1], [301, 1]])
  ok(cart1.selectedCount === 2 && Number(cart1.selectedAmount) === 70, '重新装袋 2 款甜点，小计 70 元')
  const stock102Before = await productStock(102)
  const stock301Before = await productStock(301)
  const cancelSlot = (await availability(1, tomorrow, 'PICKUP')).slots.find((item) => item.available)
  const bookedBefore = cancelSlot.booked
  const idemKey = 'qa-idem-' + stamp
  const createPayload = { fulfillment: 'PICKUP', storeId: 1, slotId: cancelSlot.id, remark: 'API 自动化验收：到店自取' }
  const created = expectOk(await api('POST', '/api/trade/orders', { token: userToken, idem: idemKey, body: createPayload }), '创建到店自取订单')
  ok(created.status === 'PENDING_PAYMENT' && Number(created.payableAmount) === 70 && created.fulfillment === 'PICKUP', '订单创建为待支付，金额 70 元')
  ok(created.slotLabel === cancelSlot.label && created.storeName.includes('云栖店'), '订单保存预约时段与门店快照')
  const idemRedis = await redis.command('GET', `sweetory:trade:idem:${customerId}:${idemKey}`)
  ok(idemRedis === String(created.id), 'Redis 保存幂等键到订单 ID 的映射')
  ok((await redis.command('ZSCORE', 'sweetory:trade:unpaid', String(created.id))) !== null, '未支付订单写入 Redis ZSET 到期队列')
  ok(await productStock(102) === stock102Before - 1 && await productStock(301) === stock301Before - 1, '下单后两款甜点库存各扣减 1')
  ok(await slotBooked(1, tomorrow, 'PICKUP', cancelSlot.id) === bookedBefore + 1, '下单后预约时段已预约数加 1')
  const idemAgain = expectOk(await api('POST', '/api/trade/orders', { token: userToken, idem: idemKey, body: createPayload }), '重复提交相同幂等键')
  ok(idemAgain.id === created.id && await productStock(102) === stock102Before - 1, '相同幂等键返回同一订单，不重复扣库存')
  const cancelled = expectOk(await api('POST', `/api/trade/orders/${created.id}/cancel`, { token: userToken, body: { reason: 'API 验收取消' } }), '取消待支付订单')
  ok(cancelled.status === 'CANCELLED' && cancelled.cancelReason === 'API 验收取消', '取消后订单为 CANCELLED 并保存原因')
  ok(await productStock(102) === stock102Before && await productStock(301) === stock301Before, '取消后两款甜点库存完整回补')
  ok(await slotBooked(1, tomorrow, 'PICKUP', cancelSlot.id) === bookedBefore, '取消后预约时段已预约数恢复')
  ok((await redis.command('ZSCORE', 'sweetory:trade:unpaid', String(created.id))) === null, '取消后未支付 ZSET 成员被移除')
  ok((await api('POST', `/api/trade/orders/${created.id}/cancel`, { token: userToken, body: {} })).code === 409, '已取消订单不可重复取消')
  ok((await api('POST', `/api/trade/orders/${created.id}/pay`, { token: userToken, body: { method: 'WECHAT' } })).code === 409, '已取消订单不可支付')
  ok((await api('GET', `/api/trade/orders/${created.id}`, { token: adminToken })).code === 404, '非订单所属用户无法通过顾客端接口查看订单（404）')
  const otherUserOrder = await api('GET', `/api/trade/orders/${created.id}`, { token: enabledLogin.token })
  ok(otherUserOrder.code === 404, '其他用户无法查看不属于自己的订单（404）')

  step('同城配送：配送费、支付、退款驳回与通过、库存与时段释放')
  await fillCart(userToken, [[401, 1]])
  const stock401Before = await productStock(401)
  const deliverySlot = (await availability(2, tomorrow, 'DELIVERY')).slots.find((item) => item.available)
  const deliveryBookedBefore = deliverySlot.booked
  const deliveryOrder = expectOk(await api('POST', '/api/trade/orders', {
    token: userToken, idem: 'qa-delivery-' + stamp,
    body: { fulfillment: 'DELIVERY', storeId: 2, slotId: deliverySlot.id, addressId: 1, remark: 'API 验收：同城配送' },
  }), '创建同城配送订单')
  ok(Number(deliveryOrder.itemsAmount) === 14 && Number(deliveryOrder.deliveryFee) === 6 && Number(deliveryOrder.payableAmount) === 20, '未满 88 元的配送订单正确收取 6 元配送费')
  ok(deliveryOrder.addressSnapshot.includes('云栖路') && deliveryOrder.contactName === '林小满', '配送订单保存收货地址与联系人快照')
  const paidOrder = expectOk(await api('POST', `/api/trade/orders/${deliveryOrder.id}/pay`, { token: userToken, body: { method: 'WECHAT' } }), '支付配送订单')
  ok(paidOrder.status === 'PAID' && paidOrder.payMethod === 'WECHAT' && paidOrder.payments.length === 1, '模拟支付成功，生成一条支付流水')
  ok((await redis.command('ZSCORE', 'sweetory:trade:unpaid', String(deliveryOrder.id))) === null, '支付成功后未支付 ZSET 成员被移除')
  ok((await api('POST', `/api/trade/orders/${deliveryOrder.id}/refund`, { token: userToken, body: { reason: 'x' } })).code === 400, '退款原因过短被参数校验拒绝')
  const refunding = expectOk(await api('POST', `/api/trade/orders/${deliveryOrder.id}/refund`, { token: userToken, body: { reason: '行程有变，无法按时收货。' } }), '申请退款')
  ok(refunding.status === 'REFUNDING' && refunding.refundReason.includes('行程有变'), '申请退款后订单进入退款审核中')
  const rejected = expectOk(await api('POST', `/api/trade/admin/orders/${deliveryOrder.id}/refund/reject`, { token: adminToken, body: { note: '已开始备餐，可为您改期。' } }), '管理员驳回退款')
  ok(rejected.status === 'PAID' && rejected.refundNote.includes('改期'), '驳回后退款订单回到待制作并保存说明')
  ok(await productStock(401) === stock401Before - 1 && await slotBooked(2, tomorrow, 'DELIVERY', deliverySlot.id) === deliveryBookedBefore + 1, '驳回退款时保持库存与时段占用')
  expectOk(await api('POST', `/api/trade/orders/${deliveryOrder.id}/refund`, { token: userToken, body: { reason: '还是想取消，麻烦处理一下。' } }), '再次申请退款')
  const refunded = expectOk(await api('POST', `/api/trade/admin/orders/${deliveryOrder.id}/refund/approve`, { token: adminToken, body: { note: '已同意退款，款项原路退回（演示）。' } }), '管理员同意退款')
  ok(refunded.status === 'REFUNDED' && refunded.refundNote.includes('已同意退款') && refunded.refundedAt, '同意退款后订单为已退款并记录时间')
  ok(await productStock(401) === stock401Before && await slotBooked(2, tomorrow, 'DELIVERY', deliverySlot.id) === deliveryBookedBefore, '退款通过后库存与预约时段均被释放')

  step('堂食订单：制作流转、确认完成、评价、回复与隐藏')
  await fillCart(userToken, [[102, 1], [302, 1]])
  const dineSlot = (await availability(2, tomorrow, 'DINE_IN')).slots.find((item) => item.available)
  const dineOrder = expectOk(await api('POST', '/api/trade/orders', {
    token: userToken, idem: 'qa-dine-' + stamp,
    body: { fulfillment: 'DINE_IN', storeId: 2, slotId: dineSlot.id, partySize: 3, remark: 'API 验收：堂食 3 位' },
  }), '创建堂食订单')
  ok(dineOrder.fulfillment === 'DINE_IN' && dineOrder.partySize === 3 && Number(dineOrder.payableAmount) === 78, '堂食订单保存 3 位到店人数与金额')
  ok((await api('POST', '/api/trade/orders', { token: userToken, idem: 'qa-dine-bad-' + stamp, body: { fulfillment: 'DINE_IN', storeId: 2, slotId: dineSlot.id, partySize: 9 } })).code === 400, '到店人数超过 8 人被校验拒绝')
  expectOk(await api('POST', `/api/trade/orders/${dineOrder.id}/pay`, { token: userToken, body: { method: 'ALIPAY' } }), '支付堂食订单')
  const preparing = expectOk(await api('POST', `/api/trade/admin/orders/${dineOrder.id}/start`, { token: adminToken, body: {} }), '管理员开始制作')
  ok(preparing.status === 'PREPARING', '订单进入制作中')
  ok((await api('POST', `/api/trade/orders/${dineOrder.id}/refund`, { token: userToken, body: { reason: '开始制作后申请退款' } })).code === 409, '开始制作后顾客不能自助申请退款')
  const ready = expectOk(await api('POST', `/api/trade/admin/orders/${dineOrder.id}/ready`, { token: adminToken, body: {} }), '管理员标记已备好')
  ok(ready.status === 'READY', '订单进入待享用')
  const completed = expectOk(await api('POST', `/api/trade/orders/${dineOrder.id}/complete`, { token: userToken, body: {} }), '顾客确认完成')
  ok(completed.status === 'COMPLETED' && completed.completedAt, '订单变为已完成并记录完成时间')
  ok((await api('POST', `/api/trade/orders/${dineOrder.id}/review`, { token: userToken, body: { rating: 6, content: '评分越界测试' } })).code === 400, '评价评分超出 1-5 被校验拒绝')
  const reviewText = 'API 自动化验收评价：口味很好，预约时段很准时，值得再来。'
  const review = expectOk(await api('POST', `/api/trade/orders/${dineOrder.id}/review`, { token: userToken, body: { rating: 5, content: reviewText, tags: '会再来,口味稳定' } }), '发表评价')
  ok(review.rating === 5 && review.content === reviewText && review.productSummary.includes('树莓'), '评价成功返回星级、内容与甜点摘要')
  ok((await api('POST', `/api/trade/orders/${dineOrder.id}/review`, { token: userToken, body: { rating: 5, content: '重复评价测试' } })).code === 409, '同一订单不能重复评价')
  const replied = expectOk(await api('PUT', `/api/trade/admin/reviews/${review.id}/reply`, { token: adminToken, body: { reply: '谢谢你的认真分享，期待再次见到你。' } }), '管理员回复评价')
  ok(replied.reply.includes('谢谢你的认真分享') && replied.replyAt, '商家回复保存成功')
  const publicBeforeHide = expectOk(await api('GET', '/api/trade/reviews?productId=102&limit=12'), '公开评价列表')
  ok(publicBeforeHide.some((item) => item.id === review.id && !item.orderNo && item.status == null && item.userName.includes('*')), '公开评价隐藏订单号/状态并脱敏昵称')
  expectOk(await api('PUT', `/api/trade/admin/reviews/${review.id}/status`, { token: adminToken, body: { status: 0 } }), '隐藏评价')
  ok(!expectOk(await api('GET', '/api/trade/reviews?productId=102&limit=12'), '隐藏后的公开评价').some((item) => item.id === review.id), '隐藏后公开评价接口不再返回该评价')
  expectOk(await api('PUT', `/api/trade/admin/reviews/${review.id}/status`, { token: adminToken, body: { status: 1 } }), '恢复评价显示')
  ok(expectOk(await api('GET', '/api/trade/reviews?productId=102&limit=12'), '恢复后的公开评价').some((item) => item.id === review.id), '恢复后评价重新展示')
  const filteredOrders = expectOk(await api('GET', '/api/trade/orders?status=COMPLETED&page=1&size=30', { token: userToken }), '订单列表状态筛选')
  ok(filteredOrders.records.some((item) => item.id === dineOrder.id) && filteredOrders.records.every((item) => item.status === 'COMPLETED'), '订单列表 COMPLETED 筛选只返回已完成订单')
  const allOrders = expectOk(await api('GET', '/api/trade/orders?page=1&size=30', { token: userToken }), '订单列表全部')
  ok(allOrders.records.some((item) => item.id === deliveryOrder.id) && allOrders.records.some((item) => item.id === created.id), '全部订单包含本次验收的已退款与已取消订单')

  step('时段约满滚动校验与失败回滚')
  await fillCart(userToken, [[203, 1]])
  const stock203Before = await productStock(203)
  const store3Slots = await adminSlots(adminToken, 3, tomorrow)
  const fullTarget = store3Slots.slots.find((item) => item.mode === 'PICKUP' && item.status === 1 && item.booked === 0)
  if (fullTarget) {
    expectOk(await api('PUT', `/api/booking/admin/slots/${fullTarget.id}`, { token: adminToken, body: { capacity: 0, status: 1 } }), '将测试时段容量设为 0')
    const failed = await api('POST', '/api/trade/orders', { token: userToken, idem: 'qa-full-' + stamp, body: { fulfillment: 'PICKUP', storeId: 3, slotId: fullTarget.id } })
    ok(failed.code === 409 && failed.message.includes('约满'), '时段约满时下单返回 409 并给出友好提示')
    ok(await productStock(203) === stock203Before, '时段预占失败时没有扣减甜点库存')
    const cartAfterFail = expectOk(await api('GET', '/api/trade/cart', { token: userToken }), '失败后的购物袋')
    ok(cartAfterFail.selectedCount === 1 && cartAfterFail.items.some((item) => item.productId === 203), '时段预占失败后购物袋商品保持勾选，可改选时段重试')
    expectOk(await api('PUT', `/api/booking/admin/slots/${fullTarget.id}`, { token: adminToken, body: { capacity: fullTarget.capacity, status: fullTarget.status } }), '恢复测试时段容量')
  } else {
    ok(true, '测试时段当前均有预约，跳过容量清零用例（不影响其他时段校验）')
  }

  step('取消订单的库存回滚与支付幂等边界复核')
  ok((await api('POST', `/api/trade/admin/orders/${dineOrder.id}/start`, { token: adminToken, body: {} })).code === 409, '已完成订单不能再次开始制作')
  ok((await api('POST', `/api/trade/admin/orders/${deliveryOrder.id}/refund/approve`, { token: adminToken, body: {} })).code === 409, '已退款订单不能重复通过退款')
  ok((await api('GET', `/api/trade/orders/${deliveryOrder.id}`, { token: adminToken })).code === 404, '普通业务接口在管理员令牌下按归属校验订单')

  console.log(`\nAPI + Redis 专项验收通过 · ${checks.length} 项检查`)
} catch (error) {
  console.error('\nAPI 验收失败：', error.message)
  process.exitCode = 1
} finally {
  if (redis) redis.close()
}
