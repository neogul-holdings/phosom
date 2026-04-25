package com.phosom.domain.user.service;

import com.phosom.domain.auth.oauth.OAuthUserInfo;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class UserRegistrar {

    private final UserRepository userRepository;
    private final NicknameGenerator nicknameGenerator;

    public User register(OAuthUserInfo info) {
        User user = User.createFromOAuth(
                info.provider().name(),
                info.providerId(),
                info.email(),
                nicknameGenerator.generate(),
                info.imageUrl()
        );
        return userRepository.save(user);
    }
}
