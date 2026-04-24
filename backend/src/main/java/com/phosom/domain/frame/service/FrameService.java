package com.phosom.domain.frame.service;

import com.phosom.common.type.PublicStatus;
import com.phosom.domain.frame.dto.FrameResponse;
import com.phosom.domain.frame.repository.FrameRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FrameService {

    private final FrameRepository frameRepository;

    public List<FrameResponse> getPublicFrames() {
        return frameRepository
                .findPublicFrames(PublicStatus.PUBLIC)
                .stream()
                .map(FrameResponse::from)
                .toList();
    }
}