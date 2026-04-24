package com.phosom.domain.sticker.dto;

import jakarta.validation.constraints.NotBlank;

public record StickerCreateRequest(
        @NotBlank String title,
        String description,
        @NotBlank String imageUrl
) {}
