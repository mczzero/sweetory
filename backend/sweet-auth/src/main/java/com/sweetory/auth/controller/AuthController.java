package com.sweetory.auth.controller;

import com.sweetory.auth.dto.AuthDtos;
import com.sweetory.auth.entity.AppUser;
import com.sweetory.auth.service.AuthService;
import com.sweetory.auth.service.RedisSecurityService;
import com.sweetory.common.R;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final RedisSecurityService redisSecurityService;

    public AuthController(AuthService authService, RedisSecurityService redisSecurityService) {
        this.authService = authService;
        this.redisSecurityService = redisSecurityService;
    }

    @PostMapping("/login")
    public R<AuthDtos.AuthResult> login(@Valid @RequestBody AuthDtos.LoginRequest request) {
        return R.ok("登录成功", authService.login(request));
    }

    @PostMapping("/register")
    public R<AuthDtos.AuthResult> register(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        return R.ok("欢迎加入甜序", authService.register(request));
    }

    @PostMapping("/logout")
    public R<Void> logout(@RequestHeader("X-User-Jti") String jti,
                          @RequestHeader("X-User-Expires-At") long expiresAtSeconds) {
        long remaining = Math.max(0, expiresAtSeconds - Instant.now().getEpochSecond());
        redisSecurityService.revokeToken(jti, remaining);
        return R.ok("已安全退出", null);
    }

    @GetMapping("/me")
    public R<AppUser> me(@RequestHeader("X-User-Id") Long userId) {
        return R.ok(authService.requireUser(userId));
    }

    @PutMapping("/me")
    public R<AppUser> updateProfile(@RequestHeader("X-User-Id") Long userId,
                                    @Valid @RequestBody AuthDtos.ProfileRequest request) {
        return R.ok("个人资料已更新", authService.updateProfile(userId, request));
    }

    @PutMapping("/password")
    public R<Void> changePassword(@RequestHeader("X-User-Id") Long userId,
                                  @Valid @RequestBody AuthDtos.PasswordRequest request) {
        authService.changePassword(userId, request);
        return R.ok("密码已修改，请重新登录", null);
    }
}
