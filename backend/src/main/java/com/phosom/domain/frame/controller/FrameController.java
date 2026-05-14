package com.phosom.domain.frame.controller;

import com.phosom.domain.frame.dto.*;
import com.phosom.domain.frame.service.FrameService;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Tag(name = "Frame", description = "프레임 목록·상세·등록·수정·삭제·찜 API")
@RestController
@RequestMapping("/api/v1/frames")
@RequiredArgsConstructor
public class FrameController {

    private final FrameService frameService;

    @Operation(summary = "전체 공개 프레임 목록 조회")
    @GetMapping
    public ApiResponse<Slice<FrameResponse>> getFrames(
            @PageableDefault(size = 20, sort = {"createdAt", "id"}, direction = Sort.Direction.DESC) Pageable pageable,
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser) {
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(frameService.getPublicFrames(userId, pageable));
    }

    @Operation(summary = "태그별 프레임 목록 조회", description = "카테고리명으로 필터링한 공개 프레임 목록을 반환한다.")
    @GetMapping("/tags")
    public ApiResponse<Slice<FrameResponse>> getFramesByTag(
            @RequestParam String name,
            @PageableDefault(size = 20, sort = {"createdAt", "id"}, direction = Sort.Direction.DESC) Pageable pageable,
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser) {
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(frameService.getFramesByTag(name, userId, pageable));
    }

    @Operation(
            summary = "프레임 검색",
            description = "제목 또는 제작자 닉네임으로 부분 일치 검색한다.")
    @GetMapping("/search")
    public ApiResponse<Slice<FrameResponse>> searchFrames(
            @RequestParam String keyword,
            @RequestParam(required = false) String tag,
            @PageableDefault(size = 20, sort = {"createdAt", "id"}, direction = Sort.Direction.DESC) Pageable pageable,
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser) {
        if (keyword == null || keyword.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT_VALUE);
        }
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(frameService.searchFrames(keyword.trim(), tag, userId, pageable));
    }

    @Operation(summary = "공유 링크용 프레임 조회", description = "shareId(UUID)로 프레임을 조회한다. 비로그인 사용자도 접근 가능.")
    @GetMapping("/shared/{shareId}")
    public ApiResponse<FrameShareResponse> getSharedFrame(@PathVariable UUID shareId) {
        return ApiResponse.success(frameService.getFrameByShareId(shareId));
    }

    @Operation(summary = "프레임 찜하기")
    @PostMapping("/{id}/likes")
    public ApiResponse<Void> likeFrame(
            @PathVariable("id") Long frameId,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser) {
        frameService.like(authUser.userId(), frameId);
        return ApiResponse.success();
    }

    @Operation(summary = "프레임 찜 취소")
    @DeleteMapping("/{id}/likes")
    public ApiResponse<Void> unlikeFrame(
            @PathVariable("id") Long frameId,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser) {
        frameService.unlike(authUser.userId(), frameId);
        return ApiResponse.success();
    }

    @Operation(summary = "프레임 신규 등록", description = "캔버스 JSON, 썸네일 이미지 URL, 메타정보를 포함해 프레임을 등록한다.")
    @ResponseStatus(HttpStatus.CREATED)
    @PostMapping
    public ApiResponse<FrameCreateResponse> createFrame(
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid FrameCreateRequest request) {
        return ApiResponse.success(frameService.createFrame(authUser.userId(), request));
    }

    @Operation(summary = "특정 프레임 상세 조회", description = "비로그인 시 찜 여부는 false로 반환된다.")
    @GetMapping("/{shareId}")
    public ApiResponse<FrameDetailResponse> getFrame(
            @PathVariable UUID shareId,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser) {
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(frameService.getFrame(shareId, userId));
    }

    @Operation(summary = "프레임 정보 수정", description = "본인 프레임만 수정 가능하다.")
    @PatchMapping("/{id}")
    public ApiResponse<Void> updateFrame(
            @PathVariable Long id,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid FrameUpdateRequest request) {
        frameService.updateFrame(id, authUser.userId(), request);
        return ApiResponse.success();
    }

    @Operation(summary = "프레임 삭제", description = "본인 프레임만 삭제 가능하다. Soft delete 처리.")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteFrame(
            @PathVariable Long id,
            @Parameter(hidden = true)
            @AuthenticationPrincipal AuthUser authUser) {
        frameService.deleteFrame(id, authUser.userId());
        return ApiResponse.success();
    }
}
