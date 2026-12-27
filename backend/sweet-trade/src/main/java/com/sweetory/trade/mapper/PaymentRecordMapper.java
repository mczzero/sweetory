package com.sweetory.trade.mapper;

import com.sweetory.trade.entity.PaymentRecord;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface PaymentRecordMapper {
    int insert(PaymentRecord record);

    List<PaymentRecord> findByOrderId(@Param("orderId") Long orderId);
}
