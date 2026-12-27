# 甜序 Sweetory 验证记录

验证日期：2026-12-27（Asia/Shanghai）  
环境：Windows 11、JDK 21.0.1（Maven `release 17`）、Maven 3.8.4、Node.js 26.15.1、npm 11、Redis 5.0.14.1（127.0.0.1:6379，DB 2）、Google Chrome（Playwright Core 驱动）

## 1. 构建验证

| 项目 | 结果 |
| --- | --- |
| `mvn -q -DskipTests package`（6 模块） | 成功，生成 `sweet-gateway/auth/catalog/booking/trade` 可执行 jar |
| `npm run build`（`vue-tsc --noEmit && vite build`） | 成功，Vue 3 + TypeScript 类型检查通过，生产产物位于 `frontend/dist` |
| 5 个服务 `/actuator/health` | 全部 `UP` |
| `scripts/start.ps1 -Rebuild -ResetData` | 成功构建、重置、启动并通过健康检查 |

> 说明：在个别 Windows 终端中把长期运行的 `start.ps1` 接到 `| Out-Null` / `| Tee-Object` 管道时，终端可能等待子进程释放句柄；直接运行 `powershell -File scripts\start.ps1` 正常返回。脚本内部已把 esbuild 临时目录指向项目 `.tmp`，避免系统临时目录 ACL 问题。

## 2. 自动化验收汇总

所有脚本均在 `qa/`，日志原始输出保存在 `docs/evidence/`（由最终验证运行复制）。

| 脚本 | 检查项 | 结果 | 覆盖内容 |
| --- | ---: | --- | --- |
| `qa/api-test.mjs` | 99 | 通过 | 5 服务健康、公开查询、未登录/越权拦截、Redis 登录失败锁定与 TTL、退出撤销 jti、令牌撤销后 401、注册、资料、地址 CRUD、默认地址、改密与旧令牌失效、管理员停用/启用与账号级撤销、目录缓存读写/失效/CRUD、时段缓存/容量调整/校验、幂等下单与 Redis 映射、未支付 ZSET、库存/时段预占与取消回补、配送费与地址快照、支付、退款驳回/通过、制作流转、完成、评价/回复/隐藏/恢复、分页筛选、约满 409 回滚、重复状态迁移拒绝、订单归属校验 |
| `qa/expiry-test.mjs` | 13 | 通过（实际等待 65.7s） | `SWEET_UNPAID_MINUTES=1` 下：待支付占库存与时段 → Redis ZSET → 定时任务自动取消 → 库存/时段回补 → ZSET 清理 → 系统日志 → 不可再支付 |
| `qa/e2e.mjs` | 28 | 通过 | 浏览器真实操作：登录 → 菜单加购 → 详情收藏 → 预约堂食 → 购物袋 → 结算 → 支付页切换支付宝 → 模拟支付 → 管理员接单/备好 → 顾客确认完成 → 写评价 → 管理员回复 → 已完成筛选、收藏页、地址页；0 控制台/网络异常 |
| `qa/admin-ui-test.mjs` | 15 | 通过 | 管理后台浏览器交互：新增甜点弹窗、图片选择、表单价库、编辑、推荐/上下架开关、时段容量调整与恢复、用户停用/启用开关、评价隐藏/恢复；0 控制台/网络异常 |
| `qa/mobile-pass.mjs` | 19 | 通过 | 390px 触控 Web：底部导航、预约选时段、购物袋、结算；13 个页面无横向溢出（scrollWidth=innerWidth=390）；0 控制台/网络异常 |
| `qa/validate-miniprogram.mjs` | 静态 | 通过 | 13 页面、1 组件、21 JS、16 JSON、14 WXML、15 WXSS、132 事件绑定、17 个 showModal 按钮文案长度；JS 语法、JSON、资源存在、WXSS 花括号、事件处理函数存在 |
| `qa/validate-wxml.py` | 静态 | 通过 | 14 个 WXML 的 XML 结构、标签闭合、`wx:elif/else` 邻接、mustache 闭合（预处理 WXML 布尔属性与表达式中的 `<`） |
| `qa/miniprogram-logic-test.mjs` | 35 | 通过 | 在 Node 中模拟 `wx` API（含 showModal 按钮文案长度校验）、加载真实页面 JS 调用真实网关：登录、首页/菜单/搜索、详情收藏与加购、预约、购物袋全选、结算下单、订单详情支付、管理员 API 流转、确认完成、评价、订单/收藏/地址/个人中心、退出登录与本地令牌清理；实际创建 1 笔订单并评价 |

总计：自动化检查 **99 + 13 + 28 + 15 + 19 + 35 = 209 项**通过，另有小程序与 WXML 静态校验。

## 3. 浏览器巡检

`qa/visual-pass.mjs` 使用 Playwright Core + 本机 Chrome 对 26 个视图截图并监听 console / pageerror / requestfailed：

