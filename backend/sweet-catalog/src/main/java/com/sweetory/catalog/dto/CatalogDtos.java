package com.sweetory.catalog.dto;

import lombok.Data;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public final class CatalogDtos {
    private CatalogDtos() {
    }

    @Data
    public static class DessertRequest {
        @NotNull(message = "请选择甜点分类")
        private Long categoryId;
        @NotBlank(message = "请输入甜点名称")
        @Size(max = 60, message = "甜点名称最多 60 个字符")
        private String name;
        @Size(max = 80, message = "英文名最多 80 个字符")
        private String englishName;
        @Size(max = 120, message = "副标题最多 120 个字符")
        private String subtitle;
        @Size(max = 1500, message = "描述最多 1500 个字符")
        private String description;
        @NotNull(message = "请输入售价")
        @DecimalMin(value = "0.01", message = "售价必须大于 0")
        @Digits(integer = 8, fraction = 2, message = "售价格式不正确")
        private BigDecimal price;
        @DecimalMin(value = "0.01", message = "原价必须大于 0")
        @Digits(integer = 8, fraction = 2, message = "原价格式不正确")
        private BigDecimal originalPrice;
        @NotBlank(message = "请选择或填写甜点图片")
        @Size(max = 240, message = "图片地址过长")
        private String image;
        @Size(max = 120, message = "标签最多 120 个字符")
        private String tags;
        @Size(max = 200, message = "过敏原说明最多 200 个字符")
        private String allergens;
        @Size(max = 80, message = "储存方式最多 80 个字符")
        private String storage;
        @Size(max = 80, message = "赏味期最多 80 个字符")
        private String shelfLife;
        @NotNull(message = "请输入库存")
        @Min(value = 0, message = "库存不能为负数")
        @Max(value = 9999, message = "库存不能超过 9999")
        private Integer stock;
        private Integer featured;
        private Integer status;
        private Integer sortOrder;
    }

    @Data
    public static class StatusRequest {
        @NotNull(message = "请选择上下架状态")
        private Integer status;
    }

    @Data
    public static class FeaturedRequest {
        @NotNull(message = "请选择推荐状态")
        private Integer featured;
    }

    @Data
    public static class QuantityRequest {
        @NotNull(message = "缺少数量")
        @Min(value = 1, message = "数量至少为 1")
        @Max(value = 99, message = "单次数量不能超过 99")
        private Integer quantity;
    }

    @Data
    public static class RatingRequest {
        @NotNull(message = "缺少评分")
        @Min(value = 1, message = "评分最低为 1")
        @Max(value = 5, message = "评分最高为 5")
        private Integer rating;
    }
}
