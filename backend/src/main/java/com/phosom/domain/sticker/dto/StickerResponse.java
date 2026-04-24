package com.phosom.domain.sticker.dto;

import com.phosom.domain.sticker.entity.Sticker;

import java.time.LocalDateTime;

public record StickerResponse(
        Long id,
        String title,
        String description,
        String imageUrl,
        String isPublic,
        LocalDateTime createdAt
) {
    public static StickerResponse from(Sticker sticker) {
        return new StickerResponse(
                sticker.getId(),
                sticker.getTitle(),
                sticker.getDescription(),
                sticker.getImageUrl(),
                sticker.getIsPublic().name(),
                sticker.getCreatedAt()
        );
    }
}
