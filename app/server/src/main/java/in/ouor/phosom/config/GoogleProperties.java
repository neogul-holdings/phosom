package in.ouor.phosom.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Arrays;
import java.util.List;

/**
 * Google OAuth settings used for verifying ID tokens posted by the
 * mobile client to {@code POST /api/auth/google}. The Web client ID
 * is the canonical audience; {@code extraAudiences} adds extra values
 * (comma-separated) if we ever need to accept tokens issued directly
 * to the Android/iOS OAuth clients.
 */
@ConfigurationProperties(prefix = "phosom.google")
public record GoogleProperties(
        String clientIdWeb,
        String extraAudiences
) {
    public List<String> allAudiences() {
        if (extraAudiences == null || extraAudiences.isBlank()) {
            return List.of(clientIdWeb);
        }
        var extras = Arrays.stream(extraAudiences.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
        return java.util.stream.Stream.concat(java.util.stream.Stream.of(clientIdWeb), extras.stream())
                .toList();
    }
}
