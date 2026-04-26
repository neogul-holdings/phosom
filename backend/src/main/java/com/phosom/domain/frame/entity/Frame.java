package com.phosom.domain.frame.entity;

import com.phosom.domain.frame.dto.FrameUpdateRequest;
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
@Table(name = "frames")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
@SQLRestriction("deleted_at IS NULL")
public class Frame {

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

    @Column(name = "image_url", length = 600)
    private String imageUrl;

    @Column(name = "recipe_json", columnDefinition = "jsonb")
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    private String recipeJson;

    @Builder.Default
    @Column(nullable = false)
    private Integer price = 0;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "is_public", nullable = false, length = 20)
    private PublicStatus isPublic = PublicStatus.PRIVATE;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "share_id", unique = true, columnDefinition = "uuid")
    private UUID shareId;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @PrePersist
    public void prePersist() {
        if (shareId == null) {
            shareId = UUID.randomUUID();
        }
    }

    public void softDelete() {
        this.deletedAt = LocalDateTime.now();
    }

    public void update(FrameUpdateRequest request) {
        if (request.title() != null) this.title = request.title();
        if (request.description() != null) this.description = request.description();
        if (request.imageUrl() != null) this.imageUrl = request.imageUrl();
        if (request.recipeJson() != null) this.recipeJson = request.recipeJson();
        if (request.isPublic() != null) this.isPublic = request.isPublic();
    }
}
