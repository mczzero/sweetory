package com.sweetory.booking.mapper;

import com.sweetory.booking.entity.BookingSlot;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public interface BookingSlotMapper {
    BookingSlot findById(@Param("id") Long id);

    List<BookingSlot> findByStoreDateMode(@Param("storeId") Long storeId, @Param("date") LocalDate date,
                                         @Param("mode") String mode);

    List<BookingSlot> findByStoreDate(@Param("storeId") Long storeId, @Param("date") LocalDate date);

    int exists(@Param("storeId") Long storeId, @Param("date") LocalDate date, @Param("mode") String mode,
               @Param("startTime") LocalTime startTime);

    int insert(BookingSlot slot);

    int reserve(@Param("id") Long id, @Param("units") int units);

    int release(@Param("id") Long id, @Param("units") int units);

    int updateSettings(@Param("id") Long id, @Param("capacity") int capacity, @Param("status") int status);
}
