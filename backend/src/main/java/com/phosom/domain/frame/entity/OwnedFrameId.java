package com.phosom.domain.frame.entity;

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
public class OwnedFrameId implements Serializable {

    private Long userId;
    private Long frameId;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof OwnedFrameId that)) return false;
        return Objects.equals(userId, that.userId) && Objects.equals(frameId, that.frameId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, frameId);
    }
}
