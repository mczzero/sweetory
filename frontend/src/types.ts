export type Role = 'USER' | 'ADMIN'
export type Fulfillment = 'PICKUP' | 'DINE_IN' | 'DELIVERY'
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PREPARING'
  | 'READY'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUNDING'
  | 'REFUNDED'

export interface AppUser {
  id: number
  username: string
  nickname: string
  phone: string
  role: Role
  status: number
  lastLoginAt?: string
  createdAt?: string
  updatedAt?: string
}

export interface AuthResult {
  token: string
  user: AppUser
}

export interface Category {
  id: number
  name: string
  enName: string
  iconKey: string
  intro: string
  sortOrder: number
  status: number
}

export interface Dessert {
  id: number
  categoryId: number
  categoryName: string
  name: string
  englishName: string
  subtitle: string
  description: string
  price: number
  originalPrice: number | null
  image: string
  tags: string
  allergens: string
  storage: string
  shelfLife: string
  stock: number
  sales: number
  featured: number
  status: number
  sortOrder: number
  ratingSum: number
  ratingCount: number
  rating: number
  createdAt?: string
  updatedAt?: string
}

export interface HomeData {
  categories: Category[]
  featured: Dessert[]
  bestsellers: Dessert[]
}

export interface Store {
  id: number
  name: string
  shortName: string
  district: string
  address: string
  phone: string
  hours: string
  intro: string
  tags: string
  theme: string
  sortOrder: number
  status: number
}

export interface SlotView {
  id: number
  storeId: number
  mode: Fulfillment
  slotDate: string
  startTime: string
  endTime: string
  label: string
  capacity: number
  booked: number
  remaining: number
  status: number
  available: boolean
}

export interface AvailabilityView {
  storeId: number
  storeName: string
  date: string
  mode: Fulfillment
  slots: SlotView[]
}

export interface BookingDraft {
  storeId: number | null
  storeName: string
  date: string
  mode: Fulfillment
  slotId: number | null
  slotLabel: string
  partySize: number
}

export interface Address {
  id: number
  userId: number
  contactName: string
  phone: string
  region: string
  detail: string
  tag: string
  isDefault: number
}

export interface CartItem {
  productId: number
  name: string
  englishName: string
  subtitle: string
  image: string
  price: number
  originalPrice: number | null
  stock: number
  productStatus: number
  quantity: number
  selected: number
  subtotal: number
  available: boolean
  categoryName: string
}

export interface CartView {
  items: CartItem[]
  totalCount: number
  selectedCount: number
  selectedAmount: number
  allSelected: boolean
}

export interface OrderItem {
  id: number
  orderId: number
  productId: number
  productName: string
  productSubtitle: string
  image: string
  price: number
  quantity: number
  subtotal: number
  categoryName: string
}

export interface OrderLog {
  id: number
  orderId: number
  action: string
  title: string
  detail: string
  operator: string
  createdAt: string
}

export interface PaymentRecord {
  id: number
  orderId: number
  paymentNo: string
  amount: number
  method: string
  status: string
  createdAt: string
}

export interface ReviewView {
  id: number
  orderId?: number
  orderNo?: string
  userName: string
  rating: number
  content: string
  tags?: string
  reply?: string | null
  replyAt?: string | null
  status?: number
  createdAt: string
  productSummary?: string
}

export interface DessertOrder {
  id: number
  orderNo: string
  userId: number
  userName: string
  status: OrderStatus
  fulfillment: Fulfillment
  storeId: number
  storeName: string
  storeAddress: string
  storePhone: string
  slotId: number | null
  appointmentDate: string
  slotLabel: string
  partySize: number | null
  addressSnapshot?: string | null
  contactName: string
  contactPhone: string
  remark: string
  itemsAmount: number
  deliveryFee: number
  payableAmount: number
  payMethod?: string | null
  paidAt?: string | null
  completedAt?: string | null
  cancelledAt?: string | null
  cancelReason?: string | null
  refundReason?: string | null
  refundNote?: string | null
  refundRequestedAt?: string | null
  refundedAt?: string | null
  reviewed: number
  createdAt: string
  updatedAt?: string
  items?: OrderItem[]
  logs?: OrderLog[]
  review?: ReviewView | null
  payments?: PaymentRecord[]
}

export interface PageResult<T> {
  records: T[]
  total: number
  page: number
  size: number
}

export interface TradeStats {
  totalRevenue: number
  todayRevenue: number
  totalOrders: number
  todayOrders: number
  activeOrders: number
  pendingPayment: number
  refunding: number
  completedOrders: number
  todayAppointments: number
}

export interface DailyMetric {
  metricDay: string
  amount: number
  orderCount: number
}

export interface StatusMetric {
  name: OrderStatus | string
  count: number
}

export interface NameValueMetric {
  name: string
  count: number
  amount: number
}

export interface DashboardData {
  stats: TradeStats
  revenueTrend: DailyMetric[]
  statusDistribution: StatusMetric[]
  fulfillmentDistribution: NameValueMetric[]
  topDesserts: NameValueMetric[]
  storeDistribution: NameValueMetric[]
  recentOrders: DessertOrder[]
}

export interface AddressPayload {
  contactName: string
  phone: string
  region: string
  detail: string
  tag: string
  isDefault: number
}

export interface DessertPayload {
  categoryId: number
  name: string
  englishName: string
  subtitle: string
  description: string
  price: number
  originalPrice: number | null
  image: string
  tags: string
  allergens: string
  storage: string
  shelfLife: string
  stock: number
  featured: number
  status: number
  sortOrder: number
}

export interface AdminSlotsData {
  store: Store
  date: string
  slots: SlotView[]
}
