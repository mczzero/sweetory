package com.sweetory.catalog.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sweetory.catalog.entity.Category;
import com.sweetory.catalog.entity.Dessert;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;
import java.util.Set;

/**
 * 甜点目录读缓存：分类缓存 10 分钟、甜点详情缓存 5 分钟；后台写操作统一清除本项目目录键。
 */
@Slf4j
@Service
public class CatalogCacheService {
    private static final String PREFIX = "sweetory:catalog:";
    private static final String CATEGORIES_KEY = PREFIX + "categories";
    private static final String DESSERT_KEY_PREFIX = PREFIX + "dessert:";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public CatalogCacheService(StringRedisTemplate redisTemplate, ObjectMapper objectMapper) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    public List<Category> getCategories() {
        try {
            String json = redisTemplate.opsForValue().get(CATEGORIES_KEY);
            if (json == null) {
                return null;
            }
            return objectMapper.readValue(json, new TypeReference<List<Category>>() {
            });
        } catch (Exception ex) {
            log.warn("读取分类缓存失败，回源数据库：{}", ex.getMessage());
            return null;
        }
    }

    public void putCategories(List<Category> categories) {
        try {
            redisTemplate.opsForValue().set(CATEGORIES_KEY, objectMapper.writeValueAsString(categories), Duration.ofMinutes(10));
        } catch (Exception ex) {
            log.warn("写入分类缓存失败：{}", ex.getMessage());
        }
    }

    public Dessert getDessert(Long id) {
        try {
            String json = redisTemplate.opsForValue().get(DESSERT_KEY_PREFIX + id);
            return json == null ? null : objectMapper.readValue(json, Dessert.class);
        } catch (Exception ex) {
            log.warn("读取甜点详情缓存失败，回源数据库：{}", ex.getMessage());
            return null;
        }
    }

    public void putDessert(Dessert dessert) {
        try {
            redisTemplate.opsForValue().set(DESSERT_KEY_PREFIX + dessert.getId(),
                    objectMapper.writeValueAsString(dessert), Duration.ofMinutes(5));
        } catch (Exception ex) {
            log.warn("写入甜点详情缓存失败：{}", ex.getMessage());
        }
    }

    public void evictAll() {
        try {
            Set<String> keys = redisTemplate.keys(PREFIX + "*");
            if (keys != null && !keys.isEmpty()) {
                redisTemplate.delete(keys);
            }
        } catch (Exception ex) {
            log.warn("清理甜点目录缓存失败：{}", ex.getMessage());
        }
    }
}
