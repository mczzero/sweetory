<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { KeyRound, LoaderCircle, Mail, ShieldCheck, UserRound } from 'lucide-vue-next'
import { authChangePassword } from '@/api'
import { useUserStore } from '@/stores/user'
import { useCartStore } from '@/stores/cart'
import AccountNav from '@/components/AccountNav.vue'
import { errorMessage, formatFullDate } from '@/utils/format'

const router = useRouter()
const user = useUserStore()
const cart = useCartStore()

const profile = reactive({ nickname: '', phone: '' })
const password = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const profileError = ref('')
const passwordError = ref('')
const savingProfile = ref(false)
const savingPassword = ref(false)

function syncProfile() {
  profile.nickname = user.user?.nickname || ''
  profile.phone = user.user?.phone || ''
}

async function saveProfile() {
  profileError.value = ''
  const nickname = profile.nickname.trim()
  const phone = profile.phone.trim()
  if (nickname.length < 2 || nickname.length > 20) {
    profileError.value = '昵称长度需为 2-20 个字符'
    return
  }
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
    profileError.value = '请输入正确的 11 位手机号，或留空'
    return
  }
  savingProfile.value = true
  try {
    await user.updateProfile({ nickname, phone })
    syncProfile()
    ElMessage.success('个人资料已更新')
  } catch (e) {
    profileError.value = errorMessage(e)
  } finally {
    savingProfile.value = false
  }
}

async function changePassword() {
  passwordError.value = ''
  if (!password.oldPassword) {
    passwordError.value = '请输入当前密码'
    return
  }
  if (password.newPassword.length < 6 || password.newPassword.length > 32) {
    passwordError.value = '新密码长度需为 6-32 位'
    return
  }
  if (password.newPassword !== password.confirmPassword) {
    passwordError.value = '两次输入的新密码不一致'
    return
  }
  if (password.newPassword === password.oldPassword) {
    passwordError.value = '新密码不能与当前密码相同'
    return
  }
  savingPassword.value = true
  try {
    await authChangePassword({ oldPassword: password.oldPassword, newPassword: password.newPassword })
    ElMessage.success('密码已修改，请使用新密码重新登录')
    user.clearLocal()
    cart.reset()
    await router.replace('/login')
  } catch (e) {
    passwordError.value = errorMessage(e)
  } finally {
    savingPassword.value = false
  }
}

onMounted(async () => {
  syncProfile()
  try {
    await user.fetchMe()
    syncProfile()
  } catch {
    // 使用本地缓存的用户信息
  }
})
</script>

