/**
 * 未支付订单超时自动取消专项验收（需要以 SWEET_UNPAID_MINUTES=1 启动 sweet-trade）。
 * 验证 Redis ZSET 到期队列触发、订单取消、库存回补、时段释放和日志记录。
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
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
async function api(method, path, options = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (options.token) headers.Authorization = 'Bearer ' + options.token
  if (options.idem) headers['Idempotency-Key'] = options.idem
  const response = await fetch(BASE + path, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) })
  const body = await response.json().catch(() => null)
  return { http: response.status, code: body?.code ?? response.status, message: body?.message || '', data: body?.data }
}
function expectOk(result, label) {
  if (!result || result.http >= 300 || result.code !== 200) throw new Error(`${label} 失败：${result?.code} ${result?.message}`)
  return result.data
}
function todayShanghai() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date())
}
function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}
async function stockOf(id) {
  return expectOk(await api('GET', `/api/catalog/desserts/${id}`), '读取库存').stock
}
async function bookedOf(storeId, date, mode, slotId) {
  const data = expectOk(await api('GET', `/api/booking/availability?storeId=${storeId}&date=${date}&mode=${mode}`), '读取时段')
  return data.slots.find((item) => item.id === slotId)?.booked
}

try {
  redis = await openRedisClient({
    password: Object.prototype.hasOwnProperty.call(process.env, 'SWEET_REDIS_PASSWORD') ? process.env.SWEET_REDIS_PASSWORD : '123456',
    database: Number(process.env.SWEET_REDIS_DATABASE || 2),
  })
  const tomorrow = addDays(todayShanghai(), 1)
  const login = expectOk(await api('POST', '/api/auth/login', { body: { username: 'customer', password: '123456' } }), 'customer 登录')
  const token = login.token
  // 清空购物袋后装入两款甜点
  const cartBefore = expectOk(await api('GET', '/api/trade/cart', { token }), '读取购物袋')
  for (const item of cartBefore.items || []) await api('DELETE', `/api/trade/cart/items/${item.productId}`, { token })
  expectOk(await api('POST', '/api/trade/cart/items', { token, body: { productId: 402, quantity: 1 } }), '加入曲奇罐')
  expectOk(await api('POST', '/api/trade/cart/items', { token, body: { productId: 502, quantity: 2 } }), '加入气泡饮')
  const stock402Before = await stockOf(402)
  const stock502Before = await stockOf(502)
  const slot = (await api('GET', `/api/booking/availability?storeId=1&date=${tomorrow}&mode=PICKUP`)).data.slots.find((item) => item.available)
  ok(Boolean(slot), '找到可用的明天自取时段')
  const bookedBefore = slot.booked

  const idem = 'qa-expire-' + Date.now()
  const order = expectOk(await api('POST', '/api/trade/orders', {
    token, idem,
    body: { fulfillment: 'PICKUP', storeId: 1, slotId: slot.id, remark: '超时自动取消验收订单' },
  }), '创建待支付订单')
  ok(order.status === 'PENDING_PAYMENT', '订单创建后处于待支付状态')
  ok(await stockOf(402) === stock402Before - 1 && await stockOf(502) === stock502Before - 2, '待支付订单暂时扣减两款甜点库存')
  ok(await bookedOf(1, tomorrow, 'PICKUP', slot.id) === bookedBefore + 1, '待支付订单暂时占用预约时段')
  const score = await redis.command('ZSCORE', 'sweetory:trade:unpaid', String(order.id))
  ok(score !== null, '订单写入 Redis ZSET 未支付到期队列')
  console.log(`  · 已创建待支付订单 #${order.id}（${order.orderNo}），等待系统超时取消（约 60-85 秒）…`)

  const started = Date.now()
  let latest = order
  while (Date.now() - started < 105000) {
    await sleep(2500)
    latest = expectOk(await api('GET', `/api/trade/orders/${order.id}`, { token }), '轮询订单')
    if (latest.status === 'CANCELLED') break
  }
  const elapsed = ((Date.now() - started) / 1000).toFixed(1)
  ok(latest.status === 'CANCELLED', `超过 1 分钟支付时限后订单自动变为已取消（等待 ${elapsed} 秒）`)
  ok(String(latest.cancelReason || '').includes('超过支付时限'), '订单取消原因记录为超过支付时限自动取消')
  ok((latest.logs || []).some((item) => item.action === 'AUTO_CANCELLED' && item.operator === '系统'), '订单日志包含系统自动取消记录')
  ok(await stockOf(402) === stock402Before && await stockOf(502) === stock502Before, '超时取消后两款甜点库存完整回补')
  ok(await bookedOf(1, tomorrow, 'PICKUP', slot.id) === bookedBefore, '超时取消后预约时段占用被释放')
  ok((await redis.command('ZSCORE', 'sweetory:trade:unpaid', String(order.id))) === null, '超时取消后订单从 Redis 未支付 ZSET 移除')
  ok((await api('POST', `/api/trade/orders/${order.id}/pay`, { token, body: { method: 'WECHAT' } })).code === 409, '已超时取消的订单不能再支付')
  const cartAfter = expectOk(await api('GET', '/api/trade/cart', { token }), '取消后的购物袋')
  ok(cartAfter.items.length === 0, '下单时已从购物袋移除的甜点不会随超时取消自动回填')
  console.log(`\n未支付订单超时自动取消验收通过 · ${checks.length} 项检查 · 实际等待 ${elapsed}s`)
} catch (error) {
  console.error('\n超时取消验收失败：', error.message)
  process.exitCode = 1
} finally {
  if (redis) redis.close()
}
