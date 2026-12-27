import type { DessertOrder, Fulfillment, OrderStatus } from '@/types'

export const STATUS_META: Record<OrderStatus, { label: string; tone: string; desc: string }> = {
  PENDING_PAYMENT: { label: '待支付', tone: 'amber', desc: '预约时段已为你暂时保留，请尽快完成支付' },
  PAID: { label: '已预约 · 待制作', tone: 'wine', desc: '支付成功，门店会按预约时段为你准备甜点' },
  PREPARING: { label: '制作中', tone: 'berry', desc: '甜点师已经开始准备这份甜蜜' },
  READY: { label: '待取餐 / 待享用', tone: 'sage', desc: '甜点已备好，请按预约时段到店' },
  COMPLETED: { label: '已完成', tone: 'muted', desc: '愿这份甜，陪你度过愉快的一天' },
  CANCELLED: { label: '已取消', tone: 'muted', desc: '预约已取消，期待下次相见' },
  REFUNDING: { label: '退款审核中', tone: 'amber', desc: '退款申请已提交，门店正在审核' },
  REFUNDED: { label: '已退款', tone: 'muted', desc: '退款已处理完成（演示）' },
}

export const FULFILLMENT_META: Record<Fulfillment, { label: string; short: string; desc: string }> = {
  PICKUP: { label: '到店自取', short: '自取', desc: '按时到店，带走刚备好的甜' },
  DINE_IN: { label: '到店享用', short: '堂食', desc: '为你留一张桌，慢慢吃完再走' },
  DELIVERY: { label: '同城配送', short: '配送', desc: '满 ¥88 免配送费，送到你手边' },
}

export function money(value: number | string | null | undefined): string {
  const n = Number(value ?? 0)
  return `¥${Number.isFinite(n) ? n.toFixed(2).replace(/\.00$/, '') : '0'}`
}

export function moneyFixed(value: number | string | null | undefined): string {
  const n = Number(value ?? 0)
  return `¥${Number.isFinite(n) ? n.toFixed(2) : '0.00'}`
}

function asDate(value?: string | null): Date | null {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value?: string | null, withWeekday = false): string {
  const d = asDate(value)
  if (!d) return '—'
  const base = `${d.getMonth() + 1}月${d.getDate()}日`
  return withWeekday ? `${base} · ${WEEKDAYS[d.getDay()]}` : base
}

export function formatFullDate(value?: string | null): string {
  const d = asDate(value)
  if (!d) return '—'
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

export function formatDateTime(value?: string | null): string {
  const d = asDate(value)
  if (!d) return '—'
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`
}

export function formatTime(value?: string | null): string {
  const d = asDate(value)
  if (!d) return '—'
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** 使用 Asia/Shanghai 的业务日期，返回 YYYY-MM-DD */
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date())
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

export function dateOptions(days = 8): { date: string; dayLabel: string; week: string; weekday: string }[] {
  const today = todayISO()
  return Array.from({ length: days }, (_, i) => {
    const date = addDaysISO(today, i)
    const [, m, d] = date.split('-').map(Number)
    const dt = asDate(date) as Date
    const weekday = WEEKDAYS[dt.getDay()]
    return {
      date,
      dayLabel: i === 0 ? '今天' : i === 1 ? '明天' : `${m}月${d}日`,
      week: weekday,
      weekday,
    }
  })
}

export function statusLabel(order: Pick<DessertOrder, 'status' | 'fulfillment'>): string {
  if (order.status === 'READY') {
    return order.fulfillment === 'DINE_IN' ? '待享用' : order.fulfillment === 'DELIVERY' ? '配送中' : '待取餐'
  }
  return STATUS_META[order.status]?.label || order.status
}

export function fulfillmentLabel(value: Fulfillment | string): string {
  return FULFILLMENT_META[value as Fulfillment]?.label || value
}

export function payMethodLabel(value?: string | null): string {
  if (value === 'WECHAT') return '微信支付（演示）'
  if (value === 'ALIPAY') return '支付宝（演示）'
  return '—'
}

export function maskPhone(phone?: string | null): string {
  if (!phone || phone.length < 7) return phone || '—'
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`
}

export function tagsOf(value?: string | null): string[] {
  return (value || '')
    .split(/[,，]/)
    .map((x) => x.trim())
    .filter(Boolean)
}

export function shortOrderNo(no?: string): string {
  return no ? no.slice(-10) : '—'
}

export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message.trim()) return message
  }
  if (typeof error === 'string' && error.trim()) return error
  return '网络开小差了，请稍后再试'
}
