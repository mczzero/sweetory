package com.sweetory.auth.config;

import com.sweetory.common.JwtUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class AuthConfig {
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public JwtUtils jwtUtils(@Value("${app.jwt.secret}") String secret,
                             @Value("${app.jwt.ttl-seconds:604800}") long ttlSeconds,
                             @Value("${app.jwt.issuer:sweetory}") String issuer) {
        return new JwtUtils(secret, ttlSeconds, issuer);
    }
}
