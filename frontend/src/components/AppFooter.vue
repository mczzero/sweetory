<script setup lang="ts">
import { ArrowUpRight, MapPin } from 'lucide-vue-next'
import BrandMark from './BrandMark.vue'

const stores = [
  { name: '云栖店', address: '西湖区云栖路 18 号 · 栖云里 1F', hours: '10:00 – 21:00' },
  { name: '运河店', address: '拱墅区小河直街 26 号', hours: '10:30 – 21:30' },
  { name: '滨江店', address: '滨江区闻涛路 898 号 · 星光里 2F', hours: '10:00 – 22:00' },
]
</script>

<template>
  <footer class="site-footer">
    <div class="container">
      <div class="footer-main">
        <div class="footer-brand">
          <BrandMark light />
          <p class="footer-slogan">把日子，过甜一点。</p>
          <p class="footer-intro">
            一间认真做甜点的小店。<br />
            每日现做，当季鲜果，刚刚好的甜度。
          </p>
          <div class="footer-tags">
            <span>每日手作</span><i></i><span>到店预约</span><i></i><span>同城配送</span>
          </div>
        </div>

        <div class="footer-col">
          <h4>逛逛甜序</h4>
          <router-link to="/menu" class="footer-link">甜点菜单 <ArrowUpRight :size="13" /></router-link>
          <router-link to="/booking" class="footer-link">预约到店 <ArrowUpRight :size="13" /></router-link>
          <router-link to="/cart" class="footer-link">我的购物袋 <ArrowUpRight :size="13" /></router-link>
          <router-link to="/orders" class="footer-link">我的预约 <ArrowUpRight :size="13" /></router-link>
        </div>

        <div class="footer-col footer-stores">
          <h4>来店里坐坐</h4>
          <div v-for="store in stores" :key="store.name" class="footer-store">
            <MapPin :size="14" :stroke-width="1.6" />
            <div>
              <strong>{{ store.name }} <span>{{ store.hours }}</span></strong>
              <p>{{ store.address }}</p>
            </div>
          </div>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© 2026 甜序 Sweetory · 手作甜点预约平台</span>
        <span>本站为演示项目，支付为模拟流程，不会产生真实扣款</span>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  position: relative;
  overflow: hidden;
  padding: 70px 0 26px;
  background: #241817;
  color: rgba(255, 244, 229, 0.74);
}
.site-footer::before {
  content: "";
  position: absolute;
  top: -160px;
  right: -100px;
  width: 430px;
  height: 430px;
  border: 1px solid rgba(255, 244, 229, 0.08);
  border-radius: 50%;
  box-shadow: 0 0 0 52px rgba(255, 244, 229, 0.025), 0 0 0 104px rgba(255, 244, 229, 0.018);
  pointer-events: none;
}
.footer-main {
  position: relative;
  display: grid;
  grid-template-columns: 1.15fr 0.7fr 1.15fr;
  gap: clamp(36px, 6vw, 90px);
  padding-bottom: 48px;
}
.footer-slogan {
  margin-top: 24px;
  font-family: var(--font-serif);
  font-size: 27px;
  font-weight: 500;
  color: #fff7ea;
  letter-spacing: 0.04em;
}
.footer-intro { margin-top: 12px; font-size: 13px; line-height: 1.9; color: rgba(255, 244, 229, 0.56); }
.footer-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 24px;
  color: var(--gold);
  font-size: 11px;
  letter-spacing: 0.08em;
}
.footer-tags i { width: 3px; height: 3px; border-radius: 50%; background: rgba(255, 244, 229, 0.28); }
.footer-col h4 {
  margin-bottom: 20px;
  color: #fff7ea;
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.06em;
}
.footer-link {
  display: flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  margin-bottom: 11px;
  color: rgba(255, 244, 229, 0.62);
  font-size: 13px;
  transition: color 0.2s ease, transform 0.2s ease;
}
.footer-link:hover { color: #fff7ea; transform: translateX(3px); }
.footer-store {
  display: flex;
  gap: 10px;
  margin-bottom: 17px;
  color: rgba(255, 244, 229, 0.6);
  font-size: 12px;
}
.footer-store svg { flex-shrink: 0; margin-top: 4px; color: var(--gold); }
.footer-store strong { display: block; color: rgba(255, 244, 229, 0.92); font-size: 13px; font-weight: 600; }
.footer-store strong span { margin-left: 8px; color: rgba(255, 244, 229, 0.42); font-family: var(--font-latin); font-size: 11px; font-weight: 400; }
.footer-store p { margin-top: 2px; }
.footer-bottom {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding-top: 22px;
  border-top: 1px solid rgba(255, 244, 229, 0.1);
  color: rgba(255, 244, 229, 0.36);
  font-size: 11px;
}
@media (max-width: 900px) {
  .site-footer { padding: 50px 0 104px; }
  .footer-main { grid-template-columns: 1fr 1fr; gap: 32px; }
  .footer-brand { grid-column: 1 / -1; }
  .footer-stores { grid-column: 1 / -1; }
}
@media (max-width: 520px) {
  .footer-main { grid-template-columns: 1fr; }
  .footer-stores { grid-column: auto; }
  .footer-bottom { flex-direction: column; }
}
</style>
