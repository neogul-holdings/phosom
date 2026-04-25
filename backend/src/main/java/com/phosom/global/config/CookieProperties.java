package com.phosom.global.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "cookie")
public record CookieProperties(
        boolean secure,
        String sameSite,
        String domain,
        String path,
        String refreshTokenName
) {
}
