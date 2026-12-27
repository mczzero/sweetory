<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import type { Address } from '@/types'
import { createAddress, updateAddress } from '@/api'
import { errorMessage } from '@/utils/format'

const props = defineProps<{ modelValue: boolean; address?: Address | null }>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved', value: Address): void
}>()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const form = reactive({
  contactName: '',
  phone: '',
  region: '',
  detail: '',
  tag: '家',
  isDefault: false,
})

const rules: FormRules = {
  contactName: [
    { required: true, message: '请输入收货人姓名', trigger: 'blur' },
    { min: 2, max: 20, message: '收货人姓名需为 2-20 个字符', trigger: 'blur' },
  ],
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的 11 位手机号', trigger: 'blur' },
  ],
  region: [
    { required: true, message: '请输入省市区', trigger: 'blur' },
    { max: 80, message: '所在区域最多 80 个字符', trigger: 'blur' },
  ],
  detail: [
    { required: true, message: '请输入街道、门牌号等详细地址', trigger: 'blur' },
    { min: 4, max: 160, message: '详细地址需为 4-160 个字符', trigger: 'blur' },
  ],
}

const tagOptions = ['家', '公司', '学校', '其他']

function resetForm() {
  const current = props.address
  form.contactName = current?.contactName || ''
  form.phone = current?.phone || ''
  form.region = current?.region || '浙江省杭州市'
  form.detail = current?.detail || ''
  form.tag = current?.tag || '家'
  form.isDefault = current?.isDefault === 1
  nextTick(() => formRef.value?.clearValidate())
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) resetForm()
  },
)

async function submit() {
  if (submitting.value) return
  try {
    await formRef.value?.validate()
  } catch {
    return
  }
  submitting.value = true
  try {
    const payload = {
      contactName: form.contactName.trim(),
      phone: form.phone.trim(),
      region: form.region.trim(),
      detail: form.detail.trim(),
      tag: form.tag.trim() || '家',
      isDefault: form.isDefault ? 1 : 0,
    }
    const saved = props.address ? await updateAddress(props.address.id, payload) : await createAddress(payload)
    ElMessage.success(props.address ? '收货地址已更新' : '收货地址已保存')
    emit('saved', saved)
    emit('update:modelValue', false)
  } catch (error) {
    ElMessage.error(errorMessage(error))
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="address ? '编辑收货地址' : '新增收货地址'"
    width="min(560px, 92vw)"
    append-to-body
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="address-form">
      <div class="form-grid">
        <el-form-item label="收货人" prop="contactName">
          <el-input v-model="form.contactName" maxlength="20" placeholder="怎么称呼你" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model="form.phone" maxlength="11" placeholder="用于配送联系" />
        </el-form-item>
        <el-form-item label="所在区域" prop="region" class="full-span">
          <el-input v-model="form.region" maxlength="80" placeholder="例如：浙江省杭州市西湖区" />
        </el-form-item>
        <el-form-item label="详细地址" prop="detail" class="full-span">
          <el-input
            v-model="form.detail"
            type="textarea"
            :rows="2"
            maxlength="160"
            show-word-limit
            placeholder="街道、小区、楼栋和门牌号"
          />
        </el-form-item>
        <el-form-item label="地址标签" class="full-span">
          <div class="tag-picker">
            <button
              v-for="tag in tagOptions"
              :key="tag"
              type="button"
              class="tag-choice"
              :class="{ active: form.tag === tag }"
              @click="form.tag = tag"
            >
              {{ tag }}
            </button>
          </div>
        </el-form-item>
        <el-form-item class="full-span default-row">
          <el-checkbox v-model="form.isDefault">设为默认收货地址</el-checkbox>
        </el-form-item>
      </div>
    </el-form>
    <template #footer>
      <div class="dialog-actions">
        <el-button @click="emit('update:modelValue', false)">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存地址</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.address-form :deep(.el-form-item__label) {
  padding-bottom: 6px;
  color: var(--ink-soft);
  font-size: 13px;
  font-weight: 600;
}
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
.form-grid .full-span { grid-column: 1 / -1; }
.tag-picker { display: flex; flex-wrap: wrap; gap: 9px; }
.tag-choice {
  padding: 6px 18px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink-soft);
  font-size: 13px;
  transition: all 0.2s ease;
}
.tag-choice:hover { border-color: var(--wine); color: var(--wine); }
.tag-choice.active { background: var(--wine-soft); border-color: var(--wine); color: var(--wine); font-weight: 600; }
.default-row { margin-bottom: 0; }
.dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 560px) {
  .form-grid { grid-template-columns: 1fr; }
}
</style>
