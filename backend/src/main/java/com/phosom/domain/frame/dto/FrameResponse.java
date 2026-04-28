package com.phosom.domain.frame.dto;

import com.phosom.domain.frame.entity.Frame;

public record FrameResponse(
        Long id,
        Long creatorId,
        String creatorNickname,
        String title,
        String imageUrl,
        String isPublic,
        Integer price
) {
    public static FrameResponse from(Frame frame) {
        return new FrameResponse(
                frame.getId(),
                frame.getCreator().getId(),
                frame.getCreator().getNickname(),
                frame.getTitle(),
                frame.getImageUrl(),
                frame.getIsPublic().name(),
                frame.getPrice()
        );
    }
}
