package com.phosom.global.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "oauth")
public record OAuthProperties(
        Provider kakao,
        Provider google
) {
    public record Provider(
            String clientId,
            String clientSecret,
            String redirectUri
    ) {
    }
}
