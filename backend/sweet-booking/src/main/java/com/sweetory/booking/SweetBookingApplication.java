package com.sweetory.booking;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(scanBasePackages = {"com.sweetory.booking", "com.sweetory.common.web"})
@MapperScan("com.sweetory.booking.mapper")
@EnableScheduling
public class SweetBookingApplication {
    public static void main(String[] args) {
        SpringApplication.run(SweetBookingApplication.class, args);
    }
}
