package com.sweetory.trade.mapper;

import com.sweetory.trade.dto.*;
import com.sweetory.trade.entity.SweetOrder;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public interface OrderMapper {
    int insert(SweetOrder order);

    SweetOrder findById(@Param("id") Long id);

    List<SweetOrder> findPage(@Param("q") OrderQuery query);

    long countPage(@Param("q") OrderQuery query);

    int markPaid(@Param("id") Long id, @Param("method") String method, @Param("paidAt") LocalDateTime paidAt);

    int startPreparing(@Param("id") Long id);

    int markReady(@Param("id") Long id);

    int markCompleted(@Param("id") Long id, @Param("completedAt") LocalDateTime completedAt);

    int markCancelled(@Param("id") Long id, @Param("reason") String reason, @Param("cancelledAt") LocalDateTime cancelledAt);

    int markRefunding(@Param("id") Long id, @Param("reason") String reason, @Param("requestedAt") LocalDateTime requestedAt);

    int markRefunded(@Param("id") Long id, @Param("note") String note, @Param("refundedAt") LocalDateTime refundedAt);

    int rejectRefund(@Param("id") Long id, @Param("note") String note);

    int markReviewed(@Param("id") Long id);

    List<SweetOrder> findExpiredPending(@Param("cutoff") LocalDateTime cutoff, @Param("limit") int limit);

    TradeStats stats(@Param("todayStart") LocalDateTime todayStart, @Param("today") LocalDate today);

    List<DailyMetric> revenueByDay(@Param("fromTime") LocalDateTime fromTime);

    List<StatusMetric> countByStatus();

    List<NameValueMetric> countByFulfillment();

    List<NameValueMetric> topDesserts();

    List<NameValueMetric> storeDistribution();
}
