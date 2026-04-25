package com.phosom.domain.auth.controller;

import com.phosom.domain.auth.dto.LoginRequest;
import com.phosom.domain.auth.dto.LoginResponse;
import com.phosom.domain.auth.service.AuthService;
import com.phosom.domain.user.dto.UserProfileResponse;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.CookieUtil;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final CookieUtil cookieUtil;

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
}
