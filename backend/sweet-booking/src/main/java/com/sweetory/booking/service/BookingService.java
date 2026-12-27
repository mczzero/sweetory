package com.sweetory.booking.service;

import com.sweetory.booking.dto.BookingDtos;
import com.sweetory.booking.entity.BookingSlot;
import com.sweetory.booking.entity.SlotReservation;
import com.sweetory.booking.entity.Store;
import com.sweetory.booking.mapper.BookingSlotMapper;
import com.sweetory.booking.mapper.SlotReservationMapper;
import com.sweetory.booking.mapper.StoreMapper;
import com.sweetory.common.BizException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
public class BookingService {
    public static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    public static final int OPEN_DAYS = 8;
    public static final int LEAD_MINUTES = 15;
    private static final Set<String> MODES = Set.of("PICKUP", "DINE_IN", "DELIVERY");
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");

    private record Template(String mode, LocalTime start, LocalTime end, int capacity) {
    }

    private static final List<Template> TEMPLATES = List.of(
            new Template("PICKUP", LocalTime.of(11, 0), LocalTime.of(12, 0), 12),
            new Template("PICKUP", LocalTime.of(13, 0), LocalTime.of(14, 0), 12),
            new Template("PICKUP", LocalTime.of(15, 0), LocalTime.of(16, 0), 12),
            new Template("PICKUP", LocalTime.of(17, 0), LocalTime.of(18, 0), 12),
            new Template("PICKUP", LocalTime.of(19, 0), LocalTime.of(20, 0), 12),
            new Template("DINE_IN", LocalTime.of(12, 0), LocalTime.of(13, 30), 3),
            new Template("DINE_IN", LocalTime.of(14, 0), LocalTime.of(15, 30), 3),
            new Template("DINE_IN", LocalTime.of(16, 0), LocalTime.of(17, 30), 3),
            new Template("DINE_IN", LocalTime.of(18, 0), LocalTime.of(19, 30), 3),
            new Template("DELIVERY", LocalTime.of(11, 30), LocalTime.of(12, 30), 6),
            new Template("DELIVERY", LocalTime.of(14, 0), LocalTime.of(15, 0), 6),
            new Template("DELIVERY", LocalTime.of(16, 0), LocalTime.of(17, 0), 6),
            new Template("DELIVERY", LocalTime.of(18, 0), LocalTime.of(19, 0), 6),
            new Template("DELIVERY", LocalTime.of(19, 30), LocalTime.of(20, 30), 6)
    );

    private final StoreMapper storeMapper;
    private final BookingSlotMapper slotMapper;
    private final SlotReservationMapper reservationMapper;
    private final SlotCacheService cacheService;

    public BookingService(StoreMapper storeMapper, BookingSlotMapper slotMapper,
                          SlotReservationMapper reservationMapper, SlotCacheService cacheService) {
        this.storeMapper = storeMapper;
        this.slotMapper = slotMapper;
        this.reservationMapper = reservationMapper;
        this.cacheService = cacheService;
    }

    public List<Store> stores() {
        return storeMapper.findAllActive();
    }

    @Transactional
    public int ensureUpcomingSlots() {
        LocalDate today = LocalDate.now(ZONE);
        int created = 0;
        for (Store store : storeMapper.findAllActive()) {
            for (int offset = 0; offset < OPEN_DAYS; offset++) {
                LocalDate date = today.plusDays(offset);
                for (Template template : TEMPLATES) {
                    if (slotMapper.exists(store.getId(), date, template.mode(), template.start()) > 0) {
                        continue;
                    }
                    BookingSlot slot = new BookingSlot();
                    slot.setStoreId(store.getId());
                    slot.setSlotDate(date);
                    slot.setMode(template.mode());
                    slot.setStartTime(template.start());
                    slot.setEndTime(template.end());
                    slot.setCapacity(template.capacity());
                    slot.setStatus(1);
                    slotMapper.insert(slot);
                    created++;
                }
            }
        }
        if (created > 0) {
            log.info("已为未来 {} 天生成 {} 个预约时段", OPEN_DAYS, created);
        }
        return created;
    }

