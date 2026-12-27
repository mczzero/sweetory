package com.sweetory.trade.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * 交易的 Redis 能力：下单幂等占位、未支付订单到期 ZSET。Redis 暂时异常时记录并降级，
 * 定时任务仍会扫描数据库兜底，不会丢失待支付订单。
 */
@Slf4j
@Service
public class TradeRedisService {
    private static final String IDEM_PREFIX = "sweetory:trade:idem:";
    private static final String UNPAID_KEY = "sweetory:trade:unpaid";

    private final StringRedisTemplate redisTemplate;

    public TradeRedisService(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public boolean claimIdempotency(Long userId, String key, long seconds) {
        if (key == null || key.isBlank()) {
            return true;
        }
        try {
            Boolean ok = redisTemplate.opsForValue().setIfAbsent(idemKey(userId, key), "PENDING", Duration.ofSeconds(seconds));
            return Boolean.TRUE.equals(ok);
        } catch (Exception ex) {
            log.warn("Redis 幂等占位失败，继续依赖数据库约束：{}", ex.getMessage());
            return true;
        }
    }

    public String getIdempotency(Long userId, String key) {
        if (key == null || key.isBlank()) {
            return null;
        }
        try {
            return redisTemplate.opsForValue().get(idemKey(userId, key));
        } catch (Exception ex) {
            log.warn("Redis 读取幂等结果失败：{}", ex.getMessage());
            return null;
        }
    }

    public void completeIdempotency(Long userId, String key, Long orderId, long seconds) {
        if (key == null || key.isBlank() || orderId == null) {
            return;
        }
        try {
            redisTemplate.opsForValue().set(idemKey(userId, key), String.valueOf(orderId), Duration.ofSeconds(seconds));
        } catch (Exception ex) {
            log.warn("Redis 写入幂等结果失败：{}", ex.getMessage());
        }
    }

    public void abandonIdempotency(Long userId, String key) {
        if (key == null || key.isBlank()) {
            return;
        }
        try {
            redisTemplate.delete(idemKey(userId, key));
        } catch (Exception ex) {
            log.warn("Redis 释放幂等占位失败：{}", ex.getMessage());
        }
    }

    public void scheduleUnpaid(Long orderId, long expireAtMillis) {
        try {
            redisTemplate.opsForZSet().add(UNPAID_KEY, String.valueOf(orderId), expireAtMillis);
        } catch (Exception ex) {
            log.warn("Redis 登记未支付订单失败，定时数据库扫描仍会处理：{}", ex.getMessage());
        }
    }

    public void removeUnpaid(Long orderId) {
        try {
            redisTemplate.opsForZSet().remove(UNPAID_KEY, String.valueOf(orderId));
        } catch (Exception ex) {
            log.warn("Redis 移除未支付订单失败：{}", ex.getMessage());
        }
    }

    public List<Long> findExpiredUnpaid(long nowMillis, int limit) {
        List<Long> ids = new ArrayList<>();
        try {
            Set<String> values = redisTemplate.opsForZSet().rangeByScore(UNPAID_KEY, 0, nowMillis, 0, limit);
            if (values != null) {
                for (String value : values) {
                    try {
                        ids.add(Long.valueOf(value));
                    } catch (NumberFormatException ignored) {
                        // 忽略脏成员
                    }
                }
            }
        } catch (Exception ex) {
            log.warn("Redis 读取到期未支付订单失败，将走数据库扫描：{}", ex.getMessage());
        }
        return ids;
    }

    private String idemKey(Long userId, String key) {
        return IDEM_PREFIX + userId + ":" + key;
    }
}
