package com.sweetory.trade.entity;

import com.sweetory.trade.dto.ReviewView;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
public class SweetOrder {
    private Long id;
    private String orderNo;
    private Long userId;
    private String userName;
    private String status;
    private String fulfillment;
    private Long storeId;
    private String storeName;
    private String storeAddress;
    private String storePhone;
    private Long slotId;
    private LocalDate appointmentDate;
    private String slotLabel;
    private Integer partySize;
    private String addressSnapshot;
    private String contactName;
    private String contactPhone;
    private String remark;
    private BigDecimal itemsAmount;
    private BigDecimal deliveryFee;
    private BigDecimal payableAmount;
    private String payMethod;
    private LocalDateTime paidAt;
    private LocalDateTime completedAt;
    private LocalDateTime cancelledAt;
    private String cancelReason;
    private String refundReason;
    private String refundNote;
    private LocalDateTime refundRequestedAt;
    private LocalDateTime refundedAt;
    private String refundPrevStatus;
    private Integer reviewed;
    private String idempotencyKey;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    private List<OrderItem> items;
    private List<OrderLog> logs;
    private ReviewView review;
    private List<PaymentRecord> payments;
}
