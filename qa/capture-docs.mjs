/**
 * 在干净演示数据下生成 README 使用的截图。
 * 只进行只读页面访问与登录，不创建/修改订单、菜单、评价或设置。
 */
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const qaDir = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(qaDir, '..')
const out = path.join(root, 'docs', 'screenshots')
const base = process.env.SWEET_WEB_URL || 'http://127.0.0.1:4180'
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

async function warmImages(page) {
  await page.evaluate(async () => {
    const height = document.documentElement.scrollHeight
    for (let y = 0; y < height; y += 700) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 70))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(350)
}

// 桌面端顾客页面（未登录）
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
  const page = await context.newPage()
  await page.goto(base + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: path.join(out, 'home-desktop.png') })

  await page.goto(base + '/menu', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(out, 'menu-desktop.png') })

  await page.goto(base + '/dessert/102', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(out, 'detail-desktop.png') })

  await page.goto(base + '/booking', { waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  await page.screenshot({ path: path.join(out, 'booking-desktop.png') })

  await page.goto(base + '/login', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(out, 'login-desktop.png') })
  await context.close()
}

// 管理后台
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
  const page = await context.newPage()
  await page.goto(base + '/login', { waitUntil: 'networkidle' })
  await page.locator('#login-username').fill('admin')
  await page.locator('#login-password').fill('123456')
  await page.locator('button[type=submit]').click()
  await page.waitForURL(base + '/admin', { timeout: 15000 })
  await page.waitForTimeout(3400) // 等欢迎提示消失，保证看板截图干净
  await page.screenshot({ path: path.join(out, 'admin-dashboard.png'), fullPage: true })
  await page.goto(base + '/admin/desserts', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(out, 'admin-desserts.png'), fullPage: true })
  await page.goto(base + '/admin/orders', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(out, 'admin-orders.png'), fullPage: true })
  await context.close()
}

// 移动端（390px）
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  })
  const page = await context.newPage()
  await page.goto(base + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1100)
  await page.screenshot({ path: path.join(out, 'mobile-home.png') })
  await page.goto(base + '/dessert/101', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(out, 'mobile-detail.png') })
  await page.goto(base + '/menu', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(out, 'mobile-menu.png') })
  await page.goto(base + '/booking', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(out, 'mobile-booking.png') })
  await context.close()
}

await browser.close()
console.log('文档截图已写入', out)
console.log(fs.readdirSync(out).filter((name) => name.endsWith('.png')).join(', '))
