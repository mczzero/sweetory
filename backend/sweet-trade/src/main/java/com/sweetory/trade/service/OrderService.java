package com.sweetory.trade.service;

import com.sweetory.common.BizException;
import com.sweetory.common.PageResult;
import com.sweetory.trade.client.*;
import com.sweetory.trade.client.RemoteModels.*;
import com.sweetory.trade.dto.*;
import com.sweetory.trade.entity.*;
import com.sweetory.trade.mapper.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Slf4j
@Service
public class OrderService {
    public static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    public static final Set<String> FULFILLMENTS = Set.of("PICKUP", "DINE_IN", "DELIVERY");
    public static final Set<String> STATUSES = Set.of(
            "PENDING_PAYMENT", "PAID", "PREPARING", "READY", "COMPLETED", "CANCELLED", "REFUNDING", "REFUNDED");
    public static final Set<String> USER_FILTERS = Set.of(
            "PENDING_PAYMENT", "ACTIVE", "COMPLETED", "AFTER_SALE", "CANCELLED");
    private static final Set<String> PAY_METHODS = Set.of("WECHAT", "ALIPAY");
    private static final DateTimeFormatter NO_FORMAT = DateTimeFormatter.ofPattern("yyyyMMddHHmmssSSS");

    private final OrderMapper orderMapper;
    private final OrderItemMapper itemMapper;
    private final OrderLogMapper logMapper;
    private final PaymentRecordMapper paymentMapper;
    private final ReviewMapper reviewMapper;
    private final CartItemMapper cartItemMapper;
    private final AuthClient authClient;
    private final CatalogClient catalogClient;
    private final BookingClient bookingClient;
    private final RemoteSupport remoteSupport;
    private final TradeRedisService redisService;
    private final OrderExpiryService expiryService;
    private final String internalKey;
    private final int unpaidMinutes;
    private final long idempotencySeconds;

    public OrderService(OrderMapper orderMapper, OrderItemMapper itemMapper, OrderLogMapper logMapper,
                        PaymentRecordMapper paymentMapper, ReviewMapper reviewMapper, CartItemMapper cartItemMapper,
                        AuthClient authClient, CatalogClient catalogClient, BookingClient bookingClient,
                        RemoteSupport remoteSupport, TradeRedisService redisService, OrderExpiryService expiryService,
                        @Value("${app.internal-key}") String internalKey,
                        @Value("${app.unpaid-minutes:15}") int unpaidMinutes,
                        @Value("${app.idempotency-seconds:1800}") long idempotencySeconds) {
        this.orderMapper = orderMapper;
        this.itemMapper = itemMapper;
        this.logMapper = logMapper;
        this.paymentMapper = paymentMapper;
        this.reviewMapper = reviewMapper;
        this.cartItemMapper = cartItemMapper;
        this.authClient = authClient;
        this.catalogClient = catalogClient;
        this.bookingClient = bookingClient;
        this.remoteSupport = remoteSupport;
        this.redisService = redisService;
        this.expiryService = expiryService;
        this.internalKey = internalKey;
        this.unpaidMinutes = Math.max(1, unpaidMinutes);
        this.idempotencySeconds = Math.max(60, idempotencySeconds);
    }

    public PageResult<SweetOrder> userOrders(Long userId, String status, int page, int size) {
        OrderQuery query = buildQuery(userId, null, null, null, page, size);
        query.setStatus(normalizeOptional(status, USER_FILTERS, "订单状态"));
        List<SweetOrder> orders = orderMapper.findPage(query);
        for (SweetOrder order : orders) {
            order.setItems(itemMapper.findByOrderId(order.getId()));
        }
        return PageResult.of(orders, orderMapper.countPage(query), query.getOffset() / query.getSize() + 1, query.getSize());
    }

