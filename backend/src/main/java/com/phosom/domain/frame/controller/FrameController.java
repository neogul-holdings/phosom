package com.phosom.domain.frame.controller;

import com.phosom.domain.frame.dto.FrameResponse;
import com.phosom.domain.frame.service.FrameService;
import com.phosom.global.common.response.ApiResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/frames")
@RequiredArgsConstructor
public class FrameController {

    private final FrameService frameService;

    @GetMapping
    public ApiResponse<List<FrameResponse>> getFrames() {
        return ApiResponse.success(frameService.getPublicFrames());
    }
}