    @Scheduled(cron = "0 5 0 * * *", zone = "Asia/Shanghai")
    public void refreshDailySlots() {
        try {
            ensureUpcomingSlots();
        } catch (Exception ex) {
            log.error("自动补充未来预约时段失败", ex);
        }
    }

    public BookingDtos.AvailabilityView availability(Long storeId, LocalDate date, String mode) {
        String normalizedMode = normalizeMode(mode);
        Store store = requireStore(storeId);
        LocalDate today = LocalDate.now(ZONE);
        if (date == null || date.isBefore(today) || date.isAfter(today.plusDays(OPEN_DAYS - 1))) {
            throw new BizException(400, "仅开放今天起 " + OPEN_DAYS + " 天内的预约");
        }
        List<BookingDtos.SlotView> raw = cacheService.get(storeId, date, normalizedMode);
        if (raw == null) {
            raw = slotMapper.findByStoreDateMode(storeId, date, normalizedMode).stream().map(this::toView).toList();
            cacheService.put(storeId, date, normalizedMode, raw);
        }
        List<BookingDtos.SlotView> slots = new ArrayList<>();
        for (BookingDtos.SlotView view : raw) {
            if (isPast(view)) {
                continue;
            }
            view.setAvailable(Integer.valueOf(1).equals(view.getStatus()) && view.getRemaining() != null && view.getRemaining() > 0);
            slots.add(view);
        }
        BookingDtos.AvailabilityView result = new BookingDtos.AvailabilityView();
        result.setStoreId(store.getId());
        result.setStoreName(store.getName());
        result.setDate(date);
        result.setMode(normalizedMode);
        result.setSlots(slots);
        return result;
    }

    public Map<String, Object> adminSlots(Long storeId, LocalDate date) {
        Store store = requireStore(storeId);
        LocalDate day = date == null ? LocalDate.now(ZONE) : date;
        List<BookingDtos.SlotView> slots = slotMapper.findByStoreDate(storeId, day).stream().map(this::toView).toList();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("store", store);
        data.put("date", day);
        data.put("slots", slots);
        return data;
    }

    @Transactional
    public BookingDtos.SlotView updateSlot(Long id, BookingDtos.SlotUpdateRequest request) {
        BookingSlot slot = slotMapper.findById(id);
        if (slot == null) {
            throw new BizException(404, "预约时段不存在");
        }
        if (request.getStatus() == null || (request.getStatus() != 0 && request.getStatus() != 1)) {
            throw new BizException(400, "开放状态只能是 0 或 1");
        }
        if (request.getCapacity() < slot.getBooked()) {
            throw new BizException(409, "容量不能小于已预约数量（当前已预约 " + slot.getBooked() + "）");
        }
        slotMapper.updateSettings(id, request.getCapacity(), request.getStatus());
        cacheService.evict(slot.getStoreId(), slot.getSlotDate(), slot.getMode());
        return toView(slotMapper.findById(id));
    }

    @Transactional
    public BookingDtos.ReserveResult reserve(BookingDtos.ReserveRequest request) {
        BookingSlot slot = slotMapper.findById(request.getSlotId());
        if (slot == null) {
            throw new BizException(404, "预约时段不存在，请重新选择");
        }
        SlotReservation existing = reservationMapper.findByOrderNo(request.getOrderNo());
        if (existing != null) {
            if ("LOCKED".equals(existing.getStatus()) && existing.getSlotId().equals(request.getSlotId())) {
                return toReserveResult(slot, existing);
            }
            throw new BizException(409, "该订单的预约时段已处理，请重新下单");
        }
        if (slot.getStatus() == null || slot.getStatus() != 1) {
            throw new BizException(409, "该预约时段已关闭，请选择其他时段");
        }
        if (!LocalDateTime.of(slot.getSlotDate(), slot.getStartTime())
                .isAfter(LocalDateTime.now(ZONE).plusMinutes(LEAD_MINUTES))) {
            throw new BizException(400, "该时段已过或即将开始，请选择更晚的时段");
        }
        int units = request.getUnits() == null ? 1 : request.getUnits();
        int updated = slotMapper.reserve(slot.getId(), units);
        if (updated == 0) {
            cacheService.evict(slot.getStoreId(), slot.getSlotDate(), slot.getMode());
            throw new BizException(409, "这个时段刚刚约满了，换一个时间试试吧");
        }
        SlotReservation reservation = new SlotReservation();
        reservation.setOrderNo(request.getOrderNo());
        reservation.setSlotId(slot.getId());
        reservation.setStoreId(slot.getStoreId());
        reservation.setSlotDate(slot.getSlotDate());
        reservation.setMode(slot.getMode());
        reservation.setStartTime(slot.getStartTime());
        reservation.setEndTime(slot.getEndTime());
        reservation.setUnits(units);
        reservationMapper.insert(reservation);
        cacheService.evict(slot.getStoreId(), slot.getSlotDate(), slot.getMode());
        return toReserveResult(slot, reservation);
    }

