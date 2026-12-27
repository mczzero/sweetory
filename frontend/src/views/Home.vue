<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  ArrowRight,
  ArrowUpRight,
  CakeSlice,
  CalendarHeart,
  Leaf,
  Wheat,
} from 'lucide-vue-next'
import { getFeaturedReviews, getHome } from '@/api'
import type { HomeData, ReviewView } from '@/types'
import { useBookingStore } from '@/stores/booking'
import { errorMessage, tagsOf } from '@/utils/format'
import DessertCard from '@/components/DessertCard.vue'
import ReviewCard from '@/components/ReviewCard.vue'
import Stars from '@/components/Stars.vue'

const booking = useBookingStore()
const home = ref<HomeData | null>(null)
const reviews = ref<ReviewView[]>([])
const loading = ref(true)
const loadError = ref('')

const categoryImages: Record<number, string> = {
  1: '/images/blackberry-cake.jpg',
  2: '/images/caramel-croissant.jpg',
  3: '/images/orange-mousse.jpg',
  4: '/images/macaron-box.jpg',
  5: '/images/osmanthus-latte.jpg',
}

const promises = [
  { icon: Wheat, title: '每日现做', desc: '当天备料，新鲜出炉' },
  { icon: Leaf, title: '当季鲜果', desc: '跟着时令挑选好味道' },
  { icon: CakeSlice, title: '刚刚好的甜', desc: '奶油轻盈，甜而不腻' },
  { icon: CalendarHeart, title: '按时为你预留', desc: '到店自取、堂食或配送' },
]

const featuredStore = computed(() => booking.stores[0] || null)
const avgRating = computed(() => {
  if (!reviews.value.length) return 0
  return reviews.value.reduce((sum, item) => sum + item.rating, 0) / reviews.value.length
})

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    home.value = await getHome()
  } catch (error) {
    loadError.value = errorMessage(error)
  } finally {
    loading.value = false
  }
  const [storeResult, reviewResult] = await Promise.allSettled([booking.ensureStores(), getFeaturedReviews(3)])
  if (reviewResult.status === 'fulfilled') reviews.value = reviewResult.value
  if (storeResult.status === 'rejected') {
    // 门店信息不可用不影响首页其他区域，预约页会再次请求
    booking.storesLoaded = false
  }
}

onMounted(load)
</script>

