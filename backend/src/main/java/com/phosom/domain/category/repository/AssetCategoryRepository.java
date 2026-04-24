package com.phosom.domain.category.repository;

import com.phosom.domain.category.entity.AssetCategory;
import com.phosom.domain.category.entity.AssetCategoryId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssetCategoryRepository extends JpaRepository<AssetCategory, AssetCategoryId> {
    void deleteByAssetId(Long assetId);
}
