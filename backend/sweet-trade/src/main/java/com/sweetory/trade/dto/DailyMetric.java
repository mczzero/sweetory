package com.sweetory.trade.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DailyMetric {
    private LocalDate metricDay;
    private BigDecimal amount;
    private long orderCount;
}
