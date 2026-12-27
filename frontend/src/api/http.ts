import axios, { type AxiosRequestConfig } from 'axios'
import { clearSession, getToken } from '@/utils/session'

export class ApiError extends Error {
  code: number
  status: number

  constructor(message: string, code = 500, status = 200) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

const instance = axios.create({
  baseURL: '',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

instance.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

instance.interceptors.response.use(
  (response) => {
    const body = response.data
    if (body && typeof body === 'object' && typeof body.code === 'number') {
      if (body.code === 200) return body.data
      throw new ApiError(body.message || '操作未完成', body.code, response.status)
    }
    return body
  },
  (error) => {
    const status = error?.response?.status || 0
    const body = error?.response?.data
    const code = typeof body?.code === 'number' ? body.code : status || 500
    let message = typeof body?.message === 'string' ? body.message : ''
    if (!message) {
      if (!error?.response) message = '无法连接甜序服务，请确认后端已启动后重试'
      else if (status === 404) message = '没有找到这个页面或资源'
      else if (status === 403) message = '没有权限执行此操作'
      else message = '服务暂时开小差了，请稍后再试'
    }
    if (status === 401) {
      clearSession()
      const path = window.location.pathname
      if (path !== '/login' && path !== '/register') {
        const redirect = encodeURIComponent(path + window.location.search)
        window.location.replace(`/login?expired=1&redirect=${redirect}`)
      }
    }
    return Promise.reject(new ApiError(message, code, status))
  },
)

function request<T>(config: AxiosRequestConfig): Promise<T> {
  return instance.request(config) as Promise<T>
}

export function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  return request<T>({ ...config, method: 'GET', url })
}

export function apiPost<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return request<T>({ ...config, method: 'POST', url, data })
}

export function apiPut<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return request<T>({ ...config, method: 'PUT', url, data })
}

export function apiDelete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  return request<T>({ ...config, method: 'DELETE', url })
}
