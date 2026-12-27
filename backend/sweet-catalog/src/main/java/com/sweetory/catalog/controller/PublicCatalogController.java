package com.sweetory.catalog.controller;

import com.sweetory.catalog.entity.Category;
import com.sweetory.catalog.entity.Dessert;
import com.sweetory.catalog.service.CatalogService;
import com.sweetory.common.PageResult;
import com.sweetory.common.R;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/catalog")
public class PublicCatalogController {
    private final CatalogService catalogService;

    public PublicCatalogController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping("/home")
    public R<Map<String, Object>> home() {
        return R.ok(catalogService.home());
    }

    @GetMapping("/categories")
    public R<List<Category>> categories() {
        return R.ok(catalogService.categories());
    }

    @GetMapping("/desserts")
    public R<PageResult<Dessert>> desserts(@RequestParam(required = false) Long categoryId,
                                          @RequestParam(required = false) String keyword,
                                          @RequestParam(defaultValue = "default") String sort,
                                          @RequestParam(required = false) Integer featured,
                                          @RequestParam(defaultValue = "1") int page,
                                          @RequestParam(defaultValue = "24") int size) {
        return R.ok(catalogService.publicPage(categoryId, keyword, sort, featured, page, size));
    }

    @GetMapping("/desserts/{id}")
    public R<Dessert> dessert(@PathVariable Long id) {
        return R.ok(catalogService.publicDetail(id));
    }
}
