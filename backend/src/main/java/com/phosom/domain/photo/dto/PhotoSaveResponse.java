package com.phosom.domain.photo.dto;

import com.phosom.domain.photo.entity.Photo;

import java.time.LocalDateTime;

public record PhotoSaveResponse(
        Long id,
        Long frameId,
        String imageUrl,
        LocalDateTime createdAt
) {
    public static PhotoSaveResponse from(Photo photo) {
        return new PhotoSaveResponse(
                photo.getId(),
                photo.getFrame().getId(),
                photo.getImageUrl(),
                photo.getCreatedAt()
        );
    }
}
