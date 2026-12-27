import { defineStore } from 'pinia'
import * as api from '@/api'
import type { CartView } from '@/types'
import { useUserStore } from './user'

export const useCartStore = defineStore('cart', {
  state: () => ({
    view: null as CartView | null,
    loading: false,
  }),
  getters: {
    count: (state) => state.view?.totalCount ?? 0,
    selectedCount: (state) => state.view?.selectedCount ?? 0,
    selectedAmount: (state) => state.view?.selectedAmount ?? 0,
  },
  actions: {
    reset() {
      this.view = null
      this.loading = false
    },
    async fetch() {
      const user = useUserStore()
      if (!user.isLoggedIn) {
        this.reset()
        return
      }
      this.loading = true
      try {
        this.view = await api.getCart()
      } finally {
        this.loading = false
      }
    },
    async add(productId: number, quantity = 1) {
      this.view = await api.addCartItem(productId, quantity)
      return this.view
    },
    async update(productId: number, data: { quantity?: number; selected?: number }) {
      this.view = await api.updateCartItem(productId, data)
      return this.view
    },
    async remove(productId: number) {
      this.view = await api.removeCartItem(productId)
      return this.view
    },
    async selectAll(selected: number) {
      this.view = await api.selectAllCart(selected)
      return this.view
    },
  },
})
