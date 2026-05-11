package com.phosom.domain.asset.controller;

import com.phosom.domain.asset.dto.AssetCreateRequest;
import com.phosom.domain.asset.dto.AssetDetailResponse;
import com.phosom.domain.asset.dto.AssetRemoveBgResponse;
import com.phosom.domain.asset.dto.AssetResponse;
import com.phosom.domain.asset.dto.AssetUpdateRequest;
import com.phosom.domain.asset.service.AssetService;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@Tag(name = "Asset", description = "에셋 목록·등록·수정·삭제·찜 API")
@RestController
@RequestMapping("/api/v1/assets")
@RequiredArgsConstructor
public class AssetController {

    private final AssetService assetService;

    @Operation(summary = "전체 공개 에셋 목록 조회")
    @GetMapping
    public ApiResponse<Slice<AssetResponse>> getPublicAssets(
            @PageableDefault(size = 20, sort = {"createdAt", "id"}, direction = Sort.Direction.DESC) Pageable pageable,
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser) {
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(assetService.getPublicAssets(userId, pageable));
    }

    @Operation(
            summary = "태그(카테고리)별 에셋 조회",
            description = "지정한 카테고리 이름에 속한 공개 에셋을 페이지로 조회한다."
    )
    @GetMapping("/tags")
    public ApiResponse<Slice<AssetResponse>> getAssetsByTag(
            @RequestParam String name,
            @PageableDefault(size = 20, sort = {"createdAt", "id"}, direction = Sort.Direction.DESC) Pageable pageable,
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser) {
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(assetService.getAssetsByTag(name, userId, pageable));
    }

    @Operation(
            summary = "에셋 검색",
            description = "제목 또는 제작자 닉네임으로 검색 한다"
    )
    @GetMapping("/search")
    public ApiResponse<Slice<AssetResponse>> searchAssets(
            @Parameter(description = "검색어 (제목 또는 제작자 닉네임). 빈 값 불가.", required = true, example = "heart")
            @RequestParam String keyword,
            @Parameter(description = "필터링할 태그(카테고리) 이름. 생략 가능.")
            @RequestParam(required = false) String tag,
            @PageableDefault(size = 20, sort = {"createdAt", "id"}, direction = Sort.Direction.DESC) Pageable pageable,
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser) {
        if (keyword == null || keyword.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT_VALUE);
        }
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(assetService.searchAssets(keyword.trim(), tag, userId, pageable));
    }

    @Operation(summary = "에셋 등록", description = "누끼 처리된 이미지 URL을 포함해 에셋을 등록한다. 공개 에셋은 title 필수.")
    @ResponseStatus(HttpStatus.CREATED)
    @PostMapping
    public ApiResponse<AssetResponse> createAsset(
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid AssetCreateRequest request
    ) {
        return ApiResponse.success(assetService.createAsset(authUser.userId(), request));
    }

    @Operation(summary = "에셋 상세 조회")
    @GetMapping("/{id}")
    public ApiResponse<AssetDetailResponse> getAsset(
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @PathVariable String id
    ) {
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(assetService.getAssetDetail(userId, id));
    }

    @Operation(summary = "에셋 삭제")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteAsset(
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @PathVariable Long id
    ) {
        assetService.deleteAsset(authUser.userId(), id);
        return ApiResponse.success();
    }

    @Operation(summary = "에셋 정보 수정")
    @PatchMapping("/{id}")
    public ApiResponse<AssetResponse> updateAsset(
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @PathVariable Long id,
            @RequestBody AssetUpdateRequest request
    ) {
        return ApiResponse.success(assetService.updateAsset(authUser.userId(), id, request));
    }

    @Operation(summary = "에셋 찜하기")
    @PostMapping("/{id}/likes")
    public ApiResponse<Void> likeAsset(
            @PathVariable("id") Long assetId,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser) {
        assetService.like(authUser.userId(), assetId);
        return ApiResponse.success();
    }

    @Operation(summary = "에셋 찜 취소")
    @DeleteMapping("/{id}/likes")
    public ApiResponse<Void> unlikeAsset(
            @PathVariable("id") Long assetId,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser) {
        assetService.unlike(authUser.userId(), assetId);
        return ApiResponse.success();
    }

    @Operation(summary = "누끼 제거")
    @PostMapping(value = "/ai-remove", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<AssetRemoveBgResponse> removeBg(
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @RequestPart("image") MultipartFile image) {

        return ApiResponse.success(assetService.removeBg(authUser.userId(), image));
    }
}
