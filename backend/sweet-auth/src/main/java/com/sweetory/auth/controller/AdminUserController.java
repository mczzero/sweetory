package com.sweetory.auth.controller;

import com.sweetory.auth.dto.AdminUserQuery;
import com.sweetory.auth.dto.AuthDtos;
import com.sweetory.auth.entity.AppUser;
import com.sweetory.auth.mapper.AppUserMapper;
import com.sweetory.auth.service.AuthService;
import com.sweetory.auth.service.RedisSecurityService;
import com.sweetory.common.BizException;
import com.sweetory.common.PageResult;
import com.sweetory.common.R;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth/admin/users")
public class AdminUserController {
    private final AppUserMapper userMapper;
    private final AuthService authService;
    private final RedisSecurityService redisSecurityService;

    public AdminUserController(AppUserMapper userMapper, AuthService authService,
                               RedisSecurityService redisSecurityService) {
        this.userMapper = userMapper;
        this.authService = authService;
        this.redisSecurityService = redisSecurityService;
    }

    @GetMapping
    public R<PageResult<AppUser>> list(@RequestParam(required = false) String keyword,
                                      @RequestParam(required = false) String role,
                                      @RequestParam(required = false) Integer status,
                                      @RequestParam(defaultValue = "1") int page,
                                      @RequestParam(defaultValue = "10") int size) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(50, Math.max(1, size));
        AdminUserQuery query = new AdminUserQuery();
        query.setKeyword(keyword == null ? null : keyword.trim());
        query.setRole(role == null ? null : role.trim());
        query.setStatus(status);
        query.setOffset((safePage - 1) * safeSize);
        query.setSize(safeSize);
        return R.ok(PageResult.of(userMapper.findAdminPage(query), userMapper.countAdmin(query), safePage, safeSize));
    }

    @PutMapping("/{id}/status")
    public R<AppUser> updateStatus(@RequestHeader("X-User-Id") Long operatorId, @PathVariable Long id,
                                   @Valid @RequestBody AuthDtos.StatusRequest request) {
        if (operatorId.equals(id)) {
            throw new BizException(400, "不能停用当前登录的管理员账号");
        }
        if (request.getStatus() == null || (request.getStatus() != 0 && request.getStatus() != 1)) {
            throw new BizException(400, "账号状态只能是启用或停用");
        }
        authService.requireUser(id);
        userMapper.updateStatus(id, request.getStatus());
        if (request.getStatus() == 0) {
            redisSecurityService.revokeAllUserTokens(id);
        }
        return R.ok(request.getStatus() == 1 ? "账号已启用" : "账号已停用", userMapper.findById(id));
    }
}
