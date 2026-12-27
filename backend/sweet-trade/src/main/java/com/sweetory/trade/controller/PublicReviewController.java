package com.sweetory.trade.controller;

import com.sweetory.common.R;
import com.sweetory.trade.dto.ReviewView;
import com.sweetory.trade.service.ReviewService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trade/reviews")
public class PublicReviewController {
    private final ReviewService reviewService;

    public PublicReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    public R<List<ReviewView>> list(@RequestParam(required = false) Long productId,
                                    @RequestParam(defaultValue = "4") int limit) {
        return R.ok(reviewService.publicReviews(productId, limit));
    }

    @GetMapping("/featured")
    public R<List<ReviewView>> featured(@RequestParam(defaultValue = "4") int limit) {
        return R.ok(reviewService.featuredReviews(limit));
    }
}
