<script setup lang="ts">
import { computed, type Component } from 'vue'
import { PackageOpen } from 'lucide-vue-next'

const props = defineProps<{ title: string; desc?: string; icon?: Component }>()
const iconComp = computed(() => props.icon || PackageOpen)
</script>

<template>
  <div class="empty-box">
    <div class="empty-icon">
      <component :is="iconComp" :size="36" :stroke-width="1.45" />
    </div>
    <h3>{{ title }}</h3>
    <p v-if="desc">{{ desc }}</p>
    <slot name="action" />
  </div>
</template>
