package com.phosom.domain.user.repository;

import com.phosom.domain.user.entity.ReservedNickname;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReservedNicknameRepository extends JpaRepository<ReservedNickname, String> {

    boolean existsByNicknameAndReleaseAtAfter(String nickname, LocalDateTime now);

    @Modifying
    @Query("DELETE FROM ReservedNickname rn WHERE rn.releaseAt < :cutoff")
    int deleteAllByReleaseAtBefore(@Param("cutoff") LocalDateTime cutoff);
}
