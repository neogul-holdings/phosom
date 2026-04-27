package com.phosom.global.file.controller;

import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.file.dto.PresignedUrlResponse;
import com.phosom.global.file.enums.ImagePrefix;
import com.phosom.global.file.service.FileService;
import com.phosom.global.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "File", description = "S3 파일 업로드 API")
@RestController
@RequestMapping("/api/v1/files")
@RequiredArgsConstructor
public class FileController {

    private final FileService fileService;

    @Operation(
            summary = "S3 업로드용 Presigned URL 발급",
            description = "클라이언트가 S3에 직접 업로드할 수 있는 Presigned URL을 발급한다. " +
                    "업로드 후 반환된 fileUrl을 프레임·에셋 등록 API에 사용한다."
    )
    @GetMapping("/presigned-url")
    public ResponseEntity<ApiResponse<PresignedUrlResponse>> getPresignedUrl(
            @RequestParam ImagePrefix prefix,
            @RequestParam String contentType,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser    ) {
        return ResponseEntity.ok(ApiResponse.success(
                fileService.generatePresignedUrl(prefix, contentType, authUser.userId())));
    }
}
