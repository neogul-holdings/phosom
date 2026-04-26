package com.phosom.domain.user.service;

import com.phosom.domain.user.dto.UpdateProfileRequest;
import com.phosom.domain.user.dto.UserProfileResponse;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final NicknameService nicknameService;
    private final ProfileUpdater profileUpdater;

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        return UserProfileResponse.from(user);
    }

    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        try {
            return profileUpdater.update(userId, request);
        } catch (DataIntegrityViolationException e) {
            log.warn("프로필 업데이트 동시성 충돌 (userId={}): {}", userId, e.getMessage());
            throw new BusinessException(ErrorCode.DUPLICATE_NICKNAME);
        }
    }

    @Transactional
    public void withdraw(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        String nicknameSnapshot = user.withdraw();
        nicknameService.reserve(nicknameSnapshot);
    }
}
