package com.sweetory.common.web;

import com.sweetory.common.BizException;
import com.sweetory.common.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@Slf4j
@RestControllerAdvice
public class CommonExceptionHandler {
    @ExceptionHandler(BizException.class)
    public R<Void> handleBiz(BizException ex) {
        return R.error(ex.getCode(), ex.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public R<Void> handleValidation(MethodArgumentNotValidException ex) {
        FieldError fieldError = ex.getBindingResult().getFieldError();
        return R.error(400, fieldError != null ? fieldError.getDefaultMessage() : "提交的信息不完整");
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public R<Void> handleUnreadable(HttpMessageNotReadableException ex) {
        return R.error(400, "请求内容格式有误，请检查后重试");
    }

    @ExceptionHandler(MissingRequestHeaderException.class)
    public R<Void> handleMissingHeader(MissingRequestHeaderException ex) {
        return R.error(401, "登录状态已失效，请重新登录");
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public R<Void> handleDuplicate(DuplicateKeyException ex) {
        return R.error(409, "记录已存在，请勿重复提交");
    }

    @ExceptionHandler(Exception.class)
    public R<Void> handleUnexpected(Exception ex) {
        log.error("未处理的服务异常", ex);
        return R.error(500, "服务暂时开小差了，请稍后再试");
    }
}
