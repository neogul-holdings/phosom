package com.phosom.domain.photo.dto;

import com.phosom.domain.photo.entity.Photo;

import java.time.LocalDateTime;

public record PhotoResponse(
        Long id,
        String imageUrl,
        Long frameId,
        String frameTitle,
        LocalDateTime createdAt
) {
    public static PhotoResponse from(Photo photo) {
        return new PhotoResponse(
                photo.getId(),
                photo.getImageUrl(),
                photo.getFrame().getId(),
                photo.getFrame().getTitle(),
                photo.getCreatedAt()
        );
    }
}