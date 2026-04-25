package com.phosom.domain.auth.service;

import com.phosom.global.security.JwtTokenProvider;
import io.jsonwebtoken.Claims;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class TokenService {

    private static final String REFRESH_PREFIX = "refresh:";

    private final StringRedisTemplate redisTemplate;
    private final JwtTokenProvider jwtTokenProvider;

    public void saveRefreshToken(Long userId, String refreshToken) {
        Claims claims = jwtTokenProvider.parse(refreshToken);
        String jti = jwtTokenProvider.getJti(claims);
        long ttlMillis = claims.getExpiration().getTime() - System.currentTimeMillis();
        if (ttlMillis <= 0) {
            return;
        }
        redisTemplate.opsForValue().set(REFRESH_PREFIX + userId, jti, Duration.ofMillis(ttlMillis));
    }
}
