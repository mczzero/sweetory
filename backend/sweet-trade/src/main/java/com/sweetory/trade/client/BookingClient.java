package com.sweetory.trade.client;

import com.sweetory.common.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;

@FeignClient(name = "sweet-booking", url = "${sweet.services.booking:http://127.0.0.1:9103}")
public interface BookingClient {
    @PostMapping("/internal/booking/reserve")
    R<RemoteModels.RemoteReserve> reserve(@RequestHeader("X-Internal-Key") String key,
                                          @RequestBody RemoteModels.ReservePayload payload);

    @PostMapping("/internal/booking/release")
    R<Boolean> release(@RequestHeader("X-Internal-Key") String key,
                       @RequestBody RemoteModels.ReleasePayload payload);
}
