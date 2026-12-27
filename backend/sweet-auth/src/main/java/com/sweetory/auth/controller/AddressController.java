package com.sweetory.auth.controller;

import com.sweetory.auth.dto.AuthDtos;
import com.sweetory.auth.entity.Address;
import com.sweetory.auth.service.AddressService;
import com.sweetory.common.R;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/auth/addresses")
public class AddressController {
    private final AddressService addressService;

    public AddressController(AddressService addressService) {
        this.addressService = addressService;
    }

    @GetMapping
    public R<List<Address>> list(@RequestHeader("X-User-Id") Long userId) {
        return R.ok(addressService.list(userId));
    }

    @PostMapping
    public R<Address> create(@RequestHeader("X-User-Id") Long userId,
                             @Valid @RequestBody AuthDtos.AddressRequest request) {
        return R.ok("地址已保存", addressService.create(userId, request));
    }

    @PutMapping("/{id}")
    public R<Address> update(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id,
                             @Valid @RequestBody AuthDtos.AddressRequest request) {
        return R.ok("地址已更新", addressService.update(userId, id, request));
    }

    @DeleteMapping("/{id}")
    public R<Void> delete(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id) {
        addressService.delete(userId, id);
        return R.ok("地址已删除", null);
    }

    @PutMapping("/{id}/default")
    public R<Address> setDefault(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id) {
        return R.ok("默认地址已更新", addressService.setDefault(userId, id));
    }
}
