package com.phosom.domain.frame.service;

import com.phosom.domain.frame.entity.LikedFrame;
import com.phosom.domain.frame.entity.LikedFrameId;
import com.phosom.domain.frame.repository.LikedFrameRepository;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.type.PublicStatus;
import com.phosom.domain.frame.dto.FrameResponse;
import com.phosom.domain.frame.dto.FrameShareResponse;
import com.phosom.domain.frame.entity.Frame;
import com.phosom.domain.frame.repository.FrameRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FrameService {

    private final FrameRepository frameRepository;
    private final LikedFrameRepository likedFrameRepository;
    private final UserRepository userRepository;

    public Page<FrameResponse> getPublicFrames(Pageable pageable) {
        return frameRepository
                .findAllByIsPublic(PublicStatus.PUBLIC, pageable)
                .map(FrameResponse::from);
    }

    public Page<FrameResponse> getFramesByTag(String tag, Pageable pageable) {
        return frameRepository
                .findByTag(tag, PublicStatus.PUBLIC, pageable)
                .map(FrameResponse::from);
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
    }

    public Page<FrameResponse> getMyFrames(Long userId, Pageable pageable) {
        return frameRepository
                .findAllByCreatorId(userId, pageable)
                .map(FrameResponse::from);
    }

    public Page<FrameResponse> getLikedFrames(Long userId, Pageable pageable) {
        return likedFrameRepository
                .findByUserIdAndFrameIsPublic(userId, PublicStatus.PUBLIC, pageable)
                .map(lf -> FrameResponse.from(lf.getFrame()));
    }
}