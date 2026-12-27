/**
 * 甜序 Sweetory 浏览器端到端验收：
 * 顾客注册/登录态、菜单加购、收藏、预约选时段、结算、模拟支付、订单流转、写评价、管理员回复。
 * 运行前请确保 scripts/start.ps1 已启动全栈，建议先 -ResetData 重置演示数据。
 */
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const qaDir = path.dirname(fileURLToPath(import.meta.url))
const base = process.env.SWEET_WEB_URL || 'http://127.0.0.1:4180'
const shots = path.join(qaDir, 'shots')
fs.mkdirSync(shots, { recursive: true })
const checks = []
function ok(condition, message) {
  if (!condition) throw new Error(`验收失败：${message}`)
  checks.push(message)
  console.log(`  ✓ ${message}`)
}
function step(title) {
  console.log(`\n[${title}]`)
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const problems = []
function watch(page, name) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`${name} [console] ${msg.text()}`)
  })
  page.on('pageerror', (err) => problems.push(`${name} [pageerror] ${err.message}`))
  page.on('requestfailed', (req) => problems.push(`${name} [requestfailed] ${req.url()} ${req.failure()?.errorText}`))
}

let customerContext
let adminContext
let customerPage
let adminPage
let orderId = 0
let orderNo = ''
const reviewText = '自动化验收：甜点好吃，预约时间很准时。'
const replyText = '谢谢你的认真分享，期待在甜序再次见到你。'

