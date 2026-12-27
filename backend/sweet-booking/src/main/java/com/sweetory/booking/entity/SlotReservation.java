package com.sweetory.booking.entity;

import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
public class SlotReservation {
    private Long id;
    private String orderNo;
    private Long slotId;
    private Long storeId;
    private LocalDate slotDate;
    private String mode;
    private LocalTime startTime;
    private LocalTime endTime;
    private Integer units;
    private String status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
