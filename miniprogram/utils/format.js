const { STATUS_META, FULFILLMENT_META } = require('./constants')
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function imageUrl(path) {
  if (!path) return '/assets/images/hero.jpg'
  if (path.indexOf('/images/') === 0) return '/assets/images/' + path.slice(8)
  if (path.indexOf('http') === 0) return path
  return path
}

function money(value) {
  const n = Number(value || 0)
  return '¥' + n.toFixed(2).replace(/\.00$/, '')
}

function moneyFixed(value) {
  return '¥' + Number(value || 0).toFixed(2)
}

function parts(value) {
  if (!value) return null
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) }
}

function isoToDate(value) {
  const p = parts(value)
  if (!p) return null
  return new Date(p.y, p.m - 1, p.d)
}

function weekdayOf(value) {
  const date = isoToDate(value)
  return date ? WEEKDAYS[date.getDay()] : ''
}

function formatDate(value, withWeekday) {
  const p = parts(value)
  if (!p) return '—'
  return `${p.m}月${p.d}日` + (withWeekday ? ` · ${weekdayOf(value)}` : '')
}

function formatDateTime(value) {
  if (!value) return '—'
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  if (!match) return formatDate(value)
  return `${Number(match[2])}月${Number(match[3])}日 ${match[4]}:${match[5]}`
}

function formatTime(value) {
  if (!value) return '—'
  const match = String(value).match(/[T ](\d{2}):(\d{2})/)
  return match ? `${match[1]}:${match[2]}` : '—'
}

function todayISO() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

function addDays(dateStr, days) {
  const p = parts(dateStr) || parts(todayISO())
  const date = new Date(Date.UTC(p.y, p.m - 1, p.d + days))
  return date.toISOString().slice(0, 10)
}

function dateOptions(days) {
  const start = todayISO()
  const list = []
  for (let i = 0; i < (days || 8); i += 1) {
    const date = addDays(start, i)
    const p = parts(date)
    list.push({
      date,
      main: i === 0 ? '今天' : i === 1 ? '明天' : `${p.m}月${p.d}日`,
      sub: i <= 1 ? `${p.m}月${p.d}日 · ${weekdayOf(date)}` : weekdayOf(date),
    })
  }
  return list
}

function tagsOf(value) {
  return String(value || '')
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function prepareDessert(dessert) {
  const tags = tagsOf(dessert.tags)
  const original = dessert.originalPrice && Number(dessert.originalPrice) > Number(dessert.price)
  return Object.assign({}, dessert, {
    imageUrl: imageUrl(dessert.image),
    priceText: money(dessert.price),
    originalPriceText: original ? money(dessert.originalPrice) : '',
    hasOriginal: Boolean(original),
    tagText: tags[0] || '',
    tagsArray: tags,
    ratingText: dessert.ratingCount > 0 ? Number(dessert.rating).toFixed(1) : '新品',
    stockText: dessert.stock > 8 ? '今日有货' : dessert.stock > 0 ? `仅余 ${dessert.stock} 份` : '今日售罄',
    soldOut: dessert.stock <= 0 || dessert.status !== 1,
  })
}

function statusLabel(order) {
  if (order.status === 'READY') {
    return order.fulfillment === 'DINE_IN' ? '待享用' : order.fulfillment === 'DELIVERY' ? '配送中' : '待取餐'
  }
  return (STATUS_META[order.status] || { label: order.status }).label
}

function statusTone(order) {
  return (STATUS_META[order.status] || { tone: 'muted' }).tone
}

function fulfillmentLabel(mode) {
  return (FULFILLMENT_META[mode] || { label: mode }).label
}

function modeDesc(mode) {
  return (FULFILLMENT_META[mode] || { desc: '' }).desc
}

function payMethodLabel(method) {
  if (method === 'WECHAT') return '微信支付（演示）'
  if (method === 'ALIPAY') return '支付宝（演示）'
  return '尚未支付'
}

module.exports = {
  WEEKDAYS,
  imageUrl,
  money,
  moneyFixed,
  parts,
  weekdayOf,
  formatDate,
  formatDateTime,
  formatTime,
  todayISO,
  addDays,
  dateOptions,
  tagsOf,
  prepareDessert,
  statusLabel,
  statusTone,
  fulfillmentLabel,
  modeDesc,
  payMethodLabel,
}
