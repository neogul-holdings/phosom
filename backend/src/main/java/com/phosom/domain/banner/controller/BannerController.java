package com.phosom.domain.banner.controller;

import com.phosom.global.common.response.ApiResponse;
import com.phosom.domain.banner.dto.BannerResponse;
import com.phosom.domain.banner.service.BannerService;
import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Banner", description = "홈 화면 배너 API")
@RestController
@RequestMapping("/api/v1/banners")
@RequiredArgsConstructor
public class BannerController {

    private final BannerService bannerService;

    @Operation(summary = "상단 배너 목록 조회", description = "홈 화면에 노출할 활성 배너 목록을 우선순위 순으로 반환한다.")
    @GetMapping
    public ApiResponse<List<BannerResponse>> getBanners() {
        return ApiResponse.success(bannerService.getActiveBanners());
    }
}
