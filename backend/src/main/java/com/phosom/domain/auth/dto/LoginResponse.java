package com.phosom.domain.auth.dto;

import com.phosom.domain.user.dto.UserProfileResponse;

public record LoginResponse(
        String accessToken,
        UserProfileResponse user
) {
    public static LoginResponse of(String accessToken, UserProfileResponse user) {
        return new LoginResponse(accessToken, user);
    }
}
