package com.phosom.domain.auth.service;

import com.phosom.domain.auth.dto.LoginRequest;
import com.phosom.domain.auth.oauth.OAuthProvider;
import com.phosom.domain.auth.oauth.OAuthUserInfo;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.service.UserRegistrationService;
import com.phosom.domain.user.service.UserRegistrationService.UserRegistrationResult;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.security.JwtTokenProvider;
import com.phosom.global.security.TokenBlacklistService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final OAuthService oauthService;
    private final UserRegistrationService userRegistrationService;
    private final JwtTokenProvider jwtTokenProvider;
    private final TokenService tokenService;
    private final TokenBlacklistService tokenBlacklistService;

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

    public ReissueResult reissue(String refreshTokenFromCookie) {
        if (!StringUtils.hasText(refreshTokenFromCookie)) {
            throw new BusinessException(ErrorCode.REFRESH_TOKEN_NOT_FOUND);
        }

        Claims claims;
        try {
            claims = jwtTokenProvider.parse(refreshTokenFromCookie);
        } catch (ExpiredJwtException e) {
            throw new BusinessException(ErrorCode.EXPIRED_TOKEN);
        } catch (JwtException e) {
            throw new BusinessException(ErrorCode.INVALID_REFRESH_TOKEN);
        }

        if (!jwtTokenProvider.isRefreshToken(claims)) {
            throw new BusinessException(ErrorCode.INVALID_REFRESH_TOKEN);
        }

        Long userId = jwtTokenProvider.getUserId(claims);
        String submittedJti = jwtTokenProvider.getJti(claims);

        String newAccessToken = jwtTokenProvider.createAccessToken(userId);
        String newRefreshToken = jwtTokenProvider.createRefreshToken(userId);

        tokenService.rotate(userId, submittedJti, newRefreshToken);

        return new ReissueResult(newAccessToken, newRefreshToken);
    }

    public void logout(String accessToken, String refreshToken) {
        blacklistAccessToken(accessToken);
        invalidateRefreshToken(refreshToken);
    }

    private void blacklistAccessToken(String accessToken) {
        if (!StringUtils.hasText(accessToken)) {
            return;
        }
        try {
            Claims claims = jwtTokenProvider.parseAllowExpired(accessToken);
            String jti = jwtTokenProvider.getJti(claims);
            long ttlMillis = Math.max(0, claims.getExpiration().getTime() - System.currentTimeMillis());
            if (ttlMillis > 0) {
                tokenBlacklistService.blacklist(jti, Duration.ofMillis(ttlMillis));
            }
        } catch (JwtException e) {
            log.warn("Logout 중 access token 파싱 실패 (best-effort 진행): {}", e.getMessage());
        }
    }

    private void invalidateRefreshToken(String refreshToken) {
        if (!StringUtils.hasText(refreshToken)) {
            return;
        }
        try {
            Claims claims = jwtTokenProvider.parseAllowExpired(refreshToken);
            Long userId = jwtTokenProvider.getUserId(claims);
            tokenService.deleteRefreshToken(userId);
        } catch (JwtException e) {
            log.warn("Logout 중 refresh token 파싱 실패 (best-effort 진행): {}", e.getMessage());
        }
    }

    public record LoginResult(User user, String accessToken, String refreshToken, boolean isNewUser) {
    }

    public record ReissueResult(String accessToken, String refreshToken) {
    }
}
