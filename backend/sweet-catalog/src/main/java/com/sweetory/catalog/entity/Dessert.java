package com.sweetory.catalog.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class Dessert {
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
    private Integer sortOrder;
    private Integer ratingSum;
    private Integer ratingCount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public double getRating() {
        if (ratingCount == null || ratingCount <= 0 || ratingSum == null) {
            return 0.0;
        }
        return Math.round(ratingSum * 10.0 / ratingCount) / 10.0;
    }
}
