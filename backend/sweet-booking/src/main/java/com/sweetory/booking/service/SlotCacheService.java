package com.sweetory.booking.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sweetory.booking.dto.BookingDtos;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;

@Slf4j
@Service
public class SlotCacheService {
    private static final String PREFIX = "sweetory:booking:slots:";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public SlotCacheService(StringRedisTemplate redisTemplate, ObjectMapper objectMapper) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    private String key(Long storeId, LocalDate date, String mode) {
        return PREFIX + storeId + ":" + date + ":" + mode;
    }

    public List<BookingDtos.SlotView> get(Long storeId, LocalDate date, String mode) {
        try {
            String json = redisTemplate.opsForValue().get(key(storeId, date, mode));
            if (json == null) {
                return null;
            }
            return objectMapper.readValue(json, new TypeReference<List<BookingDtos.SlotView>>() {
            });
        } catch (Exception ex) {
            log.warn("读取时段缓存失败，回源数据库：{}", ex.getMessage());
            return null;
        }
    }

    public void put(Long storeId, LocalDate date, String mode, List<BookingDtos.SlotView> slots) {
        try {
            redisTemplate.opsForValue().set(key(storeId, date, mode), objectMapper.writeValueAsString(slots), Duration.ofSeconds(180));
        } catch (Exception ex) {
            log.warn("写入时段缓存失败：{}", ex.getMessage());
        }
    }

    public void evict(Long storeId, LocalDate date, String mode) {
        try {
            redisTemplate.delete(key(storeId, date, mode));
        } catch (Exception ex) {
            log.warn("清理时段缓存失败：{}", ex.getMessage());
        }
    }
}
