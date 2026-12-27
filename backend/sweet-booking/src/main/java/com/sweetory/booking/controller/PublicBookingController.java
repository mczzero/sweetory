package com.sweetory.booking.controller;

import com.sweetory.booking.dto.BookingDtos;
import com.sweetory.booking.entity.Store;
import com.sweetory.booking.service.BookingService;
import com.sweetory.common.R;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/booking")
public class PublicBookingController {
    private final BookingService bookingService;

    public PublicBookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping("/stores")
    public R<List<Store>> stores() {
        return R.ok(bookingService.stores());
    }

    @GetMapping("/availability")
    public R<BookingDtos.AvailabilityView> availability(@RequestParam Long storeId,
                                                        @RequestParam String date,
                                                        @RequestParam String mode) {
        return R.ok(bookingService.availability(storeId, BookingService.parseDate(date), mode));
    }
}
