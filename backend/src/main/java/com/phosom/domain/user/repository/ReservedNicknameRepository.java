package com.phosom.domain.user.repository;

import com.phosom.domain.user.entity.ReservedNickname;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReservedNicknameRepository extends JpaRepository<ReservedNickname, String> {

    boolean existsByNicknameAndReleaseAtAfter(String nickname, LocalDateTime now);
}
