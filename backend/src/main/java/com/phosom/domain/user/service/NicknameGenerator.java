package com.phosom.domain.user.service;

import com.phosom.domain.user.repository.ReservedNicknameRepository;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class NicknameGenerator {

    private static final int MAX_LENGTH = 12;
    private static final int STAGE1_ATTEMPTS = 50;
    private static final int STAGE2_ATTEMPTS = 50;
    private static final int FALLBACK_ATTEMPTS = 5;

    private final UserRepository userRepository;
    private final ReservedNicknameRepository reservedNicknameRepository;

    public String generate() {
        for (int i = 0; i < STAGE1_ATTEMPTS; i++) {
            String candidate = NicknameWordPool.randomAdjective() + "_" + NicknameWordPool.randomAnimal();
            if (candidate.length() <= MAX_LENGTH && isAvailable(candidate)) {
                return candidate;
            }
        }

        for (int i = 0; i < STAGE2_ATTEMPTS; i++) {
            String base = NicknameWordPool.randomAdjective() + "_" + NicknameWordPool.randomAnimal();
            int suffix = ThreadLocalRandom.current().nextInt(1, 10_000);
            String candidate = base + suffix;
            if (candidate.length() <= MAX_LENGTH && isAvailable(candidate)) {
                return candidate;
            }
        }

        for (int i = 0; i < FALLBACK_ATTEMPTS; i++) {
            String candidate = "유저" + UUID.randomUUID().toString().substring(0, 8);
            if (isAvailable(candidate)) {
                return candidate;
            }
        }

        log.error("닉네임 자동 생성 실패: stage1={}회, stage2={}회, fallback={}회 모두 실패. "
                        + "가입자 수 또는 reserved_nicknames 누적량 점검 필요.",
                STAGE1_ATTEMPTS, STAGE2_ATTEMPTS, FALLBACK_ATTEMPTS);
        throw new BusinessException(ErrorCode.NICKNAME_GENERATION_FAILED);
    }

    private boolean isAvailable(String nickname) {
        if (userRepository.existsByNickname(nickname)) {
            return false;
        }
        return !reservedNicknameRepository.existsByNicknameAndReleaseAtAfter(nickname, LocalDateTime.now());
    }
}
