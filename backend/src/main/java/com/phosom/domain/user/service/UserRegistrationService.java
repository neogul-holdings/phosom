package com.phosom.domain.user.service;

import com.phosom.domain.auth.oauth.OAuthUserInfo;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserRegistrationService {

    private static final int MAX_RETRIES = 3;

    private final UserRepository userRepository;
    private final UserRegistrar userRegistrar;

    public UserRegistrationResult findOrRegister(OAuthUserInfo info) {
        Optional<User> existing = userRepository
                .findByProviderAndProviderId(info.provider().name(), info.providerId());
        if (existing.isPresent()) {
            return new UserRegistrationResult(existing.get(), false);
        }

        for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            try {
                User user = userRegistrar.register(info);
                if (attempt > 1) {
                    log.info("유저 등록 {}회 시도 후 성공 (provider={}, providerId={})",
                            attempt, info.provider(), info.providerId());
                }
                return new UserRegistrationResult(user, true);
            } catch (DataIntegrityViolationException e) {
                log.warn("유저 등록 충돌 (재시도 {}/{}, provider={}, providerId={})",
                        attempt, MAX_RETRIES, info.provider(), info.providerId());
            }
        }

        log.error("유저 등록 충돌 재시도 {}회 모두 실패 (provider={}, providerId={})",
                MAX_RETRIES, info.provider(), info.providerId());
        throw new BusinessException(ErrorCode.NICKNAME_GENERATION_FAILED);
    }

    public record UserRegistrationResult(User user, boolean isNewUser) {
    }
}
