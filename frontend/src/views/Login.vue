<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowRight, Info, LoaderCircle, LockKeyhole, UserRound } from 'lucide-vue-next'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { errorMessage } from '@/utils/format'
import AuthShell from '@/components/AuthShell.vue'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const form = reactive({ username: '', password: '' })
const loading = ref(false)
const error = ref('')

function fill(username: string) {
  form.username = username
  form.password = '123456'
  error.value = ''
}

async function submit() {
  error.value = ''
  const username = form.username.trim()
  if (!username || !form.password) {
    error.value = '请输入账号和密码'
    return
  }
  loading.value = true
  try {
    const loggedIn = await user.login({ username, password: form.password })
    await cart.fetch().catch(() => undefined)
    ElMessage.success(`欢迎回来，${loggedIn.nickname}`)
    const raw = route.query.redirect
    const redirect = typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/login') && !raw.startsWith('/register')
      ? raw
      : loggedIn.role === 'ADMIN' ? '/admin' : '/'
    await router.replace(redirect)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell>
    <div class="eyebrow">WELCOME BACK</div>
    <h1>欢迎回来，<br />今天想吃点什么？</h1>
    <p class="auth-lead">登录甜序，继续你的甜蜜预约。</p>

    <div v-if="route.query.expired === '1'" class="auth-notice">
      <Info :size="16" :stroke-width="1.7" /> 登录状态已失效，请重新登录。
    </div>

    <form class="auth-form" novalidate @submit.prevent="submit">
      <div class="form-field">
        <label class="field-label" for="login-username">账号</label>
        <div class="input-wrap">
          <UserRound :size="18" :stroke-width="1.6" />
          <input id="login-username" v-model="form.username" class="field-input" type="text" autocomplete="username" placeholder="请输入账号" maxlength="20" />
        </div>
      </div>
      <div class="form-field">
        <label class="field-label" for="login-password">密码</label>
        <div class="input-wrap">
          <LockKeyhole :size="18" :stroke-width="1.6" />
          <input id="login-password" v-model="form.password" class="field-input" type="password" autocomplete="current-password" placeholder="请输入密码" maxlength="32" />
        </div>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button type="submit" class="btn btn-primary btn-lg btn-block auth-submit" :disabled="loading">
        <LoaderCircle v-if="loading" :size="17" class="spin" />
        {{ loading ? '正在登录…' : '登录' }}
      </button>
    </form>

    <div class="demo-box">
      <div class="demo-head">
        <strong>演示账号</strong>
        <span>密码均为 123456</span>
      </div>
      <div class="demo-list">
        <button type="button" class="demo-btn" @click="fill('customer')">
          <span class="demo-avatar customer">客</span>
          <span class="demo-copy"><strong>顾客体验</strong><small>customer · 林小满</small></span>
          <span class="demo-fill">一键填入 <ArrowRight :size="13" /></span>
        </button>
        <button type="button" class="demo-btn" @click="fill('admin')">
          <span class="demo-avatar admin">主</span>
          <span class="demo-copy"><strong>管理后台</strong><small>admin · 甜序主理人</small></span>
          <span class="demo-fill">一键填入 <ArrowRight :size="13" /></span>
        </button>
      </div>
    </div>

    <p class="auth-switch">
      还没有账号？
      <router-link :to="{ path: '/register', query: route.query.redirect ? { redirect: route.query.redirect } : {} }">注册成为甜友 <ArrowRight :size="13" /></router-link>
    </p>
  </AuthShell>
</template>

<style scoped>
.auth-content :deep(h1) { margin-top: 13px; font-family: var(--font-serif); font-size: clamp(35px, 3.7vw, 46px); font-weight: 600; line-height: 1.36; letter-spacing: -0.025em; }
.auth-lead { margin-top: 13px; color: var(--ink-soft); font-size: 14px; }
.auth-notice { display: flex; align-items: center; gap: 7px; margin-top: 19px; padding: 10px 12px; border-radius: 11px; background: var(--amber-soft); color: #86602b; font-size: 12px; }
.auth-form { display: flex; flex-direction: column; gap: 17px; margin-top: 27px; }
.auth-form .field-input { height: 50px; background: var(--surface); }
.auth-submit { margin-top: 6px; min-height: 51px; }
.form-error { margin: 0; padding: 10px 12px; border-radius: 10px; background: #fbebed; color: #993447; font-size: 12px; line-height: 1.6; }
.demo-box { margin-top: 27px; padding: 16px 16px 14px; border-radius: 17px; border: 1px dashed var(--line-strong); background: rgba(250, 245, 237, 0.6); }
.demo-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 11px; }
.demo-head strong { font-family: var(--font-serif); font-size: 16px; font-weight: 600; }
.demo-head span { color: var(--ink-mute); font-size: 10px; }
.demo-list { display: flex; flex-direction: column; gap: 7px; }
.demo-btn { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface); text-align: left; transition: border-color 0.2s ease, transform 0.2s ease; }
.demo-btn:hover { border-color: rgba(124, 45, 62, 0.4); transform: translateX(2px); }
.demo-avatar { display: grid; place-items: center; width: 31px; height: 31px; flex-shrink: 0; border-radius: 50%; font-family: var(--font-serif); font-size: 13px; font-weight: 600; }
.demo-avatar.customer { background: var(--wine-soft); color: var(--wine); }
.demo-avatar.admin { background: var(--gold-soft); color: #8b602c; }
.demo-copy { flex: 1; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.demo-copy strong { font-size: 12px; font-weight: 600; }
.demo-copy small { color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; }
.demo-fill { display: inline-flex; align-items: center; gap: 3px; color: var(--wine); font-size: 10px; font-weight: 600; white-space: nowrap; }
.auth-switch { margin-top: 25px; color: var(--ink-soft); font-size: 12px; text-align: center; }
.auth-switch a { display: inline-flex; align-items: center; gap: 3px; color: var(--wine); font-weight: 600; border-bottom: 1px solid rgba(124, 45, 62, 0.3); padding-bottom: 2px; margin-left: 4px; }
@media (max-width: 900px) {
  .auth-content :deep(h1) { font-size: 36px; }
}
</style>
