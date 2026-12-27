package com.sweetory.auth.service;

import com.sweetory.auth.mapper.FavoriteMapper;
import com.sweetory.common.BizException;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class FavoriteService {
    private final FavoriteMapper favoriteMapper;

    public FavoriteService(FavoriteMapper favoriteMapper) {
        this.favoriteMapper = favoriteMapper;
    }

    public List<Long> list(Long userId) {
        return favoriteMapper.findProductIds(userId);
    }

    public List<Long> add(Long userId, Long productId) {
        if (productId == null || productId <= 0) {
            throw new BizException(400, "甜点编号无效");
        }
        if (favoriteMapper.exists(userId, productId) == 0) {
            favoriteMapper.insert(userId, productId);
        }
        return favoriteMapper.findProductIds(userId);
    }

    public List<Long> remove(Long userId, Long productId) {
        favoriteMapper.delete(userId, productId);
        return favoriteMapper.findProductIds(userId);
    }
}
