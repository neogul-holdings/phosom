package com.phosom.domain.frame.service;

import com.phosom.domain.category.entity.Category;
import com.phosom.domain.category.entity.FrameCategory;
import com.phosom.domain.category.entity.FrameCategoryId;
import com.phosom.domain.category.repository.CategoryRepository;
import com.phosom.domain.category.repository.FrameCategoryRepository;
import com.phosom.domain.frame.dto.*;
import com.phosom.domain.frame.entity.LikedFrame;
import com.phosom.domain.frame.entity.LikedFrameId;
import com.phosom.domain.frame.repository.LikedFrameRepository;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.type.PublicStatus;
import com.phosom.domain.frame.entity.Frame;
import com.phosom.domain.frame.repository.FrameRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FrameService {

    private final FrameRepository frameRepository;
    private final LikedFrameRepository likedFrameRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final FrameCategoryRepository frameCategoryRepository;

    public Slice<FrameResponse> getPublicFrames(Long userId, Pageable pageable) {
        Slice<Frame> frames = frameRepository.findAllByIsPublic(PublicStatus.PUBLIC, pageable);

        if (userId == null) {
            return frames.map(frame -> FrameResponse.from(frame, false));
        }

        List<Long> frameIds = frames.stream().map(Frame::getId).toList();
        List<Long> likedIds = likedFrameRepository.findLikedFrameIdsByUserIdAndFrameIds(userId, frameIds);

        return frames.map(frame -> FrameResponse.from(frame, likedIds.contains(frame.getId())));
    }

    public Slice<FrameResponse> getFramesByTag(String tag, Long userId, Pageable pageable) {
        Slice<Frame> frames = frameRepository.findByTag(tag, PublicStatus.PUBLIC, pageable);

        if (userId == null) {
            return frames.map(frame -> FrameResponse.from(frame, false));
        }

        List<Long> frameIds = frames.stream().map(Frame::getId).toList();
        List<Long> likedIds = likedFrameRepository.findLikedFrameIdsByUserIdAndFrameIds(userId, frameIds);

        return frames.map(frame -> FrameResponse.from(frame, likedIds.contains(frame.getId())));
    }

    public Slice<FrameResponse> searchFrames(String keyword, String tag, Long userId, Pageable pageable) {
        Slice<Frame> frames;
        if (tag != null && !tag.equals("전체")) {
            frames = frameRepository.searchByKeywordAndTag(keyword, tag, PublicStatus.PUBLIC, pageable);
        } else {
            frames = frameRepository.searchByKeyword(keyword, PublicStatus.PUBLIC, pageable);
        }

        if (userId == null) {
            return frames.map(frame -> FrameResponse.from(frame, false));
        }

        List<Long> frameIds = frames.stream().map(Frame::getId).toList();
        List<Long> likedIds = likedFrameRepository.findLikedFrameIdsByUserIdAndFrameIds(userId, frameIds);

        return frames.map(frame -> FrameResponse.from(frame, likedIds.contains(frame.getId())));
    }

    public FrameShareResponse getFrameByShareId(UUID shareId) {
        Frame frame = frameRepository.findByShareId(shareId)
                .filter(f -> f.getIsPublic() != PublicStatus.PRIVATE)
                .orElseThrow(() -> new BusinessException(ErrorCode.FRAME_NOT_FOUND));
        return FrameShareResponse.from(frame);
    }

    @Transactional
    public void like(Long userId, Long frameId) {
        if (!frameRepository.existsById(frameId)) {
            throw new BusinessException(ErrorCode.FRAME_NOT_FOUND);
        }

        try {
            LikedFrame liked = LikedFrame.builder()
                    .id(new LikedFrameId(userId, frameId))
                    .user(userRepository.getReferenceById(userId))
                    .frame(frameRepository.getReferenceById(frameId))
                    .build();
            likedFrameRepository.save(liked);
            frameRepository.incrementLikeCount(frameId);
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.ALREADY_LIKED);
        }
    }

    @Transactional
    public void unlike(Long userId, Long frameId) {
        LikedFrameId id = new LikedFrameId(userId, frameId);
        if (!likedFrameRepository.existsById(id)) {
            throw new BusinessException(ErrorCode.LIKE_NOT_FOUND);
        }
        likedFrameRepository.deleteById(id);
        frameRepository.decrementLikeCount(frameId);
    }

    public Page<FrameResponse> getMyFrames(Long userId, Pageable pageable) {
        return frameRepository
                .findAllByCreatorId(userId, pageable)
                .map(frame -> FrameResponse.from(frame, false));
    }

    public Page<FrameResponse> getLikedFrames(Long userId, Pageable pageable) {
        return likedFrameRepository
                .findByUserIdAndFrameIsPublic(userId, PublicStatus.PUBLIC, pageable)
                .map(lf -> FrameResponse.from(lf.getFrame(), true));
    }

    @Transactional
    public FrameCreateResponse createFrame(Long userId, FrameCreateRequest request) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        Frame frame = Frame.builder()
                .creator(user)
                .title(request.title())
                .description(request.description())
                .imageUrl(request.imageUrl())
                .recipeJson(request.recipeJson())
                .price(request.price())
                .isPublic(request.isPublic())
                .build();

        frameRepository.save(frame);
        saveFrameCategories(frame, request.categoryIds());

        return FrameCreateResponse.from(frame);
    }

    public FrameDetailResponse getFrame(UUID shareId, Long userId) {
        Frame frame = frameRepository.findWithCreatorByShareId(shareId)
                .orElseThrow(() -> new BusinessException(ErrorCode.FRAME_NOT_FOUND));

        if (frame.getIsPublic() == PublicStatus.PRIVATE) {
            if (userId == null || !frame.getCreator().getId().equals(userId)) {
                throw new BusinessException(ErrorCode.FORBIDDEN);
            }
        }

        boolean isLiked = false;
        if (userId != null) {
            isLiked = likedFrameRepository.existsById(new LikedFrameId(userId, frame.getId()));
        }

        return FrameDetailResponse.from(frame, isLiked);
    }

    @Transactional
    public void updateFrame(Long frameId, Long userId, FrameUpdateRequest request) {

        Frame frame = frameRepository.findWithCreatorById(frameId)
                .orElseThrow(() -> new BusinessException(ErrorCode.FRAME_NOT_FOUND));

        if (!frame.getCreator().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }

        frame.update(request);

        if (request.categoryIds() != null) {
            frameCategoryRepository.bulkDeleteByFrameId(frameId);
            saveFrameCategories(frame, request.categoryIds());
        }
    }

    @Transactional
    public void deleteFrame(Long frameId, Long userId) {
        Frame frame = frameRepository.findWithCreatorById(frameId)
                .orElseThrow(() -> new BusinessException(ErrorCode.FRAME_NOT_FOUND));

        if (!frame.getCreator().getId().equals(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }

        frame.softDelete();
    }

    private void saveFrameCategories(Frame frame, List<Long> categoryIds) {
        if (categoryIds == null || categoryIds.isEmpty()) return;

        List<Category> categories = categoryRepository.findAllById(categoryIds);
        if (categories.size() != categoryIds.size()) {
            throw new BusinessException(ErrorCode.CATEGORY_NOT_FOUND);
        }

        List<FrameCategory> frameCategories = categories.stream()
                .map(category -> FrameCategory.builder()
                        .id(new FrameCategoryId(frame.getId(), category.getId()))
                        .frame(frame)
                        .category(category)
                        .build())
                .toList();
        frameCategoryRepository.saveAll(frameCategories);
    }
}
