package com.phosom.domain.auth.service;

import com.phosom.domain.auth.dto.LoginRequest;
import com.phosom.domain.auth.oauth.OAuthProvider;
import com.phosom.domain.auth.oauth.OAuthUserInfo;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.service.UserRegistrationService;
import com.phosom.domain.user.service.UserRegistrationService.UserRegistrationResult;
import com.phosom.global.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final OAuthService oauthService;
    private final UserRegistrationService userRegistrationService;
    private final JwtTokenProvider jwtTokenProvider;
    private final TokenService tokenService;

    public LoginResult login(LoginRequest request) {
        OAuthProvider provider = request.providerEnum();
        OAuthUserInfo oauthUserInfo = oauthService.fetchUserInfo(
                provider, request.code(), request.accessToken());

        UserRegistrationResult registration = userRegistrationService.findOrRegister(oauthUserInfo);
        User user = registration.user();

        String accessToken = jwtTokenProvider.createAccessToken(user.getId());
        String refreshToken = jwtTokenProvider.createRefreshToken(user.getId());
        tokenService.saveRefreshToken(user.getId(), refreshToken);

        return new LoginResult(user, accessToken, refreshToken, registration.isNewUser());
    }

    public record LoginResult(User user, String accessToken, String refreshToken, boolean isNewUser) {
    }
}
