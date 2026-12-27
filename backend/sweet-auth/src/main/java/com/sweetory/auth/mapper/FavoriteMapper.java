package com.sweetory.auth.mapper;

import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface FavoriteMapper {
    List<Long> findProductIds(@Param("userId") Long userId);

    int exists(@Param("userId") Long userId, @Param("productId") Long productId);

    int insert(@Param("userId") Long userId, @Param("productId") Long productId);

    int delete(@Param("userId") Long userId, @Param("productId") Long productId);
}
