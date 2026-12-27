package com.sweetory.trade.client;

import com.sweetory.common.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

@FeignClient(name = "sweet-auth", url = "${sweet.services.auth:http://127.0.0.1:9101}")
public interface AuthClient {
    @GetMapping("/internal/auth/users/{id}")
    R<RemoteModels.RemoteUser> getUser(@RequestHeader("X-Internal-Key") String key, @PathVariable("id") Long id);

    @GetMapping("/internal/auth/addresses/{id}")
    R<RemoteModels.RemoteAddress> getAddress(@RequestHeader("X-Internal-Key") String key, @PathVariable("id") Long id);
}
