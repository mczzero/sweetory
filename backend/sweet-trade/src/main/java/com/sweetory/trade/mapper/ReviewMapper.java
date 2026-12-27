package com.sweetory.trade.mapper;

import com.sweetory.trade.dto.ReviewQuery;
import com.sweetory.trade.entity.Review;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface ReviewMapper {
    int insert(Review review);

    Review findByOrderId(@Param("orderId") Long orderId);

    Review findById(@Param("id") Long id);

    List<Review> findPublic(@Param("productId") Long productId, @Param("featured") boolean featured,
                            @Param("limit") int limit);

    List<Review> findAdminPage(@Param("q") ReviewQuery query);

    long countAdmin(@Param("q") ReviewQuery query);

    int updateReply(@Param("id") Long id, @Param("reply") String reply, @Param("replyAt") LocalDateTime replyAt);

    int updateStatus(@Param("id") Long id, @Param("status") Integer status);
}
