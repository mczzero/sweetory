import { defineStore } from 'pinia'
import * as api from '@/api'
import type { AppUser, AuthResult } from '@/types'
import {
  clearSession,
  getStoredUser,
  getToken,
  setStoredUser,
  setToken,
} from '@/utils/session'

export const useUserStore = defineStore('user', {
  state: () => ({
    token: getToken(),
    user: getStoredUser() as AppUser | null,
    favoriteIds: [] as number[],
    bootstrapped: false,
  }),
  getters: {
    isLoggedIn: (state) => Boolean(state.token && state.user),
    isAdmin: (state) => state.user?.role === 'ADMIN',
  },
  actions: {
    setSession(result: AuthResult) {
      this.token = result.token
      this.user = result.user
      setToken(result.token)
      setStoredUser(result.user)
    },
    async login(payload: { username: string; password: string }) {
      const result = await api.authLogin(payload)
      this.setSession(result)
      await this.loadFavorites().catch(() => undefined)
      return result.user
    },
    async register(payload: { username: string; password: string; nickname: string; phone: string }) {
      const result = await api.authRegister(payload)
      this.setSession(result)
      this.favoriteIds = []
      return result.user
    },
    async fetchMe() {
      const user = await api.authMe()
      this.user = user
      setStoredUser(user)
      return user
    },
    async bootstrap() {
      if (!this.token) {
        this.bootstrapped = true
        return
      }
      try {
        await this.fetchMe()
        await this.loadFavorites()
      } catch {
        this.clearLocal()
      } finally {
        this.bootstrapped = true
      }
    },
    async loadFavorites() {
      if (!this.token) {
        this.favoriteIds = []
        return
      }
      this.favoriteIds = await api.getFavorites()
    },
    isFavorite(productId: number) {
      return this.favoriteIds.includes(productId)
    },
    async toggleFavorite(productId: number) {
      if (!this.token) throw new Error('请先登录后再收藏')
      if (this.favoriteIds.includes(productId)) {
        this.favoriteIds = await api.removeFavorite(productId)
      } else {
        this.favoriteIds = await api.addFavorite(productId)
      }
    },
    async updateProfile(payload: { nickname: string; phone: string }) {
      const user = await api.authUpdateProfile(payload)
      this.user = user
      setStoredUser(user)
      return user
    },
    clearLocal() {
      this.token = ''
      this.user = null
      this.favoriteIds = []
      clearSession()
    },
    async logout() {
      try {
        if (this.token) await api.authLogout()
      } catch {
        // 即使令牌已过期也完成本地退出
      }
      this.clearLocal()
    },
  },
})
