package com.phosom.domain.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "reserved_nicknames")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
public class ReservedNickname {

    @Id
    @Column(length = 50)
    private String nickname;

    @Column(name = "reserved_at", nullable = false, insertable = false, updatable = false)
    private LocalDateTime reservedAt;

    @Column(name = "release_at", nullable = false)
    private LocalDateTime releaseAt;

    public static ReservedNickname of(String nickname, LocalDateTime releaseAt) {
        return ReservedNickname.builder()
                .nickname(nickname)
                .releaseAt(releaseAt)
                .build();
    }
}
