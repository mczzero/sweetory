# 甜序验收脚本

先在项目根目录启动完整服务（建议干净数据）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
```

然后在 `qa/` 目录（或项目根目录，按实际相对路径调整）执行：

| 脚本 | 说明 | 是否改动演示数据 |
| --- | --- | --- |
| `node qa/api-test.mjs` | 后端 API + Redis 专项，99 项 | 是（注册用户、新增/编辑甜点、创建订单/评价等；跑完请重置） |
| `node qa/e2e.mjs` | 顾客 + 管理员浏览器端到端，28 项 | 是 |
| `node qa/admin-ui-test.mjs` | 管理后台弹窗/开关/时段等交互，15 项 | 是 |
| `node qa/mobile-pass.mjs` | 390px 触控 Web 与横向溢出检查，19 项 | 仅选中预约草稿（浏览器本地存储） |
| `node qa/miniprogram-logic-test.mjs` | 小程序页面 JS + 真实网关业务逻辑（含退出登录与本地令牌清理），35 项 | 是 |
| `node qa/validate-miniprogram.mjs` | 小程序 JS/JSON/事件/资源/WXSS 静态校验 | 否 |
| `python qa/validate-wxml.py` | WXML 结构校验（需 lxml） | 否 |
| `node qa/visual-pass.mjs` | 公开页 + 顾客 + 管理员 26 个视图截图巡检 | 登录会更新 last_login_at |
| `node qa/capture-docs.mjs` | 干净数据下重拍 README 截图 | 登录会更新 last_login_at |

`qa/expiry-test.mjs` 需要 sweet-trade 以 1 分钟未支付超时启动：

```powershell
$env:SWEET_UNPAID_MINUTES = '1'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
node qa\expiry-test.mjs
Remove-Item Env:\SWEET_UNPAID_MINUTES
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
```

依赖：

- `qa/` 下 `npm install` 安装 `playwright-core`（无浏览器下载；使用本机 Chrome，可用 `CHROME_PATH` 覆盖）。
- `api-test` / `expiry-test` 使用零依赖 `scripts/redis-helper.mjs`，默认密码 `123456`；可用 `SWEET_REDIS_PASSWORD` 覆盖。
- WXML 校验脚本使用项目环境自带 Python + lxml；如果 lxml 不在默认 Python 中，可自行用任意装了 lxml 的 Python 解释器执行。
- Playwright 脚本的 `SWEET_WEB_URL` 默认 `http://127.0.0.1:4180`，`SWEET_API_BASE` 默认 `http://127.0.0.1:9100`。

证据日志保存在 `docs/evidence/`，验证汇总见 `docs/VERIFICATION.md`。
