package com.sweetory.trade.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class CartItemView {
    private Long productId;
    private String name;
    private String englishName;
    private String subtitle;
    private String image;
    private BigDecimal price;
    private BigDecimal originalPrice;
    private Integer stock;
    private Integer productStatus;
    private Integer quantity;
    private Integer selected;
    private BigDecimal subtotal;
    private Boolean available;
    private String categoryName;
}
