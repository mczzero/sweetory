package com.sweetory.catalog.mapper;

import com.sweetory.catalog.entity.Category;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface CategoryMapper {
    List<Category> findAllActive();

    Category findById(@Param("id") Long id);
}
