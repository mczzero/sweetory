package com.sweetory.gateway.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sweetory.common.JwtPayload;
import com.sweetory.common.JwtUtils;
import com.sweetory.common.R;
import com.sweetory.gateway.service.GatewayRedisService;
import io.jsonwebtoken.JwtException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 统一入口：JWT 验签、角色隔离、可信身份头透传，以及 Redis 撤销名单校验。
 */
@Component
public class AuthGlobalFilter implements GlobalFilter, Ordered {
    private static final List<Pattern> PUBLIC_GET = List.of(
            Pattern.compile("^/api/catalog/(home|categories|desserts|desserts/\\d+)$"),
            Pattern.compile("^/api/booking/(stores|availability)$"),
            Pattern.compile("^/api/trade/reviews(/featured)?$")
    );
    private static final List<String> IDENTITY_HEADERS = List.of(
            "X-User-Id", "X-User-Name", "X-User-Role", "X-User-Jti",
            "X-User-Issued-At", "X-User-Expires-At", "X-Internal-Key"
    );

    private final JwtUtils jwtUtils;
    private final ObjectMapper objectMapper;
    private final GatewayRedisService redisService;

    public AuthGlobalFilter(@Value("${app.jwt.secret}") String secret,
                            @Value("${app.jwt.ttl-seconds:604800}") long ttlSeconds,
                            @Value("${app.jwt.issuer:sweetory}") String issuer,
                            ObjectMapper objectMapper,
                            GatewayRedisService redisService) {
        this.jwtUtils = new JwtUtils(secret, ttlSeconds, issuer);
        this.objectMapper = objectMapper;
        this.redisService = redisService;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();
        HttpMethod method = request.getMethod();

        if (HttpMethod.OPTIONS.equals(method) || isPublic(path, method)) {
            ServerHttpRequest cleaned = request.mutate().headers(headers -> IDENTITY_HEADERS.forEach(headers::remove)).build();
            return chain.filter(exchange.mutate().request(cleaned).build());
        }

        String auth = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (auth == null || !auth.startsWith("Bearer ")) {
            return writeError(exchange, HttpStatus.UNAUTHORIZED, 401, "请先登录后再访问");
        }
        JwtPayload payload;
        try {
            payload = jwtUtils.parse(auth.substring(7).trim());
        } catch (JwtException | IllegalArgumentException ex) {
            return writeError(exchange, HttpStatus.UNAUTHORIZED, 401, "登录已过期，请重新登录");
        }

        if (isAdminPath(path) && !"ADMIN".equals(payload.role())) {
            return writeError(exchange, HttpStatus.FORBIDDEN, 403, "该操作仅限平台管理员");
        }

        return redisService.isTokenRejected(payload).flatMap(rejected -> {
            if (Boolean.TRUE.equals(rejected)) {
                return writeError(exchange, HttpStatus.UNAUTHORIZED, 401, "登录已失效，请重新登录");
            }
            return forward(exchange, chain, request, payload);
        });
    }

    private Mono<Void> forward(ServerWebExchange exchange, GatewayFilterChain chain,
                               ServerHttpRequest request, JwtPayload payload) {
        ServerHttpRequest mutated = request.mutate().headers(headers -> {
            IDENTITY_HEADERS.forEach(headers::remove);
            headers.set("X-User-Id", String.valueOf(payload.userId()));
            headers.set("X-User-Name", payload.username());
            headers.set("X-User-Role", payload.role());
            headers.set("X-User-Jti", payload.jti());
            headers.set("X-User-Issued-At", String.valueOf(payload.issuedAtMillis()));
            headers.set("X-User-Expires-At", String.valueOf(payload.expiresAt().getEpochSecond()));
        }).build();
        return chain.filter(exchange.mutate().request(mutated).build());
    }

    private boolean isPublic(String path, HttpMethod method) {
        if (path.equals("/api/auth/login") || path.equals("/api/auth/register")) {
            return HttpMethod.POST.equals(method);
        }
        if (!HttpMethod.GET.equals(method)) {
            return false;
        }
        return PUBLIC_GET.stream().anyMatch(p -> p.matcher(path).matches());
    }

    private boolean isAdminPath(String path) {
        return path.startsWith("/api/auth/admin/")
                || path.startsWith("/api/catalog/admin/")
                || path.startsWith("/api/booking/admin/")
                || path.startsWith("/api/trade/admin/");
    }

    private Mono<Void> writeError(ServerWebExchange exchange, HttpStatus status, int code, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        try {
            byte[] bytes = objectMapper.writeValueAsString(R.error(code, message)).getBytes(StandardCharsets.UTF_8);
            DataBuffer buffer = response.bufferFactory().wrap(bytes);
            return response.writeWith(Mono.just(buffer));
        } catch (Exception ex) {
            return response.setComplete();
        }
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
