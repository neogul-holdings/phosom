package com.phosom.domain.user.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.SQLRestriction;

@Entity
@Table(name = "users")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
@SQLRestriction("deleted_at IS NULL")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 255)
    private String email;

    @Column(length = 50)
    private String nickname;

    @Column(length = 20)
    private String provider;

    @Column(name = "provider_id", length = 255)
    private String providerId;

    @Column(name = "image_url", length = 600)
    private String imageUrl;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(nullable = false)
    private Long point;

    public static User createFromOAuth(String provider,
                                       String providerId,
                                       String email,
                                       String nickname,
                                       String imageUrl) {
        return User.builder()
                .email(email)
                .nickname(nickname)
                .provider(provider)
                .providerId(providerId)
                .imageUrl(imageUrl)
                .isActive(true)
                .point(0L)
                .build();
    }

    public void updateNickname(String nickname) {
        this.nickname = nickname;
    }

    public void updateImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public void softDelete() {
        this.deletedAt = LocalDateTime.now();
    }

    public String withdraw() {
        String nicknameSnapshot = this.nickname;
        this.email = null;
        this.nickname = null;
        this.provider = null;
        this.providerId = null;
        this.imageUrl = null;
        this.isActive = false;
        this.deletedAt = LocalDateTime.now();
        return nicknameSnapshot;
    }

    public void addPoint(long amount) {
        this.point += amount;
    }

    public void subtractPoint(long amount) {
        if (this.point < amount) {
            throw new IllegalStateException("포인트 부족");
        }
        this.point -= amount;
    }
}