<template>
  <div class="home">
    <!-- Hero -->
    <section class="hero">
      <div class="hero-shape shape-one"></div>
      <div class="hero-shape shape-two"></div>
      <div class="container hero-grid">
        <div class="hero-copy fade-up">
          <div class="eyebrow">HANDMADE WITH LOVE · 杭州</div>
          <h1 class="hero-title">
            <span>把今天，</span>
            <em>过甜一点<span class="title-dot">。</span></em>
          </h1>
          <p class="hero-lead">
            每日现做的手作甜点，留一段刚好的时间给你。<br class="desktop-only" />
            选一份喜欢的甜，到店慢慢享用，或按时带走。
          </p>
          <div class="hero-actions">
            <router-link to="/booking" class="btn btn-primary btn-lg">
              预约到店 <ArrowRight :size="17" :stroke-width="1.9" />
            </router-link>
            <router-link to="/menu" class="hero-text-link">
              先逛逛菜单 <span>→</span>
            </router-link>
          </div>
          <div class="hero-trust">
            <div class="trust-avatars" aria-hidden="true">
              <span>林</span><span>苏</span><span>禾</span><span class="more">+</span>
            </div>
            <div class="trust-copy">
              <div class="trust-stars">
                <Stars :rating="reviews.length ? avgRating : 5" :size="13" />
                <span>来自认真吃过的人</span>
              </div>
              <p>真实甜友评价 · 每一份都用心做</p>
            </div>
          </div>
        </div>

        <div class="hero-visual fade-up">
          <span class="hero-side-word">SWEETORY · PATISSERIE</span>
          <div class="hero-frame">
            <div class="hero-img-wrap">
              <img src="/images/hero.jpg" alt="甜序招牌黑莓花园奶油蛋糕" fetchpriority="high" />
            </div>
            <div class="hero-seal">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <defs>
                  <path id="seal-circle" d="M60,60 m-42,0 a42,42 0 1,1 84,0 a42,42 0 1,1 -84,0" />
                </defs>
                <text>
                  <textPath href="#seal-circle" startOffset="0%">FRESH DAILY · MADE BY HAND · </textPath>
                </text>
              </svg>
              <span class="seal-core">甜<br /><small>手作</small></span>
            </div>
            <router-link to="/dessert/101" class="hero-spotlight">
              <span class="spot-eyebrow">本周主理人推荐</span>
              <strong>黑莓花园奶油蛋糕</strong>
              <span class="spot-bottom">
                <small>6 寸 · 约 2–4 人分享</small>
                <span class="spot-arrow"><ArrowUpRight :size="17" /></span>
              </span>
            </router-link>
          </div>
          <span class="hero-note">今日新鲜出炉<br /><small>11:00 起可自提</small></span>
        </div>
      </div>
    </section>

    <!-- Promise strip -->
    <section class="promise-strip">
      <div class="container promise-grid">
        <div v-for="item in promises" :key="item.title" class="promise-item">
          <span class="promise-icon"><component :is="item.icon" :size="23" :stroke-width="1.4" /></span>
          <div>
            <strong>{{ item.title }}</strong>
            <p>{{ item.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Today's picks -->
    <section class="picks-section">
      <div class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">TODAY'S PICKS</div>
            <h2>今日甜选</h2>
            <p class="section-note">让主理人先替你尝一口。新鲜出炉，也适合第一次来的你。</p>
          </div>
          <router-link to="/menu" class="link-more">查看完整菜单 <ArrowRight :size="14" /></router-link>
        </div>
        <div v-if="loadError" class="home-error card">
          <p>{{ loadError }}</p>
          <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
        </div>
        <div v-else-if="loading" class="picks-grid">
          <div v-for="i in 4" :key="i" class="pick-skeleton">
            <div class="skeleton sk-img"></div>
            <div class="skeleton sk-line short"></div>
            <div class="skeleton sk-line"></div>
            <div class="skeleton sk-line tiny"></div>
          </div>
        </div>
        <div v-else-if="home" class="picks-grid">
          <DessertCard v-for="dessert in home.featured.slice(0, 4)" :key="dessert.id" :dessert="dessert" />
        </div>
      </div>
    </section>

    <!-- Categories -->
    <section class="category-band">
      <div class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">BY MOOD</div>
            <h2>按心情，选一份甜</h2>
            <p class="section-note">想庆祝、想放空，或者只是想给寻常的一天加一点糖。</p>
          </div>
          <router-link to="/menu" class="link-more">全部甜点 <ArrowRight :size="14" /></router-link>
        </div>
        <div v-if="home" class="category-rail">
          <router-link
            v-for="(category, index) in home.categories"
            :key="category.id"
            :to="{ path: '/menu', query: { categoryId: String(category.id) } }"
            class="category-tile"
          >
            <img :src="categoryImages[category.id] || '/images/blackberry-cake.jpg'" :alt="category.name" loading="lazy" />
            <div class="category-shade"></div>
            <span class="category-index">0{{ index + 1 }}</span>
            <span class="category-arrow"><ArrowUpRight :size="16" /></span>
            <div class="category-copy">
              <span class="category-en">{{ category.enName }}</span>
              <h3>{{ category.name }}</h3>
              <p>{{ category.intro }}</p>
            </div>
          </router-link>
        </div>
        <div v-else-if="loading" class="category-rail">
          <div v-for="i in 5" :key="i" class="skeleton category-skeleton"></div>
        </div>
      </div>
    </section>

    <!-- Reservation callout -->
    <section class="reserve-section">
      <div class="reserve-orbit orbit-a"></div>
      <div class="reserve-orbit orbit-b"></div>
      <div class="container reserve-grid">
        <div class="reserve-copy">
          <div class="eyebrow light">RESERVE A SWEET MOMENT</div>
          <h2>给今天，<br />留一个靠窗的位置。</h2>
          <p>
            好甜点值得慢慢吃。选一个喜欢的门店与时段，提前告诉我们你想来；
            剩下的，就交给阳光、茶香和刚出炉的甜点。
          </p>
          <div class="reserve-steps">
            <div class="reserve-step"><span>01</span><div><strong>选门店与时段</strong><p>自取、堂食或配送，都可以提前约好</p></div></div>
            <div class="reserve-step"><span>02</span><div><strong>挑一份想吃的甜</strong><p>把今天的心情，装进购物袋</p></div></div>
            <div class="reserve-step"><span>03</span><div><strong>到店，慢慢享用</strong><p>为你预留桌位，也为甜点留好时间</p></div></div>
          </div>
          <div class="reserve-actions">
            <router-link to="/booking" class="btn btn-cream btn-lg">
              预约到店 <ArrowRight :size="17" />
            </router-link>
            <router-link to="/menu" class="reserve-link">先选甜点 <ArrowUpRight :size="15" /></router-link>
          </div>
        </div>
        <div class="reserve-visual">
          <div class="reserve-image">
            <img src="/images/booking.jpg" alt="温暖茶壶与茶杯的下午茶时光" loading="lazy" />
          </div>
          <div class="reserve-store-card">
            <span class="store-card-label">欢迎来坐坐</span>
            <strong>{{ featuredStore?.name || '甜序 · 云栖店' }}</strong>
            <p v-if="featuredStore">{{ featuredStore.address }}</p>
            <p v-else>杭州市西湖区云栖路 18 号 · 栖云里 1F</p>
            <div class="store-card-meta">
              <span>{{ featuredStore?.hours || '10:00 – 21:00' }}</span>
              <span v-for="tag in tagsOf(featuredStore?.tags || '梧桐街角,临窗座位')" :key="tag">{{ tag }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Story -->
    <section id="story" class="story-section">
      <div class="container story-grid">
        <div class="story-visual">
          <div class="story-img-wrap">
            <img src="/images/story.jpg" alt="木桌上的提拉米苏与鲜花" loading="lazy" />
          </div>
          <div class="story-stamp">
            <span>甜序手记</span>
            <strong>慢慢来，<br />比较甜。</strong>
          </div>
        </div>
        <div class="story-copy">
          <div class="eyebrow">OUR LITTLE STORY</div>
          <h2>我们相信，<br />甜点不只是甜。</h2>
          <p class="story-lead">
            它是忙碌间隙里的一次深呼吸，是见面时不用多说的一句“我带了蛋糕”，
            也是一个人认真对待自己的小小证明。
          </p>
          <p class="story-text">
            所以我们在甜序坚持每日现做，挑选当季鲜果，把奶油打得轻一点、糖放得克制一点。
            三家小店，十五款日常甜点，不追求一成不变的完美，只希望每一口都新鲜、真诚。
          </p>
          <div class="story-stats">
            <div><strong>03</strong><span>家城市小店</span></div>
            <div><strong>15</strong><span>款日常甜点</span></div>
            <div><strong>每日</strong><span>新鲜手作</span></div>
          </div>
          <p class="story-sign">—— 甜序主理人 与她的甜点师们</p>
        </div>
      </div>
    </section>

    <!-- Reviews -->
    <section v-if="reviews.length" class="reviews-section">
      <div class="container">
        <div class="section-head">
          <div>
            <div class="eyebrow">FROM OUR TABLE</div>
            <h2>甜友的真心话</h2>
            <p class="section-note">比起夸奖，我们更珍惜这些认真吃完后写下的字句。</p>
          </div>
          <router-link to="/menu" class="link-more">去尝尝同款 <ArrowRight :size="14" /></router-link>
        </div>
        <div class="reviews-grid">
          <ReviewCard v-for="review in reviews.slice(0, 3)" :key="review.id" :review="review" compact />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home { overflow: hidden; }

/* Hero */
.hero {
  position: relative;
  padding: 46px 0 58px;
  overflow: hidden;
}
.hero-shape {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}
.shape-one {
  width: 640px;
  height: 640px;
  top: -270px;
  right: -120px;
  background: radial-gradient(circle, rgba(255, 251, 243, 0.95) 0%, rgba(237, 205, 196, 0.28) 54%, transparent 72%);
}
.shape-two {
  width: 260px;
  height: 260px;
  left: -190px;
  bottom: -80px;
  border: 1px solid rgba(124, 45, 62, 0.1);
  box-shadow: 0 0 0 42px rgba(124, 45, 62, 0.025);
}
.hero-grid {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr);
  align-items: center;
  gap: clamp(32px, 6vw, 96px);
}
.hero-copy { padding: 20px 0 10px; position: relative; z-index: 2; }
.hero-title {
  margin-top: 22px;
  font-family: var(--font-serif);
  font-size: clamp(56px, 7.3vw, 98px);
  font-weight: 600;
  line-height: 1.19;
  letter-spacing: -0.03em;
  color: var(--ink);
}
.hero-title > span, .hero-title > em { display: block; }
.hero-title em {
  font-style: normal;
  color: var(--wine);
  position: relative;
  width: fit-content;
}
.hero-title em::after {
  content: "";
  position: absolute;
  left: 14%;
  right: -8px;
  bottom: 2px;
  height: 14px;
  background: radial-gradient(ellipse at center, rgba(200, 148, 88, 0.35) 0%, transparent 70%);
  z-index: -1;
  border-radius: 50%;
}
.title-dot { color: var(--gold); font-family: var(--font-latin); }
.hero-lead {
  margin-top: 26px;
  color: var(--ink-soft);
  font-size: 16px;
  line-height: 2;
  letter-spacing: 0.015em;
}
.hero-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 24px; margin-top: 34px; }
.hero-text-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
  border-bottom: 1px solid var(--line-strong);
  transition: color 0.2s ease, border-color 0.2s ease, gap 0.2s ease;
}
.hero-text-link span { color: var(--wine); transition: transform 0.2s ease; }
.hero-text-link:hover { color: var(--wine); border-color: var(--wine); }
.hero-text-link:hover span { transform: translateX(4px); }
.hero-trust { display: flex; align-items: center; gap: 14px; margin-top: 38px; }
.trust-avatars { display: flex; padding-left: 8px; }
.trust-avatars span {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  margin-left: -8px;
  border-radius: 50%;
  border: 2px solid var(--bg);
  background: #e7d3c3;
  color: var(--wine-dark);
  font-family: var(--font-serif);
  font-size: 12px;
  font-weight: 600;
}
.trust-avatars span:nth-child(2) { background: #cec4af; }
.trust-avatars span:nth-child(3) { background: #e9c9c5; }
.trust-avatars .more { background: var(--wine); color: #fff6e8; font-family: var(--font-latin); }
.trust-stars { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
.trust-stars > span { color: var(--ink); font-size: 12px; font-weight: 600; }
.trust-copy p { margin-top: 2px; color: var(--ink-mute); font-size: 11px; }

.hero-visual { position: relative; padding: 10px 20px 14px 10px; }
.hero-frame { position: relative; width: 100%; max-width: 480px; margin: 0 auto; }
.hero-frame::before {
  content: "";
  position: absolute;
  inset: 34px -20px -14px 32px;
  border-radius: 48% 48% 28px 28px;
  border: 1px solid rgba(124, 45, 62, 0.17);
  transform: rotate(4deg);
  pointer-events: none;
}
.hero-img-wrap {
  position: relative;
  z-index: 1;
  aspect-ratio: 0.81;
  border-radius: 280px 280px 30px 30px;
  overflow: hidden;
  background: #d8c6b4;
  box-shadow: 0 32px 68px rgba(66, 38, 27, 0.22);
}
.hero-img-wrap::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(42, 27, 26, 0) 62%, rgba(42, 27, 26, 0.32) 100%);
  pointer-events: none;
}
.hero-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
.hero-seal {
  position: absolute;
  top: 42px;
  right: -25px;
  z-index: 3;
  display: grid;
  place-items: center;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  background: rgba(255, 252, 245, 0.95);
  color: var(--wine);
  box-shadow: 0 14px 32px rgba(70, 38, 25, 0.16);
  animation: floatSlow 5s ease-in-out infinite;
}
.hero-seal svg { position: absolute; inset: 7px; width: 98px; height: 98px; animation: spin 28s linear infinite; }
.hero-seal text { fill: currentColor; font-family: var(--font-latin); font-size: 10px; font-weight: 700; letter-spacing: 1.9px; }
.seal-core { position: relative; text-align: center; font-family: var(--font-serif); font-size: 23px; font-weight: 700; line-height: 1.05; }
.seal-core small { font-size: 10px; font-weight: 500; letter-spacing: 0.14em; }
.hero-side-word {
  position: absolute;
  right: -40px;
  top: 42%;
  writing-mode: vertical-rl;
  color: var(--ink-mute);
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.35em;
  opacity: 0.66;
}
.hero-spotlight {
  position: absolute;
  left: -28px;
  bottom: 30px;
  z-index: 4;
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: min(280px, 78%);
  padding: 17px 18px 14px;
  border-radius: 18px;
  background: rgba(255, 252, 245, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 18px 36px rgba(50, 28, 21, 0.18);
  backdrop-filter: blur(10px);
  transition: transform 0.25s ease;
}
.hero-spotlight:hover { transform: translateY(-4px); }
.spot-eyebrow { color: var(--gold); font-size: 10px; font-weight: 700; letter-spacing: 0.12em; }
.hero-spotlight strong { font-family: var(--font-serif); font-size: 20px; font-weight: 600; color: var(--ink); line-height: 1.4; }
.spot-bottom { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 2px; }
.spot-bottom small { color: var(--ink-soft); font-size: 11px; }
.spot-arrow { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--wine); color: #fff8ec; flex-shrink: 0; }
.hero-note {
  position: absolute;
  left: -6px;
  top: 54px;
  z-index: 2;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.7;
  letter-spacing: 0.05em;
}
.hero-note::before { content: ""; display: block; width: 1px; height: 36px; margin: 0 0 8px 10px; background: linear-gradient(var(--gold), transparent); }
.hero-note small { color: var(--ink-mute); font-family: var(--font-sans); font-size: 10px; letter-spacing: 0.04em; }

/* Promise strip */
.promise-strip { border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: rgba(255, 252, 246, 0.38); }
.promise-grid { display: grid; grid-template-columns: repeat(4, 1fr); }
.promise-item { display: flex; align-items: center; gap: 13px; padding: 23px 22px; border-right: 1px solid var(--line); }
.promise-item:first-child { padding-left: 0; }
.promise-item:last-child { border-right: 0; padding-right: 0; }
.promise-icon { display: grid; place-items: center; width: 42px; height: 42px; flex-shrink: 0; border-radius: 50%; background: var(--surface); border: 1px solid var(--line); color: var(--wine); }
.promise-item strong { display: block; font-family: var(--font-serif); font-size: 16px; font-weight: 600; letter-spacing: 0.03em; }
.promise-item p { margin-top: 2px; color: var(--ink-mute); font-size: 11px; }

/* Picks */
.picks-section { padding: 76px 0 80px; }
.picks-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px; }
.pick-skeleton { padding: 0 0 18px; border-radius: 24px; background: var(--surface); border: 1px solid var(--line); overflow: hidden; }
.sk-img { aspect-ratio: 1 / 0.94; border-radius: 0; }
.sk-line { height: 18px; margin: 15px 18px 0; border-radius: 7px; }
.sk-line.short { width: 30%; height: 11px; }
.sk-line.tiny { width: 45%; height: 13px; }
.home-error { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 24px 28px; color: var(--ink-soft); flex-wrap: wrap; }

/* Categories */
.category-band { padding: 74px 0 82px; background: var(--surface-soft); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.category-rail {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(180px, 1fr);
  gap: 16px;
  overflow-x: auto;
  padding: 2px 2px 13px;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
}
.category-tile {
  position: relative;
  display: block;
  height: 356px;
  border-radius: 23px;
  background: #4b3a34;
  overflow: hidden;
  scroll-snap-align: start;
  isolation: isolate;
}
.category-tile img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1); }
.category-tile:hover img { transform: scale(1.07); }
.category-shade { position: absolute; inset: 0; z-index: 1; background: linear-gradient(180deg, rgba(30, 18, 16, 0.04) 25%, rgba(30, 18, 16, 0.83) 100%); }
.category-index { position: absolute; top: 18px; left: 18px; z-index: 2; color: rgba(255, 248, 236, 0.82); font-family: var(--font-latin); font-size: 11px; font-weight: 700; letter-spacing: 0.1em; }
.category-arrow { position: absolute; top: 14px; right: 14px; z-index: 2; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: rgba(255, 250, 240, 0.17); border: 1px solid rgba(255, 250, 240, 0.3); color: #fff8ec; backdrop-filter: blur(4px); transition: background 0.2s ease, color 0.2s ease; }
.category-tile:hover .category-arrow { background: #fff8ec; color: var(--wine); }
.category-copy { position: absolute; left: 20px; right: 18px; bottom: 20px; z-index: 2; color: #fff8ec; }
.category-en { display: block; color: rgba(255, 248, 236, 0.62); font-family: var(--font-latin); font-size: 9px; font-weight: 600; letter-spacing: 0.17em; }
.category-copy h3 { margin-top: 7px; font-family: var(--font-serif); font-size: 25px; font-weight: 600; line-height: 1.35; letter-spacing: 0.02em; }
.category-copy p { margin-top: 8px; color: rgba(255, 248, 236, 0.72); font-size: 11px; line-height: 1.75; max-height: 0; opacity: 0; overflow: hidden; transition: max-height 0.4s ease, opacity 0.3s ease; }
.category-tile:hover .category-copy p { max-height: 70px; opacity: 1; }
.category-skeleton { height: 356px; border-radius: 23px; }

/* Reserve */
.reserve-section { position: relative; padding: 86px 0; background: #321d22; color: rgba(255, 246, 233, 0.78); overflow: hidden; }
.reserve-section::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle at 84% 14%, rgba(174, 85, 88, 0.34), transparent 34%), linear-gradient(112deg, #2a1a1e 10%, #44252c 100%); }
.reserve-orbit { position: absolute; border: 1px solid rgba(255, 242, 221, 0.09); border-radius: 50%; pointer-events: none; }
.orbit-a { width: 520px; height: 520px; right: -170px; top: -190px; }
.orbit-b { width: 320px; height: 320px; right: -60px; bottom: -260px; }
.reserve-grid { position: relative; z-index: 1; display: grid; grid-template-columns: 1.02fr 0.98fr; gap: clamp(38px, 7vw, 100px); align-items: center; }
.eyebrow.light { color: #dcb681; }
.reserve-copy h2 { margin-top: 16px; color: #fff7ea; font-family: var(--font-serif); font-size: clamp(36px, 4.3vw, 56px); font-weight: 500; line-height: 1.36; letter-spacing: 0.01em; }
.reserve-copy > p { margin-top: 22px; max-width: 480px; color: rgba(255, 246, 233, 0.65); font-size: 14px; line-height: 2; }
.reserve-steps { display: flex; flex-direction: column; gap: 17px; margin-top: 31px; }
.reserve-step { display: flex; gap: 15px; align-items: flex-start; }
.reserve-step > span { padding-top: 3px; color: #dcb681; font-family: var(--font-latin); font-size: 12px; font-weight: 700; letter-spacing: 0.04em; }
.reserve-step strong { display: block; color: #fff7ea; font-family: var(--font-serif); font-size: 18px; font-weight: 500; line-height: 1.5; letter-spacing: 0.02em; }
.reserve-step p { margin-top: 2px; color: rgba(255, 246, 233, 0.48); font-size: 12px; }
.reserve-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 22px; margin-top: 34px; }
.reserve-link { display: inline-flex; align-items: center; gap: 5px; color: rgba(255, 246, 233, 0.82); font-size: 13px; padding-bottom: 4px; border-bottom: 1px solid rgba(255, 246, 233, 0.24); transition: color 0.2s ease, border-color 0.2s ease; }
.reserve-link:hover { color: #fff7ea; border-color: #fff7ea; }
.reserve-visual { position: relative; padding: 15px 10px 20px 20px; }
.reserve-visual::before { content: ""; position: absolute; inset: 0 0 13px 0; border-radius: 30px; border: 1px solid rgba(255, 244, 225, 0.16); transform: rotate(-3deg); }
.reserve-image { position: relative; border-radius: 26px; overflow: hidden; aspect-ratio: 1.08; box-shadow: 0 25px 50px rgba(0, 0, 0, 0.26); }
.reserve-image img { width: 100%; height: 100%; object-fit: cover; }
.reserve-store-card { position: absolute; right: -14px; bottom: 4px; width: min(290px, 74%); padding: 19px 20px 17px; border-radius: 18px; background: #fffaf1; color: var(--ink); box-shadow: 0 18px 36px rgba(0, 0, 0, 0.24); }
.store-card-label { display: block; color: var(--gold); font-size: 10px; font-weight: 700; letter-spacing: 0.13em; }
.reserve-store-card strong { display: block; margin-top: 5px; font-family: var(--font-serif); font-size: 21px; font-weight: 600; }
.reserve-store-card p { margin-top: 4px; color: var(--ink-soft); font-size: 11px; line-height: 1.7; }
.store-card-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.store-card-meta span { padding: 3px 8px; border-radius: 999px; background: var(--surface-warm); color: var(--ink-soft); font-size: 10px; }

/* Story */
.story-section { padding: 92px 0 88px; }
.story-grid { display: grid; grid-template-columns: 0.94fr 1.06fr; align-items: center; gap: clamp(42px, 8vw, 112px); }
.story-visual { position: relative; padding: 12px 0 20px 16px; max-width: 500px; }
.story-visual::before { content: ""; position: absolute; left: 0; top: 0; width: 74%; height: 74%; border-radius: 26px; border: 1px solid rgba(124, 45, 62, 0.22); }
.story-img-wrap { position: relative; aspect-ratio: 0.88; border-radius: 26px 26px 120px 26px; overflow: hidden; background: var(--surface-warm); box-shadow: var(--shadow); }
.story-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
.story-stamp { position: absolute; right: -26px; top: 48px; display: flex; flex-direction: column; gap: 6px; padding: 18px 19px 17px; border-radius: 16px; background: var(--wine); color: #fff6e8; box-shadow: 0 15px 30px rgba(84, 27, 40, 0.25); transform: rotate(4deg); }
.story-stamp span { color: rgba(255, 246, 232, 0.63); font-size: 10px; letter-spacing: 0.14em; }
.story-stamp strong { font-family: var(--font-serif); font-size: 20px; font-weight: 500; line-height: 1.55; }
.story-copy h2 { margin-top: 16px; font-family: var(--font-serif); font-size: clamp(34px, 4vw, 50px); font-weight: 600; line-height: 1.38; letter-spacing: -0.015em; }
.story-lead { margin-top: 24px; color: var(--ink); font-family: var(--font-serif); font-size: 18px; line-height: 1.95; }
.story-text { margin-top: 15px; color: var(--ink-soft); font-size: 14px; line-height: 2.05; }
.story-stats { display: flex; gap: clamp(22px, 4vw, 48px); margin-top: 30px; padding: 24px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.story-stats div { display: flex; flex-direction: column; gap: 3px; }
.story-stats strong { color: var(--wine); font-family: var(--font-latin); font-size: 33px; font-weight: 600; line-height: 1.2; }
.story-stats div:last-child strong { font-family: var(--font-serif); font-size: 26px; }
.story-stats span { color: var(--ink-soft); font-size: 11px; }
.story-sign { margin-top: 18px; color: var(--ink-mute); font-family: var(--font-serif); font-size: 13px; letter-spacing: 0.04em; }

/* Reviews */
.reviews-section { padding: 76px 0 86px; background: var(--surface-soft); border-top: 1px solid var(--line); }
.reviews-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }

@media (max-width: 1080px) {
  .hero-grid { gap: 34px; }
  .hero-seal { right: -6px; width: 94px; height: 94px; }
  .hero-seal svg { inset: 5px; width: 84px; height: 84px; }
  .seal-core { font-size: 20px; }
  .hero-spotlight { left: -8px; }
  .hero-side-word { display: none; }
  .hero-note { display: none; }
  .picks-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  .promise-item { padding: 20px 13px; gap: 9px; }
  .promise-icon { width: 36px; height: 36px; }
  .promise-item strong { font-size: 14px; }
  .promise-item p { font-size: 10px; }
}

@media (max-width: 880px) {
  .hero { padding: 30px 0 46px; }
  .hero-grid { grid-template-columns: 1fr; gap: 44px; }
  .hero-copy { padding-bottom: 0; }
  .hero-title { font-size: clamp(54px, 13vw, 88px); margin-top: 16px; }
  .hero-lead { margin-top: 20px; }
  .hero-visual { max-width: 500px; margin: 0 auto; width: 100%; padding: 0 18px 8px 12px; }
  .hero-note { display: block; left: 0; top: 22px; }
  .hero-side-word { display: block; right: -20px; }
  .hero-seal { right: -2px; top: 34px; }
  .hero-spotlight { left: -4px; bottom: 20px; }
  .promise-grid { grid-template-columns: repeat(2, 1fr); }
  .promise-item:nth-child(2) { border-right: 0; }
  .promise-item:nth-child(1), .promise-item:nth-child(2) { border-bottom: 1px solid var(--line); }
  .promise-item:nth-child(3) { padding-left: 0; }
  .reserve-grid, .story-grid { grid-template-columns: 1fr; }
  .reserve-visual { max-width: 520px; width: 100%; margin: 12px auto 0; }
  .reserve-store-card { right: 4px; }
  .story-visual { max-width: 480px; margin: 0 auto; width: 100%; order: 2; }
  .story-copy { order: 1; }
  .reviews-grid { grid-template-columns: 1fr; }
  .reviews-grid :deep(.review-card:nth-child(3)) { display: none; }
}

@media (max-width: 640px) {
  .desktop-only { display: none; }
  .hero { padding-top: 24px; }
  .hero-title { font-size: clamp(48px, 15.2vw, 70px); line-height: 1.2; }
  .hero-lead { font-size: 14px; line-height: 1.95; }
  .hero-actions { gap: 17px; margin-top: 26px; }
  .hero-actions .btn { min-height: 48px; padding: 0 22px; }
  .hero-text-link { font-size: 13px; }
  .hero-trust { margin-top: 28px; }
  .hero-visual { margin-top: 4px; padding: 0 8px 8px 6px; }
  .hero-seal { width: 86px; height: 86px; top: 22px; right: -2px; }
  .hero-seal svg { inset: 5px; width: 76px; height: 76px; }
  .hero-seal text { font-size: 11px; letter-spacing: 1.7px; }
  .seal-core { font-size: 18px; }
  .hero-spotlight { left: 4px; bottom: 12px; width: 220px; padding: 13px 14px 11px; border-radius: 15px; }
  .hero-spotlight strong { font-size: 17px; }
  .hero-note { display: none; }
  .hero-side-word { display: none; }
  .promise-item { padding: 16px 7px; gap: 8px; }
  .promise-item:nth-child(3) { padding-left: 7px; }
  .promise-icon { width: 32px; height: 32px; }
  .promise-icon :deep(svg) { width: 18px; height: 18px; }
  .promise-item strong { font-size: 13px; }
  .promise-item p { display: none; }
  .picks-section { padding: 50px 0 54px; }
  .picks-grid { gap: 12px; }
  .category-band { padding: 50px 0 54px; }
  .category-rail { grid-auto-columns: minmax(190px, 60vw); margin-right: -20px; padding-right: 20px; }
  .category-tile, .category-skeleton { height: 300px; }
  .category-copy h3 { font-size: 22px; }
  .reserve-section { padding: 58px 0 64px; }
  .reserve-copy h2 { font-size: 36px; }
  .reserve-steps { gap: 14px; margin-top: 24px; }
  .reserve-actions { margin-top: 27px; }
  .reserve-visual { padding: 10px 4px 15px 8px; margin-top: 2px; }
  .reserve-image { aspect-ratio: 1.02; border-radius: 22px; }
  .reserve-store-card { right: 2px; bottom: 0; padding: 14px 15px 13px; width: min(260px, 78%); }
  .reserve-store-card strong { font-size: 18px; }
  .store-card-meta span:nth-child(n + 3) { display: none; }
  .story-section { padding: 56px 0 58px; }
  .story-grid { gap: 36px; }
  .story-copy h2 { font-size: 35px; }
  .story-lead { font-size: 16px; margin-top: 18px; }
  .story-text { font-size: 13px; }
  .story-stats { gap: 25px; padding: 19px 0; margin-top: 22px; }
  .story-stats strong { font-size: 28px; }
  .story-stats div:last-child strong { font-size: 22px; }
  .story-stamp { right: -8px; top: 28px; padding: 14px 15px; }
  .story-stamp strong { font-size: 17px; }
  .reviews-section { padding: 50px 0 58px; }
  .reviews-grid :deep(.review-card:nth-child(2)) { display: none; }
}
</style>
