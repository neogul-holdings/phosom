package com.phosom.domain.sticker.dto;

import com.phosom.global.type.PublicStatus;
import jakarta.validation.constraints.NotBlank;

import java.util.List;

public record StickerCreateRequest(
        String title,
        String description,
        @NotBlank String imageUrl,
        PublicStatus isPublic,
        List<Long> categoryIds
) {}
