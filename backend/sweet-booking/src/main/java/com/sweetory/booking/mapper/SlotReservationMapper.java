package com.sweetory.booking.mapper;

import com.sweetory.booking.entity.SlotReservation;
import org.apache.ibatis.annotations.Param;

public interface SlotReservationMapper {
    SlotReservation findByOrderNo(@Param("orderNo") String orderNo);

    int insert(SlotReservation reservation);

    int markReleased(@Param("id") Long id);
}
