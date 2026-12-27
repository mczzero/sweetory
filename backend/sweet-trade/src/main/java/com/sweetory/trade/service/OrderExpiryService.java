package com.sweetory.trade.service;

import com.sweetory.trade.client.BookingClient;
import com.sweetory.trade.client.CatalogClient;
import com.sweetory.trade.client.RemoteModels;
import com.sweetory.trade.entity.OrderItem;
import com.sweetory.trade.entity.OrderLog;
import com.sweetory.trade.entity.SweetOrder;
import com.sweetory.trade.mapper.OrderItemMapper;
import com.sweetory.trade.mapper.OrderLogMapper;
import com.sweetory.trade.mapper.OrderMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
public class OrderExpiryService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");

    private final OrderMapper orderMapper;
    private final OrderItemMapper itemMapper;
    private final OrderLogMapper logMapper;
    private final BookingClient bookingClient;
    private final CatalogClient catalogClient;
    private final RemoteSupport remoteSupport;
    private final TradeRedisService redisService;
    private final String internalKey;
    private final int unpaidMinutes;

    public OrderExpiryService(OrderMapper orderMapper, OrderItemMapper itemMapper, OrderLogMapper logMapper,
                              BookingClient bookingClient, CatalogClient catalogClient, RemoteSupport remoteSupport,
                              TradeRedisService redisService, @Value("${app.internal-key}") String internalKey,
                              @Value("${app.unpaid-minutes:15}") int unpaidMinutes) {
        this.orderMapper = orderMapper;
        this.itemMapper = itemMapper;
        this.logMapper = logMapper;
        this.bookingClient = bookingClient;
        this.catalogClient = catalogClient;
        this.remoteSupport = remoteSupport;
        this.redisService = redisService;
        this.internalKey = internalKey;
        this.unpaidMinutes = Math.max(1, unpaidMinutes);
    }

    /**
     * 返回 true 表示订单已无需继续保留在到期集合中（已取消，或本就不再待支付）。
     * REQUIRE_NEW 保证用户支付入口触发的超时取消不会被随后抛出的业务异常回滚。
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW, rollbackFor = Exception.class)
    public boolean expireOrder(Long orderId) {
        SweetOrder order = orderMapper.findById(orderId);
        if (order == null) {
            return true;
        }
        if (!"PENDING_PAYMENT".equals(order.getStatus())) {
            return true;
        }
        LocalDateTime now = LocalDateTime.now(ZONE);
        if (now.isBefore(order.getCreatedAt().plusMinutes(unpaidMinutes))) {
            return false;
        }
        int changed = orderMapper.markCancelled(orderId, "超过支付时限，系统已自动取消", now);
        if (changed == 0) {
            return true;
        }
        remoteSupport.call("预约服务", () -> bookingClient.release(internalKey, new RemoteModels.ReleasePayload(order.getOrderNo())));
        for (OrderItem item : itemMapper.findByOrderId(orderId)) {
            remoteSupport.call("甜点服务",
                    () -> catalogClient.restore(internalKey, item.getProductId(), new RemoteModels.QuantityPayload(item.getQuantity())));
        }
        OrderLog log = new OrderLog();
        log.setOrderId(orderId);
        log.setAction("AUTO_CANCELLED");
        log.setTitle("订单超时自动取消");
        log.setDetail("超过 " + unpaidMinutes + " 分钟未支付，已为你释放预约时段与库存。");
        log.setOperator("系统");
        log.setCreatedAt(now);
        logMapper.insert(log);
        redisService.removeUnpaid(orderId);
        return true;
    }
}
