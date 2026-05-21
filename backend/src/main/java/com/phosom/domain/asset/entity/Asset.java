package com.phosom.domain.asset.entity;

import com.phosom.global.type.PublicStatus;
import com.phosom.domain.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.SQLRestriction;

@Entity
@Table(name = "assets")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
@SQLRestriction("deleted_at IS NULL")
public class Asset {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creator_id", nullable = false)
    private User creator;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "registered_at")
    private LocalDateTime registeredAt;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "is_public", nullable = false, length = 20)
    private PublicStatus isPublic = PublicStatus.PRIVATE;

    @Column(name = "file_uuid", unique = true, columnDefinition = "uuid")
    private UUID fileUuid;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Builder.Default
    @Column(name = "like_count", nullable = false)
    private Integer likeCount = 0;

    @PrePersist
    public void prePersist() {
        if (fileUuid == null) {
            fileUuid = UUID.randomUUID();
        }
        validateIsPublic();
    }

    @PreUpdate
    public void preUpdate() {
        validateIsPublic();
    }

    private void validateIsPublic() {
        if (isPublic == PublicStatus.LINK_ONLY) {
            throw new IllegalArgumentException("Asset은 LINK_ONLY를 지원하지 않습니다.");
        }
    }

    public void softDelete() {
        this.deletedAt = LocalDateTime.now();
    }

    public void update(String title, String description, PublicStatus isPublic) {
        if (title != null) this.title = title;
        if (description != null) this.description = description;
        if (isPublic != null) this.isPublic = isPublic;
    }
}
