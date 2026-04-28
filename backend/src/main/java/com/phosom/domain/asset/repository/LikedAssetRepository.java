package com.phosom.domain.asset.repository;

import com.phosom.domain.asset.entity.LikedAsset;
import com.phosom.domain.asset.entity.LikedAssetId;
import com.phosom.global.type.PublicStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface LikedAssetRepository extends JpaRepository<LikedAsset, LikedAssetId> {

    @EntityGraph(attributePaths = {"asset", "asset.creator"})
    @Query("""
            SELECT la FROM LikedAsset la
            WHERE la.id.userId = :userId
              AND la.asset.isPublic = :status
            """)
    Page<LikedAsset> findByUserIdAndAssetIsPublic(
            @Param("userId") Long userId,
            @Param("status") PublicStatus status,
            Pageable pageable);

    @Query("SELECT la.id.assetId FROM LikedAsset la WHERE la.id.userId = :userId AND la.id.assetId IN :assetIds")
    List<Long> findLikedAssetIdsByUserIdAndAssetIds(@Param("userId") Long userId, @Param("assetIds") List<Long> assetIds);
}
