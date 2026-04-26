package com.phosom.domain.asset.repository;

import com.phosom.domain.asset.entity.Asset;
import com.phosom.global.type.PublicStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AssetRepository extends JpaRepository<Asset, Long> {

    Optional<Asset> findByIdAndCreatorId(Long id, Long creatorId);

    @EntityGraph(attributePaths = "creator")
    Page<Asset> findAllByIsPublic(PublicStatus isPublic, Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    Page<Asset> findAllByCreatorId(Long creatorId, Pageable pageable);
}