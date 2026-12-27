<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { RefreshCw, Search, ShieldCheck, UserRound } from 'lucide-vue-next'
import { adminUpdateUserStatus, adminUsers } from '@/api'
import type { AppUser } from '@/types'
import { useUserStore } from '@/stores/user'
import { errorMessage, formatDateTime } from '@/utils/format'

const currentUser = useUserStore()
const rows = ref<AppUser[]>([])
const total = ref(0)
const page = ref(1)
const size = 10
const loading = ref(true)
const error = ref('')
const togglingId = ref<number | null>(null)
const filters = reactive<{ keyword: string; role: string; status: number | undefined }>({
  keyword: '',
  role: '',
  status: undefined,
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await adminUsers({
      keyword: filters.keyword.trim() || undefined,
      role: filters.role || undefined,
      status: filters.status ?? undefined,
      page: page.value,
      size,
    })
    rows.value = data.records
    total.value = data.total
  } catch (e) {
    error.value = errorMessage(e)
    rows.value = []
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  void load()
}

function reset() {
  filters.keyword = ''
  filters.role = ''
  filters.status = undefined
  page.value = 1
  void load()
}

function changePage(next: number) {
  page.value = next
  void load()
}

async function toggleStatus(user: AppUser, value: string | number | boolean) {
  if (togglingId.value !== null) return
  const next = Number(value) === 1 ? 1 : 0
  if (user.id === currentUser.user?.id) {
    ElMessage.warning('不能停用当前登录的管理员账号')
    return
  }
  togglingId.value = user.id
  try {
    const updated = await adminUpdateUserStatus(user.id, next)
    Object.assign(user, updated)
    ElMessage.success(next === 1 ? `已启用 ${user.nickname} 的账号` : `已停用 ${user.nickname} 的账号，旧登录令牌已失效`)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    togglingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-users">
    <div class="admin-page-head">
      <div>
        <h1>用户管理</h1>
        <p>查看平台注册用户，启用或停用账号。停用后，该用户的旧登录令牌会立即失效。</p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-outline btn-sm" :disabled="loading" @click="load">
          <RefreshCw :size="14" :class="{ spin: loading }" /> 刷新
        </button>
      </div>
    </div>

    <div class="admin-filter-bar">
      <el-input v-model="filters.keyword" class="grow" clearable placeholder="搜索账号、昵称或手机号" @keyup.enter="search" @clear="search">
        <template #prefix><Search :size="15" /></template>
      </el-input>
      <el-select v-model="filters.role" clearable placeholder="全部角色" style="width: 135px" @change="search">
        <el-option label="甜友（USER）" value="USER" />
        <el-option label="管理员（ADMIN）" value="ADMIN" />
      </el-select>
      <el-select v-model="filters.status" clearable placeholder="全部状态" style="width: 125px" @change="search">
        <el-option label="已启用" :value="1" />
        <el-option label="已停用" :value="0" />
      </el-select>
      <el-button type="primary" @click="search">查询</el-button>
      <el-button @click="reset">重置</el-button>
    </div>

    <div v-if="error" class="admin-error-box">
      <span>{{ error }}</span>
      <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
    </div>

    <section class="admin-table-card">
      <div class="admin-table-toolbar">
        <strong>平台用户</strong>
        <span>共 {{ total }} 位用户 · 停用操作会实时同步到网关的令牌撤销名单</span>
      </div>
      <div v-if="loading" class="user-loading">
        <div v-for="i in 5" :key="i" class="skeleton user-row-skeleton"></div>
      </div>
      <div v-else-if="rows.length === 0" class="admin-empty">
        <strong>没有找到符合条件的用户</strong>
        换一个关键词或筛选条件再试试。
      </div>
      <div v-else class="admin-table-wrap">
        <el-table :data="rows" style="width: 100%">
          <el-table-column label="用户" min-width="230">
            <template #default="{ row }">
              <div class="user-cell">
                <span class="user-avatar" :class="{ admin: row.role === 'ADMIN' }">{{ (row.nickname || '甜').slice(0, 1) }}</span>
                <div><strong>{{ row.nickname }} <small v-if="row.id === currentUser.user?.id">（当前账号）</small></strong><span>@{{ row.username }} · ID #{{ row.id }}</span></div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="手机号" width="132">
            <template #default="{ row }"><span class="user-phone">{{ row.phone || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="角色" width="110">
            <template #default="{ row }">
              <span class="admin-chip" :class="row.role === 'ADMIN' ? 'gold' : 'muted'">
                <component :is="row.role === 'ADMIN' ? ShieldCheck : UserRound" :size="11" />
                {{ row.role === 'ADMIN' ? '管理员' : '甜友' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="最后登录" min-width="150">
            <template #default="{ row }"><span class="user-date">{{ formatDateTime(row.lastLoginAt) }}</span></template>
          </el-table-column>
          <el-table-column label="注册时间" min-width="150">
            <template #default="{ row }"><span class="user-date">{{ formatDateTime(row.createdAt) }}</span></template>
          </el-table-column>
          <el-table-column label="账号状态" width="112" align="center" fixed="right">
            <template #default="{ row }">
              <el-switch
                :model-value="row.status"
                :active-value="1"
                :inactive-value="0"
                :disabled="togglingId !== null || row.id === currentUser.user?.id"
                active-text="启用"
                inactive-text="停用"
                inline-prompt
                style="--el-switch-on-color: #68765d; --el-switch-off-color: #b9aca4"
                @change="toggleStatus(row, $event)"
              />
            </template>
          </el-table-column>
        </el-table>
      </div>
      <div v-if="!loading && total > 0" class="admin-pager">
        <el-pagination :current-page="page" :page-size="size" :total="total" layout="total, prev, pager, next" background @current-change="changePage" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.user-cell { display: flex; align-items: center; gap: 10px; min-width: 0; }
.user-avatar { display: grid; place-items: center; width: 37px; height: 37px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); font-family: var(--font-serif); font-size: 15px; font-weight: 600; }
.user-avatar.admin { background: var(--gold-soft); color: #8e612e; }
.user-cell strong { display: block; color: var(--ink); font-family: var(--font-serif); font-size: 15px; font-weight: 600; line-height: 1.5; }
.user-cell strong small { color: var(--gold); font-family: var(--font-sans); font-size: 9px; font-weight: 400; }
.user-cell span { display: block; margin-top: 1px; color: var(--ink-mute); font-size: 10px; }
.user-phone { color: var(--ink-soft); font-family: var(--font-latin); font-size: 12px; }
.user-date { color: var(--ink-soft); font-family: var(--font-latin); font-size: 11px; white-space: nowrap; }
.user-loading { display: flex; flex-direction: column; }
.user-row-skeleton { height: 63px; border-radius: 0; border-bottom: 1px solid var(--line); }
.user-row-skeleton:last-child { border-bottom: 0; }
</style>
