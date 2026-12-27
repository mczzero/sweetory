import { apiDelete, apiGet, apiPost, apiPut } from './http'
import type {
  Address,
  AddressPayload,
  AdminSlotsData,
  AppUser,
  AuthResult,
  AvailabilityView,
  CartView,
  Category,
  DashboardData,
  Dessert,
  DessertOrder,
  DessertPayload,
  Fulfillment,
  HomeData,
  PageResult,
  ReviewView,
  SlotView,
  Store,
} from '@/types'

// ---------- auth ----------
export const authLogin = (data: { username: string; password: string }) =>
  apiPost<AuthResult>('/api/auth/login', data)
export const authRegister = (data: { username: string; password: string; nickname: string; phone: string }) =>
  apiPost<AuthResult>('/api/auth/register', data)
export const authLogout = () => apiPost<void>('/api/auth/logout')
export const authMe = () => apiGet<AppUser>('/api/auth/me')
export const authUpdateProfile = (data: { nickname: string; phone: string }) =>
  apiPut<AppUser>('/api/auth/me', data)
export const authChangePassword = (data: { oldPassword: string; newPassword: string }) =>
  apiPut<void>('/api/auth/password', data)

export const getAddresses = () => apiGet<Address[]>('/api/auth/addresses')
export const createAddress = (data: AddressPayload) => apiPost<Address>('/api/auth/addresses', data)
export const updateAddress = (id: number, data: AddressPayload) =>
  apiPut<Address>(`/api/auth/addresses/${id}`, data)
export const deleteAddress = (id: number) => apiDelete<void>(`/api/auth/addresses/${id}`)
export const setDefaultAddress = (id: number) => apiPut<Address>(`/api/auth/addresses/${id}/default`)

export const getFavorites = () => apiGet<number[]>('/api/auth/favorites')
export const addFavorite = (productId: number) => apiPost<number[]>(`/api/auth/favorites/${productId}`)
export const removeFavorite = (productId: number) => apiDelete<number[]>(`/api/auth/favorites/${productId}`)

export const adminUsers = (params: { keyword?: string; role?: string; status?: number; page?: number; size?: number }) =>
  apiGet<PageResult<AppUser>>('/api/auth/admin/users', { params })
export const adminUpdateUserStatus = (id: number, status: number) =>
  apiPut<AppUser>(`/api/auth/admin/users/${id}/status`, { status })

// ---------- catalog ----------
export const getHome = () => apiGet<HomeData>('/api/catalog/home')
export const getCategories = () => apiGet<Category[]>('/api/catalog/categories')
export const getDesserts = (params: {
  categoryId?: number
  keyword?: string
  sort?: string
  page?: number
  size?: number
}) => apiGet<PageResult<Dessert>>('/api/catalog/desserts', { params })
export const getDessert = (id: number) => apiGet<Dessert>(`/api/catalog/desserts/${id}`)

export const adminDesserts = (params: {
  keyword?: string
  categoryId?: number
  status?: number
  page?: number
  size?: number
}) => apiGet<PageResult<Dessert>>('/api/catalog/admin/desserts', { params })
export const adminCreateDessert = (data: DessertPayload) =>
  apiPost<Dessert>('/api/catalog/admin/desserts', data)
export const adminUpdateDessert = (id: number, data: DessertPayload) =>
  apiPut<Dessert>(`/api/catalog/admin/desserts/${id}`, data)
export const adminUpdateDessertStatus = (id: number, status: number) =>
  apiPut<Dessert>(`/api/catalog/admin/desserts/${id}/status`, { status })
export const adminUpdateDessertFeatured = (id: number, featured: number) =>
  apiPut<Dessert>(`/api/catalog/admin/desserts/${id}/featured`, { featured })

// ---------- booking ----------
export const getStores = () => apiGet<Store[]>('/api/booking/stores')
export const getAvailability = (params: { storeId: number; date: string; mode: Fulfillment }) =>
  apiGet<AvailabilityView>('/api/booking/availability', { params })
export const adminSlots = (params: { storeId: number; date?: string }) =>
  apiGet<AdminSlotsData>('/api/booking/admin/slots', { params })
