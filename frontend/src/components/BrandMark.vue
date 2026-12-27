<script setup lang="ts">
defineProps<{ light?: boolean; compact?: boolean }>()
</script>

<template>
  <div class="brand" :class="{ light, compact }" aria-label="甜序 Sweetory">
    <span class="brand-seal">
      <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
        <circle cx="20" cy="20" r="19" fill="currentColor" opacity=".08" />
        <path
          d="M10.5 28h19M13 24c0-6.4 3.2-10.8 7-10.8s7 4.4 7 10.8M20 13.2V8.8M20 11c-3 0-5-1.8-5.2-4.3 3.1 0 5 1.9 5.2 4.3Zm0 0c3 0 5-1.8 5.2-4.3-3.1 0-5 1.9-5.2 4.3Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="20" cy="19" r="1.6" fill="currentColor" />
      </svg>
    </span>
    <span class="brand-copy">
      <strong>甜序</strong>
      <small>SWEETORY</small>
    </span>
  </div>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--wine);
  line-height: 1;
}
.brand-seal {
  display: inline-flex;
  color: var(--wine);
}
.brand-copy {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.brand-copy strong {
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 25px;
  font-weight: 700;
  letter-spacing: 0.13em;
}
.brand-copy small {
  color: var(--ink-soft);
  font-family: var(--font-latin);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.29em;
}
.brand.light .brand-copy strong,
.brand.light .brand-seal {
  color: #fff7ea;
}
.brand.light .brand-copy small { color: rgba(255, 247, 234, 0.58); }
.brand.compact .brand-copy strong { font-size: 22px; }
.brand.compact svg { width: 34px; height: 34px; }
</style>
