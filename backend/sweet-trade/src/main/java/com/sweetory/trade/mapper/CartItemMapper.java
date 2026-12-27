package com.sweetory.trade.mapper;

import com.sweetory.trade.entity.CartItem;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface CartItemMapper {
    List<CartItem> findByUserId(@Param("userId") Long userId);

    CartItem findByUserAndProduct(@Param("userId") Long userId, @Param("productId") Long productId);

    CartItem findById(@Param("id") Long id);

    int insert(CartItem item);

    int update(CartItem item);

    int deleteById(@Param("id") Long id, @Param("userId") Long userId);

    int selectAll(@Param("userId") Long userId, @Param("selected") Integer selected);

    int deleteSelected(@Param("userId") Long userId);
}
