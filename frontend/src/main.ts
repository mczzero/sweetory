import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import '@/styles/index.css'
import '@/styles/admin.css'
import App from './App.vue'
import router from './router'
import { useUserStore } from './stores/user'
import { useCartStore } from './stores/cart'

async function start() {
  const app = createApp(App)
  const pinia = createPinia()
  app.use(pinia)
  app.use(ElementPlus, { locale: zhCn })

  const user = useUserStore(pinia)
  const cart = useCartStore(pinia)
  await user.bootstrap()
  if (user.isLoggedIn) {
    await cart.fetch().catch(() => undefined)
  }

  app.use(router)
  await router.isReady()
  app.mount('#app')
}

void start()
