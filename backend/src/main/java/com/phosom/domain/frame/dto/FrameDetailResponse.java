package com.phosom.domain.frame.dto;

import com.phosom.domain.frame.entity.Frame;
import com.phosom.global.type.PublicStatus;

import java.time.LocalDateTime;
import java.util.UUID;

public record FrameDetailResponse(
        Long id,
        UUID shareId,
        String title,
        String description,
        String imageUrl,
        String recipeJson,
        Integer price,
        PublicStatus isPublic,
        LocalDateTime createdAt,
        Long creatorId,
        String creatorNickname
) {
    public static FrameDetailResponse from(Frame frame) {
        return new FrameDetailResponse(
                frame.getId(),
                frame.getShareId(),
                frame.getTitle(),
                frame.getDescription(),
                frame.getImageUrl(),
                frame.getRecipeJson(),
                frame.getPrice(),
                frame.getIsPublic(),
                frame.getCreatedAt(),
                frame.getCreator().getId(),
                frame.getCreator().getNickname()
        );
    }
}
