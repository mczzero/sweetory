package com.sweetory.auth;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = {"com.sweetory.auth", "com.sweetory.common.web"})
@MapperScan("com.sweetory.auth.mapper")
public class SweetAuthApplication {
    public static void main(String[] args) {
        SpringApplication.run(SweetAuthApplication.class, args);
    }
}
