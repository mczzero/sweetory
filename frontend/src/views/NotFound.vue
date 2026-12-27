<script setup lang="ts">
import { ArrowLeft, ArrowRight } from 'lucide-vue-next'
import BrandMark from '@/components/BrandMark.vue'
</script>

<template>
  <div class="notfound-page">
    <div class="notfound-deco deco-a"></div>
    <div class="notfound-deco deco-b"></div>
    <router-link to="/" class="notfound-brand"><BrandMark /></router-link>
    <div class="notfound-content">
      <span class="notfound-en">A LITTLE LOST · 404</span>
      <div class="notfound-number">404</div>
      <h1>这一份甜，<br />好像走丢了。</h1>
      <p>你访问的页面不存在，或者已经被收进了别的甜品盒里。<br />不如回到菜单，看看今天有什么新鲜出炉的甜。</p>
      <div class="notfound-actions">
        <router-link to="/" class="btn btn-primary btn-lg"><ArrowLeft :size="16" /> 回到首页</router-link>
        <router-link to="/menu" class="btn btn-outline btn-lg">去逛甜点菜单 <ArrowRight :size="16" /></router-link>
      </div>
    </div>
    <p class="notfound-foot">甜序 Sweetory · 把日子，过甜一点。</p>
  </div>
</template>

<style scoped>
.notfound-page { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 100px 24px 55px; overflow: hidden; text-align: center; }
.notfound-brand { position: absolute; top: 28px; left: clamp(24px, 5vw, 60px); }
.notfound-deco { position: absolute; border-radius: 50%; pointer-events: none; z-index: -1; }
.deco-a { width: 550px; height: 550px; top: -240px; right: -120px; background: radial-gradient(circle, rgba(255, 252, 246, 0.95), rgba(228, 199, 187, 0.27) 55%, transparent 72%); }
.deco-b { width: 320px; height: 320px; bottom: -170px; left: -110px; border: 1px solid rgba(124, 45, 62, 0.1); box-shadow: 0 0 0 44px rgba(124, 45, 62, 0.025); }
.notfound-content { display: flex; flex-direction: column; align-items: center; }
.notfound-en { color: var(--wine); font-family: var(--font-latin); font-size: 11px; font-weight: 700; letter-spacing: 0.2em; }
.notfound-number { margin-top: 3px; color: rgba(124, 45, 62, 0.12); font-family: var(--font-latin); font-size: clamp(130px, 22vw, 270px); font-weight: 700; line-height: 1; letter-spacing: -0.07em; }
.notfound-content h1 { margin-top: -14px; font-family: var(--font-serif); font-size: clamp(34px, 4.6vw, 53px); font-weight: 600; line-height: 1.36; letter-spacing: -0.02em; }
.notfound-content p { margin-top: 17px; color: var(--ink-soft); font-size: 14px; line-height: 1.95; }
.notfound-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 29px; }
.notfound-foot { position: absolute; left: 20px; right: 20px; bottom: 24px; color: var(--ink-mute); font-size: 11px; letter-spacing: 0.04em; }
@media (max-width: 520px) {
  .notfound-content h1 { margin-top: -7px; font-size: 34px; }
  .notfound-content p { font-size: 13px; }
  .notfound-content p br { display: none; }
  .notfound-actions .btn { min-height: 46px; font-size: 13px; padding: 0 19px; }
}
</style>
