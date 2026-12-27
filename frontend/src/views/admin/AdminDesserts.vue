<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Plus, RefreshCw, Search } from 'lucide-vue-next'
import {
  adminCreateDessert,
  adminDesserts,
  adminUpdateDessert,
  adminUpdateDessertFeatured,
  adminUpdateDessertStatus,
  getCategories,
} from '@/api'
import type { Category, Dessert, DessertPayload } from '@/types'
import { errorMessage, money } from '@/utils/format'

const categories = ref<Category[]>([])
const rows = ref<Dessert[]>([])
const total = ref(0)
const page = ref(1)
const size = 10
const loading = ref(true)
const error = ref('')
const filters = reactive<{ keyword: string; categoryId: number | undefined; status: number | undefined }>({
  keyword: '',
  categoryId: undefined,
  status: undefined,
})

const dialogOpen = ref(false)
const dialogMode = ref<'create' | 'edit'>('create')
const editingId = ref<number | null>(null)
const formRef = ref<FormInstance>()
const saving = ref(false)
const togglingId = ref<number | null>(null)

const imageLibrary = [
  { path: '/images/blackberry-cake.jpg', name: '黑莓花园奶油蛋糕' },
  { path: '/images/raspberry-cake.jpg', name: '树莓开心果奶油蛋糕' },
  { path: '/images/blueberry-cheese.jpg', name: '蓝莓轻芝士' },
  { path: '/images/berry-tart.jpg', name: '法式莓果格子挞' },
  { path: '/images/caramel-croissant.jpg', name: '海盐焦糖可颂' },
  { path: '/images/butter-croissant.jpg', name: '黄油原味可颂' },
  { path: '/images/peach-panna.jpg', name: '白桃莓果奶冻杯' },
  { path: '/images/orange-mousse.jpg', name: '香橙伯爵慕斯' },
  { path: '/images/tiramisu.jpg', name: '经典提拉米苏' },
  { path: '/images/choc-cookie.jpg', name: '海盐黑巧软曲奇' },
  { path: '/images/cookie-tin.jpg', name: '海盐黄油曲奇罐' },
  { path: '/images/macaron-box.jpg', name: '春日马卡龙礼盒' },
  { path: '/images/osmanthus-latte.jpg', name: '桂花燕麦拿铁' },
  { path: '/images/lime-soda.jpg', name: '青柠薄荷气泡饮' },
  { path: '/images/oolong-tea.jpg', name: '桂花乌龙热茶' },
]

function emptyForm(): DessertPayload {
  return {
    categoryId: categories.value[0]?.id || 1,
    name: '',
    englishName: '',
    subtitle: '',
    description: '',
    price: 28,
    originalPrice: null,
    image: '/images/raspberry-cake.jpg',
    tags: '',
    allergens: '',
    storage: '',
    shelfLife: '',
    stock: 20,
    featured: 0,
    status: 1,
    sortOrder: 99,
  }
}

const form = reactive<DessertPayload>(emptyForm())

