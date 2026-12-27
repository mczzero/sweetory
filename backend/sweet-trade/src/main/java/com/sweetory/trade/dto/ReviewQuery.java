package com.sweetory.trade.dto;

import lombok.Data;

@Data
public class ReviewQuery {
    private String keyword;
    private Integer rating;
    private Integer status;
    private int offset;
    private int size;
}
