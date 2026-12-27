package com.sweetory.catalog.controller;

import com.sweetory.catalog.dto.CatalogDtos;
import com.sweetory.catalog.entity.Dessert;
import com.sweetory.catalog.service.CatalogService;
import com.sweetory.common.PageResult;
import com.sweetory.common.R;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/catalog/admin/desserts")
public class AdminCatalogController {
    private final CatalogService catalogService;

    public AdminCatalogController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping
    public R<PageResult<Dessert>> list(@RequestParam(required = false) String keyword,
                                       @RequestParam(required = false) Long categoryId,
                                       @RequestParam(required = false) Integer status,
                                       @RequestParam(defaultValue = "1") int page,
                                       @RequestParam(defaultValue = "10") int size) {
        return R.ok(catalogService.adminPage(keyword, categoryId, status, page, size));
    }

    @PostMapping
    public R<Dessert> create(@Valid @RequestBody CatalogDtos.DessertRequest request) {
        return R.ok("甜点已加入菜单", catalogService.create(request));
    }

    @PutMapping("/{id}")
    public R<Dessert> update(@PathVariable Long id, @Valid @RequestBody CatalogDtos.DessertRequest request) {
        return R.ok("甜点信息已保存", catalogService.update(id, request));
    }

    @PutMapping("/{id}/status")
    public R<Dessert> updateStatus(@PathVariable Long id, @Valid @RequestBody CatalogDtos.StatusRequest request) {
        return R.ok(request.getStatus() == 1 ? "已上架" : "已下架", catalogService.updateStatus(id, request.getStatus()));
    }

    @PutMapping("/{id}/featured")
    public R<Dessert> updateFeatured(@PathVariable Long id, @Valid @RequestBody CatalogDtos.FeaturedRequest request) {
        return R.ok("推荐状态已更新", catalogService.updateFeatured(id, request.getFeatured()));
    }
}
