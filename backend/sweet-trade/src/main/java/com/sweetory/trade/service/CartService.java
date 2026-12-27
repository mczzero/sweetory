package com.sweetory.trade.service;

import com.sweetory.common.BizException;
import com.sweetory.trade.client.CatalogClient;
import com.sweetory.trade.client.RemoteModels;
import com.sweetory.trade.dto.CartItemView;
import com.sweetory.trade.dto.CartView;
import com.sweetory.trade.dto.TradeDtos;
import com.sweetory.trade.entity.CartItem;
import com.sweetory.trade.mapper.CartItemMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
public class CartService {
    private final CartItemMapper cartItemMapper;
    private final CatalogClient catalogClient;
    private final RemoteSupport remoteSupport;
    private final String internalKey;

    public CartService(CartItemMapper cartItemMapper, CatalogClient catalogClient, RemoteSupport remoteSupport,
                       @Value("${app.internal-key}") String internalKey) {
        this.cartItemMapper = cartItemMapper;
        this.catalogClient = catalogClient;
        this.remoteSupport = remoteSupport;
        this.internalKey = internalKey;
    }

    public CartView view(Long userId) {
        List<CartItemView> views = new ArrayList<>();
        int totalCount = 0;
        int selectedCount = 0;
        BigDecimal selectedAmount = BigDecimal.ZERO;
        boolean anyAvailable = false;
        boolean allSelected = true;
        for (CartItem item : cartItemMapper.findByUserId(userId)) {
            RemoteModels.RemoteDessert product;
            try {
                product = getProduct(item.getProductId());
            } catch (BizException ex) {
                if (ex.getCode() == 404) {
                    continue;
                }
                throw ex;
            }
            CartItemView view = new CartItemView();
            view.setProductId(product.getId());
            view.setName(product.getName());
            view.setEnglishName(product.getEnglishName());
            view.setSubtitle(product.getSubtitle());
            view.setImage(product.getImage());
            view.setPrice(product.getPrice());
            view.setOriginalPrice(product.getOriginalPrice());
            view.setStock(product.getStock());
            view.setProductStatus(product.getStatus());
            view.setQuantity(item.getQuantity());
            view.setSelected(item.getSelected());
            view.setSubtotal(product.getPrice().multiply(BigDecimal.valueOf(item.getQuantity())));
            view.setCategoryName(product.getCategoryName());
            boolean available = product.getStatus() != null && product.getStatus() == 1
                    && product.getStock() != null && product.getStock() >= item.getQuantity();
            view.setAvailable(available);
            views.add(view);
            totalCount += item.getQuantity();
            if (available) {
                anyAvailable = true;
                if (item.getSelected() != null && item.getSelected() == 1) {
                    selectedCount += item.getQuantity();
                    selectedAmount = selectedAmount.add(view.getSubtotal());
                } else {
                    allSelected = false;
                }
            }
        }
        CartView cart = new CartView();
        cart.setItems(views);
        cart.setTotalCount(totalCount);
        cart.setSelectedCount(selectedCount);
        cart.setSelectedAmount(selectedAmount);
        cart.setAllSelected(anyAvailable && allSelected && selectedCount > 0);
        return cart;
    }

    @Transactional
    public CartView add(Long userId, TradeDtos.CartAddRequest request) {
        RemoteModels.RemoteDessert product = getProduct(request.getProductId());
        if (product.getStatus() == null || product.getStatus() != 1) {
            throw new BizException(409, "这份甜点已下架，去看看菜单上的其他心动选择吧");
        }
        CartItem existing = cartItemMapper.findByUserAndProduct(userId, request.getProductId());
        int target = (existing == null ? 0 : existing.getQuantity()) + request.getQuantity();
        if (target > 99) {
            throw new BizException(400, "单份甜点最多添加 99 件");
        }
        if (product.getStock() == null || product.getStock() < target) {
            throw new BizException(409, product.getStock() == null || product.getStock() <= 0
                    ? "「" + product.getName() + "」已售罄，换一份试试吧"
                    : "「" + product.getName() + "」库存仅剩 " + product.getStock() + " 份");
        }
        if (existing == null) {
            CartItem item = new CartItem();
            item.setUserId(userId);
            item.setProductId(request.getProductId());
            item.setQuantity(request.getQuantity());
            item.setSelected(1);
            cartItemMapper.insert(item);
        } else {
            existing.setQuantity(target);
            existing.setSelected(1);
            cartItemMapper.update(existing);
        }
        return view(userId);
    }

    @Transactional
    public CartView update(Long userId, Long productId, TradeDtos.CartUpdateRequest request) {
        if (request.getQuantity() == null && request.getSelected() == null) {
            throw new BizException(400, "请提供要修改的数量或选中状态");
        }
        CartItem existing = cartItemMapper.findByUserAndProduct(userId, productId);
        if (existing == null) {
            throw new BizException(404, "购物车里没有这份甜点");
        }
        if (request.getSelected() != null && request.getSelected() != 0 && request.getSelected() != 1) {
            throw new BizException(400, "选中状态只能是 0 或 1");
        }
        boolean needProduct = request.getQuantity() != null || Integer.valueOf(1).equals(request.getSelected());
        RemoteModels.RemoteDessert product = needProduct ? getProduct(productId) : null;
        if (request.getQuantity() != null) {
            if (product.getStock() == null || product.getStock() < request.getQuantity()) {
                throw new BizException(409, product.getStock() == null || product.getStock() <= 0
                        ? "这份甜点已售罄"
                        : "「" + product.getName() + "」库存仅剩 " + product.getStock() + " 份");
            }
            existing.setQuantity(request.getQuantity());
        }
        if (request.getSelected() != null) {
            if (request.getSelected() == 1 && (product.getStatus() == null || product.getStatus() != 1
                    || product.getStock() == null || product.getStock() < existing.getQuantity())) {
                throw new BizException(409, "这份甜点当前库存不足或已下架，暂时不能选择");
            }
            existing.setSelected(request.getSelected());
        }
        cartItemMapper.update(existing);
        return view(userId);
    }

    @Transactional
    public CartView remove(Long userId, Long productId) {
        CartItem existing = cartItemMapper.findByUserAndProduct(userId, productId);
        if (existing != null) {
            cartItemMapper.deleteById(existing.getId(), userId);
        }
        return view(userId);
    }

    @Transactional
    public CartView selectAll(Long userId, TradeDtos.SelectAllRequest request) {
        if (request.getSelected() == null || (request.getSelected() != 0 && request.getSelected() != 1)) {
            throw new BizException(400, "全选状态只能是 0 或 1");
        }
        cartItemMapper.selectAll(userId, request.getSelected());
        return view(userId);
    }

    private RemoteModels.RemoteDessert getProduct(Long id) {
        return remoteSupport.call("甜点服务", () -> catalogClient.getDessert(internalKey, id));
    }
}
