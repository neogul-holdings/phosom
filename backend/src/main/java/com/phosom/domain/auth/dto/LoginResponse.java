package com.phosom.domain.auth.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.phosom.domain.user.dto.UserProfileResponse;

public record LoginResponse(
        String accessToken,
        @JsonProperty("isNewUser") boolean isNewUser,
        UserProfileResponse user
) {
    public static LoginResponse of(String accessToken, boolean isNewUser, UserProfileResponse user) {
        return new LoginResponse(accessToken, isNewUser, user);
    }
}
