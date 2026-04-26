package com.phosom.domain.photo.controller;

import com.phosom.domain.photo.dto.PhotoSaveRequest;
import com.phosom.domain.photo.dto.PhotoSaveResponse;
import com.phosom.domain.photo.service.PhotoService;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.AuthUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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
}
