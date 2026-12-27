<script setup lang="ts">
import { Star } from 'lucide-vue-next'

withDefaults(
  defineProps<{
    rating: number
    size?: number
    showValue?: boolean
    count?: number
  }>(),
  { size: 14, showValue: false },
)
</script>

<template>
  <span class="stars-wrap">
    <span class="stars" :aria-label="`${rating} 星`">
      <Star
        v-for="i in 5"
        :key="i"
        :size="size"
        :stroke-width="1.4"
        :fill="i <= Math.round(rating) ? 'currentColor' : 'none'"
        :class="i <= Math.round(rating) ? '' : 'star-empty'"
      />
    </span>
    <span v-if="showValue" class="stars-value">{{ Number(rating || 0).toFixed(1) }}</span>
    <span v-if="count !== undefined" class="stars-count">（{{ count }} 条评价）</span>
  </span>
</template>

<style scoped>
.stars-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  vertical-align: middle;
}
.stars-value {
  color: var(--ink);
  font-family: var(--font-latin);
  font-size: 14px;
  font-weight: 700;
}
.stars-count {
  color: var(--ink-mute);
  font-size: 12px;
}
</style>