export const adminUpdateSlot = (id: number, data: { capacity: number; status: number }) =>
  apiPut<SlotView>(`/api/booking/admin/slots/${id}`, data)

// ---------- trade ----------
export const getCart = () => apiGet<CartView>('/api/trade/cart')
export const addCartItem = (productId: number, quantity: number) =>
  apiPost<CartView>('/api/trade/cart/items', { productId, quantity })
export const updateCartItem = (productId: number, data: { quantity?: number; selected?: number }) =>
  apiPut<CartView>(`/api/trade/cart/items/${productId}`, data)
export const removeCartItem = (productId: number) =>
  apiDelete<CartView>(`/api/trade/cart/items/${productId}`)
export const selectAllCart = (selected: number) =>
  apiPut<CartView>('/api/trade/cart/select-all', { selected })

export const createOrder = (
  data: {
    fulfillment: Fulfillment
    storeId: number
    slotId: number
    partySize?: number | null
    addressId?: number | null
    remark?: string
  },
  idempotencyKey: string,
) => apiPost<DessertOrder>('/api/trade/orders', data, { headers: { 'Idempotency-Key': idempotencyKey } })
export const getUserOrders = (params: { status?: string; page?: number; size?: number }) =>
  apiGet<PageResult<DessertOrder>>('/api/trade/orders', { params })
export const getOrder = (id: number) => apiGet<DessertOrder>(`/api/trade/orders/${id}`)
export const payOrder = (id: number, method: string) =>
  apiPost<DessertOrder>(`/api/trade/orders/${id}/pay`, { method })
export const cancelOrder = (id: number, reason?: string) =>
  apiPost<DessertOrder>(`/api/trade/orders/${id}/cancel`, { reason: reason || '' })
export const refundOrder = (id: number, reason: string) =>
  apiPost<DessertOrder>(`/api/trade/orders/${id}/refund`, { reason })
export const completeOrder = (id: number) => apiPost<DessertOrder>(`/api/trade/orders/${id}/complete`)
export const reviewOrder = (id: number, data: { rating: number; content: string; tags?: string }) =>
  apiPost<ReviewView>(`/api/trade/orders/${id}/review`, data)

export const getFeaturedReviews = (limit = 4) =>
  apiGet<ReviewView[]>('/api/trade/reviews/featured', { params: { limit } })
export const getProductReviews = (productId: number, limit = 4) =>
  apiGet<ReviewView[]>('/api/trade/reviews', { params: { productId, limit } })

export const adminDashboard = () => apiGet<DashboardData>('/api/trade/admin/dashboard')
export const adminOrders = (params: {
  keyword?: string
  status?: string
  fulfillment?: string
  page?: number
  size?: number
}) => apiGet<PageResult<DessertOrder>>('/api/trade/admin/orders', { params })
export const adminOrderDetail = (id: number) => apiGet<DessertOrder>(`/api/trade/admin/orders/${id}`)
export const adminStartOrder = (id: number) =>
  apiPost<DessertOrder>(`/api/trade/admin/orders/${id}/start`)
export const adminReadyOrder = (id: number) =>
  apiPost<DessertOrder>(`/api/trade/admin/orders/${id}/ready`)
export const adminCompleteOrder = (id: number) =>
  apiPost<DessertOrder>(`/api/trade/admin/orders/${id}/complete`)
export const adminApproveRefund = (id: number, note: string) =>
  apiPost<DessertOrder>(`/api/trade/admin/orders/${id}/refund/approve`, { note })
export const adminRejectRefund = (id: number, note: string) =>
  apiPost<DessertOrder>(`/api/trade/admin/orders/${id}/refund/reject`, { note })

export const adminReviews = (params: {
  keyword?: string
  rating?: number
  status?: number
  page?: number
  size?: number
}) => apiGet<PageResult<ReviewView>>('/api/trade/admin/reviews', { params })
export const adminReplyReview = (id: number, reply: string) =>
  apiPut<ReviewView>(`/api/trade/admin/reviews/${id}/reply`, { reply })
export const adminReviewStatus = (id: number, status: number) =>
  apiPut<ReviewView>(`/api/trade/admin/reviews/${id}/status`, { status })
