package com.sweetory.trade.service;

import com.sweetory.common.BizException;
import com.sweetory.common.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.function.Supplier;

@Slf4j
@Component
public class RemoteSupport {
    public <T> T call(String serviceLabel, Supplier<R<T>> supplier) {
        R<T> response;
        try {
            response = supplier.get();
        } catch (BizException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("调用{}失败", serviceLabel, ex);
            throw new BizException(503, serviceLabel + "暂时不可用，请稍后再试");
        }
        if (response == null) {
            throw new BizException(503, serviceLabel + "没有返回有效结果，请稍后再试");
        }
        if (response.getCode() != 200) {
            throw new BizException(response.getCode(), response.getMessage());
        }
        return response.getData();
    }
}
