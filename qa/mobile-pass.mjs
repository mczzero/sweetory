/**
 * 移动端 Web（390px）响应式验收：横向溢出、底部移动导航、预约 → 购物袋 → 结算的触控路径。
 */
import { chromium } from 'playwright-core'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const qaDir = path.dirname(fileURLToPath(import.meta.url))
const base = process.env.SWEET_WEB_URL || 'http://127.0.0.1:4180'
const shots = path.join(qaDir, 'shots')
fs.mkdirSync(shots, { recursive: true })
const checks = []
const problems = []
function ok(condition, label) {
  if (!condition) throw new Error(`验收失败：${label}`)
  checks.push(label)
  console.log('  ✓ ' + label)
}
function step(label) { console.log(`\n[${label}]`) }

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
})
const page = await context.newPage()
page.on('console', (msg) => { if (msg.type() === 'error') problems.push('[console] ' + msg.text()) })
page.on('pageerror', (err) => problems.push('[pageerror] ' + err.message))
page.on('requestfailed', (req) => problems.push('[requestfailed] ' + req.url()))

async function noOverflow(route, label) {
  await page.goto(base + route, { waitUntil: 'networkidle' })
  await page.waitForTimeout(450)
  const metrics = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    bodySw: document.body.scrollWidth,
    h1: document.querySelector('h1')?.innerText?.slice(0, 30) || '',
  }))
  ok(metrics.sw <= metrics.iw + 1 && metrics.bodySw <= metrics.iw + 1, `${label} 无横向溢出（${metrics.sw}/${metrics.iw}px）`)
}

try {
  step('移动端登录与底部导航')
  await page.goto(`${base}/login`, { waitUntil: 'networkidle' })
  await page.locator('#login-username').fill('customer')
  await page.locator('#login-password').fill('123456')
  await page.locator('button[type=submit]').click()
  await page.waitForURL(`${base}/`, { timeout: 15000 })
  await page.waitForTimeout(500)
  ok(await page.locator('.mobile-tabs').isVisible(), '登录后移动端显示底部五项导航')
  ok(!(await page.locator('.main-nav').isVisible()), '移动端隐藏桌面主导航')
  await noOverflow('/', '首页')
  await noOverflow('/menu', '菜单页')
  await noOverflow('/dessert/101', '甜点详情页')
  await page.screenshot({ path: path.join(shots, 'mobile-detail-viewport.png') })

  step('移动端预约选时段并保留草稿')
  await page.goto(`${base}/booking`, { waitUntil: 'networkidle' })
  await page.locator('.store-option').first().waitFor()
  await noOverflow('/booking', '预约页')
  await page.locator('.date-option').filter({ hasText: '明天' }).click()
  await page.locator('.mode-option').filter({ hasText: '到店享用' }).click()
  const slot = page.locator('.slot-option:not([disabled])').first()
  await slot.waitFor({ timeout: 10000 })
  await slot.tap()
  await page.locator('.slot-option.active').waitFor()
  ok(await page.locator('.confirm-btn').isEnabled(), '移动端触控选中可用时段后确认按钮可用')
  await page.locator('.confirm-btn').click()
  await page.waitForURL(`${base}/menu`)
  ok(true, '移动端预约确认后进入菜单选甜点')

  step('移动端购物袋与结算页')
  await noOverflow('/cart', '购物袋页')
  await page.screenshot({ path: path.join(shots, 'mobile-cart-viewport.png') })
  await page.getByRole('button', { name: /去确认预约/ }).click()
  await page.waitForURL(`${base}/checkout`)
  await page.locator('.booking-picker .slot-option.active').waitFor({ timeout: 10000 })
  await page.waitForTimeout(250)
  const metrics = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  ok(metrics.sw <= metrics.iw + 1, `结算页无横向溢出（${metrics.sw}/${metrics.iw}px）`)
  ok(await page.locator('.checkout-summary button.btn-primary').isEnabled(), '移动端结算页沿用预约草稿且提交按钮可用')
  await page.locator('.checkout-summary').scrollIntoViewIfNeeded()
  await page.screenshot({ path: path.join(shots, 'mobile-checkout-submit.png') })

  step('移动端订单、账户与登录页布局')
  await noOverflow('/orders', '我的预约页')
  await noOverflow('/orders/1019', '预约详情页')
  await noOverflow('/account/profile', '个人资料页')
  await noOverflow('/account/addresses', '收货地址页')
  await noOverflow('/account/favorites', '我的收藏页')
  await context.close()

  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' })
  const guest = await guestContext.newPage()
  await guest.goto(`${base}/login`, { waitUntil: 'networkidle' })
  const loginMetrics = await guest.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, visual: getComputedStyle(document.querySelector('.auth-visual') || document.body).display }))
  ok(loginMetrics.sw <= loginMetrics.iw + 1 && loginMetrics.visual === 'none', '移动端登录页隐藏大幅视觉区且无横向溢出')
  await guest.screenshot({ path: path.join(shots, 'mobile-login-viewport.png') })
  await guest.goto(`${base}/register`, { waitUntil: 'networkidle' })
  const regMetrics = await guest.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  ok(regMetrics.sw <= regMetrics.iw + 1, '移动端注册页无横向溢出')
  await guestContext.close()
  ok(problems.length === 0, `移动端控制台与网络请求无异常（共 ${checks.length} 项检查）`)
  console.log(`\nMOBILE PASSED · ${checks.length} checks`)
} catch (error) {
  console.error('\nMOBILE FAILED:', error.message)
  console.error(problems.slice(-8))
  try { await page.screenshot({ path: path.join(shots, 'mobile-failure.png') }) } catch { /* ignore */ }
  process.exitCode = 1
} finally {
  await browser.close()
}
