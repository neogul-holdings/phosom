package com.phosom.domain.frame.dto;

import com.phosom.global.type.PublicStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record FrameCreateRequest(
        @NotBlank(message = "제목을 입력해주세요.")
        @Size(max = 100, message = "제목은 100자 이하로 입력해주세요.")
        String title,

        String description,
        String imageUrl,

        @NotBlank(message = "프레임 캔버스 데이터는 필수입니다.")
        String recipeJson,

        @Min(value = 0, message = "가격은 0원 이상이어야 합니다.")
        Integer price,

        @NotNull(message = "공개 범위를 선택해주세요.")
        PublicStatus isPublic,

        List<Long> categoryIds
) {
    public FrameCreateRequest {
        if (categoryIds == null) {
            categoryIds = List.of();
        }
        if (price == null) {
            price = 0;
        }
    }
}