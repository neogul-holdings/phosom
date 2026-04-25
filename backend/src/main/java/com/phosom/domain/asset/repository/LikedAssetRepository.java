package com.phosom.domain.asset.repository;

import com.phosom.domain.asset.entity.LikedAsset;
import com.phosom.domain.asset.entity.LikedAssetId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LikedAssetRepository extends JpaRepository<LikedAsset, LikedAssetId> {
}