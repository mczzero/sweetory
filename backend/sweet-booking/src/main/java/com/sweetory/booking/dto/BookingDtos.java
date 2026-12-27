package com.sweetory.booking.dto;

import lombok.Data;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public final class BookingDtos {
    private BookingDtos() {
    }

    @Data
    public static class SlotView {
        private Long id;
        private Long storeId;
        private String mode;
        private LocalDate slotDate;
        private String startTime;
        private String endTime;
        private String label;
        private Integer capacity;
        private Integer booked;
        private Integer remaining;
        private Integer status;
        private Boolean available;
    }

    @Data
    public static class AvailabilityView {
        private Long storeId;
        private String storeName;
        private LocalDate date;
        private String mode;
        private java.util.List<SlotView> slots;
    }

    @Data
    public static class SlotUpdateRequest {
        @NotNull(message = "请输入可预约容量")
        @Min(value = 0, message = "容量不能为负数")
        @Max(value = 99, message = "容量不能超过 99")
        private Integer capacity;
        @NotNull(message = "请选择开放状态")
        private Integer status;
    }

    @Data
    public static class ReserveRequest {
        @NotNull(message = "缺少预约时段")
        private Long slotId;
        @NotBlank(message = "缺少订单号")
        @Size(max = 48, message = "订单号过长")
        private String orderNo;
        @NotNull(message = "缺少预约数量")
        @Min(value = 1, message = "预约数量至少为 1")
        @Max(value = 4, message = "单个订单最多预约 4 个时段")
        private Integer units;
    }

    @Data
    public static class ReleaseRequest {
        @NotBlank(message = "缺少订单号")
        private String orderNo;
    }

    @Data
    public static class ReserveResult {
        private Long reservationId;
        private Long slotId;
        private Long storeId;
        private String storeName;
        private String storeAddress;
        private String storePhone;
        private LocalDate slotDate;
        private String mode;
        private String startTime;
        private String endTime;
        private String slotLabel;
        private Integer units;
    }
}
