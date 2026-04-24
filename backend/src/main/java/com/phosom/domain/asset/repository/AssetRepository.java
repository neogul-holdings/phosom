package com.phosom.domain.asset.repository;

import com.phosom.domain.asset.entity.Asset;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AssetRepository extends JpaRepository<Asset, Long> {

    Optional<Asset> findByIdAndCreatorId(Long id, Long creatorId);
}