package com.phosom.domain.frame.dto;

import com.phosom.domain.frame.entity.Frame;
import com.phosom.domain.user.entity.User;
import com.phosom.global.type.PublicStatus;

import java.time.LocalDateTime;
import java.util.List;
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
        CreatorInfo creator,
        List<String> categories,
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

    public static FrameDetailResponse from(Frame frame, boolean isLiked) {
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
                CreatorInfo.from(frame.getCreator()),
                frame.getFrameCategories().stream()
                        .map(fc -> fc.getCategory().getName())
                        .toList(),
                isLiked,
                frame.getLikeCount()
        );
    }
}
