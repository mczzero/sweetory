<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search, SearchX, X } from 'lucide-vue-next'
import { getCategories, getDesserts } from '@/api'
import type { Category, Dessert } from '@/types'
import { errorMessage } from '@/utils/format'
import DessertCard from '@/components/DessertCard.vue'
import EmptyState from '@/components/EmptyState.vue'

const route = useRoute()
const router = useRouter()
const categories = ref<Category[]>([])
const desserts = ref<Dessert[]>([])
const total = ref(0)
const loading = ref(true)
const error = ref('')
const keywordInput = ref('')

const sortOptions = [
  { value: 'default', label: '默认推荐' },
  { value: 'sales', label: '人气最高' },
  { value: 'rating', label: '评分最高' },
  { value: 'priceAsc', label: '价格从低到高' },
  { value: 'priceDesc', label: '价格从高到低' },
]

const activeCategory = computed(() => {
  const raw = Number(route.query.categoryId)
  return Number.isFinite(raw) && raw > 0 ? raw : null
})
const activeSort = computed(() => String(route.query.sort || 'default'))
const activeKeyword = computed(() => String(route.query.keyword || '').trim())
const activeCategoryName = computed(
  () => categories.value.find((item) => item.id === activeCategory.value)?.name || '',
)
const hasFilter = computed(() => Boolean(activeCategory.value || activeKeyword.value || activeSort.value !== 'default'))

onMounted(async () => {
  try {
    categories.value = await getCategories()
  } catch {
    categories.value = []
  }
})

