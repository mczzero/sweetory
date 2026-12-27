package com.sweetory.auth.controller;

import com.sweetory.auth.entity.Address;
import com.sweetory.auth.entity.AppUser;
import com.sweetory.auth.mapper.AddressMapper;
import com.sweetory.auth.service.AuthService;
import com.sweetory.common.BizException;
import com.sweetory.common.InternalGuard;
import com.sweetory.common.R;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/internal/auth")
public class InternalAuthController {
    private final AuthService authService;
    private final AddressMapper addressMapper;
    private final String internalKey;

    public InternalAuthController(AuthService authService, AddressMapper addressMapper,
                                  @Value("${app.internal-key}") String internalKey) {
        this.authService = authService;
        this.addressMapper = addressMapper;
        this.internalKey = internalKey;
    }

    @GetMapping("/users/{id}")
    public R<AppUser> user(@RequestHeader(value = "X-Internal-Key", required = false) String key, @PathVariable Long id) {
        InternalGuard.check(key, internalKey);
        return R.ok(authService.requireUser(id));
    }

    @GetMapping("/addresses/{id}")
    public R<Address> address(@RequestHeader(value = "X-Internal-Key", required = false) String key, @PathVariable Long id) {
        InternalGuard.check(key, internalKey);
        Address address = addressMapper.findById(id);
        if (address == null) {
            throw new BizException(404, "收货地址不存在");
        }
        return R.ok(address);
    }
}
