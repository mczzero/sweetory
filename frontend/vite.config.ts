import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'

const apiProxy = {
  '/api': {
    target: process.env.SWEET_GATEWAY_URL || 'http://127.0.0.1:9100',
    changeOrigin: true,
  },
}

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    host: '127.0.0.1',
    port: 5180,
    proxy: apiProxy,
  },
  preview: {
    host: '127.0.0.1',
    port: 4180,
    proxy: apiProxy,
  },
})
