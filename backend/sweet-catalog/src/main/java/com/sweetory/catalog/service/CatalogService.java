package com.sweetory.catalog.service;

import com.sweetory.catalog.dto.CatalogDtos;
import com.sweetory.catalog.dto.DessertQuery;
import com.sweetory.catalog.entity.Category;
import com.sweetory.catalog.entity.Dessert;
import com.sweetory.catalog.mapper.CategoryMapper;
import com.sweetory.catalog.mapper.DessertMapper;
import com.sweetory.common.BizException;
import com.sweetory.common.PageResult;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class CatalogService {
    private final CategoryMapper categoryMapper;
    private final DessertMapper dessertMapper;
    private final CatalogCacheService cacheService;

    public CatalogService(CategoryMapper categoryMapper, DessertMapper dessertMapper, CatalogCacheService cacheService) {
        this.categoryMapper = categoryMapper;
        this.dessertMapper = dessertMapper;
        this.cacheService = cacheService;
    }

    public List<Category> categories() {
        List<Category> cached = cacheService.getCategories();
        if (cached != null) {
            return cached;
        }
        List<Category> categories = categoryMapper.findAllActive();
        cacheService.putCategories(categories);
        return categories;
    }

    public Map<String, Object> home() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("categories", categories());
        data.put("featured", dessertMapper.findPage(publicQuery(null, null, "default", 1, 8, 1)));
        data.put("bestsellers", dessertMapper.findPage(publicQuery(null, null, "sales", 1, 4, null)));
        return data;
    }

    public PageResult<Dessert> publicPage(Long categoryId, String keyword, String sort, Integer featured,
                                          int page, int size) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(48, Math.max(1, size));
        DessertQuery query = publicQuery(categoryId, keyword, sort, safePage, safeSize, featured);
        return PageResult.of(dessertMapper.findPage(query), dessertMapper.count(query), safePage, safeSize);
    }

    private DessertQuery publicQuery(Long categoryId, String keyword, String sort, int page, int size, Integer featured) {
        DessertQuery query = new DessertQuery();
        query.setCategoryId(categoryId);
        query.setKeyword(normalizeText(keyword));
        query.setSort(sort == null ? "default" : sort);
        query.setFeatured(featured);
        query.setStatus(1);
        query.setOffset((page - 1) * size);
        query.setSize(size);
        return query;
    }

    public Dessert publicDetail(Long id) {
        Dessert cached = cacheService.getDessert(id);
        if (cached != null) {
            return cached;
        }
        Dessert dessert = dessertMapper.findPublicById(id);
        if (dessert == null) {
            throw new BizException(404, "这份甜点暂时不在菜单上，去看看其他心动选择吧");
        }
        cacheService.putDessert(dessert);
        return dessert;
    }

    public PageResult<Dessert> adminPage(String keyword, Long categoryId, Integer status, int page, int size) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(50, Math.max(1, size));
        DessertQuery query = new DessertQuery();
        query.setCategoryId(categoryId);
        query.setKeyword(normalizeText(keyword));
        query.setStatus(status);
        query.setSort("default");
        query.setOffset((safePage - 1) * safeSize);
        query.setSize(safeSize);
        return PageResult.of(dessertMapper.findPage(query), dessertMapper.count(query), safePage, safeSize);
    }

    @Transactional
    public Dessert create(CatalogDtos.DessertRequest request) {
        Dessert dessert = new Dessert();
        applyRequest(request, dessert);
        dessertMapper.insert(dessert);
        cacheService.evictAll();
        return dessertMapper.findById(dessert.getId());
    }

    @Transactional
    public Dessert update(Long id, CatalogDtos.DessertRequest request) {
        Dessert existing = requireById(id);
        applyRequest(request, existing);
        dessertMapper.update(existing);
        cacheService.evictAll();
        return dessertMapper.findById(id);
    }

    @Transactional
    public Dessert updateStatus(Long id, Integer status) {
        requireById(id);
        if (status == null || (status != 0 && status != 1)) {
            throw new BizException(400, "上下架状态只能是 0 或 1");
        }
        dessertMapper.updateStatus(id, status);
        cacheService.evictAll();
        return dessertMapper.findById(id);
    }

    @Transactional
    public Dessert updateFeatured(Long id, Integer featured) {
        requireById(id);
        if (featured == null || (featured != 0 && featured != 1)) {
            throw new BizException(400, "推荐状态只能是 0 或 1");
        }
        dessertMapper.updateFeatured(id, featured);
        cacheService.evictAll();
        return dessertMapper.findById(id);
    }

    public Dessert requireById(Long id) {
        Dessert dessert = dessertMapper.findById(id);
        if (dessert == null) {
            throw new BizException(404, "甜点不存在");
        }
        return dessert;
    }

    @Transactional
    public Dessert deduct(Long id, int quantity) {
        if (quantity <= 0 || quantity > 99) {
            throw new BizException(400, "扣除数量不正确");
        }
        int rows = dessertMapper.deductStock(id, quantity);
        if (rows == 0) {
            Dessert dessert = requireById(id);
            if (dessert.getStatus() == null || dessert.getStatus() != 1) {
                throw new BizException(409, "「" + dessert.getName() + "」已下架，请从购物车移除后重试");
            }
            throw new BizException(409, "「" + dessert.getName() + "」库存不足，请调整数量后重试");
        }
        cacheService.evictAll();
        return dessertMapper.findById(id);
    }

    @Transactional
    public Dessert restore(Long id, int quantity) {
        if (quantity <= 0 || quantity > 99) {
            throw new BizException(400, "回补数量不正确");
        }
        dessertMapper.restoreStock(id, quantity);
        cacheService.evictAll();
        return dessertMapper.findById(id);
    }

    @Transactional
    public Dessert addRating(Long id, int rating) {
        if (rating < 1 || rating > 5) {
            throw new BizException(400, "评分范围应为 1-5");
        }
        requireById(id);
        dessertMapper.addRating(id, rating);
        cacheService.evictAll();
        return dessertMapper.findById(id);
    }

    public void addSales(Long id, int quantity) {
        if (quantity > 0) {
            dessertMapper.addSales(id, quantity);
            cacheService.evictAll();
        }
    }

    private void applyRequest(CatalogDtos.DessertRequest request, Dessert dessert) {
        Category category = categoryMapper.findById(request.getCategoryId());
        if (category == null) {
            throw new BizException(400, "请选择有效的甜点分类");
        }
        String image = request.getImage().trim();
        if (!(image.startsWith("/images/") || image.startsWith("https://") || image.startsWith("http://"))) {
            throw new BizException(400, "图片地址需以 /images/ 或 http(s):// 开头");
        }
        if (request.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BizException(400, "售价必须大于 0");
        }
        BigDecimal originalPrice = request.getOriginalPrice();
        if (originalPrice != null && originalPrice.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BizException(400, "原价必须大于 0");
        }
        dessert.setCategoryId(request.getCategoryId());
        dessert.setName(request.getName().trim());
        dessert.setEnglishName(trimToEmpty(request.getEnglishName()));
        dessert.setSubtitle(trimToEmpty(request.getSubtitle()));
        dessert.setDescription(trimToEmpty(request.getDescription()));
        dessert.setPrice(request.getPrice());
        dessert.setOriginalPrice(originalPrice);
        dessert.setImage(image);
        dessert.setTags(trimToEmpty(request.getTags()));
        dessert.setAllergens(trimToEmpty(request.getAllergens()));
        dessert.setStorage(trimToEmpty(request.getStorage()));
        dessert.setShelfLife(trimToEmpty(request.getShelfLife()));
        dessert.setStock(request.getStock());
        dessert.setFeatured(Integer.valueOf(1).equals(request.getFeatured()) ? 1 : 0);
        dessert.setStatus(Integer.valueOf(0).equals(request.getStatus()) ? 0 : 1);
        dessert.setSortOrder(request.getSortOrder() == null ? 99 : request.getSortOrder());
    }

    private String normalizeText(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private String trimToEmpty(String value) {
        return value == null ? "" : value.trim();
    }
}
