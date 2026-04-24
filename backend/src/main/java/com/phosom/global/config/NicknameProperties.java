package com.phosom.global.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "nickname")
public record NicknameProperties(
        int minLength,
        int maxLength,
        String pattern,
        int reservationDays,
        List<String> forbiddenWords
) {
}
