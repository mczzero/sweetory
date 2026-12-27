package com.sweetory.trade.client;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public final class RemoteModels {
    private RemoteModels() {
    }

    @Data
    public static class RemoteUser {
        private Long id;
        private String username;
        private String nickname;
        private String phone;
        private String role;
        private Integer status;
    }

    @Data
    public static class RemoteAddress {
        private Long id;
        private Long userId;
        private String contactName;
        private String phone;
        private String region;
        private String detail;
        private String tag;
        private Integer isDefault;
    }

    @Data
    public static class RemoteDessert {
        private Long id;
        private Long categoryId;
        private String categoryName;
        private String name;
        private String englishName;
        private String subtitle;
        private String description;
        private BigDecimal price;
        private BigDecimal originalPrice;
        private String image;
        private String tags;
        private String allergens;
        private String storage;
        private String shelfLife;
        private Integer stock;
        private Integer sales;
        private Integer featured;
        private Integer status;
        private Integer ratingSum;
        private Integer ratingCount;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }

    @Data
    public static class RemoteReserve {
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

    public record QuantityPayload(int quantity) {
    }

    public record RatingPayload(int rating) {
    }

    public record ReservePayload(Long slotId, String orderNo, int units) {
    }

    public record ReleasePayload(String orderNo) {
    }
}
