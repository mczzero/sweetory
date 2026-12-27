package com.sweetory.trade.controller;

import com.sweetory.common.PageResult;
import com.sweetory.common.R;
import com.sweetory.trade.dto.*;
import com.sweetory.trade.entity.SweetOrder;
import com.sweetory.trade.service.DashboardService;
import com.sweetory.trade.service.OrderService;
import com.sweetory.trade.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/trade/admin")
public class AdminTradeController {
    private final DashboardService dashboardService;
    private final OrderService orderService;
    private final ReviewService reviewService;

    public AdminTradeController(DashboardService dashboardService, OrderService orderService, ReviewService reviewService) {
        this.dashboardService = dashboardService;
        this.orderService = orderService;
        this.reviewService = reviewService;
    }

    @GetMapping("/dashboard")
    public R<DashboardView> dashboard() {
        return R.ok(dashboardService.dashboard());
    }

    @GetMapping("/orders")
    public R<PageResult<SweetOrder>> orders(@RequestParam(required = false) String keyword,
                                            @RequestParam(required = false) String status,
                                            @RequestParam(required = false) String fulfillment,
                                            @RequestParam(defaultValue = "1") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return R.ok(orderService.adminOrders(keyword, status, fulfillment, page, size));
    }

    @GetMapping("/orders/{id}")
    public R<SweetOrder> orderDetail(@PathVariable Long id) {
        return R.ok(orderService.detailAdmin(id));
    }

    @PostMapping("/orders/{id}/start")
    public R<SweetOrder> start(@PathVariable Long id) {
        return R.ok("已确认订单并开始制作", orderService.startPreparing(id));
    }

    @PostMapping("/orders/{id}/ready")
    public R<SweetOrder> ready(@PathVariable Long id) {
        return R.ok("已标记为待取餐 / 待享用 / 配送中", orderService.markReady(id));
    }

    @PostMapping("/orders/{id}/complete")
    public R<SweetOrder> complete(@PathVariable Long id) {
        return R.ok("订单已完成", orderService.completeByAdmin(id));
    }

    @PostMapping("/orders/{id}/refund/approve")
    public R<SweetOrder> approveRefund(@PathVariable Long id,
                                       @Valid @RequestBody(required = false) TradeDtos.NoteRequest request) {
        return R.ok("退款已通过（演示）", orderService.approveRefund(id, request == null ? null : request.getNote()));
    }

    @PostMapping("/orders/{id}/refund/reject")
    public R<SweetOrder> rejectRefund(@PathVariable Long id,
                                      @Valid @RequestBody(required = false) TradeDtos.NoteRequest request) {
        return R.ok("退款申请已驳回", orderService.rejectRefund(id, request == null ? null : request.getNote()));
    }

    @GetMapping("/reviews")
    public R<PageResult<ReviewView>> reviews(@RequestParam(required = false) String keyword,
                                             @RequestParam(required = false) Integer rating,
                                             @RequestParam(required = false) Integer status,
                                             @RequestParam(defaultValue = "1") int page,
                                             @RequestParam(defaultValue = "10") int size) {
        return R.ok(reviewService.adminPage(keyword, rating, status, page, size));
    }

    @PutMapping("/reviews/{id}/reply")
    public R<ReviewView> reply(@PathVariable Long id, @Valid @RequestBody TradeDtos.ReplyRequest request) {
        return R.ok("回复已发布", reviewService.reply(id, request.getReply()));
    }

    @PutMapping("/reviews/{id}/status")
    public R<ReviewView> reviewStatus(@PathVariable Long id, @Valid @RequestBody TradeDtos.ReviewStatusRequest request) {
        return R.ok(request.getStatus() == 1 ? "评价已恢复展示" : "评价已隐藏", reviewService.updateStatus(id, request.getStatus()));
    }
}
