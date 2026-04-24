package com.phosom.domain.banner.dto;

import com.phosom.domain.banner.entity.Banner;

public record BannerResponse(
        Long id,
        String imageUrl,
        String linkUrl,
        Integer priority
) {
    public static BannerResponse from(Banner banner) {
        return new BannerResponse(
                banner.getId(),
                banner.getImageUrl(),
                banner.getLinkUrl(),
                banner.getPriority()
        );
    }
}