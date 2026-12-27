package com.sweetory.booking.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Store {
    private Long id;
    private String name;
    private String shortName;
    private String district;
    private String address;
    private String phone;
    private String hours;
    private String intro;
    private String tags;
    private String theme;
    private Integer sortOrder;
    private Integer status;
    private LocalDateTime createdAt;
}
