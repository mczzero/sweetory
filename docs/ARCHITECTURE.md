# 甜序 Sweetory 架构设计

## 1. 设计目标

甜序围绕「手作甜点点餐 + 预约到店」展开：一份订单不仅是购买若干甜点，还同时占用了某个门店、某个日期、某种享用方式（到店自取 / 到店享用 / 同城配送）的一个时段名额。因此系统需要同时保证：

1. 菜单与价格在服务端权威计算；
2. 甜点库存与预约时段容量不超卖；
3. 多个跨服务步骤失败时能回滚已占用的资源；
4. 待支付订单到期后自动释放资源；
5. 顾客端、管理后台、小程序端复用同一套 REST API。

## 2. 服务拆分

| 模块 | 端口 | 数据表（Flyway 管理） | 对外公开接口 | 内部/管理接口 |
| --- | --- | --- | --- | --- |
| `sweet-gateway` | 9100 | 无（Redis） | 全部 `/api/**` 的统一入口 | 无 |
| `sweet-auth` | 9101 | `app_user`、`address`、`favorite` | `/api/auth/login`、`/register`；登录后 `/me`、`/password`、`/addresses/**`、`/favorites/**` | `/internal/auth/**`、`/api/auth/admin/users/**` |
| `sweet-catalog` | 9102 | `category`、`dessert` | `/api/catalog/home`、`/categories`、`/desserts`、`/desserts/{id}` | `/internal/catalog/desserts/**`、`/api/catalog/admin/desserts/**` |
| `sweet-booking` | 9103 | `store`、`booking_slot`、`slot_reservation` | `/api/booking/stores`、`/availability` | `/internal/booking/(reserve|release)`、`/api/booking/admin/slots/**` |
| `sweet-trade` | 9104 | `cart_item`、`sweet_order`、`order_item`、`order_log`、`payment_record`、`review` | `/api/trade/reviews**` | `/api/trade/orders/**`、`/api/trade/cart/**`、`/api/trade/admin/**` |

**公共层 `sweet-common`**：`R<T>` 统一响应、`PageResult<T>`、`BizException`、`JwtUtils` / `JwtPayload`、`InternalGuard`、`CommonExceptionHandler`。

### 为什么是 SSM

SSM 通常指 Spring + Spring MVC + MyBatis。本项目每个业务服务：

- 使用 Spring Boot 作为装配与运行容器（Spring 事务 `@Transactional`、依赖注入、事件、定时任务）；
- 控制器使用标准 Spring MVC 注解（`@RestController`、`@RequestMapping`、`@Valid`、`@RequestBody`…），全局异常由 `@RestControllerAdvice` 统一处理；
- 持久层使用 MyBatis Mapper 接口 + `resources/mapper/*.xml` 手写 SQL（动态条件 `choose/where/if`、自增主键 `useGeneratedKeys`、`@Param` 绑定），**没有使用 MyBatis-Plus**；
- 数据库使用 H2 2.2 的 MySQL 兼容模式（`MODE=MySQL`），由 Flyway 执行版本化 DDL 与种子数据。

## 3. 请求链路与安全

### 3.1 网关

`AuthGlobalFilter`（order=-100）对所有非公开路由：

1. 校验 `Authorization: Bearer <JWT>` 的签名、签发者与过期时间（JJWT 0.12.6，HMAC-SHA，密钥至少 32 字节）；
2. 管理员路径 `/api/{auth,catalog,booking,trade}/admin/**` 要求 `role=ADMIN`，普通用户访问返回 HTTP 403；
3. Reactor Redis 校验 `sweetory:auth:revoked:<jti>` 与 `sweetory:auth:user-revoked:<userId>`；
4. 删除请求里所有不可信的 `X-User-*` / `X-Internal-Key`，再写入可信请求头：`X-User-Id`、`X-User-Name`、`X-User-Role`、`X-User-Jti`、`X-User-Issued-At`、`X-User-Expires-At`；
5. 公开 GET 路由在转发前也会剥离身份头，避免外部伪造身份。

