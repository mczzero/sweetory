package com.sweetory.booking.controller;

import com.sweetory.booking.dto.BookingDtos;
import com.sweetory.booking.service.BookingService;
import com.sweetory.common.R;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/booking/admin")
public class AdminBookingController {
    private final BookingService bookingService;

    public AdminBookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping("/slots")
    public R<Map<String, Object>> slots(@RequestParam Long storeId, @RequestParam(required = false) String date) {
        return R.ok(bookingService.adminSlots(storeId, BookingService.parseDate(date)));
    }

    @PutMapping("/slots/{id}")
    public R<BookingDtos.SlotView> updateSlot(@PathVariable Long id, @Valid @RequestBody BookingDtos.SlotUpdateRequest request) {
        return R.ok("时段设置已保存", bookingService.updateSlot(id, request));
    }
}