watch(
  () => route.query,
  () => {
    keywordInput.value = activeKeyword.value
    void load()
  },
  { immediate: true },
)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await getDesserts({
      categoryId: activeCategory.value || undefined,
      keyword: activeKeyword.value || undefined,
      sort: activeSort.value,
      page: 1,
      size: 48,
    })
    desserts.value = data.records
    total.value = data.total
  } catch (e) {
    error.value = errorMessage(e)
    desserts.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function setQuery(patch: Record<string, string | undefined>) {
  const query: Record<string, string> = {}
  for (const [key, value] of Object.entries({ ...route.query, ...patch })) {
    if (typeof value === 'string' && value && !(key === 'sort' && value === 'default')) {
      query[key] = value
    }
  }
  void router.push({ path: '/menu', query })
}

function onSearch() {
  setQuery({ keyword: keywordInput.value.trim() || undefined })
}

function clearSearch() {
  keywordInput.value = ''
  setQuery({ keyword: undefined })
}

function resetFilters() {
  keywordInput.value = ''
  void router.push('/menu')
}
</script>

<template>
  <div class="menu-page page-shell">
    <div class="container">
      <header class="menu-head">
        <div>
          <div class="eyebrow">THE MENU · 今日菜单</div>
          <h1>今天的甜，<br class="mobile-break" />都在这里。</h1>
          <p>十五款日常甜点，每日新鲜手作。挑一份当下想吃的，就是今天最好的决定。</p>
        </div>
        <div class="menu-stamp" aria-hidden="true">
          <span>DAILY<br />BAKED</span>
          <small>每日<br />手作</small>
        </div>
      </header>

      <div class="menu-tools">
        <div class="tool-row">
          <form class="search-box" role="search" @submit.prevent="onSearch">
            <Search :size="18" :stroke-width="1.7" />
            <input
              v-model="keywordInput"
              type="search"
              placeholder="搜索甜点、口味或关键词，例如：莓果、拿铁"
              aria-label="搜索甜点"
            />
            <button v-if="keywordInput" type="button" class="search-clear" aria-label="清空搜索" @click="clearSearch">
              <X :size="16" />
            </button>
            <button type="submit" class="search-submit">搜索</button>
          </form>
          <div class="sort-box">
            <span>排序</span>
            <el-select
              :model-value="activeSort"
              style="width: 148px"
              aria-label="排序方式"
              @update:model-value="setQuery({ sort: String($event) })"
            >
              <el-option v-for="item in sortOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </div>
        </div>

        <div class="chips-row" aria-label="甜点分类">
          <button
            type="button"
            class="category-chip"
            :class="{ active: !activeCategory }"
            @click="setQuery({ categoryId: undefined })"
          >
            全部甜点
          </button>
          <button
            v-for="category in categories"
            :key="category.id"
            type="button"
            class="category-chip"
            :class="{ active: activeCategory === category.id }"
            @click="setQuery({ categoryId: String(category.id) })"
          >
            {{ category.name }}
          </button>
        </div>
      </div>

      <div class="menu-summary">
        <p v-if="loading">正在准备今日菜单…</p>
        <p v-else>
          <template v-if="activeCategoryName">「{{ activeCategoryName }}」</template>
          <template v-if="activeKeyword"> “{{ activeKeyword }}” 的搜索结果</template>
          <template v-if="!activeCategoryName && !activeKeyword">今日在售</template>
          共 <strong>{{ total }}</strong> 款
        </p>
        <button v-if="hasFilter" type="button" class="reset-btn" @click="resetFilters">清除筛选</button>
      </div>

      <div v-if="error" class="menu-error card">
        <SearchX :size="30" :stroke-width="1.4" />
        <div>
          <strong>菜单暂时没有端上来</strong>
          <p>{{ error }}</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
      </div>

      <div v-else-if="loading" class="menu-grid">
        <div v-for="i in 6" :key="i" class="menu-skeleton">
          <div class="skeleton ms-img"></div>
          <div class="skeleton ms-line short"></div>
          <div class="skeleton ms-line"></div>
          <div class="skeleton ms-line tiny"></div>
        </div>
      </div>

      <EmptyState
        v-else-if="desserts.length === 0"
        :title="activeKeyword ? '没有找到这款甜' : '这个分类今天还没出炉'"
        :desc="activeKeyword ? '换一个关键词，或者看看完整菜单，也许会遇到另一份心动。' : '先看看其他分类，或者清空筛选重新挑选。'"
        :icon="SearchX"
      >
        <template #action>
          <button type="button" class="btn btn-primary" @click="resetFilters">查看完整菜单</button>
        </template>
      </EmptyState>

      <div v-else class="menu-grid">
        <DessertCard v-for="dessert in desserts" :key="dessert.id" :dessert="dessert" />
      </div>

      <div v-if="!loading && !error && desserts.length > 0" class="menu-footnote">
        <span></span>
        <p>已经到底啦。菜单会随季节与当日食材微调，以门店实际供应为准。</p>
        <span></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.menu-page { padding-top: 38px; }
.menu-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 30px;
  padding: 10px 0 35px;
}
.menu-head h1 {
  margin-top: 12px;
  font-family: var(--font-serif);
  font-size: clamp(42px, 5.2vw, 68px);
  font-weight: 600;
  line-height: 1.24;
  letter-spacing: -0.025em;
}
.menu-head p { max-width: 530px; margin-top: 16px; color: var(--ink-soft); font-size: 15px; line-height: 1.9; }
.mobile-break { display: none; }
.menu-stamp {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 130px;
  height: 130px;
  margin-right: 24px;
  margin-bottom: 12px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 1px solid rgba(124, 45, 62, 0.24);
  background: rgba(255, 252, 246, 0.58);
  color: var(--wine);
  transform: rotate(6deg);
}
.menu-stamp span { font-family: var(--font-latin); font-size: 12px; font-weight: 700; line-height: 1.5; letter-spacing: 0.08em; text-align: right; }
.menu-stamp small { padding-left: 10px; border-left: 1px solid rgba(124, 45, 62, 0.24); font-family: var(--font-serif); font-size: 18px; line-height: 1.35; letter-spacing: 0.06em; }
.menu-tools { padding-bottom: 12px; }
.tool-row { display: flex; align-items: center; gap: 16px; }
.search-box {
  display: flex;
  align-items: center;
  flex: 1;
  height: 52px;
  padding: 0 6px 0 18px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-soft);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.search-box:focus-within { border-color: rgba(124, 45, 62, 0.45); box-shadow: 0 0 0 4px rgba(124, 45, 62, 0.07); }
