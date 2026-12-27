const STATUS_META = {
  PENDING_PAYMENT: { label: '待支付', tone: 'amber', desc: '预约时段已为你暂时保留，请尽快完成支付' },
  PAID: { label: '已预约 · 待制作', tone: 'wine', desc: '支付成功，门店会按预约时段为你准备甜点' },
  PREPARING: { label: '制作中', tone: 'berry', desc: '甜点师已经开始准备这份甜蜜' },
  READY: { label: '待取餐 / 待享用', tone: 'sage', desc: '甜点已备好，请按预约时段到店' },
  COMPLETED: { label: '已完成', tone: 'muted', desc: '愿这份甜，陪你度过愉快的一天' },
  CANCELLED: { label: '已取消', tone: 'muted', desc: '预约已取消，期待下次相见' },
  REFUNDING: { label: '退款审核中', tone: 'amber', desc: '退款申请已提交，门店正在审核' },
  REFUNDED: { label: '已退款', tone: 'muted', desc: '退款已处理完成（演示）' },
}

const FULFILLMENT_META = {
  PICKUP: { label: '到店自取', desc: '按时到店带走' },
  DINE_IN: { label: '到店享用', desc: '留一张靠窗的桌' },
  DELIVERY: { label: '同城配送', desc: '满 ¥88 免配送费' },
}

const ORDER_TABS = [
  { key: 'ALL', label: '全部' },
  { key: 'PENDING_PAYMENT', label: '待支付' },
  { key: 'ACTIVE', label: '进行中' },
  { key: 'COMPLETED', label: '已完成' },
  { key: 'AFTER_SALE', label: '售后' },
  { key: 'CANCELLED', label: '已取消' },
]

module.exports = { STATUS_META, FULFILLMENT_META, ORDER_TABS }
