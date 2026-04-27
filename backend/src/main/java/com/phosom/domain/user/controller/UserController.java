package com.phosom.domain.user.controller;

import com.phosom.domain.asset.dto.AssetResponse;
import com.phosom.domain.asset.service.AssetService;
import com.phosom.domain.auth.service.AuthService;
import com.phosom.domain.frame.dto.FrameResponse;
import com.phosom.domain.frame.service.FrameService;
import com.phosom.domain.photo.dto.PhotoResponse;
import com.phosom.domain.photo.service.PhotoService;
import com.phosom.domain.user.dto.NicknameAvailabilityResponse;
import com.phosom.domain.user.dto.UpdateProfileRequest;
import com.phosom.domain.user.dto.UserProfileResponse;
import com.phosom.domain.user.service.NicknameService;
import com.phosom.domain.user.service.UserService;
import com.phosom.global.common.response.ApiResponse;
import com.phosom.global.security.AuthUser;
import com.phosom.global.security.CookieUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "User", description = "유저 프로필 관리 API")
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private static final String BEARER_PREFIX = "Bearer ";

    private final UserService userService;
    private final NicknameService nicknameService;
    private final AuthService authService;
    private final CookieUtil cookieUtil;
    private final FrameService frameService;
    private final AssetService assetService;
    private final PhotoService photoService;

    @Operation(summary = "내 프로필 조회")
    @GetMapping("/me")
    public ApiResponse<UserProfileResponse> getMyProfile(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.success(userService.getProfile(authUser.userId()));
    }

    @Operation(
            summary = "내 프로필 수정",
            description = "본문에 포함되지 않거나 null인 필드는 변경 없음으로 처리"
    )
    @PatchMapping("/me")
    public ApiResponse<UserProfileResponse> updateMyProfile(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ApiResponse.success(userService.updateProfile(authUser.userId(), request));
    }

    @Operation(
            summary = "닉네임 가용성 체크",
            description = "사용 불가한 경우에도 200으로 응답하고 reason 필드에 사유 포함"
    )
    @GetMapping("/check-nickname")
    public ApiResponse<NicknameAvailabilityResponse> checkNickname(
            @RequestParam String nickname) {
        return ApiResponse.success(nicknameService.checkAvailability(nickname));
    }

    @Operation(
            summary = "회원 탈퇴",
            description = "PII 파기 + 닉네임 30일 재사용 락 + 세션 정리. refresh 쿠키는 항상 만료된다."
    )
    @DeleteMapping("/me")
    public ApiResponse<Void> withdraw(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            HttpServletRequest request,
            HttpServletResponse response) {
        userService.withdraw(authUser.userId());

        String accessToken = extractBearerToken(request);
        String refreshToken = cookieUtil.extractRefreshToken(request).orElse(null);
        authService.logout(accessToken, refreshToken);

        response.addHeader(HttpHeaders.SET_COOKIE,
                cookieUtil.buildExpiredRefreshTokenCookie().toString());
        return ApiResponse.success();
    }

    @Operation(summary = "내가 만든 프레임 목록 조회")
    @GetMapping("/me/frames")
    public ApiResponse<Page<FrameResponse>> getMyFrames(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(frameService.getMyFrames(authUser.userId(), pageable));
    }

    @Operation(summary = "내가 만든 에셋 목록 조회")
    @GetMapping("/me/assets")
    public ApiResponse<Page<AssetResponse>> getMyAssets(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(assetService.getMyAssets(authUser.userId(), pageable));
    }

    @Operation(summary = "내가 찜한 프레임 목록 조회")
    @GetMapping("/me/likes/frames")
    public ApiResponse<Page<FrameResponse>> getMyLikedFrames(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(frameService.getLikedFrames(authUser.userId(), pageable));
    }

    @Operation(summary = "내가 찜한 에셋 목록 조회")
    @GetMapping("/me/likes/assets")
    public ApiResponse<Page<AssetResponse>> getMyLikedAssets(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(assetService.getLikedAssets(authUser.userId(), pageable));
    }

    @Operation(summary = "내 사진 목록 조회")
    @GetMapping("/me/photos")
    public ApiResponse<Page<PhotoResponse>> getMyPhotos(
            @Parameter(hidden = true) @AuthenticationPrincipal AuthUser authUser,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ApiResponse.success(photoService.getMyPhotos(authUser.userId(), pageable));
    }

    private String extractBearerToken(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            return null;
        }
        return header.substring(BEARER_PREFIX.length());
    }
}
