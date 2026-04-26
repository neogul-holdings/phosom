package com.phosom.domain.frame.controller;

import com.phosom.domain.frame.dto.*;
import com.phosom.domain.frame.service.FrameService;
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

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/frames")
@RequiredArgsConstructor
public class FrameController {

    private final FrameService frameService;

    @GetMapping
    public ApiResponse<Page<FrameResponse>> getFrames(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(frameService.getPublicFrames(pageable));
    }

    @GetMapping("/tags")
    public ApiResponse<Page<FrameResponse>> getFramesByTag(
            @RequestParam String name,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(frameService.getFramesByTag(name, pageable));
    }

    @GetMapping("/shared/{shareId}")
    public ApiResponse<FrameShareResponse> getSharedFrame(@PathVariable UUID shareId) {
        return ApiResponse.success(frameService.getFrameByShareId(shareId));
    }

    @PostMapping("/{id}/likes")
    public ApiResponse<Void> likeFrame(
            @PathVariable("id") Long frameId,
            @AuthenticationPrincipal AuthUser authUser) {
        frameService.like(authUser.userId(), frameId);
        return ApiResponse.success();
    }

    @DeleteMapping("/{id}/likes")
    public ApiResponse<Void> unlikeFrame(
            @PathVariable("id") Long frameId,
            @AuthenticationPrincipal AuthUser authUser) {
        frameService.unlike(authUser.userId(), frameId);
        return ApiResponse.success();
    }

    @PostMapping
    public ResponseEntity<ApiResponse<FrameCreateResponse>> createFrame(
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid FrameCreateRequest request) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(frameService.createFrame(authUser.userId(), request)));
    }

    @GetMapping("/{id}")
    public ApiResponse<FrameDetailResponse> getFrame(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser) {
        Long userId = authUser != null ? authUser.userId() : null;
        return ApiResponse.success(frameService.getFrame(id, userId));
    }

    @PatchMapping("/{id}")
    public ApiResponse<Void> updateFrame(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser,
            @RequestBody @Valid FrameUpdateRequest request) {
        frameService.updateFrame(id, authUser.userId(), request);
        return ApiResponse.success();
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteFrame(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser) {
        frameService.deleteFrame(id, authUser.userId());
        return ApiResponse.success();
    }
}