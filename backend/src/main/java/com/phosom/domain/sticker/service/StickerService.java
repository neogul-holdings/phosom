package com.phosom.domain.sticker.service;

import com.phosom.domain.sticker.dto.StickerCreateRequest;
import com.phosom.domain.sticker.dto.StickerResponse;
import com.phosom.domain.sticker.entity.Sticker;
import com.phosom.domain.sticker.repository.StickerRepository;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.type.PublicStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StickerService {

    private final StickerRepository stickerRepository;
    private final UserRepository userRepository;

    @Transactional
    public StickerResponse createSticker(Long userId, StickerCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        Sticker sticker = Sticker.builder()
                .creator(user)
                .title(request.title())
                .description(request.description())
                .imageUrl(request.imageUrl())
                .isPublic(PublicStatus.PRIVATE)
                .build();

        return StickerResponse.from(stickerRepository.save(sticker));
    }

    @Transactional
    public void deleteSticker(Long userId, Long stickerId) {
        Sticker sticker = stickerRepository.findByIdAndCreatorId(stickerId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.STICKER_NOT_FOUND, "스티커를 찾을 수 없거나 권한이 없습니다."));
        sticker.softDelete();
    }
}
