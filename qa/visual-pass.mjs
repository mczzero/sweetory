import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const qaDir = path.dirname(fileURLToPath(import.meta.url))
const base = process.env.SWEET_WEB_URL || 'http://127.0.0.1:4180'
const shots = path.join(qaDir, 'shots')
fs.mkdirSync(shots, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

function watch(page, bucket) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bucket.push(`[console] ${msg.text()}`)
  })
  page.on('pageerror', (err) => bucket.push(`[pageerror] ${err.message}`))
  page.on('requestfailed', (req) => bucket.push(`[requestfailed] ${req.url()} ${req.failure()?.errorText}`))
}

async function take(page, name, routePath, bucket, { fullPage = true, wait = 500 } = {}) {
  await page.goto(base + routePath, { waitUntil: 'networkidle' })
  await page.waitForTimeout(wait)
  const errors = bucket.splice(0)
  console.log(`${name}: url=${page.url()} title=${await page.title()} problems=${errors.length}`)
  errors.forEach((item) => console.log('   ', item))
  await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage })
}

// 未登录的顾客端
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
  const page = await context.newPage()
  const bucket = []
  watch(page, bucket)
  await take(page, 'home-desktop', '/', bucket, { wait: 1300 })
  await take(page, 'menu-desktop', '/menu', bucket)
  await take(page, 'dessert-detail-desktop', '/dessert/102', bucket, { wait: 700 })
  await take(page, 'booking-desktop', '/booking', bucket, { wait: 900 })
  await take(page, 'login-desktop', '/login', bucket, { fullPage: false, wait: 500 })
  await take(page, 'register-desktop', '/register', bucket, { fullPage: false, wait: 500 })
  await take(page, 'not-found-desktop', '/no-such-sweet', bucket, { fullPage: false })
  await context.close()
}

// 手机端
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  })
  const page = await context.newPage()
  const bucket = []
  watch(page, bucket)
  await take(page, 'home-mobile', '/', bucket, { wait: 1200 })
  await take(page, 'menu-mobile', '/menu', bucket, { wait: 700 })
  await take(page, 'dessert-detail-mobile', '/dessert/101', bucket, { wait: 700 })
  await take(page, 'booking-mobile', '/booking', bucket, { wait: 900 })
  await context.close()
}

// 顾客登录后的页面
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
  const page = await context.newPage()
  const bucket = []
  watch(page, bucket)
  await page.goto(`${base}/login`, { waitUntil: 'networkidle' })
  await page.locator('#login-username').fill('customer')
  await page.locator('#login-password').fill('123456')
  await page.locator('button[type=submit]').click()
  await page.waitForURL(`${base}/`, { timeout: 15000 })
  await page.waitForTimeout(700)
  await take(page, 'cart-desktop', '/cart', bucket, { wait: 700 })
  await take(page, 'checkout-desktop', '/checkout', bucket, { wait: 1200 })
  await take(page, 'orders-desktop', '/orders', bucket, { wait: 600 })
  await take(page, 'order-detail-desktop', '/orders/1019', bucket, { wait: 600 })
  await take(page, 'account-profile-desktop', '/account/profile', bucket, { wait: 600 })
  await take(page, 'account-addresses-desktop', '/account/addresses', bucket, { wait: 600 })
  await take(page, 'account-favorites-desktop', '/account/favorites', bucket, { wait: 700 })
  await context.close()
}

// 管理员页面
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
  const page = await context.newPage()
  const bucket = []
  watch(page, bucket)
  await page.goto(`${base}/login`, { waitUntil: 'networkidle' })
  await page.locator('#login-username').fill('admin')
  await page.locator('#login-password').fill('123456')
  await page.locator('button[type=submit]').click()
  await page.waitForURL(`${base}/admin`, { timeout: 15000 })
  await page.waitForTimeout(900)
  const errors = bucket.splice(0)
  console.log(`admin-dashboard: url=${page.url()} problems=${errors.length}`)
  errors.forEach((item) => console.log('   ', item))
  await page.screenshot({ path: path.join(shots, 'admin-dashboard.png'), fullPage: true })
  await take(page, 'admin-orders', '/admin/orders', bucket, { wait: 700 })
  await take(page, 'admin-order-detail', '/admin/orders/1016', bucket, { wait: 600 })
  await take(page, 'admin-desserts', '/admin/desserts', bucket, { wait: 700 })
  await take(page, 'admin-slots', '/admin/slots', bucket, { wait: 700 })
  await take(page, 'admin-reviews', '/admin/reviews', bucket, { wait: 700 })
  await take(page, 'admin-users', '/admin/users', bucket, { wait: 700 })
  await context.close()
}

await browser.close()
