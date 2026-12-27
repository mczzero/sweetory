package com.sweetory.trade.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class TradeStats {
    private BigDecimal totalRevenue;
    private BigDecimal todayRevenue;
    private long totalOrders;
    private long todayOrders;
    private long activeOrders;
    private long pendingPayment;
    private long refunding;
    private long completedOrders;
    private long todayAppointments;
}
