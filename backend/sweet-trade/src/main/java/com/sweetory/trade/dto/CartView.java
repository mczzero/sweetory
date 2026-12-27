package com.sweetory.trade.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
public class CartView {
    private List<CartItemView> items;
    private int totalCount;
    private int selectedCount;
    private BigDecimal selectedAmount;
    private boolean allSelected;
}