try {
  customerContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
  adminContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
  customerPage = await customerContext.newPage()
  adminPage = await adminContext.newPage()
  watch(customerPage, 'customer')
  watch(adminPage, 'admin')

  step('顾客登录与首页')
  await customerPage.goto(`${base}/login`, { waitUntil: 'networkidle' })
  await customerPage.locator('#login-username').fill('customer')
  await customerPage.locator('#login-password').fill('123456')
  await customerPage.locator('button[type=submit]').click()
  await customerPage.waitForURL(`${base}/`, { timeout: 15000 })
  await customerPage.waitForTimeout(500)
  ok((await customerPage.locator('h1.hero-title').innerText()).includes('把今天'), '顾客登录后进入首页并看到 Hero 主标题')
  ok(await customerPage.locator('.picks-grid .dessert-card').count() >= 4, '首页展示今日甜选商品')

  step('菜单浏览、加购与甜点详情收藏')
  await customerPage.locator('.main-nav').getByRole('link', { name: '甜点菜单' }).click()
  await customerPage.waitForURL(`${base}/menu`)
  await customerPage.locator('.dessert-card').first().waitFor()
  ok(await customerPage.locator('.dessert-card').count() === 15, '菜单展示 15 款在售甜点')
  const tartCard = customerPage.locator('.dessert-card').filter({ hasText: '法式莓果格子挞' })
  await tartCard.locator('button[aria-label="将法式莓果格子挞加入购物袋"]').click()
  await customerPage.locator('.el-message').filter({ hasText: '已把' }).first().waitFor({ timeout: 8000 })
  await tartCard.locator('.title-link').click()
  await customerPage.waitForURL(`${base}/dessert/201`)
  await customerPage.locator('.detail-info h1').waitFor()
  ok((await customerPage.locator('.detail-info h1').innerText()).includes('法式莓果格子挞'), '甜点详情页加载正确商品')
  const favButton = customerPage.locator('.detail-info .fav-round')
  await favButton.click()
  await customerPage.locator('.detail-info .fav-round.active').waitFor({ timeout: 8000 })
  ok((await favButton.getAttribute('aria-label')) === '取消收藏', '收藏成功，主按钮切换为取消收藏状态')
  await customerPage.locator('.el-message').filter({ hasText: '已收藏这份心动' }).waitFor({ timeout: 8000 })
  ok(true, '收藏甜点成功，按钮切换为已收藏状态')

  step('预约到店：选择门店、明天、堂食与可用时段')
  await customerPage.locator('.main-nav').getByRole('link', { name: '预约到店' }).click()
  await customerPage.waitForURL(`${base}/booking`)
  await customerPage.locator('.store-option').first().waitFor()
  await customerPage.locator('.store-option').filter({ hasText: '运河店' }).click()
  await customerPage.locator('.date-option').filter({ hasText: '明天' }).click()
  await customerPage.locator('.mode-option').filter({ hasText: '到店享用' }).click()
  const slot = customerPage.locator('.slot-option:not([disabled])').first()
  await slot.waitFor({ timeout: 10000 })
  await slot.click()
  await customerPage.locator('.slot-option.active').waitFor()
  const confirmText = await customerPage.locator('.confirm-copy').innerText()
  ok(confirmText.includes('运河店') && /\d{2}:\d{2}/.test(confirmText), '预约确认栏展示已选门店与具体日期时段')
  await customerPage.locator('.confirm-btn').click()
  await customerPage.waitForURL(`${base}/menu`)
  ok(true, '选好预约时段后跳转至菜单继续选甜点')

  step('购物袋与确认预约')
  await customerPage.goto(`${base}/cart`, { waitUntil: 'networkidle' })
  await customerPage.locator('.cart-item').first().waitFor()
  ok(await customerPage.locator('.cart-item').count() >= 3, '购物袋包含预置甜点与新加购的甜点')
  await customerPage.getByRole('button', { name: /去确认预约/ }).click()
  await customerPage.waitForURL(`${base}/checkout`)
  await customerPage.locator('.booking-picker .slot-option.active').waitFor({ timeout: 10000 })
  ok(true, '结算页沿用预约草稿并选中可用时段')
  const submitButton = customerPage.locator('.checkout-summary button.btn-primary')
  await submitButton.waitFor()
  ok(await submitButton.isEnabled(), '结算按钮在时段与甜点齐全时可用')
  await submitButton.click()
  await customerPage.waitForURL(/\/pay\/\d+$/, { timeout: 15000 })
  orderId = Number(customerPage.url().match(/\/pay\/(\d+)$/)?.[1])
  ok(orderId > 0, `提交订单成功并进入支付页（订单 ${orderId}）`)

  step('模拟支付')
  await customerPage.locator('.pay-summary').waitFor({ timeout: 10000 })
  await customerPage.locator('.method-option').filter({ hasText: '支付宝' }).click()
  ok(await customerPage.locator('.method-option.active').innerText().then((t) => t.includes('支付宝')), '切换支付方式为支付宝（演示）')
  await customerPage.locator('button.pay-submit').click()
  await customerPage.waitForURL(new RegExp(`/orders/${orderId}\\?paid=1$`), { timeout: 15000 })
  await customerPage.locator('.paid-banner').waitFor()
  ok(true, '模拟支付成功并返回订单详情，展示支付成功提示')
  const meta = await customerPage.locator('.detail-head-meta').innerText()
  orderNo = meta.match(/订单号\s+(SY\d+)/)?.[1] || ''
  ok(Boolean(orderNo), `订单详情显示订单号 ${orderNo}`)
  ok((await customerPage.locator('.status-banner').innerText()).includes('支付成功'), '订单状态横幅显示预约已确认')

  step('管理员登录并推进订单：接单 → 备好')
  await adminPage.goto(`${base}/login`, { waitUntil: 'networkidle' })
  await adminPage.locator('#login-username').fill('admin')
  await adminPage.locator('#login-password').fill('123456')
  await adminPage.locator('button[type=submit]').click()
  await adminPage.waitForURL(`${base}/admin`, { timeout: 15000 })
  await adminPage.waitForTimeout(500)
  ok((await adminPage.locator('.admin-page-head h1').innerText()).includes('经营概览'), '管理员登录后进入经营概览')
  await adminPage.goto(`${base}/admin/orders/${orderId}`, { waitUntil: 'networkidle' })
  await adminPage.locator('.action-card button').filter({ hasText: '确认接单并开始制作' }).click()
  await adminPage.locator('.el-message-box').waitFor()
  await adminPage.locator('.el-message-box__btns button').filter({ hasText: '确认接单并制作' }).click()
  await adminPage.locator('.action-card button').filter({ hasText: '标记为已备好' }).waitFor({ timeout: 10000 })
  ok(true, '管理员接单后订单进入制作中')
  await adminPage.locator('.action-card button').filter({ hasText: '标记为已备好' }).click()
  await adminPage.locator('.el-message-box').waitFor()
  await adminPage.locator('.el-message-box__btns button').filter({ hasText: '确认已备好' }).click()
  await adminPage.locator('.action-card button').filter({ hasText: '完成订单' }).waitFor({ timeout: 10000 })
  ok(true, '管理员标记已备好后订单进入待取餐 / 待享用 / 配送中')

  step('顾客确认完成并写评价')
  await customerPage.reload({ waitUntil: 'networkidle' })
  await customerPage.locator('.detail-action-card button').filter({ hasText: '确认完成' }).waitFor({ timeout: 10000 })
  await customerPage.locator('.detail-action-card button').filter({ hasText: '确认完成' }).click()
  await customerPage.locator('.el-message-box__btns button').filter({ hasText: '确认完成' }).click()
  await customerPage.locator('.detail-action-card button').filter({ hasText: '写评价' }).waitFor({ timeout: 10000 })
  ok(true, '顾客确认完成后出现写评价入口')
  await customerPage.locator('.detail-action-card button').filter({ hasText: '写评价' }).click()
  await customerPage.locator('.review-textarea-wrap textarea').fill(reviewText)
  await customerPage.locator('.tag-chip').filter({ hasText: '会再来' }).click()
  await customerPage.locator('.review-submit-row button').click()
  await customerPage.locator('.my-review-content').waitFor({ timeout: 10000 })
  ok((await customerPage.locator('.my-review-content').innerText()).includes('自动化验收'), '评价发布成功并在订单详情中显示')
  ok(await customerPage.locator('.review-block').getByText('会再来', { exact: true }).count() >= 1, '评价标签一并保存展示')

  step('管理员回复评价')
  await adminPage.goto(`${base}/admin/reviews`, { waitUntil: 'networkidle' })
  await adminPage.locator('.admin-filter-bar input').first().fill('自动化验收')
  await adminPage.locator('.admin-filter-bar button').filter({ hasText: '查询' }).click()
  const reviewRow = adminPage.locator('.el-table__row').filter({ hasText: '自动化验收' })
  await reviewRow.first().waitFor({ timeout: 10000 })
  await reviewRow.first().locator('button').filter({ hasText: '回复' }).first().click()
  await adminPage.locator('.el-dialog textarea').fill(replyText)
  await adminPage.locator('.el-dialog__footer button').filter({ hasText: '发布回复' }).click()
  await adminPage.locator('.reply-excerpt').filter({ hasText: replyText }).waitFor({ timeout: 10000 })
  ok(true, '管理员回复评价成功并展示在列表中')
  await customerPage.reload({ waitUntil: 'networkidle' })
  await customerPage.locator('.my-review-reply').waitFor({ timeout: 10000 })
  ok((await customerPage.locator('.my-review-reply').innerText()).includes('谢谢你的认真分享'), '顾客端订单详情同步显示商家回复')

  step('订单列表、收藏列表与账号页')
  await customerPage.goto(`${base}/orders`, { waitUntil: 'networkidle' })
  await customerPage.locator('.order-tabs').getByRole('tab', { name: '已完成' }).click()
  await customerPage.waitForURL(/status=COMPLETED/)
  await customerPage.locator('.order-card').filter({ hasText: orderNo }).waitFor({ timeout: 10000 })
  ok(true, '“已完成”筛选下能找到刚完成的订单')
  await customerPage.goto(`${base}/account/favorites`, { waitUntil: 'networkidle' })
  await customerPage.locator('.dessert-card').filter({ hasText: '法式莓果格子挞' }).waitFor({ timeout: 10000 })
  ok(true, '“我的收藏”中出现已收藏的甜点')
  await customerPage.goto(`${base}/account/addresses`, { waitUntil: 'networkidle' })
  await customerPage.locator('.addr-card').first().waitFor()
  ok(await customerPage.locator('.addr-card').count() >= 2, '收货地址页展示顾客的地址')

  await customerPage.screenshot({ path: path.join(shots, 'e2e-final-customer.png'), fullPage: true })
  ok(problems.length === 0, `浏览器控制台和网络请求无异常（共 ${checks.length} 项检查）`)
  console.log(`\nE2E PASSED · ${checks.length} checks · order ${orderNo}`)
} catch (error) {
  console.error('\nE2E FAILED:', error.message)
  console.error('Console / network problems:', problems.slice(-10))
  try {
    if (customerPage) await customerPage.screenshot({ path: path.join(shots, 'e2e-failure-customer.png'), fullPage: false })
    if (adminPage) await adminPage.screenshot({ path: path.join(shots, 'e2e-failure-admin.png'), fullPage: false })
  } catch {
    // 截图失败不掩盖原始错误
  }
  process.exitCode = 1
} finally {
  await browser.close()
}
