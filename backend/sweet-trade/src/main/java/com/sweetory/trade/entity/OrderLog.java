package com.sweetory.trade.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class OrderLog {
    private Long id;
    private Long orderId;
    private String action;
    private String title;
    private String detail;
    private String operator;
    private LocalDateTime createdAt;
}
