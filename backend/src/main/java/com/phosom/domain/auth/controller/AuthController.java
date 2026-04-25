package com.phosom.domain.auth.controller;

import com.phosom.domain.auth.dto.LoginRequest;
import com.phosom.domain.auth.dto.LoginResponse;
import com.phosom.domain.auth.dto.ReissueResponse;
import com.phosom.domain.auth.service.AuthService;
import com.phosom.domain.user.dto.UserProfileResponse;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.CookieUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Auth", description = "인증/토큰 관리 API")
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private static final String BEARER_PREFIX = "Bearer ";

    private final AuthService authService;
    private final CookieUtil cookieUtil;

    @Operation(summary = "소셜 로그인")
    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request,
                                            HttpServletResponse response) {
        AuthService.LoginResult result = authService.login(request);
        response.addHeader(HttpHeaders.SET_COOKIE,
                cookieUtil.buildRefreshTokenCookie(result.refreshToken()).toString());
        return ApiResponse.success(LoginResponse.of(
                result.accessToken(),
                result.isNewUser(),
                UserProfileResponse.from(result.user())
        ));
    }

    @Operation(
            summary = "토큰 재발급",
            description = "refresh 토큰은 HttpOnly 쿠키로 수신/응답한다. 응답 본문은 accessToken만."
    )
    @PostMapping("/reissue")
    public ApiResponse<ReissueResponse> reissue(HttpServletRequest request,
                                                HttpServletResponse response) {
        String refreshToken = cookieUtil.extractRefreshToken(request).orElse(null);
        AuthService.ReissueResult result = authService.reissue(refreshToken);
        response.addHeader(HttpHeaders.SET_COOKIE,
                cookieUtil.buildRefreshTokenCookie(result.refreshToken()).toString());
        return ApiResponse.success(ReissueResponse.of(result.accessToken()));
    }

    @Operation(
            summary = "로그아웃",
            description = "best-effort cleanup. access/refresh가 누락/만료/무효여도 200으로 응답하고 refresh 쿠키는 항상 만료 헤더로 정리한다."
    )
    @PostMapping("/logout")
    public ApiResponse<Void> logout(HttpServletRequest request,
                                    HttpServletResponse response) {
        String accessToken = extractBearerToken(request);
        String refreshToken = cookieUtil.extractRefreshToken(request).orElse(null);

        authService.logout(accessToken, refreshToken);

        response.addHeader(HttpHeaders.SET_COOKIE,
                cookieUtil.buildExpiredRefreshTokenCookie().toString());
        return ApiResponse.success();
    }

    private String extractBearerToken(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            return null;
        }
        return header.substring(BEARER_PREFIX.length());
    }
}
