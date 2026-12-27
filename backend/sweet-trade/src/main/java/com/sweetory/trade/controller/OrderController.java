package com.sweetory.trade.controller;

import com.sweetory.common.PageResult;
import com.sweetory.common.R;
import com.sweetory.trade.dto.ReviewView;
import com.sweetory.trade.dto.TradeDtos;
import com.sweetory.trade.entity.SweetOrder;
import com.sweetory.trade.service.OrderService;
import com.sweetory.trade.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/trade/orders")
public class OrderController {
    private final OrderService orderService;
    private final ReviewService reviewService;

    public OrderController(OrderService orderService, ReviewService reviewService) {
        this.orderService = orderService;
        this.reviewService = reviewService;
    }

    @PostMapping
    public R<SweetOrder> create(@RequestHeader("X-User-Id") Long userId,
                                @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
                                @Valid @RequestBody TradeDtos.CheckoutRequest request) {
        return R.ok("订单已创建，请完成支付", orderService.create(userId, idempotencyKey, request));
    }

    @GetMapping
    public R<PageResult<SweetOrder>> list(@RequestHeader("X-User-Id") Long userId,
                                           @RequestParam(required = false) String status,
                                           @RequestParam(defaultValue = "1") int page,
                                           @RequestParam(defaultValue = "6") int size) {
        return R.ok(orderService.userOrders(userId, status, page, size));
    }

    @GetMapping("/{id}")
    public R<SweetOrder> detail(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id) {
        return R.ok(orderService.detailForUser(userId, id));
    }

    @PostMapping("/{id}/pay")
    public R<SweetOrder> pay(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id,
                             @Valid @RequestBody TradeDtos.PayRequest request) {
        return R.ok("支付成功，预约已确认", orderService.pay(userId, id, request.getMethod()));
    }

    @PostMapping("/{id}/cancel")
    public R<SweetOrder> cancel(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id,
                                @RequestBody(required = false) TradeDtos.CancelRequest request) {
        return R.ok("预约已取消", orderService.cancel(userId, id, request == null ? null : request.getReason()));
    }

    @PostMapping("/{id}/refund")
    public R<SweetOrder> refund(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id,
                                @Valid @RequestBody TradeDtos.RefundRequest request) {
        return R.ok("退款申请已提交，等待门店审核", orderService.refund(userId, id, request.getReason()));
    }

    @PostMapping("/{id}/complete")
    public R<SweetOrder> complete(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id) {
        return R.ok("已确认完成，欢迎分享品尝感受", orderService.confirmComplete(userId, id));
    }

    @PostMapping("/{id}/review")
    public R<ReviewView> review(@RequestHeader("X-User-Id") Long userId, @PathVariable Long id,
                                @Valid @RequestBody TradeDtos.ReviewCreateRequest request) {
        return R.ok("谢谢你的认真分享", reviewService.create(userId, id, request));
    }
}
