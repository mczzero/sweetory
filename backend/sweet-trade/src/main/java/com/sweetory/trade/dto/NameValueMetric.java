package com.sweetory.trade.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class NameValueMetric {
    private String name;
    private long count;
    private BigDecimal amount;
}
