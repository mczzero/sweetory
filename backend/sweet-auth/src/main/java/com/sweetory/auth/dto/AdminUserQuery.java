package com.sweetory.auth.dto;

import lombok.Data;

@Data
public class AdminUserQuery {
    private String keyword;
    private String role;
    private Integer status;
    private int offset;
    private int size;
}
