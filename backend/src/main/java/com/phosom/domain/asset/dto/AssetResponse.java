package com.phosom.domain.asset.dto;

import com.phosom.domain.asset.entity.Asset;

public record AssetResponse(
        Long id,
        Long creatorId,
        String creatorNickname,
        String title,
        String imageUrl,
        String isPublic,
        boolean isLiked
) {
    public static AssetResponse from(Asset asset, boolean isLiked) {
        return new AssetResponse(
                asset.getId(),
                asset.getCreator().getId(),
                asset.getCreator().getNickname(),
                asset.getTitle(),
                asset.getImageUrl(),
                asset.getIsPublic().name(),
                isLiked
        );
    }
}
