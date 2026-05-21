package com.phosom.domain.user.dto;

import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        String nickname,

        @Size(max = 600, message = "이미지 URL은 600자 이내여야 합니다.")
        String imageUrl
) {
}