- 未登录公开页：首页（1440）、菜单、甜点详情、预约到店、登录、注册、404；
- 移动端：首页、菜单、甜点详情、预约到店（390px，DSF 2）；
- 顾客登录后：购物袋、确认预约、我的预约、预约详情、个人资料、收货地址、我的收藏；
- 管理员登录后：经营概览、订单管理、订单详情、甜点菜单、预约时段、评价管理、用户管理。

结果：26 个视图全部加载成功，**0 个 console error、0 个 pageerror、0 个失败请求**。截图保存在 `qa/shots/`。

> 巡检与文档截图时，`loading="lazy"` 的页面下方图片需要先滚动到附近才会触发加载。用于 README 的截图脚本 `qa/capture-docs.mjs` 会先滚动预加载全部图片，再截取视口/整页；未预热时 Playwright 的整页截图可能把折叠以下的懒加载图片显示为空白，这是截图时序现象，不是页面运行错误。

## 4. 关键验收摘录

- 登录失败锁定：前 4 次错误分别提示剩余 4/3/2/1 次；第 5 次返回业务码 423；锁定期间正确密码仍返回 423；Redis 计数 TTL > 0；清理后恢复登录。
- 退出登录：jti 写入 `sweetory:auth:revoked:<jti>`，旧令牌访问 `/api/auth/me` 立即 HTTP 401。
- 管理员停用用户：写入 `sweetory:auth:user-revoked:<id>`，旧令牌立即 401，重新登录返回 403；重新启用后新令牌可登录。
- 目录缓存：公开详情后 `sweetory:catalog:dessert:103` 存在；管理员调价（32→33.5）后该键被清除，再读得到 33.5；恢复 32 成功。新增/推荐/下架都实时反映到首页与公开菜单。
- 时段缓存：公开查询写入 `sweetory:booking:slots:1:<tomorrow>:PICKUP`；管理员容量 12→13 后键被清除，重新查询得到 13；恢复原容量成功；负数/小于已预约的容量被 400/409 拒绝。
- 幂等下单：相同 `Idempotency-Key` 两次提交返回同一订单，Redis 键值为订单 ID；库存只扣一次。
- 资源预占：下单后 102/301 库存各 -1、时段 booked +1；取消后库存与 booked 完整恢复、ZSET 成员移除；已取消订单再支付/取消返回 409。
- 约满回滚：将某时段容量设 0 后，下单返回 409「约满」，甜点 203 库存不变，购物袋勾选保留；恢复容量后可重试。
- 配送：16 元商品 + 6 元配送费 = 22 元应付；支付后生成 1 条支付流水；退款驳回回到 PAID 且资源仍占用；再次申请并通过退款 → REFUNDED，库存与 booked 恢复。
- 制作流转：PAID → PREPARING 后顾客申请退款返回 409；PREPARING → READY → COMPLETED；评价 5 星 + 标签 + 内容；重复评价 409；商家回复、公开评价脱敏（林**、无订单号/状态）、隐藏后公开接口消失、恢复后重现。
- 超时取消：待支付订单写入 ZSET；约 65.7 秒后自动 CANCELLED，cancelReason 为超过支付时限，日志 action=AUTO_CANCELLED operator=系统，库存/时段恢复，ZSET 清除，再支付 409。
- 小程序逻辑：真实创建堂食 3 位订单并支付、管理员流转、小程序页面确认完成、5 星 + 标签评价、订单列表/收藏/地址新增/个人中心统计回显全部通过。

## 5. 未覆盖 / 已知边界

- 微信开发者工具未安装，未做模拟器/真机渲染、WXML/WXSS 像素回归与微信登录/支付真实回调。
- 未做高并发压力测试；库存/时段使用数据库原子条件更新，但未用 JMeter/k6 进行并发超卖验证。
- 未做分布式故障注入（例如 Feign 超时后继续完成）与正式生产部署（HTTPS、集中日志、服务发现、MySQL 等）。
- 支付、退款为演示状态机，不接入真实资金渠道。

## 6. 复现方式

```powershell
cd D:\Project\sweetory
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
node qa\api-test.mjs
node qa\e2e.mjs
node qa\admin-ui-test.mjs
node qa\mobile-pass.mjs
node qa\validate-miniprogram.mjs
& "C:\Users\my188\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" qa\validate-wxml.py
node qa\miniprogram-logic-test.mjs

# 先以 1 分钟超时重启并重置，再验证自动取消
$env:SWEET_UNPAID_MINUTES = '1'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
node qa\expiry-test.mjs
Remove-Item Env:\SWEET_UNPAID_MINUTES
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
```

> 每个交互类测试都会改动演示数据；最后一条 `-ResetData` 会恢复干净的 15 分钟超时演示状态。运行 `start.ps1` 时请直接执行，不要接长驻输出管道。
