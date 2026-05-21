package com.phosom.domain.auth.oauth;

public interface OAuthClient {

    OAuthProvider getProvider();

    /**
     * 웹 클라이언트 플로우: 인가 코드 → 액세스 토큰 교환 → 유저 정보 조회.
     */
    OAuthUserInfo fetchByCode(String authorizationCode);

    /**
     * 앱 클라이언트 플로우: 클라이언트가 이미 발급받은 액세스 토큰으로 유저 정보 조회.
     */
    OAuthUserInfo fetchByAccessToken(String accessToken);
}