    @Transactional
    public boolean release(String orderNo) {
        SlotReservation reservation = reservationMapper.findByOrderNo(orderNo);
        if (reservation == null || !"LOCKED".equals(reservation.getStatus())) {
            return false;
        }
        int changed = reservationMapper.markReleased(reservation.getId());
        if (changed == 0) {
            return false;
        }
        slotMapper.release(reservation.getSlotId(), reservation.getUnits() == null ? 1 : reservation.getUnits());
        cacheService.evict(reservation.getStoreId(), reservation.getSlotDate(), reservation.getMode());
        return true;
    }

    private Store requireStore(Long storeId) {
        Store store = storeId == null ? null : storeMapper.findById(storeId);
        if (store == null || store.getStatus() == null || store.getStatus() != 1) {
            throw new BizException(404, "门店不存在或已暂停营业");
        }
        return store;
    }

    private String normalizeMode(String mode) {
        String normalized = mode == null ? "" : mode.trim().toUpperCase();
        if (!MODES.contains(normalized)) {
            throw new BizException(400, "预约方式仅支持到店自取、到店享用或同城配送");
        }
        return normalized;
    }

    private BookingDtos.SlotView toView(BookingSlot slot) {
        BookingDtos.SlotView view = new BookingDtos.SlotView();
        view.setId(slot.getId());
        view.setStoreId(slot.getStoreId());
        view.setMode(slot.getMode());
        view.setSlotDate(slot.getSlotDate());
        view.setStartTime(slot.getStartTime().format(HHMM));
        view.setEndTime(slot.getEndTime().format(HHMM));
        view.setLabel(view.getStartTime() + " – " + view.getEndTime());
        int capacity = slot.getCapacity() == null ? 0 : slot.getCapacity();
        int booked = slot.getBooked() == null ? 0 : slot.getBooked();
        view.setCapacity(capacity);
        view.setBooked(booked);
        view.setRemaining(Math.max(0, capacity - booked));
        view.setStatus(slot.getStatus());
        view.setAvailable(slot.getStatus() != null && slot.getStatus() == 1 && capacity > booked);
        return view;
    }

    private boolean isPast(BookingDtos.SlotView view) {
        LocalTime start = LocalTime.parse(view.getStartTime(), HHMM);
        return !LocalDateTime.of(view.getSlotDate(), start).isAfter(LocalDateTime.now(ZONE).plusMinutes(LEAD_MINUTES));
    }

    private BookingDtos.ReserveResult toReserveResult(BookingSlot slot, SlotReservation reservation) {
        Store store = requireStore(slot.getStoreId());
        BookingDtos.ReserveResult result = new BookingDtos.ReserveResult();
        result.setReservationId(reservation.getId());
        result.setSlotId(slot.getId());
        result.setStoreId(store.getId());
        result.setStoreName(store.getName());
        result.setStoreAddress(store.getAddress());
        result.setStorePhone(store.getPhone());
        result.setSlotDate(slot.getSlotDate());
        result.setMode(slot.getMode());
        result.setStartTime(slot.getStartTime().format(HHMM));
        result.setEndTime(slot.getEndTime().format(HHMM));
        result.setSlotLabel(result.getStartTime() + " – " + result.getEndTime());
        result.setUnits(reservation.getUnits());
        return result;
    }

    public static LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException ex) {
            throw new BizException(400, "日期格式应为 YYYY-MM-DD");
        }
    }
}
