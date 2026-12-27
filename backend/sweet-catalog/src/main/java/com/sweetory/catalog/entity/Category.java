package com.sweetory.catalog.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Category {
    private Long id;
    private String name;
    private String enName;
    private String iconKey;
    private String intro;
    private Integer sortOrder;
    private Integer status;
    private LocalDateTime createdAt;
}
