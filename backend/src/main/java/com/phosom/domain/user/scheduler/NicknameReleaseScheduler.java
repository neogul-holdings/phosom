package com.phosom.domain.user.scheduler;

import com.phosom.domain.user.repository.ReservedNicknameRepository;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
public class NicknameReleaseScheduler {

    private final ReservedNicknameRepository reservedNicknameRepository;

    @Scheduled(cron = "0 0 3 * * *", zone = "Asia/Seoul")
    @Transactional
    public void releaseExpiredNicknames() {
        int deleted = reservedNicknameRepository.deleteAllByReleaseAtBefore(LocalDateTime.now());
        if (deleted > 0) {
            log.info("닉네임 예약 해제 완료: {}건", deleted);
        }
    }
}
