package com.phosom.domain.sticker.service;

import com.phosom.domain.category.entity.Category;
import com.phosom.domain.category.entity.StickerCategory;
import com.phosom.domain.category.entity.StickerCategoryId;
import com.phosom.domain.category.repository.CategoryRepository;
import com.phosom.domain.category.repository.StickerCategoryRepository;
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
    private final CategoryRepository categoryRepository;
    private final StickerCategoryRepository stickerCategoryRepository;

    @Transactional
    public StickerResponse createSticker(Long userId, StickerCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        PublicStatus status = request.isPublic() != null ? request.isPublic() : PublicStatus.PRIVATE;

        if (status == PublicStatus.PUBLIC && (request.title() == null || request.title().isBlank())) {
            throw new BusinessException(ErrorCode.STICKER_TITLE_REQUIRED);
        }

        Sticker sticker = Sticker.builder()
                .creator(user)
                .title(request.title())
                .description(request.description())
                .imageUrl(request.imageUrl())
                .isPublic(status)
                .build();

        stickerRepository.save(sticker);

        if (request.categoryIds() != null && !request.categoryIds().isEmpty()) {
            request.categoryIds().forEach(categoryId -> {
                Category category = categoryRepository.findById(categoryId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));

                stickerCategoryRepository.save(StickerCategory.builder()
                        .id(new StickerCategoryId(categoryId, sticker.getId()))
                        .category(category)
                        .sticker(sticker)
                        .build());
            });
        }

        return StickerResponse.from(sticker);
    }

    @Transactional
    public void deleteSticker(Long userId, Long stickerId) {
        Sticker sticker = stickerRepository.findByIdAndCreatorId(stickerId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.STICKER_NOT_FOUND,
                        "스티커를 찾을 수 없거나 권한이 없습니다."));

        sticker.softDelete();
    }
}
