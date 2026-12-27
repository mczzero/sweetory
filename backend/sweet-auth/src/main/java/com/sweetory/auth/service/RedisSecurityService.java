package com.sweetory.auth.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 认证服务的 Redis 能力：登录失败锁定、单令牌撤销与账号级令牌失效。
 * Redis 暂时不可用时快速降级，不阻塞无状态 JWT 的基本流程。
 */
@Slf4j
@Service
public class RedisSecurityService {
    private static final String TOKEN_REVOKED_PREFIX = "sweetory:auth:revoked:";
    private static final String USER_REVOKED_PREFIX = "sweetory:auth:user-revoked:";
    private static final String LOGIN_FAIL_PREFIX = "sweetory:auth:login:fail:";
    private static final long RETRY_INTERVAL_MILLIS = 5000L;

    private final StringRedisTemplate redisTemplate;
    private final boolean enabled;
    private final int maxLoginFailures;
    private final int loginLockSeconds;
    private final long tokenTtlSeconds;
    private final AtomicLong redisRetryAfter = new AtomicLong(0L);

    public RedisSecurityService(StringRedisTemplate redisTemplate,
                                @Value("${app.redis.enabled:true}") boolean enabled,
                                @Value("${app.redis.max-login-failures:5}") int maxLoginFailures,
                                @Value("${app.redis.login-lock-seconds:600}") int loginLockSeconds,
                                @Value("${app.jwt.ttl-seconds:604800}") long tokenTtlSeconds) {
        this.redisTemplate = redisTemplate;
        this.enabled = enabled;
        this.maxLoginFailures = Math.max(1, maxLoginFailures);
        this.loginLockSeconds = Math.max(1, loginLockSeconds);
        this.tokenTtlSeconds = Math.max(60, tokenTtlSeconds);
    }

    public int getMaxLoginFailures() {
        return maxLoginFailures;
    }

    public int getLoginLockSeconds() {
        return loginLockSeconds;
    }

    public boolean isLoginLocked(String account) {
        if (!redisActive()) {
            return false;
        }
        try {
            String value = redisTemplate.opsForValue().get(loginFailKey(account));
            return value != null && Integer.parseInt(value.trim()) >= maxLoginFailures;
        } catch (Exception ex) {
            markRedisFailure("读取登录失败次数", ex);
            return false;
        }
    }

    public int recordLoginFailure(String account) {
        if (!redisActive()) {
            return 0;
        }
        String key = loginFailKey(account);
        try {
            Long count = redisTemplate.opsForValue().increment(key);
            if (count == null) {
                return 0;
            }
            if (count == 1L) {
                redisTemplate.expire(key, Duration.ofSeconds(loginLockSeconds));
            }
            return count.intValue();
        } catch (Exception ex) {
            markRedisFailure("记录登录失败次数", ex);
            return 0;
        }
    }

    public void clearLoginFailures(String account) {
        if (!redisActive()) {
            return;
        }
        try {
            redisTemplate.delete(loginFailKey(account));
        } catch (Exception ex) {
            markRedisFailure("清理登录失败次数", ex);
        }
    }

    public boolean revokeToken(String jti, long remainingSeconds) {
        if (!redisActive() || jti == null || jti.isBlank() || remainingSeconds <= 0) {
            return false;
        }
        try {
            redisTemplate.opsForValue().set(TOKEN_REVOKED_PREFIX + jti, "1", Duration.ofSeconds(remainingSeconds));
            return true;
        } catch (Exception ex) {
            markRedisFailure("撤销登录令牌", ex);
            return false;
        }
    }

    public boolean revokeAllUserTokens(Long userId) {
        if (!redisActive() || userId == null) {
            return false;
        }
        try {
            redisTemplate.opsForValue().set(USER_REVOKED_PREFIX + userId, String.valueOf(System.currentTimeMillis()),
                    Duration.ofSeconds(tokenTtlSeconds + 3600));
            return true;
        } catch (Exception ex) {
            markRedisFailure("账号旧令牌失效", ex);
            return false;
        }
    }

    private String loginFailKey(String account) {
        return LOGIN_FAIL_PREFIX + account.trim().toLowerCase();
    }

    private boolean redisActive() {
        return enabled && System.currentTimeMillis() >= redisRetryAfter.get();
    }

    private void markRedisFailure(String action, Throwable error) {
        long now = System.currentTimeMillis();
        long previous = redisRetryAfter.getAndSet(now + RETRY_INTERVAL_MILLIS);
        if (previous <= now) {
            log.warn("Redis {}失败，接下来 {}ms 内自动降级：{}", action, RETRY_INTERVAL_MILLIS, error.getMessage());
        }
    }
}
