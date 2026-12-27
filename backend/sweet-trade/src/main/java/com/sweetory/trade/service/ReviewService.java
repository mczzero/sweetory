package com.sweetory.trade.service;

import com.sweetory.common.BizException;
import com.sweetory.common.PageResult;
import com.sweetory.trade.client.CatalogClient;
import com.sweetory.trade.client.RemoteModels;
import com.sweetory.trade.dto.ReviewQuery;
import com.sweetory.trade.dto.ReviewView;
import com.sweetory.trade.dto.TradeDtos;
import com.sweetory.trade.entity.OrderItem;
import com.sweetory.trade.entity.Review;
import com.sweetory.trade.entity.SweetOrder;
import com.sweetory.trade.mapper.OrderItemMapper;
import com.sweetory.trade.mapper.OrderMapper;
import com.sweetory.trade.mapper.ReviewMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
public class ReviewService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");

    private final ReviewMapper reviewMapper;
    private final OrderMapper orderMapper;
    private final OrderItemMapper itemMapper;
    private final CatalogClient catalogClient;
    private final String internalKey;

    public ReviewService(ReviewMapper reviewMapper, OrderMapper orderMapper, OrderItemMapper itemMapper,
                         CatalogClient catalogClient, @Value("${app.internal-key}") String internalKey) {
        this.reviewMapper = reviewMapper;
        this.orderMapper = orderMapper;
        this.itemMapper = itemMapper;
        this.catalogClient = catalogClient;
        this.internalKey = internalKey;
    }

    public List<ReviewView> publicReviews(Long productId, int limit) {
        return reviewMapper.findPublic(productId, false, Math.min(12, Math.max(1, limit))).stream()
                .map(review -> toView(review, true)).toList();
    }

    public List<ReviewView> featuredReviews(int limit) {
        return reviewMapper.findPublic(null, true, Math.min(12, Math.max(1, limit))).stream()
                .map(review -> toView(review, true)).toList();
    }

    @Transactional(rollbackFor = Exception.class)
    public ReviewView create(Long userId, Long orderId, TradeDtos.ReviewCreateRequest request) {
        SweetOrder order = orderMapper.findById(orderId);
        if (order == null || !userId.equals(order.getUserId())) {
            throw new BizException(404, "订单不存在");
        }
        if (!"COMPLETED".equals(order.getStatus())) {
            throw new BizException(409, "订单完成后才可以分享品尝感受");
        }
        if (order.getReviewed() != null && order.getReviewed() == 1) {
            throw new BizException(409, "这份订单已经评价过啦");
        }
        Review review = new Review();
        review.setOrderId(orderId);
        review.setUserId(userId);
        review.setUserName(order.getUserName());
        review.setRating(request.getRating());
        review.setContent(request.getContent().trim());
        review.setTags(request.getTags() == null ? "" : request.getTags().trim());
        review.setStatus(1);
        reviewMapper.insert(review);
        if (orderMapper.markReviewed(orderId) == 0) {
            throw new BizException(409, "这份订单已经评价过啦");
        }
        // 评价与目录服务采用最终一致：目录暂时不可用时保留评价成功，后续可由运维补算评分。
        Set<Long> productIds = itemMapper.findByOrderId(orderId).stream()
                .map(OrderItem::getProductId).collect(Collectors.toCollection(LinkedHashSet::new));
        for (Long productId : productIds) {
            try {
                var response = catalogClient.addRating(internalKey, productId, new RemoteModels.RatingPayload(request.getRating()));
                if (response == null || response.getCode() != 200) {
                    log.warn("评价后累计甜点 {} 评分失败：{}", productId, response == null ? "无响应" : response.getMessage());
                }
            } catch (Exception ex) {
                log.warn("评价后累计甜点 {} 评分失败：{}", productId, ex.getMessage());
            }
        }
        return toView(reviewMapper.findById(review.getId()), false);
    }

    public PageResult<ReviewView> adminPage(String keyword, Integer rating, Integer status, int page, int size) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(50, Math.max(1, size));
        ReviewQuery query = new ReviewQuery();
        query.setKeyword(keyword == null || keyword.isBlank() ? null : keyword.trim());
        query.setRating(rating);
        query.setStatus(status);
        query.setOffset((safePage - 1) * safeSize);
        query.setSize(safeSize);
        List<ReviewView> records = reviewMapper.findAdminPage(query).stream().map(review -> toView(review, false)).toList();
        return PageResult.of(records, reviewMapper.countAdmin(query), safePage, safeSize);
    }

    @Transactional
    public ReviewView reply(Long id, String reply) {
        Review review = reviewMapper.findById(id);
        if (review == null) {
            throw new BizException(404, "评价不存在");
        }
        reviewMapper.updateReply(id, reply.trim(), LocalDateTime.now(ZONE));
        return toView(reviewMapper.findById(id), false);
    }

    @Transactional
    public ReviewView updateStatus(Long id, Integer status) {
        Review review = reviewMapper.findById(id);
        if (review == null) {
            throw new BizException(404, "评价不存在");
        }
        if (status == null || (status != 0 && status != 1)) {
            throw new BizException(400, "评价显示状态只能是 0 或 1");
        }
        reviewMapper.updateStatus(id, status);
        return toView(reviewMapper.findById(id), false);
    }

    private ReviewView toView(Review review, boolean publicView) {
        ReviewView view = new ReviewView();
        view.setId(review.getId());
        view.setOrderId(review.getOrderId());
        if (!publicView) {
            view.setOrderNo(review.getOrderNo());
            view.setStatus(review.getStatus());
            view.setUserName(review.getUserName());
        } else {
            view.setUserName(maskName(review.getUserName()));
        }
        view.setRating(review.getRating());
        view.setContent(review.getContent());
        view.setTags(review.getTags());
        view.setReply(review.getReply());
        view.setReplyAt(review.getReplyAt());
        view.setCreatedAt(review.getCreatedAt());
        List<OrderItem> items = itemMapper.findByOrderId(review.getOrderId());
        Set<String> names = items.stream().map(OrderItem::getProductName)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        view.setProductSummary(String.join("、", names));
        return view;
    }

    private String maskName(String name) {
        if (name == null || name.isBlank()) {
            return "甜序客人";
        }
        if (name.length() == 1) {
            return name + "**";
        }
        return name.substring(0, 1) + "**";
    }
}
