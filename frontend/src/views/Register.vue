<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowRight, LockKeyhole, Phone, Smile, UserRound } from 'lucide-vue-next'
import { LoaderCircle } from 'lucide-vue-next'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import { errorMessage } from '@/utils/format'
import AuthShell from '@/components/AuthShell.vue'

const route = useRoute()
const router = useRouter()
const user = useUserStore()
const cart = useCartStore()
const form = reactive({ username: '', nickname: '', phone: '', password: '', confirmPassword: '' })
const agree = ref(false)
const loading = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  const username = form.username.trim()
  const nickname = form.nickname.trim()
  const phone = form.phone.trim()
  if (!/^[a-zA-Z0-9_]{4,20}$/.test(username)) {
    error.value = '账号需为 4-20 位字母、数字或下划线'
    return
  }
  if (nickname.length < 2 || nickname.length > 20) {
    error.value = '昵称长度需为 2-20 个字符'
    return
  }
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
    error.value = '请输入正确的 11 位手机号，或留空'
    return
  }
  if (form.password.length < 6 || form.password.length > 32) {
    error.value = '密码长度需为 6-32 位'
    return
  }
  if (form.password !== form.confirmPassword) {
    error.value = '两次输入的密码不一致'
    return
  }
  if (!agree.value) {
    error.value = '请先阅读并勾选同意预约须知与隐私保护说明'
    return
  }
  loading.value = true
  try {
    const created = await user.register({ username, nickname, phone, password: form.password })
    cart.reset()
    await cart.fetch().catch(() => undefined)
    ElMessage.success(`欢迎加入甜序，${created.nickname}`)
    const raw = route.query.redirect
    const redirect = typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/'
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
    <div class="eyebrow">JOIN SWEETORY</div>
    <h1>嗨，新甜友。<br />很高兴遇见你。</h1>
    <p class="auth-lead">注册一个甜序账号，收藏心动的甜，预约刚好的时间。</p>

    <form class="auth-form" novalidate @submit.prevent="submit">
      <div class="form-row">
        <div class="form-field">
          <label class="field-label" for="reg-username">登录账号 <span class="optional">4–20 位</span></label>
          <div class="input-wrap">
            <UserRound :size="17" :stroke-width="1.6" />
            <input id="reg-username" v-model="form.username" class="field-input" type="text" autocomplete="username" placeholder="字母、数字或下划线" maxlength="20" />
          </div>
        </div>
        <div class="form-field">
          <label class="field-label" for="reg-nickname">昵称 <span class="optional">2–20 个字符</span></label>
          <div class="input-wrap">
            <Smile :size="17" :stroke-width="1.6" />
            <input id="reg-nickname" v-model="form.nickname" class="field-input" type="text" autocomplete="nickname" placeholder="我们怎么称呼你" maxlength="20" />
          </div>
        </div>
      </div>
      <div class="form-field">
        <label class="field-label" for="reg-phone">手机号 <span class="optional">选填，方便门店联系</span></label>
        <div class="input-wrap">
          <Phone :size="17" :stroke-width="1.6" />
          <input id="reg-phone" v-model="form.phone" class="field-input" type="tel" inputmode="tel" autocomplete="tel" placeholder="11 位手机号" maxlength="11" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-field">
          <label class="field-label" for="reg-password">设置密码 <span class="optional">6–32 位</span></label>
          <div class="input-wrap">
            <LockKeyhole :size="17" :stroke-width="1.6" />
            <input id="reg-password" v-model="form.password" class="field-input" type="password" autocomplete="new-password" placeholder="至少 6 位" maxlength="32" />
          </div>
        </div>
        <div class="form-field">
          <label class="field-label" for="reg-confirm">确认密码</label>
          <div class="input-wrap">
            <LockKeyhole :size="17" :stroke-width="1.6" />
            <input id="reg-confirm" v-model="form.confirmPassword" class="field-input" type="password" autocomplete="new-password" placeholder="再输入一次" maxlength="32" />
          </div>
        </div>
      </div>
      <label class="agree-row">
        <input v-model="agree" type="checkbox" />
        <span>我已阅读并同意甜序的预约须知与隐私保护说明，知悉本站支付为演示流程。</span>
      </label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button type="submit" class="btn btn-primary btn-lg btn-block auth-submit" :disabled="loading">
        <LoaderCircle v-if="loading" :size="17" class="spin" />
        {{ loading ? '正在为你准备账号…' : '注册并开始选甜' }}
      </button>
    </form>

    <p class="auth-switch">
      已经有账号了？
      <router-link :to="{ path: '/login', query: route.query.redirect ? { redirect: route.query.redirect } : {} }">直接登录 <ArrowRight :size="13" /></router-link>
    </p>
  </AuthShell>
</template>

<style scoped>
.auth-content :deep(h1) { margin-top: 12px; font-family: var(--font-serif); font-size: clamp(32px, 3.25vw, 40px); font-weight: 600; line-height: 1.4; letter-spacing: -0.02em; }
.auth-lead { margin-top: 11px; color: var(--ink-soft); font-size: 13px; }
.auth-form { display: flex; flex-direction: column; gap: 13px; margin-top: 22px; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 11px; }
.form-field { gap: 6px; }
.auth-form .field-label { font-size: 12px; }
.auth-form .field-input { height: 46px; padding: 0 12px 0 39px; font-size: 13px; }
.auth-form .input-wrap > svg:first-child { left: 13px; }
.form-error { margin: 0; padding: 9px 12px; border-radius: 10px; background: #fbebed; color: #993447; font-size: 12px; line-height: 1.6; }
.agree-row { display: flex; align-items: flex-start; gap: 8px; color: var(--ink-soft); font-size: 11px; line-height: 1.7; cursor: pointer; }
.agree-row input { accent-color: var(--wine); width: 14px; height: 14px; margin-top: 3px; flex-shrink: 0; }
.auth-submit { margin-top: 3px; min-height: 50px; }
.auth-switch { margin-top: 22px; color: var(--ink-soft); font-size: 12px; text-align: center; }
.auth-switch a { display: inline-flex; align-items: center; gap: 3px; color: var(--wine); font-weight: 600; border-bottom: 1px solid rgba(124, 45, 62, 0.3); padding-bottom: 2px; margin-left: 4px; }
@media (max-width: 900px) {
  .auth-content :deep(h1) { font-size: 34px; }
}
@media (max-width: 420px) {
  .form-row { grid-template-columns: 1fr; gap: 13px; }
}
</style>
