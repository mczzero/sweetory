package com.sweetory.booking.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class SlotInitializer {
    private final BookingService bookingService;

    public SlotInitializer(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void initialize() {
        try {
            bookingService.ensureUpcomingSlots();
        } catch (Exception ex) {
            log.error("启动时生成预约时段失败", ex);
        }
    }
}