<template>
  <div class="account-page page-shell">
    <div class="container">
      <header class="account-head">
        <div class="eyebrow">MY SWEETORY SPACE</div>
        <h1>我的甜序空间</h1>
        <p>把喜欢与偏好留在这里，每一次相见都更合心意。</p>
      </header>
      <div class="account-grid">
        <AccountNav />
        <div class="account-content">
          <section class="account-card">
            <div class="account-card-head">
              <div>
                <span class="eyebrow no-rule">PROFILE</span>
                <h2>个人资料</h2>
                <p>这是你在甜序的名字，门店准备订单时会看到你的昵称。</p>
              </div>
              <span class="big-avatar">{{ (user.user?.nickname || '甜').slice(0, 1) }}</span>
            </div>
            <div class="form-grid">
              <div class="form-field">
                <label class="field-label" for="profile-username">登录账号</label>
                <div class="input-wrap">
                  <UserRound :size="17" :stroke-width="1.5" />
                  <input id="profile-username" class="field-input" :value="user.user?.username" disabled />
                </div>
                <span class="field-hint">登录账号暂不支持修改</span>
              </div>
              <div class="form-field">
                <label class="field-label">身份</label>
                <div class="readonly-box"><ShieldCheck :size="17" :stroke-width="1.5" /> {{ user.isAdmin ? '平台管理员 · 甜序主理人' : '甜序甜友' }}</div>
                <span class="field-hint">加入于 {{ formatFullDate(user.user?.createdAt) }}</span>
              </div>
              <div class="form-field">
                <label class="field-label" for="profile-nickname">昵称 <span class="optional">2–20 个字符</span></label>
                <div class="input-wrap">
                  <UserRound :size="17" :stroke-width="1.5" />
                  <input id="profile-nickname" v-model="profile.nickname" class="field-input" maxlength="20" placeholder="怎么称呼你" />
                </div>
              </div>
              <div class="form-field">
                <label class="field-label" for="profile-phone">手机号 <span class="optional">选填</span></label>
                <div class="input-wrap">
                  <Mail :size="17" :stroke-width="1.5" />
                  <input id="profile-phone" v-model="profile.phone" class="field-input" maxlength="11" inputmode="tel" placeholder="11 位手机号" />
                </div>
              </div>
            </div>
            <p v-if="profileError" class="form-error">{{ profileError }}</p>
            <div class="card-actions">
              <button type="button" class="btn btn-primary" :disabled="savingProfile" @click="saveProfile">
                <LoaderCircle v-if="savingProfile" :size="16" class="spin" /> 保存资料
              </button>
            </div>
          </section>

          <section class="account-card">
            <div class="account-card-head">
              <div>
                <span class="eyebrow no-rule">SECURITY</span>
                <h2>修改密码</h2>
                <p>定期更换密码，让账号更安心。修改成功后所有设备都需要重新登录。</p>
              </div>
              <span class="head-icon"><KeyRound :size="22" :stroke-width="1.4" /></span>
            </div>
            <div class="form-grid">
              <div class="form-field full">
                <label class="field-label" for="old-password">当前密码</label>
                <input id="old-password" v-model="password.oldPassword" type="password" class="field-input" autocomplete="current-password" placeholder="请输入当前使用的密码" />
              </div>
              <div class="form-field">
                <label class="field-label" for="new-password">新密码 <span class="optional">6–32 位</span></label>
                <input id="new-password" v-model="password.newPassword" type="password" class="field-input" autocomplete="new-password" placeholder="设置一个新密码" />
              </div>
              <div class="form-field">
                <label class="field-label" for="confirm-password">确认新密码</label>
                <input id="confirm-password" v-model="password.confirmPassword" type="password" class="field-input" autocomplete="new-password" placeholder="再输入一次新密码" />
              </div>
            </div>
            <p v-if="passwordError" class="form-error">{{ passwordError }}</p>
            <div class="card-actions">
              <button type="button" class="btn btn-outline" :disabled="savingPassword" @click="changePassword">
                <LoaderCircle v-if="savingPassword" :size="16" class="spin" /> 更新密码
              </button>
              <span class="action-hint">修改后将退出当前登录</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.account-head { padding: 7px 0 29px; }
.account-head h1 { margin-top: 10px; font-family: var(--font-serif); font-size: clamp(36px, 4.4vw, 53px); font-weight: 600; line-height: 1.3; letter-spacing: -0.025em; }
.account-head p { margin-top: 11px; color: var(--ink-soft); font-size: 14px; }
.account-grid { display: grid; grid-template-columns: 248px minmax(0, 1fr); gap: 26px; align-items: start; }
.account-content { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.account-card { padding: 27px 28px 25px; border-radius: 23px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow-soft); }
.account-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; margin-bottom: 25px; }
.account-card-head h2 { margin-top: 6px; font-family: var(--font-serif); font-size: 26px; font-weight: 600; line-height: 1.35; }
.account-card-head p { margin-top: 6px; color: var(--ink-soft); font-size: 12px; line-height: 1.75; }
.big-avatar { display: grid; place-items: center; width: 58px; height: 58px; flex-shrink: 0; border-radius: 50%; background: var(--wine); color: #fff7e9; font-family: var(--font-serif); font-size: 25px; font-weight: 600; box-shadow: 0 10px 23px rgba(124, 45, 62, 0.2); }
.head-icon { display: grid; place-items: center; width: 48px; height: 48px; flex-shrink: 0; border-radius: 50%; background: var(--surface-warm); color: var(--wine); }
.readonly-box { display: flex; align-items: center; gap: 7px; height: 48px; padding: 0 14px; border-radius: 12px; background: var(--surface-soft); color: var(--ink-soft); font-size: 13px; }
.readonly-box svg { color: var(--wine); flex-shrink: 0; }
.field-input:disabled { color: var(--ink-soft); background: var(--surface-soft); cursor: not-allowed; opacity: 0.8; }
.form-error { margin-top: 14px; padding: 9px 12px; border-radius: 10px; background: #fbebed; color: #9a3346; font-size: 12px; }
.card-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 13px; margin-top: 22px; }
.action-hint { color: var(--ink-mute); font-size: 11px; }
@media (max-width: 840px) {
  .account-grid { grid-template-columns: 1fr; gap: 16px; }
  .account-head { padding: 5px 0 20px; }
  .account-card { padding: 21px 17px 20px; border-radius: 20px; }
  .account-card-head h2 { font-size: 23px; }
  .big-avatar { width: 47px; height: 47px; font-size: 20px; }
  .head-icon { width: 40px; height: 40px; }
  .account-card-head { margin-bottom: 20px; }
}
</style>
