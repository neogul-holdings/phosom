<<<<<<< HEAD:backend/src/main/java/com/phosom/domain/asset/entity/LikedAssetId.java
package com.phosom.domain.asset.entity;
=======
package com.phosom.domain.sticker.entity;
>>>>>>> f9b77c3f7fb2c2473a3a8473234ec53314fc1937:backend/src/main/java/com/phosom/domain/sticker/entity/LikedStickerId.java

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
public class LikedAssetId implements Serializable {

    private Long userId;
    private Long assetId;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof LikedAssetId that)) return false;
        return Objects.equals(userId, that.userId) && Objects.equals(assetId, that.assetId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, assetId);
    }
}
