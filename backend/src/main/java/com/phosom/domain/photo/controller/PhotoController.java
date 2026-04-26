package com.phosom.domain.photo.controller;

import com.phosom.domain.photo.dto.PhotoResponse;
import com.phosom.domain.photo.dto.PhotoSaveRequest;
import com.phosom.domain.photo.dto.PhotoSaveResponse;
import com.phosom.domain.photo.service.PhotoService;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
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
@RequestMapping("/api/v1/photos")
@RequiredArgsConstructor
public class PhotoController {

    private final PhotoService photoService;

    @PostMapping
    public ResponseEntity<ApiResponse<PhotoSaveResponse>> savePhoto(
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid PhotoSaveRequest request) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(photoService.savePhoto(authUser.userId(), request)));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deletePhoto(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser) {
        photoService.deletePhoto(id, authUser.userId());
        return ApiResponse.success();
    }

    @Operation(summary = "내 사진 목록 조회")
    @GetMapping("/me/photos")
    public ApiResponse<Page<PhotoResponse>> getMyPhotos(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(photoService.getMyPhotos(authUser.userId(), pageable));
    }
}
