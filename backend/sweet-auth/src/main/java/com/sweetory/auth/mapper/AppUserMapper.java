package com.sweetory.auth.mapper;

import com.sweetory.auth.dto.AdminUserQuery;
import com.sweetory.auth.entity.AppUser;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface AppUserMapper {
    AppUser findByUsername(@Param("username") String username);

    AppUser findById(@Param("id") Long id);

    int insert(AppUser user);

    int updateProfile(@Param("id") Long id, @Param("nickname") String nickname, @Param("phone") String phone);

    int updatePassword(@Param("id") Long id, @Param("passwordHash") String passwordHash);

    int touchLogin(@Param("id") Long id);

    int updateStatus(@Param("id") Long id, @Param("status") Integer status);

    List<AppUser> findAdminPage(@Param("q") AdminUserQuery query);

    long countAdmin(@Param("q") AdminUserQuery query);
}
