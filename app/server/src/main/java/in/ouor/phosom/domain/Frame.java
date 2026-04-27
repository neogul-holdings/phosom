package in.ouor.phosom.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * A user-uploaded frame preset. {@code likeCount} and {@code
 * downloadCount} are denormalized columns kept in sync by database
 * triggers (see V1__initial_schema.sql) — the application layer
 * never writes to them directly. Likewise {@code createdAt} and
 * {@code updatedAt} are managed by the DB (default + trigger), so
 * they're marked non-insertable / non-updatable here.
 */
@Entity
@Table(name = "frames")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Frame {

    // The id is always assigned by the application (pendingId from the
    // upload flow, or a deterministic UUID from the seeder). We don't
    // use @GeneratedValue because it flips Hibernate's "isNew" check,
    // which makes save() route to merge and persist() reject the
    // entity as detached.
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "preset_object_key", nullable = false)
    private String presetObjectKey;

    @Column(name = "thumbnail_object_key", nullable = false)
    private String thumbnailObjectKey;

    @Column(nullable = false)
    private int width;

    @Column(nullable = false)
    private int height;

    @Column(name = "like_count", nullable = false, insertable = false, updatable = false)
    private int likeCount;

    @Column(name = "download_count", nullable = false, insertable = false, updatable = false)
    private int downloadCount;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
    private Instant updatedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;
}