    public PageResult<SweetOrder> adminOrders(String keyword, String status, String fulfillment, int page, int size) {
        OrderQuery query = buildQuery(null, keyword, status, fulfillment, page, size);
        List<SweetOrder> orders = orderMapper.findPage(query);
        for (SweetOrder order : orders) {
            order.setItems(itemMapper.findByOrderId(order.getId()));
        }
        return PageResult.of(orders, orderMapper.countPage(query), query.getOffset() / query.getSize() + 1, query.getSize());
    }

    private OrderQuery buildQuery(Long userId, String keyword, String status, String fulfillment, int page, int size) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(30, Math.max(1, size));
        OrderQuery query = new OrderQuery();
        query.setUserId(userId);
        query.setKeyword(keyword == null || keyword.isBlank() ? null : keyword.trim());
        query.setStatus(normalizeOptional(status, STATUSES, "订单状态"));
        query.setFulfillment(normalizeOptional(fulfillment, FULFILLMENTS, "取餐方式"));
        query.setOffset((safePage - 1) * safeSize);
        query.setSize(safeSize);
        return query;
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder create(Long userId, String idempotencyKey, TradeDtos.CheckoutRequest request) {
        String key = idempotencyKey == null ? "" : idempotencyKey.trim();
        if (key.length() > 80) {
            throw new BizException(400, "幂等键长度不能超过 80 个字符");
        }
        if (!key.isEmpty() && !redisService.claimIdempotency(userId, key, idempotencySeconds)) {
            String existing = redisService.getIdempotency(userId, key);
            if (existing != null && existing.matches("\\d+")) {
                SweetOrder order = requireOrder(Long.valueOf(existing));
                if (userId.equals(order.getUserId())) {
                    return detailInternal(order.getId());
                }
            }
            throw new BizException(409, "订单正在处理中，请勿重复提交");
        }
        try {
            return doCreate(userId, key, request);
        } catch (RuntimeException ex) {
            redisService.abandonIdempotency(userId, key);
            throw ex;
        }
    }

