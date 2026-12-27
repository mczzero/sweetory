/**
 * 微信小程序静态校验（无需微信开发者工具）：
 * 1) JS 语法、JSON 解析、页面/组件文件完整性；
 * 2) WXML 中绑定的事件处理函数是否真实存在；
 * 3) 本地图片、tabBar 图标资源是否存在；
 * 4) WXSS 括号配对。
 * WXML 结构与 WXSS 深度检查由 validate-wxml.py 配合完成。
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const qaDir = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(qaDir, '..', 'miniprogram')
const require = createRequire(import.meta.url)
const failures = []
const stats = { pages: 0, components: 0, wxml: 0, wxss: 0, js: 0, json: 0, handlers: 0, modalTexts: 0 }

function fail(message) {
  failures.push(message)
  console.error('  ✗ ' + message)
}
function walk(dir, extension) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walk(full, extension))
    else if (entry.name.endsWith(extension)) files.push(full)
  }
  return files
}
function rel(file) {
  return path.relative(root, file).replaceAll('\\', '/')
}
function readJson(file) {
  try {
    const value = JSON.parse(fs.readFileSync(file, 'utf8'))
    stats.json += 1
    return value
  } catch (error) {
    fail(`${rel(file)} JSON 解析失败：${error.message}`)
    return null
  }
}

// 1. JS 语法
for (const file of walk(root, '.js')) {
  try {
    const code = fs.readFileSync(file, 'utf8')
    new vm.Script(code, { filename: file })
    stats.js += 1
    // 微信 wx.showModal 的 confirmText / cancelText 均最多 4 个字符，超长会导致弹窗静默失败
    const modalTextPattern = /\b(confirmText|cancelText)\s*:\s*(['"])([^'"]*)\2/g
    let modalMatch
    while ((modalMatch = modalTextPattern.exec(code))) {
      stats.modalTexts += 1
      if ([...modalMatch[3]].length > 4) {
        fail(`${rel(file)} 的 ${modalMatch[1]} "${modalMatch[3]}" 超过微信 showModal 的 4 个字符限制`)
      }
    }
  } catch (error) {
    fail(`${rel(file)} JS 语法错误：${error.message}`)
  }
}

// 2. app.json / project.config.json
const app = readJson(path.join(root, 'app.json'))
const project = readJson(path.join(root, 'project.config.json'))
if (!app || !project) {
  console.error(failures.join('\n'))
  process.exit(1)
}
if (!project.appid) fail('project.config.json 缺少 appid')
const allPages = new Set(app.pages || [])
for (const page of allPages) {
  for (const ext of ['.js', '.json', '.wxml', '.wxss']) {
    const file = path.join(root, page + ext)
    if (!fs.existsSync(file)) fail(`app.json 页面缺少文件：${page}${ext}`)
  }
}
for (const item of app.tabBar?.list || []) {
  if (!allPages.has(item.pagePath)) fail(`tabBar 页面未在 pages 注册：${item.pagePath}`)
  for (const icon of [item.iconPath, item.selectedIconPath]) {
    if (icon && !fs.existsSync(path.join(root, icon))) fail(`tabBar 图标不存在：${icon}`)
  }
}

// 3. 加载页面/组件并检查事件处理函数
const appStub = {
  globalData: { cartCount: 0, menuCategoryId: null },
  syncCartCount: async () => 0,
  setBadge() {},
  onLaunch() {},
  onShow() {},
}
const wxStub = new Proxy({}, {
  get(_target, prop) {
    if (prop === 'getStorageSync') return () => ''
    if (prop === 'getSystemInfoSync') return () => ({ platform: 'devtools' })
    return () => undefined
  },
})
globalThis.wx = wxStub
globalThis.getApp = () => appStub
globalThis.getCurrentPages = () => []

function loadConfig(file, kind) {
  let captured = null
  globalThis.Page = (config) => { captured = config }
  globalThis.Component = (config) => { captured = config }
  try {
    const resolved = require.resolve(file)
    delete require.cache[resolved]
    require(resolved)
  } catch (error) {
    fail(`${rel(file)} 模块加载失败：${error.message}`)
    return null
  }
  if (!captured) fail(`${rel(file)} 没有调用 ${kind}()`)
  return captured
}

function checkEvents(wxmlFile, config, kind) {
  if (!config || !fs.existsSync(wxmlFile)) return
  const wxml = fs.readFileSync(wxmlFile, 'utf8')
  const regex = /\b(?:bind|catch|capture-bind|capture-catch)[:]?([a-zA-Z][\w-]*)\s*=\s*"([^"]+)"/g
  let match
  while ((match = regex.exec(wxml))) {
    const event = match[1]
    const handler = match[2].trim()
    if (!/^[A-Za-z_$][\w$]*$/.test(handler)) continue
    let fn
    if (kind === 'page') fn = config[handler]
    else fn = config.methods && config.methods[handler]
    stats.handlers += 1
    if (typeof fn !== 'function') fail(`${rel(wxmlFile)} 的事件 ${event}="${handler}" 没有对应方法`)
  }
}

for (const page of allPages) {
  const jsFile = path.join(root, page + '.js')
  const jsonFile = path.join(root, page + '.json')
  if (!fs.existsSync(jsFile) || !fs.existsSync(jsonFile)) continue
  stats.pages += 1
  const config = loadConfig(jsFile, 'Page')
  if (config) {
    if (!config.data || typeof config.data !== 'object') fail(`${page}.js 缺少 data 对象`)
  }
  const pageJson = readJson(jsonFile)
  for (const [tag, componentPath] of Object.entries(pageJson?.usingComponents || {})) {
    const normalized = componentPath.startsWith('/') ? componentPath.slice(1) : path.join(path.dirname(page), componentPath)
    if (!fs.existsSync(path.join(root, normalized + '.js'))) fail(`${page}.json 引用的组件不存在：${tag} -> ${componentPath}`)
  }
  checkEvents(path.join(root, page + '.wxml'), config, 'page')
}

for (const jsonFile of walk(path.join(root, 'components'), '.json')) {
  const dir = path.dirname(jsonFile)
  const wxmlFile = path.join(dir, 'index.wxml')
  const jsFile = path.join(dir, 'index.js')
  if (!fs.existsSync(wxmlFile) || !fs.existsSync(jsFile)) continue
  const config = loadConfig(jsFile, 'Component')
  const json = readJson(jsonFile)
  if (json && json.component !== true) fail(`${rel(jsonFile)} 缺少 "component": true`)
  checkEvents(wxmlFile, config, 'component')
  stats.components += 1
}

// 4. 资源与 WXSS 配对
for (const file of walk(root, '.wxml')) stats.wxml += 1
for (const file of walk(root, '.wxss')) {
  stats.wxss += 1
  const css = fs.readFileSync(file, 'utf8')
  const opens = (css.match(/\{/g) || []).length
  const closes = (css.match(/\}/g) || []).length
  if (opens !== closes) fail(`${rel(file)} WXSS 花括号不配对（{=${opens}, }=${closes}）`)
}
for (const ext of ['.wxml', '.wxss', '.js', '.json']) {
  for (const file of walk(root, ext)) {
    const text = fs.readFileSync(file, 'utf8')
    const regex = /\/?assets\/[\w./-]+/g
    let match
    while ((match = regex.exec(text))) {
      let asset = match[0].replace(/^\//, '')
      if (asset.endsWith('/')) continue
      if (asset === 'assets/images' || asset.includes('assets/images/') && asset.endsWith('images/')) continue
      if (!fs.existsSync(path.join(root, asset))) fail(`${rel(file)} 引用的资源不存在：${match[0]}`)
    }
  }
}

console.log(`小程序静态校验：${stats.pages} 个页面，${stats.components} 个组件，${stats.js} 个 JS，${stats.json} 个 JSON，${stats.wxml} 个 WXML，${stats.wxss} 个 WXSS，${stats.handlers} 个事件绑定，${stats.modalTexts} 个弹窗按钮文案检查`)
if (failures.length) {
  console.error(`\n共 ${failures.length} 项失败`)
  process.exit(1)
}
console.log('小程序 JS / JSON / 事件 / 资源 / WXSS 配对检查全部通过')
