package com.phosom.global.file.controller;

import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.file.dto.PresignedUrlResponse;
import com.phosom.global.file.enums.ImagePrefix;
import com.phosom.global.file.service.FileService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/files")
@RequiredArgsConstructor
public class FileController {

    private final FileService fileService;

    @GetMapping("/presigned-url")
    public ResponseEntity<ApiResponse<PresignedUrlResponse>> getPresignedUrl(
            @RequestParam ImagePrefix prefix,
            @RequestParam String contentType,
            @RequestParam Long userId  // TODO: JWT 붙으면 @AuthenticationPrincipal로 교체
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                fileService.generatePresignedUrl(prefix, contentType, userId)));
    }
}
