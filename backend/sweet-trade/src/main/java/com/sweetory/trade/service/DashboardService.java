package com.sweetory.trade.service;

import com.sweetory.trade.dto.*;
import com.sweetory.trade.entity.SweetOrder;
import com.sweetory.trade.mapper.OrderItemMapper;
import com.sweetory.trade.mapper.OrderMapper;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {
    private final OrderMapper orderMapper;
    private final OrderItemMapper itemMapper;

    public DashboardService(OrderMapper orderMapper, OrderItemMapper itemMapper) {
        this.orderMapper = orderMapper;
        this.itemMapper = itemMapper;
    }

    public DashboardView dashboard() {
        LocalDate today = LocalDate.now(OrderService.ZONE);
        LocalDateTime todayStart = today.atStartOfDay();
        TradeStats stats = orderMapper.stats(todayStart, today);
        List<DailyMetric> rawTrend = orderMapper.revenueByDay(today.minusDays(13).atStartOfDay());
        Map<LocalDate, DailyMetric> byDay = new HashMap<>();
        for (DailyMetric metric : rawTrend) {
            byDay.put(metric.getMetricDay(), metric);
        }
        List<DailyMetric> trend = new ArrayList<>();
        for (int i = 13; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            DailyMetric metric = byDay.get(day);
            trend.add(metric != null ? metric : new DailyMetric(day, BigDecimal.ZERO, 0));
        }
        OrderQuery recentQuery = new OrderQuery();
        recentQuery.setOffset(0);
        recentQuery.setSize(6);
        List<SweetOrder> recent = orderMapper.findPage(recentQuery);
        for (SweetOrder order : recent) {
            order.setItems(itemMapper.findByOrderId(order.getId()));
        }
        DashboardView view = new DashboardView();
        view.setStats(stats);
        view.setRevenueTrend(trend);
        view.setStatusDistribution(orderMapper.countByStatus());
        view.setFulfillmentDistribution(orderMapper.countByFulfillment());
        view.setTopDesserts(orderMapper.topDesserts());
        view.setStoreDistribution(orderMapper.storeDistribution());
        view.setRecentOrders(recent);
        return view;
    }
}
