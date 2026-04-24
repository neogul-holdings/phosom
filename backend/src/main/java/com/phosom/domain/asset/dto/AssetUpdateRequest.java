package com.phosom.domain.asset.dto;

import com.phosom.global.type.PublicStatus;
import java.util.List;

public record AssetUpdateRequest(
        String title,
        String description,
        PublicStatus isPublic,
        List<Long> categoryIds
) {}