package com.phosom.domain.frame.dto;

import com.phosom.global.type.PublicStatus;
import com.phosom.domain.frame.entity.Frame;

import java.util.List;
import java.util.UUID;

public record FrameShareResponse(
        Long id,
        UUID shareId,
        Long creatorId,
        String creatorNickname,
        String title,
        String description,
        String imageUrl,
        String recipeJson,
        Integer price,
        PublicStatus isPublic,
        List<String> categories
) {
    public static FrameShareResponse from(Frame frame) {
        return new FrameShareResponse(
                frame.getId(),
                frame.getShareId(),
                frame.getCreator().getId(),
                frame.getCreator().getNickname(),
                frame.getTitle(),
                frame.getDescription(),
                frame.getImageUrl(),
                frame.getRecipeJson(),
                frame.getPrice(),
                frame.getIsPublic(),
                frame.getFrameCategories().stream()
                        .map(fc -> fc.getCategory().getName())
                        .toList()
        );
    }
}
