package com.phosom.domain.asset.dto;

import com.phosom.domain.asset.entity.Asset;

import java.util.UUID;

public record AssetResponse(
        Long id,
        UUID fileUuid,
        Long creatorId,
        String creatorNickname,
        String title,
        String imageUrl,
        String isPublic,
        boolean isLiked,
        Integer likeCount
) {
    public static AssetResponse from(Asset asset, boolean isLiked) {
        return new AssetResponse(
                asset.getId(),
                asset.getFileUuid(),
                asset.getCreator().getId(),
                asset.getCreator().getNickname(),
                asset.getTitle(),
                asset.getImageUrl(),
                asset.getIsPublic().name(),
                isLiked,
                asset.getLikeCount()
        );
    }
}
