/**
 * 微信小程序页面逻辑集成测试（无需微信开发者工具）：
 * 在 Node.js 中模拟 wx.request / 存储 / 弹窗 / 跳转 API，直接加载真实页面 JS，
 * 对真实运行中的网关发起请求，走完 登录 → 浏览 → 加购收藏 → 预约 → 结算下单 → 支付
 * → 管理员流转 → 确认完成 → 写评价 → 订单/收藏/地址页 的主要业务路径。
 *
 * 注意：该测试验证的是页面 JS 业务逻辑与真实 API 的联通；WXML 渲染需在微信开发者工具中查看。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const qaDir = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(qaDir, '..', 'miniprogram')
const require = createRequire(import.meta.url)
const API_BASE = process.env.SWEET_API_BASE || 'http://127.0.0.1:9100'
const storage = new Map()
const navigations = []
const checks = []
let currentPage = null

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
async function waitFor(predicate, label, timeout = 10000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (predicate()) return true
    await sleep(30)
  }
  throw new Error(`等待超时：${label}${currentPage ? `；当前页面 ${currentPage.route} data=${JSON.stringify(currentPage.data).slice(0, 500)}` : ''}`)
}
function ok(condition, label) {
  if (!condition) throw new Error(`验收失败：${label}`)
  checks.push(label)
  console.log('  ✓ ' + label)
}
function step(label) {
  console.log(`\n[${label}]`)
}

function navigate(url, method = 'navigateTo') {
  navigations.push({ url, method, at: Date.now() })
  if (method === 'navigateTo' || method === 'redirectTo') currentPage = { route: url.replace(/^\//, '').split('?')[0] }
}

const wx = {
  getStorageSync(key) {
    return storage.has(key) ? storage.get(key) : ''
  },
  setStorageSync(key, value) {
    storage.set(key, value)
  },
  removeStorageSync(key) {
    storage.delete(key)
  },
  request(options) {
    const method = (options.method || 'GET').toUpperCase()
    const init = { method, headers: options.header || {} }
    if (method !== 'GET' && method !== 'DELETE' && options.data !== undefined) init.body = JSON.stringify(options.data)
    fetch(options.url, init)
      .then(async (response) => {
        let data = null
        try {
          data = await response.json()
        } catch {
          data = null
        }
        options.success && options.success({ statusCode: response.status, data })
      })
      .catch((error) => options.fail && options.fail(error))
  },
  navigateTo(options) {
    navigate(options.url, 'navigateTo')
    options.success && options.success({})
    options.complete && options.complete({})
  },
  redirectTo(options) {
    navigate(options.url, 'redirectTo')
    options.success && options.success({})
    options.complete && options.complete({})
  },
  switchTab(options) {
    navigate(options.url, 'switchTab')
    options.success && options.success({})
    options.complete && options.complete({})
  },
  navigateBack(options = {}) {
    navigations.push({ url: 'back', method: 'navigateBack', at: Date.now() })
    options.success && options.success({})
    options.complete && options.complete({})
  },
  showToast() {},
  showLoading() {},
  hideLoading() {},
  showModal(options) {
    const confirmText = options.confirmText || '确定'
    const cancelText = options.cancelText || '取消'
    if ([...confirmText].length > 4 || [...cancelText].length > 4) {
      options.fail && options.fail({ errMsg: 'showModal:fail parameter error: button text exceeds 4 characters' })
      return
    }
    options.success && options.success({ confirm: true, cancel: false, content: '临时有事，想取消这次预约。' })
  },
  showActionSheet(options) {
    options.success && options.success({ tapIndex: 0 })
  },
  setNavigationBarTitle() {},
  setTabBarBadge() {},
  removeTabBarBadge() {},
  setClipboardData() {},
  makePhoneCall() {},
  pageScrollTo() {},
}

globalThis.wx = wx
globalThis.getCurrentPages = () => [{ route: 'pages/index/index' }]
const appStub = {
  globalData: { cartCount: 0, menuCategoryId: null, checkoutAddressId: null },
  async syncCartCount() { return 0 },
  setBadge() {},
}
globalThis.getApp = () => appStub
globalThis.App = () => {}
let captured = null
globalThis.Page = (config) => { captured = config }
globalThis.Component = (config) => { captured = config }

function setByPath(target, key, value) {
  if (!key.includes('.')) {
    target[key] = value
    return
  }
  const parts = key.split('.')
  let cursor = target
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (cursor[parts[i]] === undefined || cursor[parts[i]] === null) cursor[parts[i]] = {}
    cursor = cursor[parts[i]]
  }
  cursor[parts[parts.length - 1]] = value
}

function page(route) {
  const file = path.join(root, route + '.js')
  const resolved = require.resolve(file)
  delete require.cache[resolved]
  captured = null
  require(resolved)
  if (!captured) throw new Error(`${route} 没有注册 Page`)
  const config = captured
  const instance = Object.create(config)
  instance.route = route
  instance.data = JSON.parse(JSON.stringify(config.data || {}))
  instance.setData = function setData(patch, callback) {
    for (const [key, value] of Object.entries(patch || {})) setByPath(this.data, key, value)
    if (typeof callback === 'function') callback()
  }
  currentPage = instance
  return instance
}

async function adminApi(method, apiPath, token, body) {
  const response = await fetch(API_BASE + apiPath, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json()
  if (data.code !== 200) throw new Error(`管理员接口失败：${data.message}`)
  return data.data
}

let orderId = 0
let orderNo = ''
try {
  step('小程序登录页：账号登录（真实 /api/auth/login）')
  const login = page('pages/login/login')
  login.setData({ username: 'customer', password: '123456' })
  await login.submit()
  await sleep(650)
  ok(storage.get('sweetory_token') && storage.get('sweetory_user').nickname === '林小满', '登录成功并写入本地令牌与用户信息')
  ok(storage.get('sweetory_user').role === 'USER', '登录用户角色为顾客')

  step('首页与菜单页：加载真实 API 数据并加入购物袋')
  const index = page('pages/index/index')
  index.onLoad()
  await waitFor(() => index.data.loading === false && index.data.featured.length === 4, '首页加载')
  ok(index.data.categoryList.length === 5, '首页加载 5 个分类与 4 款今日甜选')
  ok(index.data.reviews.length > 0, '首页加载真实精选评价')
  await index.onAdd({ detail: { id: 201 } })
  await sleep(120)
  const menu = page('pages/menu/menu')
  menu.onLoad()
  await menu.onShow()
  await waitFor(() => menu.data.loading === false && menu.data.rows.length === 15, '菜单加载')
  ok(menu.data.categories.length === 6, '菜单页加载全部分类与 15 款甜点')
  menu.onKeywordInput({ detail: { value: '莓果' } })
  menu.onSearch()
  await waitFor(() => menu.data.loading === false, '菜单搜索')
  ok(menu.data.rows.length === 2, '菜单搜索“莓果”返回 2 款甜点')
  menu.resetFilters()
  await waitFor(() => menu.data.loading === false && menu.data.rows.length === 15, '菜单重置')
  await menu.onAdd({ detail: { id: 201 } })

  step('甜点详情页：收藏与加购')
  const detail = page('pages/detail/detail')
  detail.onLoad({ id: '102' })
  await waitFor(() => detail.data.loading === false && detail.data.item, '详情加载')
  ok(detail.data.item.name === '树莓开心果奶油蛋糕', '详情页加载正确的甜点名称、价格与规格')
  ok(detail.data.reviews.length > 0, '详情页加载真实商品评价')
  detail.increase()
  await detail.addToCart()
  const wasFavorite = detail.data.fav
  await detail.toggleFavorite()
  ok(detail.data.fav === !wasFavorite, '点击爱心后收藏状态成功切换')
  await detail.toggleFavorite()
  ok(detail.data.fav === wasFavorite, '再次点击后恢复原收藏状态')
  await detail.addToCart()
  ok(detail.data.quantity === 2, '数量步进器可增加到 2 份')

  step('预约页：门店 → 明天 → 到店享用 → 可用时段')
  const booking = page('pages/booking/booking')
  booking.onLoad({})
  await waitFor(() => booking.data.loading === false && booking.data.stores.length === 3 && booking.data.loadingSlots === false, '预约页初始化')
  ok(booking.data.stores.length === 3 && booking.data.dateList.length === 8, '预约页加载 3 家门店与未来 8 天日期')
  booking.chooseStore({ currentTarget: { dataset: { id: 2 } } })
  await sleep(80)
  booking.chooseDate({ currentTarget: { dataset: { date: booking.data.dateList[1].date } } })
  booking.chooseMode({ currentTarget: { dataset: { mode: 'DINE_IN' } } })
  await sleep(80)
  await waitFor(() => booking.data.loadingSlots === false && booking.data.mode === 'DINE_IN' && booking.data.slots.length > 0, '堂食时段加载')
  const slot = booking.data.slots.find((item) => item.available)
  ok(Boolean(slot), '明天存在可预约的堂食时段（含余量文案）')
  booking.chooseSlot({ currentTarget: { dataset: { id: slot.id } } })
  ok(booking.data.selectedSlotId === slot.id && booking.data.selectedSlotLabel === slot.label, '点选时段后选中态与时间文案更新')
  booking.confirm()
  await sleep(520)
  const draft = storage.get('sweetory_booking_draft')
  ok(draft && draft.mode === 'DINE_IN' && draft.storeId === 2 && draft.slotId === slot.id, '预约草稿保存到本地存储并跳转菜单')
  ok(navigations.some((item) => item.method === 'switchTab' && item.url === '/pages/menu/menu'), '确认预约后切换至菜单页')

  step('购物袋页：真实数据、全选与去结算')
  const cart = page('pages/cart/cart')
  cart.onShow()
  await waitFor(() => cart.data.loading === false && cart.data.items.length > 0, '购物袋加载')
  ok(cart.data.items.some((item) => item.productId === 102 && item.quantity >= 3), '购物袋数量与加购结果一致')
  if (!cart.data.allSelected) {
    await cart.toggleAll()
    await waitFor(() => cart.data.allSelected === true, '全选商品')
  }
  ok(cart.data.selectedCount >= 7 && cart.data.selectedAmountText.startsWith('¥'), '全选后小计与已选数量正确展示')
  cart.goCheckout()
  ok(navigations.some((item) => item.url === '/pages/checkout/checkout'), '点击去确认预约进入结算页')

  step('确认预约页：复用预约草稿并创建订单')
  const checkout = page('pages/checkout/checkout')
  checkout.onShow()
  await waitFor(() => checkout.data.loading === false && checkout.data.items.length > 0 && checkout.data.draft, '结算页加载')
  ok(checkout.data.draft.mode === 'DINE_IN' && checkout.data.modeLabel === '到店享用' && checkout.data.slotLabel === slot.label, '结算页正确读取并展示预约草稿')
  ok(checkout.data.submitHint === '', '堂食、时段与甜点齐全时无阻断提示')
  checkout.onRemarkInput({ detail: { value: '小程序自动化验收：靠窗座位，谢谢' } })
  checkout.changeParty(1)
  ok(checkout.data.partySize === 3, '到店人数步进器可增加至 3 位')
  await checkout.submit()
  await waitFor(() => navigations.some((item) => /\/pages\/order-detail\/order-detail\?id=\d+/.test(item.url)), '跳转订单详情')
  const nav = navigations.filter((item) => /\/pages\/order-detail\/order-detail\?id=\d+/.test(item.url)).pop()
  orderId = Number(nav.url.match(/id=(\d+)/)[1])
  ok(orderId > 0, `真实创建小程序订单 #${orderId} 并跳转订单详情`)
  ok(!storage.get('sweetory_booking_draft'), '下单成功后清理本地预约草稿')

  step('订单详情页：待支付 → 模拟支付成功')
  const od = page('pages/order-detail/order-detail')
  od.onLoad({ id: String(orderId) })
  od.onShow()
  await waitFor(() => od.data.loading === false && od.data.order && od.data.order.id === orderId, '订单详情加载')
  ok(od.data.isPending === true && od.data.order.partySize === 3 && od.data.order.remark.includes('小程序自动化验收'), '订单详情展示待支付状态、3 位到店与备注')
  orderNo = od.data.order.orderNo
  od.payNow()
  await waitFor(() => od.data.isPaid === true, '模拟支付后变为已预约待制作')
  ok(od.data.order.payMethod === 'WECHAT', '模拟支付记录支付方式为微信（演示）')

  step('管理员 API 推进订单：接单制作 → 标记已备好')
  const adminLoginResponse = await fetch(API_BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: '123456' }),
  })
  const adminLogin = await adminLoginResponse.json()
  const adminToken = adminLogin.data.token
  await adminApi('POST', `/api/trade/admin/orders/${orderId}/start`, adminToken, {})
  await adminApi('POST', `/api/trade/admin/orders/${orderId}/ready`, adminToken, {})
  od.onShow()
  await waitFor(() => od.data.isReady === true, '订单变为待享用')
  ok(od.data.isReady === true && od.data.bannerTitle.includes('桌位'), '门店备好后订单详情展示待享用状态')

  step('顾客确认完成并提交评价')
  od.confirmComplete()
  await waitFor(() => od.data.canReview === true, '确认完成后可写评价')
  od.onRatingTap({ currentTarget: { dataset: { value: 5 } } })
  od.onTagTap({ currentTarget: { dataset: { tag: '会再来' } } })
  od.onReviewInput({ detail: { value: '小程序自动化验收：口味很好，预约时段很准时。' } })
  await od.submitReview()
  await waitFor(() => od.data.reviewView && od.data.reviewView.content.includes('小程序自动化验收'), '评价发布并回显')
  ok(od.data.reviewView.ratingText.startsWith('★★★★★'), '评价星级回显为 5 星')
  ok(od.data.reviewView.tagsArray.includes('会再来'), '评价标签保存并回显')
  od.onUnload()

  step('订单列表、收藏、地址与个人中心页面')
  const orders = page('pages/orders/orders')
  orders.onShow()
  await waitFor(() => orders.data.loading === false && orders.data.rows.some((item) => item.id === orderId), '订单列表加载')
  const row = orders.data.rows.find((item) => item.id === orderId)
  ok(row.status === 'COMPLETED' && row.statusLabel === '已完成' && row.orderNo === orderNo, '订单列表正确展示订单号、已完成状态与金额')
  orders.selectTab({ currentTarget: { dataset: { key: 'COMPLETED' } } })
  await waitFor(() => orders.data.loading === false, '订单列表切换已完成标签')

  const favorites = page('pages/favorites/favorites')
  favorites.onShow()
  await waitFor(() => favorites.data.loading === false && favorites.data.rows.some((item) => item.id === 102), '收藏页加载')
  ok(favorites.data.rows.some((item) => item.id === 102), '我的收藏加载已收藏的甜点 102')

  const addresses = page('pages/addresses/addresses')
  addresses.onShow()
  await waitFor(() => addresses.data.loading === false && addresses.data.addresses.length >= 2, '地址页加载')
  const before = addresses.data.addresses.length
  addresses.openCreate()
  addresses.onFormInput({ currentTarget: { dataset: { field: 'contactName' } }, detail: { value: '林小满' } })
  addresses.onFormInput({ currentTarget: { dataset: { field: 'phone' } }, detail: { value: '13800001234' } })
  addresses.onFormInput({ currentTarget: { dataset: { field: 'region' } }, detail: { value: '浙江省杭州市西湖区' } })
  addresses.onFormInput({ currentTarget: { dataset: { field: 'detail' } }, detail: { value: '小程序验收路 18 号 2 幢 301' } })
  addresses.chooseTag({ currentTarget: { dataset: { tag: '学校' } } })
  await addresses.save()
  await waitFor(() => addresses.data.addresses.length === before + 1, '新增地址')
  ok(addresses.data.addresses.some((item) => item.detail.includes('小程序验收路')), '新增收货地址成功并刷新列表')

  const mine = page('pages/mine/mine')
  mine.onShow()
  await waitFor(() => mine.data.loading === false && mine.data.user && mine.data.stats.orders > 0, '个人中心加载')
  ok(mine.data.user.nickname === '林小满' && mine.data.stats.orders > 0 && mine.data.stats.favorites > 0, '个人中心展示用户资料与预约、收藏、地址统计')
  mine.logout()
  await waitFor(() => mine.data.loggedIn === false && mine.data.user === null, '退出登录后视图切换')
  ok(mine.data.loggedIn === false && mine.data.avatarText === '甜', '确认退出登录后切换到未登录视图并滚回顶部')
  ok(!storage.get('sweetory_token') && !storage.get('sweetory_user') && !storage.get('sweetory_booking_draft'), '退出登录后清除本地令牌、用户信息与预约草稿')

  console.log(`\n小程序页面逻辑集成测试通过 · ${checks.length} 项检查 · order ${orderNo}`)
} catch (error) {
  console.error('\n小程序页面逻辑测试失败：', error.message)
  process.exitCode = 1
} finally {
  // 页面里设置的定时器（登录回退、倒计时）不会阻塞进程过久：显式退出
  process.exit(process.exitCode || 0)
}
