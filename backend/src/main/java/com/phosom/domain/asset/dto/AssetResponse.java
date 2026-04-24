package com.phosom.domain.asset.dto;

import com.phosom.domain.asset.entity.Asset;

import java.time.LocalDateTime;

public record AssetResponse(
        Long id,
        String title,
        String description,
        String imageUrl,
        String isPublic,
        LocalDateTime createdAt
) {
    public static AssetResponse from(Asset asset) {
        return new AssetResponse(
                asset.getId(),
                asset.getTitle(),
                asset.getDescription(),
                asset.getImageUrl(),
                asset.getIsPublic().name(),
                asset.getCreatedAt()
        );
    }
}
