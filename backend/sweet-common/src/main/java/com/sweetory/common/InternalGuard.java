package com.sweetory.common;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

public final class InternalGuard {
    private InternalGuard() {
    }

    public static void check(String provided, String expected) {
        if (provided == null || expected == null
                || !MessageDigest.isEqual(provided.getBytes(StandardCharsets.UTF_8), expected.getBytes(StandardCharsets.UTF_8))) {
            throw new BizException(403, "内部接口凭证无效");
        }
    }
}
