package com.sweetory.trade.dto;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ReviewView {
    private Long id;
    private Long orderId;
    private String orderNo;
    private String userName;
    private Integer rating;
    private String content;
    private String tags;
    private String reply;
    private LocalDateTime replyAt;
    private Integer status;
    private LocalDateTime createdAt;
    private String productSummary;
}
