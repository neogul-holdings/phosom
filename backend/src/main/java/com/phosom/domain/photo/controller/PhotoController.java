package com.phosom.domain.photo.controller;

import com.phosom.domain.photo.dto.PhotoSaveRequest;
import com.phosom.domain.photo.dto.PhotoSaveResponse;
import com.phosom.domain.photo.service.PhotoService;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Photo", description = "사진 저장·조회·삭제 API")
@RestController
@RequestMapping("/api/v1/photos")
@RequiredArgsConstructor
public class PhotoController {

    private final PhotoService photoService;

    @Operation(summary = "촬영 완료 사진 저장", description = "촬영 결과 이미지 URL과 프레임 ID를 저장한다.")
    @PostMapping
    public ResponseEntity<ApiResponse<PhotoSaveResponse>> savePhoto(
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid PhotoSaveRequest request) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(photoService.savePhoto(authUser.userId(), request)));
    }

    @Operation(summary = "내 사진 삭제", description = "본인 사진만 삭제 가능하며, 타인 사진 요청 시 403 반환.")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> deletePhoto(
            @PathVariable Long id,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser) {
        photoService.deletePhoto(id, authUser.userId());
        return ApiResponse.success();
    }
}
