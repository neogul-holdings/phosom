package in.ouor.phosom.domain;

import jakarta.persistence.*;
import lombok.*;

import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;

/**
 * Join entity between {@link User} and {@link Frame} for likes.
 * One row per (user, frame) pair — the compound PK enforces the
 * one-like-per-user invariant. Self-likes (owner == user) are
 * allowed per spec and not guarded here.
 */
@Entity
@Table(name = "frame_likes")
@IdClass(FrameLike.Id.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FrameLike {

    @jakarta.persistence.Id
    @Column(name = "user_id")
    private UUID userId;

    @jakarta.persistence.Id
    @Column(name = "frame_id")
    private UUID frameId;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Id implements Serializable {
        private UUID userId;
        private UUID frameId;
    }
}
