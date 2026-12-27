# 甜序 Sweetory · 手作甜点预约平台

> 把今天，过甜一点。

甜序是一个以「手作甜点点餐 + 到店预约」为主题的前后端分离全栈项目。它把工作区三个参考项目的技术栈重新组合为一套可运行的真实业务系统：**Spring Cloud Gateway 微服务架构 + SSM（Spring MVC + MyBatis XML）+ Redis + Vue 3 多端 Web + 原生微信小程序**。

本项目是全新业务与全新代码，位于 `D:\Project\sweetory`；原有三个参考目录保持不动。

![甜序首页](docs/screenshots/home-desktop.png)

## 目录

- [项目亮点](#项目亮点)
- [界面预览](#界面预览)
- [功能清单](#功能清单)
- [技术架构](#技术架构)
- [快速开始](#快速开始)
- [演示账号](#演示账号)
- [微信小程序端](#微信小程序端)
- [项目结构](#项目结构)
- [核心业务规则](#核心业务规则)
- [Redis 应用](#redis-应用)
- [验证结果](#验证结果)
- [已知边界](#已知边界)
- [参考项目映射与素材说明](#参考项目映射与素材说明)

## 项目亮点

- **真的在跑的一套系统**：5 个 Spring Boot 进程（网关 + 4 个业务微服务）+ Vue 3 前端 + Redis，可按脚本一键启动、停止与重置演示数据；真实打通「浏览 → 预约选时段 → 加购 → 结算 → 模拟支付 → 门店制作 → 确认完成 → 评价回复」。
- **主题完整**：15 款甜点、5 个分类、3 家杭州虚构门店；支持到店自取、到店享用、同城配送三种点餐方式，预约日期为今天起 8 天。
- **甜而不腻的原创视觉**：暖米色 + 酒红 + 可可棕的克制配色，衬线标题与杂志式留白；桌面端、390px 移动端 Web 与小程序均为同一套设计语言。
- **双端 + 小程序**：
  - 顾客 Web 端（响应式，支持手机浏览器）；
  - 管理员 Web 后台（经营看板、订单、菜单、时段、评价、用户）；
  - 原生微信小程序（13 个页面，TabBar 5 个入口，不依赖 uni-app/第三方运行时）。
- **Redis 不是摆设**：登录限流、失败锁定、JWT 撤销名单、账号级令牌失效、目录读缓存、时段读缓存、下单幂等、未支付订单 ZSET 到期队列，共 8 类实际用途；并有 99 项 API/Redis 验收和 13 项超时自动取消验收。
- **SSM 落地清晰**：业务服务均使用 Spring MVC 控制器 + MyBatis Mapper 接口 + `resources/mapper/*.xml` 手写 SQL；没有使用 MyBatis-Plus。数据库为每个服务独立的 H2 文件库（MySQL 兼容模式）+ Flyway 版本化建表与种子数据，不依赖外部 MySQL/Nacos。
- **可验证**：仓库内置 API、Redis、超时取消、Playwright 浏览器端到端、管理后台交互、移动端 Web、小程序静态校验与小程序页面逻辑集成测试；详见 [验证结果](#验证结果)。

## 界面预览

| 顾客端首页 | 管理后台 · 经营概览 |
| --- | --- |
| ![首页](docs/screenshots/home-desktop.png) | ![经营概览](docs/screenshots/admin-dashboard.png) |

| 甜点菜单 | 预约到店 |
| --- | --- |
| ![菜单](docs/screenshots/menu-desktop.png) | ![预约到店](docs/screenshots/booking-desktop.png) |

| 甜点详情 | 管理后台 · 甜点菜单 |
| --- | --- |
| ![详情](docs/screenshots/detail-desktop.png) | ![甜点管理](docs/screenshots/admin-desserts.png) |

| 移动端首页（390px） | 移动端甜点详情 |
| --- | --- |
| <img src="docs/screenshots/mobile-home.png" width="300" alt="移动端首页" /> | <img src="docs/screenshots/mobile-detail.png" width="300" alt="移动端甜点详情" /> |

## 功能清单

### 顾客 Web 端

- **首页**：手作主题 Hero、今日甜选、按心情分类、预约引导、品牌故事、真实评价精选。
- **甜点菜单**：5 个分类筛选、关键词搜索、默认/人气/评分/价格排序、库存售罄状态、快速加购、收藏。
- **甜点详情**：大图、口味标签、真实评分与销量、过敏原/储存方式/赏味期、数量步进、加入购物袋、收藏、商品评价、同类推荐。
- **预约到店**：门店 → 日期（未来 8 天）→ 到店自取 / 到店享用 / 同城配送 → 时段；实时显示余量，约满置灰；预约草稿在菜单、购物袋、结算之间保持。
- **购物袋**：勾选、全选、修改数量、移除、库存/下架提示；占用与合计随选择实时变化。
- **确认预约**：取餐方式/门店/日期/时段/人数/收货地址/备注；服务器按实时菜单价格结算，提交幂等。
- **模拟支付**：15 分钟倒计时进度；微信支付（演示）/ 支付宝（演示）；不会真实扣款。
- **我的预约**：全部 / 待支付 / 进行中 / 已完成 / 退款售后 / 已取消；分页、去支付、取消、确认完成、写评价。
- **预约详情**：五步进度、预约与联系人快照、甜点清单、费用明细、完整日志时间线、支付信息、申请退款、确认完成、星级 + 标签 + 文字评价、商家回复展示。
- **个人中心**：个人资料修改、密码修改；收货地址增删改、默认地址；我的收藏；所有页面适配 390px 触控宽度。
- **登录 / 注册**：演示账号一键填充、过期提示、登录后回跳原页面。

### 管理后台（`/admin`）

- **经营概览**：累计实收、今日实收、订单总数、待处理；近 14 天实收柱状图；订单状态环图；热销甜点 TOP5；门店实收；最新订单。
- **订单管理**：关键词 / 状态 / 取餐方式筛选；订单详情；接单开始制作 → 标记已备好 → 完成订单；退款同意 / 驳回并填写说明。
- **甜点菜单**：搜索、分类、上下架筛选；新增 / 编辑（名称、英文名、分类、售价、原价、库存、排序、图片库、标签、过敏原、储存、赏味期、描述）；首页推荐开关；上下架开关；保存即清除目录缓存。
- **预约时段**：按门店 + 日期查看自取、堂食、配送全部时段；已预约/容量进度；调整容量（不得小于已预约数）与开放状态；修改后清除对应时段缓存。
- **评价管理**：关键词 / 星级 / 状态筛选；回复 / 修改回复；隐藏 / 恢复展示；隐藏后公开接口立即不再返回。
- **用户管理**：关键词 / 角色 / 状态筛选；启用 / 停用；停用立即撤销旧令牌；不能停用当前登录账号。

### 微信小程序端（`miniprogram/`）

共 13 个页面 + 1 个共享甜点卡片组件：首页、菜单、甜点详情、预约选时段、购物袋、确认预约、订单详情、预约单、我的、登录、注册、我的收藏、收货地址。复用同一套网关 API 与演示账号，完整支持核心点餐预约旅程。

## 技术架构

```mermaid
flowchart LR
    W["Web 顾客端 / 管理后台<br/>Vue 3 + TypeScript + Pinia + Element Plus"] --> G
    M["原生微信小程序<br/>WXML / WXSS / JS"] --> G
    G["sweet-gateway :9100<br/>Spring Cloud Gateway<br/>JWT 鉴权 · 角色隔离 · 登录限流"] --> A["sweet-auth :9101<br/>账号 · 地址 · 收藏"]
    G --> C["sweet-catalog :9102<br/>分类 · 甜点 · 库存 · 评分"]
    G --> B["sweet-booking :9103<br/>门店 · 时段 · 容量预占"]
    G --> T["sweet-trade :9104<br/>购物袋 · 订单 · 支付 · 退款 · 评价 · 看板"]
    T -->|OpenFeign| A
    T -->|OpenFeign| C
    T -->|OpenFeign| B
    G -.-> R[("Redis 5 :6379 DB 2")]
    A -.-> R
    C -.-> R
    B -.-> R
    T -.-> R
    A --- DB1[("H2 文件库 + Flyway")]
    C --- DB2[("H2 文件库 + Flyway")]
    B --- DB3[("H2 文件库 + Flyway")]
    T --- DB4[("H2 文件库 + Flyway")]
```

详细设计、数据模型、Redis 键空间、状态机与接口清单见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

### 技术栈

| 层次 | 技术与版本 |
| --- | --- |
| 后端基础 | Java 17（JDK 21 可构建运行）、Spring Boot 3.3.5、Maven 3.8+ |
| 微服务 | Spring Cloud 2023.0.3、Spring Cloud Gateway、Spring Cloud OpenFeign、Spring Cloud LoadBalancer（服务地址可配置，不依赖 Nacos） |
| SSM | Spring MVC 注解控制器、Spring 事务、MyBatis 3.5.17 + `mybatis-spring-boot-starter` 3.0.4、手写 XML Mapper，无 MyBatis-Plus |
| 数据与缓存 | H2 2.2（MySQL 兼容模式）、Flyway、Redis 5.0（Spring Data Redis / Lettuce）；H2 Console 未开启 |
| 安全 | JJWT 0.12.6、BCrypt（`spring-security-crypto`）、网关可信身份头、内部接口密钥 `X-Internal-Key` |
| Web 前端 | Vue 3.5、TypeScript 5.6、Vite 5、Pinia 2、Vue Router 4、Element Plus 2.9、Axios、lucide-vue-next |
| 微信小程序 | 原生 WXML / WXSS / JS，基础库 3.6.5；零 npm 运行时依赖 |
| 验证 | Node.js 脚本（fetch）、Playwright Core + 本机 Chrome、零依赖 Redis RESP 辅助脚本、lxml（WXML 结构校验） |

### 服务端口

| 服务 | 端口 | 职责 |
| --- | --- | --- |
| `sweet-gateway` | 9100 | 唯一公开 API 入口；统一鉴权、角色校验、登录限流、路由 |
| `sweet-auth` | 9101 | 注册登录、JWT 签发、个人资料、地址、收藏、用户管理 |
| `sweet-catalog` | 9102 | 分类、甜点、公开菜单、后台菜单 CRUD、库存/评分内部接口、目录缓存 |
| `sweet-booking` | 9103 | 门店、未来 8 天时段生成、可用时段查询、内部容量预占/释放、缓存 |
| `sweet-trade` | 9104 | 购物袋、订单、支付、退款、评价、看板、幂等与超时取消 |

## 快速开始

### 环境要求

- Windows 10/11（启动脚本为 PowerShell；已写 UTF-8 BOM，兼容 Windows PowerShell 5.1 与 PowerShell 7）
- JDK 17 及以上、Maven 3.8+、Node.js 18+、npm
- **Redis 5+**，默认连接 `127.0.0.1:6379`、密码 `123456`、DB 2（与项目启动脚本保持一致）
- 不需要 MySQL / Nacos / Docker

Redis 连接可通过环境变量覆盖：

```powershell
$env:SWEET_REDIS_HOST = '127.0.0.1'
$env:SWEET_REDIS_PORT = '6379'
$env:SWEET_REDIS_PASSWORD = '你的密码'
$env:SWEET_REDIS_DATABASE = '2'
```

> 启动脚本会先探测 Redis，**Redis 不可用时给出明确报错并停止**，不会静默退化，确保交付的是真正使用 Redis 的完整模式。

### 一键启动

```powershell
cd D:\Project\sweetory
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1
```

首次或删除 jar / dist 后会自动构建；需要强制重建时：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -Rebuild
```

清空演示数据库与 Redis 项目键并回到初始种子数据：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
```

停止：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\stop.ps1
```

- 顾客端 / 管理后台入口：**http://127.0.0.1:4180**
- 网关 API：**http://127.0.0.1:9100**
- 健康检查：`http://127.0.0.1:9100/actuator/health`（其他端口 9101–9104 同理）
- 日志：`.runtime/logs/`
- 运行数据：`data/sweet-*.mv.db`（每个微服务独立数据库）

> 建议在 PowerShell 窗口直接运行启动脚本，不要把它接到 `| Out-Null` / `| Tee-Object` 这类长驻管道上；部分 Windows 终端在管道中会等待子进程释放句柄。正常交互式运行不受影响。

### 演示账号

所有账号密码均为 `123456`。

| 角色 | 账号 | 昵称 | 说明 |
| --- | --- | --- | --- |
| 顾客 | `customer` | 林小满 | 含 2 个收货地址、3 个收藏、预置购物袋与 12 笔历史订单/预约 |
| 顾客 | `summer` | 苏禾 | 第二顾客，用于演示公开评价与多用户归属校验 |
| 管理员 | `admin` | 甜序主理人 | 登录后进入 `/admin` 经营概览 |

其他预置数据：15 款甜点、5 个分类、3 家门店（云栖店 / 运河店 / 滨江店）、8 天时段模板（每店每日 14 个时段）、19 笔历史/演示订单、12 条评价。支付均为**演示模拟支付**，不会产生真实扣款。

## 微信小程序端

### 在微信开发者工具中运行

1. 启动完整后端（`scripts/start.ps1`），确保网关 `http://127.0.0.1:9100` 可访问。
2. 打开微信开发者工具 → 导入项目 → 选择目录 `D:\Project\sweetory\miniprogram`。
3. 项目已配置 `appid: touristappid`（游客/测试号）、`urlCheck: false`、基础库 `3.6.5`；本地调试可直接请求 `http://127.0.0.1:9100`。如开发者工具要求选择 AppID，请选择「测试号」或替换为自己的 AppID。
4. 真机预览时，把 `miniprogram/config.js` 的 `API_BASE` 改为电脑局域网 IP（如 `http://192.168.1.20:9100`），并在微信公众平台配置 request 合法域名（或开发版打开「不校验合法域名」）；电脑防火墙需允许 9100 入站。

### 小程序已实现页面

`pages/index`（首页）、`pages/menu`（菜单）、`pages/detail`（详情）、`pages/booking`（选时段）、`pages/cart`（购物袋）、`pages/checkout`（确认预约）、`pages/order-detail`（订单详情/支付/退款/完成/评价）、`pages/orders`（预约单）、`pages/mine`（我的）、`pages/login`、`pages/register`、`pages/favorites`、`pages/addresses`；共享组件 `components/dessert-card`。

设计上与 Web 端同源：暖米色底、酒红主色、衬线标题、圆角卡片、2 列甜点网格、原生 TabBar 图标（本地 PNG，已附带）。主要交互使用本地存储保持预约草稿、登录态与账号信息，不在小程序里重复实现管理后台（管理后台定位为电脑 Web 端）。

### 小程序验证方式与边界

- 静态校验（`qa/validate-miniprogram.mjs` + `qa/validate-wxml.py`）：13 个页面、1 个组件、21 个 JS、16 个 JSON、14 个 WXML、15 个 WXSS、132 个事件绑定、17 个 `wx.showModal` 按钮文案长度检查（`confirmText` / `cancelText` 均不超过微信限制的 4 个字符）；检查 JS 语法、JSON、WXML 标签闭合/`wx:elif` 邻接/mustache、事件处理函数是否存在、WXSS 花括号、图片及 TabBar 图标资源 — **全部通过**。
- 页面逻辑集成测试（`qa/miniprogram-logic-test.mjs`）：在 Node 中模拟 `wx.request` / 存储 / 弹窗 / 跳转，加载真实页面 JS 并请求真实网关，走通登录、菜单加购、详情收藏与数量、预约、购物袋、结算下单、支付、管理员流转、确认完成、评价、订单列表、收藏、地址、个人中心、退出登录与本地令牌清理 — **35 项通过**。
- **未做的部分**：本机没有安装微信开发者工具，因此没有在微信模拟器/真机里做 WXML/WXSS 像素级渲染与原生 API 实机验证；代码层面已尽可能遵循原生规范，但首次导入微信开发者工具时仍建议检查样式兼容性与开发者工具提示。微信登录/微信支付未接入真实开放平台，只提供账号登录与模拟支付，这是演示项目的明确边界。

## 项目结构

```text
sweetory/
├─ pom.xml                     Maven 父工程（6 个模块）
├─ backend/
│  ├─ sweet-common/            统一响应 R、BizException、JWT、分页、内部密钥校验、全局异常处理
│  ├─ sweet-gateway/           Spring Cloud Gateway、JWT 鉴权、登录限流、可选路由配置
│  ├─ sweet-auth/              账号 / 地址 / 收藏 / 用户管理 + Redis 安全
│  ├─ sweet-catalog/           分类 / 甜点 / 库存 / 评分 + Redis 目录缓存
│  ├─ sweet-booking/           门店 / 时段生成 / 容量占用释放 + Redis 时段缓存
│  └─ sweet-trade/             购物袋 / 订单 / 支付 / 退款 / 评价 / 看板 + Feign + Redis 幂等/到期队列
├─ frontend/                   Vue 3 + TypeScript 顾客端与管理后台（双端共用一个 SPA）
│  ├─ src/views/               首页、菜单、详情、预约、购物袋、结算、支付、订单、账户…
│  ├─ src/views/admin/         经营概览、订单、订单详情、甜点、时段、评价、用户
│  ├─ src/components/          通用组件（BookingPicker、DessertCard、AddressDialog…）
│  ├─ src/layouts/             PublicLayout、AdminLayout
│  ├─ src/stores/              Pinia：user、cart、booking 草稿
│  └─ public/images/           本地化 Unsplash 甜点/空间图片及 SOURCES.json
├─ miniprogram/                原生微信小程序（13 页面 + 组件 + 本地图片/图标）
├─ scripts/
│  ├─ start.ps1                探测 Redis → 构建 → 启动 5 服务 + 前端 → 健康检查 → 打印入口
│  ├─ stop.ps1                 按 `.runtime/pids` 安全停止
│  └─ redis-helper.mjs         零依赖 RESP 客户端：probe / flush-namespace
├─ qa/                         API/Redis、超时取消、Playwright E2E、管理后台 UI、移动端、MP 校验脚本
├─ docs/                       架构文档、验证记录、界面截图
├─ data/                       H2 运行库（ResetData 时清理）
└─ .runtime/                   启动日志与 PID
```

## 核心业务规则

- **预约时段**：每店每天 14 个模板时段（自取 5 × 12 单、堂食 4 × 3 桌、配送 5 × 6 单），只开放今天起 8 天；当天时段需留出 15 分钟准备时间。服务启动时和每日 00:05 自动补齐新一天。时段名额按实际成功下单占用；待支付超时、取消、退款通过都会释放。
- **库存**：通过 `UPDATE ... WHERE stock >= ? AND status = 1` 原子扣减；下单失败时按已扣减项逆序回补；取消待支付、退款通过、超时取消回补库存。同一商品库存不会超卖。
- **金额**：商品快照价格之和为甜点小计；同城配送未满 88 元收 6 元配送费，满 88 元免配送费；到店自取、到店享用无配送费。金额全部在服务端按实时菜单重新计算，不信任前端传入的价格。
- **订单状态机**：
  `PENDING_PAYMENT → PAID → PREPARING → READY → COMPLETED`
  旁路：`PENDING_PAYMENT → CANCELLED`（用户取消 / 超时自动取消）、`PAID → REFUNDING → REFUNDED`（管理员通过）、`REFUNDING → PAID`（管理员驳回）。`PREPARING` 之后顾客不能自助退款。
- **幂等下单**：前端每次提交生成 `Idempotency-Key`，Redis `SET NX` 占位；相同键重复提交返回原订单，不重复扣库存/时段；Redis 暂时异常时仍由数据库唯一约束 `(user_id, idempotency_key)` 兜底。
- **未支付超时**：默认 15 分钟。`sweet-trade` 每 20 秒读取 Redis ZSET 到期成员，取消订单、释放时段、回补库存、写 `AUTO_CANCELLED` 日志；Redis ZSET 丢失时会用数据库 `created_at < cutoff` 扫描兜底。
- **评价**：仅已完成且未评价的订单可评价一次；1–5 星 + 2–600 字内容 + 最多 4 个标签；写入后同步累加相关甜点的评分计数；管理员可回复、隐藏/恢复；公开评价脱敏昵称（如「林**」）且不返回订单号。
- **预约时段缓存**：Redis 缓存 180 秒；后台修改容量/状态、预占或释放时立即删对应 key；公开查询时若当日已过开始时间会自动过滤过期时段。

## Redis 应用

所有键统一使用前缀 `sweetory:`，DB 2，`-ResetData` 按前缀清理，不触碰其他项目键。

| 键模式 | 类型 / TTL | 用途 |
| --- | --- | --- |
| `sweetory:gateway:login-rate:<ip>:<minute>` | String / 75s | 网关按 IP 每分钟登录、注册限流（默认 40） |
| `sweetory:auth:login:fail:<account>` | String / 600s | 连续 5 次密码错误锁定账号 10 分钟，成功登录清除 |
| `sweetory:auth:revoked:<jti>` | String / 令牌剩余有效期 | 退出登录后单令牌撤销 |
| `sweetory:auth:user-revoked:<userId>` | String / JWT TTL + 1h | 改密、账号被停用后使旧令牌全部失效 |
| `sweetory:catalog:categories` | String(JSON) / 10 分钟 | 分类读缓存 |
| `sweetory:catalog:dessert:<id>` | String(JSON) / 5 分钟 | 甜点详情读缓存；后台写操作清除 `sweetory:catalog:*` |
| `sweetory:booking:slots:<storeId>:<date>:<mode>` | String(JSON) / 180s | 可预约时段读缓存；容量变化立即失效 |
| `sweetory:trade:idem:<userId>:<key>` | String / 30 分钟 | 下单幂等占位（PENDING）与订单 ID 映射 |
| `sweetory:trade:unpaid` | ZSET / 无固定过期 | 未支付订单到期时刻分数；支付/取消移除，定时任务消费 |

## 验证结果

详细记录见 [docs/VERIFICATION.md](docs/VERIFICATION.md)，测试脚本均在 `qa/`。

| 验证 | 结果 |
| --- | --- |
| Maven 多模块构建（5 个可执行 jar + common） | 通过（JDK 21 / release 17） |
| `vue-tsc --noEmit && vite build` | 通过 |
| 后端 API + Redis 专项 `qa/api-test.mjs` | **99 项通过** |
| 未支付订单超时自动取消 `qa/expiry-test.mjs`（1 分钟专用启动） | **13 项通过**（实际等待 65.7 秒） |
| Playwright 顾客-管理员端到端 `qa/e2e.mjs` | **28 项通过**，控制台/请求 0 异常 |
| Playwright 管理后台交互 `qa/admin-ui-test.mjs` | **15 项通过** |
| Playwright 移动端 Web `qa/mobile-pass.mjs` | **19 项通过**（390px，全部页面无横向溢出） |
| 小程序静态校验 | 13 页面 / 1 组件 / 132 事件绑定 / 17 个弹窗按钮文案，全部通过 |
| 小程序页面逻辑 + 真实 API 集成 `qa/miniprogram-logic-test.mjs` | **35 项通过** |
| 公开页面与后台 26 个视图浏览器巡检 | 0 控制台错误、0 失败请求 |

运行测试（API 测试会改动演示数据，跑完可 `-ResetData` 回到初始）：

```powershell
# 推荐：纯净数据 + 正常 15 分钟超时
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
node qa\api-test.mjs
node qa\e2e.mjs                  # 会创建一笔订单/评价，建议先重置
node qa\admin-ui-test.mjs        # 会新增一款验收甜点，跑完请重置
node qa\mobile-pass.mjs

# 小程序静态校验与页面逻辑
node qa\validate-miniprogram.mjs
& "C:\Users\my188\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" qa\validate-wxml.py
node qa\miniprogram-logic-test.mjs

# 超时取消专项：先以 1 分钟超时重启并重置（该环境变量只影响本次启动）
$env:SWEET_UNPAID_MINUTES = '1'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
node qa\expiry-test.mjs
Remove-Item Env:\SWEET_UNPAID_MINUTES
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start.ps1 -ResetData
```

## 已知边界

1. **支付为演示**：不接入微信支付/支付宝真实商户与回调，不产生真实扣款；退款也只做状态与演示流水，不发生资金流。
2. **小程序未在微信开发者工具内实机编译**：本机没有微信开发者工具；已做静态校验和真实 API 的页面逻辑集成测试，但不宣称像素级/真机渲染验证。首次导入开发者工具时请检查基础库与少量 CSS（如 `gap`、`fit-content`）兼容性。
3. **分布式一致性是最终一致/Saga 式补偿**：下单时先 Feign 预占时段，再扣减库存，任一步失败执行补偿释放/回补；没有引入 Seata 等分布式事务中间件。极端网络超时下可能出现需要人工对账的悬挂预留，生产环境应加幂等重试、本地消息表与对账任务。
4. **单实例假设**：H2 文件库与 `SlotInitializer` 定时补时段按单实例设计；多实例部署需切换 MySQL、增加唯一约束冲突处理、分布式锁/调度，并把 Feign 直连地址替换为注册中心/服务发现。
5. **无 Nacos**：本项目沿用 Spring Cloud Gateway + OpenFeign，但服务地址用静态配置（`SWEET_AUTH_URL` 等），不引入 Nacos；参考项目中的 Nacos 思路由轻量配置替代。
6. **未开启 Swagger/Knife4j**：接口文档以 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 的接口清单与测试脚本为准。

## 参考项目映射与素材说明

| 参考项目 | 提取的技术 / 思路 | 在甜序中的落点 |
| --- | --- | --- |
| `JavaProject01/mall-microservice-*` | Spring Cloud Gateway、独立业务服务、统一 R、JWT、OpenFeign、Redis 安全增强、Vue 3 + Element Plus 管理端 | `sweet-gateway`、`sweet-auth/catalog/booking/trade`、`sweet-common`、`frontend` 管理后台 |
| `source/sky-take-out` + `source/mp-weixin` + `source/project-rjwm-admin-vue-ts` + `springcache-demo` | SSM/MyBatis、Redis 缓存与定时任务、原生外卖小程序交互、Vue 管理端、分页/统一异常/常量设计 | MyBatis XML Mapper、H2 + Flyway 种子、`miniprogram/` 原生页面、`sweet-trade` 定时任务与日志、Redis 缓存/限流 |
| `yihu-homecare` | 已验证的微服务多模块工程结构、H2 + Flyway、Feign 补偿、启动/停止/重置脚本、Redis 降级与验收方法、响应式视觉规范 | Maven 多模块、`scripts/start.ps1` / `stop.ps1` / `redis-helper.mjs`、H2+Flyway、Playwright 验收体系、可访问的界面设计 |

三个参考目录中的业务代码未被复制为甜序业务；只在结构模式、工程脚本与依赖版本选型上继承与重构，主题、数据模型、接口、前端与管理后台均为本项目新写。

`frontend/public/images/` 的甜点与空间照片下载自 Unsplash，用于本项目演示，原始图片 ID 与来源链接见该目录 `SOURCES.json`；商品名称/文案、品牌「甜序 Sweetory」、门店与人物均为虚构。TabBar 图标为本项目脚本生成的本地 PNG。字体使用系统字体，无运行期外部资源依赖。