    private SweetOrder doCreate(Long userId, String idempotencyKey, TradeDtos.CheckoutRequest request) {
        String fulfillment = request.getFulfillment() == null ? "" : request.getFulfillment().trim().toUpperCase();
        if (!FULFILLMENTS.contains(fulfillment)) {
            throw new BizException(400, "取餐方式仅支持到店自取、到店享用或同城配送");
        }
        Integer partySize = null;
        if ("DINE_IN".equals(fulfillment)) {
            if (request.getPartySize() == null) {
                throw new BizException(400, "到店享用请选择到店人数");
            }
            if (request.getPartySize() < 1 || request.getPartySize() > 8) {
                throw new BizException(400, "到店人数需为 1-8 人，更多人数请联系门店");
            }
            partySize = request.getPartySize();
        }
        if ("DELIVERY".equals(fulfillment) && request.getAddressId() == null) {
            throw new BizException(400, "同城配送请先选择收货地址");
        }
        List<CartItem> selected = cartItemMapper.findByUserId(userId).stream()
                .filter(item -> item.getSelected() != null && item.getSelected() == 1).toList();
        if (selected.isEmpty()) {
            throw new BizException(400, "请先选择要预约的甜点");
        }
        RemoteUser user = remoteSupport.call("账号服务", () -> authClient.getUser(internalKey, userId));
        if (user == null || user.getStatus() == null || user.getStatus() != 1) {
            throw new BizException(403, "账号暂不可用，请联系甜序小管家");
        }
        String addressSnapshot = null;
        String contactName = user.getNickname();
        String contactPhone = user.getPhone() == null ? "" : user.getPhone();
        if ("DELIVERY".equals(fulfillment)) {
            RemoteAddress address = remoteSupport.call("账号服务", () -> authClient.getAddress(internalKey, request.getAddressId()));
            if (address == null || !userId.equals(address.getUserId())) {
                throw new BizException(403, "收货地址不属于当前账号，请重新选择");
            }
            addressSnapshot = address.getContactName() + " " + address.getPhone() + " · " + address.getRegion() + " " + address.getDetail();
            contactName = address.getContactName();
            contactPhone = address.getPhone();
        }
        List<OrderItem> items = new ArrayList<>();
        BigDecimal itemsAmount = BigDecimal.ZERO;
        for (CartItem cartItem : selected) {
            RemoteDessert product = remoteSupport.call("甜点服务",
                    () -> catalogClient.getDessert(internalKey, cartItem.getProductId()));
            if (product == null) {
                throw new BizException(404, "购物车里有甜点已不在菜单上，请刷新购物车");
            }
            if (product.getStatus() == null || product.getStatus() != 1) {
                throw new BizException(409, "「" + product.getName() + "」已下架，请从购物车移除后重试");
            }
            if (product.getStock() == null || product.getStock() < cartItem.getQuantity()) {
                throw new BizException(409, product.getStock() == null || product.getStock() <= 0
                        ? "「" + product.getName() + "」已售罄，请调整购物车后再试"
                        : "「" + product.getName() + "」库存仅剩 " + product.getStock() + " 份，请调整数量后再试");
            }
            OrderItem item = new OrderItem();
            item.setProductId(product.getId());
            item.setProductName(product.getName());
            item.setProductSubtitle(product.getSubtitle());
            item.setImage(product.getImage());
            item.setPrice(product.getPrice());
            item.setQuantity(cartItem.getQuantity());
            item.setSubtotal(product.getPrice().multiply(BigDecimal.valueOf(cartItem.getQuantity())));
            item.setCategoryName(product.getCategoryName());
            items.add(item);
            itemsAmount = itemsAmount.add(item.getSubtotal());
        }
        BigDecimal deliveryFee = "DELIVERY".equals(fulfillment) && itemsAmount.compareTo(new BigDecimal("88.00")) < 0
                ? new BigDecimal("6.00") : new BigDecimal("0.00");
        BigDecimal payableAmount = itemsAmount.add(deliveryFee);
        LocalDateTime now = LocalDateTime.now(ZONE);
        String orderNo = "SY" + now.format(NO_FORMAT) + ThreadLocalRandom.current().nextInt(100, 1000);
        boolean reservationMade = false;
        List<OrderItem> deducted = new ArrayList<>();
        try {
            RemoteReserve reserve = remoteSupport.call("预约服务",
                    () -> bookingClient.reserve(internalKey, new ReservePayload(request.getSlotId(), orderNo, 1)));
            if (reserve == null) {
                throw new BizException(503, "预约服务没有返回有效结果，请稍后再试");
            }
            reservationMade = true;
            if (!request.getStoreId().equals(reserve.getStoreId())) {
                throw new BizException(400, "预约时段与所选门店不一致，请重新选择");
            }
            if (!fulfillment.equals(reserve.getMode())) {
                throw new BizException(400, "预约时段与取餐方式不一致，请重新选择");
            }
            for (OrderItem item : items) {
                remoteSupport.call("甜点服务",
                        () -> catalogClient.deduct(internalKey, item.getProductId(), new QuantityPayload(item.getQuantity())));
                deducted.add(item);
            }
            SweetOrder order = new SweetOrder();
            order.setOrderNo(orderNo);
            order.setUserId(userId);
            order.setUserName(user.getNickname());
            order.setStatus("PENDING_PAYMENT");
            order.setFulfillment(fulfillment);
            order.setStoreId(reserve.getStoreId());
            order.setStoreName(reserve.getStoreName());
            order.setStoreAddress(reserve.getStoreAddress());
            order.setStorePhone(reserve.getStorePhone());
            order.setSlotId(reserve.getSlotId());
            order.setAppointmentDate(reserve.getSlotDate());
            order.setSlotLabel(reserve.getSlotLabel());
            order.setPartySize(partySize);
            order.setAddressSnapshot(addressSnapshot);
            order.setContactName(contactName);
            order.setContactPhone(contactPhone);
            order.setRemark(request.getRemark() == null ? "" : request.getRemark().trim());
            order.setItemsAmount(itemsAmount);
            order.setDeliveryFee(deliveryFee);
            order.setPayableAmount(payableAmount);
            order.setReviewed(0);
            order.setIdempotencyKey(idempotencyKey == null || idempotencyKey.isBlank() ? null : idempotencyKey);
            order.setCreatedAt(now);
            order.setUpdatedAt(now);
            orderMapper.insert(order);
            for (OrderItem item : items) {
                item.setOrderId(order.getId());
                itemMapper.insert(item);
            }
            addLog(order.getId(), "CREATE", "订单已创建",
                    "请在 " + unpaidMinutes + " 分钟内完成支付，预约时段将为你保留。", "顾客", now);
            cartItemMapper.deleteSelected(userId);
            redisService.scheduleUnpaid(order.getId(), now.plusMinutes(unpaidMinutes).atZone(ZONE).toInstant().toEpochMilli());
            redisService.completeIdempotency(userId, idempotencyKey, order.getId(), idempotencySeconds);
            return detailInternal(order.getId());
        } catch (RuntimeException ex) {
            if (reservationMade) {
                try {
                    bookingClient.release(internalKey, new ReleasePayload(orderNo));
                } catch (Exception cleanupEx) {
                    log.error("下单失败后释放预约时段 {} 失败，请检查预约服务", orderNo, cleanupEx);
                }
            }
            for (OrderItem item : deducted) {
                try {
                    catalogClient.restore(internalKey, item.getProductId(), new QuantityPayload(item.getQuantity()));
                } catch (Exception cleanupEx) {
                    log.error("下单失败后回补甜点 {} 库存失败，请检查目录服务", item.getProductId(), cleanupEx);
                }
            }
            throw ex;
        }
    }

