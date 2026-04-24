package com.phosom.domain.category.entity;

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
public class StickerCategoryId implements Serializable {

    private Long categoryId;
    private Long stickerId;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof StickerCategoryId that)) return false;
        return Objects.equals(categoryId, that.categoryId) && Objects.equals(stickerId, that.stickerId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(categoryId, stickerId);
    }
}
