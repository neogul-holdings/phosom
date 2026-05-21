package com.phosom.domain.frame.dto;

import com.phosom.global.type.PublicStatus;
import jakarta.validation.constraints.Size;

import java.util.List;

public record FrameUpdateRequest(
        @Size(max = 100, message = "제목은 100자 이하로 입력해주세요.")
        String title,
        String description,
        String imageUrl,
        String recipeJson,
        PublicStatus isPublic,
        List<Long> categoryIds
) {}
