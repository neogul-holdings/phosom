package com.phosom.domain.frame.controller;

import com.phosom.domain.frame.dto.FrameResponse;
import com.phosom.domain.frame.service.FrameService;
import com.phosom.global.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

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
            @RequestParam(name = "tag") String tag,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(frameService.getFramesByTag(tag, pageable));
    }
}