const rules: FormRules = {
  name: [
    { required: true, message: '请输入甜点名称', trigger: 'blur' },
    { min: 2, max: 60, message: '名称需为 2-60 个字符', trigger: 'blur' },
  ],
  categoryId: [{ required: true, message: '请选择甜点分类', trigger: 'change' }],
  image: [{ required: true, message: '请选择一张甜点图片', trigger: 'change' }],
  price: [{ required: true, message: '请输入售价', trigger: 'change' }],
  stock: [{ required: true, message: '请输入库存', trigger: 'change' }],
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await adminDesserts({
      keyword: filters.keyword.trim() || undefined,
      categoryId: filters.categoryId || undefined,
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
  filters.categoryId = undefined
  filters.status = undefined
  page.value = 1
  void load()
}

function changePage(next: number) {
  page.value = next
  void load()
}

function openCreate() {
  dialogMode.value = 'create'
  editingId.value = null
  Object.assign(form, emptyForm())
  dialogOpen.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(row: Dessert) {
  dialogMode.value = 'edit'
  editingId.value = row.id
  Object.assign(form, {
    categoryId: row.categoryId,
    name: row.name,
    englishName: row.englishName || '',
    subtitle: row.subtitle || '',
    description: row.description || '',
    price: Number(row.price),
    originalPrice: row.originalPrice == null ? null : Number(row.originalPrice),
    image: row.image,
    tags: row.tags || '',
    allergens: row.allergens || '',
    storage: row.storage || '',
    shelfLife: row.shelfLife || '',
    stock: row.stock,
    featured: row.featured,
    status: row.status,
    sortOrder: row.sortOrder,
  })
  dialogOpen.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function save() {
  if (saving.value) return
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  saving.value = true
  try {
    const payload: DessertPayload = {
      categoryId: Number(form.categoryId),
      name: form.name.trim(),
      englishName: (form.englishName || '').trim(),
      subtitle: (form.subtitle || '').trim(),
      description: (form.description || '').trim(),
      price: Number(form.price),
      originalPrice: form.originalPrice == null ? null : Number(form.originalPrice),
      image: form.image,
      tags: (form.tags || '').trim(),
      allergens: (form.allergens || '').trim(),
      storage: (form.storage || '').trim(),
      shelfLife: (form.shelfLife || '').trim(),
      stock: Number(form.stock),
      featured: form.featured ? 1 : 0,
      status: form.status ? 1 : 0,
      sortOrder: form.sortOrder == null ? 99 : Number(form.sortOrder),
    }
    if (dialogMode.value === 'edit' && editingId.value) {
      await adminUpdateDessert(editingId.value, payload)
      ElMessage.success('甜点信息已保存')
    } else {
      await adminCreateDessert(payload)
      ElMessage.success('新品已加入菜单')
    }
    dialogOpen.value = false
    await load()
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row: Dessert, value: string | number | boolean) {
  if (togglingId.value !== null) return
  togglingId.value = row.id
  try {
    const updated = await adminUpdateDessertStatus(row.id, Number(value))
    Object.assign(row, updated)
    ElMessage.success(Number(value) === 1 ? `「${row.name}」已上架` : `「${row.name}」已下架`)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    togglingId.value = null
  }
}

async function toggleFeatured(row: Dessert, value: string | number | boolean) {
  if (togglingId.value !== null) return
  togglingId.value = row.id
  try {
    const updated = await adminUpdateDessertFeatured(row.id, Number(value))
    Object.assign(row, updated)
    ElMessage.success(Number(value) === 1 ? `「${row.name}」已设为首页推荐` : `「${row.name}」已取消推荐`)
  } catch (e) {
    ElMessage.error(errorMessage(e))
  } finally {
    togglingId.value = null
  }
}

onMounted(async () => {
  try {
    categories.value = await getCategories()
  } catch {
    categories.value = []
  }
  await load()
})
</script>

<template>
  <div class="admin-desserts">
    <div class="admin-page-head">
      <div>
        <h1>甜点菜单</h1>
        <p>维护甜点信息、售价、库存与上下架状态。保存后会同步刷新首页推荐与顾客菜单缓存。</p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-outline btn-sm" :disabled="loading" @click="load">
          <RefreshCw :size="14" :class="{ spin: loading }" /> 刷新
        </button>
        <el-button type="primary" @click="openCreate"><Plus :size="15" style="margin-right: 4px" /> 新增甜点</el-button>
      </div>
    </div>

    <div class="admin-filter-bar">
      <el-input v-model="filters.keyword" class="grow" clearable placeholder="搜索甜点名称、标签或副标题" @keyup.enter="search" @clear="search">
        <template #prefix><Search :size="15" /></template>
      </el-input>
      <el-select v-model="filters.categoryId" clearable placeholder="全部分类" style="width: 142px" @change="search">
        <el-option v-for="category in categories" :key="category.id" :label="category.name" :value="category.id" />
      </el-select>
      <el-select v-model="filters.status" clearable placeholder="全部状态" style="width: 124px" @change="search">
        <el-option label="已上架" :value="1" />
        <el-option label="已下架" :value="0" />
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
        <strong>菜单列表</strong>
        <span>共 {{ total }} 款甜点 · 首页最多展示 4 款推荐</span>
      </div>
      <div v-if="loading" class="dessert-loading">
        <div v-for="i in 6" :key="i" class="skeleton dessert-row-skeleton"></div>
      </div>
      <div v-else-if="rows.length === 0" class="admin-empty">
        <strong>没有找到符合条件的甜点</strong>
        换一个关键词，或者点击右上角「新增甜点」上架一款新品。
      </div>
      <div v-else class="admin-table-wrap">
        <el-table :data="rows" style="width: 100%">
          <el-table-column label="甜点" min-width="280">
            <template #default="{ row }">
              <div class="dish-cell">
                <img :src="row.image" :alt="row.name" />
                <div>
                  <strong>{{ row.name }}</strong>
                  <small>{{ row.subtitle }}</small>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="分类" width="112">
            <template #default="{ row }"><span class="admin-chip">{{ row.categoryName }}</span></template>
          </el-table-column>
          <el-table-column label="售价" width="102">
            <template #default="{ row }">
              <span class="admin-money">{{ money(row.price) }}</span>
              <span v-if="row.originalPrice" class="admin-sub">原价 {{ money(row.originalPrice) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="库存" width="82">
            <template #default="{ row }">
              <span class="stock-cell" :class="{ low: row.stock <= 8, out: row.stock === 0 }">{{ row.stock }}</span>
            </template>
          </el-table-column>
          <el-table-column label="销量 / 评分" width="112">
            <template #default="{ row }">
              <span class="cell-main">{{ row.sales }} 份</span>
              <span class="admin-sub">{{ row.ratingCount > 0 ? `${Number(row.rating).toFixed(1)} 分 · ${row.ratingCount} 评` : '暂无评分' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="首页推荐" width="92" align="center">
            <template #default="{ row }">
              <el-switch
                :model-value="row.featured"
                :active-value="1"
                :inactive-value="0"
                :disabled="togglingId !== null"
                @change="toggleFeatured(row, $event)"
              />
            </template>
          </el-table-column>
          <el-table-column label="上下架" width="95" align="center">
            <template #default="{ row }">
              <el-switch
                :model-value="row.status"
                :active-value="1"
                :inactive-value="0"
                :disabled="togglingId !== null"
                active-text="上架"
                inactive-text="下架"
                inline-prompt
                style="--el-switch-on-color: #68765d; --el-switch-off-color: #b9aca4"
                @change="toggleStatus(row, $event)"
              />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="76" fixed="right" align="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <div v-if="!loading && total > 0" class="admin-pager">
        <el-pagination
          :current-page="page"
          :page-size="size"
          :total="total"
          layout="total, prev, pager, next"
          background
          @current-change="changePage"
        />
      </div>
    </section>

    <el-dialog
      v-model="dialogOpen"
      :title="dialogMode === 'edit' ? '编辑甜点' : '新增甜点'"
      width="min(770px, 94vw)"
      class="admin-dialog"
      destroy-on-close
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="dialog-form-grid">
          <el-form-item label="甜点名称" prop="name" class="span-2">
            <el-input v-model="form.name" maxlength="60" placeholder="例如：树莓开心果奶油蛋糕" />
          </el-form-item>
          <el-form-item label="英文名">
            <el-input v-model="form.englishName" maxlength="80" placeholder="展示在详情页的英文名" />
          </el-form-item>
          <el-form-item label="分类" prop="categoryId">
            <el-select v-model="form.categoryId" style="width: 100%" placeholder="选择分类">
              <el-option v-for="category in categories" :key="category.id" :label="category.name" :value="category.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="副标题（口味组合）" class="span-2">
            <el-input v-model="form.subtitle" maxlength="120" placeholder="例如：树莓 · 开心果 · 戚风" />
          </el-form-item>
          <el-form-item label="售价（元）" prop="price">
            <el-input-number v-model="form.price" :min="0.01" :max="99999" :precision="2" :step="1" controls-position="right" style="width: 100%" />
          </el-form-item>
          <el-form-item label="原价（元，选填）">
            <el-input-number v-model="form.originalPrice" :min="0.01" :max="99999" :precision="2" :step="1" controls-position="right" placeholder="不填则不显示划线价" style="width: 100%" />
          </el-form-item>
          <el-form-item label="库存（份）" prop="stock">
            <el-input-number v-model="form.stock" :min="0" :max="9999" :step="1" controls-position="right" style="width: 100%" />
          </el-form-item>
          <el-form-item label="排序（越小越靠前）">
            <el-input-number v-model="form.sortOrder" :min="0" :max="999" :step="1" controls-position="right" style="width: 100%" />
          </el-form-item>
          <el-form-item label="甜点图片" prop="image" class="span-2">
            <div class="image-picker">
              <button
                v-for="image in imageLibrary"
                :key="image.path"
                type="button"
                class="image-choice"
                :class="{ active: form.image === image.path }"
                :title="image.name"
                :aria-label="image.name"
                @click="form.image = image.path"
              >
                <img :src="image.path" :alt="image.name" />
              </button>
            </div>
          </el-form-item>
          <el-form-item label="风味标签（用逗号分隔）" class="span-2">
            <el-input v-model="form.tags" maxlength="120" placeholder="例如：人气 TOP1,低糖可选" />
          </el-form-item>
          <el-form-item label="过敏原提示">
            <el-input v-model="form.allergens" maxlength="200" placeholder="例如：小麦、鸡蛋、乳制品" />
          </el-form-item>
          <el-form-item label="赏味期">
            <el-input v-model="form.shelfLife" maxlength="80" placeholder="例如：冷藏 2 天" />
          </el-form-item>
          <el-form-item label="储存方式" class="span-2">
            <el-input v-model="form.storage" maxlength="80" placeholder="例如：冷藏 0–4℃，收到后请尽快享用" />
          </el-form-item>
          <el-form-item label="甜点描述" class="span-2">
            <el-input v-model="form.description" type="textarea" :rows="3" maxlength="1500" show-word-limit placeholder="写下这款甜点的风味、口感与适合的享用时刻" />
          </el-form-item>
          <el-form-item label="上架状态">
            <div class="switch-line"><el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="上架销售" inactive-text="暂不上架" /></div>
          </el-form-item>
          <el-form-item label="首页推荐">
            <div class="switch-line"><el-switch v-model="form.featured" :active-value="1" :inactive-value="0" active-text="设为今日甜选" inactive-text="不推荐" /></div>
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="dialogOpen = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="save">{{ dialogMode === 'edit' ? '保存修改' : '保存并上架' }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.dish-cell { display: flex; align-items: center; gap: 10px; min-width: 0; }
.dish-cell img { width: 47px; height: 47px; flex-shrink: 0; border-radius: 11px; object-fit: cover; background: var(--surface-warm); }
.dish-cell div { min-width: 0; }
.dish-cell strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); font-family: var(--font-serif); font-size: 16px; font-weight: 600; line-height: 1.45; }
.dish-cell small { display: block; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-soft); font-size: 10px; }
.stock-cell { display: inline-grid; place-items: center; min-width: 34px; height: 26px; padding: 0 7px; border-radius: 8px; background: var(--sage-soft); color: #506149; font-family: var(--font-latin); font-size: 12px; font-weight: 700; }
.stock-cell.low { background: var(--amber-soft); color: #8b5f28; }
.stock-cell.out { background: #f7e3e5; color: #a1374b; }
.cell-main { display: block; color: var(--ink); font-family: var(--font-latin); font-size: 12px; font-weight: 700; }
.dessert-loading { display: flex; flex-direction: column; }
.dessert-row-skeleton { height: 67px; border-radius: 0; border-bottom: 1px solid var(--line); }
.dessert-row-skeleton:last-child { border-bottom: 0; }
.dialog-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 17px; }
.dialog-form-grid .span-2 { grid-column: 1 / -1; }
.dialog-form-grid :deep(.el-form-item) { margin-bottom: 15px; }
.image-picker { display: grid; grid-template-columns: repeat(8, 1fr); gap: 7px; width: 100%; }
.image-choice { padding: 0; border: 2px solid transparent; border-radius: 10px; overflow: hidden; background: var(--surface-warm); aspect-ratio: 1; opacity: 0.74; transition: opacity 0.2s ease, border-color 0.2s ease, transform 0.2s ease; }
.image-choice:hover { opacity: 1; transform: translateY(-2px); }
.image-choice.active { border-color: var(--wine); opacity: 1; box-shadow: 0 0 0 2px rgba(124, 45, 62, 0.1); }
.image-choice img { width: 100%; height: 100%; object-fit: cover; display: block; }
.switch-line { display: flex; align-items: center; height: 32px; }
.dialog-footer { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 680px) {
  .dialog-form-grid { grid-template-columns: 1fr; }
  .dialog-form-grid .span-2 { grid-column: auto; }
  .image-picker { grid-template-columns: repeat(5, 1fr); }
  .admin-actions { width: 100%; }
}
</style>
