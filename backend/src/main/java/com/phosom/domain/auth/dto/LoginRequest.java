package com.phosom.domain.auth.dto;

import com.phosom.domain.auth.oauth.OAuthProvider;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "provider는 필수입니다.")
        String provider,

        String code,

        String accessToken
) {
    @AssertTrue(message = "지원하지 않는 소셜 로그인입니다.")
    public boolean isProviderSupported() {
        if (provider == null || provider.isBlank()) {
            return true;
        }
        try {
            OAuthProvider.valueOf(provider.toUpperCase());
            return true;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    @AssertTrue(message = "code 또는 accessToken 중 정확히 하나를 제공해야 합니다.")
    public boolean isExactlyOneCredential() {
        boolean hasCode = code != null && !code.isBlank();
        boolean hasAccessToken = accessToken != null && !accessToken.isBlank();
        return hasCode ^ hasAccessToken;
    }

    public OAuthProvider providerEnum() {
        return OAuthProvider.valueOf(provider.toUpperCase());
    }
}
