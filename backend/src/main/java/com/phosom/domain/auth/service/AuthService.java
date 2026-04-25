package com.phosom.domain.auth.service;

import com.phosom.domain.auth.dto.LoginRequest;
import com.phosom.domain.auth.oauth.OAuthProvider;
import com.phosom.domain.auth.oauth.OAuthUserInfo;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.domain.user.service.NicknameGenerator;
import com.phosom.global.security.JwtTokenProvider;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final OAuthService oauthService;
    private final UserRepository userRepository;
    private final NicknameGenerator nicknameGenerator;
    private final JwtTokenProvider jwtTokenProvider;
    private final TokenService tokenService;

    @Transactional
    public LoginResult login(LoginRequest request) {
        OAuthProvider provider = request.providerEnum();
        OAuthUserInfo oauthUserInfo = oauthService.fetchUserInfo(
                provider, request.code(), request.accessToken());

        Optional<User> existingUser = userRepository
                .findByProviderAndProviderId(provider.name(), oauthUserInfo.providerId());
        boolean isNewUser = existingUser.isEmpty();
        User user = existingUser.orElseGet(() -> registerNewUser(provider, oauthUserInfo));

        String accessToken = jwtTokenProvider.createAccessToken(user.getId());
        String refreshToken = jwtTokenProvider.createRefreshToken(user.getId());
        tokenService.saveRefreshToken(user.getId(), refreshToken);

        return new LoginResult(user, accessToken, refreshToken, isNewUser);
    }

    private User registerNewUser(OAuthProvider provider, OAuthUserInfo info) {
        User user = User.createFromOAuth(
                provider.name(),
                info.providerId(),
                info.email(),
                nicknameGenerator.generate(),
                info.imageUrl()
        );
        return userRepository.save(user);
    }

    public record LoginResult(User user, String accessToken, String refreshToken, boolean isNewUser) {
    }
}
