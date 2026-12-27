<script setup lang="ts">
import { CornerDownRight, Quote } from 'lucide-vue-next'
import type { ReviewView } from '@/types'
import { formatDate, tagsOf } from '@/utils/format'
import Stars from './Stars.vue'

defineProps<{ review: ReviewView; compact?: boolean }>()
</script>

<template>
  <article class="review-card" :class="{ compact }">
    <Quote :size="26" :stroke-width="1.3" class="quote-mark" aria-hidden="true" />
    <div class="review-top">
      <Stars :rating="review.rating" :size="14" />
      <span class="review-date">{{ formatDate(review.createdAt) }}</span>
    </div>
    <p class="review-content">{{ review.content }}</p>
    <div v-if="review.tags" class="review-tags">
      <span v-for="tag in tagsOf(review.tags).slice(0, 3)" :key="tag" class="pill">{{ tag }}</span>
    </div>
    <div class="review-meta">
      <span class="review-user">{{ review.userName }}</span>
      <span v-if="review.productSummary" class="review-product">· {{ review.productSummary }}</span>
    </div>
    <div v-if="review.reply" class="review-reply">
      <CornerDownRight :size="15" />
      <div>
        <strong>甜序回复</strong>
        <p>{{ review.reply }}</p>
      </div>
    </div>
  </article>
</template>

<style scoped>
.review-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 28px;
  border-radius: 22px;
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-soft);
  overflow: hidden;
}
.quote-mark {
  position: absolute;
  top: 22px;
  right: 24px;
  color: var(--gold);
  opacity: 0.35;
}
.review-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-right: 34px;
}
.review-date { color: var(--ink-mute); font-size: 12px; }
.review-content {
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 17px;
  line-height: 1.85;
  letter-spacing: 0.01em;
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.review-tags { display: flex; flex-wrap: wrap; gap: 7px; }
.review-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  color: var(--ink-soft);
  font-size: 12px;
  margin-top: auto;
  padding-top: 4px;
}
.review-user { font-weight: 700; color: var(--ink); }
.review-product { color: var(--ink-mute); }
.review-reply {
  display: flex;
  gap: 9px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--surface-soft);
  color: var(--ink-soft);
  font-size: 13px;
}
.review-reply svg { flex-shrink: 0; margin-top: 4px; color: var(--gold); }
.review-reply strong { font-size: 12px; color: var(--wine); }
.review-reply p { margin-top: 2px; line-height: 1.7; }
.review-card.compact { padding: 22px; gap: 10px; }
.review-card.compact .review-content { font-size: 15px; -webkit-line-clamp: 4; }
</style>
