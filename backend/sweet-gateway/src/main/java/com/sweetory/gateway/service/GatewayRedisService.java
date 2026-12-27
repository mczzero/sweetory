package com.sweetory.gateway.service;

import com.sweetory.common.JwtPayload;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;

@Slf4j
@Service
public class GatewayRedisService {
    private static final String TOKEN_REVOKED_PREFIX = "sweetory:auth:revoked:";
    private static final String USER_REVOKED_PREFIX = "sweetory:auth:user-revoked:";
    private static final String LOGIN_RATE_PREFIX = "sweetory:gateway:login-rate:";
    private static final long RETRY_INTERVAL_MILLIS = 5000L;

    private final ReactiveStringRedisTemplate redisTemplate;
    private final boolean enabled;
    private final int loginRateLimit;
    private final AtomicLong redisRetryAfter = new AtomicLong(0L);

    public GatewayRedisService(ReactiveStringRedisTemplate redisTemplate,
                               @Value("${app.redis.enabled:true}") boolean enabled,
                               @Value("${app.redis.login-rate-limit:40}") int loginRateLimit) {
        this.redisTemplate = redisTemplate;
        this.enabled = enabled;
        this.loginRateLimit = loginRateLimit;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public int getLoginRateLimit() {
        return loginRateLimit;
    }

    public Mono<Long> incrementLoginRate(String ip) {
        if (!redisActive()) {
            return Mono.just(-1L);
        }
        String key = LOGIN_RATE_PREFIX + ip + ":" + (System.currentTimeMillis() / 60000L);
        return redisTemplate.opsForValue().increment(key)
                .flatMap(count -> count == null
                        ? Mono.just(-1L)
                        : redisTemplate.expire(key, Duration.ofSeconds(75)).thenReturn(count))
                .onErrorResume(error -> {
                    markRedisFailure("登录限流", error);
                    return Mono.just(-1L);
                });
    }

    public Mono<Boolean> isTokenRejected(JwtPayload payload) {
        if (!redisActive()) {
            return Mono.just(false);
        }
        Mono<Boolean> jtiRevoked = payload.jti() == null || payload.jti().isBlank()
                ? Mono.just(false)
                : redisTemplate.hasKey(TOKEN_REVOKED_PREFIX + payload.jti());
        return jtiRevoked
                .flatMap(revoked -> {
                    if (Boolean.TRUE.equals(revoked)) {
                        return Mono.just(true);
                    }
                    return redisTemplate.opsForValue()
                            .get(USER_REVOKED_PREFIX + payload.userId())
                            .defaultIfEmpty("")
                            .map(value -> isIssuedBeforeRevocation(payload, value));
                })
                .onErrorResume(error -> {
                    markRedisFailure("令牌撤销校验", error);
                    return Mono.just(false);
                });
    }

    private boolean isIssuedBeforeRevocation(JwtPayload payload, String revokedAtValue) {
        if (revokedAtValue == null || revokedAtValue.isBlank()) {
            return false;
        }
        try {
            long revokedAtMillis = Long.parseLong(revokedAtValue.trim());
            return payload.issuedAtMillis() > 0 && payload.issuedAtMillis() <= revokedAtMillis;
        } catch (NumberFormatException ex) {
            return false;
        }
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
