package com.sweetory.auth.controller;

import com.sweetory.auth.service.FavoriteService;
import com.sweetory.common.R;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/auth/favorites")
public class FavoriteController {
    private final FavoriteService favoriteService;

    public FavoriteController(FavoriteService favoriteService) {
        this.favoriteService = favoriteService;
    }

    @GetMapping
    public R<List<Long>> list(@RequestHeader("X-User-Id") Long userId) {
        return R.ok(favoriteService.list(userId));
    }

    @PostMapping("/{productId}")
    public R<List<Long>> add(@RequestHeader("X-User-Id") Long userId, @PathVariable Long productId) {
        return R.ok("已收藏", favoriteService.add(userId, productId));
    }

    @DeleteMapping("/{productId}")
    public R<List<Long>> remove(@RequestHeader("X-User-Id") Long userId, @PathVariable Long productId) {
        return R.ok("已取消收藏", favoriteService.remove(userId, productId));
    }
}
