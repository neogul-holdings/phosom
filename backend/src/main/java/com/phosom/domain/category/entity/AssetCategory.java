package com.phosom.domain.category.entity;

<<<<<<< HEAD:backend/src/main/java/com/phosom/domain/category/entity/AssetCategory.java
import com.phosom.domain.asset.entity.Asset;
=======
import com.phosom.domain.sticker.entity.Sticker;
>>>>>>> f9b77c3f7fb2c2473a3a8473234ec53314fc1937:backend/src/main/java/com/phosom/domain/category/entity/StickerCategory.java
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "asset_categories")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
public class AssetCategory {

    @EmbeddedId
    private AssetCategoryId id;

    @MapsId("categoryId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @MapsId("assetId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id")
    private Asset asset;
}
