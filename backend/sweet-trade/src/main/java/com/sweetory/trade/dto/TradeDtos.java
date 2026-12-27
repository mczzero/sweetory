package com.sweetory.trade.dto;

import lombok.Data;

import jakarta.validation.constraints.*;

public final class TradeDtos {
    private TradeDtos() {
    }

    @Data
    public static class CartAddRequest {
        @NotNull(message = "请选择要加入的甜点")
        private Long productId;
        @NotNull(message = "请选择数量")
        @Min(value = 1, message = "数量至少为 1")
        @Max(value = 99, message = "单份甜点最多添加 99 件")
        private Integer quantity;
    }

    @Data
    public static class CartUpdateRequest {
        @Min(value = 1, message = "数量至少为 1")
        @Max(value = 99, message = "单份甜点最多添加 99 件")
        private Integer quantity;
        private Integer selected;
    }

    @Data
    public static class SelectAllRequest {
        @NotNull(message = "请选择全选状态")
        private Integer selected;
    }

    @Data
    public static class CheckoutRequest {
        @NotBlank(message = "请选择取餐方式")
        private String fulfillment;
        @NotNull(message = "请选择门店")
        private Long storeId;
        @NotNull(message = "请选择预约时段")
        private Long slotId;
        @Min(value = 1, message = "到店人数至少为 1 人")
        @Max(value = 8, message = "到店人数最多为 8 人，更多人数请联系门店")
        private Integer partySize;
        private Long addressId;
        @Size(max = 300, message = "备注最多 300 个字符")
        private String remark;
    }

    @Data
    public static class PayRequest {
        @NotBlank(message = "请选择支付方式")
        private String method;
    }

    @Data
    public static class RefundRequest {
        @NotBlank(message = "请填写退款原因")
        @Size(min = 2, max = 300, message = "退款原因需为 2-300 个字符")
        private String reason;
    }

    @Data
    public static class NoteRequest {
        @Size(max = 300, message = "处理说明最多 300 个字符")
        private String note;
    }

    @Data
    public static class ReviewCreateRequest {
        @NotNull(message = "请选择评分")
        @Min(value = 1, message = "评分最低为 1 星")
        @Max(value = 5, message = "评分最高为 5 星")
        private Integer rating;
        @NotBlank(message = "请写下你的品尝感受")
        @Size(min = 2, max = 600, message = "评价需为 2-600 个字符")
        private String content;
        @Size(max = 80, message = "评价标签最多 80 个字符")
        private String tags;
    }

    @Data
    public static class ReplyRequest {
        @NotBlank(message = "请填写回复内容")
        @Size(max = 500, message = "回复最多 500 个字符")
        private String reply;
    }

    @Data
    public static class ReviewStatusRequest {
        @NotNull(message = "请选择评价显示状态")
        private Integer status;
    }

    @Data
    public static class CancelRequest {
        @Size(max = 300, message = "取消原因最多 300 个字符")
        private String reason;
    }
}