.search-box > svg { color: var(--ink-mute); flex-shrink: 0; }
.search-box input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 12px;
  border: 0;
  outline: 0;
  background: transparent;
  font-size: 14px;
}
.search-box input::-webkit-search-cancel-button { display: none; }
.search-box input::placeholder { color: #b6a69e; }
.search-clear { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; color: var(--ink-mute); flex-shrink: 0; }
.search-clear:hover { background: var(--surface-warm); color: var(--wine); }
.search-submit {
  height: 40px;
  padding: 0 22px;
  border-radius: 999px;
  background: var(--wine);
  color: #fff8ec;
  font-size: 13px;
  font-weight: 600;
  flex-shrink: 0;
  transition: background 0.2s ease;
}
.search-submit:hover { background: var(--wine-dark); }
.sort-box { display: flex; align-items: center; gap: 9px; flex-shrink: 0; color: var(--ink-soft); font-size: 12px; }
.chips-row {
  display: flex;
  gap: 9px;
  margin-top: 18px;
  overflow-x: auto;
  padding-bottom: 6px;
  scrollbar-width: none;
}
.chips-row::-webkit-scrollbar { display: none; }
.category-chip {
  padding: 8px 17px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--ink-soft);
  font-size: 13px;
  white-space: nowrap;
  transition: all 0.2s ease;
}
.category-chip:hover { border-color: rgba(124, 45, 62, 0.4); color: var(--wine); }
.category-chip.active { background: var(--ink); border-color: var(--ink); color: #fff8ec; font-weight: 600; }
.menu-summary { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 25px 0 20px; color: var(--ink-soft); font-size: 13px; }
.menu-summary strong { color: var(--wine); font-family: var(--font-latin); font-size: 17px; }
.reset-btn { padding: 4px 2px; color: var(--wine); font-size: 12px; border-bottom: 1px solid rgba(124, 45, 62, 0.3); }
.menu-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
.menu-skeleton { padding-bottom: 18px; border-radius: 24px; border: 1px solid var(--line); background: var(--surface); overflow: hidden; }
.ms-img { aspect-ratio: 1 / 0.94; border-radius: 0; }
.ms-line { height: 18px; margin: 15px 18px 0; border-radius: 7px; }
.ms-line.short { width: 28%; height: 11px; }
.ms-line.tiny { width: 42%; height: 13px; }
.menu-error { display: flex; align-items: center; gap: 16px; padding: 26px 28px; color: var(--ink-soft); flex-wrap: wrap; }
.menu-error > svg { color: var(--wine); flex-shrink: 0; }
.menu-error div { flex: 1; min-width: 180px; }
.menu-error strong { color: var(--ink); font-family: var(--font-serif); font-size: 19px; font-weight: 600; }
.menu-error p { margin-top: 3px; font-size: 13px; }
.menu-footnote { display: flex; align-items: center; gap: 18px; margin-top: 43px; color: var(--ink-mute); font-size: 12px; text-align: center; }
.menu-footnote span { flex: 1; height: 1px; background: var(--line); }
.menu-footnote p { flex-shrink: 0; max-width: 90%; }

@media (max-width: 980px) {
  .menu-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  .menu-stamp { width: 110px; height: 110px; margin-right: 4px; }
  .menu-stamp small { font-size: 16px; }
}
@media (max-width: 720px) {
  .menu-page { padding-top: 22px; }
  .menu-head { padding-bottom: 25px; }
  .menu-stamp { display: none; }
  .menu-head h1 { font-size: clamp(38px, 10vw, 52px); }
  .mobile-break { display: block; }
  .menu-head p { font-size: 14px; margin-top: 12px; }
  .tool-row { gap: 0; flex-direction: column; align-items: stretch; }
  .search-box { height: 48px; padding-left: 14px; }
  .search-submit { padding: 0 17px; height: 36px; }
  .sort-box { justify-content: flex-end; margin-top: 12px; }
  .chips-row { margin-top: 13px; margin-right: -20px; padding-right: 20px; }
  .menu-summary { margin-top: 17px; }
  .menu-grid { gap: 12px; }
  .menu-skeleton { border-radius: 19px; }
  .menu-footnote { margin-top: 30px; font-size: 10px; }
}
@media (max-width: 380px) {
  .menu-grid { grid-template-columns: 1fr; }
}
</style>
