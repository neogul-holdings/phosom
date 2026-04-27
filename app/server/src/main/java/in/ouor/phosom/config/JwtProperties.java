package in.ouor.phosom.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Self-issued JWT session settings. The secret is a base64-encoded
 * string — decoded bytes must be at least 32 for HS256. Generate
 * locally with {@code openssl rand -base64 48}.
 */
@ConfigurationProperties(prefix = "phosom.jwt")
public record JwtProperties(
        String secret,
        int accessTtlMinutes,
        int refreshTtlDays
) {}
