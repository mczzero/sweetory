package com.sweetory.booking.mapper;

import com.sweetory.booking.entity.Store;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface StoreMapper {
    List<Store> findAllActive();

    Store findById(@Param("id") Long id);
}
