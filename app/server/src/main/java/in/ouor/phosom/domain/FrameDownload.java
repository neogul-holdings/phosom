package in.ouor.phosom.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * One row per download event. Plain append-only log — no uniqueness,
 * because a single user re-downloading after uninstall/logout/second-
 * device is legitimately counted again (spec decision). {@code userId}
 * is nullable because /download is a public endpoint.
 */
@Entity
@Table(name = "frame_downloads")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FrameDownload {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "frame_id", nullable = false)
    private UUID frameId;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;
}
