<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    modelValue: number
    min?: number
    max?: number
    disabled?: boolean
    small?: boolean
  }>(),
  { min: 1, max: 99, disabled: false, small: false },
)
const emit = defineEmits<{ (e: 'update:modelValue', value: number): void; (e: 'change', value: number): void }>()

function change(next: number) {
  const value = Math.min(props.max, Math.max(props.min, next))
  if (value === props.modelValue) return
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<template>
  <div class="stepper" :class="{ small, disabled }">
    <button type="button" aria-label="减少数量" :disabled="disabled || modelValue <= min" @click="change(modelValue - 1)">
      <Minus :size="small ? 13 : 15" :stroke-width="2" />
    </button>
    <span class="stepper-value" aria-live="polite">{{ modelValue }}</span>
    <button type="button" aria-label="增加数量" :disabled="disabled || modelValue >= max" @click="change(modelValue + 1)">
      <Plus :size="small ? 13 : 15" :stroke-width="2" />
    </button>
  </div>
</template>

<style scoped>
.stepper {
  display: inline-flex;
  align-items: center;
  height: 42px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface);
  overflow: hidden;
}
.stepper button {
  display: grid;
  place-items: center;
  width: 40px;
  height: 100%;
  color: var(--ink-soft);
  transition: background 0.2s ease, color 0.2s ease;
}
.stepper button:hover:not(:disabled) { background: var(--surface-warm); color: var(--wine); }
.stepper button:disabled { opacity: 0.3; }
.stepper-value {
  min-width: 32px;
  text-align: center;
  font-family: var(--font-latin);
  font-size: 16px;
  font-weight: 700;
}
.stepper.small { height: 34px; }
.stepper.small button { width: 32px; }
.stepper.small .stepper-value { min-width: 26px; font-size: 14px; }
.stepper.disabled { opacity: 0.55; }
</style>
