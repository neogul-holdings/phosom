package com.phosom.domain.frame.service;

import com.phosom.common.type.PublicStatus;
import com.phosom.domain.frame.dto.FrameResponse;
import com.phosom.domain.frame.dto.FrameShareResponse;
import com.phosom.domain.frame.entity.Frame;
import com.phosom.domain.frame.repository.FrameRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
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
}