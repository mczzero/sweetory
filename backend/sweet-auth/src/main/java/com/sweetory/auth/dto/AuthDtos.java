package com.sweetory.auth.dto;

import com.sweetory.auth.entity.AppUser;
import lombok.Data;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {
    }

    @Data
    public static class LoginRequest {
        @NotBlank(message = "请输入账号")
        private String username;
        @NotBlank(message = "请输入密码")
        private String password;
    }

    @Data
    public static class RegisterRequest {
        @NotBlank(message = "请输入账号")
        @Pattern(regexp = "^[a-zA-Z0-9_]{4,20}$", message = "账号需为 4-20 位字母、数字或下划线")
        private String username;
        @NotBlank(message = "请输入密码")
        @Size(min = 6, max = 32, message = "密码长度需为 6-32 位")
        private String password;
        @NotBlank(message = "请输入昵称")
        @Size(min = 2, max = 20, message = "昵称长度需为 2-20 个字符")
        private String nickname;
        @Pattern(regexp = "^$|^1[3-9]\\d{9}$", message = "请输入正确的 11 位手机号")
        private String phone;
    }

    @Data
    public static class AuthResult {
        private String token;
        private AppUser user;
    }

    @Data
    public static class ProfileRequest {
        @NotBlank(message = "请输入昵称")
        @Size(min = 2, max = 20, message = "昵称长度需为 2-20 个字符")
        private String nickname;
        @Pattern(regexp = "^$|^1[3-9]\\d{9}$", message = "请输入正确的 11 位手机号")
        private String phone;
    }

    @Data
    public static class PasswordRequest {
        @NotBlank(message = "请输入当前密码")
        private String oldPassword;
        @NotBlank(message = "请输入新密码")
        @Size(min = 6, max = 32, message = "新密码长度需为 6-32 位")
        private String newPassword;
    }

    @Data
    public static class AddressRequest {
        @NotBlank(message = "请输入收货人")
        @Size(max = 20, message = "收货人最多 20 个字符")
        private String contactName;
        @NotBlank(message = "请输入联系电话")
        @Pattern(regexp = "^1[3-9]\\d{9}$", message = "请输入正确的 11 位手机号")
        private String phone;
        @NotBlank(message = "请输入所在区域")
        @Size(max = 80, message = "所在区域最多 80 个字符")
        private String region;
        @NotBlank(message = "请输入详细地址")
        @Size(max = 160, message = "详细地址最多 160 个字符")
        private String detail;
        @Size(max = 10, message = "地址标签最多 10 个字符")
        private String tag;
        private Integer isDefault;
    }

    @Data
    public static class StatusRequest {
        @NotNull(message = "请选择账号状态")
        private Integer status;
    }
}
