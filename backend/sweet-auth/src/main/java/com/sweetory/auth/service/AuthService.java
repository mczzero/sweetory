package com.sweetory.auth.service;

import com.sweetory.auth.dto.AuthDtos;
import com.sweetory.auth.entity.AppUser;
import com.sweetory.auth.mapper.AppUserMapper;
import com.sweetory.common.BizException;
import com.sweetory.common.JwtUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final AppUserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;
    private final RedisSecurityService redisSecurityService;

    public AuthService(AppUserMapper userMapper, PasswordEncoder passwordEncoder,
                       JwtUtils jwtUtils, RedisSecurityService redisSecurityService) {
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtils = jwtUtils;
        this.redisSecurityService = redisSecurityService;
    }

    public AuthDtos.AuthResult login(AuthDtos.LoginRequest request) {
        String username = request.getUsername().trim().toLowerCase();
        if (redisSecurityService.isLoginLocked(username)) {
            throw new BizException(423, "密码输错次数过多，账号已临时锁定，请 " + lockMinutes() + " 分钟后再试");
        }
        AppUser user = userMapper.findByUsername(username);
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            int failures = redisSecurityService.recordLoginFailure(username);
            int remaining = redisSecurityService.getMaxLoginFailures() - failures;
            if (failures >= redisSecurityService.getMaxLoginFailures()) {
                throw new BizException(423, "密码输错次数过多，账号已临时锁定 " + lockMinutes() + " 分钟");
            }
            String suffix = failures > 0 ? "，还可尝试 " + remaining + " 次" : "";
            throw new BizException(400, "账号或密码不正确" + suffix);
        }
        if (user.getStatus() == null || user.getStatus() != 1) {
            throw new BizException(403, "账号已停用，请联系甜序小管家");
        }
        redisSecurityService.clearLoginFailures(username);
        userMapper.touchLogin(user.getId());
        AppUser fresh = userMapper.findById(user.getId());
        return buildResult(fresh);
    }

    @Transactional
    public AuthDtos.AuthResult register(AuthDtos.RegisterRequest request) {
        String username = request.getUsername().trim().toLowerCase();
        if (userMapper.findByUsername(username) != null) {
            throw new BizException(409, "这个账号已被使用，换一个试试");
        }
        AppUser user = new AppUser();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setNickname(request.getNickname().trim());
        user.setPhone(request.getPhone() == null ? "" : request.getPhone().trim());
        user.setRole("USER");
        user.setStatus(1);
        userMapper.insert(user);
        return buildResult(userMapper.findById(user.getId()));
    }

    private AuthDtos.AuthResult buildResult(AppUser user) {
        AuthDtos.AuthResult result = new AuthDtos.AuthResult();
        result.setToken(jwtUtils.generate(user.getId(), user.getUsername(), user.getRole()));
        result.setUser(user);
        return result;
    }

    public AppUser requireUser(Long userId) {
        AppUser user = userMapper.findById(userId);
        if (user == null) {
            throw new BizException(404, "账号不存在");
        }
        return user;
    }

    public AppUser updateProfile(Long userId, AuthDtos.ProfileRequest request) {
        requireUser(userId);
        userMapper.updateProfile(userId, request.getNickname().trim(),
                request.getPhone() == null ? "" : request.getPhone().trim());
        return userMapper.findById(userId);
    }

    public void changePassword(Long userId, AuthDtos.PasswordRequest request) {
        AppUser user = requireUser(userId);
        if (!passwordEncoder.matches(request.getOldPassword(), user.getPasswordHash())) {
            throw new BizException(400, "当前密码不正确");
        }
        if (request.getOldPassword().equals(request.getNewPassword())) {
            throw new BizException(400, "新密码不能与当前密码相同");
        }
        userMapper.updatePassword(userId, passwordEncoder.encode(request.getNewPassword()));
        redisSecurityService.revokeAllUserTokens(userId);
    }

    private int lockMinutes() {
        return Math.max(1, (int) Math.ceil(redisSecurityService.getLoginLockSeconds() / 60.0));
    }
}
