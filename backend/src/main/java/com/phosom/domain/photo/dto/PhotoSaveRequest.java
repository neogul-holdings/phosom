package com.phosom.domain.photo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record PhotoSaveRequest(
        @NotNull(message = "프레임 ID는 필수입니다.")
        Long frameId,

        @NotBlank(message = "이미지 URL은 필수입니다.")
        String imageUrl
) {}
