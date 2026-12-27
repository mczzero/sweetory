package com.sweetory.trade.client;

import com.sweetory.common.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "sweet-catalog", url = "${sweet.services.catalog:http://127.0.0.1:9102}")
public interface CatalogClient {
    @GetMapping("/internal/catalog/desserts/{id}")
    R<RemoteModels.RemoteDessert> getDessert(@RequestHeader("X-Internal-Key") String key, @PathVariable("id") Long id);

    @PostMapping("/internal/catalog/desserts/{id}/deduct")
    R<RemoteModels.RemoteDessert> deduct(@RequestHeader("X-Internal-Key") String key, @PathVariable("id") Long id,
                                         @RequestBody RemoteModels.QuantityPayload payload);

    @PostMapping("/internal/catalog/desserts/{id}/restore")
    R<RemoteModels.RemoteDessert> restore(@RequestHeader("X-Internal-Key") String key, @PathVariable("id") Long id,
                                          @RequestBody RemoteModels.QuantityPayload payload);

    @PostMapping("/internal/catalog/desserts/{id}/rating")
    R<RemoteModels.RemoteDessert> addRating(@RequestHeader("X-Internal-Key") String key, @PathVariable("id") Long id,
                                            @RequestBody RemoteModels.RatingPayload payload);

    @PostMapping("/internal/catalog/desserts/{id}/sales")
    R<Void> addSales(@RequestHeader("X-Internal-Key") String key, @PathVariable("id") Long id,
                     @RequestBody RemoteModels.QuantityPayload payload);
}
