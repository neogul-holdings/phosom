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
        String storedJti = redisTemplate.opsForValue().get(REFRESH_PREFIX + userId);
        if (storedJti == null || !storedJti.equals(submittedJti)) {
            log.warn("Refresh 토큰 재사용 의심 (userId={}, stored={}, submitted={})",
                    userId, storedJti, submittedJti);
            redisTemplate.delete(REFRESH_PREFIX + userId);
            throw new BusinessException(ErrorCode.INVALID_REFRESH_TOKEN);
        }
        saveRefreshToken(userId, newRefreshToken);
    }

    public void deleteRefreshToken(Long userId) {
        redisTemplate.delete(REFRESH_PREFIX + userId);
    }
}
