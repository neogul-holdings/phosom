package com.phosom.domain.auth.oauth;

public record OAuthUserInfo(
        OAuthProvider provider,
        String providerId,
        String email,
        String nickname,
        String imageUrl
) {
}
