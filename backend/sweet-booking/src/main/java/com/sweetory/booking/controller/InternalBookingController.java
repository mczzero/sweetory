package com.sweetory.booking.controller;

import com.sweetory.booking.dto.BookingDtos;
import com.sweetory.booking.service.BookingService;
import com.sweetory.common.InternalGuard;
import com.sweetory.common.R;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/internal/booking")
public class InternalBookingController {
    private final BookingService bookingService;
    private final String internalKey;

    public InternalBookingController(BookingService bookingService, @Value("${app.internal-key}") String internalKey) {
        this.bookingService = bookingService;
        this.internalKey = internalKey;
    }

    @PostMapping("/reserve")
    public R<BookingDtos.ReserveResult> reserve(@RequestHeader(value = "X-Internal-Key", required = false) String key,
                                                @Valid @RequestBody BookingDtos.ReserveRequest request) {
        InternalGuard.check(key, internalKey);
        return R.ok(bookingService.reserve(request));
    }

    @PostMapping("/release")
    public R<Boolean> release(@RequestHeader(value = "X-Internal-Key", required = false) String key,
                              @Valid @RequestBody BookingDtos.ReleaseRequest request) {
        InternalGuard.check(key, internalKey);
        return R.ok(bookingService.release(request.getOrderNo()));
    }
}
