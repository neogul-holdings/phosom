package com.phosom.domain.user.service;

import com.phosom.domain.user.dto.NicknameAvailabilityResponse;
import com.phosom.domain.user.entity.ReservedNickname;
import com.phosom.domain.user.repository.ReservedNicknameRepository;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.config.NicknameProperties;
import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.util.List;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class NicknameService {

    private final NicknameProperties nicknameProperties;
    private final UserRepository userRepository;
    private final ReservedNicknameRepository reservedNicknameRepository;

    private Pattern formatPattern;
    private List<String> forbiddenWordsLowerCase;

    @PostConstruct
    void init() {
        this.formatPattern = Pattern.compile(nicknameProperties.pattern());
        this.forbiddenWordsLowerCase = nicknameProperties.forbiddenWords() == null
                ? List.of()
                : nicknameProperties.forbiddenWords().stream()
                        .map(String::toLowerCase)
                        .toList();
    }

    public void validate(String nickname) {
        NicknameValidationResult result = check(nickname);
        switch (result) {
            case OK -> {
            }
            case INVALID_FORMAT -> throw new BusinessException(ErrorCode.INVALID_NICKNAME_FORMAT);
            case FORBIDDEN -> throw new BusinessException(ErrorCode.FORBIDDEN_NICKNAME);
            case DUPLICATED -> throw new BusinessException(ErrorCode.DUPLICATE_NICKNAME);
            case RESERVED -> throw new BusinessException(ErrorCode.NICKNAME_RESERVED);
        }
    }

    public void reserve(String nickname) {
        if (!StringUtils.hasText(nickname)) {
            return;
        }
        LocalDateTime releaseAt = LocalDateTime.now().plusDays(nicknameProperties.reservationDays());
        reservedNicknameRepository.save(ReservedNickname.of(nickname, releaseAt));
    }

    public NicknameAvailabilityResponse checkAvailability(String nickname) {
        NicknameValidationResult result = check(nickname);
        if (result.isAvailable()) {
            return NicknameAvailabilityResponse.ok();
        }
        return NicknameAvailabilityResponse.unavailable(result.getMessage());
    }

    private NicknameValidationResult check(String nickname) {
        if (!isValidFormat(nickname)) {
            return NicknameValidationResult.INVALID_FORMAT;
        }
        if (containsForbiddenWord(nickname)) {
            return NicknameValidationResult.FORBIDDEN;
        }
        if (userRepository.existsByNickname(nickname)) {
            return NicknameValidationResult.DUPLICATED;
        }
        if (reservedNicknameRepository.existsByNicknameAndReleaseAtAfter(nickname, LocalDateTime.now())) {
            return NicknameValidationResult.RESERVED;
        }
        return NicknameValidationResult.OK;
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
        if (nickname == null || forbiddenWordsLowerCase.isEmpty()) {
            return false;
        }
        String lower = nickname.toLowerCase();
        return forbiddenWordsLowerCase.stream().anyMatch(lower::contains);
    }
}
