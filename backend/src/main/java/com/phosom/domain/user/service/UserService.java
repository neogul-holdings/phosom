package com.phosom.domain.user.service;

import com.phosom.domain.user.dto.UpdateProfileRequest;
import com.phosom.domain.user.dto.UserProfileResponse;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final NicknameService nicknameService;

    public UserProfileResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        return UserProfileResponse.from(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        applyNicknameUpdate(user, request.nickname());
        applyImageUrlUpdate(user, request.imageUrl());

        return UserProfileResponse.from(user);
    }

    private void applyNicknameUpdate(User user, String requestedNickname) {
        if (requestedNickname == null) {
            return;
        }
        if (requestedNickname.equals(user.getNickname())) {
            return;
        }
        nicknameService.validate(requestedNickname);
        user.updateNickname(requestedNickname);
    }

    private void applyImageUrlUpdate(User user, String requestedImageUrl) {
        if (requestedImageUrl == null) {
            return;
        }
        String trimmed = requestedImageUrl.trim();
        if (trimmed.isEmpty()) {
            return;
        }
        if (trimmed.equals(user.getImageUrl())) {
            return;
        }
        user.updateImageUrl(trimmed);
    }
}
