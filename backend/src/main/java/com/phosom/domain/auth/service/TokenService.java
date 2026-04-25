package com.phosom.domain.auth.service;

import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.security.JwtTokenProvider;
import io.jsonwebtoken.Claims;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

@Slf4j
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

    public void rotate(Long userId, String submittedJti, String newRefreshToken) {
        String key = REFRESH_PREFIX + userId;
        Claims newClaims = jwtTokenProvider.parse(newRefreshToken);
        String newJti = jwtTokenProvider.getJti(newClaims);
        long ttlMillis = newClaims.getExpiration().getTime() - System.currentTimeMillis();

        String previousJti = redisTemplate.opsForValue().getAndSet(key, newJti);
        if (ttlMillis > 0) {
            redisTemplate.expire(key, Duration.ofMillis(ttlMillis));
        }

        if (previousJti == null || !previousJti.equals(submittedJti)) {
            redisTemplate.delete(key);
            log.warn("Refresh Token reuse 탐지 또는 미존재 (userId={}, submittedJti={})",
                    userId, submittedJti);
            throw new BusinessException(ErrorCode.INVALID_REFRESH_TOKEN);
        }
    }

    public void deleteRefreshToken(Long userId) {
        redisTemplate.delete(REFRESH_PREFIX + userId);
    }
}
