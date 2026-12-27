package com.sweetory.auth.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class AppUser {
    private Long id;
    private String username;
    @JsonIgnore
    private String passwordHash;
    private String nickname;
    private String phone;
    private String role;
    private Integer status;
    private LocalDateTime lastLoginAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
