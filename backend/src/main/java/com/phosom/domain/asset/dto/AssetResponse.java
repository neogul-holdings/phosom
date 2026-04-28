package com.phosom.domain.asset.dto;

import com.phosom.domain.asset.entity.Asset;

public record AssetResponse(
        Long id,
        Long creatorId,
        String creatorNickname,
        String title,
        String imageUrl,
        String isPublic
) {
    public static AssetResponse from(Asset asset) {
        return new AssetResponse(
                asset.getId(),
                asset.getCreator().getId(),
                asset.getCreator().getNickname(),
                asset.getTitle(),
                asset.getImageUrl(),
                asset.getIsPublic().name()
        );
    }
}
