package com.phosom.domain.sticker.controller;

import com.phosom.domain.sticker.dto.StickerCreateRequest;
import com.phosom.domain.sticker.dto.StickerResponse;
import com.phosom.domain.sticker.service.StickerService;
import com.phosom.global.common.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/stickers")
@RequiredArgsConstructor
public class StickerController {

    private final StickerService stickerService;

    @PostMapping
    public ResponseEntity<ApiResponse<StickerResponse>> createSticker(
            @RequestParam Long userId,
            @RequestBody @Valid StickerCreateRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(stickerService.createSticker(userId, request)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteSticker(
            @RequestParam Long userId,
            @PathVariable Long id
    ) {
        stickerService.deleteSticker(userId, id);
        return ResponseEntity.ok(ApiResponse.success());
    }
}