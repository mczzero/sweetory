package com.sweetory.trade.service;

import com.sweetory.trade.entity.SweetOrder;
import com.sweetory.trade.mapper.OrderMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Component
public class UnpaidOrderTask {
    private final TradeRedisService redisService;
    private final OrderExpiryService expiryService;
    private final OrderMapper orderMapper;
    private final int unpaidMinutes;

    public UnpaidOrderTask(TradeRedisService redisService, OrderExpiryService expiryService, OrderMapper orderMapper,
                           @Value("${app.unpaid-minutes:15}") int unpaidMinutes) {
        this.redisService = redisService;
        this.expiryService = expiryService;
        this.orderMapper = orderMapper;
        this.unpaidMinutes = Math.max(1, unpaidMinutes);
    }

    @Scheduled(fixedDelay = 20000, initialDelay = 15000)
    public void cancelExpiredOrders() {
        Set<Long> handled = new HashSet<>();
        try {
            for (Long orderId : redisService.findExpiredUnpaid(System.currentTimeMillis(), 30)) {
                handled.add(orderId);
                try {
                    if (expiryService.expireOrder(orderId)) {
                        redisService.removeUnpaid(orderId);
                        log.info("未支付订单 {} 已由 Redis 到期队列自动取消", orderId);
                    }
                } catch (Exception ex) {
                    log.error("处理 Redis 到期订单 {} 失败，将由数据库扫描重试", orderId, ex);
                }
            }
            LocalDateTime cutoff = LocalDateTime.now(OrderService.ZONE).minusMinutes(unpaidMinutes);
            List<SweetOrder> fallback = orderMapper.findExpiredPending(cutoff, 30);
            for (SweetOrder order : fallback) {
                if (handled.contains(order.getId())) {
                    continue;
                }
                try {
                    if (expiryService.expireOrder(order.getId())) {
                        redisService.removeUnpaid(order.getId());
                        log.info("未支付订单 {} 已由数据库兜底扫描自动取消", order.getId());
                    }
                } catch (Exception ex) {
                    log.error("数据库兜底取消订单 {} 失败，下一轮重试", order.getId(), ex);
                }
            }
        } catch (Exception ex) {
            log.error("未支付订单清理任务异常", ex);
        }
    }
}
