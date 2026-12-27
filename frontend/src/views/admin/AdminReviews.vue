<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Eye, EyeOff, MessageSquareReply, RefreshCw, Search } from 'lucide-vue-next'
import { adminReplyReview, adminReviews, adminReviewStatus } from '@/api'
import type { ReviewView } from '@/types'
import { errorMessage, formatDateTime, tagsOf } from '@/utils/format'
import Stars from '@/components/Stars.vue'

const rows = ref<ReviewView[]>([])
const total = ref(0)
const page = ref(1)
const size = 10
const loading = ref(true)
const error = ref('')
const filters = reactive<{ keyword: string; rating: number | undefined; status: number | undefined }>({
  keyword: '',
  rating: undefined,
  status: undefined,
})

const replyOpen = ref(false)
const replyTarget = ref<ReviewView | null>(null)
const replyText = ref('')
const replying = ref(false)
const replyError = ref('')
const togglingId = ref<number | null>(null)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await adminReviews({
      keyword: filters.keyword.trim() || undefined,
      rating: filters.rating || undefined,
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
  filters.rating = undefined
  filters.status = undefined
  page.value = 1
  void load()
}

function changePage(next: number) {
  page.value = next
  void load()
}

function openReply(review: ReviewView) {
  replyTarget.value = review
  replyText.value = review.reply || ''
  replyError.value = ''
  replyOpen.value = true
}

async function saveReply() {
  if (!replyTarget.value || replying.value) return
  replyError.value = ''
  const text = replyText.value.trim()
  if (!text) {
    replyError.value = '请填写回复内容'
    return
  }
  if (text.length > 500) {
    replyError.value = '回复最多 500 个字符'
    return
  }
  replying.value = true
  try {
    const updated = await adminReplyReview(replyTarget.value.id, text)
    const index = rows.value.findIndex((item) => item.id === updated.id)
    if (index >= 0) rows.value[index] = updated
    ElMessage.success(replyTarget.value.reply ? '回复已更新' : '回复已发布')
    replyOpen.value = false
  } catch (e) {
    replyError.value = errorMessage(e)
  } finally {
    replying.value = false
  }
}

async function toggleStatus(review: ReviewView) {
  if (togglingId.value !== null) return
  const next = review.status === 1 ? 0 : 1
  togglingId.value = review.id
  try {
    const updated = await adminReviewStatus(review.id, next)
    const index = rows.value.findIndex((item) => item.id === updated.id)
    if (index >= 0) rows.value[index] = updated
    ElMessage.success(next === 1 ? '评价已恢复展示' : '评价已隐藏，不再展示在顾客端')
    if (filters.status !== undefined && filters.status !== next) await load()
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    togglingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="admin-reviews">
    <div class="admin-page-head">
      <div>
        <h1>评价管理</h1>
        <p>认真读过每一条评价，再用真诚的回复让甜友知道：他们的感受被看见了。</p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-outline btn-sm" :disabled="loading" @click="load">
          <RefreshCw :size="14" :class="{ spin: loading }" /> 刷新
        </button>
      </div>
    </div>

    <div class="admin-filter-bar">
      <el-input v-model="filters.keyword" class="grow" clearable placeholder="搜索评价内容、甜友昵称或订单号" @keyup.enter="search" @clear="search">
        <template #prefix><Search :size="15" /></template>
      </el-input>
      <el-select v-model="filters.rating" clearable placeholder="全部评分" style="width: 125px" @change="search">
        <el-option v-for="star in [5, 4, 3, 2, 1]" :key="star" :label="`${star} 星`" :value="star" />
      </el-select>
      <el-select v-model="filters.status" clearable placeholder="全部状态" style="width: 125px" @change="search">
        <el-option label="展示中" :value="1" />
        <el-option label="已隐藏" :value="0" />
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
        <strong>甜友评价</strong>
        <span>共 {{ total }} 条 · 隐藏后的评价不会出现在菜单与甜点详情</span>
      </div>
      <div v-if="loading" class="review-loading">
        <div v-for="i in 5" :key="i" class="skeleton review-row-skeleton"></div>
      </div>
      <div v-else-if="rows.length === 0" class="admin-empty">
        <strong>没有找到符合条件的评价</strong>
        换一个筛选条件看看，或者等待甜友写下新的品尝笔记。
      </div>
      <div v-else class="admin-table-wrap">
        <el-table :data="rows" style="width: 100%">
          <el-table-column label="评价内容" min-width="350">
            <template #default="{ row }">
              <div class="review-cell">
                <div class="review-cell-top">
                  <span class="review-avatar">{{ (row.userName || '甜').slice(0, 1) }}</span>
                  <strong>{{ row.userName }}</strong>
                  <Stars :rating="row.rating" :size="12" />
                  <span class="review-time">{{ formatDateTime(row.createdAt) }}</span>
                </div>
                <p class="review-text">{{ row.content }}</p>
                <div v-if="row.tags" class="review-tags">
                  <span v-for="tag in tagsOf(row.tags)" :key="tag" class="admin-chip">{{ tag }}</span>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="甜点 / 订单" min-width="180">
            <template #default="{ row }">
              <span class="review-product">{{ row.productSummary || '—' }}</span>
              <span class="admin-sub">{{ row.orderNo }}</span>
            </template>
          </el-table-column>
          <el-table-column label="商家回复" min-width="190">
            <template #default="{ row }">
              <p v-if="row.reply" class="reply-excerpt">{{ row.reply }}</p>
              <span v-else class="reply-none">还没有回复</span>
              <span v-if="row.reply && row.replyAt" class="admin-sub">{{ formatDateTime(row.replyAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="93">
            <template #default="{ row }">
              <span class="admin-chip" :class="row.status === 1 ? 'sage' : 'muted'">{{ row.status === 1 ? '展示中' : '已隐藏' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="160" fixed="right" align="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openReply(row)">
                <MessageSquareReply :size="14" style="margin-right: 2px" /> {{ row.reply ? '修改回复' : '回复' }}
              </el-button>
              <el-button link :type="row.status === 1 ? 'warning' : 'success'" :disabled="togglingId === row.id" @click="toggleStatus(row)">
                <component :is="row.status === 1 ? EyeOff : Eye" :size="13" style="margin-right: 2px" />
                {{ row.status === 1 ? '隐藏' : '恢复' }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <div v-if="!loading && total > 0" class="admin-pager">
        <el-pagination :current-page="page" :page-size="size" :total="total" layout="total, prev, pager, next" background @current-change="changePage" />
      </div>
    </section>

    <el-dialog v-model="replyOpen" :title="replyTarget?.reply ? '修改回复' : '回复甜友评价'" width="min(540px, 94vw)" append-to-body :close-on-click-modal="false">
      <template v-if="replyTarget">
        <div class="reply-target">
          <div><strong>{{ replyTarget.userName }}</strong><Stars :rating="replyTarget.rating" :size="12" /><span>{{ formatDateTime(replyTarget.createdAt) }}</span></div>
          <p>“{{ replyTarget.content }}”</p>
          <small>{{ replyTarget.productSummary }}</small>
        </div>
        <div class="field-label reply-label">甜序回复 <span class="optional">{{ replyText.length }} / 500</span></div>
        <textarea v-model="replyText" class="field-input reply-textarea" rows="5" maxlength="500" placeholder="用心回应甜友的分享，例如：谢谢你的认真分享，期待下次再见。"></textarea>
        <p v-if="replyError" class="reply-error">{{ replyError }}</p>
      </template>
      <template #footer>
        <div class="reply-footer">
          <el-button @click="replyOpen = false">取消</el-button>
          <el-button type="primary" :loading="replying" @click="saveReply">发布回复</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.review-cell { min-width: 0; }
.review-cell-top { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 7px; }
.review-avatar { display: grid; place-items: center; width: 26px; height: 26px; flex-shrink: 0; border-radius: 50%; background: var(--wine-soft); color: var(--wine); font-family: var(--font-serif); font-size: 12px; font-weight: 600; }
.review-cell-top strong { color: var(--ink); font-size: 12px; font-weight: 600; }
.review-time { margin-left: auto; color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; white-space: nowrap; }
.review-text { margin: 0; color: var(--ink); font-family: var(--font-serif); font-size: 15px; line-height: 1.8; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.review-tags { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }
.review-product { display: block; color: var(--ink); font-family: var(--font-serif); font-size: 15px; font-weight: 600; line-height: 1.55; }
.reply-excerpt { margin: 0; color: var(--ink-soft); font-size: 12px; line-height: 1.7; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.reply-none { color: var(--ink-mute); font-size: 11px; }
.review-loading { display: flex; flex-direction: column; }
.review-row-skeleton { height: 86px; border-radius: 0; border-bottom: 1px solid var(--line); }
.review-row-skeleton:last-child { border-bottom: 0; }
.reply-target { padding: 13px 15px; border-radius: 13px; background: var(--surface-soft); margin-bottom: 19px; }
.reply-target > div { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
.reply-target strong { font-size: 12px; }
.reply-target > div span { margin-left: auto; color: var(--ink-mute); font-family: var(--font-latin); font-size: 10px; }
.reply-target p { margin: 9px 0 6px; color: var(--ink); font-family: var(--font-serif); font-size: 15px; line-height: 1.85; }
.reply-target small { color: var(--ink-mute); font-size: 10px; }
.reply-label { margin-bottom: 8px; }
.reply-textarea { min-height: 125px; background: var(--surface-soft); }
.reply-error { margin: 9px 0 0; padding: 8px 10px; border-radius: 8px; background: #fbebed; color: #993447; font-size: 11px; }
.reply-footer { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 680px) {
  .review-time { width: 100%; margin-left: 32px; }
}
</style>
