package com.sweetory.catalog.controller;

import com.sweetory.catalog.dto.CatalogDtos;
import com.sweetory.catalog.entity.Dessert;
import com.sweetory.catalog.service.CatalogService;
import com.sweetory.common.InternalGuard;
import com.sweetory.common.R;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/internal/catalog/desserts")
public class InternalCatalogController {
    private final CatalogService catalogService;
    private final String internalKey;

    public InternalCatalogController(CatalogService catalogService, @Value("${app.internal-key}") String internalKey) {
        this.catalogService = catalogService;
        this.internalKey = internalKey;
    }

    @GetMapping("/{id}")
    public R<Dessert> get(@RequestHeader(value = "X-Internal-Key", required = false) String key, @PathVariable Long id) {
        InternalGuard.check(key, internalKey);
        return R.ok(catalogService.requireById(id));
    }

    @PostMapping("/{id}/deduct")
    public R<Dessert> deduct(@RequestHeader(value = "X-Internal-Key", required = false) String key,
                             @PathVariable Long id, @Valid @RequestBody CatalogDtos.QuantityRequest request) {
        InternalGuard.check(key, internalKey);
        return R.ok(catalogService.deduct(id, request.getQuantity()));
    }

    @PostMapping("/{id}/restore")
    public R<Dessert> restore(@RequestHeader(value = "X-Internal-Key", required = false) String key,
                              @PathVariable Long id, @Valid @RequestBody CatalogDtos.QuantityRequest request) {
        InternalGuard.check(key, internalKey);
        return R.ok(catalogService.restore(id, request.getQuantity()));
    }

    @PostMapping("/{id}/rating")
    public R<Dessert> rating(@RequestHeader(value = "X-Internal-Key", required = false) String key,
                             @PathVariable Long id, @Valid @RequestBody CatalogDtos.RatingRequest request) {
        InternalGuard.check(key, internalKey);
        return R.ok(catalogService.addRating(id, request.getRating()));
    }

    @PostMapping("/{id}/sales")
    public R<Void> sales(@RequestHeader(value = "X-Internal-Key", required = false) String key,
                         @PathVariable Long id, @Valid @RequestBody CatalogDtos.QuantityRequest request) {
        InternalGuard.check(key, internalKey);
        catalogService.addSales(id, request.getQuantity());
        return R.ok();
    }
}
