package com.phosom.domain.user.dto;

import com.phosom.domain.user.entity.User;

public record UserProfileResponse(
        Long id,
        String email,
        String nickname,
        String imageUrl
) {
    public static UserProfileResponse from(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getEmail(),
                user.getNickname(),
                user.getImageUrl()
        );
    }
}