    public SweetOrder detailForUser(Long userId, Long id) {
        return detailInternal(requireOwned(userId, id).getId());
    }

    public SweetOrder detailAdmin(Long id) {
        requireOrder(id);
        return detailInternal(id);
    }

    private SweetOrder detailInternal(Long id) {
        SweetOrder order = requireOrder(id);
        order.setItems(itemMapper.findByOrderId(id));
        order.setLogs(logMapper.findByOrderId(id));
        order.setPayments(paymentMapper.findByOrderId(id));
        Review review = reviewMapper.findByOrderId(id);
        if (review != null) {
            order.setReview(toReviewView(review, order.getItems()));
        }
        return order;
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder pay(Long userId, Long id, String method) {
        SweetOrder order = requireOwned(userId, id);
        if (!"PENDING_PAYMENT".equals(order.getStatus())) {
            throw new BizException(409, "订单当前状态不可支付");
        }
        String normalizedMethod = method == null ? "" : method.trim().toUpperCase();
        if (!PAY_METHODS.contains(normalizedMethod)) {
            throw new BizException(400, "仅支持微信支付或支付宝（演示）");
        }
        LocalDateTime now = LocalDateTime.now(ZONE);
        if (!now.isBefore(order.getCreatedAt().plusMinutes(unpaidMinutes))) {
            expiryService.expireOrder(id);
            throw new BizException(409, "订单已超过支付时限并自动取消，请重新预约");
        }
        int changed = orderMapper.markPaid(id, normalizedMethod, now);
        if (changed == 0) {
            throw new BizException(409, "订单状态已变化，请刷新后重试");
        }
        PaymentRecord payment = new PaymentRecord();
        payment.setOrderId(id);
        payment.setPaymentNo("PAY" + now.format(NO_FORMAT) + ThreadLocalRandom.current().nextInt(100, 1000));
        payment.setAmount(order.getPayableAmount());
        payment.setMethod(normalizedMethod);
        payment.setStatus("SUCCESS");
        payment.setCreatedAt(now);
        paymentMapper.insert(payment);
        addLog(id, "PAID", "支付成功", "预约已确认，甜点师将按预约时段为你准备。", "顾客", now);
        redisService.removeUnpaid(id);
        for (OrderItem item : itemMapper.findByOrderId(id)) {
            try {
                var response = catalogClient.addSales(internalKey, item.getProductId(), new QuantityPayload(item.getQuantity()));
                if (response == null || response.getCode() != 200) {
                    log.warn("支付后累计销量失败，订单 {} 甜点 {}：{}", order.getOrderNo(), item.getProductId(),
                            response == null ? "无响应" : response.getMessage());
                }
            } catch (Exception ex) {
                log.warn("支付后累计销量失败，订单 {} 甜点 {}：{}", order.getOrderNo(), item.getProductId(), ex.getMessage());
            }
        }
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder cancel(Long userId, Long id, String reason) {
        SweetOrder order = requireOwned(userId, id);
        if (!"PENDING_PAYMENT".equals(order.getStatus())) {
            throw new BizException(409, "仅待支付订单可以直接取消；已支付订单请申请退款");
        }
        LocalDateTime now = LocalDateTime.now(ZONE);
        String cancelReason = reason == null || reason.isBlank() ? "用户主动取消预约" : reason.trim();
        int changed = orderMapper.markCancelled(id, cancelReason, now);
        if (changed == 0) {
            throw new BizException(409, "订单状态已变化，请刷新后重试");
        }
        releaseAndRestore(order);
        addLog(id, "CANCELLED", "订单已取消", "已为你释放预约时段与甜点库存。", "顾客", now);
        redisService.removeUnpaid(id);
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder refund(Long userId, Long id, String reason) {
        SweetOrder order = requireOwned(userId, id);
        if (!"PAID".equals(order.getStatus())) {
            throw new BizException(409, "仅待制作订单可以申请退款，已开始制作或已完成的订单请联系门店");
        }
        LocalDateTime now = LocalDateTime.now(ZONE);
        int changed = orderMapper.markRefunding(id, reason.trim(), now);
        if (changed == 0) {
            throw new BizException(409, "订单状态已变化，请刷新后重试");
        }
        addLog(id, "REFUND_REQUEST", "退款申请已提交", reason.trim(), "顾客", now);
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder confirmComplete(Long userId, Long id) {
        SweetOrder order = requireOwned(userId, id);
        if (!"READY".equals(order.getStatus())) {
            throw new BizException(409, "甜点备好后才可确认完成哦");
        }
        LocalDateTime now = LocalDateTime.now(ZONE);
        if (orderMapper.markCompleted(id, now) == 0) {
            throw new BizException(409, "订单状态已变化，请刷新后重试");
        }
        addLog(id, "COMPLETED", "订单已完成", "愿这份甜，陪你度过愉快的一天。", "顾客", now);
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder startPreparing(Long id) {
        SweetOrder order = requireOrder(id);
        if (!"PAID".equals(order.getStatus()) || orderMapper.startPreparing(id) == 0) {
            throw new BizException(409, "只有已支付、待制作的订单可以开始制作");
        }
        addLog(id, "PREPARING", "门店已确认", "甜点师已开始为你准备这份甜蜜。", "甜序门店", LocalDateTime.now(ZONE));
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder markReady(Long id) {
        SweetOrder order = requireOrder(id);
        if (!"PREPARING".equals(order.getStatus()) || orderMapper.markReady(id) == 0) {
            throw new BizException(409, "只有制作中的订单可以标记为待取餐");
        }
        String readyDetail = switch (order.getFulfillment()) {
            case "DINE_IN" -> "桌位已为你保留，请按时到店享用。";
            case "DELIVERY" -> "甜点已交给配送员，请留意电话并准备签收。";
            default -> "已为你打包妥当，请按时到店取餐。";
        };
        addLog(id, "READY", "甜蜜已备好", readyDetail, "甜序门店", LocalDateTime.now(ZONE));
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder completeByAdmin(Long id) {
        SweetOrder order = requireOrder(id);
        if (!"READY".equals(order.getStatus())) {
            throw new BizException(409, "只有待取餐 / 待享用的订单可以完成");
        }
        LocalDateTime now = LocalDateTime.now(ZONE);
        if (orderMapper.markCompleted(id, now) == 0) {
            throw new BizException(409, "订单状态已变化，请刷新后重试");
        }
        addLog(id, "COMPLETED", "订单已完成", "愿这份甜，陪你度过愉快的一天。", "甜序门店", now);
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder approveRefund(Long id, String note) {
        SweetOrder order = requireOrder(id);
        if (!"REFUNDING".equals(order.getStatus())) {
            throw new BizException(409, "只有退款审核中的订单可以同意退款");
        }
        LocalDateTime now = LocalDateTime.now(ZONE);
        String finalNote = note == null || note.isBlank() ? "已同意退款申请，款项将原路退回（演示）。" : note.trim();
        if (orderMapper.markRefunded(id, finalNote, now) == 0) {
            throw new BizException(409, "订单状态已变化，请刷新后重试");
        }
        releaseAndRestore(order);
        addLog(id, "REFUNDED", "退款已完成", finalNote, "甜序门店", now);
        return detailInternal(id);
    }

    @Transactional(rollbackFor = Exception.class)
    public SweetOrder rejectRefund(Long id, String note) {
        SweetOrder order = requireOrder(id);
        if (!"REFUNDING".equals(order.getStatus())) {
            throw new BizException(409, "只有退款审核中的订单可以驳回申请");
        }
        String finalNote = note == null || note.isBlank() ? "已驳回退款申请，订单将继续按原预约时段准备。" : note.trim();
        if (orderMapper.rejectRefund(id, finalNote) == 0) {
            throw new BizException(409, "订单状态已变化，请刷新后重试");
        }
        addLog(id, "REFUND_REJECTED", "退款申请未通过", finalNote, "甜序门店", LocalDateTime.now(ZONE));
        return detailInternal(id);
    }

    private void releaseAndRestore(SweetOrder order) {
        remoteSupport.call("预约服务", () -> bookingClient.release(internalKey, new ReleasePayload(order.getOrderNo())));
        for (OrderItem item : itemMapper.findByOrderId(order.getId())) {
            remoteSupport.call("甜点服务",
                    () -> catalogClient.restore(internalKey, item.getProductId(), new QuantityPayload(item.getQuantity())));
        }
    }

    private SweetOrder requireOwned(Long userId, Long id) {
        SweetOrder order = requireOrder(id);
        if (!userId.equals(order.getUserId())) {
            throw new BizException(404, "订单不存在");
        }
        return order;
    }

    public SweetOrder requireOrder(Long id) {
        SweetOrder order = id == null ? null : orderMapper.findById(id);
        if (order == null) {
            throw new BizException(404, "订单不存在");
        }
        return order;
    }

    private void addLog(Long orderId, String action, String title, String detail, String operator, LocalDateTime at) {
        OrderLog log = new OrderLog();
        log.setOrderId(orderId);
        log.setAction(action);
        log.setTitle(title);
        log.setDetail(detail);
        log.setOperator(operator);
        log.setCreatedAt(at);
        logMapper.insert(log);
    }

    private ReviewView toReviewView(Review review, List<OrderItem> items) {
        ReviewView view = new ReviewView();
        view.setId(review.getId());
        view.setOrderId(review.getOrderId());
        view.setOrderNo(review.getOrderNo());
        view.setUserName(review.getUserName());
        view.setRating(review.getRating());
        view.setContent(review.getContent());
        view.setTags(review.getTags());
        view.setReply(review.getReply());
        view.setReplyAt(review.getReplyAt());
        view.setStatus(review.getStatus());
        view.setCreatedAt(review.getCreatedAt());
        if (items != null) {
            Set<String> names = items.stream().map(OrderItem::getProductName)
                    .collect(Collectors.toCollection(LinkedHashSet::new));
            view.setProductSummary(String.join("、", names));
        }
        return view;
    }

    private String normalizeOptional(String value, Set<String> allowed, String label) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String normalized = value.trim().toUpperCase();
        if (!allowed.contains(normalized)) {
            throw new BizException(400, label + "参数不正确");
        }
        return normalized;
    }
}
