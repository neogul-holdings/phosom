package com.phosom.domain.frame.dto;

import com.phosom.domain.frame.entity.Frame;
import com.phosom.global.type.PublicStatus;

import java.time.LocalDateTime;
import java.util.UUID;

public record FrameCreateResponse(
        Long id,
        UUID shareId,
        String title,
        PublicStatus isPublic,
        LocalDateTime createdAt
) {
    public static FrameCreateResponse from(Frame frame) {
        return new FrameCreateResponse(
                frame.getId(),
                frame.getShareId(),
                frame.getTitle(),
                frame.getIsPublic(),
                frame.getCreatedAt()
        );
    }
}
