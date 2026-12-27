package com.sweetory.trade.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Review {
    private Long id;
    private Long orderId;
    private String orderNo;
    private Long userId;
    private String userName;
    private Integer rating;
    private String content;
    private String tags;
    private String reply;
    private LocalDateTime replyAt;
    private Integer status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
