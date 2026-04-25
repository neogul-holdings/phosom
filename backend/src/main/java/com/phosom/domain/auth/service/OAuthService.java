package com.phosom.domain.auth.service;

import com.phosom.domain.auth.oauth.OAuthClient;
import com.phosom.domain.auth.oauth.OAuthProvider;
import com.phosom.domain.auth.oauth.OAuthUserInfo;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
public class OAuthService {

    private final Map<OAuthProvider, OAuthClient> clients;

    public OAuthService(List<OAuthClient> clientList) {
        Map<OAuthProvider, OAuthClient> map = new EnumMap<>(OAuthProvider.class);
        for (OAuthClient client : clientList) {
            map.put(client.getProvider(), client);
        }
        this.clients = map;
    }

    public OAuthUserInfo fetchUserInfo(OAuthProvider provider, String code, String accessToken) {
        OAuthClient client = clients.get(provider);
        if (client == null) {
            throw new BusinessException(ErrorCode.OAUTH_PROVIDER_NOT_SUPPORTED);
        }
        if (StringUtils.hasText(accessToken)) {
            return client.fetchByAccessToken(accessToken);
        }
        if (StringUtils.hasText(code)) {
            return client.fetchByCode(code);
        }
        throw new BusinessException(ErrorCode.OAUTH_INVALID_REQUEST);
    }
}
