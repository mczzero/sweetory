package com.sweetory.auth.mapper;

import com.sweetory.auth.entity.Address;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface AddressMapper {
    List<Address> findByUserId(@Param("userId") Long userId);

    Address findById(@Param("id") Long id);

    long countByUserId(@Param("userId") Long userId);

    int insert(Address address);

    int update(Address address);

    int deleteById(@Param("id") Long id, @Param("userId") Long userId);

    int clearDefault(@Param("userId") Long userId);

    int setDefault(@Param("id") Long id, @Param("userId") Long userId);

    Address findFirstByUserId(@Param("userId") Long userId);
}
