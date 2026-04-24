package com.phosom.domain.asset.dto;

import com.phosom.global.type.PublicStatus;
import jakarta.validation.constraints.NotBlank;

import java.util.List;

public record AssetCreateRequest(
        String title,
        String description,
        @NotBlank String imageUrl,
        PublicStatus isPublic,
        List<Long> categoryIds
) {}
