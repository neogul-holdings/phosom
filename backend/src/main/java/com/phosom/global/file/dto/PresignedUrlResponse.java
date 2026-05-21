package com.phosom.global.file.dto;

public record PresignedUrlResponse(
        String presignedUrl,
        String fileUrl
) {
}
