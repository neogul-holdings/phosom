package com.phosom.domain.user.service;

import com.phosom.domain.user.dto.NicknameAvailabilityResponse;
import com.phosom.domain.user.repository.ReservedNicknameRepository;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.config.NicknameProperties;
import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class NicknameService {

    private final NicknameProperties nicknameProperties;
    private final UserRepository userRepository;
    private final ReservedNicknameRepository reservedNicknameRepository;

    private Pattern formatPattern;

    @PostConstruct
    void init() {
        this.formatPattern = Pattern.compile(nicknameProperties.pattern());
    }

    public void validate(String nickname) {
        if (!isValidFormat(nickname)) {
            throw new BusinessException(ErrorCode.INVALID_NICKNAME_FORMAT);
        }
        if (containsForbiddenWord(nickname)) {
            throw new BusinessException(ErrorCode.FORBIDDEN_NICKNAME);
        }
        if (userRepository.existsByNickname(nickname)) {
            throw new BusinessException(ErrorCode.DUPLICATE_NICKNAME);
        }
        if (reservedNicknameRepository.existsByNicknameAndReleaseAtAfter(nickname, LocalDateTime.now())) {
            throw new BusinessException(ErrorCode.NICKNAME_RESERVED);
        }
    }

    public NicknameAvailabilityResponse checkAvailability(String nickname) {
        if (!isValidFormat(nickname)) {
            return NicknameAvailabilityResponse.unavailable(
                    String.format("형식이 올바르지 않습니다 (%d-%d자, 한글/영문/숫자/언더스코어)",
                            nicknameProperties.minLength(), nicknameProperties.maxLength()));
        }
        if (containsForbiddenWord(nickname)) {
            return NicknameAvailabilityResponse.unavailable("사용할 수 없는 닉네임입니다");
        }
        if (userRepository.existsByNickname(nickname)) {
            return NicknameAvailabilityResponse.unavailable("이미 사용 중인 닉네임입니다");
        }
        if (reservedNicknameRepository.existsByNicknameAndReleaseAtAfter(nickname, LocalDateTime.now())) {
            return NicknameAvailabilityResponse.unavailable("잠시 후 사용 가능한 닉네임입니다");
        }
        return NicknameAvailabilityResponse.ok();
    }

    private boolean isValidFormat(String nickname) {
        if (nickname == null) {
            return false;
        }
        int length = nickname.length();
        if (length < nicknameProperties.minLength() || length > nicknameProperties.maxLength()) {
            return false;
        }
        return formatPattern.matcher(nickname).matches();
    }

    private boolean containsForbiddenWord(String nickname) {
        if (nicknameProperties.forbiddenWords() == null) {
            return false;
        }
        String lower = nickname.toLowerCase();
        return nicknameProperties.forbiddenWords().stream()
                .map(String::toLowerCase)
                .anyMatch(lower::contains);
    }
}
