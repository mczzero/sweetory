package com.sweetory.trade;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(scanBasePackages = {"com.sweetory.trade", "com.sweetory.common.web"})
@MapperScan("com.sweetory.trade.mapper")
@EnableFeignClients(basePackages = "com.sweetory.trade.client")
@EnableScheduling
public class SweetTradeApplication {
    public static void main(String[] args) {
        SpringApplication.run(SweetTradeApplication.class, args);
    }
}
