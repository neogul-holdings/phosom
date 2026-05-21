package com.phosom.global.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties({
        JwtProperties.class,
        OAuthProperties.class,
        CookieProperties.class,
        NicknameProperties.class,
        CorsProperties.class
})
public class PropertiesConfig {
}
