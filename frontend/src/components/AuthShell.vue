<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import BrandMark from './BrandMark.vue'
</script>

<template>
  <div class="auth-shell">
    <aside class="auth-visual">
      <img src="/images/story.jpg" alt="甜序的提拉米苏与午后时光" />
      <div class="auth-overlay"></div>
      <div class="auth-ring ring-a"></div>
      <div class="auth-ring ring-b"></div>
      <router-link to="/" class="auth-brand"><BrandMark light /></router-link>
      <div class="auth-quote">
        <span class="auth-quote-en">A LITTLE SWEETER, EVERY DAY.</span>
        <h2>把日子，<br />过甜一点。</h2>
        <p>一间认真做甜点的小店。每日现做，当季鲜果，<br />和刚刚好的甜度。</p>
        <div class="auth-quote-tags"><span>每日手作</span><i></i><span>到店预约</span><i></i><span>杭州三店</span></div>
      </div>
      <span class="auth-vertical">SWEETORY · HANGZHOU</span>
    </aside>
    <main class="auth-panel">
      <div class="auth-mobile-top">
        <router-link to="/"><BrandMark /></router-link>
        <router-link to="/" class="auth-mobile-back">返回首页 <ArrowLeft :size="14" /></router-link>
      </div>
      <router-link to="/" class="auth-back"><ArrowLeft :size="15" /> 返回首页</router-link>
      <div class="auth-content">
        <slot />
      </div>
      <p class="auth-copyright">© 2026 甜序 Sweetory · 本站为演示项目，支付为模拟流程</p>
    </main>
  </div>
</template>

<style scoped>
.auth-shell { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); min-height: 100vh; background: var(--surface); }
.auth-visual { position: relative; margin: 16px 0 16px 16px; min-height: calc(100vh - 32px); border-radius: 28px; overflow: hidden; background: #352321; color: #fff6e9; isolation: isolate; }
.auth-visual > img { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; }
.auth-overlay { position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(25, 15, 14, 0.54) 0%, rgba(25, 15, 14, 0.12) 35%, rgba(25, 15, 14, 0.82) 100%), linear-gradient(90deg, rgba(32, 19, 18, 0.38), transparent 70%); }
.auth-brand { position: absolute; top: 35px; left: 36px; }
.auth-quote { position: absolute; left: clamp(28px, 4vw, 55px); right: 30px; bottom: clamp(35px, 6vh, 65px); }
.auth-quote-en { color: #deb780; font-family: var(--font-latin); font-size: 10px; font-weight: 700; letter-spacing: 0.2em; }
.auth-quote h2 { margin-top: 15px; color: #fff7ea; font-family: var(--font-serif); font-size: clamp(43px, 4.6vw, 66px); font-weight: 500; line-height: 1.3; letter-spacing: 0.02em; text-shadow: 0 5px 25px rgba(0, 0, 0, 0.25); }
.auth-quote p { margin-top: 18px; color: rgba(255, 246, 233, 0.7); font-size: 13px; line-height: 2; }
.auth-quote-tags { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 24px; color: #debf90; font-size: 11px; letter-spacing: 0.08em; }
.auth-quote-tags i { width: 3px; height: 3px; border-radius: 50%; background: rgba(255, 246, 233, 0.35); }
.auth-ring { position: absolute; border-radius: 50%; border: 1px solid rgba(255, 246, 233, 0.16); pointer-events: none; }
.ring-a { width: 390px; height: 390px; top: -180px; right: -170px; box-shadow: 0 0 0 42px rgba(255, 246, 233, 0.035), 0 0 0 84px rgba(255, 246, 233, 0.02); }
.ring-b { width: 240px; height: 240px; bottom: -165px; right: -80px; }
.auth-vertical { position: absolute; right: 20px; top: 42%; writing-mode: vertical-rl; color: rgba(255, 246, 233, 0.44); font-family: var(--font-latin); font-size: 9px; letter-spacing: 0.28em; }
.auth-panel { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 78px 40px 46px; min-width: 0; }
.auth-back { position: absolute; left: clamp(25px, 5vw, 60px); top: 32px; display: inline-flex; align-items: center; gap: 5px; color: var(--ink-soft); font-size: 12px; transition: color 0.2s ease; }
.auth-back:hover { color: var(--wine); }
.auth-content { width: 100%; max-width: 405px; margin: auto 0; }
.auth-copyright { margin-top: auto; padding-top: 36px; color: var(--ink-mute); font-size: 10px; text-align: center; }
.auth-mobile-top { display: none; }
@media (max-width: 900px) {
  .auth-shell { display: block; background: var(--bg); }
  .auth-visual { display: none; }
  .auth-panel { display: block; padding: 24px 20px 30px; min-height: 100vh; }
  .auth-back { display: none; }
  .auth-mobile-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 36px; }
  .auth-mobile-back { display: inline-flex; align-items: center; gap: 3px; color: var(--ink-soft); font-size: 12px; }
  .auth-content { max-width: 430px; margin: 0 auto; }
  .auth-copyright { margin-top: 38px; }
}
</style>
