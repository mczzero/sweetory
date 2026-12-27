package com.sweetory.trade.mapper;

import com.sweetory.trade.entity.OrderLog;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface OrderLogMapper {
    int insert(OrderLog log);

    List<OrderLog> findByOrderId(@Param("orderId") Long orderId);
}
