package com.sweetory.catalog.dto;

import lombok.Data;

@Data
public class DessertQuery {
    private Long categoryId;
    private String keyword;
    private Integer status;
    private Integer featured;
    private String sort;
    private int offset;
    private int size;
}
