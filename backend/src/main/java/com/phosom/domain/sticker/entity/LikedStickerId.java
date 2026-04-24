package com.phosom.domain.sticker.entity;

import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.util.Objects;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class LikedStickerId implements Serializable {

    private Long userId;
    private Long stickerId;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof LikedStickerId that)) return false;
        return Objects.equals(userId, that.userId) && Objects.equals(stickerId, that.stickerId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, stickerId);
    }
}
