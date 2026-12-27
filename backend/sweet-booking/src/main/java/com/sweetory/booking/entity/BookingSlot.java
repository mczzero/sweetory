package com.sweetory.booking.entity;

import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
public class BookingSlot {
    private Long id;
    private Long storeId;
    private LocalDate slotDate;
    private String mode;
    private LocalTime startTime;
    private LocalTime endTime;
    private Integer capacity;
    private Integer booked;
    private Integer status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
