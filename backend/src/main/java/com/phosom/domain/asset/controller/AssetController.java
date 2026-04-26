package com.phosom.domain.asset.controller;

import com.phosom.domain.asset.dto.AssetCreateRequest;
import com.phosom.domain.asset.dto.AssetResponse;
import com.phosom.domain.asset.dto.AssetUpdateRequest;
import com.phosom.domain.asset.service.AssetService;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.AuthUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/assets")
@RequiredArgsConstructor
public class AssetController {

    private final AssetService assetService;

    @GetMapping
    public ResponseEntity<ApiResponse<Page<AssetResponse>>> getPublicAssets(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ResponseEntity.ok(ApiResponse.success(assetService.getPublicAssets(pageable)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<AssetResponse>> createAsset(
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid AssetCreateRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(assetService.createAsset(authUser.userId(), request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteAsset(
            @AuthenticationPrincipal AuthUser authUser,
            @PathVariable Long id
    ) {
        assetService.deleteAsset(authUser.userId(), id);
        return ResponseEntity.ok(ApiResponse.success());
    }

    @PatchMapping("/{id}")
    public ResponseEntity<ApiResponse<AssetResponse>> updateAsset(
            @AuthenticationPrincipal AuthUser authUser,
            @PathVariable Long id,
            @RequestBody AssetUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(assetService.updateAsset(authUser.userId(), id, request)));
    }

    @PostMapping("/{id}/likes")
    public ResponseEntity<ApiResponse<Void>> likeAsset(
            @PathVariable("id") Long assetId,
            @AuthenticationPrincipal AuthUser authUser) {
        assetService.like(authUser.userId(), assetId);
        return ResponseEntity.ok(ApiResponse.success());
    }

    @DeleteMapping("/{id}/likes")
    public ResponseEntity<ApiResponse<Void>> unlikeAsset(
                @PathVariable("id") Long assetId,
            @AuthenticationPrincipal AuthUser authUser) {
        assetService.unlike(authUser.userId(), assetId);
        return ResponseEntity.ok(ApiResponse.success());
    }

}