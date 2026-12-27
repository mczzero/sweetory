package com.sweetory.trade.dto;

import lombok.Data;

@Data
public class OrderQuery {
    private Long userId;
    private String keyword;
    private String status;
    private String fulfillment;
    private int offset;
    private int size;
}
