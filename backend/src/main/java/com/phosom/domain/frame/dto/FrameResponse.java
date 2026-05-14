package com.phosom.domain.frame.dto;

import com.phosom.domain.frame.entity.Frame;

import java.util.UUID;

public record FrameResponse(
        Long id,
        Long creatorId,
        String creatorNickname,
        String title,
        String imageUrl,
        String isPublic,
        UUID shareId,
        Integer price,
        boolean isLiked,
        Integer likeCount
) {
    public static FrameResponse from(Frame frame, boolean isLiked) {
        return new FrameResponse(
                frame.getId(),
                frame.getCreator().getId(),
                frame.getCreator().getNickname(),
                frame.getTitle(),
                frame.getImageUrl(),
                frame.getIsPublic().name(),
                frame.getShareId(),
                frame.getPrice(),
                isLiked,
                frame.getLikeCount()
        );
    }
}
