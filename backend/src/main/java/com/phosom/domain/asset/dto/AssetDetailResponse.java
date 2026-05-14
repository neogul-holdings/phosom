package com.phosom.domain.asset.dto;

import com.phosom.domain.asset.entity.Asset;
import com.phosom.domain.category.entity.AssetCategory;
import com.phosom.domain.user.entity.User;
import com.phosom.global.type.PublicStatus;

import java.time.LocalDateTime;
import java.util.List;

public record AssetDetailResponse(
        Long id,
        java.util.UUID fileUuid,
        String title,
        String description,
        String imageUrl,
        PublicStatus isPublic,
        LocalDateTime createdAt,
        CreatorInfo creator,
        List<CategoryInfo> categories,
        boolean isLiked,
        Integer likeCount
) {
    public record CreatorInfo(
            Long id,
            String nickname,
            String profileImageUrl
    ) {
        public static CreatorInfo from(User user) {
            return new CreatorInfo(
                    user.getId(),
                    user.getNickname(),
                    user.getImageUrl()
            );
        }
    }

    public record CategoryInfo(
            Long id,
            String name
    ) {
    }

    public static AssetDetailResponse from(Asset asset, List<AssetCategory> assetCategories, boolean isLiked) {
        return new AssetDetailResponse(
                asset.getId(),
                asset.getFileUuid(),
                asset.getTitle(),
                asset.getDescription(),
                asset.getImageUrl(),
                asset.getIsPublic(),
                asset.getCreatedAt(),
                CreatorInfo.from(asset.getCreator()),
                assetCategories.stream()
                        .map(ac -> new CategoryInfo(ac.getCategory().getId(), ac.getCategory().getName()))
                        .toList(),
                isLiked,
                asset.getLikeCount()
        );
    }
}