`LoginRateLimitFilter`（order=-200）对 POST `/api/auth/login` 与 `/api/auth/register` 按 IP 做固定一分钟窗口计数（默认 40 次/分钟，可 `SWEET_LOGIN_RATE_LIMIT` 覆盖），超限返回 HTTP 429。

### 3.2 下游服务

- 业务控制器从 `X-User-Id` 等请求头取身份；用户端订单、地址等接口必须校验资源归属，不属于本人时按 404 处理，避免枚举。
- 内部接口 `/internal/**` 不经网关路由，并校验 `X-Internal-Key`（常量时间比较）；Feign 客户端调用时自动携带配置的密钥。
- 密码使用 BCrypt 摘要，`AppUser.passwordHash` 标注 `@JsonIgnore`，任何响应都不会返回摘要。
- 公开评价接口只返回脱敏昵称（如「林**」）、不含订单号、状态为 null；隐藏评价不返回。
- 业务异常采用统一响应 `code != 200`（HTTP 200），网关鉴权/限流使用真实 HTTP 401/403/429；Axios 与小程序请求封装都同时处理两种形态。

### 3.3 下单时序

```mermaid
sequenceDiagram
    autonumber
    participant U as 顾客端 / 小程序
    participant G as sweet-gateway
    participant T as sweet-trade
    participant A as sweet-auth
    participant C as sweet-catalog
    participant B as sweet-booking
    participant R as Redis
    U->>G: POST /api/trade/orders + Idempotency-Key
    G->>T: 转发可信用户头
    T->>R: SET NX trade:idem:{userId}:{key} PENDING
    T->>A: GET /internal/auth/users/{id} / addresses/{id}（Feign）
    T->>C: GET /internal/catalog/desserts/{id}（实时价格/库存）
    T->>B: POST /internal/booking/reserve（按 slotId 原子占容量）
    B-->>T: 门店/时段快照（校验门店、方式一致）
    loop 每个购物袋商品
        T->>C: POST /internal/catalog/desserts/{id}/deduct（stock >= qty 原子扣减）
    end
    T->>T: 写 sweet_order / order_item / order_log；删除已选购物袋
    T->>R: ZADD trade:unpaid expireAt orderId；幂等键写订单 ID
    T-->>U: 订单（PENDING_PAYMENT）
    alt 任一步骤抛异常
        T->>B: POST /internal/booking/release（补偿）
        T->>C: POST /internal/catalog/desserts/{id}/restore（逆序补偿已扣项）
        T->>R: DEL trade:idem 占位
        T-->>U: 统一错误码（409/503 等）
    end
```

**关于一致性**：跨服务资源占用不是 XA/Seata 分布式事务，而是「预占 → 本地事务落单 → 失败补偿」的 Saga 式流程。读取商品与地址在预占之前失败时不会占用任何资源；时段预占失败时库存尚未扣减；库存扣减中途失败时，catch 中释放时段并逆序回补已扣库存。支付、退款等本地状态变更通过条件 UPDATE（例如 `WHERE status='PENDING_PAYMENT'`）防止并发重复；远端释放/回补接口按业务保持幂等或仅由确定的状态迁移触发。

## 4. 订单状态机

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: 创建订单（占用时段与库存）
    PENDING_PAYMENT --> PAID: 模拟支付成功
    PENDING_PAYMENT --> CANCELLED: 用户取消 / 超时自动取消（释放资源）
    PAID --> PREPARING: 管理员接单开始制作
    PREPARING --> READY: 管理员标记已备好
    READY --> COMPLETED: 顾客确认 / 管理员完成
    PAID --> REFUNDING: 顾客申请退款（开始制作前）
    REFUNDING --> REFUNDED: 管理员同意（释放资源）
    REFUNDING --> PAID: 管理员驳回
    COMPLETED --> [*]
    CANCELLED --> [*]
    REFUNDED --> [*]
