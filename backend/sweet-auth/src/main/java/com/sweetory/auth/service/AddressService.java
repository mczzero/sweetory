package com.sweetory.auth.service;

import com.sweetory.auth.dto.AuthDtos;
import com.sweetory.auth.entity.Address;
import com.sweetory.auth.mapper.AddressMapper;
import com.sweetory.common.BizException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AddressService {
    private final AddressMapper addressMapper;

    public AddressService(AddressMapper addressMapper) {
        this.addressMapper = addressMapper;
    }

    public List<Address> list(Long userId) {
        return addressMapper.findByUserId(userId);
    }

    @Transactional
    public Address create(Long userId, AuthDtos.AddressRequest request) {
        long count = addressMapper.countByUserId(userId);
        if (count >= 20) {
            throw new BizException(400, "最多保存 20 个收货地址");
        }
        boolean makeDefault = count == 0 || Integer.valueOf(1).equals(request.getIsDefault());
        if (makeDefault) {
            addressMapper.clearDefault(userId);
        }
        Address address = new Address();
        copy(request, address);
        address.setUserId(userId);
        address.setIsDefault(makeDefault ? 1 : 0);
        addressMapper.insert(address);
        return addressMapper.findById(address.getId());
    }

    @Transactional
    public Address update(Long userId, Long id, AuthDtos.AddressRequest request) {
        Address existing = requireOwned(userId, id);
        boolean makeDefault = Integer.valueOf(1).equals(request.getIsDefault()) || Integer.valueOf(1).equals(existing.getIsDefault());
        if (makeDefault && !Integer.valueOf(1).equals(existing.getIsDefault())) {
            addressMapper.clearDefault(userId);
        }
        copy(request, existing);
        existing.setIsDefault(makeDefault ? 1 : 0);
        addressMapper.update(existing);
        return addressMapper.findById(id);
    }

    @Transactional
    public void delete(Long userId, Long id) {
        Address existing = requireOwned(userId, id);
        addressMapper.deleteById(id, userId);
        if (Integer.valueOf(1).equals(existing.getIsDefault())) {
            Address next = addressMapper.findFirstByUserId(userId);
            if (next != null) {
                addressMapper.setDefault(next.getId(), userId);
            }
        }
    }

    @Transactional
    public Address setDefault(Long userId, Long id) {
        requireOwned(userId, id);
        addressMapper.clearDefault(userId);
        addressMapper.setDefault(id, userId);
        return addressMapper.findById(id);
    }

    public Address requireOwned(Long userId, Long id) {
        Address address = addressMapper.findById(id);
        if (address == null || !address.getUserId().equals(userId)) {
            throw new BizException(404, "收货地址不存在");
        }
        return address;
    }

    private void copy(AuthDtos.AddressRequest request, Address address) {
        address.setContactName(request.getContactName().trim());
        address.setPhone(request.getPhone().trim());
        address.setRegion(request.getRegion().trim());
        address.setDetail(request.getDetail().trim());
        address.setTag(request.getTag() == null ? "" : request.getTag().trim());
    }
}
