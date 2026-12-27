package com.sweetory.catalog;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = {"com.sweetory.catalog", "com.sweetory.common.web"})
@MapperScan("com.sweetory.catalog.mapper")
public class SweetCatalogApplication {
    public static void main(String[] args) {
        SpringApplication.run(SweetCatalogApplication.class, args);
    }
}