```

- 状态迁移均使用条件更新（`WHERE id=? AND status=?`），影响行数为 0 时返回 409 并提示刷新，避免并发下重复扣减/重复流转。
- 已支付订单只有在 `PAID`（未开始制作）时可申请退款；`PREPARING/READY/COMPLETED` 阶段顾客端申请退款返回 409，引导联系门店。
- 每笔评价唯一绑定 `order_id`（同时数据库唯一约束 + `reviewed` 条件更新），重复评价返回 409。

## 5. 数据模型

| 服务 | 表 | 关键字段 / 说明 |
| --- | --- | --- |
| auth | `app_user` | `username` 唯一；`password_hash`；`nickname`、`phone`、`role`（USER/ADMIN）、`status`、`last_login_at` |
| auth | `address` | `user_id`、`contact_name`、`phone`、`region`、`detail`、`tag`、`is_default`（同一用户仅一个默认） |
| auth | `favorite` | 唯一约束 `(user_id, product_id)`，跨服务只保存 productId（无物理外键） |
| catalog | `category` | 名称、英文名、`icon_key`、简介、排序、状态 |
| catalog | `dessert` | 分类、名称、英文名、副标题、描述、价格/原价、图片、标签、过敏原、储存、赏味期、库存、销量、推荐、上下架、排序、`rating_sum` / `rating_count` |
| booking | `store` | 三家虚构门店：名称、简称、区域、地址、电话、营业时间、简介、标签、主题、排序 |
| booking | `booking_slot` | 唯一约束 `(store_id, slot_date, slot_mode, start_time)`；`capacity`、`booked`、`status` |
| booking | `slot_reservation` | `order_no` 唯一；保存时段快照、`units`、`status`（LOCKED/RELEASED）；供幂等占用与释放 |
| trade | `cart_item` | 唯一约束 `(user_id, product_id)`；`quantity`、`selected` |
| trade | `sweet_order` | 订单号、用户、状态、取餐方式、门店/时段/地址/联系人快照、各项金额、支付/退款/取消/评价标记、`idempotency_key`；唯一约束 `(user_id, idempotency_key)` |
| trade | `order_item` | 下单时商品快照：名称、副标题、图片、单价、数量、小计、分类名 |
| trade | `order_log` | 时间线：action、title、detail、operator；用于详情页进度 |
| trade | `payment_record` | 支付流水号、金额、方式、状态（演示 SUCCESS） |
| trade | `review` | `order_id` 唯一；用户、评分、内容、标签、回复、回复时间、显示状态 |

数据库文件位于 `data/sweet-auth.mv.db`、`sweet-catalog.mv.db`、`sweet-booking.mv.db`、`sweet-trade.mv.db`。各服务使用独立数据库，服务之间只通过 Feign 内部 API 交互，不跨库 JOIN。

## 6. Redis 键空间

前缀固定 `sweetory:`，DB 2，启动脚本 `-ResetData` 通过 `SCAN + DEL` 清理该前缀。

| 键 | 写入方 | 读取/消费方 | TTL | 失效时机 |
| --- | --- | --- | --- | --- |
| `gateway:login-rate:<ip>:<minute>` | gateway `LoginRateLimitFilter` | gateway | 75s | 自然过期；超 40 返回 429 |
| `auth:login:fail:<account>` | auth `RedisSecurityService` | auth 登录 | 600s | 成功登录时 DEL；第 5 次后返回 423 |
| `auth:revoked:<jti>` | auth 退出登录 | gateway | 令牌剩余秒数 | 自然过期 |
| `auth:user-revoked:<userId>` | auth 改密 / 管理员停用 | gateway | JWT TTL + 3600s | 比较令牌 `iatMs` 与撤销时间戳 |
| `catalog:categories` | catalog 首次公开读取 | catalog | 10 分钟 | 后台甜点创建/更新/上下架/推荐/扣减/回补/评分时清除 `catalog:*` |
| `catalog:dessert:<id>` | catalog 公开详情读取 | catalog | 5 分钟 | 同上 |
| `booking:slots:<storeId>:<date>:<mode>` | booking 公开时段查询 | booking | 180s | 预占/释放、后台调整容量或状态时删除单个键；公开查询时动态过滤已过期时段 |
| `trade:idem:<userId>:<key>` | trade 创建订单 | trade 创建订单 | 1800s（默认） | 占位 PENDING → 订单 ID；失败时 DEL；相同键返回原订单 |
| `trade:unpaid`（ZSET） | trade 创建订单 | `UnpaidOrderTask` 每 20s | 无 | 支付/取消/自动取消时 ZREM；分数=到期 epoch 毫秒 |

所有 Redis 增强读取都包在 try/catch 中：缓存未命中或 Redis 暂时异常时回源数据库，登录限流/令牌撤销失败会记录日志并放行无状态 JWT。**启动脚本层面要求 Redis 可用**，因此正常交付模式下这些键都真实写入并生效；降级只是代码健壮性，不是默认运行模式。

## 7. 接口清单

> 说明：除特别标注外，业务接口返回统一信封 `{code,message,data,timestamp}`；登录后请求需带 `Authorization: Bearer <token>`；下表省略 `/api` 前缀中的模块前缀。管理接口均需 ADMIN 角色。更准确的字段与校验以各服务 Controller/DTO 为准。

### 账号 `/api/auth`

| 方法与路径 | 说明 |
| --- | --- |
| `POST /login`、`POST /register` | 登录 / 注册（公开；网关登录限流） |
| `POST /logout` | 将当前 JWT 的 jti 加入 Redis 撤销名单 |
| `GET /me`、`PUT /me`、`PUT /password` | 当前用户资料 / 修改资料 / 修改密码（撤销旧令牌） |
| `GET/POST /addresses`、`PUT/DELETE /addresses/{id}`、`PUT /addresses/{id}/default` | 收货地址 CRUD / 设为默认 |
| `GET /favorites`、`POST/DELETE /favorites/{productId}` | 收藏 ID 列表 / 收藏 / 取消收藏 |
| `GET /admin/users`、`PUT /admin/users/{id}/status` | 管理员用户分页 / 启用停用（撤销旧令牌） |
| `GET /internal/auth/users/{id}`、`/addresses/{id}` | Feign 内部读取（需内部密钥，网关不路由） |

### 甜点目录 `/api/catalog`

| 方法与路径 | 说明 |
| --- | --- |
| `GET /home`、`GET /categories`、`GET /desserts`、`GET /desserts/{id}` | 公开首页聚合 / 分类 / 菜单分页（分类、关键词、排序、推荐筛选）/ 详情（5 分钟缓存，下架返回 404） |
| `GET /admin/desserts`、`POST /admin/desserts`、`PUT /admin/desserts/{id}` | 后台菜单分页 / 新增 / 编辑 |
| `PUT /admin/desserts/{id}/status`、`PUT /admin/desserts/{id}/featured` | 上下架 / 首页推荐 |
| `GET /internal/catalog/desserts/{id}`、`POST .../{id}/deduct`、`POST .../{id}/restore`、`POST .../{id}/rating`、`POST .../{id}/sales` | 内部读取、原子扣减、回补、评价评分累加、支付销量累加 |

### 预约 `/api/booking`

| 方法与路径 | 说明 |
| --- | --- |
| `GET /stores`、`GET /availability?storeId=&date=&mode=` | 公开门店列表 / 某日可预约时段（日期范围今天起 8 天，模式 PICKUP/DINE_IN/DELIVERY） |
| `GET /admin/slots?storeId=&date=` | 后台查看某门店某日全部时段（返回 store、date、slots） |
| `PUT /admin/slots/{id}` | 调整容量与开放状态（capacity ≥ booked） |
| `POST /internal/booking/reserve`、`POST /internal/booking/release` | Feign 内部预占（orderNo 幂等）/ 释放；均写 `slot_reservation` 并更新缓存 |

### 交易 `/api/trade`

| 方法与路径 | 说明 |
| --- | --- |
| `GET /cart`、`POST /cart/items`、`PUT/DELETE /cart/items/{productId}`、`PUT /cart/select-all` | 购物袋读取（商品实时信息合并）/ 加购 / 改数量或选中态 / 移除 / 全选或全不选 |
| `POST /orders`（Header `Idempotency-Key`） | 创建订单：校验预约、地址、实时库存与价格；占时段 → 扣库存 → 落单 → 清购物袋 → 登记 ZSET |
| `GET /orders`、`GET /orders/{id}` | 当前用户订单分页（状态支持 `ACTIVE` = PAID/PREPARING/READY、`AFTER_SALE` = REFUNDING/REFUNDED 分组）/ 归属校验详情 |
| `POST /orders/{id}/pay`、`/cancel`、`/refund`、`/complete`、`/review` | 模拟支付 / 取消待支付 / 申请退款 / 确认完成 / 提交评价 |
| `GET /reviews?productId=&limit=`、`GET /reviews/featured` | 公开评价（脱敏、隐藏订单号）/ 精选评价（按评分倒序） |
| `GET /admin/dashboard` | 看板：统计、14 天实收趋势、状态分布、取餐方式分布、TOP5、门店实收、最新订单 |
| `GET /admin/orders`、`GET /admin/orders/{id}` | 后台订单分页（关键词/状态/取餐方式）/ 详情 |
| `POST /admin/orders/{id}/start`、`/ready`、`/complete` | 制作流转 |
| `POST /admin/orders/{id}/refund/approve`、`/refund/reject` | 退款审核（通过释放资源；驳回恢复 PAID） |
| `GET /admin/reviews`、`PUT /admin/reviews/{id}/reply`、`PUT /admin/reviews/{id}/status` | 评价分页 / 回复 / 隐藏恢复 |

## 8. 关键实现位置

| 关注点 | 代码 |
| --- | --- |
| 统一响应与异常 | `backend/sweet-common/src/main/java/com/sweetory/common/**` |
| 网关鉴权 / 限流 | `backend/sweet-gateway/src/main/java/com/sweetory/gateway/filter/**`、`service/GatewayRedisService.java` |
| 登录失败锁定 / 令牌撤销 | `backend/sweet-auth/src/main/java/com/sweetory/auth/service/RedisSecurityService.java` |
| 目录缓存 / 原子扣减 | `backend/sweet-catalog/src/main/java/com/sweetory/catalog/service/CatalogService.java` |
| 时段生成 / 预占释放 / 缓存 | `backend/sweet-booking/src/main/java/com/sweetory/booking/service/BookingService.java` |
| 下单编排与补偿 | `backend/sweet-trade/src/main/java/com/sweetory/trade/service/OrderService.java` |
| 超时取消 | `OrderExpiryService.java`、`UnpaidOrderTask.java` |
| 评价与回复 | `ReviewService.java` |
| 看板聚合 | `DashboardService.java`、`OrderMapper.xml` |
| 启动脚本 | `scripts/start.ps1`、`scripts/stop.ps1`、`scripts/redis-helper.mjs` |
| Web 预约选择器 | `frontend/src/components/BookingPicker.vue` |
| Web 用户/管理后台路由 | `frontend/src/router/index.ts` |
| 小程序页面 | `miniprogram/pages/**`、`miniprogram/utils/**` |

## 9. 部署与扩展建议

- 生产化时把 H2 文件库替换为 MySQL 8（每服务独立 schema），Flyway 迁移可沿用 MySQL 语法；调整 `spring.datasource.*`。
- 服务地址从环境变量 `SWEET_AUTH_URL` / `SWEET_CATALOG_URL` / `SWEET_BOOKING_URL` 改为 Nacos 或 Kubernetes Service；`sweet-trade` 的 Feign URL 已支持通过 `sweet.services.*` 配置覆盖。
- 把 JWT 密钥 `SWEET_JWT_SECRET`、内部密钥 `SWEET_INTERNAL_KEY`、Redis 密码改为安全注入；默认值仅用于本地演示。
- 高并发下开启 Redis 原子操作 + 数据库约束双保险；时段与库存的扣减已使用条件 UPDATE，可进一步加 Redis 预扣与本地消息表实现可重试的最终一致性。
- 管理后台应限制来源 IP 或接入统一身份中心；当前角色隔离在网关实现，管理接口需 ADMIN。
- 小程序发布前把 `touristappid` 替换为正式 AppID、配置 HTTPS 合法域名、接入真实微信登录/支付；处理当前已知的样式兼容性检查。
