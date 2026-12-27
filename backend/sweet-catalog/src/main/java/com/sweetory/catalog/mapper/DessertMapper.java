package com.sweetory.catalog.mapper;

import com.sweetory.catalog.dto.DessertQuery;
import com.sweetory.catalog.entity.Dessert;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface DessertMapper {
    List<Dessert> findPage(@Param("q") DessertQuery query);

    long count(@Param("q") DessertQuery query);

    Dessert findPublicById(@Param("id") Long id);

    Dessert findById(@Param("id") Long id);

    int insert(Dessert dessert);

    int update(Dessert dessert);

    int updateStatus(@Param("id") Long id, @Param("status") Integer status);

    int updateFeatured(@Param("id") Long id, @Param("featured") Integer featured);

    int deductStock(@Param("id") Long id, @Param("quantity") int quantity);

    int restoreStock(@Param("id") Long id, @Param("quantity") int quantity);

    int addRating(@Param("id") Long id, @Param("rating") int rating);

    int addSales(@Param("id") Long id, @Param("quantity") int quantity);
}
