package com.sweetory.trade.dto;

import com.sweetory.trade.entity.SweetOrder;
import lombok.Data;

import java.util.List;

@Data
public class DashboardView {
    private TradeStats stats;
    private List<DailyMetric> revenueTrend;
    private List<StatusMetric> statusDistribution;
    private List<NameValueMetric> fulfillmentDistribution;
    private List<NameValueMetric> topDesserts;
    private List<NameValueMetric> storeDistribution;
    private List<SweetOrder> recentOrders;
}
