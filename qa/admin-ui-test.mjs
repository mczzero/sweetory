/**
 * 管理后台浏览器交互验收：
 * 新增/编辑甜点（弹窗表单、图片选择、价格库存、推荐与上下架开关）、预约时段容量调整与恢复、
 * 用户启用/停用开关、评价隐藏/恢复。
 * 运行前建议先 scripts/start.ps1 -ResetData。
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
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
const page = await context.newPage()
page.on('console', (msg) => { if (msg.type() === 'error') problems.push('[console] ' + msg.text()) })
page.on('pageerror', (err) => problems.push('[pageerror] ' + err.message))
page.on('requestfailed', (req) => problems.push('[requestfailed] ' + req.url()))

const toast = (text) => page.locator('.el-message').filter({ hasText: text }).last().waitFor({ timeout: 10000 })
function formItem(dialog, label) {
  return dialog.locator('.el-form-item').filter({ hasText: label }).first()
}
async function setNumber(dialog, label, value) {
  const input = formItem(dialog, label).locator('input').first()
  await input.click()
  await input.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A')
  await input.fill(String(value))
  await input.press('Tab')
}

let qaDishName = '浏览器验收·桂花布丁'
try {
  step('管理员登录')
  await page.goto(`${base}/login`, { waitUntil: 'networkidle' })
  await page.locator('#login-username').fill('admin')
  await page.locator('#login-password').fill('123456')
  await page.locator('button[type=submit]').click()
  await page.waitForURL(`${base}/admin`, { timeout: 15000 })
  await page.waitForTimeout(600)
  ok((await page.locator('.admin-page-head h1').innerText()).includes('经营概览'), '管理员登录成功进入经营概览')

  step('甜点菜单：新增、编辑、推荐与上下架')
  await page.goto(`${base}/admin/desserts`, { waitUntil: 'networkidle' })
  await page.locator('.el-table__row').first().waitFor()
  await page.getByRole('button', { name: /新增甜点/ }).click()
  let dialog = page.locator('.el-dialog').filter({ hasText: '新增甜点' }).last()
  await dialog.waitFor()
  await formItem(dialog, '甜点名称').locator('input').fill(qaDishName)
  await formItem(dialog, '英文名').locator('input').fill('Browser QA Osmanthus Pudding')
  await formItem(dialog, '副标题').locator('input').fill('桂花 · 牛奶布丁 · 验收限定')
  await formItem(dialog, '甜点描述').locator('textarea').fill('这是浏览器自动化验收创建的限定甜点，用于验证后台表单、图片选择与上下架开关。')
  await setNumber(dialog, '售价（元）', 26)
  await setNumber(dialog, '库存（份）', 9)
  await dialog.locator('.image-choice').nth(1).click()
  await formItem(dialog, '首页推荐').locator('.el-switch').click()
  await dialog.getByRole('button', { name: /保存并上架/ }).click()
  await toast('新品已加入菜单')
  await dialog.waitFor({ state: 'hidden' })
  ok(true, '新增甜点弹窗表单提交成功并关闭')

  const filterInput = page.locator('.admin-filter-bar input').first()
  await filterInput.fill(qaDishName)
  await page.locator('.admin-filter-bar button').filter({ hasText: '查询' }).click()
  await page.waitForTimeout(450)
  let row = page.locator('.el-table__row').filter({ hasText: qaDishName }).first()
  await row.waitFor({ timeout: 10000 })
  ok((await row.innerText()).includes('¥26'), '新甜点出现在菜单列表，售价为 26 元')
  await page.screenshot({ path: path.join(shots, 'admin-desserts-created.png'), fullPage: true })

  await row.locator('button').filter({ hasText: '编辑' }).click()
  dialog = page.locator('.el-dialog').filter({ hasText: '编辑甜点' }).last()
  await dialog.waitFor()
  ok((await formItem(dialog, '甜点名称').locator('input').inputValue()) === qaDishName, '编辑弹窗正确回填甜点名称')
  await setNumber(dialog, '售价（元）', 27.5)
  await dialog.getByRole('button', { name: /保存修改/ }).click()
  await toast('甜点信息已保存')
  await dialog.waitFor({ state: 'hidden' })
  await row.waitFor({ timeout: 10000 })
  ok((await row.innerText()).includes('¥27.5'), '编辑售价后菜单列表刷新为 27.5 元')

  const switches = row.locator('.el-switch')
  await switches.nth(0).click()
  await toast('已取消推荐')
  await switches.nth(0).click()
  await toast('已设为首页推荐')
  ok(true, '首页推荐开关可关闭并重新开启，提示信息正确')
  await switches.nth(1).click()
  await toast('已下架')
  await page.waitForTimeout(250)
  ok((await row.innerText()).includes('下架'), '上下架开关切换为下架后行内状态同步更新')
  await switches.nth(1).click()
  await toast('已上架')
  ok(true, '上下架开关可重新上架')

  step('预约时段：容量调整并恢复')
  await page.goto(`${base}/admin/slots`, { waitUntil: 'networkidle' })
  const slotRow = page.locator('.el-table__row').first()
  await slotRow.waitFor()
  await slotRow.getByRole('button', { name: '调整设置' }).click()
  dialog = page.locator('.el-dialog').filter({ hasText: '调整预约时段' }).last()
  await dialog.waitFor()
  const capacityInput = dialog.locator('.el-input-number input').first()
  const originalCapacity = Number(await capacityInput.inputValue())
  await capacityInput.click()
  await capacityInput.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A')
  await capacityInput.fill(String(originalCapacity + 1))
  await capacityInput.press('Tab')
  await dialog.getByRole('button', { name: '保存设置' }).click()
  await toast('时段设置已保存')
  await dialog.waitFor({ state: 'hidden' })
  await page.waitForTimeout(500)
  await slotRow.waitFor()
  ok((await slotRow.innerText()).includes('容量 ' + (originalCapacity + 1)), `时段容量成功调整为 ${originalCapacity + 1}`)

  await slotRow.getByRole('button', { name: '调整设置' }).click()
  dialog = page.locator('.el-dialog').filter({ hasText: '调整预约时段' }).last()
  await dialog.waitFor()
  const restoreInput = dialog.locator('.el-input-number input').first()
  await restoreInput.click()
  await restoreInput.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A')
  await restoreInput.fill(String(originalCapacity))
  await restoreInput.press('Tab')
  await dialog.getByRole('button', { name: '保存设置' }).click()
  await toast('时段设置已保存')
  await page.waitForTimeout(450)
  ok((await slotRow.innerText()).includes('容量 ' + originalCapacity), '时段容量恢复为原值')

  step('用户管理：停用并重新启用 summer 账号')
  await page.goto(`${base}/admin/users`, { waitUntil: 'networkidle' })
  let userRow = page.locator('.el-table__row').filter({ hasText: '@summer' }).first()
  await userRow.waitFor()
  await userRow.locator('.el-switch').click()
  await toast('已停用')
  await page.waitForTimeout(350)
  userRow = page.locator('.el-table__row').filter({ hasText: '@summer' }).first()
  ok(!(await userRow.locator('.el-switch').getAttribute('class')).includes('is-checked'), '停用后 summer 行内开关为关闭状态')
  await userRow.locator('.el-switch').click()
  await toast('已启用')
  await page.waitForTimeout(350)
  userRow = page.locator('.el-table__row').filter({ hasText: '@summer' }).first()
  ok((await userRow.locator('.el-switch').getAttribute('class')).includes('is-checked'), '重新启用后开关恢复为开启状态')

  step('评价管理：隐藏并恢复首条评价')
  await page.goto(`${base}/admin/reviews`, { waitUntil: 'networkidle' })
  let reviewRow = page.locator('.el-table__row').first()
  await reviewRow.waitFor()
  await reviewRow.locator('button').filter({ hasText: '隐藏' }).click()
  await toast('评价已隐藏')
  await page.waitForTimeout(450)
  reviewRow = page.locator('.el-table__row').first()
  ok((await reviewRow.innerText()).includes('已隐藏'), '隐藏后该评价状态显示为已隐藏')
  await reviewRow.locator('button').filter({ hasText: '恢复' }).click()
  await toast('评价已恢复展示')
  await page.waitForTimeout(450)
  reviewRow = page.locator('.el-table__row').first()
  ok((await reviewRow.innerText()).includes('展示中'), '恢复后该评价状态显示为展示中')

  await page.screenshot({ path: path.join(shots, 'admin-reviews-after-ops.png'), fullPage: true })
  ok(problems.length === 0, `管理后台交互过程中浏览器控制台与网络请求无异常（共 ${checks.length} 项检查）`)
  console.log(`\nADMIN UI PASSED · ${checks.length} checks`)
} catch (error) {
  console.error('\nADMIN UI FAILED:', error.message)
  console.error(problems.slice(-8))
  try {
    await page.screenshot({ path: path.join(shots, 'admin-ui-failure.png'), fullPage: false })
  } catch {
    // ignore
  }
  process.exitCode = 1
} finally {
  await browser.close()
}
