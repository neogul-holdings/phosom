package com.phosom.domain.asset.controller;

import com.phosom.domain.asset.dto.AssetCreateRequest;
import com.phosom.domain.asset.dto.AssetResponse;
import com.phosom.domain.asset.dto.AssetUpdateRequest;
import com.phosom.domain.asset.service.AssetService;
import com.phosom.global.common.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
            @RequestParam Long userId,
            @RequestBody @Valid AssetCreateRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(assetService.createAsset(userId, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteAsset(
            @RequestParam Long userId,
            @PathVariable Long id
    ) {
        assetService.deleteAsset(userId, id);
        return ResponseEntity.ok(ApiResponse.success());
    }

    @PatchMapping("/{id}")
    public ResponseEntity<ApiResponse<AssetResponse>> updateAsset(
            @RequestParam Long userId,
            @PathVariable Long id,
            @RequestBody AssetUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(assetService.updateAsset(userId, id, request)));
    }

}