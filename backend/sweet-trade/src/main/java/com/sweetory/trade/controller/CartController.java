package com.sweetory.trade.controller;

import com.sweetory.common.R;
import com.sweetory.trade.dto.CartView;
import com.sweetory.trade.dto.TradeDtos;
import com.sweetory.trade.service.CartService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/trade/cart")
public class CartController {
    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public R<CartView> view(@RequestHeader("X-User-Id") Long userId) {
        return R.ok(cartService.view(userId));
    }

    @PostMapping("/items")
    public R<CartView> add(@RequestHeader("X-User-Id") Long userId,
                           @Valid @RequestBody TradeDtos.CartAddRequest request) {
        return R.ok("已加入购物车", cartService.add(userId, request));
    }

    @PutMapping("/items/{productId}")
    public R<CartView> update(@RequestHeader("X-User-Id") Long userId, @PathVariable Long productId,
                              @Valid @RequestBody TradeDtos.CartUpdateRequest request) {
        return R.ok(cartService.update(userId, productId, request));
    }

    @DeleteMapping("/items/{productId}")
    public R<CartView> remove(@RequestHeader("X-User-Id") Long userId, @PathVariable Long productId) {
        return R.ok("已从购物车移除", cartService.remove(userId, productId));
    }

    @PutMapping("/select-all")
    public R<CartView> selectAll(@RequestHeader("X-User-Id") Long userId,
                                 @Valid @RequestBody TradeDtos.SelectAllRequest request) {
        return R.ok(cartService.selectAll(userId, request));
    }
}
