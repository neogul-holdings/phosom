package com.phosom.domain.auth.oauth;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.config.OAuthProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Slf4j
@Component
public class KakaoOAuthClient implements OAuthClient {

    private static final String TOKEN_URI = "https://kauth.kakao.com/oauth/token";
    private static final String USER_INFO_URI = "https://kapi.kakao.com/v2/user/me";

    private final RestClient restClient;
    private final OAuthProperties.Provider config;

    public KakaoOAuthClient(RestClient restClient, OAuthProperties oAuthProperties) {
        this.restClient = restClient;
        this.config = oAuthProperties.kakao();
    }

    @Override
    public OAuthProvider getProvider() {
        return OAuthProvider.KAKAO;
    }

    @Override
    public OAuthUserInfo fetchByCode(String authorizationCode) {
        String accessToken = exchangeAccessToken(authorizationCode);
        return fetchUserInfo(accessToken);
    }

    @Override
    public OAuthUserInfo fetchByAccessToken(String accessToken) {
        return fetchUserInfo(accessToken);
    }

    private String exchangeAccessToken(String authorizationCode) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("client_id", config.clientId());
        form.add("redirect_uri", config.redirectUri());
        form.add("code", authorizationCode);
        if (StringUtils.hasText(config.clientSecret())) {
            form.add("client_secret", config.clientSecret());
        }

        try {
            KakaoTokenResponse response = restClient.post()
                    .uri(TOKEN_URI)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(KakaoTokenResponse.class);

            if (response == null || !StringUtils.hasText(response.accessToken())) {
                throw new BusinessException(ErrorCode.OAUTH_AUTHENTICATION_FAILED);
            }
            return response.accessToken();
        } catch (RestClientException e) {
            log.warn("Kakao token exchange failed", e);
            throw new BusinessException(ErrorCode.OAUTH_AUTHENTICATION_FAILED);
        }
    }

    private OAuthUserInfo fetchUserInfo(String accessToken) {
        try {
            KakaoUserResponse response = restClient.get()
                    .uri(USER_INFO_URI)
                    .header("Authorization", "Bearer " + accessToken)
                    .retrieve()
                    .body(KakaoUserResponse.class);

            if (response == null || response.id() == null) {
                throw new BusinessException(ErrorCode.OAUTH_AUTHENTICATION_FAILED);
            }

            String email = response.kakaoAccount() != null ? response.kakaoAccount().email() : null;
            String nickname = null;
            String imageUrl = null;
            if (response.kakaoAccount() != null && response.kakaoAccount().profile() != null) {
                nickname = response.kakaoAccount().profile().nickname();
                imageUrl = response.kakaoAccount().profile().profileImageUrl();
            }

            return new OAuthUserInfo(
                    OAuthProvider.KAKAO,
                    String.valueOf(response.id()),
                    email,
                    nickname,
                    imageUrl
            );
        } catch (RestClientException e) {
            log.warn("Kakao user info fetch failed", e);
            throw new BusinessException(ErrorCode.OAUTH_AUTHENTICATION_FAILED);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record KakaoTokenResponse(
            @JsonProperty("access_token") String accessToken,
            @JsonProperty("refresh_token") String refreshToken,
            @JsonProperty("token_type") String tokenType,
            @JsonProperty("expires_in") Long expiresIn
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record KakaoUserResponse(
            Long id,
            @JsonProperty("kakao_account") KakaoAccount kakaoAccount
    ) {
        @JsonIgnoreProperties(ignoreUnknown = true)
        private record KakaoAccount(
                String email,
                Profile profile
        ) {
        }

        @JsonIgnoreProperties(ignoreUnknown = true)
        private record Profile(
                String nickname,
                @JsonProperty("profile_image_url") String profileImageUrl
        ) {
        }
    }
